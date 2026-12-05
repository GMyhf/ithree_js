// 场景环境：天空、东海、星月、日出、祥云、莲花、灯光。环境状态 storm（风暴）与 dawn（黎明）取 0..1，平滑过渡。
import * as THREE from 'three';
import { glowTexture } from './fx.js';

const V = (r, g, b) => new THREE.Vector3(r, g, b);
// 三套色板：夜晚 / 风暴 / 黎明（线性色值）
const PAL = {
  night: { top: V(.004, .008, .045), hor: V(.16, .05, .10), fog: V(.035, .03, .08), deep: V(.004, .02, .05), shallow: V(.02, .08, .16), light: V(.75, .8, 1), hemi: 0.9 },
  storm: { top: V(.01, .012, .02), hor: V(.06, .07, .09), fog: V(.04, .05, .06), deep: V(.003, .012, .02), shallow: V(.02, .06, .07), light: V(.45, .5, .6), hemi: 0.55 },
  dawn:  { top: V(.10, .22, .55), hor: V(1.0, .45, .18), fog: V(.65, .38, .30), deep: V(.01, .05, .10), shallow: V(.05, .20, .30), light: V(1.4, .95, .6), hemi: 1.6 },
};
// 海浪：方向、波数、速度、振幅（JS 与着色器共用，物体可以随浪起伏）
const WAVES = [[1, .2, .18, 1.1, .32], [-.4, 1, .24, .9, .25], [.7, -.7, .45, 1.9, .10], [-.9, -.3, .7, 2.4, .05], [.2, .95, 1.1, 3.1, .025]]
  .map(([x, z, k, s, a]) => { const l = Math.hypot(x, z); return [x / l, z / l, k, s, a]; });

export class World {
  constructor(scene) {
    this.scene = scene; this.storm = 0; this.dawn = 0; this.time = 0;
    this.c = {}; for (const k of ['top', 'hor', 'fog', 'deep', 'shallow', 'light']) this.c[k] = new THREE.Vector3();
    scene.fog = new THREE.FogExp2(0x000000, 0.012);
    this.sunDir = new THREE.Vector3(0, 0.05, -1).normalize();
    this.moonDir = new THREE.Vector3(-0.45, 0.42, -0.79).normalize();
    this.buildSky(); this.buildSea(); this.buildLights(); this.buildClouds();
    this.lotus = new Lotus(scene, this);
  }
  height(x, z, t = this.time) {
    let h = 0; const amp = this.amp;
    for (const [dx, dz, k, s, a] of WAVES) h += a * amp * Math.sin((dx * x + dz * z) * k + t * s);
    return h;
  }
  get amp() { return 1 + this.storm * 2.6 - this.dawn * 0.3; }

  buildSky() {
    const u = this.skyU = { uTop: { value: this.c.top }, uHor: { value: this.c.hor }, uFog: { value: this.c.fog }, uSun: { value: this.sunDir }, uSunAmt: { value: 0 } };
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(500, 48, 24), new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, uniforms: u,
      vertexShader: `varying vec3 p; void main(){ p = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
      fragmentShader: `varying vec3 p; uniform vec3 uTop,uHor,uFog,uSun; uniform float uSunAmt;
        void main(){ float h=p.y; vec3 c = mix(uHor, uTop, pow(smoothstep(-.02,.32,h),.55)); c = mix(uFog, c, smoothstep(-.06,.01,h));
          float s = max(dot(p,uSun),0.); c += vec3(1.,.55,.25)*uSunAmt*(pow(s,6.)*.6+pow(s,60.)*1.5) + vec3(1.,.9,.7)*uSunAmt*smoothstep(.9985,.9992,s)*8.;
          gl_FragColor=vec4(c,1.); }`,
    }));
    this.sky.renderOrder = -1; this.scene.add(this.sky);
    const n = 2200, a = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { const v = new THREE.Vector3().randomDirection(); v.y = Math.abs(v.y) * 0.95 + 0.03; v.normalize().multiplyScalar(450); a.set([v.x, v.y, v.z], i * 3); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(a, 3));
    this.stars = new THREE.Points(g, new THREE.PointsMaterial({ color: 0xfff4d6, size: 1.6, sizeAttenuation: false, transparent: true, fog: false, depthWrite: false }));
    this.scene.add(this.stars);
    this.moon = new THREE.Mesh(new THREE.SphereGeometry(16, 32, 16), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 2.1, 1.8), fog: false, transparent: true }));
    this.moon.position.copy(this.moonDir).multiplyScalar(420); this.scene.add(this.moon);
    this.halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture('rgba(255,230,180,.7)', 'rgba(255,200,150,.18)'), blending: THREE.AdditiveBlending, depthWrite: false, fog: false, transparent: true }));
    this.halo.scale.set(150, 150, 1); this.halo.position.copy(this.moon.position); this.scene.add(this.halo);
  }

  buildSea() {
    const g = new THREE.PlaneGeometry(700, 700, 320, 320); g.rotateX(-Math.PI / 2);
    const u = this.seaU = {
      uTime: { value: 0 }, uAmp: { value: 1 }, uW: { value: WAVES.map(w => new THREE.Vector4(w[0], w[1], w[2], w[3])) }, uA: { value: WAVES.map(w => w[4]) },
      uDeep: { value: this.c.deep }, uShallow: { value: this.c.shallow }, uHor: { value: this.c.hor }, uTop: { value: this.c.top }, uFogCol: { value: this.c.fog },
      uLDir: { value: new THREE.Vector3() }, uLCol: { value: this.c.light }, uFogD: { value: 0.012 }, uFlash: { value: 0 },
    };
    this.sea = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: u,
      vertexShader: `uniform float uTime,uAmp; uniform vec4 uW[5]; uniform float uA[5]; varying vec3 vW; varying vec3 vN; varying float vH;
        void main(){ vec4 wp = modelMatrix*vec4(position,1.); float h=0.; vec2 gr=vec2(0.);
          for(int i=0;i<5;i++){ vec4 w=uW[i]; float ph=dot(w.xy,wp.xz)*w.z+uTime*w.w; float a=uA[i]*uAmp; h+=a*sin(ph); gr+=a*cos(ph)*w.z*w.xy; }
          wp.y+=h; vN=normalize(vec3(-gr.x,1.,-gr.y)); vW=wp.xyz; vH=h; gl_Position=projectionMatrix*viewMatrix*wp; }`,
      fragmentShader: `uniform vec3 uDeep,uShallow,uHor,uTop,uFogCol,uLDir,uLCol; uniform float uTime,uAmp,uFogD,uFlash; varying vec3 vW; varying vec3 vN; varying float vH;
        void main(){ vec3 V=normalize(cameraPosition-vW);
          float r1=sin(vW.x*.9+uTime*1.6)*sin(vW.z*.7-uTime*1.3), r2=sin(vW.x*1.3-uTime*1.9+vW.z*1.1)*sin(vW.z*1.2+uTime*1.1);
          float dist=length(vW-cameraPosition); vec3 N=normalize(vN+vec3(r1,0.,r2)*.05*exp(-dist*.02));
          float fr=pow(1.-max(dot(N,V),0.),4.)*.8+.03; vec3 R=reflect(-V,N); R.y=abs(R.y);
          vec3 sky=mix(uHor,uTop,pow(smoothstep(0.,.32,R.y),.55));
          vec3 c=mix(uDeep,uShallow,clamp(vH*.35+.45,0.,1.)); c=mix(c,sky,fr);
          float sd=max(dot(R,uLDir),0.); c+=uLCol*(pow(sd,90.)*1.2+pow(sd,10.)*.1);
          float foam=smoothstep(.8,1.2,vH/(uAmp*.6)+r1*.15); c=mix(c,vec3(.6,.66,.72),foam*.3);
          c+=vec3(.6,.7,1.)*uFlash*.35;
          c=mix(c,uFogCol,1.-exp(-uFogD*uFogD*dist*dist)); gl_FragColor=vec4(c,1.); }`,
    }));
    this.scene.add(this.sea);
  }

  buildLights() {
    this.hemi = new THREE.HemisphereLight(0x9aa8ff, 0x10182a, 0.9); this.scene.add(this.hemi);
    this.key = new THREE.DirectionalLight(0xdfe6ff, 2.4); this.scene.add(this.key); this.scene.add(this.key.target);
    this.rim = new THREE.DirectionalLight(0xff7a4a, 1.3); this.rim.position.set(6, 3, 8); this.scene.add(this.rim);
  }

  buildClouds() {
    this.cloudMat = new THREE.MeshLambertMaterial({ color: 0xc8cce8, transparent: true, opacity: 0.7, depthWrite: false });
    this.clouds = [];
    const geo = new THREE.SphereGeometry(1, 18, 12);
    for (let i = 0; i < 16; i++) {
      const g = new THREE.Group(), n = 5 + (i % 4);
      for (let k = 0; k < n; k++) {
        const m = new THREE.Mesh(geo, this.cloudMat);
        m.position.set((k - n / 2) * 1.5 + Math.random(), Math.random() * 0.9 - (Math.abs(k - n / 2) * 0.2), Math.random() * 1.4);
        m.scale.setScalar(1.1 + Math.random() * 1.1); m.scale.y *= 0.6; g.add(m);
      }
      const a = Math.random() * Math.PI * 2, r = 70 + Math.random() * 90;
      g.position.set(Math.cos(a) * r, 18 + Math.random() * 18, Math.sin(a) * r - 20);
      g.scale.set(2 + Math.random() * 2, 1.2, 2 + Math.random() * 2); g.userData = { a, r, sp: 0.004 + Math.random() * 0.01, y: g.position.y };
      this.scene.add(g); this.clouds.push(g);
    }
  }

  update(dt, flash = 0) {
    this.time += dt;
    const { night, storm, dawn } = PAL, s = this.storm, d = this.dawn;
    for (const k of Object.keys(this.c)) this.c[k].copy(night[k]).lerp(storm[k], s).lerp(dawn[k], d);
    this.c.top.addScalar(flash * 0.15); this.c.hor.addScalar(flash * 0.2);
    this.scene.fog.color.setRGB(this.c.fog.x, this.c.fog.y, this.c.fog.z);
    this.scene.fog.density = 0.012 + s * 0.012 - d * 0.004;
    const lightDir = this.moonDir.clone().lerp(this.sunDir, d).normalize();
    this.seaU.uTime.value = this.time; this.seaU.uAmp.value = this.amp; this.seaU.uLDir.value.copy(lightDir);
    this.seaU.uFogD.value = this.scene.fog.density; this.seaU.uFlash.value = flash;
    this.skyU.uSunAmt.value = d;
    const sunY = -0.08 + d * 0.16; this.sunDir.set(0.15, sunY, -1).normalize();
    const vis = (1 - s) * (1 - d);
    this.stars.material.opacity = vis; this.moon.material.opacity = (1 - d) * (1 - s); this.halo.material.opacity = this.moon.material.opacity;
    this.hemi.intensity = night.hemi + (storm.hemi - night.hemi) * s + (dawn.hemi - night.hemi) * d + flash * 3;
    this.key.color.setRGB(this.c.light.x, this.c.light.y, this.c.light.z); this.key.position.copy(lightDir).multiplyScalar(30);
    this.key.intensity = 2.4 - s * 1.2 + d * 0.8;
    const cc = new THREE.Color(0xc8cce8).lerp(new THREE.Color(0x3a4050), s).lerp(new THREE.Color(0xffc0a0), d);
    this.cloudMat.color.copy(cc).addScalar(flash * 0.5);
    for (const c of this.clouds) {
      c.userData.a += c.userData.sp * dt * (1 + s * 4);
      c.position.x = Math.cos(c.userData.a) * c.userData.r; c.position.z = Math.sin(c.userData.a) * c.userData.r - 20;
      c.position.y = c.userData.y - s * 4;
    }
    this.lotus.update(dt);
  }
}

// 莲花：三层花瓣、莲蓬、荷叶。open 0..1 控制开放，glow 0..1 控制发光
class Lotus {
  constructor(scene, world) {
    this.world = world; this.open = 0; this.glow = 0; this.rise = 0;
    this.group = new THREE.Group(); scene.add(this.group);
    this.flower = new THREE.Group(); this.group.add(this.flower);
    const pg = new THREE.SphereGeometry(1, 20, 14); pg.translate(0, 1, 0); pg.scale(0.42, 0.5, 0.16);
    const col = [], p = pg.attributes.position, c0 = new THREE.Color(1, .95, .85), c1 = new THREE.Color(1, .35, .6);
    for (let i = 0; i < p.count; i++) { const k = Math.pow(p.getY(i) / 1.0, 1.6); const c = c0.clone().lerp(c1, Math.min(k, 1)); col.push(c.r, c.g, c.b); }
    pg.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    this.petalMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.45, emissive: 0xff4f8b, emissiveIntensity: 0, side: THREE.DoubleSide });
    this.petals = [];
    [[8, 1.1, 0.25, 0.55], [10, 1.45, 0.4, 0.95], [13, 1.8, 0.55, 1.35]].forEach(([n, len, r0, open], layer) => {
      for (let i = 0; i < n; i++) {
        const piv = new THREE.Group(), a = (i / n) * Math.PI * 2 + layer * 0.3;
        piv.rotation.y = a; this.flower.add(piv);
        const m = new THREE.Mesh(pg, this.petalMat); m.position.z = r0; m.scale.setScalar(len); piv.add(m);
        this.petals.push({ m, open, closed: 0.12 + layer * 0.05 });
      }
    });
    const podMat = new THREE.MeshStandardMaterial({ color: 0xd8d860, emissive: 0xffd040, emissiveIntensity: 0, roughness: 0.6 });
    this.pod = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.3, 0.35, 24), podMat); this.pod.position.y = 0.25; this.flower.add(this.pod);
    const leafMat = new THREE.MeshStandardMaterial({ color: 0x2f7a3c, roughness: 0.7, side: THREE.DoubleSide });
    this.leaves = [];
    for (let i = 0; i < 7; i++) {
      const r = 1.4 + Math.random() * 1.4, g = new THREE.CircleGeometry(r, 28, 0.25, Math.PI * 2 - 0.25); g.rotateX(-Math.PI / 2);
      const pp = g.attributes.position; for (let k = 0; k < pp.count; k++) pp.setY(k, Math.hypot(pp.getX(k), pp.getZ(k)) * 0.12);
      g.computeVertexNormals();
      const m = new THREE.Mesh(g, leafMat), a = (i / 7) * Math.PI * 2 + Math.random() * 0.4, d = 3 + Math.random() * 3.5;
      m.position.set(Math.cos(a) * d, 0, Math.sin(a) * d); m.rotation.y = Math.random() * 6; scene.add(m); this.leaves.push(m);
    }
    this.light = new THREE.PointLight(0xff8fc0, 0, 18, 1.5); this.light.position.y = 1.5; this.group.add(this.light);
      }
  update(dt) {
    const w = this.world, t = w.time;
    this.group.position.y = w.height(0, 0) - 3 + this.rise * 3;
    this.group.rotation.z = Math.sin(t * 0.8) * 0.03 * this.rise;
    for (const p of this.petals) p.m.rotation.x = p.closed + (p.open - p.closed) * this.open + Math.sin(t * 1.5 + p.open * 5) * 0.03 * this.open;
    this.flower.scale.setScalar(0.4 + this.rise * 0.6);
    this.petalMat.emissiveIntensity = this.glow * 0.35; this.pod.material.emissiveIntensity = this.glow * 0.8;
    this.light.intensity = this.glow * 3;
    for (const l of this.leaves) l.position.y = w.height(l.position.x, l.position.z) + 0.05 - (1 - this.rise) * 0.4;
  }
}
