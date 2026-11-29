// P0 open — intro. A weak line, a relay drawn in four strokes on four hits, the
// line regenerated; K2 the same rule at another scale; then a run of relays,
// one per bar, while paper and ink age toward 1804. Ends threading a card hole.
// On the wire: the first message on Morse's line (1844), as real dots and dashes. Each relay keys it
// out crisp; with distance it weakens and smears until the letters can't be read, and the next relay
// restores it. From bar 8 the relays rewind through history, one era per bar (props/eras.js).
import { clamp, lerp, ease, smooth, spline, noise1, hash } from '../core.js';
import { makePath, drawSignal, decay, beatPulses, morsePulses, morseLetters, morseSoft } from '../line.js';
import { ERAS, drawEra, drawEraStamp, MORSE } from '../props/eras.js';
import { drawRelay, relayXform, snap, drawSheetFrame } from '../schem.js';
import { eraInk, eraPaper } from '../stage.js';
import { drawCard, PEG, weave } from '../props/loom.js';

export const CARD0 = { x: 18550, y: 560 };   // shared with P1 (same world, same paper)
export const P0_END_CAM = { x: CARD0.x - 260, y: CARD0.y + 40, z: 1.2, r: 0 };

const K1 = relayXform(1100, 540, 1.7, 0), K2 = relayXform(4900, 520, 2.0, -0.06);
const KS = [];
// K3–K10: one per bar, but no two alike: uneven spacing, size, height and tilt, like copies made by different hands
const KX = [0, 1380, 3150, 4350, 6200, 7350, 9200, 10500], KSC = [1.12, 1.42, 1.0, 1.5, 1.22, 1.06, 1.38, 1.26], KDY = [0, -95, 60, -40, 110, -70, 35, 0];
for (let n = 3; n <= 10; n++) KS.push({ n, ...relayXform(7000 + KX[n - 3], 560 + KDY[n - 3], KSC[n - 3], 0.06 * hash(n * 7)) });

function wire(a, b, amp, seed, mid = 5) {
  const cp = [a, [a[0] + 70, a[1]]];
  for (let i = 1; i < mid; i++) { const u = i / mid; cp.push([lerp(a[0] + 70, b[0] - 70, u), lerp(a[1], b[1], u) + amp * noise1(i * 1.37, seed)]); }
  cp.push([b[0] - 70, b[1]], b);
  return makePath(spline(cp, 20));
}

let W8, S0, S1, S2, SN, S10, HOLE;
const DB = [[0.7071, '−3 dB'], [0.5, '−6 dB'], [0.3548, '−9 dB'], [0.2512, '−12 dB'], [0.1778, '−15 dB']];
export default {
  id: 'open',
  window: tl => [0, tl.barT(16)],
  cuts: tl => [...tl.hits.intro_group_1, ...tl.hits.intro_group_2, tl.barT(8)],
  async setup(R) {
    W8 = weave(await R.json('stars'));
    HOLE = PEG(CARD0.x, CARD0.y, -1);
    S0 = makePath(spline([[-420, 700], [40, 640], [420, 700], [760, 640], [K1.in[0] - 90, K1.in[1]], K1.in], 22));
    S1 = wire(K1.out, K2.in, 90, 4, 7);
    S2 = wire(K2.out, KS[0].in, 60, 9, 3);
    SN = KS.slice(0, -1).map((k, i) => wire(k.out, KS[i + 1].in, 30 + 60 * (0.5 + 0.5 * hash(i * 13 + 5)), 20 + i * 7, 3 + (i % 3)));
    S10 = makePath(spline([KS[7].out, [KS[7].out[0] + 90, KS[7].out[1]], [HOLE[0] - 140, HOLE[1] + 6], HOLE, [HOLE[0] + 60, HOLE[1]]], 20));
  },
  draw(ctx, t, R) {
    const tl = R.tl, g1 = tl.hits.intro_group_1, g2 = tl.hits.intro_group_2, tB = tl.barT(8), tE = tl.barT(16);
    const age = smooth(tB, tE - 1.2, t);                         // 0 now → 1 rag (1804)
    const paperHex = eraPaper('now', 'rag', age), ink0 = '#1C1C1E';
    const cam = camera(t, tl, g1, g2, tB, tE);
    const wm = cam.z < 1 ? Math.pow(cam.z, -0.6) : 1;
    R.stage.paper(ctx, cam, 'now', 'rag', age);
    if (age > 0) { ctx.save(); ctx.globalCompositeOperation = 'multiply'; ctx.fillStyle = `rgba(214,190,150,${0.35 * age})`; ctx.fillRect(0, 0, 1920, 1080); ctx.restore(); }
    R.stage.with(ctx, cam, () => {
      const L = (path, to, str, seed, extra = {}) => drawSignal(ctx, path, { to, strength: str, t, seed, paper: paperHex, fadeMin: 0.36, widthMul: wm, ...extra });
      // the weak line coming in, drawn by an invisible pen
      const U = tl.beat / 8, P = (t0, D, amp = 34, o = {}) => morsePulses(t, t0, MORSE, { unit: U, D, amp, ...o });
      // coming in from far away: the same message, smeared almost to a hum
      L(S0, ease.out(clamp(t / 1.45)), s => 0.5 * Math.exp(-s / 1500) + 0.06, 1, { wob: 9, pulses: P(-9, 1500, 34, { d0: 2400 }) });
      // K1 → K2: regenerated on 2.90, decaying as it runs
      if (t >= g1[3]) { L(S1, pen1(t, g1[3]), s => decay(s, 1050), 2, { pulses: P(g1[3], 1050) }); letters(ctx, S1, morseLetters(t, g1[3], MORSE, { unit: U }), S1.total * pen1(t, g1[3]), ink0); }
      if (t >= g2[3]) { L(S2, ease.out(clamp((t - g2[3]) / 0.9)), s => decay(s, 650), 3, { pulses: P(g2[3], 650, 30) }); letters(ctx, S2, morseLetters(t, g2[3], MORSE, { unit: U }), S2.total * ease.out(clamp((t - g2[3]) / 0.9)), ink0, 650); }
      SN.forEach((p, i) => { const tc = tl.barT(8 + i); if (t >= tc) L(p, ease.out(clamp((t - tc) / 0.75)), s => decay(s, 700), 4 + i, { pulses: P(tc, 700) }); });
      const t10 = tl.barT(15);
      if (t >= t10) L(S10, ease.io(clamp((t - t10) / (28.2 - t10))), s => decay(s, 900), 13, { pulses: P(t10, 900).filter(q => q.s < S10.total - 260) });
      // K1's sheet: border and zone marks come in with the first stroke, the title block with the title
      if (t >= g1[0] && cam.x < 6200) drawSheetFrame(ctx, K1.x - 520, K1.y - 300, K1.x + 560, K1.y + 360, { ink: ink0, alpha: 0.55 * ease.out(clamp((t - g1[0]) / 0.4)), title: t > g1[3] + tl.beat * 2.4 ? 'RELAY' : '', sub: 'K1 · coil A1–A2 · contact 11–14', sheet: 'SHEET 1' });
      // attenuation along the K1→K2 wire, marked as the pen passes (amplitude ratio → dB)
      if (t >= g1[3]) { const head = S1.total * pen1(t, g1[3]); for (const [v, lab] of DB) { const sd = -1050 * Math.log((v - 0.12) / 0.88); if (head < sd) break; const p = S1.at(sd), al = clamp((head - sd) / 120) * 0.75; ctx.save(); ctx.globalAlpha = al; ctx.strokeStyle = ctx.fillStyle = ink0; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(p.x, p.y + 16); ctx.lineTo(p.x, p.y + 44); ctx.moveTo(p.x - 6, p.y + 22); ctx.lineTo(p.x, p.y + 16); ctx.lineTo(p.x + 6, p.y + 22); ctx.stroke(); ctx.font = '24px "Courier Prime"'; ctx.textAlign = 'center'; ctx.fillText(lab, p.x, p.y + 72); ctx.restore(); } }
      // relays
      const part = (hits, i, d) => ease.out(clamp((t - hits[i]) / d));
      const rv1 = [part(g1, 0, 0.2), part(g1, 1, 0.2), part(g1, 2, 0.16), part(g1, 3, 0.08)];
      const title = 'RELAY', nT = clamp(Math.floor((t - (g1[3] + tl.beat)) / (tl.beat / 4)) + 1, 0, 5);
      place(ctx, K1, { reveal: rv1, closed: snap(t, g1[3]), ink: ink0, label: 'K1', plus: true, title: title.slice(0, nT), titleAlpha: 1, wm });
      const rv2 = [part(g2, 0, 0.18), part(g2, 1, 0.18), part(g2, 2, 0.14), part(g2, 3, 0.08)];
      if (t >= g2[0]) place(ctx, K2, { reveal: rv2, closed: snap(t, g2[3]), ink: ink0, label: 'K2', plus: true, wm });
      KS.forEach((k, i) => {
        if (cam.x < k.x - 2200 || cam.x > k.x + 2200) return;
        eraStation(ctx, t, tl, k, i, wm);
      });
      // the first card of the 1804 chain, already in frame before "Lyon"
      if (cam.x > CARD0.x - 2600) drawCard(ctx, CARD0.x, CARD0.y, W8, 0, { color: '#C9B48C' });
    });
  },
  post: t => ({ vignette: 0.5, grain: 0.085 }),
};

// one era's device on the run: inked as the camera comes up on it, fired on its bar, its year beside it
function eraStation(ctx, t, tl, k, i, wm = 1) {
  const era = ERAS[i], tc = tl.barT(8 + i), u = (k.n - 2) / 8, ink = eraInk('now', 'rag', Math.min(1, u * 1.35));
  ctx.save(); k.apply(ctx);
  drawEra(ctx, era, { reveal: ease.out(clamp((t - (tc - 1.15)) / 0.7)), closed: snap(t, tc), ink, lw: (2.3 + 0.9 * u) * wm / Math.sqrt(k.s),
    fire: t >= tc ? Math.exp(-(t - tc) * 7) : 0, hand: Math.max(0, (k.n - 4) / 6), seed: k.n });
  drawEraStamp(ctx, era, { ink, alpha: smooth(tc - 0.95, tc - 0.45, t) });
  ctx.restore();
}

// the operator's transcription under the wire: each letter sits under its code group and fades as the
// signal smears past reading (gone by about −9 dB)
function letters(ctx, path, list, head, ink, D = 1050) {
  ctx.save(); ctx.fillStyle = ink; ctx.font = '700 30px "Courier Prime"'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  for (const L of list) {
    if (L.s > head - 40 || L.s > path.total) continue;
    const a = clamp(1 - (morseSoft(L.s * 1050 / D) - 8) / 30); if (a <= 0) continue;   // legible while the marks are
    const p = path.at(L.s); ctx.globalAlpha = 0.8 * a; ctx.fillText(L.ch, p.x - p.nx * 74, p.y - p.ny * 74);   // above the marks (the dB readings are below)
  }
  ctx.restore();
}

function place(ctx, k, o) { ctx.save(); k.apply(ctx); drawRelay(ctx, { ...o, lw: (o.lw ?? 2.3) * (o.wm ?? 1) / Math.sqrt(k.s) }); ctx.restore(); }

// pen on the K1→K2 wire: a burst to the frame edge while we hold on the title, then a long decaying run
function pen1(t, t0) {
  const d1 = 1000, total = S1.total;
  if (t < t0 + 1.4) return (d1 * ease.out((t - t0) / 1.4)) / total;
  const u = clamp((t - t0 - 1.4) / 6.6);
  return (d1 + (total - d1) * (u < 0.85 ? u * 0.94 / 0.85 : 0.94 + 0.06 * ease.out((u - 0.85) / 0.15))) / total;   // keeps moving until it reaches K2
}

const at = (k, l) => k.toWorld(l);
function camera(t, tl, g1, g2, tB, tE) {
  const drift = (a) => ({ dx: a * noise1(t * 0.7, 91), dy: a * noise1(t * 0.6, 92) });
  const mk = (c, z, r, k = 0, a = 1.5) => { const d = drift(a); return { x: c[0] + d.dx + k, y: c[1] + d.dy, z, r }; };
  if (t < g1[0]) { const u = t / g1[0]; return mk([K1.x - 300 + 30 * u, 580], 0.92 + 0.03 * u, 0); }
  if (t < g1[1]) { const u = (t - g1[0]) / (g1[1] - g1[0]); return mk(at(K1, [20, 30]), 2.7 + 0.08 * u, -0.05, 6 * u); }
  if (t < g1[2]) { const u = (t - g1[1]) / (g1[2] - g1[1]); return mk(at(K1, [32, -60]), 3.1 + 0.1 * u, 0.045, -6 * u); }
  if (t < g1[3]) { const u = (t - g1[2]) / (g1[3] - g1[2]); return mk(at(K1, [126, -48]), 3.7 + 0.1 * u, -0.03, 4 * u); }
  if (t < g2[0]) { // hold on K1 and the title, then follow the regenerated line as it weakens
    const head = S1.at(S1.total * pen1(t, g1[3])), f = smooth(5.6, 9.0, t);
    const tx = lerp(K1.x + 120, head.x - 420, f), ty = lerp(K1.y + 40, head.y, f * 0.8);
    return mk([tx, ty], lerp(1.0 + 0.04 * smooth(g1[3], 5.6, t), 0.92, f), 0, 0, 2);
  }
  if (t < g2[1]) { const u = (t - g2[0]) / (g2[1] - g2[0]); return mk(at(K2, [70, 10]), 2.1 + 0.08 * u, 0.34, 5 * u); }
  if (t < g2[2]) { const u = (t - g2[1]) / (g2[2] - g2[1]); return mk(at(K2, [-30, -90]), 1.75 + 0.08 * u, -0.31, -5 * u); }
  if (t < g2[3]) { const u = (t - g2[2]) / (g2[3] - g2[2]); return mk(at(K2, [96, -30]), 3.6 + 0.1 * u, 0.42, 3 * u); }
  if (t < tB) { const u = (t - g2[3]) / (tB - g2[3]); return mk([(K1.x + K2.x) / 2 + 250 * u, 560], 0.42 + 0.03 * u, 0, 0, 3); }
  // intro B: constant travel, one relay per bar, then settle on the card
  const t10 = tl.barT(15), v = 850;
  let x;
  if (t < t10) x = KS[0].x + v * (t - tB);
  else {
    const T = 28.4 - t10, s = clamp((t - t10) / T), p0 = KS[0].x + v * (t10 - tB), p1 = P0_END_CAM.x;
    x = (2 * s ** 3 - 3 * s ** 2 + 1) * p0 + (s ** 3 - 2 * s ** 2 + s) * T * v + (-2 * s ** 3 + 3 * s ** 2) * p1;
  }
  const endU = smooth(t10, 28.4, t);
  const y = lerp(560 + 20 * Math.sin(t * 0.8), P0_END_CAM.y, endU);
  return mk([x, y], lerp(1.0, P0_END_CAM.z, endU), lerp(0.012 * Math.sin(t * 0.9), 0, endU), 0, lerp(1.5, 0, endU));
}

// the last relay and the wire into the card, as P0 leaves them (P1 opens on this)
export function drawP0Tail(ctx, t, R) {
  const k = KS[7], paperHex = eraPaper('now', 'rag', 1);
  drawSignal(ctx, S10, { to: 1, strength: s => decay(s, 900), t, seed: 13, paper: paperHex, fadeMin: 0.36,
    pulses: morsePulses(t, R.tl.barT(15), MORSE, { unit: R.tl.beat / 8, D: 900, amp: 34 }).filter(q => q.s < S10.total - 260) });
  eraStation(ctx, t, R.tl, k, 7);
}
