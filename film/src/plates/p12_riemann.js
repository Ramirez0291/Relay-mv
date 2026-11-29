// P12 riemann — 1859 → 2026 on a dusty blackboard. The critical line grows from the `1 / 2`.
// Riemann's own sentence, with "vorläufig bei Seite gelassen" struck through by the line.
// The zeros land one per beat at their true heights. In the drum silence the walls of the
// strip close on the line: 0 and 1 → 1/8 and 7/8 (30 Sep, Lean-checked) → 1/2 (20 Nov).
// Last, the board turns a quarter so the line lies flat: the first ruled line of a letter.
import { clamp, lerp, ease, smooth, rng, noise1 } from '../core.js';
import { makePath, drawSignal } from '../line.js';
import { makeBoard, chalkLine, chalkText, dense, CHALK, SLATE } from '../props/chalk.js';

const RE0 = 820, UNIT = 600, AXY = 860, IMS = 12.4, xRe = r => RE0 + r * UNIT, yIm = v => AXY - v * IMS;
const HALF = [xRe(0.5), 900];
const QUOTE = ['Hiervon wäre allerdings ein strenger Beweis zu wünschen;', 'ich habe indess die Aufsuchung desselben nach einigen', 'flüchtigen vergeblichen Versuchen', 'vorläufig bei Seite gelassen, …'];
const STRIP = { x: 70, y: 140, w: 640, h: 330 };
let BOARD, ZEROS, STRIKE;
const BX = -900, BY = -500, BW = 3400, BH = 2000;

export default {
  id: 'riemann',
  window: tl => [tl.barT(93), tl.beatBefore(tl.word('br-1', 0).start - 1e-3)],
  cuts: tl => [],
  async setup(R) {
    BOARD = makeBoard(1700, 1000, 11);
    ZEROS = R.data.zeta.zeros ?? R.data.zeta;
  },
  draw(ctx, t, R) {
    const tl = R.tl, t0 = tl.barT(93), w = (id, i) => tl.word(id, i).start;
    const tEnd = this.win[1], sil = tl.sil[2];
    const tQ = w('v3-5', 3), tWait = w('v3-6', 0), tStrike = w('v3-6', 3), tZ = w('v3-7', 1), tBegin = w('v3-8', 0);
    const zb = Math.ceil(tl.beatAt(tZ)), zt = i => tl.beatT(zb) + i * tl.beat / 2;
    const cam = camera(t, tl, t0, tWait, tStrike, tZ, tEnd);
    // slate
    ctx.fillStyle = SLATE; ctx.fillRect(0, 0, 1920, 1080);
    const flat = smooth(tEnd - 1.15, tEnd - 0.5, t);   // before the turn, everything but the line is wiped away
    R.stage.with(ctx, cam, () => {
      ctx.drawImage(BOARD, BX, BY, BW, BH);
      ctx.save(); ctx.globalAlpha = 1 - flat;
      // axes
      chalkLine(ctx, dense([700, AXY], [1560, AXY]), smooth(t0 + 0.1, t0 + 0.9, t), { width: 3, seed: 1, alpha: 0.7 });
      chalkLine(ctx, dense([RE0, 900], [RE0, 70]), smooth(t0 + 0.5, t0 + 1.5, t), { width: 3, seed: 2, alpha: 0.7 });
      chalkText(ctx, '1 / 2', HALF[0], HALF[1] + 12, { font: '26px "JetBrains Mono", MathFallback', align: 'center', baseline: 'middle' });
      const stepK = smooth(tBegin - 0.05, tBegin + 0.25, t);
      chalkText(ctx, '0', RE0, 904, { font: '28px "Courier Prime"', align: 'center', baseline: 'middle', alpha: smooth(t0 + 0.8, t0 + 1.4, t) * (1 - 0.75 * stepK) });
      chalkText(ctx, '1', xRe(1), 904, { font: '28px "Courier Prime"', align: 'center', baseline: 'middle', alpha: smooth(t0 + 0.9, t0 + 1.5, t) * (1 - 0.75 * stepK) });
      ctx.restore();
      // the critical line, drawn up out of the 1 / 2 by a hand; when the walls arrive it is gone over again, harder
      const merged = smooth(sil.end - 0.85, sil.end - 0.6, t);
      chalkLine(ctx, dense([HALF[0], AXY + 4], [HALF[0], 70], 120), ease.io(clamp((t - t0 - 0.2) / 1.3)), { width: 5 + 3 * merged, seed: 3 });
      // the walls of the strip
      const wallsIn = smooth(tZ - 1.2, tZ - 0.4, t), step1 = ease.out(clamp((t - tBegin) / 0.18));
      const close = ease.io(clamp((t - sil.start - 0.2) / (sil.end - sil.start - 1.0)));
      const off = lerp(lerp(0.5, 0.375, step1), 0, close);     // half-width of the strip, in units of Re
      for (const side of [-1, 1]) {
        const x = xRe(0.5 + side * off);
        // dashed while they are walls; as they meet the line they go solid and fade into it (no dotted 1/2)
        const solid = smooth(0.7, 0.9, close);
        ctx.save(); ctx.setLineDash(solid > 0.5 ? [] : [18, 12]); ctx.globalAlpha = wallsIn * 0.9 * (1 - merged) * (1 - 0.85 * solid); ctx.strokeStyle = CHALK; ctx.lineWidth = 4.5;
        ctx.beginPath(); ctx.moveTo(x, AXY); ctx.lineTo(x, 70); ctx.stroke(); ctx.restore();
      }
      if (step1 > 0) for (const v of [0.125, 0.875]) chalkLine(ctx, dense([xRe(v), AXY - 14], [xRe(v), AXY + 14], 8), step1, { width: 3, seed: 40 + v * 8, alpha: 0.8 * (1 - flat) });
      ctx.save(); ctx.globalAlpha = 1 - flat;
      // chalk, by hand: the wall values under the walls, the dates in the corner
      if (step1 > 0 && close < 0.9) for (const [v, txt] of [[0.125, '1/8'], [0.875, '7/8']]) chalkText(ctx, txt, xRe(0.5 + (v - 0.5) * (off / 0.375)), 944, { font: 'italic 30px "EB Garamond"', align: 'center', baseline: 'middle', alpha: step1 * (1 - smooth(0.6, 0.9, close)) });
      // the date belongs to where the walls are: 09-30 while they stand at 1/8 and 7/8, 11-20 the moment they meet
      if (step1 > 0) chalkText(ctx, '2026-09-30', 1925, 905, { font: 'italic 30px "EB Garamond"', align: 'right', alpha: step1 * (1 - smooth(0.8, 0.88, close)) });
      if (close > 0.88) chalkText(ctx, '2026-11-20', 1925, 905, { font: 'italic 32px "EB Garamond"', align: 'right', alpha: smooth(0.9, 0.97, close) });
      ctx.restore();
      // zeros, one per beat, at their true heights
      const labelsOut = smooth(0.42, 0.62, close);   // the numbers stay until the walls come up to them
      ZEROS.slice(0, 9).forEach((g, i) => {
        const ta = zt(i); if (t < ta - 0.12) return;
        const u = ease.out(clamp((t - (ta - 0.12)) / 0.12)), y = yIm(g) - 26 * (1 - u);   // set down on the line, not dropped from the top
        ctx.save(); ctx.strokeStyle = CHALK; ctx.lineWidth = 3; ctx.globalAlpha = 0.9 * (1 - flat) * u;
        ctx.beginPath(); ctx.arc(HALF[0], y, 9, 0, 7); ctx.stroke(); ctx.restore();
        const right = i % 2 === 0;
        if (u >= 1) chalkText(ctx, g.toFixed(6), HALF[0] + (right ? 22 : -22), y + 7, { font: '20px "Courier Prime"', align: right ? 'left' : 'right', alpha: smooth(ta, ta + 0.25, t) * 0.85 * (1 - labelsOut) });
      });
      ctx.save(); ctx.globalAlpha = 1 - flat; strip(ctx, t, tQ, tStrike, tZ); ctx.restore();
    });
  },
  post: () => ({ vignette: 0.55, grain: 0.07, grainMode: 'soft-light' }),
};

function strip(ctx, t, tQ, tStrike, tZ) {
  const a = ease.out(clamp((t - tQ + 0.2) / 0.5)), gone = ease.in(clamp((t - (tZ - 0.9)) / 0.6)); if (a <= 0 || gone >= 1) return;
  ctx.save(); ctx.translate(lerp(-700, 0, a) - 1000 * gone, 0); ctx.rotate(-0.012);
  ctx.shadowColor = 'rgba(0,0,0,0.5)'; ctx.shadowBlur = 16; ctx.shadowOffsetY = 6;
  ctx.fillStyle = '#E9DFC9'; ctx.fillRect(STRIP.x, STRIP.y, STRIP.w, STRIP.h); ctx.shadowColor = 'transparent';
  ctx.fillStyle = '#B9A98A'; ctx.beginPath(); ctx.arc(STRIP.x + STRIP.w / 2, STRIP.y + 18, 6, 0, 7); ctx.fill();
  ctx.fillStyle = '#4A3423'; ctx.font = '25px "EB Garamond"'; ctx.textAlign = 'left';
  QUOTE.forEach((l, i) => ctx.fillText(l, STRIP.x + 30, STRIP.y + 80 + i * 44));
  ctx.font = 'italic 19px "EB Garamond"'; ctx.fillText('B. Riemann, Monatsberichte, Berlin, November 1859', STRIP.x + 30, STRIP.y + 300);
  // the line strikes "vorläufig bei Seite gelassen"
  ctx.font = '25px "EB Garamond"';
  const wPh = ctx.measureText('vorläufig bei Seite gelassen').width, y = STRIP.y + 80 + 3 * 44 - 8;
  if (!STRIKE || STRIKE.w !== wPh) STRIKE = { w: wPh, p: makePath([[STRIP.x + 22, y + 2], [STRIP.x + 30 + wPh * 0.5, y - 1], [STRIP.x + 38 + wPh, y + 1]], 2) };
  const u = ease.io(clamp((t - tStrike) / 0.55));
  if (u > 0) drawSignal(ctx, STRIKE.p, { to: u, strength: 1, t, seed: 171, paper: '#E9DFC9', wMax: 3.4 });
  ctx.restore();
}

function camera(t, tl, t0, tWait, tStrike, tZ, tEnd) {
  const d = [1.5 * noise1(t * 0.5, 171), 1.5 * noise1(t * 0.4, 172)];
  const K = [
    [t0, [HALF[0], HALF[1] + 12, 1.7, 0]], [t0 + 1.7, [1000, 520, 0.92, 0]], [tWait - 0.2, [900, 470, 0.98, 0]],
    [tWait + 0.8, [STRIP.x + 340, STRIP.y + 200, 1.55, -0.01]], [tStrike + 0.9, [STRIP.x + 300, STRIP.y + 230, 1.62, -0.01]],
    [tZ - 0.2, [HALF[0] - 40, 520, 1.0, 0]], [tl.sil[2].start, [HALF[0], 470, 1.08, 0]], [tEnd - 0.75, [HALF[0], 470, 1.12, 0]],
    // a quarter turn: the closed line lies flat, the first ruled line of the next page
    [tEnd, [HALF[0], 470, 2.2, -Math.PI / 2]],
  ];
  for (let i = 1; i < K.length; i++) if (t <= K[i][0]) {
    const [ta, A] = K[i - 1], [tb, B] = K[i], u = ease.io(clamp((t - ta) / (tb - ta)));
    const dd = i === 1 ? u : 1;
    return { x: lerp(A[0], B[0], u) + d[0] * dd, y: lerp(A[1], B[1], u) + d[1] * dd, z: Math.exp(lerp(Math.log(A[2]), Math.log(B[2]), u)), r: lerp(A[3], B[3], u) };
  }
  const L = K[K.length - 1][1]; return { x: L[0], y: L[1], z: L[2], r: L[3] };
}
