// 环境：天空（太阳、月亮）、成团的云、远山、地面、反射水面、光照与环境反射。各场景用 setTime 调白天 / 黄昏 / 拂晓。
import * as THREE from 'three';
import { Water } from 'three/addons/objects/Water.js';
import { toon, rng, V3, grassSet, rep, HQ } from './arch.js';

const SKY_VS = `varying vec3 vD; void main(){ vD = position; vec4 p = projectionMatrix * modelViewMatrix * vec4(position,1.); gl_Position = p.xyww; }`;
const SKY_FS = `
uniform vec3 uTop, uHor, uSunDir, uSun, uMoonDir; uniform float uMoon, uMoonSize;
varying vec3 vD;
void main(){
  vec3 d = normalize(vD); float h = d.y;
  vec3 c = mix(uHor, uTop, pow(clamp(h, 0., 1.), 0.5));
  c = mix(c, uHor * 1.06, exp(-max(h, 0.) * 18.) * 0.5);           // 地平线附近的雾霭
  if (h < 0.) c = uHor * 0.9;
  float s = max(dot(d, uSunDir), 0.);
  c += uSun * (smoothstep(0.99955, 0.9997, s) * 8. + pow(s, 14.) * 0.45 + pow(s, 3.) * 0.12);
  // 月牙：一个亮盘减去偏移的暗盘，外面一圈月晕
  float cr = cos(uMoonSize), m = dot(d, uMoonDir);
  vec3 side = normalize(cross(uMoonDir, vec3(0.,1.,0.)));
  float m2 = dot(d, normalize(uMoonDir + side * uMoonSize * 0.75 + vec3(0., uMoonSize * 0.3, 0.)));
  float aa = uMoonSize * uMoonSize * 0.04;
  float disc = smoothstep(cr - aa, cr + aa, m), shadow = smoothstep(cr - aa, cr + aa, m2);
  c = mix(c, vec3(1., .97, .86) * 2.4, disc * (1. - shadow) * uMoon);
  c += vec3(.75,.8,.95) * pow(max(m, 0.), 900.) * 0.5 * uMoon + vec3(.6,.65,.85) * pow(max(m, 0.), 60.) * 0.12 * uMoon;
  gl_FragColor = vec4(c, 1.);
}`;

// 时段预设：天顶色、地平线色、太阳方向（高度角、方位角）与光色
export const TIMES = {
  day:    { top: 0x3a78cc, hor: 0xd3e3ef, sunEl: 42, sunAz: 150, sun: 0xfff0d8, sunI: 3.0, hemi: [0xdcecff, 0x8a7a5a, 0.55], moon: 0 },
  golden: { top: 0x4a74b4, hor: 0xf1cba4, sunEl: 12, sunAz: 240, sun: 0xffc07a, sunI: 3.0, hemi: [0xffe0c0, 0x6a5040, 0.5], moon: 0 },
  sunset: { top: 0x3a4f8a, hor: 0xf49a5c, sunEl: 3, sunAz: 250, sun: 0xff9a50, sunI: 2.6, hemi: [0xffb890, 0x4a3a40, 0.5], moon: 0 },
  dawn:   { top: 0x22325e, hor: 0xe6b29a, sunEl: 2, sunAz: 100, sun: 0xffb08a, sunI: 1.2, hemi: [0xa8b6dc, 0x504656, 0.8], moon: 1 },
  grey:   { top: 0x6f7a88, hor: 0xc2c4c4, sunEl: 35, sunAz: 160, sun: 0xe6e4dc, sunI: 1.3, hemi: [0xd0d4dc, 0x6a665e, 0.9], moon: 0 },
};

// 无缝的水面法线贴图（整数频率的正弦叠加）
let _waterN;
function waterNormals() {
  if (_waterN) return _waterN;
  const N = 256, c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d'), img = g.createImageData(N, N), R = rng(41);
  const waves = Array.from({ length: 14 }, () => [Math.round((R() - 0.5) * 16), Math.round((R() - 0.5) * 16), R() * 6.28, 0.3 + R()]);
  const H = (x, y) => waves.reduce((s, [kx, ky, ph, a]) => s + a * Math.sin((kx * x + ky * y) / N * Math.PI * 2 + ph) / (1 + Math.hypot(kx, ky) * 0.3), 0);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const dx = H(x + 1, y) - H(x - 1, y), dy = H(x, y + 1) - H(x, y - 1), l = Math.hypot(dx, dy, 0.25), i = (y * N + x) * 4;
    img.data[i] = (-dx / l * 0.5 + 0.5) * 255; img.data[i + 1] = (-dy / l * 0.5 + 0.5) * 255; img.data[i + 2] = (0.25 / l * 0.5 + 0.5) * 255; img.data[i + 3] = 255;
  }
  g.putImageData(img, 0, 0); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; return _waterN = t;
}
// 云的贴图：许多柔和圆斑叠成的一团，底部偏暗
let _cloudT;
function cloudTex() {
  if (_cloudT) return _cloudT;
  const N = 256, c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d'), R = rng(5);
  for (let i = 0; i < 90; i++) {
    const a = R() * Math.PI * 2, r = R() * 70, x = N / 2 + Math.cos(a) * r * 1.3, y = N / 2 + Math.sin(a) * r * 0.55 + 10, s = 22 + R() * 40;
    const gr = g.createRadialGradient(x, y, 0, x, y, s); gr.addColorStop(0, 'rgba(255,255,255,.55)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(x - s, y - s, s * 2, s * 2);
  }
  g.globalCompositeOperation = 'source-atop'; const sh = g.createLinearGradient(0, N * 0.3, 0, N * 0.8); sh.addColorStop(0, 'rgba(255,255,255,0)'); sh.addColorStop(1, 'rgba(150,160,180,.6)'); g.fillStyle = sh; g.fillRect(0, 0, N, N);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return _cloudT = t;
}

export class Env {
  constructor(scene, { water = null, ground = 0x7f9a55, groundTex = null, groundY = -0.02, hills = true, clouds = 22, seed = 3, moonDir = V3(-0.5, 0.3, -0.8), moonSize = 0.035 } = {}) {
    this.scene = scene; this.t = 0;
    const skyMat = new THREE.ShaderMaterial({
      vertexShader: SKY_VS, fragmentShader: SKY_FS, side: THREE.BackSide, depthWrite: false,
      uniforms: { uTop: { value: new THREE.Color() }, uHor: { value: new THREE.Color() }, uSunDir: { value: V3(0, 1, 0) }, uSun: { value: new THREE.Color() }, uMoonDir: { value: moonDir.clone().normalize() }, uMoon: { value: 0 }, uMoonSize: { value: moonSize } },
    });
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 24), skyMat);
    this.sky.frustumCulled = false; this.sky.renderOrder = -10; scene.add(this.sky);
    // 环境反射：另建一个只有天空的小场景，烘成 PMREM 贴图
    this.envScene = new THREE.Scene(); this.envScene.add(new THREE.Mesh(new THREE.SphereGeometry(10, 32, 16), skyMat));
    this.envDirty = true; this.envAge = 9;
    scene.fog = new THREE.Fog(0xcfe2f2, 120, 900);
    this.hemi = new THREE.HemisphereLight(0xffffff, 0x888866, 0.5); scene.add(this.hemi);
    this.sun = new THREE.DirectionalLight(0xffffff, 2); this.sun.castShadow = true;
    const sc = this.sun.shadow; sc.mapSize.set(HQ ? 4096 : 2048, HQ ? 4096 : 2048); sc.camera.near = 1; sc.camera.far = 600; sc.bias = -0.0003; sc.normalBias = 0.03; sc.radius = 3;
    this.shadowSize(60); scene.add(this.sun, this.sun.target);
    // 地面
    const gm = groundTex ? toon(0xffffff, groundTex.isTexture ? { map: groundTex } : groundTex) : toon(0xffffff, { ...rep(grassSet('#' + new THREE.Color(ground).getHexString()), 400), roughness: 0.95 });
    this.ground = new THREE.Mesh(new THREE.PlaneGeometry(3000, 3000), gm); this.ground.rotation.x = -Math.PI / 2; this.ground.position.y = groundY; this.ground.receiveShadow = true; scene.add(this.ground);
    // 水面：能倒映天空与建筑
    if (water) {
      this.water = new Water(new THREE.PlaneGeometry(3000, 3000), {
        textureWidth: HQ ? 1024 : 512, textureHeight: HQ ? 1024 : 512, waterNormals: waterNormals(),
        sunDirection: V3(0, 1, 0), sunColor: 0xffffff, waterColor: water.deep || 0x2c5a6a, distortionScale: water.distortion ?? 0.7, fog: true,
      });
      this.water.material.uniforms.size.value = water.size ?? 4;
      this.water.rotation.x = -Math.PI / 2; this.water.position.y = water.y ?? 0; scene.add(this.water);
    }
    const R = rng(seed);
    // 远山：两层起伏的低多边形，越远越淡
    if (hills) {
      this.hills = [];
      for (const [r, hk, k] of [[700, 1, 0.85], [900, 1.5, 0.6]]) {
        const segs = 200, pos = [], idx = [];
        for (let i = 0; i <= segs; i++) {
          const a = i / segs * Math.PI * 2, n = Math.sin(a * 3 + r) * 0.5 + Math.sin(a * 7.3 + r) * 0.3 + Math.sin(a * 17.1) * 0.15 + Math.sin(a * 41) * 0.05;
          const hh = Math.max(8, (hills.north ? Math.max(0, -Math.cos(a - (hills.dir || 0))) : 0.5) * 90 * hk * (0.6 + n * 0.5) + 10);
          pos.push(Math.sin(a) * r, -5, -Math.cos(a) * r, Math.sin(a) * r * 0.96, hh, -Math.cos(a) * r * 0.96);
          if (i < segs) { const q = i * 2; idx.push(q, q + 2, q + 1, q + 1, q + 2, q + 3); }
        }
        const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
        const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: 0x7d8fa8, side: THREE.DoubleSide, fog: true })); m.userData.k = k; scene.add(m); this.hills.push(m);
      }
    }
    // 云：成团的柔和贴片
    this.clouds = new THREE.Group(); this.cloudM = [];
    for (let i = 0; i < clouds; i++) {
      const a = R() * Math.PI * 2, d = 500 + R() * 500, y = 110 + R() * 120, c = new THREE.Group();
      for (let k = 0; k < 4; k++) {
        const m = new THREE.SpriteMaterial({ map: cloudTex(), transparent: true, depthWrite: false, fog: false, opacity: 0.9, rotation: (R() - 0.5) * 0.3 }); this.cloudM.push(m);
        const sp = new THREE.Sprite(m); sp.position.set((k - 1.5) * 40 + R() * 20, R() * 12, R() * 20); sp.scale.set(120 + R() * 80, 55 + R() * 30, 1); c.add(sp);
      }
      c.position.set(Math.sin(a) * d, y, -Math.cos(a) * d); this.clouds.add(c);
    }
    scene.add(this.clouds);
    this.key = ''; this.setTime('day');
  }
  shadowSize(s) { const c = this.sun.shadow.camera; c.left = c.bottom = -s; c.right = c.top = s; c.updateProjectionMatrix(); }
  setMoon(dir, size) { const u = this.sky.material.uniforms; if (dir) u.uMoonDir.value.copy(dir).normalize(); if (size) u.uMoonSize.value = size; this.envDirty = true; }
  // 在两个时段之间插值，k=0 为 a，k=1 为 b
  setTime(a, b = a, k = 0) {
    const key = a + b + k.toFixed(2); if (key === this.key) return; this.key = key;
    const A = TIMES[a], B = TIMES[b], L = (x, y) => x + (y - x) * k, C = (x, y) => new THREE.Color(x).lerp(new THREE.Color(y), k);
    const top = C(A.top, B.top), hor = C(A.hor, B.hor), el = L(A.sunEl, B.sunEl) * Math.PI / 180, az = L(A.sunAz, B.sunAz) * Math.PI / 180;
    this.sunDir = V3(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el));
    const u = this.sky.material.uniforms, sunC = C(A.sun, B.sun);
    u.uTop.value.copy(top); u.uHor.value.copy(hor); u.uSunDir.value.copy(this.sunDir); u.uSun.value.copy(sunC); u.uMoon.value = L(A.moon, B.moon);
    this.scene.fog.color.copy(hor);
    this.sun.color.copy(sunC); this.sun.intensity = L(A.sunI, B.sunI) * Math.max(0, Math.min(1, el * 6 + 0.35));
    this.hemi.color.copy(C(A.hemi[0], B.hemi[0])); this.hemi.groundColor.copy(C(A.hemi[1], B.hemi[1])); this.hemi.intensity = L(A.hemi[2], B.hemi[2]);
    if (this.hills) this.hills.forEach(m => m.material.color.copy(hor).lerp(top, 0.3).multiplyScalar(m.userData.k).lerp(hor, 1 - m.userData.k));
    const cc = hor.clone().lerp(new THREE.Color(1, 1, 1), 0.55).lerp(sunC, 0.15);
    this.cloudM.forEach(m => m.color.copy(cc));
    if (this.water) { const w = this.water.material.uniforms; w.sunDirection.value.copy(this.sunDir); w.sunColor.value.copy(sunC).multiplyScalar(Math.max(0.15, Math.min(1, el * 5 + 0.4))); }
    this.envDirty = true;
  }
  // 每帧：阴影相机跟着镜头看的地方；天色变了就重新烘环境反射（最多每 0.4 秒一次）
  update(dt, focus, camPos) {
    this.t += dt; if (this.water) this.water.material.uniforms.time.value = this.t * 0.6;
    this.sky.position.copy(camPos); this.sky.scale.setScalar(1500);
    this.sun.target.position.copy(focus); this.sun.position.copy(focus).addScaledVector(this.sunDir.y > 0.05 ? this.sunDir : V3(this.sunDir.x, 0.05, this.sunDir.z).normalize(), 250);
    this.clouds.rotation.y += dt * 0.002;
    this.envAge += dt;
    if (this.envDirty && this.envAge > 0.4 && Env.renderer) {
      if (!Env.pmrem) Env.pmrem = new THREE.PMREMGenerator(Env.renderer);
      const old = this.envRT; this.envRT = Env.pmrem.fromScene(this.envScene, 0, 0.1, 100); this.scene.environment = this.envRT.texture; if (old) old.dispose();
      this.envDirty = false; this.envAge = 0;
    }
  }
}
