// 向导：故宫的行什、颐和园的铜牛、卢沟桥的小石狮、天坛的回音、天安门华表上的犼、长城的城砖。
// 共同接口：root（放进场景）、mouth（0~1，口型）、update(dt)、face(目标点)；各自还有几个动作参数。
import * as THREE from 'three';
import { toon, V3, canvasTex, marble, ashlarSet, rep } from './arch.js';

function add(parent, geo, mat, x = 0, y = 0, z = 0) { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; parent.add(m); return m; }
const S = (r, w = 32, h = 24) => new THREE.SphereGeometry(r, w, h);

export class Guide {
  constructor() {
    this.root = new THREE.Group(); this.body = new THREE.Group(); this.root.add(this.body);
    this.mouth = 0; this.t = Math.random() * 10; this.blinkT = 2; this.eyes = []; this.yaw = 0; this.target = null; this.bob = 1;
  }
  makeEyes(head, y, z, sep, r, white = 0xffffff) {
    for (const s of [-1, 1]) {
      const e = new THREE.Group(); e.position.set(s * sep, y, z); head.add(e);
      add(e, S(r), toon(white, { roughness: 0.25, metalness: 0 })).scale.set(1, 1.1, 0.6);
      add(e, S(r * 0.62), toon(0x1c1208, { roughness: 0.15, metalness: 0 }), 0, -r * 0.05, r * 0.4).scale.set(1, 1.1, 0.5);
      add(e, S(r * 0.2, 8, 6), toon(0xffffff, { emissive: 0xffffff, emissiveIntensity: 0.7 }), s * r * 0.15 + r * 0.12, r * 0.22, r * 0.66);
      this.eyes.push(e);
    }
  }
  face(p) { this.target = p; }
  update(dt) {
    this.t += dt; this.blinkT -= dt;
    const bl = this.blinkT < 0.12 ? 0.1 : 1; if (this.blinkT < 0) this.blinkT = 2 + Math.random() * 3;
    for (const e of this.eyes) e.scale.y = bl;
    if (this.target) {
      const w = this.root.getWorldPosition(new THREE.Vector3()), d = this.target.clone().sub(w);
      const yaw = Math.atan2(d.x, d.z);
      let dy = yaw - this.root.rotation.y; dy = Math.atan2(Math.sin(dy), Math.cos(dy));
      this.root.rotation.y += dy * Math.min(1, dt * 4);
    }
  }
}

// ---------- 行什：猴脸、带翅、手握金刚宝杵的琉璃小神兽 ----------
export class Xingshi extends Guide {
  constructor() {
    super();
    const gold = toon(0xe3a529, { roughness: 0.3, metalness: 0.05 }), dark = toon(0xa86a12, { roughness: 0.35 }), face = toon(0xf3d9a0, { roughness: 0.4 }), C = this.C = { gold, dark };
    const b = this.body;
    const torso = add(b, S(0.32), gold, 0, 0.55, 0); torso.scale.set(1, 1.15, 0.9);
    add(b, S(0.2), face, 0, 0.5, 0.17).scale.set(1, 1.2, 0.5); // 肚皮
    // 头
    const h = this.head = new THREE.Group(); h.position.set(0, 1.02, 0.02); b.add(h);
    add(h, S(0.3), gold).scale.set(1.05, 1, 1);
    add(h, S(0.21), face, 0, -0.03, 0.17).scale.set(1.15, 1, 0.7);       // 猴脸
    add(h, S(0.12), face, 0, -0.1, 0.27).scale.set(1.2, 0.75, 0.8);      // 口鼻
    for (const s of [-1, 1]) { const e = add(h, S(0.1), gold, s * 0.31, 0.02, 0); e.scale.set(0.5, 1, 1); add(h, S(0.06), face, s * 0.33, 0.02, 0.02).scale.set(0.4, 0.8, 0.8); }
    add(h, new THREE.ConeGeometry(0.08, 0.22, 8), dark, 0, 0.32, -0.02); // 头顶一撮
    this.makeEyes(h, 0.04, 0.27, 0.095, 0.065);
    for (const s of [-1, 1]) { const br = add(h, new THREE.BoxGeometry(0.11, 0.025, 0.03), dark, s * 0.1, 0.13, 0.29); br.rotation.z = s * 0.25; }
    this.mouthM = add(h, S(0.05, 12, 8), toon(0x6a1a10), 0, -0.15, 0.33); this.mouthM.scale.set(1.2, 0.2, 0.5);
    // 翅膀：两片弯曲的羽翼
    this.wings = [];
    for (const s of [-1, 1]) {
      const w = new THREE.Group(); w.position.set(s * 0.12, 0.78, -0.22); b.add(w);
      const sh = new THREE.Shape(); sh.moveTo(0, 0); sh.quadraticCurveTo(0.35, 0.45, 0.7, 0.35); sh.lineTo(0.55, 0.22); sh.lineTo(0.62, 0.12); sh.lineTo(0.45, 0.05); sh.lineTo(0.5, -0.06); sh.quadraticCurveTo(0.2, -0.05, 0, 0);
      const m = add(w, new THREE.ExtrudeGeometry(sh, { depth: 0.04, bevelEnabled: false }), toon(0x46a15a)); m.scale.x = s; m.rotation.y = s * 0.5;
      this.wings.push(w);
    }
    // 手臂与金刚宝杵
    this.arms = [];
    for (const s of [-1, 1]) {
      const sh = new THREE.Group(); sh.position.set(s * 0.3, 0.75, 0.02); b.add(sh);
      add(sh, new THREE.CapsuleGeometry(0.075, 0.28, 4, 8), gold, 0, -0.18, 0);
      add(sh, S(0.08), face, 0, -0.38, 0);
      this.arms.push(sh);
    }
    const v = this.vajra = new THREE.Group(); v.position.set(0, -0.4, 0.06); this.arms[1].add(v);
    const vm = toon(0xf4d060, { emissive: 0xa06000, emissiveIntensity: 0.4 }); this.vajraM = vm;
    add(v, new THREE.CylinderGeometry(0.025, 0.025, 0.5, 8), vm);
    for (const e of [-1, 1]) { add(v, S(0.05), vm, 0, e * 0.25, 0); for (let k = 0; k < 4; k++) { const p = add(v, new THREE.ConeGeometry(0.02, 0.16, 6), vm, Math.sin(k * 1.57) * 0.04, e * 0.33, Math.cos(k * 1.57) * 0.04); if (e < 0) p.rotation.x = Math.PI; } }
    v.rotation.x = 1.2;
    // 腿与尾巴
    for (const s of [-1, 1]) { const l = add(b, new THREE.CapsuleGeometry(0.09, 0.18, 4, 8), gold, s * 0.15, 0.17, 0.05); add(b, S(0.09), face, s * 0.15, 0.04, 0.12).scale.set(1, 0.6, 1.4); }
    const tail = add(b, new THREE.TorusGeometry(0.16, 0.035, 6, 16, Math.PI * 1.5), gold, 0, 0.35, -0.32); tail.rotation.y = Math.PI / 2;
    this.wave = 0; this.flap = 0; this.raise = 0; this.glow = 0;
  }
  update(dt) {
    super.update(dt); const t = this.t;
    this.body.position.y = Math.abs(Math.sin(t * 3)) * 0.03 * this.bob;
    this.mouthM.scale.y = 0.2 + this.mouth * 1.2; this.head.rotation.x = -this.mouth * 0.08;
    this.head.rotation.z = Math.sin(t * 1.3) * 0.06;
    const fl = this.flap > 0 ? Math.sin(t * 22) * 0.6 * this.flap : Math.sin(t * 2) * 0.08;
    this.wings.forEach((w, i) => { w.rotation.y = (i ? -1 : 1) * (0.1 + fl); w.rotation.z = (i ? -1 : 1) * 0.15; });
    const [L, R] = this.arms;
    L.rotation.z = -0.3 - this.wave * (2.4 + Math.sin(t * 9) * 0.35); L.rotation.x = -this.wave * 0.2;
    R.rotation.z = 0.35 + this.raise * 2.3; R.rotation.x = -0.6 * (1 - this.raise);
    this.vajraM.emissiveIntensity = 0.4 + this.glow * 2.5;
  }
}

// ---------- 铜牛：卧着、扭头望湖 ----------
export class Ox extends Guide {
  constructor() {
    super();
    const br = toon(0xa07a45, { metalness: 0.75, roughness: 0.38 }), dk = toon(0x5e4424, { metalness: 0.6, roughness: 0.5 }), lt = toon(0xc9a060, { metalness: 0.8, roughness: 0.3 }), b = this.body;
    const torso = add(b, S(1, 28, 18), br, 0, 0.85, 0); torso.scale.set(0.85, 0.8, 1.55);
    add(b, S(0.7), br, 0, 0.95, 0.75).scale.set(1.1, 0.95, 1);        // 前胸
    // 背上的《金牛铭》：一块刻字的区域
    const ins = canvasTex('ming', 256, 256, (g, w, h) => {
      g.fillStyle = '#9a7440'; g.fillRect(0, 0, w, h); g.strokeStyle = '#4a3418'; g.lineWidth = 3; g.strokeRect(20, 20, w - 40, h - 40);
      g.fillStyle = '#4a3418'; g.font = 'bold 30px serif'; g.textAlign = 'center'; g.fillText('金牛銘', w / 2, 58);
      for (let c = 0; c < 8; c++) for (let r = 0; r < 10; r++) { const x = 40 + c * 25, y = 80 + r * 15; g.fillRect(x, y, 14, 2); g.fillRect(x + 6, y - 5, 2, 12); g.fillRect(x + 2, y + 4, 10, 2); }
    }, false);
    const plate = add(b, new THREE.SphereGeometry(1.004, 24, 16, Math.PI * 0.82, Math.PI * 0.36, 0.35, 0.55), toon(0xffffff, { map: ins, metalness: 0.7, roughness: 0.45 }), 0, 0.85, 0); plate.scale.set(0.85, 0.8, 1.55);
    // 卧姿的腿
    // 卧姿：前腿向前折在胸下，后腿收在身侧
    for (const [x, z, fwd] of [[0.38, 1.1, 1], [-0.38, 1.1, 1], [0.72, -0.7, 0], [-0.72, -0.7, 0]]) {
      const l = add(b, new THREE.CapsuleGeometry(0.19, fwd ? 0.7 : 0.9, 4, 10), br, x, 0.2, z); l.rotation.x = Math.PI / 2; if (!fwd) l.rotation.y = x > 0 ? 0.25 : -0.25;
      add(b, S(0.17), dk, x * (fwd ? 1 : 1.1), 0.14, z + (fwd ? 0.55 : 0.6)).scale.set(1, 0.6, 1.2);
    }
    const tail = add(b, new THREE.CapsuleGeometry(0.06, 0.8, 4, 8), br, 0.35, 0.5, -1.55); tail.rotation.z = 0.9; tail.rotation.x = 0.3;
    // 头：扭向一侧
    const h = this.head = new THREE.Group(); h.position.set(0, 1.5, 1.35); b.add(h);
    add(h, S(0.5), br).scale.set(0.9, 0.95, 1.05);
    add(h, S(0.36), lt, 0, -0.18, 0.4).scale.set(1.15, 0.85, 0.9);      // 鼻吻
    for (const s of [-1, 1]) {
      add(h, S(0.06, 8, 6), dk, s * 0.14, -0.13, 0.72);                  // 鼻孔
      const horn = add(h, new THREE.TorusGeometry(0.28, 0.07, 8, 16, Math.PI * 0.6), lt, s * 0.32, 0.38, -0.05); horn.rotation.set(0, Math.PI / 2, s > 0 ? 0.1 : Math.PI - 0.1); horn.rotation.order = 'YXZ';
      const ear = add(h, S(0.15), br, s * 0.52, 0.12, -0.05); ear.scale.set(1.4, 0.5, 0.8); ear.rotation.z = s * 0.4;
    }
    this.makeEyes(h, 0.15, 0.35, 0.22, 0.1, 0xf6efe0);
    this.jaw = new THREE.Group(); this.jaw.position.set(0, -0.32, 0.25); h.add(this.jaw);
    add(this.jaw, S(0.28), lt, 0, -0.02, 0.2).scale.set(1, 0.4, 0.95);
    this.turn = 0.4; this.nod = 0;
  }
  update(dt) {
    super.update(dt); const t = this.t;
    this.jaw.rotation.x = this.mouth * 0.35;
    this.head.rotation.y = this.turn + Math.sin(t * 0.7) * 0.05; this.head.rotation.x = Math.sin(t * 0.9) * 0.04 + this.nod;
    this.body.scale.y = 1 + Math.sin(t * 1.4) * 0.008; // 呼吸
  }
}

// ---------- 小石狮：趴在大狮子身上的小狮子 ----------
export class Lion extends Guide {
  constructor(scale = 1) {
    super();
    const st = toon(0xf1e7d2, { roughness: 0.92 }), dk = toon(0xcdbf9f, { roughness: 0.95 }), b = this.body;
    const torso = add(b, S(0.3), st, 0, 0.3, -0.05); torso.scale.set(0.95, 0.85, 1.2);
    const h = this.head = new THREE.Group(); h.position.set(0, 0.62, 0.18); b.add(h);
    add(h, S(0.3), st);
    // 鬃毛：一圈小卷
    for (let i = 0; i < 14; i++) { const a = i / 14 * Math.PI * 2; add(h, S(0.1, 10, 8), dk, Math.cos(a) * 0.3, Math.sin(a) * 0.3, -0.06); }
    for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; add(h, S(0.08, 10, 8), dk, Math.cos(a) * 0.16, 0.24, Math.sin(a) * 0.12 - 0.05); }
    add(h, S(0.15), st, 0, -0.08, 0.22).scale.set(1.25, 0.85, 0.8);   // 口鼻
    add(h, S(0.05, 10, 8), toon(0x8a7d6a), 0, -0.02, 0.35);
    this.makeEyes(h, 0.06, 0.22, 0.11, 0.075);
    this.mouthM = add(h, S(0.05, 12, 8), toon(0x7a4a3a), 0, -0.16, 0.3); this.mouthM.scale.set(1.3, 0.2, 0.5);
    for (const s of [-1, 1]) {
      add(b, S(0.1), st, s * 0.15, 0.08, 0.22).scale.set(1, 0.7, 1.3);    // 前爪
      add(b, S(0.11), st, s * 0.2, 0.1, -0.3).scale.set(1, 0.7, 1.2);     // 后腿
    }
    const tail = add(b, new THREE.TorusGeometry(0.1, 0.04, 6, 12, Math.PI * 1.4), dk, 0, 0.42, -0.4); tail.rotation.y = Math.PI / 2;
    // 绣球
    this.ball = add(b, S(0.13), toon(0xd0c9bb), 0.22, 0.13, 0.36);
    for (let i = 0; i < 3; i++) { const r = add(this.ball, new THREE.TorusGeometry(0.13, 0.012, 4, 16), dk); r.rotation.set(i, i * 1.2, 0); }
    this.root.scale.setScalar(scale); this.peek = 1; this.hop = 0;
  }
  update(dt) {
    super.update(dt); const t = this.t;
    this.mouthM.scale.y = 0.2 + this.mouth * 1.3;
    this.head.rotation.z = Math.sin(t * 1.7) * 0.1; this.head.rotation.x = -this.mouth * 0.1;
    this.body.position.y = (this.peek - 1) * 0.6 + Math.abs(Math.sin(t * 6)) * 0.12 * this.hop;
    this.ball.rotation.y += dt * this.hop * 4;
  }
}

// ---------- 回音：住在回音壁里的光精灵 ----------
export class Echo extends Guide {
  constructor() {
    super();
    const b = this.body;
    this.core = add(b, S(0.32, 28, 20), new THREE.MeshStandardMaterial({ color: 0xbfe8ff, emissive: 0x5ab8ff, emissiveIntensity: 1.1, roughness: 0.2 }), 0, 0, 0);
    this.core.castShadow = false;
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(), color: 0x8fd4ff, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
    halo.scale.setScalar(1.6); b.add(halo); this.halo = halo;
    this.head = b;
    this.makeEyes(b, 0.06, 0.25, 0.1, 0.06, 0xffffff);
    this.mouthM = add(b, S(0.045, 12, 8), toon(0x2a3a6a), 0, -0.1, 0.29); this.mouthM.scale.set(1.2, 0.2, 0.5);
    // 两缕光尾
    this.tails = [];
    for (const s of [-1, 1]) { const tl = add(b, new THREE.ConeGeometry(0.12, 0.6, 10), new THREE.MeshBasicMaterial({ color: 0x9fdcff, transparent: true, opacity: 0.55 }), s * 0.18, -0.35, -0.12); tl.rotation.x = Math.PI + 0.4; tl.rotation.z = s * 0.4; tl.castShadow = false; this.tails.push(tl); }
    // 声波圈：说话时一圈圈散开
    this.rings = []; const rm = () => new THREE.MeshBasicMaterial({ color: 0x9fdcff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
    for (let i = 0; i < 6; i++) { const r = new THREE.Mesh(new THREE.TorusGeometry(1, 0.03, 6, 48), rm()); r.userData.age = 9; this.root.add(r); this.rings.push(r); }
    this.ringT = 0; this.light = new THREE.PointLight(0x8fd4ff, 6, 8, 1.5); b.add(this.light); this.bright = 1;
  }
  pulse(size = 1) { const r = this.rings.find(r => r.userData.age > 1.2) || this.rings[0]; r.userData.age = 0; r.userData.size = size; }
  update(dt) {
    super.update(dt); const t = this.t;
    this.body.position.y = Math.sin(t * 1.8) * 0.12 * this.bob;
    this.mouthM.scale.y = 0.2 + this.mouth * 1.4;
    this.core.material.emissiveIntensity = (0.9 + this.mouth * 0.8) * this.bright; this.halo.material.opacity = 0.7 * this.bright; this.light.intensity = 6 * this.bright;
    this.tails.forEach((tl, i) => { tl.rotation.z = (i ? 1 : -1) * (0.4 + Math.sin(t * 4 + i) * 0.15); });
    this.ringT -= dt; if (this.mouth > 0.35 && this.ringT < 0) { this.pulse(); this.ringT = 0.35; }
    for (const r of this.rings) { const a = r.userData.age += dt, s = (r.userData.size || 1); r.scale.setScalar(0.4 + a * 2.2 * s); r.material.opacity = Math.max(0, 0.6 * (1 - a / 1.2)); r.position.y = this.body.position.y; if (Guide.cam) r.quaternion.copy(Guide.cam.quaternion).premultiply(this.root.getWorldQuaternion(new THREE.Quaternion()).invert()); }
  }
}

// ---------- 犼：蹲在华表承露盘上的汉白玉神兽，昂首、卷鬃、独角 ----------
export class Hou extends Guide {
  constructor() {
    super();
    const st = marble({ color: 0xf6f1e6 }), dk = marble({ color: 0xd8cfbd }), b = this.body;
    // 蹲坐：后腿收起、前腿撑直，胸口挺起
    const torso = add(b, S(0.36), st, 0, 0.42, -0.08); torso.scale.set(0.85, 1.05, 1.15); torso.rotation.x = -0.45;
    for (const s of [-1, 1]) {
      add(b, S(0.2), st, s * 0.22, 0.2, -0.2).scale.set(0.8, 1, 1.3);                                   // 后腿
      const fl = add(b, new THREE.CapsuleGeometry(0.075, 0.36, 4, 10), st, s * 0.15, 0.24, 0.2); fl.rotation.x = 0.12; // 前腿
      add(b, S(0.09), dk, s * 0.15, 0.04, 0.26).scale.set(1, 0.6, 1.3);                                // 爪
    }
    // 脖子与头：高高昂起，望向远方
    const nk = add(b, new THREE.CapsuleGeometry(0.15, 0.3, 4, 12), st, 0, 0.78, 0.1); nk.rotation.x = 0.35;
    const h = this.head = new THREE.Group(); h.position.set(0, 1.08, 0.2); b.add(h);
    add(h, S(0.24), st).scale.set(1, 0.95, 1.05);
    add(h, S(0.15), st, 0, -0.07, 0.2).scale.set(1.05, 0.8, 1.1);                  // 吻部
    add(h, S(0.045, 10, 8), dk, -0.05, -0.02, 0.36); add(h, S(0.045, 10, 8), dk, 0.05, -0.02, 0.36); // 鼻孔
    this.makeEyes(h, 0.07, 0.19, 0.1, 0.06);
    for (const s of [-1, 1]) { const br = add(h, S(0.06, 10, 8), dk, s * 0.1, 0.15, 0.17); br.scale.set(1.5, 0.6, 0.8); }
    const horn = add(h, new THREE.ConeGeometry(0.05, 0.28, 10), dk, 0, 0.3, -0.02); horn.rotation.x = -0.5;       // 独角
    for (const s of [-1, 1]) { const ear = add(h, new THREE.ConeGeometry(0.06, 0.18, 8), st, s * 0.17, 0.17, -0.08); ear.rotation.z = -s * 0.8; }
    // 卷鬃：脑后到颈背一串卷曲的小球
    for (let i = 0; i < 9; i++) { const a = i / 8; for (const s of [-1, 1]) add(b, S(0.07, 10, 8), dk, s * (0.12 + Math.sin(a * 3) * 0.05), 1.05 - a * 0.42, 0.02 - a * 0.22); }
    this.jaw = new THREE.Group(); this.jaw.position.set(0, -0.14, 0.12); h.add(this.jaw);
    add(this.jaw, S(0.1), st, 0, -0.02, 0.1).scale.set(1.1, 0.45, 1.1);
    add(this.jaw, S(0.06, 10, 8), toon(0x7a3a30), 0, 0.03, 0.12).scale.set(1.2, 0.4, 0.8);
    // 尾巴：一团火焰似的卷尾
    for (let i = 0; i < 5; i++) add(b, S(0.09 - i * 0.008, 10, 8), dk, Math.sin(i * 1.2) * 0.08, 0.3 + i * 0.12, -0.45 - Math.cos(i * 0.6) * 0.06);
    this.look = 0; this.lift = 0.2;
  }
  update(dt) {
    super.update(dt); const t = this.t;
    this.jaw.rotation.x = this.mouth * 0.45;
    this.head.rotation.x = -this.lift + Math.sin(t * 0.8) * 0.03 - this.mouth * 0.05; this.head.rotation.y = this.look + Math.sin(t * 0.6) * 0.06;
    this.body.scale.y = 1 + Math.sin(t * 1.5) * 0.01;
  }
}

// ---------- 城砖：一块顶面印着年份的明代大城砖，长出了小手小脚 ----------
export class Brick extends Guide {
  constructor() {
    super();
    const as = rep(ashlarSet('#8e8a80', 256, 256), 1, 1);
    const stamp = canvasTex('brickstamp', 256, 128, (g, w, h) => {
      g.fillStyle = '#8e8a80'; g.fillRect(0, 0, w, h);
      for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(${Math.random() < .5 ? '255,255,255' : '0,0,0'},${Math.random() * 0.12})`; g.fillRect(Math.random() * w, Math.random() * h, 2, 2); }
      g.strokeStyle = '#4e4a44'; g.lineWidth = 4; g.strokeRect(56, 20, 144, 88);
      g.fillStyle = '#4e4a44'; g.font = 'bold 32px "Noto Serif CJK SC",serif'; g.textAlign = 'center'; g.fillText('萬曆十年', w / 2, 58); g.font = 'bold 22px "Noto Serif CJK SC",serif'; g.fillText('延慶衛造', w / 2, 92);
    }, false);
    const side = toon(0xffffff, { ...as, roughness: 0.95 }), front = toon(0xffffff, { map: stamp, roughness: 0.95 });
    const b = this.body, W = 0.8, H = 0.42, D = 0.4;
    const geo = new THREE.BoxGeometry(W, H, D, 4, 2, 2); { const p = geo.attributes.position; for (let i = 0; i < p.count; i++) { const k = 1 + (Math.random() - 0.5) * 0.04; p.setXYZ(i, p.getX(i) * k, p.getY(i) * k, p.getZ(i)); } geo.computeVertexNormals(); }
    this.brick = add(b, geo, [side, side, front, side, side, side], 0, 0.42, 0); // 印字在砖的顶面
    this.brick.receiveShadow = true;
    // 脸在砖的正面上方
    const h = this.head = new THREE.Group(); h.position.set(0, 0.5, D / 2 + 0.01); b.add(h);
    this.makeEyes(h, 0.08, 0.02, 0.13, 0.065);
    for (const s of [-1, 1]) { const br = add(h, new THREE.BoxGeometry(0.1, 0.022, 0.02), toon(0x3a3632), s * 0.13, 0.17, 0.03); br.rotation.z = s * 0.15; }
    this.mouthM = add(h, S(0.05, 12, 8), toon(0x5a2a22), 0, -0.07, 0.02); this.mouthM.scale.set(1.4, 0.2, 0.4);
    for (const s of [-1, 1]) add(h, S(0.05, 10, 8), toon(0xc07a6a, { transparent: true, opacity: 0.5 }), s * 0.25, -0.03, 0.01).scale.set(1, 0.6, 0.3); // 腮红
    // 小手小脚：灰泥色
    const limb = toon(0x6e6a62, { roughness: 0.9 }); this.arms = [];
    for (const s of [-1, 1]) {
      const a = new THREE.Group(); a.position.set(s * (W / 2 + 0.02), 0.45, 0); b.add(a);
      add(a, new THREE.CapsuleGeometry(0.045, 0.16, 4, 8), limb, s * 0.04, -0.1, 0).rotation.z = s * 0.4; add(a, S(0.06), limb, s * 0.09, -0.2, 0);
      this.arms.push(a);
      add(b, new THREE.CapsuleGeometry(0.05, 0.12, 4, 8), limb, s * 0.18, 0.12, 0);
      add(b, S(0.075), limb, s * 0.18, 0.04, 0.04).scale.set(1, 0.6, 1.4);
    }
    this.hop = 0; this.wave = 0; this.proud = 0;
  }
  update(dt) {
    super.update(dt); const t = this.t;
    this.mouthM.scale.y = 0.2 + this.mouth * 1.4;
    this.body.position.y = Math.abs(Math.sin(t * 7)) * 0.18 * this.hop;
    this.body.rotation.z = Math.sin(t * 7) * 0.08 * this.hop + Math.sin(t * 1.6) * 0.03;
    this.head.rotation.x = -this.mouth * 0.05;
    const [L, R] = this.arms; L.rotation.z = -this.wave * (1.8 + Math.sin(t * 10) * 0.4); R.rotation.z = this.proud * 2.2 + Math.sin(t * 2) * 0.1;
  }
}

let _glow;
export function glowTex() {
  if (_glow) return _glow;
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'), gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.25, 'rgba(255,255,255,.45)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
  return _glow = new THREE.CanvasTexture(c);
}
