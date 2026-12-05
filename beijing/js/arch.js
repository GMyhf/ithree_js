// 古建构件：卡通材质、庑殿顶 / 攒尖顶、殿身、汉白玉台基与栏杆、拱桥、围墙、树。
// 约定：y 朝上，南方是 +z；1 个单位约合 2 米。
import * as THREE from 'three';

export const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
const grad = new THREE.DataTexture(new Uint8Array([90, 150, 205, 255]), 4, 1, THREE.RedFormat);
grad.minFilter = grad.magFilter = THREE.NearestFilter; grad.needsUpdate = true;
export const toon = (color, o = {}) => new THREE.MeshToonMaterial({ color, gradientMap: grad, ...o });

export function shadowy(obj, cast = true, recv = true) { obj.traverse(o => { if (o.isMesh) { o.castShadow = cast; o.receiveShadow = recv; } }); return obj; }

// ---------- 画布贴图 ----------
const texCache = new Map();
export function canvasTex(key, w, h, draw, repeat = true) {
  if (texCache.has(key)) return texCache.get(key);
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  texCache.set(key, t); return t;
}
// 琉璃瓦：沿坡向的一垄一垄
const tileTex = (base, dark) => canvasTex('tile' + base + dark, 64, 64, (g, w, h) => {
  g.fillStyle = base; g.fillRect(0, 0, w, h);
  g.fillStyle = dark; for (let x = 0; x < w; x += 16) g.fillRect(x, 0, 5, h);
  g.fillStyle = 'rgba(255,255,255,.18)'; for (let x = 8; x < w; x += 16) g.fillRect(x, 0, 2, h);
  g.fillStyle = 'rgba(0,0,0,.12)'; for (let y = 0; y < h; y += 16) g.fillRect(0, y, w, 2);
});
export const TILE = {
  yellow: ['#e8a91f', '#a8660c'], blue: ['#2f5fb0', '#1b3a78'], green: ['#3f8f4a', '#235a2c'], grey: ['#6c7078', '#42454c'],
};
// 檐下彩画（斗拱一圈）：青绿相间描金
export const bandTex = () => canvasTex('band', 128, 32, (g, w, h) => {
  for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? '#1f6f6a' : '#2a4f9c'; g.fillRect(i * 16, 0, 16, h); }
  g.strokeStyle = '#e8c35a'; g.lineWidth = 2; for (let i = 0; i < 8; i++) { g.beginPath(); g.arc(i * 16 + 8, h / 2, 5, 0, Math.PI * 2); g.stroke(); }
  g.fillStyle = '#e8c35a'; g.fillRect(0, 0, w, 2); g.fillRect(0, h - 3, w, 3);
});
// 隔扇门：朱红底、金色格心
export const doorTex = () => canvasTex('door', 64, 128, (g, w, h) => {
  g.fillStyle = '#a3241b'; g.fillRect(0, 0, w, h);
  g.strokeStyle = '#e1b552'; g.lineWidth = 2; g.strokeRect(5, 6, w - 10, h * 0.6);
  for (let i = 1; i < 6; i++) { g.beginPath(); g.moveTo(5, 6 + i * h * 0.1); g.lineTo(w - 5, 6 + i * h * 0.1); g.stroke(); }
  for (let i = 1; i < 4; i++) { g.beginPath(); g.moveTo(5 + i * (w - 10) / 4, 6); g.lineTo(5 + i * (w - 10) / 4, 6 + h * 0.6); g.stroke(); }
  g.strokeRect(8, h * 0.7, w - 16, h * 0.25); g.fillStyle = '#6e140f'; g.fillRect(w / 2 - 1, 0, 2, h);
});
// 地面铺砖
export const paveTex = (base = '#c9c0ad', line = '#a89f8c', n = 8) => canvasTex('pave' + base, 256, 256, (g, w, h) => {
  g.fillStyle = base; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 400; i++) { g.fillStyle = `rgba(${Math.random() < .5 ? '255,255,255' : '0,0,0'},${Math.random() * 0.05})`; g.fillRect(Math.random() * w, Math.random() * h, 20, 20); }
  g.strokeStyle = line; g.lineWidth = 2; const s = w / n;
  for (let i = 0; i <= n; i++) { g.beginPath(); g.moveTo(0, i * s); g.lineTo(w, i * s); g.stroke(); }
  for (let j = 0; j < n; j++) for (let i = 0; i <= n; i++) { const x = i * s + (j % 2) * s / 2; g.beginPath(); g.moveTo(x, j * s); g.lineTo(x, j * s + s); g.stroke(); }
});

// ---------- 屋顶 ----------
// 庑殿顶（a≥b 时；a=b 即四角攒尖）：四个坡面各自是一片网格，坡线凹曲、翼角起翘。
// s0>0 时只做外圈，作为重檐的下层檐。返回 { group, height(x,z), hips: 四条戗脊上的点 }
export function hipRoof({ a, b, H, p = 1.45, lift = 0.28, s0 = 0, tile = TILE.yellow, under = 0x5c2316, nu = 28, nv = 14, ridge = true, lite = false }) {
  const r = a - b, L = lift * b;
  const height = (x, z) => {
    const ax = Math.abs(x), az = Math.abs(z), s = Math.min(1, Math.max(az, ax - r) / b);
    const v = Math.max(0, (1 - s) / (1 - s0)), k = (a - ax) ** 2 + (b - az) ** 2;
    return H * Math.pow(v, p) + L * s * s * Math.exp(-k / (0.5 * b) ** 2);
  };
  const pos = [], uv = [], idx = [];
  const vmax = 1 - s0;
  // 坡面：eave(u) → ridge(u) 之间插值；face: 0 南 1 北 2 东 3 西
  for (let f = 0; f < 4; f++) {
    const base = pos.length / 3;
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
      const u = i / nu * 2 - 1, v = j / nv * vmax;
      let ex, ez, rx, rz;
      if (f < 2) { const sz = f === 0 ? 1 : -1; ex = u * a; ez = sz * b; rx = Math.max(-r, Math.min(r, ex)); rz = 0; }
      else { const sx = f === 2 ? 1 : -1; ex = sx * a; ez = u * b; rx = sx * r; rz = 0; }
      const x = ex + (rx - ex) * v, z = ez + (rz - ez) * v;
      pos.push(x, height(x, z), z); uv.push((f < 2 ? x : z) / 1.2, v * 4);
    }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
      const p0 = base + j * (nu + 1) + i, p1 = p0 + 1, p2 = p0 + nu + 1, p3 = p2 + 1;
      // 南、东坡顺时针翻转，保证法线朝外
      if (f === 0 || f === 3) idx.push(p0, p1, p2, p1, p3, p2); else idx.push(p0, p2, p1, p1, p2, p3);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx); g.computeVertexNormals();
  const tex = tileTex(...tile);
  const group = new THREE.Group();
  group.add(new THREE.Mesh(g, toon(0xffffff, { map: tex })));
  group.add(new THREE.Mesh(g, toon(under, { side: THREE.BackSide })));
  // 戗脊：从翼角到正脊端点
  const ridgeM = toon(tile[1] === TILE.yellow[1] ? 0xd8951a : new THREE.Color(tile[1]).offsetHSL(0, 0, 0.08));
  const hips = [];
  for (const [sx, sz] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) {
    const pts = [];
    for (let k = 0; k <= 16; k++) { const v = k / 16 * vmax, x = sx * (a + (r - a) * v), z = sz * b * (1 - v); pts.push(V3(x, height(x, z) + 0.06 * b / 6, z)); }
    hips.push(pts); if (lite) continue;
    const tube = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 24, 0.07 + b * 0.012, 6), ridgeM); group.add(tube);
  }
  if (ridge && s0 === 0) {
    const t = 0.1 + b * 0.02;
    if (r > 0.01) {
      const rm0 = new THREE.Mesh(new THREE.BoxGeometry(r * 2 + t, t * 2.2, t * 1.6), ridgeM); if (lite) { rm0.position.y = H + t * 0.6; group.add(rm0); return { group, height, hips }; }
      const rm = new THREE.Mesh(new THREE.BoxGeometry(r * 2 + t, t * 2.2, t * 1.6), ridgeM); rm.position.y = H + t * 0.6; group.add(rm);
      for (const sx of [-1, 1]) { // 正吻：卷起的鸱吻
        const w = new THREE.Group(); w.position.set(sx * r, H + t, 0); group.add(w);
        const body = new THREE.Mesh(new THREE.BoxGeometry(t * 2, t * 6, t * 1.6), ridgeM); body.position.y = t * 3; w.add(body);
        const curl = new THREE.Mesh(new THREE.TorusGeometry(t * 1.6, t * 0.6, 6, 12, Math.PI * 1.3), ridgeM); curl.position.set(-sx * t * 1.6, t * 5.6, 0); curl.rotation.z = sx > 0 ? 0.2 : Math.PI - 1.4; w.add(curl);
      }
    } else { // 攒尖：宝顶
      const ball = new THREE.Mesh(new THREE.SphereGeometry(t * 2.2, 16, 12), toon(0xf0c040, { emissive: 0x6a4a00 })); ball.position.y = H + t * 2; group.add(ball);
    }
  }
  return { group, height, hips };
}

// 圆形（或正多边形）攒尖顶：用车削体。sides=8 就是八角
export function roundRoof({ R, H, rTop = 0, p = 1.5, sides = 48, tile = TILE.blue, under = 0x3a1d14, finial = true }) {
  const pts = []; const n = 16;
  for (let i = 0; i <= n; i++) { const v = i / n; pts.push(new THREE.Vector2(R + (rTop - R) * v, H * Math.pow(v, p) + (1 - v) ** 6 * R * 0.06)); }
  if (rTop > 0) pts.push(new THREE.Vector2(0.001, H));
  const g = new THREE.LatheGeometry(pts, sides);
  const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * Math.round(R * 6), uv.getY(i) * 3);
  const group = new THREE.Group();
  const top = new THREE.Mesh(g, toon(0xffffff, { map: tileTex(...tile), side: THREE.FrontSide })); group.add(top);
  group.add(new THREE.Mesh(g, toon(under, { side: THREE.BackSide })));
  if (sides <= 12) { // 多角时加戗脊
    const m = toon(new THREE.Color(tile[1]).offsetHSL(0, 0, 0.1));
    for (let k = 0; k < sides; k++) {
      const a = k / sides * Math.PI * 2, c = new THREE.CatmullRomCurve3(pts.map(q => V3(Math.sin(a) * q.x, q.y + 0.05, Math.cos(a) * q.x)));
      group.add(new THREE.Mesh(new THREE.TubeGeometry(c, 16, 0.05 + R * 0.01, 5), m));
    }
  }
  if (finial) { const f = new THREE.Mesh(new THREE.SphereGeometry(0.08 + R * 0.06, 16, 12), toon(0xf2c440, { emissive: 0x7a5200 })); f.position.y = H + R * 0.05; f.scale.y = 1.4; group.add(f); }
  return group;
}

// ---------- 殿身 ----------
// 柱、墙、门、檐下彩画。w×d 是柱网外缘，h 是柱高。front 为朝南一面的门窗
export function hallBody({ w, d, h, cols = [9, 5], wall = 0xa8261c, col = 0xb02a1f, band = 0.5, round = false, R = 0 }) {
  const g = new THREE.Group();
  const colM = toon(col), wallM = toon(wall), cg = new THREE.CylinderGeometry(0.16 + h * 0.02, 0.18 + h * 0.022, h, 10);
  const pts = [];
  if (round) { for (let k = 0; k < cols[0]; k++) { const a = k / cols[0] * Math.PI * 2; pts.push([Math.sin(a) * R, Math.cos(a) * R]); } }
  else {
    for (let i = 0; i <= cols[0]; i++) { const x = -w / 2 + w * i / cols[0]; pts.push([x, d / 2], [x, -d / 2]); }
    for (let j = 1; j < cols[1]; j++) { const z = -d / 2 + d * j / cols[1]; pts.push([w / 2, z], [-w / 2, z]); }
  }
  const im = new THREE.InstancedMesh(cg, colM, pts.length), m = new THREE.Matrix4();
  pts.forEach(([x, z], i) => im.setMatrixAt(i, m.makeTranslation(x, h / 2, z))); g.add(im);
  // 墙与门：墙体退在柱内
  if (round) {
    const cyl = new THREE.Mesh(new THREE.CylinderGeometry(R * 0.93, R * 0.93, h, 48, 1, true), toon(0xffffff, { map: doorTex().clone() }));
    cyl.material.map.repeat.set(16, 1); cyl.material.map.needsUpdate = true; cyl.position.y = h / 2; g.add(cyl);
    const bandM = new THREE.Mesh(new THREE.CylinderGeometry(R * 1.04, R * 1.04, band, 48, 1, true), toon(0xffffff, { map: bandTex(), side: THREE.DoubleSide })); bandM.material.map = bandTex().clone(); bandM.material.map.repeat.set(10, 1); bandM.material.map.needsUpdate = true; bandM.position.y = h + band / 2; g.add(bandM);
  } else {
    const ww = w - 0.2, dd = d - 0.2;
    const box = new THREE.Mesh(new THREE.BoxGeometry(ww, h, dd), wallM); box.position.y = h / 2; g.add(box);
    const dt = doorTex().clone(); dt.repeat.set(cols[0] * 2, 1); dt.needsUpdate = true;
    const door = new THREE.Mesh(new THREE.PlaneGeometry(ww - 0.1, h * 0.92), toon(0xffffff, { map: dt })); door.position.set(0, h * 0.46, dd / 2 + 0.01); g.add(door);
    const bt = bandTex().clone(); bt.repeat.set(w / 2, 1); bt.needsUpdate = true; const bt2 = bandTex().clone(); bt2.repeat.set(d / 2, 1); bt2.needsUpdate = true;
    const bm = [toon(0xffffff, { map: bt2 }), toon(0xffffff, { map: bt2 }), toon(0x1f5f5a), toon(0x1f5f5a), toon(0xffffff, { map: bt }), toon(0xffffff, { map: bt })];
    const b = new THREE.Mesh(new THREE.BoxGeometry(w + 0.5, band, d + 0.5), bm); b.position.y = h + band / 2; g.add(b);
  }
  return g;
}

// 完整的殿：可选重檐。返回 { group, top: 上层屋顶信息, height: 总高 }
export function hall({ w, d, h, ov = 1.6, roofH, double = false, tile = TILE.yellow, cols = [9, 5], wall, col, lite = false }) {
  const g = new THREE.Group(), band = 0.4 + h * 0.06;
  if (lite) {
    const box = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), toon(wall || 0xa8261c)); box.position.y = h / 2; g.add(box);
    const bb = new THREE.Mesh(new THREE.BoxGeometry(w + 0.4, band, d + 0.4), toon(0x1f5f5a)); bb.position.y = h + band / 2; g.add(bb);
    const r = hipRoof({ a: w / 2 + ov, b: d / 2 + ov, H: roofH, tile, lite: true, nu: 10, nv: 6 }); r.group.position.y = h + band; g.add(r.group);
    return { group: shadowy(g), top: r, height: h + band + roofH };
  }
  g.add(hallBody({ w, d, h, cols, band, wall, col }));
  let y = h + band, a = w / 2 + ov, b = d / 2 + ov, top;
  if (double) {
    const inset = Math.min(w, d) * 0.12, a1 = w / 2 - inset, b1 = d / 2 - inset, H1 = roofH * 0.45;
    const low = hipRoof({ a, b, H: H1, s0: (b1 + 0.05) / b, tile }); low.group.position.y = y; g.add(low.group);
    const h2 = H1 + h * 0.35;
    const up = hallBody({ w: a1 * 2, d: b1 * 2, h: h2, cols: [cols[0] - 2, cols[1] - 2], band, wall, col }); up.position.y = y; g.add(up);
    y += h2 + band; a = a1 + ov; b = b1 + ov;
  }
  top = hipRoof({ a, b, H: roofH, tile }); top.group.position.y = y; g.add(top.group);
  top.y = y; return { group: shadowy(g), top, height: y + roofH };
}

// ---------- 汉白玉台基与栏杆 ----------
const marble = () => toon(0xece7dc);
// tiers: [{w,d,h}] 自下而上；返回 { group, top: 顶面高度 }
export function terrace(tiers, { stairs = true, rail = true } = {}) {
  const g = new THREE.Group(); let y = 0; const posts = [], rails = [];
  const M = marble(), edge = toon(0xd8d1c2);
  for (const t of tiers) {
    const box = new THREE.Mesh(new THREE.BoxGeometry(t.w, t.h, t.d), M); box.position.y = y + t.h / 2; g.add(box);
    const lip = new THREE.Mesh(new THREE.BoxGeometry(t.w + 0.2, 0.12, t.d + 0.2), edge); lip.position.y = y + t.h - 0.06; g.add(lip);
    y += t.h;
    if (rail) {
      const per = (len, fn) => { const n = Math.max(2, Math.round(len / 1.1)); for (let i = 0; i <= n; i++) posts.push(fn(-len / 2 + len * i / n)); };
      const hw = t.w / 2 - 0.15, hd = t.d / 2 - 0.15;
      per(t.w, x => [x, y, hd]); per(t.w, x => [x, y, -hd]); per(t.d, z => [hw, y, z]); per(t.d, z => [-hw, y, z]);
      rails.push([0, y, hd, t.w, 0], [0, y, -hd, t.w, 0], [hw, y, 0, t.d, 1], [-hw, y, 0, t.d, 1]);
    }
    if (stairs) { const s = new THREE.Mesh(new THREE.BoxGeometry(Math.min(6, t.w * 0.18), 0.1, t.h * 2.2), edge); s.position.set(0, y - t.h / 2, t.d / 2 + t.h * 0.9); s.rotation.x = Math.atan2(t.h, t.h * 2.2); g.add(s); }
  }
  if (posts.length) {
    const pg = new THREE.BoxGeometry(0.16, 0.75, 0.16), im = new THREE.InstancedMesh(pg, M, posts.length), m = new THREE.Matrix4();
    posts.forEach(([x, y0, z], i) => im.setMatrixAt(i, m.makeTranslation(x, y0 + 0.375, z))); g.add(im);
    for (const [x, y0, z, len, dir] of rails) { const r = new THREE.Mesh(new THREE.BoxGeometry(dir ? 0.08 : len, 0.42, dir ? len : 0.08), M); r.position.set(x, y0 + 0.3, z); g.add(r); }
  }
  return { group: shadowy(g), top: y };
}
// 圆形台基（天坛圜丘、祈谷坛）
export function roundTerrace(tiers, { gaps = 4 } = {}) {
  const g = new THREE.Group(); let y = 0; const M = marble(), posts = [];
  for (const t of tiers) {
    const c = new THREE.Mesh(new THREE.CylinderGeometry(t.r, t.r + 0.1, t.h, 72), M); c.position.y = y + t.h / 2; g.add(c);
    y += t.h; const n = Math.round(t.r * Math.PI * 2 / 1.1);
    for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2; if (gaps && Math.abs(Math.sin(a * gaps / 2)) < 0.06) continue; posts.push([Math.sin(a) * (t.r - 0.2), y, Math.cos(a) * (t.r - 0.2)]); }
    const ring = new THREE.Mesh(new THREE.TorusGeometry(t.r - 0.2, 0.06, 4, 72), M); ring.rotation.x = Math.PI / 2; ring.position.y = y + 0.55; g.add(ring);
    for (let k = 0; k < gaps; k++) { const a = k / gaps * Math.PI * 2, s = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.1, t.h * 2.4), toon(0xd8d1c2)); s.position.set(Math.sin(a) * (t.r + t.h), y - t.h / 2, Math.cos(a) * (t.r + t.h)); s.rotation.y = a; s.rotation.x = Math.atan2(t.h, t.h * 2.4); s.rotation.order = 'YXZ'; g.add(s); }
  }
  const im = new THREE.InstancedMesh(new THREE.BoxGeometry(0.16, 0.7, 0.16), M, posts.length), m = new THREE.Matrix4();
  posts.forEach(([x, y0, z], i) => im.setMatrixAt(i, m.makeTranslation(x, y0 + 0.35, z))); g.add(im);
  return { group: shadowy(g), top: y };
}

// ---------- 宫墙 ----------
export function redWall(len, h = 4, { tile = TILE.yellow, thick = 1 } = {}) {
  const g = new THREE.Group();
  const w = new THREE.Mesh(new THREE.BoxGeometry(len, h, thick), toon(0x9e2a1e)); w.position.y = h / 2; g.add(w);
  const base = new THREE.Mesh(new THREE.BoxGeometry(len + 0.1, 0.5, thick + 0.15), toon(0x8c8579)); base.position.y = 0.25; g.add(base);
  const cap = hipRoof({ a: len / 2 + 0.4, b: thick / 2 + 0.45, H: 0.55, tile, lift: 0.05, nu: 8, nv: 3 }); cap.group.position.y = h; g.add(cap.group);
  return shadowy(g);
}

// ---------- 拱桥 ----------
// 侧面用带拱洞的形状挤出。spans: 各孔跨度；deck(x): 桥面高度；返回 { group, deckY(x), length }
export function archBridge({ spans, pier = 1.6, width = 5, deck, rise = 0.55, color = 0xdcd6c8, depthBelow = 3, springAt = null }) {
  const L = spans.reduce((s, x) => s + x, 0) + pier * (spans.length + 1), x0 = -L / 2;
  const shape = new THREE.Shape(); const n = 120;
  shape.moveTo(x0 - 3, -depthBelow - 0.6);
  shape.lineTo(x0 - 3, deck(x0 - 3));
  for (let i = 0; i <= n; i++) { const x = x0 + L * i / n; shape.lineTo(x, deck(x)); }
  shape.lineTo(-x0 + 3, deck(-x0 + 3)); shape.lineTo(-x0 + 3, -depthBelow - 0.6); shape.lineTo(x0 - 3, -depthBelow - 0.6);
  let x = x0 + pier; const holes = [];
  for (const s of spans) {
    const cx = x + s / 2, r = s / 2, hole = new THREE.Path(), springY = springAt ? springAt(cx, r) : -depthBelow * 0.6;
    hole.moveTo(cx - r, -depthBelow);
    hole.lineTo(cx - r, springY + 0.6);
    hole.absellipse(cx, springY + 0.6, r, r * (rise * 2) , Math.PI, 0, true);
    hole.lineTo(cx + r, -depthBelow); hole.lineTo(cx - r, -depthBelow);
    shape.holes.push(hole); holes.push({ cx, r, spring: springY + 0.6, top: springY + 0.6 + r * rise * 2, path: hole }); x += s + pier;
  }
  const geo = new THREE.ExtrudeGeometry(shape, { depth: width, bevelEnabled: false, curveSegments: 18 });
  geo.translate(0, 0, -width / 2);
  const g = new THREE.Group(); const body = new THREE.Mesh(geo, toon(color)); g.add(body);
  return { group: shadowy(g), deckY: deck, length: L, x0, holes };
}

// 栏杆：沿桥两侧排柱子，柱头可放石狮（返回柱子位置）
export function bridgeRail(g, br, width, step = 1.2, M = toon(0xe3ddd0)) {
  const posts = []; for (let x = br.x0 - 2; x <= -br.x0 + 2; x += step) for (const s of [-1, 1]) posts.push([x, br.deckY(x), s * (width / 2 - 0.15)]);
  const im = new THREE.InstancedMesh(new THREE.BoxGeometry(0.28, 1.1, 0.28), M, posts.length), m = new THREE.Matrix4();
  posts.forEach(([x, y, z], i) => im.setMatrixAt(i, m.makeTranslation(x, y + 0.55, z))); im.castShadow = true; g.add(im);
  // 栏板：每两柱之间一块
  const panels = []; for (let i = 0; i + 2 < posts.length; i += 2) { const [xa, ya, z] = posts[i], [xb, yb] = posts[i + 2]; panels.push([(xa + xb) / 2, (ya + yb) / 2, z, Math.atan2(yb - ya, xb - xa), Math.hypot(xb - xa, yb - ya)]); }
  const pm = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 0.6, 0.12), M, panels.length);
  panels.forEach(([x, y, z, r, l], i) => { m.makeRotationZ(r).scale(V3(l, 1, 1)).setPosition(x, y + 0.42, z); pm.setMatrixAt(i, m); }); pm.castShadow = true; g.add(pm);
  return posts;
}

// ---------- 树 ----------
// type: pine（柏树，深绿尖塔）/ round（槐、柳等圆冠）/ willow（垂柳）
export function trees(list, type = 'round', color) {
  const g = new THREE.Group(), m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = V3(1, 1, 1);
  const trunk = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.12, 0.2, 1, 6), toon(0x5a3d2a), list.length);
  let crown;
  if (type === 'pine') crown = new THREE.InstancedMesh(new THREE.ConeGeometry(1, 2.6, 7), toon(color || 0x24583a), list.length);
  else if (type === 'willow') crown = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 9, 7), toon(color || 0x8fbf5a), list.length);
  else crown = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), toon(color || 0x3f7d3a), list.length);
  list.forEach(([x, y, z, k = 1], i) => {
    const h = (type === 'pine' ? 1.4 : 1.6) * k; m.compose(V3(x, y + h / 2, z), q, s.set(k, h, k)); trunk.setMatrixAt(i, m);
    if (type === 'pine') m.compose(V3(x, y + h + 1.1 * k, z), q, s.set(k * 1.1, k * 1.2, k * 1.1));
    else if (type === 'willow') m.compose(V3(x, y + h + 0.4 * k, z), q, s.set(k * 1.3, k * 1.7, k * 1.3));
    else m.compose(V3(x, y + h + 0.8 * k, z), q.setFromEuler(new THREE.Euler(0, i, 0)), s.set(k * 1.5, k * 1.2, k * 1.5));
    crown.setMatrixAt(i, m); q.identity();
  });
  trunk.castShadow = crown.castShadow = true; crown.receiveShadow = true; g.add(trunk, crown); return g;
}

// 随机数：固定种子，保证每次场景一样
export function rng(seed = 1) { return () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; }; }

// 时间轴小工具
export const clamp01 = x => Math.max(0, Math.min(1, x));
export const ramp = (t, a, b) => clamp01((t - a) / (b - a));
export const ease = x => x * x * (3 - 2 * x);
export const lerpV = (a, b, k) => a.clone().lerp(b, k);
// 台词内某个词的时刻（相对台词开始）是否刚过：返回 0~1 的脉冲
export const pulse = (t, at, len = 0.8) => t < at ? 0 : Math.exp(-(t - at) / len * 3);
