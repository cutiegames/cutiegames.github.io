// The forest floor: ferns, toadstools, mossy logs and stumps. And the date palms along the beaches.
import { THREE, Mesher } from './engine.js';
import { limb } from './skin.js';
import { rng, TAU, lerp } from './util.js';
const BARK = [0.50, 0.38, 0.31], MOSS = [0.47, 0.64, 0.28], WOOD = [0.92, 0.76, 0.54];
/** A feathered leaf that arches out and down. line(t) gives [out, up]; leaflets are single blades, longest a third of the way along. */
function frond(m, line, { n, long, wide, col, stem, lean = 0.5, drop = 0.35, twist = 0 }) {
  const P = [], N = [], C = []; const tri = (a, b, c, s, k) => { P.push(...a, ...b, ...c); for (let q = 0; q < 3; q++) { N.push(-0.10, 0.97, 0.22 * s); C.push(k); } };
  for (let i = 1; i <= n; i++) { const t = i / (n + 0.4), [r, y] = line(t), [r1, y1] = line(Math.min(1, t + 0.02)), d = [r1 - r, y1 - y], l = Math.hypot(...d) || 1, ux = d[0] / l, uy = d[1] / l, L = long * Math.pow(Math.sin(Math.PI * Math.min(1, t * 0.86 + 0.13)), 0.75), w = wide * (0.6 + 0.4 * Math.sin(Math.PI * t));
    for (const s of [1, -1]) tri([r - ux * w, y - uy * w, 0.01 * s], [r + ux * w, y + uy * w, 0.01 * s], [r + ux * L * lean, y + uy * L * lean - L * drop + s * twist * L, s * L * 0.85], s, 0); }
  const [re, ye] = line(1), [rb, yb] = line(0.94); tri([rb, yb, wide], [rb, yb, -wide], [re + (re - rb), ye + (ye - yb), 0], 1, 0);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); m.add(g, col, 6, 0.25);
  if (stem) limb(m, [0, 0.35, 0.7, 1].map((t) => { const [r, y] = line(t); return [r, y, 0, stem * (1.1 - t), stem * (1.1 - t)]; }), [0.62, 0.66, 0.34], { ref: [0, 0.2, 1], seg: 4, fine: 2, mat: 0, ink: 0.2 });
}
export function palm(far = false) {
  const m = new Mesher(), R = rng(9), way = (t) => [0.95 * t * t, 6.2 * t, 0.12 * Math.sin(t * 3)], n = far ? 6 : 19;
  // the trunk is a stack of old leaf bases: every ring is wider at its top
  for (let i = 0; i < n; i++) { const a = way((i - 0.5) / n), b = way((i + 0.62) / n), k = 1 - (i / n) * 0.34, foot = 1 + 0.55 * Math.exp(-i * 0.9 * (19 / n)), r = 0.215 * k * foot; limb(m, [[...a, r * 0.92, r * 0.92], [...b, r * 1.10, r * 1.10]], i % 2 ? [0.68, 0.55, 0.42] : [0.62, 0.49, 0.37], { ref: [0, 0, 1], seg: far ? 6 : 10, fine: 1, mat: 9, ink: 0.45 }); }
  const T = way(1); m.push(...T);
  if (!far) for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU + R(); m.push(0, -0.12, 0, a); limb(m, [[0.10, -0.05, 0, 0.05, 0.03], [0.34, 0.02, 0, 0.045, 0.022], [0.50, -0.20, 0, 0.02, 0.012]], [0.60, 0.50, 0.33], { seg: 5, fine: 1, mat: 9, ink: 0.4 }); m.pop(); }
  const LAY = far ? [[7, 0.5, 1]] : [[8, 0.98, 1.0], [9, 0.62, 1.08], [8, 0.24, 1.02], [6, -0.18, 0.86]]; let c = 0; for (const [q, up, k] of LAY) for (let i = 0; i < q; i++, c++) { const a = (i / q) * TAU + c * 0.37 + R() * 0.25, L = (2.7 + R() * 0.5) * k, u = up + R() * 0.16, v = 0.84 + R() * 0.26, dry = up < 0; m.push(0, 0, 0, a);
    frond(m, (t) => [L * t * (1 - 0.20 * t * (1 - u * 0.4)), u * 2.0 * t - 2.55 * t * t * (1.05 - u * 0.42)], { n: far ? 9 : 24, long: (far ? 0.95 : 0.80) * (dry ? 0.8 : 1), wide: far ? 0.13 : 0.050, col: dry ? [0.80 * v, 0.70 * v, 0.40 * v] : [lerp(0.46, 0.56, up) * v, lerp(0.62, 0.74, up) * v, 0.28 * v], stem: far ? 0 : 0.030, twist: 0.04 }); m.pop(); }
  // dates
  if (!far) for (let i = 0; i < 5; i++) { const a = i * 1.257 + 0.4; m.push(0, -0.05, 0, a); m.tube([[0.12, 0, 0], [0.42, 0.10, 0], [0.56, -0.18, 0]], 0.018, [0.95, 0.66, 0.26], 0, 0.3, 4); for (let k = 0; k < 15; k++) { const y = (k / 15) * 0.52, r = 0.13 * Math.sin(Math.PI * Math.min(1, k / 15 + 0.16)); m.ball(0.57 + Math.cos(k * 2.4) * r, -0.20 - y, Math.sin(k * 2.4) * r, 0.045, 0.058, 0.045, k % 3 ? [0.93, 0.55, 0.20] : [0.78, 0.36, 0.17], 11, 0.25, undefined, 6); } m.pop(); }
  return m.pop().build();
}
const fern = (far) => { const m = new Mesher(), R = rng(21), n = far ? 6 : 11; for (let i = 0; i < n; i++) { const a = i * 2.399 + R() * 0.3, L = 0.62 + R() * 0.28, u = 1.0 + R() * 0.75; m.push(0, 0, 0, a); frond(m, (t) => [L * t * (1 - 0.12 * t), u * t * 0.95 - 0.80 * t * t], { n: far ? 5 : 13, long: far ? 0.27 : 0.235, wide: far ? 0.055 : 0.026, col: [-(0.80 + R() * 0.3), 0, 0], stem: far ? 0 : 0.008, lean: 0.35, drop: 0.12 }); m.pop(); } if (!far) for (let i = 0; i < 2; i++) { const a = i * 2.6 + 1; m.push(0, 0, 0, a); m.tube([[0.02, 0, 0], [0.05, 0.22, 0], [0.12, 0.33, 0], [0.18, 0.30, 0], [0.16, 0.25, 0]], 0.012, [0.62, 0.78, 0.36], 0, 0.3, 4); m.pop(); } return m.build(); };
function toadstool(m, x, y, z, s, red, tilt = 0) {
  m.push(x, y, z, x * 40, tilt, 0, s); limb(m, [[0, -0.05, 0, 0.052, 0.052], [0, 0.06, 0.004, 0.036, 0.036], [0, 0.17, 0, 0.030, 0.030]], [0.97, 0.94, 0.86], { ref: [0, 0, -1], seg: 8, fine: 2, mat: 0, ink: 0.5 }); m.cyl(0, 0.172, 0, 0.085, 0.030, 0.02, [0.95, 0.90, 0.80], 0, 0.3, undefined, 10); const c = red ? [0.90, 0.24, 0.18] : [0.76, 0.52, 0.32];
  m.ball(0, 0.180, 0, red ? 0.125 : 0.115, red ? 0.088 : 0.070, red ? 0.125 : 0.115, c, 11, 0.7, undefined, 14, (q) => { if (q.y < 0) q.y *= 0.12; return c; }); if (red && !Mesher.low) for (let i = 0; i < 9; i++) { const a = i * 2.4, t = 0.25 + (i / 9) * 0.95, r = Math.sin(t) * 0.123, h = Math.cos(t) * 0.087; m.ball(Math.cos(a) * r, 0.181 + h, Math.sin(a) * r, 0.017, 0.012, 0.017, [1, 0.98, 0.93], 0, 0, undefined, 6); } m.pop();
}
const stools = (seed) => () => { const m = new Mesher(), R = rng(seed), red = seed % 2; for (let i = 0; i < (Mesher.low ? 3 : 6); i++) { const a = i * 2.4 + R(), r = 0.13 * Math.sqrt(i); toadstool(m, Math.cos(a) * r, 0, Math.sin(a) * r, i ? 0.55 + R() * 0.6 : 1.35, red, (R() - 0.5) * 0.3); } return m.build(); };
const rings = (m, r, flip) => { for (let i = 0; i < (Mesher.low ? 1 : 4); i++) { const k = 1 - i * 0.24; m.cyl(0, i * 0.004 * flip, 0, r * k, r * k, 0.012, i & 1 ? [0.80, 0.60, 0.39] : WOOD, 9, i ? 0 : 0.5, undefined, 12); } };
const mossy = (y, r) => (q) => { const k = q.y - y + 0.05 * Math.sin(q.z * 7 + q.x * 9) + 0.03 * Math.sin(q.z * 19); return k > r * 0.52 ? MOSS : k > r * 0.36 ? [0.49, 0.52, 0.30] : BARK; };
function log() {
  const m = new Mesher(), R = rng(5), r = 0.30, pts = [[0, 0.22, -1.75, 0.27, 0.27], [0.03, 0.235, -0.9, 0.285, 0.285], [-0.02, 0.24, 0.1, 0.295, 0.295], [0.02, 0.25, 1.0, 0.315, 0.315], [0, 0.26, 1.62, 0.34, 0.34]];
  limb(m, pts, BARK, { seg: 14, fine: 5, mat: 15, ink: 0.8, flat: 0.01, fn: mossy(0.24, r) }); m.push(0, 0.26, 1.628, 0, Math.PI / 2); rings(m, 0.33, 1); m.pop(); m.push(0, 0.22, -1.758, 0, -Math.PI / 2); rings(m, 0.262, 1); m.pop();
  limb(m, [[0.18, 0.36, 0.5, 0.09, 0.09], [0.38, 0.56, 0.62, 0.065, 0.065], [0.48, 0.80, 0.60, 0.045, 0.045]], BARK, { ref: [0, 0, 1], seg: 7, fine: 2, mat: 15, ink: 0.6 }); limb(m, [[-0.2, 0.26, -0.7, 0.07, 0.07], [-0.44, 0.34, -0.86, 0.04, 0.04]], BARK, { ref: [0, 1, 0], seg: 6, fine: 1, mat: 15, ink: 0.6 });
  for (let i = 0; i < 6; i++) { const z = -0.2 + i * 0.13, w = 0.09 + 0.04 * Math.sin(i * 2.3); m.ball(-0.27, 0.27 + 0.05 * Math.sin(i * 1.9), z, w, 0.022, w * 0.9, i & 1 ? [0.96, 0.74, 0.42] : [0.90, 0.60, 0.32], 11, 0.5, undefined, 10); } toadstool(m, 0.05, 0.50, -1.1, 0.7, true); toadstool(m, -0.07, 0.49, -0.95, 0.5, true, 0.2); for (let i = 0; i < 16; i++) m.ball((R() - 0.5) * 0.26, 0.50 + R() * 0.03, -1.5 + R() * 2.9, 0.06 + R() * 0.06, 0.03, 0.08 + R() * 0.08, i % 3 ? MOSS : [0.58, 0.74, 0.34], 2, 0.15, undefined, 6);
  return m.build();
}
function stump() {
  const m = new Mesher(); limb(m, [[0, -0.12, 0, 0.44, 0.44], [0, 0.06, 0, 0.35, 0.35], [0, 0.24, 0, 0.30, 0.30], [0, 0.44, 0, 0.295, 0.295]], BARK, { ref: [0, 0, -1], seg: 14, fine: 3, mat: 15, ink: 0.8, flat: 0.01, fn: (q) => (q.y < 0.12 + 0.07 * Math.sin(Math.atan2(q.x, q.z) * 3) ? MOSS : BARK) });
  m.push(0, 0.446, 0, 0, 0.0); rings(m, 0.285, 1); m.pop(); for (let i = 0; i < 5; i++) { const a = i * 1.257 + 0.5, c = Math.cos(a), s = Math.sin(a); limb(m, [[c * 0.22, 0.10, s * 0.22, 0.10, 0.10], [c * 0.42, 0.02, s * 0.42, 0.075, 0.065], [c * 0.66, -0.09, s * 0.66, 0.04, 0.04]], i % 2 ? BARK : MOSS, { seg: 7, fine: 2, mat: 15, ink: 0.6 }); }
  toadstool(m, 0.36, 0.0, 0.18, 0.95, true); toadstool(m, 0.44, 0.0, 0.05, 0.6, true, 0.2); toadstool(m, 0.10, 0.455, -0.12, 0.45, false); return m.build();
}
/** Where all of it goes: only where trees stand close together. */
export function forestFloor(world) {
  const R = rng(404), trees = new Map(), key = (x, z) => ((x / 9) | 0) * 4096 + ((z / 9) | 0), list = { fern: [], stools1: [], stools2: [], log: [], stump: [] }; for (const p of world.plants) if (p[0] === 'pine' || p[0] === 'oak') { const k = key(p[1] + 4500, p[3] + 4500); let a = trees.get(k); if (!a) trees.set(k, (a = [])); a.push(p); }
  const around = (x, z) => { let n = 0, near = 9; for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const p of trees.get(key(x + 4500 + i * 9, z + 4500 + j * 9)) || []) { const d = Math.hypot(p[1] - x, p[3] - z); if (d < 9) { n++; near = Math.min(near, d); } } return [n, near]; };
  const ok = (x, z, r) => world.heightAt(x, z) > 2.4 && world.slopeAt(x, z) < 0.5 && world.roadDistAt(x, z) > 7 + r && !world.villageAt(x, z) && !world.solidsNear(x, z).some((q) => Math.hypot(q.x - x, q.z - z) < (q.r ?? Math.max(q.hw, q.hd)) + r);
  const put = (n, x, z, s) => list[n].push([x, world.heightAt(x, z) - (n === 'log' ? 0.05 : 0.02), z, s, R() * TAU, R(), ...[[0.62, 0.90, 0.38], [0.50, 0.84, 0.46], [0.74, 0.93, 0.40]][(R() * 3) | 0]]);
  for (const all of [...trees.values()]) for (const p of all) { for (let k = 0; k < 3; k++) { const a = R() * TAU, r = 0.9 + R() * 4.2, x = p[1] + Math.cos(a) * r, z = p[3] + Math.sin(a) * r, [n] = around(x, z); if (n < 3) continue; const q = R();
      if (q < 0.42) { if (!ok(x, z, 0.3)) continue; const m = 1 + (R() * 4 | 0); for (let i = 0; i < m; i++) { const b = i * 2.4 + a, u = x + Math.cos(b) * (i ? 0.8 + R() * 0.5 : 0), v = z + Math.sin(b) * (i ? 0.8 + R() * 0.5 : 0); if (world.roadDistAt(u, v) > 6) put('fern', u, v, 1.05 + R() * 0.85); } }
      else if (q < 0.54) { if (ok(x, z, 0.2)) put(R() < 0.55 ? 'stools1' : 'stools2', x, z, 0.8 + R() * 0.6); }
      else if (q < 0.60 && n > 2 && ok(x, z, 1.7) && world.slopeAt(x, z) < 0.30) { put('log', x, z, 0.85 + R() * 0.4); const o = list.log[list.log.length - 1]; for (const e of [-1.1, 0, 1.1]) world.addSolid({ x: x + Math.sin(o[4]) * e * o[3], z: z + Math.cos(o[4]) * e * o[3], r: 0.36 * o[3] }); }
      else if (q < 0.625 && ok(x, z, 0.8)) { put('stump', x, z, 0.85 + R() * 0.5); const o = list.stump[list.stump.length - 1]; world.addSolid({ x, z, r: 0.36 * o[3] }); } } }
  const slim = (f) => { Mesher.low = true; const g = f(); Mesher.low = false; return g; };
  return { list, make: { fern: [fern(false), fern(true), 22, 95], stools1: [stools(1)(), slim(stools(1)), 18, 60], stools2: [stools(2)(), slim(stools(2)), 18, 60], log: [log(), slim(log), 34, 190], stump: [stump(), slim(stump), 30, 150] } };
}
