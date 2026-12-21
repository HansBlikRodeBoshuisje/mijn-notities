'use strict';
const CACHE_PREFIX = 'mijn-notities-app-';
const CACHE = CACHE_PREFIX + '1.0.0';
const FILES = ['./', './index.html', './style.css', './store.js', './app.js',
  './manifest.webmanifest', './icons/icon-192.png', './icons/icon-512.png', './icons/icon-maskable.png'];
const SCOPE = self.registration.scope;
const ALLOWED = new Set(FILES.map(path => new URL(path, SCOPE).href));
self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    await cache.addAll(FILES.map(url => new Request(new URL(url, SCOPE), { cache: 'reload' })));
    await self.skipWaiting();
  })());
});
self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) {
      if (key.startsWith(CACHE_PREFIX) && key !== CACHE) await caches.delete(key);
    }
    await self.clients.claim();
  })());
});
self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET' || !ALLOWED.has(req.url)) return;
  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const cached = await cache.match(req);
    return cached || fetch(req);
  })());
});
