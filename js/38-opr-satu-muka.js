// ================================================================
// == OPR SATU MUKA SURAT (One Page Report) — menu ⋯ program > "📝 Jana OPR"
// ================================================================
// Kandungan setara JANA-OPR (isu, objektif, implementasi, impak/SWOC, refleksi, tindakan susulan, 3 gambar) TETAPI diisi
// automatik daripada data UPBM: maklumat program, statistik penyertaan, kehadiran sebenar (imbasan QR), keputusan/pemenang,
// gambar lampiran. Pengepala: logo PPD (kiri) + logo sekolah pengelola (kanan) daripada jadual logo_sekolah.
// AI: POST /api/generate (fungsi Vercel yang sama seperti JANA-OPR; perlu GEMINI_API_KEY dalam projek Vercel ini).
// Simpan: opr_simpan (draf penuh) + simpan_opr_program (objektif/rumusan/cadangan untuk Laporan Program sedia ada).
var _op = { pid: null, d: null, auto: null, logo: {}, gambarLamp: [] };
var OPR_ORG = ['SEKTOR PEMBANGUNAN MURID', 'PEJABAT PENDIDIKAN DAERAH SUBIS'];

function _opProg(pid){ return (typeof _phProg === 'function' ? _phProg(pid) : null) || null; }
function _opTarikhMs(s){ var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s||''); if(!m) return s || ''; return (+m[3]) + ' ' + ['Januari','Februari','Mac','April','Mei','Jun','Julai','Ogos','September','Oktober','November','Disember'][+m[2]-1] + ' ' + m[1]; }

async function openOprSatuMuka(pid){
  var p = _opProg(pid); if(!p){ toast('Program tidak ditemui.','er'); return; }
  var host = _imModal('mo-op', '📝 OPR SATU MUKA SURAT'); openMo('mo-op');
  host.innerHTML = ldInline('Mengumpul data program, kehadiran, keputusan & gambar...');
  _op.pid = pid; _op.p = p;
  try {
    var rs = await Promise.all([
      _imRpc('opr_baca', { p_program_id: pid }),
      sb.from(TBL_PENYERTAAN_R).select('*').eq('program_id', pid),
      sb.from(TBL_PENCAPAIAN_R).select('*').eq('program_id', pid),
      sb.rpc('logo_baca', { p_kod: ['PPD', String(p['Kod Pengelola']||'').toUpperCase()] }),
      (typeof lampiranSenarai === 'function' ? lampiranSenarai(pid).catch(function(){ return { data: [] }; }) : Promise.resolve({ data: [] }))
    ]);
    var ob = rs[0], py = (rs[1].data||[]).map(_mapPenyertaanOut), pc = (rs[2].data||[]).map(_mapPencapaianOut);
    _op.logo = (rs[3] && rs[3].data) || {}; _op.boleh = ob.boleh;
    _op.gambarLamp = (rs[4].data||[]).filter(function(x){ return x.jenis === 'GAMBAR' && x.url; }).slice(0, 12);
    _op.auto = _opAuto(p, py, pc, ob.kehadiran || {});
    _op.d = Object.assign(_opLalai(p, _op.auto), ob.data || {});
    _op.d.auto = _op.auto;   // sentiasa segar
  } catch(e){ host.innerHTML = '<div class="iwarn">⚠ ' + esc(e.message) + '</div>'; return; }
  _opRender();
}

function _opAuto(p, py, pc, kh){
  var U = function(s){ return String(s||'').trim().toUpperCase(); }, sek = {}, mur = {}, gur = {}, L = 0, P = 0;
  py.forEach(function(r){ if(r['Nama Sekolah']) sek[U(r['Nama Sekolah'])] = 1;
    if(r['Nama Peserta']){ var k = U(r['No KP Peserta']) || U(r['Nama Peserta']) + U(r['Nama Sekolah']); if(!mur[k]){ mur[k] = 1; if(/^L/.test(U(r['Jantina Peserta']))) L++; else if(/^P/.test(U(r['Jantina Peserta']))) P++; } }
    String(r['Nama Guru']||'').split(/\s*[\n;]\s*/).forEach(function(g){ if(g) gur[U(g) + U(r['Nama Sekolah'])] = 1; }); });
  var nM = Object.keys(mur).length, nG = Object.keys(gur).length, nS = Object.keys(sek).length;
  var imbas = !!kh.sistem_imbas, hadirM = imbas ? kh.murid_hadir : nM, hadirG = imbas ? kh.guru_hadir : nG;
  var rank = { 'TEMPAT PERTAMA': 1, 'TEMPAT KEDUA': 2, 'TEMPAT KETIGA': 3, 'TEMPAT KEEMPAT': 4, 'TEMPAT KELIMA': 5 };
  var lbl = { 1: 'Johan', 2: 'Naib Johan', 3: 'Ketiga', 4: 'Keempat', 5: 'Kelima' };
  var kat = {}; pc.filter(function(r){ return rank[U(r['Tempat'])]; }).forEach(function(r){ (kat[U(r['Kategori'])] = kat[U(r['Kategori'])] || []).push(r); });
  var menang = Object.keys(kat).sort().map(function(k){
    var a = kat[k].sort(function(x, y){ return rank[U(x['Tempat'])] - rank[U(y['Tempat'])]; }), seen = {}, top = [];
    a.forEach(function(r){ var t = rank[U(r['Tempat'])]; if(t <= 3 && !seen[t + U(r['Nama Sekolah'])]){ seen[t + U(r['Nama Sekolah'])] = 1; top.push(lbl[t] + ': ' + (r['Nama Peserta'] && !/BERKUMPULAN/.test(k) ? r['Nama Peserta'] + ' (' + r['Nama Sekolah'] + ')' : r['Nama Sekolah'])); } });
    return { kategori: k, top: top.slice(0, 3) };
  });
  var juara = {}; pc.forEach(function(r){ if(U(r['Tempat']) === 'TEMPAT PERTAMA') juara[r['Nama Sekolah']] = (juara[r['Nama Sekolah']]||0) + 1; });
  return { nSekolah: nS, nMurid: nM, L: L, P: P, nGuru: nG, imbas: imbas, hadirM: hadirM, hadirG: hadirG, daftarM: imbas ? kh.murid_daftar : nM,
           pct: imbas && kh.murid_daftar ? Math.round(kh.murid_hadir / kh.murid_daftar * 100) : null, menang: menang,
           kehadiranTeks: (imbas ? hadirM + '/' + kh.murid_daftar + ' murid (' + Math.round(hadirM / Math.max(1, kh.murid_daftar) * 100) + '%)' : nM + ' murid') + ', ' + hadirG + ' guru' };
}
function _opLalai(p, a){
  var obj = String(p['Objektif']||'').split(/\r?\n|(?:^|\s)\d+[.)]\s+/).map(function(x){ return x.trim(); }).filter(Boolean).slice(0, 3);
  return {
    org: OPR_ORG.join('\n'), namaProgram: p['Nama Program'], tarikh: p['Tarikh'], masa: '', tempat: p['Tempat'] || '',
    anjuran: p['Pengelola'] || '', sasaran: 'Murid ' + (String(p['Sasaran']||'SR,SM').replace(',', ' & ')) + ' Daerah Subis', kehadiran: a.kehadiranTeks,
    isu: '', objektif: obj.length ? obj : [''], implementasi: [
      'Program peringkat ' + String(p['Peringkat']||'daerah').toLowerCase() + ' disertai ' + a.nSekolah + ' sekolah, ' + a.nMurid + ' murid (L ' + a.L + ', P ' + a.P + ') dan ' + a.nGuru + ' guru pengiring.',
      a.imbas ? 'Kehadiran disahkan melalui imbasan kod QR: ' + a.hadirM + ' daripada ' + a.daftarM + ' murid berdaftar hadir.' : ''
    ].filter(Boolean),
    kekuatan: [''], kelemahan: [''], peluang: [''], cabaran: [''], refleksi: String(p['Rumusan']||''), tindakan: String(p['Cadangan']||'').split(/\r?\n/).filter(Boolean).slice(0, 2),
    gambar: [], kapsyen: ['', '', ''], disediakan: (_sesi && _sesi.nama) || '', jawatan: (_sesi && _sesi.role === 'pkk' ? 'Penolong Kanan Kokurikulum' : 'Pegawai'), disemak: ''
  };
}

function _opRender(){
  var d = _op.d, ro = !_op.boleh, host = document.getElementById('mo-op-isi');
  var inp = function(k, lbl, ph, max){ return '<label class="op-f"><span>' + lbl + '</span><input data-k="' + k + '" value="' + esc(d[k]||'') + '" placeholder="' + esc(ph||'') + '"' + (max ? ' maxlength="' + max + '"' : '') + (ro ? ' readonly' : '') + '></label>'; };
  var ta = function(k, lbl, ph, rows){ return '<label class="op-f"><span>' + lbl + '</span><textarea data-k="' + k + '" rows="' + (rows||2) + '" placeholder="' + esc(ph||'') + '"' + (ro ? ' readonly' : '') + '>' + esc(d[k]||'') + '</textarea></label>'; };
  var senarai = function(k, lbl, maks, ph){ return '<div class="op-f"><span>' + lbl + ' <small>(maks ' + maks + ')</small></span>' + (d[k]||['']).map(function(v, i){ return '<div class="op-li"><input data-k="' + k + '" data-i="' + i + '" value="' + esc(v) + '" placeholder="' + esc(ph||'') + '"' + (ro ? ' readonly' : '') + '>' + (ro ? '' : '<button type="button" class="btn bs bsm" onclick="_opBuang(\'' + k + '\',' + i + ')" aria-label="Buang">✕</button>') + '</div>'; }).join('')
    + (ro || (d[k]||[]).length >= maks ? '' : '<button type="button" class="btn bs bsm" onclick="_opTambah(\'' + k + '\')">+ Tambah</button>') + '</div>'; };
  var gam = '<div class="op-f"><span>Gambar (3)</span><div class="op-gam">' + [0,1,2].map(function(i){ var g = d.gambar[i]; return '<div class="op-gslot">' + (g ? '<img src="' + esc(g) + '" alt="Gambar ' + (i+1) + '">' : '<span>Gambar ' + (i+1) + '</span>')
      + (ro ? '' : '<label class="btn bs bsm">Fail<input type="file" accept="image/*" hidden onchange="_opGambarFail(' + i + ',this.files[0])"></label>') + '<input data-k="kapsyen" data-i="' + i + '" value="' + esc(d.kapsyen[i]||'') + '" placeholder="Kapsyen" maxlength="60"' + (ro ? ' readonly' : '') + '></div>'; }).join('') + '</div>'
    + (_op.gambarLamp.length && !ro ? '<div class="rk-nota">Daripada lampiran program (klik untuk guna):</div><div class="op-lamp">' + _op.gambarLamp.map(function(g, i){ return '<img src="' + esc(g.url) + '" alt="' + esc(g.catatan||g.nama_fail) + '" title="' + esc(g.catatan||g.nama_fail) + '" onclick="_opGambarLamp(' + i + ')" loading="lazy">'; }).join('') + '</div>' : '') + '</div>';
  host.innerHTML = '<div class="op-wrap"><div class="op-borang" data-huruf-biasa>'
    + (ro ? '<div class="iwarn">Paparan sahaja. Hanya PKK sekolah pengelola atau Admin boleh menyunting OPR ini.</div>' : '')
    + '<div class="op-ai">' + (ro ? '' : '<button class="btn bp bsm" id="op-ai" onclick="_opAI()">✨ Jana isu, objektif, impak & refleksi dengan AI</button>') + '<span class="rk-nota">Data statistik, kehadiran dan keputusan diisi automatik. AI hanya mencadangkan teks; semak sebelum cetak.</span></div>'
    + '<h4>Maklumat program</h4>' + inp('namaProgram', 'Nama program', '', 140)
    + '<div class="op-2">' + inp('tarikh', 'Tarikh (YYYY-MM-DD)', '2027-03-15', 10) + inp('masa', 'Masa', '8.00 pagi - 1.00 petang', 40) + '</div>'
    + '<div class="op-2">' + inp('tempat', 'Tempat', '', 60) + inp('anjuran', 'Anjuran', '', 60) + '</div>'
    + '<div class="op-2">' + inp('sasaran', 'Sasaran', '', 90) + inp('kehadiran', 'Kehadiran', '', 60) + '</div>'
    + ta('keterangan', 'Keterangan ringkas untuk AI (pilihan)', 'cth. pertandingan syarahan 3 kategori, 2 sesi, ada bengkel juri', 2)
    + '<h4>Kandungan</h4>' + ta('isu', 'Isu / latar belakang', 'Mengapa program ini dilaksanakan', 2)
    + senarai('objektif', 'Objektif', 3, 'Meningkatkan …') + senarai('implementasi', 'Ringkasan pelaksanaan', 4, '')
    + '<div class="op-2">' + senarai('kekuatan', 'Kekuatan', 2) + senarai('kelemahan', 'Kelemahan', 2) + '</div><div class="op-2">' + senarai('peluang', 'Peluang', 2) + senarai('cabaran', 'Cabaran', 2) + '</div>'
    + ta('refleksi', 'Refleksi / rumusan', '', 3) + senarai('tindakan', 'Tindakan susulan', 2) + gam
    + '<h4>Pengesahan</h4><div class="op-2">' + inp('disediakan', 'Disediakan oleh', '', 60) + inp('jawatan', 'Jawatan', '', 60) + '</div>' + inp('disemak', 'Disemak oleh (pilihan)', '', 60)
    + '<div class="fx gu mt2 op-tindakan">' + (ro ? '' : '<button class="btn bp bsm" id="op-simpan" onclick="_opSimpan()">💾 Simpan</button>') + '<button class="btn bg bsm" onclick="_opCetak()">🖨 Cetak / PDF</button>'
    + (!_op.logo.PPD || !_op.logo[String(_op.p['Kod Pengelola']||'').toUpperCase()] ? '<span class="rk-nota">Logo ' + [!_op.logo.PPD ? 'PPD' : '', !_op.logo[String(_op.p['Kod Pengelola']||'').toUpperCase()] ? 'sekolah' : ''].filter(Boolean).join(' & ') + ' belum dimuat naik (ID MURID > Tetapan).</span>' : '') + '</div>'
    + '</div><div class="op-pratonton"><div class="op-skala"><div id="op-a4"></div></div></div></div>';
  host.querySelector('.op-borang').addEventListener('input', function(e){
    var k = e.target.getAttribute('data-k'); if(!k) return; var i = e.target.getAttribute('data-i');
    if(i != null){ d[k] = d[k] || []; d[k][+i] = e.target.value; } else d[k] = e.target.value;
    clearTimeout(_op.t); _op.t = setTimeout(_opPratonton, 150);
  });
  _opPratonton();
}
function _opTambah(k){ _op.d[k] = (_op.d[k]||[]).concat(['']); _opRender(); }
function _opBuang(k, i){ _op.d[k].splice(i, 1); if(!_op.d[k].length) _op.d[k] = ['']; _opRender(); }
function _opMampat(src, maks){
  return new Promise(function(ok, no){ var img = new Image(); img.crossOrigin = 'anonymous';
    img.onload = function(){ var s = Math.min(1, maks / Math.max(img.width, img.height)), c = document.createElement('canvas'); c.width = Math.round(img.width * s); c.height = Math.round(img.height * s);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); try { ok(c.toDataURL('image/jpeg', 0.82)); } catch(e){ no(e); } };
    img.onerror = function(){ no(new Error('Gambar gagal dimuat.')); }; img.src = src; });
}
async function _opGambarFail(i, f){ if(!f) return; var u = URL.createObjectURL(f); try { _op.d.gambar[i] = await _opMampat(u, 1000); _opRender(); } catch(e){ toast(e.message,'er'); } finally { URL.revokeObjectURL(u); } }
async function _opGambarLamp(j){
  var slot = [0,1,2].filter(function(i){ return !_op.d.gambar[i]; })[0]; if(slot == null) slot = 0;
  try { var r = await fetch(_op.gambarLamp[j].url), b = await r.blob(), u = URL.createObjectURL(b); _op.d.gambar[slot] = await _opMampat(u, 1000); URL.revokeObjectURL(u);
    if(!_op.d.kapsyen[slot]) _op.d.kapsyen[slot] = String(_op.gambarLamp[j].catatan || '').slice(0, 60); _opRender(); } catch(e){ toast('Gambar lampiran gagal dimuat: ' + e.message,'er'); }
}

// ---------- Susun atur A4 ----------
function _opHtml(d){
  var a = d.auto || {}, L = function(x){ return (x||[]).filter(function(v){ return String(v||'').trim(); }); };
  var kod = String(_op.p['Kod Pengelola']||'').toUpperCase(), lp = _op.logo.PPD, ls = _op.logo[kod];
  var logo = function(src, alt){ return src ? '<img src="' + esc(src) + '" alt="' + esc(alt) + '">' : '<div class="op-logo-kosong">' + esc(alt) + '</div>'; };
  var ul = function(x){ return '<ul>' + L(x).map(function(v){ return '<li>' + esc(v) + '</li>'; }).join('') + '</ul>'; };
  var kotak = function(t, x, c){ return '<div class="op-swoc ' + c + '"><b>' + t + '</b>' + ul(x) + '</div>'; };
  var menang = (a.menang||[]).filter(function(m){ return m.top.length; });
  var stat = [['Sekolah', a.nSekolah], ['Murid', a.nMurid], ['Lelaki / Perempuan', a.L + ' / ' + a.P], ['Guru', a.nGuru]];
  if(a.imbas) stat.push(['Kehadiran disahkan', (a.pct != null ? a.pct + '%' : a.hadirM)]);
  return '<div class="op-a4">'
    + '<header class="op-kepala">' + logo(lp, 'LOGO PPD') + '<div class="op-org">' + esc(String(d.org||'')).replace(/\n/g, '<br>') + '<div class="op-jenis">LAPORAN SATU MUKA SURAT (OPR)</div></div>' + logo(ls, 'LOGO SEKOLAH') + '</header>'
    + '<h1 class="op-tajuk">' + esc(d.namaProgram||'') + '</h1>'
    + '<div class="op-info"><div><span>Tarikh</span>' + esc(_opTarikhMs(d.tarikh)) + (d.masa ? ' · ' + esc(d.masa) : '') + '</div><div><span>Tempat</span>' + esc(d.tempat) + '</div>'
    + '<div><span>Anjuran</span>' + esc(d.anjuran) + '</div><div><span>Sasaran</span>' + esc(d.sasaran) + '</div><div><span>Kehadiran</span>' + esc(d.kehadiran) + '</div><div><span>Peringkat / bidang</span>' + esc([_op.p['Peringkat'], _op.p['Bidang']].filter(Boolean).join(' · ')) + '</div></div>'
    + '<div class="op-stat">' + stat.map(function(s){ return '<div><b>' + esc(s[1]) + '</b><small>' + esc(s[0]) + '</small></div>'; }).join('') + '</div>'
    + '<div class="op-2k"><section>' + (d.isu ? '<h2>Isu / latar belakang</h2><p>' + esc(d.isu) + '</p>' : '') + '<h2>Objektif</h2>' + ul(d.objektif) + '<h2>Pelaksanaan</h2>' + ul(d.implementasi) + '</section>'
    + '<section><h2>Keputusan</h2>' + (menang.length ? menang.slice(0, 5).map(function(m){ return '<div class="op-menang"><b>' + esc(m.kategori) + '</b>' + m.top.map(function(t){ return '<div>' + esc(t) + '</div>'; }).join('') + '</div>'; }).join('') + (menang.length > 5 ? '<p class="op-kecil">+ ' + (menang.length - 5) + ' kategori lain (lihat Laporan Program).</p>' : '') : '<p class="op-kecil">Keputusan belum direkod.</p>') + '</section></div>'
    + '<h2>Impak (SWOC)</h2><div class="op-swocg">' + kotak('Kekuatan', d.kekuatan, 's') + kotak('Kelemahan', d.kelemahan, 'w') + kotak('Peluang', d.peluang, 'o') + kotak('Cabaran', d.cabaran, 'c') + '</div>'
    + '<div class="op-gambar">' + [0,1,2].map(function(i){ var g = (d.gambar||[])[i]; return g ? '<figure><img src="' + esc(g) + '" alt="' + esc(d.kapsyen[i]||'Gambar aktiviti') + '">' + (d.kapsyen[i] ? '<figcaption>' + esc(d.kapsyen[i]) + '</figcaption>' : '') + '</figure>' : ''; }).join('') + '</div>'
    + '<div class="op-2k"><section><h2>Refleksi</h2><p>' + esc(d.refleksi||'') + '</p></section><section><h2>Tindakan susulan</h2>' + ul(d.tindakan) + '</section></div>'
    + '<footer class="op-kaki"><div><span>Disediakan oleh</span><b>' + esc(d.disediakan||'') + '</b>' + esc(d.jawatan||'') + '</div>' + (d.disemak ? '<div><span>Disemak oleh</span><b>' + esc(d.disemak) + '</b></div>' : '') + '<div class="op-jana">Dijana daripada Sistem UPBM Subis · ' + esc(new Date().toLocaleDateString('ms-MY')) + '</div></footer>'
    + '</div>';
}
function _opMuat(el){   // kecilkan saiz fon sehingga muat satu muka A4 (min 78%)
  var a4 = el.querySelector('.op-a4'); if(!a4) return; var s = 1; a4.style.fontSize = '';
  for(var i = 0; i < 12 && a4.scrollHeight > a4.clientHeight + 1 && s > 0.78; i++){ s -= 0.02; a4.style.fontSize = (s * 100) + '%'; }
  a4.classList.toggle('op-limpah', a4.scrollHeight > a4.clientHeight + 1);
}
function _opPratonton(){ var el = document.getElementById('op-a4'); if(!el) return; el.innerHTML = _opHtml(_op.d); setTimeout(function(){ _opMuat(el); }, 30); }
function _opCetak(){
  var w = window.open('', '_blank'); if(!w){ toast('Benarkan pop-up untuk mencetak.','er'); return; }
  // CSS disalin sebaris (tidak bergantung pada muat turun fail dalam tetingkap cetak)
  var css = '<style>' + Array.prototype.map.call(document.styleSheets, function(sh){ try { return /11-id-murid/.test(sh.href || '') ? Array.prototype.map.call(sh.cssRules, function(r){ return r.cssText; }).join('\n') : ''; } catch(e){ return ''; } }).join('') + '</style>';
  w.document.write('<!DOCTYPE html><html lang="ms"><head><meta charset="utf-8"><title>OPR - ' + esc(_op.d.namaProgram) + '</title>' + css + '<style>@page{size:A4;margin:0}body{margin:0;background:#fff}.op-a4{box-shadow:none;margin:0}</style></head><body class="op-cetak">'
    + _opHtml(_op.d) + '<script>window.onload=function(){(' + _opMuat.toString() + ')(document.body);setTimeout(function(){print()},300)}<\/script></body></html>');
  w.document.close();
}

// ---------- AI (sama kontrak dengan JANA-OPR /api/generate) ----------
async function _opAI(){
  var d = _op.d, a = d.auto || {};
  var ket = [d.keterangan, 'Statistik: ' + a.nSekolah + ' sekolah, ' + a.nMurid + ' murid (L ' + a.L + ', P ' + a.P + '), ' + a.nGuru + ' guru.',
    a.imbas ? 'Kehadiran disahkan imbasan QR: ' + a.hadirM + '/' + a.daftarM + ' murid.' : '',
    (a.menang||[]).length ? 'Keputusan: ' + a.menang.slice(0, 4).map(function(m){ return m.kategori + ' - ' + m.top.slice(0, 1).join(''); }).join('; ') : '',
    'Bidang: ' + (_op.p['Bidang']||'') + '. Peringkat: ' + (_op.p['Peringkat']||'') + '.'].filter(Boolean).join(' ').slice(0, 800);
  btnBusy('op-ai', true, 'Menjana...');
  try {
    var ctrl = new AbortController(), to = setTimeout(function(){ ctrl.abort(); }, 60000);
    var r = await fetch('/api/generate', { method: 'POST', headers: { 'Content-Type': 'application/json' }, signal: ctrl.signal,
      body: JSON.stringify({ context: { namaProgram: String(d.namaProgram||'').slice(0, 140), keterangan: ket, tarikh: _opTarikhMs(d.tarikh), tempat: d.tempat, anjuran: d.anjuran, sasaran: d.sasaran, kehadiran: d.kehadiran } }) });
    clearTimeout(to);
    var j = await r.json().catch(function(){ return {}; });
    if(!r.ok) throw new Error(j.error || ('Pelayan AI memulangkan ralat ' + r.status + (r.status === 404 ? ' (fungsi /api/generate belum dideploy)' : '')));
    _op.dSebelum = JSON.parse(JSON.stringify(d));
    if(j.isu) d.isu = j.isu; if((j.objektif||[]).length) d.objektif = j.objektif;
    if((j.implementasi||[]).length) d.implementasi = (d.implementasi||[]).filter(function(x){ return /disertai|imbasan/.test(x); }).concat(j.implementasi).slice(0, 4);
    if(j.impak){ ['kekuatan','kelemahan','peluang','cabaran'].forEach(function(k){ if((j.impak[k]||[]).length) d[k] = j.impak[k]; }); }
    if(j.refleksi) d.refleksi = j.refleksi; if((j.tindakanSusulan||[]).length) d.tindakan = j.tindakanSusulan;
    _opRender(); toast('Cadangan AI dimasukkan. Semak dan sunting sebelum cetak.','ok');
  } catch(e){ toast('AI: ' + (e.name === 'AbortError' ? 'masa tamat (60 s).' : e.message), 'er'); }
  finally { btnBusy('op-ai', false); }
}

async function _opSimpan(){
  var d = Object.assign({}, _op.d); delete d.auto;
  btnBusy('op-simpan', true, 'Menyimpan...');
  try {
    await _imRpc('opr_simpan', { p_program_id: _op.pid, p_data: d });
    var L = function(x){ return (x||[]).filter(function(v){ return String(v||'').trim(); }); };
    try { await _imRpc('simpan_opr_program', { p_id: _op.pid, p_objektif: L(d.objektif).map(function(x, i){ return (i+1) + '. ' + x; }).join('\n'), p_rumusan: d.refleksi || '', p_cadangan: L(d.tindakan).join('\n') }); } catch(e){}
    toast('OPR disimpan.','ok');
  } catch(e){ toast(e.message,'er'); } finally { btnBusy('op-simpan', false); }
}
