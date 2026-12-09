/* filters.js — ce qu'on affiche sur la carte : réglages, préréglages, expressions de filtre MapLibre et panneau.
   Aucun accès à la carte ici : app.js applique le résultat. */
(function (root) {
  'use strict';
  const L = root.L3V;
  const F = {};

  F.SECTORS = [['courchevel', 'Courchevel'], ['meribel', 'Méribel'], ['belleville', 'Menuires / St-Martin'], ['valthorens', 'Val Thorens'], ['orelle', 'Orelle']];
  F.DIFFS = [['verte', 'Vertes', '#1e9e4a'], ['bleue', 'Bleues', '#1f6feb'], ['rouge', 'Rouges', '#e3261b'], ['noire', 'Noires', '#111111']];
  F.LIFTS = [['grosse', 'Téléphériques, télécabines'], ['siege', 'Télésièges'], ['teleski', 'Téléskis'], ['debutant', 'Tapis débutants']];
  F.MARKS = [['lac', 'Lacs', '#2b7bd6'], ['refuge', 'Refuges gardés', '#8a5a2b'], ['cabane', 'Cabanes', '#b45309'], ['gite', 'Gîtes', '#c08a3e'], ['abri', 'Abris', '#5b6675'],
    ['col', 'Cols', '#7c3aed'], ['belvedere', 'Points de vue', '#0f766e'], ['notable', 'Lieux notables', '#c2410c']];
  F.RATING_TXT = { 1: '1 — facile', 2: '2 — peu difficile', 3: '3 — assez difficile', 4: '4 — difficile', 5: '5 — tout' };

  F.defaults = () => ({
    sectors: F.SECTORS.map(s => s[0]),
    diff: ['verte', 'bleue', 'rouge', 'noire'],
    lifts: ['grosse', 'siege', 'teleski'],
    marks: ['lac', 'refuge', 'cabane', 'abri', 'col'],   // points de repère affichés
    freeride: true,          // tracés hors-piste OpenStreetMap
    routesMax: 5,            // cotation ski max des itinéraires Camptocamp (0 = masqués)
    peaks: 10,               // nombre de sommets nommés (0 = aucun)
    slopeOpacity: 0.7
  });

  F.PRESETS = {
    tout: { label: 'Tout', sub: 'tout afficher', apply: f => Object.assign(f, F.defaults(), { lifts: ['grosse', 'siege', 'teleski', 'debutant'], marks: F.MARKS.map(m => m[0]), peaks: 20 }) },
    epure: { label: 'Épuré', sub: 'l’essentiel pour se repérer', apply: f => Object.assign(f, { diff: ['bleue', 'rouge', 'noire'], lifts: ['grosse', 'siege'], marks: ['lac', 'refuge', 'cabane'], freeride: false, routesMax: 0, peaks: 6 }) },
    horspiste: { label: 'Hors-piste', sub: 'itinéraires + remontées', apply: f => Object.assign(f, { diff: [], lifts: ['grosse', 'siege'], marks: ['lac', 'refuge', 'cabane', 'abri', 'col'], freeride: true, routesMax: 5, peaks: 12 }) }
  };

  // Lecture d'un réglage enregistré, en complétant ce qui manque
  F.load = saved => {
    const f = Object.assign(F.defaults(), saved || {});
    if (!Array.isArray(f.sectors) || !f.sectors.length) f.sectors = F.defaults().sectors;
    if (saved && !saved.v2) { if (!f.marks.includes('cabane')) f.marks.push('cabane'); } // nouvelle catégorie : affichée par défaut
    f.v2 = true;
    return f;
  };
  F.isDefault = f => { const a = Object.assign({}, F.load(f)), b = F.defaults(); delete a.v2; delete b.v2; return JSON.stringify(a) === JSON.stringify(b); };

  const inList = (prop, list) => ['in', ['get', prop], ['literal', list]];
  // Expressions MapLibre (évaluées par la carte elle-même : aucun rechargement des données)
  F.expr = function (f) {
    const sec = inList('sector', f.sectors);
    return {
      pistes: f.diff.length ? ['all', sec, inList('dgroup', f.diff.concat('autre'))] : null,
      lifts: f.lifts.length ? ['all', sec, inList('lgroup', f.lifts)] : null,
      marks: f.marks.length ? ['all', sec, inList('cat', f.marks)] : null,
      freeride: f.freeride ? sec : null,
      routes: f.routesMax > 0 ? ['all', sec, ['<', ['coalesce', ['get', 'rating'], 0], f.routesMax + 1]] : null,
      peaks: f.peaks > 0 ? ['<=', ['get', 'rank'], f.peaks] : null
    };
  };

  // Combien d'éléments restent visibles (pour l'afficher dans le panneau)
  F.count = function (f, data, routes, marks) {
    const ok = (p) => f.sectors.includes(p.sector);
    const n = { pistes: 0, lifts: 0, routes: 0, marks: null };
    if (marks) n.marks = marks.features.filter(x => ok(x.properties) && f.marks.includes(x.properties.cat)).length;
    if (data) {
      if (f.diff.length) n.pistes = data.pistes.features.filter(x => ok(x.properties) && (f.diff.includes(x.properties.dgroup) || x.properties.dgroup === 'autre')).length;
      n.lifts = data.lifts.features.filter(x => ok(x.properties) && f.lifts.includes(x.properties.lgroup)).length;
    }
    if (routes && f.routesMax > 0) n.routes = routes.features.filter(x => ok(x.properties) && (x.properties.rating || 0) < f.routesMax + 1).length;
    return n;
  };

  const esc = L.esc;
  const chip = (attr, val, on, label, dot) =>
    `<button class="fchip ${on ? 'sel' : ''}" data-${attr}="${esc(val)}" aria-pressed="${on}"${dot ? ` style="--dot:${dot}"` : ''}>${dot ? '<i></i>' : ''}${esc(label)}</button>`;

  // Contenu du panneau « Filtres »
  F.html = function (f, n) {
    const cnt = n ? `<p class="fcount">${F.countText(n)}</p>` : '';
    return `<h2>${root.I3V ? root.I3V.svg('sliders', 24) : ''} Quoi afficher</h2>${cnt}
      <div class="presets">${Object.entries(F.PRESETS).map(([k, p]) => `<button class="opt" data-preset="${k}"><span>${esc(p.label)}<small>${esc(p.sub)}</small></span></button>`).join('')}</div>

      <h3 class="sec">Secteurs</h3>
      <div class="fchips">${F.SECTORS.map(([k, t]) => chip('sector', k, f.sectors.includes(k), t)).join('')}</div>

      <h3 class="sec">Pistes</h3>
      <div class="fchips">${F.DIFFS.map(([k, t, c]) => chip('diff', k, f.diff.includes(k), t, c)).join('')}</div>

      <h3 class="sec">Remontées</h3>
      <div class="fchips">${F.LIFTS.map(([k, t]) => chip('lift', k, f.lifts.includes(k), t)).join('')}</div>

      <h3 class="sec">Points de repère</h3>
      <div class="fchips">${F.MARKS.map(([k, t, c]) => chip('mark', k, f.marks.includes(k), t, c)).join('')}</div>

      <h3 class="sec">Hors-piste</h3>
      <div class="fchips">${chip('freeride', '1', f.freeride, 'Tracés hors-piste (orange pointillé)')}</div>
      <label class="frange"><span>Itinéraires jusqu’à la cotation <b id="vRoutes">${f.routesMax ? F.RATING_TXT[f.routesMax] : 'masqués'}</b></span>
        <input type="range" min="0" max="5" step="1" value="${f.routesMax}" data-range="routesMax"></label>

      <h3 class="sec">Sommets et pentes</h3>
      <label class="frange"><span>Sommets nommés <b id="vPeaks">${f.peaks || 'aucun'}</b></span>
        <input type="range" min="0" max="20" step="1" value="${f.peaks}" data-range="peaks"></label>
      <label class="frange"><span>Opacité de la carte des pentes <b id="vSlope">${Math.round(f.slopeOpacity * 100)} %</b></span>
        <input type="range" min="0.2" max="1" step="0.05" value="${f.slopeOpacity}" data-range="slopeOpacity"></label>

      <button class="btn secondary block" data-reset="1">Tout réafficher</button>`;
  };

  F.countText = n => `${n.pistes} pistes · ${n.lifts} remontées · ${n.routes} itinéraires` + (n.marks != null ? ` · ${n.marks} repères` : '');

  // Texte des valeurs de curseurs (mis à jour pendant qu'on glisse)
  F.rangeLabel = (k, v) => k === 'routesMax' ? (v ? F.RATING_TXT[v] : 'masqués') : k === 'peaks' ? (v || 'aucun') : Math.round(v * 100) + ' %';
  F.rangeTarget = { routesMax: 'vRoutes', peaks: 'vPeaks', slopeOpacity: 'vSlope' };

  // Applique un clic sur une pastille ; renvoie true si le réglage a changé
  F.toggle = function (f, el) {
    const flip = (list, v) => list.includes(v) ? list.filter(x => x !== v) : list.concat(v);
    if (el.dataset.sector) {
      const next = flip(f.sectors, el.dataset.sector);
      if (!next.length) return false; // toujours au moins un secteur
      f.sectors = next; return true;
    }
    if (el.dataset.diff) { f.diff = flip(f.diff, el.dataset.diff); return true; }
    if (el.dataset.lift) { f.lifts = flip(f.lifts, el.dataset.lift); return true; }
    if (el.dataset.mark) { f.marks = flip(f.marks, el.dataset.mark); return true; }
    if (el.dataset.freeride) { f.freeride = !f.freeride; return true; }
    if (el.dataset.preset) { F.PRESETS[el.dataset.preset].apply(f); return true; }
    if (el.dataset.reset) { Object.assign(f, F.defaults()); return true; }
    return false;
  };

  root.F3V = F;
  if (typeof module !== 'undefined') module.exports = F;
})(typeof self !== 'undefined' ? self : this);
