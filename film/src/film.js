// 把世界装进浏览器：30 秒，120 BPM。window.draw(t) 画出第 t 秒，画面只由 t 决定。
import { THREE, C, clamp, lerp, seg, io, out, inn, back, pop, hash, plain, box, cyl, ball, wheel, make, shade, pin, swimRing, tree, cloud, sprite } from './kit.js';
import { toon, Inker, INK } from './toon.js';
import * as K from './comic.js';
const W = 1920, H = 1080, BEAT = .5, DUR = 30, cv = document.getElementById('c'), g = cv.getContext('2d');
const J = (p) => fetch(p).then((r) => r.json());
const [flood, cross, ware, land] = await Promise.all([J('/data/flood.json'), J('/data/cross.json'), J('/data/ware.json'), J('/node_modules/world-atlas/land-110m.json')]);
await Promise.all([document.fonts.load('100px Smiley', '你好'), document.fonts.load('700 30px JB', 'a')]);

const gl = new THREE.WebGLRenderer({ alpha: true, antialias: false, preserveDrawingBuffer: true }); gl.setSize(W, H, false);
gl.shadowMap.enabled = true; gl.shadowMap.type = THREE.PCFShadowMap; gl.setClearColor(0, 0);
const world = new THREE.Scene(), cam = new THREE.OrthographicCamera();
const inker = new Inker(gl, W, H);
const sun = new THREE.DirectionalLight('#ffffff', Math.PI); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.normalBias = .05; world.add(sun, sun.target);
const hero = pin(); world.add(hero);

/* ---------- 地球贴图：Natural Earth 1:1.1 亿陆地 ---------- */
const TW = 4096, TH = 2048, landCv = (sea, fill, blur, w = TW, h = TH) => {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d', { willReadFrequently: true }); x.fillStyle = sea; x.fillRect(0, 0, w, h); if (blur) x.filter = `blur(${blur}px)`;
  x.fillStyle = fill; x.beginPath(); const f = topojson.feature(land, land.objects.land), gs = f.features ?? [f];
  for (const { geometry: q } of gs) for (const poly of q.type === 'Polygon' ? [q.coordinates] : q.coordinates) for (const r of poly) {
    let o = 0; const u = r.map(([a, b], i) => { if (i) { const d = a - r[i - 1][0]; o -= Math.abs(d) > 180 ? Math.sign(d) * 360 : 0; } return [a + o, b]; }); // 跨 180° 经线时接着往外画，不横穿整张图
    if (Math.abs(u.at(-1)[0] - u[0][0]) > 180) u.push([u.at(-1)[0], -90], [u[0][0], -90]); // 绕极一圈的是南极洲，从极点封口
    for (const k of [-360, 0, 360]) { u.forEach(([a, b], i) => x[i ? 'lineTo' : 'moveTo']((a + k + 180) / 360 * w, (90 - b) / 180 * h)); x.closePath(); }
  }
  x.fill('evenodd'); return c;
};
const relief = landCv('#000', '#fff', 1.6, 1024, 512).getContext('2d').getImageData(0, 0, 1024, 512).data;
function globe(R) {
  const geo = new THREE.SphereGeometry(R, 360, 180), p = geo.attributes.position, u = geo.attributes.uv;
  for (let i = 0; i < p.count; i++) { const x = Math.min(1023, u.getX(i) * 1024 | 0), y = Math.min(511, (1 - u.getY(i)) * 512 | 0), k = 1 + .035 * io(relief[(y * 1024 + x) * 4] / 255); p.setXYZ(i, p.getX(i) * k, p.getY(i) * k, p.getZ(i) * k); }
  geo.computeVertexNormals(); const t = new THREE.CanvasTexture(landCv('#3fb2ff', '#6fe08c', 0)); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return shade(new THREE.Mesh(geo, toon({ map: t, roughness: .7 })));
}
const onGlobe = (R, lat, lon) => { const a = (lon + 180) * Math.PI / 180, b = (90 - lat) * Math.PI / 180; return new THREE.Vector3(-R * Math.cos(a) * Math.sin(b), R * Math.cos(b), R * Math.sin(a) * Math.sin(b)); };

/* ---------- 车、人、小车 ---------- */
const CAR = ['#ff4b5c', '#ffffff', '#ffc93c', '#7a5cf5', '#3ccf91', '#4166f5'];
const carM = CAR.map((c) => [box(c, 4.6, .85, 2, 0, .35, 0, .3), box('#243056', 2.5, .75, 1.75, -.25, 1.1, 0, .28), box(c, 2.2, .16, 1.6, -.25, 1.8, 0, .07), ...[[1.4, .85], [1.4, -.85], [-1.4, .85], [-1.4, -.85]].map(([x, z]) => wheel('#1b2340', .42, .35, x, .42, z)), box('#fff4c2', .1, .25, 1.6, 2.28, .7, 0, .04)]);
const busG = (c, L, cab) => [box(c, L, 2.5, 2.5, 0, .5, 0, .3), box(cab ? '#ffffff' : '#243056', cab ? L * .68 : L * .94, cab ? 2.7 : .85, 2.56, cab ? -L * .14 : 0, cab ? .6 : 1.75, 0, .15), ...[[L * .33, 1.1], [L * .33, -1.1], [-L * .3, 1.1], [-L * .3, -1.1]].map(([x, z]) => wheel('#1b2340', .55, .4, x, .55, z))];
const PEOPLE = ['#ffc93c', '#ffffff', '#3ccf91', '#7a5cf5', '#ff8fa3', '#ff9d3d'];
const manG = (c) => [cyl(c, .3, .5, 1.35), ball('#ffd9b8', .42, 0, 1.75, 0), ball('#1b2340', .43, -.05, 1.86, 0, 1, .82, 1)];
const amrG = (c, load) => [box(c, 1.5, .5, 1.3, 0, .12, 0, .18), box('#1b2340', 1.52, .14, 1.32, 0, .12, 0, .06), cyl('#ffffff', .45, .45, .08, 0, .6, 0), ...(load ? [box('#e8a765', 1.05, .9, 1.05, 0, .68, 0, .08), box('#fff1c9', 1.07, .2, .3, 0, 1.05, 0, .03)] : [])];
class Crowd { // 按 id 取模型，两帧之间插值
  constructor(d, parent, model) { this.d = d; this.parent = parent; this.model = model; this.m = new Map(); this.ix = d.frames.map((f) => new Map(f.a.map((a) => [a[0], a]))); }
  at(id, s) { const f = clamp(s / this.d.dt, 0, this.ix.length - 1.001), i = f | 0, k = f - i, a = this.ix[i].get(id); if (!a) return null; const b = this.ix[i + 1].get(id) ?? a; let r = b[5] - a[5]; r = Math.atan2(Math.sin(r), Math.cos(r)); return { id, kind: b[1], x: lerp(a[3], b[3], k), y: lerp(a[4], b[4], k), h: a[5] + r * k, v: Math.hypot(b[3] - a[3], b[4] - a[4]) }; }
  update(s, scale) { const f = clamp(s / this.d.dt, 0, this.ix.length - 1.001) | 0; this.m.forEach((o) => (o.visible = false)); for (const id of this.ix[f].keys()) { const a = this.at(id, s), key = id + ':' + a.kind; let o = this.m.get(key); if (!o) { o = this.model(a); this.m.set(key, o); this.parent.add(o); } const q = scale(a); o.visible = q > .01; o.scale.setScalar(Math.max(.01, q)); o.position.set(a.x, a.lift ?? 0, -a.y); o.rotation.y = a.h; } }
}
const pool = (gs) => { const base = gs.map((x) => make(...x)); return (i) => base[i % base.length].clone(); };

/* ---------- 场景 ---------- */
const S = [];
const add = (def) => { def.g = new THREE.Group(); def.root = new THREE.Group(); def.g.add(def.root); def.g.visible = false; world.add(def.g); def.build?.(def.root); S.push(def); };
const hopY = (t, h) => { const x = (t / BEAT) % 1; return h * 4 * x * (1 - x); }, hopS = (t) => { const x = (t / BEAT) % 1; return x < .16 ? .2 * (1 - x / .16) : x > .88 ? .14 * (x - .88) / .12 : -.06; };

add({ // 0 你好：一张展开的小地图
  t: 0, land: .5, bg: C.yellow, fg: C.ink, tab: '你好', url: 'github.com/Yoy0o', lines: [{ a: .5, b: 2, s: ['嗨，', '我是 Gary'], sub: '一个做地图的人' }, { a: 2, b: 3.55, s: ['爱好是', '把世界', '装进浏览器'] }],
  cam: { size: 23, az: .35, el: .5, y: 3.2, ox: 420, oy: 110 }, shadow: 15,
  build(r) {
    const map = document.createElement('canvas'); map.width = map.height = 1024; const x = map.getContext('2d'); x.fillStyle = '#f4f7fb'; x.fillRect(0, 0, 1024, 1024);
    x.fillStyle = '#9be3a9'; x.beginPath(); x.roundRect(90, 110, 270, 230, 40); x.fill(); x.beginPath(); x.roundRect(640, 640, 300, 270, 40); x.fill();
    const ln = (c, w, ...p) => { x.strokeStyle = c; x.lineWidth = w; x.lineCap = x.lineJoin = 'round'; x.beginPath(); p.forEach(([a, b], i) => x[i ? 'lineTo' : 'moveTo'](a, b)); x.stroke(); };
    x.strokeStyle = '#5bbcff'; x.lineWidth = 80; x.beginPath(); x.moveTo(-20, 700); x.bezierCurveTo(300, 560, 420, 980, 1050, 380); x.stroke();
    for (const p of [[[0, 420], [1024, 420]], [[420, 0], [420, 1024]], [[600, 0], [600, 1024]], [[0, 60], [1024, 60]], [[820, 0], [820, 1024]]]) ln('#d3daea', 34, ...p);
    ln('#ffc93c', 46, [0, 960], [512, 512], [1024, 190]);
    const tx = new THREE.CanvasTexture(map); tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = 8; this.f = [];
    for (let i = 0; i < 4; i++) { const h = new THREE.Group(), b = shade(new THREE.Mesh(new THREE.BoxGeometry(4, .22, 14), [0, 1, 2, 3, 4, 5].map((k) => k === 2 ? plain('#fff', { map: tx }) : plain('#dfe5f2')))), uv = b.geometry.attributes.uv; for (let k = 8; k < 12; k++) uv.setX(k, (uv.getX(k) + i) / 4); h.add(b); r.add(h); this.f.push([h, b]); }
    this.deco = [[-5.6, -4.4, tree(3.2)], [-4, -5, tree(2.4)], [5.2, 4.4, tree(3)], [4.6, -3.6, make(box('#ffffff', 2, 1.6, 1.8), cyl('#ff4b5c', .05, 1.7, 1.2, 0, 1.6, 0, 4))], [-5, 3.6, make(box('#ffffff', 1.6, 2.6, 1.6), box('#4166f5', 1.8, .3, 1.8, 0, 2.6, 0))]]; this.deco.forEach(([a, b, m]) => { m.position.set(a, .1, b); r.add(m); });
  },
  up(t) { // 四折地图，落地时弹开
    const k = pop(t, .5, .55), a = (1 - k) * 1.25; let x = 0, y = 0; const w = 4 * Math.cos(a);
    this.f.forEach(([h, b], i) => { const up = i % 2 ? 1 : -1; h.position.set((i - 1.5) * w, (Math.abs(Math.sin(a)) * 2) - .11, 0); h.rotation.z = up * a; });
    this.deco.forEach(([, , m], i) => { m.scale.setScalar(Math.max(.001, pop(t, .72 + i * .09, .4))); });
    const hi = t < 2 ? Math.sin((t - .5) * 12.5) * .22 * seg(t, .9, .2) * (1 - seg(t, 1.8, .2)) : 0;
    return { y: t > 2 ? hopY(t, 1.5) : 0, squash: t > 2 ? hopS(t) : 0, size: 2.1, tilt: hi, spin: t > 3 && t < 3.5 ? io(seg(t, 3, .5)) * Math.PI * 2 : 0, e: t < .75 ? 'squeeze' : t < 1.9 ? 'happy' : 'star', hand: t < 2 ? 'wave' : 'up' };
  },
});

add({ // 1 地球
  t: 4, bg: C.cobalt, fg: C.white, tab: '地球', url: 'github.com/Yoy0o/TerraView', lines: [{ s: ['先装', '一颗地球'], sub: 'TerraView · 刚学会刮风、下雨、下雪' }], src: '陆地轮廓：Natural Earth',
  cam: { size: 32, az: 0, el: .3, y: 1.8, ox: 420, oy: 160 }, shadow: 16,
  build(r) {
    this.w = new THREE.Group(); this.w.add(this.e = globe(8)); this.w.rotation.x = .28; r.add(this.w);
    this.cl = [0, 1, 2, 3].map((i) => { const c = cloud(); r.add(c); return c; });
    this.dr = Array.from({ length: 44 }, (_, i) => { const m = new THREE.Mesh(new THREE.CapsuleGeometry(.13, .62, 3, 8), new THREE.MeshBasicMaterial({ color: '#c4ecff' })); r.add(m); return m; });
    this.sn = Array.from({ length: 110 }, () => { const m = new THREE.Mesh(new THREE.SphereGeometry(.2, 12, 10), new THREE.MeshBasicMaterial({ color: '#fff' })); r.add(m); return m; });
    this.cap = shade(new THREE.Mesh(new THREE.SphereGeometry(1.1, 32, 12, 0, 6.3, 0, .95), plain('#fff'))); hero.body.add(this.cap);
  },
  up(t) {
    this.e.rotation.y = -1.95 - t * .33 - Math.PI * 2 * 0 + 0; const wind = io(seg(t, .4, .6));
    this.cl.forEach((c, i) => { const a = i * 1.6 + .5 + t * .75, y = [2.6, 5.2, -1.2, 3.9][i], R = 10.6 - Math.abs(y) * .28; c.position.set(Math.sin(a) * R, y, Math.cos(a) * R); c.scale.setScalar(Math.max(.001, 1.25 * pop(t, .15 + i * .1, .5))); });
    const rain = seg(t, 1, .15) * (1 - seg(t, 2.05, .2));
    this.dr.forEach((m, i) => { const c = this.cl[i % 4].position, k = (t * 2.1 + hash(i)) % 1; m.position.set(c.x + (hash(i + 90) - .5) * 2.9 + k * .4, c.y - .8 - k * 3, c.z + (hash(i + 50) - .5) * 1.2 + .3); m.rotation.z = .13; m.scale.setScalar(rain * (1 - k * .5) + .001); });
    const snow = seg(t, 2, .4); this.sn.forEach((m, i) => { const k = (t * .33 + hash(i)) % 1; m.position.set((hash(i + 7) - .5) * 23 + Math.sin(t * 3 + i) * .4, 13 - k * 22, 3 + hash(i + 31) * 9); m.scale.setScalar((.6 + hash(i) * .9) * snow * Math.min(1, k * 8, (1 - k) * 8) + .001); });
    this.cap.position.y = 2.35 + .06; const q = pop(t, 2.3, .8); this.cap.visible = q > 0; this.cap.scale.set(q, q * 1.02, q);
    return { y: 8.05, size: 1.75, squash: hopS(t) * .6, tilt: Math.sin(t * Math.PI) * .1 * wind, spin: t > 1.0 && t < 1.5 ? io(seg(t, 1, .5)) * 6.283 : 0, lift: hopY(t, .9), e: t < 1 ? 'happy' : t < 2 ? 'normal' : 'squeeze', hand: t < 1 ? 'up' : t < 2 ? 'idle' : 'cheek' };
  }, off() { this.cap.visible = false; },
});

{ const { nx, ny, dx, n, bed } = flood, raw = Uint8Array.from(atob(flood.h), (c) => c.charCodeAt(0)), Z = 2.1, X = nx + 2, Y = ny + 2, px = (i) => clamp(i - .5, 0, nx) * dx - nx * dx / 2, pz = (j) => ny * dx / 2 - clamp(j - .5, 0, ny) * dx;
  const cell = (i, j) => clamp(j - 1, 0, ny - 1) * nx + clamp(i - 1, 0, nx - 1), rim = (i, j) => i === 0 || j === 0 || i === X - 1 || j === Y - 1;
  const mesh = (m, base) => { const ge = new THREE.BufferGeometry(), idx = [], N = X * Y, p = new Float32Array((N + 2 * (X + Y) * 2) * 3); for (let j = 0; j < Y - 1; j++) for (let i = 0; i < X - 1; i++) { const a = j * X + i; idx.push(a, a + 1, a + X, a + 1, a + X + 1, a + X); }
    const ring = []; for (let i = 0; i < X; i++) ring.push(i); for (let j = 1; j < Y; j++) ring.push(j * X + X - 1); for (let i = X - 2; i >= 0; i--) ring.push((Y - 1) * X + i); for (let j = Y - 2; j > 0; j--) ring.push(j * X);
    ring.forEach((v, k) => { const a = N + k * 2, b = N + ((k + 1) % ring.length) * 2; idx.push(a, a + 1, b, b, a + 1, b + 1); }); ge.setIndex(idx); ge.setAttribute('position', new THREE.BufferAttribute(p, 3)); ge.setAttribute('color', new THREE.BufferAttribute(new Float32Array(p.length).fill(1), 3));
    const o = new THREE.Mesh(ge, m); o.frustumCulled = false; o.receiveShadow = true;
    o.set = (y, col) => { const c = ge.attributes.color.array; for (let j = 0; j < Y; j++) for (let i = 0; i < X; i++) { const v = j * X + i, q = v * 3; p[q] = px(i); p[q + 1] = y(cell(i, j)); p[q + 2] = pz(j); col(cell(i, j), c, q); }
      ring.forEach((v, k) => { const a = (N + k * 2) * 3; for (let e = 0; e < 2; e++) { p[a + e * 3] = p[v * 3]; p[a + e * 3 + 1] = e ? base : p[v * 3 + 1]; p[a + e * 3 + 2] = p[v * 3 + 2]; col(cell(v % X, v / X | 0), c, a + e * 3, 1); } }); ge.attributes.position.needsUpdate = ge.attributes.color.needsUpdate = true; ge.computeVertexNormals(); }; return o; };
  const h = new Float32Array(nx * ny), dh = new Float32Array(nx * ny), deep = new THREE.Color('#1f78f5'), foam = new THREE.Color('#ffffff'), side = new THREE.Color('#1763d6'), sand = new THREE.Color('#fff0c4'), hill = new THREE.Color('#54c97b'), soil = new THREE.Color('#d98a4a');
  const surf = (x, y) => { let s = 0, w = 0; const ci = x / dx | 0, cj = y / dx | 0; for (let j = cj - 3; j <= cj + 3; j++) for (let i = ci - 3; i <= ci + 3; i++) if (i >= 0 && j >= 0 && i < nx && j < ny) { const c = j * nx + i; s += bed[c] + h[c]; w++; } return s / w * Z; };
  add({ // 2 洪水：三驼峰溃坝，水面来自 HydroSim 求解器
    t: 8, bg: C.orange, fg: C.ink, tab: '洪水', url: 'github.com/Yoy0o/hydrosim-web', lines: [{ s: ['洪水，', '先演一遍'], sub: 'HydroSim · 浏览器里的水动力' }], src: '水面由 HydroSim 求解器实算 · 三驼峰溃坝算例',
    cam: { size: 63, az: .42, el: .6, y: 1, ox: 340, oy: 190 }, shadow: 46,
    build(r) {
      r.add(this.ter = mesh(toon({ vertexColors: true, roughness: .85 }), -4)); this.ter.castShadow = true;
      this.ter.set((c) => bed[c] * Z, (c, a, q, s) => { const k = s ? soil : sand.clone().lerp(hill, clamp(bed[c] * 2.2)); a[q] = k.r; a[q + 1] = k.g; a[q + 2] = k.b; });
      r.add(this.wat = mesh(toon({ vertexColors: true, gloss: .992 }), -.02)); this.wat.scale.set(.9985, 1, .997);
      r.add(this.dam = make(box('#ffffff', 1.2, 5.6, 30.4, 0, 0, 0, .3), ...[0, 1, 2, 3, 4].map((i) => box('#ff4b5c', 1.3, 5.7, 3, 0, 0, -12.2 + i * 6.1, .3)))); this.dam.position.x = 16 - 37.5;
      r.add(this.lh = make(cyl('#ffffff', 1.05, 1.5, 6), cyl('#ff4b5c', 1.22, 1.35, 1.5, 0, 1.8, 0), cyl('#ff4b5c', 1.08, 1.16, 1.2, 0, 4.6, 0), cyl('#ffe27a', .75, .75, 1.3, 0, 6, 0), cyl('#1b2340', .1, 1.25, 1.1, 0, 7.3, 0))); this.lh.position.set(47.5 - 37.5, 5.7, 0);
      this.duck = make(ball('#ffd93b', 1.5, 0, .6, 0, 1.25, .8, 1), ball('#ffd93b', .95, .95, 2.1, 0), ball('#ff8a2b', .4, 1.95, 2, 0, 1.2, .5, .9), ball('#1b2340', .14, 1.55, 2.4, .6), ball('#1b2340', .14, 1.55, 2.4, -.6), ball('#ffd93b', .5, -1.8, 1.2, 0)); r.add(this.duck); this.ring = swimRing(); hero.add(this.ring);
      this.path = new THREE.CatmullRomCurve3([[8, 15], [16, 15], [30, 15], [38, 9], [47, 4.5], [57, 6], [66, 11]].map(([a, b]) => new THREE.Vector3(a, 0, b))); this.path2 = new THREE.CatmullRomCurve3([[5, 25.5], [13, 25], [26, 24], [36, 24.5], [46, 27], [56, 25], [63, 21]].map(([a, b]) => new THREE.Vector3(a, 0, b)));
    },
    up(t) {
      const s = Math.max(0, t - .5) * 6.4, f = clamp(s / flood.dt, 0, n - 1.01), i = f | 0, k = f - i, A = i * nx * ny, B = A + nx * ny;
      for (let c = 0; c < h.length; c++) { h[c] = lerp(raw[A + c], raw[B + c], k) / 128; dh[c] = Math.abs(raw[B + c] - raw[A + c]) / 128; }
      for (let q = 0; q < 2; q++) for (let j = 1; j < ny - 1; j++) for (let x = 1; x < nx - 1; x++) { const c = j * nx + x; dh[c] = (dh[c] * 2 + dh[c - 1] + dh[c + 1] + dh[c - nx] + dh[c + nx]) / 6; }
      const rise = pop(t, -.12, .5), rp = (c) => { if (t > .5) return 0; const x = (c % nx) * dx - 8, y = (c / nx | 0) * dx - 15, d = Math.hypot(x, y); return .28 * Math.sin(d * 1.3 - t * 16) * Math.exp(-d * .12) * seg(t, 0, .08) * (1 - seg(t, .1, .5)); };
      const wet = (c) => h[c] > .012, lv = (c) => { if (wet(c)) return (bed[c] + h[c] * rise + rp(c)) * Z; let q = 0, w = 0; const i = c % nx, j = c / nx | 0; for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { const x = i + a, y = j + b, e = y * nx + x; if (x >= 0 && y >= 0 && x < nx && y < ny && wet(e)) { q += bed[e] + h[e] * rise; w++; } } return Math.min(w ? q / w * Z - .02 : 1e9, bed[c] * Z - (w ? .02 : .35)); };
      this.wat.set(lv, (c, a, q, e) => { const m = e ? 0 : clamp((dh[c] - .012) * 9) * .8, o = e ? side : deep; a[q] = lerp(o.r, 1, m); a[q + 1] = lerp(o.g, 1, m); a[q + 2] = lerp(o.b, 1, m); });
      this.wat.visible = t > -.12; const up = inn(seg(t, .42, .3)); this.dam.position.y = up * 46; this.dam.visible = up < 1; this.lh.scale.setScalar(Math.max(.001, pop(t, .1, .5)));
      const go = (p, e) => p.getPoint(clamp(e)), e = seg(t, .55, 3.1), a = go(this.path, out(e) * .55 + e * .42), d = go(this.path2, out(seg(t, .6, 3.2)) * .5 + e * .4), bob = Math.sin(t * 9) * .15;
      this.duck.position.set(d.x - 37.5, surf(d.x, d.z) - .3 + bob, 15 - d.z); this.duck.rotation.set(Math.sin(t * 7) * .12, .5 - Math.sin(t * 2) * .7, Math.cos(t * 8) * .1); this.duck.scale.setScalar(Math.max(.001, pop(t, .05, .5)));
      this.ring.visible = true; this.s ??= 0; return { x: a.x - 37.5, z: 15 - a.z, y: surf(a.x, a.z) - 1.6 + bob, size: 2.7, tilt: Math.sin(t * 6.3) * .16, e: t < .5 ? 'happy' : t < 2.2 ? 'shock' : 'happy', hand: t < .5 ? 'hold' : t < 2.2 ? 'cheek' : 'up' };
    }, off() { this.ring.visible = false; },
  });
}

add({ // 3 路口：车和行人来自 TrafficSim，小图钉就是其中一位行人
  t: 12, bg: C.sky, fg: C.ink, tab: '路口', url: 'github.com/Yoy0o/trafficsim-web', lines: [{ s: ['路口，', '先堵一遍'], sub: 'TrafficSim · 用实测流量推演车和人' }], src: '车与行人由 TrafficSim 实算 · 需求数据：多伦多市开放数据（OGL-Toronto）',
  cam: { size: 66, az: .7, el: .6, y: 0, ox: 420, oy: 165 }, shadow: 36,
  build(r) {
    const R = 27, K = R * 2, a = 6.6, m = [box('#55b97a', K, 2.4, K, 0, -2.55, 0, .8), box('#4a5578', K, .1, 13.2, 0, -.1, 0, .02), box('#4a5578', 13.2, .1, K, 0, -.1, 0, .02)];
    for (const [i, j] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) { const w = R - 7.6; m.push(box('#eef1f8', w, .16, w, i * (7.6 + w / 2), -.1, j * (7.6 + w / 2), .05), box('#7fdc98', w - 5, .1, w - 5, i * (7.6 + 5 + (w - 5) / 2), .05, j * (7.6 + 5 + (w - 5) / 2), .04)); }
    for (const q of [-1, 1]) for (let i = 0; i < 9; i++) { const v = -5.9 + i * 1.47; m.push(box('#ffffff', .75, .06, 3.4, v, -.02, q * 8.6, .01), box('#ffffff', 3.4, .06, .75, q * 8.6, -.02, v, .01)); }
    for (let d = 12; d < R; d += 4.2) for (const q of [-1, 1]) for (const l of [-3.3, 3.3]) m.push(box('#c8d0e6', 2, .05, .16, q * (d + 1), -.02, l, .01), box('#c8d0e6', .16, .05, 2, l, -.02, q * (d + 1), .01));
    for (const q of [-1, 1]) m.push(box('#ffc93c', R - 11, .05, .2, q * (11 + (R - 11) / 2), -.02, 0, .01), box('#ffc93c', .2, .05, R - 11, 0, -.02, q * (11 + (R - 11) / 2), .01));
    r.add(make(...m)); this.b = [];
    const house = (x, z, w, h, d, c, roof) => { const q = [box(c, w, h, d, 0, 0, 0, .3), box(roof, w + .5, .6, d + .5, 0, h, 0, .2)]; for (let y = 1.3; y < h - 1.2; y += 2.2) for (let i = -1; i <= 1; i++) q.push(box('#ffe9a8', w * .2, 1.1, .1, i * w * .29, y, d / 2 + .02, .03), box('#ffe9a8', .1, 1.1, d * .2, w / 2 + .02, y, i * d * .29, .03)); const o = make(...q); o.position.set(x, .1, z); r.add(o); this.b.push(o); };
    house(-19.5, -19.5, 9, 13, 9, '#ff8f7a', '#ffffff'); house(19.5, -19.8, 9, 9, 8.5, '#ffffff', '#4166f5'); house(-20.3, 19.5, 7.5, 5, 8, '#ffd970', '#ff4b5c');
    for (const [x, z, h] of [[18, 17, 5], [22.5, 20, 6.4], [17.5, 22.8, 4.4], [-13.8, 23, 4], [23, -13.6, 4.2], [-13.6, -23.5, 4.4]]) { const o = tree(h); o.position.set(x, .1, z); r.add(o); this.b.push(o); }
    this.lamps = cross.world.lamps.map((l, i) => { if (l.kind !== 'vehicle-signal') return null; const o = make(cyl('#1b2340', .13, .16, 4.6), box('#1b2340', .9, 2.5, .9, 0, 4.2, 0, .25)); o.position.set(l.x * 1.06, 0, -l.y * 1.06); const b = new THREE.Mesh(new THREE.SphereGeometry(.62, 16, 12), new THREE.MeshBasicMaterial()); b.position.y = 5.5; o.add(b); o.b = b; r.add(o); return o; });
    const cars = pool(carM), bus = pool([busG('#ff4b5c', 12)]), truck = pool([busG('#3ccf91', 11.5, 1)]), men = pool(PEOPLE.map(manG)); this.crowd = new Crowd(cross, r, (a) => [cars, truck, bus, men][a.kind](a.kind === 3 ? a.id * 7 : a.id * 5));
  },
  up(t) {
    const s = 15.4 + t * 4, R = 24.5; this.b.forEach((o, i) => o.scale.set(1, Math.max(.001, pop(t, .02 + i * .045, .45)), 1));
    this.crowd.update(s, (a) => { if (a.id === 1000492) return 0; const e = Math.max(Math.abs(a.x), Math.abs(a.y)), k = clamp((R + 1 - e) / 3) * pop(t, Math.max(0, e * .012 - .05), .35); return a.kind === 3 ? k * 1.35 : k; });
    const f = cross.frames[Math.min(cross.frames.length - 1, s / cross.dt | 0)].l; this.lamps.forEach((o, i) => o?.b.material.color.set(['#5a6482', '#ff4b5c', '#ffc93c', '#35e08f'][f[i]]));
    const a = this.crowd.at(1000492, s), v = a.v > .05; return { x: a.x, z: -a.y, y: 0, size: 1.95, lift: v ? hopY(t * 2, .8) : 0, squash: v ? hopS(t * 2) * .7 : 0, e: t < 1 ? 'normal' : 'flat', hand: 'go' };
  },
});

add({ // 4 仓库：24 台小车来自 TrafficSim
  t: 16, bg: C.violet, fg: C.white, tab: '仓库', url: 'github.com/Yoy0o/trafficsim-web', lines: [{ s: ['仓库，', '先跑一遍'], sub: 'TrafficSim · 24 台小车，互相让路' }], src: '小车轨迹由 TrafficSim 实算',
  cam: { size: 48, az: -.66, el: .66, y: 0, ox: 450, oy: 135 }, shadow: 29,
  build(r) {
    r.position.set(0, 0, 0); const q = this.in = new THREE.Group(); q.position.set(-20, 0, 20); r.add(q);
    const fl = [box('#dfe4f5', 41, 2, 41, 20, -2, -20, .7), box('#ffc93c', 34, .06, .3, 19.5, 0, -8.3, .02), box('#ffc93c', 34, .06, .3, 19.5, 0, -2.4, .02)]; q.add(make(...fl)); this.rk = [];
    const col = ['#ff4b5c', '#ffc93c', '#3ccf91', '#4166f5', '#ff9d3d', '#e8a765', '#ffffff']; let n = 0;
    for (const b of ware.world.blocks.filter((b) => b.role === 'rack')) { const x0 = b.ring[0], x1 = b.ring[2], y0 = b.ring[1], y1 = b.ring[5], w = x1 - x0, L = y1 - y0, m = []; for (const h of [.35, 1.65]) m.push(box('#4b4f86', w, .16, L, 0, h, 0, .04)); for (let z = -L / 2; z <= L / 2 + .1; z += L / 7) for (const x of [-w / 2 + .1, w / 2 - .1]) m.push(box('#4b4f86', .2, 2.9, .2, x, 0, z, .04)); for (const h of [.5, 1.8]) for (let z = -L / 2 + 1; z < L / 2 - .5; z += 1.42) for (const x of [-.5, .5]) if (hash(++n) > .13) m.push(box(col[hash(n + 300) * 7 | 0], .82, .65 + hash(n + 77) * .35, 1.05, x, h, z, .1)); const o = make(...m); o.position.set((x0 + x1) / 2, 0, -(y0 + y1) / 2); q.add(o); this.rk.push(o); }
    for (const b of ware.world.blocks.filter((b) => b.role === 'station')) { const o = make(box('#ffffff', 2.6, 1, 1.5, 0, 0, 0, .2), box('#3ccf91', 2.7, .22, 1.6, 0, 1, 0, .08), box('#1b2340', .9, .7, .12, 0, 1.4, 0, .05)); o.position.set((b.ring[0] + b.ring[2]) / 2, 0, -1.7); q.add(o); this.rk.push(o); }
    const e = pool([amrG('#ff9d3d'), amrG('#ff9d3d', 1)]); this.crowd = new Crowd(ware, q, (a) => e(a.id === 10 ? 0 : a.kind));
  },
  up(t) { const s = 1.6 + t * 4.6; this.rk.forEach((o, i) => o.scale.set(1, Math.max(.001, pop(t, i * .05, .45)), 1)); this.crowd.update(s, (a) => 1.12 * pop(t, .05 + (a.id % 8) * .03, .35)); const a = this.crowd.at(10, s); return { x: a.x - 20, z: 20 - a.y, y: .75, size: 1.45, squash: hopS(t) * .5, tilt: Math.sin(t * 6.28) * .1, e: 'star', hand: 'go' }; },
});

add({ // 5 积木：GeoVerse Labs 的工具，由 AI 小图钉来拼
  t: 20, bg: C.green, fg: C.ink, tab: '积木', url: 'github.com/GeoVerseLabs', lines: [{ s: ['工具拆成积木，', 'AI 也能拼'], fs: 128, sub: 'GeoVerse Labs · 地图工具链' }],
  cam: { size: 28.5, az: -.2, el: .2, y: 4.2, ox: 440, oy: 190 }, shadow: 16,
  build(r) {
    r.add(make(box('#ffffff', 19, 1, 8, 0, -1, 0, .4))); const N = [['坐标', '#8b6cf6', '#fff'], ['地址', '#ffffff', C.ink], ['瓦片', '#fbbf24', C.ink], ['寻路', '#22d3ee', C.ink], ['布局', '#fb7185', C.ink], ['编辑', '#4f8cff', '#fff']], P = [[-5.3, 0], [0, 0], [5.3, 0], [-2.65, 3.1], [2.65, 3.1], [0, 6.2]];
    this.bl = N.map(([s, c, f], i) => { const o = make(box(c, 5, 3, 4, 0, 0, 0, .35), ...[-1.3, 1.3].map((x) => cyl(c, .62, .62, .45, x, 2.95, 0))); const l = sprite((x, w, h) => { x.font = '190px Smiley'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = f; x.fillText(s, w / 2, h / 2 + 6); }, 512, 256, 4.6, 2.3); l.position.set(0, 1.5, 2.02); o.add(l); r.add(o); return { o, x: P[i][0], y: P[i][1], t: .5 + i * .5 }; });
    r.add(this.bot = pin('#7a5cf5', true)); this.side = null;
  },
  up(t) {
    let bx = -9, by = 11; const last = this.bl.length;
    this.bl.forEach((b, i) => { const g0 = b.t - .42, hold = seg(t, g0, .22), fall = inn(seg(t, b.t - .2, .2)), top = b.y + lerp(5.2, 3.3, b.y / 6.2); b.o.visible = t > g0; b.o.position.set(b.x, lerp(top, b.y, fall), 0); const sq = t > b.t ? .16 * Math.exp(-(t - b.t) * 9) * Math.cos((t - b.t) * 26) : 0; b.o.scale.set((1 + sq * .5) * Math.max(.001, back(hold)), (1 - sq) * Math.max(.001, back(hold)), 1); });
    const tt = clamp((t - .28) / .5, 0, last - 1), i = tt | 0, k = io(tt - i), A = this.bl[i], B = this.bl[Math.min(last - 1, i + 1)], end = io(seg(t, 2.85, .4)); bx = lerp(lerp(A.x, B.x, k), 7.6, end); by = lerp(lerp(A.y, B.y, k) + lerp(8.4, 6.5, lerp(A.y, B.y, k) / 6.2), 3.35, end);
    this.bot.pose({ t, e: end === 1 ? 'happy' : 'star', hand: end === 1 ? 'up' : 'down', x: bx, y: by + Math.sin(t * 8) * .12 * (1 - end) - .2, z: end * .6, size: 1.35, yaw: -.2, pitch: -.12, tilt: Math.sin(t * 6) * .08, blink: 0, squash: end === 1 ? hopS(t) * .6 : 0 });
    if (end === 1) this.bot.position.y = 3.35 + hopY(t, .8);
    const j = seg(t, 2.95, .4), hx = lerp(-9, 0, io(j)), hy = lerp(0, 9.45, j) + Math.sin(j * Math.PI) * 3.4; return { x: hx, y: hy, z: 1.2 * (1 - j), size: 1.55, pitch: -.12, squash: j === 0 || j === 1 ? hopS(t) : -.15, lift: j === 0 || j === 1 ? hopY(t, .9) : 0, e: j === 0 ? 'normal' : 'happy', hand: j === 0 ? 'idle' : 'up' };
  },
});

add({ // 6 收尾：标签页开多了，再收成一颗住满东西的小星球
  t: 24, bg: C.yellow, fg: C.ink, tab: '更多', url: 'github.com/Yoy0o', lines: [{ a: 0, b: 1.9, s: ['标签页好像', '开得有点多'], fs: 150 }, { a: 2, b: 9, s: ['欢迎来逛！'], fs: 190, big: 'github.com/Yoy0o' }],
  cam: { size: 31, az: 0, el: .3, y: 1.8, ox: 420, oy: 165 }, shadow: 17,
  build(r) {
    this.w = new THREE.Group(); this.w.rotation.x = .28; r.add(this.w); this.w.add(this.e = globe(7.4)); this.st = [];
    const put = (o, s, a, b, tw = 0) => { o.scale.setScalar(s); const h = new THREE.Group(), d = new THREE.Vector3(Math.sin(a) * Math.cos(b), Math.sin(b), Math.cos(a) * Math.cos(b)); h.position.copy(d.clone().multiplyScalar(7.45)); h.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d); o.rotation.y = tw; h.add(o); r.add(h); this.st.push({ h, a, b, o, s }); };
    const [car, car2, bus, amr, man] = [make(...carM[0]), make(...carM[3]), make(...busG('#ff4b5c', 9)), make(...amrG('#ff9d3d', 1)), make(...manG('#7a5cf5'))];
    const duck = S[2].duck.clone(), lh = S[2].lh.clone(), blk = S[5].bl[4].o.clone(); [duck, lh, blk].forEach((o) => (o.position.set(0, 0, 0), o.visible = true));
    put(tree(3.4), 1, .5, .85); put(car, .62, -.75, .52, .4); put(lh, .52, .95, .62); put(amr, 1.15, .28, .28, .5); put(blk, .5, -.35, .15, .1); put(duck, .7, .95, .02, .3); put(tree(3), 1, -1.05, .95); put(bus, .42, -1.15, .1, .9); put(man, 1.05, -.05, .72); put(tree(2.6), 1, .72, .4); put(car2, .55, .45, -.18, -.6);
    this.bot = pin('#7a5cf5', true); this.bot.pose({ e: 'happy', hand: 'up', pitch: -.1 }); put(this.bot, .8, -.62, .98); this.cl = [0, 1, 2].map(() => { const c = cloud(); r.add(c); return c; });
    this.cf = Array.from({ length: 84 }, (_, i) => { const m = new THREE.Mesh(new THREE.BoxGeometry(.72, .1, .46), plain([C.red, C.cobalt, C.green, C.white, C.violet, C.orange][i % 6], { side: 2 })); r.add(m); return m; });
  },
  up(t) {
    this.e.rotation.y = -2.1 - t * .2; const T = 2;
    this.st.forEach(({ h }, i) => h.scale.setScalar(Math.max(.001, pop(t, T + .04 + i * .05, .5) * (1 + .06 * Math.max(0, Math.sin((t - T) * Math.PI * 2 + i))))));
    this.cl.forEach((c, i) => { const a = i * 2.1 + t * .6, y = [3, -2.4, 5.6][i]; c.position.set(Math.sin(a) * 10.2, y, Math.cos(a) * 10.2); c.scale.setScalar(1.1); });
    this.cf.forEach((m, i) => { const q = t - T, a = hash(i) * 6.283, v = 9 + hash(i + 40) * 15; m.visible = q > 0 && q < 3.8; const dr = 1 - Math.exp(-q * 2.2); m.position.set(Math.cos(a) * v * dr * .75, 9 + Math.abs(Math.sin(a)) * v * dr * .55 - q * q * 1.1 - q * 1.4, 7 + Math.sin(a * 3) * 2); m.rotation.set(q * (3 + hash(i) * 5), q * 4, i); m.scale.setScalar(1 - seg(q, 3, .8)); });
    const calm = t < T, big = seg(t, T - .2, .2) * (1 - seg(t, T, .3));
    return { y: 7.5, size: 1.9, lift: calm ? 0 : hopY(t, t > 4.9 ? 0 : 1.2), squash: calm ? hopS(t) * .3 + big * .25 : t > 5 ? 0 : hopS(t), tilt: calm ? Math.sin(t * 5) * .1 : Math.sin((t - T) * 6.283) * .16, spin: calm ? Math.sin(t * 6.283) * .5 : 0, face: calm ? -.35 : -.25, e: calm ? 'flat' : t < 3.9 ? 'happy' : 'star', hand: calm ? 'cheek' : t > 4 ? 'wave' : 'up' };
  },
});

/* ---------- 浏览器外框 ---------- */
const MORE = ['ENCBridge', 'Baton', 'agent-hub', 'webProj', 'precise', 'line-finder', 'map-server', 'cn-coding', 'sar', 'skills', 'mybatis'], MC = [C.cobalt, C.orange, C.sky, C.violet, C.green, C.red];
const tabs = [...S.map((s, i) => ({ name: s.tab, bg: s.bg, fg: s.fg, t: i ? s.t - .3 : -1, s: i })), ...MORE.map((name, i) => ({ name, bg: MC[i % 6], fg: [0, 3, 5].includes(i % 6) ? C.white : C.ink, t: 24.25 + i * (i < 4 ? .2 : .11) - Math.max(0, i - 4) * 0 + (i >= 4 ? .4 : 0), s: -1 }))];
const rr = (x, y, w, h, r) => { g.beginPath(); g.roundRect(x, y, Math.max(0, w), h, r); };
const TOP = 66, BAR = 76;
function layout(t) { const open = tabs.map((b) => back(seg(t, b.t, .28), 1.4) * (t > b.t ? 1 : 0)), n = open.reduce((a, b) => a + b, 0), w = Math.min(236, (W - 150) / Math.max(1, n)); let x = 28; return tabs.map((b, i) => { const q = { ...b, x, w: w * open[i], o: open[i] }; x += q.w; return q; }).concat({ x }); }
const mix = (a, b, k) => '#' + new THREE.Color(a).lerp(new THREE.Color(b), k).getHexString();
function chrome(t, cur) {
  const L = layout(t); g.fillStyle = C.ink; g.fillRect(0, 0, W, TOP); L.slice(0, -1).forEach((b, i) => {
    if (b.w < 2) return; const on = i === cur, y = on ? 10 : 16, h = TOP - y + (on ? 2 : 0), m = on ? 0 : 3; g.globalAlpha = 1; g.fillStyle = b.bg; rr(b.x + m, y, b.w - m * 2, h, [16, 16, on ? 0 : 0, on ? 0 : 0]); g.fill(); if (!on) { g.fillStyle = 'rgba(27,35,64,.16)'; g.fill(); }
    g.save(); g.clip(); g.fillStyle = b.fg; const py = y + 27; g.beginPath(); g.arc(b.x + 32, py - 4, 9, Math.PI * .85, Math.PI * .15); g.lineTo(b.x + 32, py + 13); g.closePath(); g.fill(); g.fillStyle = b.bg; g.beginPath(); g.arc(b.x + 32, py - 4, 3.6, 0, 7); g.fill();
    g.fillStyle = b.fg; g.font = '32px Smiley'; g.textBaseline = 'middle'; g.textAlign = 'left'; if (b.w > 78) g.fillText(b.name, b.x + 54, y + 29); g.restore();
  });
  const px = L.at(-1).x + 34; g.strokeStyle = 'rgba(255,255,255,.8)'; g.lineWidth = 4; g.lineCap = 'round'; g.beginPath(); g.moveTo(px - 10, 40); g.lineTo(px + 10, 40); g.moveTo(px, 30); g.lineTo(px, 50); g.stroke();
}
function address(t, s) {
  g.fillStyle = s.bg; g.fillRect(0, TOP, W, BAR + 6); g.fillStyle = INK; g.fillRect(0, TOP + BAR + 6, W, 6);
  g.fillStyle = 'rgba(255,255,255,.94)'; rr(108, TOP + 14, W - 216, 52, 26); g.fill(); g.strokeStyle = s.fg; g.lineWidth = 5; g.lineJoin = g.lineCap = 'round'; g.beginPath(); g.moveTo(60, TOP + 28); g.lineTo(47, TOP + 40); g.lineTo(60, TOP + 52); g.stroke();
  const a = s.t ? s.t - .1 : -.3, q = s.url, n = Math.round(q.length * seg(t, a, .5)), x = 140, y = TOP + 41; g.font = '700 26px JB'; g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillStyle = C.ink; g.fillText(q.slice(0, n), x, y); if (n < q.length || (t * 2 | 0) % 2 === 0) g.fillRect(x + g.measureText(q.slice(0, n)).width + 4, y - 16, 3, 30);
  const k = seg(t, s.t - .2, .5); if (k < 1) { g.fillStyle = C.red; rr(134, TOP + 60, (W - 268) * io(k), 5, 3); g.fill(); }
}

/* ---------- 每一场的漫画元件（时间都是场内秒数） ---------- */
const PANEL = [[26, 172], [1894, 172], [1894, 1026], [26, 1026]], INS = [[26, 716], [640, 676], [578, 1026], [26, 1026]], Y = '#ffd84a', P = '#ff6b8b', A = '#7fe3ff';
const FX = [
  { hit: .5, pop: '#ffffff', sfx: [{ s: '咚！', dx: 330, dy: -120, a: .5, b: 1.15, fs: 170, fill: P, star: 0 }], say: [{ s: '你好呀～', dx: 330, dy: -150, a: 1.05, b: 1.95 }, { s: '全都要！', dx: 330, dy: -170, a: 2.6, b: 3.5, kind: 'spike', fs: 62 }], ins: [{ a: 2.1, b: 3.55, who: 'hero', e: 'star', hand: 'up', bg: '#ff8fb0', bg2: '#ffd1de', line: 'focus', tw: 1 }] },
  { hit: 0, pop: '#ffffff', sfx: [{ s: '哗啦啦', x: 1000, y: 610, a: 1.02, b: 1.95, fs: 118, fill: A }], say: [{ s: '下雪啦！', dx: 330, dy: 10, a: 2.05, b: 2.75 }], ins: [{ a: 2.0, b: 3.55, who: 'hero', cap: 1, e: (u) => u < 2.75 ? 'shock' : 'squeeze', hand: 'cheek', bg: '#7fd4ff', bg2: '#d8f4ff', line: 'snow', sfx: { s: '阿嚏！', x: 452, y: 92, fs: 92, a: 2.75, fill: '#ffffff', rot: -.16 }, shake: 2.75 }] },
  { hit: 0, pop: '#bfe6ff', sfx: [{ s: '轰——', x: 1030, y: 520, a: .5, b: 1.35, fs: 176, fill: '#ff5a4e' }, { s: '哗——！', x: 1450, y: 405, a: 1.45, b: 2.7, fs: 170, fill: A, rot: .1 }], say: [{ s: '还能这么玩！', dx: 150, dy: -200, a: 2.75, b: 3.5, fs: 50 }], ins: [{ a: .75, b: 2.05, who: 'hero', ring: 1, zoom: 1, e: 'shock', hand: 'cheek', bg: '#ffffff', bg2: '#ffe08a', line: 'focus', sfx: { s: '！？', x: 492, y: 118, fs: 132, a: .95, fill: '#ff5a4e', rot: .12 } }, { a: 2.1, b: 3.55, who: 'duck', bg: '#8fdcff', bg2: '#d9f4ff', line: 'wave', say: { s: '嘎。', x: 470, y: 112, tx: 330, ty: 176, a: 2.35, fs: 58 } }] },
  { hit: 0, pop: '#ffffff', sfx: [{ s: '滴滴！', x: 1610, y: 560, a: 1.25, b: 2.0, fs: 118, fill: Y, rot: .1 }, { s: '叭——', x: 1130, y: 640, a: 2.75, b: 3.45, fs: 118, fill: P }], say: [{ s: '让一让～', dx: -30, dy: -190, a: 2.05, b: 3.0 }], ins: [{ a: 1.0, b: 3.55, who: 'hero', e: (u) => u < 2 ? 'normal' : 'flat', hand: 'go', bg: '#ffd84a', bg2: '#fff3b8', line: 'speed', walk: 1, sweat: 2.0, sfx: { s: '嗒嗒嗒', x: 462, y: 282, fs: 72, a: 1.1, fill: '#ffffff', rot: -.1 } }] },
  { hit: 0, pop: '#ffffff', sfx: [{ s: '唰唰唰', x: 1130, y: 400, a: .3, b: 1.2, fs: 124, fill: Y }], say: [{ s: '冲呀！', dx: 230, dy: -150, a: 1.55, b: 3.0, kind: 'spike', fs: 62 }], ins: [{ a: 1.0, b: 3.55, who: 'hero', amr: 1, e: 'star', hand: 'go', bg: '#ffb23d', bg2: '#ffe9b0', line: 'speed', walk: .4, sfx: { s: '咻——', x: 425, y: 278, fs: 92, a: 1.15, fill: '#ffffff', rot: -.1 } }] },
  { hit: 0, pop: '#ffffff', sfx: [...[[-5.3, 0], [0, 0], [5.3, 0], [-2.65, 3.1], [2.65, 3.1], [0, 6.2]].map(([x, y], i) => ({ s: '咔！', w3: [x + 3.1, y + 3.6, 2], a: .5 + i * .5, b: .92 + i * .5, fs: 84, fill: [Y, P, A][i % 3], star: 78, rot: i % 2 ? .14 : -.14 })), { s: '锵锵！', w3: [-8.6, 11.4, 0], a: 3.32, b: 3.75, fs: 130, fill: Y }], say: [], ins: [{ a: .5, b: 3.55, who: 'bot', e: (u) => u < 2.9 ? 'star' : 'happy', hand: 'up', bg: '#c9a8ff', bg2: '#efe3ff', line: 'focus', tw: 1, say: { s: '交给我！', x: 468, y: 96, tx: 330, ty: 176, a: .8, fs: 50 } }] },
  { hit: 2, pop: '#ffffff', sfx: [{ s: '啪啪啪啪', x: 1130, y: 330, a: .35, b: 1.8, fs: 104, fill: P }], say: [{ s: '停不下来…', dx: 330, dy: -20, a: .7, b: 1.85, fs: 50 }], ins: [{ a: .3, b: 1.85, who: 'hero', e: 'flat', hand: 'cheek', bg: '#b9c3e6', bg2: '#e6eaf8', line: 'gloom', sweat: .5 }], end: 2 },
];

/* ---------- 特写格：另搭一个小舞台，单独画 ---------- */
const IW = 640, IH = 360, stage = new THREE.Scene(), inIn = new Inker(gl, IW, IH), cast = {}; { const l = new THREE.DirectionalLight('#fff', Math.PI); l.position.set(-3, 4, 6); stage.add(l);
  cast.hero = pin(); cast.bot = pin('#7a5cf5', true); cast.duck = S[2].duck.clone(); cast.duck.scale.setScalar(.62); const c = new THREE.Mesh(new THREE.SphereGeometry(1.12, 32, 12, 0, 6.3, 0, .95), plain('#fff')); c.position.y = 2.42; cast.hero.body.add(cast.cap = c); cast.hero.add(cast.ring = swimRing()); cast.hero.add(cast.amr = make(...amrG('#ff9d3d'))); cast.amr.scale.setScalar(1.5); cast.amr.position.y = -1; for (const k of ['hero', 'bot', 'duck']) stage.add(cast[k]); }
const icam = new THREE.OrthographicCamera(-1, 1, 1, -1, -30, 60);
const box2 = (p) => p.reduce(([a, b, c, d], [x, y]) => [Math.min(a, x), Math.min(b, y), Math.max(c, x), Math.max(d, y)], [9e3, 9e3, 0, 0]);
function inset(u, t, q) {
  if (u < q.a || u > q.b) return; const inn1 = K.pop2(u, q.a, .3), o = inn(seg(u, q.b - .13, .13)), dx = -760 * (1 - Math.min(1, inn1)) + 24 * (inn1 > 1 ? inn1 - 1 : 0) - 760 * o, v = u - q.a, e = typeof q.e === 'function' ? q.e(u) : q.e, jolt = q.shake && u > q.shake ? Math.exp(-(u - q.shake) * 7) * 26 * Math.sin((u - q.shake) * 70) : 0;
  for (const k of ['hero', 'bot', 'duck']) cast[k].visible = q.who === k; cast.cap.visible = !!q.cap; cast.ring.visible = !!q.ring; cast.hero.scarf.visible = !q.ring; cast.amr.visible = !!q.amr;
  const hop = Math.abs(Math.sin(t * Math.PI * 2)) * (q.walk ?? .18) * .35; if (q.who === 'duck') { cast.duck.position.set(-.55, .5 + Math.sin(t * 5) * .1, 0); cast.duck.rotation.set(0, -.75, Math.sin(t * 5) * .07); } else cast[q.who].pose({ t, e, hand: q.hand, pitch: -.06, y: hop, tilt: Math.sin(t * 6.283) * (e === 'shock' ? .02 : .09) + (q.shake && u > q.shake ? -.25 * Math.exp(-(u - q.shake) * 6) : 0), blink: 0, wind: q.line === 'speed' ? 1.5 : 1 });
  const hh = (q.who === 'duck' ? 1.75 : q.zoom ? 1.02 : 1.5) * (1 + .12 * Math.exp(-v * 6)), hw = hh * IW / IH, cy = q.who === 'duck' ? 1.2 : q.zoom ? 2.42 : 2.3, ox = q.who === 'duck' ? .35 : q.zoom ? .5 : 1.05; Object.assign(icam, { left: -hw + ox, right: hw + ox, top: hh, bottom: -hh }); icam.position.set(0, cy, 10); icam.lookAt(0, cy, 0); icam.updateProjectionMatrix();
  const keep = hero.visible; inIn.draw(stage, icam, 1.5); const [bx, by, bX, bY] = box2(INS), w = bX - bx, h = bY - by; g.save(); g.translate(dx + jolt, 0);
  K.poly(g, INS); g.lineJoin = 'miter'; g.strokeStyle = '#fff'; g.lineWidth = 34; g.stroke(); g.fillStyle = q.bg2; g.fill(); g.save(); g.clip(); g.translate(bx, by); g.drawImage(K.tone(q.bg, w, h, 24, .74, [-.3, 1]), 0, 0);
  if (q.line === 'focus') K.focus(g, w * .4, h * .55, 210, t, { n: 60, w: 34, far: 900, color: q.zoom ? INK : '#fff', alpha: .95 }); if (q.line === 'speed') K.speed(g, 0, 0, w, h, t, { n: 24, color: '#fff', rot: -.06 }); if (q.line === 'gloom') for (let i = 0; i < 26; i++) { g.fillStyle = '#5b678f'; g.fillRect(i * 25, 0, 4, h * (.3 + hash(i) * .4)); }
  if (q.line === 'wave') for (let j = 0; j < 4; j++) { g.beginPath(); for (let x = 0; x <= w; x += 12) g.lineTo(x, h * (.62 + j * .13) + Math.sin(x * .025 + t * 5 + j * 2) * 12); g.lineTo(w, h); g.lineTo(0, h); g.fillStyle = ['#7cc9ff', '#4fabff', '#2f8bff', '#2577e8'][j]; g.fill(); g.strokeStyle = INK; g.lineWidth = 4; g.stroke(); if (j === 1) g.drawImage(gl.domElement, 0, 0, IW, IH, 0, h - IH - 8, IW, IH); }
  else g.drawImage(gl.domElement, 0, 0, IW, IH, 0, h - IH, IW, IH);
  if (q.line === 'snow') for (let i = 0; i < 26; i++) { const k = (t * .5 + hash(i)) % 1; g.beginPath(); g.arc(hash(i + 9) * w + Math.sin(t * 3 + i) * 12, k * (h + 40) - 20, 6 + hash(i + 3) * 9, 0, 7); g.fillStyle = '#fff'; g.fill(); g.strokeStyle = INK; g.lineWidth = 3; g.stroke(); }
  if (q.tw) for (const [x, y, z, d] of [[.62, .72, 44, 0], [.82, .7, 28, .5], [.9, .36, 34, .8]]) K.twinkle(g, x * w, y * h, z * (.55 + .45 * Math.sin(t * 9 + d * 6)) * K.pop2(v, .15 + d * .2), '#fff6a8'); if (q.sweat !== undefined && u > q.sweat) K.sweat(g, w * .5, h * .26 + Math.min(1, (u - q.sweat) * 1.4) * 26, 25 * K.pop2(u, q.sweat, .3)); if (q.sfx) K.sfx(g, u, { b: 99, ...q.sfx }); if (q.say) K.bubble(g, u, { b: 99, ...q.say });
  g.restore(); K.poly(g, INS); g.strokeStyle = INK; g.lineWidth = 9; g.stroke(); g.restore(); hero.visible = keep;
}

/* ---------- 标题 ---------- */
function headline(t, s, last) {
  const u = t - s.t; for (const l of s.lines) {
    const a = l.a ?? 0, b = l.b ?? (last ? 99 : 3.62), three = l.s.length > 2, fs = (l.fs ?? (three ? 122 : 148)); if (u < a - .02 || u > b) continue; const ex = inn(seg(u, b - .16, .16)), x0 = 74, y0 = 206 + fs * .66, lh = fs * 1.17; g.save(); g.globalAlpha = 1 - ex; g.translate(-60 * ex, 0);
    let n = 0; l.s.forEach((row, r) => { K.letters(g, row, x0 + r * 14, y0 + r * lh, fs, { t: u, a: a + n * .028, step: .028, fill: l.big ? '#ff4b6b' : '#fff', ink: .17, white: 0, rot: -.035, shift: 9 }); n += [...row].length; });
    const y = y0 + (l.s.length - 1) * lh + fs * .5;
    if (l.sub) { const k = K.pop2(u, a + .32, .3); if (k > 0) { g.font = '700 34px "Noto Sans CJK SC"'; g.textBaseline = 'middle'; g.textAlign = 'left'; const w = g.measureText(l.sub).width + 52; g.save(); g.translate(x0 + 4, y + 54); g.scale(k, k); K.poly(g, [[0, -32], [w + 8, -36], [w, 32], [-8, 34]]); g.fillStyle = INK; g.translate(7, 8); g.fill(); g.translate(-7, -8); g.fillStyle = '#fff'; K.poly(g, [[0, -32], [w + 8, -36], [w, 32], [-8, 34]]); g.fill(); g.lineWidth = 5; g.strokeStyle = INK; g.stroke(); g.fillStyle = INK; g.fillText(l.sub, 26, 0); g.restore(); } }
    if (l.big) { const k = K.pop2(u, a + .35, .35); if (k > 0) { g.font = '700 50px JB'; const w = g.measureText(l.big).width + 88; g.save(); g.translate(x0 + w / 2 + 6, y + 106); g.scale(k, k); g.rotate(-.02); g.fillStyle = INK; rr(-w / 2, -52, w, 104, 52); g.fill(); g.lineWidth = 7; g.strokeStyle = '#fff'; g.stroke(); g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(l.big, 0, 2); g.restore(); const q = K.pop2(u, a + .75, .3); if (q > 0) { g.save(); g.translate(x0 + 12, y + 226); g.scale(q, q); g.fillStyle = INK; g.font = '700 38px "Noto Sans CJK SC"'; g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillText('Gary · GeoVerse Labs', 0, 0); g.restore(); } } }
    g.restore();
  }
}

/* ---------- 总装 ---------- */
window.DUR = DUR; hero.add(S[2].ring);
const dark = (c, k = .82) => '#' + new THREE.Color(c).lerp(new THREE.Color('#5a2fa8'), 1 - k).getHexString();
window.draw = (t) => {
  let bi = 0; S.forEach((s, i) => { if (t >= s.t - .3) bi = i; }); let si = 0; S.forEach((s, i) => { if (t >= s.t - .2) si = i; });
  const B = S[bi], s = S[si], fx = FX[si], u = t - s.t, next = S[si + 1];
  S.forEach((q, i) => { if (i !== si && q.g.visible) q.off?.(); q.g.visible = i === si; }); if (si !== 1) S[1].off(); if (si !== 2) S[2].off(); hero.scarf.visible = si !== 2;
  const c = s.cam, az = c.az + (u - 2) * .035, zoom = 1 - .02 * io(clamp(u / 4)) - (u > fx.hit ? .05 * Math.exp(-(u - fx.hit) * 7) : 0), hh = c.size / 2 * zoom, hw = hh * W / H, k = c.size * zoom / H; cam.left = -hw - c.ox * k; cam.right = hw - c.ox * k; cam.top = hh + c.oy * k; cam.bottom = -hh + c.oy * k; cam.near = -80; cam.far = 280;
  const D = new THREE.Vector3(Math.sin(az) * Math.cos(c.el), Math.sin(c.el), Math.cos(az) * Math.cos(c.el)); cam.position.copy(D).multiplyScalar(100).add(new THREE.Vector3(0, c.y, 0)); cam.lookAt(0, c.y, 0); cam.updateProjectionMatrix(); cam.updateMatrixWorld();
  const proj = (x, y, z) => { const v = new THREE.Vector3(x, y, z).project(cam); return [(v.x + 1) * W / 2, (1 - v.y) * H / 2]; };
  const q = s.shadow, sc = sun.shadow.camera; sun.position.set(-.55 * 80 + (c.az > .1 ? 10 : 0), 88, 52); sun.target.position.set(0, 0, 0); Object.assign(sc, { left: -q, right: q, top: q, bottom: -q, near: 1, far: 260 }); sc.updateProjectionMatrix(); sun.shadow.normalBias = q * .0022; sun.shadow.bias = -.0004;
  const L0 = s.land ?? 0, inK = s.t === 0 ? 1 : Math.max(.001, back(seg(t, s.t - .2, .26), 1.5)), outK = next ? 1 - inn(seg(t, next.t - .4, .2)) : 1; s.root.scale.setScalar(Math.max(.001, inK * outK));
  const p = s.up(u, t), fallIn = 1 - seg(u, L0 - .24, .24), leap = next ? out(seg(t, next.t - .46, .26)) : 0, crouch = next ? seg(t, next.t - .62, .12) * (1 - seg(t, next.t - .48, .06)) : 0, imp = u > L0 ? .34 * Math.exp(-(u - L0) * 8) * Math.cos((u - L0) * 20) : 0;
  const bl = Math.max(0, 1 - Math.abs(((t + .35) % 1.7) - .12) / .07);
  hero.visible = !(s.t === 0 && u < L0 - .24) && outK * (leap < 1 ? 1 : 0) > 0; const jump = (fallIn > 0 ? c.size * 1.05 * (1 - (1 - fallIn) ** 2) : 0) + leap * c.size * 1.15, hy = p.y + (p.lift ?? 0) * (leap > 0 ? 0 : 1) + jump;
  hero.pose({ ...p, t, y: hy, squash: clamp((fallIn > 0 || leap > 0 ? -.2 : (p.squash ?? 0) * seg(u, L0 + .3, .1)) + imp + crouch * .3, -.3, .5), yaw: az, pitch: p.pitch ?? p.face ?? -c.el * .75, blink: bl, e: leap > 0 ? 'happy' : p.e, hand: leap > 0 || fallIn > 0 ? 'up' : p.hand });
  const [hx, hyy] = proj(p.x ?? 0, hy + 2.35 * p.size, p.z ?? 0), [fxX, fxY] = proj(p.x ?? 0, p.y, p.z ?? 0), R = p.size / k;

  /* 纸面和主画格 */
  g.globalAlpha = 1; g.fillStyle = '#fff'; g.fillRect(0, 0, W, H); const sh = u > fx.hit && u < fx.hit + .5 ? Math.exp(-(u - fx.hit) * 9) * 16 : 0, sx = Math.sin(t * 95) * sh, sy = Math.cos(t * 83) * sh;
  const page = (bg) => { g.fillStyle = bg; g.fillRect(0, 150, W, H); g.drawImage(K.tone(dark(bg, .74), W, 900, 30, .6, [.45, 1]), 0, 150); };
  g.save(); K.poly(g, PANEL); g.clip(); page(s.bg);
  if (fx.end !== undefined && u > fx.end) { g.save(); g.translate(1390, 640); g.rotate(t * .12); g.fillStyle = '#fff'; g.globalAlpha = .5; g.beginPath(); for (let i = 0; i < 18; i++) { const a = i * Math.PI / 9; g.moveTo(0, 0); g.lineTo(Math.cos(a) * 2200, Math.sin(a) * 2200); g.lineTo(Math.cos(a + .17) * 2200, Math.sin(a + .17) * 2200); } g.fill(); g.restore(); }
  const wash = u > fx.hit ? Math.exp(-(u - fx.hit) * 6) : 0; g.translate(sx, sy); if (wash > .03 && u >= fx.hit) { const kk = Math.min(1, (u - fx.hit) / .07); K.burst(g, fxX, fxY, 560 * kk * (1 + .15 * (1 - wash)) * Math.min(1, wash * 2.2), 17, 4, fx.pop, 9, 1.3, .55); }
  inker.draw(world, cam); g.drawImage(gl.domElement, 0, 0);
  if (wash > .06) K.focus(g, fxX, fxY - 40, 420 + (1 - wash) * 900, t, { n: 80, w: 40, color: INK, alpha: Math.min(1, wash * 1.6) });
  if (next && leap > 0 && leap < 1) K.speed(g, hx - 170, 170, 340, 700, t, { n: 12, color: '#fff', rot: Math.PI / 2 });
  if (si === 4 && u > .5) { g.save(); g.globalAlpha = .9; K.speed(g, hx + 10, hyy + 10, 190, 90, t, { n: 7, color: '#fff', rot: -.55 }); g.restore(); }
  if (fx.end !== undefined && u > fx.end) for (const [x, y, z, d] of [[1000, 330, 46, 0], [1760, 300, 60, .4], [1830, 640, 40, .7], [960, 800, 44, .2], [1690, 930, 38, .9]]) K.twinkle(g, x, y, z * (.6 + .4 * Math.sin(t * 7 + d * 7)) * K.pop2(u, fx.end + .2 + d * .5), '#fff');
  headline(t, s, si === S.length - 1); g.restore(); K.poly(g, PANEL); g.strokeStyle = INK; g.lineWidth = 9; g.lineJoin = 'miter'; g.stroke();
  fx.ins.forEach((q) => inset(u, t, q));
  const px = (o) => o.w3 ? proj(...o.w3) : o.x !== undefined ? [o.x, o.y] : [clamp(hx + o.dx, 760, 1720), clamp(hyy + o.dy, 260, 940)];
  fx.sfx.forEach((o) => { const [x, y] = px(o); K.sfx(g, u, { ...o, x, y }); }); fx.say.forEach((o) => { if (u < o.a || u > o.b) return; const [x, y] = px(o), d = Math.sign(x - hx) || 1; K.bubble(g, u, { ...o, x, y, tx: hx + d * R * 1.02, ty: hyy }); });
  if (s.src) { g.globalAlpha = seg(u, .5, .3) * (1 - seg(u, 3.5, .15)); g.fillStyle = INK; g.font = '500 22px "Noto Sans CJK SC"'; g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillText('※ ' + s.src, 30, 1054); g.globalAlpha = 1; }
  /* 斜切转场：新的一页从右边切进来 */
  if (bi && t >= B.t - .3 && t < B.t) { const m = seg(t, B.t - .3, .24), x = lerp(W + 420, -640, io(m)), half = (right, bg) => { g.save(); g.beginPath(); g.moveTo(x + 260, 149); g.lineTo(right ? W + 900 : -900, 149); g.lineTo(right ? W + 900 : -900, H); g.lineTo(x - 260, H); g.closePath(); g.clip(); g.save(); K.poly(g, PANEL); g.clip(); page(bg); g.restore(); K.poly(g, PANEL); g.strokeStyle = INK; g.lineWidth = 9; g.stroke(); g.restore(); };
    if (si === bi) half(false, S[bi - 1].bg); else half(true, B.bg); if (m < 1) { g.save(); g.beginPath(); g.rect(0, 149, W, H); g.clip(); for (const [d, w, col] of [[0, 96, INK], [0, 72, '#fff'], [92, 24, INK], [-84, 14, INK]]) { g.strokeStyle = col; g.lineWidth = w; g.beginPath(); g.moveTo(x + 280 + d, 110); g.lineTo(x - 280 + d, H + 40); g.stroke(); } g.restore(); } }
  address(t, B); chrome(t, bi);
};
window.ready = true; const live = !new URLSearchParams(location.search).has('film'); if (live) { const t0 = performance.now(), loop = () => { draw((performance.now() - t0) / 1000 % DUR); requestAnimationFrame(loop); }; loop(); }
