// 故宫：太和殿屋脊上的行什，带大家看脊兽、太和殿和中轴线。
import * as THREE from 'three';
import { V3, toon, hall, terrace, redWall, hipRoof, trees, rng, paveTex, TILE, shadowy, ramp, ease, lerpV, pulse } from '../arch.js';
import { Env } from '../env.js';
import { Xingshi } from '../guides.js';
import { KIND } from '../fx.js';

// 脊兽：0 骑凤仙人，1 龙 … 9 斗牛，10 行什（静态）
function beast(k, mat) {
  const g = new THREE.Group(), A = (geo, x, y, z, m = mat) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = true; g.add(o); return o; };
  const S = r => new THREE.SphereGeometry(r, 12, 10), C = (r, h) => new THREE.ConeGeometry(r, h, 8);
  if (k === 0) { // 仙人骑凤
    A(S(0.2), 0, 0.18, 0).scale.set(0.8, 0.7, 1.3); A(C(0.05, 0.16), 0, 0.22, 0.3).rotation.x = Math.PI / 2;
    A(C(0.11, 0.36), 0, 0.52, -0.02); A(S(0.09), 0, 0.76, -0.02);
    return g;
  }
  A(S(0.2), 0, 0.2, -0.05).scale.set(0.85, 1, 1.1);           // 身
  const h = A(S(0.15), 0, 0.42, 0.12);                          // 头
  if (k === 1 || k === 9) for (const s of [-1, 1]) A(C(0.03, 0.18), s * 0.08, 0.58, 0.08).rotation.z = -s * 0.4; // 龙、斗牛的角
  if (k === 2) { A(C(0.05, 0.14), 0, 0.42, 0.3).rotation.x = Math.PI / 2; A(C(0.06, 0.22), 0, 0.6, 0.05); } // 凤：喙与冠
  if (k === 3 || k === 6) { const m = A(new THREE.TorusGeometry(0.15, 0.06, 6, 14), 0, 0.42, 0.08); } // 狮、狻猊：鬃毛
  if (k === 4) for (const s of [-1, 1]) { const w = A(new THREE.BoxGeometry(0.03, 0.2, 0.26), s * 0.2, 0.3, -0.05); w.rotation.z = s * 0.5; } // 天马：翅
  if (k === 5) A(new THREE.BoxGeometry(0.03, 0.18, 0.3), 0, 0.42, -0.12); // 海马：背鳍
  if (k === 7) { const t = A(C(0.1, 0.22), 0, 0.3, -0.3); t.rotation.x = -1.2; } // 狎鱼：鱼尾
  if (k === 8) A(C(0.035, 0.24), 0, 0.62, 0.12);                // 獬豸：独角
  if (k === 10) for (const s of [-1, 1]) { const w = A(new THREE.BoxGeometry(0.03, 0.22, 0.2), s * 0.18, 0.32, -0.12); w.rotation.z = s * 0.4; }
  return g;
}

export function build({ scene, camera, fx }) {
  const pave = paveTex().clone(); pave.repeat.set(260, 260); pave.needsUpdate = true;
  const env = new Env(scene, { groundTex: pave, hills: { north: true, dir: 0 }, seed: 5 });
  scene.fog.near = 200; scene.fog.far = 1100; env.shadowSize(45);
  const R = rng(7);

  // ---------- 三大殿 ----------
  const tz = -40, tt = terrace([{ w: 84, d: 130, h: 1.5 }, { w: 78, d: 124, h: 1.4 }, { w: 72, d: 118, h: 1.3 }]);
  tt.group.position.z = tz; scene.add(tt.group); const Y = tt.top;
  const taihe = hall({ w: 30, d: 15, h: 5, ov: 2.4, roofH: 4.6, double: true, cols: [11, 5] });
  taihe.group.position.set(0, Y, 0); scene.add(taihe.group);
  const zhonghe = hall({ w: 11, d: 11, h: 4, ov: 1.8, roofH: 4.2, cols: [5, 5] }); zhonghe.group.position.set(0, Y, -30); scene.add(zhonghe.group);
  const baohe = hall({ w: 25, d: 12, h: 4.4, ov: 2, roofH: 4, double: true, cols: [9, 5] }); baohe.group.position.set(0, Y, -58); scene.add(baohe.group);

  // ---------- 太和门、廊庑、午门 ----------
  const gateT = terrace([{ w: 40, d: 18, h: 1.5 }]); gateT.group.position.z = 110; scene.add(gateT.group);
  const gate = hall({ w: 26, d: 10, h: 4.4, ov: 1.8, roofH: 4, double: true, cols: [9, 3] }); gate.group.position.set(0, 1.5, 110); scene.add(gate.group);
  for (const s of [-1, 1]) {
    const c = hall({ w: 120, d: 6, h: 3.4, ov: 1.2, roofH: 2.2, lite: true }); c.group.position.set(s * 50, 0.3, 48); c.group.rotation.y = s * -Math.PI / 2; scene.add(c.group);
    const w = redWall(36, 5); w.position.set(s * 32, 0, 110); scene.add(w);
  }
  // 午门：红色城台上的重檐大殿，两翼向南伸出
  const wu = new THREE.Group(); wu.position.z = 205; scene.add(wu);
  const base = new THREE.Mesh(new THREE.BoxGeometry(72, 8, 16), toon(0x9e2a1e)); base.position.y = 4; wu.add(base);
  for (const x of [-7, 0, 7]) { const d = new THREE.Mesh(new THREE.PlaneGeometry(x ? 3 : 4, x ? 4.5 : 5.5), toon(0x2a1a14)); d.position.set(x, x ? 2.25 : 2.75, 8.02); wu.add(d); }
  const wuh = hall({ w: 34, d: 12, h: 4, ov: 2, roofH: 4.2, double: true, cols: [9, 5] }); wuh.group.position.y = 8; wu.add(wuh.group);
  for (const s of [-1, 1]) {
    const arm = new THREE.Mesh(new THREE.BoxGeometry(10, 8, 46), toon(0x9e2a1e)); arm.position.set(s * 31, 4, 23); wu.add(arm);
    const lang = hall({ w: 6, d: 40, h: 2.8, ov: 1, roofH: 1.8, lite: true }); lang.group.position.set(s * 31, 8, 23); wu.add(lang.group);
    for (const z of [3, 44]) { const p = hall({ w: 7, d: 7, h: 3, ov: 1.4, roofH: 3.2, lite: true }); p.group.position.set(s * 31, 8, z); wu.add(p.group); }
  }
  shadowy(wu);

  // ---------- 紫禁城城墙、角楼、东西六宫的屋顶海 ----------
  const W = 190, NZ = -300, SZ = 205;
  for (const [x, z, len, rot] of [[0, NZ, W * 2, 0], [-W, (NZ + SZ) / 2, SZ - NZ, Math.PI / 2], [W, (NZ + SZ) / 2, SZ - NZ, Math.PI / 2], [-(W + 36) / 2 - 18, SZ, W - 36 - 36, 0], [(W + 36) / 2 + 18, SZ, W - 36 - 36, 0]]) {
    const w = redWall(len, 7, { thick: 3 }); w.position.set(x, 0, z); w.rotation.y = rot; scene.add(w);
  }
  for (const [x, z] of [[-W, NZ], [W, NZ], [-W, SZ], [W, SZ]]) { // 角楼：十字交叉的屋顶
    const g = new THREE.Group(); g.position.set(x, 7, z); scene.add(g);
    const body = new THREE.Mesh(new THREE.BoxGeometry(8, 3.5, 8), toon(0xa8261c)); body.position.y = 1.75; g.add(body);
    for (const r of [0, Math.PI / 2]) { const h = hipRoof({ a: 7, b: 3.2, H: 2.6, lite: true, nu: 10, nv: 6 }); h.group.position.y = 3.5; h.group.rotation.y = r; g.add(h.group); }
    const top = hipRoof({ a: 2.6, b: 2.6, H: 2.6, nu: 8, nv: 5 }); top.group.position.y = 5.6; g.add(top.group); shadowy(g);
  }
  const fill = [];
  for (const sx of [-1, 1]) for (let z = -270; z < 180; z += 34) for (const x of [80, 115, 150]) {
    if (R() < 0.2) continue;
    const w = 12 + R() * 10, d = 7 + R() * 4, h = hall({ w, d, h: 3 + R(), ov: 1.4, roofH: 2.4 + R() * 1.2, lite: true });
    h.group.position.set(sx * (x + R() * 6), 0, z + R() * 6); scene.add(h.group); fill.push(h.group);
    const yard = redWall(w + 10, 2.6, { thick: 0.6 }); yard.position.set(h.group.position.x, 0, h.group.position.z + d / 2 + 7); scene.add(yard);
  }
  // 后三宫一线（乾清宫等）
  for (const [z, w] of [[-115, 24], [-145, 12], [-170, 22]]) { const h = hall({ w, d: 11, h: 4, ov: 1.8, roofH: 3.6, lite: true }); h.group.position.set(0, 1, z); scene.add(h.group); }
  // 景山与万春亭
  const hill = new THREE.Mesh(new THREE.ConeGeometry(70, 26, 24, 4), toon(0x4f7f45)); hill.position.set(0, 12, -380); scene.add(hill);
  const pav = hall({ w: 6, d: 6, h: 2.6, ov: 1.6, roofH: 3.6, double: true, cols: [3, 3] }); pav.group.position.set(0, 25, -380); scene.add(pav.group);
  const T = []; for (let i = 0; i < 160; i++) { const a = R() * Math.PI * 2, r = 20 + R() * 45; T.push([Math.sin(a) * r, 26 * (1 - r / 70) - 1, -380 + Math.cos(a) * r * 0.9, 2 + R() * 1.5]); }
  scene.add(trees(T, 'round', 0x3f7a3a));
  const out = []; for (let i = 0; i < 220; i++) { const x = (R() - 0.5) * 900, z = (R() - 0.5) * 900; if (Math.abs(x) < W + 20 && z > NZ - 20 && z < SZ + 60) continue; out.push([x, 0, z, 2 + R() * 2]); }
  scene.add(trees(out, 'round'));
  // 中轴线：一条会亮起来的金线
  const axisM = new THREE.MeshBasicMaterial({ color: 0xffd36a, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
  const axis = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 620), axisM); axis.rotation.x = -Math.PI / 2; axis.position.set(0, Y + 0.06, -60); scene.add(axis);
  const axis2 = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 300), axisM); axis2.rotation.x = -Math.PI / 2; axis2.position.set(0, 0.05, 120); scene.add(axis2);

  // ---------- 屋脊上的走兽与行什 ----------
  scene.updateMatrixWorld(true);
  const roof = taihe.top, rg = roof.group;
  const hipCurve = i => new THREE.CatmullRomCurve3(roof.hips[i].map(p => rg.localToWorld(p.clone())));
  const hip = hipCurve(0), HL = hip.getLength(); // 东南角那条戗脊，从翼角往上
  const onHip = (c, d) => { const L = c.getLength(), u = Math.min(1, d / L); return { p: c.getPointAt(u), tan: c.getTangentAt(u) }; };
  const beastMats = [], SP = 0.52;
  for (let hi = 0; hi < 4; hi++) {
    const c = hipCurve(hi);
    for (let k = 0; k < (hi === 0 ? 10 : 11); k++) {
      const m = toon(k === 0 ? 0xd8a23a : 0xe0a22a, { emissive: 0xffc040, emissiveIntensity: 0 }); if (hi === 0) beastMats.push(m);
      const b = beast(k, m), { p, tan } = onHip(c, 0.45 + k * SP);
      b.position.copy(p).add(V3(0, 0.12, 0)); b.rotation.y = Math.atan2(-tan.x, -tan.z); b.scale.setScalar(0.85); scene.add(b);
    }
  }
  const guide = new Xingshi(); guide.root.scale.setScalar(0.85); scene.add(guide.root);
  const spot = onHip(hip, 0.45 + 10 * SP + 0.1), ROOF = spot.p.clone().add(V3(0, 0.08, 0));
  const out45 = V3(1, 0, 1).normalize(), side = V3(-1, 0, 1).normalize();
  const GROUND = V3(9, Y, 13);
  const corner = hip.getPointAt(0);

  // ---------- 镜头与动作 ----------
  const self = { env, guide, pre: 4, post: 7, gaps: [0.6, 1, 1, 1.2, 1.2, 1.2, 1.2] };
  const lineT = (k, t) => t - self.cues[k].at; // 第 k 句台词开始后的时间
  const NAMES_AT = [1.24, 2.72, 3.26, 3.84, 4.63, 5.38, 6.12, 6.86, 7.64, 8.51, 9.83];
  const flyPath = new THREE.CatmullRomCurve3([ROOF.clone(), ROOF.clone().add(V3(2, 3, 4)), V3(11, Y + 4, 15), GROUND.clone()]);
  const axisPath = new THREE.CatmullRomCurve3([V3(0, 42, 250), V3(0, 34, 160), V3(0, 30, 70), V3(0, 30, -10), V3(0, 32, -90)]);
  self.beats = [
    { card: '故宫|明清两代的皇宫 · 紫禁城', shot: (tb, u) => [V3(30 - u * 12, 70 - u * 10, 330 - u * 40), V3(0, 6, 40 - u * 20)] },
    { shot: (tb, u) => { const k = ease(ramp(u, 0.15, 0.85)); return [lerpV(V3(6, 3, 55), ROOF.clone().addScaledVector(out45, 5.5).add(V3(-1.5, 0.6, 0)), k), lerpV(ROOF.clone().add(V3(0, -2, 0)), ROOF.clone().add(V3(0, 0.6, 0)), k)]; } },
    { card: '10 只|太和殿戗脊上的走兽，全国最多', blend: 2.5, shot: (tb, u, t) => {
      const lt = lineT(1, t); let k = 0; while (k < 10 && lt > NAMES_AT[k + 1] - 0.2) k++;
      const d = 0.45 + Math.min(k, 10) * SP, { p } = onHip(hip, d);
      return [p.clone().addScaledVector(side, 3.2).addScaledVector(out45, 1.2).add(V3(0, 1.2, 0)), p.clone().add(V3(0, 0.35, 0))];
    } },
    { card: '行什|猴面 · 双翼 · 手持金刚宝杵', shot: (tb, u) => { const a = -0.5 + u * 0.7; return [ROOF.clone().add(V3(Math.sin(a + 0.8) * 2.6, 0.9, Math.cos(a + 0.8) * 2.6)), ROOF.clone().add(V3(0, 0.55, 0))]; } },
    { card: '1420 年|明永乐十八年建成 · 明清共 24 位皇帝', shot: (tb, u) => { const a = 0.9 - u * 0.5; return [V3(Math.sin(a) * 150, 85, -30 + Math.cos(a) * 150), V3(0, 0, -50)]; } },
    { card: '太和殿|面阔十一间 · 现存最大的木结构大殿', blend: 2.5, shot: (tb, u, t) => { const g = guide.root.position, k = ease(ramp(tb, 3.8, 6.5));
      return [lerpV(V3(24, Y + 4, 44), V3(14, Y + 1.8, 24), k), lerpV(g.clone().lerp(V3(0, Y + 8, 0), 0.5), lerpV(g.clone().add(V3(0, 0.6, 0)), V3(-2, Y + 7, 0), 0.55), k)]; } },
    { card: '中轴线|太和殿、中和殿、保和殿一线排开', blend: 1.5, shot: (tb, u) => { const p = axisPath.getPointAt(ease(u)); return [p.clone().add(V3(15, 4, 26)), p.clone().add(V3(0, -20, -32))]; } },
    { card: '2024 年|北京中轴线列入《世界遗产名录》', shot: (tb, u) => { const k = ease(ramp(u, 0.25, 1)); return [lerpV(ROOF.clone().addScaledVector(out45, 4).add(V3(-2, 0.8, 0)), V3(48, 22, 70), k), lerpV(ROOF.clone().add(V3(0, 0.6, 0)), V3(0, Y + 6, 0), k)]; } },
    { card: '故宫|跟着行什，抬头看屋脊', shot: (tb, u) => [V3(48 + u * 20, 22 + u * 20, 70 + u * 40), V3(0, Y + 6 - u * 2, -u * 10)] },
  ];
  self.free = { target: V3(0, Y + 6, 0), from: V3(45, 25, 65), min: 8, max: 260 };

  let fired = new Set();
  const once = (key, fn) => { if (!fired.has(key)) { fired.add(key); fn(); } };
  self.reset = () => { fired = new Set(); guide.root.position.copy(ROOF); };
  self.update = (t, b, dt) => {
    const i = b.i;
    // 光线：前半段明亮正午，最后两段转为金色斜阳
    if (i >= 7) env.setTime('day', 'golden', ease(ramp(t, self.cues[6].at - 1, self.end))); else env.setTime('day');
    guide.wave = 0; guide.flap = 0; guide.raise = 0; guide.glow = 0; guide.bob = 1;
    let pos = ROOF.clone(), look = camera.position;
    if (i === 1) guide.wave = ease(ramp(b.tb, 0.8, 1.4)) * (1 - ease(ramp(b.tb, 5, 5.6)));
    if (i === 2) { // 依次点名：被点到的走兽发金光
      const lt = lineT(1, t); beastMats.forEach((m, k) => { m.emissiveIntensity = pulse(lt, NAMES_AT[k], 1.4) * 0.9; });
      if (lt > NAMES_AT[10]) { guide.wave = 1; }
    } else beastMats.forEach(m => { m.emissiveIntensity *= 0.9; });
    if (i === 3) { guide.flap = ease(ramp(b.tb, 2.5, 3)) * (1 - ease(ramp(b.tb, 4.5, 5))); guide.raise = ease(ramp(b.tb, 5, 5.6)); guide.glow = guide.raise * (0.6 + 0.4 * Math.sin(t * 8));
      if (guide.raise > 0.9 && Math.random() < 0.5) fx.emit(guide.vajra.getWorldPosition(V3(0, 0, 0)), new THREE.Vector3().randomDirection().multiplyScalar(1.2).add(V3(0, 0.6, 0)), 0.9, KIND.GOLD, 0.6); }
    if (i === 4) look = V3(0, Y, 0);
    if (i === 5) { // 从屋脊飞下到月台
      const k = ease(ramp(b.tb, 0.4, 3.6)); pos = flyPath.getPointAt(k); guide.flap = k > 0 && k < 1 ? 1 : 0;
      if (k < 1) look = flyPath.getPointAt(Math.min(1, k + 0.05)).add(V3(0, 0, 0.01)); guide.wave = k >= 1 ? ease(ramp(b.tb, 4, 4.5)) * 0.8 : 0;
      once('land', () => {}); if (k >= 1) once('landfx', () => fx.burst(GROUND.clone().add(V3(0, 0.3, 0)), 50, 2.5, 0.8, KIND.GOLD, 0.7, 0.5));
    }
    if (i === 6) { // 沿中轴线飞在镜头前面
      const p = axisPath.getPointAt(ease(b.u)); pos = p.clone().add(V3(12, 1.5, 17)); guide.flap = 1; look = p.clone().add(V3(0, -3, -20));
      axisM.opacity = 0.75 * ease(ramp(b.tb, 0.5, 2));
    } else axisM.opacity *= 0.96;
    if (i >= 7) { pos = ROOF.clone(); guide.wave = i === 7 ? ease(ramp(b.tb, 6.5, 7)) : 0.6 + 0.4 * Math.sin(t * 2); }
    if (b.free) { pos = GROUND.clone(); guide.wave = 0.5 + 0.5 * Math.sin(t * 1.5); look = camera.position; }
    if (i === 6 || i === 5) guide.root.position.lerp(pos, 1 - Math.exp(-dt * 12)); else guide.root.position.copy(pos);
    guide.face(look);
  };
  self.score = (snd, T) => {
    const c = self.cues;
    NAMES_AT.forEach((a, k) => snd.bell(T(c[1].at + a), 440 * Math.pow(2, [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24][k] / 12), 0.12, 0.3));
    snd.whoosh(T(c[2].at - 0.7 + 2.5), 0.8, 900, 3000, 0.25); snd.sparkle(T(c[2].at - 0.7 + 5), 10, 0.15);
    snd.whoosh(T(c[4].at - 0.7 + 0.4), 3, 400, 1800, 0.3);
    snd.whoosh(T(c[5].at - 0.7), 2.5, 300, 1200, 0.25);
  };
  self.reset();
  return self;
}
