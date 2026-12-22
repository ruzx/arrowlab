// Service worker: the whole site works offline (every page and data file is pre-cached).
// Code & data: network first (always fresh when online). Media: cache first.
// Bump VERSION after publishing changes.
const VERSION = 'arrowlab-v15';
const fresh = (u) => fetch(new Request(u, { cache: 'reload' }));

self.addEventListener('install', (e) => {
  e.waitUntil((async () => {
    const cache = await caches.open(VERSION);
    let files = ['./', 'index.html', 'play.html', 'data/files.json', 'data/mechanisms.json', 'data/reagents.json', 'data/curriculum.json'];
    try { files = await (await fresh('data/files.json')).json(); } catch { /* offline */ }
    await Promise.allSettled(files.map(async (u) => { const r = await fresh(u); if (r.ok) await cache.put(u, r); }));
    await self.skipWaiting();
  })());
});
self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k !== VERSION) await caches.delete(k);
    await self.clients.claim();
  })());
});
const isMedia = (p) => /\.(svg|png|woff2?)$/i.test(p);
self.addEventListener('fetch', (e) => {
  const req = e.request; const url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== location.origin || req.headers.has('range')) return;
  e.respondWith((async () => {
    const cache = await caches.open(VERSION);
    const net = () => fetch(req, { cache: 'no-cache' }).then((r) => { if (r.ok && r.status === 200) cache.put(req, r.clone()); return r; });
    if (isMedia(url.pathname)) {
      const hit = await cache.match(req);
      if (hit) return hit;
      return net().catch(() => new Response('', { status: 504 }));
    }
    try { return await net(); } catch {
      return (await cache.match(req, { ignoreSearch: req.mode === 'navigate' })) || new Response('Offline', { status: 503 });
    }
  })());
});
