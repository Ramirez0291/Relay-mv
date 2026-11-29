/* RELAY v3 — stills, preview clips and the final render of film/index.html.
   node tools/film.cjs stills --times 2,9.5,30 [--out review/stills] [--w 1920 --h 1080]
   node tools/film.cjs render [--from 0 --to end] [--fps 60] [--blur 4] [--shutter 0.25] [--w 1920 --h 1080] [--out dist/Relay_v3.mp4]
   options: --chrome <path>  --jpeg (force the JPEG pipe instead of WebCodecs)  --lum <csv> (per-frame luma, for the flash check)
   Needs playwright-core (npm i) and ffmpeg on PATH. Uses GPU Chrome/Edge when it can find one. */
const { chromium } = require('playwright-core');
const fs = require('node:fs'), os = require('node:os'), path = require('node:path'), http = require('node:http');
const { spawn, spawnSync } = require('node:child_process'), { once } = require('node:events');

const argv = process.argv.slice(2), cmd = argv[0];
const arg = (k, d) => { const i = argv.indexOf('--' + k); return i < 0 ? d : argv[i + 1]; };
const flag = k => argv.includes('--' + k);
const root = path.resolve(__dirname, '..'), film = path.join(root, 'film');
const W = +arg('w', 1920), H = +arg('h', 1080);
const chrome = arg('chrome', process.env.CHROME_PATH || [
  (process.env.ProgramFiles || '') + '/Google/Chrome/Application/chrome.exe',
  (process.env['ProgramFiles(x86)'] || '') + '/Microsoft/Edge/Application/msedge.exe',
  '/usr/bin/google-chrome', '/usr/bin/chromium', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'].find(p => p && fs.existsSync(p)));

const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.woff2': 'font/woff2', '.mp3': 'audio/mpeg', '.wav': 'audio/wav', '.png': 'image/png', '.jpg': 'image/jpeg' };
function serve() {
  const srv = http.createServer((req, res) => {
    const p = path.join(film, decodeURIComponent(new URL(req.url, 'http://x').pathname));
    if (!p.startsWith(film) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { if (!/favicon/.test(req.url)) console.error('[404]', req.url); res.writeHead(404); return res.end(); }
    res.writeHead(200, { 'content-type': MIME[path.extname(p)] || 'application/octet-stream', 'cache-control': 'no-store' });
    fs.createReadStream(p).pipe(res);
  });
  return new Promise(r => srv.listen(0, '127.0.0.1', () => r(srv)));
}

async function open() {
  const srv = await serve();
  const browser = await chromium.launch({ executablePath: chrome, headless: true, args: ['--ignore-gpu-blocklist', '--enable-gpu-rasterization', '--disable-background-timer-throttling', '--autoplay-policy=no-user-gesture-required'] });
  const page = await browser.newPage({ viewport: { width: Math.min(W, 1920), height: Math.min(H, 1080) } });
  page.on('pageerror', e => console.error('[page]', e.message));
  page.on('console', m => { if (['error', 'warning'].includes(m.type())) console.error('[console]', m.text()); });
  await page.goto(`http://127.0.0.1:${srv.address().port}/index.html?render=1&w=${W}&h=${H}`);
  await page.waitForFunction(() => window.MV_READY || window.MV_ERROR, null, { timeout: 180000 });
  const err = await page.evaluate(() => window.MV_ERROR); if (err) throw Error(err);
  return { srv, browser, page };
}

async function stills() {
  const { srv, browser, page } = await open();
  try {
    const dir = path.resolve(arg('out', path.join(root, 'review', 'stills'))); fs.mkdirSync(dir, { recursive: true });
    for (const t of arg('times', '2').split(',').map(Number)) {
      const b64 = await page.evaluate(t => { MV.renderFrame(t); return MV.grab(0.9).split(',')[1]; }, t);
      const f = path.join(dir, `t${t.toFixed(2).padStart(7, '0')}.jpg`); fs.writeFileSync(f, Buffer.from(b64, 'base64')); console.log(f);
    }
  } finally { await browser.close(); srv.close(); }
}

async function render() {
  const fps = +arg('fps', 60), blur = +arg('blur', 4), shutter = +arg('shutter', 0.25);
  const { srv, browser, page } = await open();
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'relay-v3-'));
  try {
    const duration = await page.evaluate(() => MV.duration);
    const t0 = +arg('from', 0), t1 = Math.min(+arg('to', duration), duration);
    const f0 = Math.round(t0 * fps), f1 = Math.round(t1 * fps), total = f1 - f0;
    const lumPath = arg('lum', null), lum = [];
    const config = { codec: 'avc1.640033', width: W, height: H, framerate: fps, bitrate: +arg('bitrate', W >= 1920 ? 40e6 : 12e6), bitrateMode: 'variable', avc: { format: 'annexb' } };
    const webcodecs = !flag('jpeg') && await page.evaluate(async c => !!globalThis.VideoEncoder && (await VideoEncoder.isConfigSupported(c)).supported, config);
    let videoIn; const started = Date.now();
    const tick = (i) => { if (i % (fps * 10) === 0) { const el = (Date.now() - started) / 1000, done = i - f0; console.log(`frame ${i - f0}/${total}  ${el.toFixed(0)}s  eta ${done ? ((total - done) * el / done).toFixed(0) : '?'}s`); } };
    if (webcodecs) {
      const raw = path.join(tmp, 'video.h264'), h = fs.openSync(raw, 'w');
      await page.evaluate(c => { window.chunks = []; window.encErr = null; window.enc = new VideoEncoder({ output: ch => { const b = new Uint8Array(ch.byteLength); ch.copyTo(b); chunks.push(b); }, error: e => { window.encErr = e.message; } }); enc.configure(c); }, config);
      for (let i = f0; i < f1; i += 30) {
        const res = await page.evaluate(async ({ i, end, fps, blur, shutter, f0, wantLum }) => {
          const L = [];
          for (let f = i; f < end; f++) {
            MV.renderBlur(f / fps, fps, shutter, blur); if (wantLum) L.push(MV.lum());
            const vf = new VideoFrame(MV.canvas, { timestamp: Math.round(1e6 * (f - f0) / fps), duration: Math.round(1e6 / fps) });
            enc.encode(vf, { keyFrame: (f - f0) % fps === 0 }); vf.close();
            if (enc.encodeQueueSize > 4) await new Promise(r => enc.addEventListener('dequeue', r, { once: true }));
          }
          await enc.flush(); if (window.encErr) throw Error(window.encErr);
          const blob = new Blob(chunks); chunks = [];
          const b64 = await new Promise(r => { const fr = new FileReader(); fr.onload = () => r(fr.result.split(',')[1]); fr.readAsDataURL(blob); });
          return { b64, L };
        }, { i, end: Math.min(f1, i + 30), fps, blur, shutter, f0, wantLum: !!lumPath });
        fs.writeSync(h, Buffer.from(res.b64, 'base64')); lum.push(...res.L); tick(i);
      }
      fs.closeSync(h); videoIn = ['-r', String(fps), '-f', 'h264', '-i', raw];
    } else {
      const mid = path.join(tmp, 'video.mp4');
      const enc = spawn('ffmpeg', ['-v', 'error', '-y', '-f', 'image2pipe', '-framerate', String(fps), '-c:v', 'mjpeg', '-i', '-', '-c:v', 'libx264', '-crf', W >= 1920 ? '16' : '20', '-preset', 'veryfast', '-pix_fmt', 'yuv420p', mid], { stdio: ['pipe', 'inherit', 'inherit'], windowsHide: true });
      const closed = once(enc, 'close');
      for (let i = f0; i < f1; i += 10) {
        const batch = await page.evaluate(({ i, end, fps, blur, shutter, wantLum }) => {
          const out = [];
          for (let f = i; f < end; f++) { MV.renderBlur(f / fps, fps, shutter, blur); out.push([MV.grab(0.93).split(',')[1], wantLum ? MV.lum() : null]); }
          return out;
        }, { i, end: Math.min(f1, i + 10), fps, blur, shutter, wantLum: !!lumPath });
        for (const [b, l] of batch) { if (l) lum.push(l); if (!enc.stdin.write(Buffer.from(b, 'base64'))) await once(enc.stdin, 'drain'); }
        tick(i);
      }
      enc.stdin.end(); const [code] = await closed; if (code !== 0) throw Error('ffmpeg frame encode failed'); videoIn = ['-i', mid];
    }
    if (lumPath) fs.writeFileSync(lumPath, 'frame,t,luma,bright\n' + lum.map((l, k) => `${f0 + k},${((f0 + k) / fps).toFixed(4)},${l[0].toFixed(4)},${l[1].toFixed(4)}`).join('\n'));
    // audio: the song stops dead at 240.0 (as written); a click sample is laid at 240.44 if present
    const out = path.resolve(arg('out', path.join(root, 'dist', `Relay_v3_${W}x${H}_${fps}.mp4`))); fs.mkdirSync(path.dirname(out), { recursive: true });
    // the shuttle's two clicks on "Click —" (35.43, 38.06), pushed through the drums; the loom's click after the cut;
    // under the credits a faint mains hum ("something in the hum"), switched off with a click when they end
    const song = path.join(film, 'audio', 'relay.mp3'), A = n => path.join(film, 'audio', n);
    const cut = 240.0, dur = t1 - t0, END = duration;
    const inputs = ['-ss', String(t0), '-i', song], filt = [], mixIn = ['[song]'];
    // the song steps back about 9 dB for 150 ms under each shuttle click, so the wood is heard through the drums
    const duck = [35.43, 38.06].map(c => `between(t,${(c - t0 - 0.02).toFixed(3)},${(c - t0 + 0.13).toFixed(3)})`).reduce((e, b) => `${e}-0.66*${b}`, '1');
    filt.push(`[1:a]atrim=0:${Math.max(0.01, Math.min(dur, cut - t0)).toFixed(3)},afade=t=out:st=${Math.max(0, cut - t0 - 0.004).toFixed(3)}:d=0.004,volume=eval=frame:volume='${duck}',apad=whole_dur=${dur.toFixed(3)}[song]`);
    const SFX = [['click.wav', 35.43, 3.2, 1], ['click.wav', 38.06, 3.2, 1], ['click.wav', 240.44, 1.0], ['click_off.wav', END - 0.45, 0.9]];   // [file, time, gain, presence lift]
    let k = 2;
    for (const [f, at, gain, lift] of SFX) {
      if (!fs.existsSync(A(f)) || at < t0 || at > t1) continue;
      inputs.push('-i', A(f));   // each sample's transient sits 5 ms in
      filt.push(`[${k}:a]aformat=sample_rates=48000:channel_layouts=stereo,${lift ? 'equalizer=f=3200:t=h:w=2400:g=6,' : ''}volume=${gain},adelay=${Math.max(0, Math.round((at - t0) * 1000) - 5)}:all=1,apad=whole_dur=${dur.toFixed(3)}[s${k}]`); mixIn.push(`[s${k}]`); k++;
    }
    const h0 = 241.9, h1 = END - 0.45;
    if (t1 > h0) {
      const a0 = Math.max(0, h0 - t0), len = h1 - Math.max(h0, t0);
      filt.push(`sine=f=60:r=48000:d=${len.toFixed(3)}[h1]`, `sine=f=120:r=48000:d=${len.toFixed(3)},volume=0.6[h2]`, `sine=f=180:r=48000:d=${len.toFixed(3)},volume=0.25[h3]`,
        `anoisesrc=c=pink:r=48000:a=0.05:d=${len.toFixed(3)}[hn]`,
        `[h1][h2][h3][hn]amix=inputs=4:normalize=0,volume=0.045,afade=t=in:d=0.9,aformat=sample_rates=48000:channel_layouts=stereo,adelay=${Math.round(a0 * 1000)}:all=1,apad=whole_dur=${dur.toFixed(3)}[hum]`);
      mixIn.push('[hum]');
    }
    filt.push(`${mixIn.join('')}amix=inputs=${mixIn.length}:normalize=0:duration=first,alimiter=limit=0.97:level=false[mix]`);
    const map = '[mix]';
    if (process.env.FILM_DEBUG) console.error(inputs.join(' ') + '\n' + filt.join(';\n'));
    const r = spawnSync('ffmpeg', ['-v', 'warning', '-y', ...videoIn, ...inputs, '-filter_complex', filt.join(';'), '-map', '0:v', '-map', map,
      '-c:v', 'copy', '-c:a', 'aac', '-b:a', '256k', '-t', dur.toFixed(3), '-movflags', '+faststart', out], { stdio: 'inherit', windowsHide: true });
    if (r.status !== 0) throw Error('ffmpeg mux failed');
    console.log(out, `${((Date.now() - started) / 1000).toFixed(0)}s`, webcodecs ? 'webcodecs' : 'jpeg-pipe');
  } finally { await browser.close(); srv.close(); fs.rmSync(tmp, { recursive: true, force: true }); }
}

({ stills, render })[cmd]?.().catch(e => { console.error(e); process.exitCode = 1; }) ?? console.log('usage: node tools/film.cjs stills|render …');
