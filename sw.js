const CACHE_NAME = 'climoscope-v4';

const PRECACHE_URLS = [
  './index.html',
  './css/style.css',
  './js/app.js',
  './manifest.json',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './fonts/Fraunces-Latin.woff',
  './fonts/IBMPlexMono-Regular.woff',
  './fonts/IBMPlexMono-Medium.woff',
  './fonts/IBMPlexMono-SemiBold.woff',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(PRECACHE_URLS))
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key)))
    )
  );
  self.clients.claim();
});

// Only handles the app shell (same-origin, GET). Weather/geocoding requests
// go straight to the network so data is never served stale from cache.
//
// Network-first, cache as fallback: this way the app shell always picks up
// the latest deploy on the next load while online, and only falls back to
// the cached copy when there's no connection. (A cache-first strategy would
// need a CACHE_NAME bump on every app-shell change to ever show updates.)
//
// The page itself is always stored as index.html: its URL carries the current
// city (?lat=&lon=&name=), so caching by URL would keep one copy per city.
const SCOPE_PATH = new URL('./', self.location).pathname;

self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin || request.method !== 'GET') return;

  const isPage = url.pathname === SCOPE_PATH || url.pathname === `${SCOPE_PATH}index.html`;
  if (request.mode === 'navigate' && !isPage) return; // some other file opened directly
  const cacheKey = isPage ? './index.html' : request;

  event.respondWith(
    fetch(request)
      .then((response) => {
        if (response.ok) {
          const clone = response.clone();
          event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.put(cacheKey, clone)));
        }
        return response;
      })
      .catch(() => caches.match(cacheKey).then((cached) => cached || Response.error()))
  );
});
