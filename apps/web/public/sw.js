/**
 * Shows our own page instead of the browser's error when there is no
 * connection. Nothing else is stored or answered here: records, measurements
 * and answers always come from the server and never stay on the device.
 */

// Raise the number when an offline page changes.
const CACHE = 'consilium-offline-1';
const PAGES = ['/offline-hu.html', '/offline-en.html'];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) =>
        cache.addAll(PAGES.map((url) => new Request(url, { cache: 'reload' }))),
      )
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((names) =>
        Promise.all(
          names
            .filter((name) => name.startsWith('consilium-') && name !== CACHE)
            .map((name) => caches.delete(name)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  if (event.request.mode !== 'navigate') return;
  event.respondWith(
    fetch(event.request).catch(async () => {
      const page = self.navigator.language.startsWith('hu')
        ? PAGES[0]
        : PAGES[1];
      return (await caches.match(page)) ?? Response.error();
    }),
  );
});
