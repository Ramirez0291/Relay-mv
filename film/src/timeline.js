// Song clock: beat grid, sections, drum silences, word-level lyrics and baked envelopes.
// Every time a plate needs comes from here; plates never hard-code seconds.
export class Timeline {
  static async load(base) {
    const get = p => fetch(base + p).then(r => { if (!r.ok) throw Error(p + ' ' + r.status); return r.json(); });
    const [audio, lyrics, env] = await Promise.all([get('audio.json'), get('lyrics.json'), get('env.json')]);
    return new Timeline(audio, lyrics, env);
  }
  constructor(audio, lyrics, env) {
    this.audio = audio;
    this.beat = audio.beat; this.bar = audio.bar; this.bar0 = audio.bar0;
    this.duration = audio.duration;
    this.cut = audio.end.hard_cut;
    this.lines = Object.fromEntries(lyrics.lines.map(l => [l.id, l]));
    this.sil = audio.drum_silences;
    this.hits = audio.hits;
    this.sections = Object.fromEntries(audio.sections.map(s => [s.id, s]));
    this.envFps = env.fps;
    this.ch = {};
    for (const k in env.ch) { const b = atob(env.ch[k]), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); this.ch[k] = u; }
  }
  barT(n) { return this.bar0 + n * this.bar; }
  beatT(n) { return this.bar0 + n * this.beat; }
  barAt(t) { return (t - this.bar0) / this.bar; }
  beatAt(t) { return (t - this.bar0) / this.beat; }
  beatBefore(t) { return this.beatT(Math.floor(this.beatAt(t) + 1e-6)); }
  line(id) { const l = this.lines[id]; if (!l) throw Error('no lyric line ' + id); return l; }
  word(id, i) { const w = this.line(id).words; return w[i < 0 ? w.length + i : i]; }
  env(name, t) {
    const c = this.ch[name], f = t * this.envFps, i = Math.floor(f);
    if (!c || i < 0) return 0;
    if (i >= c.length - 1) return c[c.length - 1] / 255;
    const a = f - i; return (c[i] * (1 - a) + c[i + 1] * a) / 255;
  }
  // phase within the current beat (0 at the beat), useful for pulses
  beatPhase(t) { const b = this.beatAt(t); return b - Math.floor(b); }
}
