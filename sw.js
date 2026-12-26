// Fingers service worker: shell cached, API always live, updates take over on open.
const CACHE = 'fingers-v2';
const SHELL = ['/', '/manifest.webmanifest', '/icon192.png', '/icon512.png', '/appleicon.png', '/rubik-latin.woff2',
  '/ibm-plex-sans-arabic-400-ar.woff2', '/ibm-plex-sans-arabic-600-ar.woff2', '/ibm-plex-sans-arabic-700-ar.woff2',
  '/almarai-400-ar.woff2', '/almarai-700-ar.woff2', '/almarai-800-ar.woff2'];

self.addEventListener('install', function (e) {
  self.skipWaiting();
  e.waitUntil(caches.open(CACHE).then(function (c) { return c.addAll(SHELL).catch(function () {}); }));
});

self.addEventListener('activate', function (e) {
  e.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.filter(function (k) { return k !== CACHE; }).map(function (k) { return caches.delete(k); }));
    }).then(function () { return self.clients.claim(); })
  );
});

self.addEventListener('fetch', function (e) {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin || url.pathname.indexOf('/api/') === 0) return;
  if (url.pathname === '/' || url.pathname === '/index.html') {
    // network first for the shell, so a new build lands as soon as the server has it
    e.respondWith(
      fetch(e.request).then(function (r) {
        const copy = r.clone();
        caches.open(CACHE).then(function (c) { c.put('/', copy); });
        return r;
      }).catch(function () { return caches.match('/'); })
    );
    return;
  }
  e.respondWith(caches.match(e.request).then(function (hit) { return hit || fetch(e.request); }));
});
