const fs=require('fs');let src=fs.readFileSync('/tmp/t/sim2.js','utf8');
// guna semula pembina jsdom daripada sim2 sehingga selepas beforeParse; ganti badan ujian
let head=src.slice(0,src.indexOf(" await sleep(1800);"));
head=head.replace("url:'file://'+dir+'/index.html'","url:'http://localhost/index.html'")
 .replace("fetch(url){if(url.startsWith('file://'))","fetch(url){if(url.startsWith('http://localhost/'))return Promise.resolve(fs.readFileSync(path.join(dir,decodeURIComponent(url.replace('http://localhost/','').split('?')[0]))));if(url.startsWith('file://'))");
const body=`
 await sleep(1800);const w=dom.window,d=w.document;
 w.eval("_SEKOLAH_STATIK=[{kod:'QBA0001',nama:'SK A'},{kod:'QBA0002',nama:'SK B'}];_sesi={noKP:'900101011234',token:'tok',role:'admin',nama:'ADM',kodSekolah:''}");
 const on=id=>d.getElementById(id).classList.contains('on');
 // --- struktur ---
 const mp=d.getElementById('mo-peny');
 ok(!!mp.querySelector('#peny-form-wrap')&&!!mp.querySelector('#sbox-sekolah')&&!!mp.querySelector('#sel-info'),'borang penyertaan dialihkan ke dalam modal');
 ok(d.getElementById('mo-pengesahan').parentNode===d.body,'modal pengesahan di peringkat body');
 ok(!d.getElementById('pg-peserta').querySelector('#peny-form-wrap')&&!!d.getElementById('pg-peserta').querySelector('#peny-pilih'),'halaman Penyertaan kekal pemilih program sahaja');
 ok(!!d.querySelector('#ov .ov-pill')&&!!d.querySelector('.md.md-max'),'overlay jadi pil + modal maksimum wujud');
 ok(['mo-daftar-prog','mo-peny','mo-lihat','mo-edit'].every(id=>d.getElementById(id).querySelector('.md-max')),'4 modal utama guna saiz maksimum');
 // --- DAFTAR PENYERTAAN ---
 await sleep(10);w.eval("_progForPny=[{ID:'P1','Nama Program':'PROG UJI',Kategori:'INDIVIDU LELAKI'}]");
 w.eval("showPage('pengelola')");await sleep(1200);
 w.eval("pilihProg('P1','PROG UJI',null)");
 ok(on('mo-peny'),'pilih program -> modal DAFTAR PENYERTAAN terbuka');
 ok(/DAFTAR PENYERTAAN — PROG UJI/.test(d.getElementById('peny-modal-judul').textContent),'tajuk: DAFTAR PENYERTAAN — nama program');
 ok(d.getElementById('sbox-sekolah').style.display==='block','bahagian sekolah dipaparkan dalam modal');
 ok(w.eval("_moOpenCount")===1,'pengiraan modal betul (1)');
 w.eval("pilihProg('P1','PROG UJI',null)");ok(w.eval("_moOpenCount")===1,'buka berganda tidak menggandakan pengiraan modal');
 w.eval('resetPeny()');ok(!on('mo-peny')&&w.eval("_moOpenCount")===0,'resetPeny menutup modal');
 // tutup pengguna (daftar baharu): simpan draf & tutup
 w.eval("pilihProg('P1','PROG UJI',null)");w.eval('penyModalTutupUser()');ok(!on('mo-peny'),'TUTUP (daftar baharu) menutup modal');
 // --- EDIT PENYERTAAN: halaman semasa tidak berubah ---
 w.eval("loadProgs=function(){return Promise.resolve()};loadDash=function(){return Promise.resolve()};");await sleep(300);
 w.eval("window.__nav=0;var _dsp=_doShowPage;_doShowPage=function(){window.__nav++;return _dsp.apply(this,arguments)};");
 w.eval("loadProgsForPeny=function(b,cb){if(cb)cb();return Promise.resolve();};_aP=[{ID:'R1','Program ID':'P1','Kod Sekolah':'QBA0002','Nama Sekolah':'SK B','Kategori Penyertaan':'INDIVIDU LELAKI','Nama Peserta':'ALI','No KP Peserta':'900101011111'}]");
 const prom=w.eval("_openPenyertaanEdit({ID:'P1','Nama Program':'PROG UJI',Kategori:'INDIVIDU LELAKI'},'QBA0002','SK B')");
 ok(on('mo-peny')&&d.getElementById('peny-modal-ld').style.display==='flex'&&/EDIT PENYERTAAN/.test(d.getElementById('peny-modal-judul').textContent),'edit: modal terbuka SERTA-MERTA dengan penunjuk memuatkan dalam modal');
 await prom;await sleep(600);
 ok(on('mo-peny')&&d.getElementById('peny-modal-ld').style.display==='none','edit: penunjuk disembunyikan selepas data sedia');
 ok(/EDIT PENYERTAAN — PROG UJI/.test(d.getElementById('peny-modal-judul').textContent),'tajuk: EDIT PENYERTAAN — nama program');
 ok(w.eval('isEdit')===true&&d.getElementById('peny-form-wrap').style.display==='block','mod kemaskini aktif & borang dipaparkan dalam modal');
 ok(w.eval('__nav')===0&&d.getElementById('pg-pengelola').classList.contains('on'),'halaman semasa (Pengelola) TIDAK ditukar');
 // selesai (hantar berjaya memanggil resetPeny) -> kekal di halaman sebelumnya
 w.eval('resetPeny()');
 ok(!on('mo-peny')&&d.getElementById('pg-pengelola').classList.contains('on')&&w.eval('__nav')===0,'selesai/tutup: kembali kepada paparan sebelumnya');
 // edit tanpa data -> modal ditutup
 w.eval("_aP=[]");
 w.eval("run=function(fn){return Promise.resolve({ok:true,data:[]})}");
 await w.eval("_openPenyertaanEdit({ID:'P1','Nama Program':'PROG UJI'},'QBA0009','SK Z')");await sleep(200);
 ok(!on('mo-peny')&&w.eval("_moOpenCount")===0,'edit tanpa data: modal ditutup, tiada modal tergantung');
 // tutup edit pengguna -> pengesahan
 // --- DATA: loader dalam modal ---
 const pLihat=w.eval("lihatPeny('P1','PROG UJI')");
 ok(on('mo-lihat')&&/ld-inline/.test(d.getElementById('lihat-body').innerHTML),'DATA: modal terbuka serta-merta dengan penunjuk dalam badan');
 ok(!d.getElementById('ov').classList.contains('on'),'DATA: tiada overlay memuatkan global');
 await pLihat;await sleep(200);
 ok(!/ld-inline/.test(d.getElementById('lihat-body').innerHTML),'DATA: penunjuk diganti kandungan');
 // --- RUMUSAN ---
 const pRum=w.eval("doRumusan('P1','AKTIF')");
 ok(on('mo-rum')&&!d.getElementById('ov').classList.contains('on'),'RUMUSAN: modal terbuka serta-merta, tiada overlay global');
 await pRum;
 // --- pil global ---
 w.eval("showOv('UJI')");ok(on('ov')&&/UJI/.test(d.getElementById('ov-msg').textContent),'showOv() masih berfungsi (pil di atas)');w.eval('hideOv()');
 // --- butang sibuk ---
 w.eval("btnBusy('btn-daftar',true,'Mendaftar...')");const bt=d.getElementById('btn-daftar');
 ok(bt.disabled&&/Mendaftar/.test(bt.innerHTML)&&/sp/.test(bt.innerHTML),'butang sibuk: spinner dalam butang');
 w.eval("btnBusy('btn-daftar',false)");ok(!bt.disabled&&/DAFTAR PROGRAM/.test(bt.textContent),'butang dipulihkan');
 console.log(out.join(String.fromCharCode(10)));console.log('RALAT:',errs.join(String.fromCharCode(10))||'tiada');process.exit(0)})();`;
fs.writeFileSync('/tmp/t/sim3_run.js',head+body);
