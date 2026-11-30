const fs=require('fs');let src=fs.readFileSync('/tmp/t/sim2.js','utf8');
// guna semula pembina jsdom daripada sim2 sehingga selepas beforeParse; ganti badan ujian
let head=src.slice(0,src.indexOf(" await sleep(1800);"));
head=head.replace("function rpcImpl(n,a){calls.push([n,a]);","function rpcImpl(n,a){calls.push([n,a]); if(n==='anugerah_keputusan')return{data:globalThis.__agdata(a),error:null}; if(n==='anugerah_config_simpan')return{data:{ok:true},error:null};");
head=head.replace("url:'file://'+dir+'/index.html'","url:'http://localhost/index.html'")
 .replace("fetch(url){if(url.startsWith('file://'))","fetch(url){if(url.startsWith('http://localhost/'))return Promise.resolve(fs.readFileSync(path.join(dir,decodeURIComponent(url.replace('http://localhost/','').split('?')[0]))));if(url.startsWith('file://'))");
const body=`
 await sleep(1800);const w=dom.window,d=w.document;
 const cfg={normalisasi_peratusan:0.9,kecuali_kod:['Y044'],
  kategori:{berat:{mata:30,placements:10,program:20,peserta:15,bidang:10,kemenjadian:5,kualiti:10},mod:'MUTLAK',ambang:{emas:75,perak:55,gangsa:35},peratus:{emas:15,perak:25,gangsa:30},syarat:{emas:{placements:3,program:8},perak:{placements:1,program:5},gangsa:{placements:0,program:3}},saguhati:{program:1}},
  top:{berat:{mata:55,placements:20,program:10,peserta:5,bidang:5,kemenjadian:5,kualiti:0},bilangan:5,skor_minimum:20},
  guru:{berat:{mata:50,placements:15,program:15,peserta:10,bidang:5,kualiti:5},bilangan:5,skor_minimum:20}};
 const sk=(n,j,s,k,extra)=>Object.assign({kod:'Q'+n,nama:n,jenis:j,mata:50,placements:4,t1:1,prog:9,peserta:20,bidang:3,kemenjadian:.5,kualiti:.9,skor_kat:s,skor_top:s,kategori:k,kategori_asal:k,turun:false,tidak_konsisten:false,kedudukan_top:1,kedudukan_kat:1,mata_dianggar:0},extra||{});
 globalThis.__calls=[];
 globalThis.__agdata=function(a){ globalThis.__calls.push(a); return {tahun:2026,config:(a.p_config?Object.assign({},cfg,a.p_config):cfg),
   sekolah:[sk('SEKOLAH A','SR',90,'EMAS'),sk('<img src=x onerror=window.__xss=1>','SR',60,'PERAK',{turun:true,kategori_asal:'EMAS',kedudukan_kat:2}),sk('SMK B','SM',40,'GANGSA',{kedudukan_kat:3}),sk('SEKOLAH D','SR',10,'SAGUHATI',{kedudukan_kat:4}),sk('SEKOLAH E','SR',5,'TIADA',{kedudukan_kat:5,prog:0,placements:0})],
   top_sekolah:{SR:[{kedudukan:1,kod:'QA',nama:'SEKOLAH A',skor:90,mata:100,t1:3,placements:8,prog:12,peserta:40},{kedudukan:2,kod:'QX',nama:'SEKOLAH X',skor:70,mata:60,t1:1,placements:5,prog:10,peserta:30},{kedudukan:2,kod:'QY',nama:'SEKOLAH Y',skor:70,mata:60,t1:1,placements:5,prog:10,peserta:30}],SM:[{kedudukan:1,kod:'QB',nama:'SMK B',skor:80,mata:70,t1:2,placements:6,prog:9,peserta:50}]},
   top_guru:{SR:[{kedudukan:1,gid:'1',nama:'GURU SATU',sekolah:'SEKOLAH A',skor:77,mata:50,t1:3,placements:4,prog:3,peserta:5,tanpa_kp:false}],SM:[]},
   ringkasan:{emas:1,perak:1,gangsa:1,saguhati:2,tiada:1,jumlah_sekolah:4,tiada_penyertaan:1,tidak_konsisten:0,jumlah_guru:10},
   amaran:{unit_markah_dianggar:6,baris_pencapaian:280,baris_keseluruhan_dikecualikan:10,baris_penyertaan_tanpa_peserta:274,pencapaian_guru_berganda:121,guru_tanpa_kp:1,pencapaian_tanpa_guru:3}}; };
 const tab=d.getElementById('nt-anugerah'),bn=d.getElementById('bnav-anugerah');
 ok(!!tab&&!!bn&&!!d.getElementById('pg-anugerah'),'tab, bnav & halaman Anugerah wujud');
 // guru: disembunyikan & disekat
 w.eval("_sesi={noKP:'9',token:'"+'a'.repeat(48)+"',role:'guru',nama:'G',kodSekolah:'Q1'}");w.eval('_applyRoleUI()');
 ok(tab.style.display==='none'&&bn.style.display==='none','guru: tab Anugerah disembunyikan');
 w.eval("_doShowPage('anugerah')");ok(!d.getElementById('pg-anugerah').classList.contains('on'),'guru: _doShowPage(anugerah) disekat');
 w.eval("_sesi.role='pkk'");w.eval('_applyRoleUI()');ok(tab.style.display==='none','PKK: tab Anugerah disembunyikan');
 // admin
 w.eval("_sesi={noKP:'1',token:'"+'a'.repeat(48)+"',role:'admin',nama:'A',kodSekolah:''}");w.eval('_applyRoleUI()');
 ok(tab.style.display===''&&bn.style.display==='flex','admin: tab & bnav dipaparkan');
 w.eval("loadProgs=function(){return Promise.resolve()};loadDash=function(){return Promise.resolve()};loadAkaun=function(){return Promise.resolve()};");
 w.eval("_doShowPage('anugerah')");await sleep(600);
 ok(d.getElementById('pg-anugerah').classList.contains('on'),'admin: halaman Anugerah dibuka');
 ok(globalThis.__calls.length===1&&globalThis.__calls[0].p_tahun>=2025&&globalThis.__calls[0].p_config===null,'RPC anugerah_keputusan dipanggil (tahun, tiada override)');
 ok(!!d.getElementById('ag-w-kategori-mata')&&!!d.getElementById('ag-w-guru-kualiti')&&d.getElementById('ag-jml-kategori').textContent.indexOf('Jumlah: 100')>=0,'borang rubrik dirender, jumlah berat = 100');
 ok(d.querySelectorAll('.ag-card').length===6&&/Emas|EMAS/.test(d.getElementById('ag-hasil').textContent),'kad ringkasan dipaparkan');
 ok(d.getElementById('ag-hasil').textContent.indexOf('NOTA DATA (8 perkara)')>=0&&/JADUAL 6/.test(d.getElementById('ag-hasil').textContent),'nota data dipaparkan (JADUAL 6 rasmi, dsb.)');
 ok(!w.__xss&&!d.querySelector('#ag-isi img'),'nama sekolah dengan HTML dilepaskan (tiada XSS)');
 ok(/turun dari EMAS/.test(d.getElementById('ag-isi').textContent),'sekolah diturunkan taraf ditanda');
 // tapis & cari
 w.eval("agFilt('emas')");ok(d.querySelectorAll('#ag-isi tbody tr').length===1,'tapis EMAS -> 1 sekolah');
 w.eval("agFilt('saguhati')");ok(d.querySelectorAll('#ag-isi tbody tr').length===1&&/SAGUHATI/.test(d.getElementById('ag-isi').textContent),'tapis SAGUHATI -> 1 sekolah dengan lencana');
 ok(d.getElementById('ag-sg-prog').value==='1'&&d.getElementById('ag-kecuali').value==='Y044','borang: syarat saguhati=1 & kod dikecualikan=Y044');
 w.eval("agFilt('semua')");
 w.eval("agFilt('semua')");w.eval("agCari('smk')");ok(d.querySelectorAll('#ag-isi tbody tr').length===1,'carian "smk" -> 1 sekolah');w.eval("agCari('')");
 // tab SR: pingat & seri
 w.eval("agTab('sr')");const sr=d.getElementById('ag-isi').textContent;
 ok(/🥇/.test(sr)&&/🥈/.test(sr)&&(sr.match(/SERI/g)||[]).length===2,'tab SR: pingat 1/2 dan tanda SERI bagi kedudukan sama');
 w.eval("agTab('gsm')");ok(d.getElementById('ag-isi').textContent.indexOf('skor minimum (20)')>=0,'tab guru SM kosong: mesej skor minimum');
 w.eval("agTab('gsr')");ok(/GURU SATU/.test(d.getElementById('ag-isi').textContent)&&/SEKOLAH A/.test(d.getElementById('ag-isi').textContent),'tab guru SR: nama guru & sekolah');
 // borang -> pratonton
 d.getElementById('ag-w-kategori-mata').value='25';d.getElementById('ag-w-kategori-kualiti').value='15';w.eval('_agKemasJumlah()');
 d.getElementById('ag-amb-emas').value='80';d.getElementById('ag-mod').value='PERCENTILE';w.eval('_agKemasMod()');
 ok(d.getElementById('ag-peratus').style.display==='block'&&d.getElementById('ag-ambang').style.display==='none','mod PERCENTILE menukar medan ambang/peratus');
 globalThis.__calls.length=0;await w.eval('agPratonton()');await sleep(300);
 const ov=globalThis.__calls[0]&&globalThis.__calls[0].p_config;
 ok(!!ov&&ov.kategori.berat.mata===25&&ov.kategori.mod==='PERCENTILE'&&ov.kategori.ambang.emas===80&&ov.normalisasi_peratusan===0.9&&ov.kategori.saguhati.program===1&&JSON.stringify(ov.kecuali_kod)==='["Y044"]','pratonton menghantar rubrik daripada borang');
 // jumlah bukan 100 -> disekat
 d.getElementById('ag-w-top-mata').value='60';w.eval('_agKemasJumlah()');
 ok(/✗/.test(d.getElementById('ag-jml-top').textContent),'penunjuk jumlah berat menunjukkan ralat');
 globalThis.__calls.length=0;await w.eval('agPratonton()');await sleep(100);
 ok(globalThis.__calls.length===0&&/tepat 100/.test(d.getElementById('tc').textContent),'jumlah berat !=100: pratonton disekat dengan mesej');
 // simpan (sahkan auto)
 d.getElementById('ag-w-top-mata').value='55';w.eval('_agKemasJumlah()');
 w.eval("askConfirm=function(a,b,cb){cb();}");globalThis.__calls.length=0;
 await w.eval('agSimpan()');await sleep(400);
 ok(calls.some(c=>c[0]==='anugerah_config_simpan'&&c[1].p_config.kategori.berat.mata===25&&c[1].p_no_kp==='1'),'SIMPAN memanggil anugerah_config_simpan dengan rubrik borang + sesi admin');
 // nilai lalai
 w.eval('agLalai()');ok(d.getElementById('ag-w-kategori-mata').value==='30'&&d.getElementById('ag-amb-emas').value==='75'&&d.getElementById('ag-mod').value==='MUTLAK','NILAI LALAI memulihkan borang');
 // eksport
 w.eval("window.XLSX={utils:{book_new:function(){return{sheets:[]}},aoa_to_sheet:function(a){return{rows:a.length}},book_append_sheet:function(wb,ws,n){wb.sheets.push(n)}},writeFile:function(wb,n){window.__xl={wb:wb,n:n}}}");
 w.eval('agEksport()');
 ok(!!w.__xl&&w.__xl.n==='Anugerah_UPBM_Subis_2026.xlsx'&&w.__xl.wb.sheets.length===6,'eksport Excel: 6 helaian ('+(w.__xl?w.__xl.wb.sheets.join(', '):'-')+')');
 console.log(out.join(String.fromCharCode(10)));console.log('RALAT:',errs.join(String.fromCharCode(10))||'tiada');process.exit(0)})();`;
fs.writeFileSync('/tmp/t/sim3_run.js',head+body);
