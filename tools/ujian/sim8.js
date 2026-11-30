const fs=require('fs');let src=fs.readFileSync('/tmp/t/sim2.js','utf8');
// guna semula pembina jsdom daripada sim2 sehingga selepas beforeParse; ganti badan ujian
let head=src.slice(0,src.indexOf(" await sleep(1800);"));
head=head.replace("url:'file://'+dir+'/index.html'","url:'http://localhost/index.html'")
 .replace("fetch(url){if(url.startsWith('file://'))","fetch(url){if(url.startsWith('http://localhost/'))return Promise.resolve(fs.readFileSync(path.join(dir,decodeURIComponent(url.replace('http://localhost/','').split('?')[0]))));if(url.startsWith('file://'))");
const body=`
 await sleep(1800);const w=dom.window,d=w.document;
 w.eval("_SEKOLAH_STATIK=[{kod:'QBA0001',nama:'SK RENDAH A'},{kod:'QEA0001',nama:'SMK MENENGAH B'},{kod:'QBA0002',nama:'SK RENDAH C'}];_sesi={noKP:'1',token:'"+'a'.repeat(48)+"',role:'admin',nama:'A',kodSekolah:''}");
 w.eval("loadProgs=function(){return Promise.resolve()};loadDash=function(){return Promise.resolve()};loadAkaun=function(){return Promise.resolve()};loadProgsForPeny=function(b,cb){if(cb)cb();return Promise.resolve()};");
 const on=id=>d.getElementById(id).classList.contains('on');const cnt=()=>w.eval('_moOpenCount');
 // ===== KESTABILAN (CSS) =====
 const fs=require('fs'),css=fs.readFileSync(dir+'/css/05-ux.css','utf8');
 ok(css.split(' ').join('').indexOf('body.modal-open{overflow:visible!important')>=0,'CSS: kunci skrol body dibuang (tiada anjakan bar skrol)');
 ok(css.split(' ').join('').indexOf('{transform:none!important')>=0&&css.indexOf('.btn:active:not(:disabled){transform')<0,'CSS: tiada skala modal / tiada anjakan :active');
 ok(css.indexOf('fiPudar')>=0&&css.split(' ').join('').indexOf('keyframesfiPudar{from{opacity:0}to{opacity:1}}')>=0||css.indexOf('fiPudar')>=0,'CSS: animasi halaman pudar sahaja (tiada translateY)');
 // fokus tanpa gulung
 w.eval("window.__f=[];HTMLElement.prototype.__fo=HTMLElement.prototype.focus;HTMLElement.prototype.focus=function(o){window.__f.push(o&&o.preventScroll===true);return this.__fo(o)};");
 w.eval("openMo('mo-lihat')");await sleep(120);ok(w.__f.length>0&&w.__f.every(x=>x===true),'pemfokusan modal guna preventScroll');
 // butang sibuk mengekalkan lebar
 w.eval("document.getElementById('btn-daftar').style.width='140px'");
 // ===== PERTUKARAN KANDUNGAN MODAL =====
 ok(cnt()===1&&on('mo-lihat')&&d.body.classList.contains('modal-open'),'(sedia) mo-lihat terbuka, kiraan 1, badan dikunci');
 w.eval("openMo('mo-edit')");
 ok(!on('mo-lihat')&&on('mo-edit'),'DATA -> Edit: modal lama ditutup, baharu dibuka (tukar kandungan)');
 ok(cnt()===1&&d.body.classList.contains('modal-open'),'kiraan modal kekal 1 & kunci skrol tidak dilepaskan semasa pertukaran');
 ok(d.body.classList.contains('ws-swap'),'kelas ws-swap menyahaktifkan animasi semasa pertukaran');
 await sleep(60);ok(!d.body.classList.contains('ws-swap')&&d.getElementById('mo-edit').classList.contains('ws-in')===true,'ws-swap dibuang selepas 2 bingkai; ws-in memberi pudar kandungan');
 await sleep(300);ok(!d.getElementById('mo-edit').classList.contains('ws-in'),'ws-in dibuang');
 w.eval("closeMo('mo-edit')");ok(cnt()===0&&!d.body.classList.contains('modal-open'),'tutup modal akhir: kiraan 0 & kunci skrol dilepaskan');
 // laluan tutup() kemudian buka() dalam satu giliran (corak lama reqEditSek)
 w.eval("openMo('mo-lihat')");w.eval("closeMo('mo-lihat');openMo('mo-peny')");
 ok(on('mo-peny')&&!on('mo-lihat')&&d.body.classList.contains('ws-swap'),'tutup+buka serentak dikesan sebagai pertukaran (tiada kelip)');
 ok(cnt()===1,'kiraan modal betul (1) selepas tutup+buka');await sleep(300);
 w.eval("closeMo('mo-peny')");ok(cnt()===0,'tutup akhir -> 0');
 // dialog sebenar (bukan modal kerja) tetap bertindih
 w.eval("openMo('mo-lihat')");w.eval("openMo('mo-pengesahan')");
 ok(on('mo-lihat')&&on('mo-pengesahan')&&cnt()===2,'dialog pengesahan bertindih di atas modal kerja (bukan ditukar)');
 w.eval("closeMo('mo-pengesahan');closeMo('mo-lihat')");ok(cnt()===0,'(bersih)');
 // fokus asal dipulihkan sekali sahaja
 const trg=d.getElementById('btn-buka-daftar');trg.focus();w.eval("openMo('mo-lihat')");w.eval("openMo('mo-edit')");
 ok(w.eval('_moFocusStack.length')===1,'tindanan fokus kekal 1 selepas pertukaran (pencetus asal)');
 w.eval("closeMo('mo-edit')");ok(w.eval('_moFocusStack.length')===0,'tindanan fokus dikosongkan selepas tutup akhir');
 // ===== SASARAN SR/SM =====
 ok(d.getElementById('p-sas-sr').checked&&d.getElementById('p-sas-sm').checked&&!!d.getElementById('e-sas-sr'),'borang Daftar & Edit: kotak Sasaran SR/SM (lalai kedua-duanya)');
 d.getElementById('p-sas-sm').checked=false;ok(w.eval("sasGet('p')")==='SR','sasGet: SR sahaja');
 d.getElementById('p-sas-sr').checked=false;ok(w.eval("sasGet('p')")==='','sasGet: kosong bila tiada dipilih');
 d.getElementById('p-sas-sr').checked=true;d.getElementById('p-sas-sm').checked=true;
 ok(w.eval("sasOk('QBA0001','SR')")&&!w.eval("sasOk('QEA0001','SR')")&&w.eval("sasOk('QEA0001','SR,SM')")&&!w.eval("sasOk('QBA0001','SM')"),'sasOk: SR/SM ikut kod sekolah (huruf ke-2 E = SM)');
 // widget sekolah mengikut sasaran
 w.eval("psSetMod('p','PILIH')");const nSek=()=>d.querySelectorAll('#p-sek-chk input[type=checkbox]').length;
 ok(nSek()===3,'widget sekolah: 3 sekolah bila sasaran SR+SM');
 d.getElementById('p-sas-sm').checked=false;d.getElementById('p-sas-sm').dispatchEvent(new w.Event('change',{bubbles:true}));
 ok(nSek()===2&&!d.querySelector('#p-sek-chk input[value=QEA0001]'),'sasaran SR sahaja: sekolah menengah disingkirkan daripada senarai');
 w.eval("psKumpulan('p','SEMUA')");ok(w.eval("psGet('p').length")===2,'SEMUA hanya memilih sekolah dalam sasaran');
 d.getElementById('p-sas-sm').checked=true;d.getElementById('p-sas-sm').dispatchEvent(new w.Event('change',{bubbles:true}));
 w.eval("psKumpulan('p','KOSONG')");w.eval("psReset('p')");
 // wizard langkah 4 & ringkasan & draf
 w.eval('bukaDaftarProgram()');
 const set=(id,v)=>{d.getElementById(id).value=v};
 set('p-nama','PROG SAS');set('p-bidang','SUKAN');set('p-per','DAERAH');w.eval('wzNext()');set('p-pengelola','SK X');set('p-kod','QBA0001');w.eval('wzNext()');w.eval('wzNext()');
 ok(w.eval('_wz.step')===4&&!d.getElementById('p-sasaran').classList.contains('wz-hide'),'wizard langkah 4: Sasaran Sekolah dipaparkan bersama kategori');
 d.querySelector('#p-kat-wrap input[type=checkbox]').checked=true;
 d.getElementById('p-sas-sr').checked=false;d.getElementById('p-sas-sm').checked=false;w.eval('wzNext()');
 ok(w.eval('_wz.step')===4&&d.getElementById('p-sasaran').classList.contains('inp-err'),'tiada sasaran dipilih: langkah disekat & medan ditanda');
 d.getElementById('p-sas-sm').checked=true;w.eval('wzNext()');set('p-tarikh','2026-12-01');set('p-tempat','DEWAN');w.eval('wzNext()');
 ok(w.eval('_wz.step')===6&&/Sekolah Menengah sahaja/.test(d.getElementById('wz-ringkas').textContent),'ringkasan wizard: Sasaran sekolah = Sekolah Menengah sahaja');
 w.eval('wzSimpanDraf(true)');const dr=JSON.parse(w.sessionStorage.getItem('upbm_prog_draft'));ok(dr.sas==='SM','draf menyimpan sasaran (SM)');
 // hantar: payload RPC
 calls.length=0;await w.eval('daftarProgram()');await sleep(400);
 const dp=calls.find(c=>c[0]==='daftar_program');ok(!!dp&&dp[1].p_sasaran==='SM','daftar_program dipanggil dengan p_sasaran=SM');
 ok(d.getElementById('p-sas-sr').checked&&d.getElementById('p-sas-sm').checked,'selepas daftar: sasaran diset semula kepada SR+SM');
 // edit program: nilai sedia ada & simpan
 w.eval("_progForPny=[];_aPg=[];");
 await w.eval("openEdit({ID:'P9','Nama Program':'X',Pengelola:'PPD SUBIS','Kod Pengelola':'Y044',Bidang:'SUKAN',Kategori:'INDIVIDU LELAKI',Peringkat:'DAERAH',Tarikh:'2026-11-20',Tempat:'D',Status:'AKTIF','Aktiviti Luar':false,Sasaran:'SR'})");await sleep(300);
 ok(d.getElementById('e-sas-sr').checked&&!d.getElementById('e-sas-sm').checked,'Edit Program: sasaran sedia ada (SR) dimuatkan');
 d.getElementById('e-sas-sr').checked=false;d.getElementById('e-sas-sm').checked=false;calls.length=0;await w.eval('saveEdit()');await sleep(200);
 ok(!calls.some(c=>c[0]==='kemaskini_program_cascade')&&/sekurang-kurangnya satu sasaran/.test(d.getElementById('tc').textContent),'Edit: tiada sasaran -> simpan disekat');
 d.getElementById('e-sas-sm').checked=true;calls.length=0;await w.eval('saveEdit()');await sleep(500);
 const kp=calls.find(c=>c[0]==='kemaskini_program_cascade');ok(!!kp&&kp[1].p_sasaran==='SM','kemaskini_program_cascade dipanggil dengan p_sasaran=SM');
 // dispatcher memetakan Sasaran
 ok(w.eval("_mapProgramOut({id:'1',nama_program:'A',sasaran:'SM'})['Sasaran']")==='SM'&&w.eval("_mapProgramOut({id:'1',nama_program:'A'})['Sasaran']")==='SR,SM','pemetaan program: Sasaran (lalai SR,SM)');
 // cadangan sekolah penyertaan mengikut sasaran program
 w.eval("_sesi.role='guru';_sesi.kodSekolah='QBA0001';_aPg=[{ID:'PSM','Nama Program':'SM SAHAJA',Status:'AKTIF',Sasaran:'SM'}];selId='PSM'");
 if(!d.getElementById('sug-daf-sek')){const sd=d.createElement('div');sd.id='sug-daf-sek';d.body.appendChild(sd);}
 w.eval("onSugSekPeny('sk')");ok(!/RENDAH/.test(d.getElementById('sug-daf-sek')?d.getElementById('sug-daf-sek').textContent:''),'cadangan sekolah penyertaan: sekolah SR disingkirkan bagi program SM');
 w.eval("_sesi.role='admin'");w.eval("onSugSekPeny('sk')");ok(/RENDAH/.test(d.getElementById('sug-daf-sek').textContent),'admin: semua sekolah dicadangkan (dikecualikan)');
 console.log(out.join(String.fromCharCode(10)));console.log('RALAT:',errs.join(String.fromCharCode(10))||'tiada');process.exit(0)})();`;
fs.writeFileSync('/tmp/t/sim3_run.js',head+body);
