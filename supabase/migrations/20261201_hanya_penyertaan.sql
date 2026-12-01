-- "Hanya Penyertaan": program yang selesai tetapi TIADA sekolah mendapat tempat (bukan "belum diisi").
-- * programs.hanya_penyertaan (boolean, lalai false)
-- * tetapkan_hanya_penyertaan(program, nilai, no_kp, token): PKK sekolah pengelola / Admin sahaja (sama seperti replace_pencapaian).
--   nilai=true memadam rekod pencapaian program itu (UI meminta pengesahan dahulu).
-- * Pencetus: sebarang rekod pencapaian baharu membuang label secara automatik (data kekal konsisten).

alter table public.programs add column if not exists hanya_penyertaan boolean not null default false;

create or replace function public.tetapkan_hanya_penyertaan(p_program_id text, p_nilai boolean, p_no_kp text, p_token text)
returns void
language plpgsql
security definer
set search_path to 'public', 'extensions'
as $function$
declare v_role text; v_kod_sekolah_caller text; v_prog programs%rowtype;
begin
  v_role := _sahkan_token(p_no_kp, p_token);
  if v_role is null then raise exception 'Sesi tidak sah, sila log masuk semula.'; end if;
  select * into v_prog from programs where id = p_program_id;
  if not found then raise exception 'Program tidak ditemui.'; end if;
  if v_role <> 'admin' then
    select kod_sekolah into v_kod_sekolah_caller from pengguna where no_kp = p_no_kp;
    if v_role <> 'pkk' or v_kod_sekolah_caller is distinct from v_prog.kod_pengelola then
      raise exception 'Akses ditolak - hanya PKK sekolah pengelola atau Admin boleh mengurus pencapaian.';
    end if;
  end if;
  if coalesce(p_nilai, false) then
    delete from pencapaian where program_id = p_program_id;
  end if;
  update programs set hanya_penyertaan = coalesce(p_nilai, false) where id = p_program_id;
end; $function$;

revoke all on function public.tetapkan_hanya_penyertaan(text, boolean, text, text) from public;
grant execute on function public.tetapkan_hanya_penyertaan(text, boolean, text, text) to anon, authenticated;

create or replace function public._pencapaian_buang_hanya_penyertaan()
returns trigger
language plpgsql
security definer
set search_path to 'public'
as $function$
begin
  update programs set hanya_penyertaan = false
   where hanya_penyertaan and id in (select distinct program_id from baru);
  return null;
end; $function$;

drop trigger if exists trg_pencapaian_buang_hanya_penyertaan on public.pencapaian;
create trigger trg_pencapaian_buang_hanya_penyertaan
  after insert on public.pencapaian
  referencing new table as baru
  for each statement execute function public._pencapaian_buang_hanya_penyertaan();
revoke all on function public._pencapaian_buang_hanya_penyertaan() from public, anon, authenticated;
