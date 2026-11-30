-- Tapisan bidang Anugerah (SEMUA | SUKAN | KOKURIKULUM). Kokurikulum = PBB, BAHASA, SENI, STEM.
--   * _anugerah_bidang_ok(): padanan bidang program dengan tapisan
--   * _anugerah_cfg(): kunci 'bidang' digabung daripada override (klien hantar config.bidang)
--   * _anugerah_sekolah(): unit pencapaian & penyertaan hanya program yang sepadan dengan tapisan bidang
-- Klien: js/24-anugerah.js hantar config.bidang; ranking Sekolah/Guru/Murid ditapis di klien (js/30-anugerah-ranking.js).

create or replace function public._anugerah_bidang_ok(c jsonb, p_bidang text) returns boolean language sql immutable as $f$
  select case upper(coalesce(c->>'bidang','SEMUA'))
    when 'SEMUA' then true
    when 'SUKAN' then upper(trim(coalesce(p_bidang,''))) = 'SUKAN'
    when 'KOKURIKULUM' then upper(trim(coalesce(p_bidang,''))) in ('PBB','BAHASA','SENI','STEM')
    else true end
$f$;

CREATE OR REPLACE FUNCTION public._anugerah_cfg(p_override jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare c jsonb := _anugerah_cfg_lalai(); s jsonb; k text;
begin
  select nilai into s from anugerah_config where kunci='rubrik';
  foreach k in array array['normalisasi_peratusan','kecuali_kod','skop','kategori','top','guru'] loop
    if s is not null and s ? k then c := jsonb_set(c, array[k], case when jsonb_typeof(c->k)='object' then (c->k) || (s->k) else s->k end); end if;
    if p_override is not null and p_override ? k then c := jsonb_set(c, array[k], case when jsonb_typeof(c->k)='object' then (c->k) || (p_override->k) else p_override->k end); end if;
  end loop;
  -- bidang: tapisan paparan sahaja (tidak disimpan dalam rubrik)
  c := c || jsonb_build_object('bidang', case when upper(coalesce(p_override->>'bidang','')) in ('SUKAN','KOKURIKULUM') then upper(p_override->>'bidang') else 'SEMUA' end);
  return c;
end $function$;

CREATE OR REPLACE FUNCTION public._anugerah_sekolah(p_tahun integer, c jsonb)
 RETURNS TABLE(kod text, nama text, jenis text, mata numeric, placements integer, t1 integer, prog integer, peserta integer, bidang integer, kemenjadian numeric, kualiti numeric, skor_kat numeric, skor_top numeric, mata_dianggar integer)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
with
unit as (
  select pc.kod_sekolah, pc.program_id, pc.kategori, pc.tempat, pc.peringkat, max(pc.markah) markah
  from pencapaian pc
  where pc.tahun = p_tahun and pc.kategori <> 'KESELURUHAN'
    and (coalesce(c->>'skop','TERAS') = 'KESELURUHAN' or not exists (select 1 from programs gl where gl.id = pc.program_id and coalesce(gl.aktiviti_luar,false)))
    and (coalesce(c->>'bidang','SEMUA') = 'SEMUA' or exists (select 1 from programs gb where gb.id = pc.program_id and _anugerah_bidang_ok(c, gb.bidang)))
  group by pc.kod_sekolah, pc.program_id, pc.kategori, pc.tempat, pc.peringkat,
    case when pc.kategori in ('INDIVIDU LELAKI','INDIVIDU PEREMPUAN','TERBUKA INDIVIDU') then coalesce(nullif(pc.no_kp_peserta,''), pc.nama_peserta) else '-' end
),
ue as (
  select u.*, (u.markah is null) dianggar,
    coalesce(u.markah, markah_rasmi(u.peringkat, u.tempat), 0) mata
  from unit u
),
pnc as (select kod_sekolah, sum(mata) mata, count(*)::int placements, (count(*) filter (where tempat='TEMPAT PERTAMA'))::int t1,
               count(distinct program_id)::int prog_pnc, (count(*) filter (where dianggar))::int dianggar from ue group by 1),
peny as (
  select p.kod_sekolah, count(distinct p.program_id)::int prog,
    (count(distinct coalesce(nullif(p.id_peserta,''), nullif(p.no_kp_peserta,''))) filter (where coalesce(p.nama_peserta,'')<>''))::int peserta,
    count(distinct g.bidang)::int bidang,
    (count(*) filter (where coalesce(p.nama_peserta,'')<>'' and length(regexp_replace(coalesce(p.no_kp_peserta,''),'\D','','g'))=12 and coalesce(p.jantina_peserta,'')<>'' and coalesce(p.bangsa_peserta,'')<>'')::numeric
      / nullif(count(*) filter (where coalesce(p.nama_peserta,'')<>''),0)) kualiti
  from penyertaan p left join programs g on g.id = p.program_id
  where p.tahun = p_tahun
    and (coalesce(c->>'skop','TERAS') = 'KESELURUHAN' or not coalesce(g.aktiviti_luar,false))
    and (coalesce(c->>'bidang','SEMUA') = 'SEMUA' or _anugerah_bidang_ok(c, g.bidang))
  group by 1
),
s as (
  select sk.kod, sk.nama, case when substr(sk.kod,2,1)='E' then 'SM' else 'SR' end jenis,
    coalesce(pnc.mata,0)::numeric mata, coalesce(pnc.placements,0) placements, coalesce(pnc.t1,0) t1,
    coalesce(peny.prog,0) prog, coalesce(peny.peserta,0) peserta, coalesce(peny.bidang,0) bidang,
    least(1, coalesce(pnc.prog_pnc,0)::numeric / nullif(coalesce(peny.prog,0),0)) kemenjadian,
    coalesce(peny.kualiti,0)::numeric kualiti, coalesce(pnc.dianggar,0) dianggar
  from sekolah sk left join pnc on pnc.kod_sekolah = sk.kod left join peny on peny.kod_sekolah = sk.kod
  where not jsonb_exists(coalesce(c->'kecuali_kod','[]'::jsonb), sk.kod)
),
q as (select coalesce((c->>'normalisasi_peratusan')::numeric, 0.9) v),
p90 as (
  select s.jenis,
    percentile_cont((select v from q)) within group (order by s.mata)::numeric mata,
    percentile_cont((select v from q)) within group (order by s.placements)::numeric placements,
    percentile_cont((select v from q)) within group (order by s.prog)::numeric prog,
    percentile_cont((select v from q)) within group (order by s.peserta)::numeric peserta,
    percentile_cont((select v from q)) within group (order by s.bidang)::numeric bidang
  from s group by s.jenis
),
mx as (select s.jenis, max(s.mata) mata, max(s.placements)::numeric placements, max(s.prog)::numeric prog, max(s.peserta)::numeric peserta, max(s.bidang)::numeric bidang from s group by s.jenis)
select s.kod, s.nama, s.jenis, s.mata, s.placements, s.t1, s.prog, s.peserta, s.bidang, coalesce(s.kemenjadian,0), s.kualiti,
  round(
    _anugerah_w(c,'kategori','mata')        * least(1, s.mata/nullif(p.mata,0))
  + _anugerah_w(c,'kategori','placements')  * least(1, s.placements/nullif(p.placements,0))
  + _anugerah_w(c,'kategori','program')     * least(1, s.prog/nullif(p.prog,0))
  + _anugerah_w(c,'kategori','peserta')     * least(1, s.peserta/nullif(p.peserta,0))
  + _anugerah_w(c,'kategori','bidang')      * least(1, s.bidang/nullif(p.bidang,0))
  + _anugerah_w(c,'kategori','kemenjadian') * coalesce(s.kemenjadian,0)
  + _anugerah_w(c,'kategori','kualiti')     * s.kualiti, 2) skor_kat,
  round(
    _anugerah_w(c,'top','mata')        * (s.mata/nullif(mx.mata,0))
  + _anugerah_w(c,'top','placements')  * (s.placements/nullif(mx.placements,0))
  + _anugerah_w(c,'top','program')     * (s.prog/nullif(mx.prog,0))
  + _anugerah_w(c,'top','peserta')     * (s.peserta/nullif(mx.peserta,0))
  + _anugerah_w(c,'top','bidang')      * (s.bidang/nullif(mx.bidang,0))
  + _anugerah_w(c,'top','kemenjadian') * coalesce(s.kemenjadian,0)
  + _anugerah_w(c,'top','kualiti')     * s.kualiti, 2) skor_top,
  s.dianggar
from s join p90 p on p.jenis = s.jenis join mx on mx.jenis = s.jenis;
$function$;
