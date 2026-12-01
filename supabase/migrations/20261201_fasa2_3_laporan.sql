-- ============================================================================
-- FASA 2 & 3 PENJANA LAPORAN (1 Dis 2026)
--   Fasa 2: enrolmen sekolah, sasaran KPI, medan OPR program, lampiran program
--           (hebahan, keputusan rasmi, gambar aktiviti, OPR) dalam Storage.
--   Fasa 3: daftar laporan dijana (kod QR semakan keaslian) + rekod KPI bulanan
--           automatik (pg_cron, 1 haribulan setiap bulan).
-- Semua perubahan bersifat TAMBAHAN (lajur/jadual baharu); tiada data sedia ada diubah.
-- Tulis hanya melalui RPC bertoken (pola _sahkan_token) atau Edge Function `lampiran`.
-- ============================================================================

-- ---------- 1. ENROLMEN SEKOLAH ----------
alter table public.sekolah add column if not exists enrolmen_l int check (enrolmen_l is null or enrolmen_l >= 0);
alter table public.sekolah add column if not exists enrolmen_p int check (enrolmen_p is null or enrolmen_p >= 0);
alter table public.sekolah add column if not exists enrolmen_tahun int;

-- p_senarai: [{"kod":"YBA4401","l":120,"p":115}, ...]
create or replace function public.admin_simpan_enrolmen(p_no_kp text, p_token text, p_tahun int, p_senarai jsonb)
returns int language plpgsql security definer set search_path to 'public', 'extensions' as $f$
declare v_n int := 0; r jsonb;
begin
  if _sahkan_token(p_no_kp, p_token) is distinct from 'admin' then
    raise exception 'Akses ditolak - bukan admin atau sesi tidak sah.';
  end if;
  for r in select * from jsonb_array_elements(coalesce(p_senarai, '[]'::jsonb)) loop
    update sekolah set
      enrolmen_l = nullif(r->>'l', '')::int,
      enrolmen_p = nullif(r->>'p', '')::int,
      enrolmen_tahun = p_tahun
    where kod = r->>'kod';
    if found then v_n := v_n + 1; end if;
  end loop;
  return v_n;
end; $f$;

-- ---------- 2. SASARAN KPI ----------
create table if not exists public.kpi_sasaran (
  tahun int not null,
  skop text not null default 'DAERAH',          -- DAERAH | SUKAN | KOKURIKULUM | PBB | BAHASA | SENI | STEM | LAIN-LAIN
  kpi text not null,                            -- liputan_sekolah | murid_unik | penglibatan_murid | kemenjadian | tempat_pertama | peringkat_tinggi | kelengkapan_data
  nilai numeric not null,
  dikemaskini timestamptz not null default now(),
  oleh text,
  primary key (tahun, skop, kpi)
);
alter table public.kpi_sasaran enable row level security;
drop policy if exists kpi_sasaran_baca on public.kpi_sasaran;
create policy kpi_sasaran_baca on public.kpi_sasaran for select to anon, authenticated using (true);

-- p_senarai: [{"skop":"DAERAH","kpi":"liputan_sekolah","nilai":90}, ...]  (nilai null = padam)
create or replace function public.admin_simpan_sasaran(p_no_kp text, p_token text, p_tahun int, p_senarai jsonb)
returns int language plpgsql security definer set search_path to 'public', 'extensions' as $f$
declare v_n int := 0; r jsonb; v_nama text;
begin
  if _sahkan_token(p_no_kp, p_token) is distinct from 'admin' then
    raise exception 'Akses ditolak - bukan admin atau sesi tidak sah.';
  end if;
  select nama into v_nama from pengguna where no_kp = p_no_kp;
  for r in select * from jsonb_array_elements(coalesce(p_senarai, '[]'::jsonb)) loop
    if nullif(r->>'nilai', '') is null then
      delete from kpi_sasaran where tahun = p_tahun and skop = upper(r->>'skop') and kpi = r->>'kpi';
    else
      insert into kpi_sasaran(tahun, skop, kpi, nilai, oleh)
      values (p_tahun, upper(coalesce(r->>'skop', 'DAERAH')), r->>'kpi', (r->>'nilai')::numeric, v_nama)
      on conflict (tahun, skop, kpi) do update set nilai = excluded.nilai, oleh = excluded.oleh, dikemaskini = now();
    end if;
    v_n := v_n + 1;
  end loop;
  return v_n;
end; $f$;

-- ---------- 3. MEDAN OPR PROGRAM ----------
alter table public.programs add column if not exists objektif text;
alter table public.programs add column if not exists rumusan text;
alter table public.programs add column if not exists cadangan text;
alter table public.programs add column if not exists opr_dikemaskini timestamptz;

-- Kebenaran tulis program: Admin, atau PKK sekolah pengelola (sama seperti kemaskini_program_cascade)
create or replace function public._boleh_urus_program(p_no_kp text, p_token text, p_program_id text)
returns boolean language plpgsql stable security definer set search_path to 'public', 'extensions' as $f$
declare v_role text; v_kod text; v_peng text;
begin
  v_role := _sahkan_token(p_no_kp, p_token);
  if v_role is null then return false; end if;
  if v_role = 'admin' then return true; end if;
  if v_role <> 'pkk' then return false; end if;
  select kod_sekolah into v_kod from pengguna where no_kp = p_no_kp;
  select kod_pengelola into v_peng from programs where id = p_program_id;
  return v_kod is not null and upper(trim(v_kod)) = upper(trim(coalesce(v_peng, '')));
end; $f$;
revoke all on function public._boleh_urus_program(text, text, text) from public, anon, authenticated;

create or replace function public.simpan_opr_program(p_no_kp text, p_token text, p_id text, p_objektif text, p_rumusan text, p_cadangan text)
returns void language plpgsql security definer set search_path to 'public', 'extensions' as $f$
begin
  if not _boleh_urus_program(p_no_kp, p_token, p_id) then
    raise exception 'Akses ditolak - hanya PKK sekolah pengelola atau Admin.';
  end if;
  update programs set
    objektif = nullif(left(trim(coalesce(p_objektif, '')), 3000), ''),
    rumusan  = nullif(left(trim(coalesce(p_rumusan, '')), 5000), ''),
    cadangan = nullif(left(trim(coalesce(p_cadangan, '')), 3000), ''),
    opr_dikemaskini = now()
  where id = p_id;
end; $f$;

-- ---------- 4. LAMPIRAN PROGRAM (Storage peribadi + Edge Function `lampiran`) ----------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('lampiran-program', 'lampiran-program', false, 10485760,
  array['image/jpeg','image/png','image/webp','application/pdf',
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        'application/vnd.openxmlformats-officedocument.presentationml.presentation'])
on conflict (id) do nothing;
-- Tiada polisi storage untuk anon/authenticated: hanya service role (Edge Function) boleh baca/tulis.

create table if not exists public.program_lampiran (
  id uuid primary key default gen_random_uuid(),
  program_id text not null references public.programs(id) on delete cascade,
  jenis text not null check (jenis in ('HEBAHAN','KEPUTUSAN','GAMBAR','OPR','LAIN')),
  nama_fail text not null,
  path text not null unique,
  mime text,
  saiz int,
  catatan text,
  dimuat_oleh text,
  dimuat_kp text,
  dibuat timestamptz not null default now()
);
create index if not exists program_lampiran_prog_idx on public.program_lampiran(program_id);
alter table public.program_lampiran enable row level security;   -- tiada polisi: akses melalui service role sahaja

-- Akses lampiran untuk Edge Function: 'TULIS' (pengelola/admin), 'BACA' (pengguna aktif lain), null (sesi tidak sah)
create or replace function public.lampiran_akses(p_no_kp text, p_token text, p_program_id text)
returns jsonb language plpgsql stable security definer set search_path to 'public', 'extensions' as $f$
declare v_role text; v_nama text;
begin
  v_role := _sahkan_token(p_no_kp, p_token);
  if v_role is null then return null; end if;
  select nama into v_nama from pengguna where no_kp = p_no_kp;
  return jsonb_build_object('akses', case when _boleh_urus_program(p_no_kp, p_token, p_program_id) then 'TULIS' else 'BACA' end,
                            'role', v_role, 'nama', v_nama);
end; $f$;
revoke all on function public.lampiran_akses(text, text, text) from public, anon, authenticated;
grant execute on function public.lampiran_akses(text, text, text) to service_role;

-- Bilangan lampiran ikut program & jenis (bukan data peribadi) — untuk lencana senarai / laporan
create or replace function public.lampiran_ringkasan(p_tahun int default null)
returns table(program_id text, jenis text, bil int) language sql stable security definer set search_path to 'public' as $f$
  select l.program_id, l.jenis, count(*)::int
  from program_lampiran l join programs p on p.id = l.program_id
  where p_tahun is null or p.tahun = p_tahun
  group by 1, 2;
$f$;

-- ---------- 5. FASA 3: DAFTAR LAPORAN DIJANA (kod QR semakan) ----------
create table if not exists public.laporan_jana (
  ruj text primary key,
  jenis text not null,
  tajuk text,
  tahun int,
  hash text,
  ringkasan jsonb,
  dijana_oleh text,
  peranan text,
  dijana_kp text,
  dibuat timestamptz not null default now()
);
alter table public.laporan_jana enable row level security;   -- tiada polisi: RPC sahaja

create or replace function public.daftar_laporan(p_no_kp text, p_token text, p_ruj text, p_jenis text, p_tajuk text, p_tahun int, p_hash text, p_ringkasan jsonb)
returns text language plpgsql security definer set search_path to 'public', 'extensions' as $f$
declare v_role text; v_nama text;
begin
  v_role := _sahkan_token(p_no_kp, p_token);
  if v_role is null then raise exception 'Sesi tidak sah, sila log masuk semula.'; end if;
  if p_ruj !~ '^UPBM/[A-Z]{2,6}/[A-Z0-9_\-]{1,30}/[0-9\-]{4,9}/[0-9]{8}-[0-9A-F]{4}$' then
    raise exception 'Format no. rujukan tidak sah.';
  end if;
  perform _had_kadar('laporan:' || p_no_kp, 120);
  select nama into v_nama from pengguna where no_kp = p_no_kp;
  insert into laporan_jana(ruj, jenis, tajuk, tahun, hash, ringkasan, dijana_oleh, peranan, dijana_kp)
  values (p_ruj, left(p_jenis, 20), left(p_tajuk, 300), p_tahun, left(p_hash, 64), p_ringkasan, v_nama, v_role, p_no_kp)
  on conflict (ruj) do nothing;
  return p_ruj;
end; $f$;

-- Semakan awam (QR): tiada No. KP; nama penjana ditopeng
create or replace function public.semak_laporan(p_ruj text)
returns jsonb language plpgsql stable security definer set search_path to 'public', 'extensions' as $f$
declare r laporan_jana;
begin
  select * into r from laporan_jana where ruj = p_ruj;
  if not found then return jsonb_build_object('sah', false); end if;
  return jsonb_build_object('sah', true, 'ruj', r.ruj, 'jenis', r.jenis, 'tajuk', r.tajuk, 'tahun', r.tahun,
    'hash', r.hash, 'ringkasan', r.ringkasan, 'dijana_oleh', _topeng_nama(r.dijana_oleh), 'peranan', r.peranan, 'dibuat', r.dibuat);
end; $f$;

-- ---------- 6. FASA 3: REKOD KPI BULANAN AUTOMATIK ----------
create table if not exists public.kpi_bulanan (
  tahun int not null,
  bulan int not null check (bulan between 1 and 12),
  kpi jsonb not null,
  direkod timestamptz not null default now(),
  primary key (tahun, bulan)
);
alter table public.kpi_bulanan enable row level security;
drop policy if exists kpi_bulanan_baca on public.kpi_bulanan;
create policy kpi_bulanan_baca on public.kpi_bulanan for select to anon, authenticated using (true);

-- KPI kumulatif daerah (aktiviti teras, bukan DRAFT) sehingga akhir bulan dipilih
create or replace function public.rekod_kpi_bulanan(p_tahun int default null, p_bulan int default null)
returns jsonb language plpgsql security definer set search_path to 'public' as $f$
declare
  v_t int := coalesce(p_tahun, extract(year from (now() - interval '1 month'))::int);
  v_b int := coalesce(p_bulan, extract(month from (now() - interval '1 month'))::int);
  v_akhir date := (make_date(v_t, v_b, 1) + interval '1 month')::date;
  v jsonb; v_sek int;
begin
  select count(*) into v_sek from sekolah where kod <> 'Y044' and nama !~* '^PPD\M';
  with pg as (
    select id from programs
    where tahun = v_t and coalesce(status, '') <> 'DRAFT' and not aktiviti_luar
      and tarikh ~ '^\d{4}-\d{2}-\d{2}' and tarikh::date < v_akhir
  ), py as (
    select y.* from penyertaan y join pg on pg.id = y.program_id
  ), pc as (
    select c.* from pencapaian c join pg on pg.id = c.program_id
    where coalesce(c.tempat, '') <> '' and upper(coalesce(c.kategori, '')) <> 'KESELURUHAN'
  )
  select jsonb_build_object(
    'program', (select count(*) from pg),
    'sekolah_menyertai', (select count(distinct kod_sekolah) from py where kod_sekolah is not null),
    'jumlah_sekolah', v_sek,
    'murid_unik', (select count(distinct coalesce(nullif(id_peserta, ''), nama_peserta || '|' || kod_sekolah)) from py where coalesce(nama_peserta, '') <> ''),
    'enrolmen', (select sum(coalesce(enrolmen_l, 0) + coalesce(enrolmen_p, 0)) from sekolah where kod <> 'Y044'),
    'tempat_dimenangi', (select count(*) from pc),
    'tempat_pertama', (select count(*) from pc where upper(tempat) like '%PERTAMA%'),
    'peringkat_tinggi', (select count(*) from pc where upper(peringkat) in ('BAHAGIAN','NEGERI','KEBANGSAAN','ANTARABANGSA')),
    'program_ada_pencapaian', (select count(distinct program_id) from pc)
  ) into v;
  insert into kpi_bulanan(tahun, bulan, kpi) values (v_t, v_b, v)
  on conflict (tahun, bulan) do update set kpi = excluded.kpi, direkod = now();
  return v;
end; $f$;
revoke all on function public.rekod_kpi_bulanan(int, int) from public, anon, authenticated;

create or replace function public.admin_rekod_kpi_bulanan(p_no_kp text, p_token text, p_tahun int, p_bulan int)
returns jsonb language plpgsql security definer set search_path to 'public', 'extensions' as $f$
begin
  if _sahkan_token(p_no_kp, p_token) is distinct from 'admin' then
    raise exception 'Akses ditolak - bukan admin atau sesi tidak sah.';
  end if;
  return rekod_kpi_bulanan(p_tahun, p_bulan);
end; $f$;

-- Jadual automatik: 00:30 (UTC) setiap 1 haribulan -> rekod bulan sebelumnya
create extension if not exists pg_cron;
select cron.unschedule(jobid) from cron.job where jobname = 'upbm_kpi_bulanan';
select cron.schedule('upbm_kpi_bulanan', '30 0 1 * *', $$select public.rekod_kpi_bulanan();$$);
