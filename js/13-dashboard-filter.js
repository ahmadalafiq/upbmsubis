// == DASHBOARD BIDANG FILTER ==================================
var _dashBidang = 'semua'; // 'semua' | 'sukan' | 'koku'
var BIDANG_SUKAN = ['SUKAN'];
var BIDANG_KOKU  = ['SENI','BAHASA','STEM','PBB'];

function setDashBidang(mode){
  _dashBidang = mode;
  // Update button styles
  ['semua','sukan','koku'].forEach(function(m){
    var btn = document.getElementById('dbf-'+m);
    if(!btn) return;
    btn.className = (m===mode) ? 'btn bs bsm' : 'btn bw bsm';
    if(m===mode) btn.style.fontWeight='800'; else btn.style.fontWeight='';
  });
  rebuildDash();
}

function filterByBidang(arr, field){
  // arr = programs array; field = 'Bidang'
  if(_dashBidang==='semua') return arr;
  var bidangSel = document.getElementById('df-bidang');
  var bVal = bidangSel ? bidangSel.value.toUpperCase() : '';
  if(_dashBidang==='sukan') return arr.filter(function(p){return (p[field]||'').toUpperCase()==='SUKAN';});
  if(_dashBidang==='koku')  return arr.filter(function(p){return BIDANG_KOKU_LIST.indexOf((p[field]||'').toUpperCase())>=0;});
  // specific: filter by exact bidang value from select
  if(bVal) return arr.filter(function(p){return (p[field]||'').toUpperCase()===bVal;});
  return arr;
}

function rebuildDash(){
  // Apply all active filters
  var pg  = _dfFilterProgs(_aPg);
  var py  = _dfFilterPny(_aP, _aPg);
  var pc  = _dfFilterPnc(_aPnc, _aPg);

  // Stats
  var uSekProg={}, uPes={};
  py.forEach(function(p){
    uSekProg[(p['Program ID']||'')+'|'+(p['Nama Sekolah']||'')]=1;
    var pk=p['No KP Peserta']||p['Nama Peserta'];if(pk&&p['Nama Peserta'])uPes[pk]=1;
  });
  animateCounter(document.getElementById('st-pg'), pg.length);
  animateCounter(document.getElementById('st-ak'), pg.filter(function(p){return p['Status']==='AKTIF';}).length);
  animateCounter(document.getElementById('st-py'), Object.keys(uSekProg).length);
  animateCounter(document.getElementById('st-ps'), Object.keys(uPes).length);

  // Rankings — enjin berkongsi (js/29-ranking.js); panel #rk-panel dikira atas data bertapis
  if(typeof rkpSet==='function') rkpSet({pc:pc,py:py,pg:pg});
  buildPanelLuar();
  buildPenc(pc, 3);

  // Original charts
  buildBar('ch-prog', uniByProg(py), '#c0392b');
  buildBar('ch-sek',  uniSek(py),    '#922b21');

  // New charts
  buildChartBidang(py, pg);
  buildChartDonut(pg);
  buildChartTrend(py, pg);
  buildChartJantina(py, pg);

  // Program table with status badge
  buildProgTable(pg, py);

  // Dropdown filter for data table
  var sel = document.getElementById('filt-pg');
  if(sel){
    sel.innerHTML = '<option value="">SEMUA PROGRAM</option>';
    pg.forEach(function(p){
      var o = document.createElement('option');
      o.value = p['Nama Program']; o.textContent = p['Nama Program'];
      sel.appendChild(o);
    });
  }
  renderTable(py);

  // Update sekolah filter dropdown with current data
  _updateSekolahFilter(py);

  // Widget sekolah belum ada rekod
  buildSekTiadaRekod(py, pg);
  if(typeof _addFsButtonsToStatKad==='function') _addFsButtonsToStatKad();
}

// == WIDGET: SEKOLAH BELUM ADA REKOD =================================
function buildSekTiadaRekod(py, pg){
  var wrap = document.getElementById('sek-tiada-wrap');
  var badge = document.getElementById('sek-tiada-badge');
  if(!wrap) return;

  // Kumpul sekolah yang ADA rekod — dari penyertaan (peserta) atau sebagai pengelola program
  var adaRekod = {};
  // 1. Sekolah yang ada rekod penyertaan (peserta/guru)
  (py||[]).forEach(function(r){
    var kod = String(r['Kod Sekolah']||'').toUpperCase().trim();
    if(kod) adaRekod[kod] = true;
  });
  // 2. Sekolah yang menjadi pengelola program
  (pg||[]).forEach(function(p){
    var kod = String(p['Kod Pengelola']||'').toUpperCase().trim();
    if(kod) adaRekod[kod] = true;
  });

  // Senarai semua sekolah statik yang TIADA rekod
  var tiada = _SEKOLAH_STATIK.filter(function(s){
    return !adaRekod[s.kod.toUpperCase()];
  });

  // Kemaskini badge
  if(badge){
    if(tiada.length){ badge.textContent=tiada.length; badge.style.display='inline'; }
    else { badge.style.display='none'; }
  }

  if(!tiada.length){
    wrap.innerHTML='<div style="text-align:center;padding:1.2rem;font-size:.78rem;color:var(--g6);">✅ Semua sekolah telah mempunyai rekod dalam sistem.</div>';
    return;
  }

  // Kumpulkan mengikut jenis sekolah
  var grpSK=[], grpSJK=[], grpSMK=[];
  tiada.forEach(function(s){
    var k=s.kod.charAt(1);
    if(k==='E') grpSMK.push(s);
    else if(s.nama.indexOf('SJK')===0) grpSJK.push(s);
    else grpSK.push(s);
  });

  function mkGrpHtml(label, icon, list, color){
    if(!list.length) return '';
    return '<div style="margin-bottom:.75rem;">'
      +'<div style="font-size:.63rem;font-weight:800;color:'+color+';text-transform:uppercase;letter-spacing:.5px;margin-bottom:.4rem;display:flex;align-items:center;gap:.35rem;">'+icon+' '+label+' <span style="background:'+color+';color:#fff;border-radius:20px;padding:.05rem .4rem;font-size:.55rem;">'+list.length+'</span></div>'
      +'<div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:.35rem;">'
      +list.map(function(s){
        return '<div style="background:#fff;border:1.5px solid var(--g2);border-radius:8px;padding:.45rem .65rem;display:flex;flex-direction:column;gap:.1rem;">'
          +'<div style="font-size:.72rem;font-weight:700;color:var(--g8);">'+s.nama+'</div>'
          +'<div style="font-size:.6rem;color:var(--g6);font-weight:600;">'+s.kod+'</div>'
          +'</div>';
      }).join('')
      +'</div></div>';
  }

  var totalLabel = '<div style="font-size:.72rem;color:var(--g6);margin-bottom:.75rem;padding:.5rem .7rem;background:var(--rp);border-radius:8px;border:1px solid rgba(192,57,43,.15);">'
    +'⚠️ <strong>'+tiada.length+' sekolah</strong> daripada '+_SEKOLAH_STATIK.length+' belum mempunyai sebarang rekod penyertaan atau program dalam sistem.'
    +'</div>';

  wrap.innerHTML = totalLabel
    + mkGrpHtml('Sekolah Kebangsaan', '🏫', grpSK, '#2980b9')
    + mkGrpHtml('Sekolah Jenis Kebangsaan (Cina)', '🏫', grpSJK, '#8e44ad')
    + mkGrpHtml('Sekolah Menengah', '🏫', grpSMK, '#27ae60');
}

