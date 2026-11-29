// P8 hum2 — the second hum. The line moves a few frames before the voice: something is listening,
// and it hears first. Around it in the dark, dim as pencil on black paper, rows of everything that has
// already come down the wire (only real words and records, nothing invented, no lyrics):
// Morse's first message as dots and dashes, Bell's first sentence, ARPANET's "LO", the Mark II log,
// game 2 move by move, ORF8's sequence, the postmark. Each row slides as if being read. Over the
// second "something in the hum" they close on the line and go into it: the chorus that follows carries
// every era's words inside the wire. Pulls taut into the chorus.
import { smooth, clamp, lerp, ease, mixHex } from '../core.js';
import { drawSignal } from '../line.js';
import { humLine, darkPaper } from './p03_hum.js';
import { humWords } from '../lyrics.js';

const GTP = 'ABCDEFGHJKLMNOPQRST';
let ROWS = null;
function rows(R) {
  if (ROWS) return ROWS;
  const mv = (R.data.kifu.moves ?? R.data.kifu).map((m, i) => `${i + 1} ${m[0]} ${GTP[m[1]]}${19 - m[2]}`).join('   ');
  const seq = R.data.protein.seq;
  const morse = '.--  ....  .-  -      ....  .-  -  ....      --.  ---  -..      .--  .-.  ---  ..-  --.  ....  -';   // WHAT HATH GOD WROUGHT
  const T = [
    { s: morse, f: 'Courier Prime', z: 26 },
    { s: 'What hath God wrought', f: 'EB Garamond', i: 1, z: 30 },
    { s: 'Mr. Watson — Come here — I want to see you', f: 'EB Garamond', i: 1, z: 28 },
    { s: 'L O', f: 'Courier Prime', z: 26 },
    { s: '1545  Relay #70 Panel F  (moth) in relay.', f: 'EB Garamond', i: 1, z: 28 },
    { s: 'First actual case of bug being found.', f: 'EB Garamond', i: 1, z: 28 },
    { s: mv, f: 'Courier Prime', z: 22 },
    { s: seq, f: 'Courier Prime', z: 22, sp: 4 },
    { s: '1972 → 2020', f: 'Courier Prime', z: 24 },
  ];
  // eight rows above the line and eight below, alternating sources and directions
  const order = [6, 1, 7, 4, 0, 2, 8, 5, 7, 3, 6, 0, 4, 1, 5, 2];
  ROWS = order.map((k, j) => {
    const side = j % 2 ? 1 : -1, n = (j >> 1) + 1;   // n = 1 nearest the line
    return { ...T[k], side, n, dir: (j % 4 < 2 ? 1 : -1), speed: 16 + ((j * 7) % 5) * 6, off: (j * 211) % 600 };
  });
  return ROWS;
}

export default {
  id: 'hum2',
  window: tl => [tl.barT(66), tl.barT(70)],
  cuts: () => [],
  draw(ctx, t, R) {
    const tl = R.tl, t0 = tl.barT(66), t1 = tl.barT(70);
    darkPaper(R, ctx, { x: 960, y: 540, z: 1, r: 0 });
    const tV = tl.word('pre2-1', 0).start, tV2 = tl.word('pre2-2', 0).start;
    const h = humLine(t, tl, { mode: t => (t < tl.barT(68) ? 1 : 2), lead: 0.12, amp: 62, tautFrom: t1 - tl.bar / 2, tautTo: t1 - 0.05, pre: [tV - 0.3, tV - 0.05, 9] });
    // rows come up out of the dark one by one from the nearest outward (a row every half beat from the downbeat),
    // then over the second line they close on the wire, nearest first, and are gone into it by the taut
    const close = n => ease.io(clamp((t - (tV2 - 0.2 + (n - 1) * 0.16)) / 1.6));
    const vocal = tl.env('vocal', t + 0.12);
    ctx.save(); ctx.textBaseline = 'middle';
    for (const r of rows(R)) {
      const appear = smooth(t0 + (r.n - 1) * 0.22 + (r.side > 0 ? 0.11 : 0), t0 + (r.n - 1) * 0.22 + 0.9, t);
      const c = close(r.n), y0 = 540 + r.side * (44 + (r.n - 1) * 54);
      const y = lerp(y0, 540, c) + r.side * 2 * Math.sin(t * 3 + r.n) * (1 - c);
      const a = appear * (1 - smooth(0.7, 1, c)) * ((0.36 - 0.032 * r.n) * (1 + 0.5 * vocal));   // nearer the line, clearer; they answer the voice
      if (a <= 0.003) continue;
      ctx.font = `${r.i ? 'italic ' : ''}${r.z}px "${r.f}"`;
      ctx.fillStyle = mixHex('#8C8070', '#B98A5E', c);   // warming toward copper as they go in
      ctx.globalAlpha = a;
      const sx = 1 - 0.55 * c;   // squeezed into the wire's width as they arrive
      const unit = r.s + '      ', w = ctx.measureText(unit).width + (r.sp ?? 0) * unit.length;
      const x0 = -((r.off + r.dir * r.speed * (t - t0) * (1 + 3 * c)) % w + w) % w;
      ctx.save(); ctx.translate(0, y); ctx.scale(1, sx);
      if (r.sp) ctx.letterSpacing = `${r.sp}px`;
      for (let x = x0 - w; x < 1980; x += w) ctx.fillText(unit, x, 0);
      ctx.restore();
    }
    ctx.restore();
    drawSignal(ctx, h.path, { strength: h.strength * 0.85, t, seed: 63, paper: '#24211D', wob: 3, fadeMin: 0.28 });
    humWords(ctx, t, R, h.path, ['pre2-1', 'pre2-2'], { lead: 0.12 });   // it hears first: the words are on the wire before they are sung
  },
  post: () => ({ vignette: 0.75, grain: 0.06, grainMode: 'soft-light' }),
};
