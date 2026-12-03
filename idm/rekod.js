// HALAMAN IBU BAPA (rekod.html?t=TOKEN) dan SEMAK SIJIL (rekod.html?sijil=MURID~PROGRAM~JENIS~SIG).
(function () {
  'use strict';
  var I = window.IDM, esc = I.esc, $ = function (id) { return document.getElementById(id); };
  var D = null;
  var TEMPAT = { 'TEMPAT PERTAMA': ['Johan', 1], 'TEMPAT KEDUA': ['Naib Johan', 2], 'TEMPAT KETIGA': ['Ketiga', 3], 'TEMPAT KEEMPAT': ['Keempat', 4], 'TEMPAT KELIMA': ['Kelima', 5] };
  function lblTempat(t) { return (TEMPAT[t] || [I.tajuk(t)])[0]; }
  function urlSemak(murid, prog, jenis, sig) { return location.origin + '/rekod.html?sijil=' + encodeURIComponent([murid, prog, jenis, sig].join('~')) + (I.demo ? '&demo=1' : ''); }

  async function semakSijil(kod) {
    var b = String(kod).split('~');
    var isi = $('rk-isi');
    try {
      var r = await I.rpc('semak_sijil', { p_murid: b[0], p_program: b[1], p_jenis: b[2], p_sig: b[3] });
      if (!r || !r.sah) { isi.innerHTML = '<section class="kad rk-semak gagal"><h1>Sijil tidak dapat disahkan</h1><p>Kod pada sijil ini tidak sepadan dengan rekod UPBM Subis. Sijil mungkin telah diubah atau tidak dikeluarkan oleh sistem ini.</p></section>'; return; }
      var pc = (r.pencapaian || []).map(function (x) { return lblTempat(x.tempat) + ' (' + I.tajuk(x.kategori) + ')'; }).join(', ');
      isi.innerHTML = '<section class="kad rk-semak ok"><h1>Sijil disahkan sah</h1><dl>'
        + '<dt>Jenis</dt><dd>Sijil ' + (r.jenis === 'PENCAPAIAN' ? 'Pencapaian' : 'Penyertaan') + (r.rasmi ? '' : ' <span class="pil kuning">sementara</span>') + '</dd>'
        + '<dt>Nama</dt><dd>' + esc(r.nama) + ' <small class="redup">(dipapar bertopeng)</small></dd>'
        + '<dt>Program</dt><dd>' + esc(I.tajuk(r.program)) + '</dd>'
        + '<dt>Tarikh</dt><dd>' + I.tarikh(r.tarikh) + '</dd>'
        + (pc ? '<dt>Pencapaian</dt><dd>' + esc(pc) + '</dd>' : '')
        + '</dl><p class="redup kecil">Disemak terus dengan pangkalan data UPBM Subis pada ' + new Date().toLocaleString('ms-MY') + '.</p></section>';
    } catch (e) { isi.innerHTML = '<section class="kad"><h1>Semakan gagal</h1><p>' + esc(e.message) + '</p></section>'; }
  }

  function kad(a, i) {
    var pc = (a.pencapaian || []).slice().sort(function (x, y) { return (TEMPAT[x.tempat] || [0, 9])[1] - (TEMPAT[y.tempat] || [0, 9])[1]; });
    var menang = pc.length ? pc.map(function (x) { return '<span class="pil emas">' + esc(lblTempat(x.tempat)) + '</span> <small>' + esc(I.tajuk(x.kategori)) + '</small>'; }).join('<br>') : '';
    var status = a.sistem_imbas ? '<span class="pil hijau">Hadir disahkan</span>' : '<span class="pil">Menyertai</span>';
    var sj = '';
    if (a.sijil) {
      sj = '<div class="rk-sijil"><button type="button" class="btn" data-sijil="' + i + '" data-jenis="PENYERTAAN">Sijil penyertaan</button>'
        + (pc.length ? '<button type="button" class="btn emas" data-sijil="' + i + '" data-jenis="PENCAPAIAN">Sijil pencapaian</button>' : '')
        + (a.sijil.rasmi ? '' : '<small class="redup">Sijil sementara sehingga keputusan disahkan PPD.</small>') + '</div>';
    }
    return '<article class="rk-akt' + (pc.length ? ' menang' : '') + '"><div class="rk-tarikh"><b>' + esc((I.tarikh(a.tarikh).split(' ')[0]) || '') + '</b><small>' + esc(I.tarikh(a.tarikh).split(' ').slice(1).join(' ')) + '</small></div>'
      + '<div class="rk-badan"><h3>' + esc(I.tajuk(a.nama_program)) + '</h3><p class="redup kecil">' + esc([a.bidang, I.tajuk(a.peringkat), I.tajuk(a.tempat)].filter(Boolean).join(' · ')) + '</p>'
      + '<p>' + status + ((a.kategori || []).filter(Boolean).length ? ' <small>' + esc(a.kategori.filter(Boolean).map(I.tajuk).join(', ')) + '</small>' : '') + '</p>'
      + (menang ? '<p class="rk-menang">' + menang + '</p>' : '') + sj + '</div></article>';
  }

  function render() {
    var m = D.murid, akt = D.aktiviti || [];
    var tahun = {}; akt.forEach(function (a) { var t = a.tahun || String(a.tarikh || '').slice(0, 4) || '—'; (tahun[t] = tahun[t] || []).push(a); });
    var nMenang = akt.filter(function (a) { return (a.pencapaian || []).length; }).length;
    var nJohan = akt.reduce(function (s, a) { return s + (a.pencapaian || []).filter(function (x) { return x.tempat === 'TEMPAT PERTAMA'; }).length; }, 0);
    var h = '<section class="rk-profil"><div class="rk-av" aria-hidden="true">' + esc(m.nama.split(' ').filter(function (w) { return !/^(BIN|BINTI|ANAK|A\/L|A\/P)$/.test(w); }).slice(0, 2).map(function (w) { return w[0]; }).join('')) + '</div>'
      + '<div><h1>' + esc(I.tajuk(m.nama)) + '</h1><p>' + esc(I.tajuk(m.sekolah || '')) + (m.tahun_ting ? ' · ' + esc(I.tajuk(m.tahun_ting)) : '') + '</p><p class="redup kecil">ID murid: <code>' + esc(m.id) + '</code></p></div></section>'
      + '<section class="rk-stat"><div><b>' + akt.length + '</b><small>program disertai</small></div><div><b>' + nMenang + '</b><small>program dengan pencapaian</small></div><div><b>' + nJohan + '</b><small>johan</small></div></section>';
    if (!akt.length) h += '<section class="kad"><p>Belum ada penyertaan peringkat daerah yang direkodkan. Rekod akan muncul di sini selepas murid hadir ke program dan kehadiran disahkan.</p></section>';
    Object.keys(tahun).sort().reverse().forEach(function (t) {
      h += '<h2 class="rk-thn">' + esc(t) + '</h2>' + tahun[t].map(function (a) { return kad(a, akt.indexOf(a)); }).join('');
    });
    $('rk-isi').innerHTML = h;
  }

  async function muatTurun(i, jenis, btn) {
    var a = D.aktiviti[i], m = D.murid, asal = btn.textContent;
    btn.disabled = true; btn.textContent = 'Menjana…';
    try {
      var pc = (a.pencapaian || []).slice().sort(function (x, y) { return (TEMPAT[x.tempat] || [0, 9])[1] - (TEMPAT[y.tempat] || [0, 9])[1]; })[0];
      var sig = jenis === 'PENCAPAIAN' ? a.sijil.sig_pencapaian : a.sijil.sig;
      var bytes = await IDM_SIJIL.jana({ jenis: jenis, nama: m.nama, sekolah: a.nama_sekolah || m.sekolah, program: a.nama_program, peringkat: a.peringkat, tahun: a.tahun || String(a.tarikh).slice(0, 4),
        pencapaian: pc ? pc.tempat + (pc.kategori ? '' : '') : '', rasmi: !!a.sijil.rasmi, tandatangan: D.tandatangan, urlSemak: urlSemak(m.id, a.program_id, jenis, sig) });
      var blob = new Blob([bytes], { type: 'application/pdf' }), url = URL.createObjectURL(blob), el = document.createElement('a');
      el.href = url; el.download = (jenis === 'PENCAPAIAN' ? 'Sijil_Pencapaian_' : 'Sijil_Penyertaan_') + m.nama.replace(/[^A-Z0-9]+/gi, '_').slice(0, 40) + '_' + a.program_id.slice(0, 12) + '.pdf';
      document.body.appendChild(el); el.click(); el.remove(); setTimeout(function () { URL.revokeObjectURL(url); }, 60000);
    } catch (e) { alert('Sijil gagal dijana: ' + e.message); }
    finally { btn.disabled = false; btn.textContent = asal; }
  }

  async function mula() {
    $('rk-demo').hidden = !I.demo;
    var sj = I.qs.get('sijil'); if (sj) return semakSijil(sj);
    var t = I.qs.get('t');
    if (!t) { $('rk-isi').innerHTML = '<section class="kad"><h1>Link tidak lengkap</h1><p>Buka link peribadi yang diberi oleh guru kelas (atau imbas QR pada kad murid).</p></section>'; return; }
    try { history.replaceState(null, '', location.pathname + '?t=' + encodeURIComponent(t) + (I.demo ? '&demo=1' : '')); } catch (e) {}
    try { D = await I.rpc('rekod_murid', { p_token: t }); render(); }
    catch (e) { $('rk-isi').innerHTML = '<section class="kad"><h1>Rekod tidak dapat dibuka</h1><p>' + esc(e.message) + '</p></section>'; }
    $('rk-isi').addEventListener('click', function (e) { var b = e.target.closest('[data-sijil]'); if (b) muatTurun(+b.getAttribute('data-sijil'), b.getAttribute('data-jenis'), b); });
  }
  mula();
})();
