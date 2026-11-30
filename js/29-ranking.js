// == ENJIN RANKING BERSAMA + PANEL RANKING DASHBOARD ====================================
// SATU pelaksanaan untuk Dashboard, Anugerah dan Laporan (supaya keputusan sentiasa sama).
// Peraturan (diputuskan 25 Nov 2026):
//   1. Entiti yang ADA pencapaian disusun dahulu; kemudian yang hanya ada pelibatan.
//   2. Skor (ada pencapaian) = markah pencapaian (JADUAL 6; kedudukan terbaik setiap program/kategori, keputusan berkumpulan sekali)
//      + kredit pelibatan HANYA bagi program yang ada pencapaian entiti itu.
//   3. Seri -> jumlah kredit pelibatan SEMUA program -> bilangan tempat pertama -> nama.
//   4. Belum berpencapaian: ikut kredit pelibatan (semua program).
// Pelibatan aktiviti luar ikut LUAR_POLISI (lalai 0 mata). Setiap nama (guru/murid/sekolah) kekal dalam senarai; variasi ejaan bagi No. KP sama = alias.
function _kpDigits(s){ return String(s||'').replace(/\D/g,''); }
function _rkU(s){ return String(s||'').trim().toUpperCase(); }
function _rkKp(raw,nm,sek,dir){ var d=_kpDigits(raw); if(d.length===12) return d; return (dir&&dir[_rkU(nm)+'|'+_rkU(sek)])||''; }
// Guru berganda dalam satu sel ("A | B", KP "x | y") -> satu rekod bagi setiap guru
function _rkPecahGuru(pc){
  var out=[];
  (pc||[]).forEach(function(r){
    var n=String(r['Nama Guru']||'');
    if(n.indexOf('|')<0){ out.push(r); return; }
    var kps=String(r['No KP Guru']||'').split('|');
    n.split('|').forEach(function(nm,i){ nm=nm.trim(); if(!nm) return; var c={}; for(var k in r) c[k]=r[k]; c['Nama Guru']=nm; c['No KP Guru']=(kps[i]||'').trim(); out.push(c); });
  });
  return out;
}
// Direktori nama+sekolah -> KP (digit 12) daripada rekod yang ada KP, untuk memadankan rekod tanpa KP
function _rkDir(py,pc,field){
  if(field!=='Nama Guru' && field!=='Nama Peserta') return {};
  var nf=field, kf=(field==='Nama Guru')?'No KP Guru':'No KP Peserta', d={};
  var ambil=function(r){ var n=r[nf], k=_kpDigits(r[kf]); if(n && k.length===12){ var ky=_rkU(n)+'|'+_rkU(r['Nama Sekolah']); if(!d[ky]) d[ky]=k; } };
  (py||[]).forEach(ambil); (pc||[]).forEach(ambil);
  return d;
}
function _rkKodSekolah(nama){ var r=''; (typeof _SEKOLAH_STATIK!=='undefined'?_SEKOLAH_STATIK:[]).forEach(function(s){ if(_rkU(s.nama)===_rkU(nama)) r=s.kod; }); return r; }

// -- Perkayakan hasil getSkor ------------------------------------------------------------------------
function rkEnrich(sc,ent){
  var rows=[], lihat={};
  Object.keys(sc||{}).forEach(function(k){
    var e=sc[k], pencP={}, pelP={}, t1=0, pelProg=0;
    (e.detail||[]).forEach(function(d){ if(d.src==='penc'){ pencP[d.progId]=1; if(_tempatRank(d.tempat)===1) t1++; } });
    (e.detail||[]).forEach(function(d){ if(d.src==='pel'){ pelP[d.progId]=1; if(pencP[d.progId]) pelProg+=d.pts; } });
    var nPenc=Object.keys(pencP).length, ada=nPenc>0, skor=(e.totalPenc||0)+pelProg;
    var sekNama=(ent==='sek')?(e.display||k):(e.sekolah||'');
    var kod=_rkKodSekolah(sekNama);
    var jenis=(typeof _jenisSekolah==='function')?_jenisSekolah(sekNama):'SR';
    lihat[_rkU(sekNama)]=1;
    rows.push({key:k,ent:ent,nama:e.display||k,alias:(e.alias||[]).filter(function(a){return a!==e.display;}),kp:e.kp||'',sekolah:sekNama,kod:kod,jenis:jenis,
      ada:ada,penc:e.totalPenc||0,pel:e.totalPel||0,pelProg:pelProg,skor:skor,t1:t1,nPenc:nPenc,nPel:Object.keys(pelP).length,e:e});
  });
  // Setiap sekolah dalam master kekal dalam senarai (walaupun tiada data); PPD bukan sekolah
  if(ent==='sek' && typeof _SEKOLAH_STATIK!=='undefined'){
    _SEKOLAH_STATIK.forEach(function(s){
      if(!s||!s.kod||!s.nama||s.kod==='Y044'||lihat[_rkU(s.nama)]) return;
      var e={total:0,totalPenc:0,totalPel:0,detail:[],display:s.nama,sekolah:s.nama,names:{},alias:[s.nama],kp:''};
      rows.push({key:s.nama,ent:'sek',nama:s.nama,alias:[],kp:'',sekolah:s.nama,kod:s.kod,jenis:(typeof _jenisSekolah==='function')?_jenisSekolah(s.nama):'SR',ada:false,penc:0,pel:0,pelProg:0,skor:0,t1:0,nPenc:0,nPel:0,e:e});
    });
  }
  return rows;
}
function _rkCmpAll(a,b){ return (b.ada-a.ada)||(b.skor-a.skor)||(b.pel-a.pel)||(b.t1-a.t1)||String(a.nama).localeCompare(String(b.nama)); }
function _rkCmpPel(a,b){ return (b.pel-a.pel)||(b.skor-a.skor)||(b.t1-a.t1)||String(a.nama).localeCompare(String(b.nama)); }
// Paparan: 'all' (ada pencapaian dahulu) | 'ada' | 'belum' | 'pel'
function rkSusun(rows,view,jenis){
  var a=(rows||[]).filter(function(r){
    if(jenis && jenis!=='SEMUA' && r.jenis!==jenis) return false;
    if(view==='ada') return r.ada; if(view==='belum') return !r.ada; return true;
  });
  var pelMode=(view==='pel'||view==='belum');
  a.sort(pelMode?_rkCmpPel:_rkCmpAll);
  var sig=function(r){ return pelMode?String(r.pel):[r.ada?1:0,r.skor,r.pel,r.t1].join(); };
  var kira={}; a.forEach(function(r,i){ r.skorPapar=pelMode?r.pel:r.skor; var s=sig(r); r.pangkat=(i>0&&sig(a[i-1])===s)?a[i-1].pangkat:i+1; kira[r.pangkat]=(kira[r.pangkat]||0)+1; });
  a.forEach(function(r){ r.seri=kira[r.pangkat]>1; });
  return a;
}
// Kira ranking untuk Anugerah/Laporan: skop 'TERAS' (tanpa aktiviti luar) | 'SEMUA' (teras + luar)
function rkKiraSemua(skop,pc,py,pg){
  pc=pc||(typeof _aPnc!=='undefined'?_aPnc:[]); py=py||(typeof _aP!=='undefined'?_aP:[]); pg=pg||(typeof _aPg!=='undefined'?_aPg:[]);
  if(skop==='TERAS'){
    var luar={}; pg.forEach(function(p){ if(p['Aktiviti Luar']===true) luar[p['ID']]=1; });
    pc=pc.filter(function(r){return !luar[r['Program ID']];}); py=py.filter(function(r){return !luar[r['Program ID']];}); pg=pg.filter(function(p){return !luar[p['ID']];});
  }
  var sc={sek:getSkor(pc,'Nama Sekolah',py,pg),guru:getSkor(pc,'Nama Guru',py,pg),pes:getSkor(pc,'Nama Peserta',py,pg)};
  return {sc:sc,rows:{sek:rkEnrich(sc.sek,'sek'),guru:rkEnrich(sc.guru,'guru'),pes:rkEnrich(sc.pes,'pes')}};
}
// Cari (nama, alias, No. KP, sekolah) — pulangkan paling hampir dahulu
function rkCari(rows,q,had){
  q=String(q||'').trim().toLowerCase(); if(!q) return [];
  var qd=_kpDigits(q);
  var skor=function(r){
    var n=String(r.nama).toLowerCase(), s=0;
    if(n===q) s=100; else if(n.indexOf(q)===0) s=80; else if(n.indexOf(q)>=0) s=60;
    if(!s) (r.alias||[]).forEach(function(a){ if(String(a).toLowerCase().indexOf(q)>=0) s=Math.max(s,50); });
    if(!s && qd.length>=4 && r.kp && r.kp.indexOf(qd)>=0) s=55;
    if(!s && String(r.sekolah).toLowerCase().indexOf(q)>=0) s=20;
    return s;
  };
  return rows.map(function(r){ return {r:r,s:skor(r)}; }).filter(function(x){return x.s>0;}).sort(function(a,b){ return (b.s-a.s)||_rkCmpAll(a.r,b.r); }).slice(0,had||8).map(function(x){return x.r;});
}
var RK_ENT={sek:'🏫 Sekolah',guru:'👨‍🏫 Guru',pes:'🧑‍🎓 Murid'};
var RK_VIEW={all:'Keseluruhan',ada:'Ada pencapaian',belum:'Belum berpencapaian',pel:'Pelibatan'};
function rkMedal(n){ return n===1?'🥇':n===2?'🥈':n===3?'🥉':String(n); }

// == PANEL DASHBOARD ===================================================================================
var _rkp={ent:'sek',view:'all',jenis:'SEMUA',n:5,cari:null,rows:{sek:[],guru:[],pes:[]},rk:null};
function rkpSet(rk){
  _rkp.rk=rk; _rkp.rows={sek:rkEnrich(rk.sek,'sek'),guru:rkEnrich(rk.guru,'guru'),pes:rkEnrich(rk.pes,'pes')};
  rkpPasang(); rkpRender();
}
function rkpPasang(){
  var p=document.getElementById('rk-panel'); if(!p){
    var anchor=document.getElementById('rk-sek'); if(!anchor) return;
    var top=anchor; while(top&&top.parentNode&&!(top.classList&&top.classList.contains('two'))) top=top.parentNode;
    if(!top||!top.parentNode) return;
    p=document.createElement('div'); p.id='rk-panel'; p.className='card mb2'; top.parentNode.insertBefore(p,top);
  }
  // sembunyikan 9 kad ranking lama (kekal dalam DOM sebagai pilihan "paparan lama")
  ['rk-sek','rk-sek-penc','rk-sek-pel','rk-pes','rk-guru','rk-pes-ada','rk-pes-tiada','rk-guru-ada','rk-guru-tiada'].forEach(function(id){
    var el=document.getElementById(id), t=el; while(t&&t.parentNode&&!(t.classList&&t.classList.contains('two'))) t=t.parentNode;
    if(t&&t.classList) t.classList.add('rk-lama');
  });
}
function rkpSet2(k,v){ _rkp[k]=v; if(k!=='n') _rkp.n=5; if(k==='ent') _rkp.cari=null; rkpRender(); }
function rkpLagi(){ _rkp.n+=20; rkpRender(); }
function rkpRender(){
  var p=document.getElementById('rk-panel'); if(!p) return;
  var s=_rkp, rows=rkSusun(s.rows[s.ent],s.view,s.jenis);
  var chip=function(grp,val,txt,on){ return '<button type="button" class="rkp-chip'+(on?' on':'')+'" aria-pressed="'+on+'" onclick="rkpSet2(\''+grp+'\',\''+val+'\')">'+txt+'</button>'; };
  var h='<div class="ch" style="flex-wrap:wrap;gap:.5rem;"><div class="dot"></div>🏆 RANKING <button type="button" class="rkp-info" onclick="rkpPeraturan()" title="Bagaimana ranking dinilai">ⓘ Peraturan</button><button type="button" class="rkp-info ml" onclick="rkpLama()" id="rkp-lama-btn">Paparan lama</button></div>'
   +'<div class="rkp-bar" role="group" aria-label="Pilih ranking">'
   +'<div class="rkp-grp">'+['sek','guru','pes'].map(function(e){return chip('ent',e,RK_ENT[e],s.ent===e);}).join('')+'</div>'
   +'<div class="rkp-grp">'+['all','ada','belum','pel'].map(function(v){return chip('view',v,RK_VIEW[v],s.view===v);}).join('')+'</div>'
   +'<div class="rkp-grp">'+['SEMUA','SR','SM'].map(function(j){return chip('jenis',j,j==='SEMUA'?'Semua sekolah':j,s.jenis===j);}).join('')+'</div></div>'
   +'<div class="rkp-cari"><input type="search" id="rkp-q" placeholder="Cari nama '+(s.ent==='sek'?'sekolah':s.ent==='guru'?'guru':'murid')+', No. KP atau sekolah..." autocomplete="off" oninput="rkpCari(this.value)" aria-label="Cari dalam ranking"><div id="rkp-sug" class="rkp-sug" style="display:none;"></div></div>'
   +'<div id="rkp-found"></div>';
  var tunjuk=rows.slice(0,s.n);
  h+='<div class="rkp-list" id="rkp-list">'+(rows.length?tunjuk.map(function(r){return rkpBaris(r,s.view);}).join(''):'<div class="empty" style="padding:1rem;"><div class="ei">📭</div><h3>Tiada rekod</h3></div>')+'</div>';
  h+='<div class="rkp-foot"><span>'+rows.length+' '+(s.ent==='sek'?'sekolah':s.ent==='guru'?'guru':'murid')+' dalam paparan ini</span>'+(rows.length>tunjuk.length?'<button type="button" class="btn bs bsm" onclick="rkpLagi()">Papar lagi ('+(rows.length-tunjuk.length)+')</button>':'')+'</div>';
  var ak=document.activeElement, kekal=(ak&&ak.id==='rkp-q')?ak.selectionStart:null, qv=(document.getElementById('rkp-q')||{}).value||'';
  p.innerHTML=h;
  if(kekal!==null){ var qi=document.getElementById('rkp-q'); if(qi){ qi.value=qv; qi.focus(); try{qi.setSelectionRange(kekal,kekal);}catch(e){} } }
  if(s.cari) rkpFound(s.cari);
}
function rkpBaris(r,view){
  var s=_rkp, pelMode=(view==='pel'||view==='belum');
  var sub=(s.ent==='sek')?'':'<span class="rkp-sek">'+esc(r.sekolah||'—')+'</span>';
  var alias=(r.alias&&r.alias.length)?'<span class="rkp-alias" title="Ejaan lain bagi No. KP yang sama">juga: '+esc(r.alias.slice(0,2).join(' · '))+'</span>':'';
  var met=pelMode?'<span>Pelibatan <b>'+r.pel+'</b> mata · '+r.nPel+' program</span>'
    :(r.ada?'<span>Pencapaian <b>'+r.penc+'</b> · T1 ×'+r.t1+' · '+r.nPenc+' program</span><span>Pelibatan '+r.pel+'</span>':'<span class="rkp-belum">Belum berpencapaian</span><span>Pelibatan '+r.pel+'</span>');
  return '<div class="rkp-row'+(r.pangkat<=3&&!pelMode&&r.ada?' top':'')+'" role="button" tabindex="0" data-key="'+esc(r.key)+'" onclick="rkpButiran(\''+r.ent+'\',this.getAttribute(\'data-key\'))">'
    +'<div class="rkp-no">'+rkMedal(r.pangkat)+(r.seri?'<small>seri</small>':'')+'</div>'
    +'<div class="rkp-main"><div class="rkp-nama">'+esc(r.nama)+' <span class="rkp-jenis">'+esc(r.jenis)+'</span></div>'+sub+alias+'<div class="rkp-met">'+met+'</div></div>'
    +'<div class="rkp-skor"><b>'+(pelMode?r.pel:r.skor)+'</b><small>mata</small></div></div>';
}
function rkpButiran(ent,key){ if(typeof showDet==='function') showDet(key,ent); }
// -- Carian + cadangan -----------------------------------------------------------------------------------------------------
var _rkpT=null;
function rkpCari(v){
  clearTimeout(_rkpT);
  _rkpT=setTimeout(function(){
    var sug=document.getElementById('rkp-sug'); if(!sug) return;
    var hasil=rkCari(_rkp.rows[_rkp.ent],v,8);
    if(!String(v||'').trim()){ sug.style.display='none'; sug.innerHTML=''; return; }
    sug.innerHTML=hasil.length?hasil.map(function(r){ return '<div class="rkp-sug-i" role="option" tabindex="0" data-key="'+esc(r.key)+'" onclick="rkpPilih(this.getAttribute(\'data-key\'))"><b>'+esc(r.nama)+'</b> <small>'+esc(r.sekolah||'')+(r.ada?' · pencapaian '+r.penc:' · belum berpencapaian')+'</small></div>'; }).join(''):'<div class="rkp-sug-i" style="cursor:default;color:var(--g6);">Tiada padanan — semak ejaan atau cuba No. KP</div>';
    sug.style.display='block';
  },120);
}
function rkpPilih(key){
  var r=null; _rkp.rows[_rkp.ent].forEach(function(x){ if(x.key===key) r=x; });
  if(!r) return; _rkp.cari=r;
  var sug=document.getElementById('rkp-sug'); if(sug){ sug.style.display='none'; }
  var q=document.getElementById('rkp-q'); if(q) q.value=r.nama;
  rkpFound(r);
}
function rkpFound(r){
  var el=document.getElementById('rkp-found'); if(!el) return;
  var rk=function(view){ var a=rkSusun(_rkp.rows[r.ent],view,r.jenis), p=null; a.forEach(function(x){ if(x.key===r.key) p=x; }); return p?('#'+p.pangkat+' / '+a.length):'—'; };
  var rk0=function(view){ var a=rkSusun(_rkp.rows[r.ent],view,'SEMUA'), p=null; a.forEach(function(x){ if(x.key===r.key) p=x; }); return p?('#'+p.pangkat+' / '+a.length):'—'; };
  el.innerHTML='<div class="rkp-found"><div class="rkp-found-h">📍 '+esc(r.nama)+' <small>'+esc(r.sekolah||'')+' · '+esc(r.jenis)+'</small></div>'
    +'<div class="rkp-found-r"><span>Keseluruhan (semua) <b>'+rk0('all')+'</b></span><span>Keseluruhan ('+esc(r.jenis)+') <b>'+rk('all')+'</b></span>'+(r.ada?'<span>Ada pencapaian ('+esc(r.jenis)+') <b>'+rk('ada')+'</b></span>':'<span>Belum berpencapaian · Pelibatan ('+esc(r.jenis)+') <b>'+rk('pel')+'</b></span>')+'</div>'
    +'<button type="button" class="btn bp bsm" onclick="rkpButiran(\''+r.ent+'\',\''+esc(r.key).replace(/\'/g,"\\\'")+'\')">Lihat butiran markah</button></div>';
}
function rkpPeraturan(){
  var t='<b>Bagaimana ranking dinilai</b><ol style="margin:.4rem 0 0 1.1rem;line-height:1.6;"><li>Yang <b>ada pencapaian</b> disusun dahulu, kemudian yang hanya ada pelibatan.</li><li><b>Skor</b> = markah pencapaian (JADUAL 6; kedudukan terbaik bagi setiap program/kategori, keputusan berkumpulan dikira sekali) + kredit pelibatan <b>hanya bagi program yang ada pencapaian</b>.</li><li>Jika skor sama: jumlah kredit pelibatan semua program → bilangan tempat pertama → nama.</li><li><b>Belum berpencapaian</b> disusun ikut kredit pelibatan.</li><li>Aktiviti luar mengikut polisi markah semasa. Guru berganda dalam satu rekod dipecahkan; ejaan nama berlainan bagi No. KP sama digabung (alias).</li></ol>';
  if(typeof toastHtml==='function') toastHtml(t); else { var f=document.getElementById('rkp-found'); if(f) f.innerHTML='<div class="rkp-found">'+t+'</div>'; }
}
function rkpLama(){
  var on=document.body.classList.toggle('rk-lama-papar');
  var b=document.getElementById('rkp-lama-btn'); if(b) b.textContent=on?'Sembunyi paparan lama':'Paparan lama';
}
document.addEventListener('click',function(e){ if(!(e.target.closest&&e.target.closest('.rkp-cari'))){ var s=document.getElementById('rkp-sug'); if(s) s.style.display='none'; } });

// Catat ejaan nama (alias) walaupun rekod ditolak oleh dedup — supaya setiap ejaan dalam sistem boleh dicari
function _aliasCatat(sc,k,nama){ if(sc[k]&&sc[k].names&&nama) sc[k].names[nama]=(sc[k].names[nama]||0)+1; }
