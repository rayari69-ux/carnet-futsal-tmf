/* Garde l'appli sur l'appareil pour qu'elle s'ouvre sans réseau.
   La page s'ouvre toujours depuis la copie de l'appareil, donc tout de suite. À l'ouverture et à chaque retour sur l'appli, elle demande
   ici si une version plus récente est en ligne : si oui, on la range et la page passe dessus, sans qu'il faille relancer l'appli.
   La comparaison porte sur le texte entier de la page : déposer index.html suffit, il n'y a pas de numéro à tenir à jour. */
/* Icônes ou manifeste changés : augmenter ce nombre, et celui qui suit « ?v= » dans verrou.html, page-tournoi.html et le manifeste.
   Ce fichier change alors, et les appareils déjà équipés reprennent tous les autres. Version 2 : logo du TMF. */
const COPIE = 'carnet-futsal', PAGE = './';
const FICHIERS = [PAGE, 'tournoi.html', 'manifest.webmanifest', 'icone-192.png', 'icone-512.png', 'icone-180.png'];
const bonne = r => r && r.ok && !r.redirected && r.type === 'basic';
let enCours = null, remplace = false;
/* range la page en ligne si elle a changé ; une page coupée en route n'est jamais gardée */
const cherche = () => enCours ??= (async () => {
  const r = await fetch(PAGE, { cache: 'no-cache' }); if (!bonne(r)) return;
  const c = await caches.open(COPIE), ici = await c.match(PAGE), neuf = await r.clone().text();
  if (neuf.includes('</html>') && (!ici || neuf !== await ici.text())) await c.put(PAGE, r);
})().catch(() => {}).finally(() => { enCours = null; });
self.addEventListener('install', e => {
  remplace = !!self.registration.active; self.skipWaiting();
  e.waitUntil(caches.open(COPIE).then(c => Promise.all(FICHIERS.map(f => fetch(f, { cache: 'reload' }).then(r => bonne(r) && c.put(f, r)).catch(() => {})))));
});
/* ce programme en remplace un autre : les pages déjà ouvertes se rechargent sur la version qui vient d'être rangée.
   On n'attend pas la fin du rechargement, car il passe lui-même par ce programme. La page des parents n'est pas dérangée. */
self.addEventListener('activate', e => e.waitUntil(self.clients.claim().then(async () => {
  if (remplace) for (const c of await self.clients.matchAll({ type: 'window' })) if (!/\/tournoi(\.html)?([?#]|$)/.test(c.url)) c.navigate?.(self.registration.scope + '?maj')?.catch(() => {});
})));
/* la page donne son repère : s'il n'est plus dans la copie rangée, c'est qu'il y a plus récent */
self.addEventListener('message', e => {
  const moi = e.data?.cherche; if (!moi) return;
  e.waitUntil(cherche().then(async () => { const l = await (await caches.open(COPIE)).match(PAGE); if (l && !(await l.text()).includes(moi)) e.source?.postMessage('nouvelle-version'); }));
});
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin || !u.href.startsWith(self.registration.scope)) return;
  /* la page des parents : toujours celle qui est en ligne, la copie ne sert que sans réseau */
  if (/\/tournoi(\.html)?$/.test(u.pathname)) { e.respondWith(fetch(e.request).then(r => { if (bonne(r)) { const x = r.clone(); e.waitUntil(caches.open(COPIE).then(c => c.put('tournoi.html', x))); } return r; }).catch(async () => await (await caches.open(COPIE)).match('tournoi.html') || Response.error())); return; }
  const page = e.request.mode === 'navigate', cle = page ? PAGE : e.request;
  e.respondWith(caches.open(COPIE).then(async c => {
    const locale = await c.match(cle, { ignoreSearch: true }), range = r => { if (bonne(r)) c.put(cle, r.clone()); return r; };
    if (!locale) return fetch(e.request).then(range);
    e.waitUntil(page ? cherche() : fetch(e.request).then(range).catch(() => {})); return locale;
  }));
});
