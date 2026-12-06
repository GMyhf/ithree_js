// 北京古迹导览：地图页 → 选一处古迹 → 由向导带着看一段有声三维导览 → 之后可自由转看。
// 调试参数：?site=gugong 直接进入；&t=秒 从该时刻开始（无声）；&hold=1 定格；&record=1 供录视频逐帧驱动。
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { Env } from './env.js';
import { HQ } from './arch.js';
import { Particles } from './fx.js';
import { TourSound } from './sound.js';
import { Guide } from './guides.js';

const Q = new URLSearchParams(location.search);
const $ = id => document.getElementById(id);
const clamp01 = x => Math.max(0, Math.min(1, x));
export const SITES = ['tiananmen', 'gugong', 'tiantan', 'yiheyuan', 'lugouqiao', 'changcheng'];
const NAMES = { tiananmen: '天安门', gugong: '故宫', tiantan: '天坛', yiheyuan: '颐和园', lugouqiao: '卢沟桥', changcheng: '长城' };

// ---------- 渲染 ----------
const canvas = $('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: Q.has('record') });
renderer.setPixelRatio(Math.min(devicePixelRatio, Q.has('record') ? 1 : HQ ? 1.75 : 1.5));
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 0.95;
Env.renderer = renderer;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 4000);
let scene = new THREE.Scene();
// 多重采样的离屏缓冲（抗锯齿）；电脑上再加环境光遮蔽，让屋檐下、斗拱间、柱脚有自然的暗部
const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: HQ ? 4 : 2 }));
const renderPass = new RenderPass(scene, camera); composer.addPass(renderPass);
const gtao = HQ && !Q.has('noao') ? new GTAOPass(scene, camera, 512, 512) : null;
// 算遮蔽时不计天空、透明的光效、粒子和云
if (gtao) gtao.overrideVisibility = function () { const cache = this._visibilityCache; this.scene.traverse(o => { cache.set(o, o.visible); const m = o.material; if (o.isPoints || o.isLine || o.isSprite || (m && !Array.isArray(m) && (m.transparent || (m.isShaderMaterial && !o.isWater)))) o.visible = false; }); };
if (gtao) { gtao.updateGtaoMaterial({ radius: 1.2, distanceExponent: 1.5, thickness: 1.5, scale: 1.2, samples: 16 }); gtao.blendIntensity = 0.9; composer.addPass(gtao); }
const bloom = new UnrealBloomPass(new THREE.Vector2(512, 512), 0.22, 0.4, 0.92); composer.addPass(bloom);
composer.addPass(new OutputPass());
const controls = new OrbitControls(camera, canvas);
controls.enableDamping = true; controls.enablePan = false; controls.maxPolarAngle = Math.PI * 0.48; controls.enabled = false;
const sound = new TourSound();
Guide.cam = camera;

// ---------- 当前导览 ----------
let site = null, S = null, fx = null, lines = null, durs = null;
let mode = 'map', tourT = 0, t0 = 0, hold = Q.has('hold'), paused = false, END = 60, cues = [], beatStart = [];
const camPos = new THREE.Vector3(), camLook = new THREE.Vector3(); let lastBeat = -1;

async function loadMeta() { if (!lines) [lines, durs] = await Promise.all([fetch('tools/lines.json').then(r => r.json()), fetch('audio/durations.json').then(r => r.json())]); }

function disposeScene(s) {
  s.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => m.dispose()); });
}
async function openSite(id) {
  await loadMeta();
  if (scene) { disposeScene(scene); if (scene.environment) scene.environment.dispose(); }
  scene = new THREE.Scene(); renderPass.scene = scene; if (gtao) { gtao.scene = scene; gtao._visibilityCache?.clear(); }
  fx = new Particles(scene, 3000); camera.zoom = 1; resize();
  const mod = await import(`./sites/${id}.js`);
  site = id; S = mod.build({ scene, camera, fx, THREE });
  // 时间轴：每句台词前留 gap 秒，镜头在台词开始前 0.7 秒切换
  const spec = lines[id], gaps = S.gaps || [];
  let t = S.pre ?? 3; cues = []; beatStart = [0];
  spec.lines.forEach((text, k) => {
    t += gaps[k] ?? 1.1; const qid = `${id}-${k}`;
    cues.push({ id: qid, who: spec.who, text, at: t, dur: durs[qid] }); beatStart.push(t - 0.7); t += durs[qid];
  });
  beatStart.push(t + 0.6); END = t + (S.post ?? 7);
  S.cues = cues; S.end = END;
  $('tname').textContent = NAMES[id]; $('fname').textContent = `${NAMES[id]} · ${lines[id].who}`; document.title = `${NAMES[id]} · 北京古迹导览`;
  return S;
}
function beatAt(t) { let i = beatStart.length - 1; while (i > 0 && t < beatStart[i]) i--; const a = beatStart[i], b = i + 1 < beatStart.length ? beatStart[i + 1] : END; return { i, tb: t - a, u: clamp01((t - a) / (b - a)), len: b - a }; }

// ---------- 每帧 ----------
let subKey = '', cardKey = '';
function tourStep(t, dt) {
  const b = beatAt(t), beat = S.beats[b.i] || S.beats[S.beats.length - 1];
  S.update(t, b, dt);
  const [cp, cl] = beat.shot(b.tb, b.u, t);
  if (b.i !== lastBeat) { if (!beat.blend || lastBeat < 0) { camPos.copy(cp); camLook.copy(cl); } lastBeat = b.i; }
  const k = 1 - Math.exp(-dt * (beat.blend || 5)); camPos.lerp(cp, k); camLook.lerp(cl, k);
  camera.position.copy(camPos); camera.lookAt(camLook);
  // 口型
  const lvl = sound.ctx && mode === 'tour' && !Q.has('t') ? sound.level(lines[site].who) : fakeLevel(t);
  S.guide.mouth += (lvl - S.guide.mouth) * Math.min(1, dt * 18);
  // 字幕与知识卡片
  const cue = cues.find(c => t >= c.at && t < c.at + c.dur + 0.3), sk = cue ? cue.id : '';
  if (sk !== subKey) { subKey = sk; $('sub').classList.toggle('on', !!cue); if (cue) { $('sub').querySelector('b').textContent = cue.who; $('sub').querySelector('span').textContent = cue.text; } }
  const cd = typeof beat.card === 'function' ? beat.card(b.tb, t) : beat.card, card = b.u < 0.97 || b.i === S.beats.length - 1 ? cd || '' : '';
  if (card !== cardKey) { cardKey = card; const el = $('card'); el.classList.toggle('on', !!card); if (card) { const [big, small] = card.split('|'); el.querySelector('b').textContent = big; el.querySelector('span').textContent = small || ''; } }
  $('endcard').classList.toggle('on', b.i === S.beats.length - 1 && b.tb > 1.2 && mode === 'tour');
}
function fakeLevel(t) { const c = cues.find(c => t >= c.at && t < c.at + c.dur); return c ? 0.35 + 0.35 * Math.sin(t * 23) * Math.sin(t * 7.3) : 0; }

function step(dt) {
  if (!S) return;
  if (mode === 'tour') {
    if (!hold && !Q.has('record')) tourT = sound.ctx && !Q.has('t') ? sound.now - t0 : tourT + dt;
    tourStep(tourT, dt);
    if (tourT >= END && !Q.has('record')) enterFree();
  } else if (mode === 'free') { S.update(END, { i: S.beats.length - 1, tb: 99, u: 1, free: true }, dt); S.guide.mouth *= 0.8; controls.update(); }
  S.env.update(dt, mode === 'free' ? controls.target : camLook, camera.position);
  S.guide.update(dt); fx.update(dt);
}
function render() { if (S) composer.render(); }
function resize() {
  const w = innerWidth, h = innerHeight;
  renderer.setSize(w, h, false); composer.setSize(w, h); if (gtao) gtao.setSize(w * renderer.getPixelRatio(), h * renderer.getPixelRatio()); bloom.resolution.set(w / 2, h / 2);
  camera.aspect = w / h; camera.fov = w < h ? 62 : 45; camera.updateProjectionMatrix(); fx && fx.setScale(h * renderer.getPixelRatio());
}
addEventListener('resize', resize); resize();

// ---------- 流程 ----------
function resetTour() { tourT = 0; lastBeat = -1; subKey = cardKey = ''; S.reset && S.reset(); }
function warm(to) { resetTour(); mode = 'tour'; tourT = Math.max(0, to - 4); for (let k = 0; k < 120 && tourT < to; k++) { tourT += 1 / 30; tourStep(tourT, 1 / 30); S.guide.update(1 / 30); fx.update(1 / 30); } tourT = to; }

async function startTour(id) {
  sound.open(); // 在点击里打开声音
  document.body.className = 'loading'; $('loadmsg').textContent = `${lines ? lines[id].who : '向导'}正在赶来……`;
  history.replaceState(null, '', `?site=${id}`);
  await openSite(id);
  $('loadmsg').textContent = `${lines[id].who}正在赶来……`;
  await sound.load(cues.map(c => c.id), p => { $('loadmsg').textContent = `${lines[id].who}正在赶来…… ${Math.round(p * 100)}%`; });
  await sound.start();
  playTour();
}
function playTour() {
  resetTour(); mode = 'tour'; paused = false; $('pause').textContent = '暂停'; controls.enabled = false;
  document.body.className = 'touring';
  sound.reset(); t0 = sound.now + 0.3; sound.plan = { site, cues, end: END, extra: S.score }; sound.scoreTour(t0, sound.plan);
}
function enterFree() {
  mode = 'free'; document.body.className = 'free'; $('sub').classList.remove('on'); $('card').classList.remove('on'); $('endcard').classList.remove('on');
  const f = S.free; controls.enabled = true; controls.target.copy(f.target); camera.position.copy(f.from); controls.minDistance = f.min || 4; controls.maxDistance = f.max || 120;
  if (sound.ctx) { sound.reset(); sound.drone(sound.now, 3600, [110, 165], 0.02); }
  const nx = SITES[(SITES.indexOf(site) + 1) % SITES.length]; $('next').textContent = `下一处：${NAMES[nx]}`; $('next').onclick = () => startTour(nx);
}
function toMap() {
  mode = 'map'; document.body.className = 'map'; controls.enabled = false; history.replaceState(null, '', location.pathname);
  if (sound.ctx) sound.reset(); document.title = '跟着向导游北京';
}

// ---------- 界面 ----------
document.querySelectorAll('[data-site]').forEach(el => el.addEventListener('click', e => { e.preventDefault(); startTour(el.dataset.site); }));
$('back').onclick = $('back2').onclick = toMap;
$('replay').onclick = () => { if (sound.ctx) sound.start().then(playTour); else playTour(); };
$('pause').onclick = async () => { if (!sound.ctx) return; if (sound.ctx.state === 'running') { await sound.ctx.suspend(); paused = true; $('pause').textContent = '继续'; } else { await sound.ctx.resume(); paused = false; $('pause').textContent = '暂停'; } };
$('mute').onclick = () => { sound.setMuted(!sound.muted); $('mute').textContent = sound.muted ? '开声音' : '静音'; };
$('skipfree').onclick = () => enterFree();

const clock = new THREE.Clock();
(async () => {
  await loadMeta();
  for (const id of SITES) { const el = document.querySelector(`[data-who="${id}"]`); if (el) el.textContent = `向导：${lines[id].who}`; }
  if (Q.has('site')) {
    const id = Q.get('site'); await openSite(id);
    if (Q.has('record')) {
      document.body.className = 'touring record'; resetTour(); mode = 'tour';
      await sound.load(cues.map(c => c.id)); sound.plan = { site, cues, end: END, extra: S.score };
      window.__frame = (t) => { const dt = t - tourT; tourT = t; step(Math.max(dt, 0)); render(); return true; };
      window.__ready = () => true; window.__end = () => END;
      window.__audio = () => sound.renderOffline(cues, END + 1);
    } else if (Q.has('t')) { document.body.className = 'touring'; warm(parseFloat(Q.get('t'))); }
    else if (Q.has('free')) enterFree();
    else { document.body.className = 'map'; history.replaceState(null, '', location.pathname); }
  } else document.body.className = 'map';
  $('boot').classList.add('gone');
})();
if (!Q.has('record')) renderer.setAnimationLoop(() => { const dt = Math.min(clock.getDelta(), 0.05); if (mode !== 'map' && !paused) step(dt); else if (mode === 'free') controls.update(); if (mode !== 'map') render(); });
