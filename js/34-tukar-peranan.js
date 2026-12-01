// == TUKAR PERANAN PAPARAN (ADMIN SAHAJA) =====================================
// Admin boleh melihat aplikasi sebagai GURU, PKK atau ADMIN (pratonton).
// - Hanya mengubah PAPARAN di pelayar: _sesi.role (+ sekolah bagi Guru/PKK).
// - Peranan SEBENAR disimpan dalam _sesi.roleAsal / kodSekolahAsal / namaSekolahAsal.
// - Token sesi kekal token admin, jadi pelayan masih mengenal pasti pengguna sebagai admin
//   (run() dalam 02-core guna roleAsal untuk callerIsAdmin). Simpanan semasa pratonton
//   dibuat atas nama akaun admin.
// - Bukan admin tidak nampak butang ini; mengubah sessionStorage tidak memberi kuasa baharu
//   kerana semua semakan sebenar dibuat oleh pelayan berdasarkan token.

var _TP_LABEL = {admin:'Admin', pkk:'PKK', guru:'Guru'};

function _tpSebenar(){ return (_sesi && (_sesi.roleAsal || _sesi.role)) || ''; }
function _tpBolehTukar(){ return _tpSebenar()==='admin'; }
function _tpSedangPratonton(){ return !!(_sesi && _sesi.roleAsal && _sesi.roleAsal!==_sesi.role); }

// Butang dalam nav + jalur amaran pratonton. Dipanggil dari _mulakanSesi & selepas tukar.
function _tpSegarUI(){
  var wrap=document.getElementById('nav-user-wrap');
  var btn=document.getElementById('nav-peranan-btn');
  if(wrap && !btn){
    btn=document.createElement('button');
    btn.type='button'; btn.id='nav-peranan-btn'; btn.className='nav-peranan';
    btn.title='Tukar peranan paparan (Guru / PKK / Admin)';
    btn.setAttribute('aria-label','Tukar peranan paparan');
    btn.onclick=bukaTukarPeranan;
    btn.innerHTML='<span class="nt-i">🔄</span><span class="nt-t" id="nav-peranan-lbl"></span>';
    var keluar=wrap.querySelector('.nav-logout');
    wrap.insertBefore(btn, keluar||null);
  }
  if(btn){
    btn.style.display=_tpBolehTukar()?'':'none';
    var lb=document.getElementById('nav-peranan-lbl');
    if(lb) lb.textContent=' Lihat sebagai';
  }
  var bnr=document.getElementById('tp-banner');
  if(_tpSedangPratonton()){
    if(!bnr){
      bnr=document.createElement('div'); bnr.id='tp-banner'; bnr.setAttribute('role','status');
      document.body.insertBefore(bnr, document.body.firstChild);
    }
    var sek=_sesi.namaSekolah ? ' · '+esc(_sesi.namaSekolah)+(_sesi.kodSekolah?' ('+esc(_sesi.kodSekolah)+')':'') : '';
    bnr.innerHTML='<span>👁 Paparan sebagai <b>'+_TP_LABEL[_sesi.role]+'</b>'+sek+'</span>'
      +'<span class="tp-bnr-act"><button type="button" onclick="bukaTukarPeranan()">Tukar</button>'
      +'<button type="button" class="tp-bnr-kembali" onclick="tukarPeranan(\'admin\')">Kembali ke Admin</button></span>';
    document.body.classList.add('tp-pratonton');
  } else {
    if(bnr) bnr.remove();
    document.body.classList.remove('tp-pratonton');
  }
}

function _tpPastikanModal(){
  if(document.getElementById('mo-peranan')) return;
  var m=document.createElement('div'); m.className='mo'; m.id='mo-peranan';
  m.innerHTML='<div class="md md-s">'
    +'<div class="mh">🔄 LIHAT SEBAGAI</div>'
    +'<div style="font-size:.72rem;color:var(--g6);line-height:1.5;margin-bottom:.7rem;">Pratonton aplikasi seperti yang dilihat oleh peranan lain. Akaun anda kekal <b>Admin</b>; apa-apa yang disimpan semasa pratonton direkod atas nama anda.</div>'
    +'<div class="tp-pilihan" role="radiogroup" aria-label="Peranan">'
      +['guru','pkk','admin'].map(function(r){
        return '<button type="button" role="radio" class="tp-opt" data-r="'+r+'" onclick="_tpPilih(\''+r+'\')">'
          +'<span class="lg-role-tag lg-role-'+r+'" style="margin:0;">'+_TP_LABEL[r]+'</span>'
          +'<span class="tp-opt-d">'+(r==='guru'?'Penyertaan sekolah sendiri sahaja':r==='pkk'?'Daftar program & dashboard sekolah':'Akses penuh (peranan sebenar)')+'</span></button>';
      }).join('')
    +'</div>'
    +'<div class="fi" id="tp-sek-wrap" style="margin-top:.8rem;"><label for="tp-sek">Sekolah (untuk Guru / PKK)</label>'
      +'<select id="tp-sek" style="width:100%;"></select></div>'
    +'<div id="tp-err" style="color:var(--red);font-size:.72rem;min-height:1.1rem;margin-top:.4rem;"></div>'
    +'<div class="mt2 fx gu"><button type="button" class="btn bp" onclick="_tpSahkan()">TUKAR</button>'
    +'<button type="button" class="btn bs" onclick="closeMo(\'mo-peranan\')">BATAL</button></div>'
    +'</div>';
  document.body.appendChild(m);
}

var _tpPilihan='guru';
function _tpPilih(r){
  _tpPilihan=r;
  document.querySelectorAll('#mo-peranan .tp-opt').forEach(function(b){
    var on=b.getAttribute('data-r')===r; b.classList.toggle('on',on); b.setAttribute('aria-checked',on?'true':'false');
  });
  var w=document.getElementById('tp-sek-wrap'); if(w) w.style.display=(r==='admin')?'none':'';
  var e=document.getElementById('tp-err'); if(e) e.textContent='';
}

function bukaTukarPeranan(){
  if(!_tpBolehTukar()){ toast('Hanya admin boleh menukar peranan paparan.','er'); return; }
  _tpPastikanModal();
  var sel=document.getElementById('tp-sek');
  var senarai=(_SEKOLAH_STATIK||[]).slice().sort(function(a,b){ return String(a.nama).localeCompare(String(b.nama)); });
  var kini=_sesi.kodSekolah || _sesi.kodSekolahAsal || '';
  sel.innerHTML='<option value="">— Pilih sekolah —</option>'+senarai.map(function(s){
    return '<option value="'+esc(s.kod)+'"'+(s.kod===kini?' selected':'')+'>'+esc(s.nama)+' ('+esc(s.kod)+')</option>';
  }).join('');
  _tpPilih(_sesi.role==='admin' ? 'guru' : _sesi.role);
  openMo('mo-peranan');
}

function _tpSahkan(){
  var kod=(document.getElementById('tp-sek')||{}).value||'';
  if(_tpPilihan!=='admin' && !kod){ document.getElementById('tp-err').textContent='Sila pilih sekolah untuk paparan '+_TP_LABEL[_tpPilihan]+'.'; return; }
  closeMo('mo-peranan');
  tukarPeranan(_tpPilihan, kod);
}

// r: 'guru' | 'pkk' | 'admin'; kod: kod sekolah (wajib bagi guru/pkk)
function tukarPeranan(r, kod){
  if(!_tpBolehTukar() || !_TP_LABEL[r]) return;
  if(typeof _isPenyFormAktif==='function' && _isPenyFormAktif()){
    _tunjukDialogTinggal(function(){ _tpLaksana(r, kod); });
    return;
  }
  _tpLaksana(r, kod);
}

function _tpLaksana(r, kod){
  if(!_sesi.roleAsal){
    _sesi.roleAsal='admin';
    _sesi.kodSekolahAsal=_sesi.kodSekolah||'';
    _sesi.namaSekolahAsal=_sesi.namaSekolah||'';
  }
  if(r==='admin'){
    _sesi.role='admin';
    _sesi.kodSekolah=_sesi.kodSekolahAsal||'';
    _sesi.namaSekolah=_sesi.namaSekolahAsal||'';
    delete _sesi.roleAsal; delete _sesi.kodSekolahAsal; delete _sesi.namaSekolahAsal;
  } else {
    kod=String(kod||'').toUpperCase().trim();
    _sesi.role=r;
    _sesi.kodSekolah=kod;
    _sesi.namaSekolah=(typeof _getNamaSekolahByKod==='function' && _getNamaSekolahByKod(kod)) || kod;
  }
  try{ sessionStorage.setItem('upbm_sesi', JSON.stringify(_sesi)); }catch(e){}

  // Kosongkan auto-isi sekolah dari paparan sebelum ini supaya diisi semula ikut sekolah baharu
  ['daf-kod','daf-sek'].forEach(function(id){ var el=document.getElementById(id); if(el) el.value=''; });
  var selEl=document.getElementById('daf-sek-select'); if(selEl) selEl.value='';
  if(r!=='admin' && _selTahun==='SEMUA') _selTahun=new Date().getFullYear();

  _refreshNavUser();
  _applyRoleUI();
  _tpSegarUI();
  if(typeof cBust==='function') cBust();
  var defaultPg = r==='admin' ? 'akaun' : (r==='pkk' ? 'dashboard' : 'peserta');
  _doShowPage(defaultPg);
  toast(r==='admin' ? 'Kembali ke paparan Admin' : 'Kini melihat sebagai '+_TP_LABEL[r]+' — '+_sesi.namaSekolah, 'ok');
}
