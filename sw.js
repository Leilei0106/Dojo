// Service Worker für Lennox Dojo - macht App offline-fähig
// Strategie: erst Netzwerk (immer die neueste Version), bei fehlendem Internet der Cache.
const CACHE_NAME = 'lennox-dojo-v6';
const ASSETS = [
  './',
  './index.html',
  './klotzfall.html',
  './gipfelsprung.html',
  './flipper.html',
  './dojo-fx.js',
  './manifest.json',
  './icon-192.png',
  './icon-512.png',
  './maskable-192.png',
  './maskable-512.png',
  './apple-touch-icon.png',
  './favicon.ico',
  './favicon-32.png',
  './icon.svg'
];

// Bei Installation: Alle Dateien frisch vom Server holen und cachen
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) =>
      cache.addAll(ASSETS.map((u) => new Request(u, { cache: 'reload' })))
    )
  );
  self.skipWaiting();
});

// Bei Aktivierung: Alte Caches löschen
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))
      )
    )
  );
  self.clients.claim();
});

// Bei Anfrage: Erst Netzwerk, dann Cache (offline)
self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const sameOrigin = new URL(req.url).origin === self.location.origin;
  event.respondWith(
    fetch(sameOrigin ? new Request(req, { cache: 'no-cache' }) : req)
      .then((res) => {
        if (sameOrigin && res.ok) {
          const copy = res.clone();
          caches.open(CACHE_NAME).then((c) => c.put(req, copy));
        }
        return res;
      })
      .catch(() =>
        caches.match(req).then((c) => c || (req.mode === 'navigate' ? caches.match('./index.html') : undefined))
      )
  );
});
