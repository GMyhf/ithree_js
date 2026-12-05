// 声音：配音（edge-tts 生成的 mp3）+ Web Audio 实时合成的民乐与音效。所有声音按短片时间轴预先排好。
const NOTE = { D: 0, E: 2, 'F#': 4, A: 7, B: 9 };
export const hz = (name, oct) => 146.83 * Math.pow(2, (NOTE[name] + (oct - 3) * 12) / 12); // 以 D3 为基准
const PENTA = ['D', 'E', 'F#', 'A', 'B'];
const pent = (i, base = 3) => hz(PENTA[((i % 5) + 5) % 5], base + Math.floor(i / 5)); // 五声音阶序号 → 频率

// 苹果手机静音开关打开时，网页里用 Web Audio 合成的声音会被一起静掉。
// 在点击里声明这是“播放”类声音，并循环播放一段无声音频，让系统按媒体播放处理，不受静音开关影响。
let unlocked = false;
export function unlockIOS() {
  if (unlocked) return; unlocked = true;
  try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) { }
  const sr = 8000, n = sr / 2, b = new DataView(new ArrayBuffer(44 + n * 2));
  const w = (o, s) => [...s].forEach((c, i) => b.setUint8(o + i, c.charCodeAt(0)));
  w(0, 'RIFF'); b.setUint32(4, 36 + n * 2, true); w(8, 'WAVEfmt '); b.setUint32(16, 16, true); b.setUint16(20, 1, true); b.setUint16(22, 1, true);
  b.setUint32(24, sr, true); b.setUint32(28, sr * 2, true); b.setUint16(32, 2, true); b.setUint16(34, 16, true); w(36, 'data'); b.setUint32(40, n * 2, true);
  const el = new Audio(URL.createObjectURL(new Blob([b], { type: 'audio/wav' }))); el.loop = true; el.setAttribute('playsinline', '');
  el.play().catch(() => { });
}

export class Sound {
  constructor() { this.ctx = null; this.buf = {}; this.ks = new Map(); this.levels = {}; this.active = []; this.muted = false; }

  async load(ids, onProgress) {
    let done = 0;
    const raw = await Promise.all(ids.map(async id => {
      const r = await fetch(`audio/${id}.mp3`); const b = await r.arrayBuffer(); onProgress && onProgress(++done / ids.length); return [id, b];
    }));
    this.raw = raw;
  }
  // 必须在点击事件里调用
  async start() {
    unlockIOS();
    if (!this.ctx) {
      const C = window.AudioContext || window.webkitAudioContext; this.ctx = new C();
      for (const [id, b] of this.raw) this.buf[id] = await this.ctx.decodeAudioData(b.slice(0));
      this.noise = this.makeNoise(4);
    }
    if (this.ctx.state === 'suspended') await Promise.race([this.ctx.resume(), new Promise(r => setTimeout(r, 600))]);
    this.reset();
  }
  reset() {
    const c = this.ctx;
    if (this.master) { this.master.gain.setTargetAtTime(0, c.currentTime, 0.05); const old = this.master; setTimeout(() => old.disconnect(), 400); }
    this.master = c.createGain(); this.master.gain.value = this.muted ? 0 : 1;
    const comp = c.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 4;
    this.master.connect(comp).connect(c.destination);
    this.music = c.createGain(); this.music.gain.value = 0.55; this.music.connect(this.master);
    this.sfx = c.createGain(); this.sfx.gain.value = 0.8; this.sfx.connect(this.master);
    this.voice = c.createGain(); this.voice.gain.value = 1.25; this.voice.connect(this.master);
    this.verb = c.createConvolver(); this.verb.buffer = this.makeIR(3.2); const vg = c.createGain(); vg.gain.value = 0.35;
    this.verb.connect(vg).connect(this.master);
    this.levels = {}; this.active = [];
  }
  get now() { return this.ctx ? this.ctx.currentTime : 0; }
  setMuted(m) { this.muted = m; if (this.master) this.master.gain.setTargetAtTime(m ? 0 : 1, this.ctx.currentTime, 0.05); }

  makeNoise(sec) {
    const c = this.ctx, b = c.createBuffer(1, c.sampleRate * sec, c.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; return b;
  }
  makeIR(sec) {
    const c = this.ctx, b = c.createBuffer(2, c.sampleRate * sec, c.sampleRate);
    for (let ch = 0; ch < 2; ch++) { const d = b.getChannelData(ch); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 3); }
    return b;
  }
  out(node, bus, pan = 0, wet = 0.3) {
    const p = this.ctx.createStereoPanner(); p.pan.value = pan; node.connect(p); p.connect(bus);
    if (wet) { const g = this.ctx.createGain(); g.gain.value = wet; p.connect(g).connect(this.verb); }
  }
  env(g, when, a, peak, d, end = 0.0001) { g.gain.setValueAtTime(0.0001, when); g.gain.exponentialRampToValueAtTime(peak, when + a); g.gain.exponentialRampToValueAtTime(end, when + a + d); }
  noiseSrc(when, dur, loop = false) { const s = this.ctx.createBufferSource(); s.buffer = this.noise; s.loop = loop; s.start(when, Math.random() * 2); s.stop(when + dur); return s; }

  // ---------- 配音 ----------
  say(id, who, when) {
    const c = this.ctx, s = c.createBufferSource(); s.buffer = this.buf[id];
    const an = c.createAnalyser(); an.fftSize = 512; s.connect(an); an.connect(this.voice);
    s.start(when); this.active.push({ who, an, from: when, to: when + s.buffer.duration, data: new Uint8Array(512) });
    // 配音期间压低音乐
    this.music.gain.setTargetAtTime(0.22, when - 0.15, 0.12); this.music.gain.setTargetAtTime(0.55, when + s.buffer.duration + 0.2, 0.4);
  }
  level(who) {
    if (!this.ctx) return 0; const t = this.ctx.currentTime; let v = 0;
    for (const a of this.active) if (a.who === who && t >= a.from && t <= a.to) {
      a.an.getByteTimeDomainData(a.data); let s = 0; for (const x of a.data) s += ((x - 128) / 128) ** 2;
      v = Math.max(v, Math.min(1, Math.sqrt(s / a.data.length) * 5));
    }
    return v;
  }

  // ---------- 乐器 ----------
  pluck(when, f, vel = 0.5, pan = 0) { // 古筝：Karplus-Strong
    const key = Math.round(f);
    if (!this.ks.has(key)) {
      const c = this.ctx, sr = c.sampleRate, n = Math.round(sr / f), b = c.createBuffer(1, sr * 2.6, sr), d = b.getChannelData(0), ring = new Float32Array(n);
      for (let i = 0; i < n; i++) ring[i] = Math.random() * 2 - 1;
      for (let i = 0, k = 0; i < d.length; i++, k = (k + 1) % n) { const nx = (k + 1) % n; d[i] = ring[k]; ring[k] = 0.4985 * (ring[k] + ring[nx]); }
      this.ks.set(key, b);
    }
    const s = this.ctx.createBufferSource(); s.buffer = this.ks.get(key);
    const g = this.ctx.createGain(); g.gain.value = vel; s.connect(g); this.out(g, this.music, pan, 0.35); s.start(when);
  }
  gliss(when, from, to, step = 0.045, vel = 0.3) { const dir = to > from ? 1 : -1; for (let i = from, k = 0; i !== to + dir; i += dir, k++) this.pluck(when + k * step, pent(i), vel * (0.6 + Math.random() * 0.4), (i % 5 - 2) * 0.2); }
  drum(when, vel = 0.8, pitch = 1) { // 大鼓
    const c = this.ctx, o = c.createOscillator(), g = c.createGain();
    o.frequency.setValueAtTime(120 * pitch, when); o.frequency.exponentialRampToValueAtTime(42 * pitch, when + 0.3);
    o.connect(g); this.env(g, when, 0.005, vel, 0.9); this.out(g, this.music, 0, 0.15); o.start(when); o.stop(when + 1);
    const n = this.noiseSrc(when, 0.2), lp = c.createBiquadFilter(), ng = c.createGain(); lp.frequency.value = 900;
    n.connect(lp).connect(ng); this.env(ng, when, 0.002, vel * 0.5, 0.12); this.out(ng, this.music, 0, 0.1);
  }
  block(when, vel = 0.3) { // 梆子
    const c = this.ctx, o = c.createOscillator(), g = c.createGain(); o.frequency.value = 1150; o.type = 'triangle';
    o.connect(g); this.env(g, when, 0.001, vel, 0.07); this.out(g, this.music, 0.3, 0.2); o.start(when); o.stop(when + 0.1);
  }
  cymbal(when, vel = 0.4, dur = 1.6) { // 钹
    const c = this.ctx, n = this.noiseSrc(when, dur), hp = c.createBiquadFilter(), g = c.createGain(); hp.type = 'highpass'; hp.frequency.value = 5000;
    n.connect(hp).connect(g); this.env(g, when, 0.003, vel, dur); this.out(g, this.music, -0.2, 0.4);
  }
  gong(when, vel = 0.7, base = 98) { // 锣
    const c = this.ctx;
    [[1, 1, 6], [1.48, .6, 4.5], [1.98, .5, 3.5], [2.57, .35, 3], [3.1, .3, 2.5], [4.2, .2, 2]].forEach(([r, a, d]) => {
      const o = c.createOscillator(), g = c.createGain(); o.frequency.setValueAtTime(base * r, when); o.frequency.linearRampToValueAtTime(base * r * 1.03, when + 1.2);
      o.connect(g); this.env(g, when, 0.01, vel * a * 0.5, d); this.out(g, this.music, 0, 0.6); o.start(when); o.stop(when + d + 0.1);
    });
    this.cymbal(when, vel * 0.3, 2.5);
  }
  drone(when, dur, freqs, vol = 0.08) {
    const c = this.ctx, lp = c.createBiquadFilter(), g = c.createGain(); lp.frequency.value = 380;
    lp.connect(g); g.gain.setValueAtTime(0.0001, when); g.gain.linearRampToValueAtTime(vol, when + 2.5); g.gain.setValueAtTime(vol, when + dur - 2.5); g.gain.linearRampToValueAtTime(0.0001, when + dur);
    this.out(g, this.music, 0, 0.5);
    for (const f of freqs) for (const det of [-6, 6]) { const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; o.detune.value = det; o.connect(lp); o.start(when); o.stop(when + dur); }
  }
  flute(when, f, dur, vol = 0.16) { // 笛子
    const c = this.ctx, o = c.createOscillator(), o2 = c.createOscillator(), g = c.createGain(), lfo = c.createOscillator(), lg = c.createGain();
    o.frequency.value = f; o2.frequency.value = f * 2; lfo.frequency.value = 5.5; lg.gain.setValueAtTime(0, when); lg.gain.linearRampToValueAtTime(f * 0.012, when + dur);
    lfo.connect(lg); lg.connect(o.frequency); lg.connect(o2.frequency);
    const g2 = c.createGain(); g2.gain.value = 0.18; o2.connect(g2).connect(g); o.connect(g);
    g.gain.setValueAtTime(0.0001, when); g.gain.linearRampToValueAtTime(vol, when + 0.08); g.gain.setValueAtTime(vol * 0.85, when + dur - 0.12); g.gain.linearRampToValueAtTime(0.0001, when + dur + 0.05);
    const n = this.noiseSrc(when, dur + 0.1), bp = c.createBiquadFilter(), ng = c.createGain(); bp.type = 'bandpass'; bp.frequency.value = f * 2; bp.Q.value = 3; ng.gain.value = vol * 0.25;
    n.connect(bp).connect(ng).connect(g);
    this.out(g, this.music, 0.1, 0.5); [o, o2, lfo].forEach(x => { x.start(when); x.stop(when + dur + 0.1); });
  }
  // ---------- 音效 ----------
  whoosh(when, dur = 1, f0 = 300, f1 = 2500, vol = 0.5) {
    const c = this.ctx, n = this.noiseSrc(when, dur + 0.1), bp = c.createBiquadFilter(), g = c.createGain(); bp.type = 'bandpass'; bp.Q.value = 1.2;
    bp.frequency.setValueAtTime(f0, when); bp.frequency.exponentialRampToValueAtTime(f1, when + dur);
    n.connect(bp).connect(g); g.gain.setValueAtTime(0.0001, when); g.gain.exponentialRampToValueAtTime(vol, when + dur * 0.4); g.gain.exponentialRampToValueAtTime(0.0001, when + dur);
    this.out(g, this.sfx, 0, 0.2);
  }
  bed(when, dur, type, vol) { // 持续底噪：海浪 / 火焰 / 雨
    const c = this.ctx, n = this.noiseSrc(when, dur, true), f = c.createBiquadFilter(), g = c.createGain();
    if (type === 'sea') { f.type = 'lowpass'; f.frequency.value = 420; const l = c.createOscillator(), lg = c.createGain(); l.frequency.value = 0.12; lg.gain.value = vol * 0.6; l.connect(lg).connect(g.gain); l.start(when); l.stop(when + dur); }
    if (type === 'fire') { f.type = 'bandpass'; f.frequency.value = 700; f.Q.value = 0.7; }
    if (type === 'rain') { f.type = 'highpass'; f.frequency.value = 2500; }
    n.connect(f).connect(g); g.gain.setValueAtTime(0.0001, when); g.gain.linearRampToValueAtTime(vol, when + 1.5); g.gain.setValueAtTime(vol, when + dur - 1.5); g.gain.linearRampToValueAtTime(0.0001, when + dur);
    this.out(g, this.sfx, 0, type === 'sea' ? 0 : 0.1);
    if (type === 'fire') for (let t = 0; t < dur; t += 0.03 + Math.random() * 0.09) this.crackle(when + t, vol);
  }
  crackle(when, vol) { const c = this.ctx, n = this.noiseSrc(when, 0.03), hp = c.createBiquadFilter(), g = c.createGain(); hp.type = 'highpass'; hp.frequency.value = 1800; n.connect(hp).connect(g); this.env(g, when, 0.001, vol * (0.3 + Math.random()), 0.025); this.out(g, this.sfx, Math.random() - 0.5, 0); }
  thunder(when, vol = 0.9) {
    const c = this.ctx, n = this.noiseSrc(when, 5), lp = c.createBiquadFilter(), g = c.createGain(); lp.type = 'lowpass';
    lp.frequency.setValueAtTime(900, when); lp.frequency.exponentialRampToValueAtTime(110, when + 2.5);
    n.connect(lp).connect(g); g.gain.setValueAtTime(0.0001, when);
    let t = when; for (let k = 0; k < 6; k++) { t += 0.15 + Math.random() * 0.4; g.gain.linearRampToValueAtTime(vol * (1 - k * 0.13) * (0.6 + Math.random() * 0.4), t); }
    g.gain.exponentialRampToValueAtTime(0.0001, when + 4.8); this.out(g, this.sfx, 0, 0.5);
  }
  splash(when, vol = 0.8) {
    const c = this.ctx, n = this.noiseSrc(when, 2), f = c.createBiquadFilter(), g = c.createGain(); f.type = 'bandpass'; f.frequency.setValueAtTime(2500, when); f.frequency.exponentialRampToValueAtTime(400, when + 1.5);
    n.connect(f).connect(g); this.env(g, when, 0.02, vol, 1.8); this.out(g, this.sfx, 0, 0.4); this.drum(when, vol * 0.6, 0.6);
  }
  roar(when, dur = 2.2, vol = 0.7) { // 龙吟
    const c = this.ctx, ws = c.createWaveShaper(), curve = new Float32Array(256);
    for (let i = 0; i < 256; i++) { const x = i / 128 - 1; curve[i] = Math.tanh(x * 4); } ws.curve = curve;
    const bp = c.createBiquadFilter(), g = c.createGain(); bp.type = 'bandpass'; bp.Q.value = 1.5;
    bp.frequency.setValueAtTime(300, when); bp.frequency.linearRampToValueAtTime(900, when + dur * 0.3); bp.frequency.linearRampToValueAtTime(350, when + dur);
    ws.connect(bp).connect(g); g.gain.setValueAtTime(0.0001, when); g.gain.linearRampToValueAtTime(vol, when + 0.25); g.gain.setValueAtTime(vol, when + dur * 0.6); g.gain.exponentialRampToValueAtTime(0.0001, when + dur);
    this.out(g, this.sfx, 0, 0.6);
    const lfo = c.createOscillator(), lg = c.createGain(); lfo.frequency.value = 13; lg.gain.value = 18; lfo.connect(lg);
    for (const f of [58, 87, 116]) { const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.setValueAtTime(f, when); o.frequency.linearRampToValueAtTime(f * 1.4, when + dur * 0.3); o.frequency.linearRampToValueAtTime(f * 0.8, when + dur); lg.connect(o.frequency); o.connect(ws); o.start(when); o.stop(when + dur); }
    const n = this.noiseSrc(when, dur), ng = c.createGain(); ng.gain.value = 0.4; n.connect(ng).connect(ws); lfo.start(when); lfo.stop(when + dur);
  }
  clang(when, vol = 0.7) { // 乾坤圈撞击
    const c = this.ctx;
    [[1, 1, 2.5], [2.76, .6, 1.8], [5.4, .4, 1.2], [8.93, .25, .8]].forEach(([r, a, d]) => { const o = c.createOscillator(), g = c.createGain(); o.frequency.value = 520 * r; o.connect(g); this.env(g, when, 0.002, vol * a * 0.4, d); this.out(g, this.sfx, 0, 0.6); o.start(when); o.stop(when + d); });
    this.cymbal(when, 0.35, 0.6); this.drum(when, 0.9, 0.8);
  }
  sparkle(when, n = 10, vol = 0.18) { for (let i = 0; i < n; i++) this.pluck(when + i * 0.09 + Math.random() * 0.05, pent(10 + Math.floor(Math.random() * 6)), vol, Math.random() * 1.6 - 0.8); }

  // ---------- 整部短片的配乐 ----------
  scoreFilm(t0, cues) {
    const T = x => t0 + x;
    for (const q of cues) this.say(q.id, q.who, T(q.at));
    this.bed(T(0), 95, 'sea', 0.18);
    this.gong(T(0.3), 0.8);
    this.drone(T(0), 36, [hz('D', 1), hz('A', 1)], 0.06);
    // 夜海：稀疏的古筝
    let i = 7; for (let t = 1.5; t < 11; t += 0.55 + Math.random() * 0.5) { i += Math.floor(Math.random() * 3) - 1; i = Math.max(4, Math.min(12, i)); this.pluck(T(t), pent(i), 0.35, (Math.random() - .5) * 0.6); }
    this.gliss(T(9.5), 3, 13, 0.06, 0.25);
    // 莲花
    for (let t = 12; t < 18; t += 1.5) this.sparkle(T(t), 6, 0.12);
    [0, 2, 4, 7, 9, 11, 9, 7].forEach((k, j) => this.pluck(T(12 + j * 0.75), pent(5 + k), 0.4, 0));
    this.gliss(T(17.6), 4, 17, 0.035, 0.35); this.cymbal(T(18), 0.5, 2.5); this.gong(T(18.1), 0.5, 147); this.sparkle(T(18.2), 16, 0.2);
    // 点火、起飞
    this.whoosh(T(24), 1.2, 200, 3000, 0.6); this.bed(T(24), 47, 'fire', 0.12); this.whoosh(T(25.4), 1.6, 400, 1600, 0.5);
    for (let b = 0; b < 32; b++) { const t = 25 + b * 0.25; this.drum(T(t), b % 4 === 0 ? 0.7 : 0.25, b % 4 === 0 ? 1 : 1.3); if (b % 2) this.block(T(t), 0.18); }
    [7, 9, 10, 12, 10, 9, 7, 5, 7, 9, 12, 14].forEach((k, j) => { this.pluck(T(25.5 + j * 0.5), pent(k), 0.4); this.pluck(T(25.5 + j * 0.5 + 0.12), pent(k), 0.25); });
    // 风暴与龙王
    this.drone(T(33), 38, [hz('D', 1), hz('D', 1) * 1.06], 0.08);
    this.bed(T(33.5), 36, 'rain', 0.08);
    [34.5, 41.2, 48.0, 53.3, 61.5].forEach(t => this.thunder(T(t + 0.25)));
    this.roar(T(37.6), 2.6, 0.75); this.splash(T(38.2), 0.8);
    for (let b = 0; b < 26; b++) this.drum(T(34 + b * 0.75), b % 2 ? 0.25 : 0.45, 0.8);
    this.roar(T(56.3), 1.8, 0.6);
    // 大战
    for (let b = 0; b < 40; b++) { const t = 56.4 + b * 0.25; this.drum(T(t), b % 4 === 0 ? 0.8 : 0.35, b % 4 === 0 ? 1 : 1.4); if (b % 8 === 0) this.cymbal(T(t), 0.35, 1); }
    this.whoosh(T(57.2), 1.6, 3000, 300, 0.5); this.whoosh(T(57.8), 3, 500, 2500, 0.4);
    this.gliss(T(57.4), 14, 4, 0.04, 0.3); this.gliss(T(60.2), 4, 16, 0.035, 0.3);
    this.whoosh(T(65.2), 1.1, 600, 3500, 0.6); this.clang(T(66.3), 0.9); this.roar(T(66.5), 1.6, 0.6);
    this.gliss(T(66.4), 18, 5, 0.03, 0.3); this.splash(T(69.4), 0.9); this.drum(T(69.4), 1, 0.7);
    // 黎明
    this.drone(T(71), 25, [hz('D', 2), hz('A', 2), hz('F#', 3)], 0.035);
    [[9, 1.2], [10, .6], [12, .6], [14, 1.8], [12, .6], [10, .6], [9, 1.2], [7, 2.4], [9, .8], [10, .8], [12, 1.2], [9, 2.6]].reduce((t, [k, d]) => { this.flute(T(t), pent(k), d * 0.95); return t + d; }, 72.2);
    for (let t = 72; t < 92; t += 0.6) this.pluck(T(t), pent([0, 2, 4, 7][Math.round(t / 0.6) % 4] + 2), 0.2, -0.3);
    this.gong(T(86.8), 0.8); this.gliss(T(86.9), 3, 18, 0.04, 0.3);
  }
  // 录视频用：离线渲染整段音轨，返回 16 位 WAV 的 base64
  async renderOffline(cues, seconds) {
    const sr = 44100; this.ctx = new OfflineAudioContext(2, Math.ceil(sr * seconds), sr);
    for (const [id, b] of this.raw) this.buf[id] = await this.ctx.decodeAudioData(b.slice(0));
    this.noise = this.makeNoise(4); this.ks = new Map(); this.master = null; this.reset(); this.scoreFilm(0, cues);
    const ab = await this.ctx.startRendering(), n = ab.length, out = new DataView(new ArrayBuffer(44 + n * 4));
    const w = (o, s) => [...s].forEach((c, i) => out.setUint8(o + i, c.charCodeAt(0)));
    w(0, 'RIFF'); out.setUint32(4, 36 + n * 4, true); w(8, 'WAVEfmt '); out.setUint32(16, 16, true); out.setUint16(20, 1, true); out.setUint16(22, 2, true);
    out.setUint32(24, sr, true); out.setUint32(28, sr * 4, true); out.setUint16(32, 4, true); out.setUint16(34, 16, true); w(36, 'data'); out.setUint32(40, n * 4, true);
    const L = ab.getChannelData(0), R = ab.getChannelData(1);
    for (let i = 0; i < n; i++) { out.setInt16(44 + i * 4, Math.max(-1, Math.min(1, L[i])) * 32767, true); out.setInt16(46 + i * 4, Math.max(-1, Math.min(1, R[i])) * 32767, true); }
    const bytes = new Uint8Array(out.buffer); let s = '';
    for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
    return btoa(s);
  }
  // 自由模式下按按钮时的即时音效
  now0() { return this.ctx.currentTime + 0.02; }
}
