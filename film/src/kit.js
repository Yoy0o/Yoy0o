// 玩具零件：缓动、带顶点色的合并模型、小图钉
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { toon } from './toon.js';
import { face as drawFace } from './comic.js';
export { THREE };
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), lerp = (a, b, k) => a + (b - a) * k;
export const seg = (t, a, d) => clamp((t - a) / d);
export const io = (x) => x * x * (3 - 2 * x), out = (x) => 1 - (1 - x) ** 3, inn = (x) => x ** 3;
export const back = (x, s = 1.9) => 1 + (s + 1) * (x - 1) ** 3 + s * (x - 1) ** 2;
export const pop = (t, a, d = .5) => { const x = (t - a) / d; return x <= 0 ? 0 : x >= 1.6 ? 1 : 1 - Math.exp(-6 * x) * Math.cos(9 * x); };
export const hash = (i) => { const x = Math.sin(i * 127.1 + 11.7) * 43758.5453; return x - Math.floor(x); };

export const C = { ink: '#1b2340', white: '#ffffff', red: '#ff4b5c', yellow: '#ffc93c', cobalt: '#4166f5', orange: '#ff9d3d', sky: '#8fdcf7', violet: '#7a5cf5', green: '#3ccf91', water: '#2f8bff', grass: '#6fd38a', road: '#4a5578', pave: '#eef1f8', wood: '#e8a765' };

export const mat = toon({ vertexColors: true });
export const plain = (color, o = {}) => toon({ color, ...o });
const paint = (g, color) => {
  if (g.index) g = g.toNonIndexed();
  const c = new THREE.Color(color), n = g.attributes.position.count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(a, 3)); g.deleteAttribute('uv'); return g;
};
export const box = (color, w, h, d, x = 0, y = 0, z = 0, r = .12) => paint(new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2.01, h / 2.01, d / 2.01)), color).translate(x, y + h / 2, z);
export const cyl = (color, r0, r1, h, x = 0, y = 0, z = 0, n = 24) => paint(new THREE.CylinderGeometry(r0, r1, h, n), color).translate(x, y + h / 2, z);
export const ball = (color, r, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1) => paint(new THREE.SphereGeometry(r, 24, 16), color).scale(sx, sy, sz).translate(x, y, z);
export const wheel = (color, r, w, x, y, z) => paint(new THREE.CylinderGeometry(r, r, w, 18), color).rotateX(Math.PI / 2).translate(x, y, z);
export const shade = (m) => { m.traverse((o) => { if (o.isMesh) o.castShadow = o.receiveShadow = true; }); return m; };
export const make = (...gs) => shade(new THREE.Mesh(mergeGeometries(gs), mat));

// 图钉：尖端在原点，头的半径是 1，脸朝 +Z。脸是画出来的，见 comic.js
const HAND = { idle: [-1.05, 1.35, 1.05, 1.35], up: [-1.15, 3.05, 1.15, 3.05], cheek: [-.78, 2.0, .78, 2.0], wave: [-1.05, 1.3, 1.3, 2.9], go: [-1.2, 1.5, 1.35, 2.35], hold: [-.95, 1.0, .95, 1.0], down: [-.7, .35, .7, .35] };
export function pin(color = C.red, robot = false) {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const pts = [], cy = 2.35, a0 = Math.acos(1 / cy);
  pts.push(new THREE.Vector2(0, 0), new THREE.Vector2(.07, .06));
  for (let i = 0; i <= 28; i++) { const a = -Math.PI / 2 + (Math.PI / 2 - a0) + (Math.PI - (Math.PI / 2 - a0)) * i / 28; pts.push(new THREE.Vector2(Math.max(0, Math.cos(a)), cy + Math.sin(a))); }
  body.add(new THREE.Mesh(new THREE.LatheGeometry(pts, 48), toon({ color, gloss: .985 })));
  const fc = new THREE.Group(); fc.position.y = cy; body.add(fc);
  const cv = document.createElement('canvas'); cv.width = cv.height = 512; const g2 = cv.getContext('2d'), tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = 8;
  const A = 1.02, dg = new THREE.SphereGeometry(1.03, 48, 20, 0, Math.PI * 2, 0, A), p = dg.attributes.position, u = dg.attributes.uv, k = 1 / (1.03 * Math.sin(A)); dg.rotateX(Math.PI / 2); for (let i = 0; i < p.count; i++) u.setXY(i, .5 + p.getX(i) * k / 2, .5 + p.getY(i) * k / 2);
  fc.add(new THREE.Mesh(dg, new THREE.MeshBasicMaterial({ map: tx })));
  const top = new THREE.Group(); top.position.y = cy + .93; body.add(top);
  if (robot) top.add(make(cyl(C.ink, .05, .05, .42), ball(C.yellow, .19, 0, .5)));
  else { // 呆毛
    const c = new THREE.CatmullRomCurve3([[0, -.05, 0], [-.06, .3, 0], [.12, .62, .02], [.5, .66, .04], [.72, .42, .04]].map((q) => new THREE.Vector3(...q))), tg = new THREE.TubeGeometry(c, 28, .13, 10), q = tg.attributes.position;
    for (let i = 0; i <= 28; i++) { const m = c.getPointAt(i / 28), w = Math.max(.06, i < 14 ? 1 : 1 - (i - 14) / 14); for (let e = 0; e <= 10; e++) { const n = i * 11 + e; q.setXYZ(n, m.x + (q.getX(n) - m.x) * w, m.y + (q.getY(n) - m.y) * w, m.z + (q.getZ(n) - m.z) * w); } } tg.computeVertexNormals(); top.add(new THREE.Mesh(tg, toon({ color })));
  }
  const scarf = new THREE.Group(), sc = toon({ color: robot ? C.yellow : '#25cfc0', side: THREE.DoubleSide }); body.add(scarf); { const r = new THREE.Mesh(new THREE.TorusGeometry(.62, .2, 12, 28), sc); r.rotation.x = Math.PI / 2; r.position.y = 1.36; scarf.add(r); }
  const tails = [0, 1].map((i) => { const ge = new THREE.PlaneGeometry(1, 1, 10, 1), m = new THREE.Mesh(ge, sc); m.position.set(-.45, 1.36, -.25 - i * .12); scarf.add(m); return ge; });
  const hands = [-1, 1].map(() => { const m = new THREE.Mesh(new THREE.SphereGeometry(.27, 20, 14), toon({ color: '#ffffff' })); body.add(m); return m; });
  shade(root); let last = '';
  // squash>0 压扁，<0 拉长；e 表情；hand 手势；t 用来让围巾、呆毛和手动起来
  root.pose = ({ x = 0, y = 0, z = 0, size = 1, yaw = 0, pitch = -.42, squash = 0, tilt = 0, blink = 0, spin = 0, e = 'normal', hand = 'idle', t = 0, wind = 1, look = 0 }) => {
    root.position.set(x, y, z); root.rotation.set(0, yaw + spin, 0); body.rotation.z = tilt; root.scale.setScalar(size);
    body.scale.set(1 + squash * .55, 1 - squash, 1 + squash * .55); fc.rotation.x = pitch; top.rotation.z = Math.sin(t * 9) * .12 + squash * .9;
    const h = HAND[hand], fl = hand === 'wave' ? Math.sin(t * 16) * .32 : 0, b = Math.sin(t * 8) * .06; hands[0].position.set(h[0], h[1] + b, .55); hands[1].position.set(h[2] + fl, h[3] - b, .55);
    tails.forEach((ge, i) => { const q = ge.attributes.position; for (let c = 0; c <= 10; c++) { const v = c / 10, wy = Math.sin(t * 10 - v * 5 + i * 1.7) * .22 * v; for (let r = 0; r < 2; r++) q.setXYZ(r * 11 + c, -v * (1.5 - i * .35) * wind, -v * .35 * (2 - wind) + wy - i * .22 * v + (r ? -.17 : .17) * (1 + v * .5), wy * .5); } q.needsUpdate = true; ge.computeVertexNormals(); });
    const key = [e, blink > .5, look.toFixed(1)].join(); if (key !== last) { last = key; drawFace(g2, { e, blink, look, robot, hair: color, ...(robot ? { iris: '#1d7fd1', iris2: '#7df0ff' } : {}) }); tx.needsUpdate = true; }
  };
  root.body = body; root.scarf = scarf; root.headY = cy; return root;
}
export const swimRing = () => { const g = new THREE.Group(); for (let i = 0; i < 12; i++) { const m = new THREE.Mesh(new THREE.TorusGeometry(.95, .34, 16, 6, Math.PI / 6), plain(i % 2 ? C.white : C.yellow, { roughness: .4 })); m.rotation.set(Math.PI / 2, 0, i * Math.PI / 6); g.add(m); } g.position.y = 1.0; return shade(g); };
export const tree = (h = 3, c = '#2fae74') => make(cyl('#a86b3c', .16 * h / 3, .2 * h / 3, h * .35), ball(c, h * .32, 0, h * .6, 0), ball(c, h * .22, 0, h * .9, 0));
export const cloud = () => make(ball(C.white, 1), ball(C.white, .75, 1.05, -.12), ball(C.white, .7, -1.05, -.15), ball(C.white, .62, .45, .5), ball(C.white, .55, -.55, .42));
export function sprite(draw, w, h, sw, sh) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return new THREE.Mesh(new THREE.PlaneGeometry(sw, sh), new THREE.MeshBasicMaterial({ map: t, transparent: true })); }
