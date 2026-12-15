const CACHE_NAME = 'kartvicio-static-__KARTVICIO_VERSION__';

const launcherIcons = [/* launcher-icons */];
const isIcon = response => response.ok && response.headers.get('content-type')?.startsWith('image/png');
async function fetchIcon(cache, request) {
  const response = await fetch(request, { cache: 'no-cache' });
  if (!isIcon(response)) throw new Error('Ícone indisponível');
  await cache.put(request, response.clone()).catch(() => {});
  return response;
}

self.addEventListener('install', event => event.waitUntil((async () => {
  // Prime only the public launcher images. A failed icon must not block the app update.
  const cache = await caches.open(CACHE_NAME);
  await Promise.allSettled(launcherIcons.map(path => fetchIcon(cache, path)));
  await self.skipWaiting();
})()));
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
  if (launcherIcons.includes(url.pathname) || /^\/pwa\/(?:kartvicio|icon)-(?:maskable-)?\d+(?:-[\da-f]+)?\.png$/.test(url.pathname)
      || /^\/(?:apple-touch-icon(?:-\d+x\d+)?(?:-precomposed)?|favicon)\.png$/.test(url.pathname)) {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE_NAME);
      try {
        return await fetchIcon(cache, event.request);
      } catch (error) {
        const cached = await cache.match(event.request, { ignoreSearch: true });
        if (cached && isIcon(cached)) return cached;
        const fallback = await cache.match('/apple-touch-icon.png');
        if (fallback && isIcon(fallback)) return fallback;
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
