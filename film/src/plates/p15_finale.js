// P15 finale — every era on one line, each as its own object, and on every "Relay!" each one
// closes in its own way, all at once (see props/stations.js). The line is regenerated at each.
// "down the wire": the wire carries the bridge's words, washed clean (real lines from its manuscripts).
// "no ghost inside the machine": the screen, the machine's own words; nothing else in there.
// "just us, running on ahead": the line outruns the camera. The last pair of Relay!s: all seven in
// one frame. Drum silence: everything stops; the stations fall away; only the line hangs.
import { clamp, lerp, ease, smooth, spline, noise1, mixHex } from '../core.js';
import { makePath, drawSignal, drawTextOnPath, beatPulses, decay } from '../line.js';
import { drawStation, drawContact, drawBlank, LINE_Y, stationPaths, anchorIn, anchorOut, KINDS, SW, SH } from '../props/stations.js';
import { weave } from '../props/loom.js';
// "down the wire": the bridge's letters, washed clean. Real words from the very manuscripts written in P13
// (Heiligenstadt Testament 1802, Dickinson c. 1861, the Eroica title page 1804, Chopin's Berceuse 1844).
const WIRE_CLEAN = 'O ihr Menschen  ·  nur sie, die Kunst, sie hielt mich zurück  ·  Wild nights — Wild nights! Were I with thee  ·  Sinfonia grande  ·  Berceuse  ·  ';

const PAPER = '#EEEBE4';
// the line of stations: a long descending diagonal
const ST = KINDS.map((k, i) => ({ kind: k, x: 800 + i * 1180, y: 520 + i * 300, s: 1, r: 0.04 * Math.sin(i * 1.9) }));
// the grid: all seven in one frame (4 over 3)
const GR = KINDS.map((k, i) => ({ kind: k, x: i < 4 ? 300 + i * 440 : 520 + (i - 4) * 440, y: i < 4 ? 330 : 760, s: 0.52, r: 0 }));
let W, PATHS, GPATHS, RUN, FUT;

const toW = (st, p) => { const c = Math.cos(st.r), s = Math.sin(st.r); return [st.x + st.s * (p[0] * c - p[1] * s), st.y + st.s * (p[0] * s + p[1] * c)]; };
function chain(stations, lead, tail) {
  // one path per station interior plus one per link, in order, so the strength can regenerate at each
  const out = [makePath([lead, toW(stations[0], anchorIn(stations[0].kind))], 3)];
  stations.forEach((st, i) => {
    for (const seg of stationPaths(st.kind)) out.push({ inside: true, path: makePath(seg.map(p => toW(st, p)), 3) });
    const a = toW(st, anchorOut(st.kind)), b = i < stations.length - 1 ? toW(stations[i + 1], anchorIn(stations[i + 1].kind)) : tail;
    const mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2 + (stations[0].s < 1 ? 0 : 60 * Math.sin(i * 2.3))];
    out.push(makePath(spline([a, [a[0] + 60 * st.s, a[1]], mid, [b[0] - 60 * st.s, b[1]], b], 18), 3));
  });
  return out.map(p => (p.inside ? p : { inside: false, path: p }));
}

export default {
  id: 'finale',
  window: tl => [tl.word('fc-1', 0).start, tl.audio.hits.drums_return_after_stop4],
  cuts: tl => [tl.word('fc-1', 0).start, tl.word('fc-1', 1).start, tl.word('fc-3', 0).start, tl.word('fc-3', 1).start, tl.word('fc-4', 0).start, tl.word('fc-6', 0).start],
  async setup(R) {
    W = weave(await R.json('stars'));
    PATHS = chain(ST, [ST[0].x - 2200, ST[0].y - 200], [ST[6].x + 9000, ST[6].y + 400]);
    // the grid reads like two lines of writing: the line runs off the right edge and comes back in on the left
    const row1 = GR.slice(0, 4), row2 = GR.slice(4);
    const yIn = st => toW(st, anchorIn(st.kind))[1], yOut = st => toW(st, anchorOut(st.kind))[1];
    GPATHS = [...chain(row1, [-60, yIn(row1[0])], [1990, yOut(row1[3])]), ...chain(row2, [-60, yIn(row2[0])], [1990, yOut(row2[2])])];
    for (const list of [PATHS, GPATHS]) { let c = 0; for (const p of list) { p.cum = c; c += p.path.total; } }   // one run of words along the whole wire
    RUN = PATHS[PATHS.length - 1].path;
    // the years after 2026: blank pages the line lays down ahead of itself as it runs (the wire along
    // their top rule, like the bridge's own page)
    FUT = [1, 2, 3, 4, 5, 6].map(k => { const sk = 1300 * k, p = RUN.at(sk), r = Math.atan2(p.ty, p.tx), dy = -LINE_Y.us;
      return { sk, label: String(2026 + k), x: p.x - Math.sin(r) * dy, y: p.y + Math.cos(r) * dy, r }; });
  },
  draw(ctx, t, R) {
    const tl = R.tl, C = [tl.word('fc-1', 0).start, tl.word('fc-1', 1).start, tl.word('fc-3', 0).start, tl.word('fc-3', 1).start, tl.word('fc-6', 0).start, tl.word('fc-6', 1).start];
    const tWords = tl.word('fc-2', 0).start, tGhost = tl.word('fc-4', 0).start, tUs = tl.word('fc-5', 0).start;
    const sil = tl.sil[4], tEnd = this.win[1];
    const frozen = t >= sil.start, tt = frozen ? sil.start : t;          // in the silence, time stops
    const hits = C.filter(c => tt >= c).length, last = hits ? C[hits - 1] : -9, act = hits ? Math.exp(-(tt - last) * 4.5) : 0;
    const next = C.find(c => c > tt), pre = !frozen && next !== undefined && next - tt < 0.13;   // every station "ready", a beat-fraction before each Relay!
    const grid = tt >= C[4];
    const cam0 = grid ? gridCam(t, tt, C, sil, tEnd, act) : camera(tt, tl, C, tWords, tGhost, tUs);
    const cam = grid ? cam0 : { ...cam0, z: cam0.z * (1 + 0.06 * act * act) };   // a punch on every Relay!
    const away = smooth(sil.start + 0.05, sil.start + 0.45, t);          // the stations fall away at once
    const straight = ease.io(clamp((t - sil.start - 0.3) / 0.9));         // the line pulls taut, alone
    R.stage.paper(ctx, cam, 'now');
    R.stage.with(ctx, cam, () => {
      const wm = cam.z < 1 ? Math.pow(cam.z, -0.6) : 1, list = grid ? GR : ST, paths = grid ? GPATHS : PATHS;
      if (away < 1) list.forEach(st => {
        const pop = grid ? 1 + 0.045 * act * act : 1;   // all seven jump together on each Relay!
        ctx.save(); ctx.globalAlpha = 1 - away; ctx.translate(st.x, st.y + 40 * away); ctx.rotate(st.r); ctx.scale(st.s * pop, st.s * pop);
        drawStation(ctx, st.kind, { act, hits, pre, t: tt, W, R, big: grid ? 2.2 : 1.6 }); ctx.restore();
      });
      // running on ahead: each blank page lands the moment the line's head reaches it
      if (!grid && tt > tUs && away < 1) {
        const total = RUN.total;
        FUT.forEach(f => {
          const e = (f.sk / total - 0.035) / 0.965, tD = tUs + 1.4 + 3.0 * Math.cbrt(clamp(e));   // inverse of the run below
          const d = clamp((tt - tD) / 0.22); if (d <= 0) return;
          ctx.save(); ctx.globalAlpha = 1 - away; ctx.translate(f.x, f.y); ctx.rotate(f.r); drawBlank(ctx, f.label, { drop: d, R }); ctx.restore();
        });
      }
      // the line: decays along each link, full again leaving every station; thicker for a moment on each hit
      const zoomMix = grid ? 0 : smooth(4, 8, cam.z), boost = (1 + (cam.z < 0.5 ? 1.2 : 0.45) * act) * (pre ? 0.6 : 1);
      const pul = beatPulses(tl, tt, C[0], { amp: 22 * (grid ? 0.6 : 1), speed: 1700, spread: 0.008 });
      ctx.save(); ctx.globalAlpha = 1 - straight;
      paths.forEach((p, i) => {
        if (p === PATHS[PATHS.length - 1] && !grid) {   // the run: outruns the camera after "just us"
          const run = tt < tUs + 1.4 ? 0.035 : 0.035 + 0.965 * ease.in(clamp((tt - tUs - 1.4) / 3.0));
          if (tt > tUs) mileposts(ctx, p.path, run, cam);
          const fast = beatPulses(tl, tt, tUs, { amp: 26, speed: 4200, spread: 0.004 });
          drawSignal(ctx, p.path, { to: run, strength: s => decay(s, 6000), t: tt, seed: 260, paper: PAPER, widthMul: wm * boost, pulses: tt > tUs ? fast : pul }); return;
        }
        if (zoomMix > 0) { const span = 1920 / cam.z; drawTextOnPath(ctx, p.path, WIRE_CLEAN, { size: 4.6, family: '"EB Garamond"', style: 'italic', clipFrom: cam.x - p.path.P[0][0] - span, clipTo: cam.x - p.path.P[0][0] + span, color: '#8F5220', alpha: () => zoomMix, phase: p.cum }); }
        if (zoomMix < 1) { ctx.save(); ctx.globalAlpha *= 1 - zoomMix; drawSignal(ctx, p.path, { strength: p.inside ? 1 : s => decay(s, 2400), t: tt, seed: 240 + i, paper: PAPER, widthMul: wm * boost, pulses: p.inside ? [] : pul }); ctx.restore(); }   // up close the whole wire, inside the stations too, is writing
      });
      ctx.restore();
      // every era's contact, on top of its own stretch of wire: all of them open together, all shut on the Relay!
      if (away < 1) list.forEach(st => {
        const pop = grid ? 1 + 0.045 * act * act : 1;
        ctx.save(); ctx.globalAlpha = (1 - away) * (1 - straight); ctx.translate(st.x, st.y + 40 * away); ctx.rotate(st.r); ctx.scale(st.s * pop, st.s * pop);
        drawContact(ctx, st.kind, { act, hits, lead: !frozen && next !== undefined ? next - tt : 9, big: grid ? 1.5 : 1.3 }); ctx.restore();
      });
    });
    // alone: the line straight across the frame, holding its breath (P16 opens on this)
    if (straight > 0) {
      const tremble = 1.2 * Math.sin(t * 41) * noise1(t * 3, 7);
      const path = makePath([[-60, 540 + tremble], [1980, 540 - tremble]], 6);
      ctx.save(); ctx.globalAlpha = straight; drawSignal(ctx, path, { strength: 1, t, seed: 265, paper: PAPER, wob: 0 }); ctx.restore();
    }
  },
  post: () => ({ vignette: 0.45, grain: 0.08 }),
};

function camera(t, tl, C, tWords, tGhost, tUs) {
  const d = [2 * noise1(t * 0.5, 241), 2 * noise1(t * 0.45, 242)];
  const k = (x, y, z, r = 0) => ({ x: x + d[0], y: y + d[1], z, r });
  const s = i => ST[i];
  if (t < C[1]) { const u = smooth(C[0], C[1], t), a = s(0), b = s(6); return k(lerp(a.x, b.x, 0.5) - 300 + 300 * u, lerp(a.y, b.y, 0.5), 0.27 + 0.02 * u, -Math.atan2(300, 1180)); }   // all of them at once; the chain lies level
  if (t < tWords) { const u = smooth(C[1], tWords, t); return k(lerp(s(0).x, s(1).x, 0.5) + 80 * u, lerp(s(0).y, s(1).y, 0.5), 0.72 + 0.04 * u, 0.05); }
  if (t < C[2]) { const u = (t - tWords) / (C[2] - tWords), p = PATHS[6].path.at(140 + u * 900); return k(p.x, p.y, 7.2 - u, Math.atan2(-p.ty, p.tx) * 0.6); }   // down the wire, 1947→2016
  if (t < C[3]) { const st = s(2), u = smooth(C[2], C[3], t); return k(st.x - 40 + 30 * u, st.y - 30, 1.15, -0.03); }    // 1947: it closes now
  if (t < tGhost) { const st = s(3), u = smooth(C[3], tGhost, t); return k(lerp(st.x, s(4).x, u * 0.85), lerp(st.y, s(4).y, u * 0.85), 1.0 - 0.12 * u, 0.02); }
  if (t < tUs) { const st = s(5), u = smooth(tGhost, tUs, t); return k(st.x - 90 + 160 * u, st.y - 60, 1.55 - 0.1 * u, 0); }   // inside the machine: its own words
  // just us, running on ahead: from the last station, chasing a line that keeps getting away
  const o = RUN.at(0), u = clamp((t - tUs) / (C[4] - tUs));
  return k(lerp(s(6).x - 200, o.x + 3400, ease.in(u)), lerp(s(6).y, o.y + 300, u) - 60 * Math.sin(Math.PI * u), lerp(0.8, 0.48, ease.io(u)), lerp(0, -0.07, u));
}

function gridCam(t, tt, C, sil, tEnd, act = 0) {
  const u = smooth(C[4], sil.start, tt);
  const k = { x: 960 + 14 * act * act * (tt > C[5] ? -1 : 1), y: 545 - 8 * act * act, z: (1.0 + 0.04 * u) * (1 + 0.07 * act * act), r: 0 };   // a punch on each Relay!
  const v = ease.io(clamp((t - sil.start) / (tEnd - sil.start)));
  return { x: k.x, y: lerp(k.y, 540, v), z: lerp(k.z, 1, v), r: 0 };
}

// speed you can see: ruler ticks along the run that the camera keeps passing, a far row of fainter
// ticks sliding slower behind them (parallax); motion blur in the final render streaks both
function mileposts(ctx, path, to, cam) {
  const end = path.total * to, step = 260;
  ctx.save(); ctx.strokeStyle = 'rgba(40,36,30,0.55)'; ctx.lineCap = 'butt';
  for (let s = step, i = 1; s < end; s += step, i++) {
    if (Math.abs(s - 1300 * Math.round(s / 1300)) < 400 && s > 650) continue;   // a page lies there
    const p = path.at(s), L = 34;
    ctx.lineWidth = 1.8; ctx.beginPath(); ctx.moveTo(p.x, p.y + 40); ctx.lineTo(p.x, p.y + 40 + L); ctx.stroke();
  }
  ctx.restore();
  // the far row: in world space but offset by half the camera travel, so it lags behind
  const lag = cam.x * 0.45, o = path.at(0);
  ctx.save(); ctx.strokeStyle = 'rgba(40,36,30,0.18)'; ctx.lineWidth = 1.4;
  for (let i = -40; i < 140; i++) {
    const x = o.x + lag + i * 180, y = o.y + (x - o.x) * 0.044 - 330;
    if (Math.abs(x - cam.x) > 2600 / cam.z) continue;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y - (i % 4 === 0 ? 46 : 22)); ctx.stroke();
  }
  ctx.restore();
}
