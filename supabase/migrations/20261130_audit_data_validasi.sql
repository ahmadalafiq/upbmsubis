-- Audit data akhir (2026-11-30): normalisasi + validasi sisi pelayan bagi penyertaan & pencapaian, dan pembersihan data sedia ada.
-- 1) Fungsi bantu
create or replace function public._norm_nama(p text) returns text language sql immutable set search_path = public as $$
  select nullif(btrim(regexp_replace(regexp_replace(upper(coalesce(p,'')), '[ ​-‏‪-‮⁠-⁤﻿]', ' ', 'g'), '\s+', ' ', 'g'), ' ,;:'), '')
$$;
create or replace function public._norm_kp(p text) returns text language sql immutable set search_path = public as $$
  select case when length(regexp_replace(coalesce(p,''),'\D','','g')) = 12
    then substr(regexp_replace(p,'\D','','g'),1,6)||'-'||substr(regexp_replace(p,'\D','','g'),7,2)||'-'||substr(regexp_replace(p,'\D','','g'),9,4)
    else nullif(btrim(coalesce(p,'')),'') end
$$;

-- 2) hantar_penyertaan_sekolah: tahun/nama program daripada program; normalisasi; validasi
create or replace function public.hantar_penyertaan_sekolah(p_program_id text, p_kod_sekolah text, p_rows jsonb, p_no_kp text, p_token text)
returns void language plpgsql security definer set search_path = public, extensions as $$
declare v_role text; v_kod_sekolah_caller text; v_kod_pengelola text; v_lama jsonb; v_prog programs%rowtype; v_bad text;
begin
  v_role := _sahkan_token(p_no_kp, p_token);
  if v_role is null then
    raise exception 'Sesi tidak sah, sila log masuk semula.';
  end if;
  if v_role <> 'admin' then
    select kod_sekolah into v_kod_sekolah_caller from pengguna where no_kp = p_no_kp;
    if v_kod_sekolah_caller is distinct from p_kod_sekolah then
      select kod_pengelola into v_kod_pengelola from programs where id = p_program_id;
      if v_role <> 'pkk' or v_kod_sekolah_caller is distinct from v_kod_pengelola then
        raise exception 'Akses ditolak - anda hanya boleh urus penyertaan sekolah sendiri (atau semua sekolah jika PKK pengelola program ini).';
      end if;
    end if;
  end if;
  select * into v_prog from programs where id = p_program_id;
  if not found then raise exception 'Program tidak ditemui.'; end if;
  if v_role <> 'admin' and v_prog.sasaran not like '%' || (case when substr(p_kod_sekolah,2,1) = 'E' then 'SM' else 'SR' end) || '%' then
    raise exception 'Program ini khas untuk % sahaja — sekolah anda tidak layak mendaftar.', (case when v_prog.sasaran = 'SM' then 'sekolah menengah' else 'sekolah rendah' end);
  end if;
  if exists (select 1 from jsonb_array_elements(p_rows) r where coalesce(r->>'no_kp_peserta','') ~ '^ID-' or coalesce(r->>'no_kp_guru','') ~ '^ID-') then
    raise exception 'No. KP tidak sah (ID anonim tidak boleh disimpan). Sila muat semula halaman dan cuba lagi.';
  end if;
  select coalesce(jsonb_agg(jsonb_build_object('np', upper(trim(x.nama_peserta)), 'ng', upper(trim(x.nama_guru)),
           'kp', x.no_kp_peserta, 'kg', x.no_kp_guru, 'tg', x.no_tel_guru)), '[]'::jsonb)
    into v_lama from penyertaan x where x.program_id = p_program_id and x.kod_sekolah = p_kod_sekolah;
  delete from penyertaan where program_id = p_program_id and kod_sekolah = p_kod_sekolah;
  insert into penyertaan(program_id, tahun, nama_program, kod_sekolah, nama_sekolah, kategori_penyertaan,
    nama_guru, no_kp_guru, bangsa_guru, jantina_guru, no_tel_guru, nama_peserta, no_kp_peserta, jantina_peserta, bangsa_peserta, tarikh_daftar)
  select p_program_id, v_prog.tahun, v_prog.nama_program, p_kod_sekolah,
    coalesce((select s.nama from sekolah s where s.kod = p_kod_sekolah), r->>'nama_sekolah'), upper(btrim(r->>'kategori_penyertaan')),
    _norm_nama(r->>'nama_guru'),
    _norm_kp(coalesce(nullif(r->>'no_kp_guru',''), (select l->>'kg' from jsonb_array_elements(v_lama) l where l->>'ng' = upper(trim(r->>'nama_guru')) and coalesce(l->>'kg','') <> '' limit 1))),
    nullif(upper(btrim(r->>'bangsa_guru')),''), nullif(upper(btrim(r->>'jantina_guru')),''),
    coalesce(nullif(r->>'no_tel_guru',''), (select l->>'tg' from jsonb_array_elements(v_lama) l where l->>'ng' = upper(trim(r->>'nama_guru')) and coalesce(l->>'tg','') <> '' limit 1)),
    _norm_nama(r->>'nama_peserta'),
    _norm_kp(coalesce(nullif(r->>'no_kp_peserta',''), (select l->>'kp' from jsonb_array_elements(v_lama) l where l->>'np' = upper(trim(r->>'nama_peserta')) and coalesce(l->>'kp','') <> '' limit 1))),
    nullif(upper(btrim(r->>'jantina_peserta')),''), nullif(upper(btrim(r->>'bangsa_peserta')),''), now()
  from jsonb_array_elements(p_rows) r;

  -- Validasi (pengecualian membatalkan keseluruhan transaksi, termasuk padam rekod lama)
  select 'Peserta "'||nama_peserta||'": No. KP mesti 12 digit.' into v_bad from penyertaan
   where program_id = p_program_id and kod_sekolah = p_kod_sekolah and coalesce(nama_peserta,'') <> ''
     and length(regexp_replace(coalesce(no_kp_peserta,''),'\D','','g')) <> 12 limit 1;
  if v_bad is not null then raise exception '%', v_bad; end if;
  select 'Guru "'||nama_guru||'": No. KP mesti 12 digit.' into v_bad from penyertaan
   where program_id = p_program_id and kod_sekolah = p_kod_sekolah and coalesce(nama_guru,'') <> ''
     and coalesce(no_kp_guru,'') <> '' and length(regexp_replace(no_kp_guru,'\D','','g')) <> 12 limit 1;
  if v_bad is not null then raise exception '%', v_bad; end if;
  select 'Peserta "'||nama_peserta||'": jantina mesti LELAKI atau PEREMPUAN.' into v_bad from penyertaan
   where program_id = p_program_id and kod_sekolah = p_kod_sekolah and coalesce(nama_peserta,'') <> ''
     and coalesce(jantina_peserta,'') not in ('LELAKI','PEREMPUAN') limit 1;
  if v_bad is not null then raise exception '%', v_bad; end if;
  select 'Peserta "'||nama_peserta||'" ('||jantina_peserta||') tidak sesuai dengan kategori '||kategori_penyertaan||'.' into v_bad from penyertaan
   where program_id = p_program_id and kod_sekolah = p_kod_sekolah and coalesce(nama_peserta,'') <> ''
     and ((kategori_penyertaan like '%PEREMPUAN%' and jantina_peserta = 'LELAKI')
       or (kategori_penyertaan like '%LELAKI%' and kategori_penyertaan not like '%PEREMPUAN%' and jantina_peserta = 'PEREMPUAN')) limit 1;
  if v_bad is not null then raise exception '%', v_bad; end if;
  select 'Peserta "'||min(nama_peserta)||'" didaftarkan dua kali dalam kategori '||kategori_penyertaan||'.' into v_bad from penyertaan
   where program_id = p_program_id and kod_sekolah = p_kod_sekolah and coalesce(nama_peserta,'') <> ''
   group by kategori_penyertaan, regexp_replace(coalesce(no_kp_peserta,''),'\D','','g') having count(*) > 1 limit 1;
  if v_bad is not null then raise exception '%', v_bad; end if;
end; $$;

-- 3) replace_pencapaian: tahun/nama program/peringkat daripada program; normalisasi nama & KP
create or replace function public.replace_pencapaian(p_program_id text, p_entries jsonb, p_no_kp text, p_token text)
returns void language plpgsql security definer set search_path = public, extensions as $$
declare v_role text; v_kod_sekolah_caller text; v_kod_pengelola text; v_lama jsonb; v_prog programs%rowtype;
begin
  v_role := _sahkan_token(p_no_kp, p_token);
  if v_role is null then
    raise exception 'Sesi tidak sah, sila log masuk semula.';
  end if;
  select * into v_prog from programs where id = p_program_id;
  if not found then raise exception 'Program tidak ditemui.'; end if;
  if v_role <> 'admin' then
    v_kod_pengelola := v_prog.kod_pengelola;
    select kod_sekolah into v_kod_sekolah_caller from pengguna where no_kp = p_no_kp;
    if v_role <> 'pkk' or v_kod_sekolah_caller is distinct from v_kod_pengelola then
      raise exception 'Akses ditolak - hanya PKK sekolah pengelola atau Admin boleh mengurus pencapaian.';
    end if;
  end if;
  if exists (select 1 from jsonb_array_elements(p_entries) e where coalesce(e->>'no_kp_peserta','') ~ '^ID-' or coalesce(e->>'no_kp_guru','') ~ '^ID-') then
    raise exception 'No. KP tidak sah (ID anonim tidak boleh disimpan). Sila muat semula halaman dan cuba lagi.';
  end if;
  select coalesce(jsonb_agg(jsonb_build_object('np', upper(trim(x.nama_peserta)), 'ng', upper(trim(x.nama_guru)),
           'kp', x.no_kp_peserta, 'kg', x.no_kp_guru)), '[]'::jsonb)
    into v_lama from pencapaian x where x.program_id = p_program_id;
  delete from pencapaian where program_id = p_program_id;
  begin
    insert into pencapaian(program_id, tahun, nama_program, peringkat, kategori, tempat,
      nama_sekolah, kod_sekolah, nama_peserta, no_kp_peserta, nama_guru, no_kp_guru, markah)
    select p_program_id, v_prog.tahun, v_prog.nama_program, v_prog.peringkat, upper(btrim(e->>'kategori')),
      e->>'tempat', e->>'nama_sekolah',
      coalesce(
        nullif(upper(trim(e->>'kod_sekolah')), ''),
        (select min(upper(trim(py.kod_sekolah))) from penyertaan py
          where py.program_id = p_program_id
            and upper(trim(py.nama_sekolah)) = upper(trim(e->>'nama_sekolah'))
          having count(distinct upper(trim(py.kod_sekolah))) = 1),
        (select min(s.kod) from sekolah s where upper(trim(s.nama)) = upper(trim(e->>'nama_sekolah')))
      ),
      _norm_nama(e->>'nama_peserta'),
      _norm_kp(coalesce(nullif(e->>'no_kp_peserta',''),
        (select l->>'kp' from jsonb_array_elements(v_lama) l where l->>'np' = upper(trim(e->>'nama_peserta')) and coalesce(l->>'kp','') <> '' limit 1),
        (select py.no_kp_peserta from penyertaan py where py.program_id = p_program_id and upper(trim(py.nama_peserta)) = upper(trim(e->>'nama_peserta')) and coalesce(py.no_kp_peserta,'') <> '' limit 1))),
      _norm_nama(e->>'nama_guru'),
      _norm_kp(coalesce(nullif(e->>'no_kp_guru',''),
        (select l->>'kg' from jsonb_array_elements(v_lama) l where l->>'ng' = upper(trim(e->>'nama_guru')) and coalesce(l->>'kg','') <> '' limit 1))),
      (e->>'markah')::int
    from jsonb_array_elements(p_entries) e;
  exception when unique_violation then
    raise exception 'Terdapat peserta yang sama direkod dua kali untuk kategori yang sama dalam data ini. Sila semak & buang baris pendua sebelum simpan.';
  end;
  update pencapaian pc set nama_sekolah = s.nama
    from sekolah s
    where pc.program_id = p_program_id and s.kod = pc.kod_sekolah and pc.nama_sekolah is distinct from s.nama;
end; $$;

-- 4) Pembersihan data sedia ada (arkib dahulu)
create table if not exists public.arkib_audit_data_20261130 (tbl text, id text, lajur text, nilai_lama text, nilai_baru text, diarkib timestamptz default now());
alter table public.arkib_audit_data_20261130 enable row level security;

insert into arkib_audit_data_20261130(tbl,id,lajur,nilai_lama,nilai_baru)
select 'penyertaan', id, 'nama_peserta', nama_peserta, _norm_nama(nama_peserta) from penyertaan where coalesce(nama_peserta,'')<>'' and nama_peserta is distinct from _norm_nama(nama_peserta)
union all select 'penyertaan', id, 'nama_guru', nama_guru, _norm_nama(nama_guru) from penyertaan where coalesce(nama_guru,'')<>'' and nama_guru is distinct from _norm_nama(nama_guru)
union all select 'penyertaan', id, 'no_kp_peserta', no_kp_peserta, _norm_kp(no_kp_peserta) from penyertaan where coalesce(no_kp_peserta,'')<>'' and no_kp_peserta is distinct from _norm_kp(no_kp_peserta)
union all select 'penyertaan', id, 'no_kp_guru', no_kp_guru, _norm_kp(no_kp_guru) from penyertaan where coalesce(no_kp_guru,'')<>'' and no_kp_guru is distinct from _norm_kp(no_kp_guru)
union all select 'pencapaian', id, 'nama_peserta', nama_peserta, _norm_nama(nama_peserta) from pencapaian where coalesce(nama_peserta,'')<>'' and nama_peserta is distinct from _norm_nama(nama_peserta)
union all select 'pencapaian', id, 'nama_guru', nama_guru, _norm_nama(nama_guru) from pencapaian where coalesce(nama_guru,'')<>'' and nama_guru is distinct from _norm_nama(nama_guru)
union all select 'pencapaian', id, 'no_kp_peserta', no_kp_peserta, _norm_kp(no_kp_peserta) from pencapaian where coalesce(no_kp_peserta,'')<>'' and no_kp_peserta is distinct from _norm_kp(no_kp_peserta)
union all select 'pencapaian', id, 'no_kp_guru', no_kp_guru, _norm_kp(no_kp_guru) from pencapaian where coalesce(btrim(no_kp_guru),'')<>'' and no_kp_guru is distinct from _norm_kp(no_kp_guru)
union all select 'pencapaian', c.id, 'nama_program', c.nama_program, g.nama_program from pencapaian c join programs g on g.id=c.program_id where c.nama_program is distinct from g.nama_program
union all select 'programs', g.id, 'kod_pengelola', g.kod_pengelola, s.kod from programs g join sekolah s on upper(s.kod)=upper(replace(g.kod_pengelola,' ','')) where g.kod_pengelola is distinct from s.kod;

update penyertaan set nama_peserta=_norm_nama(nama_peserta) where coalesce(nama_peserta,'')<>'' and nama_peserta is distinct from _norm_nama(nama_peserta);
update penyertaan set nama_guru=_norm_nama(nama_guru) where coalesce(nama_guru,'')<>'' and nama_guru is distinct from _norm_nama(nama_guru);
update penyertaan set no_kp_peserta=_norm_kp(no_kp_peserta) where coalesce(no_kp_peserta,'')<>'' and no_kp_peserta is distinct from _norm_kp(no_kp_peserta);
update penyertaan set no_kp_guru=_norm_kp(no_kp_guru) where coalesce(no_kp_guru,'')<>'' and no_kp_guru is distinct from _norm_kp(no_kp_guru);
update pencapaian set nama_peserta=_norm_nama(nama_peserta) where coalesce(nama_peserta,'')<>'' and nama_peserta is distinct from _norm_nama(nama_peserta);
update pencapaian set nama_guru=_norm_nama(nama_guru) where coalesce(nama_guru,'')<>'' and nama_guru is distinct from _norm_nama(nama_guru);
update pencapaian set no_kp_peserta=_norm_kp(no_kp_peserta) where coalesce(no_kp_peserta,'')<>'' and no_kp_peserta is distinct from _norm_kp(no_kp_peserta);
update pencapaian set no_kp_guru=_norm_kp(no_kp_guru) where coalesce(btrim(no_kp_guru),'')<>'' and no_kp_guru is distinct from _norm_kp(no_kp_guru);
update pencapaian c set nama_program=g.nama_program from programs g where g.id=c.program_id and c.nama_program is distinct from g.nama_program;
update programs g set kod_pengelola=s.kod from sekolah s where upper(s.kod)=upper(replace(g.kod_pengelola,' ','')) and g.kod_pengelola is distinct from s.kod;
