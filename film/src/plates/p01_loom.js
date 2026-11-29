// P1 loom — Lyon 1804. The line laces the card chain through its peg hole and
// becomes the weft. Each row of holes read is a row of cloth; the floats are stars.
import { clamp, lerp, ease, smooth, spline, noise1, mixHex } from '../core.js';
import { makePath, drawSignal } from '../line.js';
import { weave, drawCard, drawFabric, drawStitchStar, holeX, holeY, PEG, COLS, ROWS, PICKS, CARD_W, CARD_H, PX, PITCH_Y, starXY } from '../props/loom.js';
import { CARD0, P0_END_CAM, drawP0Tail } from './p00_open.js';
import { camLerp } from '../stage.js';

const CX = CARD0.x, CY = CARD0.y, FY = CY + 260, FX = CX;   // fabric: first pick at FY
const INK = '#4A3423', PAPER = '#E9DFC9', SILK = '#EADBB5', COP = '#B87333';
// 1804 palette only: rag paper, iron-gall brown; the finished cloth is a dark iron-gall silk
const INDIGO = { warp: '#5A4532', float: '#6A523B', deep: '#33261B' };
let LEAD, W, IN, STAR, FIG, EXT;

export default {
  id: 'loom',
  window: tl => [tl.barT(16), tl.barT(24)],
  cuts: tl => [tl.word('v1-3', 0).start, tl.word('v1-4', 0).start],
  async setup(R) {
    W = weave(await R.json('stars'));
    const [hx, hy] = PEG(CX, CY, -1);
    const x0 = FX - (COLS - 1) * PX / 2 - PX * 0.6;
    IN = makePath(spline([[hx + 40, hy], [hx + 50, hy + 70], [hx + 20, CY + CARD_H / 2 + 20], [x0 - 30, FY - 40], [x0, FY]], 18));
    STAR = Object.fromEntries(W.stars.map(s => [s.name, starXY(FX, FY, s, PX, PITCH_Y)]));
    const seq = [['Deneb', 'Sadr', 'Albireo'], ['Vega', 'Sheliak', 'Sulafat', 'Vega'], ['Tarazed', 'Altair', 'Alshain'], ['Vega', 'Altair']];
    FIG = seq.map(g => makePath(g.map(n => STAR[n]), 2));
    const a = STAR.Altair;
    EXT = makePath(spline([a, [a[0] + 120, a[1] + 10], [a[0] + 420, a[1] + 60], [a[0] + 900, a[1] + 60], [a[0] + 3200, a[1] + 60]], 24), 3);
    // the copper weft the shuttle just laid, left hanging off the cloth's edge: it runs on into the first star
    const xr = FX + (COLS + 1) * PX / 2, yb = FY + (PICKS - 1) * PITCH_Y, d = STAR.Deneb;
    LEAD = makePath(spline([[xr + 260, yb + 30], [xr + 40, yb], [xr - 120, yb - 3 * PITCH_Y], [d[0] + 60, d[1] + 40], d], 18), 2);
  },
  draw(ctx, t, R) {
    const tl = R.tl, tA = tl.word('v1-3', 0).start, tB = tl.word('v1-4', 0).start, t0 = tl.barT(16), tEnd = tl.barT(24);
    const read0 = tl.beatT(65), half = tl.beat / 2;
    const k = clamp((t - read0) / half, 0, PICKS);               // picks woven so far (continuous)
    if (t < tA) return overview(ctx, t, R, k, t0, read0, half);
    if (t < tB) return shuttle(ctx, t, R, tA, tB, Math.floor(clamp((tA - read0) / half, 0, PICKS)));
    return stars(ctx, t, R, tB, tEnd);
  },
  post: () => ({ vignette: 0.5, grain: 0.085 }),
};

function overview(ctx, t, R, k, t0, read0, half) {
  const u = ease.io(clamp((t - t0) / 1.9));
  const wide = { x: CX + 10 * Math.sin(t * 0.4), y: CY + 330, z: 0.98 + 0.03 * smooth(t0 + 2, t0 + 7, t), r: 0 };
  const cam = camLerp(P0_END_CAM, wide, u);
  R.stage.paper(ctx, cam, 'rag'); cast1804(ctx);
  R.stage.with(ctx, cam, () => {
    // the line, laced through the peg hole, running under the chain into the cloth
    drawP0Tail(ctx, t, R);
    drawSignal(ctx, IN, { to: ease.out(clamp((t - t0) / 0.35)), strength: 1, t, paper: PAPER, seed: 13, wob: 3 });   // grows out of the peg (P0 ends at the peg)
    const cardIdx = Math.min(Math.floor(k / ROWS), PICKS / ROWS - 1), row = k - cardIdx * ROWS;
    const loomIn = ease.out(clamp((t - t0) / 0.9));
    ctx.globalAlpha = loomIn; cords(ctx, k);
    drawFabric(ctx, FX, FY, W, { picks: k, paper: PAPER, ink: INK, silk: SILK, weft: COP, starReveal: 0.6, warp: INDIGO.warp, float: INDIGO.float });
    ctx.globalAlpha = 1;
    // the card under the reading bar, and the one flipping away above it
    drawCard(ctx, CX, CY, W, Math.min(cardIdx + 1, PICKS / ROWS - 1), { color: '#BFA982' });
    drawCard(ctx, CX, CY, W, cardIdx, { color: '#C9B48C' });
    const flipT = read0 + (cardIdx + 1) * ROWS * half - 0.16;   // the read card lifts away on the last eighth
    if (t > flipT && cardIdx < PICKS / ROWS - 1) {
      const f = ease.in(clamp((t - flipT) / 0.16));
      ctx.save(); ctx.translate(0, CY - CARD_H / 2); ctx.scale(1, 1 - f); ctx.translate(0, -(CY - CARD_H / 2));
      ctx.globalAlpha = 1 - 0.3 * f; drawCard(ctx, CX, CY, W, cardIdx, { color: mixHex('#C9B48C', '#8C7650', f * 0.4) }); ctx.restore();
    }
    ctx.globalAlpha = loomIn; readingBar(ctx, cardIdx, Math.min(row, ROWS - 1e-3), t); ctx.globalAlpha = 1;
  });
}

function readingBar(ctx, card, row, t) {
  const r = Math.floor(row), y = holeY(CY, r), x0 = holeX(CX, 0) - 26, x1 = holeX(CX, COLS - 1) + 26;
  ctx.save();
  ctx.fillStyle = 'rgba(255,248,226,0.35)'; ctx.fillRect(x0, y - 11, x1 - x0, 22);
  ctx.strokeStyle = INK; ctx.fillStyle = INK; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(x0, y - 15); ctx.lineTo(x1, y - 15); ctx.moveTo(x0, y - 21); ctx.lineTo(x1, y - 21); ctx.stroke(); ctx.lineWidth = 2;
  const fr = row - r;   // pins drop at the start of each eighth
  for (let c = 0; c < COLS; c++) {
    const x = holeX(CX, c), lift = W.lift[(card * ROWS + r) * COLS + c];
    const drop = lift ? lerp(0, 15, ease.out(clamp(fr * 6))) : lerp(0, 6, ease.out(clamp(fr * 6)));
    ctx.beginPath(); ctx.moveTo(x, y - 15); ctx.lineTo(x, y - 15 + drop); ctx.stroke();
    if (lift) { ctx.beginPath(); ctx.arc(x, y - 15 + drop, 3.2, 0, 7); ctx.fill(); }
  }
  ctx.restore();
}

function cords(ctx, k) {
  const r = Math.min(Math.floor(k), PICKS - 1), y0 = CY + CARD_H / 2 + 6, y1 = FY - 22;
  ctx.save(); ctx.lineWidth = 1;
  for (let c = 0; c < COLS; c++) {
    const x = holeX(CX, c), up = W.lift[r * COLS + c];
    ctx.strokeStyle = up ? mixHex(PAPER, INK, 0.85) : mixHex(PAPER, INK, 0.35);
    ctx.beginPath(); ctx.moveTo(x, y0); ctx.lineTo(x, up ? y1 - 6 : y1); ctx.stroke();
    if (up) { ctx.fillStyle = INK; ctx.fillRect(x - 1.5, y1 - 9, 3, 3); }
  }
  ctx.restore();
}

// "Click — the shuttle answers": the shed in close-up, the shuttle carries the line across
function shuttle(ctx, t, R, tA, tB, k0) {
  const fell = FY + k0 * PITCH_Y, tl = R.tl, ans = tl.word('v1-3', 3).start;
  const passes = [[tA + 0.02, ans - 0.12, 1], [ans - 0.05, tB - 0.12, -1]];
  const x0 = FX - (COLS - 1) * PX / 2, span = [x0 - 150, x0 + COLS * PX + 150];
  let picks = k0, sx = span[0];
  for (const [a, b, dir] of passes) { if (t > a) picks += clamp((t - a) / (b - a)); if (t >= a - 0.05 && t <= b + 0.05) { const u = ease.io(clamp((t - a) / (b - a))); sx = dir > 0 ? lerp(span[0], span[1], u) : lerp(span[1], span[0], u); } }
  const cam = { x: lerp(FX, sx, 0.55), y: fell + 50, z: 2.3, r: -0.03 };
  R.stage.paper(ctx, cam, 'rag'); cast1804(ctx);
  R.stage.with(ctx, cam, () => {
    drawFabric(ctx, FX, FY, W, { picks, paper: PAPER, ink: INK, silk: SILK, weft: COP, starReveal: 0.6, warp: INDIGO.warp, float: INDIGO.float, warpW: 1.4 });
    for (const [a, b, dir] of passes) {
      if (t < a - 0.05 || t > b + 0.05) continue;
      drawShuttle(ctx, sx, FY + Math.floor(picks - 1e-6) * PITCH_Y, dir);
    }
  });
}

function drawShuttle(ctx, x, y, dir) {
  ctx.save(); ctx.translate(x, y); ctx.scale(dir, 1);
  const L = 150, Hh = 19;
  const body = () => { ctx.beginPath(); ctx.moveTo(-L * 0.86, 0); ctx.bezierCurveTo(-L * 0.6, -Hh * 1.1, L * 0.6, -Hh * 1.1, L * 0.86, 0); ctx.bezierCurveTo(L * 0.6, Hh * 1.1, -L * 0.6, Hh * 1.1, -L * 0.86, 0); ctx.closePath(); };
  // steel tips
  ctx.fillStyle = '#8D8A84'; ctx.strokeStyle = INK; ctx.lineWidth = 1.2;
  for (const sx of [-1, 1]) { ctx.beginPath(); ctx.moveTo(sx * L * 0.82, -5); ctx.lineTo(sx * L * 1.04, 0); ctx.lineTo(sx * L * 0.82, 5); ctx.closePath(); ctx.fill(); ctx.stroke(); }
  // wood with its grain
  body(); ctx.fillStyle = '#B48A57'; ctx.fill();
  ctx.save(); body(); ctx.clip(); ctx.strokeStyle = 'rgba(90,60,30,0.45)'; ctx.lineWidth = 1;
  for (let i = -4; i <= 4; i++) { ctx.beginPath(); ctx.moveTo(-L, i * 4.2); ctx.bezierCurveTo(-L * 0.3, i * 4.2 + 3 * Math.sin(i), L * 0.3, i * 4.2 - 3, L, i * 4.2); ctx.stroke(); }
  ctx.restore();
  body(); ctx.strokeStyle = INK; ctx.lineWidth = 1.5; ctx.stroke();
  // the hollow, the pirn of copper thread in it, and the eye the thread leaves by
  ctx.fillStyle = '#5A3E22'; ctx.beginPath(); ctx.ellipse(0, 0, L * 0.47, Hh * 0.52, 0, 0, 7); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#C07B3E'; ctx.beginPath(); ctx.ellipse(0, 0, L * 0.38, Hh * 0.36, 0, 0, 7); ctx.fill();
  ctx.strokeStyle = 'rgba(120,70,30,0.8)'; ctx.lineWidth = 1;
  for (let i = -8; i <= 8; i++) { const xx = i * 6.4; ctx.beginPath(); ctx.moveTo(xx - 2.5, -Hh * 0.33); ctx.lineTo(xx + 2.5, Hh * 0.33); ctx.stroke(); }
  ctx.fillStyle = INK; ctx.beginPath(); ctx.arc(-L * 0.58, 0, 2.4, 0, 7); ctx.fill();
  ctx.restore();
}

// "Click — the silk comes out in stars": the finished cloth; the line joins the stars
function stars(ctx, t, R, tB, tEnd) {
  const tl = R.tl, bar23 = tl.barT(23);
  const mid = [FX + 40, FY + PICKS * PITCH_Y / 2];
  const wide = { x: mid[0], y: mid[1], z: 1.45 - 0.05 * clamp((t - tB) / 3), r: 0.045 - 0.012 * clamp((t - tB) / 3) };
  // after bar 23 the camera follows the line as it straightens and runs off toward 1947
  const f = ease.io(clamp((t - bar23) / (tEnd - bar23)));
  const a = STAR.Altair, endCam = { x: a[0] + 1650, y: a[1] + 60, z: 1.0, r: 0 };
  const cam = camLerp(wide, endCam, f);
  R.stage.paper(ctx, cam, 'rag'); cast1804(ctx);
  R.stage.with(ctx, cam, () => {
    ctx.globalAlpha = 1 - 0.25 * f;
    // the finished cloth: indigo silk, a night ground; the stars in cream satin
    const x0 = FX - (COLS - 1) * PX / 2 - PX, y0 = FY - PITCH_Y;
    ctx.fillStyle = INDIGO.deep; ctx.fillRect(x0, y0, (COLS + 1) * PX, (PICKS + 1) * PITCH_Y);
    drawFabric(ctx, FX, FY, W, { picks: PICKS, paper: PAPER, ink: INK, silk: '#E6D6AE', weft: '#3B2C20', weftW: 1.0, starReveal: 1, stitched: true, warp: '#3F3022', float: '#45352A', warpW: 0.8 });
    silkSheen(ctx, x0, y0, (COLS + 1) * PX, (PICKS + 1) * PITCH_Y, t);
    W.stars.forEach((st, i) => {
      const [x, y] = STAR[st.name], k = ease.back(clamp((t - tB - 0.05 * i) / 0.3));
      drawStitchStar(ctx, x, y, 6 + 6.5 * st.rad, { k, silk: '#E6D6AE', edge: '#A88B5A' });
    });
    ctx.globalAlpha = 1;
    // the shuttle's copper thread is in shot from the first frame, already reaching for Deneb
    drawSignal(ctx, LEAD, { strength: 1, t, paper: '#33261B', seed: 39, wMax: 4.4, color: '#C8823F', shadow: false });
    const marks = [tl.word('v1-4', 1).start, tl.word('v1-4', 3).start, tl.word('v1-4', 5).start, tl.word('v1-4', 6).start + 0.15];
    FIG.forEach((p, i) => {
      const u = ease.io(clamp((t - marks[i]) / (i === 3 ? 0.55 : 0.42)));
      if (u > 0) drawSignal(ctx, p, { to: u, strength: 1, t, paper: '#33261B', seed: 40 + i, wMax: 4.4, color: '#C8823F', shadow: false });
    });
    if (t > bar23 - 0.1) drawSignal(ctx, EXT, { to: ease.out(clamp((t - bar23 + 0.1) / 1.5)), strength: 1, t, paper: PAPER, seed: 47 });
  });
}

// the warm cast the paper took on by the end of P0 (same multiply, so the handoff is exact)
function cast1804(ctx) { ctx.save(); ctx.globalCompositeOperation = 'multiply'; ctx.fillStyle = 'rgba(214,190,150,0.35)'; ctx.fillRect(0, 0, 1920, 1080); ctx.restore(); }

// silk, not a dot grid: a fine twill running on the diagonal and a broad sheen that drifts as the light does
function silkSheen(ctx, x, y, w, h, t) {
  ctx.save(); ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
  ctx.strokeStyle = 'rgba(230,214,174,0.07)'; ctx.lineWidth = 1.1;
  ctx.beginPath(); for (let k = -h; k < w; k += 5) { ctx.moveTo(x + k, y + h); ctx.lineTo(x + k + h, y); } ctx.stroke();
  const p = 0.3 + 0.1 * Math.sin(t * 0.5), g = ctx.createLinearGradient(x, y, x + w, y + h);
  g.addColorStop(Math.max(0, p - 0.25), 'rgba(240,226,190,0)'); g.addColorStop(p, 'rgba(240,226,190,0.13)'); g.addColorStop(Math.min(1, p + 0.25), 'rgba(240,226,190,0)');
  ctx.fillStyle = g; ctx.fillRect(x, y, w, h);
  ctx.restore();
}
