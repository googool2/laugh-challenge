// Offline: everything is cached on first visit, then served from the phone.
const V = 'laugh-v5';
const FILES = ['./', 'index.html', ...['mw-sensitive','mw-antiplaque','mw-total','mw-herbal','mw-deepclean','mw-kids','sp-mint','sp-eucalyptus','tp-herbal','tp-total8','tp-daily','tp-sensitive','tp-composite','tp-bleaching','tp-kids'].map(f => 'slides/' + f + '.webp'), 'manifest.webmanifest', 'lineup.webp', 'mouths/m1.webp', 'mouths/m3.webp', 'mouths/m4.webp', 'mouths/m5.webp', 'tube.png', 'logo-white.png', 'logo-black.png',
  'icon-180.png', 'icon-192.png', 'icon-512.png', 'fonts/Vazirmatn.woff2',
  'vendor/gsap.min.js', 'vendor/vision_bundle.mjs', 'vendor/face_landmarker.task',
  'vendor/wasm/vision_wasm_internal.js', 'vendor/wasm/vision_wasm_internal.wasm'];
self.addEventListener('install', e => e.waitUntil(caches.open(V).then(c => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== V).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  if (e.request.mode === 'navigate') {                 // the page itself: newest when online, cached when not
    e.respondWith(fetch(e.request).then(r => { const copy = r.clone(); caches.open(V).then(c => c.put('index.html', copy)); return r; })
      .catch(() => caches.match('index.html')));
    return;
  }
  e.respondWith(caches.match(e.request, { ignoreSearch: true }).then(r => r || fetch(e.request)));
});
