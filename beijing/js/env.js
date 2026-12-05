// 环境：天空（含太阳、月亮）、云、远山、地面、水面、光照。各场景用 setTime 调白天 / 黄昏 / 拂晓。
import * as THREE from 'three';
import { toon, rng, V3 } from './arch.js';

const SKY_VS = `varying vec3 vD; void main(){ vD = position; vec4 p = projectionMatrix * modelViewMatrix * vec4(position,1.); gl_Position = p.xyww; }`;
const SKY_FS = `
uniform vec3 uTop, uHor, uSunDir, uSun, uMoonDir; uniform float uMoon;
varying vec3 vD;
void main(){
  vec3 d = normalize(vD); float h = d.y;
  vec3 c = mix(uHor, uTop, pow(clamp(h, 0., 1.), 0.55));
  if (h < 0.) c = uHor * 0.92;
  float s = max(dot(d, uSunDir), 0.);
  c += uSun * (pow(s, 1400.) * 6. + pow(s, 12.) * 0.35 + pow(s, 3.) * 0.12);
  // 月牙：一个亮盘减去偏移的暗盘
  float m = dot(d, uMoonDir);
  vec3 side = normalize(cross(uMoonDir, vec3(0.,1.,0.)));
  float m2 = dot(d, normalize(uMoonDir + side * 0.018 + vec3(0., 0.006, 0.)));
  float disc = smoothstep(0.99985, 0.99992, m) * (1. - smoothstep(0.99985, 0.99992, m2));
  c += vec3(1., .96, .85) * disc * 2.2 * uMoon + vec3(.7,.75,.9) * pow(max(m,0.), 300.) * 0.12 * uMoon;
  gl_FragColor = vec4(c, 1.);
}`;

const WATER_VS = `
#include <fog_pars_vertex>
uniform float uT; varying vec3 vW; varying vec3 vN;
void main(){
  vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz;
  vec4 mvPosition = viewMatrix * w; gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}`;
const WATER_FS = `
#include <fog_pars_fragment>
uniform float uT; uniform vec3 uDeep, uSky, uSunDir, uSun; varying vec3 vW;
float wv(vec2 p, vec2 d, float f, float s){ return sin(dot(p, d) * f + uT * s); }
void main(){
  vec2 p = vW.xz;
  float e = 0.15;
  float h0 = wv(p, vec2(.8,.6), .9, 1.3) * .5 + wv(p, vec2(-.4,.9), 1.7, 1.9) * .3 + wv(p, vec2(.95,-.3), 3.1, 2.6) * .15;
  float hx = wv(p + vec2(e,0.), vec2(.8,.6), .9, 1.3) * .5 + wv(p + vec2(e,0.), vec2(-.4,.9), 1.7, 1.9) * .3 + wv(p + vec2(e,0.), vec2(.95,-.3), 3.1, 2.6) * .15;
  float hz = wv(p + vec2(0.,e), vec2(.8,.6), .9, 1.3) * .5 + wv(p + vec2(0.,e), vec2(-.4,.9), 1.7, 1.9) * .3 + wv(p + vec2(0.,e), vec2(.95,-.3), 3.1, 2.6) * .15;
  vec3 n = normalize(vec3(-(hx - h0) / e * 0.08, 1., -(hz - h0) / e * 0.08));
  vec3 v = normalize(cameraPosition - vW);
  float fr = pow(1. - max(dot(n, v), 0.), 4.) * 0.85 + 0.12;
  vec3 c = mix(uDeep, uSky, fr);
  vec3 r = reflect(-v, n);
  c += uSun * pow(max(dot(r, uSunDir), 0.), 220.) * 2.5;
  c += uSun * pow(max(dot(r, uSunDir), 0.), 18.) * 0.12;
  gl_FragColor = vec4(c, 1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #include <fog_fragment>
}`;

// 时段预设：天顶色、地平线色、太阳方向（高度角、方位角）与光色
export const TIMES = {
  day:    { top: 0x3f7fd0, hor: 0xcfe2f2, sunEl: 48, sunAz: 150, sun: 0xfff2dc, sunI: 2.4, hemi: [0xdcecff, 0x8a7a5a, 1.1], moon: 0 },
  golden: { top: 0x4d78b8, hor: 0xf3caa0, sunEl: 12, sunAz: 240, sun: 0xffc27a, sunI: 2.6, hemi: [0xffe0c0, 0x6a5040, 0.9], moon: 0 },
  sunset: { top: 0x3a4f8a, hor: 0xf59a5c, sunEl: 3, sunAz: 250, sun: 0xff9a50, sunI: 2.2, hemi: [0xffb890, 0x4a3a40, 0.8], moon: 0 },
  dawn:   { top: 0x2c3f6e, hor: 0xe9b89c, sunEl: 3, sunAz: 100, sun: 0xffb98a, sunI: 1.2, hemi: [0xb4c0e0, 0x504656, 1.35], moon: 1 },
  grey:   { top: 0x6f7a88, hor: 0xc2c4c4, sunEl: 35, sunAz: 160, sun: 0xe6e4dc, sunI: 1.4, hemi: [0xd0d4dc, 0x6a665e, 1.2], moon: 0 },
};

export class Env {
  constructor(scene, { water = null, ground = 0x9c9a78, groundTex = null, groundY = -0.02, hills = true, clouds = 14, seed = 3 } = {}) {
    this.scene = scene; this.t = 0;
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 16), new THREE.ShaderMaterial({
      vertexShader: SKY_VS, fragmentShader: SKY_FS, side: THREE.BackSide, depthWrite: false,
      uniforms: { uTop: { value: new THREE.Color() }, uHor: { value: new THREE.Color() }, uSunDir: { value: V3(0, 1, 0) }, uSun: { value: new THREE.Color() }, uMoonDir: { value: V3(-0.5, 0.35, -0.8).normalize() }, uMoon: { value: 0 } },
    }));
    this.sky.frustumCulled = false; this.sky.renderOrder = -10; scene.add(this.sky);
    scene.fog = new THREE.Fog(0xcfe2f2, 120, 900);
    this.hemi = new THREE.HemisphereLight(0xffffff, 0x888866, 1); scene.add(this.hemi);
    this.sun = new THREE.DirectionalLight(0xffffff, 2); this.sun.castShadow = true;
    const sc = this.sun.shadow; sc.mapSize.set(2048, 2048); sc.camera.near = 1; sc.camera.far = 600; sc.bias = -0.0004; sc.normalBias = 0.04;
    this.shadowSize(60); scene.add(this.sun, this.sun.target);
    // 地面
    const gm = toon(groundTex ? 0xffffff : ground, groundTex ? { map: groundTex } : {});
    this.ground = new THREE.Mesh(new THREE.PlaneGeometry(3000, 3000), gm); this.ground.rotation.x = -Math.PI / 2; this.ground.position.y = groundY; this.ground.receiveShadow = true; scene.add(this.ground);
    // 水面
    if (water) {
      this.water = new THREE.Mesh(water.geo || new THREE.PlaneGeometry(3000, 3000), new THREE.ShaderMaterial({
        vertexShader: WATER_VS, fragmentShader: WATER_FS, fog: true,
        uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { uT: { value: 0 }, uDeep: { value: new THREE.Color(water.deep || 0x2c5a6a) }, uSky: { value: new THREE.Color() }, uSunDir: { value: V3(0, 1, 0) }, uSun: { value: new THREE.Color() } }]),
      }));
      this.water.rotation.x = -Math.PI / 2; this.water.position.y = water.y ?? 0; scene.add(this.water);
    }
    const R = rng(seed);
    // 远山：一圈起伏的低多边形
    if (hills) {
      const segs = 160, pos = [], idx = [];
      for (let i = 0; i <= segs; i++) {
        const a = i / segs * Math.PI * 2, r = 700, n = Math.sin(a * 3 + 1) * 0.5 + Math.sin(a * 7.3) * 0.3 + Math.sin(a * 17.1) * 0.15;
        const hh = Math.max(8, (hills.north ? Math.max(0, -Math.cos(a - (hills.dir || 0))) : 0.5) * 90 * (0.6 + n * 0.5) + 10);
        pos.push(Math.sin(a) * r, -5, -Math.cos(a) * r, Math.sin(a) * r * 0.96, hh, -Math.cos(a) * r * 0.96);
        if (i < segs) { const k = i * 2; idx.push(k, k + 2, k + 1, k + 1, k + 2, k + 3); }
      }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
      this.hills = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: 0x7d8fa8, side: THREE.DoubleSide, fog: true })); scene.add(this.hills);
    }
    // 云：几团扁平的白球
    this.clouds = new THREE.Group(); const cm = toon(0xffffff, { emissive: 0x8090a0, emissiveIntensity: 0.35, fog: false });
    for (let i = 0; i < clouds; i++) {
      const c = new THREE.Group(), a = R() * Math.PI * 2, d = 380 + R() * 300;
      for (let k = 0; k < 5; k++) { const s = new THREE.Mesh(new THREE.SphereGeometry(1, 10, 8), cm); s.position.set((k - 2) * 9 + R() * 6, R() * 4, R() * 6); s.scale.set(12 + R() * 8, 5 + R() * 4, 9); c.add(s); }
      c.position.set(Math.sin(a) * d, 90 + R() * 70, -Math.cos(a) * d); c.lookAt(0, c.position.y, 0); this.clouds.add(c);
    }
    scene.add(this.clouds);
    this.cur = null; this.setTime('day');
  }
  shadowSize(s) { const c = this.sun.shadow.camera; c.left = c.bottom = -s; c.right = c.top = s; c.updateProjectionMatrix(); }
  // 在两个时段之间插值，k=0 为 a，k=1 为 b
  setTime(a, b = a, k = 0) {
    const A = TIMES[a], B = TIMES[b], L = (x, y) => x + (y - x) * k, C = (x, y) => new THREE.Color(x).lerp(new THREE.Color(y), k);
    const top = C(A.top, B.top), hor = C(A.hor, B.hor), el = L(A.sunEl, B.sunEl) * Math.PI / 180, az = L(A.sunAz, B.sunAz) * Math.PI / 180;
    this.sunDir = V3(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el));
    const u = this.sky.material.uniforms; u.uTop.value.copy(top); u.uHor.value.copy(hor); u.uSunDir.value.copy(this.sunDir); u.uSun.value.copy(C(A.sun, B.sun)); u.uMoon.value = L(A.moon, B.moon);
    this.scene.fog.color.copy(hor);
    this.sun.color.copy(C(A.sun, B.sun)); this.sun.intensity = L(A.sunI, B.sunI) * Math.max(0, Math.min(1, el * 6 + 0.35));
    this.hemi.color.copy(C(A.hemi[0], B.hemi[0])); this.hemi.groundColor.copy(C(A.hemi[1], B.hemi[1])); this.hemi.intensity = L(A.hemi[2], B.hemi[2]);
    if (this.hills) this.hills.material.color.copy(hor).lerp(top, 0.35).multiplyScalar(0.85);
    this.clouds.children.forEach(c => c.children.forEach(s => { s.material.emissive.copy(hor).multiplyScalar(0.45); }));
    if (this.water) { const w = this.water.material.uniforms; w.uSky.value.copy(hor).lerp(top, 0.3); w.uSunDir.value.copy(this.sunDir); w.uSun.value.copy(C(A.sun, B.sun)).multiplyScalar(Math.max(0.2, Math.min(1, el * 5 + 0.4))); }
  }
  // 每帧：让阴影相机跟着镜头看的地方
  update(dt, focus, camPos) {
    this.t += dt; if (this.water) this.water.material.uniforms.uT.value = this.t;
    this.sky.position.copy(camPos); this.sky.scale.setScalar(1500);
    this.sun.target.position.copy(focus); this.sun.position.copy(focus).addScaledVector(this.sunDir.y > 0.05 ? this.sunDir : V3(this.sunDir.x, 0.05, this.sunDir.z).normalize(), 250);
    this.clouds.rotation.y += dt * 0.002;
  }
}
