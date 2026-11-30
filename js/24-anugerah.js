// == ANUGERAH (ADMIN SAHAJA) ====================================================
// Rubrik Emas/Perak/Gangsa (semua sekolah) + Tempat 1-5 (sekolah SR/SM, guru SR/SM).
// Pengiraan & kawalan akses di pelayan (RPC anugerah_keputusan / anugerah_config_simpan — menolak bukan admin).
// Halaman ini hanya memaparkan, membolehkan admin melaras rubrik, pratonton & eksport. Lihat RUBRIK_ANUGERAH.md.
var _ag = {data:null, tab:'kat', filt:'semua', q:'', memuat:false, skop:'TERAS', bidang:'SEMUA', rk:{jenis:'SR', view:'semua', q:'', sort:'kedudukan', arah:1}};
var AG_LALAI = {
  normalisasi_peratusan:0.9, kecuali_kod:['Y044'],
  kategori:{berat:{mata:30,placements:10,program:20,peserta:15,bidang:10,kemenjadian:5,kualiti:10},mod:'MUTLAK',
    ambang:{emas:75,perak:55,gangsa:35},peratus:{emas:15,perak:25,gangsa:30},
    syarat:{emas:{placements:3,program:8},perak:{placements:1,program:5},gangsa:{placements:0,program:3}},saguhati:{program:1}},
  top:{berat:{mata:55,placements:20,program:10,peserta:5,bidang:5,kemenjadian:5,kualiti:0},bilangan:5,skor_minimum:20},
  guru:{berat:{mata:50,placements:15,program:15,peserta:10,bidang:5,kualiti:5},bilangan:5,skor_minimum:20}
};
var AG_LABEL = {mata:'Mata pencapaian',placements:'Bil. tempat 1–5',program:'Bil. program disertai',peserta:'Bil. peserta',bidang:'Kepelbagaian bidang',kemenjadian:'Kadar kemenjadian',kualiti:'Kelengkapan data'};
var AG_TAB = [['kat','🏅 Emas · Perak · Gangsa'],['sek','🏫 Sekolah'],['guru','👩‍🏫 Guru'],['pes','🎓 Murid']];

function _agAdmin(){ return !!(typeof _sesi!=='undefined' && _sesi && _sesi.role==='admin'); }
function _agTahun(){ var t=(typeof _selTahun!=='undefined')?_selTahun:null; return (t && t!=='SEMUA' && Number(t))?Number(t):new Date().getFullYear(); }
function _agFmt(n,d){ n=Number(n); return isFinite(n)?n.toFixed(d==null?1:d):'—'; }
function _agPrefix(s,p){ return String(s||'').toUpperCase(); }

// -- Muat keputusan -------------------------------------------------------------
async function loadAnugerah(pratonton){
  if(!_agAdmin()) return;
  var host=document.getElementById('ag-hasil'); if(!host) return;
  _ag.memuat=true;
  host.innerHTML=ldInline('Mengira keputusan anugerah...');
  try{
    var cfg = pratonton ? _agBacaForm() : {};
    cfg.skop = _ag.skop;
    cfg.bidang = _ag.bidang;
    var r = await run('anugerahGS',{tahun:_agTahun(), config:cfg});
    _ag.data = r.data;
    if(!pratonton || !document.getElementById('ag-rubrik').innerHTML) _agRenderRubrik(r.data.config);
    _agRenderSemua();
    if(pratonton) toast('Pratonton dikira dengan rubrik pada borang (belum disimpan).','in');
  }catch(e){
    host.innerHTML='<div class="iwarn" style="font-size:.78rem;">⚠ '+esc(e.message)+'</div>';
  }finally{ _ag.memuat=false; }
}

// -- Borang rubrik ------------------------------------------------------------------
function _agInp(id,val,min,max,step,w){ return '<input type="number" id="'+id+'" value="'+esc(val)+'" min="'+min+'" max="'+max+'" step="'+(step||1)+'" style="width:'+(w||'70px')+';text-align:center;" oninput="_agKemasJumlah()">'; }
function _agBaris(bah,cfg,kunci){
  var b=cfg[bah].berat, h='';
  kunci.forEach(function(k){ h+='<div style="display:flex;align-items:center;justify-content:space-between;gap:.5rem;padding:.2rem 0;"><label for="ag-w-'+bah+'-'+k+'" style="margin:0;flex:1;">'+AG_LABEL[k]+'</label>'+_agInp('ag-w-'+bah+'-'+k,b[k]==null?0:b[k],0,100)+'</div>'; });
  return h+'<div id="ag-jml-'+bah+'" style="text-align:right;font-size:.74rem;font-weight:800;margin-top:.3rem;"></div>';
}
function _agRenderRubrik(c){
  var k=c.kategori, K7=['mata','placements','program','peserta','bidang','kemenjadian','kualiti'], G6=['mata','placements','program','peserta','bidang','kualiti'];
  var h='<details class="card mb2" id="ag-det"><summary style="cursor:pointer;font-weight:800;font-size:.8rem;">⚙ RUBRIK PEMARKAHAN <span style="font-weight:600;color:var(--g6);">(boleh dilaras — pratonton dahulu sebelum simpan)</span></summary>'
   +'<div class="ag-grid" style="margin-top:.8rem;">'
   // Kategori
   +'<div class="ag-box"><div class="ag-h">🏅 Emas · Perak · Gangsa <span class="ag-kd">(kedudukan Sekolah/Guru/Murid mengikut enjin ranking tanpa berat)</span></div>'+_agBaris('kategori',c,K7)
   +'<div style="margin-top:.5rem;"><label for="ag-mod" style="margin:0;">Kaedah kategori</label>'
   +'<select id="ag-mod" onchange="_agKemasMod()"><option value="MUTLAK"'+(k.mod==='MUTLAK'?' selected':'')+'>MUTLAK — ikut ambang skor</option><option value="PERCENTILE"'+(k.mod==='PERCENTILE'?' selected':'')+'>PERCENTILE — ikut peratus sekolah</option></select></div>'
   +'<div id="ag-ambang" style="margin-top:.4rem;">'
   +_agPasang('Emas ≥ skor','ag-amb-emas',k.ambang.emas)+_agPasang('Perak ≥ skor','ag-amb-perak',k.ambang.perak)+_agPasang('Gangsa ≥ skor','ag-amb-gangsa',k.ambang.gangsa)+'</div>'
   +'<div id="ag-peratus" style="margin-top:.4rem;display:none;">'
   +_agPasang('Emas (% teratas)','ag-pct-emas',k.peratus.emas)+_agPasang('Perak (% seterusnya)','ag-pct-perak',k.peratus.perak)+_agPasang('Gangsa (% seterusnya)','ag-pct-gangsa',k.peratus.gangsa)+'</div>'
   +'<div class="ag-h2">Saguhati (bagi yang tidak mencapai Gangsa)</div>'
   +_agPasang('Min. program disertai (0 = semua sekolah)','ag-sg-prog',(k.saguhati&&k.saguhati.program!=null)?k.saguhati.program:1,0,999)
   +'<div class="ag-h2">Syarat minimum (turun satu tahap jika tidak dipenuhi)</div>'
   +['emas','perak','gangsa'].map(function(t){ return '<div style="display:flex;align-items:center;gap:.4rem;font-size:.72rem;padding:.15rem 0;"><b style="width:52px;text-transform:uppercase;">'+t+'</b> tempat ≥ '+_agInp('ag-sy-'+t+'-plc',k.syarat[t].placements,0,99,1,'52px')+' program ≥ '+_agInp('ag-sy-'+t+'-prog',k.syarat[t].program,0,999,1,'52px')+'</div>'; }).join('')
   +'</div>'
   +'</div>'
   +'<div style="margin-top:.7rem;font-size:.7rem;color:var(--g6);line-height:1.5;">Normalisasi kategori: setiap ukuran dibandingkan dengan persentil ke-'+_agInp('ag-norm',Math.round((c.normalisasi_peratusan||0.9)*100),50,100,1,'56px')+' kohort (dihadkan 100%). Mata menggunakan <b>JADUAL 6 markah rasmi</b> (markah kosong dilengkapkan automatik daripada jadual itu).</div>'
   +'<div style="margin-top:.5rem;font-size:.7rem;color:var(--g6);"><label for="ag-kecuali" style="margin:0;">Kod dikecualikan daripada penilaian (bukan sekolah, pisah dengan koma)</label> <input type="text" id="ag-kecuali" value="'+esc((c.kecuali_kod||[]).join(', '))+'" style="width:100%;max-width:260px;"></div>'
   +'<div style="display:flex;gap:.5rem;flex-wrap:wrap;margin-top:.8rem;">'
   +'<button type="button" class="btn bp" id="ag-btn-pra" onclick="agPratonton()">▶ PRATONTON</button>'
   +'<button type="button" class="btn bs" id="ag-btn-simpan" onclick="agSimpan()">💾 SIMPAN RUBRIK</button>'
   +'<button type="button" class="btn bs" onclick="agLalai()">↺ NILAI LALAI</button>'
   +'<button type="button" class="btn bs" onclick="agMuatTersimpan()">⟲ RUBRIK TERSIMPAN</button></div></details>';
  document.getElementById('ag-rubrik').innerHTML=h;
  _agKemasJumlah(); _agKemasMod();
}
function _agPasang(lbl,id,val,min,max){ return '<div style="display:flex;align-items:center;justify-content:space-between;gap:.5rem;padding:.15rem 0;font-size:.72rem;"><label for="'+id+'" style="margin:0;flex:1;">'+lbl+'</label>'+_agInp(id,val==null?0:val,min==null?0:min,max==null?100:max,1,'62px')+'</div>'; }
function _agKemasMod(){
  var m=document.getElementById('ag-mod'); if(!m) return;
  document.getElementById('ag-ambang').style.display=(m.value==='MUTLAK')?'block':'none';
  document.getElementById('ag-peratus').style.display=(m.value==='PERCENTILE')?'block':'none';
}
function _agKemasJumlah(){
  ['kategori'].forEach(function(b){
    var j=0; Array.prototype.forEach.call(document.querySelectorAll('[id^="ag-w-'+b+'-"]'),function(i){ j+=Number(i.value)||0; });
    var e=document.getElementById('ag-jml-'+b); if(!e) return;
    e.textContent='Jumlah: '+j+' / 100'+(j===100?' ✓':' ✗'); e.style.color=(j===100)?'#1e8449':'var(--red)';
  });
}
function _agN(id,def){ var e=document.getElementById(id); var v=e?Number(e.value):NaN; return isFinite(v)?v:def; }
function _agBacaForm(){
  function berat(b,keys){ var o={}; keys.forEach(function(k){ o[k]=_agN('ag-w-'+b+'-'+k,0); }); return o; }
  var K7=['mata','placements','program','peserta','bidang','kemenjadian','kualiti'], G6=['mata','placements','program','peserta','bidang','kualiti'];
  function sy(t){ return {placements:_agN('ag-sy-'+t+'-plc',0),program:_agN('ag-sy-'+t+'-prog',0)}; }
  return {
    normalisasi_peratusan: Math.min(1,Math.max(0.5,_agN('ag-norm',90)/100)),
    kecuali_kod: String((document.getElementById('ag-kecuali')||{}).value||'').split(',').map(function(x){return x.trim().toUpperCase();}).filter(Boolean),
    kategori:{berat:berat('kategori',K7), mod:(document.getElementById('ag-mod')||{}).value||'MUTLAK',
      ambang:{emas:_agN('ag-amb-emas',75),perak:_agN('ag-amb-perak',55),gangsa:_agN('ag-amb-gangsa',35)},
      peratus:{emas:_agN('ag-pct-emas',15),perak:_agN('ag-pct-perak',25),gangsa:_agN('ag-pct-gangsa',30)},
      syarat:{emas:sy('emas'),perak:sy('perak'),gangsa:sy('gangsa')},saguhati:{program:_agN('ag-sg-prog',1)}},
    top:{bilangan:_agN('ag-top-bil',((_ag.data&&_ag.data.config&&_ag.data.config.top)||AG_LALAI.top).bilangan||5)},
    guru:{bilangan:_agN('ag-guru-bil',((_ag.data&&_ag.data.config&&_ag.data.config.guru)||AG_LALAI.guru).bilangan||5)}
  };
}
function _agSahJumlah(){
  var ok=true;
  ['kategori'].forEach(function(b){ var j=0; Array.prototype.forEach.call(document.querySelectorAll('[id^="ag-w-'+b+'-"]'),function(i){ j+=Number(i.value)||0; }); if(j!==100) ok=false; });
  if(!ok) toast('Jumlah berat bagi setiap bahagian mesti tepat 100.','er');
  return ok;
}
async function agPratonton(){ if(!_agSahJumlah()) return; btnBusy('ag-btn-pra',true,'Mengira...'); try{ await loadAnugerah(true); } finally{ btnBusy('ag-btn-pra',false); } }
async function agSimpan(){
  if(!_agSahJumlah()) return;
  askConfirm('💾 SIMPAN RUBRIK','Rubrik ini akan menjadi lalai untuk semua pengiraan anugerah. Teruskan?',async function(){
    btnBusy('ag-btn-simpan',true,'Menyimpan...');
    try{ await run('anugerahSimpanGS',{config:_agBacaForm()}); toast('Rubrik disimpan.','ok'); await loadAnugerah(false); }
    catch(e){ toast('Gagal menyimpan: '+e.message,'er'); }
    finally{ btnBusy('ag-btn-simpan',false); }
  });
}
function agLalai(){ _agRenderRubrik(JSON.parse(JSON.stringify(AG_LALAI))); toast('Nilai lalai dimuatkan ke borang (tekan PRATONTON / SIMPAN).','in'); }
function agMuatTersimpan(){ document.getElementById('ag-rubrik').innerHTML=''; loadAnugerah(false); }

// -- Paparan keputusan ------------------------------------------------------------------
function _agBadge(k){
  var m={EMAS:['🥇 EMAS','#7a5b00','#fff0b8'],PERAK:['🥈 PERAK','#4a5560','#e4e8ec'],GANGSA:['🥉 GANGSA','#7a3b12','#f6dfcc'],SAGUHATI:['🎖 SAGUHATI','#0e6655','#d1f2eb'],TIADA:['—','#6c757d','#f1f3f5']}[k]||['—','#6c757d','#f1f3f5'];
  return '<span style="display:inline-block;padding:.1rem .55rem;border-radius:20px;font-size:.68rem;font-weight:800;background:'+m[2]+';color:'+m[1]+';">'+m[0]+'</span>';
}
function _agMedal(n){ return n===1?'🥇':n===2?'🥈':n===3?'🥉':String(n); }
function _agRenderSemua(){
  var d=_ag.data; if(!d) return;
  var r=d.ringkasan, h='';
  h+='<div class="ag-cards">'
    +[['EMAS',r.emas],['PERAK',r.perak],['GANGSA',r.gangsa],['SAGUHATI',r.saguhati||0],['TIADA',r.tiada]].map(function(x){ return '<div class="ag-card">'+_agBadge(x[0])+'<div class="ag-num">'+x[1]+'</div><div class="ag-sub">sekolah</div></div>'; }).join('')
    +'<div class="ag-card"><div class="ag-sub">Jumlah sekolah dinilai</div><div class="ag-num">'+r.jumlah_sekolah+'</div><div class="ag-sub">'+r.tiada_penyertaan+' tiada penyertaan</div></div></div>';
  h+=_agNota(d);
  h+='<div class="ag-tabs" role="tablist">'+AG_TAB.map(function(t){ return '<button type="button" role="tab" aria-selected="'+(_ag.tab===t[0])+'" class="ag-tab'+(_ag.tab===t[0]?' on':'')+'" onclick="agTab(\''+t[0]+'\')">'+t[1]+'</button>'; }).join('')+'</div>';
  h+='<div id="ag-isi"></div>';
  h+='<div style="display:flex;gap:.5rem;flex-wrap:wrap;margin-top:.9rem;"><button type="button" class="btn bp" onclick="agEksport()">⬇ EKSPORT EXCEL</button>'
    +'<span style="font-size:.68rem;color:var(--g6);align-self:center;">Tahun '+d.tahun+' — keputusan ialah cadangan berasaskan data; semak Nota Data sebelum diumumkan.</span></div>';
  document.getElementById('ag-hasil').innerHTML=h;
  _agRenderIsi();
}
function _agNota(d){
  var a=d.amaran, r=d.ringkasan, n=[];
  n.push('<b>'+a.baris_pencapaian+'</b> baris pencapaian dikira sebagai unit unik: keputusan berkumpulan dikira <b>sekali</b> (bukan setiap peserta).');
  if(a.baris_keseluruhan_dikecualikan>0) n.push(a.baris_keseluruhan_dikecualikan+' baris kategori KESELURUHAN dikecualikan (agregat, markah tiada).');
  if(a.unit_markah_dianggar>0) n.push('<b>'+a.unit_markah_dianggar+'</b> keputusan tiada markah tersimpan — mata diambil daripada <b>JADUAL 6 rasmi</b>.');
  if(a.pencapaian_guru_berganda>0) n.push(a.pencapaian_guru_berganda+' baris pencapaian mempunyai lebih seorang guru — setiap guru dikreditkan penuh.');
  if(a.pencapaian_tanpa_guru>0) n.push(a.pencapaian_tanpa_guru+' baris pencapaian <b>tiada nama guru</b> — tidak dikira untuk guru.');
  if(a.guru_tanpa_kp>0) n.push(a.guru_tanpa_kp+' guru tiada No. KP sah — dikenal pasti melalui nama sahaja.');
  if(a.baris_penyertaan_tanpa_peserta>0) n.push(a.baris_penyertaan_tanpa_peserta+' baris penyertaan hanya guru (tiada peserta) — tidak dikira sebagai peserta.');
  n.push('Markah mengikut <b>JADUAL 6 rasmi</b>; markah kosong (selain KESELURUHAN) dilengkapkan automatik.');
  if(r.tidak_konsisten>0) n.push('<b>'+r.tidak_konsisten+'</b> sekolah ada pencapaian tetapi tiada rekod penyertaan — semak data.');
  return '<details class="card mb2" style="font-size:.72rem;"><summary style="cursor:pointer;font-weight:800;">🧾 NOTA DATA (${n} perkara)</summary><ul style="margin:.5rem 0 0 1.1rem;line-height:1.6;">'.replace('${n}',n.length)+n.map(function(x){return '<li>'+x+'</li>';}).join('')+'</ul></details>';
}
function agKatSort(k){ var o=_ag.sortKat||{k:'skor_kat',a:-1}; _ag.sortKat=(o.k===k)?{k:k,a:-o.a}:{k:k,a:(k==='nama'||k==='jenis')?1:-1}; _agRenderIsi(); }
function agTab(t){ _ag.tab=t; Array.prototype.forEach.call(document.querySelectorAll('.ag-tab'),function(b){ var on=b.getAttribute('onclick').indexOf("'"+t+"'")>=0; b.classList.toggle('on',on); b.setAttribute('aria-selected',on); }); _agRenderIsi(); }
function agFilt(f){ _ag.filt=f; _agRenderIsi(); }
function agCari(q){ _ag.q=String(q||'').toLowerCase(); _agRenderIsi(true); }

function _agRenderIsi(kekalCari){
  var d=_ag.data, host=document.getElementById('ag-isi'); if(!d||!host) return;
  var c=d.config, t=_ag.tab, h='';
  if(t==='kat'){
    var f=_ag.filt, q=_ag.q;
    var rows=d.sekolah.filter(function(s){ return (f==='semua'||s.kategori===f.toUpperCase()) && (!q||String(s.nama).toLowerCase().indexOf(q)>=0||String(s.kod).toLowerCase().indexOf(q)>=0); });
    h+='<div style="display:flex;gap:.4rem;flex-wrap:wrap;align-items:center;margin-bottom:.6rem;">'
      +['semua','emas','perak','gangsa','saguhati','tiada'].map(function(x){ return '<button type="button" class="btn bsm '+(_ag.filt===x?'bp':'bs')+'" onclick="agFilt(\''+x+'\')">'+x.toUpperCase()+'</button>'; }).join('')
      +'<input type="search" id="ag-cari" placeholder="Cari sekolah..." value="'+esc(_ag.q)+'" oninput="agCari(this.value)" style="flex:1;min-width:140px;" aria-label="Cari sekolah"></div>';
    var ks=_ag.sortKat||{k:'skor_kat',a:-1};
    rows=rows.slice().sort(function(x,y){ var vx=x[ks.k],vy=y[ks.k]; return (typeof vx==='string'?String(vx).localeCompare(vy):(Number(vx)-Number(vy)))*ks.a || (x.kedudukan_kat-y.kedudukan_kat); });
    function th(k,l,rs,hm){ var on=ks.k===k; return '<th'+(rs?' rowspan="2"':'')+' class="c'+(hm?' hm':'')+'"><button type="button" class="ag-sort'+(on?' on':'')+'" onclick="agKatSort(\''+k+'\')">'+l+(on?(ks.a>0?' ▲':' ▼'):'')+'</button></th>'; }
    h=_agBarSkop()+h;
    h+='<div class="ag-scroll"><table class="ag-tbl ag-rk"><caption>'+rows.length+' sekolah · kaedah '+esc(c.kategori.mod)+' · skor 0–100 (SR dan SM dibandingkan dalam kohort masing-masing) · '+(_ag.skop==='TERAS'?'aktiviti teras':'teras + luar')+(_ag.bidang!=='SEMUA'?' · bidang '+esc(_ag.bidang):'')+'</caption>'
      +'<thead><tr><th rowspan="2" class="c">#</th>'+th('nama','Sekolah',1)+th('jenis','Jenis',1)+th('skor_kat','Skor',1)+'<th rowspan="2" class="c">Kategori</th>'
      +'<th colspan="3" class="grp">PENCAPAIAN</th><th colspan="3" class="grp">PENYERTAAN</th></tr>'
      +'<tr>'+th('mata','Mata')+th('t1','Tempat 1',0,1)+th('placements','Tempat dimenangi')+th('prog','Program')+th('peserta','Peserta',0,1)+th('bidang','Bidang',0,1)+'</tr></thead><tbody>';
    rows.forEach(function(s){
      h+='<tr><td class="c">'+s.kedudukan_kat+'</td><td><button type="button" class="ag-nm" onclick="agButiranKunci(\'sek\',\''+encodeURIComponent(_rkU(s.nama))+'\')">'+esc(s.nama)+'</button> <span class="ag-kd">'+esc(s.kod)+'</span>'
        +(s.turun?' <span title="Diturunkan kerana syarat minimum tidak dipenuhi (asal: '+esc(s.kategori_asal)+')" class="ag-amaran">⬇ dari '+esc(s.kategori_asal)+'</span>':'')
        +(s.tidak_konsisten?' <span title="Ada pencapaian tetapi tiada rekod penyertaan" class="ag-amaran">⚠ semak data</span>':'')+'</td>'
        +'<td class="c">'+s.jenis+'</td><td class="c"><b>'+_agFmt(s.skor_kat)+'</b></td><td class="c">'+_agBadge(s.kategori)+'</td><td class="c">'+_agFmt(s.mata,0)+(s.mata_dianggar>0?'<span title="'+s.mata_dianggar+' keputusan markah dianggar" class="ag-amaran">*</span>':'')+'</td><td class="c hm">'+s.t1+'</td><td class="c">'+s.placements+'</td><td class="c">'+s.prog+'</td><td class="c hm">'+s.peserta+'</td><td class="c hm">'+s.bidang+'</td></tr>';
    });
    host.innerHTML=h+'</tbody></table></div>';
    if(kekalCari){ var ci=document.getElementById('ag-cari'); if(ci){ ci.focus(); ci.setSelectionRange(ci.value.length,ci.value.length); } }
    return;
  }
  host.innerHTML='<div class="ld"><div class="sp"></div>Mengira kedudukan...</div>';
  agRkRender(t);
}

// -- Eksport Excel -------------------------------------------------------------------------
function agEksport(){
  var d=_ag.data; if(!d){ toast('Tiada data untuk dieksport.','er'); return; }
  if(typeof XLSX==='undefined'){ toast('Pustaka Excel tidak dimuatkan. Semak sambungan internet.','er'); return; }
  var c=d.config, wb=XLSX.utils.book_new();
  var rub=[['ANUGERAH UPBM SUBIS — TAHUN '+d.tahun],[],['Bahagian','Ukuran','Berat (%)']];
  ['kategori','top','guru'].forEach(function(b){ Object.keys(c[b].berat).forEach(function(k){ rub.push([b==='kategori'?'Emas/Perak/Gangsa':b==='top'?'Tempat 1-5 Sekolah':'Tempat 1-5 Guru',AG_LABEL[k]||k,c[b].berat[k]]); }); });
  rub.push([],['Kaedah kategori',c.kategori.mod],['Ambang (Emas/Perak/Gangsa)',c.kategori.ambang.emas+' / '+c.kategori.ambang.perak+' / '+c.kategori.ambang.gangsa],
    ['Syarat Emas (tempat >= / program >=)',c.kategori.syarat.emas.placements+' / '+c.kategori.syarat.emas.program],['Syarat Perak',c.kategori.syarat.perak.placements+' / '+c.kategori.syarat.perak.program],['Syarat Gangsa',c.kategori.syarat.gangsa.placements+' / '+c.kategori.syarat.gangsa.program],
    ['Saguhati: min. program',(c.kategori.saguhati?c.kategori.saguhati.program:1)],['Skor minimum sekolah / guru',c.top.skor_minimum+' / '+c.guru.skor_minimum],['Kod dikecualikan',(c.kecuali_kod||[]).join(', ')]);
  XLSX.utils.book_append_sheet(wb,XLSX.utils.aoa_to_sheet(rub),'Rubrik');
  var kat=[['#','Kod','Sekolah','Jenis','Skor','Kategori','Kategori asal','Mata','Tempat 1','Tempat 1-5','Program','Peserta','Bidang','Kelengkapan data %']];
  d.sekolah.forEach(function(s){ kat.push([s.kedudukan_kat,s.kod,s.nama,s.jenis,s.skor_kat,s.kategori,s.kategori_asal,s.mata,s.t1,s.placements,s.prog,s.peserta,s.bidang,Math.round((s.kualiti||0)*100)]); });
  XLSX.utils.book_append_sheet(wb,XLSX.utils.aoa_to_sheet(kat),'Emas-Perak-Gangsa');
  var sh=function(D,ent,jenis){ var o=[['Kedudukan',RK_ENT[ent]].concat(ent==='sek'?['Kod']:['Sekolah'],['Pencapaian','Pelibatan dikira','Jumlah skor','Pelibatan semua program','Tempat 1','Tempat dimenangi','Program disertai'])]; rkSusun(D[ent],'semua',jenis).forEach(function(x){ o.push([x.hasPenc?x.kedudukan:'-',x.nama,ent==='sek'?x.kod:x.sekolah,x.penc,x.pelPenc,x.skor,x.pelAll,x.t1,x.nPenc,x.nProg]); }); return o; };
  _agRkData().then(function(D){
    ['sek','guru','pes'].forEach(function(e){ ['SR','SM'].forEach(function(j){ XLSX.utils.book_append_sheet(wb,XLSX.utils.aoa_to_sheet(sh(D,e,j)),(RK_ENT[e]+' '+j).slice(0,31)); }); });
    XLSX.writeFile(wb,'Anugerah_UPBM_Subis_'+d.tahun+'_'+(_ag.skop==='TERAS'?'teras':'keseluruhan')+(_ag.bidang!=='SEMUA'?'_'+_ag.bidang.toLowerCase():'')+'.xlsx');
  }).catch(function(e){ toast('Gagal eksport: '+e.message,'er'); });
}
