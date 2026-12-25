// Service worker: the whole site works offline (every page and data file is pre-cached).
// Bump VERSION after publishing changes.
const VERSION = 'arrowlab-v75';
const AUDIO = 'arrowlab-audio';   // recordings, kept over updates: their names change when the sound changes
const LOCAL = ['localhost', '127.0.0.1'].includes(location.hostname);   // while editing: always the file on disk
const fresh = (u) => fetch(new Request(u, { cache: 'reload' }));

self.addEventListener('install', (e) => {
  e.waitUntil((async () => {
    const cache = await caches.open(VERSION);
    let files = ['./', 'index.html', 'play.html', 'data/files.json', 'data/mechanisms.json', 'data/reagents.json', 'data/curriculum.json'];
    try { files = await (await fresh('data/files.json')).json(); } catch { /* offline */ }
    await Promise.allSettled(files.map(async (u) => { const r = await fresh(u); if (r.ok) await cache.put(u, r); }));
    // data/mech/<id>.json, one per mechanism: written from the one big file instead of a hundred downloads
    const all = await cache.match('data/mechanisms.json');
    if (all) for (const m of (await all.json()).mechanisms) await cache.put(`data/mech/${m.id}.json`, new Response(JSON.stringify(m), { headers: { 'Content-Type': 'application/json' } }));
    await self.skipWaiting();
  })());
});
self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k !== VERSION && k !== AUDIO) await caches.delete(k);
    await self.clients.claim();
  })());
});
// Cache first: every page opens at once from the stored copy, even on a slow connection. A new version arrives when
// VERSION changes: the browser notices the new sw.js, stores all files again, and the page offers a reload.
// Files not in data/files.json (the 3D viewer) are fetched the first time they are needed and kept.
self.addEventListener('fetch', (e) => {
  const req = e.request; const url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== location.origin || req.headers.has('range')) return;
  if (url.pathname.endsWith('/sw.js')) return;
  e.respondWith((async () => {
    const sound = url.pathname.includes('/audio/'), cache = await caches.open(sound ? AUDIO : VERSION);
    const hit = await cache.match(req, { ignoreSearch: req.mode === 'navigate' });
    if (hit && (sound || !LOCAL)) return hit;
    try {
      const r = await fetch(req);
      if (r.ok && r.status === 200) cache.put(req, r.clone());
      return r;
    } catch { return hit || new Response('Offline', { status: 503 }); }
  })());
});
