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
        out += '<div style="display:flex;gap:5pt;margin:4pt 0 7pt;">' + b.items.map(function (k) {
          return '<div style="flex:1;border:0.6pt solid #e5c9c6;background:#fdf6f5;border-radius:3pt;padding:5pt 4pt;text-align:center;">'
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
    var page, Y;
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
      try { zip.file(items[i].fileName, await renderPdf(items[i].spec)); }
      catch (e) { gagal.push(items[i].nama + ': ' + (e && e.message ? e.message : e)); }
      await new Promise(function (r) { setTimeout(r, 0); });   // beri ruang UI bernafas
    }
    var bytes = await zip.generateAsync({ type: 'uint8array', compression: 'DEFLATE' });
    return { bytes: bytes, gagal: gagal };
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
      + '<div class="mh">📄 LAPORAN</div>'
      + '<div class="rk-grp" role="tablist" aria-label="Jenis laporan" style="margin-bottom:.6rem;">'
      + '<button type="button" role="tab" class="rk-chip on" id="ls-tab-sek" onclick="lsTab(\'sek\')">🏫 Sekolah</button>'
      + '<button type="button" role="tab" class="rk-chip" id="ls-tab-guru" onclick="lsTab(\'guru\')">👩‍🏫 Guru</button>'
      + '<button type="button" role="tab" class="rk-chip" id="ls-tab-pes" onclick="lsTab(\'pes\')">🎓 Murid</button>'
      + '<button type="button" role="tab" class="rk-chip" id="ls-tab-dae" onclick="lsTab(\'dae\')" style="display:none;">📊 Daerah (pivot)</button></div>'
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
    $('ls-btn-pdf').disabled = true; $('ls-btn-cetak').disabled = true;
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
    $('ls-btn-pdf').disabled = true; $('ls-btn-cetak').disabled = true;
    try {
      if (semua) {
        var datas = [];
        for (var j = 0; j < years.length; j++) datas.push(await ambilData(years[j]));
        var items = buildBatch(datas, years, LS.mode, LS.sekList);
        if (!items.length) { body.innerHTML = '<div style="font-size:.78rem;color:var(--g5);">Tiada sekolah yang mempunyai penyertaan bagi tahun/sesi dipilih.</div>'; return; }
        LS.batch = { items: items, years: years };
        LS.spec = null;
        body.innerHTML = renderHtml(specSenaraiBatch(items, years, LS.mode));
        $('ls-btn-pdf').textContent = '⬇ MUAT TURUN SEMUA (ZIP)';
        $('ls-btn-pdf').disabled = false; $('ls-btn-cetak').disabled = true;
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
      if (LS.mode === 'tunggal') {
        LS.spec = specTunggal(models[0]);
        LS.fileName = namaFail(kod, nama, 'tunggal', years);
      } else {
        LS.spec = specBanding(models);
        LS.fileName = namaFail(kod, nama, 'banding', years);
      }
      body.innerHTML = renderHtml(LS.spec);
      $('ls-btn-pdf').disabled = false; $('ls-btn-cetak').disabled = false;
    } catch (e) {
      console.warn('lsJana gagal:', e);
      body.innerHTML = '<div style="color:var(--red);font-size:.78rem;">Gagal menjana laporan: ' + E(e && e.message ? e.message : e) + '</div>';
    }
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

  function lsCetak() {
    if (LS.batch) { msg('Cetak hanya untuk satu sekolah. Untuk semua sekolah, guna MUAT TURUN SEMUA (ZIP).', 'er'); return; }
    if (!LS.spec) { msg('Sila jana laporan dahulu.', 'er'); return; }
    var p = $('sdet-print-portal');
    if (!p) { msg('Cetak tidak tersedia. Sila guna MUAT TURUN PDF.', 'er'); return; }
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
  var ENT_LBL = { sek: 'SEKOLAH', guru: 'GURU', pes: 'MURID' };
  function adminSesi() { return (G._sesi || {}).role === 'admin'; }

  function lsTab(t) {
    LS.tab = t; LS.pick = null; LS.spec = null; LS.batch = null;
    var tdae = $('ls-tab-dae'); if (tdae) tdae.style.display = adminSesi() ? '' : 'none';
    ['sek', 'guru', 'pes', 'dae'].forEach(function (k) {
      var b = $('ls-tab-' + k); if (b) { b.classList.toggle('on', k === t); b.setAttribute('aria-selected', k === t); }
    });
    var s = G._sesi || {}, w = $('ls-sek-wrap');
    $('ls-jenis-wrap').style.display = (t === 'sek') ? '' : 'none';
    if (t !== 'sek') { $('ls-jenis').value = 'tunggal'; }
    lsOnJenis();
    if (t === 'dae') {
      w.innerHTML = '<div style="font-size:.75rem;color:var(--g6);">Ringkasan seluruh daerah (aktiviti teras): petunjuk utama, bidang, peringkat, bulan, liputan sekolah, jantina, perlu tindakan. Pilih tahun dan tekan <b>JANA LAPORAN</b>. Untuk penapis lanjut gunakan halaman Analisis.</div>';
    } else if (t === 'sek' && !adminSesi()) {
      w.innerHTML = '<div style="font-size:.6rem;font-weight:800;color:var(--g5);margin-bottom:2px;">SEKOLAH</div><div style="font-weight:800;font-size:.8rem;">'
        + E(s.namaSekolah || '—') + ' <span style="color:var(--g5);font-weight:600;">(' + E(s.kodSekolah || '') + ')</span></div>';
    } else {
      w.innerHTML = '<div style="font-size:.6rem;font-weight:800;color:var(--g5);margin-bottom:2px;">CARI ' + ENT_LBL[t] + '</div>'
        + '<div class="sug-wrap"><input type="search" id="ls-q" autocomplete="off" style="width:100%;" aria-label="Cari ' + ENT_LBL[t].toLowerCase() + '" placeholder="Taip nama ' + (t === 'sek' ? 'sekolah / kod' : t === 'guru' ? 'guru / sekolah' : 'murid / sekolah') + '..." oninput="lsCadang(this.value)" onfocus="lsCadang(this.value)">'
        + '<div class="sug-drop" id="ls-sug"></div></div><input type="hidden" id="ls-sek" value="">'
        + '<div id="ls-pilih" style="font-size:.72rem;font-weight:700;margin-top:.3rem;color:var(--g6);">Belum dipilih.'
        + (t === 'sek' && adminSesi() ? ' <button type="button" class="btn bs bsm" onclick="lsPilihSemua()">★ SEMUA SEKOLAH (ZIP)</button>' : '') + '</div>';
    }
    $('ls-btn-pdf').disabled = true; $('ls-btn-cetak').disabled = true; $('ls-btn-pdf').textContent = '⬇ MUAT TURUN PDF';
    $('ls-body').innerHTML = '<div style="font-size:.75rem;color:var(--g5);">'
      + ((t === 'dae' || (t === 'sek' && !adminSesi())) ? 'Tekan <b>JANA LAPORAN</b>.' : 'Cari dan pilih ' + ENT_LBL[t].toLowerCase() + ', kemudian tekan <b>JANA LAPORAN</b>.') + '</div>';
    if (t === 'guru' || t === 'pes') lsMuatEnt();
  }

  async function lsMuatEnt() {
    if (LS.tab === 'sek' || LS.tab === 'dae') return;
    var th = Number(($('ls-thn') || {}).value) || new Date().getFullYear();
    var q = $('ls-q'); if (q) q.placeholder = 'Memuatkan senarai...';
    try {
      var d = await ambilData(th);
      LS.ent = LS.ent || {};
      if (!LS.ent[th]) {
        var progs = d.programs || [], st = {};
        progs.forEach(function (p) { st[p['ID']] = U(p['Status']); });
        var nd = function (r) { return st[r['Program ID']] !== 'DRAFT'; };
        LS.ent[th] = G.rkKiraSemua('SEMUA', (d.pencapaian || []).filter(nd), (d.penyertaan || []).filter(nd), progs);
      }
      var qq = $('ls-q'); if (qq) qq.placeholder = 'Taip nama ' + (LS.tab === 'guru' ? 'guru / sekolah' : 'murid / sekolah') + '...';
    } catch (e) { msg('Gagal memuatkan senarai: ' + (e && e.message || e), 'er'); }
  }

  function lsCadang(v) {
    var drop = $('ls-sug'); if (!drop) return;
    var q = U(v), t = LS.tab, items = [];
    if (!q) { drop.innerHTML = ''; drop.classList.remove('on'); return; }
    var th = Number(($('ls-thn') || {}).value) || new Date().getFullYear();
    if (t === 'sek') {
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
        ['Kredit pelibatan (program ada pencapaian)', e.pelPenc, 'Pelibatan semua program', e.pelAll],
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
    if (t === 'dae') {
      var thd = Number(($('ls-thn') || {}).value) || new Date().getFullYear();
      body.innerHTML = '<div class="ld"><div class="sp"></div>Menjana laporan...</div>';
      try {
        var dd = await ambilData(thd);
        LS.spec = G.anSpec({ pg: dd.programs || [], py: dd.penyertaan || [], pc: dd.pencapaian || [] }, thd);
        LS.fileName = 'LAPORAN_DAERAH_' + thd + '.pdf';
        body.innerHTML = renderHtml(LS.spec);
        $('ls-btn-pdf').disabled = false; $('ls-btn-cetak').disabled = false;
      } catch (err) { body.innerHTML = '<div style="color:var(--red);font-size:.78rem;">Gagal: ' + E(err && err.message ? err.message : err) + '</div>'; }
      return;
    }
    if (!LS.pick || !LS.pick.key) { msg('Sila cari dan pilih ' + ENT_LBL[t].toLowerCase() + ' daripada cadangan.', 'er'); return; }
    var th = Number(($('ls-thn') || {}).value) || new Date().getFullYear();
    body.innerHTML = '<div class="ld"><div class="sp"></div>Menjana laporan...</div>';
    try {
      var d = await ambilData(th); await lsMuatEnt();
      var e = (LS.ent[th][t] || []).filter(function (x) { return x.key === LS.pick.key; })[0];
      if (!e) throw new Error('Data tidak ditemui bagi tahun ' + th + '.');
      LS.spec = lapEntiti(t, e, th, d);
      LS.fileName = (t === 'guru' ? 'GURU_' : 'MURID_') + slugNama(e.nama) + '_' + th + '.pdf';
      body.innerHTML = renderHtml(LS.spec);
      $('ls-btn-pdf').disabled = false; $('ls-btn-cetak').disabled = false;
    } catch (err) { body.innerHTML = '<div style="color:var(--red);font-size:.78rem;">Gagal menjana laporan: ' + E(err && err.message ? err.message : err) + '</div>'; }
  }

  /* ───────────── eksport ───────────── */
  G.openLaporanSekolah = openLaporanSekolah;
  G.lsOrient = lsOrient; G.lsTab = lsTab; G.lsCadang = lsCadang; G.lsMuatEnt = lsMuatEnt; G.lsPilihSemua = lsPilihSemua; G.openLaporan = openLaporanSekolah;
  G.lsJana = lsJana; G.lsPdf = lsPdf; G.lsCetak = lsCetak; G.lsOnJenis = lsOnJenis;
  G.__LS = { namaFail: namaFail, buildBatch: buildBatch, specSenaraiBatch: specSenaraiBatch, zipItems: zipItems, buildModel: buildModel, specTunggal: specTunggal, specBanding: specBanding, renderHtml: renderHtml, renderPdf: renderPdf, safe: safe };
})(typeof window !== 'undefined' ? window : globalThis);
