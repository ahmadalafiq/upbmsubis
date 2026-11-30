const {JSDOM,ResourceLoader,VirtualConsole}=require('jsdom');const fs=require('fs'),path=require('path');
const dir=process.argv[2];const calls=[];
const prog={id:'P1',nama_program:'PROG UJI',pengelola:'SK A',kod_pengelola:'QBA0001',bidang:'SUKAN',kategori:'INDIVIDU LELAKI',peringkat:'DAERAH',tarikh:'2026-11-20',tempat:'DEWAN',status:'AKTIF',tahun:2026,aktiviti_luar:false};
function rpcImpl(n,a){calls.push([n,a]);
 if(n==='senarai_sekolah_program'||n==='senarai_sekolah_program_lihat')return{data:[{kod_sekolah:'QBA0002',nama_sekolah:'SK TICK',ada_penyertaan:false}],error:null};
 if(n==='tetapkan_sekolah_program')return{data:{ok:true},error:null};
 if(n==='semakan_selepas_login')return{data:{nama_sekolah:'SK A',tugasan:[{program_id:'P1',nama_program:'PROG UJI',pengelola:'SK A',tarikh:'2026-11-20'}],tidak_lengkap:[{program_id:'P2',nama_program:'P DUA',isu:{guru_kp:1},tel_format:0}]},error:null};
 if(n==='daftar_program'&&globalThis.__dm){const m={timeout:'Masa tamat (60s). Sila semak sambungan dan cuba lagi.',dup:'duplicate key value violates unique constraint "programs_pkey"',sesi:'Sesi tidak sah, sila log masuk semula.'}[globalThis.__dm];if(globalThis.__dm!=='dup1')return{data:null,error:{message:m}};}
 return{data:[],error:null}}
function mk(){const q=()=>new Proxy(function(){},{get(t,k){if(k==='then')return(r,j)=>Promise.resolve({data:[],error:null}).then(r,j);return q()},apply(){return q()}});
 return{auth:{onAuthStateChange(){return{data:{subscription:{unsubscribe(){}}}}},getSession(){return Promise.resolve({data:{session:null}})},signOut(){return Promise.resolve({})},signInWithOAuth(){return Promise.resolve({})}},
 rpc(n,a){return Promise.resolve(rpcImpl(n,a))},from(){return q()},functions:{invoke(){return Promise.resolve({data:null,error:null})}},channel(){return q()}}}
class RL extends ResourceLoader{fetch(url){if(url.startsWith('file://'))return Promise.resolve(fs.readFileSync(decodeURIComponent(url.replace('file://','').split('?')[0])));
 if(/supabase-js/.test(url))return Promise.resolve(Buffer.from('window.supabase={createClient:function(){return window.__mk()}};'));
 if(/xlsx/.test(url))return Promise.resolve(Buffer.from('window.XLSX={utils:{},read(){},write(){}};'));return Promise.resolve(Buffer.from(''))}}
const sleep=ms=>new Promise(r=>setTimeout(r,ms));const out=[];const ok=(c,m)=>out.push((c?'LULUS  ':'GAGAL  ')+m);
(async()=>{const errs=[];const vc=new VirtualConsole();vc.on('jsdomError',e=>errs.push('jsdomError: '+(e.detail&&e.detail.stack||e.message).toString().slice(0,300)));vc.on('error',e=>errs.push('err: '+e));
 const dom=await JSDOM.fromFile(path.join(dir,'index.html'),{runScripts:'dangerously',resources:new RL(),pretendToBeVisual:true,virtualConsole:vc,url:'file://'+dir+'/index.html',beforeParse(w){w.__mk=mk;w.matchMedia=()=>({matches:false,addListener(){},removeListener(){},addEventListener(){}});w.scrollTo=()=>{};w.Element.prototype.scrollIntoView=function(){};}});
 await sleep(1800);const w=dom.window,d=w.document;
 ok(typeof w.psRender==='function','fail 19 dimuat');
 ok(!!d.getElementById('p-sek-box')&&!!d.getElementById('e-sek-box')&&!!d.getElementById('mo-tugasan'),'bekas HTML wujud');
 ok(/mendaftar sendiri kemudian/.test(d.getElementById('p-sek-box').textContent),'widget Daftar Program dirender');
 // 1) Daftar program: mod PILIH
 w.eval("_SEKOLAH_STATIK=[{kod:'QBA0001',nama:'SK A'},{kod:'QBA0002',nama:'SK B'},{kod:'QEA0003',nama:'SMK C'}];_sesi={noKP:'900101011234',token:'tok',role:'admin',nama:'ADM',kodSekolah:''}");
 w.eval("psSetMod('p','PILIH')");
 ok(d.querySelectorAll('#p-sek-chk input[type=checkbox]').length===3,'3 sekolah disenaraikan (mod PILIH)');
 w.eval("psKumpulan('p','SM')");
 ok(JSON.stringify(w.eval("psGet('p')"))==='["QEA0003"]','butang SEMUA SM memilih SMK sahaja');
 w.eval("psKumpulan('p','SEMUA')");
 const set=(id,v)=>{d.getElementById(id).value=v};
 set('p-nama','PROG BARU');set('p-pengelola','SK A');set('p-kod','QBA0001');set('p-bidang','SUKAN');set('p-per','DAERAH');set('p-tarikh','2026-11-25');set('p-tempat','DEWAN');
 calls.length=0;await w.eval("daftarProgram()");await sleep(300);
 const tc=calls.find(c=>c[0]==='tetapkan_sekolah_program');
 ok(!!tc&&tc[1].p_kod_sekolah.length===3&&!!tc[1].p_program_id,'daftarProgram memanggil tetapkan dengan id program & 3 sekolah');
 ok(w.eval("psGet('p').length===0&&_psMode.p==='KEMUDIAN'"),'widget direset selepas daftar');
 // 2) Mod KEMUDIAN: tiada panggilan tetapkan
 calls.length=0;set('p-nama','PROG 2');set('p-pengelola','SK A');set('p-kod','QBA0001');set('p-bidang','SUKAN');set('p-per','DAERAH');set('p-tarikh','2026-11-25');set('p-tempat','DEWAN');
 await w.eval("daftarProgram()");await sleep(300);
 ok(!calls.find(c=>c[0]==='tetapkan_sekolah_program'),'mod KEMUDIAN: tiada tetapkan dipanggil');
 // 3) Edit program
 calls.length=0;
 await w.eval("openEdit({ID:'P1','Nama Program':'PROG UJI',Pengelola:'SK A','Kod Pengelola':'QBA0001',Bidang:'SUKAN',Kategori:'INDIVIDU LELAKI',Peringkat:'DAERAH',Tarikh:'2026-11-20',Tempat:'DEWAN',Status:'AKTIF','Aktiviti Luar':false})");
 await sleep(500);
 ok(!!calls.find(c=>c[0]==='senarai_sekolah_program'&&c[1].p_program_id==='P1'),'openEdit memuat senarai sekolah ditick');
 ok(d.querySelector('#e-sek-chk input[value=QBA0002]')&&d.querySelector('#e-sek-chk input[value=QBA0002]').checked,'sekolah ditick dipra-pilih dalam Edit');
 ok(/SK TICK/.test(d.getElementById('pc-form').innerHTML),'renderPcForm memasukkan sekolah ditick (tiada penyertaan) dalam dropdown');
 ok(/BELUM DAFTAR PENYERTAAN/.test(d.getElementById('pc-form').innerHTML)&&/1 sekolah ditick belum mendaftar/.test(d.getElementById('pc-form').innerHTML),'amaran belum daftar penyertaan dipaparkan');
 ok(!!d.querySelector('#pc-form select option[value="SK TICK"]'),'value option kekal nama sekolah tulen');
 // simpan: tanpa perubahan -> tiada tetapkan
 calls.length=0;await w.eval("saveEdit()");await sleep(400);
 ok(calls.some(c=>c[0]==='kemaskini_program_cascade')&&!calls.some(c=>c[0]==='tetapkan_sekolah_program'),'saveEdit tanpa perubahan sekolah: tiada tetapkan');
 // ubah -> tetapkan
 w.eval("psToggle('e',{checked:true,value:'QEA0003'})");
 calls.length=0;await w.eval("saveEdit()");await sleep(400);
 const t2=calls.find(c=>c[0]==='tetapkan_sekolah_program');
 ok(!!t2&&t2[1].p_kod_sekolah.join()==='QBA0002,QEA0003','saveEdit dengan perubahan: tetapkan dipanggil (QBA0002,QEA0003)');
 // 3b) Butang DATA: sekolah ditick belum daftar
 w.eval("_sesi={noKP:'900101011234',token:'tok',role:'admin',nama:'ADM',kodSekolah:''}");
 await w.eval("lihatPeny('P1','PROG UJI')");await sleep(400);
 const lb=d.getElementById('lihat-body').innerHTML;
 ok(/Ditick, belum daftar penyertaan \(1\)/.test(lb)&&/SK TICK/.test(lb)&&/Perlu daftar penyertaan/.test(lb),'butang DATA: sekolah ditick + amaran ringkas dipaparkan');
 w.eval("_sesi={noKP:'9',token:'tok',role:'guru',nama:'G',kodSekolah:'QBA0002'}");
 await w.eval("lihatPeny('P1','PROG UJI')");await sleep(300);
 ok(/Perlu daftar penyertaan/.test(d.getElementById('lihat-body').innerHTML)&&calls.some(c=>c[0]==='senarai_sekolah_program_lihat'),'guru: RPC baca-sahaja dipanggil & amaran dipaparkan (tapisan sekolah dibuat di server)');
 w.eval("_sesi={noKP:'900101011234',token:'tok',role:'admin',nama:'ADM',kodSekolah:''}");
 // 3c) butang DAFTAR: hanya untuk sekolah sendiri yang ditick
 w.eval("_sesi={noKP:'9',token:'tok',role:'guru',nama:'G',kodSekolah:'QBA0009'}");
 await w.eval("lihatPeny('P1','PROG UJI')");await sleep(300);
 ok(/SK TICK/.test(d.getElementById('lihat-body').innerHTML)&&!/DAFTAR PENYERTAAN →/.test(d.getElementById('lihat-body').innerHTML),'guru sekolah LAIN: nampak senarai, TIADA butang daftar');
 w.eval("_sesi={noKP:'9',token:'tok',role:'guru',nama:'G',kodSekolah:'QBA0002'}");
 await w.eval("lihatPeny('P1','PROG UJI')");await sleep(300);
 ok(/DAFTAR PENYERTAAN →/.test(d.getElementById('lihat-body').innerHTML),'guru sekolah ditick: butang DAFTAR PENYERTAAN dipaparkan');
 w.eval("_sesi={noKP:'900101011234',token:'tok',role:'admin',nama:'ADM',kodSekolah:''}");
 // 4) Modal tugasan untuk guru
 w.eval("_sesi={noKP:'900101011235',token:'tokguru123456789',role:'guru',nama:'G',kodSekolah:'QBA0002'};_moOpenCount=0");
 try{w.sessionStorage.clear()}catch(e){}
 await w.eval("semakTugasanSelepasLogin(0)");await sleep(300);
 ok(d.getElementById('mo-tugasan').classList.contains('show')||d.getElementById('mo-tugasan').className.length>2||/PROG UJI/.test(d.getElementById('tg-body').innerHTML),'modal tugasan dipaparkan untuk guru');
 ok(/PROGRAM YANG SEKOLAH ANDA DITUGASKAN \(1\)/.test(d.getElementById('tg-body').innerHTML)&&/TIDAK LENGKAP \(1/.test(d.getElementById('tg-body').innerHTML),'kandungan modal: 1 tugasan + 1 tidak lengkap');
 calls.length=0;await w.eval("semakTugasanSelepasLogin(0)");await sleep(200);
 ok(!calls.some(c=>c[0]==='semakan_selepas_login'),'tidak berulang dalam sesi sama');
 // admin: tiada semakan
 w.eval("_sesi={noKP:'1',token:'abcdefghijklmnop',role:'admin'}");calls.length=0;await w.eval("semakTugasanSelepasLogin(0)");await sleep(100);
 ok(!calls.some(c=>c[0]==='semakan_selepas_login'),'admin tidak disemak');
 console.log(out.join('\n'));console.log('RALAT:',errs.join('\n')||'tiada');process.exit(0)})();
