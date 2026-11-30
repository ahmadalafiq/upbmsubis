// == ANUGERAH: tab Sekolah / Guru / Murid (enjin ranking bersama), skop aktiviti, butiran bukti ====
// Menggunakan rkKiraSemua()/rkSusun() (js/29-ranking.js) — keputusan SAMA dengan Dashboard.
var _agRkC = {sig:'', data:null};
function _agRkData(){
  var sig=_ag.skop+'|'+(typeof _aP!=='undefined'?_aP.length:0)+'|'+(typeof _aPnc!=='undefined'?_aPnc.length:0)+'|'+(typeof _aPg!=='undefined'?_aPg.length:0);
  if(_agRkC.sig!==sig||!_agRkC.data){ _agRkC.data=rkKiraSemua(_ag.skop); _agRkC.sig=sig; }
  return _agRkC.data;
}
function _agSkopSql(){ return _ag.skop==='TERAS'?'TERAS':'KESELURUHAN'; }
function agSkop(v){ if(v===_ag.skop) return; _ag.skop=v; _ag.rk.n=50; _ag.rk.cari=null; loadAnugerah(false); }
function _agBarSkop(){
  var c=function(v,t){ return '<button type="button" class="rkp-chip'+(_ag.skop===v?' on':'')+'" aria-pressed="'+(_ag.skop===v)+'" onclick="agSkop(\''+v+'\')">'+t+'</button>'; };
  return '<div class="ag-skop"><b>Skop aktiviti:</b> '+c('TERAS','Teras sahaja')+c('SEMUA','Keseluruhan (teras + luar)')+'<span class="ag-skop-n">Teras = tanpa aktiviti luar. Keseluruhan = teras + aktiviti luar (kredit pelibatan luar mengikut polisi markah).</span></div>';
}
var AG_RK_ENT={sek:{t:'Sekolah',ico:'🏫'},guru:{t:'Guru',ico:'👨‍🏫'},pes:{t:'Murid',ico:'🧑‍🎓'}};
function agRkSet(k,v){ _ag.rk[k]=v; if(k!=='n') _ag.rk.n=50; _agRenderIsi(); }
function agRkSort(k){ var s=_ag.rk.sort; _ag.rk.sort=(s&&s.k===k)?{k:k,d:-s.d}:{k:k,d:(k==='nama'||k==='sekolah')?1:-1}; _agRenderIsi(); }
function _agNl(s){ return String(s||'').split('|').map(function(x){return x.trim();}).filter(Boolean).map(esc).join('<br>')||'—'; }
function _agSortTh(k,txt,tip,kelas){ var s=_ag.rk.sort, on=s&&s.k===k; return '<th class="'+(kelas||'')+(on?' sorted':'')+'" title="'+esc(tip||'')+'" tabindex="0" role="columnheader" aria-sort="'+(on?(s.d>0?'ascending':'descending'):'none')+'" onclick="agRkSort(\''+k+'\')" onkeydown="if(event.key===\'Enter\')agRkSort(\''+k+'\')">'+txt+(on?(s.d>0?' ▲':' ▼'):'')+'</th>'; }
function agRkRender(ent){
  var host=document.getElementById('ag-isi'); if(!host) return;
  var D=_agRkData(), rk=_ag.rk, all=D.rows[ent];
  var lst=rkSusun(all,rk.view,rk.jenis), n=lst.length;
  // Tempat 1-5 mengikut kohort SR / SM (paparan keseluruhan / ada pencapaian sahaja)
  var tempat={}; if(rk.view==='all'||rk.view==='ada'){ ['SR','SM'].forEach(function(j){ rkSusun(all,rk.view,j).filter(function(r){return r.ada;}).forEach(function(r){ if(r.pangkat<=5) tempat[r.key]={n:r.pangkat,j:j}; }); }); }
  var tampil=lst.slice();
  if(rk.sort){ var k=rk.sort.k, d=rk.sort.d; tampil.sort(function(a,b){ var x=a[k], y=b[k]; if(typeof x==='string'||typeof y==='string') return d*String(x||'').localeCompare(String(y||'')); return d*((x||0)-(y||0)) || (a.pangkat-b.pangkat); }); }
  var chip=function(g,v,t,on){ return '<button type="button" class="rkp-chip'+(on?' on':'')+'" aria-pressed="'+on+'" onclick="agRkSet(\''+g+'\',\''+v+'\')">'+t+'</button>'; };
  var h='<div class="rkp-bar"><div class="rkp-grp">'+['all','ada','belum','pel'].map(function(v){return chip('view',v,RK_VIEW[v],rk.view===v);}).join('')+'</div><div class="rkp-grp">'+['SEMUA','SR','SM'].map(function(j){return chip('jenis',j,j==='SEMUA'?'Semua sekolah':j,rk.jenis===j);}).join('')+'</div></div>'
   +'<div class="rkp-cari"><input type="search" id="ag-rq" placeholder="Cari '+AG_RK_ENT[ent].t.toLowerCase()+' (nama, ejaan lain, No. KP atau sekolah)..." autocomplete="off" oninput="agRkCari(this.value)" aria-label="Cari"><div id="ag-rsug" class="rkp-sug" style="display:none;"></div></div><div id="ag-rfound"></div>'
   +'<div class="ag-peraturan">Peraturan: <b>yang ada pencapaian dahulu</b>; skor = markah pencapaian (JADUAL 6) + kredit pelibatan <b>hanya program yang ada pencapaian</b>; seri → pelibatan semua program → tempat pertama → nama. <a href="#" onclick="agPeraturan();return false;">Selanjutnya</a></div>';
  var pelMode=(rk.view==='pel'||rk.view==='belum');
  h+='<div class="tw ag-scroll"><table class="ag-tbl ag-rk"><caption>'+n+' '+AG_RK_ENT[ent].t.toLowerCase()+' ('+(_ag.skop==='TERAS'?'teras sahaja':'teras + luar')+'). Klik nama untuk melihat data pencapaian yang digunakan.</caption>'
   +'<thead><tr><th rowspan="2" title="Kedudukan mengikut peraturan ranking (seri berkongsi nombor)">Kedud.</th>'+_agSortTh('nama','Nama',"Susun ikut nama")+(ent==='sek'?'':_agSortTh('sekolah','Sekolah','Sekolah asal'))+'<th rowspan="2" title="Sekolah Rendah / Menengah">Jenis</th>'
   +'<th rowspan="2" class="num" title="'+(pelMode?'Jumlah kredit pelibatan semua program':'Skor = markah pencapaian + kredit pelibatan program ber-pencapaian')+'">Skor</th>'
   +'<th colspan="3" class="grp">Pencapaian</th><th colspan="2" class="grp">Pelibatan</th><th rowspan="2" title="Tempat 1–5 dalam kohort SR / SM sendiri">Anugerah</th></tr>'
   +'<tr>'+_agSortTh('penc','Mata','Jumlah markah pencapaian (JADUAL 6)','num')+_agSortTh('t1','Tempat 1','Bilangan tempat pertama','num')+_agSortTh('nPenc','Program','Bilangan program ber-pencapaian','num')+_agSortTh('pel','Mata','Jumlah kredit pelibatan semua program','num')+_agSortTh('nPel','Program','Bilangan program disertai','num')+'</tr></thead><tbody>';
  tampil.slice(0,rk.n).forEach(function(r){
    var t=tempat[r.key], fok=(rk.cari&&rk.cari.key===r.key);
    h+='<tr class="'+(t?'ag-top':'')+(fok?' ag-fokus':'')+'" id="agr-'+esc(r.key).replace(/[^A-Za-z0-9_-]/g,'_')+'"><td><b>'+rkMedal(r.pangkat)+'</b>'+(r.seri?'<small class="ag-seri">seri</small>':'')+'</td>'
     +'<td><button type="button" class="ag-nm" data-key="'+esc(r.key)+'" onclick="agButiran(\''+ent+'\',this.getAttribute(\'data-key\'))">'+esc(r.nama)+'</button>'+((r.alias&&r.alias.length)?'<span class="ag-al" title="Ejaan lain bagi No. KP yang sama">juga: '+esc(r.alias.slice(0,2).join(' · '))+'</span>':'')+'</td>'
     +(ent==='sek'?'':'<td>'+esc(r.sekolah||'—')+'</td>')+'<td>'+esc(r.jenis)+'</td><td class="num"><b>'+(pelMode?r.pel:r.skor)+'</b></td>'
     +'<td class="num">'+r.penc+'</td><td class="num">'+r.t1+'</td><td class="num">'+r.nPenc+'</td><td class="num">'+r.pel+'</td><td class="num">'+r.nPel+'</td>'
     +'<td>'+(t?'<span class="ag-lencana">🏅 Tempat '+t.n+' '+t.j+'</span>':(r.ada?'':'<span class="ag-belum">Belum berpencapaian</span>'))+'</td></tr>';
  });
  if(!tampil.length) h+='<tr><td colspan="'+(ent==='sek'?10:11)+'"><div class="empty" style="padding:1rem;"><h3>Tiada rekod</h3></div></td></tr>';
  h+='</tbody></table></div>';
  if(tampil.length>rk.n) h+='<div style="text-align:center;margin-top:.6rem;"><button type="button" class="btn bs bsm" onclick="agRkSet(\'n\','+(rk.n+50)+')">Papar lagi ('+(tampil.length-rk.n)+')</button></div>';
  host.innerHTML=h;
  if(rk.cari) _agRkFound(rk.cari);
}
// -- Carian & cadangan ---------------------------------------------------------------------------------------------------------
var _agRqT=null;
function agRkCari(v){
  clearTimeout(_agRqT);
  _agRqT=setTimeout(function(){
    var sug=document.getElementById('ag-rsug'); if(!sug) return;
    if(!String(v||'').trim()){ sug.style.display='none'; return; }
    var rows=_agRkData().rows[_ag.tab], hs=rkCari(rows,v,8);
    sug.innerHTML=hs.length?hs.map(function(r){ return '<div class="rkp-sug-i" role="option" tabindex="0" data-key="'+esc(r.key)+'" onclick="agRkPilih(this.getAttribute(\'data-key\'))"><b>'+esc(r.nama)+'</b> <small>'+esc(r.sekolah||'')+(r.ada?' · pencapaian '+r.penc:' · belum berpencapaian')+'</small></div>'; }).join(''):'<div class="rkp-sug-i" style="cursor:default;color:var(--g6);">Tiada padanan — semak ejaan atau cuba No. KP</div>';
    sug.style.display='block';
  },120);
}
function agRkPilih(key){
  var r=null; _agRkData().rows[_ag.tab].forEach(function(x){ if(x.key===key) r=x; });
  if(!r) return; _ag.rk.cari=r;
  _ag.rk.jenis='SEMUA'; _ag.rk.view='all'; _ag.rk.n=Math.max(_ag.rk.n,500);
  _agRenderIsi();
  var q=document.getElementById('ag-rq'); if(q) q.value=r.nama;
  var tr=document.getElementById('agr-'+String(r.key).replace(/[^A-Za-z0-9_-]/g,'_')); if(tr&&tr.scrollIntoView) tr.scrollIntoView({block:'center'});
}
function _agRkFound(r){
  var el=document.getElementById('ag-rfound'); if(!el) return;
  var all=_agRkData().rows[r.ent];
  var pos=function(view,j){ var a=rkSusun(all,view,j), p=null; a.forEach(function(x){ if(x.key===r.key) p=x; }); return p?('#'+p.pangkat+' / '+a.length):'—'; };
  el.innerHTML='<div class="rkp-found"><div class="rkp-found-h">📍 '+esc(r.nama)+' <small>'+esc(r.sekolah||'')+' · '+esc(r.jenis)+'</small></div><div class="rkp-found-r"><span>Keseluruhan (semua) <b>'+pos('all','SEMUA')+'</b></span><span>Keseluruhan ('+esc(r.jenis)+') <b>'+pos('all',r.jenis)+'</b></span>'+(r.ada?'<span>Ada pencapaian ('+esc(r.jenis)+') <b>'+pos('ada',r.jenis)+'</b></span>':'<span>Belum berpencapaian — pelibatan ('+esc(r.jenis)+') <b>'+pos('pel',r.jenis)+'</b></span>')+'</div>'
    +'<button type="button" class="btn bp bsm" data-key="'+esc(r.key)+'" onclick="agButiran(\''+r.ent+'\',this.getAttribute(\'data-key\'))">Lihat data pencapaian</button></div>';
}
function agPeraturan(){
  openMoOnce('mo-ag-det'); document.getElementById('ag-det-tit').textContent='📘 Bagaimana ranking dinilai';
  document.getElementById('ag-det-body').innerHTML='<div style="font-size:.8rem;line-height:1.7;"><ol style="margin-left:1.1rem;"><li><b>Ada pencapaian dahulu.</b> Entiti yang mempunyai sekurang-kurangnya satu keputusan (tempat) disusun sebelum entiti yang hanya melibatkan diri.</li><li><b>Skor</b> = jumlah markah pencapaian (JADUAL 6; kedudukan terbaik bagi setiap program/kategori, keputusan berkumpulan dikira sekali) + kredit pelibatan <b>hanya bagi program yang ada pencapaian</b> entiti itu.</li><li><b>Seri:</b> jumlah kredit pelibatan <i>semua</i> program → bilangan tempat pertama → nama.</li><li><b>Belum berpencapaian</b> disusun mengikut kredit pelibatan semua program.</li><li><b>Skop:</b> Teras sahaja (tanpa aktiviti luar) atau Keseluruhan (teras + luar). Aktiviti luar tidak mempunyai pencapaian dalam sistem; ia hanya menambah pelibatan (mengikut polisi markah).</li><li><b>Tempat 1–5:</b> dikira dalam kohort Sekolah Rendah dan Sekolah Menengah masing-masing.</li><li><b>Nama:</b> guru berganda dalam satu rekod dipecahkan; ejaan nama berlainan bagi No. KP sama digabungkan (alias); rekod tanpa KP dipadankan melalui nama + sekolah.</li></ol></div>';
}
// -- Butiran: data pencapaian/pelibatan yang digunakan sebagai penilaian -------------------------------------------------------------
function agButiran(ent,key){
  var row=null; _agRkData().rows[ent].forEach(function(r){ if(r.key===key) row=r; });
  if(!row) return;
  var det=(row.e&&row.e.detail)||[], penc=det.filter(function(d){return d.src==='penc';}).sort(function(a,b){return b.pts-a.pts;}), pel=det.filter(function(d){return d.src==='pel';}).sort(function(a,b){return b.pts-a.pts;});
  var pencP={}; penc.forEach(function(d){ pencP[d.progId]=1; });
  var admin=(typeof _sesi!=='undefined'&&_sesi&&_sesi.role==='admin');
  var id='<div class="ag-id"><div class="ag-id-n">'+AG_RK_ENT[ent].ico+' '+esc(row.nama)+'</div>'
    +((row.alias&&row.alias.length)?'<div class="ag-id-r">Ejaan lain: '+row.alias.map(esc).join(' · ')+'</div>':'')
    +'<div class="ag-id-r">'+(ent==='sek'?'Kod: '+esc(row.kod||'—'):'Sekolah: '+esc(row.sekolah||'—'))+' · Jenis: '+esc(row.jenis)+(row.kp&&ent!=='sek'?' · No. KP: '+esc(admin?row.kp:row.kp.slice(0,6)+'••••••'):'')+'</div></div>';
  var kpi='<div class="ph-kpi" style="grid-template-columns:repeat(4,1fr);"><div><b>'+row.skor+'</b><span>skor (ranking)</span></div><div><b>'+row.penc+'</b><span>mata pencapaian</span></div><div><b>'+row.pelProg+'</b><span>kredit pelibatan program ber-pencapaian</span></div><div><b>'+row.pel+'</b><span>kredit pelibatan semua program</span></div></div>';
  var kira='<div class="ag-kira">'+(row.ada?'<b>Skor '+row.skor+'</b> = pencapaian '+row.penc+' ('+penc.length+' keputusan) + kredit pelibatan '+row.pelProg+' (program yang ada pencapaian). Pelibatan lain ('+(row.pel-row.pelProg)+' mata) hanya digunakan jika skor sama. Tempat pertama: '+row.t1+'.':'<b>Belum berpencapaian</b> — disusun mengikut kredit pelibatan semua program ('+row.pel+' mata, '+row.nPel+' program).')+'</div>';
  var tp='<h3 class="ag-h3">🏆 Data pencapaian digunakan ('+penc.length+')</h3>';
  if(!penc.length) tp+='<div class="empty" style="padding:.8rem;">Tiada rekod pencapaian dalam skop ini.</div>';
  else tp+='<div class="tw"><table class="ag-tbl"><thead><tr><th>Program</th><th>Kategori</th><th>Peringkat</th><th>Tempat</th><th class="num">Mata</th><th>'+(ent==='guru'?'Peserta':(ent==='pes'?'Guru':'Peserta / Guru'))+'</th><th>Aktiviti</th></tr></thead><tbody>'
    +penc.map(function(d){ return '<tr><td>'+esc(d.prog||'—')+'</td><td>'+esc(d.kat||'—')+'</td><td>'+esc(d.per||'—')+'</td><td>'+esc(d.tempat||'—')+'</td><td class="num"><b>'+d.pts+'</b></td><td>'+(ent==='guru'?_agNl(d.pes):(ent==='pes'?_agNl(d.guru):_agNl(d.pes)+(d.guru?'<div class="ag-g">Guru: '+_agNl(d.guru)+'</div>':'')))+'</td><td>'+(d.luar?'Luar':'Teras')+'</td></tr>'; }).join('')+'</tbody></table></div>';
  var tl='<h3 class="ag-h3">📋 Data pelibatan ('+pel.length+' program)</h3>';
  tl+=pel.length?'<div class="tw"><table class="ag-tbl"><thead><tr><th>Program</th><th>Peringkat</th><th class="num">Kredit</th><th>Dikira dalam skor</th><th>Aktiviti</th></tr></thead><tbody>'+pel.map(function(d){ return '<tr><td>'+esc(d.prog||'—')+'</td><td>'+esc(d.per||'—')+'</td><td class="num">'+d.pts+'</td><td>'+(pencP[d.progId]?'✓ ada pencapaian':'— (hanya pemecah seri)')+'</td><td>'+(d.luar?'Luar':'Teras')+'</td></tr>'; }).join('')+'</tbody></table></div>':'<div class="empty" style="padding:.8rem;">Tiada rekod pelibatan.</div>';
  document.getElementById('ag-det-tit').textContent='🏆 Butiran penilaian — '+row.nama;
  document.getElementById('ag-det-body').innerHTML=id+kpi+kira+tp+tl+'<div class="ag-skop-n" style="margin-top:.8rem;">Skop: '+(_ag.skop==='TERAS'?'Teras sahaja':'Keseluruhan (teras + luar)')+'. Markah mengikut JADUAL 6.</div>';
  openMoOnce('mo-ag-det');
}
