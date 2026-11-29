// P5 post — the line runs along a ruler of years, one stretch per bar: 1947 → 1997 → 2016,
// then drops off the end and lands as the middle line of a blank game record.
import { clamp, lerp, ease, smooth, spline, noise1 } from '../core.js';
import { makePath, drawSignal, beatPulses, decay } from '../line.js';
import { drawGrid, HALF } from '../props/kifu.js';

export const KX = 3500, KY = 1300;
export const P5_END_CAM = { x: KX + 60, y: KY - 20, z: 0.92, r: 0 };
const RY = 300, X0 = 200, PXY = 40, yr = y => X0 + (y - 1947) * PXY;
// the frame P5 opens on: P4 draws this under its sliding sheet, so the cut between them is invisible
export const P5_START_CAM = { x: yr(1947) - 380, y: RY - 30, z: 1, r: 0 };
export let LINE, JOIN_S;

export default {
  id: 'post',
  window: tl => [tl.barT(46), tl.barT(50)],
  cuts: () => [],
  setup() {
    LINE = makePath(spline([[-3000, RY - 30], [-1500, RY - 30], [yr(2016), RY - 30], [yr(2016) + 190, RY - 18], [yr(2016) + 300, RY + 70], [yr(2016) + 250, 640], [2980, 960], [2950, KY - 90], [3030, KY - 6], [KX - HALF, KY], [KX + HALF, KY], [KX + HALF + 700, KY]], 26), 3);
    // where the fall meets the board's middle row (P6 draws the fall only up to here; the row is its own line)
    let best = 0; LINE.P.forEach((p, i) => { if (Math.hypot(p[0] - (KX - HALF), p[1] - KY) < Math.hypot(LINE.P[best][0] - (KX - HALF), LINE.P[best][1] - KY)) best = i; });
    JOIN_S = LINE.L[best];
  },
  draw(ctx, t, R) {
    const tl = R.tl, b = i => tl.barT(46 + i), end = tl.barT(50);
    const camX = t < b(3) ? keyX(t, b) : lerp(yr(2016) - 120, P5_END_CAM.x, ease.io(clamp((t - b(3) - 0.35) / (end - b(3) - 0.45))));
    const down = ease.io(clamp((t - b(3) - 0.35) / (end - b(3) - 0.45)));
    const settle = ease.io(clamp((t - b(0)) / 1.2));   // starts with the line at mid-height, then the ruler comes up under it
    const cam = { x: camX + 2 * noise1(t, 3) * settle, y: lerp(lerp(RY - 30, RY + 60, settle), P5_END_CAM.y, down), z: lerp(lerp(1.0, 1.5, settle), P5_END_CAM.z, down), r: lerp(-0.025 * settle, 0, down) };
    R.stage.paper(ctx, cam, 'print');
    R.stage.with(ctx, cam, () => {
      // the ruler comes up under the line on the downbeat (the silence before it stays empty)
      const rise = 640 * (1 - ease.out(clamp((t - b(0)) / 0.5)));
      ctx.save(); ctx.translate(0, rise); ruler(ctx); ctx.restore();
      drawGrid(ctx, KX, KY, { skipRow: 9, header: true });
      // pen: rides with the camera along the ruler, then falls into row 10 of the sheet
      // the head keeps the camera's pace along the ruler and, once past 2016, keeps going without a stop:
      // round the end of the ruler and down into the board, arriving as the bar ends
      const OFF = 3000, sTurn = yr(2016) + OFF;
      let tR = b(3); for (let tt = b(0); tt < b(3); tt += 0.02) if (keyX(tt, b) + 1100 >= yr(2016)) { tR = tt; break; }
      const sHead = t < tR ? keyX(t, b) + 1100 + OFF : sTurn + (LINE.total - sTurn) * ease.io(clamp((t - tR) / (end - 0.2 - tR)));
      const to = clamp(sHead / LINE.total);
      drawSignal(ctx, LINE, { to, strength: s => decay(Math.max(0, s - (yr(2016) + OFF + 20)) * 0.5, 2600), t, seed: 81, paper: '#F1F0EC',
        pulses: beatPulses(tl, t, b(0), { amp: 16, speed: 1250, spread: 0.01, s0: OFF - 1000 }).filter(q => q.s < yr(2016) + OFF) });
    });
  },
  post: () => ({ vignette: 0.48, grain: 0.08 }),
};

// one stretch per bar, a short hold on each marked year
function keyX(t, b) {
  const K = [[b(0), yr(1947) - 380], [b(1), yr(1947) + 280], [b(2), yr(1997) - 120], [b(3), yr(2016) - 120]];
  for (let i = 1; i < K.length; i++) if (t <= K[i][0]) { const u = (t - K[i - 1][0]) / (K[i][0] - K[i - 1][0]); return lerp(K[i - 1][1], K[i][1], ease.io(u)); }
  return K[K.length - 1][1];
}

// 1948 Shannon's paper (the first "bit" in print) · 1950 Turing, "Computing Machinery and Intelligence", in Mind ·
// 1956 the Dartmouth workshop · 1969 ARPANET's first message, "LO" · 1986 Rumelhart, Hinton & Williams · 2012 AlexNet
const MILESTONES = { 1948: ['SHANNON · BIT', 'right'], 1950: ['TURING · MIND', 'left'], 1956: ['DARTMOUTH · AI', 'center'], 1969: ['ARPANET · "LO"', 'center'], 1986: ['BACKPROP', 'center'], 2012: ['ALEXNET', 'center'] };

export function ruler(ctx) {
  const x0 = yr(1938), x1 = yr(2022);   // the body runs past 1940/2020 so no labelled tick sits under a brass cap
  ctx.save();
  ctx.fillStyle = '#E2D3AF'; ctx.strokeStyle = '#8E7B55'; ctx.lineWidth = 1.5;
  ctx.shadowColor = 'rgba(60,50,30,0.25)'; ctx.shadowBlur = 10; ctx.shadowOffsetY = 5;
  ctx.fillRect(x0, RY, x1 - x0, 160); ctx.shadowColor = 'transparent'; ctx.strokeRect(x0, RY, x1 - x0, 160);
  // brass end caps and a bevel along the reading edge
  for (const xc of [x0, x1 - 46]) { ctx.fillStyle = '#B08D57'; ctx.fillRect(xc, RY, 46, 160); ctx.strokeStyle = '#6E5530'; ctx.strokeRect(xc, RY, 46, 160); ctx.fillStyle = '#6E5530'; ctx.beginPath(); ctx.arc(xc + 23, RY + 80, 5, 0, 7); ctx.fill(); }
  ctx.fillStyle = 'rgba(255,250,235,0.35)'; ctx.fillRect(x0 + 46, RY + 2, x1 - x0 - 92, 5);
  ctx.strokeStyle = '#3B3324'; ctx.fillStyle = '#3B3324'; ctx.textAlign = 'center';
  for (let y = 1940; y <= 2020; y++) {
    const x = yr(y), big = y % 10 === 0, mid = y % 5 === 0, mark = y === 1947 || y === 1997 || y === 2016;
    ctx.lineWidth = big || mark ? 1.6 : 1; ctx.beginPath(); ctx.moveTo(x, RY); ctx.lineTo(x, RY + (big ? 42 : mid ? 30 : 18)); ctx.stroke();
    if (big) { ctx.font = '22px "Courier Prime"'; ctx.fillText(String(y), x, RY + 72); }
    if (mark) { ctx.font = '700 24px "Courier Prime"'; ctx.fillText(String(y), x, RY + 104); ctx.beginPath(); ctx.arc(x, RY + 52, 3.5, 0, 7); ctx.fill();
      const eng = { 1947: 'MARK II · HARVARD', 1997: 'DEEP BLUE · GAME 6', 2016: 'SEOUL · GAME 2' }[y];
      if (eng) { ctx.font = '15px "Courier Prime"'; ctx.globalAlpha = 0.7; ctx.fillText(eng, x, RY + 140); ctx.globalAlpha = 1; } }
    // the years in between, engraved smaller: what else was handed down this stretch of the line
    const m = MILESTONES[y];
    if (m) {
      ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(x, RY); ctx.lineTo(x, RY + 34); ctx.stroke();
      ctx.beginPath(); ctx.arc(x, RY + 52, 2.2, 0, 7); ctx.fill();
      ctx.save(); ctx.font = '13px "Courier Prime"'; ctx.globalAlpha = 0.62; ctx.textAlign = m[1];
      ctx.fillText(m[0], x + (m[1] === 'right' ? 6 : m[1] === 'left' ? -6 : 0), RY + 122); ctx.restore();
    }
  }
  ctx.restore();
}
