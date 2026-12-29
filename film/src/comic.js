// 二维漫画元件：表情、气泡、拟声字、集中线、网点
import { INK } from './toon.js';
const cl = (x) => Math.min(1, Math.max(0, x)), hash = (i) => { const x = Math.sin(i * 127.1 + 11.7) * 43758.5453; return x - Math.floor(x); };
export const pop2 = (t, a, d = .3) => { const x = (t - a) / d; return x <= 0 ? 0 : x >= 1.6 ? 1 : 1 - Math.exp(-5.5 * x) * Math.cos(9 * x); };
const poly = (g, p) => { g.beginPath(); p.forEach(([x, y], i) => g[i ? 'lineTo' : 'moveTo'](x, y)); g.closePath(); };
export { poly };

/* ---------- 脸：画在 512 的贴图上，坐标 −1..1 ---------- */
export function face(g, { e = 'normal', hair = '#ff4b5c', iris = '#c2293f', iris2 = '#ff9a5c', blink = 0, look = 0, robot = false }) {
  const S = 512; g.save(); g.setTransform(S / 2, 0, 0, S / 2, S / 2, S / 2); g.fillStyle = '#fff7f2'; g.fillRect(-1, -1, 2, 2); g.lineCap = g.lineJoin = 'round'; g.strokeStyle = g.fillStyle = INK;
  const st = (w) => { g.lineWidth = w; g.stroke(); }, X = .4, Y = .06;
  const star = (x, y, r, n = 5, k = .45, a = -Math.PI / 2) => { g.beginPath(); for (let i = 0; i < n * 2; i++) { const q = i % 2 ? r * k : r, b = a + i * Math.PI / n; g[i ? 'lineTo' : 'moveTo'](x + Math.cos(b) * q, y + Math.sin(b) * q); } g.closePath(); };
  // 腮红和斜线
  for (const s of [-1, 1]) { g.fillStyle = '#ffa3ae'; g.beginPath(); g.ellipse(s * .6, .42, .17, .1, 0, 0, 7); g.fill(); g.strokeStyle = '#e8566c'; for (let i = -1; i < 2; i++) { g.beginPath(); g.moveTo(s * .6 + i * .075 + .03, .38); g.lineTo(s * .6 + i * .075 - .03, .46); st(.025); } } g.strokeStyle = INK;
  if (e === 'shock') for (let i = 0; i < 9; i++) { g.strokeStyle = '#6c7fd8'; g.beginPath(); g.moveTo(.18 + i * .085, -.75); g.lineTo(.18 + i * .085, -.28 + hash(i) * .2); st(.026); }
  g.strokeStyle = INK; const closed = blink > .5 && (e === 'normal' || e === 'star');
  for (const s of [-1, 1]) {
    const x = s * X; if (closed) { g.beginPath(); g.arc(x, Y - .04, .2, .15 * Math.PI, .85 * Math.PI); st(.075); continue; }
    if (e === 'happy') { g.beginPath(); g.arc(x, Y + .13, .2, 1.12 * Math.PI, 1.88 * Math.PI); st(.085); }
    else if (e === 'squeeze') { g.beginPath(); g.moveTo(x + s * .17, Y - .17); g.lineTo(x - s * .15, Y); g.lineTo(x + s * .17, Y + .17); st(.085); }
    else if (e === 'flat') { g.beginPath(); g.moveTo(x - .19, Y); g.lineTo(x + .19, Y); st(.085); g.beginPath(); g.arc(x, Y + .03, .11, 0, Math.PI); g.fillStyle = INK; g.fill(); }
    else if (e === 'shock') { g.beginPath(); g.ellipse(x, Y, .23, .27, 0, 0, 7); g.fillStyle = '#fff'; g.fill(); st(.055); g.beginPath(); g.arc(x, Y, .045, 0, 7); g.fillStyle = INK; g.fill(); }
    else { // 大眼睛
      const w = .2, h = .29, gr = g.createLinearGradient(0, Y - h, 0, Y + h); gr.addColorStop(0, INK); gr.addColorStop(.45, iris); gr.addColorStop(1, iris2); g.fillStyle = gr; g.beginPath(); robot ? g.roundRect(x - w, Y - h, w * 2, h * 2, .1) : g.ellipse(x + look * .04, Y, w, h, 0, 0, 7); g.fill(); st(.045);
      g.fillStyle = '#fff'; if (e === 'star') { star(x - .01, Y - .02, .17); g.fill(); } else { g.beginPath(); g.ellipse(x - .06, Y - .12, .078, .1, 0, 0, 7); g.fill(); g.beginPath(); g.arc(x + .085, Y + .12, .042, 0, 7); g.fill(); }
      g.beginPath(); g.moveTo(x - s * .17, Y - .24); g.quadraticCurveTo(x + s * .04, Y - .42, x + s * .23, Y - .14); g.lineTo(x + s * .31, Y - .13); st(.07); g.beginPath(); g.moveTo(x - s * .1, Y - .47); g.quadraticCurveTo(x + s * .05, Y - .53, x + s * .18, Y - .44); g.strokeStyle = INK; st(.035); // 上睫毛
    }
  }
  // 嘴
  g.fillStyle = '#b3203a'; const open = (w, h) => { g.beginPath(); g.moveTo(-w, .42); g.quadraticCurveTo(0, .36, w, .42); g.quadraticCurveTo(w * .8, .42 + h, 0, .42 + h); g.quadraticCurveTo(-w * .8, .42 + h, -w, .42); g.fill(); g.save(); g.clip(); g.fillStyle = '#ff8b94'; g.beginPath(); g.ellipse(0, .44 + h, w * .7, h * .45, 0, 0, 7); g.fill(); g.restore(); st(.045); };
  if (e === 'happy' || e === 'star') open(.2, .25); else if (e === 'shock') { g.beginPath(); g.ellipse(0, .54, .13, .17, 0, 0, 7); g.fill(); st(.05); }
  else if (e === 'squeeze' || e === 'flat') { g.beginPath(); g.moveTo(-.16, .5); for (let i = 1; i <= 4; i++) g.lineTo(-.16 + i * .08, .5 + (i % 2 ? -.05 : .04)); st(.05); } else { g.beginPath(); g.moveTo(-.14, .42); g.quadraticCurveTo(-.07, .53, 0, .44); g.quadraticCurveTo(.07, .53, .14, .42); st(.045); }
  // 刘海
  g.fillStyle = hair; g.beginPath(); g.moveTo(-1.1, -1.1); g.lineTo(-1.1, .12); g.quadraticCurveTo(-.86, -.05, -.8, -.4); g.quadraticCurveTo(-.7, -.2, -.6, -.1); g.quadraticCurveTo(-.42, -.3, -.36, -.52); g.quadraticCurveTo(-.2, -.26, -.02, -.14); g.quadraticCurveTo(.08, -.32, .12, -.54); g.quadraticCurveTo(.3, -.32, .56, -.14); g.quadraticCurveTo(.62, -.32, .7, -.45); g.quadraticCurveTo(.86, -.1, 1.1, .1); g.lineTo(1.1, -1.1); g.closePath(); g.fill(); st(.045);
  g.beginPath(); g.arc(0, 0, .985, 0, 7); st(.07); g.restore();
}

/* ---------- 气泡、拟声字、线 ---------- */
export function burst(g, x, y, r, n, seed, fill, w = 7, sx = 1, k = .62) { const p = []; for (let i = 0; i < n * 2; i++) { const a = i * Math.PI / n + seed * .7, q = r * (i % 2 ? k + hash(i + seed) * .08 : .86 + hash(i * 3 + seed) * .32); p.push([x + Math.cos(a) * q * sx, y + Math.sin(a) * q]); } poly(g, p); g.fillStyle = fill; g.fill(); if (w) { g.strokeStyle = INK; g.lineWidth = w; g.lineJoin = 'miter'; g.stroke(); } }
export function letters(g, s, x, y, fs, { t, a, step = .035, fill = '#fff', ink = .19, white = .34, rot = 0, shift = 0, align = 0, shake = 0, wob = .0 }) { // 逐字弹出，白边 + 墨边
  g.save(); g.font = `${fs}px Smiley`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; const ws = [...s].map((c) => g.measureText(c).width + fs * .05), all = ws.reduce((p, q) => p + q, 0); g.translate(x, y); g.rotate(rot); const j = Math.floor(t * 12);
  for (const pass of [0, 1, 2, 3]) { let q = -all * align; [...s].forEach((c, i) => { const k = pop2(t, a + i * step, .3); if (k > 0) { g.save(); g.translate(q + ws[i] / 2 + (hash(j + i) - .5) * shake, (hash(j + i + 50) - .5) * shake + (i % 2 ? 1 : -1) * wob * fs); g.scale(k, k); g.rotate((1 - Math.min(1, k)) * -.5 + (i % 2 ? 1 : -1) * wob * .6);
    if (pass === 0 && white) { g.strokeStyle = '#fff'; g.lineWidth = fs * white; g.strokeText(c, 0, 0); } if (pass === 1) { g.strokeStyle = INK; g.lineWidth = fs * ink; g.strokeText(c, 0, 0); if (shift) { g.fillStyle = INK; g.strokeText(c, shift, shift); } } if (pass === 2) { g.fillStyle = fill; g.fillText(c, 0, 0); } g.restore(); } q += ws[i]; }); }
  g.restore(); return all;
}
export function sfx(g, t, { s, x, y, fs = 120, a, b, fill = '#ffc93c', rot = -.12, shake = 5, star = 0, sc = '#fff' }) { if (t < a || t > b) return; const out = 1 - cl((t - b + .12) / .12); g.save(); g.globalAlpha = out; if (star) { const k = pop2(t, a, .26); g.save(); g.translate(x, y); g.scale(k, k); burst(g, 0, 0, star, 11, 3 + Math.floor(t * 8) % 2, sc, 8, 1.35); g.restore(); } letters(g, s, x, y, fs, { t, a, fill, rot, shake, align: .5, wob: .05 }); g.restore(); }
export function bubble(g, t, { s, x, y, tx, ty, a, b, kind = 'round', fs = 56 }) { if (t < a || t > b) return; const k = pop2(t, a, .28) * (1 - cl((t - b + .1) / .1)); if (k <= .01) return;
  g.save(); g.font = `${fs}px Smiley`; const w = g.measureText(s).width / 2 + fs * .75, h = fs * 1.02, dx = tx - x, dy = ty - y, L = Math.hypot(dx, dy) || 1, ux = dx / L, uy = dy / L; g.translate(x, y); g.scale(k, k); g.lineJoin = 'round'; g.strokeStyle = INK; g.lineWidth = 7; g.fillStyle = '#fff';
  if (kind === 'spike') { burst(g, 0, 0, h * 1.45, 13, 2, '#fff', 7, w / h * .82, .76); } else {
    const T = [ux * Math.min(L, 190), uy * Math.min(L, 190)], nx = -uy * 24, ny = ux * 24, body = () => { g.beginPath(); g.ellipse(0, 0, w, h, 0, 0, 7); }, tail = () => { const bx = ux * w * .62, by = uy * h * .62; g.beginPath(); g.moveTo(bx + nx, by + ny); g.quadraticCurveTo(bx + ux * 30, by + uy * 30, T[0], T[1]); g.quadraticCurveTo(bx + ux * 20 - nx * .3, by + uy * 20 - ny * .3, bx - nx, by - ny); g.closePath(); }; tail(); g.stroke(); body(); g.stroke(); body(); g.fill(); tail(); g.fill(); }
  g.fillStyle = INK; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(s, 0, fs * .06); g.restore(); }
export function focus(g, x, y, r, t, { n = 90, color = INK, w = 26, alpha = 1, far = 2300, sx = 1.25 } = {}) { const j = Math.floor(t * 12); g.save(); g.globalAlpha *= alpha; g.fillStyle = color; g.beginPath(); for (let i = 0; i < n; i++) { const a = (i + hash(i + j * 13) * .8) / n * Math.PI * 2, q = r * (1 + hash(i * 7 + j * 5) * .65), h = w * (.25 + hash(i * 3 + j) * .9) / far, c = Math.cos(a), s = Math.sin(a); g.moveTo(x + c * q * sx, y + s * q); g.lineTo(x + Math.cos(a - h) * far, y + Math.sin(a - h) * far); g.lineTo(x + Math.cos(a + h) * far, y + Math.sin(a + h) * far); g.closePath(); } g.fill(); g.restore(); }
export function speed(g, x, y, w, h, t, { n = 26, color = INK, rot = 0, alpha = 1 } = {}) { const j = Math.floor(t * 14); g.save(); g.globalAlpha *= alpha; g.translate(x + w / 2, y + h / 2); g.rotate(rot); g.fillStyle = color; for (let i = 0; i < n; i++) { const yy = (hash(i * 5 + j) - .5) * h * 1.3, L = w * (.35 + hash(i + j * 3) * .9), xx = (hash(i * 9 + j * 7) - .5) * w, q = 2 + hash(i + j) * 7; g.beginPath(); g.moveTo(xx - L / 2, yy); g.lineTo(xx + L / 2, yy - q / 2); g.lineTo(xx + L / 2, yy + q / 2); g.fill(); } g.restore(); }
const HT = new Map(); // 网点渐变：左上稀，右下密
export function tone(color, W, H, cell = 26, max = .62, dir = [.35, 1]) { const key = [color, W, H, cell, max, dir].join(); if (!HT.has(key)) { const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'); g.fillStyle = color; g.beginPath(); const L = dir[0] * W + dir[1] * H; for (let j = 0, y = 0; y < H + cell; j++, y += cell / 2) for (let x = j % 2 ? cell / 2 : 0; x < W + cell; x += cell) { const r = cell * max * cl((x * dir[0] + y * dir[1]) / L * 1.5 - .5); if (r > .8) { g.moveTo(x + r, y); g.arc(x, y, r, 0, 7); } } g.fill(); HT.set(key, c); } return HT.get(key); }
export function twinkle(g, x, y, r, fill = '#fff') { if (r < 1) return; g.beginPath(); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4 - Math.PI / 2, q = i % 2 ? r * .2 : r; g[i ? 'lineTo' : 'moveTo'](x + Math.cos(a) * q * .75, y + Math.sin(a) * q); } g.closePath(); g.lineJoin = 'round'; g.strokeStyle = INK; g.lineWidth = Math.max(4, r * .16); g.stroke(); g.fillStyle = fill; g.fill(); }
export function sweat(g, x, y, r) { g.beginPath(); g.moveTo(x, y - r * 1.5); g.quadraticCurveTo(x + r * 1.1, y, x + r * .8, y + r * .5); g.arc(x, y + r * .5, r * .8, 0, Math.PI); g.quadraticCurveTo(x - r * 1.1, y, x, y - r * 1.5); g.closePath(); g.fillStyle = '#9be4ff'; g.fill(); g.strokeStyle = INK; g.lineWidth = Math.max(4, r * .2); g.stroke(); g.fillStyle = '#fff'; g.beginPath(); g.ellipse(x - r * .3, y + r * .45, r * .16, r * .28, .3, 0, 7); g.fill(); }
