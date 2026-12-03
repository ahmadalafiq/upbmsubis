// Ujian tempatan migrasi 20261204_id_murid_guru_kehadiran.sql dalam PGlite (Postgres WASM) — TIDAK menyentuh Supabase.
// Jalankan:  npm i --no-save @electric-sql/pglite  &&  node tools/uji-idm-sql.mjs
// Skema sedia ada (pengguna, programs, penyertaan, pencapaian, sekolah, …) + fungsi bantu sedia ada distub
// mengikut definisi production (disalin 3 Dis 2026), kemudian migrasi dijalankan dan aliran penuh diuji.
import { PGlite } from '@electric-sql/pglite';
import { pgcrypto } from '@electric-sql/pglite/contrib/pgcrypto';
import fs from 'node:fs';

const db = new PGlite({ extensions: { pgcrypto } });
let lulus = 0, gagal = 0;
const ok = (c, m) => { if (c) { lulus++; console.log('  ✓', m); } else { gagal++; console.log('  ✗', m); } };
const q = async (s, p) => (await db.query(s, p)).rows;
const v = async (s, p) => { const r = await q(s, p); return r[0] ? Object.values(r[0])[0] : undefined; };
const ralat = async (s, p) => { try { await db.query(s, p); return null; } catch (e) { return e.message; } };

await db.exec(`
create schema extensions; create extension pgcrypto schema extensions;
create role anon; create role authenticated; create role service_role;
create table app_secrets(key text primary key, value text);
insert into app_secrets values ('pseudonym_salt','garam-ujian');
create table sekolah(id bigint generated always as identity, kod text, nama text);
insert into sekolah(kod,nama) values ('YBA1001','SK BATU NIAH'),('YBA1002','SK SUBIS'),('YEA2001','SMK SUBIS');
create table pengguna(id uuid default gen_random_uuid(), role text, nama text, no_kp text unique, kod_sekolah text, status text, session_token text);
create table programs(id text primary key default gen_random_uuid()::text, tahun int, nama_program text, pengelola text, kod_pengelola text, bidang text,
  kategori text, peringkat text, tarikh text, tempat text, status text default 'DRAFT', hanya_penyertaan boolean default false);
create table penyertaan(id text primary key default gen_random_uuid()::text, tahun int, program_id text references programs(id), nama_program text, kod_sekolah text,
  nama_sekolah text, kategori_penyertaan text, nama_guru text, no_kp_guru text, bangsa_guru text, jantina_guru text, no_tel_guru text, nama_peserta text,
  no_kp_peserta text, jantina_peserta text, bangsa_peserta text, tarikh_daftar timestamptz default now(), id_peserta text, id_guru text);
create table pencapaian(id text primary key default gen_random_uuid()::text, tahun int, program_id text references programs(id), nama_program text, peringkat text,
  kategori text, tempat text, nama_sekolah text, nama_peserta text, no_kp_peserta text, nama_guru text, markah int, no_kp_guru text, kod_sekolah text, id_peserta text, id_guru text);
create table login_cuba(kunci text primary key, gagal int default 0, mula timestamptz default now(), kunci_hingga timestamptz);
create table had_kadar(kunci text primary key, n int default 0, mula timestamptz default now());

create function _norm_kp(p text) returns text language sql immutable as $$
  select case when length(regexp_replace(coalesce(p,''),'\\D','','g')) = 12
    then substr(regexp_replace(p,'\\D','','g'),1,6)||'-'||substr(regexp_replace(p,'\\D','','g'),7,2)||'-'||substr(regexp_replace(p,'\\D','','g'),9,4)
    else nullif(btrim(coalesce(p,'')),'') end $$;
create function _norm_nama(p text) returns text language sql immutable as $$ select nullif(upper(regexp_replace(btrim(coalesce(p,'')),'\\s+',' ','g')),'') $$;
create function _pseudo(p text) returns text language plpgsql stable set search_path = public, extensions as $$
declare v_norm text; begin v_norm := upper(regexp_replace(coalesce(p,''),'[^0-9A-Za-z]','','g')); if v_norm='' then return null; end if;
  return 'ID-'||left(encode(hmac(v_norm,(select value from app_secrets where key='pseudonym_salt'),'sha256'),'hex'),16); end $$;
create function _set_id_pseudo() returns trigger language plpgsql as $$ begin new.id_peserta := _pseudo(new.no_kp_peserta); new.id_guru := _pseudo(new.no_kp_guru); return new; end $$;
create trigger set_id_pseudo before insert or update of no_kp_peserta, no_kp_guru on penyertaan for each row execute function _set_id_pseudo();
create trigger set_id_pseudo before insert or update of no_kp_peserta, no_kp_guru on pencapaian for each row execute function _set_id_pseudo();
create function _sahkan_token(p_no_kp text, p_token text) returns text language plpgsql set search_path = public, extensions as $$
declare v_role text; begin if p_no_kp is null or p_token is null or p_token='' then return null; end if;
  select role into v_role from pengguna where no_kp=p_no_kp and status='AKTIF' and session_token = crypt(p_token, session_token); return v_role; end $$;
create function _boleh_urus_program(p_no_kp text, p_token text, p_program_id text) returns boolean language plpgsql as $$
declare v_role text; v_kod text; v_peng text; begin v_role := _sahkan_token(p_no_kp,p_token); if v_role is null then return false; end if;
  if v_role='admin' then return true; end if; if v_role<>'pkk' then return false; end if;
  select kod_sekolah into v_kod from pengguna where no_kp=p_no_kp; select kod_pengelola into v_peng from programs where id=p_program_id;
  return v_kod is not null and upper(trim(v_kod)) = upper(trim(coalesce(v_peng,''))); end $$;
create function _ip_klien() returns text language sql as $$ select '127.0.0.1' $$;
create function _had_kadar(p_kunci text, p_had int) returns void language plpgsql as $$
declare r had_kadar%rowtype; begin insert into had_kadar(kunci,n,mula) values (p_kunci,1,now()) on conflict (kunci) do update set
  n = case when had_kadar.mula < now()-interval '1 minute' then 1 else had_kadar.n+1 end returning * into r;
  if r.n > p_had then raise exception 'Terlalu banyak permintaan.'; end if; end $$;
create function _semak_kunci(p_kunci text) returns void language plpgsql as $$
declare v timestamptz; begin select kunci_hingga into v from login_cuba where kunci=p_kunci; if v is not null and v>now() then raise exception 'Terlalu banyak percubaan gagal.'; end if; end $$;
create function _rekod_gagal(p_kunci text, p_had int, p_minit int) returns void language plpgsql as $$
declare r login_cuba%rowtype; begin select * into r from login_cuba where kunci=p_kunci for update;
  if not found then insert into login_cuba(kunci,gagal,mula) values (p_kunci,1,now()); return; end if;
  update login_cuba set gagal=r.gagal+1, kunci_hingga = case when r.gagal+1>=p_had then now()+make_interval(mins=>p_minit) else null end where kunci=p_kunci; end $$;
create function _reset_cuba(p_kunci text) returns void language sql as $$ delete from login_cuba where kunci=p_kunci $$;
create function _topeng_nama(p_nama text) returns text language sql immutable as $$
  select coalesce(string_agg(case when t.ord=1 then t.w else left(t.w,1)||'***' end,' ' order by t.ord),'') from unnest(string_to_array(trim(coalesce(p_nama,'')),' ')) with ordinality as t(w,ord) where t.w<>'' $$;
create function markah_rasmi(p_peringkat text, p_tempat text) returns numeric language sql immutable as $$ select case when p_tempat like '%PERTAMA%' then 11 when p_tempat like '%KEDUA%' then 10 else 9 end $$;
create function _pencapaian_markah_auto() returns trigger language plpgsql as $$ begin if new.markah is null then new.markah := markah_rasmi(new.peringkat,new.tempat); end if; return new; end $$;
create trigger trg_pencapaian_markah_auto before insert on pencapaian for each row execute function _pencapaian_markah_auto();
create function replace_pencapaian(p_program_id text, p_entries jsonb, p_no_kp text, p_token text) returns void language plpgsql set search_path = public, extensions as $$
declare v_role text; v_prog programs%rowtype; begin v_role := _sahkan_token(p_no_kp,p_token); if v_role is null then raise exception 'Sesi tidak sah'; end if;
  select * into v_prog from programs where id=p_program_id;
  if exists (select 1 from jsonb_array_elements(p_entries) e where coalesce(e->>'no_kp_peserta','') ~ '^ID-') then raise exception 'ID anonim'; end if;
  delete from pencapaian where program_id=p_program_id;
  insert into pencapaian(program_id,tahun,nama_program,peringkat,kategori,tempat,nama_sekolah,kod_sekolah,nama_peserta,no_kp_peserta,nama_guru,no_kp_guru,markah)
  select p_program_id, v_prog.tahun, v_prog.nama_program, v_prog.peringkat, upper(btrim(e->>'kategori')), e->>'tempat', e->>'nama_sekolah', e->>'kod_sekolah',
    _norm_nama(e->>'nama_peserta'), _norm_kp(e->>'no_kp_peserta'), _norm_nama(e->>'nama_guru'), _norm_kp(e->>'no_kp_guru'), (e->>'markah')::int from jsonb_array_elements(p_entries) e; end $$;
`);

// Data sedia ada (sebelum migrasi): 1 program lama 2026 + penyertaan
await db.exec(`
insert into pengguna(role,nama,no_kp,kod_sekolah,status,session_token) values
 ('admin','PEGAWAI UPBM','800101-13-1111','PPD','AKTIF',extensions.crypt('tokadmin',extensions.gen_salt('bf'))),
 ('pkk','PKK BATU NIAH','810202-13-2222','YBA1001','AKTIF',extensions.crypt('tokpkk',extensions.gen_salt('bf'))),
 ('guru','GURU SUBIS','820303-13-3334','YBA1002','AKTIF',extensions.crypt('tokguru',extensions.gen_salt('bf')));
insert into programs(id,tahun,nama_program,kod_pengelola,peringkat,tarikh,tempat,status) values
 ('P-LAMA',2026,'KEJOHANAN CATUR 2026','YBA1001','DAERAH','2026-05-10','DEWAN SUBIS','TUTUP'),
 ('P-BARU',2027,'PERTANDINGAN SYARAHAN 2027','YBA1001','DAERAH','2027-03-15','SK BATU NIAH','DRAFT');
insert into penyertaan(program_id,kod_sekolah,nama_sekolah,kategori_penyertaan,nama_guru,no_kp_guru,nama_peserta,no_kp_peserta,jantina_peserta,bangsa_peserta,tarikh_daftar) values
 ('P-LAMA','YBA1001','SK BATU NIAH','INDIVIDU LELAKI','cikgu aminah','850505135556','ali bin abu','150101131235','LELAKI','MELAYU','2026-04-01'),
 ('P-LAMA','YBA1002','SK SUBIS','INDIVIDU PEREMPUAN','cikgu lim','860606-13-7778','siti binti ahmad','150202-13-1246','PEREMPUAN','IBAN','2026-04-02'),
 ('P-LAMA','YBA1002','SK SUBIS','INDIVIDU PEREMPUAN','cikgu lim','860606-13-7778','tanpa kp sah','12345','PEREMPUAN','CINA','2026-04-02');
insert into pencapaian(program_id,peringkat,kategori,tempat,nama_sekolah,kod_sekolah,nama_peserta,no_kp_peserta) values
 ('P-LAMA','DAERAH','INDIVIDU LELAKI','TEMPAT PERTAMA','SK BATU NIAH','YBA1001','ALI BIN ABU','150101-13-1235');
`);

console.log('\n1. Migrasi');
await db.exec(fs.readFileSync(new URL('../supabase/migrations/20261204_id_murid_guru_kehadiran.sql', import.meta.url), 'utf8'));
ok(true, 'migrasi berjalan tanpa ralat');
await db.exec(fs.readFileSync(new URL('../supabase/migrations/20261204_id_murid_guru_kehadiran.sql', import.meta.url), 'utf8'));
ok(true, 'migrasi boleh diulang (idempoten)');

console.log('\n2. ID & digit semak');
ok(await v(`select _idm_sah('SB-26-00057-' || _luhn_digit('2600057'))`), 'ID dengan digit semak betul = sah');
ok(!(await v(`select _idm_sah('SB-26-00057-' || ((_luhn_digit('2600057')+1)%10))`)), 'digit semak salah = tidak sah');
ok(!(await v(`select _idm_sah('SB-26-00075-' || _luhn_digit('2600057'))`)), 'dua digit bertukar tempat = tidak sah');
ok(await v(`select _kp_jantina('150101-13-1235')`) === 'LELAKI' && await v(`select _kp_jantina('150202131246')`) === 'PEREMPUAN', 'jantina daripada KP');
ok(String(await v(`select _kp_tarikh_lahir('150101131235')`)).startsWith('Thu Jan 01 2015') || (await v(`select _kp_tarikh_lahir('150101131235')::text`)) === '2015-01-01', 'tarikh lahir daripada KP');
ok(await v(`select _kp_topeng('150101131235')`) === '******-13-1235', 'KP bertopeng');

console.log('\n3. Jana daripada penyertaan sedia ada');
const tolakGuru = await ralat(`select idm_jana_dari_penyertaan('820303-13-3334','tokguru')`);
ok(tolakGuru && /admin/i.test(tolakGuru), 'guru ditolak');
const jana = await v(`select idm_jana_dari_penyertaan('800101-13-1111','tokadmin')`);
ok(jana.murid_baharu === 2 && jana.guru_baharu === 2, `2 murid + 2 guru dijana (KP tidak sah diabaikan) ${JSON.stringify(jana)}`);
const jana2 = await v(`select idm_jana_dari_penyertaan('800101-13-1111','tokadmin')`);
ok(jana2.murid_baharu === 0, 'diulang: tiada pendua');
const ali = (await q(`select * from murid where no_kp='150101-13-1235'`))[0];
ok(ali && /^SB-\d{2}-\d{5}-\d$/.test(ali.id) && ali.jantina === 'LELAKI' && ali.kod_sekolah === 'YBA1001' && ali.token_ibubapa.length === 24, `murid Ali: ${ali && ali.id}`);

console.log('\n4. Auto-daftar melalui borang lama');
await db.exec(`insert into penyertaan(program_id,kod_sekolah,nama_sekolah,kategori_penyertaan,nama_guru,no_kp_guru,nama_peserta,no_kp_peserta)
  values ('P-BARU','YBA1001','SK BATU NIAH','INDIVIDU LELAKI','cikgu aminah','850505-13-5556','abu bakar','160303-13-1357'),
         ('P-BARU','YBA1002','SK SUBIS','INDIVIDU PEREMPUAN','cikgu lim','860606-13-7778','siti binti ahmad','150202-13-1246'),
         ('P-BARU','YBA1002','SK SUBIS','INDIVIDU PEREMPUAN','cikgu lim','860606-13-7778','tanpa kp sah','12345')`);
ok(await v(`select count(*)::int from murid where no_kp='160303-13-1357'`) === 1, 'murid baharu dicipta automatik');
ok(await v(`select count(*)::int from murid`) === 3, 'tiada pendua bagi murid sedia ada');
const siri0 = await v(`select last_value::int from idm_siri_murid`);
await db.exec(`update penyertaan set no_kp_peserta = no_kp_peserta || '' where program_id='P-BARU'`);
await db.exec(`insert into penyertaan(program_id,kod_sekolah,nama_peserta,no_kp_peserta) values ('P-BARU','YBA1001','abu bakar','160303-13-1357')`);
ok(await v(`select last_value::int from idm_siri_murid`) === siri0, 'hantar semula borang tidak membazir nombor siri ID');
await db.exec(`delete from penyertaan where program_id='P-BARU' and kod_sekolah='YBA1001' and nama_guru is null`);

console.log('\n5. Senarai & import (skop sekolah)');
const senGuru = await v(`select idm_senarai('820303-13-3334','tokguru','MURID','YBA1001')`);
ok(senGuru.every(m => m.kod_sekolah === 'YBA1002') && senGuru.every(m => m.bangsa == null && /^\*{6}/.test(m.kp)), 'guru: sekolah sendiri sahaja, KP bertopeng, tiada bangsa');
const imp = await v(`select idm_simpan('820303-13-3334','tokguru','MURID',$1::jsonb)`, [JSON.stringify([
  { nama: 'murid apdm satu', kp: '170404131113', tahun_ting: 'TAHUN 4', kelas: '4 BESTARI', kod_sekolah: 'YBA1001' },
  { nama: 'ali bin abu', kp: '150101-13-1235' }, { nama: 'x', kp: '123' }])]);
ok(imp.baharu === 1 && imp.ditolak.length === 2, `import: 1 baharu, 2 ditolak (sekolah lain + KP tidak sah) ${JSON.stringify(imp)}`);
ok(await v(`select kod_sekolah from murid where no_kp='170404-13-1113'`) === 'YBA1002', 'guru tidak boleh tetapkan sekolah lain');
const idAli = ali.id, idSiti = await v(`select id from murid where no_kp='150202-13-1246'`), idAbu = await v(`select id from murid where no_kp='160303-13-1357'`);
const cari = await v(`select idm_cari('820303-13-3334','tokguru',$1)`, [[idSiti, idAli]]);
ok(cari.murid.length === 1 && cari.murid[0].kp === '150202-13-1246' && cari.tidak_dibenar.includes(idAli), 'idm_cari: KP sebenar sekolah sendiri; sekolah lain ditolak');

console.log('\n6. Urus setia');
ok(/Akses ditolak/.test(await ralat(`select us_lantik('820303-13-3334','tokguru','P-BARU','x')`) || ''), 'guru bukan pengelola tidak boleh melantik');
const lantik = await v(`select us_lantik('810202-13-2222','tokpkk','P-BARU','cikgu urus setia')`);
ok(/^\d{6}$/.test(lantik.pin), 'PKK pengelola melantik; PIN 6 digit');
ok(/PIN tidak sah/.test(await ralat(`select us_masuk('P-BARU','000000x')`) || ''), 'PIN salah ditolak');
const masuk = await v(`select us_masuk('P-BARU',$1,'ujian')`, [lantik.pin]);
ok(masuk.token && masuk.token.length === 64, 'PIN betul: token sesi');
const sen = await v(`select us_senarai($1)`, [masuk.token]);
const pesMurid = sen.peserta.filter(p => p.j === 'MURID'), pesGuru = sen.peserta.filter(p => p.j === 'GURU');
ok(pesMurid.length === 3 && pesGuru.length === 2, `senarai luar talian: 3 murid (termasuk tanpa KP) + 2 guru`);
ok(!JSON.stringify(sen).includes('150202-13-1246') && !JSON.stringify(sen).includes('IBAN'), 'senarai urus setia tiada No. KP & bangsa');
const tanpaKp = pesMurid.find(p => /^ID-/.test(p.id));
const sync = await v(`select us_sync($1,$2::jsonb,'ujian')`, [masuk.token, JSON.stringify([
  { id: idAbu, kaedah: 'QR', masa: new Date(Date.now() - 60000).toISOString() },
  { id: idSiti, kaedah: 'TAIP', masa: new Date().toISOString() },
  { id: tanpaKp.id.toUpperCase(), kaedah: 'NAMA', masa: new Date().toISOString() },
  { id: idAli, kaedah: 'QR', masa: new Date().toISOString() },
  { id: 'SB-99-99999-0', kaedah: 'TAIP' }])]);
ok(sync.diterima === 4 && sync.ditolak.length === 1, `sync: 4 diterima (Ali = ganti), 1 ditolak ${JSON.stringify(sync)}`);
ok(await v(`select ganti from program_kehadiran where id_orang=$1`, [idAli]) === true, 'Ali ditanda murid ganti');
const awal = await v(`select masa_imbas from program_kehadiran where id_orang=$1`, [idAbu]);
await v(`select us_sync($1,$2::jsonb)`, [masuk.token, JSON.stringify([{ id: idAbu, kaedah: 'TAIP', masa: new Date().toISOString() }])]);
ok(+await v(`select masa_imbas from program_kehadiran where id_orang=$1`, [idAbu]) === +awal, 'imbasan berganda: masa paling awal kekal');

console.log('\n7. Pencapaian & pengesahan');
const idApdm = await v(`select id from murid where no_kp='170404-13-1113'`);
const pc = await v(`select us_pencapaian_simpan($1,$2::jsonb)`, [masuk.token, JSON.stringify([
  { id: idAbu, kategori: 'INDIVIDU LELAKI', tempat: 'TEMPAT PERTAMA' },
  { id: idSiti, kategori: 'INDIVIDU PEREMPUAN', tempat: 'TEMPAT KEDUA' },
  { id: idApdm, kategori: 'X', tempat: 'TEMPAT PERTAMA' }])]);
ok(pc.disimpan === 2 && pc.ditolak.length === 1, 'draf: 2 disimpan, yang tidak hadir ditolak');
const rk = await v(`select kehadiran_ringkasan('810202-13-2222','tokpkk','P-BARU')`);
ok(rk.draf.length === 2 && rk.ganti.length === 1 && rk.sekolah.length === 2, 'ringkasan kehadiran untuk PKK');
ok(/admin daerah sahaja/.test(await ralat(`select sahkan_keputusan('810202-13-2222','tokpkk','P-BARU')`) || ''), 'PKK tidak boleh mengesahkan (admin sahaja)');
ok((await v(`select program_status_keputusan('P-BARU')`)).disahkan === false, 'status keputusan: belum disahkan');
const sah = await v(`select sahkan_keputusan('800101-13-1111','tokadmin','P-BARU')`);
ok(sah.pencapaian_ditambah === 2, 'sahkan: draf masuk ke jadual pencapaian');
ok(await v(`select count(*)::int from pencapaian where program_id='P-BARU' and markah is not null and no_kp_peserta='160303-13-1357'`) === 1, 'markah rasmi diisi oleh trigger sedia ada');
ok(/telah disahkan/.test(await ralat(`select us_pencapaian_simpan($1,'[]')`, [masuk.token]) || ''), 'urus setia tidak boleh ubah selepas disahkan');

console.log('\n8. Rekod ibu bapa & sijil');
const tokAbu = await v(`select token_ibubapa from murid where id=$1`, [idAbu]);
const rAbu = await v(`select rekod_murid($1)`, [tokAbu]);
const akt = rAbu.aktiviti.find(a => a.program_id === 'P-BARU');
ok(akt && akt.hadir && akt.pencapaian.length === 1 && akt.sijil && akt.sijil.rasmi, 'Abu: hadir, pencapaian, sijil rasmi');
ok(!JSON.stringify(rAbu).includes('160303'), 'rekod ibu bapa tiada No. KP');
const rAli = await v(`select rekod_murid($1)`, [ali.token_ibubapa]);
ok(rAli.aktiviti.some(a => a.program_id === 'P-LAMA' && a.pencapaian.length === 1 && !a.sijil), 'Ali: rekod lama 2026 + pencapaian lama (tiada e-sijil)');
ok(rAli.aktiviti.some(a => a.program_id === 'P-BARU' && a.hadir), 'Ali: penyertaan sebagai murid ganti');
ok(/tidak sah/.test(await ralat(`select rekod_murid('salah-salah-salah-salah')`) || ''), 'token salah ditolak');
const ss = await v(`select semak_sijil($1,'P-BARU','PENCAPAIAN',$2)`, [idAbu, akt.sijil.sig_pencapaian]);
ok(ss.sah && ss.nama === 'ABU B***' && ss.pencapaian.length === 1, 'semak sijil: sah, nama bertopeng');
ok((await v(`select semak_sijil($1,'P-BARU','PENCAPAIAN','0000000000000000')`, [idAbu])).sah === false, 'tandatangan palsu ditolak');
const tokBaru = await v(`select idm_token_baharu('810202-13-2222','tokpkk',$1)`, [idAbu]);
ok(tokBaru !== tokAbu && /tidak sah/.test(await ralat(`select rekod_murid($1)`, [tokAbu]) || ''), 'jana semula token: link lama mati');

console.log('\n9. Takwim');
await v(`select takwim_simpan('800101-13-1111','tokadmin',$1::jsonb)`, [JSON.stringify([{ id: 'P-BARU', status_takwim: 'DISAHKAN' }])]);
await db.exec(`update program_jadual set keputusan_disahkan=false where program_id='P-BARU'; update programs set status='DRAFT' where id='P-BARU';`);
ok(await v(`select takwim_jalan('2027-02-01')`) === 0, 'T-42: tiada tindakan');
ok(await v(`select takwim_jalan('2027-02-13')`) === 1 && await v(`select status from programs where id='P-BARU'`) === 'AKTIF', 'T-30: BUKA + status AKTIF');
ok(await v(`select takwim_jalan('2027-02-13')`) === 0, 'diulang: idempoten');
ok(await v(`select takwim_jalan('2027-03-09')`) === 1, 'T-6: TUTUP (urus setia sudah dilantik -> tiada LANTIK)');
ok(await v(`select takwim_jalan('2027-03-14')`) === 1, 'T-1: INGAT');
ok(await v(`select takwim_jalan('2027-03-22')`) === 1, 'T+7: SAHKAN (pencapaian sudah ada -> tiada PENCAPAIAN)');
const notis = await v(`select notifikasi_saya('810202-13-2222','tokpkk')`);
ok(notis.some(n => n.jenis === 'INGAT') && !notis.some(n => n.jenis === 'SAHKAN'), 'loceng PKK: notis sekolah sendiri, bukan notis admin');
const gil = await v(`select telegram_giliran()`);
ok(gil.length === 4, 'giliran Telegram: 4 mesej belum dihantar');
const kod = await v(`select telegram_jana_kod('810202-13-2222','tokpkk')`);
ok(await v(`select telegram_sambung($1, 12345)`, [kod.kod]) === 'PKK BATU NIAH' && await v(`select telegram_sambung($1, 12345)`, [kod.kod]) == null, 'kod Telegram sekali guna');


console.log('\n10. Sunting rekod');
await v(`select idm_kemaskini('820303-13-3334','tokguru',$1,$2::jsonb)`, [idSiti, JSON.stringify({ kelas: '5 cemerlang', bangsa: 'iban' })]);
ok(await v(`select kelas from murid where id=$1`, [idSiti]) === '5 CEMERLANG', 'guru sunting murid sekolah sendiri');
ok(/sekolah sendiri/.test(await ralat(`select idm_kemaskini('820303-13-3334','tokguru',$1,'{}'::jsonb)`, [idAbu]) || ''), 'guru tidak boleh sunting murid sekolah lain');
ok(/ID lain/.test(await ralat(`select idm_kemaskini('820303-13-3334','tokguru',$1,$2::jsonb)`, [idSiti, JSON.stringify({ kp: '160303131357' })]) || ''), 'KP pendua ditolak');
console.log('\n11. OPR & logo');
ok(/Akses ditolak/.test(await ralat(`select logo_simpan('810202-13-2222','tokpkk','PPD','data:image/png;base64,AAAA')`) || ''), 'PKK tidak boleh tukar logo PPD');
await v(`select logo_simpan('810202-13-2222','tokpkk','YBA1001','data:image/png;base64,AAAA')`);
await v(`select logo_simpan('800101-13-1111','tokadmin','PPD','data:image/png;base64,BBBB')`);
const lg = await v(`select logo_baca(array['PPD','YBA1001','YBA1002'])`);
ok(lg.PPD && lg.YBA1001 && !lg.YBA1002, 'logo PPD + sekolah dibaca');
ok(/Akses ditolak/.test(await ralat(`select opr_simpan('820303-13-3334','tokguru','P-BARU','{}')`) || ''), 'guru bukan pengelola tidak boleh simpan OPR');
await v(`select opr_simpan('810202-13-2222','tokpkk','P-BARU',$1::jsonb)`, [JSON.stringify({ isu: 'x', objektif: ['a'] })]);
const ob = await v(`select opr_baca('810202-13-2222','tokpkk','P-BARU')`);
ok(ob.boleh && ob.data.isu === 'x' && ob.kehadiran.murid_hadir === 3 && ob.kehadiran.murid_daftar === 3, `OPR dibaca + statistik kehadiran ${JSON.stringify(ob.kehadiran)}`);

console.log(`\n${lulus} lulus, ${gagal} gagal`);
process.exit(gagal ? 1 : 0);
