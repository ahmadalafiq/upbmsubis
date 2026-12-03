// Service worker halaman imbasan (skop /scan). Simpan cangkerang halaman + pustaka supaya imbasan berfungsi LUAR TALIAN.
// Data peserta & imbasan disimpan oleh scan.js dalam localStorage (bukan di sini). Naikkan VERSI bila fail berubah.
const VERSI = 'upbm-scan-v1';
const ASET = ['/scan.html', '/scan.webmanifest', '/idm/idm.css', '/idm/idm-lib.js', '/idm/demo.js', '/idm/scan.js', '/idm/vendor/jsQR.js',
  '/idm/ikon.svg', '/idm/ikon-192.png', 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSI).then((c) => Promise.all(ASET.map((u) =>
    fetch(u, { mode: u.startsWith('http') ? 'no-cors' : 'same-origin', cache: 'reload' }).then((r) => c.put(u, r)).catch(() => {})))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((x) => x.startsWith('upbm-scan-') && x !== VERSI).map((x) => caches.delete(x)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;                              // RPC Supabase (POST) terus ke rangkaian
  const url = new URL(req.url);
  if (url.hostname.endsWith('supabase.co')) return;
  if (url.origin === location.origin && url.pathname === '/scan.html') {
    // Rangkaian dahulu (versi terkini), sandaran cache bila luar talian — abaikan ?p=… semasa padanan.
    e.respondWith(fetch(req).then((r) => { const k = r.clone(); caches.open(VERSI).then((c) => c.put('/scan.html', k)); return r; })
      .catch(() => caches.match('/scan.html')));
    return;
  }
  e.respondWith(caches.match(req.url).then((c) => c || fetch(req).then((r) => {
    if (r.ok && (url.origin === location.origin || url.hostname === 'cdn.jsdelivr.net')) { const k = r.clone(); caches.open(VERSI).then((ca) => ca.put(req.url, k)); }
    return r;
  })));
});
