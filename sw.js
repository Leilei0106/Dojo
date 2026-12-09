// Service Worker für Lennox Dojo - macht App offline-fähig
const CACHE_NAME = 'lennox-dojo-v2';
const ASSETS = [
  './',
  './index.html',
  './klotzfall.html',
  './gipfelsprung.html',
  './manifest.json',
  './icon-192.png',
  './icon-512.png'
];

// Bei Installation: Alle Dateien cachen
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(ASSETS))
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

// Bei Anfrage: Erst Cache, dann Netzwerk
self.addEventListener('fetch', (event) => {
  event.respondWith(
    caches.match(event.request).then((cached) => {
      return cached || fetch(event.request).catch(() => caches.match('./index.html'));
    })
  );
});
