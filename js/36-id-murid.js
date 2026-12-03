// ================================================================
// == ID MURID & GURU · URUS SETIA & KEHADIRAN · SIJIL · TAKWIM · TELEGRAM (migrasi 20261204)
// ================================================================
// Modal "🪪 ID MURID" (semua peranan): senarai murid/guru sekolah sendiri, import tampal APDM/Excel, kad QR + link ibu bapa,
//   sambung Telegram & notifikasi. Admin: jana daripada penyertaan, statistik, takwim (trigger), tandatangan sijil, logo PPD.
// Menu ⋯ Program Hub: "🎫 Urus setia & kehadiran" (lantik PIN, ringkasan, draf keputusan, sahkan) dan "🎓 Jana sijil" (6 template, ZIP).
// Borang penyertaan: "Tambah melalui ID / QR" mengisi nama, No. KP, jantina & bangsa daripada pangkalan data ID.
var _im = { tab: 'murid', kod: '', murid: [], guru: [], tahun: null };
var TELEGRAM_BOT = 'UPBMSubisBot';   // TUKAR kepada nama pengguna bot sebenar selepas dicipta (@BotFather)

async function _imRpc(fn, args){
  if(!_sesi || !_sesi.token) throw new Error('Sila log masuk dahulu.');
  var r = await sb.rpc(fn, Object.assign({ p_no_kp: _sesi.noKP, p_token: _sesi.token }, args || {}));
  if(r.error){
    var m = r.error.message || String(r.error);
    if(/Could not find the function|does not exist|PGRST202/i.test(m)) m = 'Fungsi pangkalan data "' + fn + '" belum dipasang. Jalankan migrasi 20261204_id_murid_guru_kehadiran.sql di Supabase.';
    throw new Error(m);
  }
  return r.data;
}
function _imAdmin(){ return !!(_sesi && _sesi.role === 'admin'); }
function _imNamaSek(kod){ var n = ''; (typeof _SEKOLAH_STATIK !== 'undefined' ? _SEKOLAH_STATIK : []).forEach(function(s){ if(String(s.kod).toUpperCase() === String(kod).toUpperCase()) n = s.nama; }); return n || kod; }
function _imLuhn(d){ d = String(d||'').replace(/\D/g,''); var s = 0, dbl = true; for(var i = d.length-1; i >= 0; i--){ var x = +d[i]; if(dbl){ x *= 2; if(x > 9) x -= 9; } s += x; dbl = !dbl; } return (10 - s % 10) % 10; }
function _imNormId(v){ var s = String(v||'').trim().toUpperCase().replace(/[\s_]+/g,''); var m = /(S[BG])-?(\d{2})-?(\d{5})-?(\d)/.exec(s); return m ? m[1]+'-'+m[2]+'-'+m[3]+'-'+m[4] : ''; }
function _imIdSah(id){ var m = /^S[BG]-(\d{2})-(\d{5})-(\d)$/.exec(id||''); return !!m && _imLuhn(m[1]+m[2]) === +m[3]; }
function _imUrlRekod(t){ return location.origin + '/rekod.html?t=' + encodeURIComponent(t); }
function _imUrlScan(pid){ return location.origin + '/scan.html?p=' + encodeURIComponent(pid); }
async function _imQR(){
  if(window.qrcode) return;
  await new Promise(function(ok){ var s = document.createElement('script'); s.src = 'idm/vendor/qrcode.js'; s.onload = ok; s.onerror = ok; document.head.appendChild(s); });
}
function _imQrSvg(t, c){ if(!window.qrcode) return ''; var q = qrcode(0, 'M'); q.addData(t); q.make(); return q.createSvgTag({ cellSize: c || 3, margin: 1, scalable: true }); }
function _imModal(id, judul){
  var el = document.getElementById(id);
  if(!el){
    el = document.createElement('div'); el.className = 'mo'; el.id = id;
    el.innerHTML = '<div class="md md-max"><div class="md-max-head"><span class="mh" style="margin:0;" id="' + id + '-tit"></span><button class="btn bs bsm" onclick="closeMo(\'' + id + '\')">✕ TUTUP</button></div><div class="md-max-body" id="' + id + '-isi"></div></div>';
    document.body.appendChild(el);
  }
  document.getElementById(id + '-tit').textContent = judul;
  return document.getElementById(id + '-isi');
}

// ---------------- Modal ID MURID ----------------
async function openIdMurid(tab){
  if(!_sesi){ toast('Sila log masuk dahulu.','er'); return; }
  _imModal('mo-idm', '🪪 ID MURID & GURU');
  if(!_im.kod) _im.kod = _imAdmin() ? '' : String(_sesi.kodSekolah||'').toUpperCase();
  openMo('mo-idm');
  imTab(tab || _im.tab);
}
function _imTabBar(){
  var t = [['murid','🧑‍🎓 Murid'],['guru','👩‍🏫 Guru'],['import','📋 Import / tampal'],['kad','🪪 Kad QR & link ibu bapa'],['notis','🔔 Notifikasi & Telegram']];
  if(_imAdmin()) t.push(['takwim','📅 Takwim & trigger'],['tetapan','⚙ Jana data, sijil & logo']);
  else if(_sesi.role === 'pkk') t.push(['tetapan','⚙ Logo sekolah']);
  return '<div class="im-tabs" role="tablist">' + t.map(function(x){ return '<button role="tab" class="' + (x[0] === _im.tab ? 'on' : '') + '" onclick="imTab(\'' + x[0] + '\')">' + x[1] + '</button>'; }).join('') + '</div>';
}
function _imPilihSek(){
  if(!_imAdmin()) return '<span class="im-sek">' + esc(_imNamaSek(_im.kod)) + '</span>';
  var ops = (typeof _SEKOLAH_STATIK !== 'undefined' ? _SEKOLAH_STATIK : []).slice().sort(function(a,b){ return String(a.nama).localeCompare(String(b.nama)); });
  return '<select class="dash-filter-sel" onchange="_im.kod=this.value;imTab(_im.tab)"><option value="">— Pilih sekolah —</option>' + ops.map(function(s){ return '<option value="' + esc(s.kod) + '"' + (String(s.kod).toUpperCase() === _im.kod ? ' selected' : '') + '>' + esc(s.nama) + '</option>'; }).join('') + '</select>';
}
async function imTab(t){
  _im.tab = t;
  var host = document.getElementById('mo-idm-isi'); if(!host) return;
  host.innerHTML = _imTabBar() + '<div id="im-badan">' + ldInline('Memuatkan...') + '</div>';
  var b = document.getElementById('im-badan');
  try {
    if(t === 'murid' || t === 'guru') return await _imSenarai(b, t);
    if(t === 'import') return _imImport(b);
    if(t === 'kad') return await _imKad(b);
    if(t === 'notis') return await _imNotis(b);
    if(t === 'takwim') return await _imTakwim(b);
    if(t === 'tetapan') return await _imTetapan(b);
  } catch(e){ b.innerHTML = '<div class="iwarn">⚠ ' + esc(e.message) + '</div>'; }
}

async function _imSenarai(b, jenis){
  if(!_im.kod){ b.innerHTML = '<div class="im-bar">' + _imPilihSek() + '</div><p class="rk-nota">Pilih sekolah untuk melihat senarai.</p>'; return; }
  var d = await _imRpc('idm_senarai', { p_jenis: jenis === 'guru' ? 'GURU' : 'MURID', p_kod_sekolah: _im.kod });
  _im[jenis] = d || [];
  var aktif = _im[jenis].filter(function(x){ return x.status === 'AKTIF'; }).length;
  b.innerHTML = '<div class="im-bar">' + _imPilihSek() + '<input type="search" class="im-q" placeholder="Cari nama / ID / kelas…" oninput="_imTapis(this.value,\'' + jenis + '\')" aria-label="Cari">'
    + '<span class="rk-nota">' + aktif + ' aktif · ' + _im[jenis].length + ' jumlah</span>'
    + '<button class="btn bp bsm" onclick="_imSunting(\'' + jenis + '\',null)">+ Tambah ' + jenis + '</button>'
    + '<button class="btn bs bsm" onclick="_imEksport(\'' + jenis + '\')" title="Muat turun senarai (Excel)">📥 Eksport</button></div>'
    + '<div class="im-jadual-wrap"><table class="im-jadual"><thead><tr><th>ID</th><th>Nama</th><th>No. KP</th><th>Jantina</th>' + (jenis === 'murid' ? '<th>Tahun / kelas</th>' : '<th>No. tel</th>') + (_imAdmin() ? '<th>Bangsa</th>' : '') + '<th>Status</th><th></th></tr></thead><tbody id="im-tb"></tbody></table></div>'
    + (_im[jenis].length ? '' : '<p class="rk-nota">Tiada rekod. Guna tab <b>Import / tampal</b>' + (_imAdmin() ? ' atau <b>Jana data</b>' : '') + '.</p>');
  _imTapis('', jenis);
}
function _imTapis(q, jenis){
  q = String(q||'').toUpperCase().trim();
  var rows = _im[jenis].filter(function(x){ return !q || (x.nama + ' ' + x.id + ' ' + (x.tahun_ting||'') + ' ' + (x.kelas||'')).toUpperCase().indexOf(q) > -1; }).slice(0, 400);
  var tb = document.getElementById('im-tb'); if(!tb) return;
  var st = jenis === 'murid' ? ['AKTIF','PINDAH','PINDAH_KELUAR','TAMAT'] : ['AKTIF','PINDAH','PINDAH_KELUAR','BERSARA'];
  tb.innerHTML = rows.map(function(x){
    return '<tr' + (x.status !== 'AKTIF' ? ' class="im-pudar"' : '') + '><td><code>' + esc(x.id) + '</code></td><td>' + esc(x.nama) + '</td><td>' + esc(x.kp) + '</td><td>' + esc(x.jantina||'—') + '</td>'
      + (jenis === 'murid' ? '<td>' + esc([x.tahun_ting, x.kelas].filter(Boolean).join(' · ') || '—') + '</td>' : '<td>' + esc(x.no_tel||'—') + '</td>')
      + (_imAdmin() ? '<td>' + esc(x.bangsa||'—') + '</td>' : '')
      + '<td><select class="im-st" onchange="_imStatus(\'' + esc(x.id) + '\',this.value)">' + st.map(function(s){ return '<option' + (s === x.status ? ' selected' : '') + '>' + s + '</option>'; }).join('') + '</select></td>'
      + '<td class="im-aksi"><button class="btn bs bsm" title="Sunting" onclick="_imSunting(\'' + jenis + '\',\'' + esc(x.id) + '\')">✏</button>' + (jenis === 'murid' ? '<button class="btn bs bsm" title="Salin link ibu bapa" onclick="_imSalinLink(\'' + esc(x.id) + '\')">🔗</button><button class="btn bs bsm" title="Jana semula link (link lama mati)" onclick="_imTokenBaru(\'' + esc(x.id) + '\')">↻</button>' : '') + '</td></tr>';
  }).join('');
}
async function _imStatus(id, st){
  try { await _imRpc('idm_status', { p_id: id, p_status: st }); toast('Status ' + id + ' → ' + st, 'ok');
    [_im.murid, _im.guru].forEach(function(a){ a.forEach(function(x){ if(x.id === id) x.status = st; }); }); }
  catch(e){ toast(e.message, 'er'); }
}
function _imSalinLink(id){
  var m = _im.murid.filter(function(x){ return x.id === id; })[0]; if(!m) return;
  var u = _imUrlRekod(m.token);
  (navigator.clipboard ? navigator.clipboard.writeText(u) : Promise.reject()).then(function(){ toast('Link ibu bapa disalin. Hantar terus kepada ibu bapa/penjaga sahaja.','ok'); })
    .catch(function(){ window.prompt('Salin link ibu bapa:', u); });
}
function _imTokenBaru(id){
  _cfm('Jana semula link ibu bapa untuk ' + id + '? Link lama akan terus tidak berfungsi.', async function(){
    try { var t = await _imRpc('idm_token_baharu', { p_id: id }); _im.murid.forEach(function(x){ if(x.id === id) x.token = t; }); toast('Link baharu dijana.','ok'); _imSalinLink(id); }
    catch(e){ toast(e.message,'er'); }
  });
}
function _cfm(msg, fn){ if(typeof showConfirm === 'function') return showConfirm(msg, fn); if(confirm(msg)) fn(); }

// Tab Import: lihat js/37-import-pintar.js (_imImport)

async function _imKad(b){
  if(!_im.kod){ b.innerHTML = '<div class="im-bar">' + _imPilihSek() + '</div><p class="rk-nota">Pilih sekolah.</p>'; return; }
  if(!_im.murid.length || (_im.murid[0] && _im.murid[0].kod_sekolah !== _im.kod)) _im.murid = await _imRpc('idm_senarai', { p_jenis: 'MURID', p_kod_sekolah: _im.kod }) || [];
  var kelas = {}; _im.murid.forEach(function(m){ if(m.status === 'AKTIF') kelas[[m.tahun_ting, m.kelas].filter(Boolean).join(' · ') || '(tiada kelas)'] = 1; });
  b.innerHTML = '<div class="im-bar">' + _imPilihSek() + '<select id="im-kad-kelas" class="dash-filter-sel"><option value="">Semua kelas</option>' + Object.keys(kelas).sort().map(function(k){ return '<option>' + esc(k) + '</option>'; }).join('') + '</select>'
    + '<label class="rk-nota"><input type="checkbox" id="im-kad-ib" checked> Sertakan QR link ibu bapa</label>'
    + '<button class="btn bp bsm" onclick="_imCetakKad()">🖨 Cetak kad (A4, 10 sehelai)</button></div>'
    + '<p class="rk-nota">Kad besar = ID murid untuk imbasan kehadiran (boleh dilaminasi). QR kecil = link peribadi ibu bapa. <b>Edarkan kepada murid/ibu bapa sahaja</b>: sesiapa yang memegang link boleh melihat rekod murid tersebut.</p>';
}
async function _imCetakKad(){
  await _imQR();
  var k = document.getElementById('im-kad-kelas').value, ib = document.getElementById('im-kad-ib').checked;
  var rows = _im.murid.filter(function(m){ return m.status === 'AKTIF' && (!k || ([m.tahun_ting, m.kelas].filter(Boolean).join(' · ') || '(tiada kelas)') === k); });
  if(!rows.length){ toast('Tiada murid untuk dicetak.','er'); return; }
  var sek = _imNamaSek(_im.kod);
  var h = rows.map(function(m){
    return '<div class="kadqr"><div class="qr">' + _imQrSvg(m.id, 4) + '</div><div><div class="kepala">UPBM Subis · Kad ID Murid</div><h4>' + esc(m.nama) + '</h4><p>' + esc(sek) + (m.tahun_ting ? ' · ' + esc(m.tahun_ting) : '') + (m.kelas ? ' ' + esc(m.kelas) : '') + '</p>'
      + '<div class="id">' + esc(m.id) + '</div>' + (ib ? '<div class="ib">' + _imQrSvg(_imUrlRekod(m.token), 2) + '<span>Ibu bapa: imbas untuk rekod kokurikulum anak. Jangan kongsi.</span></div>' : '') + '</div></div>';
  }).join('');
  var w = window.open('', '_blank'); if(!w){ toast('Benarkan pop-up untuk mencetak.','er'); return; }
  w.document.write('<!DOCTYPE html><html lang="ms"><head><meta charset="utf-8"><title>Kad ID Murid — ' + esc(sek) + (k ? ' — ' + esc(k) : '') + '</title><link rel="stylesheet" href="' + location.origin + '/idm/idm.css"></head><body style="background:#fff"><div class="kadqr-halaman">' + h + '</div><script>window.onload=function(){setTimeout(function(){print()},300)}<\/script></body></html>');
  w.document.close();
}

async function _imNotis(b){
  var n = await _imRpc('notifikasi_saya'), tg = false; try { tg = await _imRpc('telegram_status'); } catch(e){}
  b.innerHTML = '<div class="card mb2"><div class="ch"><div class="dot"></div>TELEGRAM</div>'
    + (tg ? '<p class="isuc">✓ Akaun anda telah disambung. Peringatan program akan dihantar terus ke Telegram.</p>' : '<p class="rk-nota">Sambung sekali untuk menerima peringatan program (buka pendaftaran, lantik urus setia, isi keputusan) terus di Telegram. Bot hanya menghantar notis dan link; tiada nama murid atau No. KP.</p>')
    + '<button class="btn bp bsm" onclick="_imTelegram()">' + (tg ? 'Sambung semula' : 'Sambung Telegram') + '</button> <a class="btn bs bsm" href="https://t.me/' + TELEGRAM_BOT + '" target="_blank" rel="noopener">Buka bot</a><div id="im-tg" class="mt2"></div></div>'
    + '<div class="card"><div class="ch"><div class="dot"></div>NOTIFIKASI 60 HARI TERAKHIR</div>'
    + ((n||[]).length ? '<ul class="im-notis">' + n.map(function(x){ return '<li><b>' + esc(x.jenis) + '</b> · <small>' + esc(new Date(x.dibuat).toLocaleString('ms-MY')) + '</small><br>' + esc(x.mesej) + '</li>'; }).join('') + '</ul>' : '<p class="rk-nota">Tiada notifikasi.</p>') + '</div>';
}
async function _imTelegram(){
  try { var r = await _imRpc('telegram_jana_kod'); var u = 'https://t.me/' + TELEGRAM_BOT + '?start=' + r.kod;
    document.getElementById('im-tg').innerHTML = '<p class="rk-nota">Tekan link di bawah (sah 30 minit), kemudian tekan <b>Start</b> dalam Telegram:</p><a class="btn bg bsm" href="' + esc(u) + '" target="_blank" rel="noopener">Buka Telegram</a> <code>' + esc(r.kod) + '</code>';
    window.open(u, '_blank'); } catch(e){ toast(e.message,'er'); }
}

async function _imTakwim(b){
  var th = _im.tahun || (typeof _getTahun === 'function' ? _getTahun() : null) || new Date().getFullYear() + (new Date().getMonth() >= 10 ? 1 : 0);
  _im.tahun = th;
  var d = await _imRpc('takwim_senarai', { p_tahun: Number(th) });
  var H = function(s, n){ var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s||''); if(!m) return '—'; var t = new Date(+m[1], +m[2]-1, +m[3] + n); return t.getDate() + '/' + (t.getMonth()+1); };
  b.innerHTML = '<div class="im-bar"><label class="rk-nota">Tahun <input type="number" class="im-q" style="width:90px" value="' + th + '" onchange="_im.tahun=this.value;imTab(\'takwim\')"></label>'
    + '<button class="btn bp bsm" onclick="_imTakwimSimpan()">💾 Simpan takwim</button><button class="btn bs bsm" onclick="_imTakwimSemua(\'DISAHKAN\')">Sahkan semua bertarikh</button></div>'
    + '<p class="rk-nota">Hanya program berstatus <b>DISAHKAN</b> mencetuskan tindakan automatik setiap hari (7:00 pagi): buka pendaftaran (T−buka), tutup (T−tutup), peringatan lantik urus setia, peringatan imbasan, isi keputusan dan sahkan. Ubah tarikh program dalam Edit Program; semua trigger berganjak sendiri.</p>'
    + '<div class="im-jadual-wrap"><table class="im-jadual"><thead><tr><th>Tarikh</th><th>Program</th><th>Pengelola</th><th>Status takwim</th><th>Buka T−</th><th>Tutup T−</th><th>Buka</th><th>Tutup</th><th>Urus setia</th><th>Keputusan</th><th>Notis dihantar</th></tr></thead><tbody>'
    + (d||[]).map(function(p){
      return '<tr data-id="' + esc(p.id) + '"><td>' + esc(typeof fd === 'function' ? fd(p.tarikh) : p.tarikh) + '</td><td>' + esc(p.nama) + '</td><td>' + esc(p.pengelola||'') + '</td>'
        + '<td><select class="im-tk-st">' + ['CADANGAN','DISAHKAN','BATAL'].map(function(s){ return '<option' + (s === p.status_takwim ? ' selected' : '') + '>' + s + '</option>'; }).join('') + '</select></td>'
        + '<td><input class="im-tk-b" type="number" min="1" max="180" value="' + p.hari_buka + '" style="width:58px"></td><td><input class="im-tk-t" type="number" min="0" max="60" value="' + p.hari_tutup + '" style="width:58px"></td>'
        + '<td>' + H(p.tarikh, -p.hari_buka) + '</td><td>' + H(p.tarikh, -p.hari_tutup) + '</td><td>' + (p.urus_setia_aktif ? '✓ ' + p.urus_setia_aktif : '—') + '</td><td>' + (p.keputusan_disahkan ? '✓ disahkan' : '—') + '</td>'
        + '<td><small>' + esc((p.notifikasi||[]).join(', ')) + '</small></td></tr>';
    }).join('') + '</tbody></table></div>';
}
function _imTakwimSemua(st){ document.querySelectorAll('#im-badan tr[data-id]').forEach(function(tr){ if(!/—/.test(tr.children[0].textContent)) tr.querySelector('.im-tk-st').value = st; }); }
async function _imTakwimSimpan(){
  var s = []; document.querySelectorAll('#im-badan tr[data-id]').forEach(function(tr){
    s.push({ id: tr.getAttribute('data-id'), status_takwim: tr.querySelector('.im-tk-st').value, hari_buka: Number(tr.querySelector('.im-tk-b').value)||30, hari_tutup: Number(tr.querySelector('.im-tk-t').value)||0 }); });
  try { var n = await _imRpc('takwim_simpan', { p_senarai: s }); toast(n + ' program dikemas kini.','ok'); imTab('takwim'); } catch(e){ toast(e.message,'er'); }
}

async function _imTetapan(b){
  var h = '';
  if(_imAdmin()){
    var st = null; try { st = await _imRpc('idm_statistik'); } catch(e){ h += '<div class="iwarn">⚠ ' + esc(e.message) + '</div>'; }
    h += '<div class="card mb2"><div class="ch"><div class="dot"></div>PANGKALAN DATA ID</div>'
      + (st ? '<p><b>' + st.murid + '</b> murid aktif · <b>' + st.guru + '</b> guru aktif · ' + st.tanpa_kp_sah + ' baris penyertaan tanpa No. KP sah (tidak dapat diberi ID)</p>' : '')
      + '<p class="rk-nota">Jana ID untuk semua murid dan guru dalam data penyertaan sedia ada (selamat diulang; rekod sedia ada tidak berubah). Penyertaan baharu akan mencipta ID secara automatik.</p>'
      + '<button class="btn bp bsm" id="im-jana-btn" onclick="_imJanaSemua()">⚙ Jana daripada penyertaan</button><div id="im-jana-hasil" class="mt2"></div></div>';
    var tt = null; try { tt = await _imRpc('sijil_tetapan_baca'); } catch(e){}
    h += '<div class="card mb2"><div class="ch"><div class="dot"></div>TANDATANGAN SIJIL RASMI</div>'
      + '<p class="rk-nota">Imej PNG latar lutsinar (maks ~300 KB). Dibubuh pada e-sijil <b>selepas</b> keputusan program disahkan. Aktifkan hanya selepas kelulusan PPD.</p>'
      + (tt && tt.imej ? '<img src="' + esc(tt.imej) + '" alt="Tandatangan semasa" style="max-height:60px;background:#fff;border:1px solid var(--g3);border-radius:6px;padding:4px;">' : '')
      + '<div class="fx gu mt2" style="flex-wrap:wrap;align-items:center"><input type="file" id="im-ttd" accept="image/png"><input id="im-ttd-nama" class="im-q" placeholder="Nama pegawai" value="' + esc(tt && tt.nama || '') + '"><input id="im-ttd-jaw" class="im-q" placeholder="Jawatan" value="' + esc(tt && tt.jawatan || '') + '">'
      + '<label class="rk-nota"><input type="checkbox" id="im-ttd-aktif"' + (tt && tt.aktif ? ' checked' : '') + '> Aktif</label><button class="btn bp bsm" onclick="_imTtdSimpan()">💾 Simpan</button></div></div>';
  }
  var kodLogo = _imAdmin() ? ['PPD'].concat(_im.kod ? [_im.kod] : []) : [String(_sesi.kodSekolah||'').toUpperCase()];
  var lg = {}; try { var r = await sb.rpc('logo_baca', { p_kod: kodLogo }); lg = r.data || {}; } catch(e){}
  h += '<div class="card"><div class="ch"><div class="dot"></div>LOGO (UNTUK OPR)</div><p class="rk-nota">PNG/JPEG, latar putih atau lutsinar, maks ~200 KB. Logo PPD: admin sahaja. Logo sekolah: PKK sekolah sendiri atau admin.</p>'
    + (_imAdmin() ? '<div class="im-bar">' + _imPilihSek() + '</div>' : '')
    + kodLogo.map(function(k){ return '<div class="im-logo"><div class="im-logo-img">' + (lg[k] ? '<img src="' + esc(lg[k]) + '" alt="Logo ' + esc(k) + '">' : '<span>tiada</span>') + '</div><div><b>' + esc(k === 'PPD' ? 'PPD Subis' : _imNamaSek(k)) + '</b><br><input type="file" accept="image/png,image/jpeg" onchange="_imLogo(\'' + esc(k) + '\',this.files[0])"></div></div>'; }).join('') + '</div>';
  b.innerHTML = h;
}
async function _imJanaSemua(){
  btnBusy('im-jana-btn', true, 'Menjana...');
  try { var r = await _imRpc('idm_jana_dari_penyertaan'); document.getElementById('im-jana-hasil').innerHTML = '<div class="isuc">✓ ' + r.murid_baharu + ' murid & ' + r.guru_baharu + ' guru baharu. Jumlah: ' + r.murid_jumlah + ' murid, ' + r.guru_jumlah + ' guru.</div>'; }
  catch(e){ toast(e.message,'er'); } finally { btnBusy('im-jana-btn', false); }
}
function _imBacaFail(f, maks){
  return new Promise(function(ok, gagal){
    if(!f) return gagal(new Error('Tiada fail dipilih.'));
    var img = new Image(), url = URL.createObjectURL(f);
    img.onload = function(){ var s = Math.min(1, maks / Math.max(img.width, img.height)), c = document.createElement('canvas'); c.width = Math.round(img.width * s); c.height = Math.round(img.height * s);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(url); ok(c.toDataURL('image/png')); };
    img.onerror = function(){ gagal(new Error('Imej tidak sah.')); }; img.src = url;
  });
}
async function _imTtdSimpan(){
  try {
    var f = document.getElementById('im-ttd').files[0], lama = await _imRpc('sijil_tetapan_baca').catch(function(){ return null; });
    var imej = f ? await _imBacaFail(f, 600) : (lama && lama.imej) || '';
    await _imRpc('sijil_tetapan_simpan', { p_nilai: { imej: imej, nama: document.getElementById('im-ttd-nama').value, jawatan: document.getElementById('im-ttd-jaw').value, aktif: document.getElementById('im-ttd-aktif').checked } });
    toast('Tetapan tandatangan disimpan.','ok'); imTab('tetapan');
  } catch(e){ toast(e.message,'er'); }
}
async function _imLogo(kod, f){
  try { var d = await _imBacaFail(f, 400); await _imRpc('logo_simpan', { p_kod: kod, p_imej: d }); toast('Logo disimpan.','ok'); imTab('tetapan'); } catch(e){ toast(e.message,'er'); }
}

// ---------------- Urus setia & kehadiran (menu ⋯ program) ----------------
async function openUrusSetia(pid){
  var p = (typeof _phProg === 'function' ? _phProg(pid) : null) || { 'ID': pid, 'Nama Program': pid };
  var host = _imModal('mo-us', '🎫 URUS SETIA & KEHADIRAN');
  host.innerHTML = ldInline('Memuatkan...'); openMo('mo-us');
  await _imQR();
  var r;
  try { r = await _imRpc('kehadiran_ringkasan', { p_program_id: pid }); }
  catch(e){ host.innerHTML = '<div class="iwarn">⚠ ' + esc(e.message) + '</div>'; return; }
  var url = _imUrlScan(pid), sek = r.sekolah || [], tm = [0,0,0,0];
  sek.forEach(function(s){ tm[0] += s.murid_daftar; tm[1] += s.murid_hadir; tm[2] += s.guru_daftar; tm[3] += s.guru_hadir; });
  var disahkan = r.jadual && r.jadual.keputusan_disahkan;
  var h = '<div style="font-weight:800;font-size:.9rem">' + esc(p['Nama Program']) + '</div><div class="rk-nota" style="margin-bottom:.6rem">' + esc((typeof fd === 'function' ? fd(p['Tarikh']) : p['Tarikh']) + ' · ' + (p['Tempat']||'')) + '</div>'
    + '<div class="im-kpi"><div><b>' + tm[1] + '/' + tm[0] + '</b><small>murid hadir</small></div><div><b>' + tm[3] + '/' + tm[2] + '</b><small>guru hadir</small></div><div><b>' + (r.ganti||[]).length + '</b><small>murid ganti</small></div><div><b>' + (r.draf||[]).length + '</b><small>draf keputusan</small></div><div><b>' + (disahkan ? '✓' : '—') + '</b><small>keputusan disahkan</small></div></div>'
    + '<div class="im-2kol"><div class="card"><div class="ch"><div class="dot"></div>LANTIK URUS SETIA IMBASAN</div>'
    + '<p class="rk-nota">Urus setia tidak perlu akaun. Beri <b>link + PIN</b> secara peribadi (bukan dalam kumpulan). Urus setia mesti membuka link dan memasukkan PIN <b>semasa ada internet</b> sebelum hari program; selepas itu imbasan berfungsi tanpa internet.</p>'
    + '<div class="fx gu"><input id="us-nama" class="im-q" placeholder="Nama guru urus setia" style="flex:1"><button class="btn bp bsm" id="us-btn" onclick="_usLantik(\'' + esc(pid) + '\')">Lantik & jana PIN</button></div>'
    + '<div id="us-pin" class="mt2"></div>'
    + '<div class="im-scan"><div>' + _imQrSvg(url, 3) + '</div><div><b>Link imbasan</b><br><code style="word-break:break-all">' + esc(url) + '</code><br><button class="btn bs bsm mt2" onclick="navigator.clipboard&&navigator.clipboard.writeText(\'' + esc(url) + '\');toast(\'Link disalin\',\'ok\')">Salin link</button></div></div>'
    + '<table class="im-jadual mt2"><thead><tr><th>Urus setia</th><th>Sah hingga</th><th>Imbasan</th><th></th></tr></thead><tbody>'
    + (r.urus_setia||[]).map(function(u){ return '<tr' + (u.aktif ? '' : ' class="im-pudar"') + '><td>' + esc(u.nama) + '</td><td>' + esc(new Date(u.sah_hingga).toLocaleString('ms-MY')) + '</td><td>' + u.imbasan + '</td><td>' + (u.aktif ? '<button class="btn bs bsm" onclick="_usBatal(\'' + esc(u.id) + '\',\'' + esc(pid) + '\')">Batal PIN</button>' : (u.dibatalkan ? 'dibatalkan' : 'tamat')) + '</td></tr>'; }).join('')
    + '</tbody></table></div>'
    + '<div class="card"><div class="ch"><div class="dot"></div>KEHADIRAN MENGIKUT SEKOLAH</div><table class="im-jadual"><thead><tr><th>Sekolah</th><th>Murid</th><th>Guru</th></tr></thead><tbody>'
    + sek.map(function(s){ return '<tr><td>' + esc(s.sekolah||s.kod) + '</td><td>' + s.murid_hadir + '/' + s.murid_daftar + '</td><td>' + s.guru_hadir + '/' + s.guru_daftar + '</td></tr>'; }).join('')
    + '</tbody></table>' + ((r.ganti||[]).length ? '<p class="rk-nota mt2"><b>Murid ganti:</b> ' + r.ganti.map(function(g){ return esc(g.nama) + ' (' + esc(_imNamaSek(g.kod)) + ')'; }).join(', ') + '</p>' : '') + '</div></div>'
    + '<div class="card mt2"><div class="ch"><div class="dot"></div>DRAF KEPUTUSAN DARIPADA URUS SETIA</div>'
    + ((r.draf||[]).length ? '<table class="im-jadual"><thead><tr><th>Kategori</th><th>Tempat</th><th>Nama</th><th>Sekolah</th><th>Oleh</th></tr></thead><tbody>' + r.draf.map(function(d){ return '<tr><td>' + esc(d.kategori) + '</td><td>' + esc(d.tempat) + '</td><td>' + esc(d.nama||d.id) + '</td><td>' + esc(d.sekolah||'') + '</td><td>' + esc(d.oleh||'') + '</td></tr>'; }).join('') + '</tbody></table>' : '<p class="rk-nota">Tiada draf. Urus setia mengisi keputusan di tab Pencapaian halaman imbasan.</p>')
    + '<p class="rk-nota">Pengesahan oleh admin daerah: draf digabung ke dalam rekod pencapaian sedia ada (markah, ranking, laporan dikira semula), e-sijil ibu bapa bertukar kepada <b>rasmi</b>, dan urus setia tidak lagi boleh mengubah keputusan.</p>'
    + '<div class="fx gu">' + (disahkan ? '<span class="isuc">✓ Keputusan disahkan ' + esc(new Date(r.jadual.disahkan_pada).toLocaleString('ms-MY')) + '</span>' + (_imAdmin() ? '<button class="btn bs bsm" onclick="_usBatalSah(\'' + esc(pid) + '\')">Batal pengesahan</button>' : '')
      : (_imAdmin() ? '<button class="btn bp bsm" id="us-sah" onclick="_usSahkan(\'' + esc(pid) + '\')">✓ Sahkan keputusan & sijil rasmi</button>' : '<span class="rk-nota">⏳ Menunggu pengesahan admin daerah. Sehingga itu sijil bertanda <b>SEMENTARA</b>.</span>')) + '</div></div>';
  host.innerHTML = h;
}
async function _usLantik(pid){
  var nm = document.getElementById('us-nama').value.trim(); if(!nm){ toast('Isi nama urus setia.','er'); return; }
  btnBusy('us-btn', true, 'Menjana...');
  try { var r = await _imRpc('us_lantik', { p_program_id: pid, p_nama: nm });
    document.getElementById('us-pin').innerHTML = '<div class="im-pin"><small>PIN untuk ' + esc(nm.toUpperCase()) + ' (dipapar sekali sahaja, catat sekarang)</small><b>' + esc(r.pin) + '</b><small>Sah hingga ' + esc(new Date(r.sah_hingga).toLocaleString('ms-MY')) + '</small></div>';
  } catch(e){ toast(e.message,'er'); } finally { btnBusy('us-btn', false); }
}
function _usBatal(id, pid){ _cfm('Batalkan PIN urus setia ini? Telefon yang sedang log masuk akan terkeluar (imbasan yang belum dihantar kekal dalam telefon).', async function(){ try { await _imRpc('us_batal', { p_us_id: id }); openUrusSetia(pid); } catch(e){ toast(e.message,'er'); } }); }
function _usSahkan(pid){
  _cfm('Sahkan keputusan program ini? Draf urus setia akan dimasukkan ke rekod pencapaian dan sijil ibu bapa menjadi rasmi.', async function(){
    try { var r = await _imRpc('sahkan_keputusan', { p_program_id: pid, p_guna_draf: true }); toast('Disahkan. ' + r.pencapaian_ditambah + ' pencapaian ditambah.','ok');
      if(typeof cBust === 'function') cBust(); openUrusSetia(pid); } catch(e){ toast(e.message,'er'); }
  });
}
function _usBatalSah(pid){ _cfm('Batalkan pengesahan? Sijil kembali kepada sementara dan urus setia boleh mengubah draf.', async function(){ try { await _imRpc('batal_sahkan_keputusan', { p_program_id: pid }); openUrusSetia(pid); } catch(e){ toast(e.message,'er'); } }); }

// ---------------- Jana sijil pukal (6 template sistem-jana-sijil) ----------------
async function openJanaSijil(pid){
  var p = (typeof _phProg === 'function' ? _phProg(pid) : null); if(!p){ toast('Program tidak ditemui.','er'); return; }
  var host = _imModal('mo-sj', '🎓 JANA SIJIL PROGRAM'); openMo('mo-sj');
  host.innerHTML = ldInline('Menyediakan data...');
  var th = p['Tahun'] || String(p['Tarikh']||'').slice(0,4);
  var py = [], pc = [];
  try {
    var a = await sb.from(TBL_PENYERTAAN_R).select('*').eq('program_id', pid); if(a.error) throw new Error(a.error.message);
    var c = await sb.from(TBL_PENCAPAIAN_R).select('*').eq('program_id', pid); if(c.error) throw new Error(c.error.message);
    py = (a.data||[]).map(_mapPenyertaanOut); pc = (c.data||[]).map(_mapPencapaianOut);
  } catch(e){ host.innerHTML = '<div class="iwarn">⚠ ' + esc(e.message) + '</div>'; return; }
  var U = function(s){ return String(s||'').trim().toUpperCase(); };
  var J = { PENYERTAANPESERTA: [], PENYERTAANSEKOLAH: [], URUSETIAPEMBIMBING: [], PENGELOLAHAKIM: [], PENCAPAIANPESERTA: [], PENCAPAIANKUMPULAN: [] };
  var base = { 'NAMA PROGRAM': p['Nama Program'], 'PERINGKAT': p['Peringkat'], 'TAHUN': th }, seenP = {}, seenS = {}, seenG = {};
  py.forEach(function(r){
    var sek = r['Nama Sekolah'];
    if(r['Nama Peserta'] && !seenP[U(r['Nama Peserta']) + '|' + U(sek)]){ seenP[U(r['Nama Peserta']) + '|' + U(sek)] = 1; J.PENYERTAANPESERTA.push(Object.assign({ 'NAMA PESERTA': r['Nama Peserta'], 'NAMA SEKOLAH': sek }, base)); }
    if(sek && !seenS[U(sek)]){ seenS[U(sek)] = 1; J.PENYERTAANSEKOLAH.push(Object.assign({ 'NAMA SEKOLAH': sek }, base)); }
    String(r['Nama Guru']||'').split(/\s*[\n;]\s*/).forEach(function(g){ if(g && !seenG[U(g) + '|' + U(sek)]){ seenG[U(g) + '|' + U(sek)] = 1; J.URUSETIAPEMBIMBING.push(Object.assign({ 'NAMA GURU': g, 'NAMA SEKOLAH': sek, 'PERANAN': 'GURU PEMBIMBING' }, base)); } });
  });
  pc.filter(function(r){ return r['Tempat']; }).forEach(function(r){
    if(/BERKUMPULAN/i.test(r['Kategori']||'') || !r['Nama Peserta']) J.PENCAPAIANKUMPULAN.push(Object.assign({ 'NAMA PESERTA': r['Nama Sekolah'], 'NAMA SEKOLAH': r['Nama Sekolah'], 'KATEGORI': r['Kategori'], 'PENCAPAIAN': r['Tempat'] }, base));
    else J.PENCAPAIANPESERTA.push(Object.assign({ 'NAMA PESERTA': r['Nama Peserta'], 'NAMA SEKOLAH': r['Nama Sekolah'], 'KATEGORI': r['Kategori'], 'PENCAPAIAN': r['Tempat'] }, base));
  });
  var kumpUnik = {}; J.PENCAPAIANKUMPULAN = J.PENCAPAIANKUMPULAN.filter(function(x){ var k = U(x['NAMA PESERTA']) + '|' + U(x['KATEGORI']) + '|' + U(x['PENCAPAIAN']); if(kumpUnik[k]) return false; kumpUnik[k] = 1; return true; });
  var stk = { disahkan: false }; try { var q = await sb.rpc('program_status_keputusan', { p_program_id: pid }); if(!q.error && q.data) stk = q.data; } catch(e){}
  _im.sj = { pid: pid, J: J, p: p, rasmi: !!stk.disahkan };
  var L = { PENYERTAANPESERTA: 'Penyertaan peserta', PENYERTAANSEKOLAH: 'Penyertaan sekolah', URUSETIAPEMBIMBING: 'Guru pembimbing / urus setia', PENGELOLAHAKIM: 'Pengelola / hakim / AJK', PENCAPAIANPESERTA: 'Pencapaian individu', PENCAPAIANKUMPULAN: 'Pencapaian berkumpulan (sekolah)' };
  var statusSj = stk.disahkan
    ? '<div class="isuc">✓ Keputusan disahkan' + (stk.disahkan_pada ? ' pada ' + esc(new Date(stk.disahkan_pada).toLocaleString('ms-MY')) : '') + '. Sijil dijana sebagai <b>RASMI</b> (tanpa tera air) untuk dicetak.</div>'
    : '<div class="iwarn">Keputusan <b>belum disahkan</b> admin daerah. Sijil dijana dengan tera air <b>SEMENTARA</b> (untuk semakan ejaan & susunan).'
      + (_imAdmin() ? ' <button class="btn bp bsm" onclick="_sjSahkan(\'' + esc(pid) + '\')">✓ Sahkan keputusan sekarang</button>' : ' Minta admin daerah mengesahkan melalui menu ⋯ > Urus setia & kehadiran.') + '</div>';
  host.innerHTML = '<div style="font-weight:800;font-size:.9rem">' + esc(p['Nama Program']) + '</div><p class="rk-nota">Template sama seperti Sistem Jana Sijil PPD Subis. Data diambil terus daripada penyertaan & pencapaian program ini.</p>' + statusSj
    + '<table class="im-jadual"><thead><tr><th></th><th>Jenis sijil</th><th>Bilangan</th></tr></thead><tbody>' + Object.keys(L).map(function(k){ return '<tr><td><input type="checkbox" class="sj-k" value="' + k + '"' + (J[k].length ? ' checked' : '') + '></td><td>' + L[k] + '</td><td id="sj-n-' + k + '">' + J[k].length + '</td></tr>'; }).join('') + '</tbody></table>'
    + '<div class="card mt2"><div class="ch"><div class="dot"></div>PENGHARGAAN (PENGELOLA / HAKIM / URUS SETIA / AJK)</div><p class="rk-nota">Satu baris setiap orang: <code>Nama · Peranan · Nama sekolah (pilihan)</code>. Ada nama sekolah → template Urus Setia; tiada → template Hakim.</p>'
    + '<textarea id="sj-peng" data-huruf-biasa rows="5" style="width:100%;font:12px/1.4 ui-monospace,monospace;" placeholder="RAYU@RAHAYU BINTI DELI\tPENGELOLA\nCIKGU A\tHAKIM\nCIKGU B\tURUS SETIA\tSK BATU NIAH"></textarea></div>'
    + (stk.disahkan ? '<label class="rk-nota"><input type="checkbox" id="sj-ttd"> Bubuh tandatangan imbasan (jika diaktifkan admin)</label>' : '<input type="checkbox" id="sj-ttd" hidden>')
    + '<div class="fx gu mt2"><button class="btn bs bsm" onclick="_sjPratonton()">👁 Pratonton 1 sijil</button><button class="btn bp bsm" id="sj-btn" onclick="_sjJana()">⬇ Jana & muat turun ZIP</button></div><div id="sj-status" class="rk-nota mt2"></div>';
}
async function _sjMuatEnjin(){
  if(window.IDM_SIJIL) { await IDM_SIJIL.muatLib(); return; }
  await new Promise(function(ok, no){ var s = document.createElement('script'); s.src = 'idm/sijil.js'; s.onload = ok; s.onerror = function(){ no(new Error('Enjin sijil gagal dimuat.')); }; document.head.appendChild(s); });
  await IDM_SIJIL.muatLib();
}
function _sjKerja(){
  var S = _im.sj, J = Object.assign({}, S.J), base = { 'NAMA PROGRAM': S.p['Nama Program'], 'PERINGKAT': S.p['Peringkat'], 'TAHUN': S.p['Tahun'] || String(S.p['Tarikh']||'').slice(0,4) };
  J.PENGELOLAHAKIM = []; var us = [];
  String(document.getElementById('sj-peng').value||'').split(/\r?\n/).forEach(function(l){ var c = l.split('\t'); if(!(c[0]||'').trim()) return;
    if((c[2]||'').trim()) us.push(Object.assign({ 'NAMA GURU': c[0].trim(), 'PERANAN': (c[1]||'URUS SETIA').trim().toUpperCase(), 'NAMA SEKOLAH': c[2].trim() }, base));
    else J.PENGELOLAHAKIM.push(Object.assign({ 'NAMA': c[0].trim(), 'PERANAN': (c[1]||'PENGELOLA').trim().toUpperCase() }, base)); });
  J.URUSETIAPEMBIMBING = J.URUSETIAPEMBIMBING.concat(us);
  var pilih = Array.prototype.map.call(document.querySelectorAll('.sj-k:checked'), function(x){ return x.value; }), jobs = [];
  pilih.forEach(function(k){ J[k].forEach(function(row){ jobs.push({ k: k, row: row }); }); });
  return jobs;
}
async function _sjTambahan(){
  var o = { rasmi: !!(_im.sj && _im.sj.rasmi) };
  if(!o.rasmi || !document.getElementById('sj-ttd').checked) return o;
  try { var t = await _imRpc('sijil_tetapan_baca'); if(t && t.aktif) o.tandatangan = t; } catch(e){}
  return o;
}
function _sjSahkan(pid){
  _cfm('Sahkan keputusan program ini? Draf urus setia (jika ada) dimasukkan ke rekod pencapaian, dan semua sijil menjadi RASMI.', async function(){
    try { await _imRpc('sahkan_keputusan', { p_program_id: pid, p_guna_draf: true }); toast('Keputusan disahkan.','ok'); if(typeof cBust === 'function') cBust(); openJanaSijil(pid); }
    catch(e){ toast(e.message,'er'); }
  });
}
async function _sjPratonton(){
  try { await _sjMuatEnjin(); var jobs = _sjKerja(); if(!jobs.length){ toast('Tiada sijil dipilih.','er'); return; }
    var doc = await PDFLib.PDFDocument.create(); await IDM_SIJIL.lukis(doc, jobs[0].k, jobs[0].row, await _sjTambahan());
    var u = URL.createObjectURL(new Blob([await doc.save()], { type: 'application/pdf' })); window.open(u, '_blank'); }
  catch(e){ toast(e.message,'er'); }
}
async function _sjJana(){
  var st = document.getElementById('sj-status');
  try {
    btnBusy('sj-btn', true, 'Menjana...'); await _sjMuatEnjin();
    var jobs = _sjKerja(); if(!jobs.length){ toast('Tiada sijil dipilih.','er'); return; }
    var t0 = Date.now(), r = await IDM_SIJIL.janaZip(jobs, await _sjTambahan(), function(i, n, l){ st.textContent = 'Menjana ' + (i+1) + ' / ' + n + ' — ' + l; });
    var a = document.createElement('a'); a.href = URL.createObjectURL(r.blob); a.download = (_im.sj.rasmi ? 'SIJIL_RASMI_' : 'SIJIL_SEMENTARA_') + String(_im.sj.p['Nama Program']).replace(/[^A-Z0-9]+/gi,'_').slice(0,60) + '.zip'; document.body.appendChild(a); a.click(); a.remove();
    st.innerHTML = '✓ ' + jobs.length + ' sijil dalam ' + ((Date.now()-t0)/1000).toFixed(1) + ' s. Folder <code>_CETAK_GABUNGAN</code> mengandungi satu PDF bagi setiap jenis untuk cetakan.' + (r.ralat.length ? '<br>⚠ ' + r.ralat.length + ' gagal: ' + esc(r.ralat.slice(0,5).join('; ')) : '');
  } catch(e){ toast(e.message,'er'); } finally { btnBusy('sj-btn', false); }
}

// ---------------- Borang penyertaan: tambah melalui ID / QR ----------------
function _imPasangBorang(){
  var sb_ = document.getElementById('btn-add-main-pes'); if(!sb_ || document.getElementById('im-peny-id')) return;
  var w = document.createElement('div'); w.className = 'im-peny'; w.id = 'im-peny-id';
  w.innerHTML = '<label for="im-peny-in">🪪 Tambah melalui ID / QR</label><input id="im-peny-in" placeholder="Taip atau imbas ID (SB-… / SG-…), boleh beberapa dipisah koma atau baris" autocomplete="off" spellcheck="false">'
    + '<button type="button" class="btn bp bsm" onclick="_imTambahId()">Tambah</button><small id="im-peny-msg"></small>';
  var box = sb_.closest('.sbox'); box.insertBefore(w, document.getElementById('peny-kat-legend'));
  document.getElementById('im-peny-in').addEventListener('keydown', function(e){ if(e.key === 'Enter'){ e.preventDefault(); _imTambahId(); } });
}
async function _imTambahId(){
  var inp = document.getElementById('im-peny-in'), msg = document.getElementById('im-peny-msg');
  var ids = String(inp.value||'').split(/[\s,;]+/).map(_imNormId).filter(Boolean);
  if(!ids.length){ msg.textContent = 'Tiada ID dikesan.'; return; }
  var salah = ids.filter(function(x){ return !_imIdSah(x); }); ids = ids.filter(_imIdSah);
  if(!ids.length){ msg.textContent = 'ID tidak sah (digit semak): ' + salah.join(', '); return; }
  try {
    var r = await _imRpc('idm_cari', { p_ids: ids }), n = 0, sudah = [];
    var adaKP = {}; _penyData.pesList.forEach(function(p){ if(p.kp) adaKP[normKP(p.kp)] = 1; }); _penyData.guruList.forEach(function(g){ if(g.kp) adaKP['G' + normKP(g.kp)] = 1; });
    (r.murid||[]).forEach(function(m){
      if(adaKP[normKP(m.kp)]){ sudah.push(m.nama); return; }
      var kosong = _penyData.pesList.filter(function(p){ return !(p.nama||'').trim() && !(p.kp||'').trim(); })[0], p;
      if(kosong) p = kosong; else { _pPCnt++; p = { id: 'mp-' + _pPCnt, nama: '', kp: '', jantina: '', bangsa: '', kategori: [] }; _penyData.pesList.push(p); }
      p.nama = m.nama; p.kp = normKP(m.kp); p.jantina = m.jantina || ''; p.bangsa = m.bangsa || '';
      if(p.jantina && typeof _selKatList !== 'undefined'){ var mk = _selKatList.filter(function(k){ return k !== 'KESELURUHAN' && k.indexOf('TERBUKA') < 0 && ((k.indexOf('LELAKI') >= 0 && p.jantina === 'LELAKI') || (k.indexOf('PEREMPUAN') >= 0 && p.jantina === 'PEREMPUAN')); }); if(mk.length && !p.kategori.length) p.kategori = mk.slice(); }
      n++;
    });
    (r.guru||[]).forEach(function(g){
      if(adaKP['G' + normKP(g.kp)]){ sudah.push(g.nama); return; }
      _pGCnt++; _penyData.guruList.push({ id: 'mg-' + _pGCnt, nama: g.nama, kp: normKP(g.kp), bangsa: g.bangsa || '', jantina: g.jantina || '', tel: g.no_tel || '' }); n++;
    });
    renderMainPesList(); renderMainGuruList();
    inp.value = '';
    msg.textContent = '✓ ' + n + ' ditambah' + (sudah.length ? ' · sudah ada: ' + sudah.join(', ') : '') + ((r.tidak_dibenar||[]).length ? ' · bukan sekolah anda/tiada: ' + r.tidak_dibenar.join(', ') : '') + (salah.length ? ' · ID salah: ' + salah.join(', ') : '');
  } catch(e){ msg.textContent = e.message; }
}
(function(){
  if(typeof penyModalBuka === 'function'){ var _o = penyModalBuka; penyModalBuka = function(){ var r = _o.apply(this, arguments); try { _imPasangBorang(); } catch(e){} return r; }; }
  if(document.readyState === 'loading') document.addEventListener('DOMContentLoaded', _imPasangBorang); else _imPasangBorang();
})();

// ---------------- Sunting / tambah satu rekod, eksport senarai, templat ----------------
function _imSunting(jenis, id){
  var x = id ? (_im[jenis]||[]).filter(function(r){ return r.id === id; })[0] : null;
  if(id && !x) return;
  var guru = jenis === 'guru', host = _imModal('mo-ims', (id ? '✏ SUNTING ' : '+ TAMBAH ') + (guru ? 'GURU' : 'MURID'));
  var BG = ['','MELAYU','CINA','INDIA','IBAN','BIDAYUH','MELANAU','ORANG ULU','BAJAU','KADAZAN','LAIN-LAIN'];
  if(x && x.bangsa && BG.indexOf(x.bangsa) < 0) BG.push(x.bangsa);
  var f = function(lbl, idf, val, ph){ return '<label class="im-f"><span>' + lbl + '</span><input id="' + idf + '" value="' + esc(val||'') + '" placeholder="' + esc(ph||'') + '"></label>'; };
  host.innerHTML = '<div class="im-borang" data-huruf-biasa>' + (id ? '<p class="rk-nota">ID <code>' + esc(id) + '</code> kekal walaupun maklumat diubah.</p>' : '')
    + f('Nama penuh', 'ims-nama', x && x.nama, 'Seperti dalam MyKid/MyKad')
    + f(id ? 'No. KP (kosongkan jika tidak berubah)' : 'No. KP / MyKid', 'ims-kp', '', id ? x.kp : '12 digit')
    + '<label class="im-f"><span>Bangsa</span><select id="ims-bangsa">' + (_imAdmin() || !id || x.bangsa !== undefined ? BG.map(function(b){ return '<option value="' + b + '"' + (x && x.bangsa === b ? ' selected' : '') + '>' + (b || '—') + '</option>'; }).join('') : '') + '</select></label>'
    + (guru ? f('No. telefon', 'ims-tel', x && x.no_tel) + f('Emel', 'ims-emel', x && x.emel)
            : f('Tahun / tingkatan', 'ims-tahun', x && x.tahun_ting, 'TAHUN 4 / TINGKATAN 2') + f('Kelas', 'ims-kelas', x && x.kelas, 'BESTARI'))
    + (!_imAdmin() && id ? '<p class="rk-nota">Bangsa sedia ada tidak dipaparkan kepada sekolah; pilih hanya jika perlu dibetulkan.</p>' : '')
    + '<div class="fx gu mt2"><button class="btn bp bsm" id="ims-btn" onclick="_imSuntingSimpan(\'' + jenis + '\',' + (id ? '\'' + esc(id) + '\'' : 'null') + ')">💾 Simpan</button><button class="btn bs bsm" onclick="closeMo(\'mo-ims\')">Batal</button></div><div id="ims-msg" class="rk-nota mt2"></div></div>';
  if(!_imAdmin() && id) document.getElementById('ims-bangsa').value = '';
  openMo('mo-ims');
}
async function _imSuntingSimpan(jenis, id){
  var v = function(i){ var e = document.getElementById(i); return e ? e.value.trim() : ''; }, guru = jenis === 'guru';
  var d = { nama: v('ims-nama') };
  if(v('ims-kp')) d.kp = v('ims-kp').replace(/\D/g,'');
  if(v('ims-bangsa') || _imAdmin()) d.bangsa = v('ims-bangsa');
  if(guru){ d.no_tel = v('ims-tel'); d.emel = v('ims-emel'); } else { d.tahun_ting = v('ims-tahun'); d.kelas = v('ims-kelas'); }
  if(!d.nama){ document.getElementById('ims-msg').textContent = 'Nama diperlukan.'; return; }
  if(d.kp && d.kp.length !== 12){ document.getElementById('ims-msg').textContent = 'No. KP mesti 12 digit.'; return; }
  if(!id && !d.kp){ document.getElementById('ims-msg').textContent = 'No. KP diperlukan untuk rekod baharu.'; return; }
  btnBusy('ims-btn', true, 'Menyimpan...');
  try {
    if(id) await _imRpc('idm_kemaskini', { p_id: id, p_data: d });
    else { var r = await _imRpc('idm_simpan', { p_jenis: guru ? 'GURU' : 'MURID', p_senarai: [Object.assign({ kod_sekolah: _im.kod }, d)] });
      if(r.ditolak && r.ditolak.length) throw new Error(r.ditolak[0].sebab); }
    closeMo('mo-ims'); toast('Disimpan.','ok'); imTab(jenis);
  } catch(e){ document.getElementById('ims-msg').textContent = e.message; }
  finally { btnBusy('ims-btn', false); }
}
function _imXlsx(){ return typeof XLSX !== 'undefined' ? Promise.resolve() : new Promise(function(ok, no){ var t = 0, i = setInterval(function(){ if(typeof XLSX !== 'undefined'){ clearInterval(i); ok(); } else if(++t > 50){ clearInterval(i); no(new Error('Pembaca Excel belum dimuat.')); } }, 200); }); }
async function _imEksport(jenis){
  try { await _imXlsx(); } catch(e){ toast(e.message,'er'); return; }
  var g = jenis === 'guru', rows = [['ID', 'NAMA', 'NO KP', 'JANTINA'].concat(g ? ['NO TEL', 'EMEL'] : ['TAHUN/TINGKATAN', 'KELAS']).concat(_imAdmin() ? ['BANGSA'] : []).concat(['STATUS'])];
  (_im[jenis]||[]).forEach(function(x){ rows.push([x.id, x.nama, x.kp, x.jantina||''].concat(g ? [x.no_tel||'', x.emel||''] : [x.tahun_ting||'', x.kelas||'']).concat(_imAdmin() ? [x.bangsa||''] : []).concat([x.status])); });
  var wb = XLSX.utils.book_new(), ws = XLSX.utils.aoa_to_sheet(rows); ws['!cols'] = rows[0].map(function(h, i){ return { wch: i === 1 ? 40 : 18 }; });
  XLSX.utils.book_append_sheet(wb, ws, g ? 'GURU' : 'MURID'); XLSX.writeFile(wb, (g ? 'GURU_' : 'MURID_') + _im.kod + '.xlsx');
}
// Templat import: Excel (sheet DATA + ARAHAN + SENARAI) atau CSV. Lajur KP diformat sebagai TEKS supaya sifar hadapan tidak hilang.
async function _imTemplat(jenis, csv){
  var g = jenis === 'GURU';
  var h = g ? ['NAMA', 'NO KP', 'BANGSA', 'NO TEL', 'EMEL'] : ['NAMA', 'NO KP', 'BANGSA', 'TAHUN/TINGKATAN', 'KELAS'];
  var c = g ? ['CONTOH: AMINAH BINTI SAID', '850505135556', 'MELAYU', '0123456789', 'aminah@moe-dl.edu.my'] : ['CONTOH: ALI BIN ABU', '150101131235', 'MELAYU', 'TAHUN 4', 'BESTARI'];
  if(csv){
    var t = '\uFEFF' + [h, c].map(function(r){ return r.map(function(x){ return '"' + x + '"'; }).join(','); }).join('\r\n') + '\r\n';
    var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([t], { type: 'text/csv' })); a.download = 'TEMPLAT_' + (g ? 'GURU' : 'MURID') + '.csv'; document.body.appendChild(a); a.click(); a.remove(); return;
  }
  try { await _imXlsx(); } catch(e){ toast(e.message,'er'); return; }
  var wb = XLSX.utils.book_new(), ws = XLSX.utils.aoa_to_sheet([h, c]);
  ws['!cols'] = [{ wch: 42 }, { wch: 16 }, { wch: 14 }, { wch: 18 }, { wch: 26 }];
  for(var r = 1; r <= 1000; r++){ var ad = XLSX.utils.encode_cell({ r: r, c: 1 }); ws[ad] = ws[ad] || { t: 's', v: '' }; ws[ad].z = '@'; ws[ad].t = 's'; ws[ad].v = String(ws[ad].v); }
  ws['!ref'] = 'A1:E1001';
  var arahan = [['ARAHAN TEMPLAT ' + (g ? 'GURU' : 'MURID') + ' — UPBM SUBIS'], [''],
    ['1. Isi sheet DATA bermula baris 2 (padam baris CONTOH).'], ['2. NO KP: 12 digit, dengan atau tanpa sengkang. Lajur ini sudah diformat sebagai Teks supaya sifar hadapan tidak hilang.'],
    ['3. BANGSA: pilih daripada sheet SENARAI (ejaan lain seperti MALAY/CHINESE/KAUM juga diterima).'],
    g ? ['4. NO TEL & EMEL: pilihan.'] : ['4. TAHUN/TINGKATAN: cth. TAHUN 4, TINGKATAN 2, PERALIHAN. KELAS: nama kelas sahaja (cth. BESTARI). Boleh juga tulis "4 BESTARI" dalam lajur KELAS.'],
    ['5. Murid/guru sedia ada (No. KP sama) akan DIKEMAS KINI; ID kekal. Tiada rekod dipadam.'],
    ['6. Muat naik melalui menu ID MURID > Import. Fail APDM atau format lain juga boleh dimuat naik terus tanpa templat ini.']];
  var senarai = [['BANGSA'], ['MELAYU'], ['CINA'], ['INDIA'], ['IBAN'], ['BIDAYUH'], ['MELANAU'], ['ORANG ULU'], ['BAJAU'], ['KADAZAN'], ['LAIN-LAIN']];
  XLSX.utils.book_append_sheet(wb, ws, 'DATA'); XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(arahan), 'ARAHAN'); XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(senarai), 'SENARAI');
  XLSX.writeFile(wb, 'TEMPLAT_' + (g ? 'GURU' : 'MURID') + '_UPBM_SUBIS.xlsx');
}
