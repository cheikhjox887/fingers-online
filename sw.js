// Fingers service worker: shell cached, API always live, updates take over on open.
const CACHE = 'fingers-v4';
// the app's own files live in a cache that survives builds: only a real content change refetches them
const STATIC = 'fingers-static-v2';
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
      return Promise.all(keys.filter(function (k) { return k !== CACHE && k !== STATIC; }).map(function (k) { return caches.delete(k); }));
    }).then(function () { return self.clients.claim(); })
  );
});

self.addEventListener('fetch', function (e) {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin || url.pathname.indexOf('/api/') === 0) return;
  if (url.pathname === '/app.css' || url.pathname === '/app.js') {
    // the stylesheet and the app script are stamped with the build hash: the cache key is the
    // whole stamped URL, so a new build can never be served yesterday's script from a stale entry
    e.respondWith(
      caches.match(e.request).then(function (hit) {
        const net = fetch(e.request).then(function (r) {
          if (r && r.status === 200) {
            const copy = r.clone();
            caches.open(STATIC).then(function (c) { c.put(e.request, copy); });
          }
          return r;
        }).catch(function () { return hit; });
        if (hit) { e.waitUntil(net.catch(function () {})); return hit; }
        return net;
      })
    );
    return;
  }
  if (url.pathname === '/' || url.pathname === '/index.html') {
    // the shell opens from the cache immediately and refreshes behind the scenes: an asleep
    // server no longer makes the page wait, and a new build still lands on the next open
    e.respondWith(
      caches.match('/').then(function (hit) {
        const net = fetch(e.request).then(function (r) {
          if (r && r.status === 200) {
            const copy = r.clone();
            caches.open(CACHE).then(function (c) { c.put('/', copy); });
          }
          return r;
        }).catch(function () { return hit; });
        if (hit) { e.waitUntil(net.catch(function () {})); return hit; }
        return net;
      })
    );
    return;
  }
  e.respondWith(caches.match(e.request).then(function (hit) { return hit || fetch(e.request); }));
});
