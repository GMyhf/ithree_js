// 粒子特效：火焰、金光、莲光、浪花、水汽。一个 Points 统一绘制，每个粒子有自己的大小、颜色和透明度。
import * as THREE from 'three';

// 每类粒子：三段颜色（生→中→灭）、重力、阻尼、基准大小
export const KIND = {
  FIRE:  { c: [[1, .85, .4], [1, .42, .06], [.6, .06, .02]], g: 2.2, drag: 1.5, size: 1.0 },
  GOLD:  { c: [[1, 1, .85], [1, .78, .25], [.6, .3, .02]], g: 0, drag: 1.6, size: 0.8 },
  LOTUS: { c: [[1, .95, .97], [1, .55, .75], [.6, .15, .4]], g: -0.3, drag: 0.9, size: 0.9 },
  SPRAY: { c: [[.85, .95, 1], [.55, .75, .95], [.15, .3, .5]], g: -9, drag: 0.4, size: 1.0 },
  STEAM: { c: [[.9, .9, .95], [.55, .55, .62], [.15, .15, .2]], g: 0.8, drag: 1.2, size: 2.2 },
  WATER: { c: [[.7, .95, 1], [.3, .65, 1], [.05, .2, .5]], g: -2, drag: 0.3, size: 1.1 },
};

const VS = `
attribute float size; attribute vec4 col;
varying vec4 vC;
uniform float uScale;
void main(){
  vC = col;
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  gl_PointSize = size * uScale / max(-mv.z, 0.1);
  gl_Position = projectionMatrix * mv;
}`;
const FS = `
varying vec4 vC;
void main(){
  vec2 d = gl_PointCoord - 0.5;
  float r = length(d);
  float a = smoothstep(0.5, 0.0, r);
  a *= a;
  gl_FragColor = vec4(vC.rgb * a * vC.a, 1.0);
}`;

export class Particles {
  constructor(scene, n = 5000) {
    this.n = n; this.i = 0;
    this.pos = new Float32Array(n * 3); this.vel = new Float32Array(n * 3);
    this.col = new Float32Array(n * 4); this.size = new Float32Array(n);
    this.life = new Float32Array(n); this.max = new Float32Array(n); this.s0 = new Float32Array(n);
    this.kind = new Array(n).fill(KIND.FIRE);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    g.setAttribute('col', new THREE.BufferAttribute(this.col, 4));
    g.setAttribute('size', new THREE.BufferAttribute(this.size, 1));
    this.mat = new THREE.ShaderMaterial({
      vertexShader: VS, fragmentShader: FS, uniforms: { uScale: { value: 300 } },
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    });
    this.pts = new THREE.Points(g, this.mat); this.pts.frustumCulled = false; this.g = g;
    scene.add(this.pts);
  }
  setScale(h) { this.mat.uniforms.uScale.value = h * 0.1; }
  emit(p, v, life, kind, size = 1) {
    const i = this.i; this.i = (i + 1) % this.n;
    this.pos[i * 3] = p.x; this.pos[i * 3 + 1] = p.y; this.pos[i * 3 + 2] = p.z;
    this.vel[i * 3] = v.x; this.vel[i * 3 + 1] = v.y; this.vel[i * 3 + 2] = v.z;
    this.life[i] = this.max[i] = life; this.kind[i] = kind; this.s0[i] = size * kind.size;
  }
  // 球形散开
  burst(p, n, speed, life, kind, size = 1, up = 0) {
    const v = new THREE.Vector3();
    for (let k = 0; k < n; k++) {
      v.randomDirection().multiplyScalar(speed * (0.4 + Math.random() * 0.6)); v.y += up;
      this.emit(p, v, life * (0.6 + Math.random() * 0.6), kind, size * (0.6 + Math.random() * 0.8));
    }
  }
  update(dt) {
    const { pos, vel, col, size, life, max } = this;
    for (let i = 0; i < this.n; i++) {
      if (life[i] <= 0) { if (col[i * 4 + 3] !== 0) { col[i * 4 + 3] = 0; size[i] = 0; } continue; }
      life[i] -= dt;
      const K = this.kind[i], k = 1 - Math.max(life[i], 0) / max[i];
      const a = k < .5 ? K.c[0] : K.c[1], b = k < .5 ? K.c[1] : K.c[2], f = k < .5 ? k * 2 : k * 2 - 1;
      col[i * 4] = a[0] + (b[0] - a[0]) * f; col[i * 4 + 1] = a[1] + (b[1] - a[1]) * f; col[i * 4 + 2] = a[2] + (b[2] - a[2]) * f;
      col[i * 4 + 3] = Math.min(1, (1 - k) * 1.6) * Math.min(1, k * 12 + 0.2);
      size[i] = this.s0[i] * (K === KIND.STEAM ? 0.5 + k : K === KIND.FIRE ? 1.1 - k * 0.6 : 1);
      const d = 1 - K.drag * dt;
      vel[i * 3] *= d; vel[i * 3 + 2] *= d; vel[i * 3 + 1] = vel[i * 3 + 1] * d + K.g * dt;
      pos[i * 3] += vel[i * 3] * dt; pos[i * 3 + 1] += vel[i * 3 + 1] * dt; pos[i * 3 + 2] += vel[i * 3 + 2] * dt;
    }
    this.g.attributes.position.needsUpdate = this.g.attributes.col.needsUpdate = this.g.attributes.size.needsUpdate = true;
  }
}

// 闪电：一次性生成的折线管，短暂发光后消失
export class Lightning {
  constructor(scene) {
    this.scene = scene; this.mesh = null; this.t = 0;
    this.mat = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.5, 2.8, 4), transparent: true, fog: false });
  }
  strike(from, to) {
    if (this.mesh) { this.scene.remove(this.mesh); this.mesh.geometry.dispose(); }
    const pts = [], n = 14;
    for (let i = 0; i <= n; i++) {
      const p = from.clone().lerp(to, i / n);
      if (i && i < n) p.add(new THREE.Vector3((Math.random() - .5) * 3, (Math.random() - .5), (Math.random() - .5) * 3));
      pts.push(p);
    }
    this.mesh = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0.1), 60, 0.12, 5), this.mat);
    this.scene.add(this.mesh); this.t = 0.35;
  }
  update(dt) {
    if (!this.mesh) return 0;
    this.t -= dt;
    const flick = this.t > 0 ? (Math.random() > 0.3 ? 1 : 0.2) * Math.min(1, this.t * 5) : 0;
    this.mat.opacity = flick;
    if (this.t <= 0) { this.scene.remove(this.mesh); this.mesh.geometry.dispose(); this.mesh = null; }
    return flick;
  }
}

// 雨：短线段落下，跟着镜头
export class Rain {
  constructor(scene, n = 2200) {
    this.n = n; this.p = new Float32Array(n * 6);
    for (let i = 0; i < n; i++) this.reset(i, null, true);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(this.p, 3));
    this.mat = new THREE.LineBasicMaterial({ color: 0x9fb4d8, transparent: true, opacity: 0, depthWrite: false });
    this.lines = new THREE.LineSegments(g, this.mat); this.lines.frustumCulled = false; this.g = g;
    scene.add(this.lines);
  }
  reset(i, c, init) {
    const x = (c ? c.x : 0) + (Math.random() - .5) * 60, z = (c ? c.z : 0) + (Math.random() - .5) * 60;
    const y = init ? Math.random() * 30 : 25 + Math.random() * 5;
    this.p.set([x, y, z, x + 0.15, y + 0.9, z], i * 6);
  }
  update(dt, cam, amount) {
    this.mat.opacity = amount * 0.45; this.lines.visible = amount > 0.01;
    if (!this.lines.visible) return;
    for (let i = 0; i < this.n; i++) {
      const o = i * 6, dy = 38 * dt, dx = 6 * dt;
      this.p[o + 1] -= dy; this.p[o + 4] -= dy; this.p[o] -= dx; this.p[o + 3] -= dx;
      if (this.p[o + 1] < -1) this.reset(i, cam.position, false);
    }
    this.g.attributes.position.needsUpdate = true;
  }
}

// 径向发光贴图
export function glowTexture(inner = 'rgba(255,255,255,1)', mid = 'rgba(255,255,255,0.35)') {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const x = c.getContext('2d'), g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, inner); g.addColorStop(0.35, mid); g.addColorStop(1, 'rgba(0,0,0,0)');
  x.fillStyle = g; x.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
