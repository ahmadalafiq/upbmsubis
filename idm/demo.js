// BACKEND TIRUAN untuk SIMULASI (?demo=1 / simulasi.html). Meniru RPC sebenar dalam migrasi 20261204
// menggunakan localStorage pelayar — tiada data dihantar ke mana-mana pelayan, tiada data murid sebenar.
// Nota: keadaan dikongsi antara halaman pada PERANTI yang sama (scan, rekod ibu bapa, panel simulasi).
(function (G) {
  'use strict';
  var KUNCI = 'upbm-idm-demo-v1';
  var I = function () { return G.IDM; };

  function hariIni(tambah) { var d = new Date(Date.now() + (tambah || 0) * 864e5 + 8 * 36e5); return d.toISOString().slice(0, 10); }
  function rawak(n) { var a = new Uint8Array(n); crypto.getRandomValues(a); return Array.prototype.map.call(a, function (x) { return ('0' + x.toString(16)).slice(-2); }).join(''); }
  function sig(m, p, j) { var s = m + '|' + p + '|' + j + '|demo', h = 2166136261; for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; } return ('00000000' + h.toString(16)).slice(-8) + 'de0de0de'; }

  function benih() {
    var S = [['YBA1001', 'SK BATU NIAH'], ['YBA1002', 'SK SUBIS'], ['YEA2001', 'SMK SUBIS']];
    var nama = [
      ['MUHAMMAD AQIL BIN ABDULLAH', 'L', 0], ['NUR AISYAH BINTI JOSEPH', 'P', 0], ['DANIEL ANAK JOHNNY', 'L', 0], ['SITI HAJAR BINTI MOHD', 'P', 0],
      ['LIM WEI JIE', 'L', 1], ['CHONG MEI LING', 'P', 1], ['ADAM HAIKAL BIN SALLEH', 'L', 1], ['FELICIA ANAK MARTIN', 'P', 1],
      ['IRFAN DANISH BIN RAZAK', 'L', 2], ['NURUL IMAN BINTI HASSAN', 'P', 2], ['JASON ANAK ROBERT', 'L', 2], ['ALYA SOFEA BINTI KAMAL', 'P', 2],
      ['HARIZ IKHWAN BIN ZAINAL', 'L', 0]
    ];
    var murid = nama.map(function (x, i) {
      return { id: I().jana('SB', 26, 101 + i), nama: x[0], jantina: x[1] === 'L' ? 'LELAKI' : 'PEREMPUAN', kod: S[x[2]][0], sekolah: S[x[2]][1],
               tahun: x[2] === 2 ? 'TINGKATAN 2' : 'TAHUN 5', token: rawak(12) };
    });
    var guru = [['CIKGU AMINAH BINTI SAID', 0], ['CIKGU LIM SIEW HUA', 1], ['CIKGU RAYMOND ANAK UNDI', 2]].map(function (x, i) {
      return { id: I().jana('SG', 26, 11 + i), nama: x[0], kod: S[x[1]][0], sekolah: S[x[1]][1] };
    });
    var kat = function (m) { return (m.kod === 'YEA2001' ? 'SM ' : 'SR ') + (m.jantina === 'LELAKI' ? 'INDIVIDU LELAKI' : 'INDIVIDU PEREMPUAN'); };
    var program = [
      { id: 'DEMO-SYARAHAN-2027', nama: 'PERTANDINGAN SYARAHAN BAHASA MELAYU PERINGKAT DAERAH', tarikh: hariIni(0), tempat: 'DEWAN SK BATU NIAH', peringkat: 'DAERAH SUBIS',
        bidang: 'BAHASA', pengelola: 'SK BATU NIAH', tahun: +hariIni(0).slice(0, 4), imbas: true,
        peserta: murid.slice(0, 12).map(function (m) { return { id: m.id, kategori: kat(m) }; }), guru: guru.map(function (g) { return g.id; }) },
      { id: 'DEMO-CATUR-2026', nama: 'KEJOHANAN CATUR PERINGKAT DAERAH 2026', tarikh: '2026-05-16', tempat: 'SMK SUBIS', peringkat: 'DAERAH SUBIS', bidang: 'SUKAN',
        pengelola: 'SMK SUBIS', tahun: 2026, imbas: false,
        peserta: [0, 1, 4, 8, 12].map(function (i) { return { id: murid[i].id, kategori: kat(murid[i]) }; }), guru: [],
        pencapaian: [{ id: murid[0].id, kategori: 'SR INDIVIDU LELAKI', tempat: 'TEMPAT KEDUA' }] },
      { id: 'DEMO-STEM-2026', nama: 'KARNIVAL STEM DAERAH SUBIS 2026', tarikh: '2026-08-22', tempat: 'SK SUBIS', peringkat: 'DAERAH SUBIS', bidang: 'STEM',
        pengelola: 'SK SUBIS', tahun: 2026, imbas: false,
        peserta: [0, 2, 5].map(function (i) { return { id: murid[i].id, kategori: 'SR BERKUMPULAN' }; }), guru: [], pencapaian: [] }
    ];
    return { v: 1, murid: murid, guru: guru, program: program, us: [{ program: 'DEMO-SYARAHAN-2027', nama: 'CIKGU URUS SETIA DEMO', pin: '123456' }],
             sesi: {}, hadir: {}, draf: {}, disahkan: {}, ttd: null, log: [] };
  }

  function baca() { try { var s = JSON.parse(localStorage.getItem(KUNCI)); if (s && s.v === 1) return s; } catch (e) {} var b = benih(); simpan(b); return b; }
  function simpan(s) { try { localStorage.setItem(KUNCI, JSON.stringify(s)); } catch (e) {} }
  function cariM(s, id) { return s.murid.filter(function (m) { return m.id === id; })[0]; }
  function cariG(s, id) { return s.guru.filter(function (g) { return g.id === id; })[0]; }
  function prog(s, id) { return s.program.filter(function (p) { return p.id === id; })[0]; }
  function sesi(s, tok) { var x = s.sesi[tok]; if (!x) throw new Error('SESI_URUS_SETIA_TAMAT'); return x; }
  function lambat() { return new Promise(function (r) { setTimeout(r, 180 + Math.random() * 220); }); }
  function gagalRangkaian() { if (G.IDM_DEMO_LUAR_TALIAN || !navigator.onLine) throw new Error('Failed to fetch'); }

  var F = {
    us_masuk: function (s, a) {
      gagalRangkaian();
      var u = s.us.filter(function (x) { return x.program === a.p_program_id && x.pin === String(a.p_pin || ''); })[0];
      if (!u) throw new Error('PIN tidak sah atau telah tamat.');
      var tok = rawak(32), p = prog(s, a.p_program_id);
      s.sesi[tok] = { program: p.id, nama: u.nama };
      return { token: tok, nama: u.nama, tamat: hariIni(2) + 'T23:59:00+08:00', program_id: p.id, nama_program: p.nama };
    },
    us_senarai: function (s, a) {
      gagalRangkaian();
      var x = sesi(s, a.p_token), p = prog(s, x.program), hadir = s.hadir[p.id] || {};
      var pes = p.peserta.map(function (q) { var m = cariM(s, q.id); return { id: m.id, j: 'MURID', n: m.nama, k: m.kod, s: m.sekolah, kt: [q.kategori] }; })
        .concat(p.guru.map(function (gid) { var g = cariG(s, gid); return { id: g.id, j: 'GURU', n: g.nama, k: g.kod, s: g.sekolah, kt: ['GURU'] }; }));
      return { program: { id: p.id, nama: p.nama, tarikh: p.tarikh, tempat: p.tempat, peringkat: p.peringkat, pengelola: p.pengelola }, urus_setia: x.nama,
               tamat: hariIni(2) + 'T23:59:00+08:00', peserta: pes,
               hadir: Object.keys(hadir).map(function (id) { return { id: id, m: hadir[id].masa, g: hadir[id].ganti }; }),
               draf: s.draf[p.id] || [], disahkan: !!s.disahkan[p.id] };
    },
    us_semak_ganti: function (s, a) {
      gagalRangkaian(); sesi(s, a.p_token);
      var m = cariM(s, a.p_id); return m ? { id: m.id, j: 'MURID', n: m.nama, k: m.kod, s: m.sekolah } : null;
    },
    us_sync: function (s, a) {
      gagalRangkaian();
      var x = sesi(s, a.p_token), p = prog(s, x.program), h = s.hadir[p.id] = s.hadir[p.id] || {}, ok = 0, tolak = [];
      (a.p_rekod || []).forEach(function (r) {
        var id = I().normId(r.id), dlm = p.peserta.some(function (q) { return q.id === id; }) || p.guru.indexOf(id) > -1;
        var ganti = !dlm && !!(cariM(s, id) || cariG(s, id));
        if (!dlm && !ganti) { tolak.push(id); return; }
        if (!h[id] || r.masa < h[id].masa) h[id] = { masa: r.masa || new Date().toISOString(), kaedah: r.kaedah, oleh: x.nama, ganti: ganti };
        ok++;
      });
      s.log.unshift({ t: new Date().toISOString(), m: 'Sync ' + ok + ' imbasan oleh ' + x.nama });
      return { diterima: ok, ditolak: tolak, masa_pelayan: new Date().toISOString() };
    },
    us_pencapaian_simpan: function (s, a) {
      gagalRangkaian();
      var x = sesi(s, a.p_token), p = prog(s, x.program), h = s.hadir[p.id] || {};
      if (s.disahkan[p.id]) throw new Error('Keputusan program ini telah disahkan. Hubungi PKK pengelola atau admin untuk pembetulan.');
      var ok = [], tolak = [];
      (a.p_entries || []).forEach(function (e) { if (h[e.id] && /^S[B]/.test(e.id)) ok.push({ kategori: e.kategori, tempat: e.tempat, id: e.id }); else tolak.push({ id: e.id, sebab: 'Tidak hadir' }); });
      s.draf[p.id] = ok;
      return { disimpan: ok.length, ditolak: tolak };
    },
    rekod_murid: function (s, a) {
      var m = s.murid.filter(function (x) { return x.token === a.p_token; })[0];
      if (!m) throw new Error('Link tidak sah atau telah dijana semula. Sila minta link terkini daripada guru kelas.');
      var akt = [];
      s.program.forEach(function (p) {
        var q = p.peserta.filter(function (z) { return z.id === m.id; })[0], hd = (s.hadir[p.id] || {})[m.id];
        var guna = p.imbas && Object.keys(s.hadir[p.id] || {}).length > 0;
        if (!q && !(hd && hd.ganti)) return;
        if (guna ? !hd : !(p.tarikh < hariIni(0))) return;
        var disahkan = !!s.disahkan[p.id];
        var pc = (p.pencapaian || []).filter(function (z) { return z.id === m.id; });
        if (p.imbas) pc = disahkan ? (s.draf_sah && s.draf_sah[p.id] || []).filter(function (z) { return z.id === m.id; }) : [];
        akt.push({ program_id: p.id, nama_program: p.nama, bidang: p.bidang, peringkat: p.peringkat, tarikh: p.tarikh, tempat: p.tempat, tahun: p.tahun,
          nama_sekolah: m.sekolah, kategori: q ? [q.kategori] : [], sistem_imbas: guna, hadir: !!hd,
          pencapaian: pc.map(function (z) { return { kategori: z.kategori, tempat: z.tempat }; }),
          sijil: guna && hd ? { rasmi: disahkan, sig: sig(m.id, p.id, 'PENYERTAAN'), sig_pencapaian: sig(m.id, p.id, 'PENCAPAIAN') } : null });
      });
      akt.sort(function (x, y) { return String(y.tarikh).localeCompare(String(x.tarikh)); });
      return { murid: { id: m.id, nama: m.nama, jantina: m.jantina, tahun_ting: m.tahun, kelas: null, status: 'AKTIF', kod_sekolah: m.kod, sekolah: m.sekolah },
               tandatangan: s.ttd, aktiviti: akt };
    },
    semak_sijil: function (s, a) {
      if (a.p_sig !== sig(a.p_murid, a.p_program, String(a.p_jenis).toUpperCase())) return { sah: false };
      var m = cariM(s, a.p_murid), p = prog(s, a.p_program); if (!m || !p || !(s.hadir[p.id] || {})[m.id]) return { sah: false };
      var tm = m.nama.split(' ').map(function (w, i) { return i ? w[0] + '***' : w; }).join(' ');
      var pc = s.disahkan[p.id] ? (s.draf_sah && s.draf_sah[p.id] || []).filter(function (z) { return z.id === m.id; }) : null;
      return { sah: true, nama: tm, program: p.nama, tarikh: p.tarikh, peringkat: p.peringkat, jenis: String(a.p_jenis).toUpperCase(), rasmi: !!s.disahkan[p.id],
               pencapaian: String(a.p_jenis).toUpperCase() === 'PENCAPAIAN' ? pc : null };
    },
    // ---- khas simulasi (panel admin tiruan) ----
    demo_keadaan: function (s) {
      var p = prog(s, 'DEMO-SYARAHAN-2027'), h = s.hadir[p.id] || {};
      return { program: p, murid: s.murid, guru: s.guru, hadir: h, draf: s.draf[p.id] || [], disahkan: !!s.disahkan[p.id], us: s.us, ttd: !!s.ttd, log: s.log.slice(0, 12) };
    },
    demo_lantik: function (s, a) {
      var pin = String(Math.floor(Math.random() * 1e6)).padStart(6, '0');
      s.us.push({ program: 'DEMO-SYARAHAN-2027', nama: String(a.nama || 'URUS SETIA').toUpperCase(), pin: pin });
      return { pin: pin };
    },
    demo_sahkan: function (s, a) {
      var pid = 'DEMO-SYARAHAN-2027';
      if (a.nilai) { s.draf_sah = s.draf_sah || {}; s.draf_sah[pid] = (s.draf[pid] || []).slice(); s.disahkan[pid] = true; }
      else { s.disahkan[pid] = false; }
      s.log.unshift({ t: new Date().toISOString(), m: a.nilai ? 'Keputusan disahkan oleh admin' : 'Pengesahan dibatalkan' });
      return true;
    },
    demo_ttd: function (s, a) { s.ttd = a.imej ? { imej: a.imej, nama: 'PEGAWAI PENDIDIKAN DAERAH', jawatan: 'PPD SUBIS' } : null; return true; },
    demo_reset: function () { var b = benih(); simpan(b); return true; }
  };

  G.IDM_DEMO = {
    rpc: function (nama, a) {
      return lambat().then(function () {
        if (!F[nama]) throw new Error('RPC ' + nama + ' tiada dalam mod demo.');
        var s = nama === 'demo_reset' ? null : baca();
        var r = F[nama](s, a || {});
        if (s) simpan(s);
        return JSON.parse(JSON.stringify(r === undefined ? null : r));
      });
    },
    keadaan: function () { return baca(); }
  };
})(window);
