const CACHE_NAME = 'village-register-shell-v1';

const APP_SHELL_URLS = [
  '/',
  '/index.html',
  '/manifest.webmanifest',
  '/icon.svg',
  '/pwa-192x192.png',
  '/pwa-512x512.png',
  '/pwa-maskable-512x512.png',
  '/apple-touch-icon.png',
];

function shouldNeverCache(requestUrl) {
  const url = new URL(requestUrl);
  const href = url.href.toLowerCase();
  const host = url.hostname.toLowerCase();

  // Never cache Supabase API calls, auth endpoints, edge functions, or Telegram upload endpoint
  if (
    host.endsWith('.supabase.co') ||
    host.includes('supabase') ||
    href.includes('/functions/v1/') ||
    href.includes('upload-to-telegram') ||
    href.includes('/rest/v1/') ||
    href.includes('/auth/v1/') ||
    href.includes('/storage/v1/')
  ) {
    return true;
  }

  return false;
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(APP_SHELL_URLS))
      .catch(() => {
        // Ignore individual precache failures so install can still succeed
      })
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((key) => key !== CACHE_NAME)
          .map((oldKey) => caches.delete(oldKey))
      )
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  const { request } = event;

  // Never intercept or cache non-GET requests (uploads, inserts, updates, auth)
  if (request.method !== 'GET') {
    return;
  }

  // Strictly bypass Supabase API and upload-to-telegram calls
  if (shouldNeverCache(request.url)) {
    return;
  }

  const url = new URL(request.url);

  // Only cache same-origin app shell assets
  if (url.origin !== self.location.origin) {
    return;
  }

  // Navigation requests: network-first, fall back to cached app shell
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response && response.ok) {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put('/index.html', copy));
          }
          return response;
        })
        .catch(() => caches.match('/index.html').then((res) => res || caches.match('/')))
    );
    return;
  }

  // Static app shell assets: stale-while-revalidate
  event.respondWith(
    caches.match(request).then((cachedResponse) => {
      const fetchPromise = fetch(request)
        .then((networkResponse) => {
          if (networkResponse && networkResponse.ok && networkResponse.type === 'basic') {
            const copy = networkResponse.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
          }
          return networkResponse;
        })
        .catch(() => cachedResponse);

      return cachedResponse || fetchPromise;
    })
  );
});
