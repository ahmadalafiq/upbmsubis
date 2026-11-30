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
  h+='</tbody></table></div><div class="rk-nota">'+rows.length+' '+RK_ENT[ent].toLowerCase()+' · * kredit pelibatan hanya dikira bagi program yang ada pencapaian; nilai dalam kurungan = pelibatan sahaja (tiada pencapaian). Klik nama untuk melihat data penilaian.</div>';
  host.innerHTML=h;
  if(_ag.rk.q){ var q=document.getElementById('ag-rk-q'); if(q){ q.focus(); q.setSelectionRange(q.value.length,q.value.length); } }
}
async function agButiranKunci(ent,key){
  var D=await _agRkData(), k=decodeURIComponent(key);
  var e=(D[ent]||[]).filter(function(x){return x.key===k;})[0];
  if(e) agButiran(e,ent);
}
function agPeraturan(){
  var h='<div class="ag-ket"><h4>Bagaimana kedudukan dinilai</h4><ol>'
    +'<li><b>Pencapaian dahulu.</b> Hanya yang <b>ada tempat</b> (pencapaian) disusun mengikut skor; yang tiada pencapaian disenaraikan selepasnya mengikut pelibatan.</li>'
    +'<li><b>Skor</b> = markah pencapaian (JADUAL 6, kedudukan terbaik bagi setiap program + kategori; keputusan berkumpulan dikira sekali) + kredit pelibatan <u>hanya bagi program yang ada pencapaian</u>.</li>'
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
  h+='<div class="rk-nota">* Kredit pelibatan dikira hanya bagi program yang ada pencapaian. Seri: pelibatan semua program → tempat pertama.</div></div>';
  document.getElementById('ag-det-tit').textContent=(ent==='sek'?'🏫 ':ent==='guru'?'👩‍🏫 ':'🎓 ')+'DATA PENILAIAN';
  document.getElementById('ag-det-body').innerHTML=h; openMo('mo-ag-det');
}
