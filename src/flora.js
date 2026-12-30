// Trees, bushes, crops, rocks and walls, each built once and strewn by the thousand.
import { THREE, Mesher, Scatter } from './engine.js';
import { cardMaterial, solidMaterial, grassMaterial } from './paint.js';
import { boulder } from './scenes.js';
import { rng, TAU, lerp } from './util.js';

const BARK = [0.52, 0.40, 0.33], PALEBARK = [0.66, 0.58, 0.50];
/** Cards of foliage on the skin of a few ellipsoids. blobs: [x, y, z, rx, ry, rz]; kind: which spray of the atlas */
function canopy(blobs, count, size, kind, seed) {
  const R = rng(seed), p = [], n = [], c = [], m = [], idx = [], vol = blobs.map((b) => b[3] * b[5] + b[4] * b[3]), sum = vol.reduce((a, b) => a + b), mid = blobs.reduce((a, b) => [a[0] + b[0] / blobs.length, a[1] + b[1] / blobs.length, a[2] + b[2] / blobs.length], [0, 0, 0]);
  for (let i = 0; i < count; i++) { let k = 0, t = R() * sum; while (t > vol[k] && k < blobs.length - 1) t -= vol[k++]; const b = blobs[k], y = 1 - 1.75 * R(), a = R() * TAU, r = Math.sqrt(Math.max(1 - y * y, 0)), q = 0.74 + R() * 0.26, d = [Math.cos(a) * r, y, Math.sin(a) * r], o = [b[0] + d[0] * b[3] * q, b[1] + d[1] * b[4] * q, b[2] + d[2] * b[5] * q];
    let nn = [d[0] * 0.75 + (o[0] - mid[0]) / (b[3] * 3), d[1] * 0.8 + (o[1] - mid[1]) / (b[4] * 3) + 0.12, d[2] * 0.75 + (o[2] - mid[2]) / (b[5] * 3)]; const l = Math.hypot(...nn) || 1; nn = nn.map((v) => v / l);
    const s = size * (0.75 + R() * 0.5), ang = R(), base = p.length / 3; for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { p.push(...o); n.push(...nn); c.push(u, v, s); m.push(kind, ang, 0); } idx.push(base, base + 1, base + 2, base, base + 2, base + 3); }
  const g = new THREE.BufferGeometry(), f = (a) => new THREE.BufferAttribute(new Float32Array(a), 3); g.setAttribute('position', f(p)); g.setAttribute('normal', f(n)); g.setAttribute('aCol', f(c)); g.setAttribute('aMat', f(m)); g.setIndex(idx); return g;
}
const branch = (m, pts, r, col = BARK) => { for (let i = 0; i < pts.length - 1; i++) { const a = new THREE.Vector3(...pts[i]), b = new THREE.Vector3(...pts[i + 1]), d = b.clone().sub(a), g = new THREE.CylinderGeometry(r * (1 - (i + 1) * 0.22), r * (1 - i * 0.22), d.length() * 1.06, 6, 1, true); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize())); g.translate(...a.clone().add(b).multiplyScalar(0.5)); m.add(g, col, 9, 0.6); } };

const SPECIES = {
  oak: { blobs: [[0, 4.2, 0, 2.3, 1.7, 2.3], [1.5, 3.5, 0.6, 1.5, 1.2, 1.5], [-1.4, 3.7, -0.7, 1.6, 1.3, 1.6], [0.1, 5.4, -0.2, 1.5, 1.1, 1.5]], cards: 120, size: 0.92, kind: 0, trunk: [[[0, -0.4, 0], [0.1, 1.4, 0], [0, 3, 0.1]], [[0, 1.8, 0], [1.2, 3.2, 0.5]], [[0, 1.6, 0], [-1.2, 3.3, -0.6]]], r: 0.3, tint: [[0.50, 0.66, 0.31], [0.58, 0.70, 0.33], [0.44, 0.61, 0.35]] },
  pine: { blobs: [[0, 6.6, 0, 2.9, 0.95, 2.9], [1.6, 6.2, 0.8, 1.6, 0.8, 1.6], [-1.5, 6.4, -0.8, 1.8, 0.8, 1.8]], cards: 105, size: 0.95, kind: 3, trunk: [[[0, -0.4, 0], [0.25, 2.6, 0.1], [0.1, 5.4, 0]], [[0.2, 4, 0], [1.5, 5.8, 0.7]], [[0.1, 4.2, 0], [-1.4, 5.9, -0.7]]], r: 0.27, bark: [0.63, 0.44, 0.33], tint: [[0.38, 0.57, 0.36], [0.45, 0.62, 0.35], [0.35, 0.53, 0.40]] },
  cypress: { blobs: [[0, 1.7, 0, 0.72, 1.5, 0.72], [0, 3.9, 0, 0.78, 1.9, 0.78], [0, 6.2, 0, 0.5, 1.7, 0.5]], cards: 120, size: 0.50, kind: 0, trunk: [[[0, -0.4, 0], [0, 1.2, 0]]], r: 0.16, tint: [[0.29, 0.47, 0.34], [0.34, 0.51, 0.34], [0.27, 0.44, 0.36]] },
  olive: { blobs: [[0.3, 2.9, 0, 1.6, 1.15, 1.6], [-0.9, 2.6, 0.5, 1.2, 0.95, 1.2], [0.6, 2.4, -0.9, 1.1, 0.9, 1.1]], cards: 100, size: 0.72, kind: 1, trunk: [[[0, -0.4, 0], [0.22, 0.7, 0.1], [-0.1, 1.5, 0]], [[0.1, 1, 0], [0.7, 2.2, -0.4]], [[0.1, 1, 0], [-0.8, 2.2, 0.4]]], r: 0.34, bark: PALEBARK, tint: [[0.49, 0.62, 0.54], [0.55, 0.66, 0.58], [0.45, 0.59, 0.51]] },
  lemon: { blobs: [[0, 2.5, 0, 1.35, 1.2, 1.35], [0.6, 2.1, 0.5, 0.9, 0.85, 0.9]], cards: 80, size: 0.62, kind: 0, trunk: [[[0, -0.4, 0], [0, 1.9, 0]]], r: 0.15, tint: [[0.42, 0.63, 0.29], [0.48, 0.67, 0.29]], fruit: [1.0, 0.83, 0.20] },
  bush: { blobs: [[0, 0.7, 0, 1.2, 0.8, 1.1], [0.8, 0.5, 0.4, 0.8, 0.6, 0.8]], cards: 46, size: 0.6, kind: 0, tint: [[0.52, 0.66, 0.33], [0.60, 0.70, 0.36], [0.45, 0.60, 0.38]] },
  oleander: { blobs: [[0, 1.2, 0, 1.15, 1.15, 1.15], [0.5, 1.7, 0.2, 0.8, 0.8, 0.8]], cards: 92, size: 0.50, kind: 2, tint: [[0.98, 0.60, 0.72], [0.99, 0.95, 0.93], [0.96, 0.45, 0.58], [1.0, 0.76, 0.66]] },
  bougain: { blobs: [[0, 1.5, 0, 1.3, 1.4, 0.9], [0.9, 2.3, 0, 0.9, 0.8, 0.8], [-0.8, 0.9, 0.2, 0.9, 0.8, 0.8]], cards: 120, size: 0.50, kind: 2, tint: [[0.90, 0.22, 0.58], [0.84, 0.25, 0.70], [0.95, 0.35, 0.50], [0.98, 0.60, 0.30]] },
};

function palm() {
  const m = new Mesher(), R = rng(9), top = [0.9, 6.2, 0]; branch(m, [[0, -0.4, 0], [0.12, 1.6, 0], [0.42, 3.8, 0], [0.9, 6.2, 0]], 0.24, [0.70, 0.58, 0.45]);
  for (let i = 0; i < 13; i++) { const a = (i / 13) * TAU + R() * 0.3, up = 0.15 + R() * 0.9, L = 2.7 + R() * 0.6, P = [], N = [], C = [], pt = (t) => [L * t * (1 - 0.18 * t), up * 1.6 * t - 2.5 * t * t * (1.15 - up * 0.5)];
    for (let k = 1; k <= 15; k++) { const t = k / 15, [r, y] = pt(t), [r0, y0] = pt(t - 0.05), w = 0.95 * Math.sin(Math.PI * Math.min(t * 0.9 + 0.12, 1)) + 0.05; for (const sd of [1, -1]) { P.push(r0, y0, 0, r, y, 0, r + 0.22, y - 0.3 * w - 0.05, w * sd); for (let q = 0; q < 3; q++) N.push(-0.2, 0.9, 0.35 * sd); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P), 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(N), 3)); const v = 0.86 + R() * 0.3; m.push(...top, a).add(g, [0.52 * v, 0.68 * v, 0.30 * v], 6, 0.3).pop(); }
  for (let i = 0; i < 4; i++) m.ball(top[0] + Math.cos(i * 1.7) * 0.25, top[1] - 0.2, Math.sin(i * 1.7) * 0.25, 0.17, 0.2, 0.17, [0.60, 0.42, 0.26], 0, 1, undefined, 7); return m.build();
}
const rockGeo = (seed, detail) => new Mesher().add(boulder(seed, detail, 0.8, 0), [-1, 0, 0], 12, 0.8).build();

export function buildFlora(world, scene, shadowScene) {
  const out = [], card = cardMaterial(), cardS = cardMaterial(true), solid = solidMaterial({ inst: true, sway: 0 }), solidS = solidMaterial({ inst: true, shadow: true }), R = rng(31), leaf2 = solidMaterial({ inst: true, sway: 1, side: THREE.DoubleSide }), leaf2S = solidMaterial({ inst: true, sway: 1, shadow: true });
  const add = (items, o) => { if (items.length) out.push(new Scatter(scene, shadowScene, items, o)); };
  for (const [name, s] of Object.entries(SPECIES)) {
    const list = world.plants.filter((p) => p[0] === name).map((p) => { const t = s.tint[(p[5] * 97) % s.tint.length | 0], v = 0.93 + ((p[5] * 31) % 1) * 0.14; return [p[1], p[2], p[3], p[4], p[5] * TAU, p[5], t[0] * v, t[1] * v, t[2] * v]; });
    const tall = s.trunk ? 5 : 2.2;
    add(list, { near: canopy(s.blobs, s.cards, s.size, s.kind, 3), far: canopy(s.blobs, Math.round(s.cards * 0.3), s.size * 1.6, s.kind, 4), mat: card, shadowMat: cardS, shadowGeo: canopy(s.blobs, Math.round(s.cards * 0.5), s.size * 1.2, s.kind, 5), range: s.trunk ? 130 : 95, radius: tall, cut: s.trunk ? 1e9 : 760 });
    if (s.trunk) { const m = new Mesher(); for (const b of s.trunk) branch(m, b, b === s.trunk[0] ? s.r : s.r * 0.55, s.bark || BARK); if (s.fruit) { const q = rng(8); for (let i = 0; i < 22; i++) { const a = q() * TAU, y = q() * 1.5 - 0.75, r = Math.sqrt(1 - y * y * 0.8) * 1.36; m.ball(Math.cos(a) * r, 2.45 + y * 1.1, Math.sin(a) * r, 0.13, 0.16, 0.13, s.fruit, 11, 0.6, undefined, 7); } } add(list, { near: m.build(), mat: solid, shadowMat: solidS, radius: tall, cut: 620 }); }
  }
  const palms = world.plants.filter((p) => p[0] === 'palm').map((p) => [p[1], p[2], p[3], p[4], p[5] * TAU, p[5], 1, 1, 1]); add(palms, { near: palm(), mat: leaf2, shadowMat: leaf2S, radius: 6 });

  // crops
  const lav = new Mesher(), q = rng(4); for (let i = 0; i < 16; i++) { const a = q() * TAU, r = 0.42 * Math.sqrt(q()), h = 0.55 + q() * 0.25, l = r * 0.9; lav.push(Math.cos(a) * r * 0.4, 0, Math.sin(a) * r * 0.4, a, 0, -l); lav.cyl(0, h * 0.4, 0, 0.02, 0.012, h * 0.8, [0.52, 0.62, 0.42], 0, 0, undefined, 3); const v = 0.88 + q() * 0.25; lav.cyl(0, h * 0.95, 0, 0.055, 0.02, 0.34, [0.60 * v, 0.47 * v, 0.88 * v], 6, 0, undefined, 4); lav.pop(); }
  const sun = new Mesher(); sun.cyl(0, 0.75, 0, 0.035, 0.03, 1.5, [0.45, 0.60, 0.30], 0, 0.2, undefined, 4); sun.push(0, 1.52, 0.04, 0, 0.25); for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU; sun.push(Math.cos(a) * 0.23, Math.sin(a) * 0.23, 0, 0, 0, a); sun.ball(0, 0, 0, 0.15, 0.07, 0.02, [1.0, 0.80, 0.18], 6, 0.3, undefined, 5); sun.pop(); } sun.ball(0, 0, 0.02, 0.17, 0.17, 0.06, [0.48, 0.30, 0.18], 6, 0.5, undefined, 8); sun.pop(); for (const s of [1, -1]) sun.ball(0.2 * s, 0.75 + s * 0.12, 0, 0.22, 0.03, 0.12, [0.48, 0.66, 0.32], 6, 0.2, [0, 0, 0.4 * s], 5);
  const vine = canopy([[0, 0.95, 0, 1.15, 0.5, 0.4]], 22, 0.5, 0, 8), post = new Mesher().cyl(0, 0.6, 0, 0.05, 0.04, 1.4, BARK, 9, 0.5, undefined, 4).build();
  const crop = (l, k) => l.map((c) => [c[0], c[1], c[2], c[3], k === 1 ? c[4] * TAU : k === 2 ? -0.5 + c[4] * 0.6 : c[5], c[4], 1, 1, 1]);
  // the same plants in a few strokes for further away: a field holds thousands of them
  const lavF = new Mesher(), q3 = rng(9), cone = (m, x, y, z, r, h, c) => { const g = new THREE.CylinderGeometry(r * 0.35, r, h, 4, 1, true); m.at(x, y, z, g, c, 6, 0); }; for (let i = 0; i < 6; i++) { const a = i * 1.05, r = i ? 0.30 : 0, v = 0.86 + q3() * 0.25, h = 0.62 + q3() * 0.2; cone(lavF, Math.cos(a) * r, h * 0.35, Math.sin(a) * r, 0.05, h * 0.7, [0.52, 0.62, 0.42]); cone(lavF, Math.cos(a) * r * 1.25, h * 0.95, Math.sin(a) * r * 1.25, 0.11, 0.38, [0.60 * v, 0.47 * v, 0.88 * v]); }
  const sunF = new Mesher(); cone(sunF, 0, 0.75, 0, 0.045, 1.5, [0.45, 0.60, 0.30]); sunF.push(0, 1.52, 0.04, 0, 0.25); sunF.ball(0, 0, 0, 0.36, 0.36, 0.02, [1.0, 0.80, 0.18], 6, 0.3, undefined, 7); sunF.ball(0, 0, 0.03, 0.17, 0.17, 0.05, [0.48, 0.30, 0.18], 6, 0.3, undefined, 6); sunF.pop(); for (const e of [1, -1]) sunF.ball(0.2 * e, 0.75 + e * 0.12, 0, 0.22, 0.03, 0.12, [0.48, 0.66, 0.32], 6, 0.2, [0, 0, 0.4 * e], 4); const sunG = sunF.build();
  add(crop(world.crops[1], 1), { near: lav.build(), far: lavF.build(), range: 34, mat: leaf2, radius: 1, cut: 420 }); add(crop(world.crops[2], 2), { near: sun.build(), far: sunG, shadowGeo: sunG, range: 34, mat: leaf2, shadowMat: leaf2S, radius: 1.5, cut: 440 });
  const vines = crop(world.crops[3], 3).map((v) => [...v.slice(0, 6), 0.50, 0.68, 0.30]); add(vines, { near: vine, mat: card, shadowMat: cardS, radius: 1.5, cut: 560 }); add(vines, { near: post, mat: solid, radius: 1.5, cut: 190 });

  // rocks, sea walls
  const tint = (r) => { const t = r[4], v = 0.9 + ((t * 53) % 1) * 0.2, k = t < 0.5 ? [0.80, 0.70, 0.60] : t < 0.8 ? [0.74, 0.68, 0.66] : [0.86, 0.72, 0.53]; return k.map((c) => c * v); };
  [0, 1, 2].forEach((k) => add(world.rocks.filter((_, i) => i % 3 === k).map((r) => [r[0], r[1], r[2], r[3], r[4] * TAU, r[4], ...tint(r)]), { near: rockGeo(k + 3, 4), far: rockGeo(k + 3, 1), shadowGeo: rockGeo(k + 3, 1), range: 85, mat: solid, shadowMat: solidS, radius: 1.3 }));

  // grass and flowers
  const carpet = (count, flowers, T = 84, afar = false) => { const P = [], Tp = [], I = [], idx = []; const g = new THREE.InstancedBufferGeometry(), r = rng(flowers ? 6 : 2);
    if (!flowers) for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU + r(), h = 0.30 + r() * 0.26, w2 = 0.045, d = 0.05 + r() * 0.16, x = Math.cos(a) * d, z = Math.sin(a) * d, b = P.length / 3; P.push(x - Math.sin(a) * w2, -0.05, z + Math.cos(a) * w2, x + Math.sin(a) * w2, -0.05, z - Math.cos(a) * w2, x * 2.6, h, z * 2.6); Tp.push(0, 0, 0, 0, 0, 0, 1, 0, 0); idx.push(b, b + 1, b + 2); }
    else if (afar) for (let f = 0; f < 3; f++) { const x = (r() - 0.5) * 1.1, z = (r() - 0.5) * 1.1, h = 0.26 + r() * 0.2, R2 = 0.085, b = P.length / 3; for (let k = 0; k < 5; k++) { const a = (k / 5) * TAU; P.push(x + Math.cos(a) * R2, h + Math.sin(a) * R2 * 0.6, z + Math.sin(a) * R2); Tp.push(1, 1, 0); } idx.push(b, b + 1, b + 2, b, b + 2, b + 3, b, b + 3, b + 4); }
    else for (let f = 0; f < 3; f++) { const x = (r() - 0.5) * 0.7, z = (r() - 0.5) * 0.7, h = 0.28 + r() * 0.24, R2 = 0.075 + r() * 0.035; let b = P.length / 3; P.push(x - 0.012, 0, z, x + 0.012, 0, z, x, h, z); Tp.push(0.3, 0, 0, 0.3, 0, 0, 0.6, 0, 0); idx.push(b, b + 1, b + 2); b = P.length / 3; P.push(x, h, z); Tp.push(1, 1, 0); for (let k = 0; k < 10; k++) { const a = (k / 10) * TAU, q2 = k % 2 ? R2 : R2 * 0.62; P.push(x + Math.cos(a) * q2, h + 0.02 + Math.sin(a) * q2 * 0.5, z + Math.sin(a) * q2); Tp.push(1, 1, 0); idx.push(b, b + 1 + k, b + 1 + ((k + 1) % 10)); } b = P.length / 3; for (let k = 0; k < 4; k++) { const a = (k / 4) * TAU; P.push(x + Math.cos(a) * 0.028, h + 0.03, z + Math.sin(a) * 0.028); Tp.push(1, 2, 0); } idx.push(b, b + 1, b + 2, b, b + 2, b + 3); }
    for (let i = 0; i < count; i++) I.push(r() * T, r() * T, r()); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P), 3)); g.setAttribute('aTip', new THREE.BufferAttribute(new Float32Array(Tp), 3)); g.setAttribute('iG', new THREE.InstancedBufferAttribute(new Float32Array(I), 3)); g.setIndex(idx); g.instanceCount = count; const mesh = new THREE.Mesh(g, grassMaterial(flowers, T, afar)); mesh.frustumCulled = false; scene.add(mesh); mesh.full = count; mesh.afar = afar; return mesh; };
  return { scatters: out, carpets: [carpet(15000, false), carpet(5200, true), carpet(17000, false, 236, true), carpet(9000, true, 210, true)], solid, solidS };
}
