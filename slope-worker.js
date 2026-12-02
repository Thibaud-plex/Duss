/* slope-worker.js — calcule la carte des pentes en arrière-plan, pour que la carte reste fluide pendant qu'on la déplace.
   Reçoit { id, url, z, x, y }, renvoie { id, buf } (image PNG) ou { id, err }. */
'use strict';
const COLORS = [[45, [176, 54, 159]], [40, [227, 0, 27]], [35, [255, 140, 0]], [30, [242, 230, 0]]];

self.onmessage = async (ev) => {
  const { id, url, z, y } = ev.data;
  try {
    const r = await fetch(url, { mode: 'cors' });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    const bmp = await createImageBitmap(await r.blob());
    const src = new OffscreenCanvas(256, 256).getContext('2d', { willReadFrequently: true });
    src.drawImage(bmp, 0, 0);
    const d = src.getImageData(0, 0, 256, 256).data;
    // Altitudes décodées une seule fois (format « terrarium »)
    const h = new Float32Array(65536);
    for (let i = 0; i < 65536; i++) h[i] = d[i * 4] * 256 + d[i * 4 + 1] + d[i * 4 + 2] / 256 - 32768;
    const n = Math.PI * (1 - 2 * (y + 0.5) / 2 ** z);
    const lat = Math.atan(Math.sinh(n));
    const res = 156543.03392 * Math.cos(lat) / 2 ** z; // mètres par pixel
    const out = new OffscreenCanvas(256, 256);
    const ctx = out.getContext('2d');
    const img = ctx.createImageData(256, 256), o = img.data;
    const at = (i, j) => h[(j < 0 ? 0 : j > 255 ? 255 : j) * 256 + (i < 0 ? 0 : i > 255 ? 255 : i)];
    for (let j = 0; j < 256; j++) for (let i = 0; i < 256; i++) {
      const dx = (at(i + 1, j) - at(i - 1, j)) / (2 * res), dy = (at(i, j + 1) - at(i, j - 1)) / (2 * res);
      const s = Math.atan(Math.sqrt(dx * dx + dy * dy)) * 57.29578;
      if (s < 30) continue;
      const c = COLORS.find(e => s >= e[0])[1];
      const k = (j * 256 + i) * 4;
      o[k] = c[0]; o[k + 1] = c[1]; o[k + 2] = c[2]; o[k + 3] = 150;
    }
    ctx.putImageData(img, 0, 0);
    const buf = await (await out.convertToBlob({ type: 'image/png' })).arrayBuffer();
    self.postMessage({ id, buf }, [buf]);
  } catch (e) {
    self.postMessage({ id, err: String(e && e.message || e) });
  }
};
