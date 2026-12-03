-- =====================================================================================================
-- 20261204 — ID MURID & GURU, KEHADIRAN (QR), URUS SETIA PROGRAM, REKOD IBU BAPA, SIJIL, TAKWIM, TELEGRAM
-- =====================================================================================================
-- Prinsip:
--   * TAMBAHAN SAHAJA. Tiada lajur/jadual sedia ada diubah atau dipadam. Satu trigger AFTER baharu pada
--     `penyertaan` (auto-daftar murid/guru). Pencapaian disahkan melalui `replace_pencapaian` sedia ada.
--   * Semua jadual baharu: RLS aktif TANPA polisi = tolak semua akses terus. Akses melalui RPC sahaja.
--   * Pengesahan pengguna webapp = `_sahkan_token(no_kp, token)` (sama seperti RPC lain).
--   * Urus setia program = TIADA akaun. PIN 6 digit per program -> token sesi (hash disimpan).
--   * Ibu bapa = token rawak 24 aksara per murid (link peribadi). QR & link TIDAK membawa No. KP.
--   * ID kekal: murid `SB-YY-NNNNN-C`, guru `SG-YY-NNNNN-C` (C = digit semak Luhn).
-- Laksana: Supabase SQL editor (seperti migrasi lain). Ujian: tools/uji-idm-sql.mjs (PGlite, tempatan).
-- =====================================================================================================

-- ---------- 0. Rahsia & jujukan ------------------------------------------------------------------------
insert into app_secrets(key, value)
select 'sijil_salt', encode(extensions.gen_random_bytes(32), 'hex')
where not exists (select 1 from app_secrets where key = 'sijil_salt');

create sequence if not exists idm_siri_murid;
create sequence if not exists idm_siri_guru;

-- ---------- 1. Fungsi bantu ----------------------------------------------------------------------------
-- Digit semak Luhn bagi rentetan digit (aksara bukan digit diabaikan).
create or replace function public._luhn_digit(p text)
returns int language plpgsql immutable set search_path = public as $$
declare d text := regexp_replace(coalesce(p,''), '\D', '', 'g'); s int := 0; x int; dbl boolean := true; i int;
begin
  for i in reverse length(d)..1 loop
    x := substr(d, i, 1)::int;
    if dbl then x := x * 2; if x > 9 then x := x - 9; end if; end if;
    s := s + x; dbl := not dbl;
  end loop;
  return (10 - s % 10) % 10;
end $$;

-- Sah format + digit semak. 'SB-26-00057-4' / 'SG-26-00012-7'
create or replace function public._idm_sah(p text)
returns boolean language sql immutable set search_path = public as $$
  select coalesce(p, '') ~ '^S[BG]-[0-9]{2}-[0-9]{5}-[0-9]$'
     and _luhn_digit(substr(p, 4, 2) || substr(p, 7, 5)) = substr(p, 13, 1)::int
$$;

create or replace function public._idm_jana(p_awalan text)
returns text language plpgsql volatile security definer set search_path = public as $$
declare yy text := to_char(now() at time zone 'Asia/Kuala_Lumpur', 'YY'); n bigint; badan text;
begin
  n := case when p_awalan = 'SG' then nextval('idm_siri_guru') else nextval('idm_siri_murid') end;
  if n > 99999 then raise exception 'Nombor siri ID habis (%).', p_awalan; end if;
  badan := yy || lpad(n::text, 5, '0');
  return p_awalan || '-' || yy || '-' || lpad(n::text, 5, '0') || '-' || _luhn_digit(badan);
end $$;

-- Jantina daripada No. KP (digit akhir: ganjil = lelaki, genap = perempuan). Null jika KP bukan 12 digit.
create or replace function public._kp_jantina(p text)
returns text language sql immutable set search_path = public as $$
  select case when length(regexp_replace(coalesce(p,''), '\D', '', 'g')) <> 12 then null
              when right(regexp_replace(p, '\D', '', 'g'), 1)::int % 2 = 1 then 'LELAKI' else 'PEREMPUAN' end
$$;

-- Tarikh lahir daripada No. KP (YYMMDD). Abad: YY > tahun semasa -> 19YY.
create or replace function public._kp_tarikh_lahir(p text)
returns date language plpgsql stable set search_path = public as $$
declare d text := regexp_replace(coalesce(p,''), '\D', '', 'g'); yy int; th int;
begin
  if length(d) <> 12 then return null; end if;
  yy := substr(d, 1, 2)::int;
  th := case when yy > (extract(year from now())::int % 100) then 1900 + yy else 2000 + yy end;
  return make_date(th, substr(d, 3, 2)::int, substr(d, 5, 2)::int);
exception when others then return null;
end $$;

create or replace function public._kp_topeng(p text)
returns text language sql immutable set search_path = public as $$
  select case when length(regexp_replace(coalesce(p,''), '\D', '', 'g')) = 12
    then '******-' || substr(regexp_replace(p, '\D', '', 'g'), 7, 2) || '-' || right(regexp_replace(p, '\D', '', 'g'), 4)
    else '' end
$$;

create or replace function public._kp_sah12(p text)
returns boolean language sql immutable set search_path = public as $$
  select coalesce(_norm_kp(p), '') ~ '^[0-9]{6}-[0-9]{2}-[0-9]{4}$'
$$;

create or replace function public._token_rawak(p_bait int default 18)
returns text language sql volatile set search_path = public, extensions as $$
  select translate(encode(extensions.gen_random_bytes(p_bait), 'base64'), '+/=', '-_')
$$;

-- Maklumat pemanggil webapp (peranan + sekolah). Null jika token tidak sah.
create or replace function public._idm_pemanggil(p_no_kp text, p_token text)
returns table(o_role text, o_kod text, o_nama text)
language plpgsql security definer set search_path = public, extensions as $$
declare v_role text;
begin
  v_role := _sahkan_token(p_no_kp, p_token);
  if v_role is null then raise exception 'Sesi tidak sah, sila log masuk semula.'; end if;
  return query select v_role, upper(trim(coalesce(pg.kod_sekolah, ''))), coalesce(pg.nama, '')
    from pengguna pg where pg.no_kp = p_no_kp;
end $$;

-- ---------- 2. Jadual induk murid & guru ---------------------------------------------------------------
create table if not exists public.murid (
  id            text primary key check (_idm_sah(id) and left(id, 2) = 'SB'),
  no_kp         text not null unique check (no_kp ~ '^[0-9]{6}-[0-9]{2}-[0-9]{4}$'),
  nama          text not null,
  jantina       text check (jantina in ('LELAKI', 'PEREMPUAN')),
  bangsa        text,
  tarikh_lahir  date,
  kod_sekolah   text,
  tahun_ting    text,                -- 'TAHUN 4', 'TINGKATAN 2'
  kelas         text,
  status        text not null default 'AKTIF' check (status in ('AKTIF', 'PINDAH', 'PINDAH_KELUAR', 'TAMAT')),
  token_ibubapa text not null unique default _token_rawak(18),
  sumber        text not null default 'MANUAL',   -- MANUAL / PENYERTAAN / IMPORT
  dibuat        timestamptz not null default now(),
  dikemaskini   timestamptz not null default now()
);
create index if not exists murid_kod_sekolah_idx on public.murid (kod_sekolah, status);
alter table public.murid enable row level security;

create table if not exists public.guru (
  id            text primary key check (_idm_sah(id) and left(id, 2) = 'SG'),
  no_kp         text not null unique check (no_kp ~ '^[0-9]{6}-[0-9]{2}-[0-9]{4}$'),
  nama          text not null,
  jantina       text check (jantina in ('LELAKI', 'PEREMPUAN')),
  bangsa        text,
  no_tel        text,
  emel          text,
  kod_sekolah   text,
  status        text not null default 'AKTIF' check (status in ('AKTIF', 'PINDAH', 'PINDAH_KELUAR', 'BERSARA')),
  sumber        text not null default 'MANUAL',
  dibuat        timestamptz not null default now(),
  dikemaskini   timestamptz not null default now()
);
create index if not exists guru_kod_sekolah_idx on public.guru (kod_sekolah, status);
alter table public.guru enable row level security;

-- ---------- 3. Takwim (jadual trigger per program) -----------------------------------------------------
create table if not exists public.program_jadual (
  program_id          text primary key references public.programs(id) on delete cascade,
  status_takwim       text not null default 'CADANGAN' check (status_takwim in ('CADANGAN', 'DISAHKAN', 'BATAL')),
  hari_buka           int not null default 30 check (hari_buka between 1 and 180),
  hari_tutup          int not null default 7  check (hari_tutup between 0 and 60),
  hari_lantik         int not null default 5  check (hari_lantik between 0 and 60),
  hari_ingat          int not null default 1  check (hari_ingat between 0 and 14),
  hari_pencapaian     int not null default 3  check (hari_pencapaian between 0 and 60),
  hari_sahkan         int not null default 7  check (hari_sahkan between 0 and 90),
  keputusan_disahkan  boolean not null default false,
  disahkan_oleh       text,
  disahkan_pada       timestamptz,
  dikemaskini         timestamptz not null default now(),
  dikemaskini_oleh    text
);
alter table public.program_jadual enable row level security;

-- ---------- 4. Urus setia (tanpa akaun) ----------------------------------------------------------------
create table if not exists public.program_urus_setia (
  id           uuid primary key default gen_random_uuid(),
  program_id   text not null references public.programs(id) on delete cascade,
  nama         text not null,
  pin_hash     text not null,
  sah_hingga   timestamptz not null,
  dibatalkan   boolean not null default false,
  dilantik_oleh text,
  dibuat       timestamptz not null default now()
);
create index if not exists pus_program_idx on public.program_urus_setia (program_id);
alter table public.program_urus_setia enable row level security;

create table if not exists public.urus_setia_sesi (
  token_hash  text primary key,
  us_id       uuid not null references public.program_urus_setia(id) on delete cascade,
  tamat       timestamptz not null,
  peranti     text,
  dibuat      timestamptz not null default now()
);
alter table public.urus_setia_sesi enable row level security;

-- ---------- 5. Kehadiran & draf pencapaian -------------------------------------------------------------
-- id_orang = ID murid/guru (SB-/SG-), atau ID anonim penyertaan ('ID-…') bagi peserta tanpa No. KP sah.
create table if not exists public.program_kehadiran (
  program_id  text not null references public.programs(id) on delete cascade,
  id_orang    text not null,
  jenis       text not null check (jenis in ('MURID', 'GURU')),
  kaedah      text not null check (kaedah in ('QR', 'TAIP', 'NAMA', 'ADMIN')),
  ganti       boolean not null default false,
  masa_imbas  timestamptz not null,
  diterima    timestamptz not null default now(),
  oleh        text,
  peranti     text,
  primary key (program_id, id_orang)
);
alter table public.program_kehadiran enable row level security;

create table if not exists public.pencapaian_draf (
  id          uuid primary key default gen_random_uuid(),
  program_id  text not null references public.programs(id) on delete cascade,
  kategori    text not null,
  tempat      text not null check (tempat in ('TEMPAT PERTAMA', 'TEMPAT KEDUA', 'TEMPAT KETIGA', 'TEMPAT KEEMPAT', 'TEMPAT KELIMA')),
  id_orang    text not null,
  oleh        text,
  dibuat      timestamptz not null default now(),
  unique (program_id, kategori, id_orang)
);
alter table public.pencapaian_draf enable row level security;

-- ---------- 6. Notifikasi, Telegram, tetapan sijil -----------------------------------------------------
create table if not exists public.notifikasi (
  id             bigserial primary key,
  program_id     text references public.programs(id) on delete cascade,
  jenis          text not null,              -- BUKA / TUTUP / LANTIK / INGAT / PENCAPAIAN / SAHKAN
  sasaran_jenis  text not null check (sasaran_jenis in ('DAERAH', 'SEKOLAH', 'ADMIN')),
  sasaran_kod    text,                       -- kod sekolah bagi SEKOLAH
  mesej          text not null,
  dibuat         timestamptz not null default now(),
  tg_dihantar    timestamptz,
  tg_ralat       text,
  unique (program_id, jenis)
);
alter table public.notifikasi enable row level security;

create table if not exists public.telegram_pautan (
  no_kp       text primary key,
  chat_id     bigint not null,
  disambung   timestamptz not null default now()
);
alter table public.telegram_pautan enable row level security;

create table if not exists public.telegram_kod (
  kod    text primary key,
  no_kp  text not null,
  tamat  timestamptz not null
);
alter table public.telegram_kod enable row level security;

create table if not exists public.sijil_tetapan (
  kunci        text primary key,              -- 'tandatangan'
  nilai        jsonb not null,                -- {aktif, imej (data URL PNG), nama, jawatan}
  dikemaskini  timestamptz not null default now(),
  oleh         text
);
alter table public.sijil_tetapan enable row level security;

-- =====================================================================================================
-- 7. AUTO-DAFTAR daripada penyertaan (borang lama terus mengisi pangkalan data baharu)
-- =====================================================================================================
create or replace function public._idm_auto_daftar()
returns trigger language plpgsql security definer set search_path = public, extensions as $$
declare kp text;
begin
  -- Semak wujud DAHULU supaya nombor siri tidak dibazirkan setiap kali borang dihantar semula.
  kp := _norm_kp(new.no_kp_peserta);
  if _kp_sah12(kp) and coalesce(btrim(new.nama_peserta), '') <> '' and not exists (select 1 from murid where no_kp = kp) then
    insert into murid(id, no_kp, nama, jantina, bangsa, tarikh_lahir, kod_sekolah, sumber)
    values (_idm_jana('SB'), kp, _norm_nama(new.nama_peserta),
            coalesce(_kp_jantina(kp), nullif(upper(btrim(new.jantina_peserta)), '')),
            nullif(upper(btrim(new.bangsa_peserta)), ''), _kp_tarikh_lahir(kp),
            nullif(upper(btrim(new.kod_sekolah)), ''), 'PENYERTAAN')
    on conflict (no_kp) do nothing;
  end if;
  kp := _norm_kp(new.no_kp_guru);
  if _kp_sah12(kp) and coalesce(btrim(new.nama_guru), '') <> '' and not exists (select 1 from guru where no_kp = kp) then
    insert into guru(id, no_kp, nama, jantina, bangsa, no_tel, kod_sekolah, sumber)
    values (_idm_jana('SG'), kp, _norm_nama(new.nama_guru),
            coalesce(_kp_jantina(kp), nullif(upper(btrim(new.jantina_guru)), '')),
            nullif(upper(btrim(new.bangsa_guru)), ''), nullif(btrim(new.no_tel_guru), ''),
            nullif(upper(btrim(new.kod_sekolah)), ''), 'PENYERTAAN')
    on conflict (no_kp) do nothing;
  end if;
  return null;
exception when others then
  -- Jangan sekali-kali menggagalkan penyertaan kerana pangkalan data ID.
  raise warning '_idm_auto_daftar: %', sqlerrm;
  return null;
end $$;

drop trigger if exists trg_idm_auto_daftar on public.penyertaan;
create trigger trg_idm_auto_daftar after insert or update of no_kp_peserta, no_kp_guru on public.penyertaan
  for each row execute function public._idm_auto_daftar();

-- Jana pangkalan data daripada SEMUA penyertaan sedia ada (admin; selamat diulang).
create or replace function public.idm_jana_dari_penyertaan(p_no_kp text, p_token text)
returns jsonb language plpgsql security definer set search_path = public, extensions as $$
declare r record; nm int; ng int;
begin
  select * into r from _idm_pemanggil(p_no_kp, p_token);
  if r.o_role <> 'admin' then raise exception 'Akses ditolak - admin sahaja.'; end if;
  select count(*) into nm from murid; select count(*) into ng from guru;

  insert into murid(id, no_kp, nama, jantina, bangsa, tarikh_lahir, kod_sekolah, sumber)
  select _idm_jana('SB'), x.kp, x.nama, coalesce(_kp_jantina(x.kp), x.jan), x.bangsa, _kp_tarikh_lahir(x.kp), x.kod, 'PENYERTAAN'
  from (
    select distinct on (_norm_kp(py.no_kp_peserta)) _norm_kp(py.no_kp_peserta) kp, _norm_nama(py.nama_peserta) nama,
      nullif(upper(btrim(py.jantina_peserta)), '') jan, nullif(upper(btrim(py.bangsa_peserta)), '') bangsa,
      nullif(upper(btrim(py.kod_sekolah)), '') kod
    from penyertaan py
    where _kp_sah12(py.no_kp_peserta) and coalesce(btrim(py.nama_peserta), '') <> ''
    order by _norm_kp(py.no_kp_peserta), py.tarikh_daftar desc nulls last
  ) x
  where not exists (select 1 from murid m where m.no_kp = x.kp)
  order by x.kod, x.nama;

  insert into guru(id, no_kp, nama, jantina, bangsa, no_tel, kod_sekolah, sumber)
  select _idm_jana('SG'), x.kp, x.nama, coalesce(_kp_jantina(x.kp), x.jan), x.bangsa, x.tel, x.kod, 'PENYERTAAN'
  from (
    select distinct on (_norm_kp(py.no_kp_guru)) _norm_kp(py.no_kp_guru) kp, _norm_nama(py.nama_guru) nama,
      nullif(upper(btrim(py.jantina_guru)), '') jan, nullif(upper(btrim(py.bangsa_guru)), '') bangsa,
      nullif(btrim(py.no_tel_guru), '') tel, nullif(upper(btrim(py.kod_sekolah)), '') kod
    from penyertaan py
    where _kp_sah12(py.no_kp_guru) and coalesce(btrim(py.nama_guru), '') <> ''
    order by _norm_kp(py.no_kp_guru), py.tarikh_daftar desc nulls last
  ) x
  where not exists (select 1 from guru g where g.no_kp = x.kp)
  order by x.kod, x.nama;

  return jsonb_build_object('murid_baharu', (select count(*) from murid) - nm, 'guru_baharu', (select count(*) from guru) - ng,
                            'murid_jumlah', (select count(*) from murid), 'guru_jumlah', (select count(*) from guru));
end $$;

-- =====================================================================================================
-- 8. PENGURUSAN DATA MURID & GURU (webapp)
-- =====================================================================================================
-- Senarai mengikut sekolah. Guru/PKK: sekolah sendiri sahaja. Bangsa & KP penuh: admin sahaja.
create or replace function public.idm_senarai(p_no_kp text, p_token text, p_jenis text, p_kod_sekolah text)
returns jsonb language plpgsql security definer set search_path = public, extensions as $$
declare r record; kod text := upper(btrim(coalesce(p_kod_sekolah, ''))); adm boolean;
begin
  select * into r from _idm_pemanggil(p_no_kp, p_token);
  adm := r.o_role = 'admin';
  if not adm then kod := r.o_kod; end if;
  if kod = '' then raise exception 'Kod sekolah diperlukan.'; end if;
  if upper(p_jenis) = 'GURU' then
    return coalesce((select jsonb_agg(jsonb_build_object('id', g.id, 'nama', g.nama,
        'kp', case when adm then g.no_kp else _kp_topeng(g.no_kp) end, 'jantina', g.jantina,
        'bangsa', case when adm then g.bangsa end, 'no_tel', g.no_tel, 'emel', g.emel,
        'kod_sekolah', g.kod_sekolah, 'status', g.status) order by g.status, g.nama)
      from guru g where g.kod_sekolah = kod), '[]'::jsonb);
  end if;
  return coalesce((select jsonb_agg(jsonb_build_object('id', m.id, 'nama', m.nama,
      'kp', case when adm then m.no_kp else _kp_topeng(m.no_kp) end, 'jantina', m.jantina,
      'bangsa', case when adm then m.bangsa end, 'tarikh_lahir', m.tarikh_lahir,
      'kod_sekolah', m.kod_sekolah, 'tahun_ting', m.tahun_ting, 'kelas', m.kelas, 'status', m.status,
      'token', m.token_ibubapa, 'sumber', m.sumber) order by m.status, m.tahun_ting, m.kelas, m.nama)
    from murid m where m.kod_sekolah = kod), '[]'::jsonb);
end $$;

-- Import / kemas kini pukal (tampal dari APDM/Excel). Kunci = No. KP. Bukan admin: dipaksa ke sekolah sendiri.
-- p_senarai: [{nama, kp, bangsa?, tahun_ting?, kelas?, kod_sekolah?, no_tel?, emel?}]
create or replace function public.idm_simpan(p_no_kp text, p_token text, p_jenis text, p_senarai jsonb)
returns jsonb language plpgsql security definer set search_path = public, extensions as $$
declare r record; e jsonb; kp text; kod text; baru int := 0; kemas int := 0; tolak jsonb := '[]'::jsonb; ada record; guruj boolean := upper(p_jenis) = 'GURU';
begin
  select * into r from _idm_pemanggil(p_no_kp, p_token);
  if r.o_role not in ('admin', 'pkk', 'guru') then raise exception 'Akses ditolak.'; end if;
  if jsonb_typeof(p_senarai) <> 'array' or jsonb_array_length(p_senarai) > 2000 then raise exception 'Senarai tidak sah (maks 2000 baris).'; end if;
  for e in select * from jsonb_array_elements(p_senarai) loop
    kp := _norm_kp(e->>'kp');
    kod := case when r.o_role = 'admin' then coalesce(nullif(upper(btrim(e->>'kod_sekolah')), ''), r.o_kod) else r.o_kod end;
    if not _kp_sah12(kp) or coalesce(btrim(e->>'nama'), '') = '' then
      tolak := tolak || jsonb_build_object('nama', e->>'nama', 'sebab', 'Nama atau No. KP tidak sah'); continue;
    end if;
    if guruj then
      select id, kod_sekolah into ada from guru where no_kp = kp;
      if found then
        if r.o_role <> 'admin' and coalesce(ada.kod_sekolah, '') not in ('', r.o_kod) then
          tolak := tolak || jsonb_build_object('nama', e->>'nama', 'sebab', 'Berdaftar di sekolah lain (' || ada.kod_sekolah || '). Hubungi admin daerah.'); continue;
        end if;
        update guru set nama = _norm_nama(e->>'nama'), bangsa = coalesce(nullif(upper(btrim(e->>'bangsa')), ''), bangsa),
          no_tel = coalesce(nullif(btrim(e->>'no_tel'), ''), no_tel), emel = coalesce(nullif(lower(btrim(e->>'emel')), ''), emel),
          kod_sekolah = kod, status = 'AKTIF', dikemaskini = now() where id = ada.id;
        kemas := kemas + 1;
      else
        insert into guru(id, no_kp, nama, jantina, bangsa, no_tel, emel, kod_sekolah, sumber)
        values (_idm_jana('SG'), kp, _norm_nama(e->>'nama'), _kp_jantina(kp), nullif(upper(btrim(e->>'bangsa')), ''),
                nullif(btrim(e->>'no_tel'), ''), nullif(lower(btrim(e->>'emel')), ''), kod, 'IMPORT');
        baru := baru + 1;
      end if;
    else
      select id, kod_sekolah into ada from murid where no_kp = kp;
      if found then
        if r.o_role <> 'admin' and coalesce(ada.kod_sekolah, '') not in ('', r.o_kod) then
          tolak := tolak || jsonb_build_object('nama', e->>'nama', 'sebab', 'Berdaftar di sekolah lain (' || ada.kod_sekolah || '). Minta sekolah asal tanda PINDAH atau hubungi admin daerah.'); continue;
        end if;
        update murid set nama = _norm_nama(e->>'nama'), bangsa = coalesce(nullif(upper(btrim(e->>'bangsa')), ''), bangsa),
          tahun_ting = coalesce(nullif(upper(btrim(e->>'tahun_ting')), ''), tahun_ting), kelas = coalesce(nullif(upper(btrim(e->>'kelas')), ''), kelas),
          kod_sekolah = kod, status = 'AKTIF', dikemaskini = now() where id = ada.id;
        kemas := kemas + 1;
      else
        insert into murid(id, no_kp, nama, jantina, bangsa, tarikh_lahir, kod_sekolah, tahun_ting, kelas, sumber)
        values (_idm_jana('SB'), kp, _norm_nama(e->>'nama'), _kp_jantina(kp), nullif(upper(btrim(e->>'bangsa')), ''), _kp_tarikh_lahir(kp),
                kod, nullif(upper(btrim(e->>'tahun_ting')), ''), nullif(upper(btrim(e->>'kelas')), ''), 'IMPORT');
        baru := baru + 1;
      end if;
    end if;
  end loop;
  return jsonb_build_object('baharu', baru, 'dikemaskini', kemas, 'ditolak', tolak);
end $$;

-- Tukar status (PINDAH melepaskan murid supaya sekolah baharu boleh mengambilnya).
create or replace function public.idm_status(p_no_kp text, p_token text, p_id text, p_status text)
returns void language plpgsql security definer set search_path = public, extensions as $$
declare r record; kod text; st text := upper(btrim(p_status));
begin
  select * into r from _idm_pemanggil(p_no_kp, p_token);
  if left(p_id, 2) = 'SG' then select kod_sekolah into kod from guru where id = p_id; else select kod_sekolah into kod from murid where id = p_id; end if;
  if not found then raise exception 'ID tidak ditemui.'; end if;
  if r.o_role <> 'admin' and (r.o_role not in ('pkk', 'guru') or coalesce(kod, '') <> r.o_kod) then raise exception 'Akses ditolak.'; end if;
  if left(p_id, 2) = 'SG' then update guru set status = st, dikemaskini = now() where id = p_id;
  else update murid set status = st, dikemaskini = now() where id = p_id; end if;
end $$;

-- Jana semula token ibu bapa (link lama terus mati).
create or replace function public.idm_token_baharu(p_no_kp text, p_token text, p_id text)
returns text language plpgsql security definer set search_path = public, extensions as $$
declare r record; kod text; t text;
begin
  select * into r from _idm_pemanggil(p_no_kp, p_token);
  select kod_sekolah into kod from murid where id = p_id;
  if not found then raise exception 'ID tidak ditemui.'; end if;
  if r.o_role <> 'admin' and coalesce(kod, '') <> r.o_kod then raise exception 'Akses ditolak.'; end if;
  t := _token_rawak(18);
  update murid set token_ibubapa = t, dikemaskini = now() where id = p_id;
  return t;
end $$;

-- Cari ikut ID untuk borang penyertaan (pulangkan No. KP SEBENAR supaya borang lama berfungsi).
-- Guru/PKK: sekolah sendiri sahaja. Admin: semua.
create or replace function public.idm_cari(p_no_kp text, p_token text, p_ids text[])
returns jsonb language plpgsql security definer set search_path = public, extensions as $$
declare r record;
begin
  select * into r from _idm_pemanggil(p_no_kp, p_token);
  if coalesce(array_length(p_ids, 1), 0) > 300 then raise exception 'Terlalu banyak ID (maks 300).'; end if;
  return jsonb_build_object(
    'murid', coalesce((select jsonb_agg(jsonb_build_object('id', m.id, 'nama', m.nama, 'kp', m.no_kp, 'jantina', m.jantina,
               'bangsa', m.bangsa, 'kod_sekolah', m.kod_sekolah, 'tahun_ting', m.tahun_ting, 'status', m.status))
             from murid m where m.id = any(p_ids) and (r.o_role = 'admin' or m.kod_sekolah = r.o_kod)), '[]'::jsonb),
    'guru', coalesce((select jsonb_agg(jsonb_build_object('id', g.id, 'nama', g.nama, 'kp', g.no_kp, 'jantina', g.jantina,
               'bangsa', g.bangsa, 'no_tel', g.no_tel, 'kod_sekolah', g.kod_sekolah, 'status', g.status))
             from guru g where g.id = any(p_ids) and (r.o_role = 'admin' or g.kod_sekolah = r.o_kod)), '[]'::jsonb),
    'tidak_dibenar', coalesce((select jsonb_agg(x) from unnest(p_ids) x
             where _idm_sah(x) and not exists (select 1 from murid m where m.id = x and (r.o_role = 'admin' or m.kod_sekolah = r.o_kod))
               and not exists (select 1 from guru g where g.id = x and (r.o_role = 'admin' or g.kod_sekolah = r.o_kod))), '[]'::jsonb));
end $$;

create or replace function public.idm_statistik(p_no_kp text, p_token text)
returns jsonb language plpgsql security definer set search_path = public, extensions as $$
declare r record;
begin
  select * into r from _idm_pemanggil(p_no_kp, p_token);
  if r.o_role <> 'admin' then raise exception 'Akses ditolak - admin sahaja.'; end if;
  return jsonb_build_object(
    'murid', (select count(*) from murid where status = 'AKTIF'), 'guru', (select count(*) from guru where status = 'AKTIF'),
    'sekolah', coalesce((select jsonb_agg(x order by x->>'kod') from (
        select jsonb_build_object('kod', s.kod, 'nama', s.nama,
          'murid', (select count(*) from murid m where m.kod_sekolah = s.kod and m.status = 'AKTIF'),
          'guru', (select count(*) from guru g where g.kod_sekolah = s.kod and g.status = 'AKTIF')) x from sekolah s) z), '[]'::jsonb),
    'tanpa_kp_sah', (select count(*) from penyertaan py where coalesce(py.nama_peserta, '') <> '' and not _kp_sah12(py.no_kp_peserta)));
end $$;

-- =====================================================================================================
-- 9. URUS SETIA PROGRAM
-- =====================================================================================================
-- Lantik: pulangkan PIN SEKALI sahaja. Sah hingga 2 hari selepas tarikh program (min: 3 hari dari sekarang).
create or replace function public.us_lantik(p_no_kp text, p_token text, p_program_id text, p_nama text)
returns jsonb language plpgsql security definer set search_path = public, extensions as $$
declare pin text; tamat timestamptz; t date; nid uuid;
begin
  if not _boleh_urus_program(p_no_kp, p_token, p_program_id) then
    raise exception 'Akses ditolak - hanya PKK sekolah pengelola atau Admin.';
  end if;
  if coalesce(btrim(p_nama), '') = '' then raise exception 'Nama urus setia diperlukan.'; end if;
  begin select nullif(tarikh, '')::date into t from programs where id = p_program_id; exception when others then t := null; end;
  tamat := greatest(coalesce((t + 3)::timestamp at time zone 'Asia/Kuala_Lumpur', now()), now() + interval '3 days');
  pin := lpad(((('x' || encode(gen_random_bytes(4), 'hex'))::bit(32)::bigint) % 1000000)::text, 6, '0');
  insert into program_urus_setia(program_id, nama, pin_hash, sah_hingga, dilantik_oleh)
  values (p_program_id, _norm_nama(p_nama), crypt(pin, gen_salt('bf', 8)), tamat, p_no_kp) returning id into nid;
  insert into program_jadual(program_id) values (p_program_id) on conflict do nothing;
  return jsonb_build_object('id', nid, 'pin', pin, 'sah_hingga', tamat);
end $$;

create or replace function public.us_senarai_lantikan(p_no_kp text, p_token text, p_program_id text)
returns jsonb language plpgsql security definer set search_path = public, extensions as $$
begin
  if not _boleh_urus_program(p_no_kp, p_token, p_program_id) then raise exception 'Akses ditolak.'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('id', u.id, 'nama', u.nama, 'sah_hingga', u.sah_hingga, 'dibatalkan', u.dibatalkan,
      'aktif', not u.dibatalkan and u.sah_hingga > now(), 'dibuat', u.dibuat,
      'imbasan', (select count(*) from program_kehadiran k where k.program_id = u.program_id and k.oleh = u.nama)) order by u.dibuat desc)
    from program_urus_setia u where u.program_id = p_program_id), '[]'::jsonb);
end $$;

create or replace function public.us_batal(p_no_kp text, p_token text, p_us_id uuid)
returns void language plpgsql security definer set search_path = public, extensions as $$
declare pid text;
begin
  select program_id into pid from program_urus_setia where id = p_us_id;
  if not found or not _boleh_urus_program(p_no_kp, p_token, pid) then raise exception 'Akses ditolak.'; end if;
  update program_urus_setia set dibatalkan = true where id = p_us_id;
  delete from urus_setia_sesi where us_id = p_us_id;
end $$;

-- Log masuk urus setia (tanpa akaun). Kunci 15 min selepas 5 PIN salah per program; had 20 permintaan/min/IP.
create or replace function public.us_masuk(p_program_id text, p_pin text, p_peranti text default null)
returns jsonb language plpgsql security definer set search_path = public, extensions as $$
declare k text := 'us:' || coalesce(p_program_id, ''); u program_urus_setia%rowtype; tok text; pr programs%rowtype;
begin
  perform _had_kadar('usip:' || _ip_klien(), 20);
  perform _semak_kunci(k);
  select * into u from program_urus_setia
   where program_id = p_program_id and not dibatalkan and sah_hingga > now() and pin_hash = crypt(coalesce(p_pin, ''), pin_hash)
   order by dibuat desc limit 1;
  if not found then
    perform _rekod_gagal(k, 5, 15);
    raise exception 'PIN tidak sah atau telah tamat.';
  end if;
  perform _reset_cuba(k);
  tok := encode(gen_random_bytes(32), 'hex');
  insert into urus_setia_sesi(token_hash, us_id, tamat, peranti)
  values (encode(digest(tok, 'sha256'), 'hex'), u.id, u.sah_hingga, left(p_peranti, 120));
  select * into pr from programs where id = p_program_id;
  return jsonb_build_object('token', tok, 'nama', u.nama, 'tamat', u.sah_hingga, 'program_id', pr.id, 'nama_program', pr.nama_program);
end $$;

create or replace function public._us_sesi(p_token text)
returns program_urus_setia language plpgsql security definer set search_path = public, extensions as $$
declare u program_urus_setia%rowtype;
begin
  select pus.* into u from urus_setia_sesi s join program_urus_setia pus on pus.id = s.us_id
   where s.token_hash = encode(digest(coalesce(p_token, ''), 'sha256'), 'hex')
     and s.tamat > now() and not pus.dibatalkan and pus.sah_hingga > now();
  if not found then raise exception 'SESI_URUS_SETIA_TAMAT'; end if;
  return u;
end $$;

-- Senarai peserta program (minimum: tiada No. KP, tiada bangsa) untuk disimpan luar talian.
create or replace function public._prog_peserta(p_program_id text)
returns table(o_id text, o_jenis text, o_nama text, o_kod text, o_sekolah text, o_kategori text[])
language sql stable security definer set search_path = public, extensions as $$
  with py as (select * from penyertaan where program_id = p_program_id)
  select coalesce(m.id, py.id_peserta), 'MURID', max(_norm_nama(py.nama_peserta)), max(upper(btrim(py.kod_sekolah))), max(py.nama_sekolah),
         array_agg(distinct upper(btrim(py.kategori_penyertaan))) filter (where coalesce(py.kategori_penyertaan, '') <> '')
    from py left join murid m on m.no_kp = _norm_kp(py.no_kp_peserta)
   where coalesce(btrim(py.nama_peserta), '') <> '' and coalesce(m.id, py.id_peserta) is not null
   group by coalesce(m.id, py.id_peserta)
  union all
  select coalesce(g.id, py.id_guru), 'GURU', max(_norm_nama(py.nama_guru)), max(upper(btrim(py.kod_sekolah))), max(py.nama_sekolah), array['GURU']
    from py left join guru g on g.no_kp = _norm_kp(py.no_kp_guru)
   where coalesce(btrim(py.nama_guru), '') <> '' and coalesce(g.id, py.id_guru) is not null
   group by coalesce(g.id, py.id_guru)
$$;

create or replace function public.us_senarai(p_token text)
returns jsonb language plpgsql security definer set search_path = public, extensions as $$
declare u program_urus_setia%rowtype; pr programs%rowtype;
begin
  u := _us_sesi(p_token);
  select * into pr from programs where id = u.program_id;
  return jsonb_build_object(
    'program', jsonb_build_object('id', pr.id, 'nama', pr.nama_program, 'tarikh', pr.tarikh, 'tempat', pr.tempat,
                                  'peringkat', pr.peringkat, 'kategori', pr.kategori, 'pengelola', pr.pengelola),
    'urus_setia', u.nama, 'tamat', u.sah_hingga,
    'peserta', coalesce((select jsonb_agg(jsonb_build_object('id', o_id, 'j', o_jenis, 'n', o_nama, 'k', o_kod, 's', o_sekolah, 'kt', o_kategori) order by o_sekolah, o_nama)
                         from _prog_peserta(u.program_id)), '[]'::jsonb),
    'hadir', coalesce((select jsonb_agg(jsonb_build_object('id', k.id_orang, 'm', k.masa_imbas, 'g', k.ganti)) from program_kehadiran k where k.program_id = u.program_id), '[]'::jsonb),
    'draf', coalesce((select jsonb_agg(jsonb_build_object('kategori', d.kategori, 'tempat', d.tempat, 'id', d.id_orang)) from pencapaian_draf d where d.program_id = u.program_id), '[]'::jsonb),
    'disahkan', coalesce((select keputusan_disahkan from program_jadual where program_id = u.program_id), false));
end $$;

-- Murid ganti: semak ID di pangkalan data daerah (nama + sekolah sahaja).
create or replace function public.us_semak_ganti(p_token text, p_id text)
returns jsonb language plpgsql security definer set search_path = public, extensions as $$
declare u program_urus_setia%rowtype;
begin
  u := _us_sesi(p_token);
  perform _had_kadar('usg:' || u.id::text, 60);
  return (select jsonb_build_object('id', m.id, 'j', 'MURID', 'n', m.nama, 'k', m.kod_sekolah,
                 's', coalesce((select s.nama from sekolah s where s.kod = m.kod_sekolah), m.kod_sekolah))
          from murid m where m.id = p_id and m.status = 'AKTIF');
end $$;

-- Sync imbasan. p_rekod: [{id, kaedah, masa, ganti?}] — imbasan PALING AWAL kekal.
create or replace function public.us_sync(p_token text, p_rekod jsonb, p_peranti text default null)
returns jsonb language plpgsql security definer set search_path = public, extensions as $$
declare u program_urus_setia%rowtype; e jsonb; idv text; jen text; ok int := 0; tolak jsonb := '[]'::jsonb; masa timestamptz; gnt boolean;
begin
  u := _us_sesi(p_token);
  if jsonb_typeof(p_rekod) <> 'array' or jsonb_array_length(p_rekod) > 3000 then raise exception 'Data imbasan tidak sah.'; end if;
  drop table if exists _ps;
  create temp table _ps on commit drop as select * from _prog_peserta(u.program_id);
  for e in select * from jsonb_array_elements(p_rekod) loop
    idv := upper(btrim(coalesce(e->>'id', ''))); gnt := false;
    if left(idv, 3) = 'ID-' then idv := 'ID-' || lower(substr(idv, 4)); end if;
    select o_jenis into jen from _ps where o_id = idv;
    if not found then
      if _idm_sah(idv) and exists (select 1 from murid where id = idv and status = 'AKTIF') then jen := 'MURID'; gnt := true;
      elsif _idm_sah(idv) and exists (select 1 from guru where id = idv and status = 'AKTIF') then jen := 'GURU'; gnt := true;
      else tolak := tolak || to_jsonb(idv); continue; end if;
    end if;
    begin masa := (e->>'masa')::timestamptz; exception when others then masa := now(); end;
    masa := least(greatest(coalesce(masa, now()), now() - interval '7 days'), now() + interval '5 minutes');
    insert into program_kehadiran(program_id, id_orang, jenis, kaedah, ganti, masa_imbas, oleh, peranti)
    values (u.program_id, idv, jen, case when upper(e->>'kaedah') in ('QR', 'TAIP', 'NAMA') then upper(e->>'kaedah') else 'TAIP' end,
            gnt, masa, u.nama, left(p_peranti, 120))
    on conflict (program_id, id_orang) do update
      set masa_imbas = least(program_kehadiran.masa_imbas, excluded.masa_imbas),
          kaedah = case when excluded.masa_imbas < program_kehadiran.masa_imbas then excluded.kaedah else program_kehadiran.kaedah end,
          oleh = case when excluded.masa_imbas < program_kehadiran.masa_imbas then excluded.oleh else program_kehadiran.oleh end;
    ok := ok + 1;
  end loop;
  return jsonb_build_object('diterima', ok, 'ditolak', tolak, 'masa_pelayan', now());
end $$;

-- Draf pencapaian (ganti penuh draf program). p_entries: [{kategori, tempat, id}] — hanya peserta HADIR.
create or replace function public.us_pencapaian_simpan(p_token text, p_entries jsonb)
returns jsonb language plpgsql security definer set search_path = public, extensions as $$
declare u program_urus_setia%rowtype; e jsonb; n int := 0; tolak jsonb := '[]'::jsonb;
begin
  u := _us_sesi(p_token);
  if coalesce((select keputusan_disahkan from program_jadual where program_id = u.program_id), false) then
    raise exception 'Keputusan program ini telah disahkan. Hubungi PKK pengelola atau admin untuk pembetulan.';
  end if;
  if jsonb_typeof(p_entries) <> 'array' or jsonb_array_length(p_entries) > 500 then raise exception 'Data pencapaian tidak sah.'; end if;
  delete from pencapaian_draf where program_id = u.program_id;
  for e in select * from jsonb_array_elements(p_entries) loop
    if not exists (select 1 from program_kehadiran k where k.program_id = u.program_id and k.id_orang = e->>'id' and k.jenis = 'MURID')
       or upper(e->>'tempat') not in ('TEMPAT PERTAMA', 'TEMPAT KEDUA', 'TEMPAT KETIGA', 'TEMPAT KEEMPAT', 'TEMPAT KELIMA')
       or coalesce(btrim(e->>'kategori'), '') = '' then
      tolak := tolak || jsonb_build_object('id', e->>'id', 'sebab', 'Tidak hadir / tempat atau kategori tidak sah'); continue;
    end if;
    insert into pencapaian_draf(program_id, kategori, tempat, id_orang, oleh)
    values (u.program_id, upper(btrim(e->>'kategori')), upper(e->>'tempat'), e->>'id', u.nama)
    on conflict (program_id, kategori, id_orang) do update set tempat = excluded.tempat;
    n := n + 1;
  end loop;
  return jsonb_build_object('disimpan', n, 'ditolak', tolak);
end $$;

-- =====================================================================================================
-- 10. PENGESAHAN KEPUTUSAN (PKK pengelola / admin)
-- =====================================================================================================
create or replace function public.kehadiran_ringkasan(p_no_kp text, p_token text, p_program_id text)
returns jsonb language plpgsql security definer set search_path = public, extensions as $$
begin
  if not _boleh_urus_program(p_no_kp, p_token, p_program_id) then raise exception 'Akses ditolak.'; end if;
  return jsonb_build_object(
    'sekolah', coalesce((select jsonb_agg(x order by x->>'sekolah') from (
        select jsonb_build_object('kod', p.o_kod, 'sekolah', max(p.o_sekolah),
          'murid_daftar', count(*) filter (where p.o_jenis = 'MURID'),
          'murid_hadir', count(k.id_orang) filter (where p.o_jenis = 'MURID'),
          'guru_daftar', count(*) filter (where p.o_jenis = 'GURU'),
          'guru_hadir', count(k.id_orang) filter (where p.o_jenis = 'GURU')) x
        from _prog_peserta(p_program_id) p left join program_kehadiran k on k.program_id = p_program_id and k.id_orang = p.o_id
        group by p.o_kod) z), '[]'::jsonb),
    'ganti', coalesce((select jsonb_agg(jsonb_build_object('id', k.id_orang, 'nama', coalesce(m.nama, g.nama), 'kod', coalesce(m.kod_sekolah, g.kod_sekolah), 'oleh', k.oleh))
        from program_kehadiran k left join murid m on m.id = k.id_orang left join guru g on g.id = k.id_orang
        where k.program_id = p_program_id and k.ganti), '[]'::jsonb),
    'draf', coalesce((select jsonb_agg(jsonb_build_object('kategori', d.kategori, 'tempat', d.tempat, 'id', d.id_orang,
          'nama', p.o_nama, 'sekolah', p.o_sekolah, 'oleh', d.oleh) order by d.kategori, d.tempat)
        from pencapaian_draf d left join lateral (select * from _prog_peserta(p_program_id) pp where pp.o_id = d.id_orang limit 1) p on true
        where d.program_id = p_program_id), '[]'::jsonb),
    'jadual', (select to_jsonb(j) from program_jadual j where j.program_id = p_program_id),
    'urus_setia', us_senarai_lantikan(p_no_kp, p_token, p_program_id));
end $$;

-- ADMIN: gabung draf ke dalam pencapaian sedia ada (melalui replace_pencapaian) dan tanda keputusan disahkan (sijil -> rasmi).
create or replace function public.sahkan_keputusan(p_no_kp text, p_token text, p_program_id text, p_guna_draf boolean default true)
returns jsonb language plpgsql security definer set search_path = public, extensions as $$
declare v_prog programs%rowtype; lama jsonb; baru jsonb; n int := 0;
begin
  -- Pengesahan keputusan & sijil rasmi = ADMIN DAERAH sahaja (PKK pengelola menyemak draf, admin mengesahkan).
  if _sahkan_token(p_no_kp, p_token) is distinct from 'admin' then raise exception 'Akses ditolak - pengesahan keputusan oleh admin daerah sahaja.'; end if;
  select * into v_prog from programs where id = p_program_id;
  if p_guna_draf and exists (select 1 from pencapaian_draf where program_id = p_program_id) then
    select coalesce(jsonb_agg(jsonb_build_object('kategori', pc.kategori, 'tempat', pc.tempat, 'nama_sekolah', pc.nama_sekolah, 'kod_sekolah', pc.kod_sekolah,
              'nama_peserta', pc.nama_peserta, 'no_kp_peserta', pc.no_kp_peserta, 'nama_guru', pc.nama_guru, 'no_kp_guru', pc.no_kp_guru, 'markah', pc.markah)), '[]'::jsonb)
      into lama from pencapaian pc where pc.program_id = p_program_id;
    select coalesce(jsonb_agg(jsonb_build_object('kategori', d.kategori, 'tempat', d.tempat,
              'nama_sekolah', coalesce(py.nama_sekolah, (select s.nama from sekolah s where s.kod = m.kod_sekolah)),
              'kod_sekolah', coalesce(upper(btrim(py.kod_sekolah)), m.kod_sekolah),
              'nama_peserta', coalesce(m.nama, py.nama_peserta), 'no_kp_peserta', coalesce(m.no_kp, py.no_kp_peserta),
              'nama_guru', py.nama_guru, 'no_kp_guru', py.no_kp_guru, 'markah', null)), '[]'::jsonb)
      into baru
      from pencapaian_draf d
      left join murid m on m.id = d.id_orang
      left join lateral (select * from penyertaan x where x.program_id = p_program_id
                          and (_norm_kp(x.no_kp_peserta) = m.no_kp or x.id_peserta = d.id_orang) order by x.tarikh_daftar desc limit 1) py on true
     where d.program_id = p_program_id
       and not exists (select 1 from pencapaian pc where pc.program_id = p_program_id and upper(pc.kategori) = d.kategori
                        and _norm_kp(pc.no_kp_peserta) = coalesce(m.no_kp, _norm_kp(py.no_kp_peserta)));
    n := jsonb_array_length(baru);
    perform replace_pencapaian(p_program_id, lama || baru, p_no_kp, p_token);
    delete from pencapaian_draf where program_id = p_program_id;
  end if;
  insert into program_jadual(program_id, keputusan_disahkan, disahkan_oleh, disahkan_pada)
  values (p_program_id, true, p_no_kp, now())
  on conflict (program_id) do update set keputusan_disahkan = true, disahkan_oleh = p_no_kp, disahkan_pada = now();
  return jsonb_build_object('pencapaian_ditambah', n, 'disahkan', true);
end $$;

-- Status keputusan program (awam): menentukan sama ada sijil pukal bertera air SEMENTARA atau rasmi.
create or replace function public.program_status_keputusan(p_program_id text)
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object('disahkan', coalesce(j.keputusan_disahkan, false), 'disahkan_pada', j.disahkan_pada)
  from (select 1) x left join program_jadual j on j.program_id = p_program_id
$$;

-- Sunting satu rekod mengikut ID (PKK/guru: sekolah sendiri). p_data: {nama?, kp?, bangsa?, tahun_ting?, kelas?, no_tel?, emel?, kod_sekolah? (admin)}
create or replace function public.idm_kemaskini(p_no_kp text, p_token text, p_id text, p_data jsonb)
returns jsonb language plpgsql security definer set search_path = public, extensions as $$
declare r record; kod text; kpb text := nullif(btrim(coalesce(p_data->>'kp', '')), ''); guruj boolean := left(p_id, 2) = 'SG';
begin
  select * into r from _idm_pemanggil(p_no_kp, p_token);
  if guruj then select kod_sekolah into kod from guru where id = p_id; else select kod_sekolah into kod from murid where id = p_id; end if;
  if not found then raise exception 'ID tidak ditemui.'; end if;
  if r.o_role <> 'admin' and (r.o_role not in ('pkk', 'guru') or coalesce(kod, '') <> r.o_kod) then raise exception 'Akses ditolak - sekolah sendiri sahaja.'; end if;
  if kpb is not null then
    kpb := _norm_kp(kpb);
    if not _kp_sah12(kpb) then raise exception 'No. KP mesti 12 digit.'; end if;
    if (guruj and exists (select 1 from guru where no_kp = kpb and id <> p_id)) or (not guruj and exists (select 1 from murid where no_kp = kpb and id <> p_id)) then
      raise exception 'No. KP ini sudah didaftarkan pada ID lain. Hubungi admin daerah untuk menggabungkan rekod.';
    end if;
  end if;
  if coalesce(btrim(p_data->>'nama'), 'x') = '' then raise exception 'Nama tidak boleh kosong.'; end if;
  if guruj then
    update guru set nama = coalesce(_norm_nama(p_data->>'nama'), nama), no_kp = coalesce(kpb, no_kp), jantina = coalesce(_kp_jantina(kpb), jantina),
      bangsa = case when p_data ? 'bangsa' then nullif(upper(btrim(p_data->>'bangsa')), '') else bangsa end,
      no_tel = case when p_data ? 'no_tel' then nullif(btrim(p_data->>'no_tel'), '') else no_tel end,
      emel = case when p_data ? 'emel' then nullif(lower(btrim(p_data->>'emel')), '') else emel end,
      kod_sekolah = case when r.o_role = 'admin' and nullif(upper(btrim(p_data->>'kod_sekolah')), '') is not null then upper(btrim(p_data->>'kod_sekolah')) else kod_sekolah end,
      dikemaskini = now() where id = p_id;
  else
    update murid set nama = coalesce(_norm_nama(p_data->>'nama'), nama), no_kp = coalesce(kpb, no_kp), jantina = coalesce(_kp_jantina(kpb), jantina),
      tarikh_lahir = coalesce(_kp_tarikh_lahir(kpb), tarikh_lahir),
      bangsa = case when p_data ? 'bangsa' then nullif(upper(btrim(p_data->>'bangsa')), '') else bangsa end,
      tahun_ting = case when p_data ? 'tahun_ting' then nullif(upper(btrim(p_data->>'tahun_ting')), '') else tahun_ting end,
      kelas = case when p_data ? 'kelas' then nullif(upper(btrim(p_data->>'kelas')), '') else kelas end,
      kod_sekolah = case when r.o_role = 'admin' and nullif(upper(btrim(p_data->>'kod_sekolah')), '') is not null then upper(btrim(p_data->>'kod_sekolah')) else kod_sekolah end,
      dikemaskini = now() where id = p_id;
  end if;
  return jsonb_build_object('id', p_id, 'ok', true);
end $$;

create or replace function public.batal_sahkan_keputusan(p_no_kp text, p_token text, p_program_id text)
returns void language plpgsql security definer set search_path = public, extensions as $$
begin
  if _sahkan_token(p_no_kp, p_token) is distinct from 'admin' then raise exception 'Akses ditolak - admin sahaja.'; end if;
  update program_jadual set keputusan_disahkan = false, disahkan_oleh = p_no_kp, disahkan_pada = now() where program_id = p_program_id;
end $$;

-- =====================================================================================================
-- 11. REKOD IBU BAPA (awam, bertoken) & PENGESAHAN SIJIL
-- =====================================================================================================
create or replace function public._sijil_sig(p_murid text, p_program text, p_jenis text)
returns text language sql stable security definer set search_path = public, extensions as $$
  select left(encode(hmac(p_murid || '|' || p_program || '|' || p_jenis, (select value from app_secrets where key = 'sijil_salt'), 'sha256'), 'hex'), 16)
$$;

-- Peraturan paparan:
--  * Program yang MENGGUNAKAN imbasan (ada sekurang-kurangnya satu rekod kehadiran): tunjuk hanya jika murid HADIR.
--  * Program lama (tiada imbasan): tunjuk jika program TUTUP atau tarikhnya sudah lepas.
--  * Pencapaian: program lama = sentiasa; program baharu = selepas keputusan disahkan.
--  * Sijil (e-sijil): hanya program baharu dan murid hadir. Rasmi = keputusan disahkan.
create or replace function public.rekod_murid(p_token text)
returns jsonb language plpgsql security definer set search_path = public, extensions as $$
declare m murid%rowtype; hari date := (now() at time zone 'Asia/Kuala_Lumpur')::date; tt jsonb;
begin
  perform _had_kadar('rm:' || _ip_klien(), 40);
  if length(coalesce(p_token, '')) < 20 then raise exception 'Link tidak sah.'; end if;
  select * into m from murid where token_ibubapa = p_token;
  if not found then raise exception 'Link tidak sah atau telah dijana semula. Sila minta link terkini daripada guru kelas.'; end if;
  select nilai into tt from sijil_tetapan where kunci = 'tandatangan' and coalesce((nilai->>'aktif')::boolean, false);
  return jsonb_build_object(
    'murid', jsonb_build_object('id', m.id, 'nama', m.nama, 'jantina', m.jantina, 'tahun_ting', m.tahun_ting, 'kelas', m.kelas, 'status', m.status,
               'kod_sekolah', m.kod_sekolah, 'sekolah', coalesce((select s.nama from sekolah s where s.kod = m.kod_sekolah), m.kod_sekolah)),
    'tandatangan', case when tt is null then null else jsonb_build_object('imej', tt->>'imej', 'nama', tt->>'nama', 'jawatan', tt->>'jawatan') end,
    'aktiviti', coalesce((select jsonb_agg(a order by a->>'tarikh' desc nulls last) from (
      select jsonb_build_object(
        'program_id', p.id, 'nama_program', p.nama_program, 'bidang', p.bidang, 'peringkat', p.peringkat, 'tarikh', p.tarikh, 'tempat', p.tempat,
        'tahun', p.tahun, 'nama_sekolah', max(py.nama_sekolah), 'kategori', array_agg(distinct upper(py.kategori_penyertaan)),
        'sistem_imbas', ki.ada, 'hadir', k.masa_imbas is not null,
        'pencapaian', coalesce((select jsonb_agg(jsonb_build_object('kategori', pc.kategori, 'tempat', pc.tempat) order by pc.tempat)
              from pencapaian pc where pc.program_id = p.id and _norm_kp(pc.no_kp_peserta) = m.no_kp
               and (not ki.ada or coalesce(j.keputusan_disahkan, false))), '[]'::jsonb),
        'sijil', case when ki.ada and k.masa_imbas is not null then jsonb_build_object(
              'rasmi', coalesce(j.keputusan_disahkan, false),
              'sig', _sijil_sig(m.id, p.id, 'PENYERTAAN'),
              'sig_pencapaian', _sijil_sig(m.id, p.id, 'PENCAPAIAN')) end) a
      from penyertaan py
      join programs p on p.id = py.program_id
      left join program_jadual j on j.program_id = p.id
      left join program_kehadiran k on k.program_id = p.id and k.id_orang = m.id
      cross join lateral (select exists (select 1 from program_kehadiran x where x.program_id = p.id) ada) ki
      where _norm_kp(py.no_kp_peserta) = m.no_kp
        and (case when ki.ada then k.masa_imbas is not null
                  else (p.status = 'TUTUP' or (p.tarikh ~ '^\d{4}-\d{2}-\d{2}$' and p.tarikh::date < hari)) end)
      group by p.id, ki.ada, k.masa_imbas, j.keputusan_disahkan
      union all
      -- Murid ganti (hadir tetapi tiada baris penyertaan)
      select jsonb_build_object('program_id', p.id, 'nama_program', p.nama_program, 'bidang', p.bidang, 'peringkat', p.peringkat, 'tarikh', p.tarikh,
        'tempat', p.tempat, 'tahun', p.tahun, 'nama_sekolah', null, 'kategori', '[]'::jsonb, 'sistem_imbas', true, 'hadir', true,
        'pencapaian', coalesce((select jsonb_agg(jsonb_build_object('kategori', pc.kategori, 'tempat', pc.tempat))
              from pencapaian pc where pc.program_id = p.id and _norm_kp(pc.no_kp_peserta) = m.no_kp and coalesce(j.keputusan_disahkan, false)), '[]'::jsonb),
        'sijil', jsonb_build_object('rasmi', coalesce(j.keputusan_disahkan, false), 'sig', _sijil_sig(m.id, p.id, 'PENYERTAAN'),
              'sig_pencapaian', _sijil_sig(m.id, p.id, 'PENCAPAIAN')))
      from program_kehadiran k join programs p on p.id = k.program_id left join program_jadual j on j.program_id = p.id
      where k.id_orang = m.id and k.ganti
        and not exists (select 1 from penyertaan py where py.program_id = p.id and _norm_kp(py.no_kp_peserta) = m.no_kp)
    ) z), '[]'::jsonb));
end $$;

-- Semak ketulenan sijil (QR pada sijil). Nama dipapar bertopeng.
create or replace function public.semak_sijil(p_murid text, p_program text, p_jenis text, p_sig text)
returns jsonb language plpgsql security definer set search_path = public, extensions as $$
declare m murid%rowtype; p programs%rowtype; disahkan boolean;
begin
  perform _had_kadar('ss:' || _ip_klien(), 30);
  if p_sig is distinct from _sijil_sig(p_murid, p_program, upper(p_jenis)) then return jsonb_build_object('sah', false); end if;
  select * into m from murid where id = p_murid; select * into p from programs where id = p_program;
  if m.id is null or p.id is null or not exists (select 1 from program_kehadiran k where k.program_id = p_program and k.id_orang = p_murid) then
    return jsonb_build_object('sah', false);
  end if;
  disahkan := coalesce((select keputusan_disahkan from program_jadual where program_id = p_program), false);
  return jsonb_build_object('sah', true, 'nama', _topeng_nama(m.nama), 'program', p.nama_program, 'tarikh', p.tarikh, 'peringkat', p.peringkat,
    'jenis', upper(p_jenis), 'rasmi', disahkan,
    'pencapaian', case when upper(p_jenis) = 'PENCAPAIAN' and disahkan then (select jsonb_agg(jsonb_build_object('kategori', pc.kategori, 'tempat', pc.tempat))
                    from pencapaian pc where pc.program_id = p_program and _norm_kp(pc.no_kp_peserta) = m.no_kp) end);
end $$;

create or replace function public.sijil_tetapan_simpan(p_no_kp text, p_token text, p_nilai jsonb)
returns void language plpgsql security definer set search_path = public, extensions as $$
begin
  if _sahkan_token(p_no_kp, p_token) is distinct from 'admin' then raise exception 'Akses ditolak - admin sahaja.'; end if;
  if length(coalesce(p_nilai->>'imej', '')) > 400000 then raise exception 'Imej tandatangan terlalu besar (maks ~300 KB).'; end if;
  insert into sijil_tetapan(kunci, nilai, oleh) values ('tandatangan', p_nilai, p_no_kp)
  on conflict (kunci) do update set nilai = excluded.nilai, oleh = excluded.oleh, dikemaskini = now();
end $$;

create or replace function public.sijil_tetapan_baca(p_no_kp text, p_token text)
returns jsonb language plpgsql security definer set search_path = public, extensions as $$
begin
  if _sahkan_token(p_no_kp, p_token) is distinct from 'admin' then raise exception 'Akses ditolak - admin sahaja.'; end if;
  return (select nilai from sijil_tetapan where kunci = 'tandatangan');
end $$;

-- =====================================================================================================
-- 11b. OPR (Laporan Satu Muka) & LOGO
-- =====================================================================================================
-- Logo: kod sekolah (cth. YBA1001) atau 'PPD'. Imej = data URL PNG/JPEG (maks ~200 KB). Logo bukan data peribadi -> boleh dibaca awam.
create table if not exists public.logo_sekolah (
  kod          text primary key,
  imej         text not null check (imej ~ '^data:image/(png|jpeg|webp);base64,'),
  dikemaskini  timestamptz not null default now(),
  oleh         text
);
alter table public.logo_sekolah enable row level security;

create or replace function public.logo_simpan(p_no_kp text, p_token text, p_kod text, p_imej text)
returns void language plpgsql security definer set search_path = public, extensions as $$
declare r record; k text := upper(btrim(coalesce(p_kod, '')));
begin
  select * into r from _idm_pemanggil(p_no_kp, p_token);
  if r.o_role <> 'admin' and (r.o_role <> 'pkk' or k <> r.o_kod) then raise exception 'Akses ditolak - PKK sekolah sendiri atau admin (logo PPD: admin sahaja).'; end if;
  if length(coalesce(p_imej, '')) > 280000 then raise exception 'Logo terlalu besar (maks ~200 KB). Guna PNG/JPEG lebih kecil.'; end if;
  if coalesce(p_imej, '') = '' then delete from logo_sekolah where kod = k; return; end if;
  insert into logo_sekolah(kod, imej, oleh) values (k, p_imej, p_no_kp)
  on conflict (kod) do update set imej = excluded.imej, oleh = excluded.oleh, dikemaskini = now();
end $$;

create or replace function public.logo_baca(p_kod text[])
returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_object_agg(kod, imej), '{}'::jsonb) from logo_sekolah where kod = any(p_kod)
$$;

-- Draf OPR per program (borang penuh, termasuk gambar terpilih sebagai data URL kecil).
create table if not exists public.program_opr (
  program_id   text primary key references public.programs(id) on delete cascade,
  data         jsonb not null,
  dikemaskini  timestamptz not null default now(),
  oleh         text
);
alter table public.program_opr enable row level security;

create or replace function public.opr_baca(p_no_kp text, p_token text, p_program_id text)
returns jsonb language plpgsql security definer set search_path = public, extensions as $$
declare r record;
begin
  select * into r from _idm_pemanggil(p_no_kp, p_token);
  return jsonb_build_object(
    'boleh', _boleh_urus_program(p_no_kp, p_token, p_program_id),
    'data', (select data from program_opr where program_id = p_program_id),
    'dikemaskini', (select dikemaskini from program_opr where program_id = p_program_id),
    'kehadiran', (select jsonb_build_object(
        'murid_daftar', count(*) filter (where o_jenis = 'MURID'), 'guru_daftar', count(*) filter (where o_jenis = 'GURU'),
        'murid_hadir', count(k.id_orang) filter (where o_jenis = 'MURID'), 'guru_hadir', count(k.id_orang) filter (where o_jenis = 'GURU'),
        'sekolah_hadir', count(distinct o_kod) filter (where k.id_orang is not null), 'sistem_imbas', count(k.id_orang) > 0)
      from _prog_peserta(p_program_id) pp left join program_kehadiran k on k.program_id = p_program_id and k.id_orang = pp.o_id));
end $$;

create or replace function public.opr_simpan(p_no_kp text, p_token text, p_program_id text, p_data jsonb)
returns timestamptz language plpgsql security definer set search_path = public, extensions as $$
declare t timestamptz := now();
begin
  if not _boleh_urus_program(p_no_kp, p_token, p_program_id) then raise exception 'Akses ditolak - hanya PKK sekolah pengelola atau Admin.'; end if;
  if length(p_data::text) > 2500000 then raise exception 'Data OPR terlalu besar (kurangkan saiz gambar).'; end if;
  insert into program_opr(program_id, data, oleh, dikemaskini) values (p_program_id, p_data, p_no_kp, t)
  on conflict (program_id) do update set data = excluded.data, oleh = excluded.oleh, dikemaskini = t;
  return t;
end $$;

-- =====================================================================================================
-- 12. TAKWIM: trigger automatik + notifikasi
-- =====================================================================================================
create or replace function public.takwim_senarai(p_no_kp text, p_token text, p_tahun int)
returns jsonb language plpgsql security definer set search_path = public, extensions as $$
declare r record;
begin
  select * into r from _idm_pemanggil(p_no_kp, p_token);
  return coalesce((select jsonb_agg(jsonb_build_object('id', p.id, 'nama', p.nama_program, 'tarikh', p.tarikh, 'pengelola', p.pengelola,
      'kod_pengelola', p.kod_pengelola, 'bidang', p.bidang, 'status', p.status,
      'status_takwim', coalesce(j.status_takwim, 'CADANGAN'), 'hari_buka', coalesce(j.hari_buka, 30), 'hari_tutup', coalesce(j.hari_tutup, 7),
      'hari_lantik', coalesce(j.hari_lantik, 5), 'hari_ingat', coalesce(j.hari_ingat, 1), 'hari_pencapaian', coalesce(j.hari_pencapaian, 3),
      'hari_sahkan', coalesce(j.hari_sahkan, 7), 'keputusan_disahkan', coalesce(j.keputusan_disahkan, false),
      'urus_setia_aktif', (select count(*) from program_urus_setia u where u.program_id = p.id and not u.dibatalkan and u.sah_hingga > now()),
      'notifikasi', (select coalesce(jsonb_agg(n.jenis order by n.dibuat), '[]'::jsonb) from notifikasi n where n.program_id = p.id)) order by p.tarikh nulls last)
    from programs p left join program_jadual j on j.program_id = p.id
    where p.tahun = p_tahun and (r.o_role = 'admin' or upper(btrim(p.kod_pengelola)) = r.o_kod)), '[]'::jsonb);
end $$;

-- p_senarai: [{id, status_takwim?, hari_buka?, …}] — admin sahaja.
create or replace function public.takwim_simpan(p_no_kp text, p_token text, p_senarai jsonb)
returns int language plpgsql security definer set search_path = public, extensions as $$
declare e jsonb; n int := 0;
begin
  if _sahkan_token(p_no_kp, p_token) is distinct from 'admin' then raise exception 'Akses ditolak - admin sahaja.'; end if;
  for e in select * from jsonb_array_elements(p_senarai) loop
    insert into program_jadual(program_id) values (e->>'id') on conflict do nothing;
    update program_jadual set
      status_takwim   = coalesce(nullif(upper(e->>'status_takwim'), ''), status_takwim),
      hari_buka       = coalesce((e->>'hari_buka')::int, hari_buka),
      hari_tutup      = coalesce((e->>'hari_tutup')::int, hari_tutup),
      hari_lantik     = coalesce((e->>'hari_lantik')::int, hari_lantik),
      hari_ingat      = coalesce((e->>'hari_ingat')::int, hari_ingat),
      hari_pencapaian = coalesce((e->>'hari_pencapaian')::int, hari_pencapaian),
      hari_sahkan     = coalesce((e->>'hari_sahkan')::int, hari_sahkan),
      dikemaskini = now(), dikemaskini_oleh = p_no_kp
    where program_id = e->>'id';
    n := n + 1;
  end loop;
  return n;
end $$;

-- Dijalankan setiap hari (pg_cron 07:00 MYT). Idempoten: satu notifikasi setiap (program, jenis).
-- p_hari = tarikh rujukan (lalai hari ini) — membolehkan simulasi.
create or replace function public.takwim_jalan(p_hari date default null)
returns int language plpgsql security definer set search_path = public, extensions as $$
declare hari date := coalesce(p_hari, (now() at time zone 'Asia/Kuala_Lumpur')::date); r record; d date; n int := 0; c int;
begin
  for r in select p.*, j.* from programs p join program_jadual j on j.program_id = p.id
           where j.status_takwim = 'DISAHKAN' and p.tarikh ~ '^\d{4}-\d{2}-\d{2}$' loop
    d := r.tarikh::date;
    if hari between d - r.hari_buka and d - r.hari_tutup - 1 then
      update programs set status = 'AKTIF' where id = r.program_id and coalesce(status, 'DRAFT') = 'DRAFT';
      insert into notifikasi(program_id, jenis, sasaran_jenis, mesej) values (r.program_id, 'BUKA', 'DAERAH',
        'Pendaftaran DIBUKA: ' || r.nama_program || ' (' || to_char(d, 'DD/MM/YYYY') || ', ' || coalesce(r.tempat, '-') || '). Tutup ' || to_char(d - r.hari_tutup, 'DD/MM/YYYY') || '.')
      on conflict do nothing; get diagnostics c = row_count; n := n + c;
    end if;
    if hari between d - r.hari_tutup and d - 1 then
      insert into notifikasi(program_id, jenis, sasaran_jenis, mesej) values (r.program_id, 'TUTUP', 'DAERAH',
        'Pendaftaran DITUTUP: ' || r.nama_program || '. Pembetulan selepas ini melalui PKK pengelola.')
      on conflict do nothing; get diagnostics c = row_count; n := n + c;
    end if;
    if hari between d - r.hari_lantik and d - 1
       and not exists (select 1 from program_urus_setia u where u.program_id = r.program_id and not u.dibatalkan and u.sah_hingga > now()) then
      insert into notifikasi(program_id, jenis, sasaran_jenis, sasaran_kod, mesej) values (r.program_id, 'LANTIK', 'SEKOLAH', upper(btrim(r.kod_pengelola)),
        'Tindakan: lantik urus setia imbasan untuk ' || r.nama_program || ' (' || to_char(d, 'DD/MM/YYYY') || '). Menu ⋯ program > Urus setia & kehadiran.')
      on conflict do nothing; get diagnostics c = row_count; n := n + c;
    end if;
    if hari between d - r.hari_ingat and d then
      insert into notifikasi(program_id, jenis, sasaran_jenis, sasaran_kod, mesej) values (r.program_id, 'INGAT', 'SEKOLAH', upper(btrim(r.kod_pengelola)),
        'Peringatan: urus setia ' || r.nama_program || ' perlu membuka link imbasan & memasukkan PIN semasa ada internet, sebelum hari program.')
      on conflict do nothing; get diagnostics c = row_count; n := n + c;
    end if;
    if hari between d + r.hari_pencapaian and d + 30 and not coalesce(r.hanya_penyertaan, false)
       and not exists (select 1 from pencapaian pc where pc.program_id = r.program_id)
       and not exists (select 1 from pencapaian_draf pd where pd.program_id = r.program_id) then
      insert into notifikasi(program_id, jenis, sasaran_jenis, sasaran_kod, mesej) values (r.program_id, 'PENCAPAIAN', 'SEKOLAH', upper(btrim(r.kod_pengelola)),
        'Tindakan: keputusan ' || r.nama_program || ' belum diisi.')
      on conflict do nothing; get diagnostics c = row_count; n := n + c;
    end if;
    if hari between d + r.hari_sahkan and d + 60 and not r.keputusan_disahkan then
      insert into notifikasi(program_id, jenis, sasaran_jenis, mesej) values (r.program_id, 'SAHKAN', 'ADMIN',
        'Tindakan admin: sahkan keputusan & sijil ' || r.nama_program || '.')
      on conflict do nothing; get diagnostics c = row_count; n := n + c;
    end if;
  end loop;
  return n;
end $$;

-- Notifikasi untuk pengguna (loceng webapp): DAERAH + sekolah sendiri (+ ADMIN bagi admin). 60 hari terakhir.
create or replace function public.notifikasi_saya(p_no_kp text, p_token text)
returns jsonb language plpgsql security definer set search_path = public, extensions as $$
declare r record;
begin
  select * into r from _idm_pemanggil(p_no_kp, p_token);
  return coalesce((select jsonb_agg(jsonb_build_object('id', n.id, 'program_id', n.program_id, 'jenis', n.jenis, 'mesej', n.mesej, 'dibuat', n.dibuat) order by n.dibuat desc)
    from notifikasi n where n.dibuat > now() - interval '60 days'
      and (n.sasaran_jenis = 'DAERAH' or (n.sasaran_jenis = 'SEKOLAH' and n.sasaran_kod = r.o_kod) or (n.sasaran_jenis = 'ADMIN' and r.o_role = 'admin'))), '[]'::jsonb);
end $$;

-- ---------- Telegram: kod sambungan sekali guna (bot memadankan /start <kod>) ---------------------------
create or replace function public.telegram_jana_kod(p_no_kp text, p_token text)
returns jsonb language plpgsql security definer set search_path = public, extensions as $$
declare k text;
begin
  if _sahkan_token(p_no_kp, p_token) is null then raise exception 'Sesi tidak sah, sila log masuk semula.'; end if;
  delete from telegram_kod where no_kp = p_no_kp or tamat < now();
  k := upper(substr(encode(gen_random_bytes(6), 'hex'), 1, 10));
  insert into telegram_kod(kod, no_kp, tamat) values (k, p_no_kp, now() + interval '30 minutes');
  return jsonb_build_object('kod', k, 'disambung', exists (select 1 from telegram_pautan where no_kp = p_no_kp));
end $$;

create or replace function public.telegram_status(p_no_kp text, p_token text)
returns boolean language plpgsql security definer set search_path = public, extensions as $$
begin
  if _sahkan_token(p_no_kp, p_token) is null then raise exception 'Sesi tidak sah, sila log masuk semula.'; end if;
  return exists (select 1 from telegram_pautan where no_kp = p_no_kp);
end $$;

-- Dipanggil oleh edge function `telegram` sahaja (kunci service role).
create or replace function public.telegram_sambung(p_kod text, p_chat_id bigint)
returns text language plpgsql security definer set search_path = public, extensions as $$
declare kp text; nm text;
begin
  delete from telegram_kod where kod = upper(btrim(p_kod)) and tamat > now() returning no_kp into kp;
  if kp is null then return null; end if;
  insert into telegram_pautan(no_kp, chat_id) values (kp, p_chat_id)
  on conflict (no_kp) do update set chat_id = excluded.chat_id, disambung = now();
  select nama into nm from pengguna where no_kp = kp;
  return coalesce(nm, kp);
end $$;

-- Senarai mesej belum dihantar + penerima (edge function `telegram`).
create or replace function public.telegram_giliran()
returns jsonb language sql security definer set search_path = public, extensions as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', n.id, 'mesej', n.mesej, 'sasaran_jenis', n.sasaran_jenis,
    'chat_ids', case when n.sasaran_jenis = 'DAERAH' then '[]'::jsonb else coalesce((select jsonb_agg(distinct t.chat_id) from telegram_pautan t join pengguna pg on pg.no_kp = t.no_kp
        where pg.status = 'AKTIF' and ((n.sasaran_jenis = 'ADMIN' and pg.role = 'admin')
          or (n.sasaran_jenis = 'SEKOLAH' and upper(btrim(pg.kod_sekolah)) = n.sasaran_kod and pg.role in ('pkk', 'admin')))), '[]'::jsonb) end) order by n.id), '[]'::jsonb)
  from notifikasi n where n.tg_dihantar is null and n.dibuat > now() - interval '3 days'
$$;

create or replace function public.telegram_tanda(p_id bigint, p_ralat text default null)
returns void language sql security definer set search_path = public as $$
  update notifikasi set tg_dihantar = now(), tg_ralat = p_ralat where id = p_id
$$;

create or replace function public.telegram_takwim_akan_datang()
returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object('nama', p.nama_program, 'tarikh', p.tarikh, 'tempat', p.tempat) order by p.tarikh), '[]'::jsonb)
  from programs p join program_jadual j on j.program_id = p.id
  where j.status_takwim = 'DISAHKAN' and p.tarikh ~ '^\d{4}-\d{2}-\d{2}$'
    and p.tarikh::date between (now() at time zone 'Asia/Kuala_Lumpur')::date and (now() at time zone 'Asia/Kuala_Lumpur')::date + 30
$$;

-- Fungsi khas edge function: hanya service_role.
revoke execute on function public.telegram_sambung(text, bigint) from public, anon, authenticated;
revoke execute on function public.telegram_giliran() from public, anon, authenticated;
revoke execute on function public.telegram_tanda(bigint, text) from public, anon, authenticated;
revoke execute on function public.takwim_jalan(date) from public, anon, authenticated;
revoke execute on function public._idm_jana(text) from public, anon, authenticated;
revoke execute on function public._us_sesi(text) from public, anon, authenticated;
revoke execute on function public._prog_peserta(text) from public, anon, authenticated;
revoke execute on function public._sijil_sig(text, text, text) from public, anon, authenticated;
revoke execute on function public._idm_pemanggil(text, text) from public, anon, authenticated;
do $$ begin
  if exists (select 1 from pg_roles where rolname = 'service_role') then
    grant execute on function public.telegram_sambung(text, bigint), public.telegram_giliran(), public.telegram_tanda(bigint, text),
      public.takwim_jalan(date) to service_role;
  end if;
end $$;

-- ---------- Jadual harian (pg_cron) — 07:00 MYT = 23:00 UTC ----------------------------------------------
do $$ begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.unschedule('upbm_takwim_harian') where exists (select 1 from cron.job where jobname = 'upbm_takwim_harian');
    perform cron.schedule('upbm_takwim_harian', '0 23 * * *', 'select public.takwim_jalan();');
  end if;
end $$;
