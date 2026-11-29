// Procedural paper, grain and vignette. Generated once at load, then only blitted.
import { rng, noise2, clamp } from './core.js';

export const ERA = {
  now: { paper: '#EEEBE4', ink: '#1C1C1E', aged: 0.0 },
  print: { paper: '#F1F0EC', ink: '#161616', aged: 0.05 },
  ledger: { paper: '#ECE7DC', ink: '#5B5B5E', aged: 0.35 },
  rag: { paper: '#E9DFC9', ink: '#4A3423', aged: 0.75 },
  dark: { paper: '#141312', ink: '#B87333', aged: 0.2 },
};

function canvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }

function noiseLayer(w, h, cell, seed) {
  const sw = Math.max(2, Math.ceil(w / cell)), sh = Math.max(2, Math.ceil(h / cell));
  const c = canvas(sw, sh), x = c.getContext('2d'), img = x.createImageData(sw, sh);
  for (let j = 0; j < sh; j++) for (let i = 0; i < sw; i++) {
    const v = 128 + 127 * noise2(i * .9, j * .9, seed), k = (j * sw + i) * 4;
    img.data[k] = img.data[k + 1] = img.data[k + 2] = v; img.data[k + 3] = 255;
  }
  x.putImageData(img, 0, 0);
  return c;
}

export function makePaper(w, h, base, { aged = 0.2, seed = 1, edge = true } = {}) {
  const c = canvas(w, h), x = c.getContext('2d'), r = rng(seed);
  x.fillStyle = base; x.fillRect(0, 0, w, h);
  x.imageSmoothingEnabled = true; x.imageSmoothingQuality = 'high';
  // mottling at three scales
  for (const [cell, a, mode] of [[180, .07, 'soft-light'], [48, .06, 'soft-light'], [9, .05, 'overlay']]) {
    x.globalCompositeOperation = mode; x.globalAlpha = a;
    x.drawImage(noiseLayer(w, h, cell, seed * 7 + cell), 0, 0, w, h);
  }
  // fibres
  x.globalCompositeOperation = 'source-over';
  for (let i = 0; i < 900; i++) {
    const px = r() * w, py = r() * h, len = 6 + r() * 34, ang = r() * Math.PI * 2, bend = (r() - .5) * 10;
    x.strokeStyle = r() < .5 ? 'rgba(255,255,255,.07)' : 'rgba(60,45,30,.045)';
    x.lineWidth = .4 + r() * .9;
    x.beginPath(); x.moveTo(px, py);
    x.quadraticCurveTo(px + Math.cos(ang) * len / 2 + bend, py + Math.sin(ang) * len / 2 - bend, px + Math.cos(ang) * len, py + Math.sin(ang) * len);
    x.stroke();
  }
  // per-pixel tooth
  const img = x.getImageData(0, 0, w, h), d = img.data;
  for (let k = 0; k < d.length; k += 4) { const n = (r() - .5) * 9; d[k] += n; d[k + 1] += n; d[k + 2] += n; }
  x.putImageData(img, 0, 0);
  // age: foxing spots and a warm edge
  if (aged > 0) {
    for (let i = 0; i < 14 * aged; i++) {
      const px = r() * w, py = r() * h, rad = 20 + r() * 140;
      const g = x.createRadialGradient(px, py, 0, px, py, rad);
      g.addColorStop(0, `rgba(150,105,55,${.05 * aged})`); g.addColorStop(1, 'rgba(150,105,55,0)');
      x.fillStyle = g; x.fillRect(px - rad, py - rad, rad * 2, rad * 2);
    }
    // a warm edge belongs to a single sheet; on a tile it would repeat as a grid of dark seams
    if (edge) {
      const g = x.createRadialGradient(w / 2, h / 2, Math.min(w, h) * .45, w / 2, h / 2, Math.max(w, h) * .75);
      g.addColorStop(0, 'rgba(120,85,40,0)'); g.addColorStop(1, `rgba(120,85,40,${.16 * aged})`);
      x.fillStyle = g; x.fillRect(0, 0, w, h);
    }
  }
  return c;
}

export function makeGrain(size, frames, seed = 5) {
  const out = [], r = rng(seed);
  for (let f = 0; f < frames; f++) {
    const c = canvas(size, size), x = c.getContext('2d'), img = x.createImageData(size, size), d = img.data;
    for (let k = 0; k < d.length; k += 4) { const v = 128 + (r() + r() + r() - 1.5) * 90; d[k] = d[k + 1] = d[k + 2] = clamp(v, 0, 255); d[k + 3] = 255; }
    x.putImageData(img, 0, 0); out.push(c);
  }
  return out;
}

export function makeVignette(w, h) {
  const c = canvas(w, h), x = c.getContext('2d');
  const g = x.createRadialGradient(w / 2, h * .48, h * .35, w / 2, h / 2, w * .72);
  g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,.42)');
  x.fillStyle = g; x.fillRect(0, 0, w, h);
  return c;
}
