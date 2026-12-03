// Ujian enjin import pintar (fungsi tulen). Jalankan: node tools/uji-import-pintar.js
const fs = require('fs'), vm = require('vm');
const ctx = { window: {}, globalThis: {} }; ctx.globalThis = ctx.window; vm.createContext(ctx);
const src = fs.readFileSync(__dirname + '/../js/37-import-pintar.js', 'utf8').split('// ---------------- UI')[0];
vm.runInContext(src, ctx); const IMP = ctx.window.IMP;
let lulus = 0, gagal = 0; const ok = (c, m) => { c ? lulus++ : gagal++; console.log((c ? '  ✓ ' : '  ✗ ') + m); };

console.log('Nilai');
ok(IMP.kp(150101131235).v === '150101-13-1235', 'KP nombor Excel');
ok(IMP.kp(50505135556).v === '050505-13-5556', 'KP sifar hadapan hilang (11 digit)');
ok(IMP.kp('150101 13 1235').v === '150101-13-1235', 'KP dengan ruang');
ok(/saintifik/.test(IMP.kp('1.50101E+11').isu), 'KP notasi saintifik dikesan');
ok(/Tarikh/.test(IMP.kp('151301131235').isu), 'bulan 13 dalam KP dikesan');
ok(IMP.nama('  12. ali   bin abu ') === 'ALI BIN ABU', 'nama: bil. & ruang dibuang');
ok(IMP.nama('siti bt. ahmad') === 'SITI BINTI AHMAD', 'nama: BT. -> BINTI');
ok(IMP.jantina('l') === 'LELAKI' && IMP.jantina('Female') === 'PEREMPUAN', 'jantina sinonim');
ok(IMP.bangsa('Chinese') === 'CINA' && IMP.bangsa('kaYan') === 'ORANG ULU' && IMP.bangsa('Melanau') === 'MELANAU', 'bangsa sinonim');
let tk = IMP.tahunKelas('', '4 Bestari'); ok(tk.tahun === 'TAHUN 4' && tk.kelas === 'BESTARI', `kelas gabung "4 Bestari" -> ${JSON.stringify(tk)}`);
tk = IMP.tahunKelas('Ting. 2', 'Anggerik', '', true); ok(tk.tahun === 'TINGKATAN 2' && tk.kelas === 'ANGGERIK', `Ting. 2 ${JSON.stringify(tk)}`);
tk = IMP.tahunKelas('', '', '5 MUSYTARI'); ok(tk.tahun === 'TAHUN 5' && tk.kelas === 'MUSYTARI', `nama sheet sebagai kelas ${JSON.stringify(tk)}`);
tk = IMP.tahunKelas('2', '', '', true); ok(tk.tahun === 'TINGKATAN 2', 'sekolah menengah: "2" -> TINGKATAN 2');
ok(IMP.tel(123456789) === '0123456789' && IMP.tel('+6012-345 6789') === '0123456789', 'no. tel');

console.log('Struktur: eksport APDM (tajuk laporan + baris tajuk di tengah)');
const apdm = [['SENARAI MURID'], ['SK BATU NIAH (YBA1001)'], [], ['BIL', 'NAMA MURID', 'NO. MYKID', 'JANTINA', 'KAUM', 'KELAS', 'AGAMA'],
  [1, 'ALI BIN ABU', 150101131235, 'L', 'Melayu', '4 BESTARI', 'ISLAM'], [2, 'SITI BT AHMAD', '150202-13-1246', 'P', 'Iban', '4 BESTARI', 'KRISTIAN'],
  [3, 'LIM AH KAU', 50303131357, 'P', 'Chinese', '4 BESTARI', 'BUDDHA'], [4, 'ALI BIN ABU', 150101131235, 'L', 'Melayu', '4 BESTARI', ''], ['', 'JUMLAH: 4']];
let an = IMP.analisis(apdm); ok(an.tajuk === 3 && !an.teka, 'baris tajuk dikesan pada baris 4');
let r = IMP.rekod(apdm, an, {}); ok(r.length === 4, `4 rekod (baris JUMLAH diabaikan): ${r.length}`);
ok(r[0].kp === '150101-13-1235' && r[0].bangsa === 'MELAYU' && r[0].tahun_ting === 'TAHUN 4' && r[0].kelas === 'BESTARI', 'rekod 1 bersih');
ok(r[2].kp === '050303-13-1357' && r[2].jantina === 'LELAKI' && r[2].amaran.length === 1, 'jantina KP digunakan + amaran percanggahan');
ok(!r[3].sah && /berulang/.test(r[3].isu[0]), 'KP berulang ditanda');

console.log('Struktur: tanpa tajuk (teka kandungan)');
const tanpa = [[1, 'MUHAMMAD AQIL BIN ABDULLAH', '150505131111', 'LELAKI', 'MELAYU'], [2, 'NUR AISYAH BINTI JOSEPH', '150606132222', 'PEREMPUAN', 'BIDAYUH'], [3, 'DANIEL ANAK JOHNNY', '150707133333', 'LELAKI', 'IBAN']];
an = IMP.analisis(tanpa); ok(an.teka && an.map[1] === 'nama' && an.map[2] === 'kp' && an.map[3] === 'jantina' && an.map[4] === 'bangsa' && an.map[0] === 'abai', `teka: ${JSON.stringify(an.map)}`);
r = IMP.rekod(tanpa, an, {}); ok(r.length === 3 && r.every(x => x.sah), '3 rekod sah daripada fail tanpa tajuk');

console.log('Struktur: CSV Inggeris, koma bertitik');
const csv = IMP.csvKeAoa('﻿Name;IC No;Race;Form;Class\r\n"TAN, MEI LING";090909-13-0002;Chinese;2;Anggerik\r\n');
an = IMP.analisis(csv); r = IMP.rekod(csv, an, { menengah: true });
ok(r.length === 1 && r[0].nama === 'TAN, MEI LING' && r[0].kp === '090909-13-0002' && r[0].tahun_ting === 'TINGKATAN 2' && r[0].kelas === 'ANGGERIK', `CSV ; ${JSON.stringify(r[0])}`);

console.log('Struktur: guru');
const gr = [['Nama Guru', 'No. Kad Pengenalan', 'No. Telefon', 'E-mel'], ['Cikgu Aminah Said', '850505-13-5556', 123456789, 'Aminah@MOE-DL.edu.my']];
an = IMP.analisis(gr); r = IMP.rekod(gr, an, { jenis: 'GURU' });
ok(r[0].no_tel === '0123456789' && r[0].emel === 'aminah@moe-dl.edu.my' && r[0].kp === '850505-13-5556', 'guru: tel & emel');

console.log(`\n${lulus} lulus, ${gagal} gagal`); process.exit(gagal ? 1 : 0);
