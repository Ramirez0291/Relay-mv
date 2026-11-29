// The finale's stations: each era as its own real object, not a relay symbol.
// Each has its own way of "closing" when a Relay! lands, all at once:
//   1804 card: the pin bar drops into the holes      1859 slate: another zero lands on the line
//   1947 log: the jammed pencil relay finally closes 2016 record: the next real move of game 2
//   2020 letter: the fold in the margin snaps round  2026 screen: the cursor answers
//   us (the bridge's letters): a pen underlines
// Local units: a station is about 720 × 520, centred on 0,0; the line crosses it left to right.
import { clamp, lerp, ease, mixHex, rng, noise1, spline } from '../core.js';
import { drawCard, holeX, holeY, COLS, ROWS } from './loom.js';
import { ledgerRules, pencil, drawMothRubbing, drawTape, PENCIL } from './ledger.js';
import { drawGrid, drawPrintedStone, ix, iy, HALF as KH } from './kifu.js';
import { drawRelay, relayXform } from '../schem.js';
import { chalkLine, chalkText, dense, SLATE, CHALK } from './chalk.js';
import { COPPER } from '../line.js';

export const SW = 720, SH = 520;
export const KINDS = ['card', 'slate', 'ledger', 'kifu', 'letter', 'screen', 'us'];
export const LABEL = { card: '1804', slate: '1859', ledger: '1947', kifu: '2016', letter: '2020', screen: '2026', us: '' };
const PAPER = { card: '#E9DFC9', slate: '#E9DFC9', ledger: '#ECE7DC', kifu: '#F1F0EC', letter: '#F6F4EE', screen: '#0A0E12', us: '#F4EFE2' };
// where the copper line runs inside each station (local y), and for the log the relay it passes through
export const LINE_Y = { card: 40, slate: 27, ledger: 0, kifu: 0, letter: -172, screen: 176, us: -170 };
const LOGK = relayXform(10, -40, 0.95, 0);
export function stationPaths(kind) {
  const y = LINE_Y[kind];
  if (kind === 'ledger') return [[[-SW / 2, LOGK.in[1]], LOGK.in], [LOGK.out, [SW / 2, LOGK.out[1]]]];
  return [[[-SW / 2, y], [SW / 2, y]]];
}
export const anchorIn = kind => (kind === 'ledger' ? [-SW / 2, LOGK.in[1]] : [-SW / 2, LINE_Y[kind]]);
export const anchorOut = kind => (kind === 'ledger' ? [SW / 2, LOGK.out[1]] : [SW / 2, LINE_Y[kind]]);

// o: { act (0..1, fresh hit = 1), hits (how many Relay!s so far), t, W (weave), R }
export function drawStation(ctx, kind, o) {
  const act = o.act ?? 0, n = o.hits ?? 0;
  ctx.save();
  ctx.shadowColor = 'rgba(30,24,16,0.32)'; ctx.shadowBlur = 26; ctx.shadowOffsetY = 12;
  ctx.fillStyle = PAPER[kind]; ctx.fillRect(-SW / 2, -SH / 2, SW, SH); ctx.shadowColor = 'transparent';
  ctx.beginPath(); ctx.rect(-SW / 2, -SH / 2, SW, SH); ctx.clip();
  if (o.R && kind !== 'screen') { ctx.save(); ctx.translate(-960, -540); o.R.stage.paperTiles(ctx, { x: 960, y: 540, z: 1, r: 0 }, kind === 'card' || kind === 'slate' ? 'rag' : kind === 'ledger' ? 'ledger' : 'print', 0.5); ctx.restore(); }
  ({ card, slate, ledger, kifu, letter, screen, us })[kind](ctx, act, n, o);
  ctx.restore();
  if (LABEL[kind] && o.label !== false) {
    ctx.save(); ctx.fillStyle = kind === 'slate' || kind === 'screen' ? 'rgba(232,230,223,0.75)' : 'rgba(40,36,30,0.7)'; ctx.font = '20px "Courier Prime"'; ctx.textAlign = 'right';
    ctx.fillText(LABEL[kind], SW / 2 - 18, SH / 2 - 16); ctx.restore();
  }
}

function card(ctx, act, n, o) {
  // a stretch of the chain's card, its holes really holes, and the pin bar coming down on a row
  ctx.save(); ctx.scale(0.62, 0.62); drawCard(ctx, 120, -40, o.W, 2 + (n % 3), { color: '#C9B48C' }); ctx.restore();
  const row = 3, y = holeY(-40, row) * 0.62, drop = (o.pre ? -16 : 14 * act * (o.big ?? 1)) - 26 * (o.release ?? 0);
  ctx.save(); ctx.strokeStyle = ctx.fillStyle = '#4A3423'; ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.moveTo(-300, y - 30); ctx.lineTo(320, y - 30); ctx.stroke();
  for (let c = 0; c < COLS; c += 2) { const x = holeX(120, c) * 0.62; if (x < -300 || x > 320) continue; const lift = o.W.lift[((2 + (n % 3)) * ROWS + row) * COLS + c];
    ctx.beginPath(); ctx.moveTo(x, y - 30); ctx.lineTo(x, y - 30 + (lift ? 8 + drop : 6)); ctx.stroke(); if (lift) { ctx.beginPath(); ctx.arc(x, y - 22 + drop, 2.2, 0, 7); ctx.fill(); } }
  ctx.restore();
}

function slate(ctx, act, n, o) {
  // 1859: the printed sentence; the copper line underlines "vorläufig bei Seite gelassen" (set aside, for now)
  const IG = '#4A3423';
  ctx.save(); ctx.fillStyle = IG; ctx.font = '23px "EB Garamond"'; ctx.textAlign = 'left';
  ctx.fillText('Hiervon wäre allerdings ein strenger Beweis', -320, -150);
  ctx.fillText('zu wünschen; ich habe indess die Aufsuchung', -320, -110);
  ctx.fillText('desselben nach einigen flüchtigen vergeblichen', -320, -70);
  ctx.fillText('Versuchen', -320, -30);
  ctx.fillText('vorläufig bei Seite gelassen, …', -320, 14);
  ctx.font = 'italic 17px "EB Garamond"'; ctx.globalAlpha *= 0.8; ctx.fillText('B. Riemann, Monatsberichte, Berlin, November 1859', -320, 210);
  ctx.restore();
  // the margin: an ink sketch of the critical line; each Relay! drops one more zero onto it
  const Z = [14.134725, 21.02204, 25.010858, 30.424876, 32.935062, 37.586178, 40.918719, 43.327073, 48.005151, 49.773832, 52.970321, 56.446248];
  ctx.save(); ctx.strokeStyle = IG; ctx.lineWidth = 1.6; ctx.globalAlpha *= 0.85;
  ctx.beginPath(); ctx.moveTo(250, 190); ctx.lineTo(250, -200); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(200, 190); ctx.lineTo(320, 190); ctx.stroke();
  ctx.fillStyle = IG; ctx.font = 'italic 16px "EB Garamond"'; ctx.textAlign = 'center'; ctx.fillText('½', 250, 208);
  const shown = Math.min(Z.length, 4 + n) - (o.pre ? 1 : 0);
  for (let i = 0; i < shown; i++) {
    const fresh = i === shown - 1 && n > 0 && !o.pre ? act : 0, gone = i === shown - 1 ? (o.release ?? 0) : 0;
    const y = 180 - Z[i] * 6.6 - 50 * (o.big ?? 1) * fresh * fresh;
    ctx.save(); ctx.globalAlpha *= 1 - gone; ctx.lineWidth = 1.8; ctx.beginPath(); ctx.arc(250 - 24 * gone, y, 5.5, 0, 7); ctx.stroke(); ctx.restore();
  }
  ctx.restore();
}

function ledger(ctx, act, n, o) {
  ledgerRules(ctx, -SW / 2, -SH / 2, SW / 2, SH / 2);
  // 1947 it could not close; on every Relay! now it does
  const closed = (o.pre ? 0.1 : n > 0 ? 1 - 0.12 * act * Math.abs(Math.sin((1 - act) * 28)) : 0) * (1 - (o.release ?? 0));
  pencil(ctx, c => { c.save(); LOGK.apply(c); drawRelay(c, { closed, ink: PENCIL, lw: 1.7, plus: true, terms: false }); c.restore(); });
  if (o.R?.ink?.has('log1545')) o.R.ink.draw(ctx, 'log1545', 9, [-345, -240, 470, 72], { alpha: 0.85 });
  else { ctx.save(); ctx.fillStyle = PENCIL; ctx.globalAlpha *= 0.75; ctx.font = 'italic 24px "EB Garamond"'; ctx.fillText('1545   Relay #70 Panel F', -320, -190); ctx.restore(); }
  if (o.R?.ink?.has('logfirst')) o.R.ink.draw(ctx, 'logfirst', 9, [-200, 170, 520, 64], { alpha: 0.75 });
}

function kifu(ctx, act, n, o) {
  const s = 0.5, mv = o.R.data.kifu.moves;
  ctx.save(); ctx.scale(s, s);
  drawGrid(ctx, 0, 0, { header: false, skipRow: 9 });
  for (let i = 0; i < Math.min(mv.length, 38 + n); i++) {
    const [c, x, y] = mv[i], fresh = i === 37 + n && n > 0 ? act : 0, lift = i === Math.min(mv.length, 38 + n) - 1 ? (o.release ?? 0) : 0;
    if (i === 36) { drawPrintedStone(ctx, ix(0, x), iy(0, y), 37, { k: 1 }); continue; }
    ctx.save(); ctx.translate(ix(0, x), iy(0, y) - 30 * lift); ctx.scale(1 + 0.5 * (o.big ?? 1) * fresh + 0.3 * lift, 1 + 0.5 * (o.big ?? 1) * fresh + 0.3 * lift); ctx.globalAlpha *= 1 - lift;
    ctx.fillStyle = c === 'B' ? '#1E1E22' : '#F1F0EC'; ctx.strokeStyle = '#1E1E22'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.arc(0, 0, 17, 0, 7); ctx.fill(); ctx.stroke();
    ctx.fillStyle = c === 'B' ? '#F1F0EC' : '#1E1E22'; ctx.font = `italic ${i + 1 > 9 ? 19 : 22}px "EB Garamond"`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(String(i + 1), 0, 1.5);
    ctx.restore();
  }
  ctx.restore();
}

function letter(ctx, act, n, o) {
  const seq = o.R.data.protein.seq;
  ctx.save(); ctx.fillStyle = 'rgba(22,22,22,0.62)'; ctx.font = 'italic 19px "EB Garamond"';
  for (let r = 0; r < 4; r++) ctx.fillText(seq.slice(r * 26, r * 26 + 26).split('').join(' '), -330, -110 + r * 44);
  ctx.restore();
  // the fold, sketched in the margin from 7JX6's own backbone: on each Relay! it snaps a further turn round
  const snap = n > 0 ? ease.out(clamp((1 - act) * 4)) : 1;
  const th = 0.6 + 0.85 * (Math.max(0, n - 1) + snap) - (o.pre ? 0.07 : 0);
  const k = 1 + 0.1 * (o.big ?? 1) * act * act;
  knotSketch(ctx, o.R.data.protein.ca, { x: 218, y: 62, s: 96 * k, th, tilt: -0.35, paper: PAPER.letter, release: o.release ?? 0, alpha: o.pre ? 0.8 : 1 });
}

// a small over/under drawing of a Cα trace (the same drawing as the fold, at the size of a margin note)
export function knotSketch(ctx, CA, o) {
  const N = CA.length, s = o.s, rel = o.release ?? 0, c1 = Math.cos(o.th), s1 = Math.sin(o.th), c2 = Math.cos(o.tilt), s2 = Math.sin(o.tilt);
  const P = CA.map(([x, y, z], i) => {
    const X = x * c1 + z * s1, Z = -x * s1 + z * c1, Y = y * c2 - Z * s2, Z2 = y * s2 + Z * c2, f = 1 / (1 + 0.22 * Z2);
    const q = [o.x + X * s * f, o.y + Y * s * f, Z2];
    return rel > 0 ? [lerp(q[0], o.x + (i / (N - 1) - 0.5) * 2.4 * s, rel), lerp(q[1], o.y, rel), q[2] * (1 - rel)] : q;
  });
  const D = spline(P.map(p => [p[0], p[1]]), 5), segs = [];
  for (let i = 0; i < N - 1; i++) segs.push({ pts: D.slice(i * 5, i * 5 + 6), z: (P[i][2] + P[i + 1][2]) / 2 });
  segs.sort((a, b) => b.z - a.z);
  const wm = o.w ?? 1;
  ctx.save(); ctx.globalAlpha *= (o.alpha ?? 1) * (1 - 0.6 * rel); ctx.lineJoin = 'round';
  for (const g of segs) {
    const near = clamp(0.5 - g.z * 0.5), w = lerp(1.2, 3.2, near) * wm;
    ctx.beginPath(); g.pts.slice(1, -1).forEach((p, k) => (k ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])));
    ctx.lineCap = 'butt'; ctx.strokeStyle = o.paper; ctx.lineWidth = w + 4 * wm * (1 - rel); ctx.stroke();
    ctx.beginPath(); g.pts.forEach((p, k) => (k ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])));
    ctx.lineCap = 'round'; ctx.strokeStyle = mixHex(o.paper, COPPER, lerp(0.45, 1, near)); ctx.lineWidth = w; ctx.stroke();
  }
  ctx.restore();
}

function screen(ctx, act, n, o) {
  const lit = '#DCE6F0';
  ctx.save(); ctx.font = '17px "JetBrains Mono", MathFallback'; ctx.fillStyle = lit;
  ctx.shadowColor = 'rgba(170,200,235,0.3)'; ctx.shadowBlur = 2.5; ctx.shadowOffsetX = ctx.shadowOffsetY = 0;
  const L = ['> riemann', '', 'def RiemannHypothesis : Prop :=', '  ∀ (s : ℂ) (_ : riemannZeta s = 0)', '    (_ : ¬∃ n : ℕ, s = -2 * (n + 1))', '    (_ : s ≠ 1), s.re = 1 / 2'];
  L.forEach((l, i) => ctx.fillText(l, -320, -150 + i * 34));
  const on = (o.pre ? 0 : 0.35 + 0.65 * act) * (1 - (o.release ?? 0));
  // the cursor waits after the last character: "= 1 / 2▮"
  ctx.globalAlpha *= on; ctx.shadowBlur = 5; ctx.fillRect(-320 + ctx.measureText(L[5]).width + 4, -150 + 5 * 34 - 17, 10, 22);
  ctx.restore();
}

function us(ctx, act, n, o) {
  ctx.save(); ctx.strokeStyle = 'rgba(110,130,150,0.35)'; ctx.lineWidth = 1.2; ctx.beginPath();
  for (let y = -SH / 2 + 90; y < SH / 2; y += 52) { ctx.moveTo(-SW / 2 + 30, y); ctx.lineTo(SW / 2 - 30, y); } ctx.stroke();
  // the bridge's first letter (the one never sent), back again and washed clean: the same hand, the dirt gone
  if (o.R?.ink?.has('letter_unsent')) o.R.ink.draw(ctx, 'letter_unsent', 99, [-330, -150, 660, 330], { alpha: 0.92, tint: '#2E2620', tintAmt: 0.55 });
  else {
    ctx.strokeStyle = '#4A4A55'; ctx.globalAlpha *= 0.45; ctx.lineWidth = 2;
    for (let l = 0; l < 5; l++) { ctx.beginPath(); for (let x = 0; x < 520 - l * 60; x += 4) ctx.lineTo(-310 + x, -90 + l * 52 + 9 * Math.sin(x / 6.5 + l) * (0.6 + 0.4 * noise1(x / 30 + l, 4))); ctx.stroke(); }
    ctx.globalAlpha /= 0.45;
  }
  // a quick underline on every Relay!
  if (n > 0 && !o.pre) { ctx.strokeStyle = '#2A2A30'; ctx.lineWidth = 3 * Math.sqrt(o.big ?? 1); ctx.globalAlpha *= 0.8 * (1 - (o.release ?? 0)); ctx.beginPath(); ctx.moveTo(-310, -60 + (n % 4) * 52); ctx.lineTo(-310 + 460 * ease.out(clamp((1 - act) * 3)), -62 + (n % 4) * 52); ctx.stroke(); }
  ctx.restore();
}

// each era's relay contact, sitting on that station's line: armature pivot left, fixed contact right.
// It lifts a moment before each Relay! (the line visibly broken there) and slams shut on the word.
// (1947 has its own drawn relay.)
const CONTACT = {
  card: { x: 225, ink: '#2A1D12', w: 3.4, dots: true }, slate: { x: 140, ink: '#4A3423', w: 3 },
  kifu: { x: 255, ink: '#161616', w: 3.2 }, letter: { x: 255, ink: '#22222A', w: 3.2 },
  screen: { x: 250, ink: '#DCE6F0', w: 3.2 }, us: { x: 255, ink: '#2A2A30', w: 3.4 },
};
export function drawContact(ctx, kind, o) {
  const c = CONTACT[kind]; if (!c) return;
  const g = o.big ?? 1, y = LINE_Y[kind], L = 76 * g, x0 = c.x - L / 2, x1 = c.x + L / 2, act = o.act ?? 0, lead = o.lead ?? 9;
  const open = lead < 0.32 ? ease.out(clamp((0.32 - lead) / 0.14)) : (o.hits ?? 0) > 0 ? 0.12 * act * Math.abs(Math.sin((1 - act) * 26)) : 1;
  ctx.save();
  // the break in the wire while it is open (paper showing through)
  if (open > 0.02) { ctx.globalAlpha *= clamp(open * 3); ctx.fillStyle = PAPER[kind]; ctx.fillRect(x0 + 7 * g, y - 8 * g, L - 14 * g, 16 * g); ctx.globalAlpha /= clamp(open * 3) || 1; }
  ctx.strokeStyle = ctx.fillStyle = c.ink; ctx.lineCap = 'round'; ctx.lineWidth = c.w * g;
  const th = -0.5 * open, tip = [x0 + L * Math.cos(th), y + L * Math.sin(th)];
  if (c.dots) { for (let k = 0; k <= 8; k++) { const u = k / 8; ctx.beginPath(); ctx.arc(lerp(x0, tip[0], u), lerp(y, tip[1], u), 2.8 * g, 0, 7); ctx.fill(); } }
  else { ctx.beginPath(); ctx.moveTo(x0, y); ctx.lineTo(tip[0], tip[1]); ctx.stroke(); }
  for (const xx of [x0, x1]) { ctx.beginPath(); ctx.arc(xx, y, 5.5 * g, 0, 7); ctx.fill(); }
  ctx.restore();
}

// a page for a year that hasn't happened yet: the same lined paper as "us", and on it only the faint
// start of a question each era left open (pencil, light, unfinished). The paper warms toward 2032.
const FUT_PAPER = { 2027: '#F5F2EA', 2028: '#F6F2E8', 2029: '#F7F2E5', 2030: '#F8F2E1', 2031: '#FAF2DC', 2032: '#FCF3D7' };
function futureSketch(ctx, label, d) {
  const a = 0.55 * clamp(d * 1.4 - 0.2);
  if (a <= 0) return;
  ctx.save(); ctx.globalAlpha *= a; ctx.strokeStyle = ctx.fillStyle = '#4A4A52'; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.lineWidth = 2.6;
  const mono = px => `${px}px "JetBrains Mono", MathFallback`, type = px => `${px}px "Courier Prime"`;
  if (label === '2027') {   // a proof not yet written: Lean's own placeholder
    ctx.font = mono(30); ctx.fillText('example : _ := by', -300, -40); ctx.fillText('  sorry', -300, 12);
    ctx.fillRect(-300 + ctx.measureText('  sorry').width + 8, -12, 15, 32);
  } else if (label === '2028') {   // a molecule not yet drawn: axes and a scale bar
    const o = [-120, 120];
    ctx.beginPath(); ctx.moveTo(o[0], o[1]); ctx.lineTo(o[0] + 300, o[1]); ctx.moveTo(o[0], o[1]); ctx.lineTo(o[0], o[1] - 240); ctx.moveTo(o[0], o[1]); ctx.lineTo(o[0] - 150, o[1] + 90); ctx.stroke();
    ctx.font = type(24); ctx.fillText('x', o[0] + 312, o[1] + 8); ctx.fillText('y', o[0] - 8, o[1] - 252); ctx.fillText('z', o[0] - 172, o[1] + 110);
    ctx.beginPath(); ctx.moveTo(130, 190); ctx.lineTo(290, 190); ctx.moveTo(130, 180); ctx.lineTo(130, 200); ctx.moveTo(290, 180); ctx.lineTo(290, 200); ctx.stroke();
    ctx.fillText('10 Å', 180, 230);
  } else if (label === '2029') {   // a sky not yet mapped: a reticle on an empty field
    ctx.beginPath(); ctx.arc(0, 30, 130, 0, 7); ctx.stroke();
    ctx.lineWidth = 1.6; ctx.beginPath(); ctx.arc(0, 30, 60, 0, 7);
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { ctx.moveTo(dx * 20, 30 + dy * 20); ctx.lineTo(dx * 175, 30 + dy * 175); }
    ctx.stroke(); ctx.font = type(22); ctx.fillText('RA', 186, 38); ctx.fillText('Dec', -18, -158);
  } else if (label === '2030') {   // a melody not yet written: five lines and a bar line
    ctx.lineWidth = 1.8; ctx.beginPath(); for (let l = 0; l < 5; l++) { ctx.moveTo(-320, -20 + l * 22); ctx.lineTo(320, -20 + l * 22); }
    for (const x of [-320, 10, 320]) { ctx.moveTo(x, -20); ctx.lineTo(x, 68); } ctx.stroke();
  } else if (label === '2031') {   // a relay with no battery yet, its contact open, waiting to be part of the line
    ctx.save(); ctx.translate(-30, 40); ctx.scale(1.25, 1.25); drawRelay(ctx, { reveal: [1, 1, 1, 0], closed: 0, ink: '#4A4A52', lw: 2.2, terms: true }); ctx.restore();
    ctx.font = mono(30); ctx.fillText('K∞', 150, 190);
  } else if (label === '2032') {   // and the last page: only a horizon
    ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-330, 120); ctx.lineTo(330, 120); ctx.stroke();
  }
  ctx.restore();
}
// drop: 0 still in the air (bigger, fainter, long soft shadow), 1 landed
export function drawBlank(ctx, label, o = {}) {
  const d = o.drop ?? 1, lift = 1 - ease.out(d);
  ctx.save(); ctx.globalAlpha *= clamp(d * 3); ctx.scale(1 + 0.12 * lift, 1 + 0.12 * lift);
  ctx.shadowColor = 'rgba(30,24,16,0.3)'; ctx.shadowBlur = 26 + 34 * lift; ctx.shadowOffsetY = 12 + 46 * lift;
  ctx.fillStyle = FUT_PAPER[label] ?? PAPER.us; ctx.fillRect(-SW / 2, -SH / 2, SW, SH); ctx.shadowColor = 'transparent';
  ctx.beginPath(); ctx.rect(-SW / 2, -SH / 2, SW, SH); ctx.clip();
  if (o.R) { ctx.save(); ctx.translate(-960, -540); o.R.stage.paperTiles(ctx, { x: 960, y: 540, z: 1, r: 0 }, 'print', label === '2032' ? 0.3 : 0.5); ctx.restore(); }
  if (label === '2032') {   // the last page is the warmest: morning on it, from one side
    const g = ctx.createLinearGradient(-SW / 2, 0, SW / 2, 0); g.addColorStop(0, 'rgba(252,236,200,0)'); g.addColorStop(1, 'rgba(252,226,170,0.55)');
    ctx.fillStyle = g; ctx.fillRect(-SW / 2, -SH / 2, SW, SH);
  }
  ctx.strokeStyle = 'rgba(110,130,150,0.35)'; ctx.lineWidth = 1.2; ctx.beginPath();
  for (let y = -SH / 2 + 90; y < SH / 2; y += 52) { if (label === '2030' && y > -40 && y < 120) continue; ctx.moveTo(-SW / 2 + 30, y); ctx.lineTo(SW / 2 - 30, y); } ctx.stroke();
  futureSketch(ctx, label, d);
  ctx.restore();
  ctx.save(); ctx.globalAlpha *= clamp(d * 3) * 0.7; ctx.fillStyle = 'rgb(40,36,30)'; ctx.font = '20px "Courier Prime"'; ctx.textAlign = 'right';
  ctx.fillText(label, SW / 2 - 18, SH / 2 - 16); ctx.restore();
}
