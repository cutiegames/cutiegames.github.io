// Trees and bushes the way painters build them: a crown is a heap of rounded masses, every mass is covered in sprays of small leaves,
// and each spray is lit by the mass it sits on. The method, the broad crowns and the leaf sprays follow Anime Meadow by Andrew DiZenzo (MIT, see CREDITS.md).
import { THREE, Mesher } from './engine.js';
import { rng, TAU, lerp, clamp, smooth } from './util.js';

// masses: x, y, z, half width, half height, in metres; the first is the heart. fork: where the trunk parts
const BROAD = [
  { fork: [0.10, 2.3, 0.05], masses: [[0.1, 4.8, 0, 1.75, 1.35], [2.05, 4.05, 0.3, 1.35, 0.95], [0.9, 3.95, 1.9, 1.3, 0.9], [-1.3, 4.15, 1.6, 1.28, 0.96], [-2.2, 4.0, -0.3, 1.36, 0.9], [-0.85, 4.2, -1.95, 1.28, 0.96], [1.3, 4.05, -1.7, 1.3, 0.92], [1.05, 5.5, 0.85, 1.2, 0.96], [-1.1, 5.55, 0.5, 1.22, 1.0], [0.15, 5.45, -1.15, 1.2, 0.92], [0.05, 6.2, 0.05, 1.15, 0.84]] },
  { fork: [-0.10, 2.45, 0], masses: [[-0.25, 5.1, 0.1, 1.66, 1.5], [1.55, 4.5, 0.65, 1.3, 0.96], [0.2, 4.3, 1.7, 1.26, 0.92], [-1.7, 4.45, 0.9, 1.26, 0.96], [-1.5, 4.25, -1.2, 1.26, 0.88], [0.65, 4.4, -1.6, 1.3, 0.96], [2.75, 3.85, -0.4, 1.1, 0.76], [0.65, 6.0, 0.6, 1.2, 0.96], [-1.0, 6.1, -0.2, 1.2, 0.96], [0.2, 6.1, -0.9, 1.1, 0.88], [-0.1, 6.8, 0.15, 1.0, 0.74]] },
  { fork: [0.38, 2.15, 0.05], masses: [[0.7, 4.6, 0.1, 1.6, 1.26], [2.35, 4.4, 0.5, 1.3, 0.96], [3.4, 4.0, -0.3, 1.0, 0.74], [1.35, 4.0, 1.75, 1.22, 0.88], [-0.65, 4.0, 1.35, 1.22, 0.84], [-1.6, 4.2, -0.2, 1.18, 0.88], [0.05, 4.05, -1.7, 1.26, 0.88], [1.9, 4.2, -1.45, 1.18, 0.88], [1.5, 5.45, 0.4, 1.22, 0.96], [-0.1, 5.4, 0.2, 1.22, 0.96], [0.85, 5.4, -0.9, 1.1, 0.84], [0.65, 6.05, 0.05, 0.96, 0.7]] },
];
const turned = (list, n, r, y, w, h, wob = 0.2) => { for (let i = 0; i < n; i++) { const a = (i / n) * TAU + Math.sin(i * 5.1) * 0.3; list.push([Math.cos(a) * r, y + Math.sin(i * 3.7) * wob, Math.sin(a) * r, w, h]); } return list; };
const cypress = (() => { const l = [[0, 3.4, 0, 0.62, 1.5]]; for (let i = 0; i < 9; i++) { const t = i / 8, r = 0.62 * Math.pow(Math.sin(Math.PI * (0.16 + 0.78 * t)), 0.8) + 0.08; for (let k = 0; k < (t > 0.8 ? 1 : 3); k++) { const a = i * 1.3 + k * 2.09; l.push([Math.cos(a) * r * (t > 0.8 ? 0.1 : 0.42), 0.75 + t * 6.9 + k * 0.17, Math.sin(a) * r * (t > 0.8 ? 0.1 : 0.42), r * 0.72, 0.78]); } } return l; })();

/** cards: sprays close by, size: half a spray in metres, kind: tile of the leaf atlas (0 broad, 1 olive, 2 blossom, 3 needles) */
export const SPECIES = {
  oak: { forms: BROAD, cards: 430, size: 0.60, kind: 0, r: 0.30, bark: [0.50, 0.41, 0.34], tint: [[0.36, 0.60, 0.26], [0.33, 0.58, 0.31], [0.42, 0.63, 0.25], [0.29, 0.54, 0.29], [0.46, 0.65, 0.26]], gold: [0.80, 0.63, 0.20] },
  pine: { forms: [{ fork: [0.1, 4.5, 0], masses: turned(turned([[0, 6.5, 0, 1.7, 0.75], [0.1, 6.95, 0, 1.25, 0.55]], 6, 1.95, 6.15, 1.15, 0.56), 4, 0.95, 6.65, 1.2, 0.6) }], cards: 330, size: 0.62, kind: 3, r: 0.25, bark: [0.62, 0.44, 0.34], tint: [[0.24, 0.48, 0.32], [0.30, 0.52, 0.30], [0.22, 0.45, 0.35]] },
  cypress: { forms: [{ straight: 1.4, masses: cypress }], cards: 330, size: 0.40, kind: 0, r: 0.15, bark: [0.48, 0.40, 0.34], tint: [[0.20, 0.42, 0.29], [0.24, 0.46, 0.29], [0.19, 0.40, 0.32]] },
  olive: { forms: [{ fork: [-0.1, 1.15, 0], twist: 1, masses: [[0.2, 2.9, 0, 1.15, 0.85], [1.15, 2.55, 0.35, 0.95, 0.66], [-0.95, 2.6, 0.6, 0.98, 0.7], [0.35, 2.35, -1.05, 0.92, 0.64], [-0.75, 2.45, -0.8, 0.85, 0.62], [0.3, 2.45, 1.1, 0.85, 0.6], [0.0, 3.45, -0.1, 0.85, 0.58]] }], cards: 270, size: 0.46, kind: 1, r: 0.34, bark: [0.64, 0.57, 0.50], tint: [[0.42, 0.55, 0.43], [0.48, 0.60, 0.46], [0.38, 0.52, 0.42]] },
  lemon: { forms: [{ fork: [0, 1.3, 0], masses: [[0, 2.45, 0, 1.05, 0.95], [0.7, 2.15, 0.4, 0.78, 0.7], [-0.65, 2.2, 0.3, 0.76, 0.7], [0.0, 2.15, -0.72, 0.78, 0.7], [0.1, 3.1, 0.1, 0.72, 0.6]] }], cards: 220, size: 0.42, kind: 0, r: 0.13, bark: [0.50, 0.42, 0.35], tint: [[0.30, 0.56, 0.24], [0.36, 0.60, 0.24]], fruit: [1.0, 0.82, 0.18] },
  bush: { forms: [{ low: 1, masses: [[0, 0.55, 0, 0.85, 0.72], [0.85, 0.4, 0.3, 0.7, 0.55], [-0.75, 0.42, 0.35, 0.68, 0.55], [-0.1, 0.4, -0.75, 0.7, 0.52], [0.25, 0.95, 0.05, 0.6, 0.45]] }], cards: 150, size: 0.44, kind: 0, tint: [[0.36, 0.58, 0.28], [0.44, 0.62, 0.28], [0.29, 0.52, 0.31]] },
  oleander: { forms: [{ low: 1, masses: [[0, 1.0, 0, 0.85, 0.95], [0.6, 1.3, 0.2, 0.65, 0.7], [-0.55, 1.25, 0.15, 0.62, 0.7], [0.05, 1.3, -0.55, 0.62, 0.7], [0.05, 1.95, 0, 0.6, 0.5]] }], cards: 210, size: 0.38, kind: 2, tint: [[0.98, 0.60, 0.72], [0.99, 0.95, 0.93], [0.96, 0.45, 0.58], [1.0, 0.76, 0.66]] },
  bougain: { forms: [{ low: 1, masses: [[0, 1.4, 0, 1.0, 1.1], [0.9, 2.1, 0, 0.8, 0.7], [-0.8, 1.0, 0.2, 0.8, 0.8], [0.2, 2.5, 0.05, 0.7, 0.55], [-0.5, 1.95, 0.05, 0.7, 0.6]] }], cards: 260, size: 0.38, kind: 2, tint: [[0.89, 0.30, 0.58], [0.80, 0.33, 0.70], [0.94, 0.42, 0.52], [0.97, 0.63, 0.36]] },
};

/** Sprays over the masses, spread evenly on a spiral; what would be buried is left out. */
export function crown(form, count, size, kind, seed) {
  const R = rng(seed), base = form.masses, all = base.slice(), p = [], n = [], c = [], m = [], k = [], idx = [];
  if (count > 160 && !form.straight) for (const b of base) for (let i = 0; i < 2; i++) { const a = R() * TAU, v = R() * 1.0 - 0.2, f = Math.sqrt(1 - v * v) * 0.74, q = 0.42 + R() * 0.14; all.push([b[0] + Math.cos(a) * f * b[3], b[1] + v * 0.74 * b[4], b[2] + Math.sin(a) * f * b[3], b[3] * q, b[4] * q * 1.1]); } // smaller masses on the shoulders
  let lo = 1e9, hi = -1e9, wide = 0; const mid = [0, 0, 0]; for (const b of base) { lo = Math.min(lo, b[1] - b[4]); hi = Math.max(hi, b[1] + b[4]); mid[0] += b[0] / base.length; mid[2] += b[2] / base.length; } for (const b of base) wide = Math.max(wide, Math.hypot(b[0] - mid[0], b[2] - mid[2]) + b[3]); mid[1] = (lo + hi) / 2;
  const area = all.reduce((s, b) => s + b[3] * (b[3] + b[4]), 0), high = (hi - lo) / 2;
  for (const b of all) {
    const many = Math.max(1, Math.round((count * 1.35 * b[3] * (b[3] + b[4])) / area)), turn = R() * TAU;
    for (let i = 0; i < many; i++) {
      const inner = i % 6 === 5, v = 1 - (2 * (i + 0.1 + R() * 0.8)) / many, a = turn + i * 2.39996 + (R() - 0.5) * 0.5, f = Math.sqrt(Math.max(1 - v * v, 0)), lump = 1 + 0.10 * Math.sin(a * 3 + turn) * f + 0.08 * Math.sin(a * 5 - v * 6 + turn * 2) * f, sprig = !inner && R() < 0.08, far = (inner ? 0.55 + R() * 0.17 : sprig ? 1.02 + R() * 0.1 : 0.80 + R() * 0.2) * lump;
      const d = [Math.cos(a) * f * b[3] * far, v * b[4] * far, Math.sin(a) * f * b[3] * far], o = [b[0] + d[0], b[1] + d[1], b[2] + d[2]]; if (form.low && o[1] < size * 0.3) continue;
      if (all.some((q) => q !== b && ((o[0] - q[0]) / q[3]) ** 2 + ((o[1] - q[1]) / q[4]) ** 2 + ((o[2] - q[2]) / q[3]) ** 2 < 0.5)) continue;
      // how much leaf hangs overhead: the chord of a ray straight up through every mass
      let open = 0; for (const q of base) { const e = 1 - ((o[0] - q[0]) / q[3]) ** 2 - ((o[2] - q[2]) / q[3]) ** 2; if (e > 0) { const h = Math.sqrt(e) * q[4]; open += Math.max(0, q[1] + h - Math.max(o[1], q[1] - h)); } }
      let q = [d[0] / b[3], d[1] / b[4], d[2] / b[3]], l = Math.hypot(...q) || 1; q = q.map((x) => (x / l) * 0.72); const w = [o[0] - mid[0], (o[1] - mid[1]) * (wide / high) * 0.7, o[2] - mid[2]]; l = Math.hypot(...w) || 1; q = [q[0] + (w[0] / l) * 0.38, q[1] + (w[1] / l) * 0.38 + 0.06, q[2] + (w[2] / l) * 0.38]; l = Math.hypot(...q) || 1;
      const s = size * (inner ? 1.15 : sprig ? 0.62 : 0.76 + R() * 0.42), dim = (0.50 + 0.50 * Math.exp((-open * 0.95) / high)) * (form.low ? 0.62 + 0.38 * Math.min(1, o[1] / 0.7) : 1), ang = R(), at = p.length / 3;
      for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { p.push(...o); n.push(q[0] / l, q[1] / l, q[2] / l); c.push(x, y, s); m.push(kind + Math.min(high, 7.9) / 8, ang, dim * (0.92 + R() * 0.06)); k.push(mid[0], mid[1], mid[2], wide); } idx.push(at, at + 1, at + 2, at, at + 2, at + 3);
    }
  }
  // sprays in a shuffled order: every part of the crown fills in evenly
  const g = new THREE.BufferGeometry(), f = (a, w) => new THREE.BufferAttribute(new Float32Array(a), w); g.setAttribute('position', f(p, 3)); g.setAttribute('normal', f(n, 3)); g.setAttribute('aCol', f(c, 3)); g.setAttribute('aMat', f(m, 3)); g.setAttribute('aCrown', f(k, 4)); g.setIndex(idx); return g;
}

/** A tapering limb along a smooth line. flare spreads its foot into roots. */
function limb(m, pts, r0, r1, col, sides, steps, flare = 0, seed = 0) {
  const curve = new THREE.CatmullRomCurve3(pts.map((q) => new THREE.Vector3(...q))), P = [], N = [], idx = [], side = new THREE.Vector3(1, 0, 0), over = new THREE.Vector3(), lobe = seed * 2.1;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps, q = curve.getPoint(t), d = curve.getTangent(t); side.addScaledVector(d, -side.dot(d)).normalize(); over.crossVectors(d, side); const high = Math.max(0, q.y), root = flare * Math.exp(-high / 0.42), r = lerp(r0, r1, Math.pow(t, 0.8)) * (1 + (flare ? 0 : 0.5 * Math.exp(-t * 9)));
    for (let k = 0; k <= sides; k++) { const a = (k / sides) * TAU, ridge = Math.cos(a * 5 + lobe) * 0.6 + Math.cos(a * 3 - lobe) * 0.4, w = r * (1 + root * (0.6 + 0.55 * ridge) + (flare ? 0.06 : 0.03) * ridge), c = Math.cos(a), s = Math.sin(a), x = side.x * c + over.x * s, y = side.y * c + over.y * s, z = side.z * c + over.z * s, l = Math.hypot(1, root * 0.9); P.push(q.x + x * w, q.y + y * w, q.z + z * w); N.push((x + d.x * root * 0.9) / l, (y + d.y * root * 0.9) / l, (z + d.z * root * 0.9) / l); if (i && k) { const e = i * (sides + 1) + k, u = e - sides - 1; idx.push(u - 1, u, e - 1, e - 1, u, e); } }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P), 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(N), 3)); g.setIndex(idx); m.add(g, col, 15, 0.6);
}
/** Trunk and limbs, one to every mass of the crown. */
export function wood(s, form, close, seed) {
  const m = new Mesher(), R = rng(seed + 40), col = s.bark, r = s.r, sides = close ? 11 : 5;
  if (form.straight) { limb(m, [[0, -0.5, 0], [0, 0.5, 0], [0, form.straight, 0]], r, r * 0.6, col, sides, close ? 5 : 1, 0.7, seed); return m.build(); }
  const f = form.fork, h = form.masses[0], sway = [(R() - 0.5) * 0.3, (R() - 0.5) * 0.3], tw = form.twist ? 0.22 : 0;
  limb(m, [[0, -0.5, 0], [sway[0] + tw, f[1] * 0.4, sway[1]], [f[0] - tw * 0.6, f[1] * 0.8, f[2]], [f[0], f[1], f[2]], [lerp(f[0], h[0], 0.8), lerp(f[1], h[1], 0.8), lerp(f[2], h[2], 0.8)]], r, r * 0.3, col, sides, close ? 12 : 4, 0.75, seed);
  form.masses.slice(1, close ? 99 : 6).forEach((b, i) => { const low = b[1] < h[1] + 0.2, t = low ? 0.72 + R() * 0.26 : 1.0, a = low ? [f[0] * t, f[1] * t, f[2] * t] : [lerp(f[0], h[0], 0.4), lerp(f[1], h[1], 0.4), lerp(f[2], h[2], 0.4)], e = [b[0], b[1] - b[4] * 0.2, b[2]], q = r * (low ? (i % 2 ? 0.34 : 0.52) : 0.26);
    limb(m, [a, [lerp(a[0], e[0], 0.36), lerp(a[1], e[1], 0.24), lerp(a[2], e[2], 0.36)], [lerp(a[0], e[0], 0.72), lerp(a[1], e[1], 0.66), lerp(a[2], e[2], 0.72)], e], q, q * 0.25, col, close ? 7 : 4, close ? 6 : 2);
    if (close && low) for (const k of [-1, 1]) { const o = [lerp(a[0], e[0], 0.55), lerp(a[1], e[1], 0.46), lerp(a[2], e[2], 0.55)], l = Math.hypot(e[0], e[2]) || 1, tip = [b[0] - (e[2] / l) * k * b[3] * 0.6, b[1] + (R() - 0.3) * b[4] * 0.4, b[2] + (e[0] / l) * k * b[3] * 0.6]; limb(m, [o, [lerp(o[0], tip[0], 0.5), lerp(o[1], tip[1], 0.42), lerp(o[2], tip[2], 0.5)], tip], q * 0.4, q * 0.1, col, 5, 3); } });
  if (s.fruit) { const q = rng(8), M = form.masses; for (let i = 0; i < (close ? 26 : 14); i++) { const b = M[i % M.length], a = q() * TAU, y = q() * 1.4 - 0.8, w = Math.sqrt(1 - y * y * 0.8); m.ball(b[0] + Math.cos(a) * w * b[3], b[1] + y * b[4], b[2] + Math.sin(a) * w * b[3], 0.10, 0.125, 0.10, s.fruit, 11, 0.6, undefined, close ? 8 : 5); } }
  return m.build();
}

// ---- rocks: blocks cut from planes, layers that stand back, flakes knocked off ----
const h3 = (x, y, z) => { let n = (Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(z, -2048144777)) >>> 0; n = Math.imul(n ^ (n >>> 13), 1274126177) >>> 0; return (n ^ (n >>> 16)) >>> 0; };
const n3 = (x, y, z) => { const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), s = (t) => t * t * (3 - 2 * t), u = s(x - i), v = s(y - j), w = s(z - k), q = (a, b, c) => h3(i + a, j + b, k + c) / 4294967296; return lerp(lerp(lerp(q(0, 0, 0), q(1, 0, 0), u), lerp(q(0, 1, 0), q(1, 1, 0), u), v), lerp(lerp(q(0, 0, 1), q(1, 0, 1), u), lerp(q(0, 1, 1), q(1, 1, 1), u), v), w) * 2 - 1; };
/** Every cell holds a shallow dish with a tilt of its own; where two meet there is a ridge. */
const flake = (x, y, z) => { const i0 = Math.floor(x), j0 = Math.floor(y), k0 = Math.floor(z); let a = 9, b = 9; for (let k = k0 - 1; k <= k0 + 1; k++) for (let j = j0 - 1; j <= j0 + 1; j++) for (let i = i0 - 1; i <= i0 + 1; i++) { const n = h3(i, j, k), t = h3(i + 57, j, k), dx = i + 0.1 + (n & 1023) * 0.00078 - x, dy = j + 0.1 + ((n >>> 10) & 1023) * 0.00078 - y, dz = k + 0.1 + ((n >>> 20) & 1023) * 0.00078 - z, d = 0.62 * (dx * dx + dy * dy + dz * dz) + 0.3 * (dx * ((t & 1023) * 0.00195 - 1) + dy * (((t >>> 10) & 1023) * 0.00195 - 1) + dz * (((t >>> 20) & 1023) * 0.00195 - 1)); if (d < a) { b = a; a = d; } else if (d < b) b = d; } return [a, b - a]; };
/** A rock about 1 m in half width. aCol carries what the painter wants to know: how worn an edge is, how deep a hollow. */
export function stone(seed, detail, tall = 0.72) {
  const R = rng(seed * 77 + 5), planes = [], face = (a, t, d) => planes.push([Math.cos(a) * Math.cos(t), Math.sin(t), Math.sin(a) * Math.cos(t), d]), lean = R() * TAU, long = 0.8 + R() * 0.45;
  face(lean, Math.PI / 2 - 0.10 - R() * 0.16, tall); planes.push([0, -1, 0, 0.75]); const sides = 6 + (R() * 2 | 0); for (let i = 0; i < sides; i++) { const a = ((i + (R() - 0.5) * 0.6) / sides) * TAU, t = R() < 0.3 ? 0.35 + R() * 0.28 : 0.04 + R() * 0.2; face(a, t, (0.86 + R() * 0.16) * (Math.abs(Math.cos(a)) * (long - 1) + 1)); } for (let i = 0; i < 5; i++) { const a = ((i + (R() - 0.5) * 0.8) / 5) * TAU; face(a, 0.6 + R() * 0.45, 0.72 + R() * 0.16 + tall * 0.12); }
  const g = new THREE.IcosahedronGeometry(1, detail), p = g.attributes.position, out = new Float32Array(p.count * 3), col = new Float32Array(p.count * 3), nor = new Float32Array(p.count * 3), v = new THREE.Vector3(), s0 = seed * 9.3, fine = detail > 5;
  const at = (x, y, z) => { let r = 1.35; for (const q of planes) { const e = q[0] * x + q[1] * y + q[2] * z; if (e > 0.05) { const d = q[3] / e, h = Math.max(0.12 - Math.abs(r - d), 0) / 0.12; r = Math.min(r, d) - h * h * 0.03; } }
    const X = x * r, Y = y * r, Z = z * r; r *= 1 + 0.06 * n3(X * 1.3 + s0, Y * 1.3, Z * 1.3); const lay = Y * 3.6 + X * 0.5 + 0.5 * n3(X * 0.9, Y * 0.6 + s0, Z * 0.9) + 20, L = Math.floor(lay), f = lay - L, back = (n) => ((h3(n, seed, 3) & 1023) / 1023) * 0.10 * (0.5 + 0.5 * n3(X * 0.8 + n * 5.1, n, Z * 0.8)), steep = 1 - Math.max(y, 0) ** 2; r -= (f < 0.78 ? back(L) : lerp(back(L), back(L + 1), (f - 0.78) / 0.22)) * steep; let edge = 1; if (detail > 2) { const [a, e] = flake(X * 1.7 + s0, Y * 1.9, Z * 1.7); r += 0.15 * (a - 0.12); edge = e; } if (fine) { const [a, e] = flake(X * 4.2, Y * 4.8 + s0, Z * 4.2), some = smooth(-0.2, 0.3, n3(X * 1.4, Y * 1.4 + s0, Z * 1.4)); r += 0.045 * (a - 0.12) * some; edge = Math.min(edge, lerp(1, e * 1.4, some)); } return [Math.max(r, 0.3), edge, f]; };
  const E = 0.012 * (12 / (detail + 4)); const tan = new THREE.Vector3(), bit = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3(), pt = (q, w) => { q.normalize(); const [r, e, f] = at(q.x, q.y, q.z); if (w) { w[0] = e; w[1] = f; w[2] = r; } return q.multiplyScalar(r); }, info = [0, 0, 0], junk = null;
  for (let i = 0; i < p.count; i++) { v.set(p.getX(i), p.getY(i), p.getZ(i)).normalize(); tan.set(v.y, -v.x, 0.01).cross(v).normalize(); bit.crossVectors(v, tan); a.copy(v).addScaledVector(tan, E); b.copy(v).addScaledVector(bit, E); const o = v.clone(); pt(o, info); pt(a, junk); pt(b, junk); a.sub(o); b.sub(o); a.cross(b).normalize(); if (a.dot(v) < 0) a.negate(); out.set([o.x, o.y, o.z], i * 3); nor.set([a.x, a.y, a.z], i * 3); col.set([clamp(1 - info[0] / 0.09, 0, 1), info[1], 0], i * 3); }
  g.setAttribute('position', new THREE.BufferAttribute(out, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.deleteAttribute('uv');
  const q = new THREE.BufferGeometry(), all = (w) => new THREE.BufferAttribute(new Float32Array(p.count * 3).fill(0).map(w), 3); q.setAttribute('position', g.attributes.position); q.setAttribute('normal', g.attributes.normal); q.setAttribute('aCol', new THREE.BufferAttribute(col, 3)); q.setAttribute('aMat', all((_, i) => [16, 0.7, 0][i % 3])); q.setAttribute('aPivot', all(() => 0)); const id = new Uint32Array(p.count); for (let i = 0; i < p.count; i++) id[i] = i; q.setIndex(new THREE.BufferAttribute(id, 1)); return q;
}
