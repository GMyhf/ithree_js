// 长城（八达岭）：一块印着年份的明代城砖，讲长城的由来、八达岭、敌楼与垛口、烽火台和明长城的长度。
import * as THREE from 'three';
import { SimplexNoise } from 'three/addons/math/SimplexNoise.js';
import { V3, toon, trees, rng, ashlarSet, paveSet, triplanar, shadowy, ramp, ease, lerpV, pulse, canvasTex } from '../arch.js';
import { Env } from '../env.js';
import { Brick } from '../guides.js';
import { KIND } from '../fx.js';

export function build({ scene, camera, fx }) {
  const env = new Env(scene, { ground: 0x7a6e4e, hills: { north: false }, seed: 29 });
  scene.fog.near = 260; scene.fog.far = 1500; env.shadowSize(55);
  const R = rng(19), N = new SimplexNoise({ random: rng(77) });

  // ---------- 长城的走向：沿山脊起伏 ----------
  const P = []; let s = 0;
  for (let x = -470; x <= 470; x += 4) { const z = 55 * Math.sin(x / 95) + 22 * Math.sin(x / 38 + 1.3); if (P.length) s += Math.hypot(x - P[P.length - 1].x, z - P[P.length - 1].z); P.push({ x, z, s }); }
  const alt = s => 44 + 19 * Math.sin(s / 85) + 8 * Math.sin(s / 29 + 2);
  P.forEach(p => { p.y = alt(p.s); p.deck = p.y + 3.2; });
  // 地形：沿城墙是一道山脊，两侧往下落；远处是起伏的群山
  const fbm = (x, z) => N.noise(x / 260, z / 260) * 0.6 + N.noise(x / 110, z / 110) * 0.3 + N.noise(x / 45, z / 45) * 0.1;
  const sm = (a, b, x) => { const k = Math.max(0, Math.min(1, (x - a) / (b - a))); return k * k * (3 - 2 * k); };
  function H(x, z) {
    let d = 1e9, A = 40;
    for (let i = 0; i < P.length; i += 2) { const dd = (P[i].x - x) ** 2 + (P[i].z - z) ** 2; if (dd < d) { d = dd; A = P[i].y; } }
    d = Math.sqrt(d);
    const ridge = A / (1 + (Math.max(0, d - 2.5) / 55) ** 2), mtn = 105 * Math.max(0, fbm(x, z) + 0.12) * sm(30, 160, d);
    return Math.max(ridge, mtn) + (5 * N.noise(x / 30, z / 30) + 2 * N.noise(x / 11, z / 11)) * sm(5, 20, d) - 0.6 * sm(0, 4, d) * 0;
  }
  const SZ = 1300, SEG = 230, tg = new THREE.PlaneGeometry(SZ, SZ, SEG, SEG); tg.rotateX(-Math.PI / 2);
  const tp = tg.attributes.position, col = new Float32Array(tp.count * 3), hs = new Float32Array(tp.count);
  for (let i = 0; i < tp.count; i++) { const h = H(tp.getX(i), tp.getZ(i)); tp.setY(i, h); hs[i] = h; }
  tg.computeVertexNormals();
  // 秋天的山：绿、黄、橙、红斑驳，陡处露出岩石
  const C = { g: new THREE.Color(0x5b7436), o: new THREE.Color(0xb7772e), r: new THREE.Color(0x9a3d24), y: new THREE.Color(0xb59a3a), rock: new THREE.Color(0x8a8378) }, c = new THREE.Color();
  for (let i = 0; i < tp.count; i++) {
    const x = tp.getX(i), z = tp.getZ(i), ny = tg.attributes.normal.getY(i), n1 = N.noise(x / 70, z / 70), n2 = N.noise(x / 23 + 5, z / 23);
    c.copy(C.g).lerp(C.y, sm(-0.2, 0.4, n1)).lerp(C.o, sm(0.1, 0.6, n2) * 0.8).lerp(C.r, sm(0.35, 0.8, n1 * 0.6 + n2 * 0.6) * 0.7).lerp(C.rock, sm(0.82, 0.62, ny));
    c.multiplyScalar(0.85 + 0.15 * N.noise(x / 6, z / 6)); col.set([c.r, c.g, c.b], i * 3);
  }
  tg.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const grit = canvasTex('grit', 256, 256, (g, w, h) => { g.fillStyle = '#c8c8c8'; g.fillRect(0, 0, w, h); const r = rng(3); for (let i = 0; i < 9000; i++) { const v = 150 + r() * 105 | 0; g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(r() * w, r() * h, 1 + r() * 3, 1 + r() * 3); } });
  const terrain = new THREE.Mesh(tg, triplanar(toon(0xffffff, { vertexColors: true, map: grit, roughness: 0.95 }), 1 / 9)); terrain.receiveShadow = true; scene.add(terrain);

  // ---------- 城墙 ----------
  const brickS = ashlarSet('#8f8a80', 64, 22), brickM = triplanar(toon(0xffffff, { map: brickS.map, roughness: 0.92 }), 1 / 1.4);
  const deckM = triplanar(toon(0xffffff, { map: paveSet('#a39d90', 8).map, roughness: 0.9 }), 1 / 3);
  const merlonM = triplanar(toon(0xffffff, { map: brickS.map, roughness: 0.92, emissive: 0xffb040, emissiveIntensity: 0 }), 1 / 1.4);
  const n = P.length - 1, body = [], deck = [], par = [], mer = [], m4 = new THREE.Matrix4(), up0 = V3(0, 1, 0);
  for (let i = 0; i < n; i++) {
    const a = P[i], b = P[i + 1], dx = b.x - a.x, dz = b.z - a.z, dy = b.deck - a.deck, lh = Math.hypot(dx, dz), L = Math.hypot(lh, dy);
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.atan2(dy, lh), Math.atan2(dx, dz), 0, 'YXZ'));
    const up = up0.clone().applyQuaternion(q), lat = V3(1, 0, 0).applyQuaternion(q), mid = V3((a.x + b.x) / 2, (a.deck + b.deck) / 2, (a.z + b.z) / 2);
    body.push(m4.clone().compose(mid.clone().addScaledVector(up, -5), q, V3(3.9, 10, L + 0.35)));
    deck.push(m4.clone().compose(mid.clone().addScaledVector(up, -0.1), q, V3(3.5, 0.24, L + 0.12)));
    par.push(m4.clone().compose(mid.clone().addScaledVector(lat, 1.72).addScaledVector(up, 0.5), q, V3(0.36, 1.0, L + 0.06)));
    par.push(m4.clone().compose(mid.clone().addScaledVector(lat, -1.72).addScaledVector(up, 0.42), q, V3(0.34, 0.85, L + 0.06)));
    const qy = new THREE.Quaternion().setFromAxisAngle(up0, Math.atan2(dx, dz)), k = Math.max(1, Math.round(L / 1.45));
    for (let j = 0; j < k; j++) { const u = (j + 0.5) / k, p = V3(a.x + dx * u, a.deck + dy * u, a.z + dz * u).addScaledVector(lat, 1.72); p.y += 1.42; mer.push(m4.clone().compose(p, qy, V3(0.36, 0.85, 0.82))); }
  }
  const IM = (list, mat) => { const im = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), mat, list.length); list.forEach((m, i) => im.setMatrixAt(i, m)); im.castShadow = im.receiveShadow = true; scene.add(im); return im; };
  IM(body, brickM); IM(deck, deckM); IM(par, brickM); IM(mer, merlonM);
  const at = (f) => { const i = Math.max(0, Math.min(n - 1, Math.floor(f))), u = f - i, a = P[i], b = P[i + 1]; return V3(a.x + (b.x - a.x) * u, a.deck + (b.deck - a.deck) * u, a.z + (b.z - a.z) * u); };
  const dirAt = f => { const i = Math.max(0, Math.min(n - 1, Math.floor(f))); return V3(P[i + 1].x - P[i].x, 0, P[i + 1].z - P[i].z).normalize(); };

  // ---------- 敌楼：方形砖楼，四面开券窗，顶上一圈垛口 ----------
  const dark = toon(0x17120e, { roughness: 1 });
  const archG = (w, h) => { const s = new THREE.Shape(); s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0); s.lineTo(w / 2, h - w / 2); s.absarc(0, h - w / 2, w / 2, 0, Math.PI, false); s.lineTo(-w / 2, 0); return new THREE.ShapeGeometry(s, 12); };
  const winG = archG(1.0, 1.7), doorG = archG(1.6, 2.6), towers = [];
  for (let i = 8; i < n - 4; i += 17) {
    const p = at(i), d = dirAt(i), g = new THREE.Group(); g.position.copy(p); g.rotation.y = Math.atan2(d.x, d.z); scene.add(g);
    const tb = new THREE.Mesh(new THREE.BoxGeometry(9, 16, 9), brickM); tb.position.y = -1.6; g.add(tb);
    const cor = new THREE.Mesh(new THREE.BoxGeometry(9.5, 0.35, 9.5), toon(0x9a958a, { roughness: 0.9 })); cor.position.y = 6.5; g.add(cor);
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(9.3, 1.4, 9.3), triplanar(toon(0xffffff, { map: ashlarSet('#b3ab98', 64, 32).map, roughness: 0.9 }), 1 / 2.4)); plinth.position.y = -0.4; g.add(plinth);
    for (const sx of [-1, 1]) { // 侧面（朝山谷）三个券窗；前后两面一门两窗
      for (const k of [-2.6, 0, 2.6]) { const w = new THREE.Mesh(winG, dark); w.position.set(sx * 4.52, 2.4, k); w.rotation.y = sx * Math.PI / 2; g.add(w); }
      const dr = new THREE.Mesh(doorG, dark); dr.position.set(0, 0, sx * 4.52); if (sx < 0) dr.rotation.y = Math.PI; g.add(dr);
      for (const k of [-2.8, 2.8]) { const w = new THREE.Mesh(winG, dark); w.position.set(k, 2.4, sx * 4.52); if (sx < 0) w.rotation.y = Math.PI; g.add(w); }
    }
    const ml = []; for (let k = 0; k < 7; k++) { const u = -4.3 + k * 1.43; ml.push([u, 4.4], [u, -4.4], [4.4, u], [-4.4, u]); }
    for (const [x, z] of ml) { const m = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.9, 0.75), merlonM); m.position.set(x, 7.1, z); g.add(m); }
    shadowy(g); towers.push(g);
  }

  // ---------- 远山上的烽火台 ----------
  const beacons = [];
  for (const x of [-260, -170, -80, 20, 110, 200, 290]) {
    let best = null; for (let k = 0; k < 120; k++) { const px = x + (R() - 0.5) * 70, pz = -190 + 50 * Math.sin(x / 70) + (R() - 0.5) * 70, h = H(px, pz); if (!best || h > best.y) best = V3(px, h, pz); }
    const g = new THREE.Group(); g.position.copy(best); g.scale.setScalar(1.5); scene.add(g);
    const tb = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 3.4, 9, 8), brickM); tb.position.y = 2.5; g.add(tb);
    const ml = []; for (let k = 0; k < 8; k++) { const a = k / 8 * Math.PI * 2, m = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.8, 0.5), brickM); m.position.set(Math.sin(a) * 2.4, 7.4, Math.cos(a) * 2.4); m.rotation.y = a; g.add(m); }
    shadowy(g); beacons.push({ p: best.clone().add(V3(0, 11.4, 0)), on: 0 });
  }

  // ---------- 树：秋天的山坡 ----------
  const pal = [[0x4f7a3a, []], [0xc0702c, []], [0xa33f24, []], [0xc49a35, []]];
  for (let i = 0; i < 4200 && pal.reduce((a, p) => a + p[1].length, 0) < 1900; i++) {
    const x = (R() - 0.5) * 900, z = (R() - 0.5) * 700, h = H(x, z);
    let d = 1e9; for (let k = 0; k < P.length; k += 3) d = Math.min(d, Math.hypot(P[k].x - x, P[k].z - z)); if (d < 9) continue;
    const nv = N.noise(x / 70, z / 70) + N.noise(x / 23 + 5, z / 23) * 0.6, kind = nv > 0.5 ? 2 : nv > 0.15 ? 1 : nv > -0.2 ? 3 : 0;
    pal[kind][1].push([x, h - 0.4, z, 1.1 + R() * 0.9]);
  }
  pal.forEach(([c, l]) => l.length && scene.add(trees(l, 'round', c)));

  // ---------- 历史的金线：沿城墙一路画过去 ----------
  const curve = new THREE.CatmullRomCurve3(P.filter((p, i) => i % 2 === 0).map(p => V3(p.x, p.deck + 2.2, p.z)));
  const lineG = new THREE.TubeGeometry(curve, 900, 0.5, 6), lineM = new THREE.MeshBasicMaterial({ color: 0xffcf5a, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
  const line = new THREE.Mesh(lineG, lineM); scene.add(line); const lineN = lineG.index.count;

  // ---------- 城砖 ----------
  const GI = 116.4, guide = new Brick(); guide.root.scale.setScalar(1.15); scene.add(guide.root);
  const G = at(GI), GD = dirAt(GI), GL = V3(GD.z, 0, -GD.x); // GL：向墙外一侧（垛口那边）
  const TW = towers.reduce((b, t) => (t.position.distanceTo(G) < b.position.distanceTo(G) ? t : b));

  // ---------- 镜头 ----------
  const self = { env, guide, pre: 4, post: 7, gaps: [0.6, 1, 1.1, 1.1, 1.2, 1.2, 1.2] };
  const lineT = (k, t) => t - self.cues[k].at;
  const W = (k, s) => self.cues[k].dur * self.cues[k].text.indexOf(s) / self.cues[k].text.length;
  const side = (f, o, h) => at(f).addScaledVector(V3(dirAt(f).z, 0, -dirAt(f).x), o).add(V3(0, h, 0));
  self.beats = [
    { card: '长城|八达岭 · 明代长城', shot: (tb, u) => [side(70 + u * 30, -80, 60 - u * 10), at(105 + u * 10).add(V3(0, 4, 0))] },
    { card: '城砖|明代城砖上常印着烧造的年份和地方', shot: (tb, u) => { const k = ease(ramp(tb, 0, 2)); return [G.clone().addScaledVector(GD, 3.2 - k * 0.6).addScaledVector(GL, -0.9).add(V3(0, 2.6 - k * 0.6, 0)), G.clone().add(V3(0, 0.5, 0))]; } },
    { card: (tb, t) => lineT(1, t) < W(1, '秦始皇') ? '春秋战国|两千多年前开始修筑长城' : '秦始皇|统一六国后把各国长城连起来 · 号称万里长城', blend: 1.5, shot: (tb, u) => [side(GI - 10 - u * 20, -120, 75 + u * 10), at(GI + 20 - u * 30).add(V3(0, -5, 0))] },
    { card: '八达岭|明代修建 · 墙顶宽约 5.8 米 · 能五马并骑', blend: 2.5, shot: (tb, u) => { const f = GI - 7 + u * 5; return [at(f).add(V3(0, 1.9, 0)), at(f + 6).add(V3(0, 1.4, 0))]; } },
    { card: (tb, t) => lineT(3, t) < W(3, '墙边') ? '敌楼|士兵驻守、存放兵器' : '垛口|墙上凹凸的口子 · 用来瞭望和射箭', blend: 2, shot: (tb, u, t) => {
      if (lineT(3, t) < W(3, '墙边') - 0.4) return [TW.position.clone().addScaledVector(GL, -26).addScaledVector(GD, 14).add(V3(0, 4, 0)), TW.position.clone().add(V3(0, 3, 0))];
      const f = GI + 3; return [at(f).addScaledVector(GL, -1.0).add(V3(0, 2.0, 0)), at(f + 4).addScaledVector(GL, 1.7).add(V3(0, 1.2, 0))];
    } },
    { card: '烽火台|白天燃烟 · 夜里举火 · 一台接一台传递军情', blend: 1.5, shot: (tb, u) => [G.clone().addScaledVector(GL, -2).add(V3(0, 5 + u * 2, 0)), V3(20 - u * 40, 60, -200)] },
    { card: '8851.8 公里|明长城 · 东起辽宁虎山 · 西至甘肃嘉峪关', shot: (tb, u) => [side(GI + 40 - u * 20, -180 - u * 160, 140 + u * 160), at(GI).add(V3(0, -30, 0))] },
    { card: '1987 年|长城列入《世界遗产名录》', shot: (tb, u) => [G.clone().addScaledVector(GD, 3.4).addScaledVector(GL, -1.2).add(V3(0, 2.0, 0)), G.clone().add(V3(0, 0.6, 0))] },
    { card: '长城|不到长城非好汉', shot: (tb, u) => { const k = ease(ramp(tb, 0.8, 6)); return [lerpV(G.clone().addScaledVector(GD, 3.4).add(V3(0, 2, 0)), side(GI + 30, -60, 45), k), lerpV(G.clone().add(V3(0, 0.6, 0)), at(GI - 20), k)]; } },
  ];
  self.free = { target: G.clone().add(V3(0, 0.8, 0)), from: G.clone().addScaledVector(GD, 12).addScaledVector(GL, -10).add(V3(0, 6, 0)), min: 3, max: 350 };

  let gf = GI, smokeT = 0;
  self.reset = () => { gf = GI; beacons.forEach(b => b.on = 0); };
  self.update = (t, b, dt) => {
    const i = b.i;
    if (i === 5) env.setTime('golden', 'sunset', ease(ramp(b.tb, 0, 2.5)));
    else if (i >= 6 || b.free) env.setTime('golden'); else env.setTime('day');
    // 城砖：讲八达岭时沿着城墙往前蹦，最后又蹦回来
    const lt2 = lineT(2, t);
    gf = i === 3 ? GI - 4.5 + ease(ramp(lt2, -0.3, self.cues[2].dur)) * 5.5 : GI;
    guide.root.position.copy(at(gf)); guide.hop = i === 3 || i === 7 ? 1 : 0;
    guide.wave = i === 1 ? ramp(b.tb, 0.6, 1.2) * (1 - ramp(b.tb, 3.2, 3.8)) : i === 8 ? ramp(b.tb, 0.4, 1) : 0;
    guide.proud = i === 6 ? 1 : 0;
    if (i === 5) guide.face(V3(0, 60, -200)); else guide.face(camera.position);
    // 望烽火台时用长焦
    const zoom = i === 5 ? 1 + 0.9 * ease(ramp(b.tb, 0.5, 3)) : 1; if (Math.abs(camera.zoom - zoom) > 1e-4) { camera.zoom = zoom; camera.updateProjectionMatrix(); }
    // 金线
    const lt1 = lineT(1, t);
    lineM.opacity = i === 2 ? 0.9 * (1 - ramp(b.u, 0.9, 1)) : 0; lineG.setDrawRange(0, Math.floor(ease(ramp(lt1, -0.5, W(1, '连起来') + 1.2)) * lineN / 3) * 3);
    // 垛口亮一下
    const lt3 = lineT(3, t); merlonM.emissiveIntensity = i === 4 ? 0.45 * pulse(lt3, W(3, '垛口'), 2.2) : 0;
    // 烽火：一座接一座点燃
    const lt4 = lineT(4, t), order = [...beacons].sort((a, c) => a.p.distanceTo(G) - c.p.distanceTo(G));
    order.forEach((bc, k) => { bc.on = i >= 5 && i <= 6 ? ramp(lt4, W(4, '一座接一座') - 1 + k * 0.55, W(4, '一座接一座') - 0.6 + k * 0.55) : 0; });
    smokeT -= dt;
    for (const bc of beacons) if (bc.on > 0) {
      for (let k = 0; k < 3; k++) fx.emit(bc.p.clone().add(V3((Math.random() - 0.5) * 1.6, 0, (Math.random() - 0.5) * 1.6)), V3((Math.random() - 0.5) * 1.2, 4 + Math.random() * 3, (Math.random() - 0.5) * 1.2), 0.9 + Math.random() * 0.5, KIND.FIRE, 12 * bc.on);
      if (smokeT < 0) fx.emit(bc.p.clone().add(V3(0, 4, 0)), V3(1.5 + Math.random(), 5 + Math.random() * 2, (Math.random() - 0.5)), 4, KIND.STEAM, 30);
    }
    if (smokeT < 0) smokeT = 0.12;
  };
  self.score = (snd, T) => {
    const c = self.cues;
    snd.block(T(c[0].at - 0.4), 0.25); snd.block(T(c[0].at - 0.15), 0.2);
    for (let k = 0; k < 7; k++) { const at = c[4].at + W(4, '一座接一座') - 1 + k * 0.55; snd.drum(T(at), 0.5 - k * 0.04, 0.7); }
    snd.gong(T(c[4].at + 0.2), 0.35, 98);
    for (let k = 0; k < 8; k++) snd.block(T(c[2].at + 0.4 + k * 1.1), 0.12);
    snd.gong(T(c[5].at + 0.3), 0.4, 131);
  };
  self.reset();
  return self;
}
