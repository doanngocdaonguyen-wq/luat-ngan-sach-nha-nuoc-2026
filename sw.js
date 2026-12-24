// Service worker. Everything network-first with cache fallback, so scripts and data never come from different versions; offline still works from the cache.
const VERSION = 'v2026-12-24-12';
const SHELL = ['./', './index.html', './css/style.css', './js/app.js', './js/agent.js', './js/quiz.js', './js/match.js', './js/dashboard.js', './js/user.js', './js/feedback.js', './img/hero.svg', './img/hero_en.svg', './icon-scales.svg', './icon-32.png', './manifest.webmanifest'];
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
  // cache: 'no-cache' makes the browser revalidate with the server instead of reusing its own HTTP cache (GitHub Pages sends max-age=600)
  e.respondWith(fetch(new Request(e.request, { cache: 'no-cache' })).then(put).catch(() => caches.match(e.request)));
});
