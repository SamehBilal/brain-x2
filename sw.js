/* Works offline: the app's own files come from the cache first; everything else (the other apps' icons) from the network, cached as it passes.
   Change VERSION whenever a file changes so installed copies pick up the new one. */
const VERSION = 'brain-2';
const PRECACHE = ['./', 'index.html', 'css/app.css', 'js/i18n.js', 'js/apps.js', 'js/pics.js', 'js/store.js', 'js/brain.js', 'js/board.js', 'js/ui.js', 'assets/icon.svg', 'manifest.webmanifest'];

self.addEventListener('install', e => e.waitUntil(caches.open(VERSION).then(c => c.addAll(PRECACHE)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(
  caches.keys().then(keys => Promise.all(keys.filter(k => k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim())
));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  e.respondWith(caches.match(e.request, { ignoreSearch: true }).then(hit => hit || fetch(e.request).then(res => {
    if (res.ok && (res.type === 'basic' || res.type === 'cors')) { const copy = res.clone(); caches.open(VERSION).then(c => c.put(e.request, copy)); }
    return res;
  }).catch(() => caches.match('index.html'))));
});
