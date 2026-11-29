// P4 relay — chorus 1. The big K1. Every "Relay!" is a contact closing on a hard cut.
// "down the wire": the camera dives into the wire, which is a row of tiny writing.
// "no ghost inside the machine": the grey ghost from 1947 shows in the contacts and is rubbed out.
// "handed down the line": the sheet slides out to the right with the line.
import { clamp, lerp, ease, smooth, spline, noise1, rng } from '../core.js';
import { makePath, drawSignal, drawTextOnPath, beatPulses, decay } from '../line.js';
import { drawRelay, relayXform, snap, drawSheetFrame } from '../schem.js';
import { drawMothRubbing } from '../props/ledger.js';
import { relayPresence } from '../lyrics.js';
import { P5_START_CAM } from './p05_post.js';

const K = relayXform(960, 410, 2.6, 0), PAPER = '#EEEBE4', INK = '#1C1C1E';
const GAP = K.toWorld([118, -62]);
// placeholder microtext: first words sent down wires (all public domain); swapped for the
// handwriting captures once they exist (data/ink, slot "wire_text")
export const WIRE_TEXT = 'What hath God wrought  ·  Mr. Watson — Come here — I want to see you  ·  LO  ·  1545 Relay #70 Panel F (moth) in relay  ·  First actual case of bug being found  ·  ';
let IN, OUT, DIVE_S, HAND;
const PRE = 0.1;   // each shot opens this long before its Relay!: contact open, line downstream slack

export default {
  id: 'relay',
  window: tl => [tl.barT(36), tl.barT(46)],
  cuts: tl => [...closes(tl).map(c => c - PRE), tl.word('ch1-2', 0).start, tl.word('ch1-4', 0).start],
  setup() {
    IN = makePath([[-60, 540], K.in]);
    const o = K.out;
    OUT = makePath(spline([o, [o[0] + 90, o[1]], [o[0] + 700, o[1] + 40], [o[0] + 1700, o[1] + 10], [o[0] + 3400, o[1] + 50], [o[0] + 6000, o[1] + 30]], 30), 2);
    DIVE_S = 360;
    HAND = makePath([[-60, 540], [1980, 540]], 4);
  },
  draw(ctx, t, R) {
    const tl = R.tl, C = closes(tl), t0 = tl.barT(36), tEnd = tl.barT(46);
    const tDive = tl.word('ch1-2', 0).start, tGhost = tl.word('ch1-4', 0).start, tUs = tl.word('ch1-5a', 0).start;
    const sil = tl.sil[0];
    const cam = camera(t, tl, C.map(c => c - PRE), tDive, tGhost, tUs);
    // the sheet slides out to the right in the drum silence
    const slide = ease.in(clamp((t - sil.start - 0.15) / (sil.end - sil.start - 0.2))) * 2600;
    const keepLine = slide > 0;
    // under the sheet: exactly the paper P5 opens on (same era, same camera), so the cut is invisible
    if (slide > 0) R.stage.paper(ctx, P5_START_CAM, 'print');
    ctx.save(); ctx.translate(slide, 0);
    if (slide > 0) {
      // the sheet's own edge: a soft cast shadow on the paper below and a hairline of light on the cut edge
      const g = ctx.createLinearGradient(-46, 0, 0, 0); g.addColorStop(0, 'rgba(40,35,30,0)'); g.addColorStop(1, 'rgba(40,35,30,0.2)');
      ctx.fillStyle = g; ctx.fillRect(-46, -50, 46, 1200);
    }
    R.stage.paper(ctx, cam, 'now');
    R.stage.with(ctx, cam, () => {
      const closed = closedAt(t, C), full = lerp(0.3, 1, clamp(closed));
      const wm = cam.z < 1 ? Math.pow(cam.z, -0.6) : 1;
      if (!keepLine) drawSignal(ctx, IN, { strength: s => 0.3 + 0.2 * (s / IN.total), t, seed: 71, paper: PAPER, widthMul: wm,
        pulses: beatPulses(tl, t, t0, { amp: 9, width: 30, spread: 0.02, speed: 900 }) });
      const pen = t < C[0] ? 0 : ease.out(clamp((t - C[0]) / 0.9));
      // up close the wire never turns into floating text: it stays a copper band and the writing is inside it
      const textA = smooth(4, 9, cam.z), bandFade = smooth(16, 34, cam.z);
      if (pen > 0 && !keepLine) {
        ctx.save(); ctx.globalAlpha = 1 - 0.55 * bandFade;
        drawSignal(ctx, OUT, { to: pen, strength: s => decay(s, 2600) * full, t, seed: 72, paper: PAPER, widthMul: wm, core: textA < 0.05, shadow: textA < 0.5, wob: 7 * (1 - textA),
          pulses: textA > 0.5 ? [] : beatPulses(tl, t, C[0], { amp: 30, speed: 1300, spread: 0.02, decay: s => decay(s, 2600) }) });
        ctx.restore();
        if (textA > 0) {
          const span = 1920 / cam.z, sc = DIVE_S + (cam.x - (OUT.at(DIVE_S).x));
          drawTextOnPath(ctx, OUT, WIRE_TEXT, { size: 3.1, family: '"EB Garamond"', style: 'italic', from: 0, to: pen, clipFrom: sc - span, clipTo: sc + span, color: '#4E2709', alpha: () => textA });
        }
      }
      drawSheetFrame(ctx, 330, 70, 1600, 800, { ink: INK, alpha: 0.5, title: 'RELAY', sub: 'K1 · A1–A2 · 11–14', sheet: 'SHEET 2' });
      ctx.save(); K.apply(ctx);
      const energ = 1 + 0.6 * Math.exp(-Math.max(0, t - C[3]) * 3) * (t > C[3] ? 1 : 0);
      drawRelay(ctx, { closed, ink: INK, lw: 2.1 * (cam.z < 1 ? Math.pow(cam.z, -0.5) : 1) * (cam.z > 2.0 && t > C[3] && t < tGhost ? energ : 1), label: 'K1', plus: true, labelFont: '16px "Courier Prime"', coilLabels: 1 - relayPresence(R, t) });
      ctx.restore();
      ghost(ctx, t, tl, tGhost);
    });
    if (slide > 0) { ctx.fillStyle = 'rgba(255,253,246,0.55)'; ctx.fillRect(0, -50, 1.5, 1200); }
    ctx.restore();
    // handed down the line: the wire was lying on the sheet, not drawn on it. The sheet is pulled away, the wire
    // stays; its two ends come off A1 and 14 and are drawn together into one level line at mid-height (P5 takes it)
    if (keepLine) {
      const m = new DOMMatrix().translate(960, 540).rotate(cam.r * 180 / Math.PI).scale(cam.z).translate(-cam.x, -cam.y);
      const scr = (P, k) => { const q = m.transformPoint(new DOMPoint(P[k][0], P[k][1])); return [q.x, q.y]; };
      const A = [], B = [];
      for (let k = 0; k < IN.P.length; k += 3) A.push([...scr(IN.P, k), IN.L[k]]);
      A.push([...scr(IN.P, IN.P.length - 1), IN.total]);
      for (let k = 0; k < OUT.P.length; k += 3) { const p = scr(OUT.P, k); B.push([...p, OUT.L[k]]); if (p[0] > 2140) break; }
      const lv = ease.io(clamp((t - sil.start - 0.15) / 0.75)), xm = lerp(A[A.length - 1][0], B[0][0], 0.5);
      const wm0 = (cam.z < 1 ? Math.pow(cam.z, -0.6) : 1) * cam.z, wmul = lerp(wm0, 1, lv);
      const half = (P, x0, x1, S, seed) => {
        const n = P.length - 1, pts = P.map((p, i) => [lerp(p[0], lerp(x0, x1, i / n), lv), lerp(p[1], 540, lv)]);
        const path = makePath(pts, 3), sc = path.total / (P[n][2] - P[0][2] || 1);
        const arc = u => P[0][2] + u / sc;
        drawSignal(ctx, path, { strength: u => lerp(S(arc(u)), 1, lv), arcMap: arc, t, seed, paper: '#F1F0EC', widthMul: wmul, wob: 7 * cam.z * (1 - lv), shadow: true });
      };
      half(A, -80, xm, s => 0.3 + 0.2 * (s / IN.total), 71);
      half(B, xm, 2140, s => decay(s, 2600), 72);
    }
  },
  post: () => ({ vignette: 0.48, grain: 0.08 }),
};

function closes(tl) { return [tl.word('ch1-1', 0).start, tl.word('ch1-1', 1).start, tl.word('ch1-3', 0).start, tl.word('ch1-3', 1).start]; }
function closedAt(t, C) {
  let k = -1; for (let i = 0; i < C.length; i++) if (t >= C[i] - PRE) k = i;
  if (k < 0) return 0;
  return t < C[k] ? 0.1 : snap(t, C[k]);
}

function ghost(ctx, t, tl, tG) {
  const w = tl.word('ch1-4', 2).start, er0 = tl.word('ch1-4', 3).start, er1 = tl.word('ch1-4', 5).end + 0.1;
  if (t < tG + 0.2 || t > er1 + 1.6) return;
  const appear = smooth(tG + 0.2, w + 0.25, t), sweep = ease.io(clamp((t - er0) / (er1 - er0)));
  const g = K.toWorld([70, -64]), bx = g[0], by = g[1], s = 1.05, half = 120 * s;
  const edge = lerp(bx - half - 30, bx + half + 40, sweep);
  ctx.save(); ctx.filter = 'blur(1.2px)';
  for (const [x0, wd, a] of [[edge + 22, 460, 1], [edge, 22, 0.5], [bx - half - 40, Math.max(0, edge - (bx - half - 40)), 0.06]]) {
    if (wd <= 0) continue;
    ctx.save(); ctx.beginPath(); ctx.rect(x0, by - 160, wd, 330); ctx.clip();
    drawMothRubbing(ctx, bx, by, s, 1, { rot: -0.18, alpha: 0.55 * appear * a, color: '#6E6E73' }); ctx.restore();
  }
  ctx.restore();
  // the rubbing-out itself: short pale scrub marks along the moving edge (re-drawn each 1/30 s, so they flicker
  // like a hand working back and forth), a smudge left in the cleaned part, rubber crumbs rolling off below
  if (sweep > 0 && sweep < 1) {
    const f = Math.floor(t * 30), r = rng(900 + f);
    ctx.save(); ctx.filter = 'blur(2.2px)'; ctx.lineCap = 'round';
    for (let k = 0; k < 14; k++) {
      const y = by - 140 + r() * 270, x = edge - 26 + r() * 40, l = 18 + r() * 30, a = -0.5 + 0.25 * (r() - 0.5);
      ctx.strokeStyle = `rgba(250,249,244,${(0.35 + 0.35 * r()).toFixed(2)})`; ctx.lineWidth = 6 + r() * 8;
      ctx.beginPath(); ctx.moveTo(x - Math.cos(a) * l / 2, y - Math.sin(a) * l / 2); ctx.lineTo(x + Math.cos(a) * l / 2, y + Math.sin(a) * l / 2); ctx.stroke();
    }
    ctx.restore();
  }
  if (sweep > 0) {
    const r = rng(404), fade = 1 - smooth(er1 + 0.6, er1 + 1.6, t);
    ctx.save(); ctx.globalAlpha *= fade;
    for (let i = 0; i < 11; i++) {
      const x0 = bx - half + r() * (2 * half + 20), born = (x0 - (bx - half - 30)) / (2 * half + 70);
      if (born > sweep) { r(); r(); r(); r(); continue; }
      const age = clamp((sweep - born) * 6), x = x0 + 14 * age * (r() - 0.3), y = by + 40 + 60 * age + r() * 70, sz = 0.9 + r() * 1.5;
      ctx.fillStyle = `rgba(${118 + (r() * 20 | 0)},${112 + (r() * 16 | 0)},104,0.6)`;
      ctx.beginPath(); ctx.ellipse(x, y, sz, sz * 0.55, r() * 3, 0, 7); ctx.fill();
    }
    ctx.restore();
  }
}

function camera(t, tl, C, tDive, tGhost, tUs) {
  const dr = a => [a * noise1(t * 0.7, 101), a * noise1(t * 0.6, 102)];
  const mk = (x, y, z, r = 0, a = 1.5) => { const d = dr(a); return { x: x + d[0], y: y + d[1], z, r }; };
  const t0 = tl.barT(36);
  if (t < C[0]) { const u = smooth(t0, C[0], t), v = ease.io(clamp((t - t0) / 0.9)); return mk(960, lerp(540, 450, v), 1 + 0.05 * u, 0, lerp(0, 1.5, v)); }
  if (t < C[1]) { const u = (t - C[0]) / (C[1] - C[0]); return mk(1120 + 60 * u, 390, 1.22 + 0.04 * u, 0.03); }
  if (t < tDive) { const g = K.toWorld([122, -50]), u = (t - C[1]) / (tDive - C[1]); return mk(g[0] + 10 * u, g[1], 3.3 + 0.2 * u, -0.05); }
  if (t < C[2]) {
    // the dive: from the contact into the wire, then along it so the writing reads past
    const u = clamp((t - tDive) / (C[2] - tDive - 0.35)), g = K.toWorld([122, -50]);
    const p = OUT.at(DIVE_S + 90 * smooth(0.55, 1, u) + 30 * clamp((t - C[2] + 0.35) / 0.35));
    const z = Math.exp(lerp(Math.log(3.5), Math.log(44), ease.io(u)));
    const f = ease.io(clamp(u * 1.6));
    return { x: lerp(g[0], p.x, f), y: lerp(g[1], p.y, f), z, r: lerp(-0.05, -Math.atan2(p.ty, p.tx), f) };
  }
  if (t < C[3]) { const u = (t - C[2]) / (C[3] - C[2]); return mk(1060 + 80 * u, 430, 0.9 + 0.03 * u, -0.1, 2); }
  if (t < tGhost) { const c = K.toWorld([45, -8]), u = (t - C[3]) / (tGhost - C[3]); return mk(c[0] - 20 * u, c[1], 2.15 + 0.1 * u, 0.04); }
  if (t < tUs) { const u = (t - tGhost) / (tUs - tGhost); return mk(GAP[0] - 30 + 20 * u, GAP[1] + 10, 1.9 + 0.12 * u, -0.02); }
  const u = ease.io(clamp((t - tUs) / 1.6));
  return mk(lerp(GAP[0], 1300, u), lerp(GAP[1], 470, u), Math.exp(lerp(Math.log(2.0), Math.log(0.62), u)), 0, 2);
}
