// Pustaka berkongsi halaman ID MURID (scan.html, rekod.html, simulasi.html) — skrip klasik, global `IDM`.
// Mod: 'live' (Supabase, RPC sebenar) atau 'demo' (?demo=1: backend tiruan dalam pelayar — untuk simulasi tanpa pangkalan data).
(function (G) {
  'use strict';
  var SUPABASE_URL = 'https://pztuvriqjgfwczkuguky.supabase.co';
  var SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InB6dHV2cmlxamdmd2N6a3VndWt5Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODQxNDY4NjksImV4cCI6MjA5OTcyMjg2OX0.k6Y84-6C4pD7xXSD7gaVGBiVimhKi6eNjQ3H-DrVQqY';

  var qs = new URLSearchParams(location.search);
  var demo = qs.get('demo') === '1' || /\/simulasi\.html$/.test(location.pathname);

  // ---------- ID: format + digit semak Luhn (sama seperti _luhn_digit / _idm_sah dalam SQL) ----------
  function luhnDigit(d) {
    d = String(d || '').replace(/\D/g, ''); var s = 0, dbl = true;
    for (var i = d.length - 1; i >= 0; i--) { var x = +d[i]; if (dbl) { x *= 2; if (x > 9) x -= 9; } s += x; dbl = !dbl; }
    return (10 - s % 10) % 10;
  }
  function normId(v) {
    var s = String(v || '').trim().toUpperCase().replace(/[\s_]+/g, '');
    var m = /^(S[BG])-?(\d{2})-?(\d{5})-?(\d)$/.exec(s);
    if (m) return m[1] + '-' + m[2] + '-' + m[3] + '-' + m[4];
    if (/^ID-[0-9A-F]{16}$/.test(s)) return 'ID-' + s.slice(3).toLowerCase();
    // QR kad: https://…/scan.html?id=SB-26-00057-4 atau teks bebas yang mengandungi ID
    var m2 = /(S[BG])-(\d{2})-(\d{5})-(\d)/.exec(s);
    return m2 ? m2[0] : s;
  }
  function idSah(id) {
    var m = /^S[BG]-(\d{2})-(\d{5})-(\d)$/.exec(id || ''); return !!m && luhnDigit(m[1] + m[2]) === +m[3];
  }
  function jana(awalan, yy, n) { var b = String(yy).padStart(2, '0') + String(n).padStart(5, '0'); return awalan + '-' + b.slice(0, 2) + '-' + b.slice(2) + '-' + luhnDigit(b); }

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function tarikh(d) {
    if (!d) return '—'; var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(d)); if (!m) return String(d);
    var bl = ['Jan', 'Feb', 'Mac', 'Apr', 'Mei', 'Jun', 'Jul', 'Ogo', 'Sep', 'Okt', 'Nov', 'Dis'];
    return (+m[3]) + ' ' + bl[+m[2] - 1] + ' ' + m[1];
  }
  function tajuk(s) { return G.IDM_SIJIL ? G.IDM_SIJIL.toTitleCase(s) : String(s || ''); }

  // ---------- Klien RPC ----------
  var sb = null;
  function klien() {
    if (!sb) {
      if (!G.supabase) throw new Error('Pustaka Supabase belum dimuat.');
      sb = G.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY, { auth: { persistSession: false } });
    }
    return sb;
  }
  function rpc(nama, args) {
    if (demo) {
      if (!G.IDM_DEMO) return Promise.reject(new Error('Mod demo belum dimuat.'));
      return G.IDM_DEMO.rpc(nama, args || {});
    }
    return klien().rpc(nama, args || {}).then(function (r) {
      if (r.error) throw new Error(r.error.message || String(r.error));
      return r.data;
    });
  }

  function qrSvg(teks, saiz) {
    if (!G.qrcode) return '';
    var q = G.qrcode(0, 'M'); q.addData(teks); q.make();
    return q.createSvgTag({ cellSize: saiz || 3, margin: 1, scalable: true });
  }
  function urlAsas() { return location.origin; }
  function urlRekod(token) { return urlAsas() + '/rekod.html?t=' + encodeURIComponent(token) + (demo ? '&demo=1' : ''); }
  function urlScan(programId) { return urlAsas() + '/scan.html?p=' + encodeURIComponent(programId) + (demo ? '&demo=1' : ''); }

  G.IDM = {
    demo: demo, qs: qs, rpc: rpc, luhnDigit: luhnDigit, normId: normId, idSah: idSah, jana: jana,
    esc: esc, tarikh: tarikh, tajuk: tajuk, qrSvg: qrSvg, urlRekod: urlRekod, urlScan: urlScan
  };
})(window);
