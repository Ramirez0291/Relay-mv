// P2 moth — Harvard, 9 Sept 1947. A pencil relay that cannot close; the moth in its
// contacts as a graphite rubbing; the tape; the log entry (handwriting slot); the page
// turns and leaves a grey ghost behind. Then the dark comes up under the line.
import { clamp, lerp, ease, smooth, spline, noise1 } from '../core.js';
import { makePath, drawSignal, decay } from '../line.js';
import { drawRelay, relayXform } from '../schem.js';
import { ledgerRules, pencil, drawMothRubbing, drawTape, PENCIL, graphite } from '../props/ledger.js';
import { inkPlaceholder } from '../ink.js';
import { humLine } from './p03_hum.js';
import { camLerp } from '../stage.js';

const PAPER = '#ECE7DC', K = relayXform(1090, 450, 1.8, 0);
const MOTH = K.toWorld([112, -66]);
let WIRE, WIRE2, WIRE_R;
const SLOTS = {
  log1545: { text: '1545   Relay #70 Panel F\n          (moth) in relay.', x: 250, y: 236 },
  logfirst: { text: 'First actual case of bug being found.', x: 520, y: 846 },
};

export default {
  id: 'moth',
  window: tl => [tl.barT(24), tl.barT(32)],
  cuts: tl => [],
  setup() {
    WIRE = makePath([[-60, 540], [K.in[0], 540]]);
    WIRE_R = makePath([[K.in[0], 540], [1990, 540]]);
    WIRE2 = makePath(spline([[-60, 540], [700, 538], [1400, 543], [1990, 540]], 20));
  },
  draw(ctx, t, R) {
    const tl = R.tl, b0 = tl.barT(24);
    const beats = i => tl.beatT(Math.round(tl.beatAt(b0)) + i);
    const tMoth = tl.word('v1-6', 1).start, tTape = tl.word('v1-7', 1).start, tGhost = tl.word('v1-8', 2).start;
    const tTurn = tl.word("v1-8", 0).start + 0.1, turnD = 1.55, tDark = tl.barT(31), tEnd = tl.barT(32);
    const cam = camera(t, tl, b0, tMoth, tTape, tTurn);
    R.stage.paper(ctx, cam, 'ledger');
    const turn = ease.io(clamp((t - tTurn) / turnD));
    R.stage.with(ctx, cam, () => {
      if (turn > 0) pageTwo(ctx, t, R, tGhost, tTurn);
      if (turn <= 0) pageOne(ctx, t, R, beats, tMoth, tTape);
    });
    if (turn > 0 && turn < 1) {
      const pg = sheet(ctx);
      const pc = pg.getContext('2d'); pc.setTransform(ctx.__base); pc.__base = ctx.__base;
      R.stage.paper(pc, cam, 'ledger'); R.stage.with(pc, cam, () => pageOne(pc, t, R, beats, tMoth, tTape));
      curlDraw(ctx, pg, turn);
    }
    // the dark comes up under the line in the last bar
    const dk = smooth(tDark, tEnd - 0.12, t);
    if (dk > 0) {
      R.stage.darkSheet(ctx, dk, 1);
      // from here the line is the hum's line, in screen space, so P3 opens on exactly this frame
      const h = humLine(t, R.tl, { mode: () => 2, tautFrom: 1e9, tautTo: 1e9 + 1 });
      ctx.save(); ctx.globalAlpha = smooth(tDark, tDark + 0.6, t);
      drawSignal(ctx, h.path, { strength: h.strength, t, seed: 61, paper: '#24211D', wob: 3, fadeMin: 0.3 }); ctx.restore();
    }
  },
  post: () => ({ vignette: 0.5, grain: 0.085 }),
};

function pageOne(ctx, t, R, beats, tMoth, tTape) {
  const tl = R.tl;
  ledgerRules(ctx, -40, 0, 1960, 1080);
  dayLines(ctx, R);
  // the line arrives weakened from 1804: full as 1804 handed it over, then it sags over the first beat
  const arrive = ease.io(clamp((t - beats(0)) / 0.6));
  drawSignal(ctx, WIRE, { strength: s => lerp(1, decay(s, 1200), arrive), t, seed: 51, paper: PAPER });
  // the stretch past the coil fades once the relay is drawn across it
  const fr = 1 - ease.io(clamp((t - beats(0)) / (beats(4) - beats(0))));
  if (fr > 0.02) drawSignal(ctx, WIRE_R, { strength: s => lerp(1, decay(s + 1040, 1200), arrive) * fr, fadeMin: lerp(0.3, 0, arrive), t, seed: 52, paper: PAPER, shadow: arrive < 0.5 });
  // pencil relay drawn one part per beat; it keeps trying to close and cannot
  const rv = [0, 1, 2, 3].map(i => ease.io(clamp((t - beats(i)) / 0.38)));
  let closed = 0;
  for (let i = 4; i < 26; i++) { const b = beats(i); if (t > b && b < tTape) closed = Math.max(closed, (b < tMoth ? 0.55 : 0.25) * Math.exp(-(t - b) * 13)); }
  pencil(ctx, c => { c.save(); K.apply(c); drawRelay(c, { reveal: rv, closed, ink: graphite(c), lw: 2.3, plus: true, terms: false, hand: 0.35, seed: 70 }); c.restore(); });
  // the moth, rubbed up out of the contact gap
  const mu = clamp((t - tMoth) / 1.1);
  drawMothRubbing(ctx, MOTH[0], MOTH[1] + 8, 0.8, mu, { rot: -0.18, color: graphite(ctx) });
  drawTape(ctx, MOTH[0] + 4, MOTH[1] + 10, 300, 140, -0.12, clamp((t - tTape) / 0.28));
  // the log entry: handwriting slots
  const tTurn = tl.word('v1-8', 0).start + 0.1;
  writeSlot(ctx, R, 'log1545', t, tl.barT(27) + tl.beat * 0.5, tl.barT(28) + tl.beat * 1.6);
  writeSlot(ctx, R, 'logfirst', t, tl.word('v1-7', 5).start + 0.2, tTurn - 0.7);   // finished, with a breath, before the page turns
  // and the rest of the day goes on in the same hand, quickly, before the page turns (the log's real order)
  dayLine(ctx, R, 'log1630', t, tTurn - 0.68, tTurn - 0.22, [140, 914, 712, 70], 0.8);
  dayLine(ctx, R, 'log1700', t, tTurn - 0.3, tTurn + 0.12, [160, 984, 560, 76], 0.8);
}

// the same page, earlier that day (real lines cut from NH 96566-KN): already written when we arrive
function dayLines(ctx, R) {
  if (!R.ink) return;
  if (R.ink.has('log1100')) R.ink.draw(ctx, 'log1100', 9, [100, 36, 1488, 80], { alpha: 0.62 });
  if (R.ink.has('log1525')) R.ink.draw(ctx, 'log1525', 9, [118, 110, 1280, 74], { alpha: 0.45 });   // a lighter pencil in the original too
}
function dayLine(ctx, R, slot, t, a, b, rect, alpha) {
  if (!R.ink?.has(slot) || t < a) return;
  R.ink.draw(ctx, slot, (t - a) / (b - a) * R.ink.items[slot].span, rect, { alpha });
}

function writeSlot(ctx, R, slot, t, a, b) {
  const s = SLOTS[slot];
  // a real capture is sped up to finish inside its window (unless the manifest sets its own speed)
  if (R.ink?.has(slot)) { const it = R.ink.items[slot]; R.ink.draw(ctx, slot, (t - a) * (it.speed ?? Math.max(1, it.span / (b - a))), it.rect ?? [s.x - 20, s.y - 60, 1300, 160]); return; }
  inkPlaceholder(ctx, s.text, s.x, s.y, (t - a) / (b - a), { slot, color: PENCIL, font: 'italic 38px "EB Garamond"', lh: 52 });
}

function pageTwo(ctx, t, R, tGhost, tTurn) {
  ledgerRules(ctx, -40, 0, 1960, 1080);
  drawSignal(ctx, WIRE2, { strength: 0.55, t, seed: 61, paper: PAPER, wob: 6 });   // weakened, but still copper: it carries on into the dark
  // the first ghost: what the rubbing left on the next page
  const a = 0.55 * smooth(tTurn + 0.3, tGhost + 0.6, t) * (1 - smooth(tGhost + 1.6, tGhost + 3.6, t) * 0.5);
  ctx.save();
  ctx.translate(MOTH[0], MOTH[1]); ctx.scale(-1, 1); ctx.translate(-MOTH[0], -MOTH[1]);
  drawMothRubbing(ctx, MOTH[0] + 2, MOTH[1] + 10, 0.8, 1, { rot: -0.18, alpha: a * 0.7, color: graphite(ctx), seed: 71 });
  drawMothRubbing(ctx, MOTH[0], MOTH[1] + 8, 0.8, 1, { rot: -0.18, alpha: a * 1.0, color: graphite(ctx) });
  ctx.restore();
}

function camera(t, tl, b0, tMoth, tTape, tTurn) {
  const still = 1 - smooth(tl.barT(31) - 0.6, tl.barT(31), t);
  const d = (k) => ({ x: k[0] + 2 * noise1(t * 0.6, 81) * still, y: k[1] + 2 * noise1(t * 0.5, 82) * still, z: k[2], r: k[3] ?? 0 });
  const keys = [
    [b0, [960, 540, 1.0]], [tl.barT(25), [980, 530, 1.06]],
    [tMoth - 0.25, [1120, 460, 1.5, -0.01]], [tMoth + 0.35, [MOTH[0] - 20, MOTH[1] + 10, 2.3, -0.025]],
    [tMoth + 1.4, [MOTH[0], MOTH[1] + 20, 2.42, -0.03]], [tl.barT(27) + 0.4, [930, 420, 1.12, 0]],
    [tTape - 0.3, [1000, 410, 1.2, 0]], [tTape + 0.2, [1010, 400, 1.24, 0.005]],   // wide enough that the log's own line stays in frame while the tape goes on
    [tTape + 1.2, [1000, 520, 1.04, 0]], [tTurn, [960, 540, 1.0, 0]], [tl.barT(31), [MOTH[0] - 200, 540, 1.12, 0]],   // the line lands on screen y = 540, where the hum takes it
  ];
  for (let i = 1; i < keys.length; i++) if (t <= keys[i][0]) {
    const [ta, A] = keys[i - 1], [tb, B] = keys[i], u = ease.io(clamp((t - ta) / (tb - ta)));
    return d([lerp(A[0], B[0], u), lerp(A[1], B[1], u), Math.exp(lerp(Math.log(A[2]), Math.log(B[2]), u)), lerp(A[3] ?? 0, B[3] ?? 0, u)]);
  }
  const L = keys[keys.length - 1][1]; return d(L);
}

// the leaf rolls from the right edge over an imaginary cylinder; behind the roll, page two
let PG = null;
function sheet(ctx) { const c = ctx.canvas; if (!PG || PG.width !== c.width || PG.height !== c.height) { PG = document.createElement('canvas'); PG.width = c.width; PG.height = c.height; } return PG; }
function curlDraw(ctx, pg, u) {
  const Wd = pg.width, Hd = pg.height, rad = Wd * 0.085, step = Math.max(2, Math.round(Wd / 480));
  const fold0 = lerp(Wd + rad * 1.2 + Hd * 0.12, -Wd * 0.62, u), slope = 0.22, NB = Math.ceil(Hd / 5), bh = Hd / NB;   // thin bands: the slant has no visible steps
  ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0);
  for (let b = 0; b < NB; b++) {
    // the fold runs on a slant: lower bands are further over (the bottom corner was lifted first)
    const y0 = Math.floor(b * bh), y1 = Math.ceil((b + 1) * bh), hh = y1 - y0, fold = fold0 - ((y0 + y1) / 2 - Hd / 2) * slope;
    if (fold > 0) ctx.drawImage(pg, 0, y0, Math.min(fold, Wd), hh, 0, y0, Math.min(fold, Wd), hh);
    for (let x = Math.max(0, fold); x < Math.min(Wd, fold + Math.PI * rad); x += step) {
      const a = (x - fold) / rad; if (a > Math.PI / 2) continue;
      const dx = fold + rad * Math.sin(a), w = step * Math.max(0.05, Math.cos(a));
      ctx.drawImage(pg, x, y0, step, hh, dx, y0, w + 0.6, hh);
      ctx.fillStyle = `rgba(40,34,26,${0.32 * Math.sin(a)})`; ctx.fillRect(dx, y0, w + 0.6, hh);
    }
    const backLen = Math.max(0, Wd - (fold + Math.PI * rad / 2));
    if (backLen > 0) {
      const xr = fold + rad, xl = Math.max(0, xr - backLen);
      // the leaf's shadow on the page still lying flat, then the back of the leaf itself
      const sh = ctx.createLinearGradient(xl - 40, 0, xl, 0); sh.addColorStop(0, 'rgba(30,25,18,0)'); sh.addColorStop(1, 'rgba(30,25,18,0.22)');
      ctx.fillStyle = sh; ctx.fillRect(Math.max(0, xl - 40), y0, Math.min(40, xl), hh);
      const g = ctx.createLinearGradient(xl, 0, xr, 0); g.addColorStop(0, 'rgb(238,233,221)'); g.addColorStop(0.75, 'rgb(222,216,202)'); g.addColorStop(1, 'rgb(190,183,168)');
      ctx.fillStyle = g; ctx.fillRect(xl, y0, xr - xl, hh);
      ctx.save(); ctx.globalAlpha = 0.17; ctx.translate(xr, 0); ctx.scale(-1, 1);
      ctx.drawImage(pg, fold + Math.PI * rad / 2, y0, xr - xl, hh, 0, y0, xr - xl, hh); ctx.restore();
    }
    const sg = ctx.createLinearGradient(fold + rad, 0, fold + rad * 3, 0); sg.addColorStop(0, 'rgba(30,25,18,0.32)'); sg.addColorStop(1, 'rgba(30,25,18,0)');
    ctx.fillStyle = sg; ctx.fillRect(fold + rad, y0, rad * 2, hh);
  }
  ctx.restore();
}
