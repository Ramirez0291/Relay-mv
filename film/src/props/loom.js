// Jacquard card chain and the woven chart it produces.
// The pattern is a 1/3 twill ground plus the real Summer Triangle stars (data/stars.json).
import { clamp, mixHex } from '../core.js';

export const COLS = 52, PICKS = 48, ROWS = 8, CARDS = PICKS / ROWS;
export const CARD_W = 1100, CARD_H = 260, PX = 19.6, PY = 26, PITCH_Y = 10;
export const holeX = (cx, c) => cx - (COLS - 1) * PX / 2 + c * PX;
export const holeY = (cy, r) => cy - (ROWS - 1) * PY / 2 + r * PY;
export const PEG = (cx, cy, side = -1) => [cx + side * 527, cy];

export function weave(starsJson) {
  // sky turned a quarter turn (north to the left) so the long Deneb–Altair axis runs along the cloth;
  // picks are half as tall as warps are wide, so rows are scaled by PX/PITCH_Y to keep true angles
  const st = starsJson.stars.map(s => ({ ...s, X: s.y, Y: -s.x }));
  const xs = st.map(s => s.X), ys = st.map(s => s.Y), asp = PX / PITCH_Y;
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  const sc = Math.min((COLS - 12) / (x1 - x0), (PICKS - 4) / ((y1 - y0) * asp));
  const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
  const stars = st.map(s => ({ ...s, c: (COLS - 1) / 2 + (s.X - cx) * sc, r: (PICKS - 1) / 2 + (s.Y - cy) * sc * asp, rad: clamp(1.9 - 0.36 * s.mag, 0.6, 1.9) }));
  const lift = new Uint8Array(COLS * PICKS), star = new Uint8Array(COLS * PICKS);
  for (let r = 0; r < PICKS; r++) for (let c = 0; c < COLS; c++) {
    let s = 0; for (const t of stars) if (Math.abs(c - t.c) + Math.abs(r - t.r) / asp <= t.rad * 0.85 + 0.2) s = 1;
    star[r * COLS + c] = s;
    lift[r * COLS + c] = s || ((c + 3 * r) % 4 === 0) ? 1 : 0;
  }
  return { lift, star, stars, figure: starsJson.figure };
}

// card body with real holes (evenodd), so whatever is under the card shows through them
export function drawCard(ctx, cx, cy, W, k, o = {}) {
  const x = cx - CARD_W / 2, y = cy - CARD_H / 2, rr = 14;
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(x + rr, y); ctx.arcTo(x + CARD_W, y, x + CARD_W, y + CARD_H, rr); ctx.arcTo(x + CARD_W, y + CARD_H, x, y + CARD_H, rr);
  ctx.arcTo(x, y + CARD_H, x, y, rr); ctx.arcTo(x, y, x + CARD_W, y, rr); ctx.closePath();
  const holes = [];
  for (const side of [-1, 1]) { const [px, py] = PEG(cx, cy, side); holes.push([px, py, 12]); holes.push([px, py - 96, 4], [px, py + 96, 4]); }
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) if (W.lift[(k * ROWS + r) * COLS + c]) holes.push([holeX(cx, c), holeY(cy, r), 5.2]);
  for (const [hx, hy, hr] of holes) { ctx.moveTo(hx + hr, hy); ctx.arc(hx, hy, hr, 0, Math.PI * 2, true); }
  ctx.shadowColor = 'rgba(60,40,20,0.28)'; ctx.shadowBlur = 14; ctx.shadowOffsetX = 5; ctx.shadowOffsetY = 7;
  ctx.fillStyle = o.color ?? '#C9B48C'; ctx.fill('evenodd');
  ctx.shadowColor = 'transparent';
  // pressboard tooth and a worn edge
  ctx.strokeStyle = mixHex(o.color ?? '#C9B48C', '#4A3423', 0.35); ctx.lineWidth = 1.4; ctx.stroke();
  // inner rims of holes: the cut edge of the board
  ctx.strokeStyle = mixHex(o.color ?? '#C9B48C', '#2A1C10', 0.5); ctx.lineWidth = 1.1;
  for (const [hx, hy, hr] of holes) { ctx.beginPath(); ctx.arc(hx, hy, hr, Math.PI * 0.95, Math.PI * 1.95); ctx.stroke(); }
  // card number, as written on real chains
  ctx.fillStyle = mixHex(o.color ?? '#C9B48C', '#4A3423', 0.7); ctx.font = '16px "Courier Prime"'; ctx.textAlign = 'left';
  ctx.fillText(String(k + 1).padStart(3, '0'), x + 34, y + CARD_H - 14);
  ctx.restore();
  return holes;
}

// the woven cloth: ink warps, copper weft picks, pale silk where warps float
export function drawFabric(ctx, fx, fy, W, o) {
  const n = o.picks, pw = o.pitchX ?? PX, ph = o.pitchY ?? 10, t = o.t ?? 0;
  const silk = o.silk ?? '#EADBB5', weft = o.weft ?? '#B87333', ink = o.ink ?? '#4A3423';
  const x0 = fx - (COLS - 1) * pw / 2;
  // warps
  ctx.strokeStyle = o.warp ?? mixHex(o.paper ?? '#E9DFC9', ink, 0.55); ctx.lineWidth = o.warpW ?? 1.1;
  ctx.beginPath(); for (let c = 0; c < COLS; c++) { ctx.moveTo(x0 + c * pw, fy - 18); ctx.lineTo(x0 + c * pw, fy + PICKS * ph + 10); } ctx.stroke();
  // picks (the line, serpentine, drawn as it is woven)
  const whole = Math.floor(n), frac = n - whole;
  for (let r = 0; r <= Math.min(whole, PICKS - 1); r++) {
    const y = fy + r * ph, part = r < whole ? 1 : frac; if (part <= 0) continue;
    const dir = r % 2 ? -1 : 1, xa = dir > 0 ? x0 - pw * 0.6 : x0 + (COLS - 0.4) * pw, len = (COLS) * pw * part;
    ctx.strokeStyle = weft; ctx.lineWidth = ph * (o.weftW ?? 0.5); ctx.lineCap = 'butt';
    ctx.beginPath(); ctx.moveTo(xa, y); ctx.lineTo(xa + dir * len, y); ctx.stroke();
    // floats: warp over weft
    for (let c = 0; c < COLS; c++) {
      const xc = x0 + c * pw; if ((dir > 0 && xc > xa + len) || (dir < 0 && xc < xa - len)) continue;
      if (!W.lift[r * COLS + c]) continue;
      const isStar = W.star[r * COLS + c] && (o.starReveal ?? 1) > 0;
      if (isStar && o.stitched) continue;
      ctx.fillStyle = isStar ? '#C9A86A' : (o.float ?? mixHex(silk, ink, 0.18));
      const wv = isStar ? pw * 0.92 : pw * 0.42, hv = ph * (isStar ? 1.02 : 0.9);
      ctx.fillRect(xc - wv / 2, y - hv / 2, wv, hv);
    }
  }
  // the turns at the selvedges: the weft is one continuous line
  ctx.strokeStyle = weft; ctx.lineWidth = ph * (o.weftW ?? 0.5);
  for (let r = 0; r < Math.min(whole, PICKS - 1); r++) {
    const right = r % 2 === 0, xe = right ? x0 + (COLS - 0.4) * pw : x0 - pw * 0.6, y = fy + r * ph;
    ctx.beginPath(); ctx.arc(xe, y + ph / 2, ph / 2, right ? -Math.PI / 2 : Math.PI / 2, right ? Math.PI / 2 : Math.PI * 1.5, false); ctx.stroke();
  }
  return { x0, pw, ph };
}

export const starXY = (fx, fy, s, pw = PX, ph = 10) => [fx - (COLS - 1) * pw / 2 + s.c * pw, fy + s.r * ph];

// a star as a satin-stitched round boss (no sparkle shapes): thread laid one way, then crossed
export function drawStitchStar(ctx, x, y, R, o = {}) {
  const silk = o.silk ?? '#E6D6AE', edge = o.edge ?? '#9C8152', k = o.k ?? 1;
  if (k <= 0) return;
  ctx.save(); ctx.translate(x, y); ctx.scale(k, k);
  ctx.beginPath(); ctx.arc(0, 0, R, 0, 7); ctx.fillStyle = silk; ctx.fill();
  ctx.save(); ctx.clip();
  ctx.strokeStyle = edge; ctx.globalAlpha *= 0.45; ctx.lineWidth = Math.max(0.6, R * 0.08);
  for (let i = -R; i <= R; i += Math.max(1.4, R * 0.18)) { ctx.beginPath(); ctx.moveTo(i - R * 0.35, -R); ctx.lineTo(i + R * 0.35, R); ctx.stroke(); }
  ctx.restore();
  ctx.strokeStyle = edge; ctx.lineWidth = Math.max(0.8, R * 0.1); ctx.beginPath(); ctx.arc(0, 0, R, 0, 7); ctx.stroke();
  ctx.restore();
}
