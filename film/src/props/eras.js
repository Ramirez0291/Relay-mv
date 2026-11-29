// The intro's run of relays, rewound through history: each bar passes the device that, in its year,
// took a weakened signal and handed it on. All drawn as circuit symbols (no machines), in the same
// local frame as schem.js's relay so the wires meet them at IN [-60, 50] and leave at OUT [160, -50].
//   1988 TAT-8      first transatlantic fibre cable: photodiode → amplifier → laser diode
//   1956 TAT-1      first transatlantic telephone cable: a vacuum-tube repeater sealed in its housing
//   1947 Bell Labs  the transistor
//   1915 New York – San Francisco   first transcontinental telephone line, triode repeaters
//   1876 Boston     the telephone: voice into current
//   1858 Atlantic cable   too weak for a relay: read on a mirror galvanometer, keyed on again by hand
//   1844 Washington – Baltimore   Morse's relay
//   1835 Princeton  Joseph Henry's relay
import { clamp, lerp } from '../core.js';
import { strokePartial, drawRelay, IN, OUT } from '../schem.js';

export const ERAS = [
  { year: '1988', sub: 'TAT-8', kind: 'fibre' },
  { year: '1956', sub: 'TAT-1', kind: 'tat1' },
  { year: '1947', sub: 'BELL LABS', kind: 'transistor' },
  { year: '1915', sub: 'NEW YORK – SAN FRANCISCO', kind: 'triode' },
  { year: '1876', sub: 'BOSTON', kind: 'phone' },
  { year: '1858', sub: 'ATLANTIC CABLE', kind: 'galvo' },
  { year: '1844', sub: 'WASHINGTON – BALTIMORE', kind: 'relay' },
  { year: '1835', sub: 'PRINCETON', kind: 'relay' },
];

const circ = (cx, cy, r, a0 = 0, a1 = Math.PI * 2, n = 40) => { const o = []; for (let i = 0; i <= n; i++) { const a = a0 + (a1 - a0) * i / n; o.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]); } return o; };
const ground = (x, y) => [[[x, y - 30], [x, y]], [[x - 18, y], [x + 18, y]], [[x - 11, y + 7], [x + 11, y + 7]], [[x - 4, y + 14], [x + 4, y + 14]]];
const head = (a, b, s = 11) => { const dx = b[0] - a[0], dy = b[1] - a[1], d = Math.hypot(dx, dy) || 1, ux = dx / d, uy = dy / d; return [[b[0] - s * ux + s * 0.55 * uy, b[1] - s * uy - s * 0.55 * ux], b, [b[0] - s * ux - s * 0.55 * uy, b[1] - s * uy + s * 0.55 * ux]]; };
const arrow = (a, b, s) => [[a, b], head(a, b, s)];
const dashes = (a, b, n = 6) => { const o = []; for (let i = 0; i < n; i++) { const u0 = i / n, u1 = (i + 0.55) / n; o.push([[lerp(a[0], b[0], u0), lerp(a[1], b[1], u0)], [lerp(a[0], b[0], u1), lerp(a[1], b[1], u1)]]); } return o; };
const coilV = (cx, y0, n, r, dir) => { const o = []; for (let k = 0; k < n; k++) { const seg = circ(cx, y0 + r + 2 * r * k, r, -Math.PI / 2 * dir + (dir < 0 ? Math.PI : 0), Math.PI / 2 * dir + (dir < 0 ? Math.PI : 0), 12); if (k) seg.shift(); o.push(...seg); } return o; };

// each: { lines, dots, close? (a switch that snaps shut on the bar) }
function parts(kind, closed) {
  const L = [], D = [];
  if (kind === 'fibre') {
    L.push([IN, [-30, 50]], [[-30, 34], [-30, 66], [0, 50], [-30, 34]], [[0, 34], [0, 66]]);                 // photodiode
    L.push(...arrow([-58, 4], [-34, 28], 9), ...arrow([-40, -6], [-16, 18], 9));                          // light in
    L.push([[0, 50], [22, 50], [22, 30], [40, 30]], [[40, -20], [40, 50], [98, 15], [40, -20]]);           // amplifier
    L.push(...ground(68, 74).map((l, i) => (i ? l : [[68, 33], [68, 74]])));
    L.push([[98, 15], [108, 15], [108, -50], [114, -50]], [[114, -66], [114, -34], [140, -50], [114, -66]], [[140, -66], [140, -34]], [[140, -50], OUT]);   // laser diode
    L.push(...arrow([128, -72], [146, -96], 9), ...arrow([140, -70], [158, -94], 9));                    // light out
  } else if (kind === 'tat1' || kind === 'triode') {
    const cx = kind === 'tat1' ? 55 : 66, R = 44;
    L.push(circ(cx, 0, R));
    L.push(...dashes([cx - 30, 0], [cx + 30, 0], 5));                                                     // grid
    L.push([[cx - 22, -24], [cx + 22, -24]], [[cx, -24], [cx, -50], [OUT[0], OUT[1]]]);                   // plate → out
    L.push([[cx - 22, 26], [cx + 22, 26]], ...ground(cx, 84).map((l, i) => (i ? l : [[cx, 26], [cx, 84]])));   // cathode
    if (kind === 'tat1') {
      L.push([IN, [-10, 50], [-10, 0], [cx - 30, 0]]);
      L.push([...circ(-30, 10, 80, Math.PI / 2, Math.PI * 1.5, 20), ...circ(150, 10, 80, -Math.PI / 2, Math.PI / 2, 20), [-30, 90]]);   // the sealed housing
    } else {
      L.push([IN, [-46, 50]], coilV(-40, 20, 3, 10, 1), [[-22, 14], [-22, 86]], [[-17, 14], [-17, 86]], coilV(1, 20, 3, 10, -1), [[1, 20], [1, 0], [cx - 30, 0]]);   // transformer, then the tube
    }
  } else if (kind === 'transistor') {
    L.push(circ(52, 0, 52), [IN, [-20, 50], [-20, 0], [20, 0]], [[20, -30], [20, 30]]);
    L.push([[20, -12], [62, -42]], [[62, -42], [62, -50], OUT]);
    L.push([[20, 12], [62, 42]], head([20, 12], [62, 42], 13), ...ground(62, 86).map((l, i) => (i ? l : [[62, 42], [62, 86]])));
  } else if (kind === 'phone') {
    L.push(circ(30, 20, 26), [[4, -10], [4, 50]], [IN, [-20, 50], [-20, 50]], [[-20, 50], [4, 50]]);      // transmitter
    for (let k = 0; k < 3; k++) L.push(circ(-6, 20, 14 + 10 * k, Math.PI * 0.72, Math.PI * 1.28, 10));    // the voice
    L.push([[56, 20], [92, 20], [92, -50], [112, -50]], [...circ(124, -50, 14, -Math.PI / 2, Math.PI / 2, 14), [124, -64]], [[124, -50], OUT]);   // receiver
  } else if (kind === 'galvo') {
    L.push(circ(10, 42, 32), [IN, [-34, 50], [-34, 42], [-22, 42]], ...arrow([-10, 64], [32, 20], 10));    // mirror galvanometer
    L.push(...ground(10, 104).map((l, i) => (i ? l : [[10, 74], [10, 104]])));
    L.push([[-14, -8], [34, -18]], ...dashes([10, -13], [70, -78], 5));                                    // its mirror and the spot of light
    L.push([[10, 10], [10, -50], [72, -50]]);
    const th = -0.42 * (1 - clamp(closed)), tip = [76 + 52 * Math.cos(th), -50 + 52 * Math.sin(th)];      // the operator's key
    L.push([[76, -50], tip], [[128, -50], OUT]);
    D.push([76, -50, 5], [128, -50, 5]);
  }
  return { L, D };
}

// o: { reveal 0..1, closed, ink, lw, fire (0..1, fresh hit = 1), hand, seed }
export function drawEra(ctx, era, o) {
  if (era.kind === 'relay') { drawRelay(ctx, { closed: o.closed, ink: o.ink, lw: o.lw * (1 + 0.5 * (o.fire ?? 0)), plus: true, hand: o.hand, seed: o.seed, terms: false }); return; }
  const { L, D } = parts(era.kind, o.closed);
  ctx.save(); ctx.strokeStyle = ctx.fillStyle = o.ink; ctx.lineWidth = o.lw * (1 + 0.6 * (o.fire ?? 0)); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  strokePartial(ctx, L, o.reveal ?? 1);
  if ((o.reveal ?? 1) > 0.9) for (const [x, y, r] of D) { ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill(); }
  ctx.restore();
}

// the year, stamped beside its device in the draftsman's typewriter face
export function drawEraStamp(ctx, era, o) {
  ctx.save(); ctx.fillStyle = o.ink; ctx.globalAlpha *= o.alpha ?? 1; ctx.textAlign = 'left';
  ctx.font = '700 46px "Courier Prime"'; ctx.fillText(era.year, -150, 168);
  ctx.font = '19px "Courier Prime"'; ctx.globalAlpha *= 0.8; ctx.fillText(era.sub, -148, 198);
  ctx.restore();
}

// Morse: the first message on Morse's line, 24 May 1844
const CODE = { W: '.--', H: '....', A: '.-', T: '-', G: '--.', O: '---', D: '-..', R: '.-.', U: '..-' };
export const MESSAGE = 'WHAT HATH GOD WROUGHT';
export const MORSE = (() => {
  const marks = [], letters = []; let u = 0;
  for (const word of MESSAGE.split(' ')) {
    for (const ch of word) {
      const u0 = u;
      for (const s of CODE[ch]) { const len = s === '.' ? 1 : 3; marks.push({ u0: u, len }); u += len + 1; }
      letters.push({ ch, u0, u1: u - 1 }); u += 2;          // 3 units between letters (1 already added)
    }
    u += 4;                                                  // 7 between words
  }
  return { marks, letters, total: u + 7 };
})();
