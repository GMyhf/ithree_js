// 导览的声音：在哪吒短片的 Sound 基础上，加编钟、鸟鸣、水声、风声，以及按古迹风格自动编配的背景音乐。
import { Sound, hz, unlockIOS } from './audio.js';

const PENTA = ['D', 'E', 'F#', 'A', 'B'];
const pent = (i, base = 3) => hz(PENTA[((i % 5) + 5) % 5], base + Math.floor(i / 5));

// 每处古迹的配乐风格
const STYLE = {
  gugong:    { tempo: 0.62, drum: true,  bell: true,  flute: false, bed: null,    drone: ['D', 'A'] },
  yiheyuan:  { tempo: 0.7,  drum: false, bell: false, flute: true,  bed: 'water', drone: ['D', 'A'] },
  lugouqiao: { tempo: 0.5,  drum: false, bell: false, flute: true,  bed: 'wind',  drone: ['A', 'E'] },
  tiantan:   { tempo: 0.8,  drum: false, bell: true,  flute: false, bed: 'wind',  drone: ['D', 'A'] },
  tiananmen: { tempo: 0.6,  drum: true,  bell: true,  flute: false, bed: null,    drone: ['D', 'A'] },
  changcheng:{ tempo: 0.55, drum: false, bell: false, flute: true,  bed: 'wind',  drone: ['A', 'E'] },
};

export class TourSound extends Sound {
  constructor() { super(); this.raw = []; }
  // 必须在点击事件里同步调用，浏览器才允许出声
  open() {
    unlockIOS();
    if (!this.ctx) { const C = window.AudioContext || window.webkitAudioContext; this.ctx = new C(); this.noise = this.makeNoise(4); }
    if (this.ctx.state === 'suspended') this.ctx.resume();
  }
  async load(ids, onProgress) {
    let done = 0; this.buf = {};
    this.raw = await Promise.all(ids.map(async id => { const b = await (await fetch(`audio/${id}.mp3`)).arrayBuffer(); onProgress && onProgress(++done / ids.length); return [id, b]; }));
    if (this.ctx) for (const [id, b] of this.raw) this.buf[id] = await this.ctx.decodeAudioData(b.slice(0));
  }
  async start() { this.open(); await Promise.race([this.ctx.resume(), new Promise(r => setTimeout(r, 600))]); this.reset(); }

  bell(when, f, vol = 0.3, pan = 0) { // 编钟：几组不协和泛音，衰减较长
    const c = this.ctx;
    [[1, 1, 3.2], [2.0, .5, 2.2], [2.76, .35, 1.6], [5.4, .18, 0.8]].forEach(([r, a, d]) => {
      const o = c.createOscillator(), g = c.createGain(); o.frequency.value = f * r; o.connect(g);
      this.env(g, when, 0.003, vol * a * 0.5, d); this.out(g, this.music, pan, 0.5); o.start(when); o.stop(when + d + 0.05);
    });
  }
  chirp(when, vol = 0.06) { // 鸟鸣：两三声快速上滑
    const c = this.ctx, n = 2 + Math.floor(Math.random() * 3), f0 = 2600 + Math.random() * 1500, pan = Math.random() * 1.6 - 0.8;
    for (let i = 0; i < n; i++) {
      const t = when + i * 0.11, o = c.createOscillator(), g = c.createGain();
      o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f0 * 1.5, t + 0.07); o.connect(g);
      this.env(g, t, 0.005, vol, 0.07); this.out(g, this.sfx, pan, 0.2); o.start(t); o.stop(t + 0.1);
    }
  }
  ambience(when, dur, type, vol) { // water：湖水轻拍；wind：风声
    const c = this.ctx, n = this.noiseSrc(when, dur, true), f = c.createBiquadFilter(), g = c.createGain(), l = c.createOscillator(), lg = c.createGain();
    if (type === 'water') { f.type = 'lowpass'; f.frequency.value = 650; l.frequency.value = 0.35; }
    else { f.type = 'bandpass'; f.frequency.value = 500; f.Q.value = 0.6; l.frequency.value = 0.08; }
    lg.gain.value = vol * 0.5; l.connect(lg).connect(g.gain); l.start(when); l.stop(when + dur);
    n.connect(f).connect(g); g.gain.setValueAtTime(0.0001, when); g.gain.linearRampToValueAtTime(vol, when + 2); g.gain.setValueAtTime(vol, when + dur - 2); g.gain.linearRampToValueAtTime(0.0001, when + dur);
    this.out(g, this.sfx, 0, 0.1);
  }
  pop(when, vol = 0.3) { this.pluck(when, pent(12), vol); this.pluck(when + 0.06, pent(14), vol * 0.8); } // 轻巧的提示音

  // 整段导览的声音。plan = { site, cues:[{id,who,at}], end, extra(snd, T) }
  scoreTour(t0, plan) {
    const T = x => t0 + x, S = STYLE[plan.site], end = plan.end;
    for (const q of plan.cues) this.say(q.id, q.who, T(q.at));
    this.drone(T(0), end, S.drone.map(n => hz(n, 1)), 0.035);
    if (S.bed) this.ambience(T(0), end, S.bed, S.bed === 'water' ? 0.1 : 0.05);
    if (plan.site !== 'tiantan') for (let t = 2 + Math.random() * 3; t < end; t += 3 + Math.random() * 6) this.chirp(T(t), 0.05);
    this.gong(T(0.2), 0.5, plan.site === 'gugong' || plan.site === 'tiananmen' ? 98 : 131);
    // 旋律：五声音阶上随机游走，每 8 拍回到主音；有配音时 say() 会自动压低音乐
    let seed = plan.site.length * 7 + 3; const R = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    let i = 7; const beat = S.tempo;
    for (let b = 0, t = 1.2; t < end - 2; b++, t += beat) {
      if (b % 8 === 0) i = 7; else i = Math.max(3, Math.min(13, i + [-2, -1, -1, 1, 1, 2, 0][Math.floor(R() * 7)]));
      const vel = b % 4 === 0 ? 0.32 : 0.2;
      if (R() < 0.82) this.pluck(T(t), pent(i), vel, (R() - 0.5) * 0.6);
      if (b % 4 === 0) this.pluck(T(t), pent(i - 5), 0.18, -0.3);
      if (S.bell && b % 8 === 0) this.bell(T(t), pent(i, 4), 0.22, 0.2);
      if (S.drum && b % 8 === 0) this.drum(T(t), 0.3, 0.9);
      if (S.drum && b % 8 === 4) this.block(T(t), 0.12);
    }
    if (S.flute) { // 一段长音笛子，开头和结尾各吹一句
      const phrase = [[9, 1.2], [10, .6], [12, .6], [14, 1.6], [12, .6], [10, .6], [9, 2.2]];
      for (const s of [1.5, end - 9]) phrase.reduce((t, [k, d]) => { this.flute(T(t), pent(k), d * 0.95, 0.12); return t + d; }, s);
    }
    this.gliss(T(end - 7), 3, 16, 0.05, 0.25); this.gong(T(end - 6.8), 0.6, 110);
    plan.extra && plan.extra(this, T);
  }
  // 录视频时基类的离线渲染会调用 scoreFilm：转给 scoreTour
  scoreFilm(t0) { this.scoreTour(t0, this.plan); }
}
export { pent };
