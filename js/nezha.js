// 哪吒：Q 版造型（双丫髻、额间朱砂、红肚兜、莲花裙），混天绫、乾坤圈、火尖枪、风火轮。
// 人物面朝局部 +z，左手在 +x。姿势用一组数值描述，切换时平滑过渡。
import * as THREE from 'three';
import { KIND } from './fx.js';

const grad = new THREE.DataTexture(new Uint8Array([60, 130, 200, 255]), 4, 1, THREE.RedFormat);
grad.minFilter = grad.magFilter = THREE.NearestFilter; grad.needsUpdate = true;
export const toon = (color, o = {}) => new THREE.MeshToonMaterial({ color, gradientMap: grad, ...o });

// 姿势：肩（x 前后，z 外展）、肘、枪相对角度、身体前倾
export const POSES = {
  idle:    { ls: [0.15, 0.3], le: -0.5, rs: [-0.3, -0.25], re: -0.6, sp: 0.9, lean: 0, legs: 0 },
  fly:     { ls: [-0.2, 2.3], le: -0.4, rs: [-0.9, -0.35], re: -0.3, sp: 1.7, lean: 0.3, legs: 0.15 },
  point:   { ls: [0.3, 0.55], le: -1.5, rs: [-1.45, -0.12], re: -0.1, sp: 3.1, lean: 0.12, legs: 0.05 },
  spin:    { ls: [-0.4, 0.9], le: -0.6, rs: [-2.9, -0.3], re: 0, sp: 0, lean: 0.05, legs: 0.1 },
  windup:  { ls: [0.5, 1.9], le: -1.2, rs: [-0.6, -0.5], re: -0.5, sp: 1.3, lean: -0.15, legs: 0.1 },
  throw:   { ls: [-1.7, 0.25], le: 0, rs: [-0.6, -0.5], re: -0.5, sp: 1.3, lean: 0.35, legs: 0.2 },
  victory: { ls: [0.2, 0.5], le: -1.6, rs: [-0.25, -2.75], re: 0, sp: 0, lean: 0, legs: 0 },
};

class Ribbon {
  constructor(n, width, mat) {
    this.n = n; this.w = width;
    const g = new THREE.BufferGeometry(), idx = [], uv = [];
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array((n + 1) * 6), 3));
    for (let i = 0; i <= n; i++) uv.push(i / n, 0, i / n, 1);
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    for (let i = 0; i < n; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    g.setIndex(idx); this.g = g;
    this.mesh = new THREE.Mesh(g, mat); this.mesh.frustumCulled = false;
  }
  update(fn) {
    const p = this.g.attributes.position.array;
    for (let i = 0; i <= this.n; i++) {
      const [x, y, z, tw, ws = 1] = fn(i / this.n), h = this.w * ws * 0.5, ux = Math.sin(tw) * h, uy = Math.cos(tw) * h;
      p[i * 6] = x - ux; p[i * 6 + 1] = y - uy; p[i * 6 + 2] = z; p[i * 6 + 3] = x + ux; p[i * 6 + 4] = y + uy; p[i * 6 + 5] = z;
    }
    this.g.attributes.position.needsUpdate = true; this.g.computeVertexNormals();
  }
}

export class Nezha {
  constructor(scene, fx) {
    this.scene = scene; this.fx = fx;
    this.root = new THREE.Group(); scene.add(this.root);     // 位置、朝向
    this.body = new THREE.Group(); this.root.add(this.body);  // 前倾、侧倾、浮动
    this.pose = { ...POSES.idle, ls: [...POSES.idle.ls], rs: [...POSES.idle.rs] }; this.target = 'idle';
    this.mouth = 0; this.fire = 0; this.sash = 1; this.spin = 0; this.spinV = 0; this.t = 0; this.blink = 0;
    this.vel = new THREE.Vector3(); this.ring = null; this.flight = null;
    this.build();
  }
  build() {
    const C = { skin: 0xffd6bc, red: 0xd8261c, deep: 0x7a0f0c, gold: 0xf2c14e, hair: 0x17121e, pink: 0xff8fb3, green: 0x3f9a55, white: 0xfdf6ea };
    const M = Object.fromEntries(Object.entries(C).map(([k, v]) => [k, toon(v)]));
    M.goldE = toon(C.gold, { emissive: 0xc08010, emissiveIntensity: 0.5 });
    const b = this.body;
    const add = (p, geo, mat, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); p.add(m); return m; };
    this.add = add;
    // 腿
    this.legs = [];
    for (const s of [-1, 1]) {
      const leg = new THREE.Group(); leg.position.set(s * 0.12, 0.62, 0); b.add(leg);
      add(leg, new THREE.CapsuleGeometry(0.1, 0.32, 6, 12), M.white, 0, -0.27, 0);
      add(leg, new THREE.TorusGeometry(0.1, 0.028, 8, 20), M.gold, 0, -0.44, 0).rotation.x = Math.PI / 2;
      add(leg, new THREE.SphereGeometry(0.12, 14, 10), M.red, 0, -0.58, 0.05).scale.set(0.9, 0.6, 1.5);
      this.legs.push(leg);
    }
    // 莲花裙：粉瓣 + 绿叶两层
    for (let L = 0; L < 2; L++) for (let i = 0; i < 11; i++) {
      const a = (i / 11) * Math.PI * 2 + L * 0.28, p = new THREE.Group();
      p.position.set(Math.sin(a) * 0.2, 0.74 - L * 0.06, Math.cos(a) * 0.2); p.rotation.y = a; b.add(p);
      const petal = add(p, new THREE.SphereGeometry(0.1, 12, 10), L ? M.green : M.pink, 0, -0.12, 0.05);
      petal.scale.set(1.1, 2.2 - L * 0.3, 0.35); petal.rotation.x = 0.5 + L * 0.15;
    }
    add(b, new THREE.TorusGeometry(0.235, 0.04, 8, 28), M.gold, 0, 0.78, 0).rotation.x = Math.PI / 2;
    // 身体、红肚兜、金边、莲纹
    add(b, new THREE.CylinderGeometry(0.2, 0.24, 0.5, 22), M.skin, 0, 1.02, 0);
    add(b, new THREE.CylinderGeometry(0.205, 0.245, 0.46, 22, 1, true, -Math.PI * 0.42, Math.PI * 0.84), toon(C.red, { side: THREE.DoubleSide }), 0, 1.01, 0);
    add(b, new THREE.TorusGeometry(0.245, 0.018, 6, 30, Math.PI * 0.84), M.gold, 0, 0.785, 0).rotation.set(Math.PI / 2, 0, Math.PI * 0.08);
    const emb = add(b, new THREE.CircleGeometry(0.075, 6), M.gold, 0, 1.03, 0.235); emb.rotation.x = -0.08;
    add(b, new THREE.TorusGeometry(0.17, 0.03, 8, 26), M.goldE, 0, 1.28, 0.01).rotation.x = Math.PI / 2 - 0.15; // 项圈
    // 头
    const h = this.head = new THREE.Group(); h.position.set(0, 1.66, 0); b.add(h);
    add(h, new THREE.SphereGeometry(0.4, 36, 28), M.skin).scale.set(1, 0.95, 0.95);
    add(h, new THREE.SphereGeometry(0.405, 32, 24, 0, Math.PI * 2, 0, Math.PI * 0.5), M.hair, 0, 0.02, -0.04).scale.set(1.02, 1, 0.97);
    add(h, new THREE.SphereGeometry(0.4, 24, 16), M.hair, 0, -0.02, -0.08).scale.set(1.02, 0.95, 0.9);
    for (let i = -3; i <= 3; i++) { // 刘海
      const f = add(h, new THREE.SphereGeometry(0.08, 10, 8), M.hair, i * 0.075, 0.24 - Math.abs(i) * 0.02, 0.3 - Math.abs(i) * 0.03);
      f.scale.set(1, 1.5, 0.6); f.rotation.z = -i * 0.15;
    }
    this.eyes = [];
    for (const s of [-1, 1]) {
      add(h, new THREE.SphereGeometry(0.17, 20, 16), M.hair, s * 0.27, 0.38, -0.02);   // 发髻
      add(h, new THREE.TorusGeometry(0.12, 0.032, 8, 22), M.red, s * 0.26, 0.28, -0.02).rotation.set(Math.PI / 2, 0, s * 0.6);
      const eye = new THREE.Group(); eye.position.set(s * 0.14, 0.0, 0.355); h.add(eye); this.eyes.push(eye);
      add(eye, new THREE.SphereGeometry(0.085, 18, 14), M.white).scale.set(0.9, 1.15, 0.45);
      add(eye, new THREE.SphereGeometry(0.06, 16, 12), toon(0x2a1408), 0, -0.005, 0.02).scale.set(0.9, 1.1, 0.5);
      add(eye, new THREE.SphereGeometry(0.02, 8, 6), toon(0xffffff, { emissive: 0xffffff, emissiveIntensity: 0.6 }), s * 0.015 + 0.012, 0.03, 0.05);
      const br = add(h, new THREE.CapsuleGeometry(0.014, 0.09, 4, 8), M.hair, s * 0.15, 0.13, 0.365); br.rotation.z = Math.PI / 2 + s * 0.35;
      const bl = add(h, new THREE.CircleGeometry(0.055, 16), toon(0xff7f8a, { transparent: true, opacity: 0.55 }), s * 0.25, -0.12, 0.31); bl.rotation.y = s * 0.6;
    }
    const mark = add(h, new THREE.ConeGeometry(0.028, 0.12, 10), toon(C.red, { emissive: 0xff2000, emissiveIntensity: 0.6 }), 0, 0.21, 0.37); mark.rotation.x = 0.35;
    this.mouthM = add(h, new THREE.SphereGeometry(0.045, 14, 10), toon(0x7a1018), 0, -0.17, 0.355); this.mouthM.scale.set(1, 0.25, 0.4);
    // 手臂（肩、肘、手）
    const arm = (s) => {
      const sh = new THREE.Group(); sh.position.set(s * 0.26, 1.22, 0); b.add(sh);
      add(sh, new THREE.SphereGeometry(0.085, 12, 10), M.red);
      add(sh, new THREE.CapsuleGeometry(0.068, 0.18, 6, 10), M.skin, 0, -0.15, 0);
      const el = new THREE.Group(); el.position.y = -0.29; sh.add(el);
      add(el, new THREE.CapsuleGeometry(0.062, 0.16, 6, 10), M.skin, 0, -0.12, 0);
      add(el, new THREE.TorusGeometry(0.07, 0.02, 8, 16), M.gold, 0, -0.17, 0).rotation.x = Math.PI / 2;
      const hand = new THREE.Group(); hand.position.y = -0.28; el.add(hand);
      add(hand, new THREE.SphereGeometry(0.078, 12, 10), M.skin);
      return { sh, el, hand };
    };
    this.L = arm(1); this.R = arm(-1);
    // 乾坤圈
    this.ringG = new THREE.Group(); this.L.hand.add(this.ringG);
    add(this.ringG, new THREE.TorusGeometry(0.3, 0.048, 14, 48), M.goldE);
    for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; add(this.ringG, new THREE.SphereGeometry(0.03, 8, 6), toon(0xfff2b0, { emissive: 0xffd060 }), Math.cos(a) * 0.3, Math.sin(a) * 0.3, 0.04); }
    this.ringLight = new THREE.PointLight(0xffc860, 0, 8, 1.5); this.ringG.add(this.ringLight);
    // 火尖枪：握把 → 旋转器 → 枪身
    this.spinner = new THREE.Group(); this.R.hand.add(this.spinner);
    const sp = this.spear = new THREE.Group(); this.spinner.add(sp);
    add(sp, new THREE.CylinderGeometry(0.026, 0.026, 2.6, 8), M.deep, 0, 0.3, 0);
    add(sp, new THREE.ConeGeometry(0.075, 0.46, 8), toon(0xe6ecf5, { emissive: 0x6688aa, emissiveIntensity: 0.4 }), 0, 1.83, 0);
    add(sp, new THREE.TorusGeometry(0.065, 0.022, 6, 14), M.gold, 0, 1.58, 0).rotation.x = Math.PI / 2;
    for (let i = 0; i < 5; i++) { // 红缨
      const t = add(sp, new THREE.ConeGeometry(0.05, 0.3, 6), toon(C.red, { emissive: 0xff3300, emissiveIntensity: 0.6 }), Math.cos(i * 1.3) * 0.05, 1.42, Math.sin(i * 1.3) * 0.05);
      t.rotation.set(Math.PI + Math.cos(i * 1.3) * 0.3, 0, Math.sin(i * 1.3) * 0.3);
    }
    this.tip = new THREE.Object3D(); this.tip.position.y = 2.05; sp.add(this.tip);
    // 风火轮
    this.wheels = [];
    for (const s of [-1, 1]) {
      const w = new THREE.Group(); w.position.set(s * 0.13, -0.25, 0.02); w.rotation.y = Math.PI / 2; b.add(w);
      const spin = new THREE.Group(); w.add(spin);
      add(spin, new THREE.TorusGeometry(0.27, 0.05, 10, 36), M.goldE);
      add(spin, new THREE.TorusGeometry(0.16, 0.032, 8, 26), toon(C.red, { emissive: 0xff2200, emissiveIntensity: 0.9 }));
      for (let k = 0; k < 6; k++) add(spin, new THREE.BoxGeometry(0.022, 0.52, 0.022), M.gold).rotation.z = (k / 6) * Math.PI;
      for (let k = 0; k < 8; k++) { const a = k / 8 * Math.PI * 2; const f = add(spin, new THREE.ConeGeometry(0.05, 0.16, 6), toon(0xff6a20, { emissive: 0xff4400, emissiveIntensity: 1 }), Math.cos(a) * 0.33, Math.sin(a) * 0.33, 0); f.rotation.z = a - Math.PI / 2; }
      const lt = new THREE.PointLight(0xff6a20, 0, 6, 1.4); w.add(lt);
      this.wheels.push({ w, spin, lt });
    }
    // 混天绫与发带
    const sashMat = new THREE.MeshToonMaterial({ color: 0xe8281c, gradientMap: grad, side: THREE.DoubleSide, emissive: 0x7a0800, emissiveIntensity: 0.5 });
    this.sArc = new Ribbon(40, 0.17, sashMat); this.sL = new Ribbon(70, 0.22, sashMat); this.sR = new Ribbon(70, 0.22, sashMat);
    this.bandL = new Ribbon(14, 0.05, sashMat); this.bandR = new Ribbon(14, 0.05, sashMat);
    [this.sArc, this.sL, this.sR, this.bandL, this.bandR].forEach(r => b.add(r.mesh));
  }

  setPose(name) { this.target = name; }
  get tipWorld() { return this.tip.getWorldPosition(new THREE.Vector3()); }
  get handWorld() { return this.L.hand.getWorldPosition(new THREE.Vector3()); }
  get chest() { return this.body.localToWorld(new THREE.Vector3(0, 1.1, 0)); }

  // 掷乾坤圈：去程追向 target()，命中时回调 onHit，回程飞回左手
  throwRing(target, onHit, dur = 2.2) {
    if (this.flight) return;
    const start = this.handWorld; this.scene.attach(this.ringG);
    this.flight = { t: 0, dur, start, target, onHit, hit: false };
  }

  update(dt) {
    this.t += dt; const t = this.t, P = POSES[this.target], k = 1 - Math.exp(-dt * 7), q = this.pose;
    for (const key of ['le', 're', 'sp', 'lean', 'legs']) q[key] += (P[key] - q[key]) * k;
    for (let i = 0; i < 2; i++) { q.ls[i] += (P.ls[i] - q.ls[i]) * k; q.rs[i] += (P.rs[i] - q.rs[i]) * k; }
    const sway = Math.sin(t * 2) * 0.05;
    this.L.sh.rotation.set(q.ls[0] + sway, 0, q.ls[1]); this.L.el.rotation.x = q.le;
    this.R.sh.rotation.set(q.rs[0] - sway * 0.5, 0, q.rs[1]); this.R.el.rotation.x = q.re;
    this.spear.rotation.x = q.sp;
    this.legs.forEach((l, i) => l.rotation.x = q.legs * (i ? 1 : -0.6));
    this.body.rotation.x = q.lean;
    // 舞枪
    this.spinV += ((this.spin ? 26 : 0) - this.spinV) * (1 - Math.exp(-dt * 4));
    this.spinner.rotation.z += this.spinV * dt;
    if (!this.spin && this.spinV < 2) this.spinner.rotation.z *= 1 - Math.min(1, dt * 6);
    if (this.spinV > 3) { const p = this.tipWorld; for (let i = 0; i < 5; i++) this.fx.emit(p, new THREE.Vector3().randomDirection().multiplyScalar(0.6), 0.5, KIND.FIRE, 0.7); }
    // 表情
    this.head.rotation.x = -0.08 + Math.sin(t * 1.7) * 0.04;
    this.blink -= dt; if (this.blink < -3 - Math.random() * 3) this.blink = 0.12;
    this.eyes.forEach(e => e.scale.y = this.blink > 0 ? 0.15 : 1);
    this.mouthM.scale.y = 0.25 + this.mouth * 1.1; this.mouthM.scale.x = 1 + this.mouth * 0.3;
    // 风火轮
    this.wheels.forEach((wh, j) => {
      wh.spin.rotation.z -= dt * (4 + this.fire * 14);
      wh.lt.intensity = this.fire * (3 + Math.sin(t * 31 + j) + Math.random());
      const n = Math.round(this.fire * 6);
      for (let i = 0; i < n; i++) {
        const a = Math.random() * Math.PI * 2, p = new THREE.Vector3(0, Math.sin(a) * 0.3, Math.cos(a) * 0.3);
        wh.w.localToWorld(p);
        const v = new THREE.Vector3((Math.random() - .5) * .8, Math.random() * .5, (Math.random() - .5) * .8).addScaledVector(this.vel, -0.35);
        this.fx.emit(p, v, 0.35 + Math.random() * 0.4, KIND.FIRE, 0.6 + Math.random() * 0.4);
      }
    });
    // 乾坤圈
    if (this.flight) {
      const f = this.flight; f.t += dt; const u = Math.min(f.t / f.dur, 1), go = u < 0.5;
      const tgt = f.target(), hand = this.handWorld;
      const a = go ? f.start : tgt, bb = go ? tgt : hand, s = go ? u * 2 : u * 2 - 1, e = go ? 1 - (1 - s) ** 2 : s * s;
      const mid = a.clone().lerp(bb, 0.5).add(new THREE.Vector3(0, 2 * Math.sin(s * Math.PI) * (go ? 1 : 0.5), 0));
      const p = a.clone().multiplyScalar((1 - e) ** 2).addScaledVector(mid, 2 * (1 - e) * e).addScaledVector(bb, e * e);
      this.ringG.position.copy(p); this.ringG.rotation.set(Math.PI / 2 - 0.4, 0, t * 30);
      const big = Math.sin(u * Math.PI); this.ringG.scale.setScalar(1 + big * 2.2); this.ringLight.intensity = 30 * big;
      for (let i = 0; i < 8; i++) this.fx.emit(p.clone().add(new THREE.Vector3().randomDirection().multiplyScalar(0.3 + big * 0.6)), new THREE.Vector3(), 0.6, KIND.GOLD, 1.1);
      if (!go && !f.hit) { f.hit = true; f.onHit && f.onHit(tgt.clone()); }
      if (u >= 1) { this.L.hand.add(this.ringG); this.ringG.position.set(0, 0, 0); this.ringG.scale.setScalar(1); this.ringLight.intensity = 0; this.flight = null; }
    } else {
      this.ringG.rotation.set(0.3 + Math.sin(t * 3) * 0.15, 0.5 + Math.sin(t * 2) * 0.3, 0);
    }
    // 混天绫：背后一道绫圈 + 两条长尾，长度随 sash 展开
    const W = (s, f, ph) => Math.sin(t * f - s * ph), L = this.sash, sp = 1 + this.vel.length() * 0.08;
    this.sArc.update(s => { const a = -0.15 + s * (Math.PI + 0.3); return [Math.cos(a) * 0.62, 1.4 + Math.sin(a) * 0.55 + W(s, 4, 6) * 0.03, -0.3 + W(s, 3, 4) * 0.06, Math.PI - a, 0.3 + 0.7 * L]; });
    for (const [rb, sd] of [[this.sL, 1], [this.sR, -1]]) rb.update(s => {
      const ss = s * L;
      return [sd * (0.62 + ss * 0.7) + W(s, 5 * sp, 7) * 0.4 * ss, 1.32 - ss * 0.8 + W(s, (6 + sd) * sp, 9) * 0.35 * ss, -0.28 - ss * 3.6 * sp, W(s, 4, 5) * 0.9 * ss + sd * 0.3, 1 - s * 0.4];
    });
    for (const [rb, sd] of [[this.bandL, 1], [this.bandR, -1]]) rb.update(s => [sd * (0.27 + s * 0.15), 1.94 - s * 0.35 + W(s, 7, 6) * 0.05 * s, -0.05 - s * 0.45 + W(s, 6, 5) * 0.05, 0.3 * sd, 1]);
  }
}
