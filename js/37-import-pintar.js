// ================================================================
// == IMPORT PINTAR DATA MURID / GURU (Excel .xlsx/.xls, CSV, TSV, tampal)
// ================================================================
// Fail daripada sekolah datang dalam pelbagai bentuk (eksport APDM, senarai kelas buatan sendiri, CSV, satu sheet setiap kelas).
// Enjin ini:
//   1. Baca SEMUA sheet (pilihan gabung), cari baris tajuk dalam 40 baris pertama (abaikan tajuk laporan/logo/baris kosong).
//   2. Padankan lajur melalui sinonim (NAMA MURID, NO. MYKID, KAUM, DARJAH, …). Tiada tajuk -> teka mengikut kandungan.
//   3. Bersihkan nilai: No. KP (nombor Excel, sifar hadapan hilang, sengkang/ruang, notasi saintifik), nama (bil./nombor hadapan,
//      ruang berganda), jantina (L/P/M/F), bangsa (sinonim), tahun & kelas (pecah "4 BESTARI", "TING. 2 ANGGERIK", nama sheet).
//   4. Semak setiap baris: KP 12 digit, tarikh lahir dalam KP sah, pendua dalam fail, jantina fail vs KP. Pratonton + ubah padanan
//      lajur sebelum simpan. Hanya baris sah dihantar (kelompok 500) ke RPC idm_simpan.
// Fungsi tulen (tanpa DOM) dieksport sebagai window.IMP untuk diuji: tools/uji-import-pintar.js
(function (G) {
  'use strict';
  var MEDAN = {
    nama:   { lbl: 'Nama', sin: ['NAMA', 'NAMA MURID', 'NAMA PELAJAR', 'NAMA PENUH', 'NAMA GURU', 'NAMA PESERTA', 'NAMA PEGAWAI', 'NAME', 'FULL NAME', 'STUDENT NAME', 'NAMA (HURUF BESAR)'] },
    kp:     { lbl: 'No. KP / MyKid', sin: ['NO KP', 'NOKP', 'KP', 'NO KAD PENGENALAN', 'KAD PENGENALAN', 'NO PENGENALAN', 'MYKAD', 'NO MYKAD', 'MYKID', 'NO MYKID', 'IC', 'NO IC', 'NRIC', 'NO NRIC', 'NO KP MURID', 'NO KP GURU', 'NO KP BARU', 'IC NO', 'IDENTITY CARD'] },
    jantina:{ lbl: 'Jantina', sin: ['JANTINA', 'SEX', 'GENDER', 'J', 'L P', 'JANTINA L P'] },
    bangsa: { lbl: 'Bangsa', sin: ['BANGSA', 'KAUM', 'ETNIK', 'KETURUNAN', 'RACE', 'ETHNIC', 'ETHNICITY'] },
    tahun:  { lbl: 'Tahun / Tingkatan', sin: ['TAHUN', 'TINGKATAN', 'DARJAH', 'TING', 'TAHAP', 'GRED', 'YEAR', 'FORM', 'STANDARD', 'TAHUN TINGKATAN'] },
    kelas:  { lbl: 'Kelas', sin: ['KELAS', 'NAMA KELAS', 'CLASS', 'KELAS MURID'] },
    tel:    { lbl: 'No. telefon', sin: ['NO TEL', 'NO TELEFON', 'TELEFON', 'TEL', 'NO HP', 'HP', 'NO HANDPHONE', 'PHONE', 'MOBILE', 'NO TEL BIMBIT'] },
    emel:   { lbl: 'Emel', sin: ['EMEL', 'E MEL', 'EMAIL', 'E MAIL', 'ALAMAT EMEL', 'EMEL DELIMa', 'EMEL MOE'] },
    kod:    { lbl: 'Kod sekolah', sin: ['KOD SEKOLAH', 'KOD', 'SCHOOL CODE', 'KOD INSTITUSI'] },
    abai:   { lbl: '(abaikan)', sin: ['BIL', 'NO', 'BILANGAN', 'NO BIL', 'NO SIRI', 'ALAMAT', 'TARIKH LAHIR', 'AGAMA', 'CATATAN', 'NO SIJIL LAHIR', 'SIJIL LAHIR', 'NAMA BAPA', 'NAMA IBU', 'NAMA PENJAGA', 'TARIKH MASUK'] }
  };
  var BANGSA = { 'MELAYU': 'MELAYU', 'MALAY': 'MELAYU', 'CINA': 'CINA', 'CHINESE': 'CINA', 'TIONGHUA': 'CINA', 'TIONGHOA': 'CINA', 'INDIA': 'INDIA', 'INDIAN': 'INDIA', 'TAMIL': 'INDIA',
    'IBAN': 'IBAN', 'BIDAYUH': 'BIDAYUH', 'BAJAU': 'BAJAU', 'KADAZAN': 'KADAZAN', 'KADAZANDUSUN': 'KADAZAN', 'KADAZAN DUSUN': 'KADAZAN', 'DUSUN': 'KADAZAN',
    'ORANG ULU': 'ORANG ULU', 'ORANGULU': 'ORANG ULU', 'KAYAN': 'ORANG ULU', 'KENYAH': 'ORANG ULU', 'KELABIT': 'ORANG ULU', 'PENAN': 'ORANG ULU', 'BERAWAN': 'ORANG ULU', 'KAJANG': 'ORANG ULU', 'LUN BAWANG': 'ORANG ULU', 'SEKAPAN': 'ORANG ULU', 'PUNAN': 'ORANG ULU',
    'MELANAU': 'MELANAU', 'LAIN LAIN': 'LAIN-LAIN', 'LAINLAIN': 'LAIN-LAIN', 'LAIN': 'LAIN-LAIN', 'OTHERS': 'LAIN-LAIN', 'OTHER': 'LAIN-LAIN', 'PRIBUMI SARAWAK LAIN': 'LAIN-LAIN', 'BUMIPUTERA LAIN': 'LAIN-LAIN' };

  function bersihTajuk(v) { return String(v == null ? '' : v).toUpperCase().replace(/[._\-\/()\[\]:#*]+/g, ' ').replace(/\s+/g, ' ').trim(); }
  function padanTajuk(v) {
    var t = bersihTajuk(v); if (!t) return null;
    var terbaik = null, skor = 0;
    Object.keys(MEDAN).forEach(function (k) {
      MEDAN[k].sin.forEach(function (s) {
        var sc = t === s ? 3 : (t.indexOf(s) === 0 && s.length >= 3) ? 2 : (s.length >= 4 && t.indexOf(s) > -1) ? 1 : 0;
        if (sc > skor || (sc === skor && sc && s.length > (terbaik && terbaik.len || 0))) { skor = sc; terbaik = { k: k, len: s.length }; }
      });
    });
    // "NO" sahaja = bil.; "NO KP …" sudah dipadan lebih panjang
    return skor ? terbaik.k : null;
  }

  // ---------- Pembersihan nilai ----------
  function kp(v) {
    if (v == null || v === '') return { v: '', isu: 'KP kosong' };
    if (typeof v === 'number') { if (!isFinite(v)) return { v: '', isu: 'KP rosak' }; v = Math.round(v).toString(); }
    var s = String(v).trim();
    if (/e\+?\d+$/i.test(s)) return { v: '', isu: 'KP dalam notasi saintifik (format lajur Excel sebagai Text dan eksport semula)' };
    var d = s.replace(/\D/g, '');
    if (d.length === 11 && /^\d{11}$/.test(s.replace(/[\s-]/g, ''))) d = '0' + d;   // sifar hadapan hilang (lahir 2000-2009)
    if (d.length === 10) d = '00' + d;
    if (d.length !== 12) return { v: '', isu: 'KP bukan 12 digit (' + s.slice(0, 16) + ')' };
    var bl = +d.slice(2, 4), hr = +d.slice(4, 6);
    if (bl < 1 || bl > 12 || hr < 1 || hr > 31) return { v: d.slice(0, 6) + '-' + d.slice(6, 8) + '-' + d.slice(8), isu: 'Tarikh lahir dalam KP tidak sah' };
    return { v: d.slice(0, 6) + '-' + d.slice(6, 8) + '-' + d.slice(8), isu: '' };
  }
  function jantinaKP(k) { var d = String(k || '').replace(/\D/g, ''); return d.length === 12 ? (+d[11] % 2 ? 'LELAKI' : 'PEREMPUAN') : ''; }
  function jantina(v) { v = bersihTajuk(v); return /^(L|LELAKI|LAKI LAKI|M|MALE|BOY)$/.test(v) ? 'LELAKI' : /^(P|PEREMPUAN|F|FEMALE|W|WANITA|GIRL)$/.test(v) ? 'PEREMPUAN' : ''; }
  function nama(v) {
    var s = String(v == null ? '' : v).replace(/\s+/g, ' ').trim().toUpperCase();
    s = s.replace(/^\d{1,4}\s*[.)\-]\s*/, '');                    // "1. ALI" / "12) ALI"
    s = s.replace(/\s*\((L|P|LELAKI|PEREMPUAN)\)$/, '');
    return s.replace(/\bBT\.?\s/g, 'BINTI ').replace(/\bBIN\.\s/g, 'BIN ').replace(/\bA\/K\b/g, 'ANAK').replace(/\s+/g, ' ').trim();
  }
  function bangsa(v) { var t = bersihTajuk(v); if (!t) return ''; return BANGSA[t] || BANGSA[t.replace(/\s/g, '')] || t; }
  // "4 BESTARI" -> {tahun:'TAHUN 4', kelas:'BESTARI'}; "TING. 2 ANGGERIK" -> TINGKATAN 2; "T4" ; "PERALIHAN"
  function tahunKelas(tahunV, kelasV, sheet, menengah) {
    var t = bersihTajuk(tahunV), k = bersihTajuk(kelasV), out = { tahun: '', kelas: '' };
    var pecah = function (s) {
      var m = /^(?:(TAHUN|DARJAH|TINGKATAN|TING|T|F|FORM|STD|STANDARD|YEAR)\s*)?([1-6]|PERALIHAN|PRA)\b\s*(.*)$/.exec(s);
      if (!m) return null;
      var jenis = m[1] ? (/^(TINGKATAN|TING|F|FORM)$/.test(m[1]) ? 'TINGKATAN' : /^T$/.test(m[1]) ? (menengah ? 'TINGKATAN' : 'TAHUN') : 'TAHUN') : (menengah ? 'TINGKATAN' : 'TAHUN');
      return { tahun: /PERALIHAN|PRA/.test(m[2]) ? (m[2] === 'PRA' ? 'PRASEKOLAH' : 'PERALIHAN') : jenis + ' ' + m[2], kelas: m[3].trim() };
    };
    if (t) { var a = pecah(t); if (a) { out.tahun = a.tahun; if (a.kelas) out.kelas = a.kelas; } else out.tahun = t; }
    if (k) { var b = !out.tahun ? pecah(k) : null; if (b && b.kelas) { out.tahun = b.tahun; out.kelas = b.kelas; } else if (!out.kelas || out.kelas !== k) out.kelas = (b && !b.kelas && !out.tahun) ? '' : k; if (b && !b.kelas && !out.tahun) out.tahun = b.tahun; }
    if (!out.tahun && sheet) { var c = pecah(bersihTajuk(sheet)); if (c) { out.tahun = c.tahun; if (!out.kelas) out.kelas = c.kelas; } }
    if (out.kelas && out.tahun && out.kelas.indexOf(out.tahun) === 0) out.kelas = out.kelas.slice(out.tahun.length).trim();
    return out;
  }
  function tel(v) { var d = String(v == null ? '' : (typeof v === 'number' ? Math.round(v) : v)).replace(/\D/g, ''); if (!d) return ''; if (/^1\d{8,9}$/.test(d)) d = '0' + d; if (/^601/.test(d)) d = d.slice(1); return d; }

  // ---------- Analisis struktur ----------
  // aoa = array baris (array sel). Pulangkan { tajuk: indeks baris tajuk atau -1, map: {indeksLajur: medan}, lebar }
  function analisis(aoa) {
    var maksBaris = Math.min(aoa.length, 40), terbaik = { i: -1, n: 0, map: {} };
    for (var i = 0; i < maksBaris; i++) {
      var row = aoa[i] || [], map = {}, guna = {}, n = 0;
      row.forEach(function (c, j) { var k = padanTajuk(c); if (k && k !== 'abai' && !guna[k]) { map[j] = k; guna[k] = 1; n++; } else if (k === 'abai') map[j] = 'abai'; });
      if (guna.nama && guna.kp) n += 2;
      if (n > terbaik.n) terbaik = { i: i, n: n, map: map };
    }
    var lebar = aoa.reduce(function (m, r) { return Math.max(m, (r || []).length); }, 0);
    if (terbaik.n >= 3 && Object.keys(terbaik.map).some(function (j) { return terbaik.map[j] === 'nama'; })) return { tajuk: terbaik.i, map: terbaik.map, lebar: lebar, teka: false };
    return { tajuk: -1, map: tekaKandungan(aoa, lebar), lebar: lebar, teka: true };
  }
  // Tiada tajuk dikenali: teka setiap lajur daripada kandungan 200 baris pertama.
  function tekaKandungan(aoa, lebar) {
    var sampel = aoa.slice(0, 200), skor = [];
    for (var j = 0; j < lebar; j++) {
      var s = { kp: 0, nama: 0, jantina: 0, bangsa: 0, tahun: 0, tel: 0, emel: 0, bil: 0, n: 0 };
      sampel.forEach(function (r, i) {
        var v = r && r[j]; if (v == null || v === '') return; s.n++;
        var t = String(typeof v === 'number' ? Math.round(v) : v).trim(), d = t.replace(/\D/g, '');
        if ((d.length === 12 || d.length === 11) && /^[\d\s-]+$/.test(t)) s.kp++;
        else if (/^[A-Z@'.\/ -]{6,}$/i.test(t) && t.split(/\s+/).length >= 2) s.nama++;
        if (jantina(t)) s.jantina++;
        if (BANGSA[bersihTajuk(t)]) s.bangsa++;
        if (/^(TAHUN|TINGKATAN|TING|DARJAH|T|F)?\s*[1-6]\b/i.test(t) && t.length < 25) s.tahun++;
        if (/^(\+?6)?01\d[\d\s-]{7,9}$/.test(t)) s.tel++;
        if (/@/.test(t)) s.emel++;
        if (typeof v === 'number' && v === i + 1) s.bil++;
      });
      skor.push(s);
    }
    var map = {}, guna = {};
    skor.forEach(function (s, j) { if (s.n && s.bil / s.n > 0.8) map[j] = 'abai'; });   // lajur BIL (1,2,3…) dahulu
    ['kp', 'emel', 'tel', 'jantina', 'bangsa', 'nama', 'tahun'].forEach(function (k) {
      var best = -1, bv = 0;
      skor.forEach(function (s, j) { if (map[j] || !s.n) return; var r = s[k] / s.n; if (r > 0.6 && r > bv) { bv = r; best = j; } });
      if (best > -1 && !guna[k]) { map[best] = k; guna[k] = 1; }
    });
    return map;
  }

  // Tukar baris kepada rekod bersih + isu. opsyen: { jenis:'MURID'|'GURU', sheet, menengah, kodLalai }
  function rekod(aoa, an, op) {
    op = op || {};
    var out = [], kpLihat = {}, col = {};
    Object.keys(an.map).forEach(function (j) { if (an.map[j] !== 'abai') col[an.map[j]] = +j; });
    var ambil = function (r, k) { return col[k] == null ? '' : r[col[k]]; };
    for (var i = an.tajuk + 1; i < aoa.length; i++) {
      var r = aoa[i] || []; if (!r.some(function (c) { return c != null && String(c).trim() !== ''; })) continue;
      var nm = nama(ambil(r, 'nama')), k = kp(ambil(r, 'kp'));
      if (!nm && !k.v) continue;
      if (/^(JUMLAH|TOTAL|DISEDIAKAN|DISAHKAN|NOTA)\b/.test(nm)) continue;
      var jf = jantina(ambil(r, 'jantina')), jk = jantinaKP(k.v), isu = [];
      if (!nm) isu.push('Nama kosong');
      if (k.isu) isu.push(k.isu);
      if (k.v && kpLihat[k.v]) isu.push('KP berulang dalam fail (baris ' + kpLihat[k.v] + ')');
      var amaran = [];
      if (jf && jk && jf !== jk) amaran.push('Jantina dalam fail (' + jf + ') berbeza daripada KP; KP digunakan');
      var tk = tahunKelas(ambil(r, 'tahun'), ambil(r, 'kelas'), op.sheet, op.menengah);
      var o = { baris: i + 1, sheet: op.sheet || '', nama: nm, kp: k.v, jantina: jk || jf, bangsa: bangsa(ambil(r, 'bangsa')),
                tahun_ting: tk.tahun, kelas: tk.kelas, no_tel: tel(ambil(r, 'tel')), emel: String(ambil(r, 'emel') || '').trim().toLowerCase(),
                kod_sekolah: String(ambil(r, 'kod') || op.kodLalai || '').trim().toUpperCase(), isu: isu, amaran: amaran, sah: !isu.length };
      if (k.v && !kpLihat[k.v]) kpLihat[k.v] = i + 1;
      out.push(o);
    }
    return out;
  }

  // Baca fail -> [{nama sheet, aoa}] (perlukan SheetJS untuk xlsx/xls; CSV/TSV dibaca terus jika tiada).
  function bacaFail(fail) {
    return new Promise(function (ok, gagal) {
      var fr = new FileReader(), teks = /\.(csv|tsv|txt)$/i.test(fail.name);
      fr.onerror = function () { gagal(new Error('Fail tidak dapat dibaca.')); };
      fr.onload = function () {
        try {
          if (typeof XLSX === 'undefined') {
            if (!teks) return gagal(new Error('Pembaca Excel belum dimuat. Tunggu sebentar dan cuba lagi.'));
            return ok([{ nama: fail.name, aoa: csvKeAoa(fr.result) }]);
          }
          var wb = teks ? XLSX.read(fr.result, { type: 'string', raw: true }) : XLSX.read(new Uint8Array(fr.result), { type: 'array', cellDates: false });
          ok(wb.SheetNames.map(function (n) { return { nama: n, aoa: XLSX.utils.sheet_to_json(wb.Sheets[n], { header: 1, raw: true, defval: '', blankrows: false }) }; })
            .filter(function (s) { return s.aoa.length; }));
        } catch (e) { gagal(new Error('Format fail tidak dikenali: ' + e.message)); }
      };
      if (teks) fr.readAsText(fail); else fr.readAsArrayBuffer(fail);
    });
  }
  function csvKeAoa(t) {
    t = String(t || '').replace(/^﻿/, '');
    var baris0 = t.split(/\r?\n/)[0] || '', pem = (baris0.match(/\t/g) || []).length > 0 ? '\t' : (baris0.match(/;/g) || []).length > (baris0.match(/,/g) || []).length ? ';' : ',';
    var rows = [], row = [], cell = '', q = false;
    for (var i = 0; i < t.length; i++) {
      var c = t[i];
      if (q) { if (c === '"') { if (t[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += c; }
      else if (c === '"') q = true; else if (c === pem) { row.push(cell); cell = ''; }
      else if (c === '\n') { row.push(cell.replace(/\r$/, '')); rows.push(row); row = []; cell = ''; } else cell += c;
    }
    if (cell || row.length) { row.push(cell); rows.push(row); }
    return rows.filter(function (r) { return r.some(function (x) { return String(x).trim(); }); });
  }

  G.IMP = { MEDAN: MEDAN, analisis: analisis, rekod: rekod, kp: kp, nama: nama, jantina: jantina, bangsa: bangsa, tahunKelas: tahunKelas, tel: tel, csvKeAoa: csvKeAoa, bacaFail: bacaFail, padanTajuk: padanTajuk };
})(typeof window !== 'undefined' ? window : globalThis);

// ---------------- UI (tab "Import" modal ID MURID) ----------------
var _ip = { sheets: [], hasil: [], an: {} };
function _imImport(b){
  b.innerHTML = '<div class="im-bar">' + _imPilihSek() + '<select id="im-imp-jenis" class="dash-filter-sel" onchange="_ipProses()"><option value="MURID">Murid</option><option value="GURU">Guru</option></select></div>'
    + '<div class="card mb2"><div class="ch"><div class="dot"></div>1. MUAT TURUN TEMPLAT (PILIHAN), KEMUDIAN PILIH FAIL ATAU TAMPAL</div>'
    + '<div class="im-drop" id="im-drop"><p><b>Seret fail ke sini</b> atau <label class="btn bp bsm" style="display:inline-flex">Pilih fail<input type="file" id="im-imp-fail" accept=".xlsx,.xls,.xlsm,.csv,.tsv,.txt" style="display:none" onchange="_ipFail(this.files[0])"></label></p>'
    + '<p class="rk-nota">Templat: <button class="btn bs bsm" onclick="_imTemplat(\'MURID\')">📥 Excel murid</button> <button class="btn bs bsm" onclick="_imTemplat(\'GURU\')">📥 Excel guru</button> <button class="btn bs bsm" onclick="_imTemplat(document.getElementById(\'im-imp-jenis\').value,true)">📥 CSV</button></p>'
    + '<p class="rk-nota">Excel (.xlsx/.xls), CSV atau TSV. Eksport APDM, senarai kelas sendiri, satu sheet setiap kelas — semua diterima. Sistem mengesan baris tajuk dan lajur secara automatik; anda boleh betulkan padanan sebelum simpan.</p></div>'
    + '<details class="mt2" data-huruf-biasa><summary class="rk-nota">atau tampal terus daripada Excel</summary><textarea id="im-imp-teks" rows="6" style="width:100%;font:12px/1.4 ui-monospace,monospace;" placeholder="Salin baris (termasuk tajuk lajur jika ada) dari Excel dan tampal di sini"></textarea><button class="btn bs bsm mt2" onclick="_ipTampal()">Proses tampalan</button></details></div>'
    + '<div id="im-imp-langkah2"></div>';
  var d = document.getElementById('im-drop');
  ['dragover','dragenter'].forEach(function(e){ d.addEventListener(e, function(ev){ ev.preventDefault(); d.classList.add('atas'); }); });
  ['dragleave','drop'].forEach(function(e){ d.addEventListener(e, function(ev){ ev.preventDefault(); d.classList.remove('atas'); }); });
  d.addEventListener('drop', function(ev){ var f = ev.dataTransfer.files && ev.dataTransfer.files[0]; if(f) _ipFail(f); });
}
async function _ipFail(f){
  if(!f) return;
  if(f.size > 15 * 1048576){ toast('Fail terlalu besar (maks 15 MB).','er'); return; }
  var h = document.getElementById('im-imp-langkah2'); h.innerHTML = ldInline('Membaca ' + esc(f.name) + '...');
  try {
    for(var t = 0; t < 30 && typeof XLSX === 'undefined' && !/\.(csv|tsv|txt)$/i.test(f.name); t++) await new Promise(function(r){ setTimeout(r, 200); });
    _ip.sheets = await IMP.bacaFail(f); _ip.fail = f.name;
    if(!_ip.sheets.length) throw new Error('Fail kosong.');
    _ip.pilihan = _ip.sheets.length > 1 ? '*' : 0; _ip.an = {};
    _ipProses();
  } catch(e){ h.innerHTML = '<div class="iwarn">⚠ ' + esc(e.message) + '</div>'; }
}
function _ipTampal(){
  var t = document.getElementById('im-imp-teks').value; if(!t.trim()){ toast('Tiada data ditampal.','er'); return; }
  _ip.sheets = [{ nama: 'Tampalan', aoa: IMP.csvKeAoa(t) }]; _ip.fail = 'tampalan'; _ip.pilihan = 0; _ip.an = {}; _ipProses();
}
function _ipProses(){
  if(!_ip.sheets.length) return;
  var jenis = (document.getElementById('im-imp-jenis')||{}).value || 'MURID', menengah = /^(SMK|SMJK|SMKA|SMS|SM\b|KOLEJ)/.test(String(_imNamaSek(_im.kod)).toUpperCase());
  var dipilih = _ip.pilihan === '*' ? _ip.sheets.map(function(_, i){ return i; }) : [+_ip.pilihan];
  _ip.hasil = [];
  dipilih.forEach(function(i){
    var s = _ip.sheets[i]; if(!_ip.an[i]) _ip.an[i] = IMP.analisis(s.aoa);
    _ip.hasil = _ip.hasil.concat(IMP.rekod(s.aoa, _ip.an[i], { jenis: jenis, sheet: _ip.sheets.length > 1 ? s.nama : '', menengah: menengah, kodLalai: _im.kod }));
  });
  // pendua merentas sheet
  var lihat = {}; _ip.hasil.forEach(function(r){ if(!r.kp) return; if(lihat[r.kp] && r.isu.indexOf('berulang') < 0){ r.isu.push('KP berulang (sheet ' + lihat[r.kp] + ')'); r.sah = false; } else lihat[r.kp] = r.sheet || '1'; });
  _ipRender();
}
function _ipRender(){
  var h = document.getElementById('im-imp-langkah2'); if(!h) return;
  var i0 = _ip.pilihan === '*' ? 0 : +_ip.pilihan, s = _ip.sheets[i0], an = _ip.an[i0], jenis = document.getElementById('im-imp-jenis').value;
  var medan = jenis === 'GURU' ? ['nama','kp','jantina','bangsa','tel','emel'] : ['nama','kp','jantina','bangsa','tahun','kelas'];
  if(_imAdmin()) medan.push('kod');
  var sah = _ip.hasil.filter(function(r){ return r.sah; }), gagal = _ip.hasil.length - sah.length, amaran = _ip.hasil.filter(function(r){ return r.amaran.length; }).length;
  var tajukRow = an.tajuk >= 0 ? (s.aoa[an.tajuk]||[]) : [];
  var hp = '<div class="card mb2"><div class="ch"><div class="dot"></div>2. SEMAK PADANAN LAJUR — ' + esc(_ip.fail) + '</div>'
    + (_ip.sheets.length > 1 ? '<label class="rk-nota">Sheet: <select class="dash-filter-sel" onchange="_ip.pilihan=this.value;_ipProses()"><option value="*"' + (_ip.pilihan === '*' ? ' selected' : '') + '>Gabung semua (' + _ip.sheets.length + ' sheet; nama sheet = kelas jika tiada lajur kelas)</option>'
      + _ip.sheets.map(function(x, i){ return '<option value="' + i + '"' + (String(_ip.pilihan) === String(i) ? ' selected' : '') + '>' + esc(x.nama) + ' (' + x.aoa.length + ' baris)</option>'; }).join('') + '</select></label>' : '')
    + '<p class="rk-nota">' + (an.teka ? '⚠ Tiada baris tajuk dikenali; lajur diteka mengikut kandungan. <b>Sila semak.</b>' : 'Baris tajuk dikesan pada baris ' + (an.tajuk + 1) + (_ip.pilihan === '*' ? ' (sheet pertama; sheet lain dikesan sendiri)' : '') + '.') + ' Ubah padanan jika salah:</p>'
    + '<div class="im-jadual-wrap"><table class="im-jadual"><thead><tr>' + Array.from({ length: Math.min(an.lebar, 20) }, function(_, j){
        return '<th><select class="im-map" onchange="_ipMap(' + i0 + ',' + j + ',this.value)"><option value="">—</option>' + medan.concat(['abai']).map(function(k){ return '<option value="' + k + '"' + (an.map[j] === k ? ' selected' : '') + '>' + IMP.MEDAN[k].lbl + '</option>'; }).join('') + '</select><div class="rk-nota">' + esc(String(tajukRow[j] == null ? 'Lajur ' + (j+1) : tajukRow[j]).slice(0, 24)) + '</div></th>'; }).join('')
    + '</tr></thead><tbody>' + s.aoa.slice(an.tajuk + 1, an.tajuk + 5).map(function(r){ return '<tr>' + Array.from({ length: Math.min(an.lebar, 20) }, function(_, j){ return '<td>' + esc(String(r[j] == null ? '' : r[j]).slice(0, 30)) + '</td>'; }).join('') + '</tr>'; }).join('') + '</tbody></table></div></div>';
  hp += '<div class="card"><div class="ch"><div class="dot"></div>3. HASIL — <span class="isuc" style="display:inline">' + sah.length + ' sah</span>' + (gagal ? ' · <span style="color:var(--red)">' + gagal + ' perlu dibetulkan</span>' : '') + (amaran ? ' · ' + amaran + ' amaran' : '') + '</div>'
    + '<label class="rk-nota"><input type="checkbox" id="ip-hanya-isu" onchange="_ipJadual()"> Tunjuk baris bermasalah sahaja</label>'
    + '<div class="im-jadual-wrap" style="max-height:340px"><table class="im-jadual"><thead><tr><th>Baris</th><th>Nama</th><th>No. KP</th><th>Jantina</th><th>Bangsa</th>' + (jenis === 'GURU' ? '<th>Tel</th><th>Emel</th>' : '<th>Tahun</th><th>Kelas</th>') + (_imAdmin() ? '<th>Kod</th>' : '') + '<th>Status</th></tr></thead><tbody id="ip-tb"></tbody></table></div>'
    + '<div class="fx gu mt2"><button class="btn bp bsm" id="im-imp-btn" onclick="_ipSimpan()"' + (sah.length ? '' : ' disabled') + '>💾 Simpan ' + sah.length + ' rekod sah</button><button class="btn bs bsm" onclick="_ipEksportIsu()"' + (gagal ? '' : ' disabled') + '>📥 Muat turun baris bermasalah (CSV)</button></div>'
    + '<div id="im-imp-hasil" class="mt2"></div></div>';
  h.innerHTML = hp; _ipJadual();
}
function _ipJadual(){
  var hanya = (document.getElementById('ip-hanya-isu')||{}).checked, jenis = document.getElementById('im-imp-jenis').value;
  var rows = _ip.hasil.filter(function(r){ return !hanya || !r.sah || r.amaran.length; }).slice(0, 600);
  document.getElementById('ip-tb').innerHTML = rows.map(function(r){
    return '<tr class="' + (r.sah ? (r.amaran.length ? 'im-amaran' : '') : 'im-salah') + '"><td>' + esc((r.sheet ? r.sheet + ':' : '') + r.baris) + '</td><td>' + esc(r.nama) + '</td><td>' + esc(r.kp) + '</td><td>' + esc(r.jantina) + '</td><td>' + esc(r.bangsa) + '</td>'
      + (jenis === 'GURU' ? '<td>' + esc(r.no_tel) + '</td><td>' + esc(r.emel) + '</td>' : '<td>' + esc(r.tahun_ting) + '</td><td>' + esc(r.kelas) + '</td>') + (_imAdmin() ? '<td>' + esc(r.kod_sekolah) + '</td>' : '')
      + '<td>' + (r.sah ? '✓' : '') + esc(r.isu.concat(r.amaran).join('; ')) + '</td></tr>';
  }).join('') + (_ip.hasil.length > 600 ? '<tr><td colspan="9" class="rk-nota">… ' + (_ip.hasil.length - 600) + ' baris lagi tidak dipaparkan.</td></tr>' : '');
}
function _ipMap(i, j, k){
  var m = _ip.an[i].map; Object.keys(m).forEach(function(x){ if(k && k !== 'abai' && m[x] === k) delete m[x]; });
  if(k) m[j] = k; else delete m[j];
  if(_ip.pilihan === '*') _ip.sheets.forEach(function(_, x){ if(x !== i && _ip.an[x] && !_ip.an[x].diubah) _ip.an[x] = Object.assign({}, _ip.an[x], { map: Object.assign({}, m) }); });
  _ip.an[i].diubah = true; _ipProses();
}
function _ipEksportIsu(){
  var rows = [['Sheet','Baris','Nama','No KP','Isu']].concat(_ip.hasil.filter(function(r){ return !r.sah; }).map(function(r){ return [r.sheet, r.baris, r.nama, r.kp, r.isu.join('; ')]; }));
  var csv = '﻿' + rows.map(function(r){ return r.map(function(c){ return '"' + String(c).replace(/"/g,'""') + '"'; }).join(','); }).join('\r\n');
  var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' })); a.download = 'baris_bermasalah.csv'; document.body.appendChild(a); a.click(); a.remove();
}
async function _ipSimpan(){
  if(!_im.kod && !_imAdmin()){ toast('Pilih sekolah dahulu.','er'); return; }
  var jenis = document.getElementById('im-imp-jenis').value, sah = _ip.hasil.filter(function(r){ return r.sah; });
  if(_imAdmin() && sah.some(function(r){ return !r.kod_sekolah; })){ toast('Sesetengah baris tiada kod sekolah. Pilih sekolah atau padankan lajur Kod sekolah.','er'); return; }
  btnBusy('im-imp-btn', true, 'Menyimpan...');
  var baru = 0, kemas = 0, tolak = [];
  try {
    for(var i = 0; i < sah.length; i += 500){
      var kel = sah.slice(i, i + 500).map(function(r){ return { nama: r.nama, kp: r.kp, bangsa: r.bangsa, tahun_ting: r.tahun_ting, kelas: r.kelas, no_tel: r.no_tel, emel: r.emel, kod_sekolah: r.kod_sekolah || _im.kod }; });
      var r = await _imRpc('idm_simpan', { p_jenis: jenis, p_senarai: kel }); baru += r.baharu; kemas += r.dikemaskini; tolak = tolak.concat(r.ditolak || []);
      document.getElementById('im-imp-hasil').textContent = 'Menyimpan ' + Math.min(i + 500, sah.length) + ' / ' + sah.length + '...';
    }
    document.getElementById('im-imp-hasil').innerHTML = '<div class="isuc">✓ ' + baru + ' baharu · ' + kemas + ' dikemas kini (ID kekal)</div>'
      + (tolak.length ? '<div class="iwarn mt2"><b>' + tolak.length + ' ditolak pelayan:</b><ul>' + tolak.slice(0, 50).map(function(d){ return '<li>' + esc(d.nama) + ' — ' + esc(d.sebab) + '</li>'; }).join('') + '</ul></div>' : '');
    _im.murid = []; _im.guru = [];
  } catch(e){ toast(e.message,'er'); document.getElementById('im-imp-hasil').innerHTML = '<div class="iwarn">⚠ ' + esc(e.message) + (baru + kemas ? ' (' + (baru + kemas) + ' rekod sudah disimpan sebelum ralat)' : '') + '</div>'; }
  finally { btnBusy('im-imp-btn', false); }
}
