// Ground patches, road ribbons and the sea.
import { THREE, U } from './engine.js';
import { terrainMaterial, roadMaterial, waterMaterial, skyMaterial } from './paint.js';
import { SIZE, HALF, ROAD_HALF } from './world.js';

export function buildGround(world, scene) {
  const PATCH = 80, G = SIZE / PATCH, lods = [];
  for (const cells of [64, 32, 16, 8]) {
    const P = [], S = [], idx = [], n = cells + 1, put = (i, j, s) => { P.push(i / cells, 0, j / cells); S.push(s); };
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) put(i, j, 0);
    for (let j = 0; j < cells; j++) for (let i = 0; i < cells; i++) { const a = j * n + i; idx.push(a, a + n, a + 1, a + 1, a + n, a + n + 1); }
    const edge = (f) => { const b = P.length / 3; for (let k = 0; k < n; k++) { const [i, j] = f(k); put(i, j, 0); put(i, j, 1); } for (let k = 0; k < cells; k++) { const a = b + k * 2; idx.push(a, a + 1, a + 2, a + 2, a + 1, a + 3); } };
    edge((k) => [k, cells]); edge((k) => [cells - k, 0]); edge((k) => [0, k]); edge((k) => [cells, cells - k]);
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P), 3)); g.setAttribute('aSkirt', new THREE.BufferAttribute(new Float32Array(S), 1)); g.setIndex(idx);
    const buf = new THREE.InstancedBufferAttribute(new Float32Array(G * G * 3), 3); buf.setUsage(THREE.DynamicDrawUsage); g.setAttribute('iPatch', buf);
    const mesh = new THREE.Mesh(g, terrainMaterial(cells)); mesh.frustumCulled = false; scene.add(mesh); lods.push({ mesh, buf, g, n: 0 });
  }
  const patches = []; for (let j = 0; j < G; j++) for (let i = 0; i < G; i++) { let lo = 1e9, hi = -1e9; const x = i * PATCH - HALF, z = j * PATCH - HALF; for (let a = 0; a <= 20; a++) for (let b = 0; b <= 20; b++) { const h = world.heightAt(x + a * 4, z + b * 4); lo = Math.min(lo, h); hi = Math.max(hi, h); } if (hi > -1.2) patches.push({ x, z, lo: lo - 2, hi: hi + 2 }); }
  const box = new THREE.Box3(), fr = new THREE.Frustum();
  // roads
  const rm = roadMaterial(); let phase = 0;
  for (const r of world.roads) { const P = [], N = [], A = [], idx = [], n = r.closed ? r.n + 1 : r.n; let along = 0; for (let k = 0; k < n; k++) { const i = k % r.n, [tx, tz] = r.tan(i); if (k) along += 2; const e = i > 0 && i < r.n - 1 ? (r.y[(i + 1) % r.n] - r.y[i - 1]) / 4 : 0; for (const u of [-ROAD_HALF - 0.5, -ROAD_HALF, -2, 0, 2, ROAD_HALF, ROAD_HALF + 0.5]) { const out = Math.abs(u) > ROAD_HALF; P.push(r.x[i] - tz * u, r.y[i] + (out ? -0.35 : 0.05 - 0.006 * Math.abs(u) + r.index * 0.004), r.z[i] + tx * u); const l = Math.hypot(1, e); N.push(-tx * e / l, 1 / l, -tz * e / l); A.push(u, along, r.fade[i]); } if (k < n - 1) for (let q = 0; q < 6; q++) { const a = k * 7 + q; idx.push(a, a + 1, a + 7, a + 1, a + 8, a + 7); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P), 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(N), 3)); g.setAttribute('aRoad', new THREE.BufferAttribute(new Float32Array(A), 3)); g.setIndex(idx); const m = new THREE.Mesh(g, rm); m.frustumCulled = false; scene.add(m); }
  // sea: fine near the eye, growing to the horizon
  const grid = (core, rings, cell) => { const ax = [], half = core + rings; for (let i = -half; i <= half; i++) { const a = Math.abs(i), v = Math.min(a, core) + (Math.pow(1.17, Math.max(a - core, 0)) - 1) * 6; ax.push(Math.sign(i) * v * cell); } const P = [], idx = [], n = ax.length; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) P.push(ax[i], 0, ax[j]); for (let j = 0; j < n - 1; j++) for (let i = 0; i < n - 1; i++) { const a = j * n + i; idx.push(a, a + n, a + 1, a + 1, a + n, a + n + 1); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P), 3)); g.setIndex(idx); return g; };
  const sea = new THREE.Mesh(grid(44, 38, 2), waterMaterial(false)); sea.frustumCulled = false; scene.add(sea);
  const lg = new THREE.CircleGeometry(62, 40); lg.rotateX(-Math.PI / 2); const lake = new THREE.Mesh(lg, waterMaterial(true)); lake.position.set(world.lake.x, world.lake.level, world.lake.z); lake.updateMatrixWorld(); scene.add(lake);
  const st = new THREE.BufferGeometry(); st.setAttribute('position', new THREE.BufferAttribute(new Float32Array(9), 3)); const sky = new THREE.Mesh(st, skyMaterial()); sky.frustumCulled = false; sky.renderOrder = 10; sky.material.uniforms.uCloud = U.uCloud; scene.add(sky);
  return { update(cam, frustum) {
    for (const l of lods) l.n = 0;
    for (const p of patches) { box.min.set(p.x, p.lo, p.z); box.max.set(p.x + PATCH, p.hi, p.z + PATCH); if (!frustum.intersectsBox(box)) continue; const dx = Math.max(Math.abs(cam.x - p.x - 40) - 40, 0), dz = Math.max(Math.abs(cam.z - p.z - 40) - 40, 0), d = Math.hypot(dx, dz), l = lods[d < 70 ? 0 : d < 190 ? 1 : d < 480 ? 2 : 3]; l.buf.array.set([p.x, p.z, PATCH], l.n++ * 3); }
    for (const l of lods) { l.g.instanceCount = l.n; l.mesh.visible = l.n > 0; l.buf.needsUpdate = true; }
    sea.material.uniforms.uGrid.value.set(Math.round(cam.x / 2) * 2, Math.round(cam.z / 2) * 2, 0);
  }, sky, sea };
}
