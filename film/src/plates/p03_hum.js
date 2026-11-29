// P3 hum — the dark page and the line, moving with the voice; what it hears stays on the page. Nothing glows.
// Last half bar: the line pulls taut, ready to snap into the chorus relay.
import { clamp, lerp, smooth, noise1 } from '../core.js';
import { makePath, drawSignal } from '../line.js';
import { humWords } from '../lyrics.js';

export function humLine(t, tl, o) {
  // a string driven by the voice: it is nearly still in the gaps, shivers on every syllable,
  // and carries a fine buzz on top while the voice is sounding
  const lead = o.lead ?? 0;
  const env = dt => { let s = 0; for (let i = -2; i <= 2; i++) s += tl.env('vocal', t + lead + dt + i * 0.01); return s / 5; };
  const v = env(0), dv = Math.max(0, v - env(-0.06));            // onsets jolt the line
  const taut = smooth(o.tautFrom, o.tautTo, t);
  // o.pre = [from, to, px]: a shiver that starts before the voice does (the line hears it first)
  const pre = o.pre ? o.pre[2] * smooth(o.pre[0], o.pre[1], t) * (1 - smooth(o.pre[1], o.pre[1] + 0.5, t) * 0.5) : 0;
  const A = ((o.amp ?? 64) * Math.pow(v, 1.3) + 45 * dv + pre) * (1 - taut) + 1.5 * (1 - taut);
  const mode = o.mode(t), pts = [];
  for (let x = -40; x <= 1960; x += 6) {
    const u = x / 1920;
    const y = 540 + A * (0.75 * Math.sin(Math.PI * mode * u) * Math.sin(t * 17.3) + 0.3 * Math.sin(u * 17 - t * 11.1) + 0.22 * noise1(u * 9 + t * 2.1, 5))
      + A * 0.08 * Math.sin(x / 13 + t * 61) * (0.5 + 0.5 * noise1(u * 20 + t * 4, 9));
    pts.push([x, y]);
  }
  return { path: makePath(pts, 3), strength: lerp(0.52 + 0.35 * v, 1, taut) };
}

// dark paper that still reads as paper: the fibres of the rag sheet, faintly
export function darkPaper(R, ctx, cam) { R.stage.darkSheet(ctx, 1, cam?.z ?? 1); }

// "Something in the hum is listening": the line keeps what it hears. Like the pen of a chart recorder, every
// shape the voice shook it into stays on the dark paper and drifts slowly up, fainter and a little narrower
// with age, until the page above the line is a stack of the voice itself (the song's own vocal envelope).
// The shapes are the same pure function of time as the live line, so a trace from time tau is humLine(tau).
const TRACE_DT = 0.2205, RISE = 64;   // one trace every half beat
const traceCache = new Map();
function traceAt(tl, tau, opts) {
  const k = Math.round(tau / TRACE_DT);
  let p = traceCache.get(k);
  if (!p) { p = humLine(k * TRACE_DT, tl, opts).path; traceCache.set(k, p); }
  return p;
}
export function drawRecord(ctx, t, tl, t0, opts, o = {}) {
  const kNow = Math.floor(t / TRACE_DT), k0 = Math.ceil((t0 + 0.15) / TRACE_DT), life = o.life ?? 7.5, gone = o.gone ?? 0;
  if (gone >= 1) return;
  ctx.save(); ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  for (let k = k0; k <= kNow; k++) {
    const tau = k * TRACE_DT, age = t - tau; if (age < 0.06 || age > life) continue;
    const u = age / life, path = traceAt(tl, tau, opts);
    const dy = -RISE * age * (o.dir ?? 1), sx = 1 - 0.12 * u, gain = 1.3 * (1 - 0.25 * u);   // the record is drawn larger than life
    // ink: copper faded toward the dark paper, older = fainter; never brighter than the line itself
    const a = (0.62 * (1 - u) * (1 - u) + 0.05) * (1 - gone) * smooth(0.06, 0.4, age);
    const P = path.P, pts = [];
    for (let i = 0; i < P.length; i += 2) pts.push([960 + (P[i][0] - 960) * sx, 540 + (P[i][1] - 540) * gain + dy]);
    // each newer trace hides what lies behind it below its own edge (a stack of ridges, not a scribble)
    const ym = 540 + dy, g = ctx.createLinearGradient(0, ym - 20, 0, ym + 150);   // the hiding fades out downward: no edge on the paper
    g.addColorStop(0, 'rgba(33,30,26,0.95)'); g.addColorStop(0.55, 'rgba(33,30,26,0.75)'); g.addColorStop(1, 'rgba(33,30,26,0)');
    ctx.globalAlpha = (1 - gone) * smooth(0.06, 0.4, age); ctx.fillStyle = g;
    ctx.beginPath(); pts.forEach((q, i) => (i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1]))); ctx.lineTo(pts[pts.length - 1][0], pts[pts.length - 1][1] + 150); ctx.lineTo(pts[0][0], pts[0][1] + 150); ctx.closePath(); ctx.fill();
    ctx.globalAlpha = a; ctx.strokeStyle = k % 4 === 0 ? '#A0704A' : '#80593A'; ctx.lineWidth = k % 4 === 0 ? 1.7 : 1.2;
    ctx.beginPath(); pts.forEach((q, i) => (i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1]))); ctx.stroke();
  }
  ctx.restore();
}

export default {
  id: 'hum',
  window: tl => [tl.barT(32), tl.barT(36)],
  cuts: () => [],
  draw(ctx, t, R) {
    const tl = R.tl, t0 = tl.barT(32), t1 = tl.barT(36);
    const cam = { x: 960, y: 540, z: 1 + 0.05 * smooth(t0, t1, t), r: 0 };
    darkPaper(R, ctx, cam);
    const opts = { mode: t => (t < tl.barT(34) ? 2 : 3), tautFrom: t1 - tl.bar / 2, tautTo: t1 - 0.05 };
    const { path, strength } = humLine(t, tl, opts);
    // the record lets go as the line pulls taut, so the chorus opens on the line alone
    R.stage.with(ctx, cam, () => { drawRecord(ctx, t, tl, t0, opts, { gone: smooth(t1 - tl.bar * 0.75, t1 - 0.1, t) }); drawSignal(ctx, path, { strength, t, seed: 61, paper: '#24211D', wob: 3, fadeMin: 0.3 }); humWords(ctx, t, R, path, ['pre1-1', 'pre1-2']); });
  },
  post: () => ({ vignette: 0.7, grain: 0.07, grainMode: 'soft-light' }),
};
