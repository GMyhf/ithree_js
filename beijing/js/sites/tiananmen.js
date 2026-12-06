// 天安门：华表顶上的犼，讲承天门的来历、九五之尊、外金水桥、望君归与望君出、开国大典和中轴线。
import * as THREE from 'three';
import { V3, toon, hall, terrace, redWall, archBridge, bridgeRail, trees, rng, paveSet, plasterSet, marble, rep, canvasTex, TILE, shadowy, ramp, ease, lerpV, pulse } from '../arch.js';
import { Env } from '../env.js';
import { Hou } from '../guides.js';
import { KIND } from '../fx.js';

// 城台：正面挖出五个券门，整体挤出
function gatePlatform(W, H, D, arches) {
  const sh = new THREE.Shape(); sh.moveTo(-W / 2, -1); sh.lineTo(W / 2, -1); sh.lineTo(W / 2, H); sh.lineTo(-W / 2, H); sh.lineTo(-W / 2, -1);
  for (const [cx, w, h] of arches) { const p = new THREE.Path(); p.moveTo(cx - w / 2, -0.6); p.lineTo(cx + w / 2, -0.6); p.lineTo(cx + w / 2, h - w / 2); p.absarc(cx, h - w / 2, w / 2, 0, Math.PI, false); p.lineTo(cx - w / 2, -0.6); sh.holes.push(p); }
  const geo = new THREE.ExtrudeGeometry(sh, { depth: D, bevelEnabled: false, curveSegments: 20 }); geo.translate(0, 0, -D / 2);
  const g = new THREE.Group(); g.add(new THREE.Mesh(geo, toon(0xffffff, { ...rep(plasterSet('#9e2a1f'), 1 / 7), roughness: 0.85 })));
  const cor = new THREE.Mesh(new THREE.BoxGeometry(W + 0.5, 0.35, D + 0.5), marble({ color: 0xd9d2c3 })); cor.position.y = H + 0.1; g.add(cor);
  const floor = new THREE.Mesh(new THREE.BoxGeometry(W, 0.1, D), toon(0xffffff, { ...rep(paveSet('#b8b0a0', 6), W / 10, D / 10), roughness: 0.9 })); floor.position.y = H + 0.3; g.add(floor);
  for (const s of [-1, 1]) { const pw = redWall(W, 1.1, { thick: 0.6 }); pw.position.set(0, H + 0.3, s * (D / 2 - 0.3)); g.add(pw); }
  for (const s of [-1, 1]) { const pw = redWall(D - 0.6, 1.1, { thick: 0.6 }); pw.position.set(s * (W / 2 - 0.3), H + 0.3, 0); pw.rotation.y = Math.PI / 2; g.add(pw); }
  return shadowy(g);
}

// 华表：须弥座、石栏、盘龙柱、云板、承露盘，顶上蹲一只犼
function huabiao(hou) {
  const g = new THREE.Group(), M = marble(), D = marble({ color: 0xd9d1c0 });
  const base = new THREE.Mesh(new THREE.CylinderGeometry(1.05, 1.25, 0.9, 8), M); base.position.y = 0.45; g.add(base);
  const lip = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.15, 0.14, 8), D); lip.position.y = 0.84; g.add(lip);
  // 四周的石栏
  const r = 1.9;
  for (const [x, z] of [[-1, -1], [1, -1], [1, 1], [-1, 1], [0, -1], [0, 1], [-1, 0], [1, 0]]) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.9, 0.2), M); p.position.set(x * r, 0.45, z * r); g.add(p); const hd = new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 8), M); hd.position.set(x * r, 0.98, z * r); g.add(hd); }
  for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2, pn = new THREE.Mesh(new THREE.BoxGeometry(r * 2, 0.5, 0.1), M); pn.position.set(Math.sin(a) * r, 0.4, Math.cos(a) * r); pn.rotation.y = a; g.add(pn); }
  // 柱身与盘龙
  const col = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.42, 3.9, 8), M); col.position.y = 0.9 + 1.95; g.add(col);
  const hel = []; for (let k = 0; k <= 120; k++) { const u = k / 120, a = u * Math.PI * 2 * 2.6; hel.push(V3(Math.sin(a) * 0.44, 1.1 + u * 3.3, Math.cos(a) * 0.44)); }
  g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(hel), 200, 0.11, 8), D));
  for (let k = 0; k < 14; k++) { const p = hel[Math.floor(k / 14 * 120) + 4], c = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 6), D); c.position.copy(p).multiplyScalar(1.12).setY(p.y + 0.12); g.add(c); }
  // 云板：横插在柱子上端
  const cs = new THREE.Shape(); cs.moveTo(-1.3, 0); cs.quadraticCurveTo(-1.5, 0.35, -1.15, 0.55); cs.quadraticCurveTo(-0.6, 0.7, 0, 0.5); cs.quadraticCurveTo(0.6, 0.7, 1.15, 0.55); cs.quadraticCurveTo(1.5, 0.35, 1.3, 0); cs.quadraticCurveTo(0, 0.2, -1.3, 0);
  const cg = new THREE.ExtrudeGeometry(cs, { depth: 0.16, bevelEnabled: true, bevelSize: 0.04, bevelThickness: 0.04, bevelSegments: 2 }); cg.translate(0, 0, -0.08);
  const cloud = new THREE.Mesh(cg, M); cloud.position.y = 4.05; g.add(cloud);
  // 承露盘
  const lotus = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.42, 0.32, 24), D); lotus.position.y = 4.96; g.add(lotus);
  const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.72, 0.7, 0.16, 32), M); plate.position.y = 5.2; g.add(plate);
  shadowy(g);
  const top = 5.28; hou.root.position.y = top; hou.root.scale.setScalar(0.62); g.add(hou.root);
  return { group: g, top };
}

export function build({ scene, camera, fx }) {
  const env = new Env(scene, { groundTex: { ...rep(paveSet('#c8c0ae'), 300), roughness: 0.85 }, hills: { north: true, dir: 0 }, seed: 23 });
  scene.fog.near = 220; scene.fog.far = 1200; env.shadowSize(45);
  const R = rng(13);

  // ---------- 城台与城楼 ----------
  const PH = 6.5, ARCH = [[-17, 2.8, 3.4], [-8.5, 3.3, 4.0], [0, 4.2, 4.9], [8.5, 3.3, 4.0], [17, 2.8, 3.4]];
  scene.add(gatePlatform(62, PH, 20, ARCH));
  const base = terrace([{ w: 35, d: 16, h: 0.8 }], { stairs: false }); base.group.position.y = PH + 0.3; scene.add(base.group);
  const HY = PH + 0.3 + base.top;
  const tower = hall({ w: 30, d: 11, h: 4.4, ov: 1.9, roofH: 4.4, double: true, cols: [9, 5] }); tower.group.position.y = HY; scene.add(tower.group);
  const TOWER = V3(0, HY + 6, 0);
  // 檐下八盏大红灯笼
  const lanternM = toon(0xd8261a, { emissive: 0xff3a12, emissiveIntensity: 0.15, roughness: 0.5 }), goldM = toon(0xe3b040, { metalness: 0.7, roughness: 0.3 });
  const bayX = k => -15 + 30 * (k + 0.5) / 9;
  for (let k = 0; k < 9; k++) {
    if (k === 4) continue; const l = new THREE.Group(); l.position.set(bayX(k), HY + 3.3, 6.1); scene.add(l);
    const ball = new THREE.Mesh(new THREE.SphereGeometry(0.62, 24, 16), lanternM); ball.scale.y = 0.85; l.add(ball);
    for (const s of [-1, 1]) { const c = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.34, 0.14, 16), goldM); c.position.y = s * 0.55; l.add(c); }
    const ts = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.18, 0.7, 10), toon(0xf0c040)); ts.position.y = -0.95; l.add(ts);
    const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.8, 4), toon(0x332211)); rope.position.y = 1.0; l.add(rope);
    shadowy(l);
  }
  // 数开间用的光带：正面九间、侧面五间
  const bayM = [], sideM = [];
  const NUM = '一二三四五六七八九';
  const bayTex = k => canvasTex('bay' + k, 128, 192, (g, w, h) => {
    g.strokeStyle = '#ffd36a'; g.lineWidth = 7; g.shadowColor = '#ffb030'; g.shadowBlur = 14; g.strokeRect(8, 8, w - 16, h - 16);
    g.fillStyle = 'rgba(255,200,90,.18)'; g.fillRect(8, 8, w - 16, h - 16);
    g.fillStyle = '#fff3c8'; g.font = 'bold 64px "Songti SC","Noto Serif CJK SC",serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(NUM[k], w / 2, h * 0.72);
  }, false);
  const glowM = k => new THREE.MeshBasicMaterial({ map: bayTex(k), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  for (let k = 0; k < 9; k++) { const m = glowM(k), q = new THREE.Mesh(new THREE.PlaneGeometry(30 / 9 - 0.25, 4.2), m); q.position.set(bayX(k), HY + 2.2, 5.75); scene.add(q); bayM.push(m); }
  for (let k = 0; k < 5; k++) { const m = glowM(k), q = new THREE.Mesh(new THREE.PlaneGeometry(11 / 5 - 0.2, 4.2), m); q.position.set(15.25, HY + 2.2, 5.5 - 11 * (k + 0.5) / 5); q.rotation.y = Math.PI / 2; scene.add(q); sideM.push(m); }

  // ---------- 金水河与外金水桥 ----------
  const RZ = 17.5;
  const river = new THREE.Mesh(new THREE.PlaneGeometry(170, 4.6), toon(0x2a5862, { roughness: 0.06, metalness: 0.35 })); river.rotation.x = -Math.PI / 2; river.position.set(0, 0.04, RZ); scene.add(river);
  for (const s of [-1, 1]) { const cb = new THREE.Mesh(new THREE.BoxGeometry(170, 0.5, 0.5), marble({ color: 0xe2dccf })); cb.position.set(0, 0.22, RZ + s * 2.55); cb.castShadow = cb.receiveShadow = true; scene.add(cb); }
  const bridgeM = [];
  for (const [cx, w] of [[-17, 2.6], [-8.5, 3], [0, 4], [8.5, 3], [17, 2.6]]) {
    const br = archBridge({ spans: [2.6], pier: 1.1, width: w, deck: x => 0.5 + 0.8 * Math.max(0, 1 - (x / 4.6) ** 2), rise: 0.45, depthBelow: 1.2, springAt: () => -0.9, color: 0xe6e0d3 });
    const M = marble({ color: 0xeee9df, emissive: 0xffc040, emissiveIntensity: 0 }); bridgeRail(br.group, br, w, 0.95, M); bridgeM.push(M);
    br.group.position.set(cx, 0, RZ); br.group.rotation.y = Math.PI / 2; scene.add(br.group);
  }

  // ---------- 华表：门前一对、门后一对 ----------
  const hous = [], HB = [[13, 25], [-13, 25], [13, -15], [-13, -15]];
  const guide = new Hou();
  HB.forEach(([x, z], k) => { const h = k === 0 ? guide : new Hou(); const hb = huabiao(h); hb.group.position.set(x, 0, z); scene.add(hb.group); if (k) h.root.rotation.y = z < 0 ? Math.PI : 0; hous.push(h); });
  const HOU = V3(13, 5.28 + 0.75, 25), HOUB = V3(13, 5.28 + 0.75, -15);

  // ---------- 两侧宫墙、端门、树、长安街、广场、正阳门 ----------
  for (const s of [-1, 1]) { const w = redWall(110, 5.5, { thick: 2 }); w.position.set(s * (31 + 55), 0, 0); scene.add(w); }
  const dm = new THREE.Mesh(new THREE.BoxGeometry(50, 6, 16), toon(0xffffff, { ...rep(plasterSet('#9e2a1f'), 6), roughness: 0.85 })); dm.position.set(0, 3, -75); dm.castShadow = dm.receiveShadow = true; scene.add(dm);
  for (const x of [-8, 0, 8]) { const a = new THREE.Mesh(new THREE.PlaneGeometry(x ? 3 : 3.8, x ? 3.6 : 4.4), toon(0x1a120e)); a.position.set(x, x ? 1.8 : 2.2, -66.95); scene.add(a); }
  const dmh = hall({ w: 26, d: 9, h: 3.8, ov: 1.6, roofH: 3.6, double: true, cols: [9, 5], lite: true }); dmh.group.position.set(0, 6, -75); scene.add(dmh.group);
  const grove = []; for (let i = 0; i < 260; i++) { const x = (34 + R() * 90) * (R() < 0.5 ? -1 : 1), z = -8 - R() * 150; if (Math.abs(x) < 36 || (Math.abs(x) < 30 && z < -60)) continue; grove.push([x, 0, z, 1.6 + R() * 0.9]); }
  scene.add(trees(grove, 'round', 0x3a6e3a));
  const cypress = []; for (let i = 0; i < 70; i++) cypress.push([(36 + R() * 80) * (R() < 0.5 ? -1 : 1), 0, -10 - R() * 140, 1.5 + R() * 0.6]);
  scene.add(trees(cypress, 'pine', 0x2a5236));
  const road = new THREE.Mesh(new THREE.PlaneGeometry(1200, 18), toon(0x46474a, { roughness: 0.92 })); road.rotation.x = -Math.PI / 2; road.position.set(0, 0.01, 39); road.receiveShadow = true; scene.add(road);
  const dashes = []; for (let x = -600; x < 600; x += 8) for (const z of [33, 36, 42, 45]) dashes.push(new THREE.Matrix4().makeTranslation(x, 0.02, z));
  const dl = new THREE.InstancedMesh(new THREE.BoxGeometry(4, 0.01, 0.18), toon(0xf2f2ee), dashes.length); dashes.forEach((m, i) => dl.setMatrixAt(i, m)); scene.add(dl);
  for (const s of [-1, 1]) { const ln = new THREE.Mesh(new THREE.BoxGeometry(1200, 0.012, 0.2), toon(0xf2c94a)); ln.position.set(0, 0.02, 39 + s * 0.3); scene.add(ln); }
  const sq = new THREE.Mesh(new THREE.PlaneGeometry(170, 330), toon(0xffffff, { ...rep(paveSet('#d6cfbf', 4), 42, 82), roughness: 0.85 })); sq.rotation.x = -Math.PI / 2; sq.position.set(0, 0.015, 48 + 165); sq.receiveShadow = true; scene.add(sq);
  const zy = new THREE.Mesh(new THREE.BoxGeometry(48, 8, 18), toon(0xffffff, { ...rep(plasterSet('#9e2a1f'), 6), roughness: 0.85 })); zy.position.set(0, 4, 400); scene.add(zy);
  const zyh = hall({ w: 24, d: 10, h: 4, ov: 1.6, roofH: 4.2, double: true, cols: [7, 3], lite: true, tile: TILE.green }); zyh.group.position.set(0, 8, 400); scene.add(zyh.group);
  // 中轴线
  const axisM = new THREE.MeshBasicMaterial({ color: 0xffcf5a, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
  const axis = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 1400), axisM); axis.rotation.x = -Math.PI / 2; axis.position.set(0, 0.3, -200); scene.add(axis);

  // ---------- 镜头 ----------
  const self = { env, guide, pre: 4, post: 7, gaps: [0.6, 1, 1.1, 1.1, 1.2, 1.3, 1.2] };
  const lineT = (k, t) => t - self.cues[k].at;
  const W = (k, s) => self.cues[k].dur * self.cues[k].text.indexOf(s) / self.cues[k].text.length; // 某个词在台词里大约的时刻
  self.beats = [
    { card: '天安门|明清皇城的正门', shot: (tb, u) => [V3(46 - u * 26, 34 - u * 16, 175 - u * 70), V3(0, 9, 0)] },
    { card: '犼|蹲在华表顶上的神兽', shot: (tb) => { const k = ease(ramp(tb, 0, 2.6)); return [HOU.clone().add(V3(1.6, -3.4 + 3.6 * k, 2.6)), HOU.clone().add(V3(0, -2.8 * (1 - k), 0))]; } },
    { card: (tb, t) => lineT(1, t) < W(1, '清朝') ? '1417 年|明永乐十五年始建 · 原名承天门' : '1651 年|清顺治八年重修 · 改名天安门', shot: (tb, u) => { const a = 0.75 - u * 1.1; return [V3(Math.sin(a) * 58, 19 - u * 4, Math.cos(a) * 58), TOWER.clone().add(V3(0, -1, 0))]; } },
    { card: '九间 × 五间|面阔九间 · 进深五间 · 九五之尊', blend: 2, shot: (tb, u, t) => lineT(2, t) < W(2, '进深') - 0.3 ? [V3(0, HY + 2.6, 32 - u * 2), V3(0, HY + 2.8, 0)] : [V3(36, HY + 3, 22), V3(6, HY + 2.6, -1)] },
    { card: '外金水桥|正对城门的五座汉白玉石桥', shot: (tb, u) => [V3(-5 + u * 10, 8.5 - u * 1.5, 42 - u * 4), V3(u * 2, 0.6, RZ - 1)] },
    { card: (tb, t) => lineT(4, t) < W(4, '门后') - 0.2 ? '望君归|门前的犼面朝南' : '望君出|门后的犼面朝北', blend: 3, shot: (tb, u, t) => {
      const lt = lineT(4, t);
      if (lt < W(4, '门后') - 0.4) return [HOU.clone().add(V3(-1.8, -0.4, 4.2)), HOU.clone()];
      const k = ease(ramp(lt, W(4, '传说'), self.cues[4].dur + 1)); return [HOUB.clone().add(V3(-1.8 - k * 3, -0.2 + k * 1.5, -4.4 - k * 5)), HOUB.clone().add(V3(0, k * 3, k * 6))];
    } },
    { card: '1949 年 10 月 1 日|开国大典在天安门举行', shot: (tb, u) => [V3(0, 5 + u * 2, 66 - u * 12), TOWER.clone().add(V3(0, 1 + u * 2, 0))] },
    { card: '北京中轴线|北起钟鼓楼 · 南至永定门 · 约 7.8 公里', shot: (tb, u) => [V3(70 - u * 30, 230, 260 - u * 40), V3(0, 0, -120)] },
    { card: '天安门|抬头找找华表上的犼', shot: (tb, u) => { const k = ease(ramp(tb, 1, 6)); return [lerpV(HOU.clone().add(V3(1.6, 0.1, 2.4)), V3(40, 24, 95), k), lerpV(HOU, TOWER, k)]; } },
  ];
  self.free = { target: TOWER.clone().add(V3(0, -4, 6)), from: V3(36, 20, 80), min: 4, max: 300 };

  let fwT = 0;
  self.reset = () => { fwT = 0; guide.root.rotation.y = 0; };
  self.update = (t, b, dt) => {
    const i = b.i;
    if (i === 6) env.setTime('golden', 'sunset', ease(ramp(b.tb, 0, 3)));
    else if (i >= 7 || b.free) env.setTime('golden'); else env.setTime('day');
    // 犼：说话时看镜头；讲望君归时面朝南
    const lt4 = lineT(4, t);
    if (i === 5 && lt4 < W(4, '门后') - 0.4) { guide.face(null); guide.root.rotation.y *= 1 - Math.min(1, dt * 4); } else guide.face(camera.position);
    guide.lift = i === 5 ? 0.35 : 0.15;
    hous.slice(1).forEach(h => h.update(dt));
    // 数开间
    const lt2 = lineT(2, t), a9 = W(2, '九间'), a5 = W(2, '五间');
    bayM.forEach((m, k) => { m.opacity = i === 3 ? 1 * ramp(lt2, a9 - 0.6 + k * 0.12, a9 - 0.4 + k * 0.12) * (1 - ramp(lt2, a5 + 1.5, a5 + 2.5)) : 0; });
    sideM.forEach((m, k) => { m.opacity = i === 3 ? 1 * ramp(lt2, a5 - 0.2 + k * 0.15, a5 + k * 0.15) : 0; });
    // 五座桥依次亮
    const lt3 = lineT(3, t);
    bridgeM.forEach((m, k) => { m.emissiveIntensity = i === 4 ? 0.5 * pulse(lt3, W(3, '五座') + k * 0.3, 1.6) + 0.12 * ramp(lt3, W(3, '五座'), W(3, '五座') + 2) : 0; });
    // 开国大典：灯笼亮起、礼花
    lanternM.emissiveIntensity = i === 6 ? 0.15 + 3 * ease(ramp(b.tb, 0.5, 2.5)) : i >= 7 || b.free ? 1.5 : 0.15;
    if (i === 6 && b.tb > 1.5) {
      fwT -= dt;
      if (fwT < 0) {
        fwT = 0.45 + Math.random() * 0.4; const p = V3((Math.random() - 0.5) * 80, 25 + Math.random() * 8, -22 + Math.random() * 16), K = [KIND.GOLD, KIND.LOTUS, KIND.FIRE][Math.floor(Math.random() * 3)];
        for (let k = 0; k < 90; k++) fx.emit(p.clone(), new THREE.Vector3().randomDirection().multiplyScalar(13 + Math.random() * 4), 1.5 + Math.random() * 0.7, K, 11);
      }
    }
    axisM.opacity = i === 7 ? 0.75 * ease(ramp(b.tb, 0.5, 2.5)) * (0.85 + 0.15 * Math.sin(t * 4)) : 0;
  };
  self.score = (snd, T) => {
    const c = self.cues;
    snd.gong(T(0.3), 0.55, 110);
    for (let k = 0; k < 9; k++) snd.pluck(T(c[2].at + W(2, '九间') - 0.6 + k * 0.12), 294 * Math.pow(2, k / 7), 0.2, -0.8 + k * 0.2);
    for (let k = 0; k < 5; k++) snd.bell(T(c[3].at + W(3, '五座') + k * 0.3), [587, 659, 740, 880, 988][k], 0.16, -0.6 + k * 0.3);
    snd.drum(T(c[5].at - 0.5), 0.6, 0.9); snd.gong(T(c[5].at + 0.2), 0.45, 147);
    for (let k = 0; k < 9; k++) { const at = c[5].at + 1.2 + k * 0.7; snd.drum(T(at), 0.25, 1.4); snd.sparkle(T(at + 0.1), 5, 0.08); }
  };
  self.reset();
  return self;
}
