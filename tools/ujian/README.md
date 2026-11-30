# Harness ujian jsdom (tanpa pelayar sebenar)
Semua ujian memuatkan `index.html` + skrip dalam **jsdom 22.1.0** dengan Supabase TIRUAN (rpc/from). Jsdom TIDAK memaparkan layout — semakan visual masih perlu dibuat manual.
- `sim3.js` ialah PENJANA (kepala + pembina jsdom/rpc tiruan); `simN.js` menyalin kepala itu dan menambah badan ujian `sim3_run.js`, kemudian dijalankan dengan `node sim3_run.js <tapak>`.
- `simN_body.txt` = badan ujian sumber bagi sim9/10/11 (jana semula `simN.js`: gabung kepala `sim3.js` sebelum `const body=` + badan).
- Pitfall: badan ujian berada dalam template literal JS → jangan guna regex dengan `\s`/`\/`; guna `indexOf`/`split().join()`.
- `ai-chat/uji.ts`: ujian Deno untuk edge function (pasang Deno melalui `npm i deno`; salin `supabase/functions/ai-chat/index.ts` sebagai `ai.ts`; `AI_CHAT_UJI=1 deno run -A uji.ts`).
- Jalankan semua: `bash tools/ujian/jalankan.sh [dist]`.
