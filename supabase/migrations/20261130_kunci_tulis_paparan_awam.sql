-- Telah dilaksana via MCP (kunci_tulis_paparan_awam_20261130): cabut hak tulis anon/authenticated pada paparan *_awam.
revoke insert, update, delete, truncate on public.penyertaan_awam, public.pencapaian_awam from anon, authenticated;
