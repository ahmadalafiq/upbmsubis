-- RPC data untuk ai-chat (Pembantu AI). Hanya service_role boleh EXECUTE (dipanggil dari edge function selepas sesi disahkan).
-- Semua menerima tahun (lalai: tahun program terkini). Tiada No. KP / telefon dipulangkan.

create or replace function public._ai_tahun(p int) returns int language sql stable as
$$ select coalesce(p,(select max(tahun) from public.programs)) $$;

create or replace function public.ai_ringkasan(p_tahun int default null) returns jsonb
language sql stable security definer set search_path=public as $$
with t as (select public._ai_tahun(p_tahun) y)
select jsonb_build_object(
 'tahun',(select y from t),
 'program',jsonb_build_object(
   'jumlah',(select count(*) from programs,t where tahun=t.y),
   'ikut_status',(select coalesce(jsonb_object_agg(s,c),'{}') from (select coalesce(status,'-') s,count(*) c from programs,t where tahun=t.y group by 1) q),
   'aktiviti_luar',(select count(*) from programs,t where tahun=t.y and aktiviti_luar),
   'ikut_bidang',(select coalesce(jsonb_object_agg(s,c),'{}') from (select coalesce(bidang,'-') s,count(*) c from programs,t where tahun=t.y group by 1) q),
   'ikut_peringkat',(select coalesce(jsonb_object_agg(s,c),'{}') from (select coalesce(peringkat,'-') s,count(*) c from programs,t where tahun=t.y group by 1) q)),
 'penyertaan',jsonb_build_object(
   'peserta',(select count(*) from penyertaan,t where tahun=t.y and kategori_penyertaan<>'GURU'),
   'peserta_unik',(select count(distinct coalesce(id_peserta,nama_peserta)) from penyertaan,t where tahun=t.y and kategori_penyertaan<>'GURU'),
   'guru_unik',(select count(distinct coalesce(id_guru,nama_guru)) from penyertaan,t where tahun=t.y and nama_guru is not null and nama_guru<>''),
   'sekolah_menyertai',(select count(distinct kod_sekolah) from penyertaan,t where tahun=t.y and kod_sekolah is not null),
   'jumlah_sekolah',(select count(*) from sekolah)),
 'pencapaian',jsonb_build_object(
   'jumlah',(select count(*) from pencapaian,t where tahun=t.y),
   'jumlah_markah',(select coalesce(sum(markah),0) from pencapaian,t where tahun=t.y),
   'ikut_tempat',(select coalesce(jsonb_object_agg(s,c),'{}') from (select coalesce(tempat,'-') s,count(*) c from pencapaian,t where tahun=t.y group by 1) q)),
 'akaun_aktif',(select count(*) from pengguna where status='AKTIF'))
$$;

create or replace function public.ai_program_cari(p_tahun int default null,p_teks text default null,p_status text default null,
  p_bidang text default null,p_peringkat text default null,p_limit int default 15)
returns table(nama_program text,pengelola text,bidang text,peringkat text,status text,tarikh text,tempat text,aktiviti_luar boolean,
  sekolah_menyertai bigint,peserta bigint,pencapaian bigint)
language sql stable security definer set search_path=public as $$
select p.nama_program,p.pengelola,p.bidang,p.peringkat,p.status,p.tarikh,p.tempat,p.aktiviti_luar,
  (select count(distinct x.kod_sekolah) from penyertaan x where x.program_id=p.id),
  (select count(*) from penyertaan x where x.program_id=p.id and x.kategori_penyertaan<>'GURU'),
  (select count(*) from pencapaian c where c.program_id=p.id)
from programs p
where p.tahun=public._ai_tahun(p_tahun)
  and (p_teks is null or p_teks='' or upper(p.nama_program) like '%'||upper(p_teks)||'%' or upper(coalesce(p.pengelola,'')) like '%'||upper(p_teks)||'%')
  and (p_status is null or p_status='' or upper(p.status)=upper(p_status))
  and (p_bidang is null or p_bidang='' or upper(p.bidang)=upper(p_bidang))
  and (p_peringkat is null or p_peringkat='' or upper(p.peringkat)=upper(p_peringkat))
order by 9 desc,1 limit least(greatest(coalesce(p_limit,15),1),30)
$$;

create or replace function public.ai_sekolah_statistik(p_tahun int default null,p_susun text default 'penyertaan',p_teras boolean default false,p_limit int default 10)
returns table(nama_sekolah text,peserta bigint,program_disertai bigint,pencapaian bigint,jumlah_markah numeric)
language sql stable security definer set search_path=public as $$
with t as (select public._ai_tahun(p_tahun) y),
pr as (select id from programs,t where tahun=t.y and (not coalesce(p_teras,false) or not aktiviti_luar)),
a as (select kod_sekolah k,count(*) filter (where kategori_penyertaan<>'GURU') pes,count(distinct program_id) prog
      from penyertaan where program_id in (select id from pr) and kod_sekolah is not null group by 1),
b as (select kod_sekolah k,count(*) n,coalesce(sum(markah),0) m from pencapaian where program_id in (select id from pr) and kod_sekolah is not null group by 1)
select s.nama,coalesce(a.pes,0),coalesce(a.prog,0),coalesce(b.n,0),coalesce(b.m,0)
from sekolah s left join a on a.k=s.kod left join b on b.k=s.kod
order by case when p_susun='pencapaian' then coalesce(b.m,0) else coalesce(a.pes,0) end desc,
         case when p_susun='pencapaian' then coalesce(b.n,0) else coalesce(a.prog,0) end desc, s.nama
limit least(greatest(coalesce(p_limit,10),1),60)
$$;

create or replace function public.ai_sekolah_belum(p_tahun int default null)
returns table(nama_sekolah text,kod_sekolah text) language sql stable security definer set search_path=public as $$
select s.nama,s.kod from sekolah s
where not exists(select 1 from penyertaan x where x.kod_sekolah=s.kod and x.tahun=public._ai_tahun(p_tahun))
order by 1
$$;

create or replace function public.ai_sekolah_profil(p_tahun int default null,p_nama text default null)
returns jsonb language sql stable security definer set search_path=public as $$
select coalesce(jsonb_agg(jsonb_build_object(
  'sekolah',s.nama,'kod',s.kod,
  'peserta',(select count(*) from penyertaan x where x.kod_sekolah=s.kod and x.tahun=public._ai_tahun(p_tahun) and x.kategori_penyertaan<>'GURU'),
  'program_disertai',(select count(distinct x.program_id) from penyertaan x where x.kod_sekolah=s.kod and x.tahun=public._ai_tahun(p_tahun)),
  'jumlah_markah',(select coalesce(sum(markah),0) from pencapaian c where c.kod_sekolah=s.kod and c.tahun=public._ai_tahun(p_tahun)),
  'pencapaian',(select coalesce(jsonb_agg(jsonb_build_object('program',nama_program,'peringkat',peringkat,'kategori',kategori,'tempat',tempat,'markah',markah) order by markah desc nulls last),'[]')
      from (select * from pencapaian c where c.kod_sekolah=s.kod and c.tahun=public._ai_tahun(p_tahun) order by markah desc nulls last limit 15) z)
) order by s.nama),'[]')
from (select * from sekolah s0 where length(public._nn_sekolah(p_nama))>=3
      and (public._nn_sekolah(s0.nama) like '%'||public._nn_sekolah(p_nama)||'%' or upper(s0.kod)=upper(trim(p_nama))) limit 3) s
$$;

create or replace function public.ai_pencapaian_senarai(p_tahun int default null,p_program text default null,p_peringkat text default null,
  p_tempat text default null,p_sekolah text default null,p_limit int default 15)
returns table(nama_program text,peringkat text,kategori text,tempat text,nama_sekolah text,markah int)
language sql stable security definer set search_path=public as $$
select nama_program,peringkat,kategori,tempat,nama_sekolah,markah from pencapaian
where tahun=public._ai_tahun(p_tahun)
  and (coalesce(p_program,'')='' or upper(nama_program) like '%'||upper(p_program)||'%')
  and (coalesce(p_peringkat,'')='' or upper(peringkat)=upper(p_peringkat))
  and (coalesce(p_tempat,'')='' or upper(tempat) like '%'||upper(p_tempat)||'%')
  and (coalesce(p_sekolah,'')='' or public._nn_sekolah(nama_sekolah) like '%'||public._nn_sekolah(p_sekolah)||'%')
order by markah desc nulls last,nama_program limit least(greatest(coalesce(p_limit,15),1),30)
$$;

create or replace function public.ai_trend_bulanan(p_tahun int default null)
returns table(bulan text,penyertaan bigint) language sql stable security definer set search_path=public as $$
select to_char(date_trunc('month',tarikh_daftar),'YYYY-MM'),count(*) from penyertaan
where tahun=public._ai_tahun(p_tahun) and kategori_penyertaan<>'GURU' group by 1 order by 1
$$;

-- Nama individu: dipanggil hanya untuk admin/PKK (kawalan di edge function). Tiada KP.
create or replace function public.ai_individu_terbaik(p_tahun int default null,p_jenis text default 'murid',p_limit int default 10)
returns table(nama text,nama_sekolah text,jumlah_pencapaian bigint,jumlah_markah numeric)
language sql stable security definer set search_path=public as $$
select case when p_jenis='guru' then nama_guru else nama_peserta end,nama_sekolah,count(*),coalesce(sum(markah),0)
from pencapaian where tahun=public._ai_tahun(p_tahun)
  and coalesce(case when p_jenis='guru' then nama_guru else nama_peserta end,'')<>''
group by 1,2 order by 4 desc,3 desc limit least(greatest(coalesce(p_limit,10),1),20)
$$;

do $$ declare f text; begin
 for f in select p.oid::regprocedure::text from pg_proc p join pg_namespace n on n.oid=p.pronamespace
          where n.nspname='public' and (p.proname like 'ai\_%' or p.proname='_ai_tahun') loop
   execute format('revoke all on function %s from public, anon, authenticated',f);
   execute format('grant execute on function %s to service_role',f);
 end loop; end $$;
