// e-SIJIL UPBM Subis — enjin lukisan dialih daripada repo `sistem-jana-sijil` (web/index.html: drawBox/drawCert),
// guna template yang SAMA (sijil/templates/*.pdf + *.json + sijil/fonts/). Tambahan di sini:
//   * tera air "SEMENTARA — MENUNGGU PENGESAHAN PPD" bila keputusan belum disahkan
//   * imej tandatangan pegawai (hanya bila disahkan & tetapan tandatangan diaktifkan admin)
//   * QR pengesahan (?sijil=…) di bahagian bawah
// Pustaka: pdf-lib + fontkit dimuat bila perlu (sama versi seperti sistem-jana-sijil).
(function (G) {
  'use strict';
  var LINE_FACTOR = 1.15, INSET_PT = 7.2, FONT_SUBSET = true;
  var LIB = [
    'https://unpkg.com/pdf-lib@1.17.1/dist/pdf-lib.min.js',
    'https://unpkg.com/@pdf-lib/fontkit@1.1.1/dist/fontkit.umd.min.js'
  ];
  var cache = {}, libJanji = null;

  var dimuat = {};
  function muatSkrip(src) {
    if (dimuat[src]) return dimuat[src];
    return dimuat[src] = new Promise(function (ok, gagal) {
      var s = document.createElement('script'); s.src = src; s.onload = ok;
      s.onerror = function () { gagal(new Error('Gagal memuat ' + src)); }; document.head.appendChild(s);
    });
  }
  function muatLib() {
    if (G.PDFLib && G.fontkit) return Promise.resolve();
    return libJanji || (libJanji = LIB.reduce(function (p, s) { return p.then(function () { return muatSkrip(s); }); }, Promise.resolve()));
  }
  function ambil(url, jenis) {
    return fetch(url, { cache: 'force-cache' }).then(function (r) {
      if (!r.ok) throw new Error('Gagal memuat ' + url);
      return jenis === 'json' ? r.text().then(function (t) { return JSON.parse(t.replace(/^﻿/, '')); }) : r.arrayBuffer();
    });
  }
  function pek(k) {
    if (!cache[k]) {
      cache[k] = ambil('/sijil/templates/' + k + '.json', 'json').then(function (layout) {
        var ff = layout.fontFiles || {}, kunci = Object.keys(ff);
        return Promise.all([ambil('/sijil/templates/' + k + '.pdf')].concat(kunci.map(function (x) { return ambil('/sijil/' + ff[x]); })))
          .then(function (b) {
            var fonts = {}; kunci.forEach(function (x, i) { fonts[x] = b[i + 1]; });
            return { layout: layout, pdf: b[0], fonts: fonts };
          });
      }).catch(function (e) { delete cache[k]; throw e; });
    }
    return cache[k];
  }

  // ---- disalin daripada sistem-jana-sijil (tanpa perubahan logik) ----
  function fontKey(family, bold, italic) { return family + '|' + (bold ? '1' : '0') + (italic ? '1' : '0'); }
  function standardFont(family, b, i) {
    var f = String(family || '').toLowerCase(), F = PDFLib.StandardFonts;
    if (/times|georgia|garamond|playfair|cinzel|cormorant|serif/.test(f) && !/sans/.test(f))
      return b && i ? F.TimesRomanBoldItalic : b ? F.TimesRomanBold : i ? F.TimesRomanItalic : F.TimesRoman;
    return b && i ? F.HelveticaBoldOblique : b ? F.HelveticaBold : i ? F.HelveticaOblique : F.Helvetica;
  }
  function normValues(row) {
    var v = {}; Object.keys(row).forEach(function (k) { v[k.replace(/[\s_]+/g, '').toUpperCase()] = String(row[k] == null ? '' : row[k]).trim(); }); return v;
  }
  var KEEP_UPPER = /^(SK|SJK|SJKC|SJKT|SMK|SMKA|SMJK|SMS|SM|SR|SRA|SABK|KV|MRSM|SBP|PPD|JPN|KPM|ID|II|III|IV|VI|VII|VIII|IX|XI|XII)$/;
  var KEEP_LOWER = /^(bin|binti|binte|bt|bte|b\.|a\/l|a\/p|anak|ak|dan|di|van|de|der|da)$/;
  function isScriptFont(f) { return /vibes|script|brush|pinyon|parisienne|allura/i.test(String(f || '')); }
  function toTitleCase(s) {
    return String(s).split(/(\s+)/).map(function (w, i) {
      if (/^\s+$/.test(w) || !w) return w;
      var up = w.toUpperCase(), lo = w.toLowerCase();
      if (KEEP_UPPER.test(up.replace(/[(),.]/g, ''))) return up;
      if (i > 0 && KEEP_LOWER.test(lo)) return lo;
      return lo.replace(/(^|[-@\/'(])(\p{L})/gu, function (m, a, b) { return a + b.toUpperCase(); });
    }).join('');
  }
  function fillText(text, vals, titleCase) {
    return String(text).replace(/<<\s*([^<>]+?)\s*>>/g, function (m, k) {
      var v = vals[k.replace(/[\s_]+/g, '').toUpperCase()]; v = v == null ? '' : v; return titleCase ? toTitleCase(v) : v;
    });
  }
  function safeText(font, s) {
    try { font.encodeText(s); return s; } catch (e) {}
    return Array.from(s).map(function (c) { try { font.encodeText(c); return c; } catch (e) { return '?'; } }).join('');
  }
  function wrapText(text, font, size, maxW, sep, noWrap) {
    var out = [], fits = true; sep = sep || ' ';
    String(text).split(/[\u000b\n]/).forEach(function (seg) {
      seg = safeText(font, seg);
      var words = seg.split(/\s+/).filter(Boolean), cur = '';
      if (!words.length) { out.push(''); return; }
      if (noWrap) { var one = words.join(sep); if (font.widthOfTextAtSize(one, size) > maxW) fits = false; out.push(one); return; }
      words.forEach(function (w) {
        var cand = cur ? cur + sep + w : w;
        if (font.widthOfTextAtSize(cand, size) <= maxW) cur = cand;
        else { if (cur) out.push(cur); cur = w; if (font.widthOfTextAtSize(w, size) > maxW) fits = false; }
      });
      out.push(cur);
    });
    return { lines: out, fits: fits };
  }
  function planLines(paras, k, maxW, noWrap) {
    var lines = [], y = 0, fits = true;
    paras.forEach(function (it, i) {
      var p = it.p, size = p.size * k, lineH = size * LINE_FACTOR * (p.lineSpacing || 100) / 100;
      if (i > 0) y += (p.spaceAbove || 0) * k;
      var script = isScriptFont(p.font);
      var wr = wrapText(it.text, it.font, size, script ? maxW * 0.86 : maxW, script ? '  ' : ' ', noWrap);
      if (!wr.fits) fits = false;
      wr.lines.forEach(function (t) { lines.push({ text: t, font: it.font, size: size, lineH: lineH, top: y, p: p }); y += lineH; });
      y += (p.spaceBelow || 0) * k;
    });
    return { lines: lines, height: y, fits: fits };
  }
  function hexRgb(hex) {
    var m = /^#?([0-9a-f]{6})$/i.exec(hex || ''), n = m ? parseInt(m[1], 16) : 0;
    return PDFLib.rgb(((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255);
  }
  async function drawBox(page, box, vals, getFont, layout) {
    var sx = page.getWidth() / layout.pageW, sy = page.getHeight() / layout.pageH, ph = page.getHeight();
    var bx = box.x * sx, by = box.y * sy, bw = box.w * sx, bh = box.h * sy;
    var ins = box.inset || [INSET_PT, INSET_PT, INSET_PT, INSET_PT];
    var ix = ins[0] * sx, iy = ins[1] * sy, ixr = ins[2] * sx, iyb = ins[3] * sy;
    var innerW = Math.max(10, bw - ix - ixr), innerH = Math.max(10, bh - iy - iyb);
    var paras = [];
    for (var i = 0; i < box.paragraphs.length; i++) {
      var p = box.paragraphs[i];
      paras.push({ p: p, font: await getFont(p), text: fillText(p.text, vals, isScriptFont(p.font)) });
    }
    var scale = 1, plan, single = box.paragraphs.length === 1;
    if (single) {
      for (var t1 = 0; t1 < 12; t1++) { plan = planLines(paras, scale * sx, innerW, true); if (plan.fits && plan.height <= innerH + 0.5) break; scale *= 0.96; }
    }
    if (!single || !(plan.fits && plan.height <= innerH + 0.5)) {
      scale = 1;
      for (var t = 0; t < 80; t++) { plan = planLines(paras, scale * sx, innerW); if ((plan.fits && plan.height <= innerH + 0.5) || scale < 0.15) break; scale *= 0.95; }
    }
    var y0 = box.valign === 'MIDDLE' ? by + (bh - plan.height) / 2 : box.valign === 'BOTTOM' ? by + bh - iyb - plan.height : by + iy;
    plan.lines.forEach(function (l) {
      if (!l.text) return;
      var asc = l.font.heightAtSize(l.size, { descender: false }), full = l.font.heightAtSize(l.size);
      var baseline = y0 + l.top + (l.lineH - full) / 2 + asc, w = l.font.widthOfTextAtSize(l.text, l.size), x = bx + ix;
      if (l.p.align === 'CENTER') x += (innerW - w) / 2; else if (l.p.align === 'END') x += innerW - w;
      var color = hexRgb(l.p.color);
      page.drawText(l.text, { x: x, y: ph - baseline, size: l.size, font: l.font, color: color });
      if (l.p.underline) {
        var uy = ph - baseline - l.size * 0.12;
        page.drawLine({ start: { x: x, y: uy }, end: { x: x + w, y: uy }, thickness: Math.max(0.5, l.size * 0.05), color: color });
      }
    });
  }
  // ---- tamat salinan ----

  function kategoriSekolah(namaSekolah) {
    var s = String(namaSekolah || '').toUpperCase().trim();
    if (/^(SMJK|SMKA|SMK|SMS|SM|SEKOLAH MENENGAH|KOLEJ)\b/.test(s)) return 'SEKOLAH MENENGAH';
    if (/^(SJKC|SJKT|SJK|SK|SKM|SEKOLAH KEBANGSAAN|SEKOLAH JENIS KEBANGSAAN|SEKOLAH RENDAH)\b/.test(s)) return 'SEKOLAH RENDAH';
    return '';
  }

  var JENIS = {
    PENYERTAANPESERTA:  { label: 'Penyertaan Peserta',      nama: 'NAMA PESERTA', fail: ['NAMA SEKOLAH'] },
    PENYERTAANSEKOLAH:  { label: 'Penyertaan Sekolah',      nama: 'NAMA SEKOLAH', fail: [] },
    URUSETIAPEMBIMBING: { label: 'Guru Pembimbing / Urus Setia', nama: 'NAMA GURU', fail: ['PERANAN'] },
    PENGELOLAHAKIM:     { label: 'Pengelola / Hakim',       nama: 'NAMA',         fail: ['PERANAN'] },
    PENCAPAIANPESERTA:  { label: 'Pencapaian Peserta',      nama: 'NAMA PESERTA', fail: ['PENCAPAIAN'] },
    PENCAPAIANKUMPULAN: { label: 'Pencapaian Kumpulan',     nama: 'NAMA PESERTA', fail: ['KATEGORI', 'PENCAPAIAN'] }
  };
  function teksPeringkat(p) { p = String(p || '').trim().toUpperCase(); return !p ? '' : /^PERINGKAT\b/.test(p) ? p : 'PERINGKAT ' + p; }

  // Lukis satu sijil ke dalam `doc` (halaman baharu). row = medan template (NAMA PESERTA, NAMA SEKOLAH, …).
  // tambahan = { rasmi:bool (false -> tera air SEMENTARA), tandatangan:{imej}, urlSemak }
  async function lukis(doc, k, row, tambahan) {
    tambahan = tambahan || {};
    var pk = await pek(k);
    if (!doc.__emb) doc.__emb = {};
    if (!doc.__emb[k]) { var tpl = await PDFLib.PDFDocument.load(pk.pdf); doc.__emb[k] = (await doc.embedPdf(tpl, [0]))[0]; }
    if (!doc.__fonts) { doc.registerFontkit(G.fontkit); doc.__fonts = {}; }
    var e = doc.__emb[k], page = doc.addPage([e.width, e.height]);
    page.drawPage(e, { x: 0, y: 0, width: e.width, height: e.height });
    var getFont = function (p) {
      var key = fontKey(p.font, p.bold, p.italic);
      if (!doc.__fonts[key]) doc.__fonts[key] = pk.fonts[key]
        ? doc.embedFont(pk.fonts[key], { subset: FONT_SUBSET }).catch(function () { return doc.embedFont(standardFont(p.font, p.bold, p.italic)); })
        : doc.embedFont(standardFont(p.font, p.bold, p.italic));
      return doc.__fonts[key];
    };
    var r = Object.assign({}, row);
    if (!r['KATEGORI SEKOLAH']) r['KATEGORI SEKOLAH'] = kategoriSekolah(r['NAMA SEKOLAH']);
    r['PERINGKAT'] = teksPeringkat(r['PERINGKAT']);
    var vals = normValues(r);
    for (var i = 0; i < pk.layout.boxes.length; i++) { var b = pk.layout.boxes[i]; if (b.page === 0) await drawBox(page, b, vals, getFont, pk.layout); }

    var W = page.getWidth(), H = page.getHeight(), sx = W / pk.layout.pageW, sy = H / pk.layout.pageH;
    if (!doc.__std) doc.__std = { b: await doc.embedFont(PDFLib.StandardFonts.HelveticaBold), r: await doc.embedFont(PDFLib.StandardFonts.Helvetica) };
    var helv = doc.__std.b, helvR = doc.__std.r;
    // Tandatangan — di atas garisan nama pegawai (kanan bawah template).
    if (tambahan.rasmi !== false && tambahan.tandatangan && /^data:image\/png;base64,/.test(tambahan.tandatangan.imej || '')) {
      try {
        if (!doc.__ttd) doc.__ttd = await doc.embedPng(tambahan.tandatangan.imej);
        var png = doc.__ttd, bw = 170 * sx, bh = 60 * sy, s = Math.min(bw / png.width, bh / png.height);
        page.drawImage(png, { x: 418 * sx - png.width * s / 2, y: H - 722 * sy, width: png.width * s, height: png.height * s });
      } catch (er) { console.warn('Tandatangan gagal dibenam:', er); }
    }
    // QR pengesahan (tengah bawah)
    if (tambahan.urlSemak && G.qrcode) {
      var q = G.qrcode(0, 'M'); q.addData(tambahan.urlSemak); q.make();
      var n = q.getModuleCount(), sz = 52 * sx, cell = sz / n, qx = 271 * sx, qy = H - 812 * sy;
      page.drawRectangle({ x: qx - 3, y: qy - 3, width: sz + 6, height: sz + 6, color: PDFLib.rgb(1, 1, 1) });
      for (var rr = 0; rr < n; rr++) for (var c = 0; c < n; c++) if (q.isDark(rr, c))
        page.drawRectangle({ x: qx + c * cell, y: qy + (n - 1 - rr) * cell, width: cell + 0.05, height: cell + 0.05, color: PDFLib.rgb(0.08, 0.1, 0.2) });
      var cap = 'Imbas untuk semak ketulenan';
      page.drawText(cap, { x: qx + sz / 2 - helvR.widthOfTextAtSize(cap, 5.5) / 2, y: qy - 9, size: 5.5, font: helvR, color: PDFLib.rgb(0.3, 0.3, 0.4) });
    }
    // Tera air sementara
    if (tambahan.rasmi === false) {
      var t1 = 'SEMENTARA', t2 = 'SIJIL SEMENTARA — MENUNGGU PENGESAHAN PPD', fs = 84, wt = helv.widthOfTextAtSize(t1, fs), a = 35 * Math.PI / 180;
      page.drawText(t1, { x: W / 2 - (wt / 2) * Math.cos(a) + (fs * 0.35) * Math.sin(a), y: H / 2 - (wt / 2) * Math.sin(a) - (fs * 0.35) * Math.cos(a),
        size: fs, font: helv, color: PDFLib.rgb(0.75, 0.1, 0.1), opacity: 0.12, rotate: PDFLib.degrees(35) });
      page.drawText(t2, { x: W / 2 - helv.widthOfTextAtSize(t2, 8) / 2, y: tambahan.urlSemak ? H - 812 * sy + 52 * sx + 7 : 26 * sy, size: 8, font: helv, color: PDFLib.rgb(0.7, 0.12, 0.12) });
    }
    return page;
  }

  // Satu sijil (halaman ibu bapa). d = { jenis:'PENYERTAAN'|'PENCAPAIAN', nama, sekolah, program, peringkat, tahun, pencapaian, rasmi, urlSemak, tandatangan }
  async function jana(d) {
    await muatLib();
    var k = d.jenis === 'PENCAPAIAN' ? 'PENCAPAIANPESERTA' : 'PENYERTAANPESERTA';
    var doc = await PDFLib.PDFDocument.create();
    await lukis(doc, k, { 'NAMA PESERTA': d.nama, 'NAMA SEKOLAH': d.sekolah, 'NAMA PROGRAM': d.program, 'PENCAPAIAN': d.pencapaian || '',
      'PERINGKAT': d.peringkat, 'TAHUN': d.tahun || '' }, { rasmi: !!d.rasmi, tandatangan: d.tandatangan, urlSemak: d.urlSemak });
    doc.setTitle((d.jenis === 'PENCAPAIAN' ? 'Sijil Pencapaian' : 'Sijil Penyertaan') + ' - ' + d.nama);
    doc.setProducer('UPBM Subis e-Sijil');
    return doc.save();
  }

  function namaFail(s) { return String(s || '').replace(/[\/\\:*?"<>|]/g, '').replace(/\s+/g, ' ').trim() || 'TANPA_NAMA'; }

  // Jana pukal -> ZIP (JENIS/SEKOLAH/fail.pdf + _CETAK_GABUNGAN/JENIS.pdf). jobs = [{k, row}]
  async function janaZip(jobs, tambahan, kemajuan) {
    await muatLib();
    if (!G.JSZip) await muatSkrip('https://cdnjs.cloudflare.com/ajax/libs/jszip/3.10.1/jszip.min.js');
    var zip = new G.JSZip(), guna = {}, bil = {}, ralat = [], gabung = {};
    for (var i = 0; i < jobs.length; i++) {
      var j = jobs[i], cfg = JENIS[j.k];
      if (kemajuan) kemajuan(i, jobs.length, cfg.label);
      try {
        var doc = await PDFLib.PDFDocument.create();
        await lukis(doc, j.k, j.row, tambahan);
        var bah = [j.k, namaFail(j.row[cfg.nama])];
        cfg.fail.forEach(function (f) { if (j.row[f]) bah.push(namaFail(j.row[f])); });
        var asas = j.k + (j.row['NAMA SEKOLAH'] && j.k !== 'PENYERTAANSEKOLAH' ? '/' + namaFail(j.row['NAMA SEKOLAH']) : '') + '/' + bah.join('_').slice(0, 150), p = asas + '.pdf', n = 1;
        while (guna[p.toLowerCase()]) p = asas + '_' + (++n) + '.pdf';
        guna[p.toLowerCase()] = 1;
        zip.file(p, await doc.save());
        if (!gabung[j.k]) gabung[j.k] = await PDFLib.PDFDocument.create();
        await lukis(gabung[j.k], j.k, j.row, tambahan);
        bil[j.k] = (bil[j.k] || 0) + 1;
      } catch (e) { ralat.push(cfg.label + ' — ' + (j.row[cfg.nama] || '?') + ': ' + (e && e.message || e)); }
      if (i % 3 === 2) await new Promise(function (r) { setTimeout(r, 0); });
    }
    var kk = Object.keys(gabung);
    for (var x = 0; x < kk.length; x++) zip.file('_CETAK_GABUNGAN/' + kk[x] + '.pdf', await gabung[kk[x]].save());
    var blob = await zip.generateAsync({ type: 'blob', compression: 'STORE' });
    return { blob: blob, bil: bil, ralat: ralat };
  }

  G.IDM_SIJIL = { jana: jana, janaZip: janaZip, lukis: lukis, JENIS: JENIS, muatLib: muatLib, toTitleCase: toTitleCase, kategoriSekolah: kategoriSekolah };
})(window);
