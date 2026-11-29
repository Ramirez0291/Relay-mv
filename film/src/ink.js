// Real handwriting from tools/inkcapture, revealed pixel by pixel at the writer's own pace.
// data/ink/manifest.json: { "items": { "<slot>": { "file": "<name>", "speed": 1, "crop": [x,y,w,h]? } } }
// Files per name: <name>_ink.png (RGBA), <name>_time.png (16-bit grey), <name>.json (t0, t1).
// A slot without an asset draws a placeholder so timing and layout can be judged.
import { clamp } from './core.js';

async function png16(url) {   // minimal decoder for the 16-bit greyscale time map (browsers decode PNG to 8 bit)
  const buf = new Uint8Array(await (await fetch(url)).arrayBuffer());
  const dv = new DataView(buf.buffer); let p = 8, w = 0, h = 0, depth = 0, ctype = 0; const idat = [];
  while (p < buf.length) {
    const len = dv.getUint32(p), type = String.fromCharCode(...buf.subarray(p + 4, p + 8));
    if (type === 'IHDR') { w = dv.getUint32(p + 8); h = dv.getUint32(p + 12); depth = buf[p + 16]; ctype = buf[p + 17]; }
    if (type === 'IDAT') idat.push(buf.subarray(p + 8, p + 8 + len));
    if (type === 'IEND') break; p += 12 + len;
  }
  if (depth !== 16 || ctype !== 0) throw Error('time map must be 16-bit greyscale: ' + url);
  const raw = new Uint8Array(await new Response(new Blob(idat).stream().pipeThrough(new DecompressionStream('deflate'))).arrayBuffer());
  const bpp = 2, stride = w * bpp, out = new Uint8Array(h * stride); let prev = new Uint8Array(stride);
  for (let y = 0; y < h; y++) {
    const f = raw[y * (stride + 1)], src = raw.subarray(y * (stride + 1) + 1, (y + 1) * (stride + 1)), row = out.subarray(y * stride, (y + 1) * stride);
    for (let i = 0; i < stride; i++) {
      const a = i >= bpp ? row[i - bpp] : 0, b = prev[i], c = i >= bpp ? prev[i - bpp] : 0;
      let v = src[i];
      if (f === 1) v += a; else if (f === 2) v += b; else if (f === 3) v += (a + b) >> 1;
      else if (f === 4) { const pp = a + b - c, pa = Math.abs(pp - a), pb = Math.abs(pp - b), pc = Math.abs(pp - c); v += pa <= pb && pa <= pc ? a : pb <= pc ? b : c; }
      row[i] = v & 255;
    }
    prev = row;
  }
  const t = new Float32Array(w * h);
  for (let i = 0; i < w * h; i++) t[i] = ((out[2 * i] << 8) | out[2 * i + 1]) / 65535;
  return { w, h, t };
}

const VS = `#version 300 es
in vec2 p; out vec2 uv; void main(){ uv = vec2(p.x*.5+.5, .5-p.y*.5); gl_Position = vec4(p,0,1); }`;
const FS = `#version 300 es
precision highp float; in vec2 uv; out vec4 o;
uniform sampler2D ink, tm; uniform float t, fps, mul; uniform vec3 tint; uniform float useTint;
void main(){
  vec4 c = texture(ink, uv); float tp = texture(tm, uv).r;
  float a = c.a * clamp((t - tp) * fps + 1.0, 0.0, 1.0) * mul;
  vec3 rgb = mix(c.rgb, tint, useTint);
  o = vec4(rgb * a, a);
}`;

export class InkBank {
  constructor(manifest, base = 'data/ink/') { this.m = manifest?.items ?? {}; this.base = base; this.items = {}; this.gl = null; }
  async load() {
    for (const [slot, it] of Object.entries(this.m)) {
      try {
        const name = it.file ?? slot;
        const meta = await (await fetch(`${this.base}${name}.json`)).json();
        const img = await createImageBitmap(await (await fetch(`${this.base}${name}_ink.png`)).blob(), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
        const tm = await png16(`${this.base}${name}_time.png`);
        this.items[slot] = { ...it, meta, img, tm, span: Math.max(meta.t1 - meta.t0, 1e-3), tex: null };
      } catch (e) { console.warn('ink slot', slot, e.message); }
    }
  }
  has(slot) { return !!this.items[slot]; }
  duration(slot) { const it = this.items[slot]; return it ? it.span / (it.speed ?? 1) : null; }
  initGL() {
    const c = this.canvas = document.createElement('canvas'), gl = this.gl = c.getContext('webgl2', { premultipliedAlpha: true, preserveDrawingBuffer: true });
    const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(s)); return s; };
    const pr = this.pr = gl.createProgram(); gl.attachShader(pr, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(pr);
    const vb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(pr, 'p'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  }
  textures(it) {
    const gl = this.gl;
    const mk = () => { const x = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, x); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); return x; };
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
    const ink = mk(); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, it.img);
    const tm = mk(); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R32F, it.tm.w, it.tm.h, 0, gl.RED, gl.FLOAT, it.tm.t);
    it.tex = { ink, tm };
  }
  // tw: seconds into the writing (writer's own clock, already scaled); rect in world units
  draw(ctx, slot, tw, rect, o = {}) {
    const it = this.items[slot]; if (!it) return false;
    if (!this.gl) this.initGL();
    if (!it.tex) this.textures(it);
    const gl = this.gl, c = this.canvas, W = it.img.width, H = it.img.height;
    if (c.width !== W || c.height !== H) { c.width = W; c.height = H; }
    gl.viewport(0, 0, W, H); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.useProgram(this.pr);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, it.tex.ink); gl.uniform1i(gl.getUniformLocation(this.pr, 'ink'), 0);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, it.tex.tm); gl.uniform1i(gl.getUniformLocation(this.pr, 'tm'), 1);
    gl.uniform1f(gl.getUniformLocation(this.pr, 't'), clamp(tw / it.span, -1, 2));
    gl.uniform1f(gl.getUniformLocation(this.pr, 'fps'), it.span * 30);           // one 30 fps frame of soft edge
    gl.uniform1f(gl.getUniformLocation(this.pr, 'mul'), o.alpha ?? 1);
    const tint = o.tint ? [1, 3, 5].map(i => parseInt(o.tint.slice(i, i + 2), 16) / 255) : [0, 0, 0];
    gl.uniform3fv(gl.getUniformLocation(this.pr, 'tint'), tint); gl.uniform1f(gl.getUniformLocation(this.pr, 'useTint'), o.tint ? (o.tintAmt ?? 1) : 0);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    const [x, y, w, h] = rect, s = Math.min(w / W, h / H), dw = W * s, dh = H * s;
    ctx.drawImage(c, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
    return true;
  }
}

// Placeholder: shows where a handwriting slot sits and how long it takes. Not meant to ship.
export function inkPlaceholder(ctx, text, x, y, u, o = {}) {
  ctx.save();
  ctx.font = o.font ?? 'italic 34px "EB Garamond"'; ctx.fillStyle = o.color ?? '#5B5B5E'; ctx.textBaseline = 'alphabetic';
  const lines = text.split('\n'), lh = o.lh ?? 44, total = lines.reduce((a, l) => a + l.length, 0);
  let budget = Math.floor(clamp(u) * total);
  lines.forEach((l, i) => { if (budget <= 0) return; const s = l.slice(0, budget); budget -= l.length; ctx.globalAlpha = o.alpha ?? 0.85; ctx.fillText(s, x, y + i * lh); });
  if ((o.tag ?? globalThis.INK_TAGS) && u > 0) { ctx.globalAlpha = 0.35; ctx.font = '13px "Courier Prime"'; ctx.fillText(`[ink: ${o.slot ?? 'slot'}]`, x, y - (o.size ?? 34) - 6); }
  ctx.restore();
}
