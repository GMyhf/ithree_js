// 古建构件：材质与程序贴图、庑殿顶 / 攒尖顶（瓦垄、瓦当、椽头、套兽）、斗拱、殿身、汉白玉台基与栏杆、拱桥、宫墙、树。
// 约定：y 朝上，南方是 +z；1 个单位约合 2 米。
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
// 手机等触屏设备降低画质
export const HQ = !(typeof matchMedia !== 'undefined' && matchMedia('(pointer: coarse)').matches);

// 通用材质：写实的 PBR 材质。名字沿用 toon，各场景不用改
export const toon = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.78, metalness: 0, ...o });

export function shadowy(obj, cast = true, recv = true) { obj.traverse(o => { if (o.isMesh) { o.castShadow = cast; o.receiveShadow = recv; } }); return obj; }

// ---------- 程序贴图 ----------
const texCache = new Map();
export function canvasTex(key, w, h, draw, repeat = true) {
  if (texCache.has(key)) return texCache.get(key);
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  texCache.set(key, t); return t;
}
// 由灰度高度图算法线贴图
function normalTex(key, w, h, drawHeight, strength = 2) {
  if (texCache.has(key)) return texCache.get(key);
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); drawHeight(g, w, h);
  const src = g.getImageData(0, 0, w, h).data, out = g.createImageData(w, h), H = (x, y) => src[(((y + h) % h) * w + ((x + w) % w)) * 4] / 255;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const dx = (H(x + 1, y) - H(x - 1, y)) * strength, dy = (H(x, y + 1) - H(x, y - 1)) * strength, l = Math.hypot(dx, dy, 1), i = (y * w + x) * 4;
    out.data[i] = (-dx / l * 0.5 + 0.5) * 255; out.data[i + 1] = (dy / l * 0.5 + 0.5) * 255; out.data[i + 2] = (1 / l * 0.5 + 0.5) * 255; out.data[i + 3] = 255;
  }
  g.putImageData(out, 0, 0);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; texCache.set(key, t); return t;
}
export function rng(seed = 1) { return () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; }; }
const speckle = (g, w, h, n, a, seed = 3, size = 3) => { const R = rng(seed); for (let i = 0; i < n; i++) { g.fillStyle = `rgba(${R() < .5 ? '255,255,255' : '0,0,0'},${R() * a})`; g.fillRect(R() * w, R() * h, 1 + R() * size, 1 + R() * size); } };
// 复制一组贴图并设重复次数
export function rep(set, x, y = x) { const o = {}; for (const k in set) { const t = set[k].clone(); t.repeat.set(x, y); t.needsUpdate = true; o[k] = t; } return o; }

// 琉璃瓦：筒瓦一垄一垄（沿坡向），每片瓦有接缝和色差
function tileSet(base, dark) {
  const key = 'tile' + base;
  const map = canvasTex(key, 256, 256, (g, w, h) => {
    g.fillStyle = dark; g.fillRect(0, 0, w, h);
    const R = rng(base.length * 7 + 5), c0 = new THREE.Color(base);
    for (let x = 0; x < w; x += 32) for (let y = 0; y < h; y += 48) {
      const c = c0.clone().offsetHSL((R() - .5) * 0.02, (R() - .5) * 0.08, (R() - .5) * 0.07);
      const gr = g.createLinearGradient(x + 8, 0, x + 26, 0); gr.addColorStop(0, '#' + c.clone().multiplyScalar(0.7).getHexString()); gr.addColorStop(0.45, '#' + c.clone().lerp(new THREE.Color(1, 1, 1), 0.35).getHexString()); gr.addColorStop(1, '#' + c.clone().multiplyScalar(0.62).getHexString());
      g.fillStyle = gr; g.fillRect(x + 8, y, 18, 46);
      g.fillStyle = '#' + c.clone().multiplyScalar(0.8).getHexString(); g.fillRect(x, y + 4, 8, 44); g.fillRect(x + 26, y + 4, 6, 44);
      g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(x + 8, y + 44, 18, 3);
    }
    speckle(g, w, h, 500, 0.06);
  });
  const normalMap = normalTex(key + 'n', 256, 256, (g, w, h) => {
    g.fillStyle = '#000'; g.fillRect(0, 0, w, h);
    for (let x = 0; x < w; x += 32) for (let y = 0; y < h; y += 48) {
      for (let k = 0; k < 18; k++) { const v = Math.round(255 * Math.sin((k + 0.5) / 18 * Math.PI)); g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(x + 8 + k, y, 1, 46); }
      g.fillStyle = '#444'; g.fillRect(x, y + 4, 8, 44); g.fillRect(x + 26, y + 4, 6, 44);
    }
  }, 3);
  return { map, normalMap };
}
export const TILE = {
  yellow: ['#e8a91f', '#7a4a08'], blue: ['#2f5fb0', '#13285a'], green: ['#3f8f4a', '#1b4422'], grey: ['#707480', '#34363c'],
};
// 檐下旋子彩画：青绿相间、描金旋花
export const bandTex = () => canvasTex('band', 256, 64, (g, w, h) => {
  for (let i = 0; i < 4; i++) {
    const x = i * 64; g.fillStyle = i % 2 ? '#1e6b64' : '#244a96'; g.fillRect(x, 0, 64, h);
    g.strokeStyle = '#f0d27a'; g.lineWidth = 2;
    for (const r of [20, 13, 6]) { g.beginPath(); g.arc(x + 32, h / 2, r, 0, Math.PI * 2); g.stroke(); }
    for (let k = 0; k < 8; k++) { const a = k / 8 * Math.PI * 2; g.beginPath(); g.ellipse(x + 32 + Math.cos(a) * 16, h / 2 + Math.sin(a) * 16, 5, 2.5, a, 0, Math.PI * 2); g.stroke(); }
    g.fillStyle = i % 2 ? '#244a96' : '#1e6b64'; g.fillRect(x, 0, 6, h);
  }
  g.fillStyle = '#e6c25a'; g.fillRect(0, 0, w, 3); g.fillRect(0, h - 4, w, 4);
});
// 隔扇门：朱红底、金色菱花格心、裙板
const doorSet = () => ({
  map: canvasTex('door', 128, 256, (g, w, h) => {
    g.fillStyle = '#9a2218'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#c98f2c'; g.fillRect(10, 12, w - 20, h * 0.56);
    g.strokeStyle = '#6e1810'; g.lineWidth = 2;
    for (let k = -12; k < 30; k++) { g.beginPath(); g.moveTo(10 + k * 9, 12); g.lineTo(10 + k * 9 + h * 0.56, 12 + h * 0.56); g.stroke(); g.beginPath(); g.moveTo(10 + k * 9, 12 + h * 0.56); g.lineTo(10 + k * 9 + h * 0.56, 12); g.stroke(); }
    g.fillStyle = '#9a2218'; g.fillRect(0, 0, 10, h); g.fillRect(w - 10, 0, 10, h); g.fillRect(0, 0, w, 12); g.fillRect(0, 12 + h * 0.56, w, h);
    g.strokeStyle = '#e1b552'; g.lineWidth = 2; g.strokeRect(10, 12, w - 20, h * 0.56); g.strokeRect(16, h * 0.74, w - 32, h * 0.2);
    g.fillStyle = '#e1b552'; g.fillRect(w / 2 - 3, h * 0.66, 6, 10); g.fillStyle = '#5a120c'; g.fillRect(w - 2, 0, 2, h);
  }),
  normalMap: normalTex('doorn', 128, 256, (g, w, h) => {
    g.fillStyle = '#888'; g.fillRect(0, 0, w, h); g.fillStyle = '#333'; g.fillRect(10, 12, w - 20, h * 0.56);
    g.strokeStyle = '#aaa'; g.lineWidth = 3;
    for (let k = -12; k < 30; k++) { g.beginPath(); g.moveTo(10 + k * 9, 12); g.lineTo(10 + k * 9 + h * 0.56, 12 + h * 0.56); g.stroke(); g.beginPath(); g.moveTo(10 + k * 9, 12 + h * 0.56); g.lineTo(10 + k * 9 + h * 0.56, 12); g.stroke(); }
    g.fillStyle = '#aaa'; g.fillRect(16, h * 0.74, w - 32, h * 0.2);
  }, 2),
});
export const doorTex = () => doorSet().map;
export { doorSet };
// 红墙：抹灰的色差
export const plasterSet = (base = '#a3291e') => ({
  map: canvasTex('plaster' + base, 256, 256, (g, w, h) => { g.fillStyle = base; g.fillRect(0, 0, w, h); speckle(g, w, h, 1600, 0.07, 9, 12); }),
  normalMap: normalTex('plastern', 128, 128, (g, w, h) => { g.fillStyle = '#808080'; g.fillRect(0, 0, w, h); speckle(g, w, h, 900, 0.5, 4, 4); }, 0.6),
});
// 石板地面：大方砖，每块有色差、缝是凹的
export const paveSet = (base = '#cbc2ae', n = 4) => ({
  map: canvasTex('pave' + base + n, 512, 512, (g, w, h) => {
    const R = rng(11), c0 = new THREE.Color(base), s = w / n;
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { g.fillStyle = '#' + c0.clone().offsetHSL(0, (R() - .5) * 0.04, (R() - .5) * 0.08).getHexString(); g.fillRect(i * s, j * s, s, s); }
    speckle(g, w, h, 3000, 0.08, 5, 3);
    g.strokeStyle = 'rgba(70,60,45,.55)'; g.lineWidth = 3; for (let i = 0; i <= n; i++) { g.beginPath(); g.moveTo(0, i * s); g.lineTo(w, i * s); g.stroke(); g.beginPath(); g.moveTo(i * s, 0); g.lineTo(i * s, h); g.stroke(); }
  }),
  normalMap: normalTex('paven' + n, 256, 256, (g, w, h) => { g.fillStyle = '#909090'; g.fillRect(0, 0, w, h); speckle(g, w, h, 1500, 0.4, 7, 3); g.strokeStyle = '#000'; g.lineWidth = 3; const s = w / n; for (let i = 0; i <= n; i++) { g.beginPath(); g.moveTo(0, i * s); g.lineTo(w, i * s); g.stroke(); g.beginPath(); g.moveTo(i * s, 0); g.lineTo(i * s, h); g.stroke(); } }, 2),
});
export const paveTex = () => paveSet().map;
// 草地：深浅斑驳
export const grassSet = (base = '#7f9a55') => ({
  map: canvasTex('grass' + base, 512, 512, (g, w, h) => {
    g.fillStyle = base; g.fillRect(0, 0, w, h); const R = rng(17), c0 = new THREE.Color(base);
    for (let i = 0; i < 260; i++) { g.fillStyle = '#' + c0.clone().offsetHSL((R() - .5) * 0.04, (R() - .5) * 0.1, (R() - .5) * 0.12).getHexString(); g.globalAlpha = 0.35; g.beginPath(); g.arc(R() * w, R() * h, 10 + R() * 40, 0, Math.PI * 2); g.fill(); }
    g.globalAlpha = 1; speckle(g, w, h, 6000, 0.12, 3, 2);
  }),
  normalMap: normalTex('grassn', 256, 256, (g, w, h) => { g.fillStyle = '#808080'; g.fillRect(0, 0, w, h); speckle(g, w, h, 4000, 0.6, 8, 2); }, 1.2),
});
// 汉白玉：细微石纹
export const marbleSet = () => ({
  map: canvasTex('marble', 256, 256, (g, w, h) => { const R = rng(29); g.fillStyle = '#ece7dc'; g.fillRect(0, 0, w, h); speckle(g, w, h, 1200, 0.05, 13, 6); g.strokeStyle = 'rgba(150,140,120,.12)'; for (let i = 0; i < 12; i++) { g.beginPath(); g.moveTo(R() * w, 0); g.bezierCurveTo(R() * w, h / 3, R() * w, h * 2 / 3, R() * w, h); g.stroke(); } }),
  normalMap: normalTex('marblen', 128, 128, (g, w, h) => { g.fillStyle = '#808080'; g.fillRect(0, 0, w, h); speckle(g, w, h, 500, 0.25, 2, 4); }, 0.5),
});
// 条石：桥身、城台用的砌石
export const ashlarSet = (base = '#d8d1c0', bw = 64, bh = 32) => ({
  map: canvasTex('ashlar' + base + bw + 'x' + bh, 256, 256, (g, w, h) => {
    const R = rng(23), c0 = new THREE.Color(base);
    for (let y = 0, r = 0; y < h; y += bh, r++) for (let x = -(r % 2) * bw / 2; x < w; x += bw) { g.fillStyle = '#' + c0.clone().offsetHSL(0, (R() - .5) * 0.04, (R() - .5) * 0.09).getHexString(); g.fillRect(x, y, bw, bh); }
    speckle(g, w, h, 1500, 0.08, 6, 3); g.strokeStyle = 'rgba(60,50,40,.45)'; g.lineWidth = 2;
    for (let y = 0, r = 0; y < h; y += bh, r++) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); for (let x = -(r % 2) * bw / 2; x < w; x += bw) { g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + bh); g.stroke(); } }
  }),
  normalMap: normalTex('ashlarn' + bw + 'x' + bh, 256, 256, (g, w, h) => { g.fillStyle = '#909090'; g.fillRect(0, 0, w, h); speckle(g, w, h, 1500, 0.4, 7, 3); g.strokeStyle = '#000'; g.lineWidth = 3; for (let y = 0, r = 0; y < h; y += bh, r++) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); for (let x = -(r % 2) * bw / 2; x < w; x += bw) { g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + bh); g.stroke(); } } }, 2.5),
});
// 三向投影贴图：按世界坐标贴，不论构件怎么缩放、倾斜，砖缝大小都一致（长城的墙身、山体用）
export function triplanar(mat, scale = 1) {
  mat.onBeforeCompile = sh => {
    sh.uniforms.uTri = { value: scale };
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vTriP; varying vec3 vTriN;')
      .replace('#include <project_vertex>', `#include <project_vertex>
      vec4 triP = vec4(transformed, 1.0); vec3 triN = objectNormal;
      #ifdef USE_INSTANCING
        triP = instanceMatrix * triP; triN = mat3(instanceMatrix) * triN;
      #endif
      vTriP = (modelMatrix * triP).xyz; vTriN = normalize(mat3(modelMatrix) * triN);`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vTriP; varying vec3 vTriN; uniform float uTri;')
      .replace('#include <map_fragment>', `
      vec3 tw = pow(abs(normalize(vTriN)), vec3(4.0)); tw /= tw.x + tw.y + tw.z;
      vec4 tc = texture2D(map, vTriP.zy * uTri) * tw.x + texture2D(map, vTriP.xz * uTri) * tw.y + texture2D(map, vTriP.xy * uTri) * tw.z;
      diffuseColor *= tc;`);
  };
  mat.customProgramCacheKey = () => 'tri' + scale;
  return mat;
}
export const marble = (o = {}) => toon(0xffffff, { ...marbleSet(), roughness: 0.62, ...o });

// 小工具：一组实例
function inst(geo, mat, list, cast = true) {
  const im = new THREE.InstancedMesh(geo, mat, Math.max(1, list.length)); const m = new THREE.Matrix4();
  list.forEach((x, i) => im.setMatrixAt(i, x.isMatrix4 ? x : m.makeTranslation(x[0], x[1], x[2]))); im.count = list.length; im.castShadow = cast; im.receiveShadow = true; return im;
}
const _q = new THREE.Quaternion(), _up = V3(0, 1, 0), _s = V3(1, 1, 1);
const orient = (p, dir, s = 1) => new THREE.Matrix4().compose(p, _q.clone().setFromUnitVectors(_up, dir.clone().normalize()), _s.clone().setScalar(s));

// ---------- 屋顶 ----------
// 庑殿顶（a≥b；a=b 即四角攒尖）：四个坡面各一片网格，坡线凹曲、翼角起翘。
// s0>0 时只做外圈（重檐的下层檐）。lite=true 是远景简化版。返回 { group, height(x,z), hips }
export function hipRoof({ a, b, H, p = 1.45, lift = 0.28, s0 = 0, tile = TILE.yellow, under = 0x4a1c12, nu = 32, nv = 16, ridge = true, lite = false }) {
  const r = a - b, L = lift * b;
  const height = (x, z) => {
    const ax = Math.abs(x), az = Math.abs(z), s = Math.min(1, Math.max(az, ax - r) / b);
    const v = Math.max(0, (1 - s) / (1 - s0)), k = (a - ax) ** 2 + (b - az) ** 2;
    return H * Math.pow(v, p) + L * s * s * Math.exp(-k / (0.5 * b) ** 2);
  };
  const pos = [], uv = [], idx = [], vmax = 1 - s0, OUT = [V3(0, 0, 1), V3(0, 0, -1), V3(1, 0, 0), V3(-1, 0, 0)];
  const at = (f, u, v) => { // 坡面参数 → 坐标：u∈[-1,1] 沿檐口，v∈[0,vmax] 从檐口往上
    let ex, ez, rx, rz;
    if (f < 2) { ex = u * a; ez = f === 0 ? b : -b; rx = Math.max(-r, Math.min(r, ex)); rz = 0; } else { ex = f === 2 ? a : -a; ez = u * b; rx = f === 2 ? r : -r; rz = 0; }
    const x = ex + (rx - ex) * v, z = ez + (rz - ez) * v; return V3(x, height(x, z), z);
  };
  for (let f = 0; f < 4; f++) {
    const base = pos.length / 3;
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const P = at(f, i / nu * 2 - 1, j / nv * vmax); pos.push(P.x, P.y, P.z); uv.push((f < 2 ? P.x : P.z) / 1.2, j / nv * vmax * b * 0.75); }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
      const p0 = base + j * (nu + 1) + i, p1 = p0 + 1, p2 = p0 + nu + 1, p3 = p2 + 1;
      if (f === 0 || f === 3) idx.push(p0, p1, p2, p1, p3, p2); else idx.push(p0, p2, p1, p1, p2, p3);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx); g.computeVertexNormals();
  const group = new THREE.Group(), ts = tileSet(...tile);
  group.add(new THREE.Mesh(g, toon(0xffffff, { ...ts, roughness: 0.32, metalness: 0.05, normalScale: new THREE.Vector2(1.2, 1.2) })));
  group.add(new THREE.Mesh(g, toon(under, { side: THREE.BackSide, roughness: 0.9 })));
  const ridgeM = toon(new THREE.Color(tile[0]).multiplyScalar(0.85), { roughness: 0.35 });
  const hips = [];
  for (const [sx, sz] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) {
    const pts = [];
    for (let k = 0; k <= 16; k++) { const v = k / 16 * vmax, x = sx * (a + (r - a) * v), z = sz * b * (1 - v); pts.push(V3(x, height(x, z) + 0.06 * b / 6, z)); }
    hips.push(pts); if (lite) continue;
    group.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 32, 0.08 + b * 0.013, 8), ridgeM));
    // 套兽：翼角尖上的小兽头
    const tip = pts[0], dir = V3(sx, 0.35, sz).normalize();
    const ts2 = new THREE.Mesh(new THREE.SphereGeometry(0.1 + b * 0.012, 10, 8), ridgeM); ts2.position.copy(tip).addScaledVector(dir, 0.12); ts2.scale.set(1, 0.8, 1.3); group.add(ts2);
  }
  if (!lite) {
    // 檐口：连檐、瓦当、两层椽头
    const fasc = [], fi = [], wd = [], rf = [], rf2 = [], ft = 0.14 + b * 0.016;
    for (let f = 0; f < 4; f++) {
      const n = 64, base = fasc.length / 3, out = OUT[f];
      for (let i = 0; i <= n; i++) { const P = at(f, i / n * 2 - 1, 0); fasc.push(P.x, P.y - 0.02, P.z, P.x - out.x * 0.04, P.y - ft, P.z - out.z * 0.04); }
      for (let i = 0; i < n; i++) { const k = base + i * 2; if (f === 0 || f === 3) fi.push(k, k + 2, k + 1, k + 1, k + 2, k + 3); else fi.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); }
      const len = f < 2 ? 2 * a : 2 * b;
      for (let d = 0.12; d < len - 0.12; d += 0.15) { const P = at(f, d / len * 2 - 1, 0); wd.push(orient(P.clone().add(V3(0, -0.035, 0)).addScaledVector(out, 0.03), out)); }
      for (let d = 0.2; d < len - 0.2; d += 0.3) { const P = at(f, d / len * 2 - 1, 0); rf.push(orient(P.clone().add(V3(0, -ft - 0.07, 0)).addScaledVector(out, -0.05), out)); rf2.push(orient(P.clone().add(V3(0, -ft - 0.22, 0)).addScaledVector(out, -0.22), out)); }
    }
    const fg = new THREE.BufferGeometry(); fg.setAttribute('position', new THREE.Float32BufferAttribute(fasc, 3)); fg.setIndex(fi); fg.computeVertexNormals();
    group.add(new THREE.Mesh(fg, toon(0x7a2418, { side: THREE.DoubleSide })));
    group.add(inst(new THREE.CylinderGeometry(0.06, 0.06, 0.05, 10), toon(new THREE.Color(tile[0]).multiplyScalar(0.8), { roughness: 0.35 }), wd, false));
    group.add(inst(new THREE.BoxGeometry(0.09, 0.14, 0.09), toon(0x1f6b4a), rf, false));
    group.add(inst(new THREE.CylinderGeometry(0.06, 0.06, 0.16, 8), toon(0x274f9a), rf2, false));
  }
  if (ridge && s0 === 0) {
    const t = 0.1 + b * 0.02;
    if (r > 0.01) {
      const rm = new THREE.Mesh(new THREE.BoxGeometry(r * 2 + t, t * 2.2, t * 1.6), ridgeM); rm.position.y = H + t * 0.6; group.add(rm);
      if (lite) return { group, height, hips };
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(t * 0.8, t * 0.8, r * 2 + t, 12), ridgeM); cap.rotation.z = Math.PI / 2; cap.position.y = H + t * 1.7; group.add(cap);
      for (const sx of [-1, 1]) { // 正吻：鸱吻，张口吞脊、尾巴上卷
        const w = new THREE.Group(); w.position.set(sx * r, H + t, 0); group.add(w);
        const shp = new THREE.Shape(); shp.moveTo(0, 0); shp.lineTo(2.2, 0); shp.lineTo(2.2, 1.2); shp.quadraticCurveTo(2.3, 3.2, 1.2, 4.6); shp.quadraticCurveTo(-0.6, 5.6, -0.6, 4); shp.quadraticCurveTo(0.6, 4.4, 1, 3.4); shp.quadraticCurveTo(0.6, 2, 0, 1.6); shp.lineTo(0, 0);
        const eg = new THREE.ExtrudeGeometry(shp, { depth: 1.4, bevelEnabled: true, bevelSize: 0.15, bevelThickness: 0.15, bevelSegments: 2, curveSegments: 10 }); eg.translate(-1.1, 0, -0.7); eg.scale(t, t * 1.1, t);
        const wm = new THREE.Mesh(eg, ridgeM); if (sx < 0) wm.rotation.y = Math.PI; w.add(wm);
      }
    } else { // 攒尖：宝顶
      const ball = new THREE.Mesh(new THREE.SphereGeometry(t * 2.2, 20, 14), toon(0xf0c040, { metalness: 0.8, roughness: 0.25 })); ball.position.y = H + t * 2; group.add(ball);
      const neck = new THREE.Mesh(new THREE.CylinderGeometry(t * 1.2, t * 2, t * 1.5, 16), ridgeM); neck.position.y = H + t * 0.4; group.add(neck);
    }
  }
  return { group, height, hips };
}

// 圆形（或正多边形）攒尖顶：车削体，带瓦垄、檐口一圈瓦当和椽头。sides=8 就是八角
export function roundRoof({ R, H, rTop = 0, p = 1.5, sides = 48, tile = TILE.blue, under = 0x2e1810, finial = true }) {
  const pts = []; const n = 20;
  for (let i = 0; i <= n; i++) { const v = i / n; pts.push(new THREE.Vector2(R + (rTop - R) * v, H * Math.pow(v, p) + (1 - v) ** 6 * R * 0.06)); }
  if (rTop > 0) pts.push(new THREE.Vector2(0.001, H));
  let plen = 0; for (let i = 1; i < pts.length; i++) plen += pts[i].distanceTo(pts[i - 1]);
  const g = new THREE.LatheGeometry(pts, sides);
  const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * Math.round(R * Math.PI * 2 / 1.2), uv.getY(i) * plen * 0.75);
  const group = new THREE.Group(), ts = tileSet(...tile);
  group.add(new THREE.Mesh(g, toon(0xffffff, { ...ts, roughness: 0.32, metalness: 0.05, normalScale: new THREE.Vector2(1.2, 1.2) })));
  group.add(new THREE.Mesh(g, toon(under, { side: THREE.BackSide, roughness: 0.9 })));
  const ridgeM = toon(new THREE.Color(tile[0]).multiplyScalar(0.85), { roughness: 0.35 });
  if (sides <= 12) for (let k = 0; k < sides; k++) {
    const a = k / sides * Math.PI * 2, c = new THREE.CatmullRomCurve3(pts.map(q => V3(Math.sin(a) * q.x, q.y + 0.05, Math.cos(a) * q.x)));
    group.add(new THREE.Mesh(new THREE.TubeGeometry(c, 16, 0.06 + R * 0.012, 6), ridgeM));
  }
  // 檐口
  const ft = 0.12 + R * 0.015, y0 = pts[0].y;
  const fas = new THREE.Mesh(new THREE.CylinderGeometry(R, R - 0.04, ft, sides < 12 ? sides : 64, 1, true), toon(0x7a2418, { side: THREE.DoubleSide })); fas.position.y = y0 - ft / 2; group.add(fas);
  const wd = [], rf = [], N = Math.round(R * Math.PI * 2 / 0.15);
  for (let k = 0; k < N; k++) { const a = k / N * Math.PI * 2, out = V3(Math.sin(a), 0, Math.cos(a)); wd.push(orient(out.clone().multiplyScalar(R + 0.02).setY(y0 - 0.03), out)); if (k % 2 === 0) rf.push(orient(out.clone().multiplyScalar(R - 0.08).setY(y0 - ft - 0.08), out)); }
  group.add(inst(new THREE.CylinderGeometry(0.06, 0.06, 0.05, 10), toon(new THREE.Color(tile[0]).multiplyScalar(0.8), { roughness: 0.35 }), wd, false));
  group.add(inst(new THREE.BoxGeometry(0.09, 0.15, 0.09), toon(0x1f6b4a), rf, false));
  if (finial) {
    const f = new THREE.Mesh(new THREE.SphereGeometry(0.1 + R * 0.07, 20, 14), toon(0xf2c440, { metalness: 0.85, roughness: 0.22 })); f.position.y = H + R * 0.06; f.scale.y = 1.35; group.add(f);
    const nk = new THREE.Mesh(new THREE.CylinderGeometry(0.05 + R * 0.03, 0.08 + R * 0.05, R * 0.12, 16), ridgeM); nk.position.y = H; group.add(nk);
  }
  return group;
}

// ---------- 斗拱 ----------
// 沿给定点排一圈斗拱：每朵由坐斗、横向的栱、出挑的翘和上面的小斗组成；青绿相间
function dougong(list, s = 1) {
  const g = new THREE.Group(), A = [], B = [], C = [], blue = new THREE.Color(0x2a4f9c), green = new THREE.Color(0x1f6b5e), m = new THREE.Matrix4(), q = new THREE.Quaternion();
  list.forEach(([p, out]) => {
    q.setFromUnitVectors(V3(0, 0, 1), out); const S = V3(s, s, s);
    A.push(m.clone().compose(p.clone(), q, S));
    B.push(m.clone().compose(p.clone().add(V3(0, 0.14 * s, 0)), q, S));
    C.push(m.clone().compose(p.clone().add(V3(0, 0.26 * s, 0)).addScaledVector(out, 0.16 * s), q, S));
  });
  const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
  const a = inst(box(0.24, 0.14, 0.24), toon(0xffffff), A), b = inst(box(0.62, 0.1, 0.13), toon(0xffffff), B), c = inst(box(0.13, 0.1, 0.5), toon(0xffffff), C);
  [a, b, c].forEach((im, j) => { for (let i = 0; i < im.count; i++) im.setColorAt(i, (i + j) % 2 ? blue : green); g.add(im); });
  g.add(inst(box(0.2, 0.1, 0.2), toon(0xd8b04a, { roughness: 0.5 }), C.map(x => x.clone().multiply(new THREE.Matrix4().makeTranslation(0, 0.1, 0.18)))));
  return g;
}

// ---------- 殿身 ----------
// 柱（带柱础）、墙、隔扇门、额枋彩画、斗拱。w×d 是柱网外缘，h 是柱高。group.userData.top 为斗拱顶高度
export function hallBody({ w, d, h, cols = [9, 5], wall = 0xa8261c, col = 0xb02a1f, band = 0.5, round = false, R = 0 }) {
  const g = new THREE.Group();
  const colM = toon(col, { roughness: 0.55 }), cg = new THREE.CylinderGeometry(0.15 + h * 0.02, 0.18 + h * 0.022, h, 16);
  const pts = [];
  if (round) { for (let k = 0; k < cols[0]; k++) { const a = k / cols[0] * Math.PI * 2; pts.push([Math.sin(a) * R, Math.cos(a) * R]); } }
  else {
    for (let i = 0; i <= cols[0]; i++) { const x = -w / 2 + w * i / cols[0]; pts.push([x, d / 2], [x, -d / 2]); }
    for (let j = 1; j < cols[1]; j++) { const z = -d / 2 + d * j / cols[1]; pts.push([w / 2, z], [-w / 2, z]); }
  }
  g.add(inst(cg, colM, pts.map(([x, z]) => [x, h / 2, z])));
  g.add(inst(new THREE.CylinderGeometry(0.3 + h * 0.03, 0.34 + h * 0.03, 0.22, 16), marble(), pts.map(([x, z]) => [x, 0.11, z])));
  const ds = doorSet(), ps = plasterSet();
  const bh = 0.36 + h * 0.035, list = [];
  if (round) {
    const cyl = new THREE.Mesh(new THREE.CylinderGeometry(R * 0.93, R * 0.93, h, 64, 1, true), toon(0xffffff, { ...rep(ds, 16, 1), roughness: 0.55 })); cyl.position.y = h / 2; g.add(cyl);
    const bt = bandTex().clone(); bt.repeat.set(Math.round(R * 2), 1); bt.needsUpdate = true;
    const bm = new THREE.Mesh(new THREE.CylinderGeometry(R * 1.04, R * 1.04, band, 64, 1, true), toon(0xffffff, { map: bt, side: THREE.DoubleSide })); bm.position.y = h + band / 2; g.add(bm);
    const N = Math.round(R * Math.PI * 2 / 0.9); for (let k = 0; k < N; k++) { const a = k / N * Math.PI * 2, out = V3(Math.sin(a), 0, Math.cos(a)); list.push([out.clone().multiplyScalar(R * 1.04).setY(h + band + 0.07), out]); }
  } else {
    const ww = w - 0.2, dd = d - 0.2;
    const box = new THREE.Mesh(new THREE.BoxGeometry(ww, h, dd), toon(wall, { ...rep(ps, ww / 6, h / 6) })); box.position.y = h / 2; g.add(box);
    const dt = rep(ds, cols[0] * 2, 1);
    for (const s of [1, -1]) { const door = new THREE.Mesh(new THREE.PlaneGeometry(ww - 0.1, h * 0.92), toon(0xffffff, { ...dt, roughness: 0.55 })); door.position.set(0, h * 0.46, s * (dd / 2 + 0.01)); if (s < 0) door.rotation.y = Math.PI; g.add(door); }
    const bt = bandTex().clone(); bt.repeat.set(w / 3, 1); bt.needsUpdate = true; const bt2 = bandTex().clone(); bt2.repeat.set(d / 3, 1); bt2.needsUpdate = true;
    const bm = [toon(0xffffff, { map: bt2 }), toon(0xffffff, { map: bt2 }), toon(0x1f5f5a), toon(0x1f5f5a), toon(0xffffff, { map: bt }), toon(0xffffff, { map: bt })];
    const b = new THREE.Mesh(new THREE.BoxGeometry(w + 0.5, band, d + 0.5), bm); b.position.y = h + band / 2; g.add(b);
    const y = h + band + 0.07, hw = w / 2 + 0.25, hd = d / 2 + 0.25;
    for (let x = -hw + 0.3; x <= hw - 0.3; x += 0.9) { list.push([V3(x, y, hd), V3(0, 0, 1)], [V3(x, y, -hd), V3(0, 0, -1)]); }
    for (let z = -hd + 0.75; z <= hd - 0.75; z += 0.9) { list.push([V3(hw, y, z), V3(1, 0, 0)], [V3(-hw, y, z), V3(-1, 0, 0)]); }
  }
  g.add(dougong(list, 0.9 + h * 0.02));
  g.userData.top = h + band + bh;
  return g;
}

// 完整的殿：可选重檐。返回 { group, top: 上层屋顶信息, height: 总高 }
export function hall({ w, d, h, ov = 1.6, roofH, double = false, tile = TILE.yellow, cols = [9, 5], wall, col, lite = false }) {
  const g = new THREE.Group(), band = 0.4 + h * 0.06;
  if (lite) {
    const box = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), toon(wall || 0xffffff, { ...rep(plasterSet(), w / 6, h / 6) })); box.position.y = h / 2; g.add(box);
    const bt = bandTex().clone(); bt.repeat.set(w / 3, 1); bt.needsUpdate = true;
    const bb = new THREE.Mesh(new THREE.BoxGeometry(w + 0.4, band, d + 0.4), toon(0xffffff, { map: bt })); bb.position.y = h + band / 2; g.add(bb);
    const r = hipRoof({ a: w / 2 + ov, b: d / 2 + ov, H: roofH, tile, lite: true, nu: 12, nv: 6 }); r.group.position.y = h + band; g.add(r.group);
    return { group: shadowy(g), top: r, height: h + band + roofH };
  }
  const body = hallBody({ w, d, h, cols, band, wall, col }); g.add(body);
  let y = body.userData.top, a = w / 2 + ov, b = d / 2 + ov, top;
  if (double) {
    const inset = Math.min(w, d) * 0.12, a1 = w / 2 - inset, b1 = d / 2 - inset, H1 = roofH * 0.45;
    const low = hipRoof({ a, b, H: H1, s0: (b1 + 0.05) / b, tile }); low.group.position.y = y; g.add(low.group);
    const h2 = H1 + h * 0.35;
    const up = hallBody({ w: a1 * 2, d: b1 * 2, h: h2, cols: [cols[0] - 2, cols[1] - 2], band, wall, col }); up.position.y = y; g.add(up);
    y += up.userData.top; a = a1 + ov; b = b1 + ov;
  }
  top = hipRoof({ a, b, H: roofH, tile }); top.group.position.y = y; g.add(top.group);
  top.y = y; return { group: shadowy(g), top, height: y + roofH };
}

// ---------- 汉白玉台基与栏杆 ----------
// 望柱（带柱头）、栏板，台边一圈螭首
function balustrade(g, runs, M) {
  const posts = [], heads = [], panels = [], spouts = [], m = new THREE.Matrix4();
  for (const { a, b, y, out, spout } of runs) {
    const len = a.distanceTo(b), n = Math.max(2, Math.round(len / 1.1)), dir = b.clone().sub(a).normalize(), yaw = Math.atan2(dir.x, dir.z);
    for (let i = 0; i <= n; i++) { const p = a.clone().lerp(b, i / n); posts.push([p.x, y + 0.42, p.z]); heads.push([p.x, y + 0.92, p.z]); if (spout && i % 2 === 0) spouts.push(orient(p.clone().addScaledVector(out, 0.4).setY(y - 0.18), out.clone().add(V3(0, -0.15, 0)))); }
    for (let i = 0; i < n; i++) { const p = a.clone().lerp(b, (i + 0.5) / n); panels.push(m.clone().compose(V3(p.x, y + 0.36, p.z), new THREE.Quaternion().setFromAxisAngle(_up, yaw), V3(1, 1, len / n - 0.18))); }
  }
  g.add(inst(new THREE.BoxGeometry(0.17, 0.84, 0.17), M, posts));
  g.add(inst(new THREE.CylinderGeometry(0.1, 0.12, 0.18, 10), M, heads)); g.add(inst(new THREE.SphereGeometry(0.1, 10, 8), M, heads.map(([x, y, z]) => [x, y + 0.12, z])));
  g.add(inst(new THREE.BoxGeometry(0.09, 0.5, 1), M, panels));
  if (spouts.length) g.add(inst(new THREE.CylinderGeometry(0.07, 0.11, 0.6, 6), M, spouts));
}
// tiers: [{w,d,h}] 自下而上；返回 { group, top: 顶面高度 }
export function terrace(tiers, { stairs = true, rail = true } = {}) {
  const g = new THREE.Group(); let y = 0; const runs = [];
  const M = marble(), edge = marble({ color: 0xd8d1c2 });
  for (const t of tiers) {
    const box = new THREE.Mesh(new THREE.BoxGeometry(t.w, t.h, t.d), toon(0xffffff, { ...rep(marbleSet(), t.w / 8, t.h / 8), roughness: 0.62 })); box.position.y = y + t.h / 2; g.add(box);
    for (const [hh, k] of [[0.14, 0.12], [0.1, t.h - 0.07]]) { const lip = new THREE.Mesh(new THREE.BoxGeometry(t.w + 0.22, hh, t.d + 0.22), edge); lip.position.y = y + k; g.add(lip); }
    y += t.h;
    if (rail) {
      const hw = t.w / 2 - 0.15, hd = t.d / 2 - 0.15;
      runs.push({ a: V3(-hw, 0, hd), b: V3(hw, 0, hd), y, out: V3(0, 0, 1), spout: true }, { a: V3(-hw, 0, -hd), b: V3(hw, 0, -hd), y, out: V3(0, 0, -1), spout: true }, { a: V3(hw, 0, -hd), b: V3(hw, 0, hd), y, out: V3(1, 0, 0), spout: true }, { a: V3(-hw, 0, -hd), b: V3(-hw, 0, hd), y, out: V3(-1, 0, 0), spout: true });
    }
    if (stairs) { // 踏步：一级一级，中间是御路石
      const sw = Math.min(6, t.w * 0.18), n = Math.max(3, Math.round(t.h / 0.18)), sh = t.h / n, run = t.h * 2.2 / n;
      for (let k = 0; k < n; k++) { const s = new THREE.Mesh(new THREE.BoxGeometry(sw, sh * (k + 1), run), edge); s.position.set(0, y - t.h + sh * (k + 1) / 2, t.d / 2 + t.h * 2.2 - run * (k + 0.5)); g.add(s); }
      const rp = new THREE.Mesh(new THREE.BoxGeometry(sw * 0.36, 0.08, Math.hypot(t.h, t.h * 2.2)), toon(0xf0ebe0, { roughness: 0.5 })); rp.position.set(0, y - t.h / 2 + 0.05, t.d / 2 + t.h * 1.1); rp.rotation.x = Math.atan2(t.h, t.h * 2.2); g.add(rp);
    }
  }
  if (rail) balustrade(g, runs, M);
  return { group: shadowy(g), top: y };
}
// 圆形台基（天坛圜丘、祈谷坛）
export function roundTerrace(tiers, { gaps = 4 } = {}) {
  const g = new THREE.Group(); let y = 0; const M = marble(), posts = [], heads = [], panels = [], m = new THREE.Matrix4();
  for (const t of tiers) {
    const c = new THREE.Mesh(new THREE.CylinderGeometry(t.r, t.r + 0.1, t.h, 96), toon(0xffffff, { ...rep(marbleSet(), Math.round(t.r), 1), roughness: 0.62 })); c.position.y = y + t.h / 2; g.add(c);
    const lip = new THREE.Mesh(new THREE.CylinderGeometry(t.r + 0.1, t.r + 0.1, 0.1, 96), marble({ color: 0xd8d1c2 })); lip.position.y = y + t.h - 0.05; g.add(lip);
    y += t.h; const n = Math.round(t.r * Math.PI * 2 / 1.1);
    const gap = a => gaps && Math.abs(Math.sin(a * gaps / 2)) < 0.06;
    for (let i = 0; i < n; i++) {
      const a = i / n * Math.PI * 2; if (gap(a)) continue;
      const x = Math.sin(a) * (t.r - 0.2), z = Math.cos(a) * (t.r - 0.2); posts.push([x, y + 0.4, z]); heads.push([x, y + 0.9, z]);
      const a2 = (i + 0.5) / n * Math.PI * 2; if (!gap(a2)) panels.push(m.clone().compose(V3(Math.sin(a2) * (t.r - 0.2), y + 0.34, Math.cos(a2) * (t.r - 0.2)), new THREE.Quaternion().setFromAxisAngle(_up, a2), V3(1, 1, (t.r - 0.2) * Math.PI * 2 / n - 0.18)));
    }
    for (let k = 0; k < gaps; k++) {
      const a = k / gaps * Math.PI * 2, sg = new THREE.Group(); sg.rotation.y = a; g.add(sg); const ns = Math.max(3, Math.round(t.h / 0.18)), sh = t.h / ns, run = t.h * 2.4 / ns;
      for (let j = 0; j < ns; j++) { const s = new THREE.Mesh(new THREE.BoxGeometry(2.4, sh * (j + 1), run), M); s.position.set(0, y - t.h + sh * (j + 1) / 2, t.r + t.h * 2.4 - run * (j + 0.5)); sg.add(s); }
    }
  }
  g.add(inst(new THREE.BoxGeometry(0.16, 0.8, 0.16), M, posts));
  g.add(inst(new THREE.CylinderGeometry(0.09, 0.11, 0.18, 10), M, heads)); g.add(inst(new THREE.SphereGeometry(0.09, 10, 8), M, heads.map(([x, y, z]) => [x, y + 0.12, z])));
  g.add(inst(new THREE.BoxGeometry(0.09, 0.48, 1), M, panels));
  return { group: shadowy(g), top: y };
}

// ---------- 宫墙 ----------
export function redWall(len, h = 4, { tile = TILE.yellow, thick = 1 } = {}) {
  const g = new THREE.Group();
  const w = new THREE.Mesh(new THREE.BoxGeometry(len, h, thick), toon(0xffffff, { ...rep(plasterSet('#9c2a1e'), len / 8, h / 8) })); w.position.y = h / 2; g.add(w);
  const base = new THREE.Mesh(new THREE.BoxGeometry(len + 0.1, 0.6, thick + 0.15), toon(0xffffff, { ...rep(ashlarSet('#8f897d'), len / 4, 0.3) })); base.position.y = 0.3; g.add(base);
  const cap = hipRoof({ a: len / 2 + 0.4, b: thick / 2 + 0.45, H: 0.55, tile, lift: 0.05, nu: 8, nv: 3, lite: true }); cap.group.position.y = h; g.add(cap.group);
  const bt = new THREE.Mesh(new THREE.BoxGeometry(len + 0.2, 0.25, thick + 0.3), toon(0x1f5f5a)); bt.position.y = h - 0.12; g.add(bt);
  return shadowy(g);
}

// ---------- 拱桥 ----------
// 侧面用带拱洞的形状挤出。spans: 各孔跨度；deck(x): 桥面高度；返回 { group, deckY(x), length, x0, holes }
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
    hole.absellipse(cx, springY + 0.6, r, r * (rise * 2), Math.PI, 0, true);
    hole.lineTo(cx + r, -depthBelow); hole.lineTo(cx - r, -depthBelow);
    shape.holes.push(hole); holes.push({ cx, r, spring: springY + 0.6, top: springY + 0.6 + r * rise * 2, path: hole }); x += s + pier;
  }
  const geo = new THREE.ExtrudeGeometry(shape, { depth: width, bevelEnabled: false, curveSegments: 24 });
  geo.translate(0, 0, -width / 2);
  const as = rep(ashlarSet('#' + new THREE.Color(color).getHexString()), 0.5, 1);
  const g = new THREE.Group(); g.add(new THREE.Mesh(geo, toon(0xffffff, { ...as, roughness: 0.85 })));
  // 拱券石：每个桥洞外沿一圈
  const vm = toon(new THREE.Color(color).multiplyScalar(0.92), { roughness: 0.85 });
  for (const h of holes) for (const s of [-1, 1]) {
    const pts = []; for (let k = 0; k <= 24; k++) { const a = Math.PI - k / 24 * Math.PI; pts.push(V3(h.cx + Math.cos(a) * (h.r + 0.18), h.spring + Math.sin(a) * (h.r * rise * 2 + 0.18), s * (width / 2 + 0.03))); }
    g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 24, 0.16, 4), vm));
  }
  return { group: shadowy(g), deckY: deck, length: L, x0, holes };
}

// 栏杆：沿桥两侧排望柱、栏板、扶手（返回柱子位置）
export function bridgeRail(g, br, width, step = 1.2, M = marble({ color: 0xe3ddd0 })) {
  const posts = []; for (let x = br.x0 - 2; x <= -br.x0 + 2; x += step) for (const s of [-1, 1]) posts.push([x, br.deckY(x), s * (width / 2 - 0.15)]);
  g.add(inst(new THREE.BoxGeometry(0.28, 1.1, 0.28), M, posts.map(([x, y, z]) => [x, y + 0.55, z])));
  const panels = [], rails = [], m = new THREE.Matrix4();
  for (let i = 0; i + 2 < posts.length; i += 2) {
    const [xa, ya, z] = posts[i], [xb, yb] = posts[i + 2], ang = Math.atan2(yb - ya, xb - xa), len = Math.hypot(xb - xa, yb - ya);
    panels.push(m.clone().makeRotationZ(ang).scale(V3(len - 0.28, 1, 1)).setPosition((xa + xb) / 2, (ya + yb) / 2 + 0.42, z));
    rails.push(m.clone().makeRotationZ(ang).scale(V3(len, 1, 1)).setPosition((xa + xb) / 2, (ya + yb) / 2 + 0.06, z));
  }
  g.add(inst(new THREE.BoxGeometry(1, 0.62, 0.13), M, panels));
  g.add(inst(new THREE.BoxGeometry(1, 0.12, 0.34), M, rails));
  return posts;
}

// ---------- 树 ----------
// type: pine（柏树，层层叠叠的深绿锥）/ round（槐树等成团的树冠）/ willow（垂柳）
const canopyCache = {};
function canopy(type) {
  if (canopyCache[type]) return canopyCache[type];
  const R = rng(type.length * 31), parts = [];
  const blob = (x, y, z, s, sy = s) => { const g = new THREE.IcosahedronGeometry(1, 2), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const k = 1 + (R() - 0.5) * 0.18; p.setXYZ(i, p.getX(i) * k, p.getY(i) * k, p.getZ(i) * k); } g.scale(s, sy, s); g.translate(x, y, z); parts.push(g); };
  if (type === 'pine') { for (let k = 0; k < 4; k++) { const c = new THREE.ConeGeometry(1 - k * 0.2, 1.2, 9, 1); c.translate((R() - .5) * 0.1, k * 0.65, (R() - .5) * 0.1); parts.push(c); } }
  else if (type === 'willow') { blob(0, 0.6, 0, 0.9, 0.7); for (let k = 0; k < 7; k++) { const a = k / 7 * Math.PI * 2; blob(Math.sin(a) * 0.75, 0.1 - R() * 0.3, Math.cos(a) * 0.75, 0.45, 0.85); } }
  else { blob(0, 0.2, 0, 0.75); for (let k = 0; k < 6; k++) { const a = k / 6 * Math.PI * 2 + R(); blob(Math.sin(a) * 0.6, (R() - 0.3) * 0.5, Math.cos(a) * 0.6, 0.45 + R() * 0.2); } blob(0, 0.75, 0, 0.5); }
  const geo = mergeGeometries(parts.map(p => { const q = p.index ? p.toNonIndexed() : p; q.deleteAttribute('uv'); return q; })); geo.computeVertexNormals();
  return canopyCache[type] = geo;
}
export function trees(list, type = 'round', color) {
  const g = new THREE.Group(), m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = V3(1, 1, 1), R = rng(list.length + 3);
  const trunk = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.1, 0.2, 1, 7), toon(0x5a3d2a, { roughness: 0.95 }), Math.max(1, list.length));
  const base = new THREE.Color(color || (type === 'pine' ? 0x24583a : type === 'willow' ? 0x8fbf5a : 0x3f7d3a));
  const crown = new THREE.InstancedMesh(canopy(type), toon(0xffffff, { roughness: 0.9, flatShading: type !== 'pine' }), Math.max(1, list.length));
  list.forEach(([x, y, z, k = 1], i) => {
    const h = (type === 'pine' ? 1.3 : 1.6) * k; m.compose(V3(x, y + h / 2, z), q.identity(), s.set(k, h, k)); trunk.setMatrixAt(i, m);
    q.setFromEuler(new THREE.Euler((R() - .5) * 0.15, R() * 6.28, (R() - .5) * 0.15));
    if (type === 'pine') m.compose(V3(x, y + h * 0.8, z), q, s.set(k * 1.1, k * 1.25, k * 1.1));
    else if (type === 'willow') m.compose(V3(x, y + h + 0.3 * k, z), q, s.set(k * 1.4, k * 1.5, k * 1.4));
    else m.compose(V3(x, y + h + 0.7 * k, z), q, s.set(k * 1.5, k * 1.25, k * 1.5));
    crown.setMatrixAt(i, m); crown.setColorAt(i, base.clone().offsetHSL((R() - .5) * 0.03, (R() - .5) * 0.1, (R() - .5) * 0.08));
  });
  trunk.count = crown.count = list.length;
  trunk.castShadow = crown.castShadow = true; crown.receiveShadow = true; g.add(trunk, crown); return g;
}

// 时间轴小工具
export const clamp01 = x => Math.max(0, Math.min(1, x));
export const ramp = (t, a, b) => clamp01((t - a) / (b - a));
export const ease = x => x * x * (3 - 2 * x);
export const lerpV = (a, b, k) => a.clone().lerp(b, k);
// 台词内某个词的时刻（相对台词开始）是否刚过：返回 0~1 的脉冲
export const pulse = (t, at, len = 0.8) => t < at ? 0 : Math.exp(-(t - at) / len * 3);
