// 1947: logbook page, pencil, the moth as a graphite rubbing, the tape.
import { clamp, rng, lerp, ease, noise2 } from '../core.js';

export const PENCIL = '#5B5B5E', TAPE = '#D9CDA8';

export function ledgerRules(ctx, x0, y0, x1, y1, o = {}) {
  ctx.save();
  ctx.strokeStyle = o.rule ?? 'rgba(120,140,150,0.32)'; ctx.lineWidth = 1.1;
  ctx.beginPath(); for (let y = y0 + 60; y < y1 - 20; y += 46) { ctx.moveTo(x0, y); ctx.lineTo(x1, y); } ctx.stroke();
  ctx.strokeStyle = 'rgba(190,110,105,0.35)'; ctx.beginPath(); ctx.moveTo(x0 + 205, y0); ctx.lineTo(x0 + 205, y1); ctx.moveTo(x0 + 211, y0); ctx.lineTo(x0 + 211, y1); ctx.stroke();
  ctx.restore();
}

// graphite: a dotted, uneven deposit, used as the stroke style so lines break up like pencil on tooth
let grainPat = null;
export function graphite(ctx) {
  if (!grainPat) {
    const c = document.createElement('canvas'); c.width = c.height = 40; const x = c.getContext('2d'), img = x.createImageData(40, 40), r = rng(33);
    for (let i = 0; i < img.data.length; i += 4) { const v = r(); img.data[i] = 86; img.data[i + 1] = 86; img.data[i + 2] = 90; img.data[i + 3] = v < 0.3 ? 0 : 70 + v * 185; }
    x.putImageData(img, 0, 0); grainPat = ctx.createPattern(c, 'repeat');
  }
  return grainPat;
}

// draw something three times with tiny offsets: soft graphite instead of a hard vector line
export function pencil(ctx, fn, o = {}) {
  ctx.save();
  ctx.strokeStyle = ctx.fillStyle = o.color ?? PENCIL; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  for (const [dx, dy, a] of [[0, 0, 0.8], [0.8, -0.6, 0.45], [-0.7, 0.7, 0.4]]) {
    ctx.save(); ctx.translate(dx, dy); ctx.globalAlpha = a * (o.alpha ?? 1); fn(ctx); ctx.restore();
  }
  ctx.restore();
}

function wingPath(ctx, sx) {
  // forewing
  ctx.moveTo(sx * 5, -16);
  ctx.bezierCurveTo(sx * 30, -42, sx * 78, -58, sx * 104, -44);
  ctx.bezierCurveTo(sx * 112, -28, sx * 96, -6, sx * 70, 2);
  ctx.bezierCurveTo(sx * 46, 8, sx * 20, 6, sx * 6, 0);
  // hindwing
  ctx.moveTo(sx * 6, 2);
  ctx.bezierCurveTo(sx * 34, 4, sx * 66, 14, sx * 70, 34);
  ctx.bezierCurveTo(sx * 70, 50, sx * 44, 58, sx * 26, 48);
  ctx.bezierCurveTo(sx * 14, 40, sx * 8, 24, sx * 6, 2);
}
export function mothPath(ctx) {
  ctx.beginPath(); wingPath(ctx, 1); wingPath(ctx, -1);
  ctx.moveTo(7, 10); ctx.ellipse(0, 10, 7, 36, 0, 0, Math.PI * 2);
  ctx.moveTo(7, -30); ctx.arc(0, -30, 7, 0, Math.PI * 2);
}

// The real moth, cut from the Mark II log photo (NH 96566-KN), turned into a graphite rubbing once:
// its own light and dark kept as tone, broken up by diagonal strokes and paper tooth like a rub.
let MOTH = null;
export function setMothImage(img) {
  const w = img.width, h = img.height, c = document.createElement('canvas'); c.width = w; c.height = h;
  const x = c.getContext('2d'); x.drawImage(img, 0, 0);
  x.globalCompositeOperation = 'destination-out'; x.lineCap = 'round';
  const r = rng(47);
  for (let i = -h; i < w + h; i += 2.6) {   // the gaps between rubbing strokes
    x.globalAlpha = 0.18 + 0.3 * r(); x.lineWidth = 0.7 + r() * 1.1;
    x.beginPath(); x.moveTo(i, h + 4); x.lineTo(i + h * 0.55, -4); x.stroke();
  }
  const img2 = x.getImageData(0, 0, w, h), d = img2.data;   // tooth: some grains never take graphite
  for (let k = 3; k < d.length; k += 4) if (r() < 0.22) d[k] *= 0.35;
  x.putImageData(img2, 0, 0);
  MOTH = { c, w, h };
}

// rubbing: graphite hatching that catches the moth's relief; u = how far the rub has swept
export function drawMothRubbing(ctx, x, y, s, u, o = {}) {
  if (u <= 0) return;
  if (MOTH) {
    // the rub sweeps across on a slant; the image is the real specimen, ~130 units tall at s = 1 (smaller than its tape, as on the page)
    const k = 128 / MOTH.h, dw = MOTH.w * k, dh = MOTH.h * k;
    ctx.save(); ctx.translate(x, y); ctx.rotate((o.rot ?? 0) + 0.18); ctx.scale(s, s);
    const sweep = lerp(-dw * 0.75, dw * 0.9, clamp(u));
    ctx.beginPath(); ctx.moveTo(-dw, -dh); ctx.lineTo(sweep + dh * 0.25, -dh); ctx.lineTo(sweep - dh * 0.25, dh); ctx.lineTo(-dw, dh); ctx.closePath(); ctx.clip();
    ctx.globalAlpha *= (o.alpha ?? 1) * (o.light ? 0.6 : 0.92);
    ctx.drawImage(MOTH.c, -dw / 2, -dh / 2 - 6, dw, dh);
    ctx.restore();
    return;
  }
  ctx.save(); ctx.translate(x, y); ctx.rotate(o.rot ?? 0); ctx.scale(s, s);
  const r = rng(o.seed ?? 70), col = o.color ?? PENCIL;
  ctx.save(); mothPath(ctx); ctx.clip('nonzero');
  ctx.strokeStyle = col; ctx.lineCap = 'round';
  const sweep = lerp(-150, 170, clamp(u));
  for (let i = -150; i < 170; i += 2.1) {
    if (i > sweep) break;
    const len = 30 + 40 * r(), y0 = -80 + r() * 150, a = (0.18 + 0.32 * r()) * (o.alpha ?? 1);
    ctx.globalAlpha = a; ctx.lineWidth = 0.9 + r() * 1.4;
    ctx.beginPath(); ctx.moveTo(i, y0); ctx.lineTo(i + len * 0.5, y0 - len); ctx.stroke();
  }
  // veins catch more graphite
  ctx.globalAlpha = 0.5 * (o.alpha ?? 1) * clamp(u * 1.5 - 0.3); ctx.lineWidth = 1.4;
  ctx.beginPath();
  for (const sx of [1, -1]) {
    ctx.moveTo(sx * 6, -10); ctx.quadraticCurveTo(sx * 50, -30, sx * 98, -40);
    ctx.moveTo(sx * 6, -6); ctx.quadraticCurveTo(sx * 50, -12, sx * 86, -14);
    ctx.moveTo(sx * 6, 4); ctx.quadraticCurveTo(sx * 40, 16, sx * 62, 36);
  }
  ctx.stroke();
  ctx.restore();
  // edges and body pressed harder
  ctx.globalAlpha = 0.6 * (o.alpha ?? 1) * clamp(u * 1.4 - 0.2); ctx.strokeStyle = col; ctx.lineWidth = 1.3;
  mothPath(ctx); ctx.stroke();
  ctx.fillStyle = col; ctx.globalAlpha = 0.55 * (o.alpha ?? 1) * clamp(u * 2 - 0.6); ctx.beginPath(); ctx.ellipse(0, 6, 5, 30, 0, 0, 7); ctx.fill();
  // antennae
  ctx.globalAlpha = 0.6 * (o.alpha ?? 1) * clamp(u * 2 - 1); ctx.lineWidth = 1.1;
  ctx.beginPath(); ctx.moveTo(-3, -36); ctx.quadraticCurveTo(-12, -62, -34, -74); ctx.moveTo(3, -36); ctx.quadraticCurveTo(12, -62, 34, -74); ctx.stroke();
  ctx.restore();
}

export function drawTape(ctx, x, y, w, h, rot, u, o = {}) {
  if (u <= 0) return;
  const k = ease.out(clamp(u)), sc = lerp(1.12, 1, k), lift = lerp(-40, 0, k);
  ctx.save(); ctx.translate(x, y + lift); ctx.rotate(rot); ctx.scale(sc, sc);
  const r = rng(o.seed ?? 9), zig = side => { const pts = []; for (let i = 0; i <= 8; i++) pts.push([side * (w / 2 + (r() - 0.5) * 7), -h / 2 + h * i / 8]); return pts; };
  const L = zig(-1), Rr = zig(1).reverse();
  ctx.beginPath(); ctx.moveTo(L[0][0], L[0][1]);
  ctx.lineTo(Rr[Rr.length - 1][0], -h / 2); Rr.forEach(p => ctx.lineTo(p[0], p[1])); ctx.lineTo(L[L.length - 1][0], h / 2); L.slice().reverse().forEach(p => ctx.lineTo(p[0], p[1])); ctx.closePath();
  ctx.globalAlpha = 0.5 * k * (o.alpha ?? 1); ctx.fillStyle = o.color ?? TAPE; ctx.fill();
  ctx.globalAlpha = 0.22 * k * (o.alpha ?? 1); ctx.strokeStyle = '#8F7F55'; ctx.lineWidth = 1.2; ctx.stroke();
  const g = ctx.createLinearGradient(0, -h / 2, 0, h / 2); g.addColorStop(0, 'rgba(255,255,240,0.20)'); g.addColorStop(0.3, 'rgba(255,255,240,0)'); g.addColorStop(1, 'rgba(120,100,60,0.08)');
  ctx.globalAlpha = k * (o.alpha ?? 1); ctx.fillStyle = g; ctx.fill();
  ctx.restore();
}
