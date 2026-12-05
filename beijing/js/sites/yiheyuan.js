// 颐和园：昆明湖东岸的铜牛，讲十七孔桥、万寿山、佛香阁、长廊和园子的来历。
import * as THREE from 'three';
import { V3, toon, hall, hipRoof, roundRoof, archBridge, bridgeRail, trees, rng, TILE, shadowy, ramp, ease, lerpV, terrace, grassSet, paveSet, ashlarSet, marble, rep } from '../arch.js';
import { Env } from '../env.js';
import { Ox } from '../guides.js';
import { KIND } from '../fx.js';

// 一座平滑的山：中心 (cx,cz)，半径 rx/rz，高 h；返回网格与求高函数
function mound(cx, cz, rx, rz, h, color, R) {
  const height = (x, z) => { const q = Math.hypot((x - cx) / rx, (z - cz) / rz); return q >= 1 ? 0 : h * Math.pow(1 - q * q, 1.3); };
  const g = new THREE.PlaneGeometry(rx * 2.1, rz * 2.1, 80, 60); g.rotateX(-Math.PI / 2);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i) + cx, z = p.getZ(i) + cz; p.setY(i, height(x, z) + (height(x, z) > 0.5 ? (R() - 0.5) * 0.8 : -0.5)); }
  g.translate(cx, 0, cz); g.computeVertexNormals();
  const m = new THREE.Mesh(g, toon(color)); m.receiveShadow = true; return { mesh: m, height };
}

export function build({ scene, camera, fx }) {
  const env = new Env(scene, { water: { deep: 0x2f6a78, y: 0 }, ground: 0x7d9a5a, groundY: -3, hills: { north: false }, seed: 11 });
  scene.fog.near = 250; scene.fog.far = 1300; env.shadowSize(50);
  const R = rng(21), grass = 0x86a35e, path = 0xcdbf9f, stone = 0xe1dbcd;
  const land = (x0, x1, z0, z1, y = 0.8, c = grass) => { const b = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, y + 3, z1 - z0), toon(c === grass ? 0xffffff : c, c === grass ? { ...rep(grassSet('#86a35e'), (x1 - x0) / 25, (z1 - z0) / 25), roughness: 0.95 } : {})); b.position.set((x0 + x1) / 2, (y - 3) / 2, (z0 + z1) / 2); b.receiveShadow = true; scene.add(b); return b; };

  // ---------- 岸、山、岛 ----------
  land(58, 500, -118, 500); land(-500, 500, -500, -118);
  const edgeE = new THREE.Mesh(new THREE.BoxGeometry(1.2, 1.4, 618), toon(0xffffff, rep(ashlarSet('#e1dbcd'), 150, 0.4))); edgeE.position.set(58.4, 0.2, 191); scene.add(edgeE);
  const edgeN = new THREE.Mesh(new THREE.BoxGeometry(560, 1.4, 1.2), toon(0xffffff, rep(ashlarSet('#e1dbcd'), 140, 0.4))); edgeN.position.set(-170 + 228, 0.2, -118.4); scene.add(edgeN);
  const walk = new THREE.Mesh(new THREE.BoxGeometry(5, 0.05, 618), toon(0xffffff, rep(paveSet('#cdbf9f', 2), 1, 120))); walk.position.set(64, 0.82, 191); walk.receiveShadow = true; scene.add(walk);
  const hill = mound(0, -215, 165, 92, 30, 0x5d8a4a, R); scene.add(hill.mesh); hill.mesh.position.y = 0.8;
  const H = (x, z) => hill.height(x, z) + 0.8;
  const hillTrees = []; for (let i = 0; i < 520; i++) { const x = (R() - 0.5) * 300, z = -215 + (R() - 0.5) * 170; if (Math.abs(x) < 14 && z > -200) continue; const y = H(x, z); if (y > 1.2) hillTrees.push([x, y - 0.3, z, 1.6 + R() * 1.4]); }
  scene.add(trees(hillTrees, R() < 2 ? 'round' : 'pine', 0x3f6f38));
  const pines = []; for (let i = 0; i < 140; i++) { const x = (R() - 0.5) * 300, z = -200 + (R() - 0.5) * 120; const y = H(x, z); if (y > 4 && Math.abs(x) > 16) pines.push([x, y - 0.3, z, 1.5 + R()]); }
  scene.add(trees(pines, 'pine', 0x2c5536));
  // 南湖岛
  const islandX = -36, BZ = 34;
  const isl = new THREE.Mesh(new THREE.CylinderGeometry(15, 16, 3.8, 40), toon(grass)); isl.position.set(islandX, -1.1, BZ); isl.receiveShadow = true; scene.add(isl);
  const islE = new THREE.Mesh(new THREE.CylinderGeometry(16.1, 16.3, 1.4, 40, 1, true), toon(stone)); islE.position.set(islandX, 0.2, BZ); scene.add(islE);
  const hx = hall({ w: 12, d: 7, h: 3, ov: 1.4, roofH: 2.8, cols: [5, 3] }); hx.group.position.set(islandX - 2, 0.8, BZ - 4); scene.add(hx.group);
  const it = []; for (let i = 0; i < 26; i++) { const a = R() * Math.PI * 2, r = 6 + R() * 7; it.push([islandX + Math.sin(a) * r, 0.8, BZ + Math.cos(a) * r, 1.3 + R() * 0.8]); }
  scene.add(trees(it, 'round', 0x4d8a3f));
  // 西堤与玉带桥、远处玉泉山塔
  land(-196, -184, -118, 500, 0.6);
  const willows = []; for (let z = -110; z < 480; z += 9) { willows.push([-187 + R() * 2, 0.6, z, 1.4 + R() * 0.4]); willows.push([-193 + R() * 2, 0.6, z + 4, 1.3 + R() * 0.4]); }
  for (let z = -100; z < 400; z += 10) if (z < -6 || z > 52) willows.push([61 + R(), 0.8, z + R() * 4, 1.4 + R() * 0.4]);
  for (let x = -170; x < 170; x += 11) if (Math.abs(x) > 70) willows.push([x + R() * 3, 0.8, -114.5, 1.3 + R() * 0.4]);
  scene.add(trees(willows, 'willow'));
  const yd = archBridge({ spans: [6], pier: 3, width: 3, deck: x => 1 + 4.5 * Math.max(0, Math.cos(x / 7 * Math.PI / 2)), rise: 0.9, springAt: (cx, r) => -0.2 }); yd.group.position.set(-190, 0, 60); yd.group.rotation.y = Math.PI / 2; scene.add(yd.group);
  const yq = mound(-470, -140, 70, 50, 34, 0x6a8a5a, R); scene.add(yq.mesh);
  const pag = new THREE.Group(); pag.position.set(-470, 33, -140); scene.add(pag);
  for (let k = 0; k < 7; k++) { const r = 3 - k * 0.3; const b = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 2.6, 8), toon(0xe8e1d0)); b.position.y = k * 3 + 1.3; pag.add(b); const rf = roundRoof({ R: r + 1, H: 0.6, sides: 8, tile: TILE.green, finial: false }); rf.position.y = k * 3 + 2.6; pag.add(rf); }

  // ---------- 万寿山前：排云殿、佛香阁、长廊 ----------
  const pyT = terrace([{ w: 28, d: 22, h: 1.2 }, { w: 22, d: 16, h: 1.2 }], { stairs: true }); pyT.group.position.set(0, 0.8, -138); scene.add(pyT.group);
  const py = hall({ w: 16, d: 9, h: 3.4, ov: 1.6, roofH: 3.4, double: true, cols: [7, 3] }); py.group.position.set(0, 0.8 + pyT.top, -140); scene.add(py.group);
  const fxg = new THREE.Group(); fxg.position.set(0, 0, -172); scene.add(fxg);
  const base = new THREE.Mesh(new THREE.CylinderGeometry(12, 13, 25, 8), toon(0xd9d0bd)); base.position.y = 12.5; base.rotation.y = Math.PI / 8; fxg.add(base);
  const baseTop = new THREE.Mesh(new THREE.CylinderGeometry(12.6, 12.6, 0.6, 8), toon(0xc9c0aa)); baseTop.position.y = 25.2; baseTop.rotation.y = Math.PI / 8; fxg.add(baseTop);
  const stairs = new THREE.Mesh(new THREE.BoxGeometry(5, 0.4, 36), toon(0xd5ccb8)); stairs.position.set(0, 12, 22); stairs.rotation.x = Math.atan2(24, 34); fxg.add(stairs);
  // 八角三层四重檐：黄琉璃瓦绿剪边
  let y = 25.5; const tiers = [[6.2, 4.2], [5.2, 3.6], [4.2, 3.4], [3.2, 0]];
  for (let k = 0; k < tiers.length; k++) {
    const [r, h] = tiers[k];
    if (h) { const body = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.8, r * 0.82, h, 8), toon(0xa8261c)); body.position.y = y + h / 2; body.rotation.y = Math.PI / 8; fxg.add(body);
      const band = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.86, r * 0.86, 0.5, 8), toon(0x1f5f5a)); band.position.y = y + h - 0.25; band.rotation.y = Math.PI / 8; fxg.add(band); }
    const rf = roundRoof({ R: r + 1.6, H: k === tiers.length - 1 ? 5 : 1.8, rTop: k === tiers.length - 1 ? 0 : r * 0.75, sides: 8, tile: TILE.yellow, finial: k === tiers.length - 1 });
    rf.position.y = y + (h || 0); rf.rotation.y = Math.PI / 8; fxg.add(rf); y += h + (k === tiers.length - 2 ? 1.6 : 1.2);
    if (k === tiers.length - 2) { const top = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.6, r * 0.62, 3, 8), toon(0xa8261c)); top.position.y = y - 1.4; top.rotation.y = Math.PI / 8; fxg.add(top); y += 1.4; }
  }
  shadowy(fxg); const FXG = V3(0, 34, -172);
  // 长廊：一长排柱子 + 一条连续的屋顶，中间几座八角亭
  const lang = new THREE.Group(); lang.position.set(0, 0.8, -124); scene.add(lang);
  const LN = 340, colsN = Math.floor(LN / 2.2); const cg = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.14, 0.14, 2.6, 6), toon(0xa8261c), colsN * 2), m4 = new THREE.Matrix4();
  for (let i = 0; i < colsN; i++) for (const s of [-1, 1]) cg.setMatrixAt(i * 2 + (s > 0), m4.makeTranslation(-LN / 2 + i * 2.2, 1.3, s * 1.3)); lang.add(cg);
  const beam = new THREE.Mesh(new THREE.BoxGeometry(LN, 0.5, 3.0), new THREE.MeshToonMaterial({ color: 0xffffff, map: (() => { const t = new THREE.CanvasTexture((() => { const c = document.createElement('canvas'); c.width = 256; c.height = 32; const g = c.getContext('2d'); for (let i = 0; i < 16; i++) { g.fillStyle = ['#2a4f9c', '#1f6f6a', '#c8a24a', '#a3241b'][i % 4]; g.fillRect(i * 16, 0, 16, 32); g.fillStyle = '#f2e6c8'; g.fillRect(i * 16 + 4, 8, 8, 16); } return c; })()); t.wrapS = THREE.RepeatWrapping; t.repeat.set(LN / 6, 1); t.colorSpace = THREE.SRGBColorSpace; return t; })() }));
  beam.position.y = 2.85; lang.add(beam);
  const lr = hipRoof({ a: LN / 2 + 1, b: 2.2, H: 1.4, lite: true, tile: TILE.green, nu: 40, nv: 4, lift: 0.1 }); lr.group.position.y = 3.1; lang.add(lr.group);
  for (const x of [-120, -40, 40, 120]) { const t = roundRoof({ R: 3.4, H: 2.6, sides: 8, tile: TILE.green }); t.position.set(x, 3.2, 0); lang.add(t); }
  shadowy(lang);

  // ---------- 十七孔桥、廓如亭 ----------
  const spans = Array.from({ length: 17 }, (_, i) => 2 + 2.6 * (1 - Math.pow(Math.abs(i - 8) / 8, 1.4)));
  const sumS = spans.reduce((a, b) => a + b, 0), L = sumS + 1.3 * 18, half = L / 2 + 2;
  const deck = x => 1.2 + 3.4 * Math.max(0, 1 - (x / half) ** 2);
  const br = archBridge({ spans, pier: 1.3, width: 4, deck, rise: 0.55, springAt: (cx, r) => deck(cx) - 1.4 - 1.1 * r, color: 0xe6e0d2 });
  const BX = 58 - L / 2 - 3; br.group.position.set(BX, 0, BZ); scene.add(br.group);
  const posts = bridgeRail(br.group, br, 4, 1.25);
  const lions = new THREE.InstancedMesh(new THREE.SphereGeometry(0.2, 8, 6), toon(0xe9e3d6), posts.length);
  posts.forEach(([x, y, z], i) => lions.setMatrixAt(i, m4.makeTranslation(x, y + 1.25, z))); br.group.add(lions);
  // 金光穿洞：每个桥洞里一片会亮的金光
  const glowM = new THREE.MeshBasicMaterial({ color: 0xffb040, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  for (const h of br.holes) { const sh = new THREE.Shape(h.path.getPoints(24)); const gm = new THREE.Mesh(new THREE.ShapeGeometry(sh), glowM); gm.position.z = 0; br.group.add(gm); }
  const kuo = new THREE.Group(); kuo.position.set(72, 0.8, BZ + 4); scene.add(kuo);
  const kp = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.22, 0.22, 3.4, 8), toon(0xa8261c), 16); for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2, r = i % 2 ? 6 : 4; kp.setMatrixAt(i, m4.makeTranslation(Math.sin(a) * r, 1.7, Math.cos(a) * r)); } kuo.add(kp);
  const k1 = roundRoof({ R: 8, H: 2, rTop: 5, sides: 8, tile: TILE.yellow, finial: false }); k1.position.y = 3.4; kuo.add(k1);
  const k2 = roundRoof({ R: 6, H: 3.6, sides: 8, tile: TILE.yellow }); k2.position.y = 5.2; kuo.add(k2);
  const kb = new THREE.Mesh(new THREE.CylinderGeometry(5, 5, 1.8, 8), toon(0xa8261c)); kb.position.y = 4.4; kuo.add(kb); shadowy(kuo);
  // 湖上两条小船
  const boats = [0, 1].map(k => { const b = new THREE.Group(); const hull = new THREE.Mesh(new THREE.BoxGeometry(5, 0.8, 1.8), toon(0x8a3a1e)); hull.position.y = 0.2; b.add(hull);
    const roof = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.2, 2), toon(0xd8a03a)); roof.position.y = 1.9; b.add(roof);
    for (const x of [-1.1, 1.1]) for (const z of [-0.7, 0.7]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 1.4, 5), toon(0xa8261c)); p.position.set(x, 1.1, z); b.add(p); }
    shadowy(b); scene.add(b); return b; });

  // ---------- 铜牛 ----------
  const OX = V3(65, 0.8, 20);
  const ped = new THREE.Mesh(new THREE.BoxGeometry(3.6, 1, 5.6), marble({ color: 0xe2dccd })); ped.position.copy(OX).add(V3(0, 0.5, 0)); ped.castShadow = ped.receiveShadow = true; scene.add(ped);
  const guide = new Ox(); guide.root.position.copy(OX).add(V3(0, 1, 0)); guide.root.rotation.y = -Math.PI / 2; guide.root.scale.setScalar(1.05); scene.add(guide.root);
  const HEAD = OX.clone().add(V3(-1.45, 2.6, 0)), BACK = OX.clone().add(V3(0, 1.9, 0));

  // ---------- 镜头 ----------
  const self = { env, guide, pre: 4.5, post: 7, gaps: [0.6, 1.2, 1.2, 1.2, 1.4, 1.4] };
  const lineT = (k, t) => t - self.cues[k].at;
  const BC = V3(BX, 2, BZ);
  self.beats = [
    { card: '颐和园|皇家园林 · 昆明湖与万寿山', shot: (tb, u) => [V3(70 - u * 30, 34 - u * 8, 190 - u * 40), lerpV(V3(10, 20, -100), FXG, u)] },
    { card: '铜牛|卧在昆明湖东岸，镇守湖水', shot: (tb, u) => { const k = ease(u); return [lerpV(V3(55, 3.6, 26), V3(59.5, 3.0, 22.6), k), HEAD.clone().add(V3(0, -0.2, 0))]; } },
    { card: '1755 年|乾隆二十年铸造 · 背刻《金牛铭》八十字', shot: (tb, u) => { const a = -0.6 + u * 0.9; return [BACK.clone().add(V3(Math.sin(a) * 6.5, 3.6, Math.cos(a) * 6.5)), BACK.clone().add(V3(0, 0, 0.6))]; } },
    { card: '十七孔桥|长 150 米 · 冬至前后“金光穿洞”', blend: 2, shot: (tb, u, t) => {
      const lt = lineT(2, t);
      if (lt < 7) { const k = ease(ramp(lt, -0.7, 7)); return [V3(62 - k * 40, 4 + k * 2, 56 - k * 6), lerpV(V3(48, 2, BZ), BC, k)]; }
      return [V3(BX + 48, 2.2, BZ + 16), V3(BX - 30, 2.2, BZ - 4)];
    } },
    { card: '佛香阁 · 长廊|长廊 728 米，彩画一万四千余幅', blend: 1.6, shot: (tb, u, t) => {
      const lt = lineT(3, t);
      if (lt < 4) return [V3(30 - lt * 2, 12, -40), V3(0, 22, -172)];
      if (lt < 6.2) return [V3(26, 36, -126), FXG.clone().add(V3(0, 2, 0))];
      const k = ramp(lt, 6.2, 13); return [V3(-30 + k * 50, 3.4, -109), V3(-8 + k * 50, 2.8, -124)];
    } },
    { card: '1860 年|清漪园被英法联军焚毁，后重建并改称颐和园', shot: (tb, u) => { const a = 0.7 - u * 0.6; return [FXG.clone().add(V3(Math.sin(a) * 52, -6 + u * 4, 60 + Math.cos(a) * 8)), FXG.clone().add(V3(0, -4, 0))]; } },
    { card: '1998 年|颐和园列入《世界遗产名录》', shot: (tb, u) => { const k = ease(ramp(u, 0, 0.8)); return [lerpV(V3(55, 3.6, 6), V3(57.5, 3.2, 10), k), V3(63, 2.4, 25)]; } },
    { card: '颐和园|和铜牛一起看夕阳', shot: (tb, u) => [V3(68 + u * 20, 6 + u * 22, 6 + u * 25), V3(BX - 20 * u, 3 + u * 6, BZ - 30 * u)] },
  ];
  self.free = { target: OX.clone().add(V3(-2, 2, 4)), from: V3(48, 10, 32), min: 5, max: 300 };

  let lastT = 0;
  self.reset = () => { boats[0].position.set(-10, 0, 80); boats[1].position.set(20, 0, -40); };
  self.update = (t, b, dt) => {
    const i = b.i;
    // 时段：开头清晨，十七孔桥那句后半段转为夕阳，讲历史时阴天，最后是夕阳
    let glow = 0;
    if (i <= 2) env.setTime('golden', 'day', ease(ramp(t, 0, 8)));
    else if (i === 3) { const k = ease(ramp(lineT(2, t), 6.5, 8.5)); env.setTime('day', 'sunset', k); glow = k; }
    else if (i === 4) env.setTime('day');
    else if (i === 5) env.setTime('day', 'grey', ease(ramp(b.tb, 0, 2)));
    else env.setTime('golden', 'sunset', ease(ramp(t, self.cues[5].at - 1, self.end - 2)));
    if (b.free) env.setTime('sunset');
    glowM.opacity += ((glow ? 0.85 * glow * (0.85 + 0.15 * Math.sin(t * 3)) : 0) - glowM.opacity) * Math.min(1, dt * 3);
    // 船慢慢漂
    boats[0].position.x = -10 + Math.sin(t * 0.05) * 30; boats[0].position.z = 80 + Math.cos(t * 0.05) * 10; boats[0].rotation.y = t * 0.05;
    boats[1].position.x = 20 + Math.sin(t * 0.04 + 2) * 25; boats[1].position.z = -40 + Math.cos(t * 0.04) * 12; boats[1].rotation.y = -t * 0.04;
    boats.forEach(bt => { bt.position.y = Math.sin(t * 1.3 + bt.position.x) * 0.08; });
    // 铜牛的头转向镜头
    const lp = guide.root.worldToLocal(camera.position.clone()), want = Math.max(-0.9, Math.min(0.9, Math.atan2(lp.x, lp.z)));
    guide.turn += (want - guide.turn) * Math.min(1, dt * 2);
    guide.nod = i === 1 ? -0.15 * Math.sin(ramp(b.tb, 0.6, 1.6) * Math.PI) : 0;
    if (i === 3 && glow > 0.5 && Math.random() < 0.4) fx.emit(V3(BX + (Math.random() - 0.5) * 60, 1 + Math.random() * 3, BZ + 2.5), V3(0, 0.3, 1), 1.5, KIND.GOLD, 0.8);
    lastT = t;
  };
  self.score = (snd, T) => {
    const moo = (when) => { const c = snd.ctx, o = c.createOscillator(), f = c.createBiquadFilter(), g = c.createGain(); o.type = 'sawtooth';
      o.frequency.setValueAtTime(105, when); o.frequency.linearRampToValueAtTime(125, when + 0.3); o.frequency.linearRampToValueAtTime(88, when + 1.3);
      f.type = 'lowpass'; f.frequency.value = 700; o.connect(f).connect(g); g.gain.setValueAtTime(0.0001, when); g.gain.linearRampToValueAtTime(0.25, when + 0.2); g.gain.setValueAtTime(0.25, when + 0.9); g.gain.exponentialRampToValueAtTime(0.0001, when + 1.5);
      snd.out(g, snd.sfx, 0, 0.3); o.start(when); o.stop(when + 1.6); };
    moo(T(self.cues[0].at - 1.6));
    const c = self.cues; snd.gliss(T(c[2].at + 7.2), 5, 17, 0.06, 0.25); snd.sparkle(T(c[2].at + 8.2), 14, 0.14);
    snd.gong(T(c[4].at - 0.5), 0.35, 90);
  };
  self.reset();
  return self;
}
