// == ANALISIS (admin sahaja): tapis program -> KPI + pivot bermakna + eksport Excel =========================
var _an={data:null,tahun:null,f:{bidang:'',peringkat:'',status:'',aktiviti:'TERAS',sasaran:'',bulan:'',kategori:'',jenis:''},memuat:false};
var AN_BULAN=['Jan','Feb','Mac','Apr','Mei','Jun','Jul','Ogo','Sep','Okt','Nov','Dis'];
function _anAdmin(){ return !!(typeof _sesi!=='undefined'&&_sesi&&_sesi.role==='admin'); }
function _anU(s){ return String(s==null?'':s).toUpperCase().trim(); }
function _anPct(a,b){ return b?Math.round(a*100/b)+'%':'—'; }

async function loadAnalisis(bust){
  if(!_anAdmin()) return;
  var host=document.getElementById('an-isi'); if(!host) return;
  _an.memuat=true; host.innerHTML=ldInline('Memuatkan data analisis...');
  try{
    var th=(typeof _selTahun!=='undefined'&&Number(_selTahun))?Number(_selTahun):new Date().getFullYear();
    if(bust||!_an.data||_an.tahun!==th){
      var d=await _supaDispatch('getAllDataGS',{tahun:th});
      _an.data={pg:d.programs||[],py:d.penyertaan||[],pc:d.pencapaian||[]}; _an.tahun=th;
    }
    anRender();
  }catch(e){ host.innerHTML='<div class="iwarn" style="font-size:.78rem;">⚠ '+esc(e.message)+'</div>'; }
  finally{ _an.memuat=false; }
}
function anSet(k,v){ _an.f[k]=v; anRender(); }
function anReset(){ _an.f={bidang:'',peringkat:'',status:'',aktiviti:'TERAS',sasaran:'',bulan:'',kategori:'',jenis:''}; anRender(); }

// Tapis -> {pg,py,pc} mengikut penapis (program dahulu; baris ikut program; jenis sekolah ikut sekolah baris)
function anTapis(data,f){
  var pg=data.pg.filter(function(p){
    if(_anU(p['Status'])==='DRAFT') return false;
    var luar=p['Aktiviti Luar']===true;
    if(f.aktiviti==='TERAS'&&luar) return false; if(f.aktiviti==='LUAR'&&!luar) return false;
    if(f.bidang&&!bidangPadan(p['Bidang'],f.bidang)) return false;
    if(f.peringkat&&_anU(p['Peringkat'])!==f.peringkat) return false;
    if(f.status&&_anU(p['Status'])!==f.status) return false;
    if(f.kategori&&_anU(p['Kategori'])!==f.kategori) return false;
    if(f.sasaran&&String(p['Sasaran']||'SR,SM').split(',').map(_anU).indexOf(f.sasaran)<0) return false;
    if(f.bulan){ var d=new Date(p['Tarikh']); if(isNaN(d.getTime())||String(d.getMonth()+1)!==f.bulan) return false; }
    return true;
  });
  var ok={}; pg.forEach(function(p){ ok[p['ID']]=1; });
  var js=function(r){ return !f.jenis||_jenisSekolah(r['Nama Sekolah'])===f.jenis; };
  return {perinci:!!(f.bidang||f.peringkat), pg:pg, py:data.py.filter(function(r){return ok[r['Program ID']]&&js(r);}), pc:data.pc.filter(function(r){return ok[r['Program ID']]&&js(r);})};
}
function _anPes(r){ return (typeof _rkKp==='function'&&_rkKp(r['No KP Peserta']))||_anU(r['Nama Peserta']); }

// Hasilkan senarai pivot [{id,tajuk,nota,cols:[],rows:[[]],bar:idxLajurBar}] daripada data bertapis
function anBina(T){
  var pg=T.pg, py=T.py, pc=T.pc.filter(function(r){return r['Tempat']&&_anU(r['Kategori'])!=='KESELURUHAN';});
  var pgM={}; pg.forEach(function(p){pgM[p['ID']]=p;});
  var progSek={}, progPes={}, progPc={};
  py.forEach(function(r){ var id=r['Program ID']; (progSek[id]=progSek[id]||{})[_anU(r['Nama Sekolah'])]=1; if(r['Nama Peserta']) (progPes[id]=progPes[id]||{})[_anPes(r)]=1; });
  pc.forEach(function(r){ var id=r['Program ID']; progPc[id]=(progPc[id]||0)+1; (progSek[id]=progSek[id]||{})[_anU(r['Nama Sekolah'])]=1; });
  function kumpul(keyFn,ordFn){
    var g={};
    pg.forEach(function(p){
      var k=keyFn(p); if(k==null||k==='') k='—';
      var o=g[k]||(g[k]={k:k,prog:0,sek:{},pes:{},penc:0,jaya:0,t1:0});
      o.prog++; Object.keys(progSek[p['ID']]||{}).forEach(function(s){o.sek[s]=1;}); Object.keys(progPes[p['ID']]||{}).forEach(function(s){o.pes[s]=1;});
      o.penc+=progPc[p['ID']]||0; if(progPc[p['ID']]) o.jaya++;
    });
    pc.forEach(function(r){ var p=pgM[r['Program ID']]; if(!p) return; var k=keyFn(p); if(k==null||k==='') k='—'; if(g[k]&&_tempatRank(r['Tempat'])===1) g[k].t1++; });
    var a=Object.keys(g).map(function(k){return g[k];});
    a.sort(ordFn||function(x,y){return y.prog-x.prog||String(x.k).localeCompare(y.k);});
    return a.map(function(o){ return [o.k,o.prog,Object.keys(o.sek).length,Object.keys(o.pes).length,o.penc,o.t1,_anPct(o.jaya,o.prog)]; });
  }
  var colsK=['Program','Sekolah','Murid','Tempat dimenangi','Tempat 1','Kadar kemenjadian*'];
  var out=[];

  // Perincian setiap program (dipapar apabila Bidang/Peringkat ditapis, cth. SUKAN + BAHAGIAN):
  // sekolah menyertai + bilangan guru & murid unik mengikut jantina. Kiraan agregat sahaja, tiada data peribadi.
  if(T.perinci){
    var pd={};
    pg.forEach(function(p){ pd[p['ID']]={sek:{},gL:{},gP:{},gT:{},mL:{},mP:{},mT:{}}; });
    var jtK=function(j){ j=_anU(j).charAt(0); return j==='L'?'L':(j==='P'?'P':'T'); };
    py.forEach(function(r){
      var o=pd[r['Program ID']]; if(!o) return;
      var sn=String(r['Nama Sekolah']||'').trim(); if(sn) o.sek[_anU(sn)]=o.sek[_anU(sn)]||sn;
      if(r['Nama Peserta']){ var pk=_anPes(r); delete o.mT[pk]; if(!o.mL[pk]&&!o.mP[pk]) o['m'+jtK(r['Jantina Peserta'])][pk]=1; }
      var gs=_rkPecahGuru(r['Nama Guru'],r['No KP Guru']), gj=String(r['Jantina Guru']||'').split('|');
      gs.forEach(function(g,i){ var k=g.kp||_anU(g.nama)+'|'+_anU(sn); var j=jtK(gj.length===gs.length?gj[i]:(gj.length===1?gj[0]:''));
        if(o.gL[k]||o.gP[k]) return; if(j!=='T'){ delete o.gT[k]; o['g'+j][k]=1; } else o.gT[k]=1; });
    });
    pc.forEach(function(r){ var o=pd[r['Program ID']]; var sn=String(r['Nama Sekolah']||'').trim(); if(o&&sn) o.sek[_anU(sn)]=o.sek[_anU(sn)]||sn; });
    var n=function(x){ return Object.keys(x).length; }, tot=[0,0,0,0,0,0,0], rowsP=[], sekP=[];
    pg.slice().sort(function(a,b){ return String(a['Tarikh']||'').localeCompare(String(b['Tarikh']||''))||String(a['Nama Program']).localeCompare(String(b['Nama Program'])); }).forEach(function(p){
      var o=pd[p['ID']], sk=Object.keys(o.sek).sort().map(function(k){return o.sek[k];});
      var v=[sk.length,n(o.gL),n(o.gP),n(o.gL)+n(o.gP)+n(o.gT),n(o.mL),n(o.mP),n(o.mL)+n(o.mP)+n(o.mT)];
      v.forEach(function(x,i){ tot[i]+=x; });
      rowsP.push([p['Nama Program'],fd(p['Tarikh'])].concat(v)); sekP.push(sk);
    });
    if(rowsP.length) rowsP.push(['JUMLAH',''].concat(tot));
    out.push({id:'perincian',tajuk:'Perincian Program: Sekolah, Guru & Murid',lebar:true,sek:sekP,
      nota:'Tekan nama program untuk lihat senarai sekolah menyertai. Bilangan guru dan murid unik mengikut jantina; Jumlah termasuk yang tiada data jantina. Baris JUMLAH ialah hasil tambah setiap program (seorang guru/murid dalam dua program dikira dua kali).',
      cols:['Program','Tarikh','Bil. sekolah','Guru L','Guru P','Jumlah guru','Murid L','Murid P','Jumlah murid'],rows:rowsP});
  }
  // Pencapaian setiap program: apa tempat dimenangi, sekolah & murid (nama sahaja, tiada No. KP)
  var pcAll=T.pc.filter(function(r){return r['Tempat'];}), pcByP={};
  pcAll.forEach(function(r){ (pcByP[r['Program ID']]=pcByP[r['Program ID']]||[]).push(r); });
  var KAT_ORD=['INDIVIDU LELAKI','INDIVIDU PEREMPUAN','BERKUMPULAN LELAKI','BERKUMPULAN PEREMPUAN','TERBUKA INDIVIDU','TERBUKA BERKUMPULAN','TERBUKA','KESELURUHAN'];
  var rowsC=[], detC=[], flatC=[];
  pg.filter(function(p){return pcByP[p['ID']];}).sort(function(a,b){ return String(a['Tarikh']||'').localeCompare(String(b['Tarikh']||''))||String(a['Nama Program']).localeCompare(String(b['Nama Program'])); }).forEach(function(p){
    var g={}, ord=[];
    pcByP[p['ID']].forEach(function(r){
      var kat=_anU(r['Kategori'])||'—', tm=_anU(r['Tempat']), sn=String(r['Nama Sekolah']||'').trim(), k=kat+'|'+tm+'|'+_anU(sn);
      var o=g[k]; if(!o){ o=g[k]={kat:kat,tempat:tm,sek:sn,guru:{},mur:[]}; ord.push(k); }
      _rkPecahGuru(r['Nama Guru'],'').forEach(function(x){ if(x.nama) o.guru[String(x.nama).trim()]=1; });
      var nm=String(r['Nama Peserta']||'').trim(); if(nm&&o.mur.indexOf(nm)<0) o.mur.push(nm);
    });
    var it=ord.map(function(k){return g[k];}).sort(function(a,b){ var ia=KAT_ORD.indexOf(a.kat),ib=KAT_ORD.indexOf(b.kat); return (ia<0?50:ia)-(ib<0?50:ib)||a.kat.localeCompare(b.kat)||_tempatRank(a.tempat)-_tempatRank(b.tempat)||a.sek.localeCompare(b.sek); });
    var bukanK=it.filter(function(o){return o.kat!=='KESELURUHAN';});
    var sekM={}; it.forEach(function(o){ if(o.sek) sekM[_anU(o.sek)]=1; });
    var nMur=0; it.forEach(function(o){ nMur+=o.mur.length; });
    var ksl=it.filter(function(o){return o.kat==='KESELURUHAN'&&_tempatRank(o.tempat)===1;}).map(function(o){return o.sek;});
    rowsC.push([p['Nama Program'],fd(p['Tarikh']),_anU(p['Peringkat']),bukanK.length,bukanK.filter(function(o){return _tempatRank(o.tempat)===1;}).length,Object.keys(sekM).length,nMur,ksl.join(', ')||'—']);
    var h='', kini=null;
    it.forEach(function(o){
      if(o.kat!==kini){ if(kini!==null) h+='</ul>'; kini=o.kat; h+='<div class="an-pc-kat">'+esc(o.kat)+'</div><ul class="an-pc">'; }
      var gr=Object.keys(o.guru);
      h+='<li><span class="an-pc-t r'+Math.min(_tempatRank(o.tempat),4)+'">'+esc(o.tempat)+'</span><div><b>'+esc(o.sek||'—')+'</b>'
        +(o.mur.length?'<div class="an-pc-m">'+o.mur.map(function(m){return '<span>'+esc(m)+'</span>';}).join('')+'</div>':'')
        +(gr.length?'<div class="rk-nota" style="margin:.15rem 0 0">Guru: '+esc(gr.join(', '))+'</div>':'')+'</div></li>';
      flatC.push([p['Nama Program'],fd(p['Tarikh']),_anU(p['Peringkat']),o.kat,o.tempat,o.sek,o.mur.join('; '),gr.join('; ')]);
    });
    detC.push(h+(kini!==null?'</ul>':''));
  });
  out.push({id:'pencapaian',tajuk:'Pencapaian Program: Tempat, Sekolah & Murid',lebar:true,det:detC,flat:flatC,
    nota:'Program yang ada sekurang-kurangnya satu pencapaian. Tekan nama program untuk lihat tempat yang dimenangi mengikut kategori, sekolah, murid dan guru pengiring. "Tempat" tidak termasuk kategori Keseluruhan.',
    cols:['Program','Tarikh','Peringkat','Tempat','Tempat 1','Sekolah menang','Murid menang','Johan keseluruhan'],rows:rowsC,bar:3});

  out.push({id:'bidang',tajuk:'Mengikut Bidang',cols:['Bidang'].concat(colsK),rows:kumpul(function(p){return _anU(p['Bidang']);}),bar:1});
  out.push({id:'peringkat',tajuk:'Mengikut Peringkat',cols:['Peringkat'].concat(colsK),rows:kumpul(function(p){return _anU(p['Peringkat']);},function(x,y){var o=['SEKOLAH','ZON','DAERAH','BAHAGIAN','NEGERI','KEBANGSAAN','ANTARABANGSA'];return o.indexOf(x.k)-o.indexOf(y.k);}),bar:1});
  out.push({id:'bulan',tajuk:'Mengikut Bulan',cols:['Bulan'].concat(colsK),rows:kumpul(function(p){var d=new Date(p['Tarikh']);return isNaN(d.getTime())?'—':String(d.getMonth()+1).padStart(2,'0')+' '+AN_BULAN[d.getMonth()];},function(x,y){return String(x.k).localeCompare(y.k);}),bar:1});
  out.push({id:'kategori',tajuk:'Individu vs Berkumpulan',cols:['Kategori'].concat(colsK),rows:kumpul(function(p){return _anU(p['Kategori']);}),bar:1});

  // Liputan sekolah SR/SM
  var sekAda={}; Object.keys(progSek).forEach(function(id){Object.keys(progSek[id]).forEach(function(s){sekAda[s]=1;});});
  var semua=(_SEKOLAH_STATIK||[]).filter(function(s){return s.kod!=='Y044'&&!/^PPD\b/i.test(s.nama);});
  var lip={SR:{j:0,a:0},SM:{j:0,a:0}}, belum=[];
  semua.forEach(function(s){ var j=_jenisSekolah(s.nama); lip[j].j++; if(sekAda[_anU(s.nama)]) lip[j].a++; else belum.push(s.nama); });
  out.push({id:'liputan',tajuk:'Liputan Sekolah (menyertai / jumlah)',cols:['Jenis','Jumlah sekolah','Menyertai','Belum menyertai','Liputan'],bar:4,
    rows:['SR','SM'].map(function(j){return [j==='SR'?'Sekolah Rendah':'Sekolah Menengah',lip[j].j,lip[j].a,lip[j].j-lip[j].a,_anPct(lip[j].a,lip[j].j)];}).concat([['Jumlah',lip.SR.j+lip.SM.j,lip.SR.a+lip.SM.a,belum.length,_anPct(lip.SR.a+lip.SM.a,lip.SR.j+lip.SM.j)]])});

  // Matriks Bidang x Jenis sekolah (bilangan sekolah unik)
  var bm={};
  pg.forEach(function(p){ var b=_anU(p['Bidang'])||'—'; var o=bm[b]||(bm[b]={SR:{},SM:{}}); Object.keys(progSek[p['ID']]||{}).forEach(function(s){ o[_jenisSekolah(s)][s]=1; }); });
  out.push({id:'matriks',tajuk:'Bidang × Jenis Sekolah (bilangan sekolah menyertai)',cols:['Bidang','SR','SM','Jumlah'],
    rows:Object.keys(bm).sort().map(function(b){var a=Object.keys(bm[b].SR).length,c=Object.keys(bm[b].SM).length;return [b,a,c,a+c];}),bar:3});

  // Jantina peserta x peringkat
  var jp={}, pesSeen={};
  py.forEach(function(r){ if(!r['Nama Peserta']) return; var p=pgM[r['Program ID']]||{}; var per=_anU(p['Peringkat'])||'—', jt=_anU(r['Jantina Peserta'])||'TIADA'; var uk=_anPes(r)+'|'+r['Program ID']; if(pesSeen[uk]) return; pesSeen[uk]=1; var o=jp[per]||(jp[per]={L:0,P:0,T:0}); if(jt.charAt(0)==='L') o.L++; else if(jt.charAt(0)==='P') o.P++; else o.T++; });
  out.push({id:'jantina',tajuk:'Penyertaan Murid: Jantina × Peringkat',cols:['Peringkat','Lelaki','Perempuan','Tiada data','Jumlah'],
    rows:Object.keys(jp).sort().map(function(k){var o=jp[k];return [k,o.L,o.P,o.T,o.L+o.P+o.T];}),bar:4});

  // Tindakan: program tiada penyertaan / tiada pencapaian
  var tp=pg.filter(function(p){return !Object.keys(progSek[p['ID']]||{}).length;});
  var tc=pg.filter(function(p){return Object.keys(progSek[p['ID']]||{}).length&&!progPc[p['ID']]&&p['Hanya Penyertaan']!==true;});
  out.push({id:'tindakan',tajuk:'Perlu Tindakan',nota:'Program tanpa penyertaan, atau ada penyertaan tetapi belum direkod pencapaian. Program bertanda "Hanya Penyertaan" (tiada sekolah mendapat tempat) tidak disenaraikan.',cols:['Program','Bidang','Peringkat','Tarikh','Isu'],
    rows:tp.map(function(p){return [p['Nama Program'],p['Bidang'],p['Peringkat'],fd(p['Tarikh']),'Tiada penyertaan'];}).concat(tc.map(function(p){return [p['Nama Program'],p['Bidang'],p['Peringkat'],fd(p['Tarikh']),'Belum ada pencapaian'];}))});
  out.push({id:'belum',tajuk:'Sekolah Belum Menyertai ('+belum.length+')',nota:'Sekolah yang tiada rekod penyertaan atau pencapaian dalam penapis semasa.',cols:['Sekolah','Jenis'],rows:belum.sort().map(function(n){return [n,_jenisSekolah(n)];})});

  var uSek=Object.keys(sekAda).length, uPes={}, uGuru={};
  py.forEach(function(r){ if(r['Nama Peserta']) uPes[_anPes(r)]=1; _rkPecahGuru(r['Nama Guru'],r['No KP Guru']).forEach(function(g){uGuru[g.kp||_anU(g.nama)]=1;}); });
  var jaya=pg.filter(function(p){return progPc[p['ID']];}).length, t1=pc.filter(function(r){return _tempatRank(r['Tempat'])===1;}).length;
  out.kpi=[['Program',pg.length],['Sekolah menyertai',uSek+' / '+semua.length],['Liputan sekolah',_anPct(uSek,semua.length)],['Murid unik',Object.keys(uPes).length],['Guru unik',Object.keys(uGuru).length],['Tempat dimenangi',pc.length],['Tempat pertama',t1],['Hanya penyertaan',pg.filter(function(p){return p['Hanya Penyertaan']===true&&!progPc[p['ID']];}).length],['Kadar kemenjadian*',_anPct(jaya,pg.length)]];
  return out;
}

function _anSel(id,lbl,opts,val){
  return '<label class="an-f"><span>'+lbl+'</span><select onchange="anSet(\''+id+'\',this.value)">'+opts.map(function(o){var v=Array.isArray(o)?o[0]:o,t=Array.isArray(o)?o[1]:o;return '<option value="'+esc(v)+'"'+(String(val)===String(v)?' selected':'')+'>'+esc(t)+'</option>';}).join('')+'</select></label>';
}
function _anJadual(P){
  var max=0; if(P.bar!=null) P.rows.forEach(function(r){var n=Number(r[P.bar]);if(isFinite(n)&&n>max)max=n;});
  var h='<div class="card mb2 an-p" id="an-p-'+P.id+'"'+(P.lebar?' style="grid-column:1/-1"':'')+'><div class="ch"><div class="dot"></div>'+esc(P.tajuk.toUpperCase())+'</div>'+(P.nota?'<div class="rk-nota" style="margin:0 0 .4rem;">'+esc(P.nota)+'</div>':'')+'<div class="ag-scroll" style="max-height:'+(P.lebar?'520':'340')+'px;"><table class="ag-tbl ag-rk"><thead><tr>'+P.cols.map(function(c){ return '<th class="c">'+esc(c)+'</th>';}).join('')+'</tr></thead><tbody>';
  if(!P.rows.length) h+='<tr><td colspan="'+P.cols.length+'" class="rk-nota" style="padding:.8rem;">Tiada data bagi penapis ini.</td></tr>';
  P.rows.forEach(function(r,ri){ var sk=P.sek&&P.sek[ri], dt=P.det&&P.det[ri]; h+='<tr>'+r.map(function(v,i){
    if(i===P.bar&&max>0){ var w=Math.round(Number(v)/max*100); return '<td class="c an-bar"><i style="width:'+w+'%"></i><b>'+esc(v)+'</b></td>'; }
    if(!i&&(sk||dt)) return '<td><button type="button" class="an-prog" aria-expanded="false" onclick="anTogSek(this)">'+esc(v)+' <span>▸</span></button></td>';
    return '<td'+(i?' class="c"':'')+'>'+(i?esc(v):esc(v).replace(/,\s*/g,', '))+'</td>'; }).join('')+'</tr>';
    if(dt) h+='<tr class="an-sek an-pcd" hidden><td colspan="'+P.cols.length+'"><div class="an-pcw">'+dt+'</div></td></tr>';
    if(sk) h+='<tr class="an-sek" hidden><td colspan="'+P.cols.length+'">'+(sk.length?'<b>Sekolah menyertai ('+sk.length+')</b><ol>'+sk.map(function(x){return '<li>'+esc(x)+'</li>';}).join('')+'</ol>':'<span class="rk-nota">Tiada sekolah menyertai.</span>')+'</td></tr>'; });
  return h+'</tbody></table></div></div>';
}
function anTogSek(b){ var tr=b.closest('tr').nextElementSibling; if(!tr||!tr.classList.contains('an-sek')) return; var buka=tr.hidden; tr.hidden=!buka; b.setAttribute('aria-expanded',buka?'true':'false'); b.querySelector('span').textContent=buka?'▾':'▸'; }
function anRender(){
  var host=document.getElementById('an-isi'); if(!host||!_an.data) return;
  var f=_an.f, d=_an.data;
  var uniq=function(k){var o={};d.pg.forEach(function(p){if(p[k])o[_anU(p[k])]=1;});return Object.keys(o).sort();};
  var T=anTapis(d,f), P=anBina(T);
  var h='<div class="card mb2"><div class="ch"><div class="dot"></div>PENAPIS PROGRAM <span class="ml rk-nota" style="margin:0">Tahun '+_an.tahun+'</span></div><div class="an-filt">'
    +_anSel('aktiviti','Aktiviti',[['TERAS','Teras'],['LUAR','Luar sahaja'],['','Teras + Luar']],f.aktiviti)
    +_anSel('bidang','Bidang',[['','Semua']].concat(bidangPilihanTapis(uniq('Bidang'))),f.bidang)
    +_anSel('peringkat','Peringkat',[['','Semua']].concat(uniq('Peringkat').sort(function(x,y){var o=['SEKOLAH','DAERAH','BAHAGIAN','NEGERI','KEBANGSAAN','ANTARABANGSA'],i=o.indexOf(x),j=o.indexOf(y);return (i<0?99:i)-(j<0?99:j);})),f.peringkat)
    +_anSel('status','Status',[['','Semua']].concat(uniq('Status').filter(function(s){return s!=='DRAFT';})),f.status)
    +_anSel('kategori','Kategori',[['','Semua']].concat(uniq('Kategori')),f.kategori)
    +_anSel('sasaran','Sasaran',[['','Semua'],['SR','Sekolah Rendah'],['SM','Sekolah Menengah']],f.sasaran)
    +_anSel('jenis','Jenis sekolah',[['','SR + SM'],['SR','SR'],['SM','SM']],f.jenis)
    +_anSel('bulan','Bulan',[['','Semua']].concat(AN_BULAN.map(function(b,i){return [String(i+1),b];})),f.bulan)
    +'<div class="an-act"><button type="button" class="btn bs bsm" onclick="anReset()">↺ Set semula</button><button type="button" class="btn bp bsm" onclick="anEksport()">⬇ Eksport Excel (pivot)</button><button type="button" class="btn bs bsm" onclick="anMuatSemula()">⟳ Muat semula</button></div></div></div>';
  h+='<div class="an-kpi">'+P.kpi.map(function(k){return '<div class="an-k"><b>'+esc(k[1])+'</b><span>'+esc(k[0])+'</span></div>';}).join('')+'</div>';
  h+='<div class="rk-nota" style="margin:-.2rem 0 .6rem;">* Kadar kemenjadian = peratus program yang ada sekurang-kurangnya satu pencapaian (tempat). Program DRAFT tidak dikira. Program "Hanya Penyertaan" dikira sebagai program tanpa pencapaian.</div>';
  h+='<div class="an-grid">'+P.map(_anJadual).join('')+'</div>';
  host.innerHTML=h; _an.pivot=P;
}
function anMuatSemula(){ cBust(); loadAnalisis(true); }
function anEksport(){
  if(typeof XLSX==='undefined'){ toast('Pustaka Excel tidak dimuatkan.','er'); return; }
  var P=_an.pivot||anBina(anTapis(_an.data,_an.f)), wb=XLSX.utils.book_new(), f=_an.f;
  var ringk=[['ANALISIS PROGRAM UPBM SUBIS — TAHUN '+_an.tahun],['Penapis',Object.keys(f).map(function(k){return k+'='+(f[k]||'semua');}).join('; ')],[]].concat(P.kpi);
  XLSX.utils.book_append_sheet(wb,XLSX.utils.aoa_to_sheet(ringk),'Ringkasan');
  P.forEach(function(x){ XLSX.utils.book_append_sheet(wb,XLSX.utils.aoa_to_sheet([x.cols].concat(x.rows)),x.tajuk.replace(/[\\\/\?\*\[\]:]/g,'').slice(0,31));
    if(x.sek){ var ss=[['Program','Tarikh','Sekolah menyertai']]; x.sek.forEach(function(sk,k){ sk.forEach(function(nm){ ss.push([x.rows[k][0],x.rows[k][1],nm]); }); }); XLSX.utils.book_append_sheet(wb,XLSX.utils.aoa_to_sheet(ss),'Sekolah Menyertai Program'); }
    if(x.flat) XLSX.utils.book_append_sheet(wb,XLSX.utils.aoa_to_sheet([['Program','Tarikh','Peringkat','Kategori','Tempat','Sekolah','Murid','Guru']].concat(x.flat)),'Senarai Pemenang'); });
  XLSX.writeFile(wb,'Analisis_UPBM_Subis_'+_an.tahun+'.xlsx');
}
// Spesifikasi dokumen untuk modul Laporan (tab Daerah): ringkasan + pivot utama
function anSpec(data,tahun,f){
  var P=anBina(anTapis(data,f||{aktiviti:'TERAS',bidang:'',peringkat:'',status:'',kategori:'',sasaran:'',jenis:'',bulan:''}));
  var S=[{t:'title',title:'LAPORAN DAERAH — ANALISIS PROGRAM',sub:['UPBM Subis','Tahun: '+tahun]}];
  S.push({t:'sec',text:'1. Petunjuk Utama'});
  S.push({t:'table',cols:[{h:'Petunjuk',w:5},{h:'Nilai',w:2,a:'c'}],rows:P.kpi});
  var n=1;
  P.forEach(function(x){
    if(x.id==='belum'&&x.rows.length>60){ S.push({t:'sec',text:(++n)+'. '+x.tajuk}); S.push({t:'para',label:'Senarai',text:x.rows.map(function(r){return r[0];}).join('\n')}); return; }
    S.push({t:'sec',text:(++n)+'. '+x.tajuk});
    if(x.nota) S.push({t:'note',text:x.nota});
    S.push({t:'table',cols:x.cols.map(function(c,i){return {h:c,w:i?1.5:(x.id==='tindakan'||x.id==='belum'?5:3),a:i?'c':'l'};}),rows:x.rows.length?x.rows:[x.cols.map(function(_,i){return i?'':'Tiada data';})]});
  });
  S.push({t:'note',text:'* Kadar kemenjadian = peratus program yang ada sekurang-kurangnya satu pencapaian. Aktiviti teras sahaja; program DRAFT tidak dikira. Program "Hanya Penyertaan" dikira sebagai program tanpa pencapaian.'});
  return S;
}
