Deno.env.set("AI_CHAT_UJI","1"); Deno.env.set("GEMINI_API_KEY","gk"); Deno.env.set("SUPABASE_SERVICE_ROLE_KEY","SVCKEY");
const { kendali, bersihkanArgumen, alatUntukPeranan } = await import("./ai.ts");
const out: string[] = []; const ok=(c:boolean,m:string)=>out.push((c?"LULUS  ":"GAGAL  ")+m);
type Call={url:string,auth:string|null,body:any}; let calls:Call[]=[]; let geminiScript:any[]=[]; let roleOf:Record<string,string>={ADM:"admin",GURU:"guru"};
globalThis.fetch = async (u:any, init:any={}) => {
  const url=String(u); const body=init.body?JSON.parse(init.body):null; calls.push({url,auth:init.headers?.Authorization||null,body});
  if(url.includes("/rpc/profil_saya")){ const kp=body.p_no_kp; const tok=body.p_token;
    if(tok!=="a".repeat(48)) return new Response(JSON.stringify({message:"Sesi tidak sah"}),{status:400});
    return new Response(JSON.stringify([{role:roleOf[kp.slice(0,3)]||"guru",nama:"X"}]),{status:200}); }
  if(url.includes("/rpc/")) return new Response(JSON.stringify([{nama_peserta:"MURID A",jumlah_markah:10}]),{status:200});
  if(url.includes("generativelanguage")){ const s=geminiScript.shift(); if(!s) return new Response(JSON.stringify({candidates:[{content:{parts:[{text:"JAWAPAN"}]}}]}),{status:200});
    return new Response(JSON.stringify(s.body||{}),{status:s.status||200}); }
  return new Response("?",{status:404});
};
const TOK="a".repeat(48);
const req=(b:any)=>new Request("http://x/",{method:"POST",body:JSON.stringify(b)});
const geminiCalls=()=>calls.filter(c=>c.url.includes("generativelanguage"));
// 1. tiada token
let r=await kendali(req({message:"hai"})); let j=await r.json(); ok(r.status===401&&j.code==="AI_SESI","tiada token -> 401 AI_SESI");
ok(geminiCalls().length===0,"Gemini TIDAK dipanggil tanpa sesi");
// 2. token salah
r=await kendali(req({message:"hai",noKP:"ADM000000001",token:"b".repeat(48)})); j=await r.json(); ok(r.status===401,"token salah -> 401");
// format token tak sah (suntikan)
r=await kendali(req({message:"hai",noKP:"ADM0/../x",token:TOK})); ok((await r.json()).code==="AI_SESI","format No.KP tak sah ditolak");
// 3. mesej terlalu panjang
r=await kendali(req({message:"x".repeat(1001),noKP:"ADM000000001",token:TOK})); ok(r.status===400,"mesej >1000 -> 400");
// 4. guru: alat nama individu tidak diisytiharkan & panggilan dihalang
calls=[]; geminiScript=[{body:{candidates:[{content:{parts:[{functionCall:{name:"analitik_murid_terbaik",args:{p_limit:5}}}]}}]}}];
r=await kendali(req({message:"murid terbaik?",noKP:"GURU00000001",token:TOK})); j=await r.json();
const decl=JSON.stringify(geminiCalls()[0].body.tools); ok(!decl.includes("analitik_murid_terbaik")&&!decl.includes("analitik_guru_terbaik")&&decl.includes("analitik_ringkasan"),"guru: alat murid/guru terbaik TIDAK diisytiharkan kepada Gemini");
ok(!calls.some(c=>c.url.includes("analitik_murid_terbaik")),"guru: RPC analitik_murid_terbaik TIDAK dipanggil walau Gemini memintanya");
ok(JSON.stringify(geminiCalls()[1].body.contents).includes("tidak dibenarkan"),"guru: Gemini diberi ralat 'tidak dibenarkan'");
// 5. admin: had p_limit & kunci service
calls=[]; geminiScript=[{body:{candidates:[{content:{parts:[{functionCall:{name:"analitik_guru_terbaik",args:{p_limit:99999,p_extra:"x"}}}]}}]}}];
r=await kendali(req({message:"guru terbaik?",noKP:"ADM000000001",token:TOK})); j=await r.json();
const rpc=calls.find(c=>c.url.includes("/rpc/analitik_guru_terbaik"));
ok(!!rpc&&rpc.body.p_limit===20&&rpc.body.p_extra===undefined,"admin: p_limit dikawal ke 20, parameter asing dibuang");
ok(!!rpc&&rpc.auth==="Bearer SVCKEY","RPC guna kunci SERVICE ROLE (bukan anon)");
ok(j.reply==="JAWAPAN","admin: jawapan akhir dipulangkan");
// 6. nama alat berniat jahat
calls=[]; geminiScript=[{body:{candidates:[{content:{parts:[{functionCall:{name:"../admin_senarai_akaun",args:{p_no_kp:"1",p_token:"2"}}}]}}]}}];
await kendali(req({message:"x",noKP:"ADM000000001",token:TOK}));
ok(!calls.some(c=>c.url.includes("admin_senarai_akaun")),"nama alat di luar senarai putih TIDAK dipanggil (tiada path injection)");
// 7. sejarah dipotong
calls=[]; geminiScript=[]; const hist=Array.from({length:30},(_,i)=>({role:i%2?"model":"user",text:"t"+i+"y".repeat(3000)}));
await kendali(req({message:"x",noKP:"ADM000000001",token:TOK,history:hist}));
const c0=geminiCalls()[0].body.contents; ok(c0.length===11&&c0[0].parts[0].text.length<=1500,"sejarah: 10 giliran terakhir, setiap satu <=1500 aksara");
// 8. bersihkanArgumen
ok(JSON.stringify(bersihkanArgumen("analitik_carian_sekolah",{p_nama:"SK "+"A".repeat(500)+"\u0000",p_limit:5})).length<150,"carian sekolah: nama dipotong 80 & tiada p_limit");
ok(bersihkanArgumen("analitik_ringkasan",{p_limit:"abc"}).p_limit===10 && bersihkanArgumen("x",{p_limit:-5}).p_limit===1,"p_limit tidak sah -> 10 / minimum 1");
// 9. Gemini 503 -> cuba semula
calls=[]; geminiScript=[{status:503,body:{}},{status:503,body:{}}];
let t=Date.now(); r=await kendali(req({message:"x",noKP:"ADM000000002",token:TOK})); j=await r.json();
ok(r.status===200&&j.reply==="JAWAPAN"&&geminiCalls().length===3,"Gemini 503 dua kali lalu berjaya pada percubaan ke-3 (cuba semula)");
geminiScript=[{status:503,body:{}},{status:503,body:{}},{status:503,body:{}}]; calls=[];
r=await kendali(req({message:"x",noKP:"ADM000000002",token:TOK})); j=await r.json();
ok(r.status===503&&j.code==="AI_SIBUK","Gemini 503 berterusan -> 503 AI_SIBUK (bukan 'belum dideploy')");
// 10. had kadar
let last=0; for(let i=0;i<25;i++){ geminiScript=[]; const rr=await kendali(req({message:"x",noKP:"ADM000000009",token:TOK})); last=rr.status; if(rr.status===429) break; }
ok(last===429,"had kadar: >20 mesej/minit -> 429 AI_HAD");
// 11. alatUntukPeranan
ok(alatUntukPeranan("admin").length===7&&alatUntukPeranan("guru").length===5&&alatUntukPeranan("xyz").length===0,"alat ikut peranan: admin 7, guru 5, tidak dikenali 0");
console.log(out.join("\n"));
