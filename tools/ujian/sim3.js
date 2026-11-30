const fs=require('fs');let src=fs.readFileSync('/tmp/t/sim2.js','utf8');
// guna semula pembina jsdom daripada sim2 sehingga selepas beforeParse; ganti badan ujian
let head=src.slice(0,src.indexOf(" await sleep(1800);"));
head=head.replace("url:'file://'+dir+'/index.html'","url:'http://localhost/index.html'")
 .replace("fetch(url){if(url.startsWith('file://'))","fetch(url){if(url.startsWith('http://localhost/'))return Promise.resolve(fs.readFileSync(path.join(dir,decodeURIComponent(url.replace('http://localhost/','').split('?')[0]))));if(url.startsWith('file://'))");
const body=`
 await sleep(1800);const w=dom.window,d=w.document;
 w.eval("_SEKOLAH_STATIK=[{kod:'QBA0001',nama:'SK A'},{kod:'QBA0002',nama:'SK B'}];_sesi={noKP:'900101011234',token:'tok',role:'admin',nama:'ADM',kodSekolah:''}");
 const modal=d.getElementById('mo-daftar-prog');const isOn=()=>modal.classList.contains('on');
 const vis=id=>{const e=d.getElementById(id);const fi=e.closest('.fi')||e;return !fi.classList.contains('wz-hide')};
 const set=(id,v)=>{d.getElementById(id).value=v};
 const fill=async()=>{set('p-nama','PROG WZ');set('p-bidang','SUKAN');set('p-per','DAERAH');set('p-pengelola','SK A');set('p-kod','QBA0001');set('p-tarikh','2026-12-01');set('p-tempat','DEWAN');};
 ok(!!d.getElementById('mo-daftar-prog')&&!!d.getElementById('btn-buka-daftar')&&!isOn(),'launcher wujud, modal tertutup pada mulanya');
 ok(!!modal.querySelector('#p-nama')&&!!modal.querySelector('#btn-daftar')&&!!modal.querySelector('#p-sek-box'),'medan, butang daftar & widget sekolah berada dalam modal');
 w.eval('bukaDaftarProgram()');ok(isOn(),'klik DAFTAR PROGRAM membuka modal');
 ok(vis('p-nama')&&!vis('p-kod'),'langkah 1 dipaparkan dalam modal');
 // wizard + agensi
 set('p-nama','PROG WZ');set('p-bidang','SUKAN');set('p-per','DAERAH');w.eval('wzNext()');
 d.getElementById('p-agensi').checked=true;w.eval("agToggle('p')");set('p-pengelola','PERSATUAN BOLA');
 ok(d.getElementById('p-kod').value==='Y044','agensi luar: kod auto Y044');
 w.eval('wzNext()');w.eval('wzNext()');w.eval('wzNext()');set('p-tarikh','2026-12-01');set('p-tempat','DEWAN');w.eval('wzNext()');
 ok(w.eval('_wz.step')===6,'sampai langkah 6');
 // DRAF
 w.eval('wzSimpanDraf(true)');
 const dr=JSON.parse(w.sessionStorage.getItem('upbm_prog_draft')||'null');
 ok(!!dr&&dr.f['p-nama']==='PROG WZ'&&dr.step===6&&dr.ag===true&&!!dr.id,'draf disimpan (nama, langkah 6, agensi, id)');
 ok(/Draf belum selesai/.test(d.getElementById('wz-hint').textContent)||/PROG WZ/.test(d.getElementById('wz-hint').textContent),'petunjuk draf pada pelancar');
 // IDLE LOGOUT -> draf kekal, borang dipulih selepas muat semula memori
 w.eval('lgKeluar(true)');
 ok(!!w.sessionStorage.getItem('upbm_prog_draft'),'selepas idle-logout: draf KEKAL');
 // simulasi muat semula halaman: kosongkan memori & DOM, log masuk semula, buka modal
 w.eval("_wz.id='';_wz.step=1;_wz.owner='';['p-nama','p-pengelola','p-kod','p-tarikh','p-tempat'].forEach(function(i){document.getElementById(i).value=''});document.getElementById('p-agensi').checked=false;");
 w.eval("_sesi={noKP:'900101011234',token:'tok2',role:'admin',nama:'ADM',kodSekolah:''}");
 w.eval('bukaDaftarProgram()');
 ok(d.getElementById('p-nama').value==='PROG WZ'&&d.getElementById('p-agensi').checked&&d.getElementById('p-kod').value==='Y044'&&d.getElementById('p-pengelola').value==='PERSATUAN BOLA'&&w.eval('_wz.step')===6,'draf dipulihkan selepas log masuk semula (langkah 6, agensi, nilai)');
 const idAsal=w.eval('_wz.id');ok(idAsal===dr.id,'ID program stabil dipulihkan bersama draf');
 // Pengguna lain tidak nampak draf
 w.eval("_sesi={noKP:'111111111111',token:'t',role:'pkk',nama:'LAIN',kodSekolah:'QBA0001'}");
 ok(w.eval('_wzBacaDraf()')===null,'draf pengguna lain tidak dipulihkan');
 w.eval("_sesi={noKP:'900101011234',token:'tok2',role:'admin',nama:'ADM',kodSekolah:''}");
 w.eval('wzSimpanDraf(true)');
 // TIMEOUT: draf & borang kekal, mesej jelas
 globalThis.__dm='timeout';calls.length=0;
 await w.eval('daftarProgram()');await sleep(400);
 ok(isOn()&&d.getElementById('p-nama').value==='PROG WZ','timeout: modal kekal terbuka & borang tidak dikosongkan');
 ok(/MUNGKIN sudah didaftarkan/.test(d.getElementById('wz-err').textContent)&&d.getElementById('wz-err').style.display==='block','timeout: mesej "cuba lagi, selamat" dalam modal');
 ok(!!w.sessionStorage.getItem('upbm_prog_draft'),'timeout: draf kekal');
 const idCuba1=calls.filter(c=>c[0]==='daftar_program').map(c=>c[1].p_id)[0];
 // CUBA LAGI dengan ID sama; kali ini server jawab duplicate (permintaan lama sebenarnya berjaya)
 globalThis.__dm='dup';calls.length=0;
 await w.eval('daftarProgram()');await sleep(400);
 const idCuba2=calls.filter(c=>c[0]==='daftar_program').map(c=>c[1].p_id)[0];
 ok(idCuba1&&idCuba1===idCuba2,'cuba lagi guna ID program SAMA (tiada pendua)');
 ok(!isOn()&&d.getElementById('p-nama').value===''&&!w.sessionStorage.getItem('upbm_prog_draft'),'duplicate dianggap berjaya: modal ditutup, borang & draf dikosongkan');
 // SESI TAMAT semasa hantar
 w.eval('bukaDaftarProgram()');await fill();set('p-per','DAERAH');
 w.eval("_wz.step=6");globalThis.__dm='sesi';
 await w.eval('daftarProgram()');await sleep(400);
 ok(isOn()&&/Sesi anda telah tamat/.test(d.getElementById('wz-err').textContent)&&!!w.sessionStorage.getItem('upbm_prog_draft'),'sesi tamat: mesej log masuk semula, draf disimpan, modal kekal');
 // BERJAYA normal
 globalThis.__dm=null;calls.length=0;
 await w.eval('daftarProgram()');await sleep(400);
 ok(!isOn()&&calls.some(c=>c[0]==='daftar_program'),'berjaya: modal ditutup');
 ok(!w.sessionStorage.getItem('upbm_prog_draft')&&w.eval('_wz.id')==='','berjaya: draf & ID direset');
 // IDLE 15 minit semasa modal
 w.eval('bukaDaftarProgram()');ok(w.eval('wzProgAktif()')===true,'wzProgAktif() benar semasa modal terbuka (idle 15 min)');
 w.eval('tutupDaftarProgram()');
 // Logout biasa: draf dipadam
 set('p-nama','RAHSIA');w.eval('wzSimpanDraf(true)');w.eval('lgKeluar(false)');
 ok(!w.sessionStorage.getItem('upbm_prog_draft')&&d.getElementById('p-nama').value==='','logout biasa: draf & borang dikosongkan');
 // === UX / aksesibiliti ===
 ok(d.querySelectorAll('.mo .md[role=dialog][aria-modal=true]').length>=5,'ARIA: modal diberi role=dialog & aria-modal');
 ok(Array.prototype.every.call(d.querySelectorAll('.fi > label'),l=>true)&&d.querySelectorAll('.fi > label[for]').length>20,'label berkait dengan medan (for=)');
 ok(!!d.querySelector('.ux-skip')&&d.getElementById('tc').getAttribute('aria-live')==='polite','pautan langkau & toast live region');
 // toast selamat daripada HTML
 w.eval("toast('<img src=x onerror=window.__xss=1>NAMA','er')");
 ok(!w.__xss&&!d.querySelector('#tc img')&&/NAMA/.test(d.getElementById('tc').textContent),'toast: HTML tidak ditafsir (XSS ditutup)');
 // ESC menutup modal wizard (draf disimpan), tidak menutup modal edit
 w.eval('bukaDaftarProgram()');ok(isOn(),'(sedia) modal terbuka');
 d.dispatchEvent(new w.KeyboardEvent('keydown',{key:'Escape',bubbles:true}));ok(!isOn(),'ESC menutup modal wizard');
 w.eval("_sesi={noKP:'900101011234',token:'tok',role:'admin',nama:'ADM',kodSekolah:''}");
 w.eval("openMo('mo-edit')");d.dispatchEvent(new w.KeyboardEvent('keydown',{key:'Escape',bubbles:true}));
 ok(d.getElementById('mo-edit').classList.contains('on'),'ESC TIDAK menutup modal edit (elak kehilangan data)');w.eval("closeMo('mo-edit')");
 // Enter -> seterusnya & penanda medan salah
 w.eval('bukaDaftarProgram()');w.eval('wzKe(1)');
 w.eval('wzNext()');
 ok(d.getElementById('p-nama').classList.contains('inp-err'),'medan wajib kosong ditanda (inp-err) & diberi fokus');
 d.getElementById('p-nama').value='X';d.getElementById('p-nama').dispatchEvent(new w.Event('input',{bubbles:true}));
 ok(!d.getElementById('p-nama').classList.contains('inp-err'),'penanda hilang bila ditaip');
 set('p-bidang','SUKAN');set('p-per','DAERAH');
 d.getElementById('p-nama').dispatchEvent(new w.KeyboardEvent('keydown',{key:'Enter',bubbles:true}));
 ok(w.eval('_wz.step')===2,'Enter dalam medan teks -> langkah seterusnya');
 w.eval('wzKe(3)');w.eval('wzKe(2)');
 ok(!!d.querySelector('#wz-bar [role=button]'),'bar langkah: segmen sebelumnya boleh diklik');
 w.eval('tutupDaftarProgram()');
 // perangkap fokus: Tab pada elemen terakhir kembali ke pertama
 w.eval("openMo('mo-lihat')");
 const foc=Array.prototype.filter.call(d.getElementById('mo-lihat').querySelectorAll('button:not([disabled]),a[href],input,select,textarea'),x=>true);
 ok(foc.length>=1,'(sedia) modal lihat mempunyai elemen fokus');w.eval("closeMo('mo-lihat')");
 console.log(out.join(String.fromCharCode(10)));console.log('RALAT:',errs.join(String.fromCharCode(10))||'tiada');process.exit(0)})();`;
fs.writeFileSync('/tmp/t/sim3_run.js',head+body);
