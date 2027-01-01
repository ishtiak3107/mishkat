/* Mishkāt — lets the page open without a connection.
   Keep this file next to index.html. It stores a copy of the page and its fonts;
   the recitation itself is saved by the page (Settings → Offline).               */
const PAGE = 'mishkat-page-v1', FONTS = 'mishkat-fonts-v1';
const HOME = self.registration.scope;

self.addEventListener('install', e => {
  self.skipWaiting();
  e.waitUntil(caches.open(PAGE).then(async c => {
    const r = await fetch(HOME, { cache: 'no-cache' });
    if (!r.ok) throw new Error('page ' + r.status);
    await c.put(HOME, r);
  }));
});

self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const k of await caches.keys())
    if (/^mishkat-(page|fonts)-/.test(k) && k !== PAGE && k !== FONTS) await caches.delete(k);
  await self.clients.claim();
})()));

// online: always the newest page. No answer within 4 seconds, or no connection: the saved copy.
async function page(e) {
  const c = await caches.open(PAGE), saved = await c.match(HOME);
  const fresh = fetch(e.request).then(r => {
    if (r.ok) e.waitUntil(c.put(HOME, r.clone()).catch(() => {}));
    return r;
  });
  if (!saved) return fresh;
  fresh.catch(() => {});
  const slow = new Promise(r => setTimeout(r, 4000, null));
  try { const r = await Promise.race([fresh, slow]); if (r && r.ok) return r; } catch (_) {}
  return saved;
}

async function font(url) {
  const c = await caches.open(FONTS), hit = await c.match(url);
  if (hit) return hit;
  const r = await fetch(url, { mode: 'cors', credentials: 'omit' });
  if (r.ok) await c.put(url, r.clone());
  return r;
}
const isFont = u => /^https:\/\/fonts\.(googleapis|gstatic)\.com\//.test(u);

self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  const u = e.request.url.split(/[?#]/)[0];
  if (e.request.mode === 'navigate' && (u === HOME || u === HOME + 'index.html')) e.respondWith(page(e));
  else if (isFont(e.request.url)) e.respondWith(font(e.request.url));
});

// the first visit loads its fonts before this file is running, so the page hands over the list
self.addEventListener('message', e => {
  const l = e.data && e.data.fonts;
  if (Array.isArray(l)) e.waitUntil(Promise.all(l.filter(isFont).map(u => font(u).catch(() => {}))));
});
