// Service worker. App shell: stale-while-revalidate (instant load, silent refresh). Data: network-first with cache fallback.
const VERSION = 'v2026-12-22-11';
const SHELL = ['./', './index.html', './css/style.css', './js/app.js', './js/agent.js', './js/quiz.js', './js/match.js', './js/dashboard.js', './img/hero.svg', './img/hero_en.svg', './icon.svg', './manifest.webmanifest'];
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  const put = (r) => { if (r && r.ok) caches.open(VERSION).then((c) => c.put(e.request, r.clone())); return r; };
  if (url.pathname.includes('/data/')) {
    e.respondWith(fetch(e.request).then(put).catch(() => caches.match(e.request)));
    return;
  }
  e.respondWith(caches.match(e.request).then((hit) => {
    const net = fetch(e.request).then(put).catch(() => hit);
    return hit || net;
  }));
});
