// 东海龙王：身体是一条"跟随龙头"的链，每帧重建管状网格；背鳍、四爪、龙头（角、须、鬃、可张合的下颌）。
import * as THREE from 'three';
import { KIND } from './fx.js';

const N = 72, SEG = 0.36, RAD = 14;
const radius = s => s < 0.06 ? 0.48 + s * 4 : s < 0.35 ? 0.72 : 0.72 * Math.pow(1 - (s - 0.35) / 0.65, 1.15) + 0.05;

function scaleTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d');
  x.fillStyle = '#fff'; x.fillRect(0, 0, 128, 128);
  for (let row = -1; row < 9; row++) for (let col = -1; col < 9; col++) {
    const cx = col * 16 + (row % 2 ? 8 : 0), cy = row * 16;
    const g = x.createRadialGradient(cx, cy - 4, 2, cx, cy, 14);
    g.addColorStop(0, '#ffffff'); g.addColorStop(0.75, '#b9c4c8'); g.addColorStop(1, '#5d6b70');
    x.fillStyle = g; x.beginPath(); x.arc(cx, cy, 11, 0, Math.PI); x.fill();
  }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; return t;
}

class Strand { // 龙须：细飘带
  constructor(n, w, mat) {
    this.n = n; this.w = w; const g = new THREE.BufferGeometry(), idx = [];
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array((n + 1) * 6), 3));
    for (let i = 0; i < n; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    g.setIndex(idx); this.g = g; this.mesh = new THREE.Mesh(g, mat); this.mesh.frustumCulled = false;
  }
  update(fn) {
    const p = this.g.attributes.position.array;
    for (let i = 0; i <= this.n; i++) { const [x, y, z] = fn(i / this.n), h = this.w * (1 - i / this.n * 0.8); p.set([x, y - h, z, x, y + h, z], i * 6); }
    this.g.attributes.position.needsUpdate = true; this.g.computeVertexNormals();
  }
}

export class Dragon {
  constructor(scene, fx, world) {
    this.scene = scene; this.fx = fx; this.world = world;
    this.target = new THREE.Vector3(0, -12, -36); this.look = null; this.jaw = 0; this.t = 0; this.sag = 1; this.speed = 9;
    this.p = Array.from({ length: N }, (_, i) => new THREE.Vector3(0, -12 - i * SEG, -36));
    this.head = this.p[0].clone(); this.hv = new THREE.Vector3(); this.wet = new Array(N).fill(false);
    this.T = this.p.map(() => new THREE.Vector3()); this.Nn = this.p.map(() => new THREE.Vector3(0, 1, 0)); this.B = this.p.map(() => new THREE.Vector3());
    this.group = new THREE.Group(); scene.add(this.group);
    this.buildBody(); this.buildHead();
  }
  buildBody() {
    const g = this.geo = new THREE.BufferGeometry(), vc = N * (RAD + 1);
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(vc * 3), 3));
    g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(vc * 3), 3));
    const uv = [], col = [], idx = [], back = new THREE.Color(0x2fb0c8), belly = new THREE.Color(0xffd77a), mid = new THREE.Color(0x3d7ad0);
    for (let i = 0; i < N; i++) for (let j = 0; j <= RAD; j++) {
      uv.push(i * 0.55, j / RAD * 3);
      const c = Math.cos(j / RAD * Math.PI * 2), k = c < -0.35 ? belly : back.clone().lerp(mid, Math.max(0, -c) * 1.5);
      col.push(k.r, k.g, k.b);
    }
    for (let i = 0; i < N - 1; i++) for (let j = 0; j < RAD; j++) {
      const a = i * (RAD + 1) + j, b = a + RAD + 1; idx.push(a, b, a + 1, b, b + 1, a + 1);
    }
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx);
    this.bodyMat = new THREE.MeshStandardMaterial({ map: scaleTexture(), vertexColors: true, roughness: 0.3, metalness: 0.25, emissive: 0x0b4a5a, emissiveIntensity: 0.9 });
    this.body = new THREE.Mesh(g, this.bodyMat); this.body.frustumCulled = false; this.group.add(this.body);
    // 背鳍
    const finGeo = new THREE.ConeGeometry(0.16, 0.7, 4); finGeo.translate(0, 0.35, 0); finGeo.scale(0.4, 1, 1.6);
    this.fins = new THREE.InstancedMesh(finGeo, new THREE.MeshStandardMaterial({ color: 0xe0482a, emissive: 0x801808, emissiveIntensity: 0.6, roughness: 0.5 }), N);
    this.fins.frustumCulled = false; this.group.add(this.fins);
    // 四爪
    const clawMat = new THREE.MeshStandardMaterial({ color: 0xf0c86a, metalness: 0.5, roughness: 0.35 }), legMat = this.bodyMat;
    this.legs = [[9, 1], [9, -1], [30, 1], [30, -1]].map(([i, s]) => {
      const g = new THREE.Group(); this.group.add(g);
      const up = new THREE.Mesh(new THREE.CapsuleGeometry(0.17, 0.6, 6, 10), legMat); up.position.set(s * 0.4, -0.25, 0.1); up.rotation.set(0.6, 0, s * 0.9); g.add(up);
      const paw = new THREE.Group(); paw.position.set(s * 0.8, -0.65, 0.4); g.add(paw);
      for (let k = -1; k <= 1; k++) { const c = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.32, 6), clawMat); c.position.set(k * 0.1, -0.05, 0.12); c.rotation.set(1.9, k * 0.3, 0); paw.add(c); }
      return { g, i, s };
    });
  }
  buildHead() {
    const h = this.headG = new THREE.Group(); this.group.add(h);
    const S = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.4, metalness: 0.3, ...o });
    const add = (p, geo, mat, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.scale.set(sx, sy, sz); p.add(m); return m; };
    const sph = new THREE.SphereGeometry(1, 24, 18), skin = this.bodyMat, gold = S(0xf0c86a), ivory = S(0xf3e6c6), dark = S(0x3a0808, { roughness: 0.8 });
    add(h, sph, skin, 0, 0.05, -0.1, 0.72, 0.6, 0.85);
    add(h, sph, skin, 0, 0.0, 0.85, 0.5, 0.34, 0.95);
    add(h, sph, skin, 0, 0.12, 1.65, 0.36, 0.26, 0.3);
    for (const s of [-1, 1]) add(h, sph, dark, s * 0.14, 0.2, 1.88, 0.06, 0.05, 0.05);
    add(h, sph, dark, 0, -0.18, 0.9, 0.4, 0.15, 0.8);
    for (let k = 0; k < 6; k++) for (const s of [-1, 1]) { const tt = add(h, new THREE.ConeGeometry(0.04, 0.16, 5), ivory, s * (0.36 - k * 0.025), -0.22, 0.6 + k * 0.17); tt.rotation.x = Math.PI; }
    this.jawG = new THREE.Group(); this.jawG.position.set(0, -0.2, 0.1); h.add(this.jawG);
    add(this.jawG, sph, skin, 0, -0.12, 0.75, 0.42, 0.16, 0.9);
    add(this.jawG, sph, gold, 0, -0.2, 0.7, 0.36, 0.1, 0.8);
    for (let k = 0; k < 5; k++) for (const s of [-1, 1]) add(this.jawG, new THREE.ConeGeometry(0.035, 0.13, 5), ivory, s * (0.3 - k * 0.03), 0.02, 0.5 + k * 0.18);
    for (let k = 0; k < 6; k++) { const bd = add(this.jawG, new THREE.ConeGeometry(0.07, 0.6, 5), S(0xdff3ff, { emissive: 0x335566, emissiveIntensity: .4 }), (k - 2.5) * 0.08, -0.4, 0.3 - Math.abs(k - 2.5) * 0.05); bd.rotation.x = Math.PI - 0.5; }
    const eyeMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(4, 3, 0.6) });
    for (const s of [-1, 1]) {
      add(h, sph, eyeMat, s * 0.42, 0.28, 0.45, 0.14, 0.11, 0.12);
      add(h, sph, dark, s * 0.47, 0.28, 0.49, 0.03, 0.09, 0.05);
      const brow = add(h, new THREE.CapsuleGeometry(0.07, 0.35, 5, 8), gold, s * 0.38, 0.43, 0.42); brow.rotation.set(0, 0, s * 1.2);
      const pts = [[0.25, 0.5, -0.2], [0.45, 1.0, -0.5], [0.6, 1.45, -1.05], [0.75, 1.75, -1.6]].map(([x, y, z]) => new THREE.Vector3(s * x, y, z));
      add(h, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 20, 0.07, 6), ivory);
      const br = [pts[1], new THREE.Vector3(s * 0.75, 1.25, -0.35), new THREE.Vector3(s * 0.95, 1.35, -0.2)];
      add(h, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(br), 10, 0.045, 6), ivory);
    }
    this.mane = [];
    const maneMat = S(0xdff3ff, { emissive: 0x4a90b0, emissiveIntensity: 0.5 });
    for (let k = 0; k < 22; k++) {
      const a = (k / 22) * Math.PI * 2, m = add(h, new THREE.ConeGeometry(0.09, 0.9, 5), maneMat, Math.cos(a) * 0.55, Math.sin(a) * 0.45 + 0.05, -0.6);
      m.userData.a = a; this.mane.push(m);
    }
    const wMat = new THREE.MeshStandardMaterial({ color: 0xf0d080, emissive: 0x806020, emissiveIntensity: 0.5, side: THREE.DoubleSide });
    this.whiskers = [new Strand(24, 0.025, wMat), new Strand(24, 0.025, wMat)]; this.whiskers.forEach(w => h.add(w.mesh));
    this.mouthLight = new THREE.PointLight(0x80d0ff, 0, 6); this.mouthLight.position.set(0, -0.2, 1.4); h.add(this.mouthLight);
  }

  get mouthWorld() { return this.headG.localToWorld(new THREE.Vector3(0, -0.25, 1.6)); }
  get headWorld() { return this.headG.localToWorld(new THREE.Vector3(0, 0.2, 0.6)); }

  update(dt) {
    this.t += dt; const t = this.t, p = this.p, w = this.world;
    // 龙头：弹簧式追随目标，加一点游动
    const tgt = this.target.clone().add(new THREE.Vector3(Math.sin(t * 1.3) * 0.5, Math.sin(t * 1.7) * 0.4, 0));
    const acc = tgt.sub(this.head).multiplyScalar(this.speed).addScaledVector(this.hv, -2 * Math.sqrt(this.speed));
    this.hv.addScaledVector(acc, dt); this.head.addScaledVector(this.hv, dt); p[0].copy(this.head);
    // 身体跟随：保持节距，尾部受重力下沉入海
    for (let i = 1; i < N; i++) {
      const s = i / N;
      if (p[i].y > w.height(p[i].x, p[i].z) - 2) p[i].y -= dt * this.sag * s * 1.6;
      p[i].x += Math.sin(t * 2.2 - i * 0.25) * dt * 0.5 * s;
      const d = p[i].clone().sub(p[i - 1]); const l = d.length() || 1; p[i].copy(p[i - 1]).addScaledVector(d, SEG / l);
    }
    // 截面坐标系（平行移动，背朝上）
    const up = new THREE.Vector3(0, 1, 0);
    for (let i = 0; i < N; i++) {
      const T = this.T[i].subVectors(p[Math.max(i - 1, 0)], p[Math.min(i + 1, N - 1)]).normalize();
      const n = this.Nn[i]; n.copy(i ? this.Nn[i - 1] : up).addScaledVector(T, -T.dot(i ? this.Nn[i - 1] : up)).normalize();
      if (i === 0) n.lerp(up.clone().addScaledVector(T, -T.y), 0.5).normalize();
      this.B[i].crossVectors(T, n).normalize();
    }
    const pos = this.geo.attributes.position.array, nor = this.geo.attributes.normal.array, o = new THREE.Vector3();
    for (let i = 0; i < N; i++) {
      const r = radius(i / (N - 1)) * (1 + Math.sin(t * 3 - i * 0.4) * 0.03);
      for (let j = 0; j <= RAD; j++) {
        const a = j / RAD * Math.PI * 2, k = (i * (RAD + 1) + j) * 3;
        o.copy(this.Nn[i]).multiplyScalar(Math.cos(a)).addScaledVector(this.B[i], Math.sin(a));
        nor[k] = o.x; nor[k + 1] = o.y; nor[k + 2] = o.z;
        pos[k] = p[i].x + o.x * r; pos[k + 1] = p[i].y + o.y * r; pos[k + 2] = p[i].z + o.z * r;
      }
    }
    this.geo.attributes.position.needsUpdate = this.geo.attributes.normal.needsUpdate = true;
    // 背鳍
    const m = new THREE.Matrix4(), y = new THREE.Vector3(), z = new THREE.Vector3(), sc = new THREE.Vector3();
    for (let i = 0; i < N; i++) {
      const r = radius(i / (N - 1));
      if (i < 3 || i % 2) { m.makeScale(0, 0, 0); this.fins.setMatrixAt(i, m); continue; }
      y.copy(this.Nn[i]).multiplyScalar(0.85).addScaledVector(this.T[i], -0.55).normalize(); z.crossVectors(this.B[i], y);
      m.makeBasis(this.B[i], y, z); sc.setScalar(r * 1.5 + 0.1); m.scale(sc);
      m.setPosition(p[i].clone().addScaledVector(this.Nn[i], r * 0.85)); this.fins.setMatrixAt(i, m);
    }
    this.fins.instanceMatrix.needsUpdate = true;
    for (const L of this.legs) {
      const i = L.i; L.g.position.copy(p[i]).addScaledVector(this.B[i], L.s * radius(i / N) * 0.7);
      m.makeBasis(this.B[i], this.Nn[i], this.T[i]); L.g.quaternion.setFromRotationMatrix(m);
      L.g.rotateX(Math.sin(t * 3 + i) * 0.25);
    }
    // 龙头朝向：沿身体方向，说话时转向哪吒
    const fwd = this.T[0].clone();
    if (this.look) fwd.lerp(this.look.clone().sub(this.head).normalize(), 0.75).normalize();
    this.headG.position.copy(this.head); this.headG.lookAt(this.head.clone().add(fwd));
    this.jawG.rotation.x = 0.08 + this.jaw * 0.75;
    this.mouthLight.intensity = this.jaw * 6;
    for (const mn of this.mane) { const a = mn.userData.a; mn.rotation.set(-1.9 + Math.sin(t * 6 + a * 3) * 0.12, 0, a - Math.PI / 2); }
    this.whiskers.forEach((wk, k) => { const s = k ? 1 : -1; wk.update(u => [s * (0.3 + u * 1.4) + Math.sin(t * 3 - u * 5) * 0.15 * u, 0.05 - u * 0.3 + Math.sin(t * 4 - u * 6) * 0.2 * u, 1.6 - u * 2.2]); });
    // 出入水面时溅起浪花
    for (let i = 0; i < N; i += 2) {
      const sh = w.height(p[i].x, p[i].z), wet = p[i].y < sh;
      if (wet !== this.wet[i]) {
        this.wet[i] = wet;
        const v = this.hv.length() * (i ? 0.5 : 1);
        if (v > 1.2) this.fx.burst(new THREE.Vector3(p[i].x, sh, p[i].z), Math.min(50, 10 + v * 4), 2 + v * 0.4, 1.4, KIND.SPRAY, 1.3, 4 + v * 0.3);
      }
    }
    this.group.visible = this.head.y > -10;
  }
}
