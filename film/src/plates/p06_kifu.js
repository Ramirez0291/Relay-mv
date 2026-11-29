// P6 kifu — Seoul, 10 March 2016, game 2. Moves 1–36 written fast by hand (handwriting
// slot, placeholder numerals for now); an empty chair pushed out of the lamp's circle;
// 37 lands in print on the fifth line; the grid cracks and resets; 38 in a hand again.
// The grid then folds down into the one copper line.
import { clamp, lerp, ease, smooth, noise1, mixHex } from '../core.js';
import { makePath, drawSignal } from '../line.js';
import { drawGrid, drawPrintedStone, ix, iy, HALF, SP, CHAIR, N } from '../props/kifu.js';
import { KX, KY, P5_END_CAM, LINE as P5LINE, JOIN_S } from './p05_post.js';
import { strokePartial } from '../schem.js';

const PAPER = '#F1F0EC', INK = '#161616', HAND = '#2A2A30';
// the player's seat, right of the board, in a pool of slightly lighter paper (nothing glows)
const CH0 = [KX + HALF + 110, KY + 410], LAMP = [KX + HALF + 200, KY + 260], POOL = [270, 210];
let ROW, COLP, MOVES;

export default {
  id: 'kifu',
  window: tl => [tl.barT(50), tl.barT(58)],
  cuts: () => [],
  async setup(R) {
    MOVES = R.data.kifu.moves ?? R.data.kifu;
    ROW = makePath([[KX - HALF - 700, KY], [KX + HALF + 700, KY]]);
    COLP = makePath([[ix(KX, 14), KY - HALF], [ix(KX, 14), KY + HALF]]);
  },
  draw(ctx, t, R) {
    const tl = R.tl, t0 = tl.barT(50), tEnd = tl.barT(58);
    const w = (id, i) => tl.word(id, i).start;
    const tPush = w('v2-1', 2), tOut = w('v2-2', 1), tSeoul = w('v2-3', 0), t37 = w('v2-3', 4);
    const tFell = w('v2-4', 0), tWrong = w('v2-4', 3), tRight = w('v2-4', 7), t38 = tl.barT(57), tFold = t38 + tl.beat * 2.0;   // 38 stays down a full beat before the fold
    const p37 = [ix(KX, 14), iy(KY, 9)], p38 = [ix(KX, 14), iy(KY, 8)];
    const fold = clamp((t - tFold) / (tEnd - tFold - 0.05));
    const cam = camera(t, tl, t0, tSeoul, t37, tFold, tEnd, p37);
    R.stage.paper(ctx, cam, 'print');
    R.stage.with(ctx, cam, () => {
      // the lamp's circle: the room around it is a little dimmer (nothing glows)
      const lampA = (1 - fold) * smooth(t0 - 0.1, t0 + 0.6, t);
      if (lampA > 0) {
        // an elliptical pool: lighter paper inside, the room a little dimmer outside
        ctx.save(); ctx.translate(LAMP[0], LAMP[1]); ctx.scale(1, POOL[1] / POOL[0]);
        const g = ctx.createRadialGradient(0, 0, POOL[0] * 0.95, 0, 0, POOL[0] * 1.3);
        g.addColorStop(0, 'rgba(40,36,30,0)'); g.addColorStop(1, `rgba(40,36,30,${0.17 * lampA})`);
        ctx.fillStyle = g; ctx.fillRect(-6000, -8000, 12000, 16000);
        const h = ctx.createRadialGradient(0, 0, 0, 0, 0, POOL[0] * 1.05);
        h.addColorStop(0, `rgba(255,252,242,${0.3 * lampA})`); h.addColorStop(0.84, `rgba(255,252,242,${0.27 * lampA})`); h.addColorStop(1, 'rgba(255,252,242,0)');
        ctx.fillStyle = h; ctx.beginPath(); ctx.arc(0, 0, POOL[0] * 1.05, 0, 7); ctx.fill();
        ctx.restore();
      }
      // the grid: cracks on "wrong", resets on "right", then folds into the middle row
      const crack = smooth(tWrong, tWrong + 0.22, t) * (1 - smooth(tRight - 0.05, tRight + 0.12, t));
      ctx.save();
      drawGrid(ctx, KX, KY, { skipRow: 9, crack, paper: PAPER, ink: INK, header: true, collapse: fold });
      const fall0 = 1 - smooth(t0, t0 + tl.bar, t);
      if (fall0 > 0) drawSignal(ctx, P5LINE, { to: JOIN_S / P5LINE.total, strength: s => 0.95 * fall0, fadeMin: 0, t, seed: 81, paper: PAPER });
      drawSignal(ctx, ROW, { strength: lerp(0.62, 1, fold), t, seed: 92, paper: PAPER });
      ctx.globalAlpha = 1 - clamp((fold - 0.1) * 2.6);
      // moves 1–36 by hand, fast
      const span = [t0 + 0.15, tSeoul - 0.25];
      MOVES.slice(0, 36).forEach((m, i) => {
        const ta = lerp(span[0], span[1], i / 36);
        if (t < ta) return;
        handNumber(ctx, ix(KX, m[1]), iy(KY, m[2]), i + 1, m[0], clamp((t - ta) / 0.12));
      });
      if (t >= t38) handNumber(ctx, p38[0], p38[1], 38, 'W', clamp((t - t38) / 0.3));
      // the fifth line, traced alone
      const fifth = ease.io(clamp((t - tFell) / 0.55));
      if (fifth > 0) drawSignal(ctx, COLP, { to: fifth, strength: 0.75, t, seed: 91, paper: PAPER, wMax: 3, fadeMin: 0.35 });
      ctx.restore();
      // the chair: pushed back, then out of the light, then gone
      ctx.save(); ctx.globalAlpha = (1 - clamp(fold * 1.6)) * smooth(t0, t0 + 0.4, t); chair(ctx, t, tPush, tOut); ctx.restore();
      // the copper middle row; when everything folds into it, it is all that is left
      if (t >= t37) { ctx.save(); ctx.globalAlpha = 1 - clamp((fold - 0.1) * 2.6); drawPrintedStone(ctx, p37[0], p37[1], 37, { k: ease.back(clamp((t - t37) / 0.16)) }); ctx.restore(); }
      if (fold > 0.3) drawSignal(ctx, ROW, { strength: 1, t, seed: 92, paper: PAPER });   // at the end the row is all there is: back on top, full
    });
  },
  post: () => ({ vignette: 0.46, grain: 0.08 }),
};

// placeholder hand numerals (handwriting slot "kifu_moves": a real pen on a printed sheet replaces these)
function handNumber(ctx, x, y, n, col, u) {
  if (u <= 0) return;
  ctx.save(); ctx.translate(x, y); ctx.rotate(0.04 * noise1(n * 1.7, 9)); ctx.globalAlpha *= u;
  if (col === 'B') { ctx.fillStyle = mixHex(PAPER, HAND, 0.9); ctx.beginPath(); ctx.arc(0, 0, 17, 0, 7); ctx.fill(); ctx.fillStyle = PAPER; }
  else { ctx.strokeStyle = HAND; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.arc(0, 0, 17, 0, 7); ctx.fillStyle = PAPER; ctx.fill(); ctx.stroke(); ctx.fillStyle = HAND; }
  ctx.font = `italic ${n > 9 ? 21 : 24}px "EB Garamond"`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(String(n), 0, 1.5 + (1 - u) * 4);
  ctx.restore();
}

function chair(ctx, t, tPush, tOut) {
  // pushed back on "pushed": scrapes half out of the pool and tips; on "walked out" it is shoved clear of it
  // and stays there, empty, in the dim part of the room
  const push = ease.out(clamp((t - tPush) / 0.6)), out = ease.io(clamp((t - tOut) / 1.0));
  const kick = Math.exp(-Math.max(0, t - tPush - 0.6) * 9) * (t > tPush + 0.6 ? 1 : 0);
  const x = CH0[0] + 200 * push + 230 * out, y = CH0[1] + 16 * push + 6 * out;
  const rot = -0.1 * push * (1 - 0.6 * out) + 0.03 * Math.sin((t - tPush) * 40) * kick;
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.scale(1.9, 1.9);
  ctx.strokeStyle = INK; ctx.lineWidth = 3.2 / 1.9; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  strokePartial(ctx, [CHAIR], 1);
  ctx.restore();
  // scrape marks from the two back legs
  if (push > 0) {
    ctx.save(); ctx.strokeStyle = 'rgba(22,22,22,0.28)'; ctx.lineWidth = 1.3;
    for (const lx of [4, 176]) { ctx.beginPath(); ctx.moveTo(CH0[0] + lx, CH0[1] + 4); ctx.lineTo(x + lx, y + 4); ctx.stroke(); }
    ctx.restore();
  }
}

function camera(t, tl, t0, tSeoul, t37, tFold, tEnd, p37) {
  const drift = a => [a * noise1(t * 0.6, 111), a * noise1(t * 0.5, 112)];
  const d = drift(1.5);
  if (t < tSeoul) { const u = smooth(t0, tSeoul, t), f = 60 * smooth(t0 + 0.3, t0 + 2.2, t) * (1 - smooth(tSeoul - 1.4, tSeoul, t)); return { x: P5_END_CAM.x + 40 * u + f + d[0], y: P5_END_CAM.y + 30 * u + d[1], z: P5_END_CAM.z + 0.05 * u, r: 0 }; }
  if (t < tFold) {
    const u = ease.io(clamp((t - tSeoul) / (t37 - tSeoul + 0.2)));
    const v = smooth(tFold - 0.2, tFold + 0.4, t);
    return { x: lerp(P5_END_CAM.x + 40, p37[0] - 60, u) + lerp(0, -120, v) + d[0], y: lerp(P5_END_CAM.y + 30, p37[1] + 40, u) + lerp(0, 60, v) + d[1], z: lerp(0.97, 1.55, u) * lerp(1, 0.75, v), r: 0 };
  }
  const u = ease.io(clamp((t - tFold) / (tEnd - tFold)));
  return { x: lerp(p37[0] - 180, KX, u), y: lerp(p37[1] + 100, KY, u), z: lerp(1.16, 1.0, u), r: 0 };
}
