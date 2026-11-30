# Flow Program mengikut Peranan

Ringkasan kebenaran: **Guru** = penyertaan sekolah sendiri · **PKK** = urus program sekolah sendiri (pengelola) + penyertaan sekolah lain dalam program itu · **Admin** = semua.

## 1. Guru
```mermaid
flowchart TD
  A[Log masuk] --> B[Tab PENYERTAAN: Tugas saya / program sasaran sekolah]
  B --> C{Status sekolah}
  C -->|Belum daftar / Ditugaskan| D[Daftar Penyertaan - modal]
  C -->|Draf| D
  C -->|Perlu dibetulkan| E[Edit Penyertaan]
  C -->|Dihantar| F[Lihat DATA - senarai semua sekolah, edit sekolah sendiri sahaja]
  D --> G[Isi guru + peserta, kategori; Simpan / Hantar]
  E --> G
  G --> F
  F --> H[Laporan: sekolah sendiri / guru / murid sekolah sendiri]
```
Tidak boleh: daftar program, rumusan/Excel, padam, edit sekolah lain.

## 2. PKK
```mermaid
flowchart TD
  A[Log masuk] --> B[Tab PENGELOLA]
  B --> C[+ DAFTAR PROGRAM - wizard modal: maklumat, peringkat, sasaran SR/SM, agensi luar]
  C --> D[Program AKTIF / DRAF]
  D --> E[Edit program sendiri + rekod PENCAPAIAN]
  D --> F[Rumusan / Excel]
  B --> G[Tab PENYERTAAN: daftar penyertaan sekolah sendiri]
  D --> H[Lihat DATA: edit penyertaan sekolah lain dalam program yang dikelola]
  E --> I[Pencapaian masuk ranking + Laporan]
```
Tidak boleh: padam program, edit program pengelola lain, Akaun/Anugerah/Analisis.

## 3. Admin
```mermaid
flowchart TD
  A[Log masuk] --> B[Akaun: lulus / tolak / urus pengguna]
  A --> C[Daftar / edit / PADAM mana-mana program]
  C --> D[Edit penyertaan mana-mana sekolah + pencapaian]
  D --> E[Dashboard: ranking Sekolah/Guru/Murid]
  D --> F[Analisis: penapis bidang/peringkat/bulan, pivot, Excel]
  D --> G[Anugerah: Emas/Perak/Gangsa + ranking, butiran penilaian]
  D --> H[Laporan: Sekolah / Guru / Murid / Daerah]
```

## Kitaran program (semua peranan)
Daftar program (PKK/Admin) → sekolah sasaran daftar penyertaan (Guru/PKK) → program berlangsung → pencapaian direkod (PKK pengelola/Admin) → ranking, Anugerah, Analisis, Laporan.
