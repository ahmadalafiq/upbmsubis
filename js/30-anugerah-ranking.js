// == ANUGERAH: ranking Sekolah / Guru / Murid (enjin berkongsi js/29) + butiran penilaian =========
var _agRaw={};
async function _agMuatMentah(){
  var th=_agTahun();
  if(_agRaw[th]) return _agRaw[th];
  var d=await _supaDispatch('getAllDataGS',{tahun:th});
  var st={}; (d.programs||[]).forEach(function(p){ st[p['ID']]=String(p['Status']||'').toUpperCase(); });
  var nd=function(r){ return st[r['Program ID']]!=='DRAFT'; };
  _agRaw[th]={pc:(d.pencapaian||[]).filter(nd),py:(d.penyertaan||[]).filter(nd),pg:d.programs||[],kira:{}};
  return _agRaw[th];
}
function _agSkopEnj(){ return _ag.skop==='KESELURUHAN'?'SEMUA':'TERAS'; }
// Tapisan bidang Anugerah: SEMUA | SUKAN | KOKURIKULUM (PBB, BAHASA, SENI, STEM)
function _agBidangOk(p){ return _ag.bidang==='SEMUA' || bidangPadan(p&&p['Bidang'],_ag.bidang); }
async function _agRkData(){
  var m=await _agMuatMentah(), sk=_agSkopEnj(), kk=sk+'|'+_ag.bidang;
  if(!m.kira[kk]){
    var pg=m.pc, py=m.py, prog=m.pg;
    if(_ag.bidang!=='SEMUA'){
      prog=m.pg.filter(_agBidangOk);
      var ok={}; prog.forEach(function(p){ ok[p['ID']]=1; });
      pg=m.pc.filter(function(r){ return ok[r['Program ID']]; });
      py=m.py.filter(function(r){ return ok[r['Program ID']]; });
    }
    m.kira[kk]=rkKiraSemua(sk,pg,py,prog);
  }
  return m.kira[kk];
}
function agBidang(v){
  _ag.bidang=v; _ag.data=null;
  loadAnugerah(false);
}
function agSkop(v){
  _ag.skop=v; _ag.data=null;
  loadAnugerah(false);
}
function _agBarSkop(){
  return '<div class="rk-bar" style="margin-bottom:.5rem;"><div class="rk-grp" role="group" aria-label="Skop aktiviti"><span class="rk-lbl">Aktiviti:</span>'
    +'<button type="button" class="rk-chip'+(_ag.skop==='TERAS'?' on':'')+'" onclick="agSkop(\'TERAS\')">Teras sahaja</button>'
    +'<button type="button" class="rk-chip'+(_ag.skop==='KESELURUHAN'?' on':'')+'" onclick="agSkop(\'KESELURUHAN\')">Keseluruhan (teras + luar)</button></div>'
    +'<div class="rk-grp" role="group" aria-label="Bidang"><span class="rk-lbl">Bidang:</span>'
    +[['SEMUA','Semua'],['SUKAN','Sukan'],['KOKURIKULUM','Kokurikulum']].map(function(b){ return '<button type="button" class="rk-chip'+(_ag.bidang===b[0]?' on':'')+'" onclick="agBidang(\''+b[0]+'\')"'+(b[0]==='KOKURIKULUM'?' title="PBB, Bahasa, Seni, STEM"':'')+'>'+b[1]+'</button>'; }).join('')+'</div></div>';
}
function agRkSet(g,v){ _ag.rk[g]=v; _agRenderIsi(); }
function agRkSort(k){ var r=_ag.rk; if(r.sort===k) r.arah=-r.arah; else { r.sort=k; r.arah=(k==='nama'||k==='sekolah')?1:-1; } _agRenderIsi(); }
function agRkCari(v){ _ag.rk.q=v||''; _agRenderIsi(true); }
function _agRkTh(k,lbl,cls){ cls=cls||'';
  var r=_ag.rk, on=r.sort===k;
  return '<th class="'+(cls||'')+'"><button type="button" class="ag-sort'+(on?' on':'')+'" onclick="agRkSort(\''+k+'\')" title="Susun">'+lbl+(on?(r.arah>0?' ▲':' ▼'):'')+'</button></th>';
}
async function agRkRender(ent){
  var host=document.getElementById('ag-isi'); if(!host) return;
  var r=_ag.rk;
  var D; try{ D=await _agRkData(); }catch(e){ host.innerHTML='<div class="iwarn" style="font-size:.78rem;">⚠ '+esc(e.message)+'</div>'; return; }
  if(_ag.tab!==ent) return;
  var rows=rkSusun(D[ent],r.view,r.jenis);
  if(r.q) rows=rkCari(rows,r.q,true);
  if(r.sort&&r.sort!=='kedudukan'){
    var k=r.sort, a=r.arah;
    rows=rows.slice().sort(function(x,y){ var vx=x[k],vy=y[k]; return (typeof vx==='string'?String(vx).localeCompare(vy):(vx-vy))*a || (x.kedudukan-y.kedudukan); });
  }
  var top=(ent==='sek'?_ag.data&&_ag.data.config&&_ag.data.config.top:_ag.data&&_ag.data.config&&_ag.data.config.guru);
  var n=(top&&top.bilangan)||5;
  var h=_agBarSkop();
  h+='<div class="rk-bar"><div class="rk-grp" role="group" aria-label="Jenis sekolah"><span class="rk-lbl">Jenis:</span>'
    +['SR','SM','SEMUA'].map(function(j){ return '<button type="button" class="rk-chip'+(r.jenis===j?' on':'')+'" onclick="agRkSet(\'jenis\',\''+j+'\')">'+(j==='SEMUA'?'SR + SM':j)+'</button>'; }).join('')+'</div>'
    +'<div class="rk-grp" role="group" aria-label="Paparan"><span class="rk-lbl">Paparan:</span>'
    +Object.keys(RK_VIEW).map(function(v){ return '<button type="button" class="rk-chip'+(r.view===v?' on':'')+'" onclick="agRkSet(\'view\',\''+v+'\')">'+RK_VIEW[v]+'</button>'; }).join('')+'</div>'
    +'<input type="search" id="ag-rk-q" class="rk-q" placeholder="Cari '+RK_ENT[ent].toLowerCase()+'..." value="'+esc(r.q)+'" oninput="agRkCari(this.value)" aria-label="Cari">'
    +'<button type="button" class="btn bs bsm" onclick="agPeraturan()">ℹ Cara penilaian</button></div>';
  h+='<div class="ag-scroll"><table class="ag-tbl ag-rk"><thead>'
    +'<tr><th rowspan="2" class="c">#</th>'+_agRkTh('nama',RK_ENT[ent]).replace('<th','<th rowspan="2"')+(ent!=='sek'?_agRkTh('sekolah','Sekolah').replace('<th','<th rowspan="2"'):'')
    +'<th colspan="3" class="grp">SKOR</th><th colspan="3" class="grp">REKOD</th></tr>'
    +'<tr>'+_agRkTh('penc','Pencapaian','c')+_agRkTh('pelPenc','Pelibatan*','c')+_agRkTh('skor','Jumlah','c')+_agRkTh('t1','Tempat 1','c hm')+_agRkTh('nPenc','Tempat dimenangi','c')+_agRkTh('nProg','Program disertai','c hm')+'</tr></thead><tbody>';
  if(!rows.length) h+='<tr><td colspan="9"><div class="empty" style="padding:1rem;"><div class="ei">📭</div><h3>Tiada rekod</h3></div></td></tr>';
  var kira={}; rows.forEach(function(x){ if(x.hasPenc) kira[x.kedudukan]=(kira[x.kedudukan]||0)+1; });
  rows.forEach(function(x){
    var tinggi=x.hasPenc&&x.kedudukan<=n&&!r.q;
    h+='<tr class="'+(tinggi?'ag-top':'')+(x.hasPenc?'':' ag-pel')+'"><td class="c"><b>'+(x.hasPenc?rkMedal(x.kedudukan):'—')+'</b>'+(kira[x.kedudukan]>1&&x.hasPenc?' <span class="ag-seri" title="Seri">SERI</span>':'')+'</td>'
      +'<td><button type="button" class="ag-nm" onclick="agButiranKunci(\''+ent+'\',\''+encodeURIComponent(x.key)+'\')">'+esc(x.nama)+'</button>'+(x.alias&&x.alias.length?' <span class="ag-lencana" title="Ejaan lain: '+esc(x.alias.join(', '))+'">≈</span>':'')+(ent==='sek'?' <span class="ag-kd">'+esc(x.kod||'')+'</span>':'')+'</td>'
      +(ent!=='sek'?'<td>'+esc(x.sekolah||'—')+'</td>':'')
      +'<td class="c">'+x.penc+'</td><td class="c">'+(x.hasPenc?x.pelPenc:'<span title="Tidak dikira: tiada pencapaian">('+x.pelAll+')</span>')+'</td><td class="c"><b>'+(x.hasPenc?x.skor:x.pelAll)+'</b></td>'
      +'<td class="c hm">'+x.t1+'</td><td class="c">'+x.nPenc+'</td><td class="c hm">'+x.nProg+'</td></tr>';
  });
  h+='</tbody></table></div><div class="rk-nota">'+rows.length+' '+RK_ENT[ent].toLowerCase()+' · * kredit pelibatan dikira bagi program yang ada pencapaian atau program "Hanya Penyertaan"; nilai dalam kurungan = pelibatan sahaja (tiada pencapaian). Klik nama untuk melihat data penilaian.</div>';
  host.innerHTML=h;
  if(_ag.rk.q){ var q=document.getElementById('ag-rk-q'); if(q){ q.focus(); q.setSelectionRange(q.value.length,q.value.length); } }
}
async function agButiranKunci(ent,key){
  var D=await _agRkData(), k=decodeURIComponent(key);
  var e=(D[ent]||[]).filter(function(x){return x.key===k;})[0];
  if(e) agButiran(e,ent);
}
// Grafik cara penilaian: aliran + senario contoh (nilai dikira dengan JADUAL 6 sebenar melalui mPts)
function _agGrafikPenilaian(){
  var P=function(per,t){ return mPts(per,t); };
  var aliran='<div class="agv-flow">'
    +[['1','Pencapaian','Tempat 1–5 bagi setiap program + kategori (berkumpulan dikira sekali)'],
      ['2','Mata JADUAL 6','Ikut peringkat & tempat, cth. Tempat 1 Daerah = '+P('DAERAH','TEMPAT PERTAMA')],
      ['3','+ Kredit pelibatan','Bagi program yang <b>ada pencapaian</b>, atau program <b>Hanya Penyertaan</b> (tiada sekolah mendapat tempat)'],
      ['4','Skor & susunan','Ada pencapaian dahulu; seri → pelibatan semua → Tempat 1 → nama']]
      .map(function(x,i){ return (i?'<div class="agv-arrow" aria-hidden="true">➜</div>':'')+'<div class="agv-step"><span class="agv-n">'+x[0]+'</span><b>'+x[1]+'</b><small>'+x[2]+'</small></div>'; }).join('')
    +'</div>';
  // Senario: setiap bahagian [label, nilai, jenis] — jenis: p=pencapaian, k=kredit dikira, x=pelibatan tidak dikira
  var S=[
    {t:'A · Satu kemenangan di Daerah',d:'Tempat 1 Daerah, dan sertai 2 program Daerah lain tanpa tempat.',
     b:[['Tempat 1 Daerah',P('DAERAH','TEMPAT PERTAMA'),'p'],['Kredit program itu',P('DAERAH','PELIBATAN I'),'k'],['2 program tanpa tempat',2*P('DAERAH','PELIBATAN I'),'x']]},
    {t:'B · Dua kemenangan, peringkat lebih tinggi',d:'Tempat 3 Bahagian + Tempat 2 Daerah.',
     b:[['Tempat 3 Bahagian',P('BAHAGIAN','TEMPAT KETIGA'),'p'],['Kredit Bahagian',P('BAHAGIAN','PELIBATAN I'),'k'],['Tempat 2 Daerah',P('DAERAH','TEMPAT KEDUA'),'p'],['Kredit Daerah',P('DAERAH','PELIBATAN I'),'k']]},
    {t:'C · Banyak penyertaan, tiada tempat',d:'Sertai 5 program Daerah tetapi tiada pencapaian.',
     b:[['5 program tanpa tempat',5*P('DAERAH','PELIBATAN I'),'x']]},
    {t:'D · Pasukan (berkumpulan)',d:'Pasukan 5 murid menang Tempat 1 Daerah.',
     b:[['Tempat 1 Daerah (sekali)',P('DAERAH','TEMPAT PERTAMA'),'p'],['Kredit program itu',P('DAERAH','PELIBATAN I'),'k']]}
  ];
  S.forEach(function(x){ x.skor=x.b.reduce(function(a,b){return a+(b[2]==='x'?0:b[1]);},0); x.jum=x.b.reduce(function(a,b){return a+b[1];},0); x.pel=x.b.reduce(function(a,b){return a+(b[2]==='p'?0:b[1]);},0); });
  var max=Math.max.apply(null,S.map(function(x){return x.jum;}));
  var sen=S.map(function(x){
    var bar=x.b.map(function(b){ return '<span class="agv-seg agv-'+b[2]+'" style="width:'+(b[1]/max*100).toFixed(2)+'%" title="'+esc(b[0])+': '+b[1]+'">'+(b[1]/max>0.09?b[1]:'')+'</span>'; }).join('');
    var ket=x.b.map(function(b){ return '<span class="agv-ki"><i class="agv-'+b[2]+'"></i>'+esc(b[0])+' <b>'+(b[2]==='x'?'('+b[1]+')':b[1])+'</b></span>'; }).join('');
    var hasil=x.skor>0?'Skor <b>'+x.skor+'</b>':'Skor <b>0</b>: disenarai selepas yang ada pencapaian (ikut pelibatan '+x.jum+')';
    return '<div class="agv-sc"><div class="agv-sct"><b>'+esc(x.t)+'</b><span>'+hasil+'</span></div><div class="agv-scd">'+esc(x.d)+'</div><div class="agv-bar">'+bar+'</div><div class="agv-ket">'+ket+'</div></div>';
  }).join('');
  var nota='<div class="agv-nota">'
    +'<b>Susunan contoh:</b> B ('+S[1].skor+') → A ('+S[0].skor+') = D ('+S[3].skor+') → C. A dan D seri pada skor, jadi A di atas kerana jumlah pelibatan semua programnya lebih tinggi ('+S[0].pel+' berbanding '+S[3].pel+'). '
    +'Bagi D, sekolah dikreditkan sekali sahaja, tetapi setiap murid dan guru pembimbing menerima '+S[3].skor+' masing-masing.</div>';
  var leg='<div class="agv-leg"><span><i class="agv-p"></i>Mata pencapaian</span><span><i class="agv-k"></i>Kredit pelibatan dikira</span><span><i class="agv-x"></i>Pelibatan tidak dikira dalam skor (pemecah seri sahaja)</span></div>';
  return '<h4>Gambaran penilaian</h4>'+aliran+'<h4>Contoh senario</h4>'+leg+'<div class="agv-scs">'+sen+'</div>'+nota+_agGrafikRubrik();
}
// Berat rubrik Emas/Perak/Gangsa (daripada konfigurasi semasa)
function _agGrafikRubrik(){
  var c=_ag.data&&_ag.data.config; if(!c||!c.kategori||!c.kategori.berat) return '';
  var w=c.kategori.berat, k=Object.keys(w).filter(function(x){return Number(w[x])>0;}), amb=c.kategori.ambang||{};
  var warna=['#c0392b','#e67e22','#f1c40f','#27ae60','#2980b9','#8e44ad','#7f8c8d'];
  return '<h4>Emas · Perak · Gangsa: berat rubrik</h4><div class="agv-bar agv-rub">'
    +k.map(function(x,i){ return '<span class="agv-seg" style="width:'+Number(w[x])+'%;background:'+warna[i%warna.length]+'" title="'+esc(AG_LABEL[x]||x)+': '+w[x]+'%">'+w[x]+'%</span>'; }).join('')+'</div>'
    +'<div class="agv-ket">'+k.map(function(x,i){ return '<span class="agv-ki"><i style="background:'+warna[i%warna.length]+'"></i>'+esc(AG_LABEL[x]||x)+'</span>'; }).join('')+'</div>'
    +'<div class="agv-scd">Setiap ukuran dibandingkan dengan sekolah lain dalam kohort SR atau SM, kemudian dijumlah ikut berat (skor 0–100).'
    +(c.kategori.mod==='MUTLAK'&&amb.emas!=null?' Kategori: Emas ≥ '+amb.emas+', Perak ≥ '+amb.perak+', Gangsa ≥ '+amb.gangsa+', tertakluk syarat minimum tempat dan program.':' Kategori ditentukan ikut peratus sekolah teratas.')+'</div>';
}
function agPeraturan(){
  var h='<div class="ag-ket">'+_agGrafikPenilaian()+'<h4>Bagaimana kedudukan dinilai</h4><ol>'
    +'<li><b>Pencapaian dahulu.</b> Hanya yang <b>ada tempat</b> (pencapaian) disusun mengikut skor; yang tiada pencapaian disenaraikan selepasnya mengikut pelibatan.</li>'
    +'<li><b>Skor</b> = markah pencapaian (JADUAL 6, kedudukan terbaik bagi setiap program + kategori; keputusan berkumpulan dikira sekali) + kredit pelibatan <u>bagi program yang ada pencapaian</u>, atau program bertanda <b>Hanya Penyertaan</b> (tiada sekolah mendapat tempat).</li>'
    +'<li><b>Seri</b> dipecahkan oleh: jumlah pelibatan semua program → bilangan tempat pertama → nama.</li>'
    +'<li><b>Guru</b> dikreditkan penuh bagi setiap pencapaian yang dibimbing (nama dipecah satu demi satu). Nama dikenal pasti melalui No. KP; jika tiada, nama + sekolah.</li>'
    +'<li><b>Aktiviti:</b> “Teras” tidak termasuk aktiviti luar; “Keseluruhan/Teras + Luar” menambah aktiviti luar (pelibatan luar ikut dasar semasa).</li>'
    +'<li>Mengapa guru di Dashboard tidak muncul dalam Anugerah? Sebelum ini kedua-dua paparan menggunakan kaedah berbeza (Dashboard mengira pelibatan semua program; Anugerah berasaskan pencapaian & skop teras). Kini <b>kedua-duanya menggunakan enjin yang sama</b>; beza hanya jika skop (teras / keseluruhan) dan tahun dipilih berbeza.</li></ol></div>';
  document.getElementById('ag-det-tit').textContent='ℹ CARA PENILAIAN';
  document.getElementById('ag-det-body').innerHTML=h; openMo('mo-ag-det');
}
function agButiran(e,ent){
  var adm=_agAdmin();
  var pen=(e.detail||[]).filter(function(d){return d.src==='penc';}).sort(function(a,b){return b.pts-a.pts||String(a.prog).localeCompare(b.prog);});
  var pel=(e.detail||[]).filter(function(d){return d.src==='pel';}).sort(function(a,b){return String(a.prog).localeCompare(b.prog);});
  var lain=ent==='guru'?'Peserta':'Guru';
  var h='<div class="ag-ket"><div class="ag-hd"><b>'+esc(e.nama)+'</b>'+(ent!=='sek'?'<div>'+esc(e.sekolah||'')+'</div>':'<div>'+esc(e.kod||'')+'</div>')
    +(adm&&e.kp?'<div class="ag-kd">No. KP: '+esc(e.kp)+'</div>':'')+(e.alias&&e.alias.length?'<div class="ag-kd">Ejaan lain: '+esc(e.alias.join(', '))+'</div>':'')+'</div>'
    +'<div class="ag-kira"><span><b>'+e.penc+'</b>pencapaian</span><span>+</span><span><b>'+e.pelPenc+'</b>pelibatan*</span><span>=</span><span class="jml"><b>'+e.skor+'</b>skor</span><span class="kecil">Pelibatan semua program: '+e.pelAll+'</span></div>'
    +'<h4>Pencapaian dikira ('+pen.length+')</h4>';
  h+=pen.length?'<div class="tw"><table class="ag-tbl"><thead><tr><th>Program</th><th>Kategori</th><th>Peringkat</th><th>Tempat</th><th>'+lain+'</th><th class="c">Markah</th></tr></thead><tbody>'
    +pen.map(function(d){ return '<tr><td>'+esc(d.prog)+(d.luar?' <span class="ag-lencana">LUAR</span>':'')+'</td><td>'+esc(d.kat||'—')+'</td><td>'+esc(d.per||'—')+'</td><td>'+esc(d.tempat)+'</td><td>'+esc(String(ent==='guru'?d.pes:d.guru||'').split('|').map(function(x){return x.trim();}).filter(Boolean).join(', ')||'—')+'</td><td class="c"><b>'+d.pts+'</b></td></tr>'; }).join('')
    +'</tbody></table></div>':'<div class="rk-nota">Tiada pencapaian — disenaraikan mengikut pelibatan sahaja.</div>';
  h+='<h4>Pelibatan ('+pel.length+')</h4>';
  h+=pel.length?'<div class="tw"><table class="ag-tbl"><thead><tr><th>Program</th><th>Peringkat</th><th class="c">Kredit</th><th class="c">Dikira dalam skor?</th></tr></thead><tbody>'
    +pel.map(function(d){ return '<tr class="'+(d.kira?'':'ag-pel')+'"><td>'+esc(d.prog)+(d.luar?' <span class="ag-lencana">LUAR</span>':'')+'</td><td>'+esc(d.per||'—')+'</td><td class="c">'+d.pts+'</td><td class="c">'+(d.kira?'✔ ya (ada pencapaian)':'— tidak (digunakan hanya untuk seri)')+'</td></tr>'; }).join('')
    +'</tbody></table></div>':'<div class="rk-nota">Tiada rekod pelibatan.</div>';
  h+='<div class="rk-nota">* Kredit pelibatan dikira bagi program yang ada pencapaian atau program "Hanya Penyertaan". Seri: pelibatan semua program → tempat pertama.</div></div>';
  document.getElementById('ag-det-tit').textContent=(ent==='sek'?'🏫 ':ent==='guru'?'👩‍🏫 ':'🎓 ')+'DATA PENILAIAN';
  document.getElementById('ag-det-body').innerHTML=h; openMo('mo-ag-det');
}
