// Génère les fichiers de données de la carte (dossier data/) une fois pour toutes,
// pour que l'appli n'ait plus à interroger OpenStreetMap à chaque lancement.
//
// Utilisation : node tools/build-data.mjs     (Node 18 ou plus récent)
// L'action GitHub « Mise à jour des pistes » le lance aussi automatiquement chaque mois.

import { createRequire } from 'node:module';
import { mkdir, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const require = createRequire(import.meta.url);
const L = require('../lib.js');
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'data');

const OVERPASS = [
  'https://overpass-api.de/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter',
  'https://maps.mail.ru/osm/tools/overpass/api/interpreter'
];
const C2C = 'https://api.camptocamp.org';
const UA = { 'User-Agent': '3V-Securite/1.0 (appli perso, generation mensuelle)' };

async function getJSON(url, opts, ms) {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), ms || 120000);
  try {
    const r = await fetch(url, { ...opts, signal: ctl.signal, headers: { ...UA, ...(opts && opts.headers) } });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    return await r.json();
  } finally { clearTimeout(t); }
}

async function osm() {
  const body = 'data=' + encodeURIComponent(L.overpassQuery(L.BBOX));
  for (const url of OVERPASS) {
    try {
      console.log('OpenStreetMap :', url);
      const j = await getJSON(url, { method: 'POST', body, headers: { 'Content-Type': 'application/x-www-form-urlencoded' } }, 180000);
      if (j.elements && j.elements.length > 100) return j;
      throw new Error('réponse vide');
    } catch (e) { console.warn('  échec :', e.message); }
  }
  throw new Error('Aucun serveur OpenStreetMap n’a répondu');
}

async function routes() {
  const a = L.lngLatToMerc(L.BBOX.west, L.BBOX.south), b = L.lngLatToMerc(L.BBOX.east, L.BBOX.north);
  const bbox = [a[0], a[1], b[0], b[1]].map(Math.round).join(',');
  const all = { documents: [] };
  for (let off = 0; off < 1500; off += 100) {
    const j = await getJSON(`${C2C}/routes?bbox=${bbox}&act=skitouring&limit=100&offset=${off}&pl=fr`);
    all.documents.push(...(j.documents || []));
    if (!j.documents || j.documents.length < 100 || all.documents.length >= (j.total || 0)) break;
  }
  const fc = L.c2cListToGeoJSON(all);
  fc.features = fc.features.filter(f => {
    const [x, y] = f.geometry.coordinates;
    return x >= L.BBOX.west && x <= L.BBOX.east && y >= L.BBOX.south && y <= L.BBOX.north;
  });
  return L.enrichRoutes(fc);
}

const kb = s => (Buffer.byteLength(s) / 1024).toFixed(0) + ' Ko';
async function save(name, obj) {
  const s = JSON.stringify(obj);
  await writeFile(path.join(OUT, name), s);
  console.log(`  data/${name} : ${kb(s)}`);
}

await mkdir(OUT, { recursive: true });
// Option : node tools/build-data.mjs export-overpass.json  (réponse Overpass déjà téléchargée)
const local = process.argv[2];
const raw = local ? JSON.parse(await (await import('node:fs/promises')).readFile(local, 'utf8')) : await osm();
const d = L.osmToGeoJSON(raw);
const hull = L.domainFrom(d);
L.enrich(d, hull ? L.bufferHull(hull, 2500) : null);
let rt = null;
try { rt = await routes(); } catch (e) { console.warn('Camptocamp indisponible :', e.message); }

console.log('Écriture :');
await save('lifts.geojson', d.lifts);
await save('pistes.geojson', d.pistes);
await save('freeride.geojson', d.freeride);
await save('peaks.geojson', d.peaks);
if (rt) await save('routes.geojson', rt);
if (hull) await save('domain.json', L.roundCoords(hull));
await save('meta.json', {
  built: new Date().toISOString(),
  counts: { pistes: d.pistes.features.length, lifts: d.lifts.features.length, freeride: d.freeride.features.length, peaks: d.peaks.features.length, routes: rt ? rt.features.length : 0 },
  routes: !!rt
});
console.log('Terminé.');
