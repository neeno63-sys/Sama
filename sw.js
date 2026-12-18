const CACHE = 'crewpulse-v212.0';
const ASSETS = ['./', './index.html', './portal.js', './track.js', './ui.js', './announce-data.js', './announce.js', './fleet.js', './places.js', './hotels.js', './directory.js', './plane.js', './trades.js', './bids.js', './glass.js', './lock.js', './icon.svg', './apple-touch-icon.png', './i18n.js', './manifest.webmanifest', './icon-192.png', './icon-512.png'];
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(ASSETS)).then(c => Promise.all(['./ccom-rules.js'].map(u => c.add(u).catch(() => {})))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('crewpulse-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())));
// Real app files come with an X-Sama header. If the server is asleep (hosting "waking up" page) or slow,
// open instantly from the cached copy and refresh the cache in the background. API calls are never cached.
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin || u.pathname.startsWith('/api/') || u.pathname.startsWith('/cal/') || u.pathname.startsWith('/f/')) return;
  const key = e.request.mode === 'navigate' ? './index.html' : e.request;
  const net = fetch(e.request, { cache: 'no-store' }).then(r => {
    if (r.ok && r.headers.get('X-Sama')) { const c = r.clone(); caches.open(CACHE).then(x => x.put(key, c)); return r; }
    throw new Error('not-app');
  });
  e.respondWith(caches.match(key).then(cached => {
    if (!cached) return net.catch(() => fetch(e.request));
    // prefer fresh copy if it arrives quickly, otherwise show the cached app right away
    return Promise.race([net, new Promise(res => setTimeout(() => res(cached), 4000))]).catch(() => cached);
  }));
});
self.addEventListener('push', e => {
  let d = {}; try { d = e.data.json(); } catch (_) {}
  e.waitUntil(self.registration.showNotification(d.title || 'سما', { body: d.body || '', icon: 'icon-192.png', badge: 'icon-192.png', tag: d.tag || 'sama-change', renotify: true, dir: 'auto', requireInteraction: /Check-in|Briefing/.test(d.title || '') }));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil(clients.matchAll({ type: 'window', includeUncontrolled: true }).then(l => (l.length ? l[0].focus() : clients.openWindow('./'))));
});
