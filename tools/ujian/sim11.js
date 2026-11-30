const fs=require('fs');let src=fs.readFileSync('/tmp/t/sim2.js','utf8');
// guna semula pembina jsdom daripada sim2 sehingga selepas beforeParse; ganti badan ujian
let head=src.slice(0,src.indexOf(" await sleep(1800);"));
head=head.replace("url:'file://'+dir+'/index.html'","url:'http://localhost/index.html'")
 .replace("fetch(url){if(url.startsWith('file://'))","fetch(url){if(url.startsWith('http://localhost/'))return Promise.resolve(fs.readFileSync(path.join(dir,decodeURIComponent(url.replace('http://localhost/','').split('?')[0]))));if(url.startsWith('file://'))");
const body=`
 await sleep(1800);const w=dom.window,d=w.document;
 w.eval("_SEKOLAH_STATIK=[{kod:'QBA0001',nama:'SK ALPHA'},{kod:'QBA0002',nama:'SK BETA'},{kod:'QBA0003',nama:'SK GAMMA'},{kod:'QEA0001',nama:'SMK DELTA'},{kod:'QBA0009',nama:'SK KOSONG'},{kod:'Y044',nama:'PPD SUBIS'}];_sesi={noKP:'1',token:'"+'a'.repeat(48)+"',role:'admin',nama:'A',kodSekolah:''}");
 const P=[{ID:'P1','Nama Program':'PROG DAERAH',Peringkat:'DAERAH',Status:'AKTIF','Aktiviti Luar':false},{ID:'P2','Nama Program':'PROG BAHAGIAN',Peringkat:'BAHAGIAN',Status:'AKTIF','Aktiviti Luar':false},{ID:'P3','Nama Program':'PROG LUAR',Peringkat:'DAERAH',Status:'AKTIF','Aktiviti Luar':true}];
 const py=(pid,sek,gn,gk,pn,pk)=>({'Program ID':pid,'Nama Sekolah':sek,'Nama Guru':gn,'No KP Guru':gk,'Nama Peserta':pn,'No KP Peserta':pk,'Kategori Penyertaan':'INDIVIDU LELAKI'});
 const pc=(pid,sek,tp,gn,gk,pn,pk,kat)=>({'Program ID':pid,'Nama Program':'X','Nama Sekolah':sek,Tempat:tp,Kategori:kat||'INDIVIDU LELAKI',Peringkat:(pid==='P2'?'BAHAGIAN':'DAERAH'),'Nama Guru':gn,'No KP Guru':gk,'Nama Peserta':pn,'No KP Peserta':pk});
 const PY=[
  py('P1','SK ALPHA','AMIR BIN ALI','800101-01-1111','ALI A','100101-01-1001'),py('P2','SK ALPHA','AMIR BIN ALI','800101011111','ALI A','100101011001'),
  py('P1','SK BETA','BELLA BINTI OMAR','810202022222','BAKAR B','100202022002'),py('P2','SK BETA','BELLA BINTI OMAR','810202022222','BAKAR B','100202022002'),
  py('P1','SK GAMMA','GUNA BIN SAM','','GINA G',''),py('P3','SK GAMMA','GUNA BIN SAM','','GINA G',''),
  py('P1','SK ALPHA','NUR SYAFINA BINTI MUHAMMAD','950930135630','CATUR C','100303033003'),py('P1','SK ALPHA','NURSYAFINA BINTI MOHD','950930-13-5630','CATUR C','100303033003'),
  py('P1','SK ALPHA','NURSYAFINA BINTI MOHD','950930-13-5630','DANI D','100404044004'),
  py('P1','SMK DELTA','DELIMA BINTI DIN','820303033333','EDDY E','100505055005')];
 const PC=[
  pc('P1','SK ALPHA','TEMPAT PERTAMA','AMIR BIN ALI | BELLA BINTI OMAR','800101-01-1111 | 810202-02-2222','ALI A','100101-01-1001'),
  pc('P1','SK BETA','TEMPAT KEDUA','BELLA BINTI OMAR','810202022222','BAKAR B','100202022002'),
  pc('P1','SK GAMMA','TEMPAT KETIGA','GUNA BIN SAM','','GINA G','')];
 w.eval("_aPg="+JSON.stringify(P)+";_aP="+JSON.stringify(PY)+";_aPnc="+JSON.stringify(PC)+";");
 const R=w.eval("rkKiraSemua('TERAS')");const g=R.rows.guru,s=R.rows.sek,m=R.rows.pes;
 const cari=(a,n)=>a.filter(x=>x.nama===n||(x.alias||[]).indexOf(n)>=0)[0];
 // ===== guru: pecah ' | ', KP digit, alias =====
 const amir=cari(g,'AMIR BIN ALI'),bella=cari(g,'BELLA BINTI OMAR');
 ok(!!amir&&!!bella&&!g.some(x=>x.nama.indexOf('|')>=0),'guru berganda "A | B" dipecahkan kepada dua guru (tiada entiti bernama "A | B")');
 ok(amir.kp==='800101011111'&&amir.penc===11&&amir.nPenc===1,'AMIR: KP berdash & tanpa dash digabung (800101011111); pencapaian P1 = 11 mata');
 ok(bella.penc===21&&bella.nPenc===1,'BELLA: dikredit pencapaian bersama (11) + sekolah lain (10) dalam program sama -> kedudukan terbaik setiap program/kategori = dedup mengikut sekolah: ' + bella.penc);
 const syaf=cari(g,'NUR SYAFINA BINTI MUHAMMAD');
 ok(!!syaf&&syaf.kp==='950930135630'&&syaf.alias.length===1&&g.filter(x=>x.kp==='950930135630').length===1,'dua ejaan nama bagi KP sama = SATU guru + alias ('+syaf.nama+' / '+syaf.alias.join(',')+')');
 ok(syaf.nama==='NURSYAFINA BINTI MOHD','nama paparan = ejaan paling kerap (NURSYAFINA BINTI MOHD, 3 rekod)');
 ok(w.eval("rkCari(rkKiraSemua('TERAS').rows.guru,'nur syafina',5)").length>=1&&w.eval("rkCari(rkKiraSemua('TERAS').rows.guru,'95093013',5)").length===1,'carian menjumpai guru melalui ejaan alias DAN melalui No. KP');
 const guna=cari(g,'GUNA BIN SAM');ok(!!guna&&guna.penc===9,'guru tanpa KP kekal (nama|sekolah) dengan pencapaian 9 (KETIGA)');
 // ===== peraturan susunan =====
 const A=w.eval("rkSusun(rkKiraSemua('TERAS').rows.sek,'all','SEMUA')");
 ok(A[0].ada===true&&A.filter(x=>x.ada).length===3&&A.slice(0,3).every(x=>x.ada),'sekolah: yang ADA pencapaian disusun dahulu (3 sekolah)');
 const sa=cari(s,'SK ALPHA'),sb=cari(s,'SK BETA'),sg=cari(s,'SK GAMMA');
 ok(sa.penc===11&&sa.pelProg===11&&sa.skor===22&&sa.pel===23,'SK ALPHA: skor = pencapaian 11 + kredit pelibatan program ber-pencapaian (P1=11) = 22; pelibatan semua program = 23 (P1 11 + P2 12) -> '+[sa.penc,sa.pelProg,sa.skor,sa.pel]);
 ok(sb.skor===21&&sg.skor===20,'SK BETA 21, SK GAMMA 20 (pelibatan P3 aktiviti luar tidak dikira dalam skop TERAS)');
 ok(A[0].nama==='SK ALPHA'&&A[1].nama==='SK BETA'&&A[2].nama==='SK GAMMA','urutan: ALPHA(22) > BETA(21) > GAMMA(20)');
 const sdelta=cari(s,'SMK DELTA');ok(sdelta.ada===false&&A.indexOf(A.filter(x=>x.nama==='SMK DELTA')[0])>2,'SMK DELTA (hanya pelibatan) disusun selepas yang berpencapaian');
 ok(!!cari(s,'SK KOSONG')&&cari(s,'SK KOSONG').nPel===0&&!cari(s,'PPD SUBIS'),'sekolah tanpa sebarang data tetap disenaraikan (SK KOSONG); PPD bukan sekolah tidak ditambah');
 // pelibatan banyak tidak mengatasi pencapaian
 const PY2=PY.slice();for(let i=0;i<30;i++)PY2.push(py('P2','SK DELTA',''+i,'','',''));
 w.eval("_aP="+JSON.stringify(PY2.concat([py('P1','SMK DELTA','X','','Z','')]))+";");
 const A2=w.eval("rkSusun(rkKiraSemua('TERAS').rows.sek,'all','SEMUA')");
 ok(A2.filter(x=>x.ada).length===3&&A2.slice(0,3).every(x=>x.ada),'pelibatan banyak tidak mengatasi sekolah berpencapaian');
 w.eval("_aP="+JSON.stringify(PY)+";");
 // pemisah jenis & pangkat seri
 const SR=w.eval("rkSusun(rkKiraSemua('TERAS').rows.sek,'all','SR')"),SM=w.eval("rkSusun(rkKiraSemua('TERAS').rows.sek,'all','SM')");
 ok(SM.length===1&&SM[0].nama==='SMK DELTA'&&SR.every(x=>x.jenis==='SR'),'tapis SR/SM berfungsi; SMK DELTA seorang dalam SM');
 // skop KESELURUHAN: aktiviti luar dikira sebagai pelibatan (kredit mengikut polisi)
 const K=w.eval("rkKiraSemua('SEMUA')").rows.sek,kg=cari(K,'SK GAMMA');
 ok(kg.nPel===2&&cari(w.eval("rkKiraSemua('TERAS')").rows.sek,'SK GAMMA').nPel===1,'skop: TERAS 1 program, KESELURUHAN 2 program (termasuk aktiviti luar) bagi SK GAMMA');
 // ===== PANEL =====
 w.eval("loadProgs=function(){return Promise.resolve()};loadDash=function(){return Promise.resolve()};loadAkaun=function(){return Promise.resolve()};loadProgsForPeny=function(b,cb){if(cb)cb();return Promise.resolve()};");
 w.eval("showPage('dashboard')");await sleep(400);
 w.eval("rkpSet({sek:getSkor(_aPnc,'Nama Sekolah',_aP,_aPg),guru:getSkor(_aPnc,'Nama Guru',_aP,_aPg),pes:getSkor(_aPnc,'Nama Peserta',_aP,_aPg)})");
 const panel=d.getElementById('rk-panel');
 ok(!!panel&&panel.querySelectorAll('.rkp-chip').length===10,'panel ranking: 10 cip (3 entiti + 4 paparan + 3 jenis)');
 ok(panel.querySelectorAll('.rkp-row').length<=5,'paparan lalai: tidak lebih 5 baris');
 w.eval("rkpSet2('ent','guru')");ok(/Guru/.test(panel.textContent)&&panel.querySelector('.rkp-nama')!==null,'cip Guru menukar senarai');
 w.eval("rkpSet2('view','belum')");const belum=panel.querySelectorAll('.rkp-row');ok(Array.prototype.every.call(belum,r=>/Pelibatan/.test(r.textContent)),'paparan "Belum berpencapaian": hanya yang tiada pencapaian (susun ikut pelibatan)');
 w.eval("rkpSet2('view','all');rkpSet2('ent','sek')");
 w.eval("document.getElementById('rkp-q').value='gam';rkpCari('gam')");await sleep(250);
 ok(d.getElementById('rkp-sug').style.display==='block'&&d.getElementById('rkp-sug').textContent.indexOf('SK GAMMA')>=0,'cadangan carian: SK GAMMA muncul bila taip "gam"');
 w.eval("rkpPilih('SK GAMMA')");ok(/Keseluruhan/.test(d.getElementById('rkp-found').textContent)&&/#3/.test(d.getElementById('rkp-found').textContent),'hasil carian: kedudukan SK GAMMA #3 ditunjukkan');
 w.eval("window.__sd=null;showDet=function(k,t){window.__sd=[k,t]};");d.querySelector('.rkp-row').click();ok(w.__sd&&w.__sd[1]==='sek','klik baris membuka butiran (showDet) bagi entiti yang betul');
 ok(!!d.querySelector('.rk-lama'),'kad ranking lama disembunyikan (kelas rk-lama)');
 console.log(out.join(String.fromCharCode(10)));console.log('RALAT:',errs.join(String.fromCharCode(10))||'tiada');process.exit(0)})();`;
fs.writeFileSync('/tmp/t/sim3_run.js',head+body);
