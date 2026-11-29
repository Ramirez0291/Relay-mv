// The sung words as part of the staging, not subtitles. Every word lands when it is sung, made of the
// scene's own material: punched into a card in 1804, typed in 1947, printed in 2016, typed as a Lean
// comment at 3 a.m., chalked on the 1859 board, typed (and crossed out, and blacked out) in the bridge.
// Each "Relay!" lands in the schematic's own tracked title lettering. When a line is done it is not faded
// away: it is pulled off to the right, handed down the line. (The two hums put their words on the
// trembling wire itself: see plates p03/p08, which call humWords.)
import { clamp, lerp, ease, smooth, rng } from './core.js';
import { makePath, drawTextOnPath } from './line.js';
import { chalkText } from './props/chalk.js';

// display tokens ("eighteen-oh-four,") timed from the aligned spoken words ("eighteen" "oh" "four")
function spokenCount(tok) {
  return tok.split('-').reduce((n, p) => n + (/\d/.test(p) ? 1 : Math.max(p.split('.').filter(x => /[A-Za-z']/.test(x)).length, /[A-Za-z0-9]/.test(p) ? 1 : 0)), 0);
}
export function buildLyrics(tl, segments) {
  const out = [];
  for (const b of segments.blocks) for (const L of b.lines) {
    const words = tl.line(L.id).words, toks = []; let k = 0;
    for (const raw of L.display.split(/\s+/)) {
      if (!/[A-Za-z0-9]/.test(raw)) { if (toks.length) toks[toks.length - 1].text += ' ' + raw; continue; }   // a lone dash joins the word before it
      const n = Math.max(1, spokenCount(raw)), w0 = words[Math.min(k, words.length - 1)], w1 = words[Math.min(k + n - 1, words.length - 1)];
      toks.push({ text: raw, start: w0.start, end: w1.end }); k += n;
    }
    out.push({ id: L.id, display: L.display, toks, start: toks[0].start, end: toks[toks.length - 1].end });
  }
  out.sort((a, b) => a.start - b.start);
  // a line leaves before the next one lands (same row, so the eye never jumps): its exit is fitted into the gap
  out.forEach((l, i) => { const nx = out[i + 1]; l.row = 0;
    l.exit = nx ? Math.min(0.4, Math.max(0.14, nx.start - l.end - 0.04)) : 0.4;
    l.until = Math.max(l.end + 0.03, Math.min(l.end + 1.8, nx ? nx.start - l.exit - 0.02 : l.end + 1.8)); });
  return out;
}

const DARK = new Set(['hum', 'hum2', 'relay2', 'cursor', 'riemann']);
function plateIdAt(R, t) { let id = null; for (const p of R.plates ?? []) if (t >= p.win[0]) id = p.id; return id; }
function styleOf(id) {
  if (/^pre/.test(id)) return null;                                     // on the wire (p03/p08)
  if (/^v1-[1-4]$/.test(id)) return 'punch';
  if (/^v1-/.test(id)) return 'type';
  if (/^(ch\d|fc)-(1|3|6)$/.test(id)) return 'relay';
  if (/^(ch\d|fc)-/.test(id)) return 'wire';
  if (/^v2-/.test(id)) return 'print';
  if (/^v3-[1-4]$/.test(id)) return 'term';
  if (/^v3-/.test(id)) return 'chalk';
  if (/^br-/.test(id)) return 'type';
  return 'print';
}

// ---- the layer, drawn over each plate in screen space (before grain and vignette) ----
export function drawLyrics(ctx, t, R, plateId) {
  if (!R.lyrics || plateId === 'coda') return;
  for (const L of R.lyrics) {
    if (t < L.start - 0.12 || t > L.until + L.exit) continue;
    const st = styleOf(L.id); if (!st) continue;
    const ex = ease.in(clamp((t - L.until) / L.exit));                  // handed down the line
    // ink follows the scene the line was sung into, not whatever the next cut brings (a dark line stays light)
    const dark = DARK.has(plateIdAt(R, L.start + 0.05));
    if (ex >= 1) continue;
    ctx.save();
    ctx.translate(300 * ex * ex, 0); ctx.globalAlpha = 1 - ex;
    ({ punch, type, relay, wire, print, term, chalk })[st](ctx, t, L, { dark, plateId, ex, R });
    ctx.restore();
  }
}

const shown = (tok, t) => t >= tok.start - 0.02;
// characters of a token revealed across (part of) its sung duration
const chars = (tok, t, k = 0.6) => { const d = Math.max(0.08, Math.min(0.3, (tok.end - tok.start) * k)); return Math.floor(clamp((t - tok.start + 0.02) / d) * tok.text.length + 1e-6); };

// lay tokens out left to right from x, wrapping at maxW; returns [{tok, x, y}]
function layout(ctx, L, x, y, font, gap, maxW = 1700, lh = 64, o = {}) {
  ctx.font = font; const out = []; let cx = x, cy = y + (o.rowStep ?? -lh) * L.row;   // consecutive lines on alternate rows, so one leaving never sits on the next
  if (o.right) { const tw = L.toks.reduce((a, tk) => a + ctx.measureText(tk.text).width + gap, -gap); cx = x = o.right - tw; }
  for (const tok of L.toks) { const w = ctx.measureText(tok.text).width; if (cx > x && cx + w > x + maxW) { cx = x; cy += lh; } out.push({ tok, x: cx, y: cy, w }); cx += w + gap; }
  return out;
}

// 1804: punched into a strip of pressboard, each letter a pattern of holes
const holeCache = new Map();
function holesOf(text, px) {
  const key = text + '|' + px; if (holeCache.has(key)) return holeCache.get(key);
  const c = document.createElement('canvas'), x = c.getContext('2d'); x.font = `700 ${px}px "Courier Prime"`;
  const w = Math.ceil(x.measureText(text).width) + 4, h = Math.ceil(px * 1.1); c.width = w; c.height = h;
  x.font = `700 ${px}px "Courier Prime"`; x.textBaseline = 'alphabetic'; x.fillStyle = '#000'; x.fillText(text, 2, px * 0.85);
  const d = x.getImageData(0, 0, w, h).data, step = px / 9, pts = [];
  for (let gx = step / 2; gx < w; gx += step) for (let gy = step / 2; gy < h; gy += step) if (d[(Math.floor(gy) * w + Math.floor(gx)) * 4 + 3] > 110) pts.push([gx, gy - px * 0.85]);
  const r = { pts, w, step }; holeCache.set(key, r); return r;
}
function punch(ctx, t, L, o) {
  const px = 58, x0 = 130, y0 = 968, gap = 26;
  const items = []; let cx = x0;
  for (const tok of L.toks) { const H = holesOf(tok.text, px); items.push({ tok, H, x: cx }); cx += H.w + gap; }
  const last = items.filter(it => shown(it.tok, t)).pop(); if (!last) return;
  const stripR = last.x + last.H.w * clamp((t - last.tok.start) / 0.12) + 30;
  ctx.save();
  ctx.shadowColor = 'rgba(50,36,20,0.3)'; ctx.shadowBlur = 10; ctx.shadowOffsetY = 4;
  ctx.fillStyle = '#C9B48C'; ctx.fillRect(x0 - 30, y0 - px * 0.95, stripR - x0 + 30, px * 1.35); ctx.shadowColor = 'transparent';
  ctx.fillStyle = 'rgba(255,248,230,0.22)'; ctx.fillRect(x0 - 30, y0 - px * 0.95, stripR - x0 + 30, 3);
  for (const it of items) {
    if (!shown(it.tok, t)) continue;
    const u = clamp((t - it.tok.start) / 0.12), lim = it.H.w * u;          // the punch runs across the letters
    for (const [hx, hy] of it.H.pts) {
      if (hx > lim) continue;
      const X = it.x + hx, Y = y0 + hy, r = it.H.step * 0.36;
      ctx.fillStyle = '#2A1D12'; ctx.beginPath(); ctx.arc(X, Y, r, 0, 7); ctx.fill();
      ctx.strokeStyle = 'rgba(255,246,222,0.45)'; ctx.lineWidth = 0.9; ctx.beginPath(); ctx.arc(X, Y, r + 0.7, Math.PI * 0.15, Math.PI * 0.85); ctx.stroke();
    }
  }
  ctx.restore();
}

// a typewriter: each character struck, a little off its line, the ribbon's ink uneven
function type(ctx, t, L, o) {
  const bridge = /^br-/.test(L.id), big = L.id === 'br-7';
  const px = big ? 64 : 40, font = `${big ? 700 : 400} ${px}px "Courier Prime"`;
  const x0 = 130, y0 = big ? 960 : 1000, ink = o.dark ? '#DAD3C4' : bridge ? '#22222A' : '#3A3A3E';
  const lay = layout(ctx, L, x0, y0, font, px * 0.6, 1700, 58, { right: /^v1-/.test(L.id) ? 1790 : 0 });   // 1947: the right margin of the log, clear of the drawing
  ctx.save(); ctx.font = font; ctx.textBaseline = 'alphabetic'; if (!o.dark) ctx.globalCompositeOperation = 'multiply';
  const g = ctx.globalAlpha;
  for (const it of lay) {
    if (big ? t < it.tok.start - 0.1 : !shown(it.tok, t)) continue;
    const n = big ? it.tok.text.length : chars(it.tok, t), r = rng(it.tok.start * 1000 | 0); let cx = it.x;   // Zero. One.: struck whole, on the note
    for (let i = 0; i < it.tok.text.length; i++) {
      const ch = it.tok.text[i], w = ctx.measureText(ch).width, dy = (r() - 0.5) * 2.4, a = 0.7 + 0.3 * r();
      if (i < n) { ctx.globalAlpha = g * a; ctx.fillStyle = ink; ctx.fillText(ch, cx, it.y + dy); }
      cx += w;
    }
    // the bridge's own edits: the crossed-out lines get crossed out, the lies get blacked out
    const done = clamp((t - it.tok.end - 0.05) / 0.25);
    if (done > 0 && /^crossed-out/.test(it.tok.text)) { ctx.globalAlpha = g; ctx.strokeStyle = ink; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(it.x - 4, it.y - px * 0.3); ctx.lineTo(it.x - 4 + (it.w + 8) * done, it.y - px * 0.34); ctx.stroke(); }
    if (done > 0 && /^lies/.test(it.tok.text)) { ctx.globalAlpha = g * 0.92; ctx.fillStyle = '#18181C'; ctx.fillRect(it.x - 5, it.y - px * 0.82, (it.w + 10) * done, px * 1.0); }
  }
  ctx.restore();
}

// Relay!: the schematic's title lettering, tracked wide, landing on the word
function relay(ctx, t, L, o) {
  const px = 92, font = `700 ${px}px "Courier Prime"`, ink = o.dark ? '#E7A468' : '#1C1C1E';
  ctx.save(); ctx.font = font; ctx.textBaseline = 'alphabetic'; ctx.textAlign = 'center'; if (!o.dark) ctx.globalCompositeOperation = 'multiply';
  ctx.letterSpacing = `${px * 0.32}px`;
  L.toks.forEach((tok, i) => {
    if (!shown(tok, t)) return;
    const k = ease.out(clamp((t - tok.start) / 0.09)), x = 960 + (i ? 1 : -1) * 430, y = 1042;   // the bottom edge, below the coil's terminals
    ctx.save(); ctx.translate(x, y); ctx.scale(lerp(1.22, 1, k), lerp(1.22, 1, k)); ctx.globalAlpha *= k * 0.92; ctx.fillStyle = ink;
    ctx.fillText('RELAY', 0, 0); ctx.restore();
  });
  ctx.restore();
}

// the chorus lines: the wire's own italic, in copper (the words the wire carries)
function wire(ctx, t, L, o) {
  const px = 54, font = `italic 400 ${px}px "EB Garamond"`, ink = o.dark ? '#E2A66C' : '#8F5220';
  const run = L.id === 'fc-5' || L.id === 'fc-7b';
  const lay = layout(ctx, L, 130, 150, font, px * 0.32, 1700, 64, { rowStep: 66 });   // the top of the frame: the relays below keep their space
  ctx.save(); ctx.font = font; ctx.fillStyle = ink; if (!o.dark) ctx.globalCompositeOperation = 'multiply';
  const g = ctx.globalAlpha;
  for (const it of lay) {
    if (!shown(it.tok, t)) continue;
    const k = ease.out(clamp((t - it.tok.start) / 0.18));
    // "running on ahead": the words keep going, faster than they were sung
    const ahead = run ? 120 * Math.pow(Math.max(0, t - L.start), 1.7) : 0;   // the whole line, never word over word
    ctx.globalAlpha = g * k; ctx.fillText(it.tok.text, it.x + (1 - k) * -14 + ahead, it.y);
  }
  ctx.restore();
}

// 2016 / 2020: printed, the ink settling into the paper
function print(ctx, t, L, o) {
  const px = 48, font = `400 ${px}px "EB Garamond"`, lay = layout(ctx, L, 130, 1000, font, px * 0.3, 1700, 60);
  ctx.save(); ctx.font = font;
  const g = ctx.globalAlpha, vis = lay.filter(it => shown(it.tok, t));
  if (vis.length && !o.dark) {   // a pale slip of the record's own paper under the words, so they read over stones and grid
    const x1 = vis[vis.length - 1].x + vis[vis.length - 1].w, y = lay[0].y;
    ctx.save(); ctx.globalAlpha = g * 0.84; ctx.fillStyle = '#F3F2EE'; ctx.shadowColor = 'rgba(243,242,238,0.9)'; ctx.shadowBlur = 26;
    ctx.fillRect(lay[0].x - 22, y - px * 0.95, x1 - lay[0].x + 44, px * 1.32); ctx.restore();
  }
  ctx.fillStyle = o.dark ? '#E8E2D2' : '#161616'; if (!o.dark) ctx.globalCompositeOperation = 'multiply';
  for (const it of lay) { if (!shown(it.tok, t)) continue; const k = clamp((t - it.tok.start) / 0.14); ctx.globalAlpha = g * k; ctx.fillText(it.tok.text, it.x, it.y); }
  ctx.restore();
}

// 3 a.m.: typed into the same terminal as a Lean comment
function term(ctx, t, L, o) {
  const lit = o.plateId === 'cursor', px = 26, font = `${px}px "JetBrains Mono", MathFallback`;
  ctx.save(); ctx.font = font; ctx.textBaseline = 'alphabetic';
  const s = '-- ' + L.toks.map(tk => tk.text).join(' ').toLowerCase().replace(/[.,]$/, '');
  // characters: the comment marker at once, then each word as it is sung
  let n = 3, acc = 3;
  for (const tk of L.toks) { const len = tk.text.length + 1; if (shown(tk, t)) n = acc + Math.min(len, chars(tk, t, 0.8)); acc += len; }
  const line = s.slice(0, n);
  const y = { 'v3-1': 110, 'v3-2': 152, 'v3-3': 110, 'v3-4': 152 }[L.id] ?? 110;   // scrollback at the top of the screen, clear of the desk
  if (lit) { ctx.shadowColor = 'rgba(170,200,235,0.45)'; ctx.shadowBlur = 6; ctx.fillStyle = 'rgba(150,170,190,0.85)'; }
  else ctx.fillStyle = '#2A2A30';
  ctx.fillText(line, 300, y);
  ctx.restore();
}

// 1859: chalk on the board
function chalk(ctx, t, L, o) {
  const px = 50, font = `italic ${px}px "EB Garamond"`, lay = layout(ctx, L, 130, 1000, font, px * 0.3);
  for (const it of lay) { if (!shown(it.tok, t)) continue; const k = clamp((t - it.tok.start) / 0.2); chalkText(ctx, it.tok.text, it.x - 8, it.y - px * 1.15 - 6, { font, alpha: k * ctx.globalAlpha * 0.92 }); }
}

// the hums: the words ride the trembling line itself, a little above it (lead > 0: they arrive first)
export function humWords(ctx, t, R, path, ids, o = {}) {
  if (!R.lyrics) return;
  const lead = o.lead ?? 0;
  for (const id of ids) {
    const L = R.lyrics.find(l => l.id === id); if (!L) continue;
    if (t + lead < L.start - 0.05 || t > L.until + 0.4) continue;
    const ex = ease.in(clamp((t - L.until) / 0.4));
    const text = L.toks.filter(tk => t + lead >= tk.start - 0.02).map(tk => tk.text).join('  ');
    if (!text) continue;
    const off = makePath(path.P.map(([x, y]) => [x, y - 46]), 3);
    ctx.save(); ctx.font = 'italic 40px "EB Garamond"'; const w = ctx.measureText(text).width + 0.06 * 40 * text.length; ctx.restore();
    const from = 0.09 + 0.4 * ex * ex;   // one copy of the words, sliding on down the wire when the line is done
    drawTextOnPath(ctx, off, text, { size: 40, family: '"EB Garamond"', style: 'italic', color: '#C8915E', from, to: Math.min(1, from + (w + 8) / off.total), alpha: () => (1 - ex) * 0.92, tracking: 0.06 });
  }
}

// how much a sung RELAY is on screen now (0..1, with soft edges): plates use it to clear room under it
export function relayPresence(R, t) {
  let v = 0;
  for (const L of R.lyrics ?? []) { if (styleOf(L.id) !== 'relay') continue; v = Math.max(v, smooth(L.start - 0.25, L.start - 0.02, t) * (1 - smooth(L.until, L.until + L.exit, t))); }
  return v;
}
