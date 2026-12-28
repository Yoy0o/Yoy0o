// 用自己的两个求解器录下片中的水和车。用法：node record.mjs <hydrosim-web 目录> <trafficsim-web 目录>
import { createRequire } from 'node:module';
import { writeFileSync, mkdirSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { pathToFileURL, fileURLToPath } from 'node:url';
const [hydro, traffic] = process.argv.slice(2).map((p) => resolve(p));
const out = resolve(dirname(fileURLToPath(import.meta.url)), '../data'); mkdirSync(out, { recursive: true });
async function open(root) {
  const { createServer } = await import(pathToFileURL(createRequire(root + '/package.json').resolve('vite')).href);
  return createServer({ root, configFile: false, server: { middlewareMode: true, hmr: false, ws: false }, appType: 'custom', logLevel: 'error', optimizeDeps: { noDiscovery: true } });
}
const b64 = (a) => Buffer.from(a.buffer, a.byteOffset, a.byteLength).toString('base64');
const r2 = (v) => Math.round(v * 100) / 100;

{ // 三驼峰溃坝（Kawahara & Umetsu 1986）：75 m × 30 m，上游水深 1.875 m
  const s = await open(hydro);
  const { SWESolver, defaultSolverParams } = await s.ssrLoadModule('/src/core/solver.ts');
  const { threeHumpsTerrain } = await s.ssrLoadModule('/src/data/synthetic.ts');
  const T = threeHumpsTerrain(), k = 2, nx = T.nx / k, ny = T.ny / k, dx = T.dx * k; // 0.25 m 粗化到 0.5 m
  const bed = new Float32Array(nx * ny);
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { let z = 0; for (let b = 0; b < k; b++) for (let a = 0; a < k; a++) z += T.z[(j * k + b) * T.nx + i * k + a]; bed[j * nx + i] = z / k / k; }
  const sol = new SWESolver({ nx, ny, dx, dy: dx }, bed, { ...defaultSolverParams(), manning: 0.018 });
  sol.setState(Float32Array.from(bed, (z, c) => (c % nx) * dx + dx / 2 < 16 ? Math.max(0, 1.875 - z) : 0));
  const dt = 0.125, n = 200, H = new Uint8Array(n * nx * ny); let t = 0;
  for (let f = 0; f < n; f++) {
    while (t < f * dt - 1e-9) t += sol.step(f * dt - t);
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) H[f * nx * ny + j * nx + i] = Math.min(255, Math.round(sol.h[(j + 2) * sol.NX + i + 2] * 128)); // 求解器数组四周各有两层虚拟格
  }
  writeFileSync(out + '/flood.json', JSON.stringify({ nx, ny, dx, dt, n, bed: Array.from(bed, r2), h: b64(H) }));
  const vol = (f) => H.subarray(f * nx * ny, (f + 1) * nx * ny).reduce((a, b) => a + b, 0) / 128 * dx * dx, v0 = vol(0), v1 = vol(n - 1); // 四周是墙，水量应当不变
  if (Math.abs(v0 - 16 * 30 * 1.875) > 5 || Math.abs(v1 / v0 - 1) > .02) throw new Error(`水量不守恒 ${v0} → ${v1}`);
  console.log('水量', v0.toFixed(1), '→', v1.toFixed(1), 'm³');
  console.log('flood', nx, ny, 'max h', H.reduce((a, b) => Math.max(a, b)) / 128); await s.close();
}
{
  const s = await open(traffic);
  const { getScenario, presetsOf } = await s.ssrLoadModule('/src/scenarios/index.ts');
  for (const [name, sid, pid, warm, dur, dt] of [['cross', 'intersection', 'toronto-bay-dundas-pm', 420, 60, .2], ['ware', 'warehouse', 'base', 600, 40, .2]]) {
    const mod = getScenario(sid), p = presetsOf(sid).find((x) => x.id === pid), sim = mod.create(p.values, 20261125);
    const w = sim.world(); let t = 0; const to = (T) => { while (t < T - 1e-9) { sim.step(); t += sim.dt; } };
    to(warm); const frames = [];
    for (let f = 0; f * dt <= dur; f++) {
      to(warm + f * dt); const q = sim.snapshot(), a = [];
      for (let i = 0; i < q.count; i++) a.push([q.ids[i], q.attr[i * 2], q.attr[i * 2 + 1], r2(q.pose[i * 5]), r2(q.pose[i * 5 + 1]), r2(q.pose[i * 5 + 3])]);
      frames.push({ a, l: q.lamps ? [...q.lamps] : [] });
    }
    delete w.fields; writeFileSync(`${out}/${name}.json`, JSON.stringify({ dt, world: w, frames }));
    console.log(name, 'dt', sim.dt, 'bounds', w.bounds, 'kinds', w.agentKinds.map((k) => [k.id, k.shape, k.size.join('x')].join(':')).join(' '), 'agents', frames[0].a.length, 'blocks', w.blocks.length, 'paths', w.paths.length, 'markers', w.markers.length, 'lamps', w.lamps?.length);
  }
  await s.close();
}
