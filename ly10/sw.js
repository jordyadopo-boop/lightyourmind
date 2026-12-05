/* LY10 — service worker : tout le jeu est mis en cache (liste dans precache.json), jouable sans internet. */
'use strict';
let VERSION = 'ly10-0';
const cacheName = () => VERSION;

self.addEventListener('install', (e) => {
  e.waitUntil((async () => {
    const r = await fetch('precache.json', { cache: 'no-store' });
    const { version, files } = await r.json();
    VERSION = 'ly10-' + version;
    const c = await caches.open(VERSION);
    await c.addAll(files.map((f) => new Request(f, { cache: 'reload' })));
    self.skipWaiting();
  })());
});

self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    // la version courante est celle du precache.json le plus récent mis en cache
    const keys = await caches.keys();
    let cur = VERSION;
    if (cur === 'ly10-0') {
      try { const r = await fetch('precache.json'); cur = 'ly10-' + (await r.json()).version; } catch (x) { cur = keys.sort().pop() || cur; }
    }
    await Promise.all(keys.filter((k) => k.startsWith('ly10-') && k !== cur).map((k) => caches.delete(k)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (e) => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== location.origin || url.pathname.includes('/api/')) return; // comptes / classement : réseau seulement
  e.respondWith((async () => {
    const hit = await caches.match(req, { ignoreSearch: true });
    if (hit) return hit;
    try {
      const res = await fetch(req);
      if (res.ok) { const c = await caches.open(VERSION); c.put(req, res.clone()); }
      return res;
    } catch (x) {
      if (req.mode === 'navigate') { const i = await caches.match('index.html'); if (i) return i; }
      return new Response('', { status: 503, statusText: 'hors ligne' });
    }
  })());
});
