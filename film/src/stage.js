// Camera, tiled paper in world space, screen-space grain and vignette.
import { ERA, makePaper, makeGrain, makeVignette } from './paper.js';
import { clamp, lerp, mixHex } from './core.js';

export const W = 1920, H = 1080;
const TILE = 1024;

export class Stage {
  constructor() {
    this.tiles = {};
    for (const [k, e] of Object.entries(ERA)) this.tiles[k] = makePaper(TILE, TILE, e.paper, { aged: e.aged, seed: k.length * 13 + 7, edge: false });
    this.grain = makeGrain(256, 8);
    this.vig = makeVignette(W, H);
    this.frame = 0;
  }
  // cam: { x, y, z, r } — world point at screen centre, zoom, rotation (rad)
  apply(ctx, cam) {
    ctx.translate(W / 2, H / 2);
    if (cam.r) ctx.rotate(cam.r);
    ctx.scale(cam.z, cam.z);
    ctx.translate(-cam.x, -cam.y);
  }
  with(ctx, cam, fn) { ctx.save(); this.apply(ctx, cam); fn(); ctx.restore(); }
  worldRect(cam) {
    const c = Math.cos(-(cam.r || 0)), s = Math.sin(-(cam.r || 0)), xs = [], ys = [];
    for (const [sx, sy] of [[0, 0], [W, 0], [0, H], [W, H]]) {
      const dx = (sx - W / 2) / cam.z, dy = (sy - H / 2) / cam.z;
      xs.push(cam.x + dx * c - dy * s); ys.push(cam.y + dx * s + dy * c);
    }
    return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
  }
  // paper drawn in world space with mirrored tiling (seamless without a periodic noise)
  paperTiles(ctx, cam, era, alpha = 1) {
    const img = typeof era === "string" ? this.tiles[era] : era;
    // magnified tiles would show their mirror seams: the texture thins out to flat paper (the colour stays)
    const texA = cam.z > 2.2 ? alpha * clamp(1 - (cam.z - 2.2) * 0.3) : alpha;
    const [x0, y0, x1, y1] = this.worldRect(cam);
    ctx.save(); this.apply(ctx, cam); ctx.globalAlpha = alpha;
    // base colour under the tiles, so minified tile edges never let the black canvas show through
    if (typeof era === 'string' && ERA[era]) { ctx.fillStyle = ERA[era].paper; ctx.fillRect(x0 - 4, y0 - 4, x1 - x0 + 8, y1 - y0 + 8); }
    ctx.globalAlpha = texA;
    if (texA < 0.002) { ctx.restore(); return; }
    const i0 = Math.floor(x0 / TILE), i1 = Math.floor(x1 / TILE), j0 = Math.floor(y0 / TILE), j1 = Math.floor(y1 / TILE);
    for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) {
      ctx.save(); ctx.translate(i * TILE, j * TILE);
      const fx = i & 1, fy = j & 1;
      if (fx || fy) { ctx.translate(fx ? TILE : 0, fy ? TILE : 0); ctx.scale(fx ? -1 : 1, fy ? -1 : 1); }
      ctx.drawImage(img, -1, -1, TILE + 2, TILE + 2);
      ctx.restore();
    }
    ctx.restore();
  }
  // one large dark sheet, never tiled (the hums sit still, so seams would show)
  darkSheet(ctx, alpha = 1, z = 1) {
    if (!this.dark) this.dark = makePaper(2112, 1188, '#24211D', { aged: 0.35, seed: 77 });
    ctx.save(); ctx.setTransform(ctx.__base); ctx.globalAlpha *= alpha;
    const w = 2112 * z, h = 1188 * z; ctx.drawImage(this.dark, (W - w) / 2, (H - h) / 2, w, h); ctx.restore();
  }
  // blend between two eras (u = 0 → a, 1 → b), plus a flat tint so colour moves smoothly
  paper(ctx, cam, a, b = null, u = 0) {
    this.paperTiles(ctx, cam, a, 1);
    if (b && u > 0.001) this.paperTiles(ctx, cam, b, clamp(u));
  }
  post(ctx, t, o = {}) {
    ctx.save();
    ctx.setTransform(ctx.__base);
    ctx.globalAlpha = o.vignette ?? 0.55; ctx.drawImage(this.vig, 0, 0, W, H);
    // grain, deterministic per frame index of a 60 fps clock
    const f = Math.floor(t * 60), n = this.grain.length, g = this.grain[((f % n) + n) % n];   // the blur's first sub-frame can sit just before t = 0
    const pat = ctx.createPattern(g, 'repeat');
    const ox = (f * 97) % 256, oy = (f * 61) % 256;
    ctx.translate(-ox, -oy);
    ctx.globalCompositeOperation = o.grainMode ?? 'overlay';
    ctx.globalAlpha = o.grain ?? 0.09; ctx.fillStyle = pat; ctx.fillRect(0, 0, W + 256, H + 256);
    ctx.restore();
  }
}

export const camLerp = (A, B, u) => ({ x: lerp(A.x, B.x, u), y: lerp(A.y, B.y, u), z: Math.exp(lerp(Math.log(A.z), Math.log(B.z), u)), r: lerp(A.r || 0, B.r || 0, u) });
export const eraInk = (a, b, u) => mixHex(ERA[a].ink, ERA[b].ink, u);
export const eraPaper = (a, b, u) => mixHex(ERA[a].paper, ERA[b].paper, u);
