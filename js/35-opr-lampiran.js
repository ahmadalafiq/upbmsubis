// == FASA 2/3 PENJANA LAPORAN: OPR & LAMPIRAN PROGRAM + SEMAKAN LAPORAN (kod QR) =================================
// Lampiran (HEBAHAN / KEPUTUSAN rasmi / GAMBAR aktiviti / OPR / LAIN) disimpan dalam bucket PERIBADI melalui
// Edge Function `lampiran` (sesi disahkan di pelayan). OPR teks (objektif, rumusan, cadangan) melalui RPC simpan_opr_program.
// Kebenaran tulis: Admin, atau PKK sekolah pengelola. Semua pengguna log masuk boleh melihat.
var LP_JENIS = [['HEBAHAN','📢 Hebahan / surat siaran'],['KEPUTUSAN','🏆 Keputusan rasmi'],['GAMBAR','📷 Gambar aktiviti'],['OPR','📝 OPR (fail)'],['LAIN','📎 Lain-lain']];
var _lp = { pid: null, cache: {}, boleh: false };

async function _lpPanggil(body){
  var isForm = (typeof FormData !== 'undefined') && body instanceof FormData;
  var r = await fetch(SUPABASE_URL + '/functions/v1/lampiran', {
    method: 'POST',
    headers: Object.assign({ 'apikey': SUPABASE_ANON_KEY, 'Authorization': 'Bearer ' + SUPABASE_ANON_KEY }, isForm ? {} : { 'Content-Type': 'application/json' }),
    body: isForm ? body : JSON.stringify(body)
  });
  var j = {}; try { j = await r.json(); } catch (e) {}
  if (!r.ok || !j.ok) throw new Error(j.error || ('HTTP ' + r.status));
  return j;
}
// Senarai lampiran (URL bertandatangan sah 1 jam; cache 50 minit)
async function lampiranSenarai(pid, segar){
  var c = _lp.cache[pid];
  if (!segar && c && Date.now() - c.t < 50 * 60 * 1000) return c;
  if (!_sesi || !_sesi.token) throw new Error('Sila log masuk dahulu.');
  var j = await _lpPanggil({ action: 'senarai', noKP: _sesi.noKP, token: _sesi.token, programId: pid });
  c = { t: Date.now(), data: j.data || [], boleh: !!j.boleh_tulis };
  _lp.cache[pid] = c;
  return c;
}

// Mampatkan gambar besar (maks 1920px, JPEG 0.85) sebelum muat naik — jimat storan & masa muat naik
function _lpMampat(fail){
  return new Promise(function(ok){
    if (!/^image\/(jpeg|png|webp)$/.test(fail.type) || fail.size < 900 * 1024) return ok(fail);
    var img = new Image(), url = URL.createObjectURL(fail);
    img.onload = function(){
      var s = Math.min(1, 1920 / Math.max(img.width, img.height)), cv = document.createElement('canvas');
      cv.width = Math.round(img.width * s); cv.height = Math.round(img.height * s);
      cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height);
      URL.revokeObjectURL(url);
      cv.toBlob(function(b){
        if (!b || b.size >= fail.size) return ok(fail);
        ok(new File([b], String(fail.name).replace(/\.\w+$/, '') + '.jpg', { type: 'image/jpeg' }));
      }, 'image/jpeg', 0.85);
    };
    img.onerror = function(){ URL.revokeObjectURL(url); ok(fail); };
    img.src = url;
  });
}

function _lpModal(){
  if (document.getElementById('mo-opr')) return;
  var el = document.createElement('div'); el.className = 'mo'; el.id = 'mo-opr';
  el.innerHTML = '<div class="md md-l"><div class="mh">📎 OPR &amp; LAMPIRAN PROGRAM</div><div id="opr-isi"></div>'
    + '<div class="mt2 fx gu"><button class="btn bs" onclick="closeMo(\'mo-opr\')">TUTUP</button></div></div>';
  document.body.appendChild(el);
}
function _lpProg(pid){
  return typeof _phProg === 'function' ? _phProg(pid) : null;
}
function _lpSaiz(n){ n = Number(n) || 0; return n > 1048576 ? (n / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(n / 1024)) + ' KB'; }

async function openOprLampiran(pid){
  if (!_sesi) { toast('Sila log masuk dahulu.', 'er'); return; }
  _lpModal(); _lp.pid = pid;
  var p = _lpProg(pid) || { 'ID': pid, 'Nama Program': pid };
  var host = document.getElementById('opr-isi');
  host.innerHTML = '<div class="ld"><div class="sp"></div>Memuatkan lampiran...</div>';
  openMo('mo-opr');
  var c;
  try { c = await lampiranSenarai(pid, true); }
  catch (e) { host.innerHTML = '<div class="iwarn" style="font-size:.78rem;">⚠ ' + esc(e.message) + '</div>'; return; }
  _lp.boleh = c.boleh;
  var ta = function(id, lbl, val, ph){
    return '<label style="display:block;margin-bottom:.55rem;"><span style="font-size:.62rem;font-weight:800;color:var(--g5);">' + lbl + '</span>'
      + '<textarea id="' + id + '" rows="3" maxlength="5000" style="width:100%;font-size:.8rem;" placeholder="' + esc(ph) + '"' + (c.boleh ? '' : ' readonly') + '>' + esc(val || '') + '</textarea></label>';
  };
  var h = '<div style="font-weight:800;font-size:.85rem;margin-bottom:.15rem;">' + esc(p['Nama Program']) + '</div>'
    + '<div style="font-size:.7rem;color:var(--g6);margin-bottom:.7rem;">' + esc((p['Bidang'] || '—') + ' · ' + (p['Peringkat'] || '—') + ' · ' + (typeof fd === 'function' ? fd(p['Tarikh']) : (p['Tarikh'] || ''))) + '</div>';
  h += '<div class="card mb2"><div class="ch"><div class="dot"></div>LAPORAN PELAKSANAAN (OPR)</div>'
    + ta('opr-obj', 'OBJEKTIF PROGRAM', p['Objektif'], 'Contoh: Mencungkil bakat murid dalam ...')
    + ta('opr-rum', 'RUMUSAN DAN IMPAK', p['Rumusan'], 'Ringkasan pelaksanaan, bilangan peserta, pencapaian, impak ...')
    + ta('opr-cad', 'CADANGAN PENAMBAHBAIKAN', p['Cadangan'], 'Cadangan untuk penganjuran akan datang ...')
    + (c.boleh ? '<button class="btn bp bsm" onclick="simpanOpr()">💾 SIMPAN OPR</button>' : '<div class="rk-nota">Hanya PKK sekolah pengelola atau Admin boleh mengemas kini.</div>')
    + '</div>';
  if (c.boleh) {
    h += '<div class="card mb2"><div class="ch"><div class="dot"></div>MUAT NAIK LAMPIRAN</div>'
      + '<div style="display:flex;flex-wrap:wrap;gap:.5rem;align-items:flex-end;">'
      + '<label><span style="font-size:.62rem;font-weight:800;color:var(--g5);display:block;">JENIS</span><select id="lp-jenis" class="dash-filter-sel">' + LP_JENIS.map(function(j){ return '<option value="' + j[0] + '">' + j[1] + '</option>'; }).join('') + '</select></label>'
      + '<label style="flex:1;min-width:180px;"><span style="font-size:.62rem;font-weight:800;color:var(--g5);display:block;">CATATAN (pilihan)</span><input id="lp-cat" maxlength="300" style="width:100%;" placeholder="cth: Majlis penutupan"></label>'
      + '<input type="file" id="lp-fail" multiple accept=".jpg,.jpeg,.png,.webp,.pdf,.docx,.pptx,image/*,application/pdf" style="display:none;" onchange="lpMuatNaik(this.files)">'
      + '<button class="btn bp bsm" onclick="document.getElementById(\'lp-fail\').click()">⬆ PILIH FAIL</button></div>'
      + '<div class="rk-nota" style="margin-top:.35rem;">JPG, PNG, WEBP, PDF, DOCX, PPTX · maks 10 MB setiap fail · maks 40 lampiran setiap program. Gambar besar dimampatkan secara automatik.</div>'
      + '<div id="lp-status" style="font-size:.75rem;margin-top:.3rem;"></div></div>';
  }
  h += '<div class="card mb2"><div class="ch"><div class="dot"></div>LAMPIRAN (' + c.data.length + ')</div><div id="lp-senarai">' + _lpSenaraiHtml(c) + '</div></div>';
  host.innerHTML = h;
}
function _lpSenaraiHtml(c){
  if (!c.data.length) return '<div class="rk-nota">Belum ada lampiran.</div>';
  return LP_JENIS.map(function(j){
    var rows = c.data.filter(function(x){ return x.jenis === j[0]; });
    if (!rows.length) return '';
    var gambar = j[0] === 'GAMBAR';
    return '<div style="margin:.4rem 0 .6rem;"><div style="font-size:.72rem;font-weight:800;margin-bottom:.3rem;">' + j[1] + ' (' + rows.length + ')</div>'
      + (gambar ? '<div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(110px,1fr));gap:.4rem;">' : '<div>')
      + rows.map(function(x){
        var del = c.boleh ? '<button type="button" class="btn bs bsm" style="padding:.1rem .4rem;" title="Padam" aria-label="Padam ' + esc(x.nama_fail) + '" onclick="lpPadam(\'' + esc(x.id) + '\')">🗑</button>' : '';
        if (gambar) return '<figure style="margin:0;border:1px solid var(--g2);border-radius:6px;overflow:hidden;background:#fafafa;">'
          + '<a href="' + esc(x.url || '#') + '" target="_blank" rel="noopener"><img src="' + esc(x.url || '') + '" alt="' + esc(x.catatan || x.nama_fail) + '" loading="lazy" style="width:100%;height:90px;object-fit:cover;display:block;"></a>'
          + '<figcaption style="font-size:.6rem;padding:.2rem .3rem;display:flex;justify-content:space-between;gap:.2rem;align-items:center;"><span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">' + esc(x.catatan || x.nama_fail) + '</span>' + del + '</figcaption></figure>';
        return '<div style="display:flex;gap:.5rem;align-items:center;font-size:.75rem;padding:.25rem 0;border-bottom:1px solid var(--g1);">'
          + '<a href="' + esc(x.url || '#') + '" target="_blank" rel="noopener" style="flex:1;overflow:hidden;text-overflow:ellipsis;">' + esc(x.nama_fail) + '</a>'
          + '<span style="color:var(--g6);white-space:nowrap;">' + _lpSaiz(x.saiz) + ' · ' + esc(x.dimuat_oleh || '—') + '</span>' + del + '</div>';
      }).join('') + '</div></div>';
  }).join('');
}
async function simpanOpr(){
  var pid = _lp.pid, v = function(id){ return (document.getElementById(id) || {}).value || ''; };
  var d = { id: pid, objektif: v('opr-obj'), rumusan: v('opr-rum'), cadangan: v('opr-cad') };
  try {
    await _supaDispatch('simpanOprGS', d);
    var p = _lpProg(pid); if (p) { p['Objektif'] = d.objektif.trim(); p['Rumusan'] = d.rumusan.trim(); p['Cadangan'] = d.cadangan.trim(); }
    if (typeof cBust === 'function') cBust();
    toast('OPR disimpan.', 'ok');
  } catch (e) { toast('Gagal menyimpan OPR: ' + e.message, 'er'); }
}
async function lpMuatNaik(files){
  var st = document.getElementById('lp-status'), jenis = document.getElementById('lp-jenis').value, cat = document.getElementById('lp-cat').value;
  files = Array.prototype.slice.call(files || []);
  var ok = 0, gagal = [];
  for (var i = 0; i < files.length; i++) {
    st.textContent = 'Memuat naik ' + (i + 1) + ' / ' + files.length + ': ' + files[i].name + ' ...';
    try {
      var f = await _lpMampat(files[i]);
      if (f.size > 10 * 1024 * 1024) throw new Error('melebihi 10 MB');
      var fd2 = new FormData();
      fd2.append('action', 'muatnaik'); fd2.append('noKP', _sesi.noKP); fd2.append('token', _sesi.token);
      fd2.append('programId', _lp.pid); fd2.append('jenis', jenis); fd2.append('catatan', cat); fd2.append('fail', f, f.name);
      await _lpPanggil(fd2); ok++;
    } catch (e) { gagal.push(files[i].name + ' (' + e.message + ')'); }
  }
  document.getElementById('lp-fail').value = '';
  st.innerHTML = (ok ? '✅ ' + ok + ' fail dimuat naik. ' : '') + (gagal.length ? '<span style="color:var(--red);">⚠ Gagal: ' + esc(gagal.join('; ')) + '</span>' : '');
  if (ok) await _lpMuatSemula();
}
async function lpPadam(id){
  var sah = await new Promise(function(ok){ askConfirm('Padam lampiran?', 'Fail ini akan dipadam secara kekal.', function(){ ok(true); }, function(){ ok(false); }); });
  if (!sah) return;
  try { await _lpPanggil({ action: 'padam', noKP: _sesi.noKP, token: _sesi.token, id: id }); toast('Lampiran dipadam.', 'ok'); await _lpMuatSemula(); }
  catch (e) { toast('Gagal memadam: ' + e.message, 'er'); }
}
async function _lpMuatSemula(){
  try { var c = await lampiranSenarai(_lp.pid, true); var el = document.getElementById('lp-senarai'); if (el) el.innerHTML = _lpSenaraiHtml(c);
    var hd = el && el.parentNode.querySelector('.ch'); if (hd) hd.innerHTML = '<div class="dot"></div>LAMPIRAN (' + c.data.length + ')'; }
  catch (e) { toast(e.message, 'er'); }
}

// == SEMAKAN KEASLIAN LAPORAN (?semak=NO_RUJUKAN, daripada kod QR) — tidak perlu log masuk ==========================
async function semakLaporanQR(ruj){
  var ov = document.createElement('div');
  ov.id = 'semak-ov';
  ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true'); ov.setAttribute('aria-label', 'Semakan keaslian laporan');
  ov.style.cssText = 'position:fixed;inset:0;z-index:99999;background:rgba(0,0,0,.55);display:flex;align-items:center;justify-content:center;padding:1rem;';
  ov.innerHTML = '<div style="background:#fff;border-radius:12px;max-width:460px;width:100%;padding:1.2rem 1.3rem;font-family:inherit;box-shadow:0 10px 40px rgba(0,0,0,.3);"><div class="ld"><div class="sp"></div>Menyemak laporan...</div></div>';
  document.body.appendChild(ov);
  var box = ov.firstChild, h;
  try {
    var r = await _supaDispatch('semakLaporanGS', { ruj: ruj }), d = r.data || {};
    if (d.sah) {
      var bil = function(x){ try { return new Date(x).toLocaleString('ms-MY', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }); } catch (e) { return x; } };
      h = '<div style="font-size:2rem;text-align:center;">✅</div><div style="text-align:center;font-weight:900;color:#1e7e34;margin-bottom:.6rem;">LAPORAN SAH</div>'
        + '<div style="font-size:.78rem;line-height:1.6;">Laporan ini dijana oleh Sistem UPBM Subis dan direkodkan dalam pangkalan data.<table style="width:100%;margin-top:.5rem;font-size:.75rem;border-collapse:collapse;">'
        + [['No. rujukan', d.ruj], ['Tajuk', d.tajuk], ['Tahun', d.tahun], ['Dijana oleh', (d.dijana_oleh || '—') + ' (' + (d.peranan || '—') + ')'], ['Tarikh jana', bil(d.dibuat)], ['Cap jari kandungan', String(d.hash || '').slice(0, 16)]]
          .map(function(x){ return '<tr><td style="padding:.2rem .4rem;color:#666;vertical-align:top;white-space:nowrap;">' + esc(x[0]) + '</td><td style="padding:.2rem .4rem;font-weight:700;word-break:break-word;">' + esc(x[1] == null ? '—' : x[1]) + '</td></tr>'; }).join('')
        + '</table><div style="color:#777;font-size:.68rem;margin-top:.5rem;">Bandingkan no. rujukan dengan yang tercetak pada laporan. Cap jari berubah jika kandungan laporan berbeza daripada yang dijana.</div></div>';
    } else {
      h = '<div style="font-size:2rem;text-align:center;">⚠️</div><div style="text-align:center;font-weight:900;color:#c0392b;margin-bottom:.5rem;">TIDAK DITEMUI</div>'
        + '<div style="font-size:.78rem;">No. rujukan <b>' + esc(ruj) + '</b> tiada dalam rekod Sistem UPBM Subis. Laporan ini mungkin tidak dijana oleh sistem, atau no. rujukan telah diubah.</div>';
    }
  } catch (e) {
    h = '<div style="font-weight:800;color:#c0392b;">Semakan gagal</div><div style="font-size:.78rem;">' + esc(e.message) + '</div>';
  }
  box.innerHTML = h + '<div style="text-align:center;margin-top:.9rem;"><button class="btn bp" onclick="document.getElementById(\'semak-ov\').remove()">TUTUP</button></div>';
}
(function(){
  try {
    var q = new URLSearchParams(location.search).get('semak');
    if (q) { var go = function(){ semakLaporanQR(q.slice(0, 80)); }; if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', go); else go(); }
  } catch (e) {}
})();
