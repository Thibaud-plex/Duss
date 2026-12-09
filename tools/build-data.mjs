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
  'https://lz4.overpass-api.de/api/interpreter',
  'https://z.overpass-api.de/api/interpreter',
  'https://overpass.private.coffee/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter',
  'https://maps.mail.ru/osm/tools/overpass/api/interpreter'
];
const C2C = 'https://api.camptocamp.org';
// Le serveur principal refuse (erreur 406) les demandes qui ne se présentent pas clairement :
// nom d'appli + adresse du projet, page d'origine, et « Accept » large.
const UA = {
  'User-Agent': '3V-Securite/1.1 (appli perso de securite ski; https://github.com/Thibaud-plex/Duss; 1 requete par mois)',
  Referer: 'https://github.com/Thibaud-plex/Duss',
  Accept: '*/*'
};

async function getJSON(url, opts, ms) {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), ms || 120000);
  try {
    const r = await fetch(url, { ...opts, signal: ctl.signal, headers: { ...UA, ...(opts && opts.headers) } });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    return await r.json();
  } finally { clearTimeout(t); }
}

const sleep = ms => new Promise(r => setTimeout(r, ms));

// Refuges, cabanes et gîtes de refuges.info (licence CC BY-SA : « © Les contributeurs de Refuges.info »)
async function refuges() {
  const b = L.BBOX;
  const url = `https://www.refuges.info/api/bbox?bbox=${b.west},${b.south},${b.east},${b.north}&type_points=cabane,refuge,gite&nb_points=all&detail=complet&format=geojson&format_texte=texte`;
  console.log('refuges.info :', url);
  return getJSON(url, {}, 120000);
}

// Les serveurs OpenStreetMap publics sont souvent saturés : on essaie chacun, puis on recommence
// jusqu'à 4 fois en attendant de plus en plus longtemps (environ 6 minutes au total).
async function osm(maxRounds) {
  const body = 'data=' + encodeURIComponent(L.overpassQuery(L.BBOX));
  const refused = new Set();
  const waits = [0, 120000]; // peu d'essais : insister fait bannir par les serveurs
  for (let round = 0; round < Math.min(maxRounds || 9, waits.length); round++) {
    if (waits[round]) { console.log(`Nouvel essai dans ${waits[round] / 1000} s…`); await sleep(waits[round]); }
    for (const url of OVERPASS) {
      if (refused.has(url)) continue;
      try {
        console.log('OpenStreetMap :', url);
        const ctl = new AbortController();
        const t = setTimeout(() => ctl.abort(), 180000);
        const r = await fetch(url, { method: 'POST', body, signal: ctl.signal,
          headers: { ...UA, 'Content-Type': 'application/x-www-form-urlencoded' } }).finally(() => clearTimeout(t));
        const text = await r.text();
        if (r.status === 406 || r.status === 429) refused.add(url);
        if (!r.ok) throw new Error('HTTP ' + r.status + ' — ' + text.replace(/\s+/g, ' ').slice(0, 160));
        let j;
        try { j = JSON.parse(text); } catch (e) { throw new Error('réponse non lisible — ' + text.replace(/\s+/g, ' ').slice(0, 160)); }
        if (j.elements && j.elements.length > 100) { console.log(`  OK : ${j.elements.length} éléments`); return j; }
        throw new Error('réponse vide' + (j.remark ? ' — ' + j.remark : ''));
      } catch (e) { console.warn('  échec :', e.message); }
    }
  }
  throw new Error('Aucun serveur OpenStreetMap n’a répondu. Voir LISEZMOI : « Si l’action échoue ».');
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
const { existsSync } = await import('node:fs');
const manual = path.join(ROOT, 'tools', 'overpass.json');
const readJSON = async f => JSON.parse(await (await import('node:fs/promises')).readFile(f, 'utf8'));
let raw;
if (process.argv[2]) raw = await readJSON(process.argv[2]);
else if (existsSync(manual)) {
  // Un export fait à la main existe : on tente quand même les serveurs (un seul passage), sinon on s'en sert
  try { raw = await osm(1); }
  catch (e) { console.log('Utilisation du fichier tools/overpass.json'); raw = await readJSON(manual); }
} else raw = await osm();
const d = L.osmToGeoJSON(raw);
let marks = L.landmarksFrom(raw);
// refuges.info : en ligne, sinon fichier téléchargé à la main (tools/refuges.json)
let ri = null;
try { ri = await refuges(); } catch (e) {
  console.warn('  refuges.info indisponible :', e.message);
  const f = path.join(ROOT, 'tools', 'refuges.json');
  if (existsSync(f)) { console.log('  utilisation de tools/refuges.json'); ri = await readJSON(f); }
}
let nRi = 0;
if (ri && ri.features) { const huts = L.refugesFrom(ri); nRi = huts.features.length; marks = L.mergeLandmarks(marks, huts); console.log(`  ${nRi} refuges, cabanes et gîtes ajoutés`); }
const hull = L.domainFrom(d);
L.enrich(d, hull ? L.bufferHull(hull, 2500) : null);
let rt = null;
try { rt = await routes(); } catch (e) { console.warn('Camptocamp indisponible :', e.message); }

console.log('Écriture :');
await save('lifts.geojson', d.lifts);
await save('pistes.geojson', d.pistes);
await save('freeride.geojson', d.freeride);
await save('peaks.geojson', d.peaks);
await save('landmarks.geojson', marks);
if (rt) await save('routes.geojson', rt);
if (hull) await save('domain.json', L.roundCoords(hull));
await save('meta.json', {
  built: new Date().toISOString(),
  counts: { pistes: d.pistes.features.length, lifts: d.lifts.features.length, freeride: d.freeride.features.length, peaks: d.peaks.features.length, landmarks: marks.features.length, refuges: nRi, routes: rt ? rt.features.length : 0 },
  routes: !!rt,
  landmarks: marks.features.length > 0
});
console.log('Terminé.');
