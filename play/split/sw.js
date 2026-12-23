// Keeps Split on the device, so it opens without a network. Written by scripts/build-split.mjs, from scripts/lib/offline.mjs: change it there.
// The page and its data come from the network when there is one. Scripts, styles and icons come from the copy, which is
// renewed when any of them changes. Nothing else is touched: not the rest of the site, not analytics.
'use strict';
const COPY = 'split-35faa41009', FONTS = 'split-fonts', WAIT = 4000;
const at = (p) => new URL(p, self.registration.scope).href, bare = (u) => u.split(/[?#]/)[0];
const PAGE = at('./'), DATA = at('../../data/split.json');
const FILES = ["../../css/app.css?v=35faa41009","../../css/split.css?v=35faa41009","../../js/split-core.js?v=35faa41009","../../js/chain-core.js?v=35faa41009","../../js/chain.js?v=35faa41009","../../js/split.js?v=35faa41009","../../img/split-192.png","../../img/split-512.png","../../img/split-maskable-512.png","../../img/split-180.png","manifest.webmanifest"].map(at), KNOWN = new Set(FILES.map(bare));
const isFont = (u) => /^https:\/\/fonts\.(googleapis|gstatic)\.com\//.test(u);

self.addEventListener('install', (e) => e.waitUntil((async () => {
  const copy = await caches.open(COPY); await copy.addAll([PAGE, DATA, ...FILES].map((u) => new Request(u, { cache: 'reload' }))); await self.skipWaiting();
})()));
self.addEventListener('activate', (e) => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith('split-') && k !== COPY && k !== FONTS) await caches.delete(k);
  await self.clients.claim();
})()));

async function font(u) {
  const copy = await caches.open(FONTS), old = await copy.match(u); if (old) return old;
  const r = await fetch(u, { mode: 'cors', credentials: 'omit' }); if (r.ok) await copy.put(u, r.clone()); return r;
}
self.addEventListener('message', (e) => { const list = ((e.data && e.data.fonts) || []).filter(isFont); if (list.length) e.waitUntil(Promise.all(list.map((u) => font(u).catch(() => {})))); });

async function fresh(key) { // the network first, but not for ever: a weak signal must not hold up the game
  const copy = await caches.open(COPY), old = await copy.match(key);
  const get = fetch(key, { cache: 'no-cache' }).then(async (r) => { if (r.ok) await copy.put(key, r.clone()); return r; });
  if (!old) return get;
  return Promise.race([get.then((r) => (r.ok ? r : old), () => old), new Promise((ok) => setTimeout(ok, WAIT, old))]);
}
async function kept(req) {
  const copy = await caches.open(COPY), old = await copy.match(req.url); if (old) return old;
  try { const r = await fetch(req); if (r.ok) return r; } catch (x) { /* no network */ }
  return (await copy.match(req.url, { ignoreSearch: true })) || Response.error();
}
self.addEventListener('fetch', (e) => {
  const q = e.request, u = bare(q.url); if (q.method !== 'GET') return;
  if (q.mode === 'navigate') { if (u === PAGE || u === PAGE + 'index.html') e.respondWith(fresh(PAGE)); }
  else if (u === DATA) e.respondWith(fresh(DATA));
  else if (KNOWN.has(u)) e.respondWith(kept(q));
  else if (isFont(q.url)) e.respondWith(font(q.url));
});
