// 天坛：住在回音壁里的回音，讲祈年殿的二十八根柱子、丹陛桥、回音壁、圜丘和天圆地方。
import * as THREE from 'three';
import { V3, toon, hall, roundRoof, roundTerrace, redWall, trees, rng, TILE, shadowy, ramp, ease, lerpV, pulse, bandTex, doorTex } from '../arch.js';
import { Env } from '../env.js';
import { Echo } from '../guides.js';
import { KIND } from '../fx.js';

// 沿折线排一圈墙（每段一个盒子），返回 group
function wallAlong(pts, h, color = 0xa8261c, cap = 0x3f7a55, thick = 1.2) {
  const g = new THREE.Group(), n = pts.length - 1;
  const body = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), toon(color), n), top = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), toon(cap), n), m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = V3();
  for (let i = 0; i < n; i++) {
    const a = pts[i], b = pts[i + 1], mid = a.clone().add(b).multiplyScalar(0.5), len = a.distanceTo(b) + 0.3;
    q.setFromAxisAngle(V3(0, 1, 0), Math.atan2(b.x - a.x, b.z - a.z));
    m.compose(mid.clone().setY(h / 2), q, s.set(thick, h, len)); body.setMatrixAt(i, m);
    m.compose(mid.clone().setY(h + 0.2), q, s.set(thick + 0.8, 0.4, len)); top.setMatrixAt(i, m);
  }
  body.castShadow = top.castShadow = true; g.add(body, top); return g;
}

export function build({ scene, camera, fx }) {
  const env = new Env(scene, { ground: 0x8f9a6a, hills: { north: true, dir: -0.3 }, seed: 17 });
  scene.fog.near = 260; scene.fog.far = 1300; env.shadowSize(40);
  const R = rng(31), stoneP = 0xd8d0bd;
  const QZ = -170, HZ = 0, YZ = 52; // 祈年殿、皇穹宇、圜丘的中心 z

  // ---------- 祈年殿 ----------
  const qt = roundTerrace([{ r: 23, h: 1.1 }, { r: 19.5, h: 1.1 }, { r: 16, h: 1.1 }]); qt.group.position.z = QZ; scene.add(qt.group);
  const qn = new THREE.Group(); qn.position.set(0, qt.top, QZ); scene.add(qn);
  const shellM = []; const sh = (m) => { m.transparent = true; shellM.push(m); return m; };
  // 二十八根柱：内 4 龙井柱、中 12 金柱、外 12 檐柱
  const ringDefs = [[4, 2.4, 0.42, 0xd9a53a, 10.5], [12, 5.2, 0.32, 0xb83a28, 7.2], [12, 8.0, 0.3, 0xa8261c, 4.6]];
  const colRings = ringDefs.map(([n, r, w, c, h]) => {
    const mat = toon(c, { emissive: 0xffb030, emissiveIntensity: 0 }), im = new THREE.InstancedMesh(new THREE.CylinderGeometry(w, w * 1.1, h, 12), mat, n), m = new THREE.Matrix4();
    for (let i = 0; i < n; i++) { const a = (i + 0.5) / n * Math.PI * 2; im.setMatrixAt(i, m.makeTranslation(Math.sin(a) * r, h / 2, Math.cos(a) * r)); }
    im.castShadow = true; qn.add(im); return mat;
  });
  const dt = doorTex().clone(); dt.repeat.set(18, 1); dt.needsUpdate = true;
  const wallC = new THREE.Mesh(new THREE.CylinderGeometry(7.6, 7.6, 4.6, 48, 1, true), sh(toon(0xffffff, { map: dt, side: THREE.DoubleSide }))); wallC.position.y = 2.3; qn.add(wallC);
  const bt = bandTex().clone(); bt.repeat.set(14, 1); bt.needsUpdate = true;
  const band1 = new THREE.Mesh(new THREE.CylinderGeometry(8.4, 8.4, 0.7, 48, 1, true), sh(toon(0xffffff, { map: bt, side: THREE.DoubleSide }))); band1.position.y = 4.95; qn.add(band1);
  const roofs = [];
  let y = 5.3;
  for (const [Rr, rTop, H, drum] of [[11, 6.6, 1.9, 2.4], [9, 5, 1.9, 2.2], [7.2, 0, 5.4, 0]]) {
    const r = roundRoof({ R: Rr, rTop, H, tile: TILE.blue, finial: !drum }); r.position.y = y; qn.add(r); roofs.push(r);
    r.traverse(o => { if (o.material) sh(o.material); });
    y += H;
    if (drum) { const d = new THREE.Mesh(new THREE.CylinderGeometry(rTop - 0.3, rTop - 0.3, drum, 40, 1, true), sh(toon(0xffffff, { map: bt, side: THREE.DoubleSide }))); d.position.y = y + drum / 2 - 0.4; qn.add(d); y += drum - 0.4; }
  }
  shadowy(qn); const QN = V3(0, qt.top + 9, QZ);
  // 方形院墙
  for (const [x, z, len, rot] of [[0, QZ - 40, 80, 0], [-40, QZ, 80, Math.PI / 2], [40, QZ, 80, Math.PI / 2], [-26, QZ + 40, 28, 0], [26, QZ + 40, 28, 0]]) { const w = redWall(len, 3, { tile: TILE.green }); w.position.set(x, 0, z); w.rotation.y = rot; scene.add(w); }
  const gate = hall({ w: 18, d: 7, h: 3, ov: 1.4, roofH: 2.6, tile: TILE.blue, cols: [5, 3] }); gate.group.position.set(0, 0, QZ + 40); scene.add(gate.group);

  // ---------- 丹陛桥 ----------
  const DB0 = QZ + 44, DB1 = HZ - 24, dlen = DB1 - DB0;
  const dan = new THREE.Mesh(new THREE.BoxGeometry(12, 1, dlen), toon(0xcfc6b2)); dan.position.set(0, 0.5, (DB0 + DB1) / 2); dan.receiveShadow = true; scene.add(dan);
  const shen = new THREE.Mesh(new THREE.BoxGeometry(3, 0.05, dlen), toon(0xe6dfcf)); shen.position.set(0, 1.03, (DB0 + DB1) / 2); scene.add(shen);
  const danY = 1.05;

  // ---------- 皇穹宇与回音壁 ----------
  const WR = 16.2;
  const hq = new THREE.Group(); hq.position.set(0, 0, HZ); scene.add(hq);
  const echoWall = new THREE.Mesh(new THREE.CylinderGeometry(WR, WR, 2, 96, 1, true, 0.12, Math.PI * 2 - 0.24), toon(0xa8361f, { side: THREE.DoubleSide })); echoWall.position.y = 1; echoWall.rotation.y = 0; hq.add(echoWall);
  const capW = new THREE.Mesh(new THREE.TorusGeometry(WR, 0.45, 4, 96, Math.PI * 2 - 0.24), toon(0x2f5fb0)); capW.rotation.x = Math.PI / 2; capW.rotation.z = Math.PI / 2 + 0.12; capW.position.y = 2.1; capW.scale.z = 0.6; hq.add(capW);
  const hqT = roundTerrace([{ r: 6, h: 1 }], { gaps: 1 }); hqT.group.position.z = -4; hq.add(hqT.group);
  const hqB = new THREE.Group(); hqB.position.set(0, 1, -4); hq.add(hqB);
  hqB.add(new THREE.Mesh(new THREE.CylinderGeometry(3.6, 3.6, 3.6, 40), toon(0xa8261c)).translateY(1.8));
  const dqt = doorTex().clone(); dqt.repeat.set(10, 1); dqt.needsUpdate = true;
  hqB.add(new THREE.Mesh(new THREE.CylinderGeometry(3.62, 3.62, 3.3, 40, 1, true), toon(0xffffff, { map: dqt })).translateY(1.65));
  const hb = new THREE.Mesh(new THREE.CylinderGeometry(4.1, 4.1, 0.6, 40, 1, true), toon(0xffffff, { map: bt, side: THREE.DoubleSide })); hb.position.y = 3.9; hqB.add(hb);
  const hr = roundRoof({ R: 5.4, H: 4.6, tile: TILE.blue }); hr.position.y = 4.2; hqB.add(hr);
  for (const s of [-1, 1]) { const ph = hall({ w: 8, d: 4.6, h: 2.4, ov: 1, roofH: 1.8, tile: TILE.blue, cols: [5, 2] }); ph.group.position.set(s * 9.5, 0, -2); ph.group.rotation.y = -s * Math.PI / 2; hq.add(ph.group); }
  const sanyin = []; for (let k = 0; k < 3; k++) { const st = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.08, 1.2), toon(0xe9e2d2, { emissive: 0x6fc0ff, emissiveIntensity: 0 })); st.position.set(0, 0.04, 2.6 + k * 1.3); hq.add(st); sanyin.push(st.material); }
  for (const x of [-2.2, 0, 2.2]) { const gp = new THREE.Mesh(new THREE.BoxGeometry(1.6, 2.6, 0.9), toon(0xa8361f)); gp.position.set(x, 1.3, WR); hq.add(gp); }
  shadowy(hq);
  // 回音沿墙跑的光弧
  const arcM = new THREE.MeshBasicMaterial({ color: 0x9fdcff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
  const arcG = new THREE.Group(); arcG.position.set(0, 1.2, HZ); scene.add(arcG);
  for (let k = 0; k < 3; k++) { const a = new THREE.Mesh(new THREE.TorusGeometry(WR - 0.35, 0.09, 6, 24, 0.55), arcM); a.rotation.x = Math.PI / 2; a.position.y = k * 0.35 - 0.35; arcG.add(a); }

  // ---------- 圜丘 ----------
  const yq = roundTerrace([{ r: 13.7, h: 1.1 }, { r: 9.6, h: 1.1 }, { r: 6, h: 1.1 }]); yq.group.position.z = YZ; scene.add(yq.group);
  const heart = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 0.8, 0.06, 24), toon(0xf2ece0, { emissive: 0x7fc8ff, emissiveIntensity: 0 })); heart.position.set(0, yq.top + 0.03, YZ); scene.add(heart);
  for (let ring = 1; ring <= 5; ring++) { const rr = new THREE.Mesh(new THREE.TorusGeometry(0.8 + ring * 1, 0.03, 3, 48), toon(0xbdb4a0)); rr.rotation.x = Math.PI / 2; rr.position.set(0, yq.top + 0.04, YZ); scene.add(rr); }
  const inner = []; for (let k = 0; k <= 72; k++) { const a = k / 72 * Math.PI * 2; inner.push(V3(Math.sin(a) * 24, 0, YZ + Math.cos(a) * 24)); }
  scene.add(wallAlong(inner, 1.4, 0xa8261c, 0x2f5fb0, 0.8));
  scene.add(wallAlong([V3(-38, 0, YZ - 38), V3(38, 0, YZ - 38), V3(38, 0, YZ + 38), V3(-38, 0, YZ + 38), V3(-38, 0, YZ - 38)], 1.6, 0xa8261c, 0x2f5fb0, 0.8));
  for (let k = 0; k < 4; k++) for (const r of [24, 38]) { const a = k * Math.PI / 2, g = new THREE.Group(); g.position.set(Math.sin(a) * r, 0, YZ + Math.cos(a) * r); g.rotation.y = a; scene.add(g);
    for (const x of [-2.4, 0, 2.4]) { for (const s of [-0.8, 0.8]) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.35, 3.2, 0.35), toon(0xeee8dc)); p.position.set(x + s, 1.6, 0); g.add(p); } const l = new THREE.Mesh(new THREE.BoxGeometry(2, 0.35, 0.4), toon(0xeee8dc)); l.position.set(x, 2.9, 0); g.add(l); } shadowy(g); }
  const YQ = V3(0, yq.top, YZ);

  // ---------- 外坛墙：北圆南方 ----------
  const outer = []; const arc = (cx, cz, r, a0, a1) => { for (let k = 0; k <= 16; k++) { const a = a0 + (a1 - a0) * k / 16; outer.push(V3(cx + Math.sin(a) * r, 0, cz + Math.cos(a) * r)); } };
  outer.push(V3(-140, 0, 150), V3(140, 0, 150), V3(140, 0, -260)); arc(50, -260, 90, Math.PI / 2, Math.PI); arc(-50, -260, 90, Math.PI, Math.PI * 1.5); outer.push(V3(-140, 0, -260), V3(-140, 0, 150));
  const outerWall = wallAlong(outer, 3, 0xa8261c, 0x3f7a55, 1.6); scene.add(outerWall);
  const outlineM = new THREE.MeshBasicMaterial({ color: 0xffd36a, transparent: true, opacity: 0, depthWrite: false });
  for (let k = 0; k < outer.length - 1; k++) { const a = outer[k], c = outer[k + 1], seg = new THREE.Mesh(new THREE.PlaneGeometry(5, a.distanceTo(c) + 2.5), outlineM); seg.rotation.x = -Math.PI / 2; seg.rotation.z = -Math.atan2(c.x - a.x, c.z - a.z); seg.rotation.order = 'YXZ'; seg.rotation.y = Math.atan2(c.x - a.x, c.z - a.z); seg.rotation.z = 0; seg.position.copy(a).add(c).multiplyScalar(0.5).setY(3.8); scene.add(seg); }
  // 古柏林
  const T = [];
  for (let i = 0; i < 1400 && T.length < 900; i++) {
    const x = (R() - 0.5) * 270, z = -340 + R() * 480;
    if (Math.abs(x) < 12) continue; if (Math.abs(x) < 44 && z > QZ - 46 && z < QZ + 46) continue; if (Math.hypot(x, z - HZ) < 22) continue; if (Math.abs(x) < 42 && z > YZ - 42 && z < YZ + 42) continue;
    if (z < -260 && Math.hypot(Math.abs(x) - 50, z + 260) > 86 && Math.abs(x) > 50) continue; if (Math.abs(x) > 136 || z > 146) continue;
    T.push([x, 0, z, 1.2 + R() * 0.8]);
  }
  scene.add(trees(T, 'pine', 0x2b5a3a));
  const outT = []; for (let i = 0; i < 300; i++) { const x = (R() - 0.5) * 1000, z = (R() - 0.5) * 1000; if (Math.abs(x) < 160 && z > -360 && z < 170) continue; outT.push([x, 0, z, 2 + R()]); }
  scene.add(trees(outT, 'round'));
  // 天心石到皇穹宇的神道
  const path = new THREE.Mesh(new THREE.BoxGeometry(5, 0.04, YZ - 14 - DB1 + 20), toon(stoneP)); path.position.set(0, 0.02, (DB1 + YZ - 14) / 2); path.receiveShadow = true; scene.add(path);

  // ---------- 回音 ----------
  const guide = new Echo(); scene.add(guide.root);
  const wallPt = (a, r = WR - 1.2, h = 1.6) => V3(Math.sin(a) * r, h, HZ + Math.cos(a) * r);

  const self = { env, guide, pre: 4, post: 7, gaps: [0.6, 1, 1.1, 1.2, 1.2, 1.2, 1.4] };
  const lineT = (k, t) => t - self.cues[k].at;
  const COLS_AT = [8.58, 9.32, 10.35, 11.46];
  const DANP = new THREE.CatmullRomCurve3([V3(4, 6, QZ + 30), V3(2, 3.5, QZ + 60), V3(0, 3.2, -60), V3(0, 3, DB1), wallPt(Math.PI * 0.55)]);
  self.beats = [
    { card: '天坛|明清皇帝祭天、祈谷的地方', shot: (tb, u) => [V3(60 - u * 20, 50 - u * 10, QZ + 110 - u * 20), QN.clone().add(V3(0, -4, 0))] },
    { shot: (tb, u) => [V3(-3 + u, 2.3, HZ + 10), lerpV(wallPt(1.0, WR), wallPt(1.0, WR - 3, 1.8), ease(u))] },
    { card: '1420 年|明永乐十八年建成', shot: (tb, u) => [V3(110 - u * 40, 150, 230 - u * 30), V3(0, 0, -70 + u * 10)] },
    { card: (tb, t) => lineT(2, t) < 6.4 ? '祈年殿|三重檐圆殿 · 蓝色琉璃瓦' : '28 根柱子|4 根龙井柱 · 12 根金柱 · 12 根檐柱', blend: 1.8, shot: (tb, u, t) => {
      const lt = lineT(2, t);
      if (lt < 6.2) { const a = 0.9 - lt * 0.09; return [QN.clone().add(V3(Math.sin(a) * 40, -2, Math.cos(a) * 40)), QN.clone()]; }
      const a = 0.35 + (lt - 6.2) * 0.07; return [QN.clone().add(V3(Math.sin(a) * 17, 5, Math.cos(a) * 17)), V3(0, qt.top + 3.5, QZ)];
    } },
    { card: (tb, t) => lineT(3, t) < 5 ? '丹陛桥|长约 360 米的砖石大道' : '回音壁|皇穹宇外的圆形围墙', blend: 1.5, shot: (tb, u, t) => {
      const lt = lineT(3, t);
      if (lt < 5) { const p = DANP.getPointAt(ease(ramp(lt, -0.7, 5))); return [p.clone().add(V3(9, 5, -14)), p.clone().add(V3(0, -1, 12))]; }
      return [V3(0, 21, HZ + 27), V3(0, 0, HZ - 4)];
    } },
    { card: '圜丘|三层汉白玉圆台 · 中心是天心石', shot: (tb, u) => { const a = 0.6 + u * 0.9; return [YQ.clone().add(V3(Math.sin(a) * 22, 7, Math.cos(a) * 22)), YQ.clone().add(V3(0, 1.2, 0))]; } },
    { card: '天圆地方|外坛墙北边圆、南边方', shot: (tb, u) => [V3(0, 680 - u * 40, -58), V3(0, 0, -60)] },
    { card: '1998 年|天坛列入《世界遗产名录》', shot: (tb, u) => [V3(4 + u, 2.6, HZ + 11 - u), V3(1, 2.2, HZ + 2)] },
    { card: '天坛|对着墙说声你好', shot: (tb, u) => [V3(6 + u * 30, 3 + u * 45, HZ + 12 + u * 50), lerpV(V3(1, 2.2, HZ + 2), QN, ease(u))] },
  ];
  self.free = { target: V3(0, 2, HZ), from: V3(20, 14, HZ + 30), min: 4, max: 300 };

  self.reset = () => { guide.root.position.copy(wallPt(1.0, WR)); };
  self.update = (t, b, dt) => {
    const i = b.i;
    env.setTime('day', 'golden', i >= 8 ? ease(ramp(b.tb, 0, 5)) : b.free ? 1 : 0);
    let pos = V3(1, 2.2, HZ + 2), bright = 1; guide.bob = 1;
    if (i === 0) { pos = wallPt(1.0, WR); bright = 0.1; }
    if (i === 1) { pos = lerpV(wallPt(1.0, WR), wallPt(1.0, WR - 3, 1.8), ease(ramp(b.tb, 0.3, 2.2))); bright = 0.2 + 0.8 * ease(ramp(b.tb, 0.2, 1.5)); }
    if (i === 2) pos = V3(3, 12, HZ - 10);
    if (i === 3) pos = V3(10, qt.top + 2.8, QZ + 12);
    // 祈年殿剖开：外壳变透明，三圈柱子依次亮
    const lt2 = lineT(2, t), cut = i === 3 ? ease(ramp(lt2, 6, 7.2)) : 0;
    shellM.forEach(m => { m.opacity = 1 - cut * 0.88; m.depthWrite = cut < 0.5; });
    colRings.forEach((m, k) => { m.emissiveIntensity = i === 3 ? (pulse(lt2, COLS_AT[k], 1.2) * 1.2 + (lt2 > COLS_AT[3] ? 0.5 + 0.3 * Math.sin(t * 4) : 0)) : 0; });
    // 丹陛桥与回音壁
    const lt3 = lineT(3, t);
    if (i === 4) {
      if (lt3 < 5) pos = DANP.getPointAt(ease(ramp(lt3, -0.7, 5)));
      else { const a = Math.PI * 0.55 + ease(ramp(lt3, 6, 13)) * Math.PI * 0.9; pos = wallPt(a); arcG.rotation.y = a - 0.27 - Math.PI / 2; }
    }
    arcM.opacity += ((i === 4 && lt3 > 6 && lt3 < 13.5 ? 0.9 : 0) - arcM.opacity) * Math.min(1, dt * 4);
    sanyin.forEach((m, k) => { m.emissiveIntensity = i === 4 && lt3 > 9 ? 0.6 * pulse(lt3, 9.2 + k * 0.5, 2) : 0; });
    if (i === 5) { pos = YQ.clone().add(V3(0, 1.2, 0)); heart.material.emissiveIntensity = 0.4 + 0.4 * Math.sin(t * 3); if (Math.floor(b.tb * 1.1) !== Math.floor((b.tb - dt) * 1.1)) guide.pulse(3.2); } else heart.material.emissiveIntensity = 0;
    outlineM.opacity = i === 6 ? ease(ramp(b.tb, 0.5, 2)) : 0;
    if (i === 6) pos = V3(0, 3, HZ);
    if (i >= 8) pos = V3(1, 2.2 + b.tb * 0.5, HZ + 2);
    if (b.free) pos = V3(2, 2.4, HZ + 3);
    guide.bright += (bright - guide.bright) * Math.min(1, dt * 4);
    guide.root.position.lerp(pos, i === 4 || i === 1 ? 1 - Math.exp(-dt * 10) : 1);
    if (i !== 4 && i !== 1) guide.root.position.copy(pos);
    guide.face(camera.position);
    if (i === 4 && lt3 > 6 && lt3 < 13 && Math.random() < 0.5) fx.emit(guide.root.position.clone(), new THREE.Vector3().randomDirection().multiplyScalar(0.3), 1, KIND.WATER, 0.5);
  };
  self.score = (snd, T) => {
    const c = self.cues;
    // 开头的“你好……你好……”之前，先一串回声般的铃
    for (let k = 0; k < 4; k++) snd.bell(T(c[0].at - 1.6 + k * 0.35), 880, 0.18 * Math.pow(0.6, k), k % 2 ? 0.6 : -0.6);
    COLS_AT.forEach((a, k) => snd.bell(T(c[2].at + a), [294, 370, 440, 587][k], 0.2));
    for (let k = 0; k < 8; k++) snd.pluck(T(c[3].at + 6.5 + k * 0.85), 660 * Math.pow(2, -k / 24), 0.1, -0.8 + k * 0.22);
    snd.gong(T(c[4].at + 0.2), 0.4, 147);
  };
  self.reset();
  return self;
}
