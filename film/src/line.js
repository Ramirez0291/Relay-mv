// The copper signal line. A path is resampled once; drawing takes a strength
// profile along arc length: strong = thick, steady, saturated; weak = thin,
// faded toward the paper, wobbling. No alpha, so overlapping chunks never seam.
import { clamp, lerp, mixHex, noise1, fbm1, arcLengths, resample, pointAt } from './core.js';

export const COPPER = '#B87333';
const COPPER_LIGHT = '#E2A66C';

function lightPaper(hex) { const n = parseInt(hex.slice(1), 16); return (0.2126 * (n >> 16) + 0.7152 * (n >> 8 & 255) + 0.0722 * (n & 255)) / 255 > 0.45; }

export function makePath(pts, step = 3) {
  const P = resample(pts, step), L = arcLengths(P);
  return { P, L, total: L[L.length - 1], at: s => pointAt(P, L, s) };
}

// decay with distance since the last relay: 1 at the relay, ~0.12 far away
export const decay = (d, D = 900) => 0.12 + 0.88 * Math.exp(-Math.max(d, 0) / D);

export function drawSignal(ctx, path, o = {}) {
  const { P, L, total } = path;
  const a = clamp(o.from ?? 0) * total, b = clamp(o.to ?? 1) * total;
  if (b - a < 0.5) return;
  const t = o.t ?? 0, seed = o.seed ?? 3, wob = o.wob ?? 7;
  const wMin = o.wMin ?? 1.0, wMax = o.wMax ?? 4.0;
  const color = o.color ?? COPPER, paper = o.paper ?? '#EEEBE4';
  const fadeMin = o.fadeMin ?? 0.3;
  const S = typeof o.strength === 'function' ? o.strength : () => (o.strength ?? 1);
  const jitter = o.jitter ?? 0; // extra shake (dirty signal)
  const pulses = o.pulses;      // [{ s: arc position, a: height, w: width }] travelling bumps
  const nA = o.arcMap ?? (s => s); // arc position the wobble noise is read at (a copy of a line can keep its wobble)
  const idx = [];
  for (let i = 0; i < P.length; i++) { if (L[i] < a) continue; if (L[i] > b) break; idx.push(i); }
  const pts = [], sv = [];
  const push = (x, y, s, n, sArc) => { pts.push([x, y, n[0], n[1], sArc]); sv.push(s); };
  const sample = (sArc) => {
    const p = pointAt(P, L, sArc), s = clamp(S(sArc));
    const w = 1 - s;
    const sn = nA(sArc);
    let off = wob * Math.pow(w, 1.6) * (fbm1(sn / 46 + t * 0.9, seed) * 1.1 + 0.3 * noise1(sn / 21 - t * 3.1, seed + 5));
    if (jitter) off += jitter * (noise1(sn / 3.1 + t * 23, seed + 11) + 0.6 * noise1(sn / 1.3 - t * 41, seed + 13));
    if (pulses) for (const q of pulses) {
      if (q.len) {   // a rectangular mark (a Morse dot or dash): edges soften as the line smears it
        const lo = q.s - q.len; if (sArc < lo - 7 * q.soft || sArc > q.s + 7 * q.soft) continue;
        off -= q.a / ((1 + Math.exp(-(sArc - lo) / q.soft)) * (1 + Math.exp(-(q.s - sArc) / q.soft)));
      } else { const z = (sArc - q.s) / q.w; if (z > -4 && z < 4) off -= q.a * Math.exp(-0.5 * z * z); }
    }
    push(p.x + p.nx * off, p.y + p.ny * off, s, [p.nx, p.ny], sArc);
  };
  sample(a);
  for (const i of idx) if (L[i] > a + 0.3 && L[i] < b - 0.3) sample(L[i]);
  sample(b);
  if (pts.length < 2) return;
  const half = pts.map((p, k) => 0.5 * lerp(wMin, wMax, sv[k]) * (1 + 0.12 * noise1(nA(p[4]) / 6, seed + 9)) * (o.widthMul ?? 1));
  const ribbon = (i0, i1, mul) => {
    ctx.beginPath();
    for (let k = i0; k <= i1; k++) { const p = pts[k], h = half[k] * mul; ctx.lineTo(p[0] + p[2] * h, p[1] + p[3] * h); }
    for (let k = i1; k >= i0; k--) { const p = pts[k], h = half[k] * mul; ctx.lineTo(p[0] - p[2] * h, p[1] - p[3] * h); }
    ctx.closePath(); ctx.fill();
  };
  // a soft shadow under the line on light paper: a copper wire lying on the sheet, not printed on it.
  // three widening passes instead of a blur filter (the filter tripled render time)
  if (o.shadow ?? lightPaper(paper)) {
    const m = ctx.getTransform(), base = ctx.__base ? ctx.__base.a : 1, det = m.a * m.d - m.b * m.c, sc = Math.hypot(m.a, m.b) || 1;
    const dx = 2.6 * base, dy = 4.4 * base, wx = (m.d * dx - m.c * dy) / det, wy = (-m.b * dx + m.a * dy) / det;
    const A = (o.shadowAlpha ?? 0.2) * clamp(Math.max(...sv) * 1.4);
    ctx.save(); ctx.translate(wx, wy);
    for (const [mul, a] of [[2.6, 0.22], [1.8, 0.3], [1.15, 0.48]]) {
      const grow = (1.6 * base / sc) * mul;
      ctx.fillStyle = `rgba(52,34,18,${(A * a).toFixed(3)})`;
      ctx.beginPath();
      for (let k = 0; k < pts.length; k++) { const p = pts[k], h = half[k] + grow; ctx.lineTo(p[0] + p[2] * h, p[1] + p[3] * h); }
      for (let k = pts.length - 1; k >= 0; k--) { const p = pts[k], h = half[k] + grow; ctx.lineTo(p[0] - p[2] * h, p[1] - p[3] * h); }
      ctx.closePath(); ctx.fill();
    }
    ctx.restore();
  }
  const CH = 12;
  for (let i0 = 0; i0 < pts.length - 1; i0 += CH) {
    const i1 = Math.min(i0 + CH, pts.length - 1), sm = sv[(i0 + i1) >> 1];
    ctx.fillStyle = mixHex(paper, color, lerp(fadeMin, 1, sm));
    ribbon(i0, i1, 1);
  }
  // caps
  for (const k of [0, pts.length - 1]) {
    ctx.fillStyle = mixHex(paper, color, lerp(fadeMin, 1, sv[k]));
    ctx.beginPath(); ctx.arc(pts[k][0], pts[k][1], half[k], 0, Math.PI * 2); ctx.fill();
  }
  // a pale core where the signal is strong: reads as drawn copper wire, never glows
  if (o.core !== false) {
    const g0 = ctx.globalAlpha;
    ctx.save();
    for (let i0 = 0; i0 < pts.length - 1; i0 += CH) {
      const i1 = Math.min(i0 + CH, pts.length - 1), sm = sv[(i0 + i1) >> 1];
      const k = clamp((sm - 0.62) / 0.38);
      if (k <= 0.02) continue;
      ctx.globalAlpha = g0 * 0.5 * k; ctx.fillStyle = COPPER_LIGHT;
      ribbon(i0, i1, 0.32);
    }
    ctx.restore();
  }
  return pts[pts.length - 1];
}

// Glyphs laid along a path: the line seen up close is a row of tiny writing.
const advCache = new Map();
function advances(ctx, text, family) {
  const key = family + '|' + text; if (advCache.has(key)) return advCache.get(key);
  ctx.save(); ctx.font = `100px ${family}`; const a = [...text].map(c => ctx.measureText(c).width / 100); ctx.restore();
  const cum = [0]; for (const w of a) cum.push(cum[cum.length - 1] + w);
  const r = { a, cum, total: cum[cum.length - 1] }; advCache.set(key, r); return r;
}
export function drawTextOnPath(ctx, path, text, o = {}) {
  const size = o.size ?? 6, family = o.family ?? '"Courier Prime"', style = o.style ?? '';
  const a = (o.from ?? 0) * path.total, b = (o.to ?? 1) * path.total;
  const A = advances(ctx, text, family), tracking = (o.tracking ?? 0.04) * size;
  ctx.save(); ctx.font = `${style} ${size}px ${family}`; ctx.fillStyle = o.color ?? COPPER; ctx.textBaseline = 'middle';
  const startS = Math.max(a, o.clipFrom ?? -1e9), endS = Math.min(b, o.clipTo ?? 1e9);
  const per = A.total * size + tracking * text.length;           // arc length of one copy of the text
  // phase: where in the endless text this path begins, so consecutive paths read as one run of words;
  // a phased run owns a letter only if the letter's middle is on it (no letter printed twice at a seam)
  const org = a - (o.phase ?? 0), phased = o.phase !== undefined;
  const lead = k => (phased ? A.a[k] * size / 2 : 0);              // where a letter is measured from: its start, or its middle
  let rep = Math.floor((startS - org) / per), s = org + rep * per, i = 0;
  // skip forward inside the copy
  while (i < text.length && s + (phased ? A.a[i] * size / 2 : A.a[i] * size + tracking) < startS) { s += A.a[i] * size + tracking; i++; }
  if (i >= text.length) i = 0;
  for (let guard = 0; guard < 20000 && s + lead(i) <= endS; guard++) {
    const ch = text[i], w = A.a[i] * size;
    if (ch !== ' ') {
      const p = path.at(s + w / 2);
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(Math.atan2(p.ty, p.tx));
      if (o.alpha) ctx.globalAlpha = o.alpha(s);
      ctx.fillText(ch, -w / 2, 0); ctx.restore();
    }
    s += w + tracking; i++; if (i >= text.length) i = 0;
  }
  ctx.restore();
}

// Pulses emitted on every beat from a relay output, travelling along a wire and
// spreading as they weaken (what a long telegraph line really does to a signal).
export function beatPulses(tl, t, tStart, o = {}) {
  const v = o.speed ?? 1100, out = [], every = o.every ?? 1, maxS = o.maxS ?? 1e9;
  if (t < tStart) return out;
  const b0 = Math.ceil(tl.beatAt(tStart) - 1e-6), b1 = Math.floor(tl.beatAt(t));
  for (let b = Math.max(b0, b1 - 24); b <= b1; b++) {
    if ((b - b0) % every) continue;
    const s = (t - tl.beatT(b)) * v; if (s < 0 || s > maxS) continue;
    const k = o.decay ? o.decay(s) : 1;
    out.push({ s: s + (o.s0 ?? 0), a: (o.amp ?? 22) * k, w: (o.width ?? 10) + s * (o.spread ?? 0.03) });
  }
  return out;
}

// A Morse message keyed onto a wire from a relay that closed at t0: every mark leaves the relay at its
// own moment and travels at speed v; with distance it weakens and its edges smear (a long line's
// capacitance blurs dots into dashes into a hum: what made relays necessary). o.d0 = distance the
// signal has already travelled before this wire; o.D = the decay length. Returns pulses for drawSignal.
// edge softness of a mark after distance d: crisp near the relay, smeared to a hum far from it
export const morseSoft = (d, k = 1) => 2 + 1.3e-5 * k * d * d;
export function morsePulses(t, t0, M, o = {}) {
  const U = o.unit, v = o.speed ?? 1150, out = [], maxS = o.maxS ?? 1e9;
  if (t < t0) return out;
  const reps = Math.floor((t - t0) / (M.total * U));
  for (let r = Math.max(0, reps - 2); r <= reps; r++) for (const m of M.marks) {
    const lead = (t - t0 - (m.u0 + r * M.total) * U) * v; if (lead < 0) break;
    const len = m.len * U * v; if (lead - len > maxS) continue;
    const d = (o.d0 ?? 0) + Math.max(0, lead - len / 2);
    out.push({ s: lead, len, a: (o.amp ?? 22) * decay(d, o.D ?? 1000), soft: morseSoft(d, o.smear) });
  }
  return out;
}
// where each letter of the message is on the wire now (for the operator's pencilled transcription)
export function morseLetters(t, t0, M, o = {}) {
  const U = o.unit, v = o.speed ?? 1150, out = [];
  if (t < t0) return out;
  const reps = Math.floor((t - t0) / (M.total * U));
  for (let r = Math.max(0, reps - 1); r <= reps; r++) for (const L of M.letters) {
    const s = (t - t0 - ((L.u0 + L.u1) / 2 + r * M.total) * U) * v; if (s < 0) break;
    out.push({ ch: L.ch, s });
  }
  return out;
}
