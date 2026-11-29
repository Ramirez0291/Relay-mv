// Small deterministic helpers shared by every plate.
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, u) => a + (b - a) * u;
export const inv = (a, b, x) => (b === a ? 0 : (x - a) / (b - a));
export const remap = (x, a, b, c, d) => lerp(c, d, clamp(inv(a, b, x)));
export const smooth = (a, b, x) => { const u = clamp(inv(a, b, x)); return u * u * (3 - 2 * u); };
export const ease = {
  io: u => (u = clamp(u), u < .5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2),
  out: u => 1 - Math.pow(1 - clamp(u), 3),
  in: u => Math.pow(clamp(u), 3),
  expo: u => (u = clamp(u), u >= 1 ? 1 : 1 - Math.pow(2, -10 * u)),
  back: u => { u = clamp(u); const c = 1.70158; return 1 + (c + 1) * Math.pow(u - 1, 3) + c * Math.pow(u - 1, 2); },
};

// hash-based value noise, deterministic across runs
export function hash(n) { // integer avalanche (all 32-bit ops, so no float precision loss) → [-1, 1)
  n = n | 0; n = Math.imul(n ^ (n >>> 16), 0x45d9f3b); n = Math.imul(n ^ (n >>> 16), 0x45d9f3b); n ^= n >>> 16;
  return (n >>> 0) / 2147483648 - 1;
}
export function noise1(x, seed = 0) {
  const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f);
  return lerp(hash(Math.imul(i, 157) ^ Math.imul(seed + 3, 9973)), hash(Math.imul(i + 1, 157) ^ Math.imul(seed + 3, 9973)), u);
}
export function noise2(x, y, seed = 0) {
  const i = Math.floor(x), j = Math.floor(y), fx = x - i, fy = y - j;
  const ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy);
  const h = (a, b) => hash(Math.imul(a, 374761393) ^ Math.imul(b, 668265263) ^ Math.imul(seed + 7, 0x27d4eb2d));
  return lerp(lerp(h(i, j), h(i + 1, j), ux), lerp(h(i, j + 1), h(i + 1, j + 1), ux), uy);
}
export const fbm1 = (x, seed = 0, o = 3) => { let s = 0, a = .5, f = 1; for (let k = 0; k < o; k++) { s += a * noise1(x * f, seed + k); a *= .5; f *= 2; } return s; };

export function rng(seed) { // mulberry32
  let a = seed >>> 0;
  return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}

export function mixHex(a, b, u) {
  const p = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  const A = p(a), B = p(b);
  return '#' + A.map((v, i) => Math.round(lerp(v, B[i], clamp(u))).toString(16).padStart(2, '0')).join('');
}
export const rgba = (hex, a) => { const n = parseInt(hex.slice(1), 16); return `rgba(${n >> 16},${n >> 8 & 255},${n & 255},${a})`; };

// polyline utilities
export function arcLengths(pts) {
  const L = [0];
  for (let i = 1; i < pts.length; i++) L.push(L[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  return L;
}
export function resample(pts, step) {
  const L = arcLengths(pts), total = L[L.length - 1], out = [];
  let j = 0;
  for (let s = 0; s <= total + 1e-6; s += step) {
    while (j < L.length - 2 && L[j + 1] < s) j++;
    const u = (s - L[j]) / Math.max(L[j + 1] - L[j], 1e-9);
    out.push([lerp(pts[j][0], pts[j + 1][0], u), lerp(pts[j][1], pts[j + 1][1], u)]);
  }
  return out;
}
export function pointAt(pts, L, s) {
  const total = L[L.length - 1]; s = clamp(s, 0, total);
  let lo = 0, hi = L.length - 1;
  while (hi - lo > 1) { const m = (lo + hi) >> 1; if (L[m] < s) lo = m; else hi = m; }
  const u = (s - L[lo]) / Math.max(L[hi] - L[lo], 1e-9);
  const dx = pts[hi][0] - pts[lo][0], dy = pts[hi][1] - pts[lo][1], d = Math.hypot(dx, dy) || 1;
  return { x: lerp(pts[lo][0], pts[hi][0], u), y: lerp(pts[lo][1], pts[hi][1], u), nx: -dy / d, ny: dx / d, tx: dx / d, ty: dy / d };
}

// Catmull-Rom through control points → dense polyline
export function spline(cp, segs = 18) {
  if (cp.length < 3) return cp.slice();
  const P = [cp[0], ...cp, cp[cp.length - 1]], out = [];
  for (let i = 1; i < P.length - 2; i++) {
    const [p0, p1, p2, p3] = [P[i - 1], P[i], P[i + 1], P[i + 2]];
    for (let k = 0; k < segs; k++) {
      const t = k / segs, t2 = t * t, t3 = t2 * t;
      out.push([0, 1].map(d => 0.5 * ((2 * p1[d]) + (-p0[d] + p2[d]) * t + (2 * p0[d] - 5 * p1[d] + 4 * p2[d] - p3[d]) * t2 + (-p0[d] + 3 * p1[d] - 3 * p2[d] + p3[d]) * t3)));
    }
  }
  out.push(cp[cp.length - 1]);
  return out;
}
// piecewise-linear keyframes: keys = [[t, value], ...], value numbers or objects of numbers
export function keyed(keys, t, ez = x => x) {
  if (t <= keys[0][0]) return keys[0][1];
  for (let i = 1; i < keys.length; i++) if (t <= keys[i][0]) {
    const [ta, a] = keys[i - 1], [tb, b] = keys[i], u = ez((t - ta) / (tb - ta));
    if (typeof a === 'number') return a + (b - a) * u;
    const o = {}; for (const k in a) o[k] = a[k] + (b[k] - a[k]) * u; return o;
  }
  return keys[keys.length - 1][1];
}
