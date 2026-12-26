/* VietCards Dojo — Offline Service Worker (iOS Safari Range-safe) */
const CACHE_NAME = 'vietcards-dojo-v6-3';

const CORE_ASSETS = [
  './',
  './index.html',
  './styles.css?v=63',
  './data/curriculum.js?v=63',
  './sakuga.js?v=63',
  './app.js?v=63',
  './manifest.json',
  './assets/images/apple-touch-icon.png',
  './assets/images/icon-192.png',
  './assets/images/icon-512.png',
  './assets/images/map_vietnam.webp',
  './assets/images/bg_lantern_market.webp',
  './assets/images/bg_jade_scroll.webp',
  './assets/images/card_back.webp',
  './assets/images/bg_dojo_hub.webp',
  './assets/images/arena_hanoi.webp',
  './assets/images/arena_hoian.webp',
  './assets/images/arena_imperial.webp',
  './assets/images/prof_lan.webp',
  './assets/images/prof_minh.webp',
  './assets/images/prof_mai.webp',
  './assets/images/prof_hung.webp',
  './assets/images/prof_linh.webp',
  './assets/images/prof_bao.webp',
  './assets/images/player_trainer.webp',
  './assets/images/hero_lantern.webp',
  './assets/images/hero_saigon.webp',
  './assets/images/hero_monk.webp',
  './assets/images/hero_dragon.webp',
  './assets/images/pack_booster.webp',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(CORE_ASSETS))
      .then(() => self.skipWaiting())
      .catch(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(
        keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))
      ))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // Never intercept HTTP Range requests (keeps iOS Safari MP3 audio playback smooth!)
  if (request.headers.has('range')) return;

  // Network-first with cache fallback for HTML navigations
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((res) => {
          if (res && res.ok) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put('./index.html', copy)).catch(() => {});
          }
          return res;
        })
        .catch(() => caches.match('./index.html').then((cached) => cached || caches.match('./')))
    );
    return;
  }

  // Cache-first for same-origin static assets & full MP3 audio clips
  event.respondWith(
    caches.match(request).then((cached) => {
      if (cached) return cached;
      return fetch(request).then((res) => {
        if (res && res.ok && res.status === 200) {
          const copy = res.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(request, copy)).catch(() => {});
        }
        return res;
      });
    })
  );
});
