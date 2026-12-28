/* Erst Netz, dann Speicher: Updates kommen sofort an, offline läuft die letzte Fassung. */
const CACHE = 'smart-home-v1';
const FILES = ['./', 'index.html', 'style.css', 'store.js', 'adapters.js', 'app.js', 'manifest.webmanifest', 'fonts/familjen-grotesk.woff2', 'icons/icon-192.png', 'icons/icon-512.png'];
self.addEventListener('install', (e) => e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener('activate', (e) => e.waitUntil(
  caches.keys().then((keys) => Promise.all(keys.filter((k) => k.startsWith('smart-home-') && k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(
    fetch(e.request).then((res) => {
      if (res.ok) { const copy = res.clone(); e.waitUntil(caches.open(CACHE).then((c) => c.put(e.request, copy))); }
      return res;
    }).catch(() => caches.open(CACHE).then((c) => c.match(e.request, { ignoreSearch: true })).then((hit) => hit || Response.error())));
});
