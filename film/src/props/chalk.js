// Chalk on a dusty slate.
import { clamp, rng, lerp, arcLengths, noise2 } from '../core.js';

export const SLATE = '#1E2420', CHALK = '#E8E6DF';

// one large board, drawn once and placed in world space (no tiling, so no mirror symmetry)
export function makeBoard(w, h, seed = 11) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'), r = rng(seed);
  x.fillStyle = SLATE; x.fillRect(0, 0, w, h);
  const img = x.getImageData(0, 0, w, h), d = img.data;
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const k = (j * w + i) * 4, n = 7 * noise2(i / 140, j / 140, seed) + 4 * noise2(i / 31, j / 31, seed + 1) + 2.5 * noise2(i / 6, j / 6, seed + 2) + (r() - 0.5) * 6;
    d[k] += n; d[k + 1] += n * 1.04; d[k + 2] += n; }
  x.putImageData(img, 0, 0);
  // old erasures: broad pale strokes, each different, sweeping roughly left-right like a duster
  x.lineCap = 'round';
  for (let i = 0; i < 18; i++) {
    const cx = r() * w, cy = r() * h, L = 160 + r() * 420, a = (r() - 0.5) * 0.7, wd = 40 + r() * 90;
    x.strokeStyle = `rgba(232,230,223,${0.012 + 0.02 * r()})`; x.lineWidth = wd;
    x.beginPath(); x.moveTo(cx, cy); x.bezierCurveTo(cx + L * 0.3, cy + (r() - 0.5) * 80, cx + L * 0.7, cy + (r() - 0.5) * 80, cx + Math.cos(a) * L, cy + Math.sin(a) * L); x.stroke();
  }
  // faint ghost writing that never quite came off
  x.fillStyle = 'rgba(232,230,223,0.035)'; x.font = '44px "EB Garamond"';
  for (let i = 0; i < 9; i++) { x.save(); x.translate(r() * w, r() * h); x.rotate((r() - 0.5) * 0.1); x.fillText(['ζ(s)', 'Σ n⁻ˢ', 'Re(s)', 'π(x)', 'li(x)', '∏ (1 − p⁻ˢ)⁻¹', 'ρ', 's = σ + it', 'ξ(s)'][i], 0, 0); x.restore(); }
  return c;
}

export function makeSlate(w, h, seed = 3) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'), r = rng(seed);
  x.fillStyle = SLATE; x.fillRect(0, 0, w, h);
  const img = x.getImageData(0, 0, w, h), d = img.data;
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const k = (j * w + i) * 4, n = 6 * noise2(i / 90, j / 90, seed) + 4 * noise2(i / 13, j / 13, seed + 1) + (r() - 0.5) * 7; d[k] += n; d[k + 1] += n; d[k + 2] += n; }
  x.putImageData(img, 0, 0);
  // old erasures: broad pale arcs
  x.lineCap = 'round';
  for (let i = 0; i < 14; i++) {
    x.strokeStyle = `rgba(232,230,223,${0.008 + 0.014 * r()})`; x.lineWidth = 50 + r() * 90;
    const cx = r() * w, cy = r() * h, a = r() * 6.28, L = 200 + r() * 500;
    x.beginPath(); x.moveTo(cx, cy); x.quadraticCurveTo(cx + Math.cos(a) * L / 2 + 80, cy + Math.sin(a) * L / 2 - 60, cx + Math.cos(a) * L, cy + Math.sin(a) * L); x.stroke();
  }
  return c;
}

// a chalk stroke: rough edge, gaps where the chalk skips on the slate
export function chalkLine(ctx, pts, u = 1, o = {}) {
  if (u <= 0 || pts.length < 2) return;
  const L = arcLengths(pts), total = L[L.length - 1] * clamp(u), w = o.width ?? 4, r = rng(o.seed ?? 7);
  const g0 = ctx.globalAlpha;
  ctx.save(); ctx.lineCap = 'round'; ctx.strokeStyle = o.color ?? CHALK;
  for (let pass = 0; pass < 3; pass++) {
    ctx.globalAlpha = g0 * (o.alpha ?? 1) * [0.55, 0.35, 0.25][pass]; ctx.lineWidth = w * [1, 0.6, 1.4][pass];
    ctx.beginPath();
    let pen = false;
    for (let i = 0; i < pts.length; i++) {
      if (L[i] > total) break;
      const skip = noise2(L[i] / 9, pass * 7, o.seed ?? 7) > [0.86, 0.72, 0.78][pass];   // the chalk skips now and then, not every few px
      const jx = (r() - 0.5) * w * 0.35, jy = (r() - 0.5) * w * 0.35;
      if (skip) { pen = false; continue; }
      if (!pen) { ctx.moveTo(pts[i][0] + jx, pts[i][1] + jy); pen = true; } else ctx.lineTo(pts[i][0] + jx, pts[i][1] + jy);
    }
    ctx.stroke();
  }
  ctx.restore();
}

// chalk lettering: the letters are set at the size they appear on screen, then the board's tooth is
// knocked out of them (fixed per word, so it doesn't boil), with a little dust either side
let grainC = null;
function grain() {
  if (grainC) return grainC;
  const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d'), r = rng(77);
  for (let i = 0; i < 5200; i++) { x.fillStyle = `rgba(0,0,0,${0.35 + 0.65 * r()})`; const w = 0.6 + r() * 2.2; x.fillRect(r() * 256, r() * 256, w, 0.6 + r() * 1.1); }
  for (let i = 0; i < 260; i++) { x.strokeStyle = `rgba(0,0,0,${0.5 * r()})`; x.lineWidth = 0.7; const px = r() * 256, py = r() * 256; x.beginPath(); x.moveTo(px, py); x.lineTo(px + 3 + r() * 7, py + (r() - 0.5) * 2); x.stroke(); }
  return (grainC = c);
}
const textCache = new Map();
export function chalkText(ctx, s, x, y, o = {}) {
  const a = (o.alpha ?? 1); if (a <= 0.003) return;
  const font = o.font ?? '34px "EB Garamond"', m = ctx.getTransform(), sc = Math.max(0.25, Math.min(4, Math.hypot(m.a, m.b)));
  const q = Math.round(sc * 8) / 8, key = `${s}|${font}|${q}|${o.color ?? ''}`;
  let e = textCache.get(key);
  if (!e) {
    const px = parseFloat(/(\d+(?:\.\d+)?)px/.exec(font)?.[1] ?? 34);
    const mc = document.createElement('canvas').getContext('2d'); mc.font = font;
    const w = Math.ceil(mc.measureText(s).width) + 16, h = Math.ceil(px * 1.6) + 12;
    const c = document.createElement('canvas'); c.width = Math.ceil(w * q); c.height = Math.ceil(h * q);
    const x2 = c.getContext('2d'); x2.scale(q, q); x2.font = font; x2.textBaseline = 'alphabetic'; x2.fillStyle = o.color ?? CHALK;
    const by = 6 + px * 1.15;
    for (const [dx, dy, al] of [[0, 0, 0.8], [0.8, 0.5, 0.32], [-0.6, -0.4, 0.26]]) { x2.globalAlpha = al; x2.fillText(s, 8 + dx, by + dy); }
    x2.setTransform(1, 0, 0, 1, 0, 0); x2.globalAlpha = 0.62; x2.globalCompositeOperation = 'destination-out';
    let hsh = 0; for (const ch of s) hsh = (hsh * 31 + ch.charCodeAt(0)) % 997;
    const g = grain(); x2.translate(-(hsh % 200), -((hsh * 7) % 200)); x2.fillStyle = x2.createPattern(g, 'repeat'); x2.fillRect(0, 0, c.width + 256, c.height + 256);
    e = { c, w, h, by, px }; if (textCache.size > 300) textCache.clear(); textCache.set(key, e);
  }
  ctx.save(); ctx.globalAlpha *= a;
  ctx.font = font; const W0 = ctx.measureText(s).width, al = o.align ?? 'left', bl = o.baseline ?? 'alphabetic';
  const ox = al === 'center' ? -W0 / 2 : al === 'right' ? -W0 : 0;
  const oy = bl === 'middle' ? e.px * 0.32 : bl === 'top' ? e.px * 0.8 : 0;   // where the alphabetic baseline sits
  ctx.drawImage(e.c, x + ox - 8, y + oy - e.by, e.w, e.h);
  ctx.restore();
}

export const dense = (a, b, n = 60) => Array.from({ length: n + 1 }, (_, i) => [lerp(a[0], b[0], i / n), lerp(a[1], b[1], i / n)]);
