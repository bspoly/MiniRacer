// Mini Racer's service worker (the installable app, Options > System > App): keeps a copy of the game so it plays with
// no connection. The game page: the network first (so a new version arrives as soon as it's online), the copy when
// offline. Everything else of ours (the icons, the manifest): the copy first. Online things (the league, the gallery,
// rooms) always go to the network.
const CACHE = 'mini-racer-v1';
const FILES = ['MiniRacer.html', 'index.html', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png', 'icon-maskable-512.png'];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return; // (not ours: straight through)
  const page = e.request.mode === 'navigate' || /\.html$/.test(u.pathname);
  if (page) e.respondWith(fetch(e.request).then(r => { if (r.ok) { const cp = r.clone(); caches.open(CACHE).then(c => c.put(u.pathname.endsWith('/') ? 'index.html' : e.request, cp)); } return r; })
    .catch(() => caches.match(e.request, { ignoreSearch: true }).then(r => r || caches.match('MiniRacer.html'))));
  else e.respondWith(caches.match(e.request, { ignoreSearch: true }).then(r => r || fetch(e.request)));
});
