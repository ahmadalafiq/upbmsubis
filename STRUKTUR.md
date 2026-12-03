# STRUKTUR FAIL — UPBM Subis

**Baca fail ini dahulu, kemudian buka HANYA fail yang berkaitan.** `index.html` kini cangkerang sahaja (~1,100 baris); logik ada dalam `js/`, gaya dalam `css/`. Senarai penuh fungsi: `INDEKS.md` (dijana automatik).

Dipecahkan daripada satu fail 600 KB (16 Nov 2026, tag git `pra-pecah` = versi asal). Pemecahan **mekanikal**: kandungan bait demi bait sama, hanya dipotong mengikut turutan asal.

## Hos & kekangan
- Hos statik di **Vercel**, dibenamkan dalam **Google Sites** (iframe). Tiada langkah build, tiada bundler.
- Semua skrip ialah **skrip klasik** (`<script src>`, tanpa `defer`/`type=module`). Sebab: ±284 pengendali `onclick="..."` memanggil fungsi global. Jangan tukar ke ES module tanpa menukar semua pengendali itu.
- **Turutan `<script>` dalam `index.html` penting** (sama seperti turutan dalam fail asal). Fungsi global tidak boleh dipanggil semasa muat jika ia ditakrif dalam fail yang dimuat kemudian.
- `?v=YYYYMMDD` pada setiap `<link>`/`<script>` memecahkan cache. Naikkan setiap deploy:
  `sed -i 's/?v=[0-9]*/?v=20261201/g' index.html`

## CSS (turutan cascade = turutan fail)
| Fail | Isi |
|---|---|
| `css/01-base.css` | pembolehubah warna, tema, layout asas, responsive |
| `css/02-components.css` | carian, tapisan, status tab, podium, multi-select, modal carian |
| `css/03-pages.css` | login, auth state, up-arrow, status draft, counter, toggle kad/senarai |
| `css/04-fullscreen-nav-widgets.css` | fullscreen, bottom-nav (mobile), analitik dashboard, AI chat, FAB |

## JavaScript (turutan muat)
| Fail | Isi | Buka bila... |
|---|---|---|
| `01-config-dispatcher` | konfigurasi & klien Supabase, pemetaan baris↔objek, `_supaDispatch` (semua panggilan data/RPC), `_fetchAllPaged` | ubah query/RPC, medan jadual |
| `02-core` | huruf besar paksa, realtime sync, `esc`, `mPts`, cache `_C`, pilih tahun, `run()`, overlay, `showPage`/nav, confirm tersuai | masalah navigasi, cache, tahun |
| `03-program-senarai` | tab Pengelola: daftar program, senarai/kad program, tapisan, buka edit | senarai program |
| `04-program-edit-pencapaian` | `saveEdit`, borang pencapaian (`renderPcForm`) | simpan edit program |
| `05-pencapaian-rumusan` | dropdown multi-pilih `_chkd*`, `savePenc`, `padamProg`, rumusan | simpan pencapaian, padam program |
| `06-print-export` | portal cetak, eksport CSV/Excel (satu sheet per sekolah) | cetak, eksport |
| `07-penyertaan-draf` | auto-simpan draf penyertaan, format No. Tel/KP | draf, borang penyertaan |
| `08-penyertaan-bulk` | daftar peserta/guru melalui Excel (template, muat naik) | bulk Excel |
| `09-penyertaan-pdf` | PDF salinan penyertaan (`janaPdfSalinanPenyertaan`), cetak salinan | PDF salinan |
| `10-dashboard` | `loadDash`, `getSkor`, polisi Aktiviti Luar (`LUAR_POLISI`), ranking, cetak ringkasan | markah, ranking, kiraan |
| `11-modal-carian` | `openMo`/`closeMo`, carian, unified print builder, modal carian ranking/pencapaian | modal, carian |
| `12-sekolah` | senarai sekolah statik/kanonik, jenis SR/SM, autocomplete kod & nama sekolah | data sekolah |
| `13-dashboard-filter` | `rebuildDash`, penapis bidang, widget "sekolah belum ada rekod" | penapis dashboard |
| `14-auth-login` | login (No.KP+PIN), `_mulakanSesi`, profil saya, log keluar, daftar akaun | login/logout |
| `15-akaun-admin` | panel akaun (admin): senarai, tapisan peranan/sekolah, carian, kumpulan ikut sekolah | urus akaun |
| `16-akses-sesi-idle-google` | semakan akses, `_initSesiDariStorage`, **idle timer**, Google Sign-In & claim akaun, `_initApp` | sesi, timeout, Google login |
| `17-dashboard-analitik-fullscreen` | bottom-nav, `animateCounter`, toggle kad/senarai, fullscreen, penapis lanjutan, carta (bidang/donut/trend/jantina), jadual program | carta, kad statistik |
| `18-ai-fab` | widget AI chat, butang "+ TAMBAH" terapung | AI chat |
| `19-sekolah-menyertai` | projek 16: widget "Sekolah yang menyertai" (Daftar/Edit Program), modal amaran selepas login (`semakTugasanSelepasLogin`), `_pcTicked` untuk Pencapaian | tick sekolah, modal tugasan |
| `20-agensi-luar` | tick "Dianjurkan oleh agensi luar" (Daftar & Edit Program): kod auto Y044 (PPD SUBIS) | agensi luar |
| `21-wizard-program` | W1: wizard 6 langkah Daftar Program dalam MODAL (`mo-daftar-prog`); draf auto-simpan, ID stabil, mesej timeout | wizard program, draf |
| `22-modal-penyertaan` | modal DAFTAR / EDIT PENYERTAAN (`mo-peny`): borang dialih ke modal, tanpa tukar halaman; pembalut `pilihProg`/`resetPeny` | modal penyertaan |
| `23-ux-aksesibiliti` | ARIA modal, ESC, focus-trap, label/medan, jalur luar talian | aksesibiliti |
| `24-anugerah` | halaman ANUGERAH (admin sahaja): rubrik, pratonton, Emas/Perak/Gangsa, tempat 1-5 sekolah & guru, eksport Excel | anugerah, rubrik |
| `25-program-hub` | paparan baharu Pengelola & Penyertaan: senarai padat + panel butiran, CTA ikut status sekolah sendiri, menu ⋯, butang "Lama" untuk kembali (css/06-program-hub.css) | program hub, ph |
| `26-modal-kerja` | modal kerja (DATA/Rumusan/Edit/Daftar-Edit Penyertaan/Daftar Program): tukar KANDUNGAN, bukan modal (tiada kelip, kiraan & kunci skrol dikekalkan) | modal kerja, ws-swap |
| `27-sasaran` | Sasaran SR/SM bagi program: kotak, `sasOk`, penapis sekolah penyertaan | sasaran SR SM |
| `28-penyertaan-ringkas` | borang penyertaan: bar kemajuan melekat (guru/peserta/isu + lompat), jadual peserta (css/07-penyertaan.css), tampal terus daripada Excel | kemajuan penyertaan, tampal excel |
| `34-tukar-peranan` | ADMIN: "Lihat sebagai" Guru / PKK / Admin (pratonton). Ubah `_sesi.role` + sekolah di pelayar sahaja; peranan sebenar dalam `_sesi.roleAsal` (token kekal admin). Jalur pratonton + butang Kembali ke Admin | tukar peranan, lihat sebagai |
| `35-opr-lampiran` | OPR program (objektif/rumusan/cadangan → `simpan_opr_program`) + lampiran (HEBAHAN/KEPUTUSAN/GAMBAR/OPR/LAIN) melalui edge function `lampiran` (bucket peribadi, URL bertandatangan). Menu ⋯ Program Hub → `openOprLampiran`. Juga `?semak=RUJ` → `semakLaporanQR` | opr, lampiran, gambar, semak laporan, qr |
| `36-id-murid` | ID MURID & GURU: modal 🪪 (senarai/sunting/eksport, kad QR + link ibu bapa, notifikasi & Telegram, takwim & trigger, tandatangan sijil, logo), menu ⋯ "Urus setia & kehadiran" (`openUrusSetia`), "Jana sijil" (`openJanaSijil`, 6 template, ZIP), borang penyertaan "Tambah melalui ID / QR" (`_imTambahId`). RPC melalui `_imRpc` | id murid, qr, urus setia, sijil, takwim, telegram |
| `37-import-pintar` | Import fail murid/guru apa-apa format (xlsx/xls/csv/tsv/tampal): kesan baris tajuk, padan lajur (sinonim/kandungan), bersihkan KP/nama/bangsa/kelas, pratonton + ubah padanan, templat Excel/CSV. Fungsi tulen `window.IMP` (ujian: `node tools/uji-import-pintar.js`) | import, apdm, templat |
| `38-opr-satu-muka` | OPR 1 muka surat A4 (menu ⋯ "Jana OPR"): data program + statistik + kehadiran + keputusan diisi automatik, logo PPD & sekolah, AI `/api/generate` (Gemini, sama kontrak JANA-OPR), simpan `opr_simpan` + `simpan_opr_program` | opr, laporan satu muka |
| `laporan-sekolah.js` | PENJANA LAPORAN holistik: tab Sekolah/Guru/Murid/Program/Bidang/Daerah, struktur seragam (`siapkan`: no. rujukan, ringkasan eksekutif, kualiti data, pengesahan), PDF/Excel/cetak (dimuat terakhir; kekal di akar) | laporan, penjana laporan |

**Dashboard merentas 3 fail:** `10` (data/skor), `13` (rebuild/penapis), `17` (kad statistik, carta, penapis lanjutan).

## Aliran kerja
1. Cari fungsi: `grep -n "nama" INDEKS.md` → buka fail itu sahaja.
2. Selepas menambah/menamakan semula fungsi: `python3 tools/jana_indeks.py`.
3. Fail JS baharu: tambah `<script src="js/NN-nama.js?v=...">` dalam `index.html` pada kedudukan yang betul.
4. Semakan sebelum deploy: `node --check js/*.js`. Untuk ubah suai besar, banding dengan versi lama:
   `node tools/bandingkan-jsdom.js <folder-lama> <folder-baharu>` (perlu `npm i jsdom@22.1.0`) — mesti sama bilangan fungsi global & 0 ralat.
5. Uji dalam pelayar sebenar **dan** dalam Google Sites sebelum merge ke `main`.

## Binaan & penempatan
- Sumber: `js/`, `css/`, `index.html`. `npm run build` (esbuild) -> `dist/` (minify + cap versi hash). Vercel membina menurut `vercel.json`.
- Fail pangkalan data: `supabase/migrations/` (pelaksanaan manual melalui Supabase). `20261119_revoke_analitik_anon.sql` = langkah SELEPAS deploy edge function.
- Edge function `ai-chat`: auto-deploy oleh GitHub Action semasa push ke `main`. Ujian logik: Deno + fetch tiruan (lihat AUDIT.md).

## Sistem saiz modal (seragam)
- **S** `md-s` 460px: dialog/pengesahan (tinggal, cfm, claim, profil, draf). **M** `md-m` 800px: maklumat/butiran (11 modal + pengesahan pencapaian dinamik). **L** `md-max` `min(1560px,100vw-2rem)` × `min(940px,100dvh-2rem)`: modal kerja (peny, daftar-prog, edit, lihat, rum). Dilarang `max-width` sebaris pada `.md`.
- Skrin utama: TIADA kunci skrol body (`overflow:visible`), TIADA `backdrop-filter`; senarai Program Hub tidak dibina semula jika tandatangan data tidak berubah.

## Ranking, Anugerah, Laporan, Analisis (v20261130)
- js/29-ranking.js: enjin ranking berkongsi (rkKiraSemua/rkSusun/rkCari) + panel Dashboard #rk-panel.
- js/30-anugerah-ranking.js: tab Sekolah/Guru/Murid Anugerah, butiran penilaian (mo-ag-det), cara penilaian.
- js/32-analisis.js: halaman ANALISIS (admin) — penapis, KPI, pivot, eksport Excel; anSpec() untuk Laporan > Daerah.
- laporan-sekolah.js: modal PENJANA LAPORAN (Fasa 1, v20261201b). Enam laporan, satu enjin spesifikasi blok (pratonton = PDF = cetak = Excel):
  Sekolah (+ kedudukan kohort SR/SM, purata daerah, anugerah bagi admin), Guru, Murid, Program (`specProgram`; PKK program sendiri, Admin semua; juga menu ⋯ Program Hub → `openLaporanProgram`), Bidang (`specBidang`; Admin), Daerah eksekutif (`specDaerah`; Admin).
  Blok baharu: `lead` (ringkasan eksekutif), `blank` (catatan diisi tangan), `sign` (pengesahan). Excel generik: `specKeExcel`.
  Fasa 2/3 (migrasi `20261201_fasa2_3_laporan.sql`): enrolmen sekolah (`sekolah.enrolmen_l/p`), sasaran KPI (`kpi_sasaran`, skop DAERAH/SUKAN/KOKURIKULUM),
  OPR program (`programs.objektif/rumusan/cadangan`), lampiran (`program_lampiran` + bucket `lampiran-program` + edge function `supabase/functions/lampiran`),
  daftar laporan + kod QR pengesahan (`laporan_jana`, `daftar_laporan`, `semak_laporan`; URL `?semak=RUJ`), KPI bulanan (`kpi_bulanan`, pg_cron `upbm_kpi_bulanan` 1hb setiap bulan).
  Tab ⚙ Tetapan (Admin): sasaran KPI, enrolmen (tampal dari Excel), rekod KPI bulanan. Daerah: tempoh Setahun / Bulanan. Blok baharu: `img` (galeri), `qr`.
- css/08-ranking.css.

## ID Murid, imbasan QR, rekod ibu bapa, sijil, OPR (v20261204)
Butiran penuh: `docs/ID-MURID.md`. Ringkasan:
- Migrasi `supabase/migrations/20261204_id_murid_guru_kehadiran.sql` (TAMBAHAN sahaja; jadual sedia ada tidak diubah kecuali satu trigger AFTER pada `penyertaan`). Ujian tempatan PGlite: `npm i --no-save @electric-sql/pglite && node tools/uji-idm-sql.mjs`.
- Halaman berasingan (bukan SPA): `scan.html` + `sw-scan.js` + `scan.webmanifest` (PWA urus setia, luar talian), `rekod.html` (ibu bapa + semak sijil `?sijil=`), `simulasi.html` (demo tanpa pangkalan data). Kod dalam `idm/` (skrip klasik, global `IDM`, `IDM_SIJIL`, `IDM_DEMO`).
- Sijil: `idm/sijil.js` = enjin lukisan daripada repo `sistem-jana-sijil` + template & fon dalam `sijil/`. Sementara (tera air) sehingga admin mengesahkan keputusan (`sahkan_keputusan`), kemudian rasmi.
- `api/generate.js` = fungsi Vercel AI OPR (disalin daripada repo JANA-OPR). Perlu `GEMINI_API_KEY` dalam projek Vercel ini.
- Edge function `supabase/functions/telegram` (+ `.github/workflows/telegram-notifikasi.yml`). `tools/bina.mjs` kini menyalin `idm/`, `sijil/` dan halaman tambahan ke `dist/`.
