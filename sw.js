/* Service worker : appli disponible hors-ligne + cache des morceaux de carte */
const SHELL = '3v-shell-v17';
const TILES = '3v-tiles';
const API = '3v-api';
const DATA = '3v-donnees';
const FILES = ['./', 'index.html', 'style.css', 'icons.js', 'lib.js', 'filters.js', 'extras.js', 'guide.js', 'app.js', 'slope-worker.js', 'manifest.webmanifest',
  'vendor/maplibre-gl.js', 'vendor/maplibre-contour.js', 'vendor/maplibre-gl.css', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png'];
const TILE_HOSTS = ['data.geopf.fr', 's3.amazonaws.com', 'a.tile.opentopomap.org', 'b.tile.opentopomap.org', 'c.tile.opentopomap.org', 'protomaps.github.io'];
const API_HOSTS = ['api.open-meteo.com', 'api.camptocamp.org'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(SHELL).then(c => c.addAll(FILES)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k.startsWith('3v-shell') && k !== SHELL).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

// Réseau, mais sans attendre plus de « ms » : en montagne, une connexion faible ne doit pas bloquer l'ouverture
function networkOr(req, cacheName, ms, key) {
  return caches.open(cacheName).then(c => new Promise(resolve => {
    let done = false;
    const fromCache = () => c.match(key || req, { ignoreSearch: !key }).then(r => r || (key ? null : caches.match('index.html')));
    const timer = setTimeout(() => fromCache().then(r => { if (r && !done) { done = true; resolve(r); } }), ms);
    fetch(req).then(r => {
      if (r.ok) c.put(key || req, r.clone());
      if (!done) { done = true; clearTimeout(timer); resolve(r); }
    }).catch(() => fromCache().then(r => { if (!done) { done = true; clearTimeout(timer); resolve(r || Response.error()); } }));
  }));
}

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  if (url.origin === self.location.origin) {
    // Données de la carte : chaque version a sa propre adresse (?v=...), donc on peut les servir directement depuis le téléphone
    if (url.pathname.includes('/data/') && !url.pathname.endsWith('meta.json')) {
      e.respondWith(caches.open(DATA).then(c => c.match(req.url).then(hit => hit || fetch(req).then(r => {
        if (r.ok) {
          c.put(req.url, r.clone());
          // On efface les anciennes versions du même fichier
          c.keys().then(ks => ks.forEach(k => { const u = new URL(k.url); if (u.pathname === url.pathname && u.search !== url.search) c.delete(k); }));
        }
        return r;
      }))));
      return;
    }
    if (url.pathname.endsWith('meta.json')) { e.respondWith(networkOr(req, DATA, 2500, url.origin + url.pathname)); return; }
    // Fichiers de l'appli : réseau d'abord (pour les mises à jour), copie locale au bout de 3 s ou hors-ligne
    e.respondWith(networkOr(req, SHELL, 3000));
    return;
  }
  // Morceaux de carte : cache d'abord
  if (TILE_HOSTS.includes(url.hostname)) {
    e.respondWith(caches.open(TILES).then(c => c.match(req.url).then(hit => hit || fetch(req).then(r => {
      if (r.ok) c.put(req.url, r.clone());
      return r;
    }))));
    return;
  }
  // Données (météo, itinéraires) : réseau d'abord, dernière réponse connue si hors-ligne
  if (API_HOSTS.includes(url.hostname)) {
    e.respondWith(fetch(req).then(r => { if (r.ok) { const copy = r.clone(); caches.open(API).then(c => c.put(req.url, copy)); } return r; })
      .catch(() => caches.open(API).then(c => c.match(req.url)).then(r => r || Response.error())));
  }
});
