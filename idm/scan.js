// HALAMAN IMBASAN URUS SETIA (PWA, luar talian). Keadaan disimpan dalam localStorage per program:
//   { token, nama, tamat, data:{program, peserta, hadir, draf, disahkan}, antrian:[{id,kaedah,masa}], dihantar:{id:1}, drafLokal, drafTunda }
// Prinsip: setiap imbasan direkod SERTA-MERTA dalam telefon; sync ke pelayan bila ada internet (paling awal kekal di pelayan).
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var I = window.IDM, esc = I.esc;
  var pid = (I.qs.get('p') || '').trim();
  var KUNCI = 'upbm-scan:' + (I.demo ? 'demo:' : '') + pid;
  var S = null, indeks = {}, video = null, aliran = null, akhir = { teks: '', t: 0 }, sedangSync = false, modPc = false, pasangEv = null;

  function baca() { try { return JSON.parse(localStorage.getItem(KUNCI)) || null; } catch (e) { return null; } }
  function simpan() { try { localStorage.setItem(KUNCI, JSON.stringify(S)); } catch (e) { tunjuk('Storan telefon penuh — imbasan mungkin tidak disimpan. Sync segera.', 'merah'); } }
  function pane(id) { ['sc-masuk', 'sc-utama', 'sc-tiada'].forEach(function (x) { $(x).hidden = x !== id; }); }

  // ---------------- Masuk ----------------
  function mulaMasuk(msg) {
    pane('sc-masuk'); $('sc-ralat-masuk').textContent = msg || '';
    $('sc-pin-demo').hidden = !I.demo; setTimeout(function () { $('sc-pin').focus(); }, 50);
  }
  async function masuk() {
    var pin = $('sc-pin').value.replace(/\D/g, '');
    if (pin.length !== 6) { $('sc-ralat-masuk').textContent = 'PIN mesti 6 digit.'; return; }
    var b = $('sc-btn-masuk'); b.disabled = true; b.textContent = 'Menyemak…';
    try {
      var r = await I.rpc('us_masuk', { p_program_id: pid, p_pin: pin, p_peranti: navigator.userAgent.slice(0, 100) });
      var lama = baca();
      S = { token: r.token, nama: r.nama, tamat: r.tamat, data: null,
            antrian: lama && lama.antrian || [], drafLokal: lama && lama.drafLokal || null, drafTunda: lama && lama.drafTunda || false };
      await muatSenarai(); $('sc-pin').value = ''; mulaUtama();
    } catch (e) {
      $('sc-ralat-masuk').textContent = /fetch|network/i.test(e.message) ? 'Tiada sambungan internet. Log masuk pertama memerlukan internet.' : e.message;
    } finally { b.disabled = false; b.textContent = 'Masuk'; }
  }
  async function muatSenarai() {
    var d = await I.rpc('us_senarai', { p_token: S.token });
    S.data = d; if (!S.drafLokal) S.drafLokal = d.draf || [];
    S.diambil = new Date().toISOString(); simpan(); bina();
  }

  // ---------------- Data & indeks ----------------
  function bina() {
    indeks = {};
    (S.data.peserta || []).forEach(function (p) { indeks[p.id] = p; });
    (S.data.tambahan || []).forEach(function (p) { indeks[p.id] = p; });
  }
  function hadirMap() {
    var h = {};
    (S.data.hadir || []).forEach(function (x) { h[x.id] = { m: x.m, g: x.g }; });
    S.antrian.forEach(function (x) { if (!h[x.id]) h[x.id] = { m: x.masa, g: !!x.ganti, tunda: true }; });
    return h;
  }

  // ---------------- Pengesahan ----------------
  function sahkan(teks, kaedah) {
    var id = I.normId(teks);
    if (modPc) return pilihPc(id);
    if (!id) return;
    var p = indeks[id], h = hadirMap();
    if (/^S[BG]-/.test(id) && !I.idSah(id)) return tunjuk('<b>ID tidak sah</b><br>' + esc(id) + '<br><small>Digit semak salah — semak semula kad.</small>', 'merah', true);
    if (!p) {
      if (/^S[BG]-/.test(id)) return tawarGanti(id);
      return tunjuk('<b>Kod tidak dikenali</b><br><small>' + esc(String(teks).slice(0, 60)) + '</small>', 'merah', true);
    }
    if (h[id]) return tunjuk('<b>' + esc(p.n) + '</b><br>' + esc(p.s) + '<br><small>Sudah disahkan ' + jam(h[id].m) + '</small>', 'kuning');
    rekod(id, kaedah, false);
    tunjuk('<b>' + esc(p.n) + '</b><br>' + esc(p.s) + '<br><small>' + (p.j === 'GURU' ? 'GURU · ' : '') + esc((p.kt || []).join(', ')) + '</small>', 'hijau');
  }
  function rekod(id, kaedah, ganti) {
    S.antrian.push({ id: id, kaedah: kaedah, masa: new Date().toISOString(), ganti: ganti });
    simpan(); kira(); renderSenarai(); jadualSync(800);
  }
  async function tawarGanti(id) {
    var nm = 'ID ' + id, info = null;
    if (navigator.onLine) { try { info = await I.rpc('us_semak_ganti', { p_token: S.token, p_id: id }); } catch (e) {} }
    if (info) nm = info.n + ' · ' + info.s;
    tunjuk('<b>Tidak didaftarkan</b><br>' + esc(nm) + '<br><button type="button" class="btn putih" id="sc-btn-ganti">Tambah sebagai murid ganti</button>', 'merah', true);
    $('sc-btn-ganti').onclick = function () {
      var p = info ? { id: id, j: info.j, n: info.n, k: info.k, s: info.s, kt: ['GANTI'] } : { id: id, j: id.indexOf('SG') === 0 ? 'GURU' : 'MURID', n: 'ID ' + id, k: '', s: '(disemak semasa sync)', kt: ['GANTI'] };
      S.data.tambahan = (S.data.tambahan || []).concat([p]); indeks[id] = p;
      rekod(id, 'TAIP', true);
      tunjuk('<b>' + esc(p.n) + '</b><br>Ditambah sebagai murid ganti.', 'hijau');
    };
  }
  var tHasil;
  function tunjuk(html, warna, getar) {
    var el = $('sc-hasil'); el.className = 'sc-hasil ' + warna; el.innerHTML = html;
    try { if (navigator.vibrate) navigator.vibrate(warna === 'hijau' ? 60 : [80, 60, 80]); } catch (e) {}
    bunyi(warna);
    clearTimeout(tHasil); tHasil = setTimeout(function () { if (el.className.indexOf('merah') < 0) { el.className = 'sc-hasil kosong'; el.textContent = 'Sedia untuk imbasan seterusnya.'; } }, 4000);
  }
  var ac = null;
  function bunyi(w) {
    try {
      ac = ac || new (window.AudioContext || window.webkitAudioContext)();
      var o = ac.createOscillator(), g = ac.createGain(); o.connect(g); g.connect(ac.destination);
      o.frequency.value = w === 'hijau' ? 880 : w === 'kuning' ? 520 : 220; g.gain.value = 0.08;
      o.start(); o.stop(ac.currentTime + (w === 'hijau' ? 0.12 : 0.3));
    } catch (e) {}
  }
  function jam(t) { try { return new Date(t).toLocaleTimeString('ms-MY', { hour: '2-digit', minute: '2-digit' }); } catch (e) { return ''; } }

  // ---------------- Kamera ----------------
  async function bukaKamera() {
    var btn = $('sc-btn-kamera');
    if (aliran) { tutupKamera(); return; }
    try {
      aliran = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment', width: { ideal: 1280 } }, audio: false });
    } catch (e) {
      tunjuk('<b>Kamera tidak dapat dibuka</b><br><small>' + esc(e.name === 'NotAllowedError' ? 'Benarkan akses kamera dalam tetapan pelayar.' : e.message) + '</small><br><small>Guna Taip ID atau Cari nama.</small>', 'merah', true);
      return;
    }
    video = $('sc-video'); video.srcObject = aliran; await video.play();
    $('sc-kamera').classList.add('aktif'); btn.textContent = 'Tutup kamera';
    var detektor = null;
    if ('BarcodeDetector' in window) { try { detektor = new window.BarcodeDetector({ formats: ['qr_code'] }); } catch (e) {} }
    var kanvas = $('sc-kanvas'), ctx = kanvas.getContext('2d', { willReadFrequently: true });
    var gelung = async function () {
      if (!aliran) return;
      try {
        var teks = null;
        if (video.readyState >= 2) {
          if (detektor) { var k = await detektor.detect(video); if (k[0]) teks = k[0].rawValue; }
          else if (window.jsQR) {
            var w = video.videoWidth, h = video.videoHeight, s = Math.min(1, 640 / w);
            kanvas.width = w * s; kanvas.height = h * s; ctx.drawImage(video, 0, 0, kanvas.width, kanvas.height);
            var img = ctx.getImageData(0, 0, kanvas.width, kanvas.height), q = window.jsQR(img.data, img.width, img.height, { inversionAttempts: 'dontInvert' });
            if (q) teks = q.data;
          }
        }
        if (teks && (teks !== akhir.teks || Date.now() - akhir.t > 3000)) { akhir = { teks: teks, t: Date.now() }; sahkan(teks, 'QR'); }
      } catch (e) {}
      setTimeout(function () { requestAnimationFrame(gelung); }, detektor ? 120 : 200);
    };
    gelung();
  }
  function tutupKamera() {
    if (aliran) aliran.getTracks().forEach(function (t) { t.stop(); }); aliran = null;
    $('sc-kamera').classList.remove('aktif'); $('sc-btn-kamera').textContent = 'Buka kamera';
  }

  // ---------------- Sync ----------------
  var tSync;
  function jadualSync(ms) { clearTimeout(tSync); tSync = setTimeout(sync, ms || 20000); }
  async function sync(manual) {
    if (sedangSync || !S) return;
    if (!navigator.onLine) { status(); if (manual) tunjuk('<b>Tiada internet</b><br><small>Imbasan selamat dalam telefon dan akan dihantar bila ada line.</small>', 'kuning'); jadualSync(); return; }
    sedangSync = true; status();
    try {
      if (S.antrian.length) {
        var hantar = S.antrian.slice(0, 500);
        var r = await I.rpc('us_sync', { p_token: S.token, p_rekod: hantar, p_peranti: navigator.userAgent.slice(0, 100) });
        S.antrian = S.antrian.slice(hantar.length);
        if (r.ditolak && r.ditolak.length) tunjuk('<b>' + r.ditolak.length + ' ID ditolak pelayan</b><br><small>' + esc(r.ditolak.slice(0, 5).join(', ')) + '</small>', 'merah', true);
      }
      if (S.drafTunda) { await I.rpc('us_pencapaian_simpan', { p_token: S.token, p_entries: S.drafLokal }); S.drafTunda = false; }
      await muatSenarai();
    } catch (e) {
      if (/SESI_URUS_SETIA_TAMAT/.test(e.message)) { simpan(); sedangSync = false; return mulaMasuk('Sesi tamat atau PIN dibatalkan. Masuk semula (' + S.antrian.length + ' imbasan masih disimpan dalam telefon).'); }
      if (manual) tunjuk('<b>Sync gagal</b><br><small>' + esc(e.message) + '</small>', 'merah', true);
    } finally { sedangSync = false; simpan(); kira(); renderSenarai(); renderPc(); status(); if (S.antrian.length || S.drafTunda) jadualSync(); }
  }
  function status() {
    var n = S ? S.antrian.length + (S.drafTunda ? 1 : 0) : 0, el = $('sc-net');
    el.className = 'sc-net ' + (navigator.onLine ? 'on' : 'off');
    el.textContent = sedangSync ? 'Menghantar…' : navigator.onLine ? (n ? n + ' belum sync' : 'Dalam talian') : 'Luar talian' + (n ? ' · ' + n + ' disimpan' : '');
    $('sc-n-tunda').textContent = n;
  }

  // ---------------- Paparan ----------------
  function kira() {
    var h = hadirMap(), ps = S.data.peserta || [];
    $('sc-n-daftar').textContent = ps.length;
    $('sc-n-hadir').textContent = Object.keys(h).length;
    $('sc-n-ganti').textContent = Object.keys(h).filter(function (k) { return h[k].g; }).length;
    status();
  }
  function baris(p, h, btn) {
    var x = h[p.id];
    return '<div class="sc-b ' + (x ? 'ok' : '') + '" data-id="' + esc(p.id) + '"><span class="tik">' + (x ? '✓' : '') + '</span><div><b>' + esc(p.n) + '</b><small>'
      + (p.j === 'GURU' ? 'GURU · ' : '') + esc(p.s || '') + (x && x.tunda ? ' · belum sync' : '') + (x && x.g ? ' · ganti' : '') + '</small></div>'
      + (btn && !x ? '<button type="button" class="btn kecil">Sahkan</button>' : x ? '<small class="masa">' + jam(x.m) + '</small>' : '') + '</div>';
  }
  function cari(q, senarai) {
    q = String(q || '').trim().toUpperCase(); if (q.length < 2) return [];
    var kata = q.split(/\s+/);
    return senarai.filter(function (p) { var t = (p.n + ' ' + (p.s || '') + ' ' + p.id).toUpperCase(); return kata.every(function (k) { return t.indexOf(k) > -1; }); }).slice(0, 30);
  }
  function renderCari() {
    var h = hadirMap(), r = cari($('sc-cari').value, semua());
    $('sc-cari-hasil').innerHTML = r.map(function (p) { return baris(p, h, true); }).join('') || ($('sc-cari').value.trim().length >= 2 ? '<p class="redup kecil">Tiada padanan.</p>' : '');
  }
  function semua() { return (S.data.peserta || []).concat(S.data.tambahan || []); }
  function renderSenarai() {
    if (!S || !S.data) return;
    var h = hadirMap(), q = $('sc-tapis').value, belum = $('sc-belum').checked, ps = semua();
    if (q.trim().length >= 2) ps = cari(q, ps);
    if (belum) ps = ps.filter(function (p) { return !h[p.id]; });
    var kum = {}; ps.forEach(function (p) { (kum[p.s || '—'] = kum[p.s || '—'] || []).push(p); });
    $('sc-senarai').innerHTML = Object.keys(kum).sort().map(function (s) {
      var a = kum[s], n = a.filter(function (p) { return h[p.id]; }).length;
      return '<h3>' + esc(s) + ' <small>' + n + '/' + a.length + '</small></h3>' + a.map(function (p) { return baris(p, h, true); }).join('');
    }).join('') || '<p class="redup">Tiada peserta.</p>';
    if ($('sc-cari').value) renderCari();
  }

  // ---------------- Pencapaian ----------------
  function kategoriProgram() {
    var k = {}; (S.data.peserta || []).forEach(function (p) { if (p.j === 'MURID') (p.kt || []).forEach(function (x) { k[x] = 1; }); });
    return Object.keys(k).sort();
  }
  function renderPc() {
    if (!S || !S.data) return;
    var kunci = !!S.data.disahkan; $('sc-pc-kunci').hidden = !kunci; $('sc-pc-borang').hidden = kunci; $('sc-pc-simpan').hidden = kunci;
    var sel = $('sc-pc-kat'), kini = sel.value, ks = kategoriProgram();
    sel.innerHTML = ks.map(function (k) { return '<option' + (k === kini ? ' selected' : '') + '>' + esc(k) + '</option>'; }).join('');
    var urut = ['TEMPAT PERTAMA', 'TEMPAT KEDUA', 'TEMPAT KETIGA', 'TEMPAT KEEMPAT', 'TEMPAT KELIMA'];
    var d = (S.drafLokal || []).slice().sort(function (a, b) { return a.kategori.localeCompare(b.kategori) || urut.indexOf(a.tempat) - urut.indexOf(b.tempat); });
    $('sc-pc-draf').innerHTML = d.length ? '<h3>Draf keputusan (' + d.length + ')</h3>' + d.map(function (x, i) {
      var p = indeks[x.id] || { n: x.id, s: '' };
      return '<div class="sc-b ok"><span class="tik">' + (urut.indexOf(x.tempat) + 1) + '</span><div><b>' + esc(p.n) + '</b><small>' + esc(x.kategori + ' · ' + x.tempat + ' · ' + p.s) + '</small></div>'
        + (kunci ? '' : '<button type="button" class="btn kecil" data-buang="' + i + '">Buang</button>') + '</div>';
    }).join('') : '<p class="redup kecil">Belum ada keputusan direkod.</p>';
    $('sc-pc-status').textContent = S.drafTunda ? 'Draf belum dihantar ke pelayan.' : (d.length ? 'Draf telah disimpan di pelayan.' : '');
  }
  function pilihPc(id) {
    modPc = false; tutupKamera(); tab('pencapaian');
    var p = indeks[id], h = hadirMap();
    if (!p || p.j !== 'MURID') return pcMesej('ID bukan murid dalam program ini.');
    if (!h[id]) return pcMesej(p.n + ' belum disahkan hadir.');
    var kat = $('sc-pc-kat').value, tempat = $('sc-pc-tempat').value;
    if (!kat) return pcMesej('Pilih kategori dahulu.');
    var kt = (p.kt || []).filter(function (x) { return x !== 'GANTI'; });
    if (kt.length && kt.indexOf(kat) < 0) {
      if (kt.length === 1) { kat = kt[0]; $('sc-pc-kat').value = kat; pcMesej('Kategori ditukar kepada ' + kat + ' mengikut pendaftaran ' + p.n + '.'); }
      else return pcMesej(p.n + ' tidak didaftarkan dalam kategori ' + kat + '. Kategori murid ini: ' + kt.join(', ') + '.');
    }
    S.drafLokal = (S.drafLokal || []).filter(function (x) { return !(x.kategori === kat && x.id === id); });
    S.drafLokal.push({ kategori: kat, tempat: tempat, id: id });
    S.drafTunda = true; simpan(); $('sc-pc-cari').value = ''; $('sc-pc-cadang').innerHTML = ''; renderPc(); status();
  }
  function pcMesej(m) { $('sc-pc-status').textContent = m; }

  // ---------------- Tab & mula ----------------
  function tab(t) {
    document.querySelectorAll('.sc-tab button').forEach(function (b) { b.classList.toggle('on', b.getAttribute('data-t') === t); });
    ['imbas', 'senarai', 'pencapaian'].forEach(function (x) { $('t-' + x).hidden = x !== t; });
    if (t !== 'imbas' && !modPc) tutupKamera();
    if (t === 'senarai') renderSenarai(); if (t === 'pencapaian') renderPc();
  }
  function mulaUtama() {
    pane('sc-utama'); bina();
    $('sc-prog').textContent = S.data.program.nama + ' · ' + I.tarikh(S.data.program.tarikh);
    $('sc-siapa').textContent = 'Urus setia: ' + S.nama;
    kira(); renderSenarai(); renderPc(); jadualSync(1500);
  }

  function pasang() {
    $('sc-btn-masuk').onclick = masuk;
    $('sc-pin').addEventListener('keydown', function (e) { if (e.key === 'Enter') masuk(); });
    $('sc-btn-kamera').onclick = bukaKamera;
    $('sc-btn-id').onclick = function () { var v = $('sc-id').value; if (v.trim()) { sahkan(v, 'TAIP'); $('sc-id').value = ''; } };
    $('sc-id').addEventListener('keydown', function (e) { if (e.key === 'Enter') $('sc-btn-id').click(); });
    $('sc-cari').addEventListener('input', renderCari);
    $('sc-cari-hasil').addEventListener('click', function (e) { var b = e.target.closest('.sc-b'); if (b && e.target.tagName === 'BUTTON') { sahkan(b.getAttribute('data-id'), 'NAMA'); $('sc-cari').value = ''; renderCari(); } });
    $('sc-senarai').addEventListener('click', function (e) { var b = e.target.closest('.sc-b'); if (b && e.target.tagName === 'BUTTON') sahkan(b.getAttribute('data-id'), 'NAMA'); });
    $('sc-tapis').addEventListener('input', renderSenarai); $('sc-belum').addEventListener('change', renderSenarai);
    document.querySelectorAll('.sc-tab button').forEach(function (b) { b.onclick = function () { tab(b.getAttribute('data-t')); }; });
    $('sc-btn-sync').onclick = function () { sync(true); };
    $('sc-btn-keluar').onclick = function () {
      var n = S ? S.antrian.length : 0;
      if (n && !confirm(n + ' imbasan belum dihantar. Keluar juga? (Imbasan kekal dalam telefon ini.)')) return;
      tutupKamera(); S.token = null; simpan(); mulaMasuk();
    };
    $('sc-pc-cari').addEventListener('input', function () {
      var v = this.value, h = hadirMap(); if (I.idSah(I.normId(v))) return pilihPc(I.normId(v));
      var kat = $('sc-pc-kat').value;
      var r = cari(v, (S.data.peserta || []).concat(S.data.tambahan || []).filter(function (p) { return p.j === 'MURID' && h[p.id] && (!kat || (p.kt || []).indexOf(kat) > -1 || (p.kt || []).indexOf('GANTI') > -1); }));
      $('sc-pc-cadang').innerHTML = r.map(function (p) { return '<div class="sc-b" data-id="' + esc(p.id) + '"><span class="tik"></span><div><b>' + esc(p.n) + '</b><small>' + esc(p.s) + '</small></div><button type="button" class="btn kecil">Pilih</button></div>'; }).join('');
    });
    $('sc-pc-cadang').addEventListener('click', function (e) { var b = e.target.closest('.sc-b'); if (b && e.target.tagName === 'BUTTON') pilihPc(b.getAttribute('data-id')); });
    $('sc-pc-imbas').onclick = function () { modPc = true; tab('imbas'); if (!aliran) bukaKamera(); tunjuk('Imbas QR murid untuk direkod sebagai <b>' + esc($('sc-pc-tempat').value) + '</b>.', 'kuning'); };
    $('sc-pc-draf').addEventListener('click', function (e) {
      var i = e.target.getAttribute('data-buang'); if (i == null) return;
      var urut = ['TEMPAT PERTAMA', 'TEMPAT KEDUA', 'TEMPAT KETIGA', 'TEMPAT KEEMPAT', 'TEMPAT KELIMA'];
      var d = (S.drafLokal || []).slice().sort(function (a, b) { return a.kategori.localeCompare(b.kategori) || urut.indexOf(a.tempat) - urut.indexOf(b.tempat); });
      var x = d[+i]; S.drafLokal = S.drafLokal.filter(function (y) { return y !== x && !(y.id === x.id && y.kategori === x.kategori); }); S.drafTunda = true; simpan(); renderPc(); status();
    });
    $('sc-pc-simpan').onclick = function () { S.drafTunda = true; simpan(); sync(true); };
    window.addEventListener('online', function () { status(); sync(); });
    window.addEventListener('offline', status);
    window.addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); pasangEv = e; $('sc-btn-pasang').hidden = false; });
    $('sc-btn-pasang').onclick = function () { if (pasangEv) { pasangEv.prompt(); pasangEv = null; $('sc-btn-pasang').hidden = true; } };
    document.addEventListener('visibilitychange', function () { if (document.hidden) tutupKamera(); });
  }

  function mula() {
    $('sc-demo').hidden = !I.demo;
    if (!pid) {   // dibuka dari ikon skrin utama (start_url tanpa ?p=) -> program terakhir
      var akhir = null; try { akhir = localStorage.getItem('upbm-scan-terakhir'); } catch (e) {}
      if (akhir) { location.replace('/scan.html?p=' + encodeURIComponent(akhir)); return; }
      return pane('sc-tiada');
    }
    try { if (!I.demo) localStorage.setItem('upbm-scan-terakhir', pid); } catch (e) {}
    pasang();
    if ('serviceWorker' in navigator && !I.demo) navigator.serviceWorker.register('/sw-scan.js', { scope: '/scan' }).catch(function () {});
    S = baca();
    if (S && S.token && S.data) { mulaUtama(); if (new Date(S.tamat) < new Date()) mulaMasuk('Pas urus setia telah tamat.'); }
    else mulaMasuk();
    status();
  }
  mula();
})();
