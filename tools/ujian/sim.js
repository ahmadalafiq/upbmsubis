const {JSDOM,ResourceLoader,VirtualConsole}=require('jsdom');const fs=require('fs'),path=require('path');
const dir=process.argv[2];
const rows=[{id:'1',nama:'ADMIN',role:'admin',no_kp:'900101011234',no_tel:'0123',kod_sekolah:'QBA0001',nama_sekolah:'SK A',status:'AKTIF',tarikh_daftar:'2026-01-01T00:00:00Z'},{id:'2',nama:'GURU',role:'guru',no_kp:'900101011235',no_tel:'0124',kod_sekolah:'QBA0002',nama_sekolah:'SK B',status:'MENUNGGU',tarikh_daftar:'2026-02-01T00:00:00Z'}];
function mk(){const q=()=>new Proxy(function(){},{get(t,k){if(k==='then')return(r,j)=>Promise.resolve({data:[],error:null}).then(r,j);return q()},apply(){return q()}});
 return {auth:{onAuthStateChange(){return{data:{subscription:{unsubscribe(){}}}}},getSession(){return Promise.resolve({data:{session:null}})},signOut(){return Promise.resolve({})},signInWithOAuth(){return Promise.resolve({})}},
 rpc(n){return Promise.resolve({data:n==='admin_senarai_akaun'?rows:[],error:null})},from(){return q()},functions:{invoke(){return Promise.resolve({data:null,error:null})}},channel(){return q()}}}
class RL extends ResourceLoader{fetch(url){if(url.startsWith('file://'))return Promise.resolve(fs.readFileSync(decodeURIComponent(url.replace('file://','').split('?')[0])));
 if(/supabase-js/.test(url))return Promise.resolve(Buffer.from('window.supabase={createClient:function(){return window.__mk()}};'));
 if(/xlsx/.test(url))return Promise.resolve(Buffer.from('window.XLSX={utils:{},read(){},write(){}};'));return Promise.resolve(Buffer.from(''))}}
(async()=>{const errs=[];const vc=new VirtualConsole();vc.on('jsdomError',e=>errs.push('jsdomError: '+(e.detail&&e.detail.stack||e.message).toString().slice(0,400)));vc.on('error',e=>errs.push('err: '+e));vc.on('warn',e=>errs.push('warn: '+e));
 const dom=await JSDOM.fromFile(path.join(dir,'index.html'),{runScripts:'dangerously',resources:new RL(),pretendToBeVisual:true,virtualConsole:vc,url:'file://'+dir+'/index.html',beforeParse(w){w.__mk=mk;w.matchMedia=()=>({matches:false,addListener(){},removeListener(){},addEventListener(){}});w.scrollTo=()=>{};}});
 await new Promise(r=>setTimeout(r,2000));const w=dom.window;
 try{w.eval("_sesi={noKP:'900101011234',token:'x',role:'admin',nama:'ADMIN'}");}catch(e){errs.push('set sesi: '+e.message)}
 try{w.eval("showPage('akaun')");}catch(e){errs.push('showPage: '+e.stack.slice(0,400))}
 await new Promise(r=>setTimeout(r,1500));
 console.log('akaun-list:',w.document.getElementById('akaun-list').textContent.replace(/\s+/g,' ').slice(0,300));
 console.log(errs.join('\n')||'tiada ralat');process.exit(0)})();
