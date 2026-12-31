// Lets the planner open without a connection. It keeps the page and its files, never your data or anything under /api.
const CACHE = 'planner-1';
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
const keep = async (key, r) => { if (r.ok && !r.redirected) await (await caches.open(CACHE)).put(key, r.clone()); return r; };
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin || url.pathname.startsWith('/api/')) return;
  if (e.request.mode === 'navigate') {
    if (url.pathname !== '/') return;
    // The newest page when online. After 3 seconds on a weak signal, the kept one.
    e.respondWith((async () => {
      const kept = await caches.match('/');
      const fresh = fetch(e.request).then((r) => keep('/', r));
      if (!kept) return fresh;
      fresh.catch(() => {});
      return Promise.race([fresh.catch(() => kept), new Promise((r) => setTimeout(() => r(kept), 3000))]);
    })());
  } else if (url.pathname.startsWith('/_next/static/')) {
    e.respondWith(caches.match(e.request).then((r) => r ?? fetch(e.request).then((x) => keep(e.request, x))));
  }
});
