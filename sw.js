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
            caches.open(STATIC).then(function (c) {
              return c.put(e.request, copy).then(function () {
                return c.keys().then(function (keys) {
                  // four builds' worth is plenty: older copies are dead weight
                  if (keys.length <= 8) return;
                  return Promise.all(keys.slice(0, keys.length - 8).map(function (k) { return c.delete(k); }));
                });
              });
            });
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
    // the shell still paints from the cache when the server is slow or asleep, but a new build
    // wins whenever the network answers quickly: that way a deploy lands on the FIRST open
    e.respondWith((async function () {
      const cached = await caches.match('/');
      const net = fetch(e.request).then(function (r) {
        if (r && r.status === 200) {
          const copy = r.clone();
          caches.open(CACHE).then(function (c) { c.put('/', copy); });
        }
        return r;
      });
      if (!cached) return net.catch(function () { return caches.match('/'); });
      const slow = new Promise(function (res) { setTimeout(function () { res(null); }, 1200); });
      const fresh = await Promise.race([net.catch(function () { return null; }), slow]);
      return fresh || cached;
    })());
    return;
  }
  e.respondWith(caches.match(e.request).then(function (hit) { return hit || fetch(e.request); }));
});
