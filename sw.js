/* Garde l'appli sur l'appareil pour qu'elle s'ouvre sans réseau.
   Elle s'ouvre depuis la copie locale, puis cherche une nouvelle version pour la fois suivante. */
const COPIE = 'carnet-futsal';
const FICHIERS = ['./', 'index.html', 'manifest.webmanifest', 'icone-192.png', 'icone-512.png', 'icone-180.png'];
const bonne = r => r && r.ok && !r.redirected && r.type === 'basic';
self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil(caches.open(COPIE).then(c => Promise.all(FICHIERS.map(f => fetch(f, { cache: 'reload' }).then(r => bonne(r) && c.put(f, r)).catch(() => {}))))); });
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin || !u.href.startsWith(self.registration.scope)) return;
  const cle = e.request.mode === 'navigate' ? './' : e.request;
  e.respondWith(caches.open(COPIE).then(async c => {
    const locale = await c.match(cle, { ignoreSearch: true });
    const reseau = fetch(e.request).then(r => { if (bonne(r)) c.put(cle, r.clone()); return r; });
    if (locale) { e.waitUntil(reseau.catch(() => {})); return locale; }
    return reseau;
  }));
});
