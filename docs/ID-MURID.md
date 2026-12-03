# ID Murid & Guru, Imbasan QR, Rekod Ibu Bapa, e-Sijil dan OPR

Ciri ini menambah ID kekal untuk setiap murid dan guru di Daerah Subis. ID itu menggerakkan pendaftaran, imbasan kehadiran, pencapaian, sijil, rekod ibu bapa dan OPR.

## 1. Simulasi (tanpa pangkalan data)

Buka `/simulasi.html` pada pratonton Vercel (atau `/scan.html?p=DEMO-SYARAHAN-2027&demo=1`, PIN `123456`). Semua data simulasi disimpan dalam pelayar sahaja. Langkah lengkap dipaparkan di halaman itu: kad QR, imbasan (termasuk mod kapal terbang), pencapaian, pengesahan, sijil sementara/rasmi, semakan QR sijil.

## 2. Peranan

| Peranan | Boleh |
|---|---|
| Admin daerah | Semua. Jana ID daripada penyertaan, takwim & trigger, **sahkan keputusan (sijil rasmi)**, tandatangan sijil, logo PPD |
| PKK | Data murid/guru sekolah sendiri (import, sunting, kad QR, link ibu bapa), logo sekolah. Bagi program yang dikelola: lantik urus setia, lihat kehadiran & draf keputusan, jana sijil (sementara sehingga admin sahkan), OPR |
| Guru | Data murid/guru sekolah sendiri; tambah peserta melalui ID/QR dalam borang penyertaan |
| Urus setia program | Tiada akaun. Link + PIN untuk satu program: imbas kehadiran (luar talian), isi draf keputusan |
| Ibu bapa | Link peribadi anak (`/rekod.html?t=…`): rekod penyertaan, pencapaian, muat turun e-sijil |

## 3. Aliran

1. **Data** — Admin: ID MURID > ⚙ > *Jana daripada penyertaan* (≈1,600 murid & 430 guru daripada data 2026). Sekolah melengkapkan melalui *Import* (fail APDM/Excel/CSV apa-apa format, atau templat).
2. **Kad QR** — ID MURID > *Kad QR & link ibu bapa* > cetak mengikut kelas (A4, 10 kad sehelai).
3. **Takwim** — Admin tanda program **DISAHKAN**. Setiap hari 7:00 pagi: buka pendaftaran (T-30), tutup (T-7), peringatan lantik urus setia (T-5), peringatan imbasan (T-1), isi keputusan (T+3), sahkan (T+7).
4. **Pendaftaran** — Guru taip/imbas ID dalam borang penyertaan; nama, No. KP, jantina, bangsa diisi sendiri.
5. **Hari program** — Urus setia imbas QR / taip ID / cari nama. Luar talian disokong; sync automatik.
6. **Keputusan** — Urus setia isi draf; admin *Sahkan keputusan* → masuk ke jadual pencapaian sedia ada (markah/ranking/laporan), sijil bertukar **rasmi**.
7. **Sijil** — Ibu bapa muat turun sendiri. PKK/admin: menu ⋯ > *Jana sijil* (6 template, ZIP + PDF gabungan untuk cetak; tera air SEMENTARA sehingga disahkan).
8. **OPR** — menu ⋯ > *Jana OPR (1 muka)*: diisi automatik, AI pilihan, cetak/PDF A4.

## 4. Langkah pelancaran (production)

1. **Pangkalan data** — jalankan `supabase/migrations/20261204_id_murid_guru_kehadiran.sql` dalam SQL editor Supabase. Migrasi ini menambah jadual dan fungsi baharu sahaja (dan satu trigger AFTER pada `penyertaan`), boleh diulang, dan mencipta pg_cron `upbm_takwim_harian`. Ujian tempatan: `npm i --no-save @electric-sql/pglite && node tools/uji-idm-sql.mjs`.
2. **Vercel** — tetapkan `GEMINI_API_KEY` (untuk butang AI OPR; pilihan `GEMINI_MODEL`, `GEMINI_FALLBACKS`). Pastikan domain produksi dalam senarai origin yang dibenarkan oleh `api/generate.js` (domain app sendiri sentiasa dibenarkan).
3. **Telegram (pilihan)** — cipta bot melalui @BotFather, kemudian:
   - `supabase secrets set TELEGRAM_BOT_TOKEN=… TELEGRAM_WEBHOOK_SECRET=<rawak> TELEGRAM_CRON_SECRET=<rawak> TELEGRAM_CHANNEL_ID=<id saluran daerah> APP_URL=https://<domain>`
   - Selepas merge, GitHub Action men-deploy fungsi `telegram`. Daftar webhook: `https://api.telegram.org/bot<TOKEN>/setWebhook?url=<SUPABASE_URL>/functions/v1/telegram&secret_token=<TELEGRAM_WEBHOOK_SECRET>`
   - Tambah rahsia GitHub `TELEGRAM_CRON_SECRET` (sama nilai). Tukar `TELEGRAM_BOT` dalam `js/36-id-murid.js` kepada nama bot sebenar.
4. **Tandatangan & logo** — admin muat naik logo PPD dan (selepas kelulusan PPD) tandatangan imbasan. PKK muat naik logo sekolah.
5. **Data** — admin jana ID daripada penyertaan; edarkan templat/arahan import kepada PKK.

## 5. Keselamatan & privasi

- Semua jadual baharu: RLS aktif tanpa polisi (akses melalui RPC sahaja), mengikut corak sedia ada.
- QR kad dan link ibu bapa **tidak** mengandungi No. KP. Token ibu bapa 24 aksara rawak; boleh dijana semula (link lama mati).
- Urus setia: PIN 6 digit (bcrypt), kunci 15 minit selepas 5 percubaan salah, tamat 2 hari selepas program, boleh dibatalkan. Senarai luar talian hanya ID, nama, sekolah, kategori.
- Guru/PKK hanya nampak sekolah sendiri; No. KP bertopeng; bangsa hanya admin.
- Pengesahan keputusan (sijil rasmi) oleh admin daerah sahaja. Semua imbasan dilog (masa, kaedah, urus setia, peranti).

## 6. Sumber kod luar

- `idm/sijil.js` + `sijil/` daripada repo `sistem-jana-sijil` (enjin pdf-lib, 6 template, fon OFL).
- `api/generate.js` daripada repo `JANA-OPR` (kontrak `/api/generate` sama).
- `idm/vendor/jsQR.js` (Apache-2.0), `idm/vendor/qrcode.js` (MIT).
