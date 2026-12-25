// network first so updates arrive; cached copy when offline
const CACHE = 'shelf-v16', FILES = ["./", "index.html", "style.css", "core.js", "tracking.js", "cards.js", "board.js", "solo.js", "board2.js", "cards2.js", "cards3.js", "board3.js", "solo2.js", "cards4.js", "solo3.js", "kampong-engine.js", "kampong-ai.js", "kampong.js", "board4.js", "solo4.js", "cards5.js", "board5.js", "solo5.js", "manifest.webmanifest", "icon-180.png", "icon-192.png", "icon-512.png"];
self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES))); });
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  e.respondWith(fetch(e.request, { cache: 'no-store' }).then(r => {
    if (r.ok) { const copy = r.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); }
    return r;
  }).catch(() => caches.match(e.request, { ignoreSearch: true })));
});
