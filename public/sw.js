/* INKLEAF offline shell. All URLs are same-origin and relative to /INKLEAF/. */
const CACHE = 'inkleaf-v1';
const scope = self.registration.scope;
// The production build replaces this marker with every emitted JS, CSS,
// font, icon and HTML URL. The development worker uses runtime caching.
const PRECACHE = [];
/* INKLEAF_PRECACHE_MANIFEST */
const core = [...new Set([...PRECACHE.map((url) => new URL(url, scope).href), scope, `${scope}index.html`, `${scope}manifest.webmanifest`, `${scope}favicon.svg`, `${scope}icon-192.png`, `${scope}icon-512.png`])];

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    // A production install precaches the complete emitted asset graph,
    // including lazy SheetJS chunks and every bundled font. Development uses
    // the same worker with runtime caching for its module graph.
    await cache.addAll(core);
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter((key) => key.startsWith('inkleaf-') && key !== CACHE).map((key) => caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const cached = await cache.match(request, { ignoreSearch: request.mode === 'navigate' });
    if (cached) return cached;
    try {
      const response = await fetch(request);
      if (response.ok) await cache.put(request, response.clone());
      return response;
    } catch {
      if (request.mode === 'navigate') {
        const fallback = await cache.match(`${scope}index.html`);
        if (fallback) return fallback;
      }
      return new Response('Offline and this asset is not cached yet.', { status: 503, headers: { 'Content-Type': 'text/plain' } });
    }
  })());
});
