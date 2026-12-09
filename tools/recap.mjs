// Récap du soir : météo de demain sur les 3 Vallées, envoyée en notification sur le téléphone (service gratuit ntfy).
// Lancé chaque soir par l'action GitHub « Récap du soir ». Aucune clé nécessaire.
//
// Réglages (GitHub › Settings › Secrets and variables › Actions) :
//   - secret   NTFY_TOPIC : le nom du « canal » ntfy (inventé par toi, difficile à deviner, ex. duss-thibaud-7f3k9q)
//   - variable DUSS_URL   : adresse de l'appli (facultatif), ouverte quand on touche la notification
// Essai sans rien envoyer : node tools/recap.mjs --test

import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const L = require('../lib.js');

const TOPIC = process.env.NTFY_TOPIC || '';
const APP = process.env.DUSS_URL || 'https://thibaud-plex.github.io/Duss/';
const TEST = process.argv.includes('--test');
const POINTS = [
  { name: 'en haut (2 700 m)', lat: 45.290, lon: 6.580, ele: 2700 },   // secteur Val Thorens
  { name: 'à mi-hauteur (2 000 m)', lat: 45.385, lon: 6.595, ele: 2000 } // secteur Méribel / Courchevel
];
const WMO = { 0: 'grand beau', 1: 'peu nuageux', 2: 'nuageux', 3: 'couvert', 45: 'brouillard', 48: 'brouillard givrant', 51: 'bruine', 53: 'bruine', 55: 'bruine',
  61: 'pluie', 63: 'pluie', 65: 'forte pluie', 71: 'neige faible', 73: 'neige', 75: 'forte neige', 77: 'grains de neige', 80: 'averses', 81: 'averses', 82: 'fortes averses',
  85: 'averses de neige', 86: 'fortes averses de neige', 95: 'orage', 96: 'orage', 99: 'orage' };

async function forecast(p) {
  const url = 'https://api.open-meteo.com/v1/forecast?latitude=' + p.lat + '&longitude=' + p.lon + '&elevation=' + p.ele +
    '&daily=snowfall_sum,temperature_2m_min,temperature_2m_max,wind_gusts_10m_max,wind_direction_10m_dominant,weather_code' +
    '&hourly=snowfall,wind_speed_10m,wind_direction_10m,wind_gusts_10m&past_days=2&forecast_days=2&timezone=Europe%2FParis';
  const r = await fetch(url, { headers: { 'User-Agent': 'Duss recap (appli perso)' } });
  if (!r.ok) throw new Error('Open-Meteo HTTP ' + r.status);
  return r.json();
}

const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
const top = await forecast(POINTS[0]);
const mid = await forecast(POINTS[1]);
const t = top.daily.time.length - 1; // demain
const now = Date.now();
const cur = Math.max(0, top.hourly.time.findIndex(x => new Date(x).getTime() > now - 3600e3));
const fresh24 = top.hourly.snowfall.slice(Math.max(0, cur - 24), cur).reduce((a, b) => a + (b || 0), 0);
const snowTomorrow = top.daily.snowfall_sum[t] || 0;
const gust = Math.round(Math.max(top.daily.wind_gusts_10m_max[t] || 0, mid.daily.wind_gusts_10m_max[t] || 0));
const dirTomorrow = top.daily.wind_direction_10m_dominant[t];
const lee48 = L.windLee(top.hourly, cur); // vent des 48 dernières heures
const date = new Date(top.daily.time[t] + 'T12:00:00').toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'Europe/Paris' });

const lines = [];
const warn = [];
lines.push(`Neige : ${snowTomorrow >= 1 ? Math.round(snowTomorrow) + ' cm prévus demain' : 'pas de chute prévue demain'}` + (fresh24 >= 1 ? ` (${Math.round(fresh24)} cm tombés ces dernières 24 h)` : ''));
if (snowTomorrow + fresh24 >= 20) warn.push('Grosse chute de neige : les jours qui suivent sont les plus dangereux en hors-piste.');
let windLine = `Vent : rafales jusqu’à ${gust} km/h`;
if (gust >= 30 && dirTomorrow != null) {
  const c = L.octant(dirTomorrow + 180), lee = [(c + 7) % 8, c, (c + 1) % 8].map(k => L.ASP_FR[L.ASP[k]]);
  windLine += ` de secteur ${L.cardinal(dirTomorrow)} : plaques à vent probables sur les pentes ${lee.join(', ')}`;
} else if (lee48 && lee48.lee.length) {
  windLine += `. Vent des 2 derniers jours : plaques possibles sur les pentes ${lee48.lee.map(k => L.ASP_FR[k]).join(', ')}`;
}
lines.push(windLine);
if (gust >= 70) warn.push('Tempête : remontées d’altitude probablement fermées.');
lines.push(`Températures : ${Math.round(top.daily.temperature_2m_min[t])}° / ${Math.round(top.daily.temperature_2m_max[t])}° ${POINTS[0].name}, ${Math.round(mid.daily.temperature_2m_min[t])}° / ${Math.round(mid.daily.temperature_2m_max[t])}° ${POINTS[1].name}`);
lines.push(`Ciel : ${WMO[top.daily.weather_code[t]] || '—'}`);
if (mid.daily.temperature_2m_max[t] > 3 && fresh24 >= 10) warn.push('Redoux après de la neige fraîche : coulées possibles l’après-midi.');
const msg = [...warn.map(w => '⚠️ ' + w), ...lines, '', 'Avant de partir : lis le bulletin avalanche du massif de la Vanoise (Météo-France, publié vers 16 h) et note les orientations dans Duss.'].join('\n');

const payload = {
  topic: TOPIC, title: `Duss · ${cap(date)}`, message: msg,
  tags: warn.length ? ['warning', 'snowflake'] : ['snowflake'], priority: warn.length ? 4 : 3, click: APP
};
if (TEST || !TOPIC) {
  console.log(TOPIC ? '(test : rien n’est envoyé)' : 'Secret NTFY_TOPIC absent : rien n’est envoyé.');
  console.log(payload.title + '\n' + msg);
  process.exit(0);
}
const r = await fetch('https://ntfy.sh/', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
if (!r.ok) { console.error('ntfy HTTP ' + r.status + ' : ' + (await r.text()).slice(0, 200)); process.exit(1); }
console.log('Notification envoyée.');
