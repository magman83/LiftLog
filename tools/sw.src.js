// Keeps Lift Log working without signal. FILES is written by build.py: every file with a fingerprint of its content.
const FILES = {/*FILES*/}, X3 = '/*X3*/', LATER = /^(three|stretch)/; // large files are kept the first time they are used
const NAME = 'liftlog-files', here = new URL('./', location).href, slot = f => here + '__' + (f.startsWith('ex3d/') ? X3 : FILES[f]) + '/' + f; // ex3d: the 3D exercises, kept as they are looked at
const fetchNew = f => fetch(here + f, { cache: 'reload' }).then(r => { if (!r.ok) throw Error(f + ' ' + r.status); return r; });
self.addEventListener('install', e => e.waitUntil((async () => { const c = await caches.open(NAME); await Promise.all(Object.keys(FILES).filter(f => !LATER.test(f)).map(async f => { if (!await c.match(slot(f))) await c.put(slot(f), await fetchNew(f)); })); await self.skipWaiting(); })()));
self.addEventListener('activate', e => e.waitUntil((async () => { const c = await caches.open(NAME), ok = new Set(Object.keys(FILES).map(slot)); for (const r of await c.keys()) if (!ok.has(r.url) && !r.url.startsWith(here + '__' + X3 + '/ex3d/')) await c.delete(r); await self.clients.claim(); })()));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || !u.href.startsWith(here)) return;
  const f = u.pathname.slice(new URL(here).pathname.length) || 'index.html'; if (!(f in FILES) && !f.startsWith('ex3d/')) return;
  e.respondWith((async () => { const c = await caches.open(NAME), hit = await c.match(slot(f)); if (hit) return hit; const r = await fetchNew(f); e.waitUntil(c.put(slot(f), r.clone())); return r; })());
});
