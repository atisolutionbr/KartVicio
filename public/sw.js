const CACHE_NAME = 'kartvicio-static-__KARTVICIO_VERSION__';

self.addEventListener('install', event => event.waitUntil(self.skipWaiting()));
self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(key => key.startsWith('kartvicio-static-') && key !== CACHE_NAME).map(key => caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;
  // Somente arquivos versionados do build podem usar cache. Dados, sessão,
  // navegação e consultas de entidades SEMPRE vêm da rede, sem fallback antigo.
  const immutableAsset = /^\/assets\/[^/]+-[\w-]{8,}\.(js|css|woff2?|png|jpe?g|svg|webp)$/.test(url.pathname);
  if (/^\/pwa\/(?:kartvicio|icon)-(?:maskable-)?\d+\.png$/.test(url.pathname)) {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE_NAME);
      try {
        const response = await fetch(event.request, { cache: 'no-cache' });
        if (response.ok && response.headers.get('content-type')?.startsWith('image/png')) {
          await cache.put(event.request, response.clone()).catch(() => {});
        }
        return response;
      } catch (error) {
        const cached = await cache.match(event.request);
        if (cached) return cached;
        throw error;
      }
    })());
    return;
  }
  if (!immutableAsset) {
    event.respondWith(fetch(event.request, { cache: 'no-store' }));
    return;
  }
  event.respondWith((async () => {
    const cache = await caches.open(CACHE_NAME);
    const cached = await cache.match(event.request);
    if (cached) return cached;
    const response = await fetch(event.request);
    if (response.ok && !response.headers.get('content-type')?.includes('text/html')) {
      await cache.put(event.request, response.clone()).catch(() => {});
    }
    return response;
  })());
});
