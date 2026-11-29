// P10 break. First the four eras land on one pile, face up, each carrying what it carried; seen
// edge-on a pile of paper is a line, and the camera goes into that edge until paper fills the frame.
// Then pure percussion: sixteenth-note cuts between close-ups of the materials while the copper line
// holds its height through every cut (mean brightness held; no full-frame flashing).
// On "Now a cursor in the dark" everything fades to black except the cursor.
import { clamp, lerp, ease, smooth, rng } from '../core.js';
import { makePath, drawSignal, beatPulses } from '../line.js';
import { drawCard, weave } from '../props/loom.js';
import { ledgerRules, PENCIL, graphite, pencil, drawMothRubbing, drawTape } from '../props/ledger.js';
import { drawGrid, drawPrintedStone, ix, iy } from '../props/kifu.js';
import { drawRelay } from '../schem.js';
import { inkPlaceholder } from '../ink.js';
import { cursorBar } from './p09_relay2.js';
import { postmark } from './p07_fold.js';

const CARBON = '#171C29';
const SHEETS = [
  { era: 'card', w: 1100, h: 260, color: '#C9B48C', rot: -0.04, dx: -40 },
  { era: 'ledger', w: 900, h: 640, color: '#ECE7DC', rot: 0.05, dx: 10 },
  { era: 'kifu', w: 860, h: 860, color: '#F1F0EC', rot: -0.025, dx: -20 },
  { era: 'letter', w: 820, h: 560, color: '#F6F4EE', rot: 0.03, dx: 30 },
];
const PILE = [760, 540], BAND = 7, DIVE_Z = 40;
const bandY = i => PILE[1] - 1.5 * BAND + i * BAND;   // centre of sheet i's edge, edge-on
const PILE_MID = PILE[1];
let W, MOVES, SEQ, VAR = 0, FLIP = 1, ZM = 1, INK = null;

export default {
  id: 'break',
  window: tl => [tl.barT(80), tl.barT(86)],
  cuts: tl => { const a = tl.audio.break_parts.pure_percussion[0], out = []; for (let k = 0; k < 40; k++) out.push(a + k * tl.beat / 4); return out; },
  async setup(R) { W = weave(await R.json('stars')); MOVES = R.data.kifu.moves ?? R.data.kifu; SEQ = R.data.protein.seq; },
  draw(ctx, t, R) {
    const tl = R.tl, t0 = tl.barT(80), tP = tl.audio.break_parts.pure_percussion[0], tEnd = tl.barT(86);
    const tDark = tl.word('v3-1', 0).start - 0.05;
    const inMont = t >= tP - 0.05 && t < tDark;
    const cur = t < tP ? [lerp(960, 1420, ease.io(clamp((t - t0) / 1.2))), 540] : [lerp(2060, 960, ease.io(clamp((t - tDark) / (tEnd - tDark - 0.05)))), 540];
    const q = tl.beat / 4, k = Math.floor((t - tP) / q), stopK = Math.floor((tDark - tP) / q), kk = Math.min(k, stopK - 1);
    if (t < tP) stack(ctx, t, R, t0, tP);
    else montage(ctx, t, R, kk);
    // the copper line: screen space, the same height in every cut, a hair of offset per cut so it reads
    // as one wire threaded through different materials
    const dy = t < tP ? 0 : [0, 2, -2, 3, -1, 1, -3, 2][kk % 8];
    const dk = smooth(tDark, tDark + 0.85, t), shrink = smooth(tDark, tEnd - 0.1, t);
    if (dk > 0) { ctx.fillStyle = `rgba(5,6,7,${dk})`; ctx.fillRect(0, 0, 1920, 1080); }
    const path = makePath([[lerp(-80, cur[0] - 4, shrink), 540 + dy * (1 - dk)], [cur[0], 540]]);
    if (shrink < 0.999) drawSignal(ctx, path, { strength: 1, t, seed: 151, paper: dk > 0.5 ? '#050607' : t < tP ? CARBON : '#EEEBE4',
      shadow: t >= tP && dk < 0.5, pulses: dk > 0 ? [] : beatPulses(tl, t, t0, { amp: 14, speed: 1500, spread: 0.01 }) });
    if (!inMont) cursorBar(ctx, cur, t < tP ? 1 : smooth(tDark + 0.3, tEnd - 0.15, t), t, tl);
  },
  post: () => ({ vignette: 0.5, grain: 0.08 }),
};

// ---------------------------------------------------------------- the pile
function stack(ctx, t, R, t0, tP) {
  const tl = R.tl, lands = [t0, t0 + 3 * tl.beat, t0 + 6 * tl.beat, t0 + 8 * tl.beat];
  const tEdge = lands[3] + 0.32 + tl.beat / 2, edge = ease.io(clamp((t - tEdge) / 0.8));
  // the dive: zoom grows so the paper's share of the frame rises evenly (no sudden jump to bright)
  const dive = clamp((t - (tP - 0.62)) / 0.62), z = 1 + (DIVE_Z - 1) * Math.pow(dive, 1.5);
  // the sheets land on the same carbon ground P9 ended on (no jump in brightness at the cut)
  ctx.fillStyle = CARBON; ctx.fillRect(0, 0, 1920, 1080);
  R.stage.paperTiles(ctx, { x: 960, y: 540, z: 1, r: 0 }, 'dark', 0.25);
  ctx.save();
  // the dive: into the edge of the pile until its sheets fill the frame (montage cut 0 continues from here)
  const f = ease.io(dive); ctx.translate(960, 540); ctx.scale(z, z); ctx.translate(-lerp(960, PILE[0], f), -lerp(540, PILE_MID, f));
  SHEETS.forEach((s, i) => {
    const u = clamp((t - lands[i]) / 0.32); if (u <= 0) return;
    const drop = 1 - ease.out(u), h = lerp(s.h, BAND, edge), y = lerp(PILE[1], bandY(i), edge);
    ctx.save(); ctx.translate(PILE[0] + s.dx * (1 - edge), y - drop * (160 + 540 * drop)); ctx.rotate(s.rot * (1 - edge)); ctx.scale(1 + 0.08 * drop, 1 + 0.08 * drop);   // falls in from above the frame
    ctx.shadowColor = `rgba(0,0,0,${0.45 * (1 - edge)})`; ctx.shadowBlur = 20 + 30 * drop; ctx.shadowOffsetY = 8 + 30 * drop;
    ctx.fillStyle = s.color; ctx.fillRect(-s.w / 2, -h / 2, s.w, h); ctx.shadowColor = 'transparent';
    if (edge > 0.3) edgeBand(ctx, s, i, h, edge, R, z);
    if (edge < 0.6) { ctx.globalAlpha = 1 - edge / 0.6; ctx.beginPath(); ctx.rect(-s.w / 2, -h / 2, s.w, h); ctx.clip(); ctx.scale(1, h / s.h); face(ctx, s, R); }
    ctx.restore();
  });
  ctx.restore();
}

// a sheet seen on its edge: a lit top lip, a shadowed underside, fibres
function edgeBand(ctx, s, i, h, edge, R, zoom = 1) {
  const a = clamp((edge - 0.3) / 0.7);
  ctx.save(); ctx.beginPath(); ctx.rect(-s.w / 2, -h / 2, s.w, h); ctx.clip();
  const tile = R.stage.tiles[['rag', 'ledger', 'print', 'now'][i]];
  ctx.globalAlpha = 0.9 * a; ctx.drawImage(tile, -s.w / 2, -h / 2 - 40, s.w, 80 + h);
  ctx.globalAlpha = a;
  const g = ctx.createLinearGradient(0, -h / 2, 0, h / 2);
  g.addColorStop(0, 'rgba(255,252,240,0.6)'); g.addColorStop(0.25, 'rgba(255,252,240,0.12)'); g.addColorStop(0.75, 'rgba(30,25,18,0.03)'); g.addColorStop(1, 'rgba(30,25,18,0.2)');
  ctx.fillStyle = g; ctx.fillRect(-s.w / 2, -h / 2, s.w, h);
  // the cut edge is never clean: fine irregular nicks along the lip (only while they are hairline on screen)
  if (zoom < 3) { const r = rng(51 + i); ctx.fillStyle = 'rgba(40,32,22,0.18)';
    for (let x = -s.w / 2; x < s.w / 2; x += 3 + r() * 9) ctx.fillRect(x, -h / 2 + h * (0.2 + 0.6 * r()), 0.5 + r() * 1.2, h * 0.08); }
  if (zoom > 6) {
    // up close: the hard lit lip, the dark gap under each sheet, and the fibres of the cut face (only those in view)
    const px = 1 / zoom, vis = 1100 / zoom, x0 = Math.max(-s.w / 2, -vis), x1 = Math.min(s.w / 2, vis);
    ctx.fillStyle = `rgba(255,253,246,${0.75 * a})`; ctx.fillRect(-s.w / 2, -h / 2, s.w, 2.5 * px);
    ctx.fillStyle = `rgba(32,26,20,${0.55 * a})`; ctx.fillRect(-s.w / 2, h / 2 - 3 * px, s.w, 3 * px);
    const r = rng(300 + i);
    for (let x = x0; x < x1; x += (1.5 + r() * 5) * px) {
      const y = -h / 2 + h * (0.12 + 0.76 * r()), l = h * (0.05 + 0.2 * r()), dark = r() < 0.5;
      ctx.fillStyle = dark ? `rgba(60,48,34,${0.16 * a})` : `rgba(255,252,244,${0.3 * a})`;
      ctx.fillRect(x, y, (0.8 + r()) * px, l);
    }
  }
  ctx.restore();
}

// each era's face, carrying what it carried in the film
function face(ctx, s, R) {
  if (s.era === 'card') drawCard(ctx, 0, 0, W, 3, { color: s.color });
  if (s.era === 'ledger') {
    ledgerRules(ctx, -s.w / 2, -s.h / 2, s.w / 2, s.h / 2);
    ctx.save(); ctx.translate(-150, 60); ctx.scale(1.15, 1.15); pencil(ctx, c => drawRelay(c, { closed: 0, plus: true, ink: graphite(c), hand: 0.35, lw: 2.2, terms: false, seed: 70 })); ctx.restore();
    drawMothRubbing(ctx, 215, -40, 0.75, 1, { rot: -0.18, color: graphite(ctx) });
    drawTape(ctx, 215, -40, 230, 96, -0.1, 1, { alpha: 0.95 });
    logText(ctx, R, 'log1545', '1545   Relay #70 Panel F\n          (moth) in relay.', -400, -215, 0.7);
    logText(ctx, R, 'logfirst', 'First actual case of bug being found.', -230, 262, 0.7);
  }
  if (s.era === 'kifu') {
    ctx.save(); ctx.scale(0.9, 0.9); drawGrid(ctx, 0, 30, { header: true });
    MOVES.slice(0, 36).forEach((m, i) => {
      const x = ix(0, m[1]), y = iy(30, m[2]);
      ctx.beginPath(); ctx.arc(x, y, 17, 0, 7);
      if (m[0] === 'B') { ctx.fillStyle = '#2A2A30'; ctx.fill(); } else { ctx.fillStyle = s.color; ctx.fill(); ctx.strokeStyle = '#2A2A30'; ctx.lineWidth = 1.6; ctx.stroke(); }
      ctx.fillStyle = m[0] === 'B' ? s.color : '#2A2A30'; ctx.font = `italic ${i > 8 ? 17 : 20}px "EB Garamond"`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(String(i + 1), x, y + 1);
    });
    drawPrintedStone(ctx, ix(0, 14), iy(30, 9), 37, { k: 1 });
    ctx.restore();
  }
  if (s.era === 'letter') {
    const at = i => { const r = Math.floor(i / 26), c0 = i % 26, c = r % 2 ? 25 - c0 : c0; return [-350 + c * 28, -170 + r * 84]; };
    ctx.save(); ctx.fillStyle = 'rgba(22,22,26,0.82)'; ctx.font = 'italic 21px "EB Garamond"'; ctx.textAlign = 'center';
    for (let i = 0; i < SEQ.length; i++) { const p = at(i); ctx.fillText(SEQ[i], p[0], p[1]); }
    ctx.strokeStyle = 'rgba(184,115,51,0.85)'; ctx.lineWidth = 2.2; ctx.lineJoin = 'round'; ctx.beginPath();
    for (let i = 0; i < SEQ.length; i++) { const p = at(i); i ? ctx.lineTo(p[0], p[1] + 12) : ctx.moveTo(p[0], p[1] + 12); }
    ctx.stroke(); ctx.restore();
    for (const y of [-s.h / 2 + s.h / 3, -s.h / 2 + 2 * s.h / 3]) { ctx.fillStyle = 'rgba(0,0,0,0.05)'; ctx.fillRect(-s.w / 2, y - 1, s.w, 2); }
    postmark(ctx, 260, 205, 1, 1, 0.75, 0.75);
  }
}

function logText(ctx, R, slot, text, x, y, sc) {
  if (R.ink?.has(slot)) { R.ink.draw(ctx, slot, 1e9, [x - 20 * sc, y - 60 * sc, 1300 * sc, 160 * sc]); return; }
  inkPlaceholder(ctx, text, x, y, 1, { color: PENCIL, font: `italic ${Math.round(38 * sc)}px "EB Garamond"`, lh: 52 * sc, tag: false, alpha: 0.8 });
}

// ---------------------------------------------------------------- pure percussion
// one cut per sixteenth; every shot is paper seen close, light overall, dark marks kept small so the
// mean brightness barely moves from cut to cut
const KINDS = ['edge', 'holes', 'rules', 'grid', 'letter', 'moth', 'weave', 'postmark'];
const ORDER = [0, 1, 2, 3, 4, 5, 6, 7, 1, 3, 0, 5, 2, 7, 4, 6, 3, 1, 5, 0, 6, 2, 4, 7, 1, 5, 3, 0, 7, 2, 6, 4, 0, 3, 1, 5, 2, 6, 4, 7];
function montage(ctx, t, R, k) {
  const kind = KINDS[ORDER[k % ORDER.length]], r = rng(1000 + k);
  const pass = ORDER.slice(0, k).filter(o => o === ORDER[k % ORDER.length]).length;
  VAR = pass % 3; FLIP = pass >= 3 ? -1 : 1; ZM = [1, 1.25, 0.85, 1.5, 1.1][pass % 5];   // which pass of this material
  if (kind === 'edge') return edgeMacro(ctx, R, k === 0 ? 0 : (r() - 0.5) * 300, k === 0 ? 1 : 0.8 + r() * 0.5);
  const era = { holes: 'rag', rules: 'ledger', grid: 'print', letter: 'now', moth: 'ledger', weave: 'rag', postmark: 'now' }[kind];
  // bases tuned so every material lands near the same mean brightness (measured: tools/film.cjs --lum)
  const base = { holes: '#E9DDC4', rules: '#EAE5DA', grid: '#ECEBE6', letter: '#E7E3D9', moth: '#EAE5DA', weave: '#EFE7D6', postmark: '#ECE9E2' }[kind];
  ctx.fillStyle = base; ctx.fillRect(0, 0, 1920, 1080);
  // fibres: one tile, magnified, never tiled at this scale (mirror seams would show)
  const tz = 2.2 + r() * 1.4; ctx.save(); ctx.globalAlpha = 0.85; ctx.translate(960, 540); ctx.rotate((r() - 0.5) * 0.4);
  ctx.drawImage(R.stage.tiles[era], -512 * tz + (r() - 0.5) * 200, -512 * tz + (r() - 0.5) * 200, 1024 * tz, 1024 * tz); ctx.restore();
  let z = 2.4 + r() * 2.2, ox = (r() - 0.5) * 260, oy = (r() - 0.5) * 120, rot = (r() - 0.5) * 0.22;
  // the letter's writing sits right on the copper line that runs through every cut (it is its chain)
  if (kind === 'letter') { z = 2.6 + 0.8 * VAR; rot = 0; oy = 0; }
  // a later pass may come mirrored, but never anything with writing on it
  const mirror = ['holes', 'weave', 'moth'].includes(kind) ? FLIP : 1;
  ctx.save(); ctx.translate(960 + ox, 540 + oy); ctx.rotate(rot); ctx.scale(z * ZM * mirror, z * ZM);
  INK = R.ink;
  ({ holes: macroHoles, rules: macroRules, grid: macroGrid, letter: macroLetter, moth: macroMoth, weave: macroWeave, postmark: macroPostmark })[kind](ctx, r);
  ctx.restore();
}

function edgeMacro(ctx, R, ox, zMul) {
  ctx.fillStyle = '#E4DACA'; ctx.fillRect(0, 0, 1920, 1080);
  const z = DIVE_Z * zMul;
  ctx.save(); ctx.translate(960 + ox, 540); ctx.scale(z, z); ctx.translate(-PILE[0], -PILE_MID);
  SHEETS.forEach((s, i) => { ctx.save(); ctx.translate(PILE[0], bandY(i)); ctx.fillStyle = s.color; ctx.fillRect(-s.w / 2, -BAND / 2, s.w, BAND); edgeBand(ctx, s, i, BAND, 1, R, z); ctx.restore(); });
  ctx.restore();
}

function macroHoles(ctx, r) {
  // pressboard with punched holes, close: through each hole the dark under the card, the board's
  // thickness lit on the far wall, a pale burr where the punch went through
  const row = r() < 0.5 ? 0 : 1;
  for (let i = 0; i < 6; i++) {
    if ((i + row) % 3 === 2) continue;   // a pattern, not a grid: some positions unpunched
    const x = -150 + i * 58, y = -26 + ((i + row) % 2) * 52, hr = 15;
    ctx.fillStyle = '#1F1812'; ctx.beginPath(); ctx.arc(x, y, hr, 0, 7); ctx.fill();
    ctx.save(); ctx.beginPath(); ctx.arc(x, y, hr, 0, 7); ctx.clip();
    ctx.fillStyle = '#8A7150'; ctx.beginPath(); ctx.arc(x, y, hr, 0, 7); ctx.arc(x + 1.5, y + 5.5, hr, 0, 7, true); ctx.fill('evenodd');
    ctx.restore();
    ctx.strokeStyle = 'rgba(255,246,222,0.6)'; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.arc(x, y, hr + 0.8, Math.PI * 0.15, Math.PI * 0.85); ctx.stroke();
    ctx.strokeStyle = 'rgba(60,44,28,0.35)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(x, y, hr + 1.6, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke();
  }
  // pressboard speckle
  ctx.fillStyle = 'rgba(90,66,40,0.18)'; for (let k = 0; k < 120; k++) ctx.fillRect(-260 + r() * 520, -160 + r() * 320, 0.6 + r() * 1.4, 0.4 + r());
}

function macroRules(ctx, r) {
  ledgerRules(ctx, -400, -300, 400, 300);
  pencil(ctx, c => {
    c.lineWidth = 1.6;
    if (VAR === 0) {   // the open contact, its terminals and numbers
      c.beginPath(); c.moveTo(-230, 46); c.lineTo(-40, 46); c.lineTo(120, 8); c.stroke();
      c.beginPath(); c.arc(-40, 46, 4.5, 0, 7); c.fill(); c.beginPath(); c.arc(150, 46, 4.5, 0, 7); c.fill();
      c.beginPath(); c.moveTo(150, 46); c.lineTo(300, 46); c.stroke();
      c.font = 'italic 22px "EB Garamond"'; c.fillText('11', -52, 26); c.fillText('14', 140, 26);
    } else if (VAR === 1) {   // the coil, turn by turn
      c.beginPath(); for (let k = 0; k < 4; k++) c.arc(-120 + 60 * k, 40, 30, Math.PI, 2 * Math.PI); c.stroke();
      c.beginPath(); c.moveTo(-150, -10); c.lineTo(110, -10); c.moveTo(-150, -18); c.lineTo(110, -18); c.stroke();
    } else if (!INK?.has('log1545')) {   // the margin and the log's own hand
      c.font = 'italic 30px "EB Garamond"'; c.globalAlpha *= 0.9; c.fillText('1545   Relay #70', -190, 18);
    }
  }, { alpha: 0.85 });
  if (VAR === 2 && INK?.has('log1545')) INK.draw(ctx, 'log1545', 9, [-230, -40, 650, 100], { alpha: 0.9 });   // the log's own hand, close
}

function macroGrid(ctx) {
  ctx.strokeStyle = '#3A3A3A'; ctx.lineWidth = 1.3;
  for (let i = -5; i <= 5; i++) { ctx.beginPath(); ctx.moveTo(i * 46, -300); ctx.lineTo(i * 46, 300); ctx.moveTo(-300, i * 46); ctx.lineTo(300, i * 46); ctx.stroke(); }
  const stone = (x, y, n, black, hand) => {
    ctx.beginPath(); ctx.arc(x, y, black && !hand ? 21 : 17, 0, 7);
    if (black) { ctx.fillStyle = hand ? '#2A2A30' : '#161616'; ctx.fill(); } else { ctx.fillStyle = '#F1F0EC'; ctx.fill(); ctx.strokeStyle = '#2A2A30'; ctx.lineWidth = 1.6; ctx.stroke(); }
    ctx.fillStyle = black ? '#F1F0EC' : '#2A2A30'; ctx.font = hand ? 'italic 20px "EB Garamond"' : '700 22px "Courier Prime"'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(String(n), x, y + 1);
  };
  if (VAR === 0) { stone(92, -46, 37, true, false); stone(-92, 46, 38, false, true); }
  else if (VAR === 1) { stone(0, 0, 36, false, true); stone(46, 46, 37, true, false); stone(46, 0, 38, false, true); }
  else { stone(-46, -46, 14, false, true); stone(46, 92, 15, true, true); ctx.fillStyle = '#3A3A3A'; ctx.font = '17px "Courier Prime"'; ctx.textAlign = 'center'; ctx.fillText('P', 46, -270); ctx.fillText('10', -270, 4); }
}

function macroLetter(ctx, r) {
  // a stretch of the letter as it was: the letters over their copper chain (never letters on their own)
  const i0 = [8, 40, 71][VAR];
  ctx.fillStyle = 'rgba(22,22,26,0.85)'; ctx.font = 'italic 30px "EB Garamond"'; ctx.textAlign = 'center';
  for (let i = 0; i < 7; i++) ctx.fillText(SEQ[i0 + i], -138 + i * 46, -16);
  const g = ctx.createLinearGradient(0, 30, 0, 70); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(0.5, 'rgba(0,0,0,0.09)'); g.addColorStop(1, 'rgba(255,255,255,0.15)');
  ctx.fillStyle = g; ctx.fillRect(-400, 30, 800, 40);
}

function macroMoth(ctx) {
  ledgerRules(ctx, -400, -300, 400, 300);
  if (VAR === 0) { drawMothRubbing(ctx, 0, -10, 0.9, 1, { rot: -0.18, color: graphite(ctx) }); drawTape(ctx, 30, -10, 240, 100, -0.1, 1, { alpha: 0.9 }); }
  else if (VAR === 1) { ctx.save(); ctx.scale(1.3, 1.3); drawMothRubbing(ctx, -60, 10, 1, 1, { rot: -0.18, color: graphite(ctx) }); ctx.restore(); }   // closer on a wing
  else drawTape(ctx, 0, 0, 420, 150, -0.06, 1, { alpha: 1 });   // the tape's torn end over the ruled lines
}

function macroWeave(ctx) {
  // the 1804 cloth up close: pale silk ground, thin warps, copper weft picks every third row
  // (kept light: a dark cloth filling the frame would jump the mean brightness between cuts)
  ctx.fillStyle = '#F1EADA'; ctx.fillRect(-220, -170, 440, 340);
  for (let x = -216; x < 216; x += 9) { ctx.fillStyle = (x / 9) % 2 ? '#C7B195' : '#CFBA9F'; ctx.fillRect(x, -170, 1.8, 340); }
  for (let y = -165; y < 165; y += 10) {
    const pick = Math.round(y / 10) % 4 === 0;
    ctx.fillStyle = pick ? '#B87333' : 'rgba(244,236,218,0.9)';
    for (let x = -216; x < 216; x += 18) ctx.fillRect(x + (Math.round(y / 10) % 2 ? 9 : 0), y, pick ? 12 : 8, pick ? 5 : 4);
  }
}

function macroPostmark(ctx) { postmark(ctx, 0, 0, 1, 1, 1.4, 1.4); }
