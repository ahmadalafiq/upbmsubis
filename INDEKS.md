# INDEKS FUNGSI (dijana automatik — jangan edit tangan)
Jana semula: `python3 tools/jana_indeks.py`. Rujuk `STRUKTUR.md` untuk gambaran keseluruhan.

## js/01-config-dispatcher.js — 602 baris, 30 KB
**Fungsi:** kpR:24, kpGuruR:25, kpPesR:26, _hidrasiPII:27, _mapProgramOut:52, _mapPenyertaanOut:78, _mapPencapaianOut:102, _mapSekolahOut:123, _mapAkaunOut:128, _rowArrToPenyertaanIn:143, _throwIfErr:163, _fetchAllPaged:172, _supaDispatch:206, _uniq:601
**Pemboleh ubah:** SUPABASE_URL:4, SUPABASE_ANON_KEY:5, sb:6, TBL_PROGRAM:14, TBL_PENYERTAAN:15, TBL_PENCAPAIAN:16, TBL_PENYERTAAN_R:19, TBL_PENCAPAIAN_R:20, TBL_PENGGUNA:48, TBL_SEKOLAH:49

## js/02-core.js — 430 baris, 21 KB
**Fungsi:** _initRealtimeSync:34, bidangPadan:94, bidangPilihanTapis:101, esc:110, hlMatch:112, getTPT:130, _normPeringkat:140, mPts:151, cGet:169, cSet:170, cBust:172, onTahunChange:175, initTahunSel:185, run:219, _runCall:254, showOv:288, hideOv:289, setBtn:290, _isPenyFormAktif:295, _tunjukDialogTinggal:313, _doShowPage:334, showPage:358, _resetTabFilters:369, togMarkah:401, buildMarkahGrid:407, askConfirm:420
**Pemboleh ubah:** _realtimeBustTimer:31, _realtimeQueue:32, LOGO_URL:79, LOGO_FULL:80, selId:81, _salinanPayload:82, gCnt:83, eId:84, _pps:85, markahOpen:86, _aP:87, _dataDimuat:88, _selTahun:89, KOKU_BIDANG:93, MARKAH:119, PER_ORDER:127, TPT_STANDARD:128, TPT_TERBUKA:129, DAYS:131, MTHS:132, PERINGKAT_ALIAS:135, _peringkatWarnings:139, _C:168, _cGen:171, RFN:209, _WRITE_FNS:212, _runInflight:253

## js/03-program-senarai.js — 676 baris, 32 KB
**Fungsi:** getKatChecked:2, handleKatCheck:6, daftarProgram:22, clearPF:75, loadProgs:89, populateMonthFilt:140, _setStab:161, _updateStabCounts:169, applyProgFilt:180, clearProgFilt:199, renderProgList:205, progCard:254, tutupRow:341, reqLihat:377, lihatPeny:381, reqPadamSek:492, padamSekPeny:505, _editSekolahDariBullet:520, reqEditSek:535, _openPenyertaanEdit:549, _prefillPenyertaanEdit:600, reqEdit:627, openEdit:637
**Pemboleh ubah:** _activeStab:160

## js/04-program-edit-pencapaian.js — 585 baris, 32 KB
**Fungsi:** _onEditChange:3, saveEdit:19, _pcProgSemasa:94, _pcHpHtml:98, _pcHpTogol:105, _pcHpTanda:109, _pcSimpanHp:113, renderPcForm:128, _autoFillBrkKsl:415, _fillBrkFromScores:548
**Pemboleh ubah:** _editSaved:2, _brkPesList:414

## js/05-pencapaian-rumusan.js — 557 baris, 28 KB
**Fungsi:** _chkdBuild:2, _chkdRenderList:48, _chkdFilter:70, _chkdToggle:74, _chkdUpdateTags:107, _chkdGetSel:135, rPGKat:142, updateMarkah:161, _collectPencEntries:178, savePenc:231, _buildPencConfirm:246, doSavePenc:346, reqPadam:394, padamProg:399, reqRum:406, doRumusan:411, buildRum:429

## js/06-print-export.js — 695 baris, 48 KB
**Fungsi:** buildPrintPortal:3, dBox:415, dBoxBJ:420, printRum:446, _numTeks:456, _csvCell:465, _xlTeksSheets:472, _xlTeksLajur:482, _kpSel:492, expCSV:496, reqXlsx:533, expXlsx:538, _buildXlsxWorkbook:562

## js/07-penyertaan-draf.js — 567 baris, 28 KB
**Fungsi:** _penyAutoSave:9, _startPenyAutoSave:21, _stopPenyAutoSave:25, _checkPenyDraft:30, _draftSambung:60, _draftReset:64, _draftBuang:71, _restorePenyDraft:77, loadProgsForPeny:106, applyPenyFilt:147, renderPenyList:163, pilihProg:228, _lihatSekolahDlmProgram:303, _buildKatLegend:343, addMainGuru:353, removeMainGuru:361, _getGuruSyorFromAP:366, _getPesSyorFromAP:384, renderMainGuruList:406, pickGuruFromSyor:446, _fmtTel60:459, fmtTel:476, normTel:483, fmtKP:496, normKP:518, saveGuru:525, addMainPes:534, _autoAssignKatByJantina:543, removeMainPes:563
**Pemboleh ubah:** _progForPny:5, _penyAutoSaveTimer:8, _penyView:145, _syorGuruCache:403, _syorPesCache:404

## js/08-penyertaan-bulk.js — 542 baris, 28 KB
**Fungsi:** muatTurunTemplatXlsx:2, onXlsxFileSelected:41, _prosesBulkXlsx:58, renderMainPesList:170, pickPesFromSyor:220, savePes:232, saveKatPes:240, bangOpt:267, janOpt:271, _bersihNama:277, _kpTarikhSah:281, _kpJantina:285, semakPeny:287, _syncFormValues:446, hantarPeny:481
**Pemboleh ubah:** _semakAbaiKp:286

## js/09-penyertaan-pdf.js — 588 baris, 26 KB
**Fungsi:** janaPdfSalinanPenyertaan:2, buildSalinanPortal:247, cetakSalinan:403, muatTurunSalinan:433, _syncBatalBtn:443, batalKemaskiniPeny:449, resetPeny:459, onKodIn:480, _showPenyForm:539, _prefillFromExisting:552

## js/10-dashboard.js — 505 baris, 23 KB
**Fungsi:** _togDashSection:6, _updateDashTimestamp:15, loadDash:22, _tempatRank:54, _pelibatanDedupKey:76, getSkor:80, buildPenc:219, renderPencNameList:237, showPencDet:252, buildPodium:259, morePenc:370, uniByProg:388, uniSek:393, openBarList:404, renderBarList:415, filterBarList:427, clearBarListSrch:436, buildBar:440, renderBar:446, filtTable:465, renderTable:471, tableNav:472, _renderTablePage:477
**Pemboleh ubah:** PELIBATAN_DEDUP_SCOPE:67, LUAR_POLISI:73, LUAR_FAKTOR_PELIBATAN:74, _dashJenis:75, _barData:398, _barListData:403, _tbData:470

## js/11-modal-carian.js — 153 baris, 7 KB
**Fungsi:** openMo:7, openMoOnce:29, ldInline:31, btnBusy:33, closeMo:38, _openDynMo:55, _closeDynMo:62, gv:73, cntBy:74, uniqGuru:75, uniqPes:76, fd:77, _trackAccess:78, _fmtAccess:93, toast:100, printSdet:116, filterMorep:124, clearMorepSrch:148
**Pemboleh ubah:** _zTop:2, _moOpenCount:5, _moFocusStack:6

## js/12-sekolah.js — 279 baris, 13 KB
**Fungsi:** loadSekolahMaster:65, _buildSekKodMap:84, _jenisSekolah:91, onSugSekPeny:102, pickSekPeny:119, _syncDafSekDisplay:127, onSekSelect:136, _getSekSuggestions:188, _getNamaSekolahByKod:212, hideSug:223, onSugKodProg:231, onSugPengelolaProg:249, pickSugProg:267, _populateDafSekDropdown:277, onDafSekSelect:278
**Pemboleh ubah:** _SEKOLAH_STATIK:2, _sekExtraDb:55, _sekolahMasterLoaded:64, _sekKodMap:83

## js/13-dashboard-filter.js — 152 baris, 6 KB
**Fungsi:** setDashBidang:6, filterByBidang:18, rebuildDash:30, buildSekTiadaRekod:86
**Pemboleh ubah:** _dashBidang:2, BIDANG_SUKAN:3, BIDANG_KOKU:4

## js/14-auth-login.js — 429 baris, 19 KB
**Fungsi:** lgTab:6, lgClearMsg:16, lgMsg:23, lgToggleAdmin:28, lgDot:45, lgResetStep:50, lgCariAkaun:60, lgMasuk:135, _mulakanSesi:162, _pfNamaVal:245, _pfMaskKP:246, openProfil:247, _pfOnChange:266, simpanProfil:271, _refreshNavUser:293, _applyRoleUI:306, lgKeluarConfirm:339, lgKeluar:351
**Pemboleh ubah:** _sesi:3, _pfAsal:244

## js/15-akaun-admin.js — 522 baris, 27 KB
**Fungsi:** loadAkaun:9, akFilt:23, akFiltRole:33, akFiltSek:39, _populateAkFiltSek:45, akCari:69, akCariClear:75, akToggleGroup:82, _akaunCardHtml:93, renderAkaun:129, _akKemaskini:183, akResetPin:193, akConfirmReset:224, akEditMaklumat:266, onSugEdmSek:300, akSimpanMaklumat:323, bukaSenaraiSekolah:360, _muatSenaraiSekolah:395, sekSeedAwal:408, sekCari:423, _renderSenaraiSekolah:425, sekMulaTambah:448, sekSimpanTambah:455, sekMulaEdit:477, sekSimpanEdit:489, akLulus:508, akNyahaktif:514, akAktifSemula:515, akTukarRole:516
**Pemboleh ubah:** _akaunData:2, _akaunFilt:3, _akaunRoleFilt:4, _akaunSekFilt:5, _akaunSearchQ:6, _akaunGroupBySek:7, _sekolahList:357, _sekolahCariQ:358

## js/16-akses-sesi-idle-google.js — 421 baris, 19 KB
**Fungsi:** _checkPenyAkses:2, canPadamSek:12, showPcErr:28, hidePcErr:36, _progKatList:41, _getKatAsing:45, _checkKatMismatch:57, _initSesiDariStorage:73, _patchPadamSekBtns:98, loginGoogle:216, _initGoogleAuth:260, _semakSesiGoogle:273, claimAkaunGoogle:314, _toggleClaimMod:332, onSugClaimSek:345, pickClaimSek:362, daftarAkaunGoogleBaru:370, _initApp:392
**Pemboleh ubah:** _SESI_TTL_MS:72, _origSemakPeny:94, _gSemakBusy:272

## js/17-dashboard-analitik-fullscreen.js — 801 baris, 35 KB
**Fungsi:** bnavSet:2, patchBnavAkaun:11, animateCounter:22, openFullscreen:50, closeFullscreen:81, fsStatKad:104, fsDashboard:124, _addFsButtonsToStatKad:136, _updateSekolahFilter:179, setStatusPill:196, applyDashFilters:206, resetDashFilters:238, _dfFilterProgs:272, _dfFilterPny:307, _dfFilterPnc:328, _withJenis:340, buildPanelLuar:341, buildChartBidang:396, buildChartDonut:424, buildChartTrend:467, buildChartJantina:539, buildProgTable:604, fsChart:650, fsProgTable:664, toggleNativeFullscreen:676, _onFsChange:731
**Pemboleh ubah:** _fsActive:47, _fsPrevFocus:48, _origMulakanSesi:159, _dashStatus:173, _dashPeringkat:174, _dashBulan:175, _dashSekolah:176, BIDANG_KOKU_LIST:270, _nativeFsElId:674

## js/18-ai-fab.js — 243 baris, 10 KB
**Fungsi:** aiTogglePanel:21, aiRenderSugg:39, aiOnKeydown:50, aiAppendMsg:57, aiSetStatus:67, aiShowTyping:75, aiBuildContext:92, aiSend:101, _fabPenyCheck:183, fabPenyToggleMenu:207, _fabPenyCloseMenu:211, _fabScrollToLast:215, fabDoAddPes:223, fabDoAddGuru:228
**Pemboleh ubah:** _aiHist:7, _aiOpened:8, _aiBusy:9, AI_SARANAN_AWAL:11, AI_MESEJ_BELUM_LOGIN:19

## js/19-sekolah-menyertai.js — 264 baris, 16 KB
**Fungsi:** _psBox:13, _psSenarai:14, psMod:19, psGet:20, psReset:24, _psKemasBil:29, psRender:33, psSetMod:68, psToggle:73, psCari:77, psKumpulan:84, psMuatEdit:99, psSimpanEdit:115, psBlokBelumDaftar:130, _tgIsuHtml:155, _tgRender:164, semakTugasanSelepasLogin:189, _tgSegar:209, _tgBuka:219, _ntItem:237, notisPapar:244, notisSemak:248, notisTutup:261
**Pemboleh ubah:** _pcTicked:8, _psSel:9, _psMode:10, _psEdit:11, _tgData:149, _TG_ISU:150, _ntIds:236

## js/20-agensi-luar.js — 42 baris, 3 KB
**Fungsi:** agIsOn:8, agToggle:9, agSync:31, agReset:39
**Pemboleh ubah:** _AG_KOD:5, _AG_ID:6

## js/21-wizard-program.js — 230 baris, 14 KB
**Fungsi:** _wzEl:13, _wzFi:14, _wzV:15, wzProgAktif:16, wzId:17, _wzKumpulan:23, _wzPapar:32, _wzSemak:57, _wzRingkas:67, wzKe:90, _wzScroll:91, _wzIdSalah:93, _wzTandaSalah:102, wzNext:113, wzBack:119, wzToggle:120, wzMsg:128, wzMsgBuang:129, _wzKosong:132, wzSimpanDraf:135, _wzBacaDraf:149, wzPadamDraf:157, wzHintDraf:158, wzPulihDraf:164, bukaDaftarProgram:178, tutupDaftarProgram:192, wzMulaBaru:193, wzReset:198, wzInit:200
**Pemboleh ubah:** _WZ_LANGKAH:8, _wz:9, _WZ_PREF:10, _WZ_MEDAN:11

## js/22-modal-penyertaan.js — 76 baris, 4 KB
**Fungsi:** penyModalAktif:7, penyModalJudul:8, penyModalMuat:14, penyModalBuka:22, penyModalTutup:31, penyModalTutupUser:38, penyModalInit:48
**Pemboleh ubah:** _penyModalInited:5

## js/23-ux-aksesibiliti.js — 102 baris, 6 KB

## js/24-anugerah.js — 213 baris, 21 KB
**Fungsi:** _agAdmin:17, _agTahun:18, _agFmt:19, _agPrefix:20, loadAnugerah:23, _agInp:43, _agBaris:44, _agRenderRubrik:49, _agPasang:77, _agKemasMod:78, _agKemasJumlah:83, _agN:90, _agBacaForm:91, _agSahJumlah:106, agPratonton:112, agSimpan:113, agLalai:122, agMuatTersimpan:123, _agBadge:126, _agMedal:130, _agRenderSemua:131, _agNota:145, agKatSort:158, agTab:159, agFilt:160, agCari:161, _agRenderIsi:163, agEksport:195
**Pemboleh ubah:** _ag:5, AG_LALAI:6, AG_LABEL:14, AG_TAB:15

## js/25-program-hub.js — 383 baris, 31 KB
**Fungsi:** _phOwn:14, _phRole:15, _phProgs:16, _phTop:17, _phTarikh:18, _phHari:19, _phHariTeks:24, _phBulanKey:25, _phStats:28, _phInfo:48, _phDraf:61, _phStatusSendiri:62, _phMuatTugas:72, _phLulus:87, _phIsih:110, phMemuat:123, phRalat:129, _phSusun:136, _phAktif:141, _phSig:143, phRender:151, _phBaris:209, _phDetail:225, phdCariSek:292, phdLagiSek:294, _phProg:297, phAksi:298, phPilih:320, phTutupDetail:325, phTab:326, phSet:327, phCari:329, phLagi:330, phMuatSemula:331, phTutupMenu:337, phMenu:338, _phPasang:367
**Pemboleh ubah:** _ph:6, _PH_BULAN:12, _PH_ST_TEKS:70, _PH_CTA:71, _phCariT:328

## js/26-modal-kerja.js — 54 baris, 4 KB
**Fungsi:** _wsLain:15
**Pemboleh ubah:** _WS_MODAL:5, _ws:6, _WS_INDUK:8, _wsInduk:9, _WS_SEGAR:11

## js/27-sasaran.js — 28 baris, 2 KB
**Fungsi:** sasGet:5, sasSet:10, sasReset:14, sasJenisKod:15, sasProg:16, sasOk:21, _sasOkSek:23, sasTeks:28
**Pemboleh ubah:** _SAS_ID:4

## js/28-penyertaan-ringkas.js — 108 baris, 9 KB
**Fungsi:** _ppD:7, penyIsu:10, penyProgres:25, _ppHeader:47, penyLompatIsu:53, _ppJantina:64, _ppBangsa:65, penyTampal:70
**Pemboleh ubah:** _ppIdx:6, _PP_BANGSA:63

## js/29-ranking.js — 232 baris, 13 KB
**Fungsi:** _kpDigits:10, _rkU:11, _rkKp:12, _rkPecahGuru:13, _rkIndiv:20, _rkJenis:21, _rkKodSek:22, _rkDir:25, rkKiraSemua:36, _rkCmp:142, rkSusun:152, rkCari:167, rkMedal:174, rkpSet:178, _rkpData:182, _rkpChip:189, rkpUbah:190, rkpBaris:191, rkpRender:200, rkpCari:222, _rkpAdmin:223, rkpPilih:224, rkpPeraturan:230
**Pemboleh ubah:** RK_ENT:7, RK_VIEW:8, _rkp:177

## js/30-anugerah-ranking.js — 170 baris, 16 KB
**Fungsi:** _agMuatMentah:3, _agSkopEnj:12, _agBidangOk:14, _agRkData:15, agBidang:29, agSkop:33, _agBarSkop:37, agRkSet:44, agRkSort:45, agRkCari:46, _agRkTh:47, agRkRender:51, agButiranKunci:89, _agGrafikPenilaian:95, _agGrafikRubrik:130, agPeraturan:140, agButiran:151
**Pemboleh ubah:** _agRaw:2

## js/32-analisis.js — 230 baris, 21 KB
**Fungsi:** _anAdmin:4, _anU:5, _anPct:6, loadAnalisis:8, anSet:22, anReset:23, anTapis:26, _anPes:43, anBina:46, _anSel:168, _anJadual:171, anTogSek:183, anRender:184, anMuatSemula:204, anEksport:205, anSpec:216
**Pemboleh ubah:** _an:2, AN_BULAN:3

## js/33-dashboard-susun.js — 46 baris, 4 KB
**Fungsi:** _dsBaca:4, _dsSimpan:5, _dsKunci:6, dsToggle:10, dsSemua:16, dsSusun:19
**Pemboleh ubah:** _DS_KEY:3

## js/34-tukar-peranan.js — 146 baris, 7 KB
**Fungsi:** _tpSebenar:13, _tpBolehTukar:14, _tpSedangPratonton:15, _tpSegarUI:18, _tpPastikanModal:53, _tpPilih:76, bukaTukarPeranan:85, _tpSahkan:98, tukarPeranan:106, _tpLaksana:115
**Pemboleh ubah:** _TP_LABEL:11, _tpPilihan:75

## js/35-opr-lampiran.js — 190 baris, 14 KB
**Fungsi:** _lpPanggil:8, lampiranSenarai:20, _lpMampat:31, _lpModal:50, _lpProg:57, _lpSaiz:60, openOprLampiran:62, _lpSenaraiHtml:98, simpanOpr:117, lpMuatNaik:127, lpPadam:146, _lpMuatSemula:152, semakLaporanQR:159
**Pemboleh ubah:** LP_JENIS:5, _lp:6

## js/36-id-murid.js — 476 baris, 47 KB
**Fungsi:** _imRpc:11, _imAdmin:21, _imNamaSek:22, _imLuhn:23, _imNormId:24, _imIdSah:25, _imUrlRekod:26, _imUrlScan:27, _imQR:28, _imQrSvg:32, _imModal:33, openIdMurid:45, _imTabBar:52, _imPilihSek:58, imTab:63, _imSenarai:78, _imTapis:91, _imStatus:104, _imSalinLink:109, _imTokenBaru:115, _cfm:121, _imKad:125, _imCetakKad:134, _imNotis:149, _imTelegram:157, _imTakwim:163, _imTakwimSemua:180, _imTakwimSimpan:181, _imTetapan:187, _imJanaSemua:209, _imBacaFail:214, _imTtdSimpan:223, _imLogo:231, openUrusSetia:236, _usLantik:267, _usBatal:274, _usSahkan:275, _usBatalSah:281, openJanaSijil:284, _sjMuatEnjin:323, _sjKerja:328, _sjTambahan:339, _sjSahkan:345, _sjPratonton:351, _sjJana:357, _imPasangBorang:369, _imTambahId:377, _imSunting:409, _imSuntingSimpan:427, _imXlsx:445, _imEksport:446, _imTemplat:454
**Pemboleh ubah:** _im:8, TELEGRAM_BOT:9

## js/37-import-pintar.js — 294 baris, 25 KB
**Fungsi:** _imImport:194, _ipFail:207, _ipTampal:219, _ipProses:223, _ipRender:236, _ipJadual:257, _ipMap:266, _ipEksportIsu:272, _ipSimpan:277
**Pemboleh ubah:** _ip:193

## js/38-opr-satu-muka.js — 192 baris, 20 KB
**Fungsi:** _opProg:12, _opTarikhMs:13, openOprSatuMuka:15, _opAuto:38, _opLalai:58, _opRender:72, _opTambah:104, _opBuang:105, _opMampat:106, _opGambarFail:112, _opGambarLamp:113, _opHtml:120, _opMuat:143, _opPratonton:148, _opCetak:149, _opAI:159, _opSimpan:183
**Pemboleh ubah:** _op:9, OPR_ORG:10

## laporan-sekolah.js — 1868 baris, 129 KB

_Jumlah: 630 fungsi, 137 pemboleh ubah aras atas._
