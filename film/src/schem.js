// Relay drawn as a circuit symbol, the way a draftsman would ink it.
// Local units: the symbol spans about x -180..170, y -100..112.
// Weak signal enters at IN (coil side), regenerated signal leaves at OUT.
import { clamp, arcLengths, noise1 } from './core.js';

export const IN = [-60, 50], OUT = [160, -50];
const PIVOT = [-60, -50], CONTACT = [120, -50], ARM = 172, OPEN_DEG = 16;

function arcPts(cx, cy, r, a0, a1, n = 14) {
  const out = []; for (let i = 0; i <= n; i++) { const a = a0 + (a1 - a0) * i / n; out.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]); } return out;
}
const ground = (x, y) => [[[x - 20, y], [x + 20, y]], [[x - 13, y + 8], [x + 13, y + 8]], [[x - 6, y + 16], [x + 6, y + 16]]];

export function armTip(closed) {
  const th = -OPEN_DEG * Math.PI / 180 * (1 - clamp(closed));
  return [PIVOT[0] + ARM * Math.cos(th), PIVOT[1] + ARM * Math.sin(th)];
}

// returns the four parts in drawing order; each part: { lines:[polyline], dots:[[x,y,r,at]], dashed:[polyline] }
export function relayParts(closed = 0) {
  const coil = [];
  for (let k = 0; k < 4; k++) { const seg = arcPts(-40 + 40 * k, 50, 20, Math.PI, 2 * Math.PI); if (k) seg.shift(); coil.push(...seg); }
  coil.push([150, 50], [150, 95]);
  const tip = armTip(closed);
  const th = Math.atan2(tip[1] - PIVOT[1], tip[0] - PIVOT[0]);
  const armY = x => PIVOT[1] + (x - PIVOT[0]) * Math.tan(th);
  return [
    { name: 'coil', lines: [coil, [[-60, 20], [100, 20]], [[-60, 14], [100, 14]], ...ground(150, 95)] },
    { name: 'armature', lines: [[PIVOT, tip]], dots: [[PIVOT[0], PIVOT[1], 5.5, 0]], dashed: [[[20, 8], [20, armY(20) + 6]]] },
    { name: 'contact', lines: [[[125, -50], OUT]], dots: [[CONTACT[0], CONTACT[1], 5.5, 0]] },
    { name: 'battery', lines: [[PIVOT, [-108, -50]], [[-112, -80], [-112, -20]], [[-126, -65], [-126, -35]], [[-126, -50], [-160, -50], [-160, -8]], ...ground(-160, -8)] },
  ];
}

export function strokePartial(ctx, lines, u) {
  if (u <= 0) return;
  const lens = lines.map(l => { const L = arcLengths(l); return L[L.length - 1]; });
  let budget = clamp(u) * lens.reduce((a, b) => a + b, 0);
  for (let i = 0; i < lines.length && budget > 0; i++) {
    const l = lines[i], L = arcLengths(l);
    ctx.beginPath(); ctx.moveTo(l[0][0], l[0][1]);
    for (let k = 1; k < l.length; k++) {
      if (L[k] <= budget) ctx.lineTo(l[k][0], l[k][1]);
      else { const f = (budget - L[k - 1]) / (L[k] - L[k - 1]); ctx.lineTo(l[k - 1][0] + (l[k][0] - l[k - 1][0]) * f, l[k - 1][1] + (l[k][1] - l[k - 1][1]) * f); break; }
    }
    ctx.stroke(); budget -= lens[i];
  }
}

// a hand that is older or hurried: strokes resampled and nudged off the ruler
function handLine(l, hand, seed) {
  const out = [];
  for (let i = 0; i < l.length - 1; i++) {
    const [ax, ay] = l[i], [bx, by] = l[i + 1], len = Math.hypot(bx - ax, by - ay), n = Math.max(1, Math.ceil(len / 7));
    const nx = -(by - ay) / (len || 1), ny = (bx - ax) / (len || 1);
    for (let k = 0; k < n; k++) { const u = k / n, x = ax + (bx - ax) * u, y = ay + (by - ay) * u, d = hand * 2.4 * noise1((x + y) / 23 + seed, seed); out.push([x + nx * d, y + ny * d]); }
  }
  out.push(l[l.length - 1]); return out;
}

// o: { reveal:[u0..u3], closed, ink, lw, label, title, titleAlpha, labelFont, hand (0..1), seed }
export function drawRelay(ctx, o = {}) {
  const rv = o.reveal ?? [1, 1, 1, 1], parts = relayParts(o.closed ?? 0);
  if (o.hand > 0) for (const p of parts) { p.lines = p.lines.map((l, i) => handLine(l, o.hand, (o.seed ?? 1) * 7 + i)); }
  ctx.save();
  ctx.strokeStyle = ctx.fillStyle = o.ink ?? '#1C1C1E';
  ctx.lineWidth = o.lw ?? 2.4; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  parts.forEach((p, i) => {
    const u = clamp(rv[i] ?? 0); if (u <= 0) return;
    if (o.punch) {   // the circuit punched into card as a row of holes
      ctx.save(); ctx.fillStyle = o.punch;
      for (const l of p.lines) { const L = arcLengths(l), tot = L[L.length - 1] * u; let j = 0;
        for (let d = 0; d <= tot; d += 9.5) { while (j < L.length - 2 && L[j + 1] < d) j++; const f = (d - L[j]) / Math.max(1e-6, L[j + 1] - L[j]);
          ctx.beginPath(); ctx.arc(l[j][0] + (l[j + 1][0] - l[j][0]) * f, l[j][1] + (l[j + 1][1] - l[j][1]) * f, 2.7, 0, 7); ctx.fill(); } }
      ctx.restore();
      for (const d of p.dots ?? []) { ctx.save(); ctx.fillStyle = o.punch; ctx.beginPath(); ctx.arc(d[0], d[1], 6.5, 0, 7); ctx.fill(); ctx.restore(); }
      return;
    }
    strokePartial(ctx, p.lines, u);
    if ((o.hand ?? 0) > 0.6 && u >= 1) for (const l of p.lines) { const e = l[l.length - 1]; ctx.beginPath(); ctx.arc(e[0], e[1], ctx.lineWidth * 0.9, 0, 7); ctx.fill(); }
    for (const d of p.dots ?? []) if (u > 0.02) { ctx.beginPath(); ctx.arc(d[0], d[1], d[2] * Math.min(1, u * 4), 0, 7); ctx.fill(); }
    if (p.dashed && u > 0.5) { ctx.save(); ctx.setLineDash([7, 7]); ctx.lineWidth *= 0.8; strokePartial(ctx, p.dashed, (u - 0.5) * 2); ctx.restore(); }
  });
  // IEC 60617 terminal marks: coil A1/A2, changeover common 11, normally-open 14
  if (o.terms !== false) {
    ctx.save(); ctx.font = o.termFont ?? '13px "Courier Prime"'; ctx.textAlign = 'center'; ctx.globalAlpha *= 0.75;
    const ga = ctx.globalAlpha; ctx.globalAlpha = ga * (o.coilLabels ?? 1);   // the coil's marks can step aside (for a sung RELAY)
    if (rv[0] > 0.9) { ctx.fillText('A1', -76, 74); ctx.fillText('A2', 128, 72); }
    ctx.globalAlpha = ga;
    if (rv[1] > 0.9) ctx.fillText('11', -74, -64);
    if (rv[2] > 0.9) ctx.fillText('14', 124, -66);
    ctx.restore();
  }
  if (o.label && rv[0] > 0.6) {
    ctx.font = o.labelFont ?? '20px "Courier Prime"'; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
    const gl = ctx.globalAlpha; ctx.globalAlpha = gl * clamp((rv[0] - 0.6) / 0.4) * (o.coilLabels ?? 1); ctx.fillText(o.label, 20, 88); ctx.globalAlpha = gl;
  }
  if (o.plus && rv[3] > 0.8) { ctx.font = '18px "Courier Prime"'; ctx.textAlign = 'center'; ctx.fillText('+', -100, -84); }
  if (o.title && (o.titleAlpha ?? 1) > 0) {
    const gt = ctx.globalAlpha; ctx.globalAlpha = gt * (o.titleAlpha ?? 1);
    ctx.font = o.titleFont ?? '700 30px "Courier Prime"'; ctx.textAlign = 'center';
    drawSpaced(ctx, o.title, 0, 170, o.titleSpacing ?? 14);
    ctx.globalAlpha = gt;
  }
  ctx.restore();
}

export function drawSpaced(ctx, str, x, y, sp) {
  const ws = [...str].map(c => ctx.measureText(c).width), tot = ws.reduce((a, b) => a + b, 0) + sp * (str.length - 1);
  const align = ctx.textAlign; ctx.textAlign = 'left';
  let cx = align === 'center' ? x - tot / 2 : align === 'right' ? x - tot : x;
  [...str].forEach((c, i) => { ctx.fillText(c, cx, y); cx += ws[i] + sp; });
  ctx.textAlign = align;
  return tot;
}

// a relay placed in world space: local → world transform helper
export function relayXform(x, y, s = 1, r = 0) {
  const c = Math.cos(r), sn = Math.sin(r);
  const toWorld = ([lx, ly]) => [x + s * (lx * c - ly * sn), y + s * (lx * sn + ly * c)];
  return { x, y, s, r, toWorld, in: toWorld(IN), out: toWorld(OUT), apply(ctx) { ctx.translate(x, y); ctx.rotate(r); ctx.scale(s, s); } };
}

// contact snap: 0 until t0, then closes in ~70 ms with a small bounce
export function snap(t, t0, dur = 0.07) {
  if (t < t0) return 0;
  const u = (t - t0) / dur;
  if (u < 1) return u * u;
  const b = (t - t0 - dur); // bounce
  return 1 - 0.12 * Math.exp(-b * 38) * Math.abs(Math.sin(b * 70));
}

// a draftsman's sheet: double border, zone marks, title block (only generic fields, no invented facts)
export function drawSheetFrame(ctx, x0, y0, x1, y1, o = {}) {
  const ink = o.ink ?? '#1C1C1E', a = o.alpha ?? 0.7, m = 22;
  ctx.save(); ctx.globalAlpha = a; ctx.strokeStyle = ctx.fillStyle = ink;
  ctx.lineWidth = 1; ctx.strokeRect(x0, y0, x1 - x0, y1 - y0);
  ctx.lineWidth = 2.2; ctx.strokeRect(x0 + m, y0 + m, x1 - x0 - 2 * m, y1 - y0 - 2 * m);
  ctx.font = '13px "Courier Prime"'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineWidth = 1;
  const nx = o.nx ?? 8, ny = o.ny ?? 5;
  for (let i = 0; i < nx; i++) {
    const x = x0 + m + (i + 0.5) * (x1 - x0 - 2 * m) / nx, xe = x0 + m + (i + 1) * (x1 - x0 - 2 * m) / nx;
    ctx.fillText(String(i + 1), x, y0 + m / 2); ctx.fillText(String(i + 1), x, y1 - m / 2);
    if (i < nx - 1) { ctx.beginPath(); ctx.moveTo(xe, y0); ctx.lineTo(xe, y0 + m); ctx.moveTo(xe, y1 - m); ctx.lineTo(xe, y1); ctx.stroke(); }
  }
  for (let j = 0; j < ny; j++) {
    const y = y0 + m + (j + 0.5) * (y1 - y0 - 2 * m) / ny, ye = y0 + m + (j + 1) * (y1 - y0 - 2 * m) / ny;
    ctx.fillText('ABCDEFGH'[j], x0 + m / 2, y); ctx.fillText('ABCDEFGH'[j], x1 - m / 2, y);
    if (j < ny - 1) { ctx.beginPath(); ctx.moveTo(x0, ye); ctx.lineTo(x0 + m, ye); ctx.moveTo(x1 - m, ye); ctx.lineTo(x1, ye); ctx.stroke(); }
  }
  if (o.title) {   // title block, bottom right
    const bw = 300, bh = 74, bx = x1 - m - bw, by = y1 - m - bh;
    ctx.lineWidth = 1.6; ctx.strokeRect(bx, by, bw, bh);
    ctx.beginPath(); ctx.moveTo(bx, by + bh * 0.55); ctx.lineTo(bx + bw, by + bh * 0.55); ctx.moveTo(bx + bw * 0.62, by + bh * 0.55); ctx.lineTo(bx + bw * 0.62, by + bh); ctx.stroke();
    ctx.textAlign = 'left'; ctx.font = '700 19px "Courier Prime"'; ctx.fillText(o.title, bx + 12, by + bh * 0.28);
    ctx.font = '13px "Courier Prime"'; ctx.fillText(o.sub ?? '', bx + 12, by + bh * 0.78); ctx.fillText(o.sheet ?? 'SHEET 1', bx + bw * 0.62 + 10, by + bh * 0.78);
  }
  ctx.restore();
}
