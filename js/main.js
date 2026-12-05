// 主程序：渲染管线、短片时间轴（镜头、角色、天气、字幕）、自由模式。
// 调试参数：?t=秒 从该时刻开始（无声），&hold=1 定格；?free=1 直接进入自由模式；?record=1 供录制视频逐帧驱动。
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { Particles, Lightning, Rain, KIND } from './fx.js';
import { World } from './world.js';
import { Nezha } from './nezha.js';
import { Dragon } from './dragon.js';
import { Sound } from './audio.js';

const Q = new URLSearchParams(location.search);
const $ = id => document.getElementById(id);
const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
const clamp01 = x => Math.max(0, Math.min(1, x));
const ramp = (t, a, b) => clamp01((t - a) / (b - a));
const ease = x => x * x * (3 - 2 * x);

// ---------- 渲染 ----------
const canvas = $('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: Q.has('record') });
renderer.setPixelRatio(Math.min(devicePixelRatio, Q.has('record') ? 1 : 1.75));
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 1200);
const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
const bloom = new UnrealBloomPass(new THREE.Vector2(512, 512), 0.5, 0.45, 0.92); composer.addPass(bloom);
composer.addPass(new OutputPass());
const controls = new OrbitControls(camera, canvas);
controls.enableDamping = true; controls.enablePan = false; controls.minDistance = 3; controls.maxDistance = 40; controls.maxPolarAngle = Math.PI * 0.6; controls.enabled = false;

const fx = new Particles(scene, 6000);
const world = new World(scene);
const nz = new Nezha(scene, fx);
const dragon = new Dragon(scene, fx, world);
const bolt = new Lightning(scene);
const rain = new Rain(scene);
const sound = new Sound();

// ---------- 剧本 ----------
const CUES = [
  { id: 'n1', at: 2.0 }, { id: 'n2', at: 12.0 }, { id: 'z1', at: 20.6 }, { id: 'n3', at: 26.0 },
  { id: 'd1', at: 39.6 }, { id: 'z2', at: 45.2 }, { id: 'd2', at: 51.8 }, { id: 'n4', at: 58.6 },
  { id: 'z3', at: 64.4 }, { id: 'n5', at: 73.5 }, { id: 'z4', at: 81.6 },
];
const END = 94;
const LIGHTNING = [34.5, 41.2, 48.0, 53.3, 61.5];
const H = V3(0, 6, -21);                      // 哪吒与龙王对峙的位置
const FLY = new THREE.CatmullRomCurve3([V3(0, 2.6, 0), V3(5, 4.5, 3), V3(12, 6, -5), V3(10, 7, -15), V3(3, 6.4, -20.5), H.clone()]);

let lines = {}, durs = {};
async function loadText() {
  const [l, d] = await Promise.all([fetch('tools/lines.json').then(r => r.json()), fetch('audio/durations.json').then(r => r.json())]);
  for (const x of l) lines[x.id] = x; durs = d;
  CUES.forEach(c => { c.who = lines[c.id].who; c.text = lines[c.id].text; c.dur = durs[c.id]; });
}

// 哪吒在时刻 t 的目标状态
function nzPlan(t) {
  const s = { pos: V3(0, 0.45 + world.height(0, 0), 0), look: null, pose: 'idle', fire: 0, sash: 0.15, scale: 1 };
  if (t < 18) { s.scale = 0; return s; }
  if (t < 24) { s.scale = ease(ramp(t, 18, 19.3)); s.look = camera.position; s.pose = t > 20.4 ? 'victory' : 'idle'; return s; }
  s.fire = ramp(t, 24, 24.8); s.sash = 0.15 + 0.85 * ease(ramp(t, 24.3, 26.5));
  if (t < 25.5) { s.pos.y = 0.45 + ease(ramp(t, 24.2, 25.5)) * 2.2; s.look = V3(0, 2.6, -10); s.pose = 'fly'; return s; }
  if (t < 34) { const u = ease(ramp(t, 25.5, 34)); s.pos = FLY.getPointAt(u); s.look = FLY.getPointAt(Math.min(u + 0.03, 1)).add(FLY.getTangentAt(Math.min(u + 0.03, 1)).multiplyScalar(3)); if (u > 0.97) s.look = V3(0, 6, -40); s.pose = 'fly'; return s; }
  s.look = dragon.headWorld;
  if (t < 45.2) { s.pos = H.clone(); s.pose = 'fly'; return s; }
  if (t < 56.3) { s.pos = H.clone(); s.pose = 'point'; return s; }
  if (t < 57.3) { s.pos = H.clone(); s.pose = 'fly'; return s; }
  if (t < 61) { s.pos = V3(2.5, 8, -20); s.pose = 'spin'; return s; }
  if (t < 64.4) { const a = (t - 61) * 0.5; s.pos = V3(Math.sin(a) * 3, 7.5, -20 + Math.cos(a) * 1.5); s.pose = 'fly'; return s; }
  if (t < 65.2) { s.pos = V3(1.5, 7.2, -19); s.pose = 'windup'; return s; }
  if (t < 67.3) { s.pos = V3(1.5, 7.2, -19); s.pose = 'throw'; return s; }
  if (t < 71) { s.pos = V3(1.5, 6.6, -19); s.pose = 'fly'; s.look = V3(5, 0, -40); return s; }
  s.pos = V3(0, 4.5, -14); s.look = camera.position; s.pose = t > 81.4 ? 'victory' : 'fly';
  return s;
}
// 龙王在时刻 t 的目标
function dragonPlan(t) {
  const d = { target: V3(0, -12, -36), look: false, sag: 1, speed: 6, jaw: 0 };
  if (t < 34) return d;
  if (t < 37.2) { d.target = V3(0, -6 + ramp(t, 34, 37.2) * 3, -34); return d; }
  if (t < 40) { const a = ramp(t, 37.2, 40); d.target = V3(Math.sin(a * 5) * 4, -3 + a * 12, -34 + Math.cos(a * 5) * 2); d.speed = 14; d.jaw = 0.6 * Math.sin(a * Math.PI); return d; }
  if (t < 56.3) { d.target = V3(Math.sin(t * 0.4) * 1.5, 8.5 + Math.sin(t * 0.7), -33); d.look = true; d.sag = 0.6; return d; }
  if (t < 57.1) { d.target = V3(0, 11.5, -38); d.speed = 12; d.jaw = 0.5; return d; }
  if (t < 59.2) { d.target = V3(0.5, 7.5, -26); d.look = true; d.speed = 16; d.jaw = 1; return d; }
  if (t < 66.3) { const a = (t - 59.2) * 0.6 - 1.2; d.target = V3(Math.sin(a) * 10, 8 + Math.sin(t) * 1.5, -30 - Math.cos(a) * 5); d.look = true; d.speed = 10; d.jaw = 0.3; return d; }
  if (t < 67.4) { d.target = V3(3, 14, -32); d.speed = 18; d.jaw = 0.9; return d; }
  const u = ease(ramp(t, 67.4, 71)); d.target = V3(3 + u * 5, 14 - u * 30 - Math.sin(u * Math.PI) * 2, -32 - u * 12); d.speed = 10; d.sag = 1.5; return d;
}
// 镜头：[开始时刻, 函数(t, 段内进度) → [位置, 注视点]]
const SHOTS = [
  [0, (t, u) => [V3(0, 14 - 10.5 * ease(u), 42 - 26 * ease(u)), V3(0, 3 - 2 * u, -40 + 40 * ease(u))]],
  [11, (t, u) => { const a = 0.5 - u * 0.9; return [V3(Math.sin(a) * 7.5, 2.4 + u * 0.8, Math.cos(a) * 7.5), V3(0, 1.1 + u * 0.6, 0)]; }],
  [19.4, (t, u) => [V3(1.4 - u * 0.5, 2.15, 4.2 - u * 0.6), V3(0, 1.55, 0)]],
  [24, (t, u) => [V3(4.5, 1.6 + u * 2.5, 6.5), nz.root.position.clone().add(V3(0, 1.2, 0))]],
  [27, (t, u) => { const p = nz.root.position, v = nz.vel.clone().setY(0).normalize(); return [p.clone().addScaledVector(v, -5.5).add(V3(-v.z * 2.2, 2.2, v.x * 2.2)), p.clone().addScaledVector(v, 4).add(V3(0, 0.8, 0))]; }],
  [34, (t, u) => [V3(7 - u * 2, 7.5, -11 - u * 2), V3(0, 3 + u, -31)]],
  [37.2, (t, u) => [V3(6 - u, 4.8 + u, -12.5), V3(0, 4 + u * 4.5, -32)]],
  [39.6, (t, u) => [H.clone().add(V3(3.6 - u * 0.6, 2.6, 5)), H.clone().lerp(dragon.headWorld, 0.7)]],
  [45.2, (t, u) => [H.clone().add(V3(-2.4 + u * 0.6, 1.4, -4.2)), H.clone().add(V3(0, 1.55, 0))]],
  [51.8, (t, u) => [dragon.headWorld.add(V3(5 - u, -0.5, 7)), dragon.headWorld]],
  [56.3, (t, u) => [V3(13 - u * 3, 6, -10), V3(0, 7.5, -24)]],
  [60.2, (t, u) => { const a = 0.9 + u * 1.1; return [V3(Math.sin(a) * 17, 8, -23 + Math.cos(a) * 17), V3(0, 7.5, -24)]; }],
  [64.4, (t, u) => { const p = nz.root.position; return [p.clone().add(V3(4.2, 1.6, 3.6)), p.clone().lerp(dragon.headWorld, 0.45 + u * 0.2)]; }],
  [67.3, (t, u) => [V3(17, 8, -4), V3(4, 4 - u * 3, -35)]],
  [71, (t, u) => [V3(0.4, 5.2, -7 + u * 1.5), V3(0, 5.2, -16)]],
  [81.4, (t, u) => [V3(0.3, 5.6, -10.8 + u * 0.3), V3(0, 5.75, -14)]],
  [86.6, (t, u) => [V3(0, 5.6 + ease(u) * 5, -10.5 + ease(u) * 14), V3(0, 4.6, -28)]],
];
const SHOT_END = END;

// ---------- 状态 ----------
let mode = 'intro', filmT = 0, t0 = 0, hold = Q.has('hold'), shake = 0, lastShot = -1, nextBolt = 0, events = new Set();
const camPos = V3(0, 14, 42), camLook = V3(0, 3, -40);

function fireEvent(key, t, at, fn) { if (t >= at && !events.has(key)) { events.add(key); fn(); } }

function filmStep(t, dt) {
  // 天气
  world.storm = ease(ramp(t, 33, 37)) * (1 - ease(ramp(t, 69, 76)));
  world.dawn = ease(ramp(t, 72, 85));
  const L = world.lotus; L.rise = ease(ramp(t, 11, 14)); L.open = ease(ramp(t, 13.5, 18)); L.glow = ramp(t, 15, 18.2) * (1 - ramp(t, 22, 27) * 0.85);
  LIGHTNING.forEach((at, i) => fireEvent('bolt' + i, t, at, () => { const x = (Math.random() - .5) * 30; bolt.strike(V3(x, 40, -45 + Math.random() * 10), V3(x * 0.6, 0, -32)); }));
  // 哪吒
  const s = nzPlan(t);
  nz.setPose(s.pose); nz.fire += (s.fire - nz.fire) * Math.min(1, dt * 5); nz.sash = s.sash;
  nz.root.scale.setScalar(Math.max(0.001, s.scale)); nz.root.visible = s.scale > 0.002;
  moveNz(s.pos, s.look, dt, t > 25.5 && t < 34 ? 30 : 4);
  nz.spin = t > 57.5 && t < 61 ? 1 : 0;
  fireEvent('born', t, 18.1, () => { fx.burst(V3(0, 1.4, 0), 260, 7, 1.8, KIND.LOTUS, 1.4, 1); fx.burst(V3(0, 1.4, 0), 120, 5, 1.2, KIND.GOLD, 1); shake = 0.25; });
  fireEvent('ignite', t, 24, () => fx.burst(nz.root.position.clone(), 140, 4, 0.8, KIND.FIRE, 1.3, 1));
  fireEvent('throw', t, 65.2, () => nz.throwRing(() => dragon.headWorld, p => { fx.burst(p, 260, 9, 1.2, KIND.GOLD, 1.6); fx.burst(p, 80, 5, 1.0, KIND.FIRE, 1.4); shake = 0.6; flash = 1; }, 2.2));
  // 龙王
  const d = dragonPlan(t);
  dragon.target.copy(d.target); dragon.speed = d.speed; dragon.sag = d.sag; dragon.look = d.look ? nz.chest : null;
  const dl = sound.ctx && mode === 'film' ? sound.level('龙王') : fakeLevel(t, '龙王');
  dragon.jaw += (Math.max(d.jaw, dl * 1.2) - dragon.jaw) * Math.min(1, dt * 12);
  fireEvent('emerge', t, 38, () => { fx.burst(V3(0, 0.2, -34), 400, 9, 2.2, KIND.SPRAY, 1.6, 9); shake = 0.5; });
  // 水火相争
  if (t > 57.3 && t < 59.4) { const m = dragon.mouthWorld, v = nz.chest.sub(m).normalize().multiplyScalar(16); for (let i = 0; i < 14; i++) fx.emit(m, v.clone().add(new THREE.Vector3().randomDirection().multiplyScalar(1.6)), 0.9, KIND.WATER, 1.6); }
  if (t > 58 && t < 61.5) { const p = nz.tipWorld, v = dragon.mouthWorld.sub(p).normalize().multiplyScalar(13); for (let i = 0; i < 12; i++) fx.emit(p, v.clone().add(new THREE.Vector3().randomDirection().multiplyScalar(1.4)), 0.85, KIND.FIRE, 1.6); }
  if (t > 58.2 && t < 61) { const m = nz.chest.lerp(dragon.mouthWorld, 0.45); for (let i = 0; i < 6; i++) fx.emit(m.clone().add(new THREE.Vector3().randomDirection().multiplyScalar(0.8)), V3((Math.random() - .5) * 2, 1.5, (Math.random() - .5) * 2), 1.6, KIND.STEAM, 2); }
  // 口型
  nz.mouth = sound.ctx && mode === 'film' ? sound.level('哪吒') : fakeLevel(t, '哪吒');
  // 镜头
  let i = SHOTS.length - 1; while (i > 0 && t < SHOTS[i][0]) i--;
  const t1 = i + 1 < SHOTS.length ? SHOTS[i + 1][0] : SHOT_END, [cp, cl] = SHOTS[i][1](t, clamp01((t - SHOTS[i][0]) / (t1 - SHOTS[i][0])));
  if (i !== lastShot) { camPos.copy(cp); camLook.copy(cl); lastShot = i; }
  const k = 1 - Math.exp(-dt * 6); camPos.lerp(cp, k); camLook.lerp(cl, k);
  camera.position.copy(camPos); camera.lookAt(camLook);
  // 字幕
  const cue = CUES.find(c => t >= c.at && t < c.at + (c.dur || 3) + 0.3);
  setSub(cue); $('endcard').classList.toggle('on', t > 86.8 && t < END);
}
let flash = 0;
function fakeLevel(t, who) { const c = CUES.find(c => c.who === who && t >= c.at && t < c.at + (c.dur || 2)); return c ? 0.35 + 0.35 * Math.sin(t * 23) * Math.sin(t * 7.3) : 0; }
let subKey = '';
function setSub(c) { const k = c ? c.id : ''; if (k === subKey) return; subKey = k; const el = $('sub'); el.classList.toggle('on', !!c); if (c) { el.querySelector('b').textContent = c.who; el.querySelector('span').textContent = c.text; } }

const yawQ = new THREE.Quaternion(), prevPos = V3(0, 0, 0);
function moveNz(pos, look, dt, rate) {
  const r = nz.root; prevPos.copy(r.position);
  r.position.lerp(pos, 1 - Math.exp(-dt * rate));
  if (dt > 0) nz.vel.subVectors(r.position, prevPos).divideScalar(dt);
  const bob = Math.sin(world.time * 2.2) * 0.12 * (nz.fire > 0.5 ? 1 : 0); nz.body.position.y = bob;
  if (look) { const d = look.clone().sub(r.position); const yaw = Math.atan2(d.x, d.z); yawQ.setFromAxisAngle(V3(0, 1, 0), yaw); r.quaternion.slerp(yawQ, 1 - Math.exp(-dt * 4)); }
  const lat = nz.vel.clone().applyQuaternion(r.quaternion.clone().invert()).x; nz.body.rotation.z += (-lat * 0.04 - nz.body.rotation.z) * Math.min(1, dt * 3);
}

// ---------- 自由模式 ----------
let freeA = 0;
function freeStep(t, dt) {
  world.storm = 0; world.dawn += (1 - world.dawn) * dt * 0.3; world.lotus.rise = 1; world.lotus.open = 1; world.lotus.glow = 0.15;
  dragon.target.set(6, -16, -44); dragon.sag = 2; nz.root.visible = true; nz.root.scale.setScalar(1);
  freeA += dt * 0.3; const R = 8, p = V3(Math.cos(freeA) * R, 3 + Math.sin(freeA * 2.3) * 0.8, Math.sin(freeA) * R);
  const ahead = V3(Math.cos(freeA + 0.3) * R, p.y, Math.sin(freeA + 0.3) * R);
  const before = nz.root.position.clone();
  nz.fire += (1 - nz.fire) * dt * 3; nz.sash = 1; nz.mouth = 0; if (!nz.flight && nz.target !== 'spin') nz.setPose('fly');
  moveNz(p, ahead, dt, 30);
  const d = nz.root.position.clone().sub(before); camera.position.add(d); controls.target.add(d);
}

// ---------- 主循环 ----------
function step(dt) {
  if (mode === 'film') {
    if (!hold && !Q.has('record')) filmT = sound.ctx && !Q.has('t') ? sound.now - t0 : filmT + dt;
    filmStep(filmT, dt);
    if (filmT >= END && !Q.has('record')) enterFree();
  } else if (mode === 'free' || mode === 'intro') {
    if (mode === 'free') freeStep(world.time, dt);
    else { const a = world.time * 0.05; camera.position.set(Math.sin(a) * 30, 9, Math.cos(a) * 30 - 10); camera.lookAt(0, 2, -20); world.storm = 0; world.dawn = 0; nz.root.visible = false; }
  }
  flash = Math.max(flash - dt * 3, bolt.update(dt));
  world.update(dt, flash);
  nz.update(dt); dragon.update(dt); fx.update(dt); rain.update(dt, camera, world.storm);
  if (shake > 0) { camera.position.add(new THREE.Vector3().randomDirection().multiplyScalar(shake * 0.3)); shake = Math.max(0, shake - dt * 1.2); }
  if (mode === 'free') controls.update();
}
function render() { composer.render(); }

function resize() {
  const w = innerWidth, h = innerHeight;
  renderer.setSize(w, h, false); composer.setSize(w, h); bloom.resolution.set(w / 2, h / 2);
  camera.aspect = w / h; camera.fov = w < h ? 62 : 45; camera.updateProjectionMatrix(); fx.setScale(h * renderer.getPixelRatio());
}
addEventListener('resize', resize); resize();

function resetFilm() {
  events.clear(); lastShot = -1; filmT = 0; nz.fire = 0; nz.sash = 0.15; world.lotus.rise = 0;
  dragon.head.set(0, -12, -36); dragon.hv.set(0, 0, 0); dragon.p.forEach((p, i) => p.set(0, -12 - i * 0.36, -36));
  nz.root.position.set(0, 0.45, 0);
}
function warm(to) { // 从 to-5 秒起快速推演到 to，让角色和粒子处于正确状态
  resetFilm(); filmT = Math.max(0, to - 5); mode = 'film';
  for (let k = 0; k < 150 && filmT < to; k++) { filmT += 1 / 30; filmStep(filmT, 1 / 30); world.update(1 / 30); nz.update(1 / 30); dragon.update(1 / 30); fx.update(1 / 30); bolt.update(1 / 30); }
  filmT = to;
}
async function playFilm() {
  $('intro').classList.add('gone'); document.body.classList.add('filming');
  try { await sound.start(); } catch (e) { console.warn(e); }
  resetFilm(); mode = 'film';
  if (sound.ctx) { t0 = sound.now + 0.3; sound.scoreFilm(t0, CUES); }
}
function enterFree() {
  mode = 'free'; setSub(null); $('endcard').classList.remove('on'); document.body.classList.remove('filming'); document.body.classList.add('free');
  controls.enabled = true; camera.position.copy(nz.root.position).add(V3(6, 3, 8)); controls.target.copy(nz.root.position).add(V3(0, 1, 0));
  if (sound.ctx) { sound.reset(); const n = sound.now; sound.bed(n, 3600, 'sea', 0.15); sound.bed(n, 3600, 'fire', 0.06); }
}

// ---------- 界面 ----------
$('play').onclick = playFilm;
$('skip').onclick = async () => { $('intro').classList.add('gone'); try { await sound.start(); } catch (e) { } enterFree(); };
$('replay').onclick = () => { document.body.classList.remove('free'); controls.enabled = false; playFilm(); };
$('bRing').onclick = () => { nz.setPose('throw'); const tgt = nz.root.localToWorld(V3(0, 2, 9)); nz.throwRing(() => tgt, p => { fx.burst(p, 200, 7, 1.2, KIND.GOLD, 1.5); sound.ctx && sound.clang(sound.now0(), 0.6); }, 1.8); sound.ctx && sound.whoosh(sound.now0(), 0.9, 600, 3500, 0.5); setTimeout(() => nz.setPose('fly'), 900); };
$('bSpear').onclick = () => { nz.setPose('spin'); nz.spin = 1; sound.ctx && sound.whoosh(sound.now0(), 1.6, 400, 2000, 0.5); setTimeout(() => { nz.spin = 0; nz.setPose('fly'); }, 1800); };
$('bLotus').onclick = () => { fx.burst(nz.chest, 300, 6, 1.8, KIND.LOTUS, 1.4, 0.5); sound.ctx && sound.sparkle(sound.now0(), 14, 0.2); };
$('mute').onclick = $('mute2').onclick = () => { sound.setMuted(!sound.muted); for (const id of ['mute', 'mute2']) { $(id).textContent = sound.muted ? '开声音' : '静音'; $(id).setAttribute('aria-pressed', sound.muted); } };
$('pause').onclick = async () => { if (!sound.ctx) return; if (sound.ctx.state === 'running') { await sound.ctx.suspend(); paused = true; $('pause').textContent = '继续'; } else { await sound.ctx.resume(); paused = false; $('pause').textContent = '暂停'; } };
addEventListener('keydown', e => { if (e.code === 'Space' && mode === 'free') { e.preventDefault(); $('bRing').click(); } });
let paused = false, loaded = false;

// 载入配音
(async () => {
  try {
    await loadText();
    await sound.load(CUES.map(c => c.id), p => { $('play').textContent = `载入配音 ${Math.round(p * 100)}%`; });
    $('play').textContent = '开始播放（有声）'; $('play').disabled = false; loaded = true;
  } catch (e) { $('play').textContent = '配音载入失败，点此无声播放'; $('play').disabled = false; console.error(e); }
  if (Q.has('t')) { $('intro').classList.add('gone'); document.body.classList.add('filming'); warm(parseFloat(Q.get('t'))); }
  if (Q.has('free')) $('skip').click();
})();

// 逐帧录制接口：window.__frame(t) 推进到时刻 t 并渲染一帧
if (Q.has('record')) {
  $('intro').classList.add('gone'); document.body.classList.add('filming', 'record'); resetFilm(); mode = 'film';
  window.__frame = (t) => { const dt = t - filmT; filmT = t; step(Math.max(dt, 0)); render(); return true; };
  window.__ready = () => loaded;
  window.__audio = () => sound.renderOffline(CUES, END + 1);
}

const clock = new THREE.Clock();
if (!Q.has('record')) renderer.setAnimationLoop(() => {
  const dt = Math.min(clock.getDelta(), 0.05);
  if (!paused) step(dt); else if (mode === 'free') controls.update();
  render();
});
$('load').classList.add('gone');
