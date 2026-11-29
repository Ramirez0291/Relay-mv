// P7 fold — the straight line winds into a real protein backbone (Cα trace), drawn as a
// knot diagram; it opens flat like a letter with its sequence written along it; a postmark
// 1972 → 2020; then the letter folds back into the knot (sequence → shape, what AlphaFold does).
// Finally the free end runs out to become the hum line.
import { clamp, lerp, ease, smooth, spline, mixHex, noise1 } from '../core.js';
import { makePath, drawSignal, COPPER } from '../line.js';
import { humLine } from './p03_hum.js';

const PAPER = '#F1F0EC', INK = '#161616';
// the opened letter: four rows of 26 residues (all 104 of 7JX6 chain A), boustrophedon, on a tri-fold sheet
const COLS = 26, X0 = 385, DX = 46, Y0 = 230, DY = 140, LET = 26;
const SH = { x0: 250, x1: 1670, y0: 120, y1: 960, c1: 400, c2: 680 }, FD = 2400, PM = [1430, 820];
const FRONT = '#F6F4EE', BACK = '#ECE9E1';
let CA, SEQ, N, FLAT, DENSE, FOLDED, FLET, OFF;

function rotY(p, a) { const c = Math.cos(a), s = Math.sin(a); return [p[0] * c + p[2] * s, p[1], -p[0] * s + p[2] * c]; }
function rotX(p, a) { const c = Math.cos(a), s = Math.sin(a); return [p[0], p[1] * c - p[2] * s, p[1] * s + p[2] * c]; }

// the tri-fold: the top panel folds down over the middle (aT), then the bottom panel up over both (aB), 0..π
const panelOf = y => (y < SH.c1 ? 0 : y > SH.c2 ? 2 : 1);
function panelMap(x, y, k, aT, aB) {
  let yy = y, z = 0;
  if (k === 0) { const d = SH.c1 - y; yy = SH.c1 - d * Math.cos(aT); z = d * Math.sin(aT) + 1; }
  if (k === 2) { const d = y - SH.c2; yy = SH.c2 + d * Math.cos(aB); z = d * Math.sin(aB) + 3; }
  const f = FD / (FD - z);
  return [960 + (x - 960) * f, 540 + (yy - 540) * f, f];
}

export default {
  id: 'fold',
  window: tl => [tl.barT(58), tl.barT(66)],
  cuts: () => [],
  setup(R) {
    CA = R.data.protein.ca; SEQ = R.data.protein.seq; N = CA.length;
    FLAT = CA.map((_, i) => { const r = Math.floor(i / COLS), c0 = i % COLS, c = r % 2 ? COLS - 1 - c0 : c0; return [X0 + c * DX, Y0 + r * DY, 0]; });
    DENSE = spline(FLAT.map(p => [p[0], p[1]]), 6);
    FOLDED = FLAT.map(p => { const q = panelMap(p[0], p[1], panelOf(p[1]), Math.PI, Math.PI); return [q[0], q[1], 0]; });
    FLET = FLAT.map(p => { const y = p[1] - LET, k = panelOf(y - 10), q = panelMap(p[0], y, k, Math.PI, Math.PI); return [q[0], q[1], k === 1 ? 1 : -1]; });
  },
  draw(ctx, t, R) {
    const tl = R.tl, t0 = tl.barT(58), tEnd = tl.barT(66), w = (id, i) => tl.word(id, i).start;
    const tOpen = w('v2-7', 0), tFifty = w('v2-8', 2), tFold = w('v2-8', 3);
    const aT = Math.PI * ease.io(clamp((t - tFold) / 0.5)), aB = Math.PI * ease.io(clamp((t - tFold - 0.32) / 0.5));
    const tM = tFold + 0.85, morph = ease.io(clamp((t - tM) / 0.7));
    const tTail = tM + 0.95, tStraight = tEnd - 0.78;
    const still = 1 - smooth(tTail, tStraight, t);    // the camera stops drifting as the line comes level
    const cam = { x: 960 + 6 * noise1(t * 0.4, 121) * still, y: 540 + 5 * noise1(t * 0.5, 122) * still, z: 1 + 0.06 * smooth(t0 + 1.5, tOpen, t) - 0.06 * smooth(tOpen, tOpen + 1, t), r: 0 };
    R.stage.paper(ctx, cam, 'print');
    // the knot, turning slowly; scale and tilt chosen so the diagram reads as a tangle
    const th = 0.35 * (t - t0) + 0.6, knot = CA.map(p => { const q = rotX(rotY(p, th), -0.35 + 0.08 * Math.sin(t * 0.3)); const f = 1 / (1 + 0.22 * q[2]); return [960 + q[0] * 390 * f, 560 + q[1] * 390 * f, q[2]]; });
    const straight = CA.map((_, i) => [lerp(-80, 2000, i / (N - 1)), 540, 0]);
    const mWind = i => ease.io(clamp((t - t0 - 0.05 - Math.abs(i - N / 2) / (N / 2) * 0.55) / 1.3));
    const open = ease.io(clamp((t - tOpen) / 1.25));
    // the free end runs out: residues let go from the C-terminus first until the whole chain lies straight
    const q = clamp((t - tTail) / (tStraight - tTail));
    const rel = i => ease.io(clamp(q * N * 1.25 - (N - 1 - i) * 1.0, 0, 18) / 18);
    const write = clamp((t - tOpen - 0.6) / 1.9), nW = write * N;
    const folding = t >= tFold && t < tM;
    R.stage.with(ctx, cam, () => {
      if (t < tFold) {
        const P = CA.map((_, i) => lerp3(lerp3(straight[i], knot[i], mWind(i)), FLAT[i], open));
        if (open > 0.01) sheetFlat(ctx, open);
        knotDiagram(ctx, P, t, open, i => 1 - Math.min(1, Math.max(mWind(i), mWind(i + 1)) * 1.6));   // starts as P6's level line
        if (nW > 0) letters(ctx, nW, open, null, (x, y) => [x, y, 1], 1);
        postmark(ctx, PM[0], PM[1], clamp((t - tFifty) / 0.18), open, 1, 1);
      } else if (folding) {
        foldedLetter(ctx, t, tFifty, aT, aB, nW);
      } else {
        // sequence → shape: the folded letter thins away; the chain lifts off it and closes into the knot again,
        // each letter riding its residue in, turning the right way up as it goes and going out at the knot
        const pa = 1 - smooth(tM + 0.1, tM + 0.6, t);
        if (pa > 0) { ctx.save(); ctx.globalAlpha = pa; ctx.translate(0, 540); ctx.scale(1, 0.25 + 0.75 * pa); ctx.translate(0, -540); foldedLetter(ctx, t, tFifty, Math.PI, Math.PI, 0, true); ctx.restore(); }
        const P = CA.map((_, i) => { let p = lerp3(FOLDED[i], knot[i], morph); const r = rel(i); return r > 0 ? lerp3(p, straight[i], r) : p; });
        const chainA = lerp(0.5, 1, smooth(tM, tM + 0.3, t));
        if (q < 1) withAlpha(ctx, chainA, c => knotDiagram(c, P, t, 1 - morph, i => Math.min(rel(i), rel(i + 1))));
        const la = 1 - smooth(tM + 0.15, tM + 0.75, t);
        if (la > 0) ride(ctx, P, morph, la * 0.6);
      }
    });
    // level and still: the line is now the hum line, already listening (it moves a few frames before the voice)
    const dk = smooth(tEnd - 0.55, tEnd - 0.05, t);
    if (q >= 1) {
      const tV = tl.word('pre2-1', 0).start;
      const h = humLine(t, tl, { mode: () => 1, lead: 0.12, amp: 62, tautFrom: 1e9, tautTo: 1e9 + 1, pre: [tV - 0.3, tV - 0.05, 9] });
      if (dk < 1) drawSignal(ctx, h.path, { strength: 1, t, seed: 63, paper: PAPER, wob: 3, core: false, shadow: false });
      if (dk > 0) {
        R.stage.darkSheet(ctx, dk, 1);
        ctx.save(); ctx.globalAlpha = dk; drawSignal(ctx, h.path, { strength: h.strength * 0.85, t, seed: 63, paper: '#24211D', wob: 3, fadeMin: 0.28 }); ctx.restore();
      }
    }
  },
  post: (t, R) => { const tEnd = R.tl.barT(66), dk = smooth(tEnd - 0.55, tEnd - 0.05, t); return { vignette: lerp(0.46, 0.75, dk), grain: lerp(0.08, 0.06, dk), grainMode: dk > 0.5 ? 'soft-light' : 'overlay' }; },
};

// the letter while it folds: middle panel, then the top panel over it, then the bottom panel over both.
// The writing and the chain stay in view the whole time: on a panel facing away they show through the
// paper, mirrored and fainter, so the sequence is seen going along the creases, not shut away.
function foldedLetter(ctx, t, tFifty, aT, aB, nW, paperOnly = false) {
  const corners = k => { const ya = [SH.y0, SH.c1, SH.c2][k], yb = [SH.c1, SH.c2, SH.y1][k]; return [[SH.x0, ya], [SH.x1, ya], [SH.x1, yb], [SH.x0, yb]]; };
  const face = k => (k === 0 ? Math.cos(aT) : k === 2 ? Math.cos(aB) : 1);
  for (const k of [1, 0, 2]) {
    const fc = face(k), C = corners(k).map(([x, y]) => panelMap(x, y, k, aT, aB));
    ctx.save();
    ctx.shadowColor = `rgba(40,40,40,${k === 1 ? 0.18 : 0.12 + 0.1 * Math.abs(Math.sin(k === 0 ? aT : aB))})`; ctx.shadowBlur = 18; ctx.shadowOffsetY = 6 + (k === 1 ? 0 : 10 * Math.abs(Math.sin(k === 0 ? aT : aB)));
    ctx.fillStyle = mixHex(fc >= 0 ? FRONT : BACK, '#BDB8AC', 0.28 * (1 - Math.abs(fc)));
    ctx.beginPath(); C.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]))); ctx.closePath(); ctx.fill();
    ctx.restore();
  }
  if (paperOnly) return;
  const cover = a => smooth(0.5 * Math.PI, 0.72 * Math.PI, a);
  const alphaOf = k => (k === 1 ? 1 - 0.32 * cover(aT) - 0.32 * cover(aB) : k === 0 ? (Math.cos(aT) >= 0 ? 1 : 0.6) - 0.3 * cover(aB) : (Math.cos(aB) >= 0 ? 1 : 0.6));
  for (const k of [1, 0, 2]) {
    const fc = face(k), A = alphaOf(k);
    if (Math.abs(fc) < 0.02) continue;
    // the chain on this panel (runs that cross a crease are mapped with this panel's fold, so they stay joined)
    ctx.save(); ctx.globalAlpha *= A; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.strokeStyle = mixHex(PAPER, COPPER, lerp(0.45, 1, 0.8)); ctx.lineWidth = lerp(1.7, 4.6, 0.8) * (0.45 + 0.55 * Math.abs(fc));
    ctx.beginPath(); let pen = false;
    for (let j = 0; j < DENSE.length; j++) {
      const a = DENSE[j], b = DENSE[Math.min(j + 1, DENSE.length - 1)], mine = panelOf((a[1] + b[1]) / 2) === k;
      if (!mine) { pen = false; continue; }
      const pa = panelMap(a[0], a[1], k, aT, aB), pb = panelMap(b[0], b[1], k, aT, aB);
      if (!pen) { ctx.moveTo(pa[0], pa[1]); pen = true; }
      ctx.lineTo(pb[0], pb[1]);
    }
    ctx.stroke(); ctx.restore();
    ctx.save(); ctx.globalAlpha *= A;
    letters(ctx, nW, 1, y => panelOf(y) === k, (x, y) => panelMap(x, y, k, aT, aB), fc);
    if (k === 2) { const p = panelMap(PM[0], PM[1], 2, aT, aB); postmark(ctx, p[0], p[1], clamp((t - tFifty) / 0.18), 1, p[2], p[2] * fc); }
    ctx.restore();
  }
}

// draw into an offscreen layer and composite it at one alpha (no darker overlaps where strokes meet)
function withAlpha(ctx, a, fn) {
  if (a >= 0.999) return fn(ctx);
  const c = ctx.canvas; if (!OFF || OFF.width !== c.width || OFF.height !== c.height) { OFF = document.createElement('canvas'); OFF.width = c.width; OFF.height = c.height; }
  const o = OFF.getContext('2d'); o.setTransform(1, 0, 0, 1, 0, 0); o.clearRect(0, 0, OFF.width, OFF.height); o.setTransform(ctx.getTransform()); o.__base = ctx.__base;
  fn(o);
  ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha *= a; ctx.drawImage(OFF, 0, 0); ctx.restore();
}

// the letters going back in: each follows its residue, flips the right way up, shrinks and goes out
function ride(ctx, P, m, a) {
  ctx.save(); ctx.fillStyle = mixHex(PAPER, INK, 0.85); ctx.font = 'italic 30px "EB Garamond"'; ctx.textAlign = 'center';
  const g0 = ctx.globalAlpha;
  for (let i = 0; i < N; i++) {
    const f = FLET[i], x = lerp(f[0], P[i][0], m), y = lerp(f[1], P[i][1] - 12, m), sy = lerp(f[2], 1, m) * (1 - 0.55 * m), sx = 1 - 0.55 * m;
    if (Math.abs(sy) < 0.02) continue;
    ctx.globalAlpha = g0 * a * (1 - 0.5 * m);
    ctx.save(); ctx.translate(x, y); ctx.scale(sx, sy); ctx.fillText(SEQ[i], 0, 0); ctx.restore();
  }
  ctx.restore();
}

// the sequence, one letter above each residue
function letters(ctx, nW, a, keep, map, squash) {
  ctx.save(); ctx.fillStyle = mixHex(PAPER, INK, 0.85); ctx.font = 'italic 30px "EB Garamond"'; ctx.textAlign = 'center';
  const g0 = ctx.globalAlpha, n = Math.min(N, Math.ceil(nW));
  for (let i = 0; i < n; i++) {
    const x = FLAT[i][0], y = FLAT[i][1] - LET;
    if (keep && !keep(y - 10)) continue;
    const p = map(x, y);
    ctx.globalAlpha = g0 * clamp((nW - i) / 6) * a;
    ctx.save(); ctx.translate(p[0], p[1]); ctx.scale(p[2], p[2] * squash); ctx.fillText(SEQ[i], 0, 0); ctx.restore();
  }
  ctx.restore();
}

const lerp3 = (a, b, u) => [lerp(a[0], b[0], u), lerp(a[1], b[1], u), lerp(a[2], b[2], u)];

function knotDiagram(ctx, P, t, flat, levAt = () => 0) {
  // smooth the trace, cut it into one piece per residue, draw back to front with a paper halo
  const dense = spline(P.map(p => [p[0], p[1]]), 6), segs = [];
  for (let i = 0; i < P.length - 1; i++) {
    const pts = dense.slice(i * 6, i * 6 + 7), z = (P[i][2] + P[i + 1][2]) / 2;
    segs.push({ pts, z, lev: levAt(i) });
  }
  segs.sort((a, b) => b.z - a.z);
  ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  for (const s of segs) {
    const near = clamp(0.5 - s.z * 0.5) * (1 - flat) + flat * 0.8;   // z < 0 is toward the viewer
    const lev = s.lev, w = lerp(lerp(1.7, 4.6, near), 4.0, lev);
    // the paper halo that makes crossings read as over/under: inner part of the piece only, butt ends,
    // so a piece never nicks its own neighbours (that read as a dashed line)
    const halo = 6 * (1 - flat) * (1 - lev);
    if (halo > 0.2) {
      ctx.beginPath(); s.pts.slice(1, -1).forEach((p, k) => k ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]));
      ctx.lineCap = 'butt'; ctx.strokeStyle = PAPER; ctx.lineWidth = w + halo; ctx.stroke(); ctx.lineCap = 'round';
    }
    ctx.beginPath(); s.pts.forEach((p, k) => k ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]));
    ctx.strokeStyle = mixHex(PAPER, COPPER, lerp(lerp(0.45, 1, near), 1, lev)); ctx.lineWidth = w; ctx.stroke();
  }
  ctx.restore();
}

function sheetFlat(ctx, a) {
  ctx.save(); ctx.globalAlpha = a;
  ctx.shadowColor = 'rgba(40,40,40,0.18)'; ctx.shadowBlur = 18; ctx.shadowOffsetY = 6;
  ctx.fillStyle = FRONT; ctx.fillRect(SH.x0, SH.y0, SH.x1 - SH.x0, SH.y1 - SH.y0); ctx.shadowColor = 'transparent';
  for (const y of [SH.c1, SH.c2]) {
    const g = ctx.createLinearGradient(0, y - 16, 0, y + 16); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(0.5, 'rgba(0,0,0,0.045)'); g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g; ctx.fillRect(SH.x0, y - 16, SH.x1 - SH.x0, 32);
    ctx.strokeStyle = 'rgba(0,0,0,0.07)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(SH.x0, y); ctx.lineTo(SH.x1, y); ctx.stroke();
  }
  ctx.restore();
}

// a postal cancellation: Anfinsen's Nobel (1972) to CASP14 (2020)
export function postmark(ctx, x, y, u, a, sx = 1, sy = 1) {
  if (u <= 0 || a <= 0.01 || sy <= 0.01) return;
  const k = ease.out(u);
  ctx.save(); ctx.translate(x, y); ctx.scale(sx, sy); ctx.rotate(-0.12); ctx.scale(lerp(1.15, 1, k), lerp(1.15, 1, k)); ctx.globalAlpha *= 0.82 * k * a;
  ctx.strokeStyle = ctx.fillStyle = '#2C2C33'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(0, 0, 84, 0, 7); ctx.stroke(); ctx.lineWidth = 1.6; ctx.beginPath(); ctx.arc(0, 0, 58, 0, 7); ctx.stroke();
  ctx.font = '700 27px "Courier Prime"'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('1972', 0, -14); ctx.fillText('2020', 0, 18);
  ctx.font = '700 15px "Courier Prime"';
  arcText(ctx, 'ANFINSEN · NOBEL', 71, -Math.PI / 2, true); arcText(ctx, 'CASP14 · ALPHAFOLD', 71, Math.PI / 2, false);
  ctx.lineWidth = 3;
  for (let i = 0; i < 5; i++) { ctx.beginPath(); for (let xx = 98; xx < 226; xx += 6) ctx.lineTo(xx, -40 + i * 20 + 6 * Math.sin(xx / 22)); ctx.stroke(); }
  ctx.restore();
}
function arcText(ctx, s, r, mid, top) {
  const step = 0.105 * (top ? 1 : -1), a0 = mid - step * (s.length - 1) / 2;
  [...s].forEach((c, i) => { const a = a0 + step * i; ctx.save(); ctx.rotate(a); ctx.translate(r, 0); ctx.rotate(top ? Math.PI / 2 : -Math.PI / 2); ctx.fillText(c, 0, 0); ctx.restore(); });
}
