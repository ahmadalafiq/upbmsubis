const fs=require('fs');let src=fs.readFileSync('/tmp/t/sim2.js','utf8');
// guna semula pembina jsdom daripada sim2 sehingga selepas beforeParse; ganti badan ujian
let head=src.slice(0,src.indexOf(" await sleep(1800);"));
head=head.replace("url:'file://'+dir+'/index.html'","url:'http://localhost/index.html'")
 .replace("fetch(url){if(url.startsWith('file://'))","fetch(url){if(url.startsWith('http://localhost/'))return Promise.resolve(fs.readFileSync(path.join(dir,decodeURIComponent(url.replace('http://localhost/','').split('?')[0]))));if(url.startsWith('file://'))");
const body=`
 await sleep(1800);const w=dom.window,d=w.document;const fs=require('fs');
 const css05=fs.readFileSync(dir+'/css/05-ux.css','utf8'),css1=fs.readFileSync(dir+'/css/01-base.css','utf8');
 const nos=(s)=>s.split(' ').join('').split(String.fromCharCode(10)).join('');
 // ===== PUNCA SHAKE: CSS =====
 ok(nos(css05).indexOf('body.modal-open{overflow:visible!important')>=0,'CSS: kunci skrol body dibuang (overflow:visible) — tiada bar skrol berubah / reflow skrin utama');
 ok(nos(css05).indexOf('backdrop-filter:none!important')>=0,'CSS: backdrop-filter dimatikan (tiada render semula latar)');
 ok(nos(css05).indexOf('overscroll-behavior:contain')>=0,'CSS: overscroll-behavior:contain pada modal (latar tidak tergulung)');
 // ===== SIZE MODAL SERAGAM =====
 const mos=Array.prototype.slice.call(d.querySelectorAll('.mo'));const kelas={s:0,m:0,l:0},salah=[];
 mos.forEach(m=>{const md=m.querySelector(':scope > .md');if(!md)return;const cl=md.classList;const jml=['md-s','md-m','md-max'].filter(x=>cl.contains(x)).length;
   if(jml!==1||(md.getAttribute('style')||'').indexOf('width')>=0)salah.push(m.id);else{if(cl.contains('md-s'))kelas.s++;else if(cl.contains('md-m'))kelas.m++;else kelas.l++;}});
 ok(salah.length===0,'semua modal guna tepat satu kelas saiz (S/M/L) tanpa lebar sebaris'+(salah.length?': '+salah.join(','):''));
 ok(kelas.s===5&&kelas.m===11&&kelas.l===5,'taburan saiz: S='+kelas.s+' M='+kelas.m+' L='+kelas.l);
 ok(nos(css05).indexOf('.md.md-s{width:min(460px')>=0&&nos(css05).indexOf('.md.md-m{width:min(800px')>=0,'CSS: S=460px, M=800px');
 ok(!!d.querySelector('#mo-rum .md.md-max .md-max-head')&&!!d.getElementById('rum-tit')&&!!d.querySelector('#mo-rum #rum-body.md-max-body'),'mo-rum ditukar kepada modal kerja besar (L) dengan struktur kepala/badan/kaki');
 ok(fs.readFileSync(dir+'/js/05-pencapaian-rumusan.js','utf8').indexOf('class="md md-m"')>=0,'modal dinamik pengesahan pencapaian: saiz M');
 // ===== SKRIN UTAMA TIDAK DIBINA SEMULA SEMASA MODAL DIBUKA =====
 w.eval("_SEKOLAH_STATIK=[{kod:'QBA0001',nama:'SK A'}];_sesi={noKP:'1',token:'"+'a'.repeat(48)+"',role:'admin',nama:'A',kodSekolah:''}");
 w.eval("loadProgs=function(){return Promise.resolve()};loadDash=function(){return Promise.resolve()};loadAkaun=function(){return Promise.resolve()};loadProgsForPeny=function(b,cb){if(cb)cb();return Promise.resolve()};");
 const P=[{ID:'P1','Nama Program':'BOLA','Status':'AKTIF',Bidang:'SUKAN',Peringkat:'DAERAH',Tarikh:'2026-12-01',Tempat:'D',Pengelola:'PPD','Kod Pengelola':'Y044',Kategori:'INDIVIDU LELAKI',Sasaran:'SR,SM'},{ID:'P2','Nama Program':'CATUR','Status':'AKTIF',Bidang:'SUKAN',Peringkat:'DAERAH',Tarikh:'2026-12-05',Tempat:'D',Pengelola:'PPD','Kod Pengelola':'Y044',Kategori:'INDIVIDU LELAKI',Sasaran:'SR,SM'}];
 w.eval("_aPg="+JSON.stringify(P)+";_aP=[];_allProg=_aPg;");
 w.eval("showPage('pengelola')");w.eval('applyProgFilt()');await sleep(150);
 const root=d.getElementById('ph-pengelola'),list0=d.getElementById('ph-list-pengelola'),rows0=list0.querySelectorAll('.ph-row')[0];
 let mut=0;const mo=new w.MutationObserver(m=>{mut+=m.length});mo.observe(root,{childList:true,subtree:true,attributes:false});
 w.eval('applyProgFilt()');w.eval('applyProgFilt()');await sleep(50);
 ok(d.getElementById('ph-list-pengelola')===list0&&mut===0,'applyProgFilt berulang tanpa perubahan data: senarai TIDAK dibina semula (mutasi='+mut+')');
 w.eval("openMo('mo-lihat')");await sleep(150);w.eval("openMo('mo-edit')");await sleep(150);w.eval("closeMo('mo-edit')");await sleep(80);
 w.eval("penyModalMuat('x',false)");await sleep(120);w.eval("closeMo('mo-peny')");await sleep(80);
 w.eval("renderPenyList([])");w.eval("loadProgsForPeny(true,function(){},true)");await sleep(100);
 ok(d.getElementById('ph-list-pengelola')===list0&&d.getElementById('ph-list-pengelola').querySelectorAll('.ph-row')[0]===rows0&&mut===0,'buka/tukar/tutup modal + muat semula pemilih: skrin utama tidak disentuh (mutasi='+mut+')');
 ok(!d.body.classList.contains('modal-open')&&d.body.style.overflow==='','tiada gaya overflow tersangkut pada body selepas modal ditutup');
 // data berubah -> DIBINA semula (kebenaran penyegaran)
 w.eval("_aPg.push("+JSON.stringify(Object.assign({},P[0],{ID:'P3','Nama Program':'BARU'}))+")");w.eval('applyProgFilt()');await sleep(100);
 ok(d.querySelectorAll('#ph-list-pengelola .ph-row').length===3&&d.getElementById('ph-list-pengelola')!==list0,'data berubah (program baharu): senarai dikemas kini (3 baris)');
 mo.disconnect();
 // halaman tidak aktif tidak dirender
 w.eval("showPage('dashboard')");const sebelum=d.getElementById('ph-list-pengelola');w.eval("_aPg.push("+JSON.stringify(Object.assign({},P[0],{ID:'P4','Nama Program':'LAGI'}))+")");w.eval('applyProgFilt()');await sleep(80);
 ok(d.getElementById('ph-list-pengelola')===sebelum,'halaman Pengelola tidak aktif: tidak dirender (jimat kerja, tiada kejutan)');
 w.eval("showPage('pengelola')");await sleep(120);ok(d.querySelectorAll('#ph-list-pengelola .ph-row').length===4,'kembali ke Pengelola: dikemas kini serta-merta (4 baris)');
 // skrol dikekalkan semasa binaan semula
 w.eval("window.__sy=null;window.scrollTo=function(x,y){window.__sy=y};");w.eval("_aPg.push("+JSON.stringify(Object.assign({},P[0],{ID:'P5','Nama Program':'LAGI2'}))+")");w.eval('applyProgFilt()');await sleep(100);
 ok(w.__sy!==null,'kedudukan skrol dipulihkan selepas binaan semula (scrollTo dipanggil)');
 console.log(out.join(String.fromCharCode(10)));console.log('RALAT:',errs.join(String.fromCharCode(10))||'tiada');process.exit(0)})();`;
fs.writeFileSync('/tmp/t/sim3_run.js',head+body);
