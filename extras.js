/* extras.js — fonctions de sécurité et de confort ajoutées à Duss :
   1-2. Carte du danger du jour (orientations + altitudes du bulletin) et plaques à vent (vent des 48 h)
   4.   Pente sous les skis en direct (bandeau GPS)
   6.   Lumière du jour restante (calcul sans réseau) + rappel
   7.   Mode économie de batterie
   8.   Boussole vers la remontée ou la station la plus proche
   10.  Carnet de sorties (trace GPS, statistiques, notes, export GPX)
   app.js appelle X3V.init(...) au démarrage et quelques « points d'accroche » (position, météo, page Avalanches…). */
(function () {
  'use strict';
  const X = {};
  let A, L, $, state, map, store, esc, svg;
  const day0 = () => { const d = new Date(); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; };
  const hm = d => d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
  const dur = ms => { const m = Math.max(0, Math.round(ms / 60e3)); return m >= 60 ? `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, '0')}` : `${m} min`; };
  const km = m => m >= 1000 ? (m / 1000).toFixed(1).replace('.', ',') + ' km' : Math.round(m) + ' m';
  const fr = n => Math.round(n).toLocaleString('fr-FR');

  // ================================================================== 1-2. Carte du danger du jour
  let worker = null, seq = 0, ver = 0, dangerOn = false, leeOn = true, wind = null;
  const jobs = new Map();
  let danger = null; // { aspects: ['N','NE'], amin, amax, set: horodatage, src }
  const dangerValid = () => !!(danger && danger.aspects && danger.aspects.length && Date.now() - danger.set < 30 * 3600e3);
  const leeValid = () => !!(leeOn && wind && wind.lee && wind.lee.length);
  function cfg() {
    return {
      asp: dangerValid() ? L.aspMask(danger.aspects) : 0,
      amin: dangerValid() && Number.isFinite(danger.amin) ? danger.amin : -1000,
      amax: dangerValid() && Number.isFinite(danger.amax) ? danger.amax : 9000,
      lee: leeValid() ? L.aspMask(wind.lee) : 0, leeMin: 1800
    };
  }
  function setupWorker() {
    try {
      if (typeof OffscreenCanvas === 'undefined' || !window.Worker) return;
      worker = new Worker('slope-worker.js');
      worker.onmessage = ev => { const j = jobs.get(ev.data.id); if (!j) return; jobs.delete(ev.data.id); ev.data.err ? j.ko(new Error(ev.data.err)) : j.ok({ data: ev.data.buf }); };
      worker.onerror = () => { worker = null; };
    } catch (e) { worker = null; }
    maplibregl.addProtocol('danger', params => {
      const m = /danger:\/\/(\d+)\/(\d+)\/(\d+)/.exec(params.url);
      if (!worker || !m) return Promise.reject(new Error('indisponible'));
      const z = +m[1], x = +m[2], y = +m[3], id = ++seq;
      const url = A.URLS.dem.replace('{z}', z).replace('{x}', x).replace('{y}', y);
      return new Promise((ok, ko) => { jobs.set(id, { ok, ko }); worker.postMessage({ id, url, z, x, y, mode: 'danger', cfg: cfg() }); });
    });
  }
  function addDangerLayer() {
    map.addSource('danger', { type: 'raster', tiles: ['danger://{z}/{x}/{y}?v=0'], tileSize: 256, minzoom: 10, maxzoom: 14 });
    map.addLayer({ id: 'danger', type: 'raster', source: 'danger', layout: { visibility: 'none' }, paint: { 'raster-opacity': 0.8 } },
      map.getLayer('pistes-casing') ? 'pistes-casing' : undefined);
  }
  function refreshDanger() {
    if (!map || !map.getSource('danger')) return;
    ver++;
    map.getSource('danger').setTiles([`danger://{z}/{x}/{y}?v=${ver}`]);
  }
  function setDangerVisible(on, quiet) {
    if (on && !worker) { if (!quiet) A.toast('La carte du danger demande un iPhone à jour (iOS 16.4 ou plus).', 5000); on = false; }
    if (on && !dangerValid() && !leeValid()) { if (!quiet) A.toast('Saisis d’abord les orientations du bulletin (menu › Avalanches).', 5000); on = false; }
    dangerOn = on; store.set('dangerOn', on);
    if (map.getLayer('danger')) map.setLayoutProperty('danger', 'visibility', on ? 'visible' : 'none');
    $('#dangerLegend').classList.toggle('hidden', !on);
    $('#dangerLegend').querySelectorAll('span')[0].style.display = dangerValid() ? '' : 'none';
    $('#dangerLegend').querySelectorAll('span')[1].style.display = leeValid() ? '' : 'none';
  }
  function saveDanger(d) { danger = d; store.set('danger', d); refreshDanger(); setDangerVisible(dangerOn && (dangerValid() || leeValid()), true); }

  // Orientations sur une « rose » 3 × 3 (comme dans le bulletin)
  const ROSE = ['NW', 'N', 'NE', 'W', '*', 'E', 'SW', 'S', 'SE'];
  X.renderDangerCard = function (body) {
    const first = body.querySelector('.card'); if (!first) return;
    const d = dangerValid() ? danger : { aspects: [], amin: null, amax: null };
    const w = wind;
    const windTxt = w && w.from != null
      ? `Vent des 48 dernières heures : <b>${L.cardinal(w.from)}</b>, rafales jusqu’à <b>${w.max} km/h</b>. La neige soufflée s’accumule sur les pentes orientées <b>${w.lee.map(k => L.ASP_FR[k]).join(', ')}</b> : plaques à vent probables (hachures orange sur la carte).`
      : w ? `Vent faible ces 48 dernières heures (rafales max ${w.max} km/h) : peu de transport de neige.` : 'Vent des derniers jours : en attente de la météo.';
    const html = `<div class="card" id="dangerCard"><h3>${svg('avalanche', 22)} Carte du danger du jour</h3>
      <p class="small">Dans le bulletin, la « rose des pentes » noircit les orientations les plus dangereuses et indique une altitude. Coche-les ici : la carte colore en <b style="color:#c8002f">rouge</b> les pentes de plus de 30° qui cumulent les deux.</p>
      <div class="rose">${ROSE.map(k => k === '*' ? `<button data-asp="*" class="rose-c">Toutes</button>` : `<button data-asp="${k}" class="${d.aspects.includes(k) ? 'sel' : ''}" aria-pressed="${d.aspects.includes(k)}">${L.ASP_FR[k]}</button>`).join('')}</div>
      <div class="grid2 dalt"><label>Au-dessus de<input type="number" inputmode="numeric" id="dAmin" placeholder="ex. 2200" value="${d.amin != null ? d.amin : ''}"></label>
        <label>En dessous de (facultatif)<input type="number" inputmode="numeric" id="dAmax" placeholder="m" value="${d.amax != null ? d.amax : ''}"></label></div>
      <p class="muted small" id="dState">${dangerValid() ? `Saisi ${danger.src === 'bulletin' ? 'depuis le bulletin automatique' : 'à la main'} à ${hm(new Date(danger.set))}. Valable environ 24 h.` : 'Rien de saisi pour aujourd’hui.'}</p>
      <div class="note blue"><label class="lee"><input type="checkbox" id="dLee" ${leeOn ? 'checked' : ''}> <span>${windTxt}</span></label></div>
      <button class="btn block" id="dShow">${svg('layers', 20)} ${dangerOn ? 'Voir la carte' : 'Afficher sur la carte'}</button>
      ${dangerValid() ? `<button class="btn secondary block" id="dClear">Effacer la saisie</button>` : ''}
      <p class="muted small">Le danger existe aussi en dehors des zones colorées : c’est une aide pour lire le terrain, pas une garantie.</p></div>`;
    first.insertAdjacentHTML('afterend', html);
    const card = $('#dangerCard');
    const save = () => {
      const aspects = [...card.querySelectorAll('[data-asp].sel')].map(b => b.dataset.asp).filter(k => k !== '*');
      const amin = parseInt($('#dAmin').value, 10), amax = parseInt($('#dAmax').value, 10);
      saveDanger({ aspects, amin: Number.isFinite(amin) ? amin : null, amax: Number.isFinite(amax) ? amax : null, set: Date.now(), src: 'main' });
      $('#dState').textContent = aspects.length ? `Saisi à la main à ${hm(new Date())}. Valable environ 24 h.` : 'Coche au moins une orientation.';
    };
    card.querySelectorAll('[data-asp]').forEach(b => b.onclick = () => {
      if (b.dataset.asp === '*') {
        const all = card.querySelectorAll('[data-asp]:not([data-asp="*"])');
        const allOn = [...all].every(x => x.classList.contains('sel'));
        all.forEach(x => { x.classList.toggle('sel', !allOn); x.setAttribute('aria-pressed', !allOn); });
      } else { b.classList.toggle('sel'); b.setAttribute('aria-pressed', b.classList.contains('sel')); }
      save();
    });
    $('#dAmin').onchange = save; $('#dAmax').onchange = save;
    $('#dLee').onchange = e => { leeOn = e.target.checked; store.set('leeOn', leeOn); refreshDanger(); setDangerVisible(dangerOn, true); };
    $('#dShow').onclick = () => { setDangerVisible(true); if (dangerOn) A.openTab('carte'); };
    const clr = $('#dClear'); if (clr) clr.onclick = () => { saveDanger(null); A.openTab('avalanches'); };
  };
  // Bulletin automatique (clé Météo-France) : orientations pré-remplies si rien n'a été saisi à la main aujourd'hui
  X.fromBulletin = function (b) {
    if (dangerValid() && danger.src === 'main') return;
    saveDanger({ aspects: b.dirs.slice(), amin: danger && danger.amin, amax: danger && danger.amax, set: Date.now(), src: 'bulletin' });
  };
  X.onWeather = function (d, s) {
    try { wind = L.windLee(d.hourly, s.cur); state.wind = wind; refreshDanger(); } catch (e) { /* météo incomplète */ }
  };
  X.layerOptionHTML = () => `<button class="opt ${dangerOn ? 'sel' : ''}" data-danger="1"><span class="i">${svg('avalanche', 28)}</span><span>Danger du jour<small>${dangerValid() ? 'bulletin + vent' : leeValid() ? 'plaques à vent' : 'à saisir (Avalanches)'}</small></span></button>`;
  X.bindLayerOption = (body, again) => { const b = body.querySelector('[data-danger]'); if (b) b.onclick = () => { setDangerVisible(!dangerOn); again(); }; };
  function matchDanger(slope, aspect, alt) {
    if (!dangerValid() || slope < 30) return false;
    const k = L.ASP[L.octant(aspect)];
    return danger.aspects.includes(k) && alt >= (danger.amin ?? -1000) && alt <= (danger.amax ?? 9000);
  }
  function matchLee(slope, aspect, alt) { return leeValid() && slope >= 30 && alt >= 1800 && wind.lee.includes(L.ASP[L.octant(aspect)]); }

  // ================================================================== 4 + 6. Bandeau en direct
  let tracking = false, lastCalc = 0, lastPos = null, live = null;
  X.onPosition = function (pos) {
    tracking = true; lastPos = pos;
    $('#liveBar').classList.remove('hidden');
    if (rec) addPoint(pos);
    const now = Date.now();
    if (now - lastCalc < (eco ? 10000 : 4000)) return;
    lastCalc = now;
    calcHere(pos);
  };
  // La carte arrête de « suivre » dès qu'on la déplace, mais le GPS continue : on ne masque le bandeau que si le GPS est vraiment coupé
  X.onTrackingEnd = function () {
    setTimeout(() => {
      const ws = state.geo && state.geo._watchState;
      if (ws && ws !== 'OFF') return;
      tracking = false; if (!rec) $('#liveBar').classList.add('hidden');
    }, 50);
  };
  async function calcHere(pos) {
    const pt = [pos.lon, pos.lat], d = 20;
    const dLng = d / (111320 * Math.cos(pos.lat * Math.PI / 180)), dLat = d / 110540;
    const z = await A.elevations([pt, [pt[0] + dLng, pt[1]], [pt[0] - dLng, pt[1]], [pt[0], pt[1] + dLat], [pt[0], pt[1] - dLat]]);
    if (!z.every(Number.isFinite)) { $('#lvSlope').textContent = '—'; $('#lvInfo').textContent = 'relief indisponible'; return; }
    const sa = L.slopeAspect(z[1], z[2], z[3], z[4], d);
    const s = Math.round(sa.slope), alt = Math.round(Number.isFinite(pos.alt) && pos.alt ? pos.alt : z[0]);
    live = { s, aspect: sa.aspect, alt };
    const bar = $('#liveBar');
    bar.classList.toggle('red', s >= 35); bar.classList.toggle('orange', s >= 30 && s < 35);
    $('#lvSlope').textContent = s + '°';
    const tags = [];
    if (matchDanger(s, sa.aspect, alt)) tags.push('<em class="t-red">zone danger du jour</em>');
    else if (matchLee(s, sa.aspect, alt)) tags.push('<em class="t-or">plaques à vent possibles</em>');
    $('#lvInfo').innerHTML = `${L.ASP_FR[L.ASP[L.octant(sa.aspect)]]} · ${fr(alt)} m${tags.length ? ' · ' + tags.join('') : ''}`;
    updateDay();
  }
  function sunHere() {
    const p = lastPos || (map ? { lat: map.getCenter().lat, lon: map.getCenter().lng } : { lat: 45.35, lon: 6.6 });
    return L.sunTimes(new Date(), p.lat, p.lon);
  }
  function updateDay() {
    const t = sunHere(), now = new Date(), left = t.set - now;
    const el = $('#lvDay');
    if (now < t.rise) el.innerHTML = `${svg('sun', 15)} lever ${hm(t.rise)}`;
    else if (left > 0) { el.innerHTML = `${svg('sun', 15)} reste ${dur(left)} de jour`; el.classList.toggle('late', left < 90 * 60e3); }
    else el.innerHTML = `${svg('sun', 15)} nuit tombée`;
    // Rappel une fois par jour, 1 h 30 avant le coucher
    if (left > 0 && left < 90 * 60e3 && store.get('dayWarn', '') !== day0()) {
      store.set('dayWarn', day0());
      A.toast(`Il reste ${dur(left)} de jour (coucher vers ${hm(t.set)}). En montagne, l’ombre arrive plus tôt derrière les crêtes : prévois le retour.`, 9000);
    }
  }
  X.daylightCard = function (pl) {
    const t = L.sunTimes(new Date(), pl.lat, pl.lng), now = new Date(), left = t.set - now;
    const msg = now < t.rise ? `Le soleil se lève à ${hm(t.rise)}.` : left > 0 ? `Il reste <b>${dur(left)}</b> de jour.` : 'La nuit est tombée.';
    return `<div class="card"><h3>${svg('sun', 22)} Lumière du jour</h3>
      <div class="kv"><span>Lever</span><b>${hm(t.rise)}</b><span>Coucher</span><b>${hm(t.set)}</b></div>
      <p class="${left > 0 && left < 90 * 60e3 ? 'note' : 'small'}">${msg} En montagne, les versants passent à l’ombre bien avant le coucher du soleil : vise d’être revenu sur les pistes 1 h avant.</p></div>`;
  };

  // ================================================================== 7. Économie de batterie
  let eco = false;
  function setEco(on, quiet) {
    eco = on; store.set('eco', on);
    document.body.classList.toggle('eco', on);
    $('#ecoShade').classList.toggle('hidden', !on);
    $('#ecoBtn').setAttribute('aria-pressed', on); $('#ecoBtn').classList.toggle('on', on);
    $('#ecoSub').textContent = on ? 'activée : 2D, écran assombri' : 'désactivée';
    try { map.setPixelRatio(on ? 1 : Math.min(window.devicePixelRatio || 1, 2)); } catch (e) { /* ancienne version */ }
    if (on) {
      if (state.is3d) A.set3D(false, false);
      if (state.slopes) A.setSlopes(false);
      if (state.layers.contours) A.setLayer('contours', false);
    }
    try { state.geo._options.positionOptions = on ? { enableHighAccuracy: false, maximumAge: 20000, timeout: 30000 } : { enableHighAccuracy: true }; } catch (e) { /* rien */ }
    if (!quiet) A.toast(on ? 'Économie de batterie : carte en 2D, moins de détails, écran assombri, GPS moins fréquent.' : 'Économie de batterie désactivée.', 4500);
  }

  // ================================================================== 8. Boussole
  let heading = null, cmp = null;
  // Lecture du cap, quelle que soit la façon de tenir le téléphone (à plat ou incliné devant soi).
  // On prend la direction « vers l'avant » : le haut du téléphone quand il est à plat, son dos quand il est debout,
  // en mélangeant les deux en douceur. Puis on lisse pour éviter que l'aiguille tremble.
  let fx = null, fy = null, shown = null, raf = 0, lowAcc = false;
  const D = Math.PI / 180;
  function headingFrom(a, b, g) {
    const sA = Math.sin(a * D), cA = Math.cos(a * D), sB = Math.sin(b * D), cB = Math.cos(b * D), sG = Math.sin(g * D), cG = Math.cos(g * D);
    // Axe « haut du téléphone » et axe « dos du téléphone », projetés à l'horizontale (est, nord)
    const yE = -cB * sA, yN = cB * cA;
    const zE = -(cA * sG + sA * sB * cG), zN = -(sA * sG - cA * sB * cG);
    const e = yE + zE, n = yN + zN;
    if (Math.hypot(e, n) < 1e-3) return null;
    return (Math.atan2(e, n) / D + 360) % 360;
  }
  function onOrient(e) {
    let h = null;
    if (typeof e.webkitCompassHeading === 'number' && !isNaN(e.webkitCompassHeading)) {          // iPhone : cap déjà corrigé
      h = e.webkitCompassHeading;
      lowAcc = typeof e.webkitCompassAccuracy === 'number' && (e.webkitCompassAccuracy < 0 || e.webkitCompassAccuracy > 25);
    } else if ((e.absolute || e.type === 'deviceorientationabsolute') && e.alpha != null) {       // Android
      h = e.beta != null && e.gamma != null ? headingFrom(e.alpha, e.beta, e.gamma) : (360 - e.alpha) % 360;
    }
    if (h == null) return;
    h = (h + (screen.orientation && screen.orientation.angle ? screen.orientation.angle : 0)) % 360;
    // Lissage (sur le cercle, pour ne pas mélanger 359° et 1°)
    const x = Math.sin(h * D), y = Math.cos(h * D), k = 0.18;
    if (fx == null) { fx = x; fy = y; } else { fx += (x - fx) * k; fy += (y - fy) * k; }
    heading = (Math.atan2(fx, fy) / D + 360) % 360;
    if (!raf) raf = requestAnimationFrame(() => { raf = 0; drawArrow(); });
  }
  // Angle affiché « continu » : de 359° à 1°, l'aiguille avance de 2°, elle ne refait pas un tour dans l'autre sens
  function unwrap(prev, next) {
    if (prev == null) return next;
    const d = ((next - prev) % 360 + 540) % 360 - 180;
    return prev + d;
  }
  async function openCompass() {
    A.openTab('carte');
    try {
      if (window.DeviceOrientationEvent && typeof DeviceOrientationEvent.requestPermission === 'function') await DeviceOrientationEvent.requestPermission();
    } catch (e) { /* refus : on affichera la direction par rapport au nord */ }
    window.addEventListener('deviceorientationabsolute', onOrient);
    window.addEventListener('deviceorientation', onOrient);
    if (cmp) closeCompass();
    fx = fy = null; shown = null; heading = null;
    cmp = { mode: store.get('cmpMode', 'lift'), target: null, watch: null, pos: state.pos && Date.now() - state.pos.t < 120e3 ? state.pos : null };
    // Dès que la fiche de la boussole est fermée : on arrête le GPS de la boussole et on efface la ligne
    cmp.check = setInterval(() => { if (state.selected !== 'compass' || $('#sheet').classList.contains('hidden')) closeCompass(); }, 400);
    state.selected = 'compass';
    renderCompass();
    if (navigator.geolocation) cmp.watch = navigator.geolocation.watchPosition(p => {
      if (!cmp) return;
      cmp.pos = { lat: p.coords.latitude, lon: p.coords.longitude, alt: p.coords.altitude, acc: p.coords.accuracy, t: Date.now() };
      if (!cmp.target) pickTarget(); else drawArrow();
    }, () => { if (cmp) $('#cmpInfo').textContent = 'Position GPS introuvable. Autorise la localisation.'; }, { enableHighAccuracy: !eco, maximumAge: 5000, timeout: 30000 });
    if (cmp.pos) pickTarget();
  }
  function closeCompass() {
    window.removeEventListener('deviceorientationabsolute', onOrient);
    window.removeEventListener('deviceorientation', onOrient);
    if (cmp && cmp.watch != null) navigator.geolocation.clearWatch(cmp.watch);
    if (cmp && cmp.check) clearInterval(cmp.check);
    cmp = null;
    if (map.getSource('compass')) map.getSource('compass').setData({ type: 'FeatureCollection', features: [] });
  }
  // Cadran : graduations tous les 15°, points cardinaux ; il tourne avec le téléphone pour que le N reste au nord
  function dialSVG() {
    let ticks = '';
    for (let a = 0; a < 360; a += 15) {
      const major = a % 90 === 0, mid = a % 45 === 0;
      const r1 = 70, r2 = major ? 58 : mid ? 62 : 65;
      const x = Math.sin(a * Math.PI / 180), y = -Math.cos(a * Math.PI / 180);
      ticks += `<line x1="${80 + x * r1}" y1="${80 + y * r1}" x2="${80 + x * r2}" y2="${80 + y * r2}" class="${major ? 'tk-M' : 'tk'}"/>`;
    }
    const lab = (t, a, cls) => { const x = 80 + Math.sin(a * Math.PI / 180) * 47, y = 80 - Math.cos(a * Math.PI / 180) * 47; return `<text x="${x}" y="${y}" class="${cls}" transform="rotate(${a} ${x} ${y})">${t}</text>`; };
    return `<svg viewBox="0 0 160 160" class="cmp-svg" aria-hidden="true">
      <circle cx="80" cy="80" r="76" class="cmp-ring"/>
      <g id="cmpDialG" class="cmp-rot">${ticks}${lab('N', 0, 'lb-N')}${lab('E', 90, 'lb')}${lab('S', 180, 'lb')}${lab('O', 270, 'lb')}</g>
      <path d="M80 1 86 11H74z" class="cmp-index"/>
      <g id="cmpNeedle" class="cmp-rot">
        <path d="M80 20 87 80H73z" class="nd-f"/><path d="M80 20 80 80H73z" class="nd-fs"/>
        <path d="M73 80h14l-7 52z" class="nd-b"/>
        <circle cx="80" cy="80" r="7.5" class="nd-c"/><circle cx="80" cy="80" r="2.6" class="nd-c2"/>
      </g></svg>`;
  }
  function renderCompass() {
    A.openSheet(`<h2>${svg('compass', 24)} Boussole</h2>
      <div class="fchips cmp-modes"><button class="fchip ${cmp.mode === 'lift' ? 'sel' : ''}" data-cm="lift">Remontée la plus proche</button><button class="fchip ${cmp.mode === 'village' ? 'sel' : ''}" data-cm="village">Station la plus proche</button></div>
      <div class="cmp"><div class="cmp-dial" id="cmpDial">${dialSVG()}</div>
        <div><p class="cmp-name" id="cmpName">Recherche de ta position…</p><p class="cmp-dist" id="cmpDist"></p><p class="cmp-ok hidden" id="cmpOk">Droit devant</p><p class="muted small" id="cmpInfo"></p></div></div>
      <p class="note red small">Direction à vol d’oiseau : ne descends jamais tout droit dans une pente inconnue. Suis le terrain, les pistes balisées ou ta trace de montée.</p>
      <button class="btn secondary block" id="cmpNorth">${svg('compass', 20)} Remettre la carte au nord</button>`);
    $('#sheetBody').querySelectorAll('[data-cm]').forEach(b => b.onclick = () => { cmp.mode = b.dataset.cm; store.set('cmpMode', cmp.mode); cmp.target = null; renderCompass(); if (cmp.pos) pickTarget(); });
    $('#cmpNorth').onclick = () => map.easeTo({ bearing: 0, duration: 600 });
  }
  async function pickTarget() {
    const here = [cmp.pos.lon, cmp.pos.lat];
    if (cmp.mode === 'village') {
      let best = null;
      for (const v of L.VILLAGES) { const d = L.haversine(here, [v[1], v[2]]); if (!best || d < best.d) best = { d, name: v[0], pt: [v[1], v[2]] }; }
      cmp.target = best;
    } else {
      const lifts = state.data && state.data.lifts ? state.data.lifts.features : [];
      if (!lifts.length) { $('#cmpName').textContent = 'Remontées pas encore chargées.'; return; }
      // Les 6 remontées les plus proches, puis leur gare du bas (point le plus bas) la plus proche
      const near = lifts.map(f => { const c = f.geometry.coordinates; const a = c[0], b = c[c.length - 1]; return { f, a, b, d: Math.min(L.haversine(here, a), L.haversine(here, b)) }; })
        .sort((x, y) => x.d - y.d).slice(0, 6);
      const z = await A.elevations(near.flatMap(n => [n.a, n.b]));
      let best = null;
      near.forEach((n, i) => {
        const za = z[2 * i], zb = z[2 * i + 1];
        const low = Number.isFinite(za) && Number.isFinite(zb) ? (za <= zb ? n.a : n.b) : n.a;
        const d = L.haversine(here, low);
        if (!best || d < best.d) best = { d, name: n.f.properties.name || 'Remontée sans nom', pt: low };
      });
      if (!cmp) return;
      cmp.target = best;
    }
    const alt = await A.elevAt(cmp.target.pt[0], cmp.target.pt[1]).catch(() => NaN);
    if (cmp && cmp.target) cmp.target.alt = alt;
    drawArrow();
  }
  function drawArrow() {
    if (!cmp) return;
    if (state.selected !== 'compass') { closeCompass(); return; }
    if (!cmp.pos || !cmp.target) return;
    const here = [cmp.pos.lon, cmp.pos.lat], t = cmp.target;
    const brg = L.bearing(here, t.pt), d = L.haversine(here, t.pt);
    const rel = heading != null ? brg - heading : brg;
    const needle = $('#cmpNeedle'); if (!needle) return;
    shown = heading != null ? unwrap(shown, heading) : 0;
    cmp.nd = unwrap(cmp.nd, brg - shown);
    needle.style.transform = `rotate(${cmp.nd}deg)`;
    $('#cmpDialG').style.transform = `rotate(${-shown}deg)`;
    const ahead = heading != null && Math.abs(((rel % 360) + 540) % 360 - 180) < 12;
    $('#cmpDial').classList.toggle('ok', ahead); $('#cmpOk').classList.toggle('hidden', !ahead);
    $('#cmpName').textContent = t.name;
    const hereAlt = Number.isFinite(cmp.pos.alt) && cmp.pos.alt ? cmp.pos.alt : (live && live.alt);
    const dz = Number.isFinite(t.alt) && Number.isFinite(hereAlt) ? Math.round(t.alt - hereAlt) : null;
    $('#cmpDist').textContent = `${km(d)} · cap ${Math.round(brg)}° (${L.cardinal(brg)})${dz != null ? ` · ${dz > 0 ? '+' : ''}${fr(dz)} m` : ''}`;
    $('#cmpInfo').textContent = heading == null ? 'Boussole du téléphone indisponible : l’aiguille indique le cap par rapport au nord (en haut).'
      : lowAcc ? 'Boussole imprécise : fais quelques « 8 » dans l’air avec le téléphone pour la recalibrer.'
      : 'L’aiguille pointe vers la cible : tourne-toi jusqu’à ce qu’elle soit droite devant toi. Si elle est instable, éloigne-toi des objets métalliques et fais quelques « 8 » avec le téléphone.';
    if (map.getSource('compass')) map.getSource('compass').setData({ type: 'Feature', geometry: { type: 'LineString', coordinates: [here, t.pt] }, properties: {} });
  }

  // ================================================================== 10. Carnet de sorties
  // Stockage dans la base locale du navigateur (IndexedDB) : plusieurs saisons de traces sans saturer le téléphone
  const DB = {
    db: null,
    open() {
      if (this.db) return Promise.resolve(this.db);
      return new Promise((ok, ko) => {
        const r = indexedDB.open('duss', 1);
        r.onupgradeneeded = () => r.result.createObjectStore('sorties', { keyPath: 'id' });
        r.onsuccess = () => { this.db = r.result; ok(this.db); };
        r.onerror = () => ko(r.error);
      });
    },
    async tx(mode, fn) { const db = await this.open(); return new Promise((ok, ko) => { const t = db.transaction('sorties', mode); const s = t.objectStore('sorties'); const r = fn(s); t.oncomplete = () => ok(r && r.result); t.onerror = () => ko(t.error); }); },
    put(o) { return this.tx('readwrite', s => s.put(o)); },
    del(id) { return this.tx('readwrite', s => s.delete(id)); },
    all() { return this.tx('readonly', s => s.getAll()); }
  };
  let rec = null, recWatch = null, wake = null, recTimer = null;
  function stats(pts) {
    let dist = 0, up = 0, down = 0, amax = -Infinity, ref = null;
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i];
      if (i) dist += L.haversine([pts[i - 1][0], pts[i - 1][1]], [p[0], p[1]]);
      if (Number.isFinite(p[2])) {
        amax = Math.max(amax, p[2]);
        if (ref == null) ref = p[2];
        else if (Math.abs(p[2] - ref) >= 8) { if (p[2] > ref) up += p[2] - ref; else down += ref - p[2]; ref = p[2]; } // seuil anti-bruit GPS
      }
    }
    return { dist, up: Math.round(up), down: Math.round(down), amax: Number.isFinite(amax) ? Math.round(amax) : null };
  }
  function addPoint(pos) {
    if (!rec || (pos.acc && pos.acc > 50)) return;
    const p = [Math.round(pos.lon * 1e5) / 1e5, Math.round(pos.lat * 1e5) / 1e5, Number.isFinite(pos.alt) && pos.alt ? Math.round(pos.alt) : null, Math.round(Date.now() / 1000)];
    const last = rec.pts[rec.pts.length - 1];
    if (last && L.haversine([last[0], last[1]], [p[0], p[1]]) < 12 && p[3] - last[3] < 60) return;
    rec.pts.push(p);
    drawTrack(rec.pts);
    updateRecBadge();
    if (rec.pts.length % 10 === 0) DB.put(rec).catch(() => {});
  }
  function updateRecBadge() {
    if (!rec) return;
    $('#lvRecTxt').textContent = `${km(stats(rec.pts).dist)} · ${dur(Date.now() - rec.start)}`;
  }
  function drawTrack(pts, fit) {
    if (!map.getSource('track')) return;
    map.getSource('track').setData(pts && pts.length > 1 ? { type: 'Feature', geometry: { type: 'LineString', coordinates: pts.map(p => [p[0], p[1]]) }, properties: {} } : { type: 'FeatureCollection', features: [] });
    if (fit && pts && pts.length > 1) {
      const b = pts.reduce((bb, p) => bb.extend([p[0], p[1]]), new maplibregl.LngLatBounds([pts[0][0], pts[0][1]], [pts[0][0], pts[0][1]]));
      map.fitBounds(b, { padding: 60, duration: 800 });
    }
  }
  async function startRec() {
    if (!navigator.geolocation) { A.toast('GPS indisponible sur cet appareil.'); return; }
    const r = A.riskToday();
    rec = { id: Date.now(), start: Date.now(), end: null, pts: [], note: '', recording: true, risk: r ? r.level : null,
      wx: state.wxSum ? { fresh24: Math.round(state.wxSum.fresh24 || 0), t: Math.round(state.wxSum.tnow ?? 0) } : null };
    await DB.put(rec).catch(() => {});
    watchRec();
    A.toast('Enregistrement démarré. Garde l’appli ouverte : sur iPhone, l’enregistrement s’arrête quand l’écran est verrouillé.', 7000);
  }
  function watchRec() {
    recWatch = navigator.geolocation.watchPosition(p => {
      const pos = { lat: p.coords.latitude, lon: p.coords.longitude, alt: p.coords.altitude, acc: p.coords.accuracy, t: Date.now() };
      state.pos = pos;
      X.onPosition(pos);
    }, () => {}, { enableHighAccuracy: !eco, maximumAge: 5000, timeout: 30000 });
    $('#liveBar').classList.remove('hidden');
    $('#lvRec').classList.remove('hidden');
    document.body.classList.add('rec');
    clearInterval(recTimer); recTimer = setInterval(updateRecBadge, 30e3);
    if (store.get('wake', false) && navigator.wakeLock) navigator.wakeLock.request('screen').then(w => { wake = w; }).catch(() => {});
    updateRecBadge();
  }
  async function stopRec() {
    if (!rec) return;
    if (recWatch != null) navigator.geolocation.clearWatch(recWatch);
    recWatch = null; clearInterval(recTimer);
    if (wake) { wake.release().catch(() => {}); wake = null; }
    rec.end = Date.now(); rec.recording = false;
    Object.assign(rec, stats(rec.pts));
    const done = rec; rec = null;
    $('#lvRec').classList.add('hidden'); document.body.classList.remove('rec');
    if (!tracking) $('#liveBar').classList.add('hidden');
    if (done.pts.length < 2) { await DB.del(done.id).catch(() => {}); A.toast('Sortie trop courte : rien d’enregistré.'); drawTrack(null); return; }
    await DB.put(done).catch(() => A.toast('Impossible d’enregistrer la sortie (stockage plein ?).'));
    A.toast(`Sortie enregistrée : ${km(done.dist)}, ${fr(done.down)} m de descente.`, 5000);
    A.openTab('carnet');
  }
  function gpx(o) {
    const pts = o.pts.map(p => `<trkpt lat="${p[1]}" lon="${p[0]}">${p[2] != null ? `<ele>${p[2]}</ele>` : ''}<time>${new Date(p[3] * 1000).toISOString()}</time></trkpt>`).join('');
    return `<?xml version="1.0" encoding="UTF-8"?><gpx version="1.1" creator="Duss" xmlns="http://www.topografix.com/GPX/1/1"><trk><name>${esc('Sortie du ' + new Date(o.start).toLocaleDateString('fr-FR'))}</name>${o.note ? `<desc>${esc(o.note)}</desc>` : ''}<trkseg>${pts}</trkseg></trk></gpx>`;
  }
  async function exportGpx(o) {
    const name = `sortie-${new Date(o.start).toISOString().slice(0, 10)}.gpx`;
    const file = new File([gpx(o)], name, { type: 'application/gpx+xml' });
    try { if (navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], title: name }); return; } } catch (e) { if (e.name === 'AbortError') return; }
    const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = name; document.body.appendChild(a); a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
  }
  X.renderCarnet = async function () {
    const body = $('#carnetBody');
    let list = [];
    try { list = (await DB.all()).filter(o => !o.recording).sort((a, b) => b.start - a.start); } catch (e) { body.innerHTML = '<div class="card"><p>Stockage indisponible sur ce navigateur (navigation privée ?).</p></div>'; return; }
    const R = L.RISK || {};
    body.innerHTML = `<div class="card"><h3>${svg('rec', 22)} Enregistrer une sortie</h3>
        ${rec ? `<p><b>Enregistrement en cours</b> depuis ${hm(new Date(rec.start))} : ${km(stats(rec.pts).dist)}.</p><button class="btn danger block" id="recStop">${svg('stop', 20)} Arrêter et enregistrer</button>`
              : `<p class="small">La trace GPS, la distance, le dénivelé et l’altitude max sont gardés dans le téléphone.</p><button class="btn block" id="recStart">${svg('rec', 20)} Démarrer l’enregistrement</button>`}
        <label class="lee small"><input type="checkbox" id="recWake" ${store.get('wake', false) ? 'checked' : ''}> <span>Garder l’écran allumé pendant l’enregistrement (plus fiable, consomme plus de batterie).</span></label>
        <p class="muted small">Sur iPhone, une page web ne peut pas suivre le GPS écran verrouillé : la trace s’interrompt et reprend à la réouverture.</p></div>
      ${list.length ? list.map(o => `<button class="card out" data-out="${o.id}">
          <span class="out-d"><b>${new Date(o.start).toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short' })}</b><small>${hm(new Date(o.start))} – ${hm(new Date(o.end))}</small></span>
          <span class="out-s"><b>${km(o.dist || 0)}</b><small>${fr(o.down || 0)} m ↓${o.amax ? ` · max ${fr(o.amax)} m` : ''}</small></span>
          ${o.risk ? `<span class="out-r" style="background:${(R[o.risk] || {}).color || '#ccc'}">${o.risk}</span>` : ''}
          ${o.note ? `<span class="out-n">${esc(o.note.slice(0, 90))}</span>` : ''}</button>`).join('')
        : '<div class="card"><p class="muted">Aucune sortie enregistrée pour l’instant.</p></div>'}`;
    const s1 = $('#recStart'); if (s1) s1.onclick = () => startRec().then(() => X.renderCarnet());
    const s2 = $('#recStop'); if (s2) s2.onclick = stopRec;
    $('#recWake').onchange = e => store.set('wake', e.target.checked);
    body.querySelectorAll('[data-out]').forEach(b => b.onclick = () => showOuting(list.find(o => String(o.id) === b.dataset.out)));
  };
  function showOuting(o) {
    A.openTab('carte');
    drawTrack(o.pts, true);
    state.selected = 'out' + o.id;
    const R = L.RISK || {};
    A.openSheet(`<h2>${svg('book', 24)} Sortie du ${new Date(o.start).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })}</h2>
      <div class="stats"><div class="stat"><b>${km(o.dist || 0)}</b><span>distance</span></div><div class="stat"><b>${fr(o.down || 0)} m</b><span>descente</span></div>
        <div class="stat"><b>${fr(o.up || 0)} m</b><span>montée</span></div><div class="stat"><b>${o.amax ? fr(o.amax) + ' m' : '—'}</b><span>altitude max</span></div>
        <div class="stat"><b>${dur(o.end - o.start)}</b><span>durée</span></div>${o.risk ? `<div class="stat"><b>${o.risk}/5</b><span>risque ${esc(((R[o.risk] || {}).name || '').toLowerCase())}</span></div>` : ''}</div>
      ${o.wx ? `<p class="muted small">Conditions au départ : ${o.wx.t}°, ${o.wx.fresh24} cm de neige fraîche sur 24 h.</p>` : ''}
      <label class="small"><b>Note</b> (neige, passages, ce qui a bien ou mal marché)<textarea id="outNote" rows="4">${esc(o.note || '')}</textarea></label>
      <button class="btn block" id="outGpx">${svg('download', 20)} Exporter la trace (GPX)</button>
      <button class="btn danger block" id="outDel">Supprimer cette sortie</button>`, true);
    $('#outNote').onchange = e => { o.note = e.target.value; DB.put(o).catch(() => {}); };
    $('#outGpx').onclick = () => exportGpx(o);
    let armed = false;
    $('#outDel').onclick = async e => {
      if (!armed) { armed = true; e.target.textContent = 'Appuie encore pour confirmer la suppression'; return; }
      await DB.del(o.id).catch(() => {}); drawTrack(null); A.closeSheet(); A.toast('Sortie supprimée.');
    };
  }
  async function resumeRec() {
    try {
      const open = (await DB.all()).find(o => o.recording);
      if (!open) return;
      const last = open.pts[open.pts.length - 1];
      if (last && Date.now() / 1000 - last[3] < 3 * 3600) { rec = open; drawTrack(rec.pts); watchRec(); A.toast('Enregistrement de la sortie repris.', 4000); }
      else { rec = open; await stopRec(); }
    } catch (e) { /* rien */ }
  }

  // ================================================================== Démarrage
  X.onLevel = function (n) {
    if (n >= 2 && eco) setEco(false, true);
    setDangerVisible(n >= 2 && (dangerValid() || leeValid()), true);
  };
  X.init = function (api) {
    A = api; L = api.L; $ = api.$; state = api.state; store = api.store; esc = api.esc; svg = window.I3V.svg;
    map = state.map;
    danger = store.get('danger', null); leeOn = store.get('leeOn', true);
    setupWorker();
    document.querySelectorAll('#drawer [data-x]').forEach(b => b.onclick = () => { if (b.dataset.x === 'eco') setEco(!eco); });
    $('#lvRec').onclick = () => { if (rec) stopRec(); };
    $('#mapCompass').onclick = openCompass;
    const ready = () => {
      addDangerLayer();
      map.addSource('track', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
      map.addLayer({ id: 'track', type: 'line', source: 'track', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': '#e3003c', 'line-width': 4, 'line-opacity': 0.9 } });
      map.addSource('compass', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
      map.addLayer({ id: 'compass', type: 'line', source: 'compass', paint: { 'line-color': '#0a7cff', 'line-width': 3, 'line-dasharray': [1.5, 1.5] } });
      const needleMap = $('#mapCompass .mc-needle');
      const turn = () => { needleMap.style.transform = `rotate(${-map.getBearing()}deg)`; };
      map.on('rotate', turn); turn();
      if (store.get('dangerOn', false)) setDangerVisible(true, true);
      if (store.get('eco', false)) setEco(true, true);
      resumeRec();
    };
    if (map.loaded() && map.isStyleLoaded()) ready(); else map.once('load', ready);
    setInterval(() => { if (!document.hidden && (tracking || rec)) updateDay(); }, 60e3);
  };
  // Pour les tests
  X._debug = { cfg, setEco, openCompass, startRec, stopRec, stats, get danger() { return danger; }, get wind() { return wind; } };
  window.X3V = X;
})();
