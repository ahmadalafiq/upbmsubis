// == ENJIN RANKING BERKONGSI (Dashboard, Anugerah, Laporan) =====================
// Satu sumber kebenaran untuk Sekolah / Guru / Murid.
// Skor = markah PENCAPAIAN (JADUAL 6; kedudukan terbaik bagi setiap program+kategori; keputusan berkumpulan dikira sekali)
//      + kredit PELIBATAN bagi program yang entiti itu ada pencapaian, ATAU program bertanda "Hanya Penyertaan" (tiada sekolah mendapat tempat).
// Seri: kredit pelibatan semua program -> bil. tempat pertama -> nama.
// Entiti tanpa pencapaian disusun selepas yang ada pencapaian (ikut pelibatan). Semua sekolah dalam _SEKOLAH_STATIK disenaraikan.
var RK_ENT = {sek:'Sekolah', guru:'Guru', pes:'Murid'};
var RK_VIEW = {penc:'Pencapaian', semua:'Semua', pel:'Pelibatan sahaja'};

function _kpDigits(s){ return String(s==null?'':s).replace(/\D/g,''); }
function _rkU(s){ return String(s==null?'':s).replace(/\s+/g,' ').trim().toUpperCase(); }
function _rkKp(s){ var t=String(s==null?'':s).trim(); if(/^ID-[0-9a-f]{16}$/i.test(t)) return t.toUpperCase(); var d=_kpDigits(t); return d.length===12?d:''; }
function _rkPecahGuru(nama,kp){
  var n=String(nama||'').split('|').map(function(x){return x.replace(/\s+/g,' ').trim();});
  var k=String(kp||'').split('|');
  var out=[];
  n.forEach(function(x,i){ if(x) out.push({nama:x, kp:_rkKp(k.length===n.length?k[i]:(n.length===1?k[0]:''))}); });
  return out;
}
function _rkIndiv(kat){ return String(kat||'').toUpperCase().indexOf('INDIVIDU')>-1; }
function _rkJenis(nm){ return (typeof _jenisSekolah==='function')?_jenisSekolah(nm):'SR'; }
function _rkKodSek(nm){ try{ return (_buildSekKodMap()[_rkU(nm)])||''; }catch(e){ return ''; } }

// Bina direktori nama+sekolah -> KP daripada semua baris (supaya guru tanpa KP di satu baris dikenal pasti)
function _rkDir(pc,py){
  var dir={};
  function sambung(r){
    _rkPecahGuru(r['Nama Guru'],r['No KP Guru']).forEach(function(g){ if(g.kp) dir[_rkU(g.nama)+'|'+_rkU(r['Nama Sekolah'])]=g.kp; });
    var kp=_rkKp(r['No KP Peserta']); if(kp&&r['Nama Peserta']) dir['P|'+_rkU(r['Nama Peserta'])+'|'+_rkU(r['Nama Sekolah'])]=kp;
  }
  (py||[]).forEach(sambung); (pc||[]).forEach(sambung);
  return dir;
}

// skop: 'TERAS' (aktiviti teras sahaja) | 'SEMUA' (teras + aktiviti luar)
function rkKiraSemua(skop,pc,py,pg){
  var progPer={}, luar={}, hp={};
  (pg||[]).forEach(function(p){ progPer[p['ID']]=String(p['Peringkat']||'SEKOLAH').toUpperCase(); if(p['Aktiviti Luar']===true) luar[p['ID']]=1; if(p['Hanya Penyertaan']===true) hp[p['ID']]=1; });
  var teras=(skop!=='SEMUA');
  function dalam(id){ return !(teras && luar[id]); }
  var dir=_rkDir(pc,py);
  var fl=(typeof LUAR_FAKTOR_PELIBATAN!=='undefined'&&typeof LUAR_POLISI!=='undefined')?LUAR_FAKTOR_PELIBATAN[LUAR_POLISI.pelibatan]:0;
  if(fl==null) fl=1;
  var E={sek:{},guru:{},pes:{}};

  function ent(jenis,key,nama,sek,kp){
    var m=E[jenis]; var e=m[key];
    if(!e){ e={key:key,jenis:jenis,sekolah:sek||'',kp:kp||'',_nm:{},unit:{},prog:{},pelProg:{},detail:[],penc:0,nPenc:0,t1:0}; m[key]=e; }
    if(nama){ e._nm[nama]=(e._nm[nama]||0)+1; }
    if(kp&&!e.kp) e.kp=kp;
    return e;
  }
  function identiti(jenis,r,g){
    var sek=r['Nama Sekolah']||'';
    if(jenis==='sek') return {key:_rkU(sek),nama:sek,sek:sek,kp:''};
    if(jenis==='guru'){
      var kp=g.kp||dir[_rkU(g.nama)+'|'+_rkU(sek)]||'';
      return {key:kp?'KP:'+kp:'N:'+_rkU(g.nama)+'|'+_rkU(sek),nama:g.nama,sek:sek,kp:kp};
    }
    var nm=r['Nama Peserta']; if(!nm) return null;
    var kp2=_rkKp(r['No KP Peserta'])||dir['P|'+_rkU(nm)+'|'+_rkU(sek)]||'';
    return {key:kp2?'KP:'+kp2:'N:'+_rkU(nm)+'|'+_rkU(sek),nama:String(nm).trim(),sek:sek,kp:kp2};
  }
  function pelaku(jenis,r){
    if(jenis==='guru') return _rkPecahGuru(r['Nama Guru'],r['No KP Guru']);
    return [null];
  }
  function pesId(r){ return _rkKp(r['No KP Peserta'])||_rkU(r['Nama Peserta']); }

  // 1) Pencapaian — susun kedudukan terbaik dahulu
  var pcs=(pc||[]).filter(function(r){ return r['Tempat'] && dalam(r['Program ID']||''); }).slice().sort(function(a,b){
    var d=_tempatRank(a['Tempat'])-_tempatRank(b['Tempat']); return d!==0?d:String(a['Kategori']||'').localeCompare(String(b['Kategori']||''));
  });
  pcs.forEach(function(r){
    var pid=r['Program ID']||r['Nama Program']||'';
    var per=String(r['Peringkat']||progPer[pid]||'SEKOLAH').toUpperCase();
    var kat=String(r['Kategori']||'INDIVIDU').toUpperCase();
    if(kat==='KESELURUHAN') return;
    var pts=mPts(per,r['Tempat']);
    ['sek','guru','pes'].forEach(function(j){
      pelaku(j,r).forEach(function(g){
        var id=identiti(j,r,g); if(!id||!id.key) return;
        var e=ent(j,id.key,id.nama,id.sek,id.kp);
        var uk=pid+'|'+kat+(_rkIndiv(kat)?'|'+pesId(r):'');
        if(e.unit[uk]) return; e.unit[uk]=1;
        e.penc+=pts; e.nPenc++; if(String(r['Tempat']).toUpperCase().indexOf('PERTAMA')>-1) e.t1++;
        e.prog[pid]=1;
        e.detail.push({src:'penc',progId:pid,prog:r['Nama Program']||pid,per:per,tempat:r['Tempat'],kat:kat,pts:pts,luar:!!luar[pid],pes:r['Nama Peserta']||'',guru:r['Nama Guru']||'',sek:r['Nama Sekolah']||''});
      });
    });
  });

  // 2) Pelibatan (1 kredit setiap program) — dari penyertaan + pencapaian (data tak lengkap)
  var vis={};
  function pelibat(r,pid,nmProg){
    if(!dalam(pid)) return;
    var per=String(progPer[pid]||r['Peringkat']||'SEKOLAH').toUpperCase();
    var pts=mPts(per,'PELIBATAN I'); if(luar[pid]) pts=Math.round(pts*fl);
    ['sek','guru','pes'].forEach(function(j){
      pelaku(j,r).forEach(function(g){
        var id=identiti(j,r,g); if(!id||!id.key) return;
        var e=ent(j,id.key,id.nama,id.sek,id.kp);
        var vk=j+'|'+id.key+'|'+pid; if(vis[vk]) return; vis[vk]=1;
        e.pelProg[pid]={pts:pts,prog:nmProg||r['Nama Program']||pid,per:per,luar:!!luar[pid],kat:String(r['Kategori']||'').toUpperCase(),sek:r['Nama Sekolah']||''};
      });
    });
  }
  (py||[]).forEach(function(r){ var pid=r['Program ID']||''; if(pid) pelibat(r,pid,r['Nama Program']); });
  (pc||[]).forEach(function(r){ var pid=r['Program ID']||r['Nama Program']||''; if(pid&&String(r['Kategori']||'').toUpperCase()!=='KESELURUHAN') pelibat(r,pid,r['Nama Program']); });

  // 3) Semua sekolah disenaraikan
  (_SEKOLAH_STATIK||[]).forEach(function(s){
    if(s.kod==='Y044'||/^PPD\b/i.test(s.nama)) return;
    ent('sek',_rkU(s.nama),s.nama,s.nama,'');
  });

  // 4) Muktamad
  var out={sek:[],guru:[],pes:[]};
  ['sek','guru','pes'].forEach(function(j){
    Object.keys(E[j]).forEach(function(k){
      var e=E[j][k], best='',bn=0;
      Object.keys(e._nm).forEach(function(n){ if(e._nm[n]>bn){bn=e._nm[n];best=n;} });
      e.nama=best||e.sekolah||k;
      e.alias=Object.keys(e._nm).filter(function(n){return n!==e.nama;});
      e.pelPencProg=0; e.pelPenc=0; e.pelAll=0; e.nProg=0;
      Object.keys(e.pelProg).forEach(function(pid){
        var p=e.pelProg[pid]; e.pelAll+=p.pts; e.nProg++;
        var kira=!!(e.prog[pid]||hp[pid]); if(kira){ e.pelPenc+=p.pts; e.pelPencProg++; }
        e.detail.push({src:'pel',progId:pid,prog:p.prog,per:p.per,tempat:'PELIBATAN I',kat:p.kat,pts:p.pts,luar:p.luar,kira:kira,sek:p.sek});
      });
      Object.keys(e.prog).forEach(function(pid){ if(!e.pelProg[pid]) e.nProg++; });
      e.hasPenc=e.nPenc>0;
      e.skor=e.penc+e.pelPenc;
      e.jenisSek=_rkJenis(e.sekolah); e.kod=j==='sek'?_rkKodSek(e.sekolah):'';
      delete e._nm; delete e.unit;
      out[j].push(e);
    });
  });
  return out;
}

function _rkCmp(a,b){
  if(a.hasPenc!==b.hasPenc) return a.hasPenc?-1:1;
  if(a.hasPenc){
    if(b.skor!==a.skor) return b.skor-a.skor;
    if(b.pelAll!==a.pelAll) return b.pelAll-a.pelAll;
    if(b.t1!==a.t1) return b.t1-a.t1;
  } else if(b.pelAll!==a.pelAll) return b.pelAll-a.pelAll;
  return String(a.nama).localeCompare(String(b.nama));
}
// view: 'penc' | 'semua' | 'pel'; jenis: 'SEMUA'|'SR'|'SM'. Mengembalikan salinan berkedudukan (seri berkongsi nombor).
function rkSusun(rows,view,jenis){
  var r=(rows||[]).filter(function(e){
    if(jenis&&jenis!=='SEMUA'&&e.jenisSek!==jenis) return false;
    if(view==='penc') return e.hasPenc;
    if(view==='pel') return !e.hasPenc && e.pelAll>0;
    return true;
  }).slice().sort(_rkCmp);
  var kd=0;
  return r.map(function(e,i){
    var p=r[i-1];
    var sama=p&&p.hasPenc===e.hasPenc&&(e.hasPenc?(p.skor===e.skor&&p.pelAll===e.pelAll&&p.t1===e.t1):p.pelAll===e.pelAll);
    if(!sama) kd=i+1;
    return Object.assign({},e,{kedudukan:kd});
  });
}
function rkCari(rows,q,admin){
  var s=_rkU(q); if(!s) return rows;
  var d=_kpDigits(q);
  return rows.filter(function(e){
    return _rkU(e.nama).indexOf(s)>-1 || _rkU(e.sekolah).indexOf(s)>-1 || (e.alias||[]).some(function(a){return _rkU(a).indexOf(s)>-1;}) || (admin&&d.length>=4&&e.kp&&e.kp.indexOf(d)>-1) || (e.kod&&_rkU(e.kod)===s);
  });
}
function rkMedal(n){ return n===1?'🥇':n===2?'🥈':n===3?'🥉':String(n); }

// -- Panel Dashboard (menggantikan 9 kad ranking lama) ---------------------------------------------
var _rkp={ent:'sek',view:'semua',jenis:'SEMUA',skop:'TERAS',q:'',lagi:false,data:null};
function rkpSet(rk){
  // dipanggil oleh rebuildDash() dengan {pc,py,pg} yang sudah bertapis
  _rkp.src=rk; _rkp.data=null; rkpRender();
}
function _rkpData(){
  if(!_rkp.src) return null;
  if(!_rkp.data) _rkp.data={};
  var sk=_rkp.skop;
  if(!_rkp.data[sk]) _rkp.data[sk]=rkKiraSemua(sk,_rkp.src.pc,_rkp.src.py,_rkp.src.pg);
  return _rkp.data[sk];
}
function _rkpChip(grp,val,lbl,aktif){ return '<button type="button" class="rk-chip'+(aktif?' on':'')+'" aria-pressed="'+!!aktif+'" onclick="rkpUbah(\''+grp+'\',\''+val+'\')">'+lbl+'</button>'; }
function rkpUbah(g,v){ _rkp[g]=v; _rkp.lagi=false; if(g==='skop') _rkp.data=_rkp.data; rkpRender(); }
function rkpBaris(e,n){
  var sub=(_rkp.ent==='sek')?(e.kod||''):e.sekolah;
  var pill=e.hasPenc?'<span class="rk-pill pc">🏆 '+e.nPenc+' tempat</span>':'<span class="rk-pill pl">Pelibatan</span>';
  var nilai=e.hasPenc?e.skor:e.pelAll;
  return '<button type="button" class="rk-row" onclick="rkpPilih(\''+_rkp.ent+'\',\''+encodeURIComponent(e.key)+'\')">'
    +'<span class="rk-no">'+(e.hasPenc&&e.kedudukan<=3?rkMedal(e.kedudukan):e.kedudukan)+'</span>'
    +'<span class="rk-nm"><b>'+esc(e.nama)+'</b>'+(sub?'<small>'+esc(sub)+'</small>':'')+'</span>'+pill
    +'<span class="rk-pt">'+nilai+'<small>mata</small></span></button>';
}
function rkpRender(){
  var host=document.getElementById('rk-panel'); if(!host) return;
  var D=_rkpData(); if(!D){ return; }
  var ent=_rkp.ent;
  var senarai=rkSusun(D[ent],_rkp.view,_rkp.jenis);
  var cari=_rkp.q?rkCari(senarai,_rkp.q,_rkpAdmin()):senarai;
  var had=_rkp.q?30:(_rkp.lagi?25:5);
  var h='<div class="rk-bar">'
    +'<div class="rk-grp" role="group" aria-label="Entiti">'+Object.keys(RK_ENT).map(function(k){return _rkpChip('ent',k,RK_ENT[k],ent===k);}).join('')+'</div>'
    +'<div class="rk-grp" role="group" aria-label="Paparan">'+Object.keys(RK_VIEW).map(function(k){return _rkpChip('view',k,RK_VIEW[k],_rkp.view===k);}).join('')+'</div>'
    +'<div class="rk-grp" role="group" aria-label="Jenis sekolah">'+['SEMUA','SR','SM'].map(function(k){return _rkpChip('jenis',k,k==='SEMUA'?'SR+SM':k,_rkp.jenis===k);}).join('')+'</div>'
    +'<div class="rk-grp" role="group" aria-label="Skop aktiviti">'+_rkpChip('skop','TERAS','Teras',_rkp.skop==='TERAS')+_rkpChip('skop','SEMUA','Teras + Luar',_rkp.skop==='SEMUA')+'</div></div>'
    +'<div class="rk-cari"><input type="search" id="rk-q" placeholder="Cari '+RK_ENT[ent].toLowerCase()+'... (nama / sekolah)" value="'+esc(_rkp.q)+'" oninput="rkpCari(this.value)" aria-label="Cari ranking"><button type="button" class="btn bs bsm" onclick="rkpPeraturan()">ℹ Cara pengiraan</button></div>';
  h+='<div class="rk-list">';
  if(!cari.length) h+='<div class="empty" style="padding:1rem;"><div class="ei">📭</div><h3>'+(_rkp.q?'Tiada padanan':'Tiada data')+'</h3></div>';
  cari.slice(0,had).forEach(function(e){ h+=rkpBaris(e); });
  h+='</div>';
  if(!_rkp.q&&cari.length>5) h+='<div style="text-align:center;margin-top:.4rem;"><button type="button" class="btn bs bsm" onclick="_rkp.lagi=!_rkp.lagi;rkpRender()">'+(_rkp.lagi?'▲ Tunjuk 5 teratas':'▼ Tunjuk 25 teratas ('+cari.length+' jumlah)')+'</button></div>';
  h+='<div class="rk-nota">'+cari.length+' '+RK_ENT[ent].toLowerCase()+' · '+RK_VIEW[_rkp.view]+' · '+(_rkp.skop==='TERAS'?'aktiviti teras':'teras + luar')+'</div>';
  host.innerHTML=h;
  if(_rkp.q){ var q=document.getElementById('rk-q'); if(q){ q.focus(); q.setSelectionRange(q.value.length,q.value.length); } }
}
function rkpCari(v){ _rkp.q=v||''; rkpRender(); }
function _rkpAdmin(){ return !!(typeof _sesi!=='undefined'&&_sesi&&_sesi.role==='admin'); }
function rkpPilih(ent,key){
  var D=_rkpData(); if(!D) return;
  var k=decodeURIComponent(key), e=null;
  D[ent].forEach(function(x){ if(x.key===k) e=x; });
  if(e && typeof agButiran==='function') agButiran(e,ent);
}
function rkpPeraturan(){
  if(typeof agPeraturan==='function') agPeraturan();
}
