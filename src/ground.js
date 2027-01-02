// Ground patches, road ribbons and the sea.
import { THREE, U } from './engine.js';
import { FAR, terrainMaterial, roadMaterial, waterMaterial, skyMaterial } from './paint.js';
import { SX, SZ, HX, HZ, ROAD_HALF } from './world.js';
import { clamp, lerp, smooth } from './util.js';

export function buildGround(world, scene) {
  const PATCH = 100, GX = SX / PATCH, GZ = SZ / PATCH, lods = [];
  for (const cells of [80, 40, 20, 10]) {
    const P = [], S = [], idx = [], n = cells + 1, put = (i, j, s) => { P.push(i / cells, 0, j / cells); S.push(s); };
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) put(i, j, 0);
    for (let j = 0; j < cells; j++) for (let i = 0; i < cells; i++) { const a = j * n + i; idx.push(a, a + n, a + 1, a + 1, a + n, a + n + 1); }
    const edge = (f) => { const b = P.length / 3; for (let k = 0; k < n; k++) { const [i, j] = f(k); put(i, j, 0); put(i, j, 1); } for (let k = 0; k < cells; k++) { const a = b + k * 2; idx.push(a, a + 1, a + 2, a + 2, a + 1, a + 3); } };
    edge((k) => [k, cells]); edge((k) => [cells - k, 0]); edge((k) => [0, k]); edge((k) => [cells, cells - k]);
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P), 3)); g.setAttribute('aSkirt', new THREE.BufferAttribute(new Float32Array(S), 1)); g.setIndex(idx);
    const buf = new THREE.InstancedBufferAttribute(new Float32Array(GX * GZ * 3), 3); buf.setUsage(THREE.DynamicDrawUsage); g.setAttribute('iPatch', buf);
    const mesh = new THREE.Mesh(g, terrainMaterial(cells)); mesh.frustumCulled = false; mesh.renderOrder = 2; /* what stands on the ground is painted first, so hidden ground costs nothing */ scene.add(mesh); lods.push({ mesh, buf, g, n: 0 });
  }
  const patches = []; for (let j = 0; j < GZ; j++) for (let i = 0; i < GX; i++) { let lo = 1e9, hi = -1e9; const x = i * PATCH - HX, z = j * PATCH - HZ; for (let a = 0; a <= 20; a++) for (let b = 0; b <= 20; b++) { const h = world.heightAt(x + a * 5, z + b * 5); lo = Math.min(lo, h); hi = Math.max(hi, h); } if (hi > -1.2) patches.push({ x, z, lo: lo - 2, hi: hi + 2 }); }
  const box = new THREE.Box3(), fr = new THREE.Frustum();
  // roads
  // Ribbons only carry the asphalt; its outline comes from the distance field, which is why corners come out rounded.
  // Side roads begin at the kerb of the road they join, flare out there and lie on that road's own surface.
  const rm = roadMaterial(), H = ROAD_HALF;
  for (const r of world.roads) { if (r.lane) continue; const P = [], N = [], A = [], B = [], idx = [], n = r.closed ? r.n + 1 : r.n; let rows = 0;
    const crossing = r.zebras || [];
    for (let k = 0; k < n; k++) { const i = k % r.n, [tx, tz] = r.tan(i), stop = r.stop[i]; if (!r.closed && stop < 3) continue; const e = i > 0 && i < r.n - 1 ? (r.y[(i + 1) % r.n] - r.y[i - 1]) / 4 : 0, mouthed = !r.closed && stop < 24, W = mouthed ? H + 1.1 + 9 * clamp((22 - stop) / 12, 0, 1) : H + 1.1, end = k < r.n / 2 ? r.ends[0] : r.ends[1];
      for (const u of [-W, -H, -2, 0, 2, H, W]) { const x = r.x[i] - tz * u, z = r.z[i] + tx * u; let y = r.y[i] - 0.004 * Math.abs(u); if (mouthed && end) { const [py] = world.segY(end.road, x, z, end.i, 16); y = lerp(r.y[i], py, smooth(13, 7, stop)); } P.push(x, y + 0.05, z); const l = Math.hypot(1, e); N.push(-tx * e / l, 1 / l, -tz * e / l); A.push(u, k * 2, r.closed ? 1 : r.fade[i], r.closed ? 99 : stop); let zb = 99; for (const c of crossing) { const d = Math.abs(i - c) * 2; if (d < zb) zb = d; } B.push(zb, !end || !mouthed ? 0 : (k < r.n / 2 ? -1 : 1) * (end.road.oneWay ? 0.5 : 1)); }
      if (rows++) for (let q = 0; q < 6; q++) { const a = (rows - 2) * 7 + q; idx.push(a, a + 1, a + 7, a + 1, a + 8, a + 7); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P), 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(N), 3)); g.setAttribute('aRoad', new THREE.BufferAttribute(new Float32Array(A), 4)); g.setAttribute('aZebra', new THREE.BufferAttribute(new Float32Array(B), 2)); g.setIndex(idx); const m = new THREE.Mesh(g, rm); m.renderOrder = 1; m.frustumCulled = false; scene.add(m); }
  // sea: fine near the eye, growing to the horizon
  const grid = (core, rings, cell, grow) => { const ax = [], half = core + rings; for (let i = -half; i <= half; i++) { const a = Math.abs(i), v = Math.min(a, core) + (Math.pow(grow, Math.max(a - core, 0)) - 1) / (grow - 1); ax.push(Math.sign(i) * v * cell); } const P = [], idx = [], n = ax.length; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) P.push(ax[i], 0, ax[j]); for (let j = 0; j < n - 1; j++) for (let i = 0; i < n - 1; i++) { const a = j * n + i; idx.push(a, a + n, a + 1, a + 1, a + n, a + n + 1); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P), 3)); g.setIndex(idx); return g; };
  const sea = new THREE.Mesh(grid(42, 60, 1, 1.108), waterMaterial(false)); /* cut like a cake into thin slices, and the slices are listed twice over: whatever way the eye looks, the ones in view lie in one row */
  const CAKE = 48, slice = []; { const g = sea.geometry, I = g.index.array, P = g.attributes.position.array, lots = Array.from({ length: CAKE }, () => []); for (let k = 0; k < I.length; k += 3) { const x = P[I[k] * 3] + P[I[k + 1] * 3] + P[I[k + 2] * 3], z = P[I[k] * 3 + 2] + P[I[k + 1] * 3 + 2] + P[I[k + 2] * 3 + 2]; lots[Math.min(CAKE - 1, ((Math.atan2(x, z) / Math.PI / 2 + 1) % 1) * CAKE | 0)].push(I[k], I[k + 1], I[k + 2]); } const out = []; for (let q = 0; q <= CAKE * 2; q++) { slice.push(out.length); if (q < CAKE * 2) for (const v of lots[q % CAKE]) out.push(v); } g.setIndex(out); g.setDrawRange(0, slice[CAKE]); }
  sea.frustumCulled = false; sea.renderOrder = 3; scene.add(sea);
  const lg = new THREE.CircleGeometry(62, 40); lg.rotateX(-Math.PI / 2); const lake = new THREE.Mesh(lg, waterMaterial(true)); lake.renderOrder = 3; lake.position.set(world.lake.x, world.lake.level, world.lake.z); lake.updateMatrixWorld(); scene.add(lake);
  const st = new THREE.BufferGeometry(); st.setAttribute('position', new THREE.BufferAttribute(new Float32Array(9), 3)); const sky = new THREE.Mesh(st, skyMaterial()); sky.frustumCulled = false; sky.renderOrder = 10; scene.add(sky);
  return { update(cam, frustum, far = 1, view = null) {
    if (view && cam.y > 7) { /* lower than that the point of the cake would show */ const w = CAKE / Math.PI / 2, half = view.half + 0.30, a = Math.floor((view.yaw - half) * w), n = Math.min(CAKE, Math.ceil((view.yaw + half) * w) - a), b = ((a % CAKE) + CAKE) % CAKE; sea.geometry.setDrawRange(slice[b], slice[b + n] - slice[b]); } else sea.geometry.setDrawRange(0, slice[CAKE]);
    for (const l of lods) l.n = 0; FAR.value = far;
    for (const p of patches) { box.min.set(p.x, p.lo, p.z); box.max.set(p.x + PATCH, p.hi, p.z + PATCH); if (!frustum.intersectsBox(box)) continue; const dx = Math.max(Math.abs(cam.x - p.x - 50) - 50, 0), dz = Math.max(Math.abs(cam.z - p.z - 50) - 50, 0), d = Math.hypot(dx, dz), l = lods[d < 70 * far ? 0 : d < 190 * far ? 1 : d < 480 * far ? 2 : 3]; l.buf.array.set([p.x, p.z, PATCH], l.n++ * 3); }
    for (const l of lods) { l.g.instanceCount = l.n; l.mesh.visible = l.n > 0; l.buf.needsUpdate = true; }
    sea.material.uniforms.uGrid.value.set(Math.round(cam.x), Math.round(cam.z), 0);
  }, sky, sea };
}
