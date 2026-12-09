/* slope-worker.js — calculs de relief en arrière-plan, pour que la carte reste fluide.
   Deux modes :
   - « slope »  : carte des pentes (couleurs à partir de 30°)
   - « danger » : carte du danger du jour = pentes ≥ 30° ET orientation citée par le bulletin ET dans la bonne tranche d'altitude,
                  + pentes « sous le vent » (plaques à vent probables) en hachures orange.
   Reçoit { id, url, z, x, y, mode, cfg }, renvoie { id, buf } (image PNG) ou { id, err }. */
'use strict';
const COLORS = [[45, [176, 54, 159]], [40, [227, 0, 27]], [35, [255, 140, 0]], [30, [242, 230, 0]]];

async function decode(url) {
  const r = await fetch(url, { mode: 'cors' });
  if (!r.ok) throw new Error('HTTP ' + r.status);
  const bmp = await createImageBitmap(await r.blob());
  const src = new OffscreenCanvas(256, 256).getContext('2d', { willReadFrequently: true });
  src.drawImage(bmp, 0, 0);
  const d = src.getImageData(0, 0, 256, 256).data;
  const h = new Float32Array(65536); // altitudes (format « terrarium »)
  for (let i = 0; i < 65536; i++) h[i] = d[i * 4] * 256 + d[i * 4 + 1] + d[i * 4 + 2] / 256 - 32768;
  return h;
}

self.onmessage = async (ev) => {
  const { id, url, z, y, mode, cfg } = ev.data;
  try {
    const h = await decode(url);
    const n = Math.PI * (1 - 2 * (y + 0.5) / 2 ** z);
    const res = 156543.03392 * Math.cos(Math.atan(Math.sinh(n))) / 2 ** z; // mètres par pixel
    const out = new OffscreenCanvas(256, 256);
    const ctx = out.getContext('2d');
    const img = ctx.createImageData(256, 256), o = img.data;
    const at = (i, j) => h[(j < 0 ? 0 : j > 255 ? 255 : j) * 256 + (i < 0 ? 0 : i > 255 ? 255 : i)];
    const danger = mode === 'danger';
    for (let j = 0; j < 256; j++) for (let i = 0; i < 256; i++) {
      const dx = (at(i + 1, j) - at(i - 1, j)) / (2 * res);   // vers l'est
      const dy = (at(i, j + 1) - at(i, j - 1)) / (2 * res);   // vers le sud
      const s = Math.atan(Math.sqrt(dx * dx + dy * dy)) * 57.29578;
      if (s < 30) continue;
      const k = (j * 256 + i) * 4;
      if (!danger) {
        const c = COLORS.find(e => s >= e[0])[1];
        o[k] = c[0]; o[k + 1] = c[1]; o[k + 2] = c[2]; o[k + 3] = 150;
        continue;
      }
      // Orientation = sens de la descente, en 8 secteurs : 0 N, 1 NE, 2 E, 3 SE, 4 S, 5 SO, 6 O, 7 NO
      const asp = (Math.atan2(-dx, dy) * 57.29578 + 360) % 360;
      const oct = Math.round(asp / 45) % 8, bit = 1 << oct;
      const alt = h[j * 256 + i];
      if ((cfg.asp & bit) && alt >= cfg.amin && alt <= cfg.amax) {
        o[k] = 227; o[k + 1] = 0; o[k + 2] = 60; o[k + 3] = 165;                 // danger du jour : rouge
      } else if ((cfg.lee & bit) && alt >= cfg.leeMin && ((i + j) >> 2) % 2 === 0) {
        o[k] = 255; o[k + 1] = 140; o[k + 2] = 0; o[k + 3] = 185;                // plaques à vent probables : hachures orange
      }
    }
    ctx.putImageData(img, 0, 0);
    const buf = await (await out.convertToBlob({ type: 'image/png' })).arrayBuffer();
    self.postMessage({ id, buf }, [buf]);
  } catch (e) {
    self.postMessage({ id, err: String(e && e.message || e) });
  }
};
