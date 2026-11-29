// P11 cursor — 3 a.m. The first light in the film is the text itself: a dark terminal, the
// characters lit #DCE6F0 on near-black, the cursor blinking with the kick. A person types one
// word, unevenly, with a slip, after first typing a question and deleting it. The dark types back, at
// machine speed, Mathlib's definition of the Riemann hypothesis. Everything goes except `1 / 2`.
import { clamp, lerp, ease, smooth, noise1, mixHex } from '../core.js';
import { drawCard, weave } from '../props/loom.js';
import { drawGrid } from '../props/kifu.js';
import { ledgerRules, drawMothRubbing, drawTape } from '../props/ledger.js';
let W = null;

const ROOM = '#050607', PANEL = '#0A0E12', LIT = '#DCE6F0', CHALK = '#E8E6DF';
const SX = 960, SY = 520, SW = 1560, SH = 860, X0 = 300, Y0 = 250, ADV = 15.6, LH = 46;
const FONT = '26px "JetBrains Mono", MathFallback';
// Mathlib/NumberTheory/LSeries/RiemannZeta.lean (Apache-2.0), wrapped at the binders for the screen
export const LEAN = ['def RiemannHypothesis : Prop :=', '  ∀ (s : ℂ) (_ : riemannZeta s = 0) (_ : ¬∃ n : ℕ, s = -2 * (n + 1))', '    (_ : s ≠ 1), s.re = 1 / 2'];
// keystrokes for "I type a word at 3 a.m.", times from the start of the line (real key timings can replace these).
// Before it, in the gap after "breathing": a question typed to the dark, held, and taken back.
const KEYS = [[-1.56, 'a'], [-1.43, 'r'], [-1.32, 'e'], [-1.1, ' '], [-0.93, 'y'], [-0.83, 'o'], [-0.7, 'u'],
  [-0.4, ''], [-0.355, ''], [-0.31, ''], [-0.265, ''], [-0.22, ''], [-0.175, ''], [-0.13, ''],
  [0.16, 'r'], [0.32, 'i'], [0.53, 'e'], [0.77, 'm'], [1.0, 'e'], [1.36, '\b'], [1.56, 'a'], [1.68, 'n'], [1.84, 'n'], [2.43, '\n']];
const LAST = LEAN[2], HALF_IDX = LAST.length - 5, OUT_Y = l => Y0 + (2 + l) * LH;
export const HALF_AT = [X0 + (HALF_IDX + 2.5) * ADV, OUT_Y(2) - 9];
const TOTAL = LEAN.reduce((a, l) => a + l.length, 0);

export default {
  id: 'cursor',
  window: tl => [tl.barT(86), tl.barT(93)],
  cuts: tl => [tl.barT(86)],
  async setup(R) { W = weave(await R.json('stars')); },
  draw(ctx, t, R) {
    const tl = R.tl, t0 = tl.barT(86), tEnd = tl.barT(93), tType = tl.word('v3-3', 0).start, tBack = tl.word('v3-4', 0).start + 0.04;
    let word = '', entered = false, lastKey = -1;
    for (const [dt, k] of KEYS) { if (t < tType + dt) break; lastKey = tType + dt; if (k === '\b') word = word.slice(0, -1); else if (k === '\n') entered = true; else word += k; }
    const nOut = entered ? Math.floor(Math.max(0, t - tBack) * 62) : 0, done = nOut >= TOTAL;
    const lines = []; let left = nOut; for (const l of LEAN) { lines.push(l.slice(0, Math.max(0, left))); left -= l.length; }
    const fade = smooth(tEnd - 1.15, tEnd - 0.3, t);
    const cam = camera(t, tl, t0, tType, tBack, tEnd);
    ctx.fillStyle = ROOM; ctx.fillRect(0, 0, 1920, 1080);
    R.stage.with(ctx, cam, () => {
      const on = (1 - fade) * ease.out(clamp((t - t0) / 0.2));
      // the panel is barely lighter than the room; what lights the dark is the writing
      // no window, no frame: the room is dark and the only light is the writing itself (a faint spill around it)
      const spill = ctx.createRadialGradient(X0 + 520, Y0 + 90, 40, X0 + 520, Y0 + 90, 900); spill.addColorStop(0, `rgba(160,190,225,${0.035 * on * (entered ? 1 : 0.4)})`); spill.addColorStop(1, 'rgba(160,190,225,0)');
      ctx.fillStyle = spill; ctx.fillRect(SX - SW / 2 - 400, SY - SH / 2 - 300, SW + 800, SH + 600);
      // "blinks slow, like something breathing": one slow breath per bar, in the cursor's glow and in the room
      const breath = 0.5 - 0.5 * Math.cos(2 * Math.PI * (t - t0) / tl.bar);
      desk(ctx, R, on * (entered ? 1 : 0.62 + 0.38 * breath));
      ctx.font = FONT; ctx.textBaseline = 'alphabetic'; ctx.textAlign = 'left';
      const glowText = (s, x, y, col, a) => {
        if (!s || a <= 0) return;
        ctx.save(); ctx.globalAlpha = a; ctx.fillStyle = col;
        ctx.shadowColor = 'rgba(170,200,235,0.5)'; ctx.shadowBlur = 7 * (ctx.__base ? ctx.__base.a : 1) * cam.z; ctx.fillText(s, x, y);
        ctx.shadowBlur = 0; ctx.fillText(s, x, y); ctx.restore();
      };
      glowText('> ' + word, X0, Y0, LIT, (1 - fade) * smooth(t0 + 0.05, t0 + 0.4, t));
      lines.forEach((s, l) => { const keep = done && l === 2 ? s.slice(0, HALF_IDX) : s; glowText(keep, X0, OUT_Y(l), LIT, 1 - fade); });
      if (done) {   // the last five characters stay, and cool to chalk
        ctx.save(); ctx.fillStyle = mixHex(LIT, CHALK, fade); ctx.shadowColor = `rgba(170,200,235,${0.5 * (1 - fade)})`; ctx.shadowBlur = 7 * (ctx.__base ? ctx.__base.a : 1) * cam.z * (1 - fade);
        ctx.fillText(LAST.slice(HALF_IDX), X0 + HALF_IDX * ADV, OUT_Y(2)); ctx.restore();
      }
      // the cursor: blinks on the beat when idle, solid while keys are coming
      let cx, cy;
      if (!entered) { cx = X0 + (2 + word.length) * ADV; cy = Y0; }
      else { const l = Math.min(2, lines.findIndex((s, k) => s.length < LEAN[k].length) < 0 ? 2 : lines.findIndex((s, k) => s.length < LEAN[k].length)); cx = X0 + lines[l].length * ADV; cy = OUT_Y(l); }
      const busy = (t - lastKey < 0.5) || (entered && !done && t > tBack);
      const lit = smooth(t0, t0 + 0.12, t), handW = lerp(14 / Z0, 13, smooth(t0, t0 + 0.35, t)), handH = lerp(72 / Z0, 31, smooth(t0, t0 + 0.35, t));
      const blinkOn = tl.beatPhase(t) < 0.5 ? 1 : (t < t0 + 0.6 ? 0.28 : 0);
      if ((busy || blinkOn > 0) && fade < 0.6) {
        ctx.save(); ctx.globalAlpha = (1 - fade / 0.6) * (busy ? 1 : blinkOn); ctx.fillStyle = mixHex('#B87333', LIT, lit);
        const br = busy || entered ? 1 : 1 + 2.2 * (0.5 - 0.5 * Math.cos(2 * Math.PI * (t - t0) / tl.bar));   // idle, it breathes
        ctx.shadowColor = `rgba(170,200,235,${0.5 * lit})`; ctx.shadowBlur = 7 * br * (ctx.__base ? ctx.__base.a : 1) * cam.z;
        ctx.fillRect(cx + 1 + (13 - handW) / 2, cy - 9.5 - handH / 2, handW, handH); ctx.restore();
      }
    });
  },
  post: () => ({ vignette: 0.4, grain: 0.06, grainMode: 'soft-light' }),
};

// Out of the light, on the desk in front of the screen: what the break collapsed into the cursor is lying
// here in the dark (the 1804 card, the 1947 log page, the 2016 record, the 2020 letter). Only the screen's
// cold light reaches them, from above; L is how much light there is (it breathes before the answer comes).
function desk(ctx, R, L) {
  if (L <= 0.01 || !W) return;
  const shapes = [[560, 760, 1100 * 0.72, 260 * 0.72, -0.07]];
  const sheet = (x, y, w, h, r, col, fn) => { shapes.push([x, y, w, h, r]); ctx.save(); ctx.translate(x, y); ctx.rotate(r); ctx.fillStyle = col; ctx.fillRect(-w / 2, -h / 2, w, h);
    ctx.beginPath(); ctx.rect(-w / 2, -h / 2, w, h); ctx.clip(); fn(w, h); ctx.restore(); };
  ctx.save();
  sheet(1500, 900, 560, 600, -0.05, '#F1F0EC', () => { ctx.save(); ctx.scale(0.5, 0.5); drawGrid(ctx, 0, 0, { header: false }); ctx.restore(); });
  ctx.save(); ctx.translate(560, 760); ctx.rotate(-0.07); ctx.scale(0.72, 0.72); drawCard(ctx, 0, 0, W, 2, { color: '#C9B48C' }); ctx.restore();
  sheet(1040, 860, 700, 480, 0.045, '#ECE7DC', (w, h) => { ledgerRules(ctx, -w / 2, -h / 2, w / 2, h / 2);
    if (R.ink?.has('log1545')) R.ink.draw(ctx, 'log1545', 9, [-320, -200, 520, 80], { alpha: 0.9 });
    drawMothRubbing(ctx, 210, -60, 0.6, 1, { rot: -0.18 }); drawTape(ctx, 214, -58, 220, 100, -0.1, 1, { alpha: 0.9 }); });
  sheet(760, 1060, 640, 420, 0.02, '#F6F4EE', () => { ctx.fillStyle = 'rgba(22,22,26,0.8)'; ctx.font = 'italic 22px "EB Garamond"';
    const seq = R.data.protein.seq; for (let r = 0; r < 4; r++) ctx.fillText(seq.slice(r * 26, r * 26 + 26).split('').join(' '), -280, -120 + r * 60); });
  // the dark over all of it: the light falls off from the writing above
  const cx = X0 + 560, cy = Y0 + 110, g = ctx.createRadialGradient(cx, cy, 200, cx, cy, 1150);
  // (the room's own black, so no edge shows where the desk begins)
  g.addColorStop(0, `rgba(5,6,7,${1 - 0.4 * L})`); g.addColorStop(0.45, `rgba(5,6,7,${1 - 0.16 * L})`); g.addColorStop(1, 'rgba(5,6,7,0.99)');
  ctx.beginPath();   // only over the papers themselves: the room around them stays untouched, so there is no edge
  for (const [x, y, w, h, r] of shapes) { const c = Math.cos(r), sn = Math.sin(r), P = [[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]].map(([u, v]) => [x + u * c - v * sn, y + u * sn + v * c]); ctx.moveTo(...P[0]); P.slice(1).forEach(q => ctx.lineTo(...q)); ctx.closePath(); }
  ctx.clip('nonzero');
  ctx.fillStyle = g; ctx.fillRect(-200, 300, 2400, 1200);
  ctx.restore();
}

function roundRect(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }

const Z0 = 72 / 31;   // the opening zoom: the 13 x 31 cursor reads as P10's 14 x 72 bar
function camera(t, tl, t0, tType, tBack, tEnd) {
  const d = [1.2 * noise1(t * 0.5, 161), 1.2 * noise1(t * 0.45, 162)];
  const cur0 = [X0 + 2 * ADV + 7.5, Y0 - 9.5];
  const block = [X0 + 560, OUT_Y(1) - 20];
  const K = [
    [t0, [cur0[0], cur0[1], Z0]], [t0 + 2.4, [SX - 60, SY - 70, 0.95]],
    [tEnd - 2.0, [block[0], block[1], 1.22]], [tEnd - 0.12, [HALF_AT[0], HALF_AT[1], 1.7]],
  ];
  for (let i = 1; i < K.length; i++) if (t <= K[i][0]) {
    const [ta, A] = K[i - 1], [tb, B] = K[i], u = i === 2 ? smooth(ta, tb, t) : ease.io(clamp((t - ta) / (tb - ta))), q = i === K.length - 1 ? u : i === 1 ? 1 - u : 0;
    return { x: lerp(A[0], B[0], u) + d[0] * (1 - q), y: lerp(A[1], B[1], u) + d[1] * (1 - q), z: Math.exp(lerp(Math.log(A[2]), Math.log(B[2]), u)), r: 0 };
  }
  return { x: HALF_AT[0], y: HALF_AT[1], z: 1.7, r: 0 };
}
