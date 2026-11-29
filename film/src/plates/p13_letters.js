// P13 letters — bridge, first half. Real pen on real paper (tools/inkcapture → data/ink),
// revealed stroke by stroke. Until the captures exist, each slot shows only where its writing
// goes and for how long (grey "greeking" strokes, no invented words).
// Each finished sheet is drawn up into the wire; the line gets dirtier and shakier.
import { clamp, lerp, ease, smooth, rng, noise1, mixHex, spline } from '../core.js';
import { makePath, drawSignal, COPPER } from '../line.js';
import { drawRelay, relayXform } from '../schem.js';

const WY = 300;   // the wire: the first ruled line of the first letter (the chalk line, laid flat)
const K = relayXform(3300, WY - 50 * 1.6 + 0, 1.6, 0);   // the relay the dirty line reaches for
export const SLOTS = [
  { slot: 'letter_unsent', sheet: 'letter', w: ['br-1', 1, 'br-2', 4] },
  { slot: 'draft_crossed', sheet: 'draft', w: ['br-3', 0, 'br-3', 3], strike: ['br-3', 1] },
  { slot: 'lullaby', sheet: 'staff', w: ['br-3', 4, 'br-3', 5] },
  { slot: 'lie_blacked', sheet: 'note', w: ['br-4', 0, 'br-4', 1], black: true },
  { slot: 'argument', sheet: 'plain', w: ['br-4', 2, 'br-4', 3], heavy: true },
];
let WIRE, WIRE2;

export default {
  id: 'letters',
  window: tl => [tl.beatBefore(tl.word('br-1', 0).start - 1e-3), tl.barT(112)],
  cuts: () => [],
  setup() {
    WIRE = makePath([[-200, WY], [2600, WY]], 3);
    WIRE2 = makePath([[-200, WY], [K.in[0] - 260, WY], [K.in[0] - 80, K.in[1]], K.in], 3);
  },
  draw(ctx, t, R) {
    const tl = R.tl, t0 = this.win[0], tEnd = this.win[1];
    // each sheet comes up only once the one before has finished being written (the words come back to back,
    // so sheets would otherwise pile up); the last one, the argument, stays a while before it goes
    const A = SLOTS.map(s => tl.word(s.w[0], s.w[1]).start - 0.05);
    const B = SLOTS.map((s, i) => tl.word(s.w[2], s.w[3]).end + (i === 0 ? 0 : 0.05));
    const sched = SLOTS.map((s, i) => {
      const a = A[i], b = B[i], last = i === SLOTS.length - 1;
      const enter = i === 0 ? a - 0.35 : Math.max(a - 0.35, B[i - 1] + 0.1);
      const ab0 = last ? b + 1.2 : b, ab1 = last ? ab0 + 0.6 : b + 0.22;
      return { ...s, a, b, enter, ab0, ab1 };
    });
    const dirt = sched.reduce((d, s) => d + 0.2 * smooth(s.ab0, s.ab1, t), 0);
    const tPan = sched[4].ab0, tReach = tPan + 0.3, tBest = tl.word('br-6', 0).start;
    const cam = camera(t, t0, tPan, tBest, tEnd);
    R.stage.paper(ctx, cam, 'now');
    R.stage.with(ctx, cam, () => {
      // the sheets, one under the wire at a time
      sched.forEach((s, i) => {
        if (t < s.enter || t > s.ab1 + 0.05) return;
        const inU = ease.out(clamp((t - s.enter) / Math.min(0.3, Math.max(0.18, s.a + 0.1 - s.enter)))), ab = ease.in(clamp((t - s.ab0) / (s.ab1 - s.ab0)));
        sheet(ctx, s, i, t, R, inU, ab);
      });
      // the lullaby's staff is the wire itself, five times over
      const lul = sched[2], inS = ease.io(clamp((t - (lul.a - 0.3)) / 0.35)), outS = ease.in(clamp((t - (lul.b - 0.2)) / Math.max(0.15, sched[3].enter - (lul.b - 0.2))));
      if (inS > 0 && outS < 1) for (let l = 0; l < 5; l++) {
        const y = lerp(WY, WY + 136 + l * 14, inS * (1 - outS));
        const p = makePath(spline([[160, WY], [250, lerp(WY, y, 0.85)], [320, y], [1600, y], [1670, lerp(WY, y, 0.85)], [1760, WY]], 16), 3);
        drawSignal(ctx, p, { strength: 0.85, t, seed: 300 + l, paper: '#F3F1EA', wMax: 2.6, wob: 2, core: false });
      }
      const gulps = sched.map(sc => sc.ab1).filter(g => t > g && t < g + 1.6).map(g => ({ s: 200 + (t - g) * 1500, a: 16, w: 22 }));
      // the wire, dirtier with every sheet it takes in
      const reach = ease.io(clamp((t - tReach) / (tBest - tReach)));
      const path = reach > 0 ? WIRE2 : WIRE;
      const wireTo = reach > 0 ? lerp(2800 / WIRE2.total, 1, reach) : 1;
      drawSignal(ctx, path, { to: wireTo, strength: 1, t, seed: 191, paper: '#EEEBE4',
        color: mixHex(COPPER, '#2A221C', 0.45 * dirt), jitter: 9 * dirt, wMax: 3.6 + 2.2 * dirt, wob: 4 + 6 * dirt, core: dirt < 0.3, pulses: gulps });
      blots(ctx, path, dirt, t, wireTo);
      if (t > tPan) { ctx.save(); K.apply(ctx); drawRelay(ctx, { reveal: [0, 1, 2, 3].map(i => ease.out(clamp((t - tPan - 0.25 - i * 0.22) / 0.3))), closed: 0, ink: '#1C1C1E', lw: 2.2, plus: true, label: 'K' }); ctx.restore(); }
    });
  },
  post: () => ({ vignette: 0.5, grain: 0.08 }),
};

function blots(ctx, path, dirt, t, to) {
  if (dirt <= 0.05) return;
  const r = rng(88), n = Math.floor(60 * dirt);
  ctx.save(); ctx.fillStyle = '#2A221C';
  for (let i = 0; i < n; i++) { const s = r() * path.total * to, p = path.at(s), rad = 1 + r() * 3.5 * dirt; ctx.globalAlpha = 0.35 + 0.4 * r(); ctx.beginPath(); ctx.arc(p.x + (r() - 0.5) * 8, p.y + (r() - 0.5) * 8, rad, 0, 7); ctx.fill(); }
  ctx.restore();
}

const SHEETS = {
  letter: { color: '#F4EFE2', rule: 'rgba(110,130,150,0.35)', step: 54 },
  draft: { color: '#F2F1EC', margin: true },   // Beethoven's sketch brings its own staves
  staff: { color: '#F3F1EA' },                  // and so does Chopin's: the five copper lines are the only added staff
  note: { color: '#F3EBC8', rule: 'rgba(150,140,90,0.30)', step: 46 },
  plain: { color: '#F5F4F0' },
};

function sheet(ctx, s, i, t, R, inU, ab) {
  const S = SHEETS[s.sheet], x0 = 260, y0 = WY + 26, w = 1400, h = 700;
  ctx.save();
  ctx.translate(0, (1 - inU) * 500 + ab * 260); ctx.globalAlpha = (1 - ab * 0.9);
  ctx.translate(960, y0 + h / 2); ctx.rotate([0.006, -0.01, 0.012, -0.008, 0.004][i]); ctx.translate(-960, -(y0 + h / 2));
  ctx.shadowColor = 'rgba(40,35,25,0.18)'; ctx.shadowBlur = 16; ctx.shadowOffsetY = 6;
  ctx.fillStyle = S.color; ctx.fillRect(x0, y0, w, h); ctx.shadowColor = 'transparent';
  if (S.rule) { ctx.strokeStyle = S.rule; ctx.lineWidth = 1.2; ctx.beginPath(); for (let y = y0 + 70; y < y0 + h - 20; y += S.step) { ctx.moveTo(x0 + 30, y); ctx.lineTo(x0 + w - 30, y); } ctx.stroke(); }
  if (S.margin) { ctx.strokeStyle = 'rgba(190,110,105,0.35)'; ctx.beginPath(); ctx.moveTo(x0 + 140, y0); ctx.lineTo(x0 + 140, y0 + h); ctx.stroke(); }
  if (S.staff) { ctx.strokeStyle = 'rgba(60,60,60,0.45)'; ctx.lineWidth = 1.3; for (let k = 1; k < 4; k++) { ctx.beginPath(); for (let l = 0; l < 5; l++) { const y = y0 + 110 + k * 150 + l * 14; ctx.moveTo(x0 + 60, y); ctx.lineTo(x0 + w - 60, y); } ctx.stroke(); } }
  // writing: the real capture if there is one, else a timing placeholder; drawn up into the wire as it is absorbed
  const u = clamp((t - s.a) / (s.b - s.a));
  const rect = [x0 + 40, y0 + 40, w - 80, h - 80];
  const writing = (sq, a) => {
    ctx.save(); ctx.globalAlpha *= a;
    // squash toward the wire itself (world WY), not toward a point that falls with the paper
    if (sq > 0) { const wy = WY - ((1 - inU) * 500 + ab * 260); ctx.translate(0, wy); ctx.scale(1, 1 - sq); ctx.translate(0, -wy); }
    if (R.ink?.has(s.slot)) {
      const it = R.ink.items[s.slot], dur = it.span, win = s.b - s.a, speed = dur > win ? dur / win : 1;
      R.ink.draw(ctx, s.slot, (t - s.b) * speed + dur, rect, { alpha: 1 });   // finishes exactly at the end of the window
    } else greek(ctx, s, rect, u, t);
    ctx.restore();
  };
  // while it is drawn up, the ink is pulled: two fainter, less-squashed copies trail behind it (a smear, not dust)
  if (ab > 0) { ctx.save(); ctx.globalAlpha = 1; writing(ab * 0.45, 0.16 * Math.sin(Math.PI * ab)); writing(ab * 0.72, 0.28 * Math.sin(Math.PI * ab)); ctx.restore(); }
  writing(ab, ab > 0 ? 1 / (1 - ab * 0.9) * (1 - ab * 0.6) : 1);
  if (globalThis.INK_TAGS) { ctx.globalAlpha = 0.45 * (1 - ab); ctx.fillStyle = '#6B6B70'; ctx.font = '15px "Courier Prime"';
    ctx.fillText(`[ink: ${s.slot} · ${(s.b - s.a).toFixed(1)} s]`, x0 + 18, y0 + 24); }
  ctx.restore();
}

// placeholder: where the strokes go and how fast, with no words in it
function greek(ctx, s, [x, y, w, h], u, t) {
  const r = rng(300 + s.slot.length), heavy = s.heavy, lines = s.sheet === 'staff' ? 4 : s.sheet === 'note' ? 2 : heavy ? 4 : 7;
  const step = s.sheet === 'staff' ? 150 : heavy ? 120 : 54, total = lines, done = u * total;
  ctx.save(); ctx.strokeStyle = ctx.fillStyle = heavy ? '#2B2B30' : '#4A4A55'; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  for (let l = 0; l < lines; l++) {
    const k = clamp(done - l); if (k <= 0) break;
    const yy = y + (s.sheet === 'staff' ? 70 + l * 150 : 50 + l * step), len = (0.55 + 0.4 * r()) * w * k;
    ctx.lineWidth = heavy ? 4.5 : 2; ctx.globalAlpha = 0.5;
    ctx.beginPath();
    for (let xx = 0; xx <= len; xx += 4) {
      const wave = s.sheet === 'staff' ? 0 : (heavy ? 22 : 11) * Math.sin(xx / (heavy ? 9 : 6.5) + l) * (0.6 + 0.4 * noise1(xx / 30 + l * 7, 3));
      ctx.lineTo(x + 30 + xx + (heavy ? xx * 0.05 : 0), yy + wave - (heavy ? xx * 0.03 : 0));
    }
    ctx.stroke();
    if (s.sheet === 'staff') for (let n = 0; n < len / 60; n++) { ctx.beginPath(); ctx.ellipse(x + 60 + n * 60, yy + 20 - ((n * 7) % 5) * 7, 7, 5, -0.4, 0, 7); ctx.fill(); }
  }
  if (s.strike) for (let l = 0; l < 2; l++) { const k = clamp(done * 1.6 - 3 - l); if (k <= 0) continue; ctx.lineWidth = 3; ctx.globalAlpha = 0.7; ctx.beginPath(); ctx.moveTo(x + 20, y + 50 + (l + 1) * step); ctx.lineTo(x + 20 + w * 0.7 * k, y + 50 + (l + 1) * step - 4); ctx.stroke(); }
  if (s.black && u > 0.6) { const k = clamp((u - 0.6) / 0.4); ctx.globalAlpha = 0.85; ctx.lineWidth = 10; ctx.beginPath(); for (let xx = 0; xx < w * 0.8 * k; xx += 14) ctx.lineTo(x + 30 + xx, y + 40 + ((xx / 14) % 2 ? 26 : -6)); ctx.stroke(); }
  ctx.restore();
}

function camera(t, t0, tPan, tBest, tEnd) {
  const d = [1.5 * noise1(t * 0.5, 181), 1.5 * noise1(t * 0.45, 182)];
  const u = ease.io(clamp((t - t0) / 1.1));
  const start = { x: 960, y: WY, z: 2.2 }, mid = { x: 960, y: 620, z: 0.98 };
  let c = { x: lerp(start.x, mid.x, u), y: lerp(start.y, mid.y, u), z: Math.exp(lerp(Math.log(start.z), Math.log(mid.z), u)) };
  const v = ease.io(clamp((t - tPan) / Math.min(2.4, tBest - tPan))), w = ease.io(clamp((t - tBest) / (tEnd - tBest)));
  if (v > 0) c = { x: lerp(c.x, K.x - 250, v), y: lerp(c.y, WY + 20, v), z: lerp(c.z, 1.05, v) };
  if (w > 0) { const g = K.toWorld([20, 20]); c = { x: lerp(c.x, g[0], w), y: lerp(c.y, g[1], w), z: Math.exp(lerp(Math.log(c.z), Math.log(3.2), w)) }; }
  return { x: c.x + d[0] * (1 - w), y: c.y + d[1] * (1 - w), z: c.z, r: 0 };
}
