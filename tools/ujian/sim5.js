const fs=require('fs');let src=fs.readFileSync('/tmp/t/sim2.js','utf8');
// guna semula pembina jsdom daripada sim2 sehingga selepas beforeParse; ganti badan ujian
let head=src.slice(0,src.indexOf(" await sleep(1800);"));
head=head.replace("url:'file://'+dir+'/index.html'","url:'http://localhost/index.html'")
 .replace("fetch(url){if(url.startsWith('file://'))","fetch(url){if(url.startsWith('http://localhost/'))return Promise.resolve(fs.readFileSync(path.join(dir,decodeURIComponent(url.replace('http://localhost/','').split('?')[0]))));if(url.startsWith('file://'))");
const body=`
 await sleep(1800);const w=dom.window,d=w.document;
 w.eval("_sesi={noKP:'900101011234',token:'"+'a'.repeat(48)+"',role:'admin',nama:'ADM',kodSekolah:''}");
 const errTxt=()=>Array.prototype.map.call(d.querySelectorAll('#ai-body .ai-msg.err'),e=>e.textContent).join('|');
 const hantar=async(txt)=>{d.getElementById('ai-input').value=txt;await w.eval('aiSend()');await sleep(100);};
 let captured=null;
 w.eval("sb.functions.invoke=function(n,o){window.__body=o.body;return Promise.resolve({data:{reply:'Hai dari AI'},error:null})}");
 await hantar('soalan 1');
 const bd=w.__body;ok(bd&&bd.noKP==='900101011234'&&/^a{48}$/.test(bd.token)&&bd.message==='soalan 1','aiSend menghantar noKP + token + mesej');
 ok(/Hai dari AI/.test(d.getElementById('ai-body').textContent),'jawapan AI dipaparkan');
 const mkErr=(code,status)=>"sb.functions.invoke=function(){return Promise.resolve({data:null,error:{message:'Edge Function returned a non-2xx status code',context:{json:function(){return Promise.resolve({code:'"+code+"'})}}}})}";
 w.eval(mkErr('AI_SIBUK'));await hantar('x');ok(/sedang sibuk/.test(errTxt())&&!/belum dideploy/.test(errTxt()),'AI_SIBUK -> mesej "sedang sibuk" (bukan "belum dideploy")');
 w.eval(mkErr('AI_SESI'));await hantar('x');ok(/Sesi anda telah tamat/.test(errTxt()),'AI_SESI -> mesej sesi tamat');
 w.eval(mkErr('AI_HAD'));await hantar('x');ok(/Terlalu banyak soalan/.test(errTxt()),'AI_HAD -> mesej had kadar');
 w.eval("sb.functions.invoke=function(){return Promise.reject(new Error('Failed to fetch'))}");
 await hantar('x');ok(/Tidak dapat menghubungi Pembantu AI/.test(errTxt()),'ralat rangkaian -> mesej sambungan');
 ok(d.getElementById('ai-input').getAttribute('maxlength')==='1000','input AI maxlength=1000');
 console.log(out.join(String.fromCharCode(10)));console.log('RALAT:',errs.join(String.fromCharCode(10))||'tiada');process.exit(0)})();`;
fs.writeFileSync('/tmp/t/sim3_run.js',head+body);
