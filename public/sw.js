'use strict';

const CACHE_NAME = 'dressform-shell-v2';

self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key.startsWith('dressform-') && key !== CACHE_NAME)
            .map((key) => caches.delete(key))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;

  // Strict bypass: non-GET requests always go straight to the network
  if (req.method !== 'GET') return;

  let url;
  try {
    url = new URL(req.url);
  } catch {
    return;
  }

  // Strict bypass: cross-origin, API endpoints, uploads, and the SW script itself
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith('/api/')) return;
  if (url.pathname.startsWith('/uploads/')) return;
  if (url.pathname === '/sw.js') return;

  // Strict network-first for app shell assets; cache only clean 200 basic non-redirected responses
  event.respondWith(
    (async () => {
      try {
        const response = await fetch(req);
        if (
          response &&
          response.ok &&
          response.status === 200 &&
          response.type === 'basic' &&
          !response.redirected
        ) {
          const copy = response.clone();
          caches
            .open(CACHE_NAME)
            .then((cache) => cache.put(req, copy))
            .catch(() => {});
        }
        return response;
      } catch {
        const cached = await caches.match(req);
        if (cached) return cached;
        if (req.mode === 'navigate') {
          const shellFallback = await caches.match('/');
          if (shellFallback) return shellFallback;
        }
        throw new Error('Network unavailable');
      }
    })()
  );
});
