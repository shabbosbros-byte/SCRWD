/* S.C.R.W.D offline (v186): the game's files are kept on the device so it opens without internet.
   Each file is checked separately, so an update only re-downloads the files that changed (usually just b.js).
   Voices, music and videos are saved the first time they play. Online play (/api/) always uses the network. */
const C = 'scrwd-v195q-phase1';
const CORE = ['./', 'index.html', 'a1.js', 'a2.js', 'a3.js','a4.js','a5.js','a6.js','a7.js','a8.js', 'a9.js', 'a10.js', 'b.js', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(C).then((c) => c.addAll(CORE)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== C).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin || u.pathname.startsWith('/api/')) return;
  const media = /\/(audio|video)\//.test(u.pathname);
  if (media) { // media never changes: use the saved copy, download only once
    e.respondWith(caches.match(e.request).then((hit) => hit || fetch(e.request).then((r) => { if (r.ok) { const cp = r.clone(); caches.open(C).then((c) => c.put(e.request, cp)); } return r; })));
    return; }
  // code and page: ask the server whether it changed (a tiny "not modified" answer if not), fall back to the saved copy offline
  e.respondWith(fetch(e.request, { cache: 'no-cache' }).then((r) => { if (r.ok) { const cp = r.clone(); caches.open(C).then((c) => c.put(e.request, cp)); } return r; })
    .catch(() => caches.match(e.request).then((r) => r || caches.match('index.html'))));
});
