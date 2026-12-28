// 玩具零件：缓动、带顶点色的合并模型、小图钉
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
export { THREE };
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), lerp = (a, b, k) => a + (b - a) * k;
export const seg = (t, a, d) => clamp((t - a) / d);
export const io = (x) => x * x * (3 - 2 * x), out = (x) => 1 - (1 - x) ** 3, inn = (x) => x ** 3;
export const back = (x, s = 1.9) => 1 + (s + 1) * (x - 1) ** 3 + s * (x - 1) ** 2;
export const pop = (t, a, d = .5) => { const x = (t - a) / d; return x <= 0 ? 0 : x >= 1.6 ? 1 : 1 - Math.exp(-6 * x) * Math.cos(9 * x); };
export const hash = (i) => { const x = Math.sin(i * 127.1 + 11.7) * 43758.5453; return x - Math.floor(x); };

export const C = { ink: '#1b2340', white: '#ffffff', red: '#ff4b5c', yellow: '#ffc93c', cobalt: '#4166f5', orange: '#ff9d3d', sky: '#8fdcf7', violet: '#7a5cf5', green: '#3ccf91', water: '#2f8bff', grass: '#6fd38a', road: '#4a5578', pave: '#eef1f8', wood: '#e8a765' };

export const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .75, metalness: 0 });
export const plain = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: .75, ...o });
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

// 图钉：尖端在原点，头的半径是 1，脸朝 +Z
export function pin(color = C.red, robot = false) {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const pts = [], cy = 2.35, a0 = Math.acos(1 / cy);
  pts.push(new THREE.Vector2(0, 0), new THREE.Vector2(.07, .06));
  for (let i = 0; i <= 28; i++) { const a = -Math.PI / 2 + (Math.PI / 2 - a0) + (Math.PI - (Math.PI / 2 - a0)) * i / 28; pts.push(new THREE.Vector2(Math.max(0, Math.cos(a)), cy + Math.sin(a))); }
  body.add(new THREE.Mesh(new THREE.LatheGeometry(pts, 48), plain(color, { roughness: .42 })));
  const face = new THREE.Group(); face.position.y = cy; body.add(face);
  const disc = new THREE.Mesh(new THREE.SphereGeometry(1.025, 48, 16, 0, Math.PI * 2, 0, .74), plain(C.white, { roughness: .6 })); disc.rotation.x = Math.PI / 2; face.add(disc);
  const at = (o, x, y) => { o.position.set(x, y, Math.sqrt(Math.max(0, 1.04 ** 2 - x * x - y * y))); face.add(o); return o; };
  const ink = plain(C.ink, { roughness: .3 }), eyes = [-1, 1].map((s) => {
    const e = new THREE.Group(), b = new THREE.Mesh(robot ? new RoundedBoxGeometry(.2, .3, .1, 2, .04) : new THREE.SphereGeometry(.125, 20, 14), ink); b.scale.set(1, robot ? 1 : 1.35, .5); e.add(b);
    const g = new THREE.Mesh(new THREE.SphereGeometry(.04, 10, 8), new THREE.MeshBasicMaterial({ color: '#fff' })); g.position.set(.035, .07, .07); e.add(g); return at(e, s * .25, .1);
  });
  const mouth = new THREE.Mesh(new THREE.TorusGeometry(.14, .035, 8, 20, Math.PI), ink); mouth.rotation.z = Math.PI; at(mouth, 0, -.13);
  for (const s of [-1, 1]) { const k = new THREE.Mesh(new THREE.SphereGeometry(.09, 14, 10), plain('#ff9fb0')); k.scale.set(1.2, .8, .3); at(k, s * .45, -.13); }
  if (robot) { const a = make(cyl(C.ink, .04, .04, .45, 0, cy + .95), ball(C.yellow, .16, 0, cy + 1.45)); body.add(a); }
  shade(root);
  // s>0 压扁，s<0 拉长；tilt 左右歪头；blink 0..1 闭眼
  root.pose = ({ x = 0, y = 0, z = 0, size = 1, yaw = 0, pitch = -.42, squash = 0, tilt = 0, blink = 0, spin = 0 }) => {
    root.position.set(x, y, z); root.rotation.set(0, yaw + spin, 0); body.rotation.z = tilt; root.scale.setScalar(size);
    body.scale.set(1 + squash * .55, 1 - squash, 1 + squash * .55); face.rotation.x = pitch; eyes.forEach((e) => (e.scale.y = Math.max(.08, 1 - blink)));
  };
  root.body = body; root.headY = cy; return root;
}
export const swimRing = () => { const g = new THREE.Group(); for (let i = 0; i < 12; i++) { const m = new THREE.Mesh(new THREE.TorusGeometry(.95, .34, 16, 6, Math.PI / 6), plain(i % 2 ? C.white : C.yellow, { roughness: .4 })); m.rotation.set(Math.PI / 2, 0, i * Math.PI / 6); g.add(m); } g.position.y = 1.0; return shade(g); };
export const tree = (h = 3, c = '#2fae74') => make(cyl('#a86b3c', .16 * h / 3, .2 * h / 3, h * .35), ball(c, h * .32, 0, h * .6, 0), ball(c, h * .22, 0, h * .9, 0));
export const cloud = () => make(ball(C.white, 1), ball(C.white, .75, 1.05, -.12), ball(C.white, .7, -1.05, -.15), ball(C.white, .62, .45, .5), ball(C.white, .55, -.55, .42));
export function sprite(draw, w, h, sw, sh) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return new THREE.Mesh(new THREE.PlaneGeometry(sw, sh), new THREE.MeshBasicMaterial({ map: t, transparent: true })); }
