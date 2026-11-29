// 2016: a printed 19×19 game record sheet. Grid, coordinates, header.
import { clamp, lerp, mixHex } from '../core.js';

export const N = 19, SP = 46, HALF = (N - 1) * SP / 2;
export const COLS_LETTERS = 'ABCDEFGHJKLMNOPQRST';
// kifu.json stores moves as [colour, col 0–18 from the left, row 0–18 from the top]
export const ix = (KX, c) => KX - HALF + c * SP;
export const iy = (KY, r) => KY - HALF + r * SP;
export const coord = (c, r) => COLS_LETTERS[c] + (N - r);

export function drawGrid(ctx, KX, KY, o = {}) {
  const ink = o.ink ?? '#161616', paper = o.paper ?? '#F1F0EC', crack = o.crack ?? 0, seed = o.seed ?? 1;
  const col = o.collapse ?? 0, cRow = o.crackAt?.[1] ?? 9, cCol = o.crackAt?.[0] ?? 14;
  // collapse: each line folds into the middle row, the farthest last
  const ck = k => { const u = clamp(col * 1.7 - Math.abs(k - 9) / 9 * 0.7); return u * u * (3 - 2 * u); };
  ctx.save();
  const furn = 1 - clamp(col * 2.2);   // border, header, coordinates go first
  // sheet border and header, as on a printed record form
  const g0 = ctx.globalAlpha; ctx.globalAlpha = g0 * furn;
  ctx.strokeStyle = mixHex(paper, ink, 0.55); ctx.lineWidth = 1.4;
  ctx.strokeRect(KX - HALF - 70, KY - HALF - 110, 2 * HALF + 140, 2 * HALF + 190);
  ctx.fillStyle = mixHex(paper, ink, 0.7); ctx.font = '17px "Courier Prime"'; ctx.textAlign = 'left';
  if (o.header !== false) {
    ctx.fillText('GAME 2 · ALPHAGO (B) – LEE SEDOL (W)', KX - HALF - 50, KY - HALF - 74);
    ctx.textAlign = 'right'; ctx.fillText('SEOUL · 2016-03-10', KX + HALF + 50, KY - HALF - 74);
  }
  // coordinates
  ctx.font = '15px "Courier Prime"'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  for (let i = 0; i < N; i++) {
    ctx.fillText(COLS_LETTERS[i], ix(KX, i), KY - HALF - 32); ctx.fillText(COLS_LETTERS[i], ix(KX, i), KY + HALF + 32);
    ctx.fillText(String(N - i), KX - HALF - 34, iy(KY, i)); ctx.fillText(String(N - i), KX + HALF + 34, iy(KY, i));
  }
  ctx.globalAlpha = g0;
  // lines: near the fifth-line move they can crack into shifted pieces; on collapse they fold to the middle
  ctx.strokeStyle = mixHex(paper, ink, o.lineMix ?? 0.78); ctx.lineWidth = 1.3;
  const segs = (a0, a1, k, w) => {
    const c = crack * w; if (c <= 0.01) return [[a0, a1, 0, 0]];
    const out = [], n = 3 + (k % 3); let a = a0;
    for (let i = 0; i < n; i++) { const b = i === n - 1 ? a1 : lerp(a0, a1, (i + 1) / n + 0.04 * Math.sin(k * 7 + i * 3)); out.push([a, b, c * 17 * Math.sin(k * 13.1 + i * 5.7 + seed), c * 0.06 * Math.sin(k * 3.3 + i)]); a = b + c * 12; }
    return out;
  };
  for (let k = 0; k < N; k++) {
    const wr = Math.exp(-(((k - cRow) / 3.2) ** 2)), wc = Math.exp(-(((k - cCol) / 3.2) ** 2)), f = ck(k);
    // the horizontals slide into the middle row and fade as they arrive (nothing but the copper row is left)
    if (o.skipRow !== k) { ctx.save(); ctx.globalAlpha *= 1 - 0.9 * f;
      for (const [a, b, off, rot] of segs(KX - HALF, KX + HALF, k, wr)) { const y = lerp(iy(KY, k) + off, KY, f); ctx.beginPath(); ctx.moveTo(a, y - rot * 40); ctx.lineTo(b, y + rot * 40); ctx.stroke(); }
      ctx.restore(); }
    if (o.skipCol === k) continue;
    // the verticals shorten together toward the middle row and fade as they go (no hourglass)
    const v = col > 0 ? clamp(col * 1.5) : 0, h = HALF * (1 - v * v * (3 - 2 * v));
    ctx.save(); ctx.globalAlpha *= 1 - 0.85 * v;
    for (const [a, b, off, rot] of segs(KY - HALF, KY + HALF, k + 40, wc)) { const x = ix(KX, k) + off; ctx.beginPath(); ctx.moveTo(x - rot * 40, lerp(a, KY, 1 - h / HALF)); ctx.lineTo(x + rot * 40, lerp(b, KY, 1 - h / HALF)); ctx.stroke(); }
    ctx.restore();
  }
  // star points
  ctx.fillStyle = mixHex(paper, ink, 0.85); ctx.globalAlpha = g0 * furn;
  for (const c of [3, 9, 15]) for (const r of [3, 9, 15]) { ctx.beginPath(); ctx.arc(ix(KX, c), iy(KY, r), 4.5, 0, 7); ctx.fill(); }
  ctx.restore();
}

export function drawPrintedStone(ctx, x, y, n, o = {}) {
  const k = o.k ?? 1; if (k <= 0) return;
  ctx.save(); ctx.translate(x, y); ctx.scale(k, k);
  ctx.fillStyle = '#161616'; ctx.beginPath(); ctx.arc(0, 0, 21, 0, 7); ctx.fill();
  ctx.fillStyle = '#F1F0EC'; ctx.font = '700 22px "Courier Prime"'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(String(n), 0, 1.5);
  ctx.restore();
}

// one continuous stroke: a plain chair seen from the side (back leg, backrest, seat, front leg, rail)
export const CHAIR = [[0, 0], [6, -84], [12, -176], [24, -179], [19, -92], [92, -86], [98, -81], [94, 0], [93, -38], [8, -42]];
