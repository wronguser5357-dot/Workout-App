// Service Worker — Workout App
// Cache-first for own assets, stale-while-revalidate for CDN/fonts.

const CACHE = 'workout-v37';

const SHELL = [
  './',
  './index.html',
  './manifest.json',
  './styles/main.css',
  './scripts/data.js',
  './scripts/components.jsx',
  './scripts/HomeScreen.jsx',
  './scripts/ProgramScreen.jsx',
  './scripts/WorkoutScreen.jsx',
  './scripts/HistoryAndProfile.jsx',
  './scripts/App.jsx',
  './assets/icons/icon-192.png',
  './assets/icons/icon-512.png',
  './assets/icons/apple-touch-icon.png',
];

// Cache the exact pinned runtime from index.html on first install too.
// The page is not controlled yet when it first downloads React and Babel.
async function precache() {
  const cache = await caches.open(CACHE);
  await cache.addAll(SHELL.map(url => new Request(url, { cache: 'reload' })));
  const html = await (await cache.match('./index.html')).text();
  const runtime = [...html.matchAll(/<script src="(https:\/\/unpkg\.com\/[^"]+)" integrity="([^"]+)"/g)];
  await cache.addAll(runtime.map(([, url, integrity]) =>
    new Request(url, { mode: 'cors', credentials: 'omit', integrity })));
}

self.addEventListener('install', event => {
  event.waitUntil(
    precache()
      .then(() => self.skipWaiting())
  );
});

// Delete old caches on activate
self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(
        keys.filter(k => k.startsWith('workout-v') && k !== CACHE).map(k => caches.delete(k))
      ))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', event => {
  const { request } = event;
  const url = new URL(request.url);

  // Only handle GET requests
  if (request.method !== 'GET') return;

  // Own origin — cache-first, fall back to network and cache the response
  if (url.origin === location.origin) {
    event.respondWith(
      caches.match(request).then(cached => {
        if (cached) return cached;
        return fetch(request).then(response => {
          if (response.ok) {
            const clone = response.clone();
            caches.open(CACHE).then(cache => cache.put(request, clone));
          }
          return response;
        });
      })
    );
    return;
  }

  // CDN (unpkg) and Google Fonts — stale-while-revalidate
  const isCDN = url.hostname === 'unpkg.com'
    || url.hostname === 'fonts.googleapis.com'
    || url.hostname === 'fonts.gstatic.com';

  if (isCDN) {
    event.respondWith(
      caches.open(CACHE).then(cache =>
        cache.match(request).then(cached => {
          const fetchPromise = fetch(request).then(response => {
            if (response.ok) cache.put(request, response.clone());
            return response;
          }).catch(() => cached); // offline fallback: serve stale
          return cached || fetchPromise;
        })
      )
    );
  }
});
