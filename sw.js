const CACHE_NAME = 'memory-bedroom-v6c';

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) =>
      cache.addAll(['./', './index.html', './manifest.webmanifest']).catch(() => {}),
    ),
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  // 3D 网格与加密静态媒体 (.enc) 走 Cache-First（离线二次秒开！）
  const isImmutable =
    url.pathname.endsWith('.pmesh.gz') ||
    (url.pathname.endsWith('.enc') && !url.pathname.endsWith('/index.enc')) ||
    /\/assets\/.*-[a-zA-Z0-9_-]{6,}\.(js|css)$/.test(url.pathname);

  if (isImmutable) {
    event.respondWith(
      caches.open(CACHE_NAME).then(async (cache) => {
        const cached = await cache.match(req);
        if (cached) return cached;
        const fresh = await fetch(req);
        if (fresh.ok) cache.put(req, fresh.clone());
        return fresh;
      }),
    );
    return;
  }

  event.respondWith(
    fetch(req)
      .then((fresh) => {
        if (fresh.ok) {
          caches.open(CACHE_NAME).then((cache) => cache.put(req, fresh.clone()));
        }
        return fresh;
      })
      .catch(() => caches.match(req)),
  );
});
