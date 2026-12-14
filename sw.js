const CACHE = 'crewpulse-v26.0';
const ASSETS = ['./', './index.html', './portal.js', './track.js', './ui.js', './lock.js', './icon.svg', './apple-touch-icon.png', './i18n.js', './manifest.webmanifest', './icon-192.png', './icon-512.png'];
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(ASSETS)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('crewpulse-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())));
// network-first so app updates arrive immediately; cache is only the offline fallback. API calls are never cached.
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin || u.pathname.startsWith('/api/')) return;
  e.respondWith(fetch(e.request).then(r => { if (r.ok) { const c = r.clone(); caches.open(CACHE).then(x => x.put(e.request, c)); } return r; })
    .catch(() => caches.match(e.request).then(r => r || (e.request.mode === 'navigate' ? caches.match('./index.html') : Response.error()))));
});
self.addEventListener('push', e => {
  let d = {}; try { d = e.data.json(); } catch (_) {}
  e.waitUntil(self.registration.showNotification(d.title || 'سما', { body: d.body || '', icon: 'icon-192.png', badge: 'icon-192.png', tag: d.tag || 'sama-change', renotify: true, dir: 'auto', requireInteraction: /Check-in|Briefing/.test(d.title || '') }));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil(clients.matchAll({ type: 'window', includeUncontrolled: true }).then(l => (l.length ? l[0].focus() : clients.openWindow('./'))));
});
