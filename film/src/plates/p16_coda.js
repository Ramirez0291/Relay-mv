// P16 coda — the drums slam back on "ahead": the line is yanked out through the right edge of the
// sheet and tears it on the way out (close on the edge: the torn lip, the fibres, the dent). One
// continuous shot from there: only the torn sheet and the groove the line pressed into it, with the
// seven relays drawn along that groove, each in its own era's hand. The first two kicks shake them and
// they hold; then one per kick they let go, newest first, 1804 on the last kick before the cut. 240.0: hard cut to black with the music. One beat of black, the loom's click,
// the 1804 copper weft for a breath, black, then the cards.
import { clamp, lerp, ease, smooth, rng, noise1, mixHex } from '../core.js';
import { makePath, drawSignal } from '../line.js';
import { weave } from '../props/loom.js';
import { drawRelay, relayXform, snap } from '../schem.js';
import { pencil, graphite } from '../props/ledger.js';

let W, TEAR, CRED;
const EDGE = 1960, TABLE = '#2E2822', PAPER = '#EEEBE4';

export default {
  id: 'coda',
  window: tl => [tl.audio.hits.drums_return_after_stop4, tl.cut + 0.44 + 1.5 + 0.35 + 3 * 4.2],
  cuts: tl => [tl.audio.hits.drums_return_after_stop4, tl.cut, tl.cut + 0.44, tl.cut + 0.44 + 1.5],
  async setup(R) {
    W = weave(await R.json('stars'));
    CRED = await R.json('credits').catch(() => ({ cards: [] }));
    const r = rng(240), pts = [];
    for (let x = -60; x <= EDGE; x += 6) pts.push([x, 540 + (r() - 0.5) * 2.4 + 2.2 * Math.sin(x / 70) + 1.4 * Math.sin(x / 23)]);
    TEAR = pts;
  },
  draw(ctx, t, R) {
    const tl = R.tl, t0 = this.win[0], cut = tl.cut, click = cut + 0.44, weftEnd = click + 1.5, credits = weftEnd + 0.35;
    if (t >= cut && t < click) { ctx.fillStyle = '#000'; ctx.fillRect(0, 0, 1920, 1080); return; }
    if (t >= click && t < weftEnd) return weft(ctx, t, R);
    if (t >= weftEnd) return cards(ctx, t, credits);
    const K = tl.audio.hits.kicks_after_return;
    if (t < K[0]) return rip(ctx, t, R, t0, K[0]);
    return release(ctx, t, R, K);
  },
  post: () => ({ vignette: 0.5, grain: 0.08 }),
};

// the sheet with its right edge at EDGE, a tear running in from that edge along the line's track
// (open: 0..1 how far it has run and parted), and the groove where the line lay
function sheet(ctx, R, cam, open, groove) {
  ctx.fillStyle = TABLE; ctx.fillRect(0, 0, 1920, 1080);
  const xt = EDGE - 470 * ease.out(clamp(open * 1.4)), gmax = 3 + 15 * ease.out(open);
  const gap = x => (x < xt || EDGE - xt < 1 ? 0 : gmax * Math.pow((x - xt) / (EDGE - xt), 1.25));
  const bulge = y => 9 * open * Math.exp(-(((y - 540) / 70) ** 2));   // where the line went through, the edge is pushed out
  R.stage.with(ctx, cam, () => {
    // the sheet's shadow on the table, then the sheet itself, notched by the tear
    ctx.save(); ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.filter = 'blur(6px)'; ctx.fillRect(-4000, -3000, EDGE + 4000 + 10, 7000); ctx.restore();
    ctx.save(); ctx.beginPath();
    ctx.moveTo(-4000, -3000); ctx.lineTo(EDGE, -3000);
    const g0 = gap(EDGE);
    for (let y = 280; y <= 540 - g0; y += 6) ctx.lineTo(EDGE + bulge(y), y);
    ctx.lineTo(EDGE + bulge(540 - g0), 540 - g0);
    if (g0 > 0) {
      for (let i = TEAR.length - 1; i >= 0; i--) { const [x, y] = TEAR[i]; if (x < xt) break; ctx.lineTo(x, y - gap(x)); }
      for (const [x, y] of TEAR) { if (x < xt) continue; ctx.lineTo(x, y + gap(x)); }
    }
    for (let y = 540 + g0; y <= 800; y += 6) ctx.lineTo(EDGE + bulge(y), y);
    ctx.lineTo(EDGE, 4000); ctx.lineTo(-4000, 4000); ctx.closePath(); ctx.clip();
    R.stage.paperTiles(ctx, cam, 'now');
    ctx.restore();
    // the flaps either side of the tear: the upper one lifts into the light, the lower one sinks
    if (open > 0) {
      ctx.save(); ctx.filter = 'blur(5px)'; ctx.lineCap = 'round';
      for (const [sgn, col, off] of [[-1, `rgba(255,253,246,${0.55 * open})`, 7], [1, `rgba(40,32,24,${0.3 * open})`, 8]]) {
        ctx.strokeStyle = col; ctx.lineWidth = 12; ctx.beginPath(); let pen = false;
        for (const [x, y] of TEAR) { if (x < xt) continue; const k = (x - xt) / (EDGE - xt), yy = y + sgn * (gap(x) + off * k); pen ? ctx.lineTo(x, yy) : (ctx.moveTo(x, yy), pen = true); }
        ctx.stroke();
      }
      ctx.restore();
      // torn lips: the white core of the paper and its fibres
      const fr = rng(7); ctx.save(); ctx.strokeStyle = 'rgba(253,251,246,0.95)'; ctx.lineCap = 'round';
      for (const sgn of [-1, 1]) {
        ctx.lineWidth = 2.2; ctx.beginPath(); let pen = false;
        for (const [x, y] of TEAR) { if (x < xt) continue; const yy = y + sgn * (gap(x) - 0.8); pen ? ctx.lineTo(x, yy) : (ctx.moveTo(x, yy), pen = true); }
        ctx.stroke(); ctx.lineWidth = 0.8;
        for (const [x, y] of TEAR) { if (x < xt || fr() < 0.35) continue; const yy = y + sgn * gap(x), l = 1.5 + fr() * 6 * (0.4 + (x - xt) / (EDGE - xt)); ctx.beginPath(); ctx.moveTo(x, yy); ctx.lineTo(x + (fr() - 0.5) * 3, yy - sgn * l); ctx.stroke(); }
      }
      ctx.restore();
    }
    // the groove: where the line lay, the paper stays pressed (a shadow and a lit lip under it)
    if (groove > 0) {
      ctx.save(); ctx.lineCap = 'round';
      for (const [dy, col, w] of [[-0.9, `rgba(60,50,40,${0.38 * groove})`, 1.6], [1.4, `rgba(255,253,247,${0.6 * groove})`, 1.3]]) {
        ctx.strokeStyle = col; ctx.lineWidth = w; ctx.beginPath(); let pen = false;
        for (const [x, y] of TEAR) { if (x > xt - 2) break; pen ? ctx.lineTo(x, y + dy) : (ctx.moveTo(x, y + dy), pen = true); }
        ctx.stroke();
      }
      ctx.restore();
    }
  });
}

function rip(ctx, t, R, t0, t1) {
  const u = clamp((t - t0) / (t1 - t0));
  // close in on the edge the line goes out through
  const c = ease.out(clamp((t - t0) / 0.32));
  const cam = { x: lerp(960, 1730, c), y: 540, z: Math.exp(lerp(0, Math.log(2.3), c)), r: 0 };
  const yank = ease.in(clamp((t - t0) / 0.2));          // the tail end whips across and out
  const open = ease.out(clamp((t - t0 - 0.08) / 0.3));
  sheet(ctx, R, cam, open, smooth(t0 + 0.05, t0 + 0.3, t));
  R.stage.with(ctx, cam, () => {
    const lx = lerp(-60, EDGE + 900, yank);
    if (lx < EDGE + 860) drawSignal(ctx, makePath([[lx, 540], [EDGE + 900, 540]], 4), { strength: 1, t, seed: 251, paper: PAPER, wMax: lerp(4, 7, yank), shadow: false });
  });
}

// the seven relays along the groove, each drawn the way its era drew; A1 sits on the groove, and the
// lead from contact 14 drops back down to it, so the groove runs through every one of them
const ERAS = [
  { label: '1804', o: { punch: '#2A1D12', terms: false } },
  { label: '1859', o: { ink: '#4A3423', hand: 0.25, lw: 2.0, terms: false } },
  { label: '1947', o: { pencil: true, hand: 0.35, lw: 2.2, terms: false } },
  { label: '2016', o: { ink: '#161616', lw: 2.0 } },
  { label: '2020', o: { ink: '#22222A', hand: 0.55, lw: 2.3, terms: false } },
  { label: '2026', o: { ink: '#1C2733', lw: 2.0 } },
  { label: '', o: { ink: '#2A2A30', hand: 0.6, lw: 2.3, terms: false } },
];
const RS = 0.5, RX = i => 190 + i * 196, RK = i => relayXform(RX(i) + 60 * RS, 540 - 50 * RS, RS, 0);

function release(ctx, t, R, K) {
  const tk0 = K[0], back = ease.io(clamp((t - tk0) / 0.75)), push = smooth(tk0 + 0.75, 240, t);
  // the first two kicks shake the whole chain and it holds; from the third, one lets go on every kick
  const kick = k => (t > K[k] ? Math.exp(-(t - K[k]) * 14) : 0);
  const hold = kick(0) + kick(1), jolt = hold + kick(8);
  const cam = { x: lerp(1730, 830, back) + 24 * push, y: 540 + 3 * jolt, z: Math.exp(lerp(Math.log(2.3), Math.log(1.26), back)) * (1 + 0.025 * push + 0.012 * jolt), r: 0 };
  sheet(ctx, R, cam, 1, 0);
  // newest lets go first, back down to 1804 on the last kick: relay j releases on kick 8 - j
  const rel = j => { const tk = K[8 - j]; return t < tk ? 0 : snap(t, tk, 0.06); };
  R.stage.with(ctx, cam, () => {
    // the groove, segment by segment: past a relay that has let go it is only a dent, fainter
    for (let j = 0; j <= 7; j++) {
      const xa = j === 0 ? -60 : RK(j - 1).out[0] + 14, xb = j === 7 ? EDGE - 480 : RK(j).in[0], a = j === 0 ? 1 : 1 - 0.55 * clamp(rel(j - 1));
      grooveSeg(ctx, xa, xb, a);
    }
    for (let j = 0; j < 7; j++) {
      const k = RK(j), e = ERAS[j], r = clamp(rel(j)), closed = (1 - r) * (1 - 0.22 * hold);
      // the lead from 14 back down to the groove
      ctx.save(); ctx.strokeStyle = e.o.ink ?? (e.o.punch ? e.o.punch : '#5B5B5E'); ctx.globalAlpha *= 0.85 - 0.3 * r; ctx.lineWidth = 1.6; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(k.out[0], k.out[1]); ctx.lineTo(k.out[0] + 14, k.out[1]); ctx.lineTo(k.out[0] + 14, 540); ctx.stroke(); ctx.restore();
      ctx.save(); ctx.globalAlpha *= 1 - 0.35 * r; k.apply(ctx);
      if (e.o.pencil) pencil(ctx, c => drawRelay(c, { closed, plus: true, seed: 300 + j, ...e.o, ink: graphite(c) }));
      else drawRelay(ctx, { closed, plus: true, seed: 300 + j, ...e.o });
      ctx.restore();
      if (e.label) { ctx.save(); ctx.fillStyle = 'rgba(40,36,30,0.55)'; ctx.font = '15px "Courier Prime"'; ctx.textAlign = 'center'; ctx.fillText(e.label, RX(j) + 60 * RS, 540 + 74); ctx.restore(); }
    }
  });
}

function grooveSeg(ctx, xa, xb, a) {
  if (xb <= xa) return;
  ctx.save(); ctx.lineCap = 'round';
  for (const [dy, col, w] of [[-0.9, `rgba(60,50,40,${0.38 * a})`, 1.6], [1.4, `rgba(255,253,247,${0.6 * a})`, 1.3]]) {
    ctx.strokeStyle = col; ctx.lineWidth = w; ctx.beginPath(); let pen = false;
    for (const [x, y] of TEAR) { if (x < xa) continue; if (x > xb) break; pen ? ctx.lineTo(x, y + dy) : (ctx.moveTo(x, y + dy), pen = true); }
    ctx.stroke();
  }
  ctx.restore();
}

// after the click: one copper weft crossing the warps on 1804 rag paper, held still
function weft(ctx, t, R) {
  if (R.img?.warp) return weftReal(ctx, t, R, R.img.warp);
  const cam = { x: 960, y: 540, z: 1, r: 0 };
  R.stage.paper(ctx, cam, 'rag');
  ctx.save(); ctx.globalCompositeOperation = 'multiply'; ctx.fillStyle = 'rgba(214,190,150,0.35)'; ctx.fillRect(0, 0, 1920, 1080); ctx.restore();
  ctx.save(); ctx.strokeStyle = 'rgba(74,52,35,0.55)'; ctx.lineWidth = 2.4;
  for (let x = 120; x < 1820; x += 58) { ctx.beginPath(); ctx.moveTo(x, 140); ctx.lineTo(x + 3, 940); ctx.stroke(); }
  ctx.restore();
  // the weft passes over and under: the warps it goes under are drawn again on top of it
  const path = makePath([[-40, 548], [1960, 534]], 3);
  drawSignal(ctx, path, { strength: 1, t, seed: 281, paper: '#E9DFC9', wob: 0 });
  ctx.save(); ctx.strokeStyle = 'rgba(74,52,35,0.75)'; ctx.lineWidth = 3.2;
  for (let x = 120, k = 0; x < 1820; x += 58, k++) if (k % 2) { ctx.beginPath(); ctx.moveTo(x + 1.5, 522); ctx.lineTo(x + 1.5, 560); ctx.stroke(); }
  ctx.restore();
}

// the same moment on real warp threads (linen and iron-gall dyed, on rag paper): the copper weft goes over one
// thread and under the next. Thread positions are read off the texture once, across the band the weft crosses.
let THREADS = null;
function threadsOf(img, y0, y1) {
  const c = document.createElement('canvas'); c.width = img.width; c.height = y1 - y0;
  const x = c.getContext('2d'); x.drawImage(img, 0, -y0);
  const d = x.getImageData(0, 0, c.width, c.height).data, col = new Float32Array(c.width);
  for (let i = 0; i < c.width; i++) { let s = 0; for (let j = 0; j < c.height; j++) { const k = (j * c.width + i) * 4; s += 0.3 * d[k] + 0.59 * d[k + 1] + 0.11 * d[k + 2]; } col[i] = s / c.height; }
  const sorted = Array.from(col).sort((a, b) => a - b), paper = sorted[Math.floor(sorted.length * 0.75)];
  const runs = []; let a = -1;
  for (let i = 0; i <= c.width; i++) {
    const on = i < c.width && paper - col[i] > 34;   // the dark, dyed warps
    if (on && a < 0) a = i; if (!on && a >= 0) { if (i - a >= 4) runs.push([a, i]); a = -1; }
  }
  return runs;
}
function weftReal(ctx, t, R, img) {
  const sx = 1920 / img.width, sy = 1080 / img.height, Y = 541;
  ctx.drawImage(img, 0, 0, 1920, 1080);
  THREADS ??= threadsOf(img, Math.round((Y - 30) / sy), Math.round((Y + 30) / sy));
  const path = makePath([[-40, Y + 7], [1960, Y - 7]], 3);
  drawSignal(ctx, path, { strength: 1, t, seed: 281, paper: '#E9DFC9', wob: 0, widthMul: 1.9 });
  // under every other thread: that thread, cut from the texture, laid back over the copper
  THREADS.forEach(([a, b], k) => {
    if (k % 2) return;
    const x0 = a - 1, w = b - a + 2, yy = Y - 26;
    ctx.save(); ctx.shadowColor = 'rgba(40,28,16,0.35)'; ctx.shadowBlur = 3;
    ctx.drawImage(img, x0, yy / sy, w, 52 / sy, x0 * sx, yy, w * sx, 52); ctx.restore();
  });
}

function cards(ctx, t, t0) {
  ctx.fillStyle = '#0B0B0C'; ctx.fillRect(0, 0, 1920, 1080);
  const list = CRED.cards ?? [], per = 4.2, i = Math.floor((t - t0) / per);
  if (t < t0 || i >= list.length) return;
  const c = list[i], u = (t - t0 - i * per) / per, a = smooth(0, 0.12, u) * (1 - smooth(0.88, 1, u));
  ctx.save(); ctx.globalAlpha = a; ctx.fillStyle = '#D9D3C4'; ctx.textAlign = 'center';
  ctx.font = '700 30px "Courier Prime"'; ctx.fillText(c.title, 960, 330);
  ctx.font = c.lines.length > 4 ? '22px "Courier Prime"' : '28px "Courier Prime"';
  const lh = c.lines.length > 4 ? 44 : 56;
  c.lines.forEach((l, k) => ctx.fillText(l, 960, 420 + k * lh));
  ctx.restore();
}
