// P9 relay2 — chorus 2, on carbon paper (copying is itself a relay: the words go through
// to the next sheet). Four stations, one per era; each "Relay!" closes the next one.
// The wire carries words from every era. In the drum silence the line is handed to a cursor.
import { clamp, lerp, ease, smooth, spline, noise1, mixHex } from '../core.js';
import { makePath, drawSignal, drawTextOnPath, beatPulses, decay } from '../line.js';
import { drawRelay, relayXform, snap } from '../schem.js';
import { drawCard, weave } from '../props/loom.js';
import { drawMothRubbing, ledgerRules, pencil, drawTape, PENCIL, graphite } from '../props/ledger.js';
import { drawGrid, drawPrintedStone, ix, iy } from '../props/kifu.js';
import { knotSketch } from '../props/stations.js';

const CARBON = '#171C29', COPY = '#C8CBE0';
const ST = [
  { x: 820, y: 560, era: 'card', ink: '#4A3423', paper: '#C9B48C', label: 'K1 · 1804' },
  { x: 2650, y: 500, era: 'ledger', ink: PENCIL, paper: '#ECE7DC', label: 'K2 · 1947' },
  { x: 4480, y: 590, era: 'kifu', ink: '#161616', paper: '#F1F0EC', label: 'K3 · 2016' },
  { x: 6310, y: 520, era: 'letter', ink: '#161616', paper: '#F6F4EE', label: 'K4 · 2020' },
].map((s, i) => ({ ...s, K: relayXform(s.x + 100, s.y + 110, 0.95, [0.02, -0.03, 0.025, -0.015][i]) }));
// words from every era that came before, carried along the wire (the protein line is 7JX6's own sequence)
let ALL_TEXT = '';
let W, IN, LINKS, OUT, CURSOR_AT;

export default {
  id: 'relay2',
  window: tl => [tl.barT(70), tl.barT(80)],
  cuts: tl => [tl.word('ch2-1', 0).start, tl.word('ch2-3', 0).start, tl.word('ch2-4', 0).start],
  async setup(R) {
    W = weave(await R.json('stars'));
    ALL_TEXT = `Lyon, eighteen-oh-four  ·  1545 Relay #70 Panel F (moth) in relay. First actual case of bug being found.  ·  B Q16  W D4  B C16  ·  37 P10  ·  ${R.data.protein.seq.slice(0, 48)}  ·  1972 → 2020  ·  `;
    IN = makePath([[ST[0].K.in[0] - 1400, 540], [ST[0].K.in[0] - 300, 540], ST[0].K.in]);
    LINKS = ST.slice(0, -1).map((s, i) => { const a = s.K.out, b = ST[i + 1].K.in; return makePath(spline([a, [a[0] + 120, a[1]], [lerp(a[0], b[0], 0.5), lerp(a[1], b[1], 0.5) + 60 * (i % 2 ? 1 : -1)], [b[0] - 120, b[1]], b], 24), 2); });
    const o = ST[3].K.out; CURSOR_AT = [o[0] + 900, o[1] + 40];
    OUT = makePath(spline([o, [o[0] + 140, o[1]], [o[0] + 600, o[1] + 40], [CURSOR_AT[0] - 30, CURSOR_AT[1]], CURSOR_AT], 24), 2);
  },
  draw(ctx, t, R) {
    const tl = R.tl, t0 = tl.barT(70), tEnd = tl.barT(80);
    const C = [tl.word('ch2-1', 0).start, tl.word('ch2-1', 1).start, tl.word('ch2-3', 0).start, tl.word('ch2-3', 1).start];
    const tWords = tl.word('ch2-2', 0).start, tGhost = tl.word('ch2-4', 0).start, tUs = tl.word('ch2-5a', 0).start, sil = tl.sil[1];
    const cam = camera(t, tl, C, tWords, tGhost, tUs, sil);
    const taut = smooth(tGhost + 0.6, tUs - 0.3, t);   // pulled back over all four: the whole line full at once
    const shiver = t > tUs ? Math.exp(-(t - tUs) * 2.2) * (1 - smooth(sil.start - 0.3, sil.start, t)) : 0;   // "just us": one last full tremor
    carbon(ctx, cam, R);
    R.stage.with(ctx, cam, () => {
      const wm = cam.z < 1 ? Math.pow(cam.z, -0.6) : 1;
      // "just us": the four relays click in turn down the line, one per beat (each lifts just before its beat
      // and slams on it), and its card jumps with it; the surge in the link below leaves from the one that closed
      const hold = t > tUs && t < sil.start + 0.1, bi = Math.floor(tl.beatAt(t)), b0 = Math.ceil(tl.beatAt(tUs)), ph = tl.beatPhase(t);
      const cur = hold && bi >= b0 ? (bi - b0) % 4 : -1, nxt = hold && bi + 1 >= b0 && tl.beatT(bi + 1) < sil.start + 0.05 ? (bi + 1 - b0) % 4 : -1;
      const clickAt = i => (i === nxt ? 1 - smooth(0.55, 0.9, ph) : i === cur ? snap(t, tl.beatT(bi), 0.06) : 1);
      const jump = i => (i === cur ? Math.exp(-(t - tl.beatT(bi)) * 9) : 0);
      ST.forEach((s, i) => { const j = jump(i); if (!j) return swatch(ctx, s, i, t, R); ctx.save(); ctx.translate(s.x, s.y); ctx.scale(1 + 0.03 * j, 1 + 0.03 * j); ctx.translate(-s.x, -s.y - 10 * j); swatch(ctx, s, i, t, R); ctx.restore(); });
      drawSignal(ctx, IN, { strength: lerp(0.35, 0.9, taut), t, seed: 131, paper: CARBON, widthMul: wm, fadeMin: 0.35 });
      // each link runs once its relay has closed, at full strength
      LINKS.forEach((p, i) => {
        if (t < C[i]) return;
        const pen = ease.out(clamp((t - C[i]) / 0.55));
        const zoomMix = i === 1 ? smooth(2.2, 2.9, cam.z) : 0;
        // the surge in "just us": on each beat the current visibly runs one more station down the line
        const surge = taut > 0.5 ? Math.exp(-Math.max(0, t - tl.beatBefore(t)) * 5) * ((cur >= 0 ? cur : Math.floor(tl.beatAt(t)) % 3) === i ? 1 : 0) : 0;
        if (zoomMix < 1) { ctx.save(); ctx.globalAlpha = 1 - zoomMix; drawSignal(ctx, p, { to: pen, strength: s => lerp(decay(s, 2400), 1, taut), t, seed: 132 + i, paper: CARBON, widthMul: wm * (1 + 0.9 * surge + 0.6 * shiver), jitter: 26 * shiver, fadeMin: 0.35, pulses: beatPulses(tl, t, C[i], { amp: 26 * (1 - 0.6 * taut), speed: 1500, spread: 0.015, decay: s => decay(s, 2400) }) }); ctx.restore(); }
        if (zoomMix > 0) {
          // up close the wire is writing: a faint copper band, and the words in it, readable
          ctx.save(); ctx.globalAlpha = 0.35 * zoomMix; drawSignal(ctx, p, { to: pen, strength: 1, t, seed: 132 + i, paper: CARBON, widthMul: 3.2, core: false, fadeMin: 0.35 }); ctx.restore();
          const span = 1920 / cam.z; drawTextOnPath(ctx, p, ALL_TEXT, { size: 10, family: '"EB Garamond"', style: 'italic', to: pen, clipFrom: cam.x - ST[1].K.out[0] - span, clipTo: cam.x - ST[1].K.out[0] + span, color: '#E7A468', alpha: () => zoomMix });
        }
      });
      if (t >= C[3]) {
        const pen = ease.out(clamp((t - C[3]) / 0.8)), hand = ease.io(clamp((t - sil.start) / (sil.end - sil.start - 0.1)));
        drawSignal(ctx, OUT, { to: lerp(pen * 0.82, 1, hand), strength: s => lerp(decay(s, 3000), 1, taut), t, seed: 139, paper: CARBON, widthMul: wm, fadeMin: 0.35 });
        if (hand > 0) cursorBar(ctx, CURSOR_AT, hand, t, tl);
      }
      ST.forEach((s, i) => {
        // each era draws its relay its own way: punched, pencilled, printed, written
        const st = { card: { punch: '#2A1D12', terms: false }, ledger: { ink: graphite(ctx), hand: 0.35, lw: 2.4, terms: false }, kifu: { ink: '#161616', lw: 2.0 }, letter: { ink: '#22222A', hand: 0.55, lw: 2.6, terms: false } }[s.era];
        const cl = snap(t, C[i]) * clickAt(i), j = jump(i);
        ctx.save(); if (j) { ctx.translate(s.x, s.y); ctx.scale(1 + 0.03 * j, 1 + 0.03 * j); ctx.translate(-s.x, -s.y - 10 * j); }
        s.K.apply(ctx); if (s.era === 'ledger') pencil(ctx, c => drawRelay(c, { closed: cl, plus: true, seed: 90 + i, ...st, lw: st.lw * wm }));
        else drawRelay(ctx, { closed: cl, plus: true, seed: 90 + i, ...st, lw: (st.lw ?? 2.2) * wm }); ctx.restore();
        ctx.save(); ctx.fillStyle = s.era === 'card' ? '#3A2A1C' : mixHex(s.paper, s.ink, 0.8); ctx.font = '22px "Courier Prime"'; ctx.textAlign = 'left'; ctx.fillText(s.label, s.x - 350, s.y + 250); ctx.restore(); });
    });
  },
  post: () => ({ vignette: 0.6, grain: 0.07, grainMode: 'soft-light' }),
};

// the vertical bar the line is handed into: it will wait through the break
export function cursorBar(ctx, at, u, t, tl, o = {}) {
  const w = o.w ?? 14, hMax = o.h ?? 72, h = hMax * ease.out(clamp(u * 1.4));
  // once it has the line it waits: on for the first half of every beat, dimmed for the second
  const on = u < 1 ? 1 : (tl.beatPhase(t) < 0.5 ? 1 : 0.28);
  ctx.save(); ctx.globalAlpha *= on; ctx.fillStyle = o.color ?? '#B87333';
  ctx.fillRect(at[0] - w / 2, at[1] - h / 2, w, h);
  ctx.restore();
}

let carbonPat = null, carbonTex = null;
function carbon(ctx, cam, R) {
  if (!carbonPat) {
    const c = document.createElement('canvas'); c.width = c.height = 48; const x = c.getContext('2d');
    x.fillStyle = CARBON; x.fillRect(0, 0, 48, 48); x.strokeStyle = 'rgba(160,170,210,0.05)'; x.lineWidth = 1;
    for (let i = -48; i < 96; i += 4) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i + 48, 48); x.stroke(); }
    carbonPat = ctx.createPattern(c, 'repeat');
  }
  ctx.fillStyle = CARBON; ctx.fillRect(0, 0, 1920, 1080);
  R.stage.with(ctx, cam, () => { const [x0, y0, x1, y1] = R.stage.worldRect(cam); ctx.fillStyle = carbonPat; ctx.fillRect(x0, y0, x1 - x0, y1 - y0);
    // the carbon's own wax and creases (a seamless scan-derived tile), laid over in world space so it moves with the paper
    if (R.img?.carbon) { carbonTex ??= ctx.createPattern(R.img.carbon, 'repeat'); ctx.save(); ctx.globalAlpha = 0.75; ctx.fillStyle = carbonTex; ctx.fillRect(x0, y0, x1 - x0, y1 - y0); ctx.restore(); } });
  R.stage.paperTiles(ctx, cam, 'dark', 0.25);
}

function swatch(ctx, s, i, t, R) {
  const w = 760, h = 560;
  ctx.save(); ctx.translate(s.x, s.y); ctx.rotate(s.K.r * 1.5);
  ctx.shadowColor = 'rgba(0,0,0,0.45)'; ctx.shadowBlur = 24; ctx.shadowOffsetY = 10;
  ctx.fillStyle = s.paper; ctx.fillRect(-w / 2, -h / 2, w, h); ctx.shadowColor = 'transparent';
  ctx.beginPath(); ctx.rect(-w / 2, -h / 2, w, h); ctx.clip();
  if (s.era === 'card') { ctx.save(); ctx.translate(-s.x, -s.y); ctx.globalAlpha *= 0.75; drawCard(ctx, s.x + 60, s.y - 175, W, 2, { color: '#BBA47B' }); drawCard(ctx, s.x + 90, s.y + 190, W, 4, { color: '#B49C72' }); ctx.restore(); }
  if (s.era === 'ledger') {
    ledgerRules(ctx, -w / 2, -h / 2, w / 2, h / 2);
    if (R.ink?.has('log1545')) { R.ink.draw(ctx, 'log1545', 9, [-360, -236, 520, 80], { alpha: 0.9 }); if (R.ink.has('logfirst')) R.ink.draw(ctx, 'logfirst', 9, [-330, 168, 600, 74], { alpha: 0.85 }); }
    else { ctx.save(); ctx.fillStyle = 'rgba(70,70,74,0.85)'; ctx.font = 'italic 30px "EB Garamond"'; ctx.fillText('1545   Relay #70 Panel F', -330, -180); ctx.fillText('(moth) in relay.', -250, -138); ctx.restore(); }
    drawMothRubbing(ctx, 230, -150, 0.55, 1, { rot: -0.18, color: graphite(ctx) }); drawTape(ctx, 232, -150, 170, 70, -0.12, 1, { alpha: 0.9 });
  }
  if (s.era === 'kifu') {
    ctx.save(); ctx.translate(-190, -100); ctx.scale(0.36, 0.36); ctx.globalAlpha *= 0.9; drawGrid(ctx, 0, 0, { header: false });
    const mv = R.data.kifu.moves ?? R.data.kifu;
    mv.slice(0, 36).forEach(m => { ctx.beginPath(); ctx.arc(ix(0, m[1]), iy(0, m[2]), 19, 0, 7); if (m[0] === 'B') { ctx.fillStyle = '#2A2A30'; ctx.fill(); } else { ctx.fillStyle = '#F1F0EC'; ctx.fill(); ctx.strokeStyle = '#2A2A30'; ctx.lineWidth = 2.5; ctx.stroke(); } });
    drawPrintedStone(ctx, ix(0, 14), iy(0, 9), 37, { k: 1 }); ctx.restore();
  }
  if (s.era === 'letter') {
    const seq = R.data.protein.seq, at = i => { const r = Math.floor(i / 26), c0 = i % 26, c = r % 2 ? 25 - c0 : c0; return [-330 + c * 21, -215 + r * 52]; };
    ctx.save(); ctx.fillStyle = 'rgba(22,22,26,0.78)'; ctx.font = 'italic 17px "EB Garamond"'; ctx.textAlign = 'center';
    for (let i = 0; i < seq.length; i++) { const p = at(i); ctx.fillText(seq[i], p[0], p[1]); }
    ctx.strokeStyle = 'rgba(184,115,51,0.9)'; ctx.lineWidth = 2.4; ctx.lineJoin = 'round'; ctx.beginPath();
    for (let i = 0; i < seq.length; i++) { const p = at(i); i ? ctx.lineTo(p[0], p[1] + 12) : ctx.moveTo(p[0], p[1] + 12); }
    ctx.stroke(); ctx.restore();
    knotSketch(ctx, R.data.protein.ca, { x: 292, y: -148, s: 76, th: 0.6 + 0.42 * t, tilt: -0.35, paper: s.paper, w: 0.95 });   // the fold, in the margin
  }
  ctx.restore();
}

function camera(t, tl, C, tWords, tGhost, tUs, sil) {
  const dr = a => [a * noise1(t * 0.6, 141), a * noise1(t * 0.5, 142)], d = dr(1.6);
  const t0 = tl.barT(70), at = (s, dx = 0, dy = 0) => [s.x + dx, s.y + dy];
  const k = (x, y, z, r = 0) => ({ x: x + d[0], y: y + d[1], z, r });
  if (t < C[0]) { const u = ease.io(clamp((t - t0) / 0.8)); const a = ST[0].K.in; return k(lerp(a[0] + 600, ST[0].x + 120, u), lerp(540, ST[0].y - 20, u), 1.0); }
  if (t < C[1]) { const u = ease.io(clamp((t - C[0] - 0.15) / (C[1] - C[0] - 0.15))); return k(lerp(ST[0].x + 120, ST[1].x + 60, u), lerp(ST[0].y - 20, ST[1].y - 10, u), 0.95); }
  if (t < tWords) { const u = ease.io(clamp((t - C[1]) / (tWords - C[1]))), p = LINKS[1].at(120); return k(lerp(ST[1].x + 60, p.x, u), lerp(ST[1].y - 10, p.y, u), lerp(0.95, 3.0, u * u), lerp(0, -Math.atan2(p.ty, p.tx), u)); }
  if (t < C[2]) { const u = (t - tWords) / (C[2] - tWords), p = LINKS[1].at(120 + u * (LINKS[1].total - 240)); return k(p.x, p.y, 3.0 - 0.15 * u, -Math.atan2(p.ty, p.tx)); }
  if (t < C[3]) { const u = ease.io(clamp((t - C[2]) / (C[3] - C[2]))); return k(lerp(ST[2].x - 60, ST[3].x - 300, u), lerp(ST[2].y, ST[3].y, u), 0.92, 0); }
  if (t < tGhost) { const u = ease.io(clamp((t - C[3]) / (tGhost - C[3]))); return k(lerp(ST[3].x - 300, ST[3].x + 200, u), ST[3].y, 0.92); }
  // "no ghost inside the machine": straight back from K4 until all four stations share the frame, every one clean
  const WIDE = { x: 3640, y: 560, z: 0.272 }, HOLD = { x: WIDE.x + 110, z: WIDE.z * 1.05 };
  if (t < tUs) { const u = ease.io(clamp((t - tGhost) / (tUs - tGhost))); return k(lerp(ST[3].x + 200, WIDE.x, u), lerp(ST[3].y, WIDE.y, u), Math.exp(lerp(Math.log(0.92), Math.log(WIDE.z), u))); }
  // "just us": hold the whole line, all four whole, barely drifting
  if (t < sil.start) { const u = ease.io((t - tUs) / (sil.start - tUs)), sh = Math.exp(-Math.max(0, t - tUs) * 6); return k(lerp(WIDE.x, HOLD.x, u) + 30 * sh * Math.sin(t * 60), WIDE.y + 20 * sh * Math.sin(t * 47), lerp(WIDE.z, HOLD.z, u)); }
  const u = ease.io(clamp((t - sil.start) / (tl.barT(80) - sil.start - 0.25)));
  return k(lerp(HOLD.x, CURSOR_AT[0], u), lerp(560, CURSOR_AT[1], u), Math.exp(lerp(Math.log(HOLD.z), Math.log(1.0), u)));
}
