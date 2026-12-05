// 卢沟桥：趴在大石狮身上的小石狮，数狮子、讲金代建桥、马可·波罗、卢沟晓月和七七事变。
import * as THREE from 'three';
import { V3, toon, hall, archBridge, bridgeRail, trees, rng, canvasTex, shadowy, ramp, ease, lerpV, pulse , marble } from '../arch.js';
import { Env } from '../env.js';
import { Lion } from '../guides.js';
import { KIND } from '../fx.js';

// 一只完整的大石狮（放在望柱上）
function bigLion() {
  const g = new THREE.Group(), st = toon(0xdcd5c6), dk = toon(0xbcb3a0), A = (geo, m, x, y, z) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = true; g.add(o); return o; };
  A(new THREE.BoxGeometry(0.9, 0.25, 1.1), dk, 0, 0.12, 0);
  A(new THREE.SphereGeometry(0.42, 16, 12), st, 0, 0.6, -0.12).scale.set(0.9, 1.1, 1);
  const h = A(new THREE.SphereGeometry(0.34, 16, 12), st, 0, 1.15, 0.12);
  for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2; A(new THREE.SphereGeometry(0.11, 8, 6), dk, Math.cos(a) * 0.33, 1.15 + Math.sin(a) * 0.33, 0.02); }
  A(new THREE.SphereGeometry(0.17, 12, 10), st, 0, 1.06, 0.4).scale.set(1.2, 0.85, 0.8);
  for (const s of [-1, 1]) { A(new THREE.SphereGeometry(0.07, 8, 6), toon(0x6a5e4e), s * 0.13, 1.24, 0.4); A(new THREE.CapsuleGeometry(0.1, 0.35, 4, 8), st, s * 0.22, 0.45, 0.25); }
  return g;
}
// 简单的骆驼
function camel() {
  const g = new THREE.Group(), c = toon(0xc49a62), d = toon(0x8a6a40), A = (geo, m, x, y, z) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = true; g.add(o); return o; };
  A(new THREE.SphereGeometry(0.6, 14, 10), c, 0, 1.6, 0).scale.set(0.7, 0.6, 1.3);
  A(new THREE.SphereGeometry(0.3, 10, 8), c, 0, 2.05, -0.3); A(new THREE.SphereGeometry(0.3, 10, 8), c, 0, 2.05, 0.35);
  const n = A(new THREE.CapsuleGeometry(0.13, 0.7, 4, 8), c, 0, 2.1, 0.95); n.rotation.x = 0.6;
  A(new THREE.SphereGeometry(0.2, 10, 8), c, 0, 2.5, 1.25).scale.set(0.8, 0.8, 1.4);
  A(new THREE.BoxGeometry(0.9, 0.4, 0.6), toon(0xa8261c), 0, 2.0, 0.02);
  g.userData.legs = [[-0.25, 0.6], [0.25, 0.6], [-0.25, -0.6], [0.25, -0.6]].map(([x, z]) => { const l = A(new THREE.CapsuleGeometry(0.08, 1.1, 4, 6), d, x, 0.75, z); l.geometry.translate(0, -0.55, 0); l.position.y = 1.35; return l; });
  return g;
}

export function build({ scene, camera, fx }) {
  const env = new Env(scene, { water: { deep: 0x4a6a66, y: 0 }, ground: 0x9a8f6e, groundY: -3, hills: { north: true, dir: -0.6 }, seed: 9, moonDir: V3(-0.74, 0.24, -0.64), moonSize: 0.05 });
  scene.fog.near = 220; scene.fog.far = 1100; env.shadowSize(45);
  const R = rng(13), sand = 0xcdbb8e, bank = 0x8e9a62;
  const land = (x0, x1, z0, z1, y, c) => { const b = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, y + 3, z1 - z0), toon(c)); b.position.set((x0 + x1) / 2, (y - 3) / 2, (z0 + z1) / 2); b.receiveShadow = true; scene.add(b); return b; };
  // 河岸与沙洲（永定河大致南北流，桥东西横跨）
  land(-600, -72, -600, 600, 3, bank); land(72, 600, -600, 600, 3, bank);
  for (const [x, z, w, d] of [[-40, -90, 30, 60], [30, 120, 26, 80], [-30, 160, 20, 40], [45, -160, 22, 50]]) { const s = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 24), toon(sand)); s.scale.set(w / 2, 0.6, d / 2); s.position.set(x, 0, z); s.receiveShadow = true; scene.add(s); }
  for (const s of [-1, 1]) { const e = new THREE.Mesh(new THREE.BoxGeometry(2, 3.6, 1200), toon(0xa9a08a)); e.position.set(s * 72, 1.2, 0); scene.add(e); }

  // ---------- 桥 ----------
  const spans = [8, 8.5, 9, 9.5, 10, 10.8, 10, 9.5, 9, 8.5, 8], W = 5;
  const deck = x => 4.6 + 0.8 * Math.max(0, 1 - (x / 72) ** 2);
  const br = archBridge({ spans, pier: 3, width: W, deck, rise: 0.45, springAt: (cx, r) => deck(cx) - 1.4 - 0.9 * r, color: 0xd6cfbe, depthBelow: 3 });
  scene.add(br.group);
  // 分水尖：每个桥墩朝上游（北，-z）的一侧
  const piers = []; for (let i = 0; i < br.holes.length - 1; i++) piers.push((br.holes[i].cx + br.holes[i].r + br.holes[i + 1].cx - br.holes[i + 1].r) / 2);
  for (const x of piers) { const p = new THREE.Mesh(new THREE.CylinderGeometry(0, 2.1, 3.2, 3), toon(0xc8c0ac)); p.position.set(x, 0.6, -W / 2 - 0.6); p.rotation.y = Math.PI / 6 + Math.PI; p.scale.set(1, 1, 1); p.castShadow = true; scene.add(p); }
  const posts = bridgeRail(br.group, br, W, 0.98, toon(0xe0d9ca));
  // 柱头石狮：身、头、鬃三组实例
  const n = posts.length, m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = V3(1, 1, 1);
  const lionM = toon(0xffffff), LB = new THREE.InstancedMesh(new THREE.SphereGeometry(0.2, 8, 6), lionM, n), LH = new THREE.InstancedMesh(new THREE.SphereGeometry(0.16, 8, 6), lionM, n), LM = new THREE.InstancedMesh(new THREE.TorusGeometry(0.16, 0.06, 5, 10), lionM, n);
  const stoneC = new THREE.Color(0xdcd5c6), goldC = new THREE.Color(0xffc24a);
  posts.forEach(([x, y, z], i) => {
    const s = 0.8 + R() * 0.5, face = z > 0 ? 1 : -1, yaw = R() * 0.6 - 0.3;
    q.setFromEuler(new THREE.Euler(0, yaw + (face > 0 ? 0 : Math.PI), 0));
    m4.compose(V3(x, y + 1.32 * 1, z), q, sc.set(s, s * 1.1, s)); LB.setMatrixAt(i, m4);
    const hp = V3(0, 0.3 * s, 0.1 * s).applyQuaternion(q); m4.compose(V3(x, y + 1.32, z).add(hp), q, sc.set(s, s, s)); LH.setMatrixAt(i, m4); LM.setMatrixAt(i, m4);
    for (const M of [LB, LH, LM]) M.setColorAt(i, stoneC);
  });
  [LB, LH, LM].forEach(M => { M.castShadow = true; br.group.add(M); });
  const order = posts.map((p, i) => i).sort((a, b) => posts[a][0] - posts[b][0]); // 从西往东依次点亮
  // 桥洞金边：数十一孔时依次亮起
  const archM = br.holes.map(h => { const m = new THREE.MeshBasicMaterial({ color: 0xffd060, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
    const ring = new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape(h.path.getPoints(24))), m); ring.position.z = W / 2 + 0.05; br.group.add(ring); return m; });
  // 华表：桥两端各一对
  for (const x of [-br.length / 2 - 6, br.length / 2 + 6]) for (const z of [-4.5, 4.5]) {
    const g = new THREE.Group(); g.position.set(x, 3, z); scene.add(g);
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.45, 8, 8), toon(0xe6e0d2)); col.position.y = 4.4; g.add(col);
    const base = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.8, 1.8), toon(0xd8d1c2)); base.position.y = 0.4; g.add(base);
    const cloud = new THREE.Mesh(new THREE.BoxGeometry(2, 0.5, 0.2), toon(0xe6e0d2)); cloud.position.y = 7.2; g.add(cloud);
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.9, 0.3, 16), toon(0xd8d1c2)); cap.position.y = 8.5; g.add(cap);
    const top = new THREE.Mesh(new THREE.SphereGeometry(0.4, 10, 8), toon(0xe6e0d2)); top.position.y = 9; g.add(top); shadowy(g);
  }
  // 卢沟晓月碑
  const stele = new THREE.Group(); stele.position.set(br.length / 2 + 16, 3, -14); scene.add(stele);
  const sb = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1, 1.4), toon(0xd8d1c2)); sb.position.y = 0.5; stele.add(sb);
  const txt = canvasTex('xiaoyue', 128, 256, (g, w, h) => { g.fillStyle = '#ece6d8'; g.fillRect(0, 0, w, h); g.fillStyle = '#3a3026'; g.font = 'bold 50px "Noto Serif CJK SC",serif'; g.textAlign = 'center'; [...'卢沟晓月'].forEach((c, i) => g.fillText(c, w / 2, 58 + i * 56)); }, false);
  const sm = [marble(), marble(), marble(), marble(), toon(0xffffff, { map: txt, roughness: 0.6 }), marble()];
  const body = new THREE.Mesh(new THREE.BoxGeometry(1.7, 4, 0.6), sm); body.position.y = 3; stele.add(body);
  const head = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 0.7, 16, 1, false, 0, Math.PI), toon(0xe0d9ca)); head.rotation.z = Math.PI / 2; head.rotation.y = Math.PI / 2; head.position.y = 5; head.scale.set(0.9, 1, 1); stele.add(head);
  shadowy(stele); const STELE = V3(br.length / 2 + 16, 6, -14);

  // ---------- 宛平城（东岸） ----------
  const wp = new THREE.Group(); wp.position.set(110, 3, 0); scene.add(wp);
  const wallM = toon(0x8f8a82);
  for (const [x, z, w, d] of [[0, -70, 4, 60], [0, 70, 4, 60], [160, 0, 4, 200], [80, -100, 164, 4], [80, 100, 164, 4]]) { const b = new THREE.Mesh(new THREE.BoxGeometry(w, 8, d), wallM); b.position.set(x, 4, z); wp.add(b); }
  const gateB = new THREE.Mesh(new THREE.BoxGeometry(6, 8, 80), wallM); gateB.position.set(0, 4, 0); wp.add(gateB);
  const door = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 5), toon(0x2a2420)); door.position.set(-3.02, 2.5, 0); door.rotation.y = -Math.PI / 2; wp.add(door);
  const crenel = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), wallM, 200); let ci = 0;
  for (let z = -98; z <= 98 && ci < 200; z += 2) { crenel.setMatrixAt(ci++, m4.makeTranslation(-1.6, 8.5, z)); }
  wp.add(crenel);
  const tower = hall({ w: 16, d: 8, h: 3.4, ov: 1.4, roofH: 3.2, double: true, cols: [7, 3], tile: [ '#6c7078', '#42454c' ] }); tower.group.position.set(0, 8, 0); tower.group.rotation.y = -Math.PI / 2; wp.add(tower.group);
  const town = []; for (let i = 0; i < 40; i++) town.push([20 + R() * 130, 0, -90 + R() * 180]);
  for (const [x, , z] of town) { const h = hall({ w: 8 + R() * 6, d: 5 + R() * 2, h: 2.4, ov: 1, roofH: 1.8, lite: true, tile: ['#6c7078', '#42454c'], wall: 0x9a8f80 }); h.group.position.set(x, 0, z); wp.add(h.group); }
  shadowy(wp); const WGATE = V3(107, 9, 0);
  // 岸边的柳树、杨树
  const tr = []; for (let i = 0; i < 200; i++) { const s = R() < 0.5 ? -1 : 1, x = s * (80 + R() * 300), z = (R() - 0.5) * 700; if (s > 0 && x > 100 && x < 280 && Math.abs(z) < 110) continue; if (Math.hypot(x - br.length / 2 - 12, z + 10) < 30) continue; tr.push([x, 3, z, 1.6 + R() * 1.2]); }
  scene.add(trees(tr, 'round', 0x5f8a40));
  const wl = []; for (let z = -300; z < 300; z += 12) for (const s of [-1, 1]) if (Math.abs(z) > 26) wl.push([s * (76 + R() * 3), 3, z + R() * 5, 1.4 + R() * 0.4]);
  scene.add(trees(wl, 'willow'));
  // 骆驼队（马可·波罗那句）
  const camels = [0, 1, 2].map(() => { const c = camel(); c.visible = false; scene.add(c); return c; });

  // ---------- 大石狮与小石狮 ----------
  const pick = posts.reduce((best, p, i) => p[2] > 0 && Math.abs(p[0] - 8) < Math.abs(posts[best][0] - 8) ? i : best, 1);
  const P = V3(...posts[pick]); const BL = bigLion(); BL.position.set(P.x, P.y + 1.1, P.z); scene.add(BL);
  // 把这个柱头的小实例藏起来
  m4.makeScale(0, 0, 0); [LB, LH, LM].forEach(M => M.setMatrixAt(pick, m4));
  const guide = new Lion(0.72); guide.root.position.set(P.x - 0.05, P.y + 1.1 + 1.3, P.z + 0.05); scene.add(guide.root);
  const G = guide.root.position.clone();

  // ---------- 镜头 ----------
  const self = { env, guide, pre: 4, post: 6.5, gaps: [0.8, 1, 1.2, 1.2, 1.2, 1.6, 1.4] };
  const lineT = (k, t) => t - self.cues[k].at;
  const COUNT_END = 8.2;
  const count = t => Math.round(501 * ease(ramp(lineT(1, t), 0.8, COUNT_END)));
  self.beats = [
    { card: '卢沟桥|永定河上的古老石桥', shot: (tb, u) => [V3(110 - u * 30, 60 - u * 15, 150 - u * 30), V3(0, 2, 0)] },
    { shot: (tb, u) => { const k = ease(ramp(u, 0, 0.7)); return [lerpV(V3(P.x + 4, P.y + 2.4, P.z + 4.5), V3(P.x + 1.6, P.y + 2.7, P.z + 2.8), k), G.clone().add(V3(0, 0.1, 0))]; } },
    { card: (tb, t) => `${count(t)} 只|卢沟桥上大大小小的石狮子`, blend: 3, shot: (tb, u, t) => { const k = ease(ramp(lineT(1, t), 0, COUNT_END + 1)); const x = -br.length / 2 + 4 + k * (br.length - 8); return [V3(x - 6, deck(x) + 3, W / 2 + 4.5), V3(x + 4, deck(x) + 1.3, W / 2 - 0.3)]; } },
    { card: '1192 年|金代建成 · 十一孔联拱石桥 · 长约 266.5 米', shot: (tb, u) => [V3(-24 + u * 40, 2.6, 54 - u * 4), V3(u * 10, 2.4, 0)] },
    { card: '马可·波罗|13 世纪来到中国的意大利旅行家', shot: (tb, u) => { const x0 = -br.length / 2 - 12 + Math.max(0, tb) * 2.6; return [V3(x0 + 10, deck(x0) + 2.8, 1.6), V3(x0, deck(x0) + 1.6, -0.3)]; } },
    { card: '卢沟晓月|燕京八景之一 · 乾隆题碑', blend: 1.6, shot: (tb, u) => {
      // 前半：碑和天上的残月；后半：站在桥东头的桥面上往西看，残月挂在桥的上空
      if (u < 0.45) { const k = ease(ramp(u, 0, 0.45)); return [STELE.clone().add(V3(4 - k, -1.2, 9 - k)), STELE.clone().add(V3(-10, 3 + k, -7))]; }
      const k = ease(ramp(u, 0.45, 1)); const x = br.length / 2 + 2 - k * 6; return [V3(x, deck(x) + 2.2, 0.6), V3(br.length / 2 - 44, 11 + k * 2, -26)];
    } },
    { card: '1937 年 7 月 7 日|七七事变 · 全民族抗战由此开始', shot: (tb, u) => [V3(70 - u * 6, 10 + u * 3, 32 - u * 8), WGATE.clone().add(V3(0, 1, 0))] },
    { shot: (tb, u) => [V3(P.x + 2.2, P.y + 2.4, P.z + 2.4), G.clone().add(V3(0, 0.15, 0))] },
    { card: '卢沟桥|慢慢走，一只一只数', shot: (tb, u) => [V3(P.x + 3 + u * 25, P.y + 2.5 + u * 20, P.z + 3 + u * 35), V3(P.x - u * 10, P.y + 1, P.z - u * 5)] },
  ];
  self.free = { target: G.clone(), from: V3(P.x + 8, P.y + 5, P.z + 10), min: 3, max: 250 };

  self.reset = () => { camels.forEach(c => c.visible = false); };
  self.update = (t, b, dt) => {
    const i = b.i;
    if (i === 5) env.setTime('dawn'); else if (i === 6) env.setTime('grey'); else if (i >= 7) env.setTime('golden', 'day', ease(ramp(b.tb, 0, 3)));
    else env.setTime('day');
    if (b.free) env.setTime('golden');
    // 数狮子：依次变成金色
    const lt = lineT(1, t), lit = i === 2 ? Math.floor(order.length * ease(ramp(lt, 0.8, COUNT_END))) : i > 2 ? order.length : 0;
    if (LB.userData.lit !== lit) { const fade = i > 2; order.forEach((k, j) => { const c = j < lit && !fade ? goldC : stoneC; [LB, LH, LM].forEach(M => M.setColorAt(k, c)); }); [LB, LH, LM].forEach(M => { M.instanceColor.needsUpdate = true; }); LB.userData.lit = lit; }
    // 十一个桥洞依次亮起
    const at = lineT(2, t); archM.forEach((m, k) => { m.opacity = i === 3 ? 0.55 * ramp(at, 6.6 + k * 0.18, 6.9 + k * 0.18) : 0; });
    // 骆驼过桥
    camels.forEach((c, k) => { c.visible = i === 4; if (!c.visible) return; const x = -br.length / 2 - 12 + (b.tb - k * 2.4) * 2.6; c.position.set(x, deck(x), -0.6 + k * 0.4); c.rotation.y = Math.PI / 2; c.userData.legs.forEach((l, j) => { l.rotation.x = Math.sin(t * 5 + j * Math.PI / 2 + (j > 1 ? Math.PI : 0)) * 0.35; }); });
    // 小石狮：先躲着，再探头；最后一句蹦起来
    guide.peek = i === 0 ? 0 : i === 1 ? ease(ramp(b.tb, 0.4, 1.4)) : 1; guide.hop = i === 7 || b.free ? 1 : 0;
    guide.face(camera.position);
  };
  self.score = (snd, T) => {
    const c = self.cues;
    for (let k = 0; k < 24; k++) { const a = c[1].at + 0.8 + COUNT_END * 0.95 * Math.pow(k / 24, 0.8); snd.pluck(T(a), 440 * Math.pow(2, ((k * 2) % 12) / 12), 0.12, (k % 5 - 2) * 0.3); }
    for (let k = 0; k < 11; k++) snd.bell(T(c[2].at + 6.6 + k * 0.18), 523 * Math.pow(2, [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24][k] / 12), 0.1);
    for (let k = 0; k < 6; k++) snd.block(T(c[3].at - 0.4 + k * 0.8), 0.12); // 驼铃一样的梆子
    snd.gong(T(c[5].at - 0.6), 0.45, 82); snd.drum(T(c[5].at - 0.6), 0.6, 0.7);
    snd.sparkle(T(c[6].at), 10, 0.15);
  };
  self.reset();
  return self;
}
