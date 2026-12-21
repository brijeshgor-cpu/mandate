// Offline support: cache the app shell on install, serve cache-first, refresh in the background.
const CACHE = 'mandate-v42';
const SHELL = ['./', 'index.html', 'help.html', 'css/style.css', 'manifest.webmanifest', 'icons/icon.svg', 'icons/favicon.svg', 'icons/apple-touch-icon.png',
  'js/ui/app.js', 'js/ui/charts.js', 'js/ui/store.js', 'js/engine/game.js', 'js/engine/core.js', 'js/engine/rng.js', 'js/engine/state.js',
  'js/engine/economy.js', 'js/engine/cabinet.js', 'js/engine/politics.js', 'js/engine/events.js', 'js/engine/news.js', 'js/engine/legacy.js', 'js/engine/survival.js', 'js/data/achievements.js',
  'js/data/world.js', 'js/data/modes.js', 'js/data/scenarios/index.js', 'js/data/scenarios/_h.js', 'js/data/scenarios/economy.js',
  'js/data/scenarios/services.js', 'js/data/scenarios/society.js', 'js/data/scenarios/world.js', 'js/data/scenarios/politics.js',
  'js/data/scenarios/strikes.js', 'js/data/scenarios/media.js', 'js/data/scenarios/survival.js', 'js/data/scenarios/comedy.js', 'js/data/scenarios/whitehall.js', 'js/data/personas.js', 'js/engine/wit.js', 'js/engine/confidence.js', 'js/ui/scene.js', 'js/ui/identity.js',
  'js/engine/memory.js', 'js/data/scenarios/arcs.js', 'js/data/scenarios/record.js', 'js/data/scenarios/recent-scandal.js', 'js/data/scenarios/recent-economy.js',
  'js/data/scenarios/recent-services.js', 'js/data/scenarios/recent-society.js', 'js/data/scenarios/recent-politics.js'];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())); });
// Every BG Studios app shares the brijeshgor-cpu.github.io origin and so one Cache Storage: delete only Mandate's own
// older caches, and read only from Mandate's named cache (never caches.match(), which searches every app's caches).
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('mandate-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
// Network first, so updates show at once; the cache is the offline fallback.
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  e.respondWith(fetch(e.request).then(res => {
    if (res && (res.ok || res.type === 'opaque')) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); }
    return res;
  }).catch(async () => {
    const c = await caches.open(CACHE);
    return (await c.match(e.request, { ignoreSearch: true })) || (e.request.mode === 'navigate' && await c.match('index.html')) || Response.error();
  }));
});
