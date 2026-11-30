-- Skop aktiviti Anugerah (TERAS | KESELURUHAN). DIAPLIKASI terus ke produksi melalui migrasi 'anugerah_skop_aktiviti_20261125'.
-- Fail ini dokumentasi perubahan; fungsi penuh berada dalam pangkalan data (lihat pg_get_functiondef):
--   * _anugerah_cfg_lalai(): tambah "skop":"TERAS"
--   * _anugerah_cfg(): kunci 'skop' dalam senarai kunci yang digabung (tetapan tersimpan + override)
--   * anugerah_config_simpan(): sahkan skop IN ('TERAS','KESELURUHAN')
--   * _anugerah_sekolah(): unit pencapaian & penyertaan menolak programs.aktiviti_luar kecuali skop = KESELURUHAN
-- Klien: js/24-anugerah.js hantar config.skop; ranking Sekolah/Guru/Murid dikira di klien (js/29-ranking.js) dengan skop sama.
select 1;
