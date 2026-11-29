// RELAY v3 film engine. Every frame is a pure function of song time t.
// window.MV = { duration, renderFrame(t), renderBlur(t, fps, shutter, n), canvas, grab(q), lum(), plateAt(t) }
import { Timeline } from './timeline.js';
import { Stage, W, H } from './stage.js';
import { InkBank } from './ink.js';
import { setMothImage } from './props/ledger.js';
import { buildLyrics, drawLyrics } from './lyrics.js';

const PLATES = ['p00_open', 'p01_loom', 'p02_moth', 'p03_hum', 'p04_relay', 'p05_post', 'p06_kifu', 'p07_fold',
  'p08_hum2', 'p09_relay2', 'p10_break', 'p11_cursor', 'p12_riemann', 'p13_letters', 'p14_clean', 'p15_finale', 'p16_coda'];

const q = new URLSearchParams(location.search);
const RENDER = q.has('render');
// slot names on the handwriting placeholders: off in the film, on with ?ink (for whoever is writing them)
globalThis.INK_TAGS = q.has('ink');
const CW = +(q.get('w') || 1920), CH = +(q.get('h') || 1080);

const canvas = document.getElementById('film');
canvas.width = CW; canvas.height = CH;
const ctx = canvas.getContext('2d', { alpha: false });
const acc = document.createElement('canvas'); acc.width = CW; acc.height = CH;
const actx = acc.getContext('2d', { alpha: false });
const base = new DOMMatrix().scale(CW / W, CH / H);

async function loadJSON(p) { const r = await fetch(p); if (!r.ok) throw Error(p); return r.json(); }

async function boot() {
  await Promise.all([
    '400 20px "EB Garamond"', 'italic 400 20px "EB Garamond"', '500 20px "EB Garamond"',
    '400 20px "Courier Prime"', '700 20px "Courier Prime"', '400 20px "JetBrains Mono"', '700 20px "JetBrains Mono"', '20px MathFallback',
  ].map(f => document.fonts.load(f, 'Aä½∀ℂ')));
  const tl = await Timeline.load('data/');
  const [kifu, protein, zeta, ink] = await Promise.all(['kifu', 'protein', 'zeta'].map(n => loadJSON(`data/${n}.json`)).concat(loadJSON('data/ink/manifest.json').catch(() => ({ items: {} }))));
  const cache = {};
  const R = { tl, stage: new Stage(), data: { kifu, protein, zeta, ink }, W, H, cuts: [],
    json: n => (cache[n] ??= loadJSON(`data/${n}.json`)) };
  const plates = [];
  for (const id of PLATES) {
    let mod;
    try { mod = (await import(`./plates/${id}.js`)).default; }
    catch (e) { console.warn('plate missing', id, e.message); mod = null; }
    if (mod) { const p = mod; p.win = p.window(tl); if (p.setup) await p.setup(R); plates.push(p); for (const c of p.cuts?.(tl) ?? []) R.cuts.push(c); }
  }
  plates.sort((a, b) => a.win[0] - b.win[0]);
  R.cuts.sort((a, b) => a - b);
  R.plates = plates;
  R.ink = new InkBank(ink); await R.ink.load();
  // real images: the 1947 moth (cut from NH 96566-KN) and the carbon-paper and silk textures from data/props
  const bitmap = async p => { try { const r = await fetch(p); if (!r.ok) return null; return await createImageBitmap(await r.blob()); } catch { return null; } };
  const [moth, carbon, warp] = await Promise.all(['moth_1947', 'carbon_paper_vintage_tile1024', 'coda_1804_warp_silk'].map(n => bitmap(`data/props/${n}.png`)));
  if (moth) setMothImage(moth);
  R.img = { carbon, warp };
  R.lyrics = buildLyrics(tl, await loadJSON('data/lyrics_segments.json'));
  const duration = plates.length ? Math.max(...plates.map(p => p.win[1])) : tl.cut;

  function plateAt(t) { let p = plates[0]; for (const x of plates) if (t >= x.win[0]) p = x; return p; }

  function draw(c, t) {
    c.setTransform(base); c.__base = base;
    c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
    c.fillStyle = '#000'; c.fillRect(0, 0, W, H);
    const p = plateAt(t);
    if (!p) return;
    c.save(); p.draw(c, t, R, (t - p.win[0]) / (p.win[1] - p.win[0])); c.restore();
    c.save(); c.setTransform(base); drawLyrics(c, t, R, p.id); c.restore();   // the sung words, made of the scene's material
    if (!p.noPost) R.stage.post(c, t, p.post?.(t, R) ?? {});
  }

  function renderBlur(t, fps = 60, shutter = 0.25, n = 4) {
    if (n <= 1) { draw(ctx, t); return; }
    const span = shutter / fps;
    // never smear across a hard cut: samples before a cut inside the shutter are pulled to the cut
    let lo = t - span; for (const c of R.cuts) if (c > lo && c <= t) lo = c;
    for (let k = 0; k < n; k++) {
      const tk = lo + (t - lo) * (n === 1 ? 1 : k / (n - 1));
      draw(actx, tk);
      ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1 / (k + 1); ctx.drawImage(acc, 0, 0); ctx.globalAlpha = 1;
    }
  }

  const lumC = document.createElement('canvas'); lumC.width = 48; lumC.height = 27;
  const lctx = lumC.getContext('2d', { willReadFrequently: true });
  window.MV = {
    duration, canvas, plates: plates.map(p => ({ id: p.id, win: p.win })), cuts: R.cuts,
    renderFrame: t => draw(ctx, t), renderBlur, plateAt: t => plateAt(t)?.id,
    grab: (qual = 0.92) => canvas.toDataURL('image/jpeg', qual),
    lum() { // mean luma and the share of very bright pixels, for the flash check
      lctx.drawImage(canvas, 0, 0, 48, 27); const d = lctx.getImageData(0, 0, 48, 27).data; let s = 0, hi = 0;
      for (let i = 0; i < d.length; i += 4) { const y = (0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2]) / 255; s += y; if (y > 0.8) hi++; }
      return [s / (d.length / 4), hi / (d.length / 4)];
    },
  };
  window.MV_READY = true;
  if (!RENDER) player(duration, draw);
}

function player(duration, draw) {
  const audio = new Audio('audio/relay.mp3'); audio.preload = 'auto';
  const hud = document.getElementById('hud');
  let t = +(q.get('t') || 0), playing = false, last = performance.now();
  audio.currentTime = t;
  const toggle = () => { playing = !playing; if (playing) { audio.currentTime = Math.min(t, 240.8); audio.play().catch(() => {}); } else audio.pause(); };
  canvas.addEventListener('click', toggle);
  addEventListener('keydown', e => {
    if (e.code === 'Space') { e.preventDefault(); toggle(); }
    const j = e.shiftKey ? 0.1 : e.altKey ? 1 / 60 : 2;
    if (e.code === 'ArrowRight') { t = Math.min(duration, t + j); audio.currentTime = Math.min(t, 240.8); }
    if (e.code === 'ArrowLeft') { t = Math.max(0, t - j); audio.currentTime = t; }
  });
  (function loop(now) {
    if (playing) { t = audio.ended || t >= 240.8 ? t + (now - last) / 1000 : audio.currentTime; if (t >= duration) { playing = false; audio.pause(); } }
    last = now;
    draw(ctx, t);
    hud.textContent = `${t.toFixed(2)}s  ${window.MV.plateAt(t) ?? ''}  bar ${((t - 0.244) / 1.764825).toFixed(2)}   [space] play  [←/→] ±2s  [shift] ±0.1s  [alt] ±1f`;
    requestAnimationFrame(loop);
  })(performance.now());
}

boot().catch(e => { console.error(e); document.title = 'ERROR ' + e.message; window.MV_ERROR = String(e.stack || e); });
