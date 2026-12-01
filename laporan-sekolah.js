/* ============================================================================
   laporan-sekolah.js — LAPORAN SEKOLAH (penyertaan & pencapaian) + PERBANDINGAN SESI
   ----------------------------------------------------------------------------
   Dipanggil dari butang "LAPORAN SEKOLAH" di halaman Dashboard: openLaporanSekolah()

   TIADA enjin PDF baharu. Semua guna semula yang sedia ada dalam index.html:
     - data      : _supaDispatch('getAllDataGS',{tahun})   (sumber sama dgn Dashboard)
     - markah    : getSkor() / mPts()                      (kaedah sama dgn ranking Dashboard)
     - PDF       : pdf-lib (PDFLib) + Blob/<a download>    (cara sama dgn janaPdfSalinanPenyertaan,
                   berfungsi walaupun app di-embed dalam Google Sites)
     - cetak     : portal #sdet-print-portal + window.print() (cara sama dgn printSdet)
     - modal     : kelas .mo/.md/.mh + openMo()/closeMo()

   Satu "spesifikasi dokumen" (senarai blok) dijana untuk setiap laporan, kemudian dipaparkan
   sebagai HTML (pratonton + cetak) DAN PDF — jadi isi pratonton & PDF sentiasa sama.
   Tiada No.KP dalam laporan (hanya nama, kategori, jantina).
   ============================================================================ */
(function (G) {
  'use strict';

  var SEMUA = '__SEMUA__';
  var LS = { orient: 'P', cache: {}, mode: 'tunggal', models: [], kod: '', nama: '', spec: null, fileName: '', years: [], sekList: [], batch: null };

  /* ───────────── utiliti kecil ───────────── */
  function U(s) { return String(s == null ? '' : s).toUpperCase().trim(); }
  function E(s) {
    return typeof G.esc === 'function' ? G.esc(s)
      : String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }
  function uniqBy(rows, keyFn) {
    var seen = {}, out = [];
    rows.forEach(function (r) { var k = keyFn(r); if (!k || seen[k]) return; seen[k] = 1; out.push(r); });
    return out;
  }
  function cnt(arr, keyFn) {
    var c = {};
    arr.forEach(function (r) { var k = keyFn(r) || '—'; c[k] = (c[k] || 0) + 1; });
    return c;
  }
  function tempatKelas(t) {
    var s = U(t);
    if (s.indexOf('PERTAMA') > -1) return 'PERTAMA';
    if (s.indexOf('KEDUA') > -1) return 'KEDUA';
    if (s.indexOf('KETIGA') > -1) return 'KETIGA';
    return 'LAIN-LAIN';
  }
  function tempatRank(t) { return { PERTAMA: 1, KEDUA: 2, KETIGA: 3 }[tempatKelas(t)] || 4; }
  function fmtTarikh(d) {
    if (!d) return '—';
    if (typeof G.fd === 'function') return G.fd(d);
    return String(d);
  }
  function hariIni() {
    var d = new Date();
    return d.toLocaleDateString('ms-MY', { day: '2-digit', month: 'short', year: 'numeric' });
  }
  function normNamaProgram(s) {   // buang tahun supaya program sama dipadan antara sesi
    return U(s).replace(/\bTAHUN\s*(19|20)\d{2}\b/g, '').replace(/\b(19|20)\d{2}\b/g, '').replace(/\s+/g, ' ').trim();
  }
  // Nama fail muat turun: KOD_NAMA-SEKOLAH_LAPORAN_TAHUN.pdf  /  KOD_NAMA-SEKOLAH_PERBANDINGAN_TAHUNLAMA-TAHUNBARU.pdf
  function baris(s) { return String(s == null ? '' : s).split('|').map(function (x) { return x.replace(/\s+/g, ' ').trim(); }).filter(Boolean).join('\n'); }
  function guruUnik(rows) {   // pecahkan "A | B" -> setiap guru satu entri, unik ikut KP/nama
    var seen = {}, out = [];
    rows.forEach(function (r) {
      var g = typeof G._rkPecahGuru === 'function' ? G._rkPecahGuru(r['Nama Guru'], r['No KP Guru']) : [{ nama: r['Nama Guru'], kp: '' }];
      g.forEach(function (x) { var k = x.kp || U(x.nama); if (!k || seen[k]) return; seen[k] = 1; out.push({ nama: x.nama, jantina: g.length === 1 ? (r['Jantina Guru'] || '') : '' }); });
    });
    return out;
  }
  function slugNama(nama) { return U(nama).replace(/[^A-Z0-9]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 40); }
  function namaFail(kod, nama, mode, years) {   // years: tahun terkini dahulu
    var asas = U(kod) + '_' + slugNama(nama);
    return mode === 'tunggal'
      ? asas + '_LAPORAN_' + years[0] + '.pdf'
      : asas + '_PERBANDINGAN_' + years[years.length - 1] + '-' + years[0] + '.pdf';
  }
  function luarDasarTeks() {   // dasar aktiviti luar semasa (LUAR_POLISI dalam index.html)
    var p = G.LUAR_POLISI || { pelibatan: 'TIADA', had: null };
    return 'pencapaian ikut Jadual Markah, pelibatan ' + ({ TIADA: 'tiada (0)', SETENGAH: '50%', PENUH: 'penuh' }[p.pelibatan] || p.pelibatan)
      + ', had ' + (p.had == null ? 'tiada' : p.had + ' mata');
  }
  function pecah(n, base) {
    if (base == null || base === 0) return '—';
    var p = Math.round((n - base) / base * 100);
    return (p > 0 ? '+' : '') + p + '%';
  }
  function beza(n, base) {
    var d = n - base;
    return (d > 0 ? '+' : '') + d;
  }

  /* ───────────── MODEL: data → ringkasan satu sekolah, satu sesi ───────────── */
  function buildModel(kod, nama, tahun, data) {
    var K = U(kod);
    var progs = data.programs || [], py = data.penyertaan || [], pc = data.pencapaian || [];
    var progById = {};
    progs.forEach(function (p) { progById[p['ID']] = p; });

    var notDraft = function (r) {
      var p = progById[r['Program ID']];
      return !(p && U(p['Status']) === 'DRAFT');
    };
    var pyS = py.filter(function (r) { return U(r['Kod Sekolah']) === K && notDraft(r); });
    var names = {}; names[U(nama)] = 1;
    pyS.forEach(function (r) { var n = U(r['Nama Sekolah']); if (n) names[n] = 1; });
    // Pencapaian: padan ikut Kod Sekolah; jika kosong (rekod lama) guna nama sekolah
    var pcS = pc.filter(function (r) {
      var k = U(r['Kod Sekolah']);
      return (k ? k === K : !!names[U(r['Nama Sekolah'])]) && notDraft(r);
    });
    // Seragamkan nama sekolah supaya getSkor tak pecahkan 1 sekolah kepada 2 kunci
    var canon = function (r) { var o = {}; for (var k in r) o[k] = r[k]; o['Nama Sekolah'] = nama; return o; };
    var pyC = pyS.map(canon), pcC = pcS.map(canon);

    var sc = G.getSkor(pcC, 'Nama Sekolah', pyC, progs);
    var tot = 0, totPenc = 0, totPel = 0, perProg = {};
    Object.keys(sc).forEach(function (k) {
      var e = sc[k];
      tot += e.total; totPenc += e.totalPenc; totPel += e.totalPel;
      (e.detail || []).forEach(function (d) { perProg[d.progId] = (perProg[d.progId] || 0) + d.pts; });
    });
    // Projek 7: pecahan Teras / Aktiviti Luar. `tot` = markah komprehensif (luar ikut LUAR_POLISI); luar = tot - teras
    var isLuarId = function (id) { var g = progById[id]; return !!(g && g['Aktiviti Luar'] === true); };
    var scT = G.getSkor(pcC.filter(function (r) { return !isLuarId(r['Program ID']); }), 'Nama Sekolah',
      pyC.filter(function (r) { return !isLuarId(r['Program ID']); }), progs);
    var totTeras = 0;
    Object.keys(scT).forEach(function (k) { totTeras += scT[k].total; });
    // Senarai pencapaian: SEMUA kedudukan yang direkod (getSkor hanya kira kedudukan terbaik
    // bagi setiap sekolah/program/kategori untuk MARKAH — tak sesuai untuk senarai penuh)
    var pencList = pcC.filter(function (r) { return r['Tempat']; }).map(function (r) {
      var pg = progById[r['Program ID']] || {};
      return {
        progId: r['Program ID'], prog: pg['Nama Program'] || r['Nama Program'] || r['Program ID'],
        tempat: r['Tempat'], kat: r['Kategori'] || '', per: r['Peringkat'] || pg['Peringkat'] || '',
        pes: baris(r['Nama Peserta']), guru: baris(r['Nama Guru']), luar: isLuarId(r['Program ID'])
      };
    });
    pencList.sort(function (a, b) {
      var c = String(a.prog || '').localeCompare(String(b.prog || ''));
      return c !== 0 ? c : tempatRank(a.tempat) - tempatRank(b.tempat);
    });

    var ids = {};
    pyC.forEach(function (r) { if (r['Program ID']) ids[r['Program ID']] = 1; });
    pcC.forEach(function (r) { if (r['Program ID']) ids[r['Program ID']] = 1; });

    var programs = Object.keys(ids).map(function (id) {
      var p = progById[id] || {};
      var rows = pyC.filter(function (r) { return r['Program ID'] === id; });
      var pes = uniqBy(rows.filter(function (r) { return r['Nama Peserta']; }),
        function (r) { return r['No KP Peserta'] || r['Nama Peserta']; });
      var gu = guruUnik(rows);
      var pn = pencList.filter(function (d) { return d.progId === id; });
      var pcRow = pcC.filter(function (r) { return r['Program ID'] === id; })[0] || {};
      var kat = uniqBy(rows.filter(function (r) { return r['Kategori Penyertaan']; }),
        function (r) { return U(r['Kategori Penyertaan']); }).map(function (r) { return r['Kategori Penyertaan']; });
      return {
        id: id,
        nama: p['Nama Program'] || (rows[0] && rows[0]['Nama Program']) || pcRow['Nama Program'] || id,
        bidang: p['Bidang'] || '—',
        peringkat: p['Peringkat'] || pcRow['Peringkat'] || '—',
        tarikh: p['Tarikh'] || '',
        tempat: p['Tempat'] || '',
        status: p['Status'] || '',
        kategori: kat,
        peserta: pes.map(function (r) { return { nama: r['Nama Peserta'], jantina: r['Jantina Peserta'] || '', kategori: r['Kategori Penyertaan'] || '' }; }),
        guru: gu,
        pencapaian: pn,
        markah: perProg[id] || 0,
        luar: isLuarId(id)
      };
    });
    programs.sort(function (a, b) {
      var c = String(a.tarikh || '').localeCompare(String(b.tarikh || ''));
      return c !== 0 ? c : String(a.nama).localeCompare(String(b.nama));
    });

    var allPes = uniqBy(pyC.filter(function (r) { return r['Nama Peserta']; }),
      function (r) { return r['No KP Peserta'] || r['Nama Peserta']; });
    var allGu = guruUnik(pyC);

    var byTempat = { 'PERTAMA': 0, 'KEDUA': 0, 'KETIGA': 0, 'LAIN-LAIN': 0 };
    pencList.forEach(function (d) { byTempat[tempatKelas(d.tempat)]++; });

    var grp = function (keyFn) {
      var o = {};
      programs.forEach(function (p) {
        var k = U(keyFn(p)) || '—';
        if (!o[k]) o[k] = { program: 0, pencapaian: 0 };
        o[k].program++; o[k].pencapaian += p.pencapaian.length;
      });
      return o;
    };

    return {
      kod: K, nama: nama, tahun: tahun, programs: programs, pencList: pencList,
      ringkas: {
        nProgram: programs.length, nPeserta: allPes.length, nGuru: allGu.length,
        nPenc: pencList.length, byTempat: byTempat,
        nProgramLuar: programs.filter(function (p) { return p.luar; }).length,
        skor: tot, skorPenc: totPenc, skorPel: totPel, skorTeras: totTeras, skorLuar: tot - totTeras,
        byBidang: grp(function (p) { return p.bidang; }),
        byPeringkat: grp(function (p) { return p.peringkat; }),
        jantinaPeserta: cnt(allPes, function (r) { return U(r['Jantina Peserta']); }),
        jantinaGuru: cnt(allGu, function (r) { return U(r.jantina); })
      }
    };
  }

  /* ───────────── SPESIFIKASI DOKUMEN (dikongsi HTML & PDF) ─────────────
     blok: {t:'title',title,sub[]} {t:'sec',text} {t:'table',cols:[{h,w,a}],rows[][]}
           {t:'para',label,text} {t:'note',text}                                  */
  // Kumpulkan peserta ikut kategori jantina: LELAKI / PEREMPUAN dahulu, kemudian kategori lain (TERBUKA dll).
  // Pulang >1 kumpulan hanya bila benar-benar ada pecahan (cth Lelaki & Perempuan); jika tidak, pemanggil papar satu jadual.
  function kumpulKategori(peserta) {
    var G2 = {}, order = [];
    (peserta || []).forEach(function (x) {
      var k = U(x.kategori), key = k.indexOf('PEREMPUAN') > -1 ? 'PEREMPUAN' : k.indexOf('LELAKI') > -1 ? 'LELAKI' : (k || 'LAIN-LAIN');
      if (!G2[key]) { G2[key] = { key: key, label: key === 'LELAKI' ? 'Kategori Lelaki' : key === 'PEREMPUAN' ? 'Kategori Perempuan' : 'Kategori ' + key, rows: [] }; order.push(key); }
      G2[key].rows.push(x);
    });
    var rank = function (k) { return k === 'LELAKI' ? 0 : k === 'PEREMPUAN' ? 1 : 2; };
    return order.sort(function (a, b) { return rank(a) - rank(b) || a.localeCompare(b); }).map(function (k) { return G2[k]; });
  }
  function specTunggal(m) {
    var S = [], r = m.ringkas;
    S.push({ t: 'title', title: 'LAPORAN PENYERTAAN & PENCAPAIAN', sub: [m.nama, 'Kod: ' + m.kod + '   |   Tahun: ' + m.tahun] });

    S.push({ t: 'sec', text: '1. Ringkasan' });
    var adaLuar = r.nProgramLuar > 0;
    var rr = [
      ['Program disertai', r.nProgram, 'Pencapaian (tempat)', r.nPenc],
      ['Peserta unik', r.nPeserta, '- Pertama', r.byTempat['PERTAMA']],
      ['Guru pengiring unik', r.nGuru, '- Kedua', r.byTempat['KEDUA']],
      ['Markah pencapaian', r.skorPenc, '- Ketiga', r.byTempat['KETIGA']],
      ['Markah pelibatan', r.skorPel, '- Lain-lain', r.byTempat['LAIN-LAIN']]
    ];
    if (adaLuar) {   // hanya bila sekolah ini ada aktiviti luar
      rr.push(['Program teras', r.nProgram - r.nProgramLuar, 'Program aktiviti luar', r.nProgramLuar]);
      rr.push(['Markah teras', r.skorTeras, 'Markah aktiviti luar', r.skorLuar]);
    }
    rr.push(['JUMLAH MARKAH' + (adaLuar ? ' (KOMPREHENSIF)' : ''), r.skor, '', '']);
    S.push({ t: 'kpi', items: [
      { l: 'Program disertai', v: r.nProgram }, { l: 'Peserta unik', v: r.nPeserta }, { l: 'Guru pengiring', v: r.nGuru },
      { l: 'Pencapaian', v: r.nPenc }, { l: 'Jumlah markah', v: r.skor }
    ] });
    S.push({
      t: 'table',
      cols: [{ h: 'Petunjuk', w: 4 }, { h: 'Nilai', w: 1.3, a: 'c' }, { h: 'Petunjuk', w: 4 }, { h: 'Nilai', w: 1.3, a: 'c' }],
      rows: rr
    });

    var grpRows = function (o) {
      return Object.keys(o).sort().map(function (k) { return [k, o[k].program, o[k].pencapaian]; });
    };
    S.push({ t: 'sec', text: '2. Pecahan Mengikut Bidang & Peringkat' });
    if (r.nProgram) {
      S.push({ t: 'table', cols: [{ h: 'Bidang', w: 5, a: 'c' }, { h: 'Program', w: 1.5, a: 'c' }, { h: 'Pencapaian', w: 1.6, a: 'c' }], rows: grpRows(r.byBidang) });
      S.push({ t: 'table', cols: [{ h: 'Peringkat', w: 5, a: 'c' }, { h: 'Program', w: 1.5, a: 'c' }, { h: 'Pencapaian', w: 1.6, a: 'c' }], rows: grpRows(r.byPeringkat) });
    } else {
      S.push({ t: 'note', text: 'Tiada penyertaan direkodkan bagi sekolah ini pada tahun ' + m.tahun + '.' });
    }

    S.push({ t: 'sec', text: '3. Senarai Program Disertai' });
    if (m.programs.length) {
      var progCols = [{ h: 'Bil', w: .7, a: 'c' }, { h: 'Program', w: 6 }, { h: 'Bidang', w: 1.6, a: 'c' }, { h: 'Peringkat', w: 1.5, a: 'c' },
        { h: 'Tarikh', w: 1.6, a: 'c' }, { h: 'Peserta', w: 1.1, a: 'c' }, { h: 'Guru', w: .9, a: 'c' }, { h: 'Markah', w: 1.1, a: 'c' }];
      var progRow = function (p, i) { return [i + 1, p.nama, p.bidang, p.peringkat, fmtTarikh(p.tarikh), p.peserta.length, p.guru.length, p.markah]; };
      var prTeras = m.programs.filter(function (p) { return !p.luar; }), prLuar = m.programs.filter(function (p) { return p.luar; });
      if (prLuar.length) S.push({ t: 'sub', text: 'Aktiviti Teras (' + prTeras.length + ')' });
      if (prTeras.length || !prLuar.length) S.push({ t: 'table', cols: progCols, rows: prTeras.map(progRow) });
      if (prLuar.length) {   // aktiviti luar dipisahkan daripada aktiviti teras
        S.push({ t: 'sub', text: 'Aktiviti Luar (' + prLuar.length + ') — tidak semua sekolah menyertai' });
        S.push({ t: 'table', cols: progCols, rows: prLuar.map(progRow) });
      }
    } else {
      S.push({ t: 'note', text: 'Tiada program.' });
    }

    S.push({ t: 'sec', text: '4. Pencapaian' });
    if (m.pencList.length) {
      S.push({
        t: 'table',
        cols: [{ h: 'Program', w: 4.6 }, { h: 'Kategori', w: 2, a: 'c' }, { h: 'Peringkat', w: 1.7, a: 'c' }, { h: 'Tempat', w: 1.8, a: 'c' }, { h: 'Peserta', w: 3.1 }, { h: 'Guru', w: 2.8 }],
        rows: m.pencList.map(function (d) { return [d.prog + (d.luar ? ' [AKTIVITI LUAR]' : ''), d.kat || '—', d.per || '—', d.tempat, d.pes || '—', d.guru || '—']; })
      });
      S.push({ t: 'note', text: 'Senarai di atas memuatkan semua kedudukan yang direkod. Markah sekolah dikira mengikut kedudukan terbaik bagi setiap program dan kategori (kaedah ranking Dashboard).' });
    } else {
      S.push({ t: 'note', text: 'Tiada pencapaian (kedudukan) direkodkan bagi tahun ini.' });
    }

    S.push({ t: 'sec', text: '5. Senarai Nama Mengikut Program (Guru, kemudian Peserta)' });
    if (m.programs.length) {
      var byNama = function (x, y) { return String(x.nama).localeCompare(String(y.nama)); };
      m.programs.forEach(function (p, i) {
        S.push({ t: 'sub', text: (i + 1) + '. ' + p.nama + (p.luar ? '  [AKTIVITI LUAR]' : '') + '   (Guru: ' + p.guru.length + '  |  Peserta: ' + p.peserta.length + ')' });
        var grp = kumpulKategori(p.peserta);
        if (grp.length > 1) {   // ada kategori Lelaki & Perempuan (atau lebih): nama diasingkan setiap kategori
          if (p.guru.length) {
            S.push({ t: 'sub2', text: 'Guru pengiring (' + p.guru.length + ')' });
            S.push({ t: 'table', cols: [{ h: 'Bil', w: .8, a: 'c' }, { h: 'Nama', w: 7 }, { h: 'Jantina', w: 1.8, a: 'c' }],
              rows: p.guru.slice().sort(byNama).map(function (g, k) { return [k + 1, g.nama, g.jantina || '—']; }) });
          }
          grp.forEach(function (g) {
            S.push({ t: 'sub2', text: 'Peserta — ' + g.label + ' (' + g.rows.length + ')' });
            S.push({ t: 'table', cols: [{ h: 'Bil', w: .8, a: 'c' }, { h: 'Nama', w: 6 }, { h: 'Kategori', w: 2.4, a: 'c' }, { h: 'Jantina', w: 1.6, a: 'c' }],
              rows: g.rows.slice().sort(byNama).map(function (x, k) { return [k + 1, x.nama, x.kategori || '—', x.jantina || '—']; }) });
          });
        } else {
          var rows = [], n = 0;
          p.guru.slice().sort(byNama).forEach(function (g) { rows.push([++n, g.nama, 'GURU', '—', g.jantina || '—']); });
          p.peserta.slice().sort(byNama).forEach(function (x) { rows.push([++n, x.nama, 'PESERTA', x.kategori || '—', x.jantina || '—']); });
          if (!rows.length) rows.push(['—', 'Tiada nama direkodkan', '—', '—', '—']);
          S.push({
            t: 'table',
            cols: [{ h: 'Bil', w: .8, a: 'c' }, { h: 'Nama', w: 6 }, { h: 'Peranan', w: 1.8, a: 'c' }, { h: 'Kategori', w: 1.8, a: 'c' }, { h: 'Jantina', w: 1.8, a: 'c' }],
            rows: rows
          });
        }
      });
    } else {
      S.push({ t: 'note', text: 'Tiada.' });
    }

    S.push({ t: 'sec', text: '6. Demografi' });
    var jk = Object.keys(Object.assign({}, r.jantinaPeserta, r.jantinaGuru)).sort();
    S.push({
      t: 'table', cols: [{ h: 'Jantina', w: 4, a: 'c' }, { h: 'Peserta', w: 2, a: 'c' }, { h: 'Guru', w: 2, a: 'c' }],
      rows: jk.length ? jk.map(function (k) { return [k, r.jantinaPeserta[k] || 0, r.jantinaGuru[k] || 0]; }) : [['—', 0, 0]]
    });

    if (adaLuar) S.push({ t: 'note', text: 'Aktiviti luar dikira: ' + luarDasarTeks() + '. Markah teras tidak terjejas; sekolah yang tidak menyertai aktiviti luar tidak dikenakan penalti.' });
    S.push({ t: 'note', text: 'Dijana pada ' + hariIni() + ' daripada data yang dilaporkan dalam Sistem UPBM Subis. Markah dikira dengan kaedah yang sama seperti ranking Dashboard (pencapaian + pelibatan). Laporan ini untuk simpanan sekolah.' });
    return S;
  }

  function specBanding(models) {   // models: susun tahun terkini dahulu
    var S = [], a = models[0], b = models[1];
    var ths = models.map(function (m) { return String(m.tahun); });
    S.push({ t: 'title', title: 'LAPORAN PERBANDINGAN SESI', sub: [a.nama, 'Kod: ' + a.kod + '   |   Sesi: ' + ths.join(' vs ')] });

    var met = [
      ['Program disertai', function (r) { return r.nProgram; }],
      ['Peserta unik', function (r) { return r.nPeserta; }],
      ['Guru pengiring unik', function (r) { return r.nGuru; }],
      ['Pencapaian (tempat)', function (r) { return r.nPenc; }],
      ['- Pertama', function (r) { return r.byTempat['PERTAMA']; }],
      ['- Kedua', function (r) { return r.byTempat['KEDUA']; }],
      ['- Ketiga', function (r) { return r.byTempat['KETIGA']; }],
      ['- Lain-lain', function (r) { return r.byTempat['LAIN-LAIN']; }],
      ['Markah pencapaian', function (r) { return r.skorPenc; }],
      ['Markah pelibatan', function (r) { return r.skorPel; }],
      ['JUMLAH MARKAH', function (r) { return r.skor; }]
    ];
    var luarBanding = models.some(function (m) { return m.ringkas.nProgramLuar > 0; });
    if (luarBanding) {   // baris tambahan hanya bila ada aktiviti luar dalam mana-mana sesi
      met.splice(met.length - 1, 0,
        ['Program aktiviti luar', function (r) { return r.nProgramLuar; }],
        ['Markah teras', function (r) { return r.skorTeras; }],
        ['Markah aktiviti luar', function (r) { return r.skorLuar; }]);
    }
    S.push({ t: 'sec', text: '1. Perbandingan Ringkasan' });
    var cols = [{ h: 'Petunjuk', w: 4.5 }].concat(models.map(function (m) { return { h: String(m.tahun), w: 1.4, a: 'c' }; }));
    cols.push({ h: 'Perubahan ' + a.tahun + ' vs ' + b.tahun, w: 2.4, a: 'c' });
    S.push({
      t: 'table', cols: cols,
      rows: met.map(function (x) {
        var vals = models.map(function (m) { return x[1](m.ringkas); });
        return [x[0]].concat(vals, [beza(vals[0], vals[1]) + ' (' + pecah(vals[0], vals[1]) + ')']);
      })
    });

    var union = function (key) {
      var o = {};
      models.forEach(function (m) { Object.keys(m.ringkas[key]).forEach(function (k) { o[k] = 1; }); });
      return Object.keys(o).sort();
    };
    var cell = function (r, key, k) { var x = r[key][k]; return x ? x.program + ' (' + x.pencapaian + ')' : '—'; };
    S.push({ t: 'sec', text: '2. Mengikut Bidang  (program / pencapaian)' });
    S.push({ t: 'table', cols: [{ h: 'Bidang', w: 4.5, a: 'c' }].concat(models.map(function (m) { return { h: String(m.tahun), w: 1.8, a: 'c' }; })),
      rows: union('byBidang').map(function (k) { return [k].concat(models.map(function (m) { return cell(m.ringkas, 'byBidang', k); })); }) });
    S.push({ t: 'sec', text: '3. Mengikut Peringkat  (program / pencapaian)' });
    S.push({ t: 'table', cols: [{ h: 'Peringkat', w: 4.5, a: 'c' }].concat(models.map(function (m) { return { h: String(m.tahun), w: 1.8, a: 'c' }; })),
      rows: union('byPeringkat').map(function (k) { return [k].concat(models.map(function (m) { return cell(m.ringkas, 'byPeringkat', k); })); }) });

    S.push({ t: 'sec', text: '4. Program: ' + a.tahun + ' berbanding ' + b.tahun });
    var mapA = {}, mapB = {};
    a.programs.forEach(function (p) { mapA[normNamaProgram(p.nama)] = p.nama; });
    b.programs.forEach(function (p) { mapB[normNamaProgram(p.nama)] = p.nama; });
    var both = [], onlyA = [], onlyB = [];
    Object.keys(mapA).forEach(function (k) { (mapB[k] ? both : onlyA).push(mapA[k]); });
    Object.keys(mapB).forEach(function (k) { if (!mapA[k]) onlyB.push(mapB[k]); });
    var lst = function (x) { return x.length ? x.sort().join('; ') : '—'; };
    S.push({ t: 'para', label: 'Disertai kedua-dua sesi (' + both.length + ')', text: lst(both) });
    S.push({ t: 'para', label: 'Disertai ' + a.tahun + ' sahaja (' + onlyA.length + ')', text: lst(onlyA) });
    S.push({ t: 'para', label: 'Disertai ' + b.tahun + ' sahaja (' + onlyB.length + ')', text: lst(onlyB) });
    if (models.length > 2) S.push({ t: 'note', text: 'Perbandingan program dan lajur "Perubahan" hanya antara dua sesi terkini (' + a.tahun + ' dan ' + b.tahun + ').' });
    if (luarBanding) S.push({ t: 'note', text: 'Aktiviti luar dikira: ' + luarDasarTeks() + '. Sekolah yang tidak menyertai aktiviti luar tidak dikenakan penalti.' });
    S.push({ t: 'note', text: 'Dijana pada ' + hariIni() + '. Program dipadan mengikut nama (tahun dibuang). Markah dikira dengan kaedah yang sama seperti ranking Dashboard.' });
    return S;
  }

  /* ───────────── PAPARAN HTML (pratonton + cetak) ───────────── */
  function renderHtml(spec) {
    var R = '#c0392b', out = '<div style="font-family:Arial,Helvetica,sans-serif;color:#222;">';
    spec.forEach(function (b) {
      if (b.t === 'title') {
        out += '<div style="text-align:center;padding-bottom:8pt;margin-bottom:10pt;border-bottom:2pt solid ' + R + ';">'
          + '<div style="margin-bottom:5pt;"><img src="' + (G.LOGO_FULL || '') + '" alt="" style="max-height:52px;max-width:170px;object-fit:contain;" onerror="this.style.display=\'none\'"></div>'
          + '<div style="font-size:13pt;font-weight:900;color:' + R + ';">' + E(b.title) + '</div>'
          + b.sub.map(function (s, i) { return '<div style="font-size:' + (i === 0 ? '11pt;font-weight:700' : '8.5pt;color:#666') + ';margin-top:2pt;">' + E(s) + '</div>'; }).join('')
          + '</div>';
      } else if (b.t === 'sec') {
        out += '<div style="font-size:9pt;font-weight:900;color:' + R + ';border-left:3pt solid ' + R + ';padding-left:5pt;margin:12pt 0 5pt;">' + E(b.text) + '</div>';
      } else if (b.t === 'sub') {
        out += '<div style="font-size:8.5pt;font-weight:800;color:#333;margin:9pt 0 3pt;page-break-after:avoid;">' + E(b.text) + '</div>';
      } else if (b.t === 'sub2') {
        out += '<div style="font-size:8pt;font-weight:800;color:' + R + ';margin:6pt 0 2pt;padding-left:4pt;border-left:2pt solid #e8b4af;page-break-after:avoid;">' + E(b.text) + '</div>';
      } else if (b.t === 'kpi') {
        out += '<div style="display:flex;flex-wrap:wrap;gap:5pt;margin:4pt 0 7pt;">' + b.items.map(function (k) {
          return '<div style="flex:1 1 62pt;border:0.6pt solid #e5c9c6;background:#fdf6f5;border-radius:3pt;padding:5pt 4pt;text-align:center;">'
            + '<div style="font-size:14pt;font-weight:900;color:' + R + ';">' + E(k.v) + '</div><div style="font-size:6.5pt;color:#666;text-transform:uppercase;letter-spacing:.3pt;">' + E(k.l) + '</div></div>';
        }).join('') + '</div>';
      } else if (b.t === 'table') {
        out += '<table style="width:100%;border-collapse:collapse;margin-bottom:6pt;font-size:8pt;"><thead><tr>'
          + b.cols.map(function (c) { return '<th style="background:' + R + ';color:#fff;padding:3pt 5pt;text-align:center;vertical-align:middle;font-size:7.5pt;">' + E(c.h) + '</th>'; }).join('')
          + '</tr></thead><tbody>'
          + b.rows.map(function (row, i) {
            return '<tr style="background:' + (i % 2 ? '#fdf2f2' : '#fff') + ';page-break-inside:avoid;">'
              + row.map(function (v, j) { var c = b.cols[j]; return '<td style="padding:2.5pt 5pt;border:0.3pt solid #e5e5e5;vertical-align:middle;text-align:' + (c.a === 'r' ? 'right' : c.a === 'c' ? 'center' : 'left') + ';">' + E(v).replace(/\n/g, '<br>') + '</td>'; }).join('')
              + '</tr>';
          }).join('')
          + '</tbody></table>';
      } else if (b.t === 'para') {
        out += '<div style="margin:4pt 0 6pt;font-size:8pt;page-break-inside:avoid;"><div style="font-weight:800;color:' + R + ';">' + E(b.label) + '</div>'
          + '<div style="color:#444;line-height:1.35;">' + E(b.text).replace(/\n/g, '<br>') + '</div></div>';
      } else if (b.t === 'note') {
        out += '<div style="font-size:7.5pt;color:#777;margin:6pt 0;">' + E(b.text) + '</div>';
      } else if (b.t === 'lead') {   // ringkasan eksekutif (naratif automatik)
        out += '<div style="margin:2pt 0 9pt;padding:6pt 8pt;background:#fdf6f5;border-left:3pt solid ' + R + ';border-radius:2pt;page-break-inside:avoid;">'
          + '<div style="font-size:7.5pt;font-weight:900;color:' + R + ';letter-spacing:.3pt;margin-bottom:2pt;">' + E(b.label) + '</div>'
          + '<div style="font-size:8.5pt;line-height:1.45;color:#333;">' + E(b.text) + '</div></div>';
      } else if (b.t === 'blank') {   // ruang catatan diisi tangan
        out += b.items.map(function (lbl) {
          return '<div style="margin:5pt 0 8pt;font-size:8pt;page-break-inside:avoid;"><div style="font-weight:800;color:#333;margin-bottom:3pt;">' + E(lbl) + '</div>'
            + [0, 1, 2].map(function () { return '<div style="border-bottom:0.6pt dotted #999;height:14pt;"></div>'; }).join('') + '</div>';
        }).join('');
      } else if (b.t === 'img') {   // galeri gambar aktiviti (data URL JPEG)
        out += '<div style="display:grid;grid-template-columns:repeat(3,1fr);gap:6pt;margin:4pt 0 8pt;">' + b.items.map(function (g) {
          return '<figure style="margin:0;page-break-inside:avoid;"><img src="' + g.data + '" alt="' + E(g.cap) + '" style="width:100%;height:110pt;object-fit:cover;border:0.5pt solid #ddd;">'
            + '<figcaption style="font-size:6.5pt;color:#666;margin-top:1pt;">' + E(g.cap) + '</figcaption></figure>';
        }).join('') + '</div>';
      } else if (b.t === 'qr') {   // kod QR semakan keaslian
        var svg = '';
        try { if (G.qrcode) { var q = G.qrcode(0, 'M'); q.addData(b.url); q.make(); svg = q.createSvgTag({ cellSize: 2, margin: 0, scalable: true }); } } catch (e) { svg = ''; }
        out += '<div style="display:flex;gap:9pt;align-items:center;margin-top:12pt;padding-top:6pt;border-top:0.5pt solid #ddd;page-break-inside:avoid;">'
          + (svg ? '<div style="width:62pt;height:62pt;flex:none;">' + svg + '</div>' : '')
          + '<div style="font-size:7pt;color:#555;line-height:1.45;"><b>Semakan keaslian:</b> imbas kod QR atau buka<br>' + E(b.url) + '<br>No. rujukan: <b>' + E(b.ruj) + '</b> · cap jari ' + E(String(b.hash || '').slice(0, 16)) + '</div></div>';
      } else if (b.t === 'sign') {   // pengesahan: disediakan / disahkan
        out += '<div style="display:flex;gap:24pt;margin-top:16pt;font-size:8pt;page-break-inside:avoid;">'
          + ['Disediakan oleh', 'Disahkan oleh'].map(function (h) {
            return '<div style="flex:1;"><div style="font-weight:800;color:#333;">' + h + ':</div><div style="height:34pt;border-bottom:0.6pt solid #555;"></div>'
              + '<div style="margin-top:4pt;line-height:1.8;">Nama: ........................................<br>Jawatan: ....................................<br>Tarikh: ......................................</div></div>';
          }).join('') + '</div>';
      }
    });
    return out + '</div>';
  }

  /* ───────────── PDF (pdf-lib — pendekatan sama dgn janaPdfSalinanPenyertaan) ───────────── */
  // Helvetica (WinAnsi) tak boleh kod aksara di luar Latin-1 — tukar kepada '?' supaya drawText tak gagal
  function safe(t) {
    return String(t == null ? '' : t)
      .replace(/[\r\t]+/g, ' ')
      .replace(/[^\n\x20-\x7E\u00A0-\u00FF\u2013\u2014\u2018\u2019\u201C\u201D\u2022\u2026]/g, '?');
  }

  async function renderPdf(spec) {
    var P = G.PDFLib, PDFDocument = P.PDFDocument, rgb = P.rgb, SF = P.StandardFonts;
    var doc = await PDFDocument.create();
    var fB = await doc.embedFont(SF.HelveticaBold), fR = await doc.embedFont(SF.Helvetica);
    var cRed = rgb(0.75, 0.22, 0.17), cRedLt = rgb(0.99, 0.95, 0.95), cDark = rgb(0.13, 0.13, 0.13),
      cGry = rgb(0.42, 0.42, 0.42), cLine = rgb(0.88, 0.88, 0.88), cWht = rgb(1, 1, 1);
    var land = LS.orient === 'L', PW = land ? 842 : 595, PH = land ? 595 : 842, LM = 36, RM = 36, TM = 40, BM = 46, AW = PW - LM - RM;
    var page, Y, IMG = [];
    for (var bi = 0; bi < spec.length; bi++) {   // benam gambar dahulu (embedJpg tak segerak)
      if (spec[bi].t !== 'img') continue;
      for (var gi = 0; gi < spec[bi].items.length; gi++) {
        try { IMG.push({ b: spec[bi], i: gi, im: await doc.embedJpg(spec[bi].items[gi].data) }); } catch (e) { /* abaikan gambar rosak */ }
      }
    }
    function imOf(b, i) { var x = IMG.filter(function (z) { return z.b === b && z.i === i; })[0]; return x && x.im; }
    function newPage() { page = doc.addPage([PW, PH]); Y = PH - TM; }
    newPage();
    function ensure(h) { if (Y - h < BM) { newPage(); return true; } return false; }
    function txt(t, x, y, size, font, col) { page.drawText(safe(t), { x: x, y: y, size: size, font: font || fR, color: col || cDark }); }
    function wrap(text, maxW, size, font) {
      var lines = [];
      String(safe(text)).split('\n').forEach(function (para) {
        var words = para.split(' '), cur = '';
        words.forEach(function (w) {
          var tryS = cur ? cur + ' ' + w : w;
          if (font.widthOfTextAtSize(tryS, size) <= maxW) { cur = tryS; return; }
          if (cur) { lines.push(cur); cur = ''; }
          while (font.widthOfTextAtSize(w, size) > maxW) {   // perkataan terlalu panjang: potong
            var i = w.length;
            while (i > 1 && font.widthOfTextAtSize(w.slice(0, i), size) > maxW) i--;
            lines.push(w.slice(0, i)); w = w.slice(i);
          }
          cur = w;
        });
        lines.push(cur);
      });
      return lines;
    }

    spec.forEach(function (b) {
      if (b.t === 'title') {
        ensure(70);
        txt(b.title, LM, Y - 14, 14, fB, cRed);
        var yy = Y - 14;
        b.sub.forEach(function (s, i) { yy -= 15; txt(s, LM, yy, i === 0 ? 11 : 8.5, i === 0 ? fB : fR, i === 0 ? cDark : cGry); });
        yy -= 8;
        page.drawLine({ start: { x: LM, y: yy }, end: { x: PW - RM, y: yy }, thickness: 1.6, color: cRed });
        Y = yy - 10;
      } else if (b.t === 'sec') {
        ensure(90);
        Y -= 8;
        page.drawRectangle({ x: LM, y: Y - 11, width: 3, height: 12, color: cRed });
        txt(b.text, LM + 8, Y - 9, 10, fB, cRed);
        Y -= 20;
      } else if (b.t === 'sub') {
        var sl = wrap(b.text, AW, 8.5, fB);
        ensure(sl.length * 11 + 14 + 40);   // tajuk kecil + tajuk jadual + sekurang-kurangnya sebaris kandungan
        Y -= 6;
        sl.forEach(function (ln) { txt(ln, LM, Y - 9, 8.5, fB, rgb(0.2, 0.2, 0.2)); Y -= 11; });
        Y -= 3;
      } else if (b.t === 'sub2') {
        var s2 = wrap(b.text, AW, 8, fB);
        ensure(s2.length * 10 + 14 + 30);
        Y -= 4;
        page.drawRectangle({ x: LM, y: Y - s2.length * 10 - 1, width: 2, height: s2.length * 10 + 1, color: rgb(0.91, 0.71, 0.69) });
        s2.forEach(function (ln) { txt(ln, LM + 6, Y - 8, 8, fB, cRed); Y -= 10; });
        Y -= 3;
      } else if (b.t === 'kpi') {
        ensure(46);
        var kn = b.items.length, gap = 5, kw = (AW - gap * (kn - 1)) / kn;
        b.items.forEach(function (k, i) {
          var x0 = LM + i * (kw + gap);
          page.drawRectangle({ x: x0, y: Y - 34, width: kw, height: 34, color: cRedLt, borderColor: rgb(0.9, 0.79, 0.78), borderWidth: 0.6 });
          var vt = safe(String(k.v)), vw = fB.widthOfTextAtSize(vt, 14);
          txt(vt, x0 + (kw - vw) / 2, Y - 17, 14, fB, cRed);
          var lt = safe(String(k.l).toUpperCase()), lw = fR.widthOfTextAtSize(lt, 6.5);
          txt(lt, x0 + (kw - lw) / 2, Y - 29, 6.5, fR, cGry);
        });
        Y -= 42;
      } else if (b.t === 'table') {
        var FS = 8, LH = 10, PAD = 3;
        var tw = b.cols.reduce(function (s, c) { return s + c.w; }, 0);
        var cw = b.cols.map(function (c) { return c.w / tw * AW; });
        // Lebar minimum setiap lajur = perkataan TERPANJANG di dalamnya (tajuk & kandungan) + ruang tepi, supaya perkataan seperti
        // "BERKUMPULAN" tak terputus separuh ("BERKUMPULA / N"). Lajur yang terlalu sempit dilebarkan; lebihan diambil daripada
        // lajur yang longgar (jumlah lebar kekal). Had 30% lebar halaman bagi satu lajur mengelakkan satu token luar biasa panjang merampas ruang.
        var longgarKata = function (t, size, font) { var m = 0; String(safe(t)).split(/[\s\n]+/).forEach(function (w) { var x = font.widthOfTextAtSize(w, size); if (x > m) m = x; }); return m; };
        var minW = b.cols.map(function (c, i) {
          var m = longgarKata(c.h, 7.5, fB);
          b.rows.forEach(function (row) { var x = longgarKata(row[i], FS, fR); if (x > m) m = x; });
          return Math.min(m + PAD * 2 + 1, AW * 0.30);
        });
        var kurang = 0, lebih = 0;
        cw.forEach(function (w, i) { if (w < minW[i]) kurang += minW[i] - w; else lebih += w - minW[i]; });
        if (kurang > 0 && lebih >= kurang) {
          var nisbah = kurang / lebih;
          cw = cw.map(function (w, i) { return w < minW[i] ? minW[i] : w - (w - minW[i]) * nisbah; });
        }
        var cx = []; cw.reduce(function (x, w, i) { cx[i] = x; return x + w; }, LM);
        var drawHead = function () {
          ensure(18);
          page.drawRectangle({ x: LM, y: Y - 14, width: AW, height: 14, color: cRed });
          b.cols.forEach(function (c, i) {
            var t = safe(c.h), w = fB.widthOfTextAtSize(t, 7.5), x = cx[i] + (cw[i] - w) / 2;   // tajuk sentiasa tengah
            txt(t, x, Y - 10, 7.5, fB, cWht);
          });
          Y -= 14;
        };
        drawHead();
        b.rows.forEach(function (row, ri) {
          var cells = row.map(function (v, i) {
            var L = wrap(v, cw[i] - PAD * 2, FS, fR);
            if (L.length > 6) { L = L.slice(0, 6); L[5] = L[5].slice(0, Math.max(0, L[5].length - 3)) + '...'; }
            return L;
          });
          var rh = Math.max.apply(null, cells.map(function (L) { return L.length; })) * LH + PAD * 2 - 1;
          if (Y - rh < BM) { newPage(); drawHead(); }
          if (ri % 2) page.drawRectangle({ x: LM, y: Y - rh, width: AW, height: rh, color: cRedLt });
          var maxL = Math.max.apply(null, cells.map(function (L) { return L.length; }));
          cells.forEach(function (L, i) {
            var c = b.cols[i], vo = (maxL - L.length) * LH / 2;   // tengah menegak
            L.forEach(function (ln, li) {
              var w = fR.widthOfTextAtSize(ln, FS), x = cx[i] + PAD;
              if (c.a === 'r') x = cx[i] + cw[i] - PAD - w; else if (c.a === 'c') x = cx[i] + (cw[i] - w) / 2;
              txt(ln, x, Y - PAD - FS - li * LH + 2 - vo, FS, fR, cDark);
            });
          });
          page.drawLine({ start: { x: LM, y: Y - rh }, end: { x: PW - RM, y: Y - rh }, thickness: 0.4, color: cLine });
          Y -= rh;
        });
        Y -= 8;
      } else if (b.t === 'para') {
        var ll = wrap(b.label, AW, 8.5, fB), tl = wrap(b.text, AW - 8, 8, fR);
        ensure(Math.min(ll.length * 11 + 12 + tl.length * 10, 120));
        ll.forEach(function (ln) { if (Y - 11 < BM) newPage(); txt(ln, LM, Y - 9, 8.5, fB, cRed); Y -= 11; });
        tl.forEach(function (ln) { if (Y - 10 < BM) newPage(); txt(ln, LM + 8, Y - 8, 8, fR, rgb(0.27, 0.27, 0.27)); Y -= 10; });
        Y -= 6;
      } else if (b.t === 'note') {
        var nl = wrap(b.text, AW, 7.5, fR);
        ensure(nl.length * 9 + 8);
        Y -= 4;
        nl.forEach(function (ln) { txt(ln, LM, Y - 7, 7.5, fR, cGry); Y -= 9; });
        Y -= 4;
      } else if (b.t === 'lead') {
        var dl = wrap(b.text, AW - 16, 8.5, fR), hh = dl.length * 11 + 22;
        if (hh > Y - BM) hh = Math.min(hh, PH - TM - BM);
        ensure(hh + 6);
        page.drawRectangle({ x: LM, y: Y - hh, width: AW, height: hh, color: cRedLt });
        page.drawRectangle({ x: LM, y: Y - hh, width: 3, height: hh, color: cRed });
        txt(b.label, LM + 9, Y - 11, 7.5, fB, cRed);
        var yl = Y - 13;
        dl.forEach(function (ln) { yl -= 11; txt(ln, LM + 9, yl, 8.5, fR, rgb(0.2, 0.2, 0.2)); });
        Y -= hh + 8;
      } else if (b.t === 'blank') {
        b.items.forEach(function (lbl) {
          ensure(70);
          txt(lbl, LM, Y - 9, 8, fB, rgb(0.2, 0.2, 0.2)); Y -= 14;
          for (var q = 0; q < 3; q++) { Y -= 15; page.drawLine({ start: { x: LM, y: Y }, end: { x: PW - RM, y: Y }, thickness: 0.5, color: rgb(0.6, 0.6, 0.6), dashArray: [1.5, 2] }); }
          Y -= 10;
        });
      } else if (b.t === 'img') {
        var gw = (AW - 12) / 3, gh = 118;
        b.items.forEach(function (g, i) {
          if (i % 3 === 0) { ensure(gh + 16); }
          var im = imOf(b, i), x0 = LM + (i % 3) * (gw + 6);
          if (im) {
            var sc = Math.min(gw / im.width, gh / im.height), w = im.width * sc, h = im.height * sc;
            page.drawImage(im, { x: x0 + (gw - w) / 2, y: Y - gh + (gh - h) / 2, width: w, height: h });
          }
          var cap = wrap(g.cap || '', gw, 6.5, fR)[0] || '';
          txt(cap, x0, Y - gh - 8, 6.5, fR, cGry);
          if (i % 3 === 2 || i === b.items.length - 1) Y -= gh + 16;
        });
      } else if (b.t === 'qr') {
        ensure(80);
        Y -= 10;
        page.drawLine({ start: { x: LM, y: Y }, end: { x: PW - RM, y: Y }, thickness: 0.4, color: cLine });
        var qx = LM, qs = 62, adaQ = false;
        try {
          if (G.qrcode) {
            var q = G.qrcode(0, 'M'); q.addData(b.url); q.make();
            var nm = q.getModuleCount(), cs = qs / nm;
            for (var r0 = 0; r0 < nm; r0++) for (var c0 = 0; c0 < nm; c0++) if (q.isDark(r0, c0)) page.drawRectangle({ x: qx + c0 * cs, y: Y - 6 - (r0 + 1) * cs, width: cs + 0.05, height: cs + 0.05, color: cDark });
            adaQ = true;
          }
        } catch (e) { adaQ = false; }
        var tx = adaQ ? qx + qs + 10 : LM;
        txt('Semakan keaslian: imbas kod QR atau buka', tx, Y - 16, 7.5, fB, cDark);
        wrap(b.url, PW - RM - tx, 7, fR).forEach(function (ln, i) { txt(ln, tx, Y - 27 - i * 9, 7, fR, cGry); });
        txt('No. rujukan: ' + b.ruj + '   |   cap jari ' + String(b.hash || '').slice(0, 16), tx, Y - 50, 7, fR, cDark);
        Y -= qs + 14;
      } else if (b.t === 'sign') {
        ensure(110);
        Y -= 14;
        var colW = (AW - 30) / 2;
        ['Disediakan oleh:', 'Disahkan oleh:'].forEach(function (h, i) {
          var x0 = LM + i * (colW + 30), y0 = Y;
          txt(h, x0, y0 - 9, 8, fB, cDark);
          page.drawLine({ start: { x: x0, y: y0 - 50 }, end: { x: x0 + colW, y: y0 - 50 }, thickness: 0.6, color: cDark });
          ['Nama:', 'Jawatan:', 'Tarikh:'].forEach(function (l, k) { txt(l, x0, y0 - 64 - k * 13, 8, fR, cDark); });
        });
        Y -= 100;
      }
    });

    var pages = doc.getPages();
    pages.forEach(function (pg, i) {
      pg.drawLine({ start: { x: LM, y: BM - 14 }, end: { x: PW - RM, y: BM - 14 }, thickness: 0.4, color: cLine });
      pg.drawText('Sistem UPBM Subis - PPD Subis', { x: LM, y: BM - 26, size: 7, font: fR, color: cGry });
      var pn = 'Halaman ' + (i + 1) + ' / ' + pages.length;
      pg.drawText(pn, { x: PW - RM - fR.widthOfTextAtSize(pn, 7), y: BM - 26, size: 7, font: fR, color: cGry });
    });
    return await doc.save();
  }

  function muatTurunBytes(bytes, name, mime) {   // Blob + <a download> — sama dgn janaPdfSalinanPenyertaan
    var blob = new Blob([bytes], { type: mime || 'application/pdf' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url; a.download = name;
    document.body.appendChild(a); a.click(); document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
  }

  /* ───────────── KELOMPOK: semua sekolah, SATU fail PDF setiap sekolah (jangan gabung) ───────────── */
  function buildBatch(datas, years, mode, sekList) {   // datas sejajar dgn years (tahun terkini dahulu)
    var nm = {};
    (sekList || []).forEach(function (x) { nm[U(x.kod)] = x.nama; });
    var kodSet = {};
    datas.forEach(function (d) {
      ['penyertaan', 'pencapaian'].forEach(function (t) {
        (d[t] || []).forEach(function (r) { var k = U(r['Kod Sekolah']); if (k) kodSet[k] = 1; });
      });
    });
    var items = [];
    Object.keys(kodSet).forEach(function (k) {
      var nama = nm[k];
      for (var i = 0; i < datas.length && !nama; i++) {
        var r = (datas[i].penyertaan || []).filter(function (x) { return U(x['Kod Sekolah']) === k; })[0];
        if (r) nama = r['Nama Sekolah'];
      }
      nama = nama || k;
      var models = years.map(function (y, i) { return buildModel(k, nama, y, datas[i]); });
      if (!models.some(function (m) { return m.ringkas.nProgram > 0; })) return;   // tiada penyertaan langsung: langkau
      items.push({
        kod: k, nama: nama, models: models,
        spec: mode === 'tunggal' ? specTunggal(models[0]) : specBanding(models),
        fileName: namaFail(k, nama, mode, years)
      });
    });
    items.sort(function (a, b) { return String(a.nama).localeCompare(String(b.nama)); });
    return items;
  }

  function specSenaraiBatch(items, years, mode) {
    var S = [{ t: 'title', title: mode === 'tunggal' ? 'LAPORAN SEMUA SEKOLAH' : 'PERBANDINGAN SEMUA SEKOLAH',
      sub: [items.length + ' sekolah  —  satu fail PDF bagi setiap sekolah (dalam satu ZIP)', (mode === 'tunggal' ? 'Tahun: ' : 'Sesi: ') + years.join(' vs ')] }];
    S.push({
      t: 'table',
      cols: [{ h: 'Bil', w: .7, a: 'c' }, { h: 'Kod', w: 1.3, a: 'c' }, { h: 'Sekolah', w: 6 }, { h: 'Program', w: 1.2, a: 'c' },
        { h: 'Peserta', w: 1.2, a: 'c' }, { h: 'Pencapaian', w: 1.4, a: 'c' }, { h: 'Markah', w: 1.2, a: 'c' }],
      rows: items.map(function (it, i) { var r = it.models[0].ringkas; return [i + 1, it.kod, it.nama, r.nProgram, r.nPeserta, r.nPenc, r.skor]; })
    });
    S.push({ t: 'note', text: 'Lajur Program/Peserta/Pencapaian/Markah ialah untuk ' + years[0] + '. Tekan MUAT TURUN SEMUA (ZIP) untuk menjana fail PDF setiap sekolah.' });
    return S;
  }

  async function zipItems(items, Z, onProgress) {
    var zip = new Z(), gagal = [];
    for (var i = 0; i < items.length; i++) {
      if (onProgress) onProgress(i + 1, items.length);
      try { await sahkanSpec(items[i].spec, true); zip.file(items[i].fileName, await renderPdf(items[i].spec)); }
      catch (e) { gagal.push(items[i].nama + ': ' + (e && e.message ? e.message : e)); }
      await new Promise(function (r) { setTimeout(r, 0); });   // beri ruang UI bernafas
    }
    var bytes = await zip.generateAsync({ type: 'uint8array', compression: 'DEFLATE' });
    return { bytes: bytes, gagal: gagal };
  }

  /* ═════════════ PENJANA LAPORAN HOLISTIK (Fasa 1) ═════════════
     Struktur seragam setiap laporan: kepala + metadata (no. rujukan, dijana oleh), ringkasan eksekutif
     (naratif automatik), isi khusus, kualiti data, pengesahan. Hanya medan sedia ada digunakan.        */
  var PER_TINGGI = { BAHAGIAN: 1, NEGERI: 1, KEBANGSAAN: 1, ANTARABANGSA: 1 };
  var PER_ORDER = ['SEKOLAH', 'ZON', 'DAERAH', 'BAHAGIAN', 'NEGERI', 'KEBANGSAAN', 'ANTARABANGSA'];
  var PERANAN = { admin: 'Admin', pkk: 'PKK', guru: 'Guru' };
  function perIdx(p) { var i = PER_ORDER.indexOf(U(p)); return i < 0 ? 99 : i; }
  function pct(a, b) { return b ? Math.round(a * 100 / b) + '%' : '—'; }
  function kpOf(r) { return (typeof G._rkKp === 'function' && G._rkKp(r['No KP Peserta'])) || ''; }
  function pesKey(r) { return kpOf(r) || U(r['Nama Peserta']) + '|' + U(r['Nama Sekolah']); }
  function pecahGuru(r) { return typeof G._rkPecahGuru === 'function' ? G._rkPecahGuru(r['Nama Guru'], r['No KP Guru']) : [{ nama: r['Nama Guru'], kp: '' }]; }
  function jenisSek(nama) { return typeof G._jenisSekolah === 'function' ? G._jenisSekolah(nama) : 'SR'; }
  function bukanDraf(progs) {
    var st = {}; (progs || []).forEach(function (p) { st[p['ID']] = U(p['Status']); });
    return function (r) { return st[r['Program ID']] !== 'DRAFT'; };
  }
  function sekolahDaerah() {   // 49 sekolah: tanpa PPD (Y044)
    return (G._SEKOLAH_STATIK || []).filter(function (s) { return U(s.kod) !== 'Y044' && !/^PPD\b/.test(U(s.nama)); });
  }
  function tglRuj() { var d = new Date(); return d.getFullYear() + String(d.getMonth() + 1).padStart(2, '0') + String(d.getDate()).padStart(2, '0'); }
  function hex4() { return ('000' + Math.floor(Math.random() * 65536).toString(16).toUpperCase()).slice(-4); }
  // Format: UPBM/JENIS/ID/TAHUN/YYYYMMDD-XXXX (unik; disahkan pelayan semasa daftar untuk kod QR)
  function rujukan(jenis, id, tahun) { return 'UPBM/' + jenis + '/' + (slugNama(id).slice(0, 24) || '-') + '/' + tahun + '/' + tglRuj() + '-' + hex4(); }
  function oleh() { var s = G._sesi || {}, r = s.roleAsal || s.role; return (s.nama || '—') + ' (' + (PERANAN[r] || r || '—') + ')'; }

  function kualitiData(py) {
    var pes = (py || []).filter(function (r) { return r['Nama Peserta']; }), n = pes.length;
    var c = function (f) { return pes.filter(f).length; };
    var kp = function (r) { return !!kpOf(r); }, jt = function (r) { return !!String(r['Jantina Peserta'] || '').trim(); },
      bg = function (r) { return !!String(r['Bangsa Peserta'] || '').trim(); };
    var gAll = 0, gKp = 0;
    (py || []).forEach(function (r) { pecahGuru(r).forEach(function (g) { gAll++; if (g.kp) gKp++; }); });
    var row = function (l, a, b) { return [l, a, b, pct(a, b)]; };
    var lengkap = c(function (r) { return kp(r) && jt(r) && bg(r); });
    return {
      rows: [row('No. KP murid sah', c(kp), n), row('Jantina murid diisi', c(jt), n), row('Bangsa murid diisi', c(bg), n),
        row('No. KP guru sah', gKp, gAll), row('REKOD MURID LENGKAP (KP + jantina + bangsa)', lengkap, n)],
      guruSahaja: (py || []).length - n
    };
  }
  // Lengkapkan spesifikasi mengikut struktur seragam
  function siapkan(S, o) {
    var t = S[0];
    S._ruj = o.ruj;
    if (t && t.t === 'title') t.sub = t.sub.concat(['No. rujukan: ' + o.ruj + '   |   Dijana: ' + hariIni() + ' oleh ' + oleh()]);
    if (o.naratif) S.splice(1, 0, { t: 'lead', label: 'RINGKASAN EKSEKUTIF', text: o.naratif });
    // blok tambahan & kualiti data diletak SEBELUM nota penutup sedia ada
    var ekor = S.length; while (ekor > 1 && S[ekor - 1].t === 'note') ekor--;
    var X = (o.tambah || []).slice();
    if (o.py) {
      var q = kualitiData(o.py);
      X.push({ t: 'sec', text: 'Kualiti Data' });
      X.push({ t: 'table', cols: [{ h: 'Petunjuk', w: 5 }, { h: 'Lengkap', w: 1.3, a: 'c' }, { h: 'Jumlah rekod', w: 1.5, a: 'c' }, { h: '%', w: 1, a: 'c' }], rows: q.rows });
      X.push({ t: 'note', text: 'Rekod penyertaan guru sahaja (tanpa murid): ' + q.guruSahaja + '. Enrolmen murid setiap sekolah dan sasaran KPI belum disimpan dalam sistem, jadi peratus murid terlibat dan status capai / tidak capai belum dipaparkan.' });
    }
    Array.prototype.splice.apply(S, [ekor, 0].concat(X));
    if (o.lampiran) o.lampiran.forEach(function (b) { S.push(b); });
    S.push({ t: 'sign' });
    return S;
  }

  /* ---- data sokongan: ranking & anugerah (cache setiap tahun) ---- */
  async function entFor(th) {
    var d = await ambilData(th);
    LS.ent = LS.ent || {};
    if (!LS.ent[th]) {
      var progs = d.programs || [], nd = bukanDraf(progs);
      LS.ent[th] = G.rkKiraSemua('SEMUA', (d.pencapaian || []).filter(nd), (d.penyertaan || []).filter(nd), progs);
    }
    return LS.ent[th];
  }
  async function agFor(th) {   // keputusan anugerah — admin sahaja (pelayan menolak peranan lain)
    if (!adminSesi()) return null;
    LS.ag = LS.ag || {};
    if (LS.ag[th] !== undefined) return LS.ag[th];
    try { var r = await G._supaDispatch('anugerahGS', { tahun: th }); LS.ag[th] = (r && r.data) || null; }
    catch (e) { LS.ag[th] = null; }
    return LS.ag[th];
  }
  var PINGAT = { EMAS: 'Emas', PERAK: 'Perak', GANGSA: 'Gangsa', SAGUHATI: 'Saguhati', TIADA: '—' };
  function pingatSek(ag, kod) {
    if (!ag || !ag.sekolah) return '';
    var s = ag.sekolah.filter(function (x) { return U(x.kod) === U(kod); })[0];
    return s ? (PINGAT[U(s.kategori)] || s.kategori || '') : '';
  }
  // Kedudukan sekolah dalam kohort SR/SM + purata kohort (sekolah yang menyertai)
  function konteksSekolah(ent, ag, kod, nama) {
    var list = (ent && ent.sek) || [];
    var me = list.filter(function (e) { return (e.kod && U(e.kod) === U(kod)) || e.key === U(nama); })[0];
    var jenis = me ? me.jenisSek : (U(kod).charAt(1) === 'E' ? 'SM' : 'SR');
    var susun = G.rkSusun(list, 'semua', jenis).filter(function (e) { return e.nProg > 0 || e.hasPenc; });
    var pos = me ? susun.filter(function (e) { return e.key === me.key; })[0] : null;
    var avg = function (f) { return susun.length ? Math.round(susun.reduce(function (s, e) { return s + (f(e) || 0); }, 0) / susun.length * 10) / 10 : 0; };
    return {
      jenis: jenis, kedudukan: pos ? pos.kedudukan : null, dari: susun.length, me: me,
      purata: { prog: avg(function (e) { return e.nProg; }), penc: avg(function (e) { return e.nPenc; }), t1: avg(function (e) { return e.t1; }), skor: avg(function (e) { return e.skor; }) },
      pingat: pingatSek(ag, kod)
    };
  }
  function blokKonteks(k, m) {
    var r = m.ringkas, me = k.me || {};
    var B = [{ t: 'sec', text: 'Kedudukan & Perbandingan Daerah' }];
    B.push({ t: 'table', cols: [{ h: 'Petunjuk', w: 4.5 }, { h: 'Sekolah ini', w: 1.6, a: 'c' }, { h: 'Purata ' + k.jenis + ' daerah', w: 2, a: 'c' }],
      rows: [['Program disertai', r.nProgram, k.purata.prog], ['Tempat dimenangi (unit keputusan)', me.nPenc || 0, k.purata.penc],
        ['Tempat pertama', me.t1 || 0, k.purata.t1], ['Skor ranking', me.skor || 0, k.purata.skor],
        ['Kedudukan dalam kohort ' + k.jenis, k.kedudukan ? '#' + k.kedudukan + ' / ' + k.dari : '—', '—']]
        .concat(k.pingat ? [['Kategori anugerah', k.pingat, '—']] : [])
        .concat(k.pg ? [['Penglibatan murid (% enrolmen ' + k.pg.enrolmen + ')', r1(k.pg.pct) + '%', k.sasPg != null ? 'Sasaran ' + r1(k.sasPg) + '%' : '—']] : []) });
    B.push({ t: 'note', text: 'Purata dikira daripada ' + k.dari + ' sekolah ' + k.jenis + ' yang menyertai sekurang-kurangnya satu program. Skor ranking dan kedudukan ikut enjin ranking Dashboard (teras + aktiviti luar).' });
    return B;
  }
  function naratifSekolah(m, k) {
    var r = m.ringkas;
    if (!r.nProgram) return m.nama + ' tiada rekod penyertaan bagi tahun ' + m.tahun + '.';
    var nT = m.pencList.filter(function (d) { return PER_TINGGI[U(d.per)]; }).length;
    var s = m.nama + ' menyertai ' + r.nProgram + ' program dalam ' + Object.keys(r.byBidang).length + ' bidang pada tahun ' + m.tahun
      + ', melibatkan ' + r.nPeserta + ' murid dan ' + r.nGuru + ' guru pengiring. ';
    s += r.nPenc ? 'Sekolah merekodkan ' + r.nPenc + ' kedudukan (' + r.byTempat['PERTAMA'] + ' tempat pertama)' + (nT ? ', termasuk ' + nT + ' di peringkat Bahagian ke atas. ' : '. ')
      : 'Belum ada pencapaian (tempat) direkodkan. ';
    s += 'Jumlah markah ' + r.skor + '.';
    if (k && k.kedudukan) s += ' Kedudukan #' + k.kedudukan + ' daripada ' + k.dari + ' sekolah ' + k.jenis + ' yang menyertai.';
    if (k && k.pingat && k.pingat !== '—') s += ' Kategori anugerah: ' + k.pingat + '.';
    if (k && k.pg) s += ' Penglibatan murid ' + r1(k.pg.pct) + '% daripada enrolmen' + (k.sasPg != null ? (k.pg.pct >= k.sasPg ? ', mencapai' : ', belum mencapai') + ' sasaran daerah ' + r1(k.sasPg) + '%.' : '.');
    return s;
  }
  function naratifBanding(models) {
    var a = models[0], b = models[1], ra = a.ringkas, rb = b.ringkas;
    var f = function (l, x, y) { return l + ' ' + y + ' → ' + x + ' (' + beza(x, y) + ')'; };
    return 'Perbandingan ' + a.nama + ', ' + b.tahun + ' berbanding ' + a.tahun + ': ' + [f('program', ra.nProgram, rb.nProgram), f('murid', ra.nPeserta, rb.nPeserta),
      f('kedudukan dimenangi', ra.nPenc, rb.nPenc), f('jumlah markah', ra.skor, rb.skor)].join('; ') + '.';
  }
  function naratifEntiti(jenis, e, tahun) {
    var s = e.nama + ' (' + (e.sekolah || '—') + ') ' + (jenis === 'guru' ? 'mengiringi murid dalam ' : 'menyertai ') + (e.nProg || 0) + ' program pada tahun ' + tahun + '. ';
    s += e.nPenc ? (jenis === 'guru' ? 'Murid bimbingan memenangi ' : 'Memenangi ') + e.nPenc + ' kedudukan (' + (e.t1 || 0) + ' tempat pertama), jumlah skor ' + e.skor + '.'
      : 'Belum ada pencapaian (tempat) direkodkan.';
    return s;
  }

  /* ---- A. LAPORAN PROGRAM (eviden pasca program / OPR) ---- */
  function specProgram(p, data, tahun, lamp) {
    var id = p['ID'];
    var py = (data.penyertaan || []).filter(function (r) { return r['Program ID'] === id; });
    var pc = (data.pencapaian || []).filter(function (r) { return r['Program ID'] === id && r['Tempat']; });
    var sek = {}, mAll = {}, gAll = {}, kat = {};
    var sekOf = function (r) {
      var k = U(r['Nama Sekolah']) || '—';
      return sek[k] || (sek[k] = { nama: r['Nama Sekolah'] || '—', kod: r['Kod Sekolah'] || '', g: {}, m: {}, rows: [] });
    };
    py.forEach(function (r) {
      var o = sekOf(r); o.rows.push(r);
      var gs = pecahGuru(r);
      gs.forEach(function (g) { var k = g.kp || U(g.nama) + '|' + U(r['Nama Sekolah']); o.g[k] = 1; gAll[k] = gAll[k] || (gs.length === 1 ? U(r['Jantina Guru']) : '') || ''; });
      if (r['Nama Peserta']) {
        var pk = pesKey(r), j = U(r['Jantina Peserta']).charAt(0);
        o.m[pk] = j; mAll[pk] = { j: j, b: U(r['Bangsa Peserta']) || 'TIADA DATA' };
        var kk = U(r['Kategori Penyertaan']) || '—'; (kat[kk] = kat[kk] || { s: {}, m: {} }); kat[kk].s[U(r['Nama Sekolah'])] = 1; kat[kk].m[pk] = 1;
      }
    });
    pc.forEach(function (r) { sekOf(r); });
    var n = function (o) { return Object.keys(o).length; };
    var cntJ = function (o, j) { return Object.keys(o).filter(function (k) { return (typeof o[k] === 'string' ? o[k] : o[k].j) === j; }).length; };
    var sas = String(p['Sasaran'] || 'SR,SM').split(',').map(U);
    var sasaran = sekolahDaerah().filter(function (s) { return sas.indexOf(jenisSek(s.nama)) > -1; });
    var hadirSas = sasaran.filter(function (s) { return sek[U(s.nama)]; }).length;
    var belum = sasaran.filter(function (s) { return !sek[U(s.nama)]; });
    var nM = n(mAll), mL = cntJ(mAll, 'L'), mP = cntJ(mAll, 'P');
    var sekKeys = Object.keys(sek).sort();

    var S = [{ t: 'title', title: 'LAPORAN PROGRAM', sub: [p['Nama Program'] || '—', 'Peringkat: ' + (p['Peringkat'] || '—') + '   |   Bidang: ' + (p['Bidang'] || '—') + '   |   Tahun: ' + tahun] }];
    S.push({ t: 'kpi', items: [{ l: 'Sekolah hadir', v: sekKeys.length }, { l: 'Liputan sasaran', v: pct(hadirSas, sasaran.length) }, { l: 'Murid', v: nM }, { l: 'Guru', v: n(gAll) }, { l: 'Kedudukan direkod', v: pc.length || (p['Hanya Penyertaan'] === true ? 'Hanya penyertaan' : 0) }] });
    S.push({ t: 'sec', text: '1. Maklumat Program' });
    S.push({ t: 'table', cols: [{ h: 'Perkara', w: 3 }, { h: 'Maklumat', w: 7 }], rows: [
      ['Nama program', p['Nama Program'] || '—'], ['Pengelola', (p['Pengelola'] || '—') + (p['Kod Pengelola'] ? ' (' + p['Kod Pengelola'] + ')' : '')],
      ['Dianjurkan agensi luar', U(p['Kod Pengelola']) === 'Y044' ? 'Ya (PPD Subis / agensi luar)' : 'Tidak'],
      ['Bidang', p['Bidang'] || '—'], ['Kategori', baris(String(p['Kategori'] || '—').replace(/,/g, '|'))], ['Peringkat', p['Peringkat'] || '—'],
      ['Tarikh', fmtTarikh(p['Tarikh'])], ['Tempat', p['Tempat'] || '—'], ['Status', p['Status'] || '—'],
      ['Sasaran sekolah', sas.join(' + ') + ' (' + sasaran.length + ' sekolah)'], ['Aktiviti Luar', p['Aktiviti Luar'] === true ? 'Ya' : 'Tidak']] });

    S.push({ t: 'sec', text: '2. Penyertaan Mengikut Sekolah' });
    var tot = [0, 0, 0, 0];
    var rowsS = sekKeys.map(function (k, i) {
      var o = sek[k], v = [n(o.g), cntJ(o.m, 'L'), cntJ(o.m, 'P'), n(o.m)];
      v.forEach(function (x, j) { tot[j] += x; });
      return [i + 1, o.nama, jenisSek(o.nama)].concat(v);
    });
    if (rowsS.length) rowsS.push(['', 'JUMLAH', ''].concat(tot));
    S.push(rowsS.length ? { t: 'table', cols: [{ h: 'Bil', w: .7, a: 'c' }, { h: 'Sekolah', w: 6 }, { h: 'Jenis', w: 1, a: 'c' }, { h: 'Guru', w: 1, a: 'c' }, { h: 'Murid L', w: 1.2, a: 'c' }, { h: 'Murid P', w: 1.2, a: 'c' }, { h: 'Jumlah murid', w: 1.5, a: 'c' }], rows: rowsS }
      : { t: 'note', text: 'Tiada penyertaan direkodkan.' });

    var katK = Object.keys(kat).sort();
    if (katK.length) {
      S.push({ t: 'sec', text: '3. Penyertaan Mengikut Kategori' });
      S.push({ t: 'table', cols: [{ h: 'Kategori', w: 5 }, { h: 'Sekolah', w: 1.5, a: 'c' }, { h: 'Murid', w: 1.5, a: 'c' }], rows: katK.map(function (k) { return [k, n(kat[k].s), n(kat[k].m)]; }) });
    }

    S.push({ t: 'sec', text: '4. Keputusan' });
    var rowsK = pc.slice().sort(function (a, b) { return String(a['Kategori'] || '').localeCompare(String(b['Kategori'] || '')) || tempatRank(a['Tempat']) - tempatRank(b['Tempat']); })
      .map(function (r) { return [r['Kategori'] || '—', r['Tempat'], r['Nama Sekolah'] || '—', baris(r['Nama Peserta']) || '—', baris(r['Nama Guru']) || '—', r['Markah'] || 0]; });
    S.push(rowsK.length ? { t: 'table', cols: [{ h: 'Kategori', w: 2.2, a: 'c' }, { h: 'Tempat', w: 1.8, a: 'c' }, { h: 'Sekolah', w: 3.5 }, { h: 'Peserta', w: 3.2 }, { h: 'Guru', w: 2.6 }, { h: 'Markah', w: 1, a: 'c' }], rows: rowsK }
      : { t: 'note', text: p['Hanya Penyertaan'] === true ? 'Hanya penyertaan: tiada sekolah daripada daerah ini mendapat tempat dalam program ini.' : 'Keputusan (tempat) belum direkodkan bagi program ini.' });

    S.push({ t: 'sec', text: '5. Keterangkuman' });
    S.push({ t: 'table', cols: [{ h: 'Jantina', w: 3, a: 'c' }, { h: 'Murid', w: 1.5, a: 'c' }, { h: 'Guru', w: 1.5, a: 'c' }], rows: [
      ['LELAKI', mL, cntJ(gAll, 'LELAKI') + cntJ(gAll, 'L')], ['PEREMPUAN', mP, cntJ(gAll, 'PEREMPUAN') + cntJ(gAll, 'P')]] });
    var bg = cnt(Object.keys(mAll).map(function (k) { return mAll[k]; }), function (x) { return x.b; });
    var bgK = Object.keys(bg).sort(function (a, b) { return bg[b] - bg[a]; });
    if (bgK.length) S.push({ t: 'table', cols: [{ h: 'Bangsa murid', w: 3, a: 'c' }, { h: 'Murid', w: 1.5, a: 'c' }, { h: '%', w: 1.5, a: 'c' }], rows: bgK.map(function (k) { return [k, bg[k], pct(bg[k], nM)]; }) });

    S.push({ t: 'sec', text: '6. Sekolah Sasaran Belum Menyertai (' + belum.length + ')' });
    S.push(belum.length ? { t: 'para', label: 'Senarai', text: belum.map(function (s) { return s.nama; }).sort().join('\n') } : { t: 'note', text: 'Semua sekolah sasaran menyertai.' });

    S.push({ t: 'sec', text: '7. Laporan Pelaksanaan (OPR)' });
    var opr = [['Objektif program', p['Objektif']], ['Rumusan dan impak', p['Rumusan']], ['Cadangan penambahbaikan', p['Cadangan']]];
    var kosong = opr.filter(function (x) { return !String(x[1] || '').trim(); }).map(function (x) { return x[0]; });
    opr.forEach(function (x) { if (String(x[1] || '').trim()) S.push({ t: 'para', label: x[0], text: x[1] }); });
    if (kosong.length) {
      S.push({ t: 'blank', items: kosong });
      S.push({ t: 'note', text: 'Ruang kosong belum diisi dalam sistem. Pengelola boleh mengisinya melalui menu ⋯ > OPR & lampiran pada senarai program.' });
    }
    S.push({ t: 'sec', text: '8. Eviden & Lampiran' });
    if (lamp && lamp.data && lamp.data.length) {
      var JL = { HEBAHAN: 'Hebahan', KEPUTUSAN: 'Keputusan rasmi', GAMBAR: 'Gambar aktiviti', OPR: 'OPR', LAIN: 'Lain-lain' };
      S.push({ t: 'table', cols: [{ h: 'Bil', w: .7, a: 'c' }, { h: 'Jenis', w: 2, a: 'c' }, { h: 'Nama fail / catatan', w: 6 }, { h: 'Dimuat naik oleh', w: 2.6 }, { h: 'Tarikh', w: 1.6, a: 'c' }],
        rows: lamp.data.map(function (x, i) { return [i + 1, JL[x.jenis] || x.jenis, x.nama_fail + (x.catatan ? '\n' + x.catatan : ''), x.dimuat_oleh || '—', fmtTarikh(x.dibuat)]; }) });
      if (lamp.gambar && lamp.gambar.length) { S.push({ t: 'sub', text: 'Gambar aktiviti' }); S.push({ t: 'img', items: lamp.gambar }); }
      S.push({ t: 'note', text: 'Fail asal disimpan dalam Sistem UPBM Subis (menu ⋯ > Lampiran pada program ini).' });
    } else {
      S.push({ t: 'note', text: lamp && lamp.ralat ? 'Lampiran tidak dapat dimuatkan: ' + lamp.ralat : 'Tiada lampiran (hebahan, keputusan rasmi, gambar aktiviti, OPR) dimuat naik bagi program ini.' });
    }

    var L = [];
    if (sekKeys.length) {
      L.push({ t: 'sec', text: 'Lampiran: Senarai Nama Mengikut Sekolah' });
      var byNama = function (x, y) { return String(x[1]).localeCompare(String(y[1])); };
      sekKeys.forEach(function (k, i) {
        var o = sek[k], rows = [], seenG = {}, seenM = {};
        o.rows.forEach(function (r) {
          pecahGuru(r).forEach(function (g) { var kg = g.kp || U(g.nama); if (!g.nama || seenG[kg]) return; seenG[kg] = 1; rows.push(['GURU', g.nama, '—']); });
        });
        var gr = rows.sort(byNama), mr = [];
        o.rows.forEach(function (r) { if (!r['Nama Peserta']) return; var kk = pesKey(r); if (seenM[kk]) return; seenM[kk] = 1; mr.push(['MURID', r['Nama Peserta'], r['Kategori Penyertaan'] || '—', r['Jantina Peserta'] || '—']); });
        mr.sort(byNama);
        var all = gr.map(function (x) { return [x[0], x[1], x[2], '—']; }).concat(mr);
        if (!all.length) return;
        L.push({ t: 'sub', text: (i + 1) + '. ' + o.nama + '   (Guru: ' + gr.length + '  |  Murid: ' + mr.length + ')' });
        L.push({ t: 'table', cols: [{ h: 'Bil', w: .7, a: 'c' }, { h: 'Peranan', w: 1.4, a: 'c' }, { h: 'Nama', w: 6 }, { h: 'Kategori', w: 2.4, a: 'c' }, { h: 'Jantina', w: 1.5, a: 'c' }],
          rows: all.map(function (x, j) { return [j + 1, x[0], x[1], x[2], x[3]]; }) });
      });
    }
    var nar = (p['Nama Program'] || 'Program ini') + ' (' + (p['Peringkat'] || '—') + ', ' + (p['Bidang'] || '—') + ') disertai ' + sekKeys.length + ' sekolah, iaitu '
      + hadirSas + ' daripada ' + sasaran.length + ' sekolah sasaran (' + pct(hadirSas, sasaran.length) + '), melibatkan ' + nM + ' murid (' + mL + ' lelaki, ' + mP + ' perempuan) dan '
      + n(gAll) + ' guru. ' + (pc.length ? pc.length + ' kedudukan direkodkan untuk ' + Object.keys(pc.reduce(function (o, r) { o[U(r['Nama Sekolah'])] = 1; return o; }, {})).length + ' sekolah.' : 'Keputusan belum direkodkan.');
    return siapkan(S, { ruj: rujukan('PROG', p['Nama Program'] || id, tahun), naratif: nar, py: py, lampiran: L });
  }

  /* ---- B. LAPORAN BIDANG / UNIT (Sukan, Kokurikulum, sub-bidang) ---- */
  function specBidang(bid, data, tahun, ext) {
    ext = ext || {};
    var f = { aktiviti: '', bidang: bid, peringkat: '', status: '', kategori: '', sasaran: '', jenis: '', bulan: '' };
    var T = G.anTapis({ pg: data.programs || [], py: data.penyertaan || [], pc: data.pencapaian || [] }, f);
    var P = G.anBina(T), kpi = {}; P.kpi.forEach(function (k) { kpi[k[0]] = k[1]; });
    var piv = {}; P.forEach(function (x) { piv[x.id] = x; });
    var pcT = T.pc.filter(function (r) { return r['Tempat'] && U(r['Kategori']) !== 'KESELURUHAN'; });
    var nTinggi = pcT.filter(function (r) { return PER_TINGGI[U(r['Peringkat'])]; }).length;
    var label = bid === 'KOKURIKULUM' ? 'KOKURIKULUM (PBB, BAHASA, SENI, STEM)' : bid;
    var S = [{ t: 'title', title: 'LAPORAN BIDANG: ' + label, sub: ['UPBM Subis — PPD Subis', 'Tahun: ' + tahun + '   |   Teras + aktiviti luar'] }];
    S.push({ t: 'kpi', items: [{ l: 'Program', v: kpi['Program'] }, { l: 'Liputan sekolah', v: kpi['Liputan sekolah'] }, { l: 'Murid unik', v: kpi['Murid unik'] }, { l: 'Guru unik', v: kpi['Guru unik'] }, { l: 'Tempat dimenangi', v: kpi['Tempat dimenangi'] }, { l: 'Bahagian ke atas', v: nTinggi }] });
    var n = 0, tab = function (x, judul) {
      if (!x) return;
      S.push({ t: 'sec', text: (++n) + '. ' + (judul || x.tajuk) });
      if (x.nota) S.push({ t: 'note', text: x.nota });
      S.push({ t: 'table', cols: x.cols.map(function (c, i) { return { h: c, w: i ? 1.3 : 4, a: i ? 'c' : 'l' }; }), rows: x.rows.length ? x.rows : [x.cols.map(function (_, i) { return i ? '' : 'Tiada data'; })] });
    };
    S.push({ t: 'sec', text: (++n) + '. Petunjuk Utama' });
    S.push({ t: 'table', cols: [{ h: 'Petunjuk', w: 5 }, { h: 'Nilai', w: 2, a: 'c' }], rows: P.kpi.concat([['Kedudukan di peringkat Bahagian ke atas', nTinggi]]) });
    tab(piv.perincian, 'Program: Sekolah, Guru & Murid');
    tab(piv.peringkat);
    if (bid === 'KOKURIKULUM') tab(piv.bidang);
    tab(piv.bulan);

    // Laluan pencapaian: peringkat -> kedudukan, murid menang, sekolah
    var lp = {};
    pcT.forEach(function (r) {
      var k = U(r['Peringkat']) || '—', o = lp[k] || (lp[k] = { u: 0, m: {}, s: {}, t1: 0 });
      o.u++; o.s[U(r['Nama Sekolah'])] = 1; if (tempatRank(r['Tempat']) === 1) o.t1++;
      baris(r['Nama Peserta']).split('\n').forEach(function (x) { if (x) o.m[U(x) + '|' + U(r['Nama Sekolah'])] = 1; });
    });
    S.push({ t: 'sec', text: (++n) + '. Laluan Pencapaian Mengikut Peringkat' });
    var lpK = Object.keys(lp).sort(function (a, b) { return perIdx(a) - perIdx(b); });
    S.push({ t: 'table', cols: [{ h: 'Peringkat', w: 3, a: 'c' }, { h: 'Kedudukan direkod', w: 1.8, a: 'c' }, { h: 'Tempat pertama', w: 1.6, a: 'c' }, { h: 'Murid pemenang', w: 1.8, a: 'c' }, { h: 'Sekolah', w: 1.4, a: 'c' }],
      rows: lpK.length ? lpK.map(function (k) { var o = lp[k]; return [k, o.u, o.t1, Object.keys(o.m).length, Object.keys(o.s).length]; }) : [['Tiada data', '', '', '', '']] });
    var tinggi = pcT.filter(function (r) { return PER_TINGGI[U(r['Peringkat'])]; }).sort(function (a, b) { return perIdx(b['Peringkat']) - perIdx(a['Peringkat']) || tempatRank(a['Tempat']) - tempatRank(b['Tempat']); });
    if (tinggi.length) {
      S.push({ t: 'sub', text: 'Pencapaian peringkat Bahagian ke atas (' + tinggi.length + ')' });
      S.push({ t: 'table', cols: [{ h: 'Program', w: 4 }, { h: 'Peringkat', w: 1.6, a: 'c' }, { h: 'Kategori', w: 2, a: 'c' }, { h: 'Tempat', w: 1.7, a: 'c' }, { h: 'Sekolah', w: 3 }, { h: 'Peserta', w: 3 }],
        rows: tinggi.map(function (r) { return [r['Nama Program'] || '—', r['Peringkat'] || '—', r['Kategori'] || '—', r['Tempat'], r['Nama Sekolah'] || '—', baris(r['Nama Peserta']) || '—']; }) });
    }

    // Jadual liga sekolah dalam bidang ini (SR & SM berasingan)
    var entB = G.rkKiraSemua('SEMUA', T.pc, T.py, T.pg);
    ['SR', 'SM'].forEach(function (j) {
      var rows = G.rkSusun(entB.sek, 'semua', j).filter(function (e) { return e.nProg > 0 || e.hasPenc; });
      S.push({ t: 'sec', text: (++n) + '. Jadual Liga Sekolah ' + (j === 'SR' ? 'Rendah' : 'Menengah') + ' (' + rows.length + ')' });
      S.push(rows.length ? { t: 'table', cols: [{ h: 'Kedudukan', w: 1.2, a: 'c' }, { h: 'Sekolah', w: 6 }, { h: 'Program', w: 1.2, a: 'c' }, { h: 'Kedudukan menang', w: 1.6, a: 'c' }, { h: 'Tempat 1', w: 1.2, a: 'c' }, { h: 'Skor', w: 1.1, a: 'c' }],
        rows: rows.map(function (e) { return [e.kedudukan, e.nama, e.nProg, e.nPenc, e.t1, e.skor]; }) } : { t: 'note', text: 'Tiada sekolah ' + j + ' menyertai bidang ini.' });
    });
    tab(piv.liputan); tab(piv.matriks); tab(piv.jantina); tab(piv.tindakan); tab(piv.belum);

    var nar = 'Bidang ' + label + ' pada tahun ' + tahun + ': ' + kpi['Program'] + ' program disertai ' + kpi['Sekolah menyertai'] + ' sekolah (liputan ' + kpi['Liputan sekolah'] + '), melibatkan '
      + kpi['Murid unik'] + ' murid dan ' + kpi['Guru unik'] + ' guru. Sebanyak ' + kpi['Tempat dimenangi'] + ' kedudukan direkodkan (' + kpi['Tempat pertama'] + ' tempat pertama), '
      + nTinggi + ' daripadanya di peringkat Bahagian ke atas. Kadar kemenjadian ' + kpi['Kadar kemenjadian*'] + '.'
      + (piv.belum && piv.belum.rows.length ? ' ' + piv.belum.rows.length + ' sekolah belum menyertai bidang ini.' : '');
    var skopS = bid === 'SUKAN' ? 'SUKAN' : (bid === 'KOKURIKULUM' || (G.KOKU_BIDANG || []).indexOf(bid) > -1 ? 'KOKURIKULUM' : '');
    var bs = blokSasaran(kpiAktual(kpi, nTinggi, T.py, ext.enr), skopS ? (ext.sas || {})[skopS] : null, skopS ? 'sasaran ' + skopS : 'tiada sasaran khusus bidang ini');
    Array.prototype.splice.apply(S, [S.findIndex(function (b) { return b.t === 'kpi'; }) + 1, 0].concat(bs.blok));
    if (bs.teks) nar += ' ' + bs.teks;
    S.push({ t: 'note', text: 'Kadar kemenjadian = peratus program yang ada sekurang-kurangnya satu pencapaian. Program DRAFT tidak dikira. Skor liga dikira dalam bidang ini sahaja.' });
    return siapkan(S, { ruj: rujukan('BID', bid, tahun), naratif: nar, py: T.py });
  }

  /* ---- D. LAPORAN DAERAH PPD (Eksekutif) ---- */
  function specDaerah(data, tahun, ent, ag, ext) {
    ext = ext || {};
    var bln = Number(ext.bulan) || 0;   // 0 = setahun; 1-12 = laporan bulanan (program bertarikh dalam bulan itu)
    var D = { pg: data.programs || [], py: data.penyertaan || [], pc: data.pencapaian || [] };
    var F = { aktiviti: 'TERAS', bidang: '', peringkat: '', status: '', kategori: '', sasaran: '', jenis: '', bulan: bln ? String(bln) : '' };
    var S = G.anSpec(D, tahun, F);
    S[0].title = bln ? 'LAPORAN BULANAN DAERAH' : 'LAPORAN EKSEKUTIF DAERAH';
    S[0].sub = ['UPBM Subis — PPD Subis', (bln ? 'Bulan: ' + BULAN[bln - 1] + ' ' : 'Tahun: ') + tahun + '   |   Aktiviti teras'];
    var TT = G.anTapis(D, F), P = G.anBina(TT);
    var kpi = {}; P.kpi.forEach(function (k) { kpi[k[0]] = k[1]; });
    var nTinggi = TT.pc.filter(function (r) { return r['Tempat'] && U(r['Kategori']) !== 'KESELURUHAN' && PER_TINGGI[U(r['Peringkat'])]; }).length;
    var belum = (P.filter(function (x) { return x.id === 'belum'; })[0] || { rows: [] }).rows.length;
    S.splice(1, 0, { t: 'kpi', items: [{ l: 'Program', v: kpi['Program'] }, { l: 'Liputan sekolah', v: kpi['Liputan sekolah'] }, { l: 'Murid unik', v: kpi['Murid unik'] }, { l: 'Guru unik', v: kpi['Guru unik'] }, { l: 'Tempat dimenangi', v: kpi['Tempat dimenangi'] }, { l: 'Kemenjadian', v: kpi['Kadar kemenjadian*'] }] });
    var nd = bukanDraf(D.pg), py = D.py.filter(nd), pg = D.pg.filter(function (p) { return U(p['Status']) !== 'DRAFT'; });
    var T = [];
    var bs = blokSasaran(kpiAktual(kpi, nTinggi, TT.py, ext.enr), bln ? null : (ext.sas || {}).DAERAH, bln ? 'sasaran tahunan tidak dibandingkan bagi laporan bulanan' : 'sasaran DAERAH');
    Array.prototype.splice.apply(S, [2, 0].concat(bs.blok));
    // Rekod KPI bulanan (snapshot automatik; tidak berubah selepas direkod)
    if (ext.kb && ext.kb.length) {
      T.push({ t: 'sec', text: 'Rekod KPI Bulanan (kumulatif, direkod automatik)' });
      T.push({ t: 'table', cols: [{ h: 'Bulan', w: 2 }, { h: 'Program', w: 1.1, a: 'c' }, { h: 'Sekolah menyertai', w: 1.6, a: 'c' }, { h: 'Murid unik', w: 1.3, a: 'c' }, { h: 'Penglibatan', w: 1.3, a: 'c' }, { h: 'Tempat', w: 1.1, a: 'c' }, { h: 'Tempat 1', w: 1.1, a: 'c' }, { h: 'Bahagian+', w: 1.2, a: 'c' }],
        rows: ext.kb.map(function (x) { var k = x.kpi || {}; return [BULAN[x.bulan - 1], k.program || 0, (k.sekolah_menyertai || 0) + ' / ' + (k.jumlah_sekolah || 0), k.murid_unik || 0, k.enrolmen ? r1(k.murid_unik * 100 / k.enrolmen) + '%' : '—', k.tempat_dimenangi || 0, k.tempat_pertama || 0, k.peringkat_tinggi || 0]; }) });
      T.push({ t: 'note', text: 'Direkod pada 1 haribulan setiap bulan bagi bulan sebelumnya. Nilai ialah kumulatif dari Januari hingga akhir bulan tersebut (aktiviti teras).' });
    }
    // Jadual liga sekolah
    if (!bln) ['SR', 'SM'].forEach(function (j) {
      var rows = G.rkSusun((ent && ent.sek) || [], 'semua', j);
      T.push({ t: 'sec', text: 'Jadual Liga Sekolah ' + (j === 'SR' ? 'Rendah' : 'Menengah') + ' (' + rows.length + ')' });
      T.push({ t: 'table', cols: [{ h: 'Kedudukan', w: 1.2, a: 'c' }, { h: 'Sekolah', w: 5.5 }, { h: 'Program', w: 1.1, a: 'c' }, { h: 'Kedudukan menang', w: 1.5, a: 'c' }, { h: 'Tempat 1', w: 1.1, a: 'c' }, { h: 'Skor', w: 1, a: 'c' }].concat(ag ? [{ h: 'Anugerah', w: 1.4, a: 'c' }] : []),
        rows: rows.map(function (e) { return [e.kedudukan, e.nama, e.nProg, e.nPenc, e.t1, e.skor].concat(ag ? [pingatSek(ag, e.kod) || '—'] : []); }) });
    });
    if (!bln) T.push({ t: 'note', text: 'Liga ikut enjin ranking Dashboard (teras + aktiviti luar). Sekolah tanpa pencapaian disusun ikut pelibatan.' });
    else T.push({ t: 'note', text: 'Laporan bulanan: jadual liga, anugerah dan prestasi pengelola hanya dalam laporan tahunan.' });
    // Ringkasan anugerah
    var agK = {};
    if (!bln && ag && ag.sekolah) {
      ag.sekolah.forEach(function (s) { var k = PINGAT[U(s.kategori)] || '—'; agK[k] = (agK[k] || 0) + 1; });
      T.push({ t: 'sec', text: 'Ringkasan Anugerah Sekolah' });
      T.push({ t: 'table', cols: [{ h: 'Kategori', w: 3, a: 'c' }, { h: 'Bil. sekolah', w: 2, a: 'c' }], rows: ['Emas', 'Perak', 'Gangsa', 'Saguhati', '—'].map(function (k) { return [k === '—' ? 'Tiada' : k, agK[k] || 0]; }) });
    }
    // Keterangkuman bangsa
    if (bln) py = TT.py;
    var mb = {};
    py.forEach(function (r) { if (r['Nama Peserta']) mb[pesKey(r)] = U(r['Bangsa Peserta']) || 'TIADA DATA'; });
    var bg = cnt(Object.keys(mb).map(function (k) { return { b: mb[k] }; }), function (x) { return x.b; }), nM = Object.keys(mb).length;
    T.push({ t: 'sec', text: 'Keterangkuman: Bangsa Murid' });
    T.push({ t: 'table', cols: [{ h: 'Bangsa', w: 3, a: 'c' }, { h: 'Murid unik', w: 1.6, a: 'c' }, { h: '%', w: 1.2, a: 'c' }],
      rows: Object.keys(bg).sort(function (a, b) { return bg[b] - bg[a]; }).map(function (k) { return [k, bg[k], pct(bg[k], nM)]; }) });
    // Prestasi pengelola program (laporan tahunan sahaja)
    var pgl = {}, pcProg = {};
    if (bln) pg = [];
    D.pc.forEach(function (r) { if (r['Tempat']) pcProg[r['Program ID']] = 1; });
    var pyProg = {};
    py.forEach(function (r) { var o = pyProg[r['Program ID']] || (pyProg[r['Program ID']] = { s: {}, m: {}, lengkap: 0, n: 0 }); o.s[U(r['Nama Sekolah'])] = 1; if (r['Nama Peserta']) { o.m[pesKey(r)] = 1; o.n++; if (kpOf(r) && r['Jantina Peserta'] && r['Bangsa Peserta']) o.lengkap++; } });
    pg.forEach(function (p) {
      var k = (p['Pengelola'] || '—') + (p['Kod Pengelola'] ? ' (' + p['Kod Pengelola'] + ')' : '');
      var o = pgl[k] || (pgl[k] = { prog: 0, sek: 0, m: 0, penc: 0, lengkap: 0, n: 0 }), x = pyProg[p['ID']] || { s: {}, m: {}, lengkap: 0, n: 0 };
      o.prog++; o.sek += Object.keys(x.s).length; o.m += Object.keys(x.m).length; if (pcProg[p['ID']]) o.penc++; o.lengkap += x.lengkap; o.n += x.n;
    });
    if (!bln) T.push({ t: 'sec', text: 'Prestasi Pengelola Program' });
    if (!bln) T.push({ t: 'table', cols: [{ h: 'Pengelola', w: 5 }, { h: 'Program', w: 1.1, a: 'c' }, { h: 'Purata sekolah / program', w: 1.8, a: 'c' }, { h: 'Murid', w: 1.1, a: 'c' }, { h: 'Keputusan direkod', w: 1.6, a: 'c' }, { h: 'Data lengkap', w: 1.4, a: 'c' }],
      rows: Object.keys(pgl).sort(function (a, b) { return pgl[b].prog - pgl[a].prog || a.localeCompare(b); }).map(function (k) { var o = pgl[k]; return [k, o.prog, Math.round(o.sek / o.prog * 10) / 10, o.m, pct(o.penc, o.prog), pct(o.lengkap, o.n)]; }) });
    if (!bln) T.push({ t: 'note', text: 'Pengelola: semua program bukan DRAFT (teras + luar). Keputusan direkod = % program yang ada sekurang-kurangnya satu tempat. Murid dijumlahkan setiap program.' });

    var nar = (bln ? 'Pada bulan ' + BULAN[bln - 1] + ' ' : 'Pada tahun ') + tahun + ', daerah melaksanakan ' + kpi['Program'] + ' program teras yang disertai ' + kpi['Sekolah menyertai'] + ' sekolah (liputan ' + kpi['Liputan sekolah'] + '), melibatkan '
      + kpi['Murid unik'] + ' murid dan ' + kpi['Guru unik'] + ' guru. Sebanyak ' + kpi['Tempat dimenangi'] + ' kedudukan dimenangi termasuk ' + kpi['Tempat pertama'] + ' tempat pertama; '
      + kpi['Kadar kemenjadian*'] + ' program menghasilkan sekurang-kurangnya satu pencapaian.' + (belum ? ' ' + belum + ' sekolah belum menyertai mana-mana program teras' + (bln ? ' pada bulan ini.' : '.') : ' Semua sekolah telah menyertai.')
      + (!bln && ag && ag.sekolah ? ' Anugerah: ' + (agK['Emas'] || 0) + ' Emas, ' + (agK['Perak'] || 0) + ' Perak, ' + (agK['Gangsa'] || 0) + ' Gangsa.' : '')
      + (bs.teks ? ' ' + bs.teks : '');
    return siapkan(S, { ruj: rujukan('PPD', bln ? 'BULAN_' + bln : 'DAERAH', tahun), naratif: nar, tambah: T, py: bln ? TT.py : py });
  }

  /* ═════════════ FASA 2/3: sasaran KPI, enrolmen, lampiran, kod QR ═════════════ */
  var KPI_DEF = [['liputan_sekolah', 'Liputan sekolah', '%'], ['murid_unik', 'Murid unik terlibat', ''], ['penglibatan_murid', 'Penglibatan murid (% enrolmen)', '%'],
    ['kemenjadian', 'Kadar kemenjadian', '%'], ['tempat_pertama', 'Tempat pertama', ''], ['peringkat_tinggi', 'Kedudukan peringkat Bahagian ke atas', ''], ['kelengkapan_data', 'Kelengkapan data murid', '%']];
  var SKOP_SASARAN = ['DAERAH', 'SUKAN', 'KOKURIKULUM'];
  function num(v) { var n = parseFloat(String(v == null ? '' : v).replace(/[^\d.\-]/g, '')); return isFinite(n) ? n : null; }
  function r1(x) { return Math.round(x * 10) / 10; }
  async function sasaranFor(th) {
    LS.sas = LS.sas || {};
    if (LS.sas[th]) return LS.sas[th];
    var o = {};
    try { var r = await G._supaDispatch('getSasaranGS', { tahun: th }); (r.data || []).forEach(function (x) { (o[U(x.skop)] = o[U(x.skop)] || {})[x.kpi] = Number(x.nilai); }); }
    catch (e) { /* jadual belum wujud / luar talian: laporan tanpa sasaran */ }
    return (LS.sas[th] = o);
  }
  async function enrolmenFor() {
    if (LS.enr) return LS.enr;
    var m = {};
    try {
      var r = await G._supaDispatch('getSekolahListGS', {});
      (r.data || []).forEach(function (x) { if (x.enrolmenL != null || x.enrolmenP != null) m[U(x.kod)] = { l: x.enrolmenL || 0, p: x.enrolmenP || 0, t: x.enrolmenTahun }; });
    } catch (e) { }
    return (LS.enr = m);
  }
  function enrolmenSek(enr, kod) { var e = (enr || {})[U(kod)]; return e ? e.l + e.p : 0; }
  // Penglibatan murid = murid unik (sekolah yang ada enrolmen) / jumlah enrolmen sekolah tersebut
  function penglibatan(py, enr, kodSet) {
    var tot = 0, ada = 0, dari = 0, m = {};
    sekolahDaerah().forEach(function (s) { if (kodSet && !kodSet[U(s.kod)]) return; dari++; var n = enrolmenSek(enr, s.kod); if (n) { tot += n; ada++; } });
    (py || []).forEach(function (r) { if (r['Nama Peserta'] && enrolmenSek(enr, r['Kod Sekolah']) && (!kodSet || kodSet[U(r['Kod Sekolah'])])) m[pesKey(r)] = 1; });
    var n = Object.keys(m).length;
    return { pct: tot ? n * 100 / tot : null, murid: n, enrolmen: tot, ada: ada, dari: dari };
  }
  function kpiAktual(kpi, nTinggi, py, enr) {
    var q = kualitiData(py).rows[4], pg = penglibatan(py, enr);
    return {
      liputan_sekolah: num(kpi['Liputan sekolah']), murid_unik: num(kpi['Murid unik']), penglibatan_murid: pg.pct,
      kemenjadian: num(kpi['Kadar kemenjadian*']), tempat_pertama: num(kpi['Tempat pertama']), peringkat_tinggi: nTinggi,
      kelengkapan_data: q[2] ? q[1] * 100 / q[2] : null, _pg: pg
    };
  }
  function blokSasaran(akt, sas, label) {
    sas = sas || {};
    var B = [{ t: 'sec', text: 'Pencapaian KPI Berbanding Sasaran' + (label ? ' (' + label + ')' : '') }];
    var rows = KPI_DEF.filter(function (d) { return akt[d[0]] != null || sas[d[0]] != null; }).map(function (d) {
      var a = akt[d[0]], t = sas[d[0]], f = function (x) { return x == null ? '—' : r1(x) + d[2]; };
      var st = (t == null || a == null) ? '—' : (a >= t ? 'CAPAI' : 'BELUM CAPAI (' + r1(a - t) + (d[2] === '%' ? ' mata %' : '') + ')');
      return [d[1], f(t), f(a), st];
    });
    B.push({ t: 'table', cols: [{ h: 'KPI', w: 4.5 }, { h: 'Sasaran', w: 1.4, a: 'c' }, { h: 'Pencapaian', w: 1.5, a: 'c' }, { h: 'Status', w: 2.4, a: 'c' }], rows: rows });
    if (!Object.keys(sas).length) B.push({ t: 'note', text: 'Sasaran KPI bagi tahun ini belum ditetapkan. Admin boleh menetapkannya dalam tab Tetapan Penjana Laporan.' });
    if (akt._pg && akt._pg.dari && akt._pg.ada < akt._pg.dari) B.push({ t: 'note', text: 'Penglibatan murid dikira atas ' + akt._pg.ada + ' daripada ' + akt._pg.dari + ' sekolah yang enrolmennya telah diisi (' + akt._pg.murid + ' murid / ' + akt._pg.enrolmen + ' enrolmen).' });
    var ditetap = rows.filter(function (r) { return r[1] !== '—'; }).length, capai = rows.filter(function (r) { return r[3] === 'CAPAI'; }).length;
    return { blok: B, capai: capai, ditetap: ditetap, teks: ditetap ? capai + ' daripada ' + ditetap + ' KPI bersasar dicapai.' : '' };
  }

  /* ---- lampiran program untuk laporan: senarai + gambar (ditukar ke JPEG data URL untuk PDF) ---- */
  function gambarData(url, maxW) {
    return new Promise(function (ok) {
      var im = new Image(); im.crossOrigin = 'anonymous';
      var to = setTimeout(function () { ok(null); }, 15000);
      im.onload = function () {
        clearTimeout(to);
        try {
          var s = Math.min(1, (maxW || 900) / Math.max(im.width, im.height)), cv = document.createElement('canvas');
          cv.width = Math.max(1, Math.round(im.width * s)); cv.height = Math.max(1, Math.round(im.height * s));
          var cx = cv.getContext('2d'); cx.fillStyle = '#fff'; cx.fillRect(0, 0, cv.width, cv.height); cx.drawImage(im, 0, 0, cv.width, cv.height);
          ok({ data: cv.toDataURL('image/jpeg', 0.8), w: cv.width, h: cv.height });
        } catch (e) { ok(null); }
      };
      im.onerror = function () { clearTimeout(to); ok(null); };
      im.src = url;
    });
  }
  async function lampiranLaporan(pid) {
    if (typeof G.lampiranSenarai !== 'function') return null;
    try {
      var c = await G.lampiranSenarai(pid), gam = [];
      var g = c.data.filter(function (x) { return x.jenis === 'GAMBAR' && x.url; }).slice(0, 9);
      for (var i = 0; i < g.length; i++) { var d = await gambarData(g[i].url, 900); if (d) { d.cap = g[i].catatan || g[i].nama_fail; gam.push(d); } }
      return { data: c.data, gambar: gam };
    } catch (e) { return { ralat: e.message, data: [], gambar: [] }; }
  }

  /* ---- Fasa 3: daftar laporan + kod QR semakan keaslian ---- */
  function muatQR() {
    if (G.qrcode || LS.qrMuat) return LS.qrMuat || Promise.resolve();
    LS.qrMuat = new Promise(function (ok) {
      var sc = document.createElement('script');
      sc.src = 'https://cdnjs.cloudflare.com/ajax/libs/qrcode-generator/1.4.4/qrcode.min.js';
      sc.onload = function () { ok(); }; sc.onerror = function () { ok(); };
      document.head.appendChild(sc);
    });
    return LS.qrMuat;
  }
  async function sha256(t) {
    try { var b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t)); return Array.prototype.map.call(new Uint8Array(b), function (x) { return ('0' + x.toString(16)).slice(-2); }).join(''); }
    catch (e) { return ''; }
  }
  // Daftar laporan (sekali) dan tambah blok QR di hujung. Gagal daftar -> laporan tetap dijana tanpa QR.
  async function sahkanSpec(spec, senyap) {
    if (!spec || !spec._ruj || spec._qr) return spec;
    await muatQR();
    var t = spec[0] || {}, ruj = spec._ruj, ps = ruj.split('/');
    var hash = await sha256(JSON.stringify(spec.filter(function (b) { return b.t !== 'img'; })));
    var kpi = (spec.filter(function (b) { return b.t === 'kpi'; })[0] || {}).items || null;
    var lead = (spec.filter(function (b) { return b.t === 'lead'; })[0] || {}).text || null;
    try {
      await G._supaDispatch('daftarLaporanGS', { ruj: ruj, jenis: ps[1], tajuk: String(t.title || '') + (t.sub && t.sub[0] ? ' — ' + t.sub[0] : ''), tahun: parseInt(ps[3], 10) || null, hash: hash, ringkasan: { kpi: kpi, naratif: lead } });
    } catch (e) {
      spec._qr = 'gagal';
      if (!senyap && !LS.qrAmaran) { LS.qrAmaran = 1; msg('Laporan dijana tanpa kod QR semakan (' + (e && e.message ? e.message : e) + ').', 'er'); }
      return spec;
    }
    var url = location.origin + location.pathname + '?semak=' + encodeURIComponent(ruj);
    spec.push({ t: 'qr', ruj: ruj, url: url, hash: hash });
    spec._qr = true;
    return spec;
  }

  /* ---- Tab TETAPAN (admin): sasaran KPI, enrolmen sekolah, rekod KPI bulanan ---- */
  var BULAN = ['Januari', 'Februari', 'Mac', 'April', 'Mei', 'Jun', 'Julai', 'Ogos', 'September', 'Oktober', 'November', 'Disember'];
  async function lsTetapan() {
    var body = $('ls-body'), th = Number(($('ls-thn') || {}).value) || new Date().getFullYear();
    body.innerHTML = '<div class="ld"><div class="sp"></div>Memuatkan tetapan...</div>';
    LS.sas = {}; LS.enr = null;
    var sas = await sasaranFor(th), sek = [], kb = [];
    try { var r = await G._supaDispatch('getSekolahListGS', {}); sek = (r.data || []); } catch (e) { sek = (G._SEKOLAH_STATIK || []).slice(); }
    try { var k = await G._supaDispatch('getKpiBulananGS', { tahun: th }); kb = k.data || []; } catch (e) { }
    var dm = {}; sek.forEach(function (x) { dm[U(x.kod)] = x; });
    var inp = function (id, v, w) { return '<input type="number" min="0" step="any" id="' + id + '" value="' + (v == null ? '' : v) + '" style="width:' + (w || '72px') + ';text-align:center;">'; };
    var h = '<div style="font-size:.75rem;line-height:1.5;">'
      + '<div style="font-weight:900;color:var(--red);margin-bottom:.3rem;">1. SASARAN KPI TAHUN ' + th + '</div>'
      + '<div class="rk-nota" style="margin-bottom:.3rem;">Kosongkan sel untuk tiada sasaran. Peratus dalam nilai 0–100. Sasaran DAERAH digunakan oleh Laporan Daerah dan Sekolah; SUKAN / KOKURIKULUM oleh Laporan Bidang.</div>'
      + '<div style="overflow-x:auto;"><table class="ag-tbl"><thead><tr><th>KPI</th>' + SKOP_SASARAN.map(function (k) { return '<th class="c">' + k + '</th>'; }).join('') + '</tr></thead><tbody>'
      + KPI_DEF.map(function (d) { return '<tr><td>' + E(d[1]) + (d[2] ? ' (' + d[2] + ')' : '') + '</td>' + SKOP_SASARAN.map(function (k) { return '<td class="c">' + inp('sas-' + k + '-' + d[0], (sas[k] || {})[d[0]]) + '</td>'; }).join('') + '</tr>'; }).join('')
      + '</tbody></table></div><button class="btn bp bsm" style="margin-top:.4rem;" onclick="lsSimpanSasaran()">💾 SIMPAN SASARAN</button>'
      + '<div style="font-weight:900;color:var(--red);margin:1rem 0 .3rem;">2. ENROLMEN MURID SETIAP SEKOLAH</div>'
      + '<div class="rk-nota" style="margin-bottom:.3rem;">Digunakan untuk peratus penglibatan murid. Boleh tampal terus daripada Excel (lajur: KOD, LELAKI, PEREMPUAN) ke kotak di bawah.</div>'
      + '<textarea id="enr-tampal" rows="2" style="width:100%;font-size:.72rem;" placeholder="YBA4401&#9;120&#9;115"></textarea><button class="btn bs bsm" onclick="lsTampalEnrolmen()">⇩ ISI DARIPADA TAMPALAN</button>'
      + '<div style="overflow-x:auto;max-height:340px;margin-top:.4rem;"><table class="ag-tbl"><thead><tr><th>Kod</th><th>Sekolah</th><th class="c">Lelaki</th><th class="c">Perempuan</th></tr></thead><tbody>'
      + sekolahDaerah().slice().sort(function (a, b) { return String(a.nama).localeCompare(b.nama); }).map(function (x) {
        var d = dm[U(x.kod)] || {};
        return '<tr><td>' + E(x.kod) + '</td><td>' + E(x.nama) + '</td><td class="c">' + inp('enr-l-' + x.kod, d.enrolmenL) + '</td><td class="c">' + inp('enr-p-' + x.kod, d.enrolmenP) + '</td></tr>';
      }).join('') + '</tbody></table></div><button class="btn bp bsm" style="margin-top:.4rem;" onclick="lsSimpanEnrolmen()">💾 SIMPAN ENROLMEN</button>'
      + '<div style="font-weight:900;color:var(--red);margin:1rem 0 .3rem;">3. REKOD KPI BULANAN (AUTOMATIK)</div>'
      + '<div class="rk-nota" style="margin-bottom:.3rem;">Sistem merekod KPI kumulatif daerah secara automatik pada 1 haribulan setiap bulan (untuk bulan sebelumnya). Rekod ini tidak berubah walaupun data dikemas kini kemudian, jadi sesuai sebagai eviden. Rekod manual boleh dibuat di sini.</div>'
      + '<select id="kb-bln" class="dash-filter-sel">' + BULAN.map(function (b, i) { return '<option value="' + (i + 1) + '"' + (i === new Date().getMonth() ? ' selected' : '') + '>' + b + '</option>'; }).join('') + '</select> '
      + '<button class="btn bs bsm" onclick="lsRekodKpi()">⏺ REKOD SEKARANG</button>'
      + '<div style="margin-top:.4rem;">' + (kb.length ? '<table class="ag-tbl"><thead><tr><th>Bulan</th><th class="c">Program</th><th class="c">Sekolah</th><th class="c">Murid unik</th><th class="c">Tempat</th><th>Direkod</th></tr></thead><tbody>'
        + kb.map(function (x) { var k = x.kpi || {}; return '<tr><td>' + BULAN[x.bulan - 1] + '</td><td class="c">' + (k.program || 0) + '</td><td class="c">' + (k.sekolah_menyertai || 0) + ' / ' + (k.jumlah_sekolah || 0) + '</td><td class="c">' + (k.murid_unik || 0) + '</td><td class="c">' + (k.tempat_dimenangi || 0) + '</td><td>' + E(fmtTarikh(x.direkod)) + '</td></tr>'; }).join('')
        + '</tbody></table>' : '<span class="rk-nota">Belum ada rekod bagi ' + th + '.</span>') + '</div></div>';
    body.innerHTML = h;
  }
  async function lsSimpanSasaran() {
    var th = Number(($('ls-thn') || {}).value) || new Date().getFullYear(), sen = [];
    SKOP_SASARAN.forEach(function (k) { KPI_DEF.forEach(function (d) { var el = $('sas-' + k + '-' + d[0]); if (el) sen.push({ skop: k, kpi: d[0], nilai: el.value === '' ? null : Number(el.value) }); }); });
    try { await G._supaDispatch('simpanSasaranGS', { tahun: th, senarai: sen }); LS.sas = {}; msg('Sasaran KPI ' + th + ' disimpan.', 'ok'); }
    catch (e) { msg('Gagal menyimpan sasaran: ' + e.message, 'er'); }
  }
  function lsTampalEnrolmen() {
    var n = 0;
    String(($('enr-tampal') || {}).value || '').split(/\r?\n/).forEach(function (ln) {
      var c = ln.split(/\t|,|;/).map(function (x) { return x.trim(); });
      if (c.length < 3) return;
      var l = $('enr-l-' + U(c[0])), p = $('enr-p-' + U(c[0]));
      if (l && p) { l.value = num(c[1]) == null ? '' : num(c[1]); p.value = num(c[2]) == null ? '' : num(c[2]); n++; }
    });
    msg(n + ' sekolah diisi daripada tampalan. Tekan SIMPAN ENROLMEN.', n ? 'ok' : 'er');
  }
  async function lsSimpanEnrolmen() {
    var th = Number(($('ls-thn') || {}).value) || new Date().getFullYear(), sen = [];
    sekolahDaerah().forEach(function (x) { var l = $('enr-l-' + x.kod), p = $('enr-p-' + x.kod); if (l && p) sen.push({ kod: x.kod, l: l.value, p: p.value }); });
    try { var r = await G._supaDispatch('simpanEnrolmenGS', { tahun: th, senarai: sen }); LS.enr = null; msg('Enrolmen ' + (r.n || 0) + ' sekolah disimpan.', 'ok'); }
    catch (e) { msg('Gagal menyimpan enrolmen: ' + e.message, 'er'); }
  }
  async function lsRekodKpi() {
    var th = Number(($('ls-thn') || {}).value) || new Date().getFullYear(), b = Number(($('kb-bln') || {}).value) || 1;
    try { await G._supaDispatch('rekodKpiBulananGS', { tahun: th, bulan: b }); msg('KPI ' + BULAN[b - 1] + ' ' + th + ' direkod.', 'ok'); lsTetapan(); }
    catch (e) { msg('Gagal merekod: ' + e.message, 'er'); }
  }

  /* ---- Eksport Excel generik: sheet "Laporan" (semua blok) + satu sheet bagi setiap jadual bertajuk ---- */
  function specKeExcel(spec, fileName) {
    var X = G.XLSX; if (!X) { msg('Pustaka Excel tidak dimuatkan. Sila muat semula halaman.', 'er'); return; }
    var wb = X.utils.book_new(), all = [], sheets = [], tajuk = '', used = {};
    spec.forEach(function (b) {
      if (b.t === 'title') { all.push([b.title]); b.sub.forEach(function (s) { all.push([s]); }); all.push([]); }
      else if (b.t === 'sec' || b.t === 'sub' || b.t === 'sub2') { all.push([]); all.push([b.text]); if (b.t === 'sec') tajuk = b.text; else tajuk = tajuk || b.text; }
      else if (b.t === 'lead') { all.push([b.label]); all.push([b.text]); all.push([]); }
      else if (b.t === 'kpi') { all.push(b.items.map(function (k) { return k.l; })); all.push(b.items.map(function (k) { return k.v; })); }
      else if (b.t === 'para') { all.push([b.label]); String(b.text).split('\n').forEach(function (l) { all.push([l]); }); }
      else if (b.t === 'note') { all.push([b.text]); }
      else if (b.t === 'qr') { all.push([]); all.push(['Semakan keaslian', b.url]); all.push(['No. rujukan', b.ruj]); }
      else if (b.t === 'img') { all.push(['(' + b.items.length + ' gambar aktiviti — lihat PDF)']); }
      else if (b.t === 'table') {
        var aoa = [b.cols.map(function (c) { return c.h; })].concat(b.rows.map(function (r) { return r.map(function (v) { return typeof v === 'string' ? v.replace(/\n/g, '; ') : v; }); }));
        all = all.concat(aoa);
        if (tajuk && sheets.length < 25) {
          var nm = String(tajuk).replace(/^\d+\.\s*/, '').replace(/[\\\/\?\*\[\]:]/g, '').slice(0, 28) || 'Jadual', k = nm, i = 2;
          while (used[k]) k = nm.slice(0, 26) + ' ' + (i++);
          used[k] = 1; sheets.push([k, aoa]); tajuk = '';
        }
      }
    });
    X.utils.book_append_sheet(wb, X.utils.aoa_to_sheet(all), 'Laporan');
    sheets.forEach(function (s) { if (s[0] !== 'Laporan') X.utils.book_append_sheet(wb, X.utils.aoa_to_sheet(s[1]), s[0]); });
    X.writeFile(wb, fileName);
  }
  async function lsExcel() {
    if (!LS.spec) { msg('Sila jana laporan dahulu.', 'er'); return; }
    await sahkanLS();
    try { specKeExcel(LS.spec, String(LS.fileName || 'LAPORAN.pdf').replace(/\.pdf$/i, '') + '.xlsx'); msg('Excel dimuat turun.', 'ok'); }
    catch (e) { console.warn('lsExcel gagal:', e); msg('Gagal menjana Excel: ' + (e && e.message ? e.message : e), 'er'); }
  }

  /* ───────────── ANTARAMUKA (modal) ───────────── */
  function $(id) { return document.getElementById(id); }
  function msg(t, ty) { if (typeof G.toast === 'function') G.toast(t, ty || 'in'); }

  function ensureModal() {
    if ($('mo-lapsek')) return;
    var el = document.createElement('div');
    el.className = 'mo'; el.id = 'mo-lapsek';
    el.innerHTML =
      '<div class="md md-l">'
      + '<div class="mh">📄 PENJANA LAPORAN</div>'
      + '<div class="rk-grp" role="tablist" aria-label="Jenis laporan" style="margin-bottom:.6rem;">'
      + '<button type="button" role="tab" class="rk-chip on" id="ls-tab-sek" onclick="lsTab(\'sek\')">🏫 Sekolah</button>'
      + '<button type="button" role="tab" class="rk-chip" id="ls-tab-guru" onclick="lsTab(\'guru\')">👩‍🏫 Guru</button>'
      + '<button type="button" role="tab" class="rk-chip" id="ls-tab-pes" onclick="lsTab(\'pes\')">🎓 Murid</button>'
      + '<button type="button" role="tab" class="rk-chip" id="ls-tab-prog" onclick="lsTab(\'prog\')" style="display:none;">📋 Program</button>'
      + '<button type="button" role="tab" class="rk-chip" id="ls-tab-bid" onclick="lsTab(\'bid\')" style="display:none;">🏅 Bidang</button>'
      + '<button type="button" role="tab" class="rk-chip" id="ls-tab-dae" onclick="lsTab(\'dae\')" style="display:none;">📊 Daerah (PPD)</button>'
      + '<button type="button" role="tab" class="rk-chip" id="ls-tab-tet" onclick="lsTab(\'tet\')" style="display:none;">⚙ Tetapan</button></div>'
      + '<div id="ls-ctrl" style="display:flex;flex-wrap:wrap;gap:.6rem;align-items:flex-end;margin-bottom:.7rem;">'
      + '<div id="ls-sek-wrap" style="flex:1;min-width:220px;position:relative;"></div>'
      + '<div id="ls-jenis-wrap"><div style="font-size:.6rem;font-weight:800;color:var(--g5);margin-bottom:2px;">JENIS LAPORAN</div>'
      + '<select id="ls-jenis" class="dash-filter-sel" onchange="lsOnJenis()">'
      + '<option value="tunggal">Laporan Tahun (penyertaan &amp; pencapaian)</option>'
      + '<option value="banding">Perbandingan Sesi</option></select></div>'
      + '<div id="ls-thn-wrap"></div>'
      + '<div><div style="font-size:.6rem;font-weight:800;color:var(--g5);margin-bottom:2px;">ORIENTASI</div>'
      + '<div class="rk-grp" role="radiogroup" aria-label="Orientasi kertas">'
      + '<button type="button" role="radio" aria-checked="true" class="rk-chip on" id="ls-or-P" onclick="lsOrient(\'P\')">▯ Potret</button>'
      + '<button type="button" role="radio" aria-checked="false" class="rk-chip" id="ls-or-L" onclick="lsOrient(\'L\')">▭ Landskap</button></div></div>'
      + '<button class="btn bp" id="ls-btn-jana" onclick="lsJana()">JANA LAPORAN</button>'
      + '</div>'
      + '<div id="ls-body" style="max-height:58vh;overflow-y:auto;-webkit-overflow-scrolling:touch;border:1px solid var(--g2);border-radius:8px;padding:.9rem;background:#fff;">'
      + '<div style="font-size:.75rem;color:var(--g5);">Pilih jenis laporan dan tahun, kemudian tekan <b>JANA LAPORAN</b>.</div></div>'
      + '<div class="mt2 fx gu" style="flex-wrap:wrap;">'
      + '<button class="btn bp" id="ls-btn-pdf" onclick="lsPdf()" disabled>⬇ MUAT TURUN PDF</button>'
      + '<button class="btn bg" id="ls-btn-xls" onclick="lsExcel()" disabled>⬇ EXCEL</button>'
      + '<button class="btn bg" id="ls-btn-cetak" onclick="lsCetak()" disabled>🖨 CETAK</button>'
      + '<button class="btn bs" onclick="closeMo(\'mo-lapsek\')">TUTUP</button>'
      + '</div></div>';
    document.body.appendChild(el);
  }

  async function ladSenaraiTahun() {
    var list = [];
    try { var r = await G._supaDispatch('getTahunListGS', {}); list = (r && r.list) || []; } catch (e) { /* abaikan */ }
    var cur = new Date().getFullYear();
    if (list.indexOf(cur) < 0) list.unshift(cur);
    list = list.map(Number).filter(function (y) { return y > 0; }).sort(function (a, b) { return b - a; });
    LS.years = list;
  }

  function lsOnJenis() {
    var j = $('ls-jenis').value, w = $('ls-thn-wrap');
    LS.mode = j;
    if (j === 'tunggal') {
      var sel = Number(G._selTahun) || new Date().getFullYear();
      w.innerHTML = '<div style="font-size:.6rem;font-weight:800;color:var(--g5);margin-bottom:2px;">TAHUN</div>'
        + '<select id="ls-thn" class="dash-filter-sel" onchange="lsMuatEnt()">' + LS.years.map(function (y) { return '<option value="' + y + '"' + (y === sel ? ' selected' : '') + '>' + y + '</option>'; }).join('') + '</select>';
    } else {
      w.innerHTML = '<div style="font-size:.6rem;font-weight:800;color:var(--g5);margin-bottom:2px;">SESI (pilih 2 atau lebih)</div>'
        + '<div style="display:flex;gap:.7rem;flex-wrap:wrap;font-size:.75rem;">'
        + LS.years.map(function (y, i) { return '<label style="display:flex;gap:.25rem;align-items:center;"><input type="checkbox" class="ls-chk" value="' + y + '"' + (i < 2 ? ' checked' : '') + '>' + y + '</label>'; }).join('')
        + '</div>';
    }
  }

  async function openLaporanSekolah() {
    ensureModal();
    muatQR();
    var s = G._sesi || {};
    var admin = s.role === 'admin';   // admin boleh pilih mana-mana sekolah (walaupun akaunnya dikaitkan dgn satu sekolah)
    var wrap = $('ls-sek-wrap');
    if (admin) {
      try {
        var r = await G._supaDispatch('getSekolahListGS', {});
        LS.sekList = (r && r.data) || [];
        // RLS boleh memulangkan senarai KOSONG tanpa ralat — guna senarai statik app sebagai ganti
        if (!LS.sekList.length && G._SEKOLAH_STATIK && G._SEKOLAH_STATIK.length) LS.sekList = G._SEKOLAH_STATIK.slice();
        if (!LS.sekList.length) msg('Senarai sekolah kosong — semak akses jadual sekolah di pangkalan data.', 'er');
      } catch (e) { LS.sekList = (G._SEKOLAH_STATIK || []).slice(); }
    }
    await ladSenaraiTahun();
    $('ls-jenis').value = 'tunggal';
    lsOnJenis();
    LS.batch = null; LS.spec = null; LS.tab = 'sek'; LS.pick = null;
    lsTab('sek');
    $('ls-btn-pdf').disabled = true; $('ls-btn-cetak').disabled = true; $('ls-btn-xls').disabled = true;
    $('ls-btn-pdf').textContent = '⬇ MUAT TURUN PDF';
    $('ls-body').innerHTML = '<div style="font-size:.75rem;color:var(--g5);">Pilih jenis laporan dan tahun, kemudian tekan <b>JANA LAPORAN</b>.</div>';
    G.openMo('mo-lapsek');
  }

  async function ambilData(y) {
    if (LS.cache[y]) return LS.cache[y];
    var d = await G._supaDispatch('getAllDataGS', { tahun: y });
    LS.cache[y] = d;
    return d;
  }

  async function lsJana() {
    if (LS.tab && LS.tab !== 'sek') return lsJanaEnt();
    var s = G._sesi || {}, kod, nama, semua = false;
    if (s.role === 'admin') {
      kod = ($('ls-sek') || {}).value || '';
      if (!kod) { msg('Sila pilih sekolah, atau "SEMUA SEKOLAH".', 'er'); return; }
      if (kod === SEMUA) { semua = true; nama = 'SEMUA SEKOLAH'; }
      else {
        var f = LS.sekList.filter(function (x) { return x.kod === kod; })[0];
        nama = f ? f.nama : kod;
      }
    } else { kod = s.kodSekolah; nama = s.namaSekolah || kod; }
    if (!kod) { msg('Kod sekolah tidak ditemui untuk akaun ini.', 'er'); return; }

    var years;
    if (LS.mode === 'tunggal') years = [Number($('ls-thn').value)];
    else {
      years = Array.prototype.slice.call(document.querySelectorAll('.ls-chk:checked')).map(function (c) { return Number(c.value); });
      if (years.length < 2) { msg('Pilih sekurang-kurangnya 2 sesi untuk perbandingan.', 'er'); return; }
    }
    years.sort(function (a, b) { return b - a; });

    var body = $('ls-body');
    body.innerHTML = '<div class="ld"><div class="sp"></div>Menjana laporan...</div>';
    $('ls-btn-pdf').disabled = true; $('ls-btn-cetak').disabled = true; $('ls-btn-xls').disabled = true;
    try {
      if (semua) {
        var datas = [];
        for (var j = 0; j < years.length; j++) datas.push(await ambilData(years[j]));
        var items = buildBatch(datas, years, LS.mode, LS.sekList);
        var entB = await entFor(years[0]), agB = await agFor(years[0]), extB = { enr: await enrolmenFor(), sas: await sasaranFor(years[0]) };
        items.forEach(function (it) { it.spec = siapLapSek(it.spec, it.models, entB, agB, extB); });
        if (!items.length) { body.innerHTML = '<div style="font-size:.78rem;color:var(--g5);">Tiada sekolah yang mempunyai penyertaan bagi tahun/sesi dipilih.</div>'; return; }
        LS.batch = { items: items, years: years };
        LS.spec = null;
        body.innerHTML = renderHtml(specSenaraiBatch(items, years, LS.mode));
        $('ls-btn-pdf').textContent = '⬇ MUAT TURUN SEMUA (ZIP)';
        $('ls-btn-pdf').disabled = false; $('ls-btn-cetak').disabled = true; $('ls-btn-xls').disabled = true;
        return;
      }
      LS.batch = null;
      $('ls-btn-pdf').textContent = '⬇ MUAT TURUN PDF';
      var models = [];
      for (var i = 0; i < years.length; i++) {
        var d = await ambilData(years[i]);
        models.push(buildModel(kod, nama, years[i], d));
      }
      LS.models = models; LS.kod = kod; LS.nama = nama;
      var entS = await entFor(years[0]), agS = await agFor(years[0]), extS = { enr: await enrolmenFor(), sas: await sasaranFor(years[0]) };
      if (LS.mode === 'tunggal') {
        LS.spec = siapLapSek(specTunggal(models[0]), models, entS, agS, extS);
        LS.fileName = namaFail(kod, nama, 'tunggal', years);
      } else {
        LS.spec = siapLapSek(specBanding(models), models, entS, agS);
        LS.fileName = namaFail(kod, nama, 'banding', years);
      }
      body.innerHTML = renderHtml(LS.spec);
      $('ls-btn-pdf').disabled = false; $('ls-btn-cetak').disabled = false; $('ls-btn-xls').disabled = false;
    } catch (e) {
      console.warn('lsJana gagal:', e);
      body.innerHTML = '<div style="color:var(--red);font-size:.78rem;">Gagal menjana laporan: ' + E(e && e.message ? e.message : e) + '</div>';
    }
  }

  function siapLapSek(spec, models, ent, ag, ext) {   // laporan sekolah (tunggal / banding) ikut struktur seragam
    ext = ext || {};
    var m = models[0], d = LS.cache[m.tahun] || {};
    if (models.length > 1) return siapkan(spec, { ruj: rujukan('BAND', m.kod, models[models.length - 1].tahun + '-' + m.tahun), naratif: naratifBanding(models) });
    var k = konteksSekolah(ent, ag, m.kod, m.nama), nd = bukanDraf(d.programs);
    var py = (d.penyertaan || []).filter(function (r) { return U(r['Kod Sekolah']) === U(m.kod) && nd(r); });
    var ks = {}; ks[U(m.kod)] = 1;
    var pgS = penglibatan(py, ext.enr, ks);
    if (pgS.pct != null) { k.pg = pgS; k.sasPg = ((ext.sas || {}).DAERAH || {}).penglibatan_murid; if (k.sasPg == null) k.sasPg = null; }
    return siapkan(spec, { ruj: rujukan('SEK', m.kod, m.tahun), naratif: naratifSekolah(m, k), tambah: m.ringkas.nProgram ? blokKonteks(k, m) : null, py: py });
  }

  async function lsPdf() {
    if (LS.batch) {
      if (typeof G.JSZip === 'undefined') { msg('Pustaka ZIP tidak dimuatkan. Sila muat semula halaman.', 'er'); return; }
      var btn = $('ls-btn-pdf'), asal = btn.textContent;
      btn.disabled = true;
      try {
        var r = await zipItems(LS.batch.items, G.JSZip, function (i, n) { btn.textContent = 'Menjana ' + i + ' / ' + n + '...'; });
        var ys = LS.batch.years;
        muatTurunBytes(r.bytes, (LS.mode === 'tunggal' ? 'LAPORAN_SEMUA_SEKOLAH_' + ys[0] : 'PERBANDINGAN_SEMUA_SEKOLAH_' + ys[ys.length - 1] + '-' + ys[0]) + '.zip', 'application/zip');
        if (r.gagal.length) { console.warn('Sekolah gagal dijana:', r.gagal); msg((LS.batch.items.length - r.gagal.length) + ' fail dimuat turun; ' + r.gagal.length + ' sekolah gagal (lihat console).', 'er'); }
        else msg(LS.batch.items.length + ' fail PDF (satu setiap sekolah) dimuat turun dalam ZIP.', 'ok');
      } catch (e) {
        console.warn('ZIP gagal:', e);
        msg('Gagal menjana ZIP: ' + (e && e.message ? e.message : e), 'er');
      }
      btn.textContent = asal; btn.disabled = false;
      return;
    }
    if (!LS.spec) { msg('Sila jana laporan dahulu.', 'er'); return; }
    try {
      await sahkanLS();
      var bytes = await renderPdf(LS.spec);
      muatTurunBytes(bytes, LS.fileName);
      msg('PDF dimuat turun.', 'ok');
    } catch (e) {
      console.warn('lsPdf gagal:', e);
      msg('Gagal menjana PDF: ' + (e && e.message ? e.message : e), 'er');
    }
  }

  function lsOrient(o) {   // 'P' potret | 'L' landskap — digunakan oleh PDF, cetak dan ZIP
    LS.orient = (o === 'L') ? 'L' : 'P';
    ['P', 'L'].forEach(function (k) { var b = $('ls-or-' + k); if (b) { b.classList.toggle('on', k === LS.orient); b.setAttribute('aria-checked', String(k === LS.orient)); } });
  }

  async function sahkanLS() {   // daftar laporan semasa + papar semula pratonton dengan kod QR
    var ada = LS.spec && LS.spec._qr;
    await sahkanSpec(LS.spec);
    if (!ada && LS.spec && LS.spec._qr === true) $('ls-body').innerHTML = renderHtml(LS.spec);
  }
  async function lsCetak() {
    if (LS.batch) { msg('Cetak hanya untuk satu sekolah. Untuk semua sekolah, guna MUAT TURUN SEMUA (ZIP).', 'er'); return; }
    if (!LS.spec) { msg('Sila jana laporan dahulu.', 'er'); return; }
    var p = $('sdet-print-portal');
    if (!p) { msg('Cetak tidak tersedia. Sila guna MUAT TURUN PDF.', 'er'); return; }
    await sahkanLS();
    p.innerHTML = renderHtml(LS.spec);
    p.style.display = 'block';
    var st = document.createElement('style'); st.id = 'ls-page-style';
    st.textContent = '@page{size:A4 ' + (LS.orient === 'L' ? 'landscape' : 'portrait') + ';margin:10mm}';
    document.head.appendChild(st);
    try { G.print(); }
    catch (e) { msg('Cetak tidak disokong dalam paparan ini (cth: Google Sites). Sila guna MUAT TURUN PDF.', 'er'); }
    p.style.display = 'none';
    if (st.parentNode) st.parentNode.removeChild(st);
  }

  /* ───────────── TAB: SEKOLAH / GURU / MURID + CARIAN CADANGAN ───────────── */
  var ENT_LBL = { sek: 'SEKOLAH', guru: 'GURU', pes: 'MURID', prog: 'PROGRAM' };
  function adminSesi() { return (G._sesi || {}).role === 'admin'; }
  function pkkSesi() { return (G._sesi || {}).role === 'pkk'; }
  // Tab yang dibenarkan: Guru = Sekolah/Guru/Murid; PKK + Program (program yang dikelola); Admin = semua
  var TAB_AKSES = { prog: function () { return adminSesi() || pkkSesi(); }, bid: adminSesi, dae: adminSesi, tet: adminSesi };

  function lsTab(t) {
    LS.tab = t; LS.pick = null; LS.spec = null; LS.batch = null;
    Object.keys(TAB_AKSES).forEach(function (k) { var b = $('ls-tab-' + k); if (b) b.style.display = TAB_AKSES[k]() ? '' : 'none'; });
    if (TAB_AKSES[t] && !TAB_AKSES[t]()) t = LS.tab = 'sek';
    ['sek', 'guru', 'pes', 'prog', 'bid', 'dae', 'tet'].forEach(function (k) {
      var b = $('ls-tab-' + k); if (b) { b.classList.toggle('on', k === t); b.setAttribute('aria-selected', k === t); }
    });
    var s = G._sesi || {}, w = $('ls-sek-wrap');
    $('ls-jenis-wrap').style.display = (t === 'sek') ? '' : 'none';
    if (t !== 'sek') { $('ls-jenis').value = 'tunggal'; }
    lsOnJenis();
    if (t === 'dae') {
      w.innerHTML = '<div style="font-size:.6rem;font-weight:800;color:var(--g5);margin-bottom:2px;">TEMPOH</div>'
        + '<select id="ls-bln" class="dash-filter-sel" style="width:100%;"><option value="">Setahun (laporan eksekutif)</option>' + BULAN.map(function (b, i) { return '<option value="' + (i + 1) + '">Bulanan: ' + b + '</option>'; }).join('') + '</select>'
        + '<div style="font-size:.68rem;color:var(--g6);margin-top:.25rem;">KPI berbanding sasaran, bidang, peringkat, liputan, liga sekolah, anugerah, keterangkuman, prestasi pengelola, rekod KPI bulanan dan kualiti data.</div>';
    } else if (t === 'tet') {
      w.innerHTML = '<div style="font-size:.75rem;color:var(--g6);">Tetapan laporan (admin): sasaran KPI, enrolmen sekolah dan rekod KPI bulanan bagi tahun dipilih.</div>';
    } else if (t === 'bid') {
      var bl = typeof G.bidangPilihanTapis === 'function' ? G.bidangPilihanTapis(['SUKAN', 'PBB', 'BAHASA', 'SENI', 'STEM', 'LAIN-LAIN'])
        : [['SUKAN', 'SUKAN'], ['KOKURIKULUM', 'KOKURIKULUM'], ['PBB', 'PBB'], ['BAHASA', 'BAHASA'], ['SENI', 'SENI'], ['STEM', 'STEM'], ['LAIN-LAIN', 'LAIN-LAIN']];
      w.innerHTML = '<div style="font-size:.6rem;font-weight:800;color:var(--g5);margin-bottom:2px;">BIDANG / UNIT</div>'
        + '<select id="ls-bid" class="dash-filter-sel" style="width:100%;">' + bl.map(function (o) { return '<option value="' + E(o[0]) + '">' + E(o[1]) + '</option>'; }).join('') + '</select>';
    } else if (t === 'sek' && !adminSesi()) {
      w.innerHTML = '<div style="font-size:.6rem;font-weight:800;color:var(--g5);margin-bottom:2px;">SEKOLAH</div><div style="font-weight:800;font-size:.8rem;">'
        + E(s.namaSekolah || '—') + ' <span style="color:var(--g5);font-weight:600;">(' + E(s.kodSekolah || '') + ')</span></div>';
    } else {
      w.innerHTML = '<div style="font-size:.6rem;font-weight:800;color:var(--g5);margin-bottom:2px;">CARI ' + ENT_LBL[t] + '</div>'
        + '<div class="sug-wrap"><input type="search" id="ls-q" autocomplete="off" style="width:100%;" aria-label="Cari ' + ENT_LBL[t].toLowerCase() + '" placeholder="Taip nama ' + (t === 'sek' ? 'sekolah / kod' : t === 'guru' ? 'guru / sekolah' : t === 'prog' ? 'program / bidang' : 'murid / sekolah') + '..." oninput="lsCadang(this.value)" onfocus="lsCadang(this.value)">'
        + '<div class="sug-drop" id="ls-sug"></div></div><input type="hidden" id="ls-sek" value="">'
        + '<div id="ls-pilih" style="font-size:.72rem;font-weight:700;margin-top:.3rem;color:var(--g6);">Belum dipilih.'
        + (t === 'sek' && adminSesi() ? ' <button type="button" class="btn bs bsm" onclick="lsPilihSemua()">★ SEMUA SEKOLAH (ZIP)</button>' : '') + '</div>';
    }
    $('ls-btn-pdf').disabled = true; $('ls-btn-cetak').disabled = true; $('ls-btn-xls').disabled = true; $('ls-btn-pdf').textContent = '⬇ MUAT TURUN PDF';
    $('ls-body').innerHTML = '<div style="font-size:.75rem;color:var(--g5);">'
      + ((t === 'dae' || t === 'bid' || t === 'tet' || (t === 'sek' && !adminSesi())) ? 'Tekan <b>JANA LAPORAN</b>.' : 'Cari dan pilih ' + ENT_LBL[t].toLowerCase() + ', kemudian tekan <b>JANA LAPORAN</b>.') + '</div>';
    if (t === 'guru' || t === 'pes' || t === 'prog') lsMuatEnt();
    if (t === 'tet') lsTetapan();
    var jb = $('ls-btn-jana'); if (jb) jb.textContent = t === 'tet' ? 'MUAT SEMULA' : 'JANA LAPORAN';
  }

  async function lsMuatEnt() {
    if (LS.tab === 'sek' || LS.tab === 'dae' || LS.tab === 'bid' || LS.tab === 'tet') return;
    var th = Number(($('ls-thn') || {}).value) || new Date().getFullYear();
    var q = $('ls-q'); if (q) q.placeholder = 'Memuatkan senarai...';
    try {
      await entFor(th);
      var qq = $('ls-q'); if (qq) qq.placeholder = 'Taip nama ' + (LS.tab === 'guru' ? 'guru / sekolah' : LS.tab === 'prog' ? 'program / bidang' : 'murid / sekolah') + '...';
    } catch (e) { msg('Gagal memuatkan senarai: ' + (e && e.message || e), 'er'); }
  }

  function lsCadang(v) {
    var drop = $('ls-sug'); if (!drop) return;
    var q = U(v), t = LS.tab, items = [];
    if (!q) { drop.innerHTML = ''; drop.classList.remove('on'); return; }
    var th = Number(($('ls-thn') || {}).value) || new Date().getFullYear();
    if (t === 'prog') {
      items = senaraiProgram(th).filter(function (p) { return (U(p['Nama Program']) + ' ' + U(p['Bidang']) + ' ' + U(p['Pengelola'])).indexOf(q) > -1; })
        .slice(0, 10).map(function (p) { return { id: p['ID'], key: p['ID'], nama: p['Nama Program'], sub: (p['Bidang'] || '—') + ' · ' + (p['Peringkat'] || '—') + ' · ' + fmtTarikh(p['Tarikh']) }; });
    } else if (t === 'sek') {
      items = (LS.sekList || []).filter(function (x) { return !/^PPD\b/.test(U(x.nama)) && (U(x.nama).indexOf(q) > -1 || U(x.kod).indexOf(q) > -1); })
        .sort(function (a, b) { return String(a.nama).localeCompare(b.nama); }).slice(0, 8)
        .map(function (x) { return { id: x.kod, nama: x.nama, sub: x.kod, kod: x.kod }; });
    } else {
      var list = ((LS.ent || {})[th] || {})[t] || [], own = adminSesi() ? '' : U((G._sesi || {}).namaSekolah);
      items = G.rkCari(list.filter(function (e) { return !own || U(e.sekolah) === own; }), v, adminSesi())
        .sort(function (a, b) { return (b.hasPenc - a.hasPenc) || (b.skor - a.skor) || String(a.nama).localeCompare(b.nama); }).slice(0, 8)
        .map(function (e) { return { id: e.key, nama: e.nama, sub: e.sekolah + (e.hasPenc ? ' · 🏆 ' + e.nPenc : ''), key: e.key }; });
    }
    if (!items.length) { drop.innerHTML = '<div class="sug-item" style="cursor:default;color:var(--g6);">Tiada padanan' + (LS.ent && t !== 'sek' ? '' : '') + '</div>'; drop.classList.add('on'); return; }
    drop.innerHTML = items.map(function (x, i) {
      return '<div class="sug-item" data-i="' + i + '"><span>' + E(x.nama) + '</span><span style="color:var(--g6);font-weight:600;margin-left:.4rem;">' + E(x.sub) + '</span></div>';
    }).join('');
    drop.classList.add('on');
    Array.prototype.forEach.call(drop.querySelectorAll('.sug-item[data-i]'), function (el) {
      el.addEventListener('mousedown', function (ev) { ev.preventDefault(); lsPilih(items[Number(el.getAttribute('data-i'))]); });
    });
  }

  function senaraiProgram(th) {   // program bukan DRAFT; PKK: hanya program yang dikelola sekolahnya
    var d = LS.cache[th] || {}, s = G._sesi || {}, own = U(s.kodSekolah);
    return (d.programs || []).filter(function (p) {
      if (U(p['Status']) === 'DRAFT') return false;
      return adminSesi() || (pkkSesi() && own && U(p['Kod Pengelola']) === own);
    }).sort(function (a, b) { return String(a['Tarikh'] || '').localeCompare(String(b['Tarikh'] || '')); });
  }

  function lsPilih(x) {
    LS.pick = x; LS.spec = null;
    $('ls-q').value = x.nama; $('ls-sug').classList.remove('on');
    if (LS.tab === 'sek') $('ls-sek').value = x.kod;
    $('ls-pilih').innerHTML = '✔ Dipilih: <b>' + E(x.nama) + '</b> <span style="font-weight:600;">' + E(x.sub) + '</span>';
  }
  function lsPilihSemua() {
    LS.pick = { kod: SEMUA, nama: 'SEMUA SEKOLAH' }; $('ls-sek').value = SEMUA; $('ls-q').value = '';
    $('ls-pilih').innerHTML = '✔ Dipilih: <b>SEMUA SEKOLAH</b> (satu fail setiap sekolah, ZIP)';
  }

  /* ───────────── LAPORAN GURU / MURID (semua maklumat dalam sistem) ───────────── */
  function lapCocok(jenis, e, nama) {
    var nm = {}; nm[U(e.nama)] = 1; (e.alias || []).forEach(function (a) { nm[U(a)] = 1; });
    var sek = U(e.sekolah);
    return function (r) {
      if (U(r['Nama Sekolah']) !== sek) return false;
      if (jenis === 'guru') {
        return G._rkPecahGuru(r['Nama Guru'], r['No KP Guru']).some(function (g) { return (e.kp && g.kp === e.kp) || nm[U(g.nama)]; });
      }
      var kp = G._rkKp(r['No KP Peserta']);
      return !!r['Nama Peserta'] && ((e.kp && kp === e.kp) || nm[U(r['Nama Peserta'])]);
    };
  }

  function lapEntiti(jenis, e, tahun, data) {
    var progs = data.programs || [], pm = {}; progs.forEach(function (p) { pm[p['ID']] = p; });
    var nd = function (r) { var p = pm[r['Program ID']]; return !(p && U(p['Status']) === 'DRAFT'); };
    var py = (data.penyertaan || []).filter(nd), pc = (data.pencapaian || []).filter(nd);
    var ok = lapCocok(jenis, e);
    var pyE = py.filter(ok), pcE = pc.filter(ok).filter(function (r) { return r['Tempat']; });
    var adm = adminSesi(), S = [];
    var guruTitle = jenis === 'guru';
    var r0 = pyE[0] || {};
    S.push({ t: 'title', title: guruTitle ? 'LAPORAN GURU' : 'LAPORAN MURID', sub: [e.nama, (e.sekolah || '') + (e.sekolah && G._rkKodSek ? '  (' + (G._rkKodSek(e.sekolah) || '') + ')' : '') + '   |   Tahun: ' + tahun] });

    S.push({ t: 'sec', text: '1. Maklumat Peribadi' });
    var prof = [['Nama', e.nama], ['Sekolah', e.sekolah || '—'], ['Jenis sekolah', e.jenisSek === 'SM' ? 'Sekolah Menengah' : 'Sekolah Rendah']];
    if (guruTitle) { prof.push(['Jantina', r0['Jantina Guru'] || '—'], ['Bangsa', r0['Bangsa Guru'] || '—']); if (adm) prof.push(['No. telefon', r0['No Tel Guru'] || '—'], ['No. KP', e.kp || '—']); }
    else { prof.push(['Jantina', r0['Jantina Peserta'] || '—'], ['Bangsa', r0['Bangsa Peserta'] || '—']); if (adm) prof.push(['No. KP', e.kp || '—']); }
    if ((e.alias || []).length) prof.push(['Ejaan lain nama ini', e.alias.join('\n')]);
    S.push({ t: 'table', cols: [{ h: 'Perkara', w: 3 }, { h: 'Maklumat', w: 7 }], rows: prof });

    // kedudukan
    var all = G.rkSusun(((LS.ent || {})[tahun] || {})[jenis] || [], 'semua', 'SEMUA');
    var pos = all.filter(function (x) { return x.key === e.key; })[0];
    var nPenc = all.filter(function (x) { return x.hasPenc; }).length;
    S.push({ t: 'sec', text: '2. Ringkasan Prestasi' });
    S.push({
      t: 'table', cols: [{ h: 'Petunjuk', w: 4 }, { h: 'Nilai', w: 1.5, a: 'c' }, { h: 'Petunjuk', w: 4 }, { h: 'Nilai', w: 1.5, a: 'c' }], rows: [
        ['Program disertai', e.nProg, 'Tempat dimenangi (unit)', e.nPenc],
        ['Markah pencapaian', e.penc, 'Tempat pertama', e.t1],
        ['Kredit pelibatan (program ada pencapaian / Hanya Penyertaan)', e.pelPenc, 'Pelibatan semua program', e.pelAll],
        ['JUMLAH SKOR', e.skor, 'Kedudukan', pos ? ('#' + pos.kedudukan + (e.hasPenc ? ' daripada ' + nPenc + ' (ada pencapaian)' : ' (tiada pencapaian)')) : '—']
      ]
    });

    // program disertai
    var perProg = {};
    py.concat(pcE).filter(ok).forEach(function (r) { var id = r['Program ID']; if (id) (perProg[id] = perProg[id] || []).push(r); });
    var progList = Object.keys(perProg).map(function (id) {
      var p = pm[id] || {}, rows = perProg[id];
      var best = (e.detail || []).filter(function (d) { return d.src === 'penc' && d.progId === id; })
        .sort(function (a, b) { return tempatRank(a.tempat) - tempatRank(b.tempat) || b.pts - a.pts; })[0];
      var pts = (e.detail || []).filter(function (d) { return d.progId === id && (d.src === 'penc' || d.kira); }).reduce(function (s, d) { return s + d.pts; }, 0);
      var rel = jenis === 'guru'
        ? Object.keys(rows.reduce(function (o, r) { if (r['Nama Peserta']) o[r['Nama Peserta']] = 1; return o; }, {})).join('\n')
        : Object.keys(rows.reduce(function (o, r) { baris(r['Nama Guru']).split('\n').forEach(function (g) { if (g) o[g] = 1; }); return o; }, {})).join('\n');
      var kat = Object.keys(rows.reduce(function (o, r) { var k = r['Kategori Penyertaan'] || r['Kategori']; if (k) o[k] = 1; return o; }, {})).join('\n');
      return { id: id, nama: p['Nama Program'] || rows[0]['Nama Program'] || id, bidang: p['Bidang'] || '—', per: p['Peringkat'] || '—', tarikh: p['Tarikh'] || '', luar: p['Aktiviti Luar'] === true, kat: kat || '—', rel: rel || '—', best: best ? best.tempat : '—', pts: pts };
    }).sort(function (a, b) { return String(a.tarikh).localeCompare(String(b.tarikh)) || String(a.nama).localeCompare(b.nama); });
    S.push({ t: 'sec', text: '3. Senarai Program Disertai (' + progList.length + ')' });
    if (progList.length) S.push({
      t: 'table',
      cols: [{ h: 'Bil', w: .7, a: 'c' }, { h: 'Program', w: 4.6 }, { h: 'Bidang', w: 1.4, a: 'c' }, { h: 'Peringkat', w: 1.5, a: 'c' }, { h: 'Tarikh', w: 1.6, a: 'c' }, { h: 'Kategori', w: 2, a: 'c' }, { h: guruTitle ? 'Peserta dibimbing' : 'Guru pembimbing', w: 3 }, { h: 'Pencapaian', w: 1.9, a: 'c' }, { h: 'Markah', w: 1.1, a: 'c' }],
      rows: progList.map(function (p, i) { return [i + 1, p.nama + (p.luar ? ' [AKTIVITI LUAR]' : ''), p.bidang, p.per, fmtTarikh(p.tarikh), p.kat, p.rel, p.best, p.pts]; })
    });
    else S.push({ t: 'note', text: 'Tiada penyertaan direkodkan pada tahun ' + tahun + '.' });

    S.push({ t: 'sec', text: '4. Pencapaian (Data Penilaian)' });
    var pen = (e.detail || []).filter(function (d) { return d.src === 'penc'; }).sort(function (a, b) { return b.pts - a.pts || String(a.prog).localeCompare(b.prog); });
    if (pen.length) {
      S.push({ t: 'table', cols: [{ h: 'Program', w: 4.6 }, { h: 'Kategori', w: 2, a: 'c' }, { h: 'Peringkat', w: 1.7, a: 'c' }, { h: 'Tempat', w: 1.8, a: 'c' }, { h: guruTitle ? 'Peserta' : 'Guru', w: 3.1 }, { h: 'Markah', w: 1.1, a: 'c' }],
        rows: pen.map(function (d) { return [d.prog + (d.luar ? ' [AKTIVITI LUAR]' : ''), d.kat || '—', d.per || '—', d.tempat, baris(guruTitle ? d.pes : d.guru) || '—', d.pts]; }) });
      S.push({ t: 'note', text: 'Hanya kedudukan terbaik bagi setiap program dan kategori dikira. Keputusan berkumpulan dikira sekali.' });
    } else S.push({ t: 'note', text: 'Tiada pencapaian (kedudukan) direkodkan.' });

    var rel = {};
    progList.forEach(function (p) { if (p.rel !== '—') p.rel.split('\n').forEach(function (n) { rel[n] = (rel[n] || 0) + 1; }); });
    var relKeys = Object.keys(rel).sort();
    S.push({ t: 'sec', text: '5. ' + (guruTitle ? 'Senarai Peserta Dibimbing' : 'Guru Pembimbing') + ' (' + relKeys.length + ')' });
    S.push(relKeys.length
      ? { t: 'table', cols: [{ h: 'Bil', w: .8, a: 'c' }, { h: 'Nama', w: 7 }, { h: 'Bil. program bersama', w: 2.2, a: 'c' }], rows: relKeys.map(function (n, i) { return [i + 1, n, rel[n]]; }) }
      : { t: 'note', text: 'Tiada.' });

    S.push({ t: 'note', text: 'Dijana pada ' + hariIni() + '. Skor = markah pencapaian (JADUAL 6) + kredit pelibatan bagi program yang ada pencapaian; seri dipecahkan oleh pelibatan semua program kemudian tempat pertama. Aktiviti luar dikira: ' + luarDasarTeks() + '.' });
    return S;
  }

  async function lsJanaEnt() {
    var t = LS.tab, body = $('ls-body');
    if (t === 'tet') return lsTetapan();
    if (t === 'dae') {
      var thd = Number(($('ls-thn') || {}).value) || new Date().getFullYear();
      body.innerHTML = '<div class="ld"><div class="sp"></div>Menjana laporan...</div>';
      try {
        var dd = await ambilData(thd);
        var blnD = Number(($('ls-bln') || {}).value) || 0, kb = [];
        try { kb = ((await G._supaDispatch('getKpiBulananGS', { tahun: thd })).data) || []; } catch (e) { kb = []; }
        LS.spec = specDaerah(dd, thd, await entFor(thd), await agFor(thd), { sas: await sasaranFor(thd), enr: await enrolmenFor(), bulan: blnD, kb: kb });
        LS.fileName = (blnD ? 'LAPORAN_BULANAN_DAERAH_' + thd + '_' + String(blnD).padStart(2, '0') : 'LAPORAN_EKSEKUTIF_DAERAH_' + thd) + '.pdf';
        body.innerHTML = renderHtml(LS.spec);
        $('ls-btn-pdf').disabled = false; $('ls-btn-cetak').disabled = false; $('ls-btn-xls').disabled = false;
      } catch (err) { body.innerHTML = '<div style="color:var(--red);font-size:.78rem;">Gagal: ' + E(err && err.message ? err.message : err) + '</div>'; }
      return;
    }
    if (t === 'bid') {
      var thb = Number(($('ls-thn') || {}).value) || new Date().getFullYear(), bid = ($('ls-bid') || {}).value || 'SUKAN';
      body.innerHTML = '<div class="ld"><div class="sp"></div>Menjana laporan...</div>';
      try {
        LS.spec = specBidang(bid, await ambilData(thb), thb, { sas: await sasaranFor(thb), enr: await enrolmenFor() });
        LS.fileName = 'LAPORAN_BIDANG_' + slugNama(bid) + '_' + thb + '.pdf';
        body.innerHTML = renderHtml(LS.spec);
        $('ls-btn-pdf').disabled = false; $('ls-btn-cetak').disabled = false; $('ls-btn-xls').disabled = false;
      } catch (err) { console.warn('Laporan bidang gagal:', err); body.innerHTML = '<div style="color:var(--red);font-size:.78rem;">Gagal: ' + E(err && err.message ? err.message : err) + '</div>'; }
      return;
    }
    if (!LS.pick || !LS.pick.key) { msg('Sila cari dan pilih ' + ENT_LBL[t].toLowerCase() + ' daripada cadangan.', 'er'); return; }
    if (t === 'prog') {
      var thp = Number(($('ls-thn') || {}).value) || new Date().getFullYear();
      body.innerHTML = '<div class="ld"><div class="sp"></div>Menjana laporan...</div>';
      try {
        var dp = await ambilData(thp);
        var pp = senaraiProgram(thp).filter(function (x) { return x['ID'] === LS.pick.key; })[0];
        if (!pp) throw new Error('Program tidak ditemui bagi tahun ' + thp + ', atau bukan program yang anda kelola.');
        LS.spec = specProgram(pp, dp, thp, await lampiranLaporan(pp['ID']));
        LS.fileName = 'PROGRAM_' + slugNama(pp['Nama Program']) + '_' + thp + '.pdf';
        body.innerHTML = renderHtml(LS.spec);
        $('ls-btn-pdf').disabled = false; $('ls-btn-cetak').disabled = false; $('ls-btn-xls').disabled = false;
      } catch (err) { console.warn('Laporan program gagal:', err); body.innerHTML = '<div style="color:var(--red);font-size:.78rem;">Gagal: ' + E(err && err.message ? err.message : err) + '</div>'; }
      return;
    }
    var th = Number(($('ls-thn') || {}).value) || new Date().getFullYear();
    body.innerHTML = '<div class="ld"><div class="sp"></div>Menjana laporan...</div>';
    try {
      var d = await ambilData(th); await lsMuatEnt();
      var e = (LS.ent[th][t] || []).filter(function (x) { return x.key === LS.pick.key; })[0];
      if (!e) throw new Error('Data tidak ditemui bagi tahun ' + th + '.');
      LS.spec = siapkan(lapEntiti(t, e, th, d), { ruj: rujukan(t === 'guru' ? 'GURU' : 'MURID', e.nama, th), naratif: naratifEntiti(t, e, th) });
      LS.fileName = (t === 'guru' ? 'GURU_' : 'MURID_') + slugNama(e.nama) + '_' + th + '.pdf';
      body.innerHTML = renderHtml(LS.spec);
      $('ls-btn-pdf').disabled = false; $('ls-btn-cetak').disabled = false; $('ls-btn-xls').disabled = false;
    } catch (err) { body.innerHTML = '<div style="color:var(--red);font-size:.78rem;">Gagal menjana laporan: ' + E(err && err.message ? err.message : err) + '</div>'; }
  }

  /* ───────────── eksport ───────────── */
  G.openLaporanSekolah = openLaporanSekolah;
  G.lsOrient = lsOrient; G.lsTab = lsTab; G.lsCadang = lsCadang; G.lsMuatEnt = lsMuatEnt; G.lsPilihSemua = lsPilihSemua; G.openLaporan = openLaporanSekolah;
  G.lsJana = lsJana; G.lsPdf = lsPdf; G.lsCetak = lsCetak; G.lsOnJenis = lsOnJenis; G.lsExcel = lsExcel;
  G.lsSimpanSasaran = lsSimpanSasaran; G.lsSimpanEnrolmen = lsSimpanEnrolmen; G.lsTampalEnrolmen = lsTampalEnrolmen; G.lsRekodKpi = lsRekodKpi;
  // Buka terus Laporan Program bagi satu program (menu ⋯ Program Hub)
  G.openLaporanProgram = async function (pid) {
    await openLaporanSekolah();
    if (!TAB_AKSES.prog()) return;
    lsTab('prog');
    var th = Number(($('ls-thn') || {}).value) || new Date().getFullYear();
    try {
      await ambilData(th);
      var p = senaraiProgram(th).filter(function (x) { return x['ID'] === pid; })[0];
      if (!p) {   // program tahun lain: cari dalam cache tahun dipilih dashboard
        msg('Program tidak ditemui bagi tahun ' + th + ', atau bukan program yang anda kelola.', 'er'); return;
      }
      lsPilih({ id: p['ID'], key: p['ID'], nama: p['Nama Program'], sub: (p['Bidang'] || '—') + ' · ' + (p['Peringkat'] || '—') });
      await lsJanaEnt();
    } catch (e) { msg('Gagal membuka laporan program: ' + (e && e.message || e), 'er'); }
  };
  G.__LS = { namaFail: namaFail, buildBatch: buildBatch, specSenaraiBatch: specSenaraiBatch, zipItems: zipItems, buildModel: buildModel, specTunggal: specTunggal, specBanding: specBanding, specProgram: specProgram, specBidang: specBidang, specDaerah: specDaerah, siapkan: siapkan, kualitiData: kualitiData, specKeExcel: specKeExcel, blokSasaran: blokSasaran, sahkanSpec: sahkanSpec, penglibatan: penglibatan, renderHtml: renderHtml, renderPdf: renderPdf, safe: safe };
})(typeof window !== 'undefined' ? window : globalThis);
