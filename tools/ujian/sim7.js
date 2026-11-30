const fs=require('fs');let src=fs.readFileSync('/tmp/t/sim2.js','utf8');
// guna semula pembina jsdom daripada sim2 sehingga selepas beforeParse; ganti badan ujian
let head=src.slice(0,src.indexOf(" await sleep(1800);"));
head=head.replace("function rpcImpl(n,a){calls.push([n,a]);","function rpcImpl(n,a){calls.push([n,a]); if(n==='semakan_selepas_login')return{data:globalThis.__tugas||{tugasan:[],tidak_lengkap:[]},error:null};");
head=head.replace("url:'file://'+dir+'/index.html'","url:'http://localhost/index.html'")
 .replace("fetch(url){if(url.startsWith('file://'))","fetch(url){if(url.startsWith('http://localhost/'))return Promise.resolve(fs.readFileSync(path.join(dir,decodeURIComponent(url.replace('http://localhost/','').split('?')[0]))));if(url.startsWith('file://'))");
const body=`
 await sleep(1800);const w=dom.window,d=w.document;
 const mkp=(id,nama,st,bid,tar,x)=>Object.assign({ID:id,'Nama Program':nama,Status:st,Bidang:bid,Peringkat:'DAERAH',Tarikh:tar,Tempat:'DEWAN',Pengelola:'PPD SUBIS','Kod Pengelola':'Y044',Kategori:'INDIVIDU LELAKI, INDIVIDU PEREMPUAN'},x||{});
 const hariIni=new Date();const iso=(n)=>{const z=new Date(hariIni.getTime()+n*86400000);return z.toISOString().slice(0,10)};
 globalThis.__P=[mkp('P1','BOLA SEPAK','AKTIF','SUKAN',iso(5)),mkp('P2','<img src=x onerror=window.__xss=1> PIDATO','AKTIF','BAHASA',iso(-3)),mkp('P3','ROBOTIK','DRAFT','STEM',iso(20)),mkp('P4','CATUR','TUTUP','SUKAN',iso(-40)),mkp('P5','LUKISAN','AKTIF','SENI',iso(9),{'Kategori':'BERKUMPULAN LELAKI'})];
 for(let i=6;i<=40;i++)globalThis.__P.push(mkp('P'+i,'PROGRAM '+i,'TUTUP','LAIN-LAIN',iso(-100-i)));
 const pny=(pid,kod,nm,pes,kat)=>({'Program ID':pid,'Kod Sekolah':kod,'Nama Sekolah':nm,'Nama Peserta':pes,'No KP Peserta':pes+'kp','Kategori Penyertaan':kat||'INDIVIDU LELAKI','Nama Guru':'GURU '+kod,'No KP Guru':'g'+kod});
 globalThis.__A=[pny('P1','QBA0001','SK A','ALI'),pny('P1','QBA0001','SK A','ABU'),pny('P1','QBA0002','SK B','SITI'),pny('P5','QBA0002','SK B','BAKAR','INDIVIDU LELAKI'),pny('P4','QBA0001','SK A','UDA')];
 w.eval("loadProgs=function(){return Promise.resolve()};loadDash=function(){return Promise.resolve()};loadAkaun=function(){return Promise.resolve()};loadProgsForPeny=function(b,cb){if(cb)cb();return Promise.resolve()};");
 const setData=()=>{w.eval("_aPg="+JSON.stringify(globalThis.__P)+";_aP="+JSON.stringify(globalThis.__A)+";_allProg=_aPg;");};
 const sesi=(role,kod)=>w.eval("_sesi={noKP:'900101011234',token:'"+'a'.repeat(48)+"',role:'"+role+"',nama:'X',kodSekolah:'"+(kod||'')+"'}");
 const on=id=>d.getElementById(id);const baris=m=>on('ph-list-'+m)?on('ph-list-'+m).querySelectorAll('.ph-row').length:-1;
 // ---------- ADMIN: Pengelola ----------
 sesi('admin','');setData();w.eval("showPage('pengelola')");w.eval('applyProgFilt()');await sleep(200);
 ok(!!on('ph-pengelola')&&on('prog-list').closest('.pg > *').style.display==='none','paparan baharu dipasang; senarai lama disembunyikan');
 ok(baris('pengelola')===3,'tab AKTIF lalai: 3 program aktif -> '+baris('pengelola'));
 const chipTeks=Array.prototype.map.call(d.querySelectorAll('#ph-pengelola .ph-chip'),c=>c.textContent.trim()).join(' | ');
 ok(/Aktif 3/.test(chipTeks)&&/Draf 1/.test(chipTeks)&&/Tutup 36/.test(chipTeks)&&/Semua 40/.test(chipTeks),'chip bilangan: '+chipTeks);
 ok(/Perlu tindakan 3/.test(chipTeks),'Perlu tindakan = draf + tarikh lepas + kategori tak sepadan (3): '+chipTeks);
 ok(!w.__xss&&!d.querySelector('#ph-pengelola img'),'nama program berbahaya dilepaskan (tiada XSS)');
 // isihan tarikh terdekat: P1 (5 hari) sebelum P5 (9 hari) sebelum P2 (lepas)
 const tajuk=Array.prototype.map.call(d.querySelectorAll('#ph-list-pengelola .ph-title'),e=>e.textContent.trim().slice(0,12));
 ok(tajuk[0]==='BOLA SEPAK'&&tajuk[1]==='LUKISAN'&&/img/.test(tajuk[2]),'isih: tarikh akan datang dahulu, yang lepas kemudian ('+tajuk.join(', ')+')');
 ok(/5 hari lagi/.test(on('ph-list-pengelola').textContent)&&/Sudah lepas/.test(on('ph-list-pengelola').textContent),'teks hari lagi / sudah lepas');
 ok(/🏫 2/.test(on('ph-list-pengelola').querySelector('.ph-row').textContent)&&/👤 3/.test(on('ph-list-pengelola').querySelector('.ph-row').textContent),'metrik baris BOLA SEPAK: 2 sekolah, 3 peserta');
 // tab, carian, bidang
 w.eval("phTab('pengelola','SEMUA')");ok(baris('pengelola')===25,'tab Semua: 25 baris dahulu (halaman)');
 w.eval("phLagi('pengelola')");ok(baris('pengelola')===40,'Papar lagi: 40 baris');
 w.eval("phCari('pengelola','bola')");await sleep(300);ok(baris('pengelola')===1,'carian "bola" -> 1');w.eval("phCari('pengelola','')");await sleep(300);
 w.eval("phTab('pengelola','PERLU')");ok(baris('pengelola')===3,'tab Perlu tindakan -> 3');
 // panel butiran
 w.eval("phTab('pengelola','AKTIF')");w.eval("phPilih('pengelola','P1')");
 const det=on('ph-detail-pengelola').textContent;
 ok(/BOLA SEPAK/.test(det)&&/PPD SUBIS/.test(det)&&/SK A/.test(det)&&/Padam program/.test(det)&&/Edit program/.test(det),'panel butiran admin: info, sekolah menyertai, edit & padam');
 // aksi memanggil fungsi sedia ada
 w.eval("window.__a=[];reqLihat=function(i,n){__a.push(['lihat',i,n])};reqRum=function(i,s){__a.push(['rum',i,s])};reqXlsx=function(p){__a.push(['xlsx',p.ID])};reqEdit=function(p){__a.push(['edit',p.ID])};reqPadam=function(i,n,k){__a.push(['padam',i,k])};_tgBuka=function(i){__a.push(['tgbuka',i])};");
 ['data','rum','xlsx','edit','padam','cta'].forEach(a=>w.eval("phAksi('"+a+"','P1')"));
 ok(JSON.stringify(w.__a.map(x=>x[0]))==='["lihat","rum","xlsx","edit","padam","tgbuka"]'&&w.__a[0][2]==='BOLA SEPAK'&&w.__a[4][2]==='Y044','phAksi memanggil reqLihat/reqRum/reqXlsx/reqEdit/reqPadam/_tgBuka dengan argumen betul');
 // menu ⋯ ikut peranan
 d.querySelector('#ph-list-pengelola .ph-more').dispatchEvent(new w.MouseEvent('click',{bubbles:true}));
 ok(!!on('ph-menu')&&/Padam program/.test(on('ph-menu').textContent)&&/Edit program/.test(on('ph-menu').textContent),'menu ⋯ admin: edit & padam');
 d.dispatchEvent(new w.KeyboardEvent('keydown',{key:'Escape',bubbles:true}));ok(!on('ph-menu'),'ESC menutup menu');
 // papan kekunci: ArrowDown
 const b1=d.querySelector('#ph-list-pengelola .ph-row');b1.focus();b1.dispatchEvent(new w.KeyboardEvent('keydown',{key:'ArrowDown',bubbles:true}));
 ok(d.activeElement!==b1&&d.activeElement.classList.contains('ph-row'),'ArrowDown mengalih fokus ke baris seterusnya');
 // ---------- PKK: edit program sendiri sahaja ----------
 sesi('pkk','Y044');setData();w.eval('applyProgFilt()');await sleep(100);w.eval("phPilih('pengelola','P1')");
 ok(/Edit program/.test(on('ph-detail-pengelola').textContent)&&!/Padam program/.test(on('ph-detail-pengelola').textContent),'PKK pengelola: boleh edit, tiada padam');
 sesi('pkk','QBA0001');w.eval("phPilih('pengelola','P1')");
 ok(!/Edit program/.test(on('ph-detail-pengelola').textContent)&&/Rumusan/.test(on('ph-detail-pengelola').textContent),'PKK sekolah lain: tiada edit, ada rumusan');
 // ---------- GURU: Penyertaan "Tugas saya" ----------
 sesi('guru','QBA0001');setData();
 globalThis.__tugas={tugasan:[{program_id:'P5'}],tidak_lengkap:[{program_id:'P4'}]};
 w.eval("_ph.tugas=null;_ph.tugasMuat=false;_ph.peserta.f.tab='';_ph.peserta.sel='';");
 w.eval("showPage('peserta')");w.eval('renderPenyList([])');await sleep(500);
 const ct=Array.prototype.map.call(d.querySelectorAll('#ph-peserta .ph-chip'),c=>c.textContent.trim()).join(' | ');
 ok(ct.indexOf('Tugas')>=0&&ct.indexOf('Terbuka')>=0&&ct.indexOf('Dihantar')>=0&&ct.indexOf('Semua')>=0&&/Terbuka/.test(ct)&&/Dihantar/.test(ct),'guru: tab Tugas saya / Terbuka / Dihantar: '+ct);
 ok(d.querySelector('#ph-peserta .ph-chip.on').textContent.indexOf('Tugas saya')>=0,'guru dengan tugasan: tab lalai = Tugas saya');
 const ps=on('ph-list-peserta').textContent;
 ok(/LUKISAN/.test(ps)&&/Ditugaskan/.test(ps)&&/DAFTAR/.test(ps),'program ditugaskan (LUKISAN): status Ditugaskan + CTA DAFTAR');
 w.eval("phTab('peserta','SEMUA')");
 const rowP4=Array.prototype.filter.call(d.querySelectorAll('#ph-list-peserta .ph-row'),r=>/CATUR/.test(r.textContent))[0];
 ok(!!rowP4&&/Perlu dibetulkan/.test(rowP4.textContent)&&/BETULKAN/.test(rowP4.textContent),'P4: ada penyertaan + tidak lengkap -> Perlu dibetulkan / BETULKAN');
 const rowP1=Array.prototype.filter.call(d.querySelectorAll('#ph-list-peserta .ph-row'),r=>/BOLA SEPAK/.test(r.textContent))[0];
 ok(/Dihantar/.test(rowP1.textContent)&&/KEMASKINI/.test(rowP1.textContent),'P1: sudah ada penyertaan -> Dihantar / KEMASKINI');
 // draf
 w.eval("sessionStorage.setItem('upbm_peny_draft',JSON.stringify({selId:'P3',noKP:'900101011234',ts:1}))");w.eval("phTab('peserta','SEMUA')");
 const rowP3=Array.prototype.filter.call(d.querySelectorAll('#ph-list-peserta .ph-row'),r=>/ROBOTIK/.test(r.textContent))[0];
 ok(/Draf/.test(rowP3.textContent)&&/SAMBUNG/.test(rowP3.textContent),'ada draf -> status Draf / SAMBUNG');
 // CTA kemaskini -> _openPenyertaanEdit dengan sekolah sendiri
 w.eval("window.__e=null;_openPenyertaanEdit=function(p,k,n){__e=[p.ID,k]};");w.eval("phAksi('cta','P1')");
 ok(w.__e&&w.__e[0]==='P1'&&w.__e[1]==='QBA0001','CTA KEMASKINI memanggil _openPenyertaanEdit(program, kod sekolah sendiri)');
 w.eval("phAksi('cta','P5')");ok(w.__a.slice(-1)[0][0]==='tgbuka'&&w.__a.slice(-1)[0][1]==='P5','CTA DAFTAR memanggil _tgBuka(program)');
 // guru tiada menu padam/edit/excel
 d.querySelector('#ph-list-peserta .ph-more').dispatchEvent(new w.MouseEvent('click',{bubbles:true}));
 ok(!/Padam|Edit|Excel|Rumusan/.test(on('ph-menu').textContent),'guru: menu ⋯ hanya Lihat data');d.body.click();
 // telefon: panel jadi helaian
 w.matchMedia=function(q){return{matches:true,addListener(){},removeListener(){}}};w.eval("phPilih('peserta','P1')");
 ok(on('ph-detail-peserta').classList.contains('buka'),'telefon: butiran dibuka sebagai helaian penuh');
 w.eval("phTutupDetail('peserta')");ok(!on('ph-detail-peserta').classList.contains('buka'),'butang kembali menutup helaian');
 // ---------- tukar ke paparan lama & balik ----------
 w.eval("phPaparan('lama')");ok(on('prog-list').closest('.pg > *').style.display===''&&on('ph-pengelola').style.display==='none','Paparan lama: senarai asal dipaparkan semula');
 w.eval("phPaparan('baru')");ok(on('ph-pengelola').style.display===''&&on('prog-list').closest('.pg > *').style.display==='none','Paparan baharu dipulihkan');
 console.log(out.join(String.fromCharCode(10)));console.log('RALAT:',errs.join(String.fromCharCode(10))||'tiada');process.exit(0)})();`;
fs.writeFileSync('/tmp/t/sim3_run.js',head+body);
