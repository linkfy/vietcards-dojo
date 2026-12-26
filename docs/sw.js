/* VietCards Dojo — Offline Service Worker (iOS Safari Range-safe) */
const CACHE_NAME = 'vietcards-dojo-v12-0-1';

const CORE_ASSETS = [
  './',
  './index.html',
  './data/curriculum.js?v=111',
  './v12/styles/tokens.css?v=123',
  './v12/styles/base.css?v=123',
  './v12/styles/battle.css?v=123',
  './v12/styles/screens.css?v=123',
  './v12/main.js?v=123',
  './v12/data/v12Config.js',
  './v12/state/store.js',
  './v12/systems/audio.js',
  './v12/systems/battleEngine.js',
  './v12/ui/icons.js',
  './v12/ui/components/card.js',
  './v12/ui/screens/battleScreen.js',
  './v12/ui/screens/mapScreen.js',
  './v12/ui/screens/deckScreen.js',
  './v12/ui/screens/villageScreen.js',
  './v12/ui/screens/shopScreen.js',
  './styles.css?v=111',
  './sakuga.js?v=111',
  './app.js?v=111',
  './manifest.json',
  './assets/images/apple-touch-icon.png',
  './assets/images/icon-192.png',
  './assets/images/icon-512.png',
  './assets/images/map_vietnam.webp',
  './assets/images/bg_lantern_market.webp',
  './assets/images/bg_jade_scroll.webp',
  './assets/images/bg_village_map.webp',
  './assets/images/card_back.webp',
  './assets/images/card_master_blank.webp',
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
  './assets/images/subbosses/sub_an.webp',
  './assets/images/subbosses/sub_thu.webp',
  './assets/images/subbosses/sub_nam.webp',
  './assets/images/subbosses/sub_vy.webp',
  './assets/images/subbosses/sub_khang.webp',
  './assets/images/subbosses/sub_ngoc.webp',
  './assets/images/subbosses/sub_hai.webp',
  './assets/images/subbosses/sub_yen.webp',
  './assets/images/subbosses/sub_duc.webp',
  './assets/images/subbosses/sub_hoa.webp',
  './assets/images/subbosses/sub_quang.webp',
  './assets/images/subbosses/sub_phuc.webp',
  './assets/images/specialists/spec_tones_hanoi.webp',
  './assets/images/specialists/spec_vowels_saigon.webp',
  './assets/images/specialists/spec_market_hoian.webp',
  './assets/images/specialists/spec_dd_halong.webp',
  './assets/images/specialists/spec_hoinga_hue.webp',
  './assets/images/specialists/spec_sixtones_bao.webp',
  './assets/images/player_trainer.webp',
  './assets/images/hero_lantern.webp',
  './assets/images/hero_saigon.webp',
  './assets/images/hero_monk.webp',
  './assets/images/hero_dragon.webp',
  './assets/images/pack_booster.webp',
  './assets/images/items/item_coffee.webp',
  './assets/images/items/item_freeze.webp',
  './assets/images/items/item_chili.webp',
  './assets/images/items/item_lantern.webp',
  './assets/images/items/relic_dragonAmulet.webp',
  './assets/images/items/relic_goldBell.webp',
  './assets/images/items/relic_luckyCoin.webp',
  './assets/images/items/relic_scholarSeal.webp',
  './assets/images/items/battle_chest.webp',
  './assets/images/village/bld_scrolls.webp',
  './assets/images/village/bld_phin_cart.webp',
  './assets/images/village/bld_tone_gong.webp',
  './assets/images/village/bld_pho_house.webp',
  './assets/images/village/bld_lantern_library.webp',
  './assets/images/village/bld_dragon_sanctuary.webp',
  './assets/images/village/bld_forge.webp',
  './assets/images/village/bld_dice_workshop.webp',
  './assets/images/materials/bamboo.webp',
  './assets/images/materials/coffee_bean.webp',
  './assets/images/materials/copper_ore.webp',
  './assets/images/materials/silver_ore.webp',
  './assets/images/materials/jade_shard.webp',
  './assets/images/materials/ingot_copper.webp',
  './assets/images/materials/ingot_silver.webp',
  './assets/images/materials/ingot_gold.webp',
  './assets/images/materials/ingot_dragon.webp',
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

  // Network-first with cache fallback for JS/CSS so PWA updates always deliver fresh code
  if (url.pathname.endsWith('.js') || url.pathname.endsWith('.css')) {
    event.respondWith(
      fetch(request)
        .then((res) => {
          if (res && res.ok && res.status === 200) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, copy)).catch(() => {});
          }
          return res;
        })
        .catch(() => caches.match(request))
    );
    return;
  }

  // Cache-first for same-origin images & full MP3 audio clips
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
