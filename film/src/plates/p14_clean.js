// P14 clean — bridge, second half, inside the relay, in the long drum silence.
// The dirty line goes into the coil; what comes off the contact is a clean square wave.
// "Zero. One. Zero. One." are the four levels; from "Speak in the best of it" it keeps the beat,
// then speeds up with the snare build, and closes hard on the first "Relay!" of the last chorus.
import { clamp, lerp, ease, smooth, noise1, mixHex } from '../core.js';
import { makePath, drawSignal, COPPER } from '../line.js';

const INK = '#1C1C1E', PAPER = '#EEEBE4';
const COIL = { x0: 380, x1: 980, y: 640, r: 92 }, PIV = [380, 360], ARM = 700, CON = [1090, 360];
const HIGH = 360, LOW = 520, OX = 1120, SPEED = 300;
let DIRTY;

export default {
  id: 'clean',
  window: tl => [tl.barT(112), tl.word('fc-1', 0).start],
  cuts: tl => [tl.barT(112)],
  setup() { DIRTY = makePath([[-700, COIL.y + 20], [COIL.x0 - 40, COIL.y + 20], [COIL.x0, COIL.y]], 3); },
  draw(ctx, t, R) {
    const tl = R.tl, t0 = tl.barT(112);
    const Z = [tl.word('br-7', 0).start, tl.word('br-7', 1).start, tl.word('br-7', 2).start, tl.word('br-7', 3).start];
    const tBest = tl.word('br-8', 0).start, tBuild = tl.sil[3].end + 0.3, tRelay = tl.word('fc-1', 0).start, tTaut = tRelay - 0.7;
    // level changes: the four words, then every beat, then eighths, then sixteenths; the last 0.7 s held high and pulled taut
    const edges = [[Z[0], 0], [Z[1], 1], [Z[2], 0], [Z[3], 1]];
    let lv = 1;
    for (let b = Math.ceil(tl.beatAt(tBest)); tl.beatT(b) < tTaut - 0.02; b++) {
      const tb = tl.beatT(b), div = tb < tBuild ? 1 : tb < tBuild + 0.75 ? 2 : 4;
      for (let k = 0; k < div; k++) { const tk = tb + k * tl.beat / div; if (tk < tTaut - 0.02) edges.push([tk, (lv = 1 - lv)]); }
    }
    if (lv !== 1) edges.push([tTaut, 1]);
    const levelAt = tt => { let v = null; for (const [te, l] of edges) if (tt >= te) v = l; return v; };
    // the trace is written left to right like any record of a signal: it starts at terminal 14 on "Zero",
    // and its pen (a copper bead at the head) is always at the level the contact is at that moment
    const P = tt => SPEED * (tt + 0.8 * Math.max(0, tt - tBuild) ** 2 / (tRelay - tBuild));
    const xAt = tt => CON[0] + 30 + P(tt) - P(Z[0]);
    const lv0 = levelAt(t), closed = lv0 === null ? 0.12 * (1 + Math.sin(t * 9)) * 0.5 : lv0;
    const taut = ease.in(clamp((t - tTaut) / 0.55));
    const cam = camera(t, t0, Z, tBest, tBuild, tTaut, tRelay, xAt);
    R.stage.paper(ctx, cam, 'now');
    R.stage.with(ctx, cam, () => {
      // the dirty line arriving
      drawSignal(ctx, DIRTY, { strength: 1, t, seed: 201, paper: PAPER, color: mixHex(COPPER, '#2A221C', 0.45), jitter: 9, wMax: 5.8, wob: 10, core: false });
      coil(ctx, t);
      // armature, contact: open is 0, closed is 1
      const th = -0.2 * (1 - closed), tip = [PIV[0] + ARM * Math.cos(th), PIV[1] + ARM * Math.sin(th)];
      ctx.save(); ctx.strokeStyle = ctx.fillStyle = INK; ctx.lineCap = 'round'; ctx.lineWidth = 6;
      ctx.beginPath(); ctx.moveTo(PIV[0], PIV[1]); ctx.lineTo(tip[0], tip[1]); ctx.stroke();
      ctx.beginPath(); ctx.arc(PIV[0], PIV[1], 13, 0, 7); ctx.fill(); ctx.beginPath(); ctx.arc(CON[0], CON[1], 13, 0, 7); ctx.fill();
      ctx.setLineDash([16, 14]); ctx.lineWidth = 3.5; ctx.beginPath(); ctx.moveTo(700, COIL.y - (COIL.x1 - COIL.x0) / 12 - 46); ctx.lineTo(700, PIV[1] + (700 - PIV[0]) * Math.tan(th) + 12); ctx.stroke();
      ctx.restore();
      ctx.save(); ctx.fillStyle = INK; ctx.font = '22px "Courier Prime"'; ctx.textAlign = 'center'; ctx.fillText('14', CON[0], CON[1] - 30); ctx.restore();
      // the clean square wave, out of the contact
      if (t >= Z[0]) {
        const Y = l => lerp(l ? HIGH : LOW, HIGH, taut);
        const pts = [[CON[0], CON[1]], [CON[0], Y(0)]];   // "Zero": from the dot straight down to the low level
        for (const [te, l] of edges) {
          if (te > t) break;
          const x = xAt(te), py = pts[pts.length - 1][1], ny = Y(l);
          if (Math.abs(ny - py) > 0.5) pts.push([x, py], [x, ny]);
        }
        const head = [xAt(t), pts[pts.length - 1][1]];
        pts.push(head);
        if (taut > 0) pts.push([head[0] + 6000 * taut, head[1]]);   // pulled taut, the line shoots on ahead
        const clean = [pts[0]]; for (const q of pts.slice(1)) { const l = clean[clean.length - 1]; if (Math.hypot(q[0] - l[0], q[1] - l[1]) > 0.5) clean.push(q); }
        drawSignal(ctx, makePath(clean, 2), { strength: 1, t, seed: 202, paper: PAPER, wMax: 4.2, wob: 0 });
        if (taut < 1) { ctx.save(); ctx.globalAlpha = 1 - taut; ctx.fillStyle = COPPER; ctx.beginPath(); ctx.arc(head[0], head[1], 7, 0, 7); ctx.fill(); ctx.restore(); }
      }
    });
  },
  post: () => ({ vignette: 0.45, grain: 0.08 }),
};

// the coil as the drawing shows it, only very large: a row of turns over a two-line core
function coil(ctx, t) {
  ctx.save(); ctx.strokeStyle = INK; ctx.lineWidth = 5; ctx.lineCap = 'round';
  const n = 6, r = (COIL.x1 - COIL.x0) / (2 * n);
  ctx.beginPath(); ctx.moveTo(COIL.x0, COIL.y);
  for (let i = 0; i < n; i++) ctx.arc(COIL.x0 + r * (2 * i + 1), COIL.y, r, Math.PI, 2 * Math.PI);
  ctx.lineTo(COIL.x1 + 70, COIL.y); ctx.lineTo(COIL.x1 + 70, COIL.y + 120); ctx.stroke();
  for (const [w, y] of [[60, 0], [40, 16], [20, 32]]) { ctx.beginPath(); ctx.moveTo(COIL.x1 + 70 - w, COIL.y + 120 + y); ctx.lineTo(COIL.x1 + 70 + w, COIL.y + 120 + y); ctx.stroke(); }
  ctx.lineWidth = 4;
  for (const dy of [-r - 26, -r - 40]) { ctx.beginPath(); ctx.moveTo(COIL.x0, COIL.y + dy); ctx.lineTo(COIL.x1, COIL.y + dy); ctx.stroke(); }
  ctx.font = '22px "Courier Prime"'; ctx.fillStyle = INK; ctx.textAlign = 'center'; ctx.fillText('A1', COIL.x0 - 10, COIL.y + 40); ctx.fillText('A2', COIL.x1 + 34, COIL.y + 40);
  ctx.restore();
}

function camera(t, t0, Z, tBest, tBuild, tTaut, tRelay, xAt) {
  const d = [1.2 * noise1(t * 0.4, 211), 1.2 * noise1(t * 0.35, 212)];
  const u = ease.io(clamp((t - t0) / (Z[0] - t0 - 0.2)));
  let c = { x: lerp(560, 1150, u), y: lerp(620, 480, u), z: Math.exp(lerp(Math.log(1.7), Math.log(0.86), u)) };
  // relay and pen in one frame while the four words set the rule; from "Speak in the best of it" follow the pen
  const f = smooth(tBest - 0.4, tBest + 1.2, t);
  if (f > 0) { const hx = xAt(t) - 560; c = { x: lerp(c.x, Math.max(c.x, hx), f), y: lerp(c.y, 450, f), z: lerp(c.z, 0.92, f) }; }
  // the last 0.7 s: off the relay and onto the taut line, which ends level across the middle of the frame
  const g = ease.io(clamp((t - tTaut) / (tRelay - tTaut - 0.02)));
  c = { x: lerp(c.x, Math.max(c.x, CON[0] + 960 / 0.62 + 160), g), y: lerp(c.y, HIGH, g), z: Math.exp(lerp(Math.log(c.z), Math.log(0.62), g)) };
  return { x: c.x + d[0] * (1 - g), y: c.y + d[1] * (1 - g), z: c.z, r: 0 };
}
