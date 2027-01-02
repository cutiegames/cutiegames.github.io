// The island as formulas: coastline, heights, roads, villages, plants and beach life. Everything else reads this.
import { TAU, clamp, lerp, smooth, rng, noise, fbm } from './util.js';

/** The ground is kept on a grid of NX by NZ cells that covers SX by SZ metres, with the middle of the island at 0, 0. */
export const CELL = 1.5625, NX = 2304, NZ = 1280, SX = NX * CELL, SZ = NZ * CELL, HX = SX / 2, HZ = SZ / 2, ROAD_HALF = 4.3;
const DEG = Math.PI / 180, A0 = 1472, B0 = 719; // half length and half width of the island
const bump = (a, c, w) => { let d = Math.abs(((a / DEG - c + 540) % 360) - 180); d /= w; return Math.exp(-d * d); };

export const VILLAGES = [
  { id: 'kalliste', name: 'Kallisti', sub: 'the white village on the cliff', style: 'santorini', at: 203 },
  { id: 'limonia', name: 'Limonia', sub: 'where everything smells of lemons', style: 'lemon', at: 252 },
  { id: 'varka', name: 'Varka', sub: 'the little painted harbour', style: 'harbour', at: 318 },
  { id: 'rodini', name: 'Rodini', sub: 'the village of roses', style: 'rose', at: 27 },
  { id: 'petra', name: 'Petra', sub: 'warm stone and old cypresses', style: 'stone', at: 90 },
  { id: 'levanda', name: 'Levanda', sub: 'windmills over the lavender', style: 'lavender', x: -480, z: 100, on: 'lavender', up: 1 },
  { id: 'elia', name: 'Elia', sub: 'olive trees by the quiet lake', style: 'olive', x: 480, z: -40, on: 'east' },
  { id: 'armira', name: 'Armira', sub: 'boathouses with their feet in the sea', style: 'boats', at: 150 },
  { id: 'karouza', name: 'Karouza', sub: 'the funfair by the sea', style: 'fair', at: 120 },
  { id: 'almyra', name: 'Almyra', sub: 'salt pans and pink flamingos', style: 'salt', at: 351 },
  { id: 'selini', name: 'Selini', sub: 'pastel mansions round a deep cove', style: 'mansion', at: 285 },
  { id: 'pyrgos', name: 'Pyrgos', sub: 'stone towers against the wind', style: 'towers', at: 58 },
  { id: 'kerames', name: 'Kerames', sub: 'the village of the potters', style: 'clay', at: 228 },
  { id: 'platanos', name: 'Platanos', sub: 'slate roofs under the great plane tree', style: 'slate', x: -310, z: -300, on: 'north', up: -1 },
  { id: 'aeria', name: 'Aeria', sub: 'monasteries in the sky', style: 'monks', x: -960, z: -70, on: 'west', up: -1 },
  { id: 'xysta', name: 'Xysta', sub: 'houses dressed in patterns', style: 'pattern', x: 90, z: 340, on: 'south', up: 1 },
  { id: 'asteri', name: 'Asteri', sub: 'where they count the stars', style: 'stars', x: 1010, z: -40, on: 'stars', up: -1 },
];
const LAKE = { x: 590, z: -112, r: 46, level: 0 };
const PEAK = { x: 30, z: -330, h: 150, r: 235 };
/** hills: x, z, how high, how wide */
const HILLS = [[1060, 210, 52, 170], [-1130, -150, 46, 170], [230, 190, 34, 130], [-900, 290, 40, 170], [-600, -330, 58, 190], [820, -260, 62, 180], [-250, 470, 30, 130], [620, 330, 44, 150], [-760, -120, 26, 120], [330, -420, 40, 150], [1010, -150, 54, 150]];
/** places where the land is calmer, so that a village can stand there: x, z, reach, height, slope along x and z */
const CALM = [[-480, 110, 190, 46, 0, 0.05], [480, -40, 165, 27, -0.02, 0.10], [-310, -300, 165, 62, 0.02, -0.13], [-960, -80, 175, 48, 0, -0.10], [90, 350, 165, 40, 0, 0.10], [1010, -50, 170, 62, 0, -0.14]];
/** The island bends like a slice of melon: its long axis follows this line. */
export const spine = (x) => 182 * (x / 1386) * (x / 1386) - 20;

// Round the island: position t (0..360, evenly spread along the ellipse) against compass angle
const angOf = (t) => Math.atan2(B0 * Math.sin(t), A0 * Math.cos(t)), tOf = (a) => Math.atan2(A0 * Math.sin(a), B0 * Math.cos(a));
const RES = 8192, shape = new Float32Array(RES), slope = new Float32Array(RES), broad = new Float32Array(RES), beachT = new Float32Array(RES), cliffT = new Float32Array(RES), roadD = new Float32Array(RES);
for (let i = 0; i < RES; i++) {
  const th = (i / RES) * TAU; let a = tOf(th); if (a < 0) a += TAU;
  const E = (A0 * B0) / Math.hypot(B0 * Math.cos(th), A0 * Math.sin(th)), B = (c, w) => bump(a, c, w);
  // headlands and bays
  shape[i] = E + 34 * Math.sin(3 * a + 2.1) + 24 * Math.sin(5 * a + 0.3) + 15 * Math.sin(11 * a + 1) + 9 * Math.sin(23 * a + 4)
    - 165 * B(149, 13) - 150 * B(318, 9) - 66 * B(91, 7) - 64 * B(252, 7) - 124 * B(352, 9) - 52 * B(120, 6) - 84 * B(285, 5.5) - 34 * B(40, 4) - 36 * B(74, 4) - 36 * B(238, 4) - 30 * B(302, 3.5)
    + 84 * B(203, 9) + 78 * B(58, 7) + 64 * B(272, 6) + 62 * B(297, 5) + 60 * B(106, 5) + 66 * B(133, 5) + 66 * B(176, 8) + 52 * B(228, 7) + 40 * B(335, 6) + 44 * B(12, 7);
  beachT[i] = clamp(1.25 * (B(149, 14) + B(252, 9) + B(318, 9) + B(91, 8) + B(352, 9) + B(120, 7) + 0.8 * B(285, 3.2) + B(40, 3.4) + B(74, 3.2) + B(238, 3) + B(304, 3) + 0.9 * B(188, 3.5)) - 0.12, 0, 1);
  cliffT[i] = 20 + 27 * B(203, 14) + 30 * B(271, 7) + 34 * B(297, 7) + 36 * B(58, 12) + 24 * B(106, 6) + 26 * B(133, 6) + 17 * B(175, 8) + 20 * B(226, 9) + 10 * B(26, 9) + 14 * B(335, 7) + 12 * B(8, 7);
  roadD[i] = 29 + 20 * smooth(0.3, 0.9, beachT[i]) + 30 * B(203, 5) + 16 * B(27, 5) + 14 * B(58, 5) + 12 * B(228, 5) + 10 * B(149, 12) + 34 * B(215, 4) + 46 * B(264, 4) + 40 * B(70, 4) + 52 * B(105, 5) + 46 * B(134, 5) + 60 * B(170, 6) + 40 * B(335, 5) + 44 * B(12, 5) + 40 * B(300, 4);
}
{ let t = shape; for (const w of [90, 90, 90]) { const o = new Float32Array(RES); let run = 0; for (let k = -w; k <= w; k++) run += t[(k + RES) % RES]; for (let i = 0; i < RES; i++) { o[i] = run / (2 * w + 1); run += t[(i + w + 1) % RES] - t[(i - w + RES) % RES]; } t = o; } broad.set(t); } // the same outline without its small bays: what the middle of the island goes by
for (let i = 0; i < RES; i++) slope[i] = (shape[(i + 1) % RES] - shape[(i + RES - 1) % RES]) / ((2 / RES) * TAU);
function polar(x, z) { let a = Math.atan2(z - spine(x), x); if (a < 0) a += TAU; return ((a / TAU) * RES) % RES; }
const radius = (x, z) => Math.hypot(x, z - spine(x)), ring = (a, r) => { const x = Math.cos(a) * r; return [x, Math.sin(a) * r + spine(x)]; };
const pick = (t, f) => { const i = f | 0, k = f - i; return t[i % RES] * (1 - k) + t[(i + 1) % RES] * k; };

/** Metres inland from the waterline (negative at sea). */
let around = 0; // and the place along the shore that belongs to it
export function coast(x, z) {
  const f = (around = polar(x, z)), r = radius(x, z), R = pick(shape, f), s = pick(slope, f) / R;
  const near = smooth(220, 60, Math.abs(R - r)), e = (R - r) / Math.sqrt(1 + s * s), deep = smooth(50, 300, e);
  return (deep > 0 ? lerp(e, pick(broad, f) - r, deep) : e) + (near > 0 ? near * (fbm(x / 95 + 3, z / 95, 3) * 24 + (1 - pick(beachT, f)) * fbm(x / 21, z / 21 + 8, 2) * 9) : 0);
}
export const beachiness = (x, z) => pick(beachT, polar(x, z));
/** A point on the shore at compass angle a, `want` metres inland. */
export function shoreAt(a, want = 0) { const f = (((a % TAU) + TAU) % TAU) / TAU * RES; let r = pick(shape, f) + 90, p = ring(a, r); while (r > 120 && coast(p[0], p[1]) < want) { r -= 1.5; p = ring(a, r); } return p; }
/** The shore at position t (degrees along the ellipse). */
export const shoreT = (t, want = 0) => shoreAt(angOf(t * DEG), want);

let inland = 0; // what coast() said for the last height that was asked
function wildHeight(x, z) {
  const d = (inland = coast(x, z)), f = around, b = pick(beachT, f), hc = pick(cliffT, f);
  const beach = d < 0 ? Math.max(d < -32 ? -1.92 + (d + 32) * 0.12 : d * 0.06, -14) : d < 34 ? d * 0.068 : 2.3 + (Math.min(d, 110) - 34) * 0.05 + smooth(34, 70, d) * 2.2;
  // tall cliffs fall in two steps with a ledge between
  const dc = d < -3 || d > 25 ? d : d + fbm(x / 9, z / 9, 2) * 3 + fbm(x / 34 + 4, z / 34, 2) * 5, tall = smooth(26, 40, hc), step = lerp(smooth(-3, 6.5, dc), 0.56 * smooth(-3, 5, dc) + 0.44 * smooth(8.5, 15, dc), tall);
  const cliff = d < -3 ? Math.max(-1.5 + (d + 3) * 0.28, -14) : lerp(-1.5, hc, step * 0.94 + 0.06 * smooth(8, 40, d));
  let h = lerp(cliff, beach, smooth(0.35, 0.75, b));
  h = lerp(h, 24, smooth(80, 340, d));
  if (d > 20) {
    const ramp = smooth(30, 210, d);
    h += ramp * (17 + 34 * fbm(x / 230 + 5.2, z / 230 - 1.7, 4) + 7 * fbm(x / 60, z / 60, 3)) + smooth(120, 420, d) * 34 * fbm(x / 520 + 1.3, z / 520 + 7.7, 2);
    const p = Math.hypot(x - PEAK.x, z - PEAK.z) / PEAK.r;
    if (p < 2.4) h += PEAK.h * Math.exp(-p * p * 2.1) * (1 + 0.16 * fbm(x / 45 + 9, z / 45, 3));
    for (const [a, c, up, r] of HILLS) { const k = Math.hypot(x - a, z - c) / r; if (k < 2.2) h += ramp * up * Math.exp(-k * k) * (1 + 0.2 * fbm(x / 40, z / 40 + 5, 2)); }
    for (const [a, c, r, y, sx, sz] of CALM) { const k = Math.hypot(x - a, z - c) / r; if (k < 1.9) h = lerp(h, y + (x - a) * sx + (z - c) * sz + 5 * fbm(x / 70, z / 70, 2), Math.exp(-k * k * k * 1.4)); }
    const l = Math.hypot(x - LAKE.x, z - LAKE.z) / 130; if (l < 2) h = lerp(h, 15, Math.exp(-l * l * l * 1.3));
  }
  return h;
}

const smoothPath = (pts, closed, passes) => {
  for (let k = 0; k < passes; k++) {
    const n = pts.length, src = pts.map((p) => p.slice());
    for (let i = 0; i < n; i++) { if (!closed && (i === 0 || i === n - 1)) continue;
      const a = src[(i + n - 1) % n], b = src[(i + 1) % n]; for (let c = 0; c < pts[i].length; c++) pts[i][c] = src[i][c] * 0.5 + (a[c] + b[c]) * 0.25; }
  }
  return pts;
};
function resample(pts, closed, step) {
  const src = closed ? [...pts, pts[0]] : pts, len = [0];
  for (let i = 1; i < src.length; i++) len.push(len[i - 1] + Math.hypot(src[i][0] - src[i - 1][0], src[i][1] - src[i - 1][1]));
  const total = len[len.length - 1], n = Math.max(2, Math.round(total / step)), out = [];
  for (let i = 0, k = 0; i < (closed ? n : n + 1); i++) { const s = (i / n) * total; while (k < len.length - 2 && len[k + 1] < s) k++;
    const t = (s - len[k]) / Math.max(len[k + 1] - len[k], 1e-6); out.push([lerp(src[k][0], src[k + 1][0], t), lerp(src[k][1], src[k + 1][1], t)]); }
  return out;
}
function catmull(cp) {
  const out = [], g = (i) => cp[clamp(i, 0, cp.length - 1)];
  for (let i = 0; i < cp.length - 1; i++) for (let k = 0; k < 24; k++) { const t = k / 24, [a, b, c, d] = [g(i - 1), g(i), g(i + 1), g(i + 2)];
    out.push([0, 1].map((j) => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t * t * t))); }
  out.push(cp[cp.length - 1].slice()); return out;
}

/** Stacks, the arch and the chapel rock that stand in the sea before the cliffs. */
function planIslets() {
  const r = rng(12), cliffy = [], out = { stacks: [] }; for (let k = 0; k < 120; k++) { const a = (k / 120) * TAU, p = shoreAt(a, -38); if (beachiness(...p) < 0.12) cliffy.push(a); }
  const [ax, az] = shoreAt(cliffy[(cliffy.length * 0.32) | 0], -48); out.arch = { a: cliffy[(cliffy.length * 0.32) | 0], x: ax, z: az };
  let b = cliffy[0]; const off = (q) => Math.abs(((q - 1.12 * Math.PI + 3 * Math.PI) % TAU) - Math.PI); for (const q of cliffy) if (off(q) < off(b)) b = q; const [cx, cz] = shoreAt(b, -130); out.chapel = { a: b, x: cx, z: cz };
  cliffy.forEach((a, k) => { if (k % 3) return; const [x, z] = shoreAt(a, -20 - r() * 22), n = 1 + ((r() * 3) | 0), parts = []; if (Math.hypot(x - ax, z - az) < 42) return; for (let q = 0; q < n; q++) { const w = 3.2 + r() * 4.2; parts.push([(r() - 0.5) * 16, (r() - 0.5) * 16, w, 7 + r() * 15 * (q ? 0.6 : 1), w * (0.8 + r() * 0.4), r() * 6, k * 5 + q]); } out.stacks.push({ x, z, parts }); });
  out.feet = [...out.stacks.flatMap((s) => s.parts.map((p) => [s.x + p[0], s.z + p[1], p[2] * 0.95])), [cx, cz, 19], ...[-1, 1].map((e) => [ax - Math.cos(Math.PI / 2 - out.arch.a) * 0 + Math.cos(-out.arch.a) * 13.5 * e, az - Math.sin(-out.arch.a) * 13.5 * e, 6])];
  return out;
}

/** The untouched land for some rows of the grid: heights, and metres inland. Each row stands by itself, so several workers can share them (see crew.js). */
export function rawRows(from, to) {
  const h = new Float32Array((to - from) * NX), d = new Float32Array((to - from) * NX).fill(-99); let o = 0;
  for (let j = from; j < to; j++) for (let i = 0; i < NX; i++, o++) { const x = (i + 0.5) * CELL - HX, z = (j + 0.5) * CELL - HZ; if (radius(x, z) > pick(shape, polar(x, z)) + 130) h[o] = -14; else { h[o] = wildHeight(x, z); d[o] = inland; } }
  return [h, d];
}

export function buildWorld(raw = rawRows(0, NZ)) {
  const R = rng(77);
  const ALL = NX * NZ, [heights, inshore] = raw, roadDist = new Float32Array(ALL).fill(99), laneDist = new Float32Array(ALL).fill(99), ao = new Float32Array(ALL), pave = new Float32Array(ALL), lush = new Float32Array(ALL), field = new Uint8Array(ALL);
  const X = (i) => (i + 0.5) * CELL - HX, Z = (j) => (j + 0.5) * CELL - HZ, col = (x) => clamp(((x + HX) / CELL) | 0, 0, NX - 1), row = (z) => clamp(((z + HZ) / CELL) | 0, 0, NZ - 1);
  const sample = (a, x, z) => {
    const u = clamp((x + HX) / CELL - 0.5, 0, NX - 1.001), v = clamp((z + HZ) / CELL - 0.5, 0, NZ - 1.001), i = u | 0, j = v | 0, f = u - i, g = v - j, o = j * NX + i;
    return (a[o] * (1 - f) + a[o + 1] * f) * (1 - g) + (a[o + NX] * (1 - f) + a[o + NX + 1] * f) * g;
  };
  const isle = { on: false, here: false, x: 0, z: 0, y: 0, r: 0, r2: 0, solids: [] }, heightAt = (x, z) => (isle.on && (x - isle.x) * (x - isle.x) + (z - isle.z) * (z - isle.z) < isle.r2 ? isle.y : sample(heights, x, z)); /* whoever is up in the floating garden has its meadow under the feet, not the sea */

  // the sea bed comes up around rocks that stand in the water
  const islets = planIslets(); for (const [x, z, rad] of islets.feet) { const c = Math.ceil((rad + 26) / CELL), i0 = Math.round((x + HX) / CELL - 0.5), j0 = Math.round((z + HZ) / CELL - 0.5); for (let j = j0 - c; j <= j0 + c; j++) for (let i = i0 - c; i <= i0 + c; i++) { if (i < 0 || j < 0 || i >= NX || j >= NZ) continue; const d = Math.hypot(X(i) - x, Z(j) - z) - rad, o = j * NX + i; heights[o] = Math.max(heights[o], d < 0 ? 0.3 : Math.max(-14, 0.3 - d * 0.36 - Math.max(0, d - 7) * 0.4)); } }

  // ---- roads ----
  // One ring along the coast, a spine through the middle with a roundabout, and links between them. A side road always
  // meets the road it joins square on; `ends` remembers what it joins so that surfaces, signs and drivers agree.
  const roads = [];
  const loop = [];
  for (let k = 0; k < 1600; k++) { const a = (k / 1600) * TAU; loop.push(shoreAt(a, pick(roadD, (k / 1600) * RES))); }
  const segY = (r, x, z, i0, span = 14) => { let bd = 1e9, y = 0; for (let k = -span; k <= span; k++) { let a = i0 + k, b = a + 1; if (r.closed) { a = (a + r.n * 2) % r.n; b = (b + r.n * 2) % r.n; } else if (a < 0 || b > r.n - 1) continue; const dx = r.x[b] - r.x[a], dz = r.z[b] - r.z[a], t = clamp(((x - r.x[a]) * dx + (z - r.z[a]) * dz) / (dx * dx + dz * dz), 0, 1), d = (r.x[a] + dx * t - x) ** 2 + (r.z[a] + dz * t - z) ** 2; if (d < bd) { bd = d; y = lerp(r.y[a], r.y[b], t); } } return [y, Math.sqrt(bd)]; };
  const nearestOn = (road, x, z) => { let best = 0, bd = 1e9; for (let i = 0; i < road.n; i++) { const d = (road.x[i] - x) ** 2 + (road.z[i] - z) ** 2; if (d < bd) { bd = d; best = i; } } return best; };
  /** Opens up every bend that is tighter than `r` metres. */
  const ease = (p, r) => { if (!r) return p; for (let t = 0; t < 60; t++) { let bad = 0; const tight = p.map((q, i) => { if (i < 3 || i > p.length - 4) return 0; const a = p[i - 3], b = p[i + 3], d1x = q[0] - a[0], d1z = q[1] - a[1], d2x = b[0] - q[0], d2z = b[1] - q[1], turn = Math.abs(Math.atan2(d1x * d2z - d1z * d2x, d1x * d2x + d1z * d2z)); return turn > 6 / r ? 1 : 0; }); for (let i = 0; i < p.length; i++) if (tight[i]) { bad++; for (let k = -14; k <= 14; k++) if (i + k > 2 && i + k < p.length - 3) tight[i + k] ||= 2; } if (!bad) break; for (let u = 0; u < 12; u++) { const src = p.map((q) => q.slice()); for (let i = 3; i < p.length - 3; i++) if (tight[i]) for (const c of [0, 1]) p[i][c] = src[i][c] * 0.5 + (src[i - 1][c] + src[i + 1][c]) * 0.25; } } return resample(p, false, 2); };
  const addRoad = (pts, closed, name, { from, to, flat, climb, ref, rise } = {}) => {
    const p = ease(smoothPath(resample(pts, closed, 2), closed, name === 'coast' ? 90 : closed ? 0 : 30), closed || ref ? 0 : 19), n = p.length, h = p.map(([x, z]) => [flat ?? Math.max(heightAt(x, z), 2.4)]);
    if (ref) for (let i = 0; i < n; i++) { const [y] = segY(ref, p[i][0], p[i][1], nearestOn(ref, ...p[i])); h[i][0] = clamp(h[i][0], y - rise, y + rise); }
    smoothPath(h, closed, closed ? 1500 : ref ? 60 : 500);
    let y = h.map((v) => Math.max(v[0], 2.2)); const pin = (i0, want) => { const d = want - y[i0]; for (let k = 0; k < n; k++) y[k] += d * smooth(ref ? 30 : 150, 5, Math.abs(k - i0)); };
    if (climb) y = y.map((_, i) => lerp(from.y, climb, i / (n - 1))); else if (ref && n < 24) y = y.map((_, i) => lerp(from.y, to.y, smooth(0, 1, i / (n - 1)) * 0.4 + 0.6 * clamp((i / (n - 1) - 0.08) / 0.84, 0, 1))); else { if (from) pin(0, from.y); if (to) pin(n - 1, to.y); }
    if (!ref && !flat && !climb) { /* no road is steeper than this: where the hill is, it is cut lower there and banked up here */ const G = Math.max((name === 'lookout' ? 0.15 : 0.13) * 2, from && to ? (Math.abs(from.y - to.y) / (n - 1)) * 1.03 : 0), hi = y.slice(), lo = y.slice(); for (let t = 0; t < 2; t++) { for (let i = closed && t ? 0 : 1; i < n; i++) { const a = (i + n - 1) % n; hi[i] = Math.min(hi[i], hi[a] + G); lo[i] = Math.max(lo[i], lo[a] - G); } for (let i = closed && t ? n - 1 : n - 2; i >= 0; i--) { const b = (i + 1) % n; hi[i] = Math.min(hi[i], hi[b] + G); lo[i] = Math.max(lo[i], lo[b] - G); } } for (let i = 0; i < n; i++) { let v = (hi[i] + lo[i]) / 2; if (from) v = clamp(v, from.y - G * i, from.y + G * i); if (to) v = clamp(v, to.y - G * (n - 1 - i), to.y + G * (n - 1 - i)); y[i] = Math.max(v, 2.2); } }
    const road = { name, closed, n, x: Float32Array.from(p, (q) => q[0]), z: Float32Array.from(p, (q) => q[1]), y: Float32Array.from(y), index: roads.length, ends: [from, to] };
    road.tan = (i) => { const a = closed ? (i + n - 1) % n : Math.max(i - 1, 0), b = closed ? (i + 1) % n : Math.min(i + 1, n - 1), dx = road.x[b] - road.x[a], dz = road.z[b] - road.z[a], l = Math.hypot(dx, dz) || 1; return [dx / l, dz / l]; };
    // the last metres take the slope of the road they run into
    for (const [e, at, st] of [[from, 0, 1], [to, n - 1, -1]]) if (e) for (let k = 0; k < (ref ? 3 : 12); k++) { const i = at + k * st, [py] = segY(e.road, road.x[i], road.z[i], e.i); road.y[i] = lerp(road.y[i], py, ref ? smooth(3, 1, k) : smooth(11, 4, k)); }
    if (!closed && !climb && !(ref && n < 24)) for (let q = 0; q < (ref ? 60 : 500); q++) { let a = road.y[5]; for (let i = 6; i < n - 6; i++) { const v = a * 0.25 + road.y[i] * 0.5 + road.y[i + 1] * 0.25; a = road.y[i]; road.y[i] = v; } }
    roads.push(road); return road;
  };
  const coastRoad = addRoad(loop, true, 'coast');
  const onCoast = (t) => nearestOn(coastRoad, ...shoreAt(angOf(t * DEG), 40));
  /** Where a road may start: point, height and the first metres straight out toward (x, z). */
  const mouth = (road, i, x, z) => { const [tx, tz] = road.tan(i), px = road.x[i], pz = road.z[i], s = (x - px) * -tz + (z - pz) * tx > 0 ? 1 : -1; return { road, i, x: px, z: pz, y: road.y[i], lead: [0, 14, 32].map((d) => [px - tz * d * s, pz + tx * d * s]) }; };
  /** The way a road would be laid over the hills: round steep slopes, clear of the shore, the lake and the other roads. */
  const COARSE = 12, GX = Math.floor(SX / COARSE), GZ = Math.floor(SZ / COARSE), gh = new Float32Array(GX * GZ), gd = new Float32Array(GX * GZ), busy = new Float32Array(GX * GZ); for (let j = 0; j < GZ; j++) for (let i = 0; i < GX; i++) { const x = (i + 0.5) * COARSE - HX, z = (j + 0.5) * COARSE - HZ; gh[j * GX + i] = (heightAt(x, z) * 2 + heightAt(x + 7, z) + heightAt(x - 7, z) + heightAt(x, z + 7) + heightAt(x, z - 7)) / 6; gd[j * GX + i] = inshore[row(z) * NX + col(x)]; }
  const tread = (r) => { for (let i = 0; i < r.n; i += 3) { const ci = Math.floor((r.x[i] + HX) / COARSE), cj = Math.floor((r.z[i] + HZ) / COARSE); for (let b = -4; b <= 4; b++) for (let a = -4; a <= 4; a++) { const q = ci + a, w = cj + b; if (q < 0 || w < 0 || q >= GX || w >= GZ) continue; const d = Math.hypot((q + 0.5) * COARSE - HX - r.x[i], (w + 0.5) * COARSE - HZ - r.z[i]); busy[w * GX + q] = Math.max(busy[w * GX + q], d < 15 ? 40 : 6 * smooth(50, 15, d)); } } };
  const STEPS = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1], [2, 1], [1, 2], [-1, 2], [-2, 1], [-2, -1], [-1, -2], [1, -2], [2, -1]];
  const survey = (a, b, easy = 0.10) => {
    const at = (p) => clamp(Math.floor((p[1] + HZ) / COARSE), 2, GZ - 3) * GX + clamp(Math.floor((p[0] + HX) / COARSE), 2, GX - 3), s = at(a), t = at(b), cost = new Float32Array(GX * GZ).fill(1e9), from = new Int32Array(GX * GZ).fill(-1), heap = [], ti = t % GX, tj = (t / GX) | 0;
    const push = (d, k) => { let i = heap.push([d, k]) - 1; while (i) { const p = (i - 1) >> 1; if (heap[p][0] <= d) break; heap[i] = heap[p]; i = p; } heap[i] = [d, k]; }, pop = () => { const top = heap[0], l = heap.pop(); if (heap.length) { let i = 0; for (;;) { let c = 2 * i + 1; if (c >= heap.length) break; if (c + 1 < heap.length && heap[c + 1][0] < heap[c][0]) c++; if (heap[c][0] >= l[0]) break; heap[i] = heap[c]; i = c; } heap[i] = l; } return top; };
    cost[s] = 0; push(0, s); const near = (k, p) => Math.hypot(((k % GX) + 0.5) * COARSE - HX - p[0], (((k / GX) | 0) + 0.5) * COARSE - HZ - p[1]);
    while (heap.length) { const [f, k] = pop(); if (k === t) break; const i = k % GX, j = (k / GX) | 0, c0 = cost[k]; if (f > c0 + Math.hypot(i - ti, j - tj) * COARSE + 1e-3) continue;
      for (const [u, v] of STEPS) { const q = i + u, w = j + v; if (q < 1 || w < 1 || q >= GX - 1 || w >= GZ - 1) continue; const o = w * GX + q, l = Math.hypot(u, v) * COARSE, g = Math.abs(gh[o] - gh[k]) / l, x = (q + 0.5) * COARSE - HX, z = (w + 0.5) * COARSE - HZ, lake = Math.hypot(x - LAKE.x, z - LAKE.z), ends = Math.min(near(o, a), near(o, b));
        const c = c0 + l * (1 + (g / easy) ** 2 + 8 * smooth(40, 22, gd[o]) + (ends > 42 ? busy[o] : 0) + (lake < LAKE.r + 24 ? 40 : 0) + 0.5 * (1 + noise(x / 90, z / 90 + 3))); if (c < cost[o]) { cost[o] = c; from[o] = k; push(c + Math.hypot(q - ti, w - tj) * COARSE, o); } } }
    const out = []; for (let k = t; k >= 0; k = from[k]) out.push([((k % GX) + 0.5) * COARSE - HX, (((k / GX) | 0) + 0.5) * COARSE - HZ]); out.reverse(); out[0] = a.slice(0, 2); out[out.length - 1] = b.slice(0, 2); return out;
  };
  const link = (a, mid, b, name, o = {}) => addRoad(catmull([...a.lead, ...mid, ...(b ? b.lead.slice().reverse() : [])]), false, name, { from: a, to: b, ...o });
  /** A country road from a to b by way of the places in `mid`. */
  const route = (a, mid, b, name) => { const stops = [a.lead[2], ...mid, b.lead[2]], way = []; for (let k = 1; k < stops.length; k++) { const s = survey(stops[k - 1], stops[k], name === 'lookout' ? 0.055 : 0.10); way.push(...(k > 1 ? s.slice(1) : s)); } const soft = smoothPath(resample(way, false, 9), false, 14), r = addRoad(catmull([a.lead[0], a.lead[1], ...soft.filter((q, i) => i % 2 === 0 && Math.hypot(q[0] - a.lead[2][0], q[1] - a.lead[2][1]) > 26 && Math.hypot(q[0] - b.lead[2][0], q[1] - b.lead[2][1]) > 26), b.lead[1], b.lead[0]]), false, name, { from: a, to: b.road ? b : undefined }); tread(r); return r; };
  const RING = 17, round = (x, z) => { const y = [0, 1, 2, 3, 4, 5, 6, 7].reduce((s, k) => s + heightAt(x + Math.cos(k * 0.785) * 30, z + Math.sin(k * 0.785) * 30) / 8, 0), c = addRoad(Array.from({ length: 60 }, (_, k) => [x + Math.cos((k / 60) * TAU) * RING, z + Math.sin((k / 60) * TAU) * RING]), true, 'roundabout', { flat: y }); c.oneWay = -1; c.mid = [x, z]; tread(c); return c; };
  tread(coastRoad); const middle = round(36, 46), westRing = round(-735, 40), eastRing = round(765, 40), MID = middle.mid, midY = middle.y[0];
  const off = (c, x, z) => { const [X0, Z0] = c.mid, a = Math.atan2(z - Z0, x - X0); return mouth(c, nearestOn(c, X0 + Math.cos(a) * RING, Z0 + Math.sin(a) * RING), x, z); };
  const shore = (t) => { const i = onCoast(t); return mouth(coastRoad, i, 0, spine(0)); }, by = (r, x, z, tx, tz) => mouth(r, nearestOn(r, x, z), tx, tz), flank = (v, d = 80) => { const c = CALM.find((q) => Math.hypot(q[0] - v.x, q[1] - v.z) < 60), a = Math.atan2(c[5], c[4]) + Math.PI / 2, s = Math.cos(a) < 0 ? -1 : 1; return [[v.x - Math.cos(a) * d * s, v.z - Math.sin(a) * d * s], [v.x, v.z], [v.x + Math.cos(a) * d * s, v.z + Math.sin(a) * d * s]]; }; // through an inland village the road runs level, along the slope
  const V = Object.fromEntries(VILLAGES.map((v) => [v.id, v]));
  const west = route(shore(194), flank(V.aeria), off(westRing, -800, 10), 'west');
  const lavender = route(off(westRing, -660, 60), flank(V.levanda), off(middle, -60, 60), 'lavender');
  const east = route(off(middle, 130, 26), flank(V.elia), off(eastRing, 690, 20), 'east');
  const stars = route(off(eastRing, 850, 20), flank(V.asteri), shore(7), 'stars');
  const north = route(shore(262), [[-425, -350], ...flank(V.platanos)], off(middle, 0, -40), 'north');
  const south = route(off(middle, 30, 130), flank(V.xysta).slice(0, 3), shore(101), 'south');
  const ridge = route(by(north, -60, -130, 60, -160), [[240, -215]], shore(303), 'ridge');
  const lake = route(by(ridge, 560, -300, 560, -220), [[470, -180]], by(east, 395, -30, 395, -90), 'lake');
  const forest = route(off(westRing, -740, -40), [[-600, -215]], by(north, -420, -325, -480, -310), 'forest');
  const meadow = route(by(lavender, -575, 90, -580, 150), [[-560, 300]], shore(137), 'meadow');
  const valley = route(by(south, 30, 220, -40, 240), [[-230, 330]], by(meadow, -555, 320, -500, 320), 'valley');
  const poppy = route(by(south, 170, 420, 240, 400), [[420, 330], [640, 250]], off(eastRing, 750, 120), 'poppy');
  const cape = route(shore(47), [], by(poppy, 560, 290, 590, 340), 'cape');
  const shepherd = route(shore(174), [[-1090, 170]], off(westRing, -770, 110), 'shepherd');
  const marble = route(shore(236), [], by(forest, -640, -170, -680, -210), 'marble');
  const kestrel = route(shore(336), [], by(stars, 920, -20, 900, -90), 'kestrel');
  const thyme = route(shore(78), [], by(poppy, 330, 370, 330, 430), 'thyme');
  const plane = route(by(forest, -560, -240, -560, -300), [], shore(246), 'plane');
  const goat = route(by(west, -1090, -80, -1090, -140), [], shore(219), 'goat');
  const heather = route(by(ridge, 660, -350, 720, -330), [[880, -250]], by(kestrel, 1060, -200, 1000, -200), 'heather');
  const pine = route(by(meadow, -570, 230, -640, 230), [[-800, 250]], by(shepherd, -1060, 170, -1040, 230), 'pine');
  const amber = route(by(poppy, 700, 210, 760, 250), [[900, 260]], shore(17), 'amber');
  // a road that winds up to the lookout
  const m0 = by(ridge, PEAK.x + 110, PEAK.z + 130, PEAK.x, PEAK.z), up = route(m0, [], { lead: [[PEAK.x, PEAK.z], [PEAK.x + 9, PEAK.z + 9], [PEAK.x + 20, PEAK.z + 20]] }, 'lookout');
  // junctions, and how far every sample is from the nearest one
  const junctions = []; for (const r of roads) for (const [q, e] of r.ends.entries()) if (e) junctions.push({ x: e.x, z: e.z, main: e.road, i: e.i, side: r, end: q });
  for (const r of roads) { r.fade = new Float32Array(r.n).fill(1); r.stop = new Float32Array(r.n).fill(99); r.main = new Float32Array(r.n).fill(99); for (const j of junctions) { if (j.side === r) for (let k = 0; k < 30; k++) { const i = j.end ? r.n - 1 - k : k, d = Math.hypot(r.x[i] - j.x, r.z[i] - j.z); r.stop[i] = Math.min(r.stop[i], d); r.fade[i] = Math.min(r.fade[i], smooth(9.4, 9.8, d)); } if (j.main === r) for (let i = 0; i < r.n; i++) r.main[i] = Math.min(r.main[i], Math.hypot(r.x[i] - j.x, r.z[i] - j.z)); } }

  // ---- villages ----
  const plazas = [];
  for (const v of VILLAGES) {
    const road = v.at !== undefined ? coastRoad : roads.find((r) => r.name === v.on);
    v.i = v.at !== undefined ? onCoast(v.at) : nearestOn(road, v.x, v.z);
    v.road = road; v.x = road.x[v.i]; v.z = road.z[v.i]; v.y = road.y[v.i];
    const [tx, tz] = road.tan(v.i); let nx = -tz, nz = tx;
    if (v.at !== undefined) { if (nx * v.x + nz * (v.z - spine(v.x)) > 0) { nx = -nx; nz = -nz; } } else if (v.id === 'elia') { if (nx * (LAKE.x - v.x) + nz * (LAKE.z - v.z) < 0) { nx = -nx; nz = -nz; } } else if (nz * v.up < 0) { nx = -nx; nz = -nz; }
    v.nx = nx; v.nz = nz; v.tx = tx; v.tz = tz; v.radius = 112;
    v.plaza = { x: v.x + nx * 20, z: v.z + nz * 20, r: 14, y: v.y + 0.15 };
    plazas.push(v.plaza);
  }
  const lookout = { x: PEAK.x, z: PEAK.z, r: 15, y: up.y[up.n - 1] + 0.1 }; plazas.push(lookout);
  const mid = { x: MID[0], z: MID[1], r: 11, y: midY }, rings = [middle, westRing, eastRing].map((c) => ({ x: c.mid[0], z: c.mid[1], r: 11, y: c.y[0] })); plazas.push(...rings);

  // every metre of road, findable by place
  const book = new Map(), PAGE = 24, leaf = (i, j) => (i + 512) * 2048 + j + 512, enter = (r) => { for (let i = 0; i < r.n; i++) { const k = leaf(Math.floor(r.x[i] / PAGE), Math.floor(r.z[i] / PAGE)); (book.get(k) || book.set(k, []).get(k)).push([r, i]); } }; for (const r of roads) enter(r);
  const roadsNear = (x, z, d, fn) => { const a = Math.floor((x - d) / PAGE), b = Math.floor((x + d) / PAGE), c = Math.floor((z - d) / PAGE), e = Math.floor((z + d) / PAGE); for (let i = a; i <= b; i++) for (let j = c; j <= e; j++) for (const q of book.get(leaf(i, j)) || []) if (Math.hypot(q[0].x[q[1]] - x, q[0].z[q[1]] - z) <= d && fn(q[0], q[1])) return true; return false; };

  // ---- village lanes: narrow, paved, climbing round the back of the houses and joining up again ----
  const LANE = 2.15; for (const r of roads) r.half = ROAD_HALF;
  for (const v of VILLAGES) {
    v.lanes = []; for (const flip of v.at === undefined ? [1, -1] : [1]) { const r = v.road, sg = flip * (-v.tz * v.nx + v.tx * v.nz) > 0 ? 1 : -1; // side of the road that `n` is on
    const at = (st, i0, s, b) => { let i = i0 + Math.round(s / 2); if (st.closed) i = (i + st.n) % st.n; else i = clamp(i, 2, st.n - 3); const [tx, tz] = st.tan(i); return { i, x: st.x[i] - tz * b * sg, z: st.z[i] + tx * b * sg }; };
    const spot = (s, b) => at(r, v.i, s, b), good = (p, sea) => coast(p.x, p.z) > (sea ? 13 : 16) && heightAt(p.x, p.z) > 2.2 && Math.hypot(p.x - LAKE.x, p.z - LAKE.z) > LAKE.r + 14 && !roadsNear(p.x, p.z, 15, (q) => q !== r && q.half > 3);
    const door = (st, i, to) => { const m = mouth(st, i, to.x, to.z); m.lead = [0, 5, 10].map((d) => { const [tx, tz] = st.tan(i), s = (to.x - m.x) * -tz + (to.z - m.z) * tx > 0 ? 1 : -1; return [m.x - tz * d * s, m.z + tx * d * s]; }); return m; };
    const lane = (a, mid, b, tag, ref = a.road, rise = 7.5) => { const q = link(a, mid.map((p) => [p.x, p.z]), b, `${v.name} lane`, { ref, rise }); q.lane = true; q.half = LANE; q.village = v; q.tag = tag; v.lanes.push(q); return q; };
    const wob = (s, k) => 3.4 * noise(s / 23 + v.i, k * 7.7), arc = (s0, s1, f, sea) => { const out = []; for (let s = s0; s <= s1; s += 9) { const p = spot(s, f(s)); if (!good(p, sea)) return null; out.push(p); } return out; };
    const near = (st, s, b) => { const p = spot(s, b); return nearestOn(st, p.x, p.z); };
    let L0 = null, L1 = null; const f0 = (s) => 31 + 10 * Math.exp(-((s / 21) ** 2)) + wob(s, 1), f1 = (s) => 60 + wob(s, 2) * 1.6, f2 = (s) => -23 + wob(s, 3);
    for (const [a, b] of [[-84, 84], [-66, 84], [-84, 66], [-60, 60], [-46, 46]]) { const mid = arc(a + 10, b - 10, f0); if (mid) { L0 = lane(door(r, spot(a, 0).i, mid[0]), mid, door(r, spot(b, 0).i, mid[mid.length - 1]), 'back'); L0.span = [a, b]; break; } }
    if (L0) { const [a, b] = L0.span; for (const [c, d] of [[a + 22, b - 26], [a + 36, b - 20], [a + 20, b - 50]]) { const mid = arc(c + 9, d - 9, f1); if (mid) { L1 = lane(door(L0, near(L0, c, f0(c)), mid[0]), mid, door(L0, near(L0, d, f0(d)), mid[mid.length - 1]), 'top'); break; } }
      for (const s of [a + 46, b - 40]) { const from = spot(s, 0), to = near(L0, s + 4, f0(s + 4)); lane(door(r, from.i, { x: L0.x[to], z: L0.z[to] }), [], door(L0, to, from), 'up'); }
      if (L1) for (const s of [-8, 16]) { const i = near(L0, s, f0(s)), j = near(L1, s + 5, f1(s + 5)); lane(door(L0, i, { x: L1.x[j], z: L1.z[j] }), [], door(L1, j, { x: L0.x[i], z: L0.z[i] }), 'up'); } }
    if (!v.lanes.some((l) => l.tag === 'sea')) for (const [a, b] of [[-70, 62], [-64, 34], [-30, 62]]) { const mid = arc(a + 9, b - 9, f2, true); if (mid) { const Q = lane(door(r, spot(a, 0).i, mid[0]), mid, door(r, spot(b, 0).i, mid[mid.length - 1]), 'sea'); const s = (a + b) / 2, i = near(Q, s, f2(s)); lane(door(r, spot(s, 0).i, { x: Q.x[i], z: Q.z[i] }), [], door(Q, i, spot(s, 0)), 'up'); break; } }
    if (v.lanes.length > 3) break; }
  }
  for (const r of roads) if (r.lane) { r.fade = new Float32Array(r.n).fill(1); r.stop = new Float32Array(r.n).fill(99); r.main = new Float32Array(r.n).fill(99); for (const [q, e] of r.ends.entries()) junctions.push({ x: e.x, z: e.z, main: e.road, i: e.i, side: r, end: q, lane: true }); }

  // ---- carve ----
  // The land keeps its own shape and leans towards the road: right beside the asphalt it lies level with it, further out it may stand ever
  // higher or lower. So a road through a hill gets green banks, one over a hollow a soft dam, and nowhere is there a step.
  const near = new Float32Array(ALL).fill(1e9), wSum = new Float32Array(ALL), hSum = new Float32Array(ALL), wMax = new Float32Array(ALL);
  const best = new Float32Array(ALL), bh = new Float32Array(ALL), smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };
  const sweep = (r, REACH, stride, fn) => {
    const cells = [], m = r.closed ? r.n : r.n - 1, lastSeg = r.n - 1; for (let i = 0; i < m; i += stride) { const k = r.closed ? (i + stride > r.n ? 0 : (i + stride) % r.n) : Math.min(i + stride, r.n - 1), ax = r.x[i], az = r.z[i], dx = r.x[k] - ax, dz = r.z[k] - az, L = dx * dx + dz * dz || 1e-6, len = Math.sqrt(L);
      const i0 = col(Math.min(ax, r.x[k]) - REACH), i1 = col(Math.max(ax, r.x[k]) + REACH), j0 = row(Math.min(az, r.z[k]) - REACH), j1 = row(Math.max(az, r.z[k]) + REACH), head = i === 0 && !r.closed, tail = !r.closed && k === lastSeg;
      for (let j = j0; j <= j1; j++) for (let q = i0, o = j * NX + i0; q <= i1; q++, o++) { const px = X(q) - ax, pz = Z(j) - az, t0 = (px * dx + pz * dz) / L, t = t0 < 0 ? 0 : t0 > 1 ? 1 : t0, over = (head && t0 < 0) || (tail && t0 > 1) ? Math.abs(t0 - t) * len * 3 : 0, ex = px - dx * t, ez = pz - dz * t, d = Math.sqrt(ex * ex + ez * ez) + over; if (d > REACH) continue; if (best[o] === 0) cells.push(o); if (best[o] === 0 || d + 0.001 < best[o]) { best[o] = d + 0.001; bh[o] = r.y[i] + (r.y[k] - r.y[i]) * t; } } }
    for (const o of cells) { fn(o, best[o], bh[o]); best[o] = 0; }
  };
  const BANK = 44, SHOULDER = ROAD_HALF + 1.7;
  for (const r of roads) if (!r.lane) sweep(r, SHOULDER + BANK, 2, (o, d, y) => { if (d < 27) roadDist[o] = roadDist[o] > 90 ? d : smin(roadDist[o], d, 14); near[o] = near[o] > 90 ? d : smin(near[o], d, 9); const k = 1 / (0.4 + Math.max(0, d - 2) ** 3 * 0.02); wSum[o] += k; hSum[o] += k * y; });
  for (let o = 0; o < ALL; o++) if (near[o] < 90) { const e = Math.max(near[o] - SHOULDER, 0), y = hSum[o] / wSum[o], x = heights[o] - y; if (e === 0) { heights[o] = y; continue; }
    const dev = e * 0.34 + e * e * 0.0115, f = dev * Math.tanh(x / dev), fade = smooth(BANK * 0.62, BANK, e), sea = x < 0 ? smooth(26, 11, inshore[o]) * smooth(0.5, 7, e) : 0; /* towards a cliff the land may fall as it likes */ heights[o] = lerp(y + f, heights[o], Math.max(fade, sea)); }
  for (const r of roads) if (r.lane) sweep(r, 14, 1, (o, d, y) => { laneDist[o] = laneDist[o] > 90 ? d : smin(laneDist[o], d, 5); const w = smooth(LANE + 8, LANE + 0.9, d); if (w <= 0) return; if (!wMax[o]) { const q = near[o] < 90 ? Math.pow(smooth(ROAD_HALF + 18, ROAD_HALF + 2, near[o]), 3) / (1 + near[o] * near[o] * 0.2) : 0; hSum[o] = q * heights[o]; wSum[o] = q; } const k = (Math.pow(w, 3) * 0.05) / (1 + d * d * 0.2) + 1e-6; wSum[o] += k; hSum[o] += k * y; wMax[o] = Math.max(wMax[o], w); });
  for (let o = 0; o < ALL; o++) if (wMax[o] > 0) heights[o] = lerp(heights[o], hSum[o] / wSum[o], wMax[o]);
  const stamp = (x, z, r, fn) => { const i0 = col(x - r), i1 = col(x + r), j0 = row(z - r), j1 = row(z + r); for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const d = Math.hypot(X(i) - x, Z(j) - z); if (d < r) fn(j * NX + i, d); } };
  for (const p of plazas) stamp(p.x, p.z, p.r + 16, (o, d) => { const w = smooth(p.r + 15, p.r, d) * (1 - smooth(ROAD_HALF + 8, ROAD_HALF + 1, roadDist[o])) * (1 - smooth(5, 2.5, laneDist[o])); heights[o] = lerp(heights[o], p.y, w); pave[o] = Math.max(pave[o], smooth(p.r + 1, p.r - 1, d)); });
  // the lake
  LAKE.level = 13.6;
  stamp(LAKE.x, LAKE.z, 75, (o, d) => { if (roadDist[o] < 9) return; const edge = LAKE.r + 9 * noise(X(o % NX) / 26, Z((o / NX) | 0) / 26), t = d - edge, keep = smooth(9, 22, roadDist[o]); heights[o] = lerp(heights[o], t < 0 ? LAKE.level + Math.max(t * 0.16, -4) : Math.max(LAKE.level + t * 0.12, lerp(LAKE.level + t * 0.12, heights[o], smooth(0, 24, t))), keep); });

  // ---- collision grid ----
  const grid = new Map(), GC = 16, key = (i, j) => i * 4096 + j;
  const addSolid = (s) => { const e = s.r ?? Math.hypot(s.hw, s.hd); for (let i = Math.floor((s.x - e) / GC); i <= Math.floor((s.x + e) / GC); i++) for (let j = Math.floor((s.z - e) / GC); j <= Math.floor((s.z + e) / GC); j++) { const k = key(i + 500, j + 500); (grid.get(k) || grid.set(k, []).get(k)).push(s); } };
  const solidsNear = (x, z) => isle.on && (x - isle.x) * (x - isle.x) + (z - isle.z) * (z - isle.z) < 1600 ? isle.solids : grid.get(key(Math.floor(x / GC) + 500, Math.floor(z / GC) + 500)) || [];

  // ---- houses ----
  const houses = [];
  const corners = (h, g = 0) => { const c = Math.cos(h.rot), q = Math.sin(h.rot); return [[1, 1], [1, -1], [-1, -1], [-1, 1]].map(([a, b]) => { const x = a * (h.w / 2 + g), z = b * (h.d / 2 + g); return [h.x + x * c + z * q, h.z - x * q + z * c]; }); };
  const apart = (a, b, gap) => { const A = corners(a, gap), B = corners(b); for (const r of [a.rot, b.rot]) for (const [ux, uz] of [[Math.cos(r), -Math.sin(r)], [Math.sin(r), Math.cos(r)]]) { let a0 = 1e9, a1 = -1e9, b0 = 1e9, b1 = -1e9; for (const [x, z] of A) { const t = x * ux + z * uz; a0 = Math.min(a0, t); a1 = Math.max(a1, t); } for (const [x, z] of B) { const t = x * ux + z * uz; b0 = Math.min(b0, t); b1 = Math.max(b1, t); } if (a1 < b0 || b1 < a0) return true; } return false; };
  for (const v of VILLAGES) {
    v.houses = []; const rr = rng(v.id.charCodeAt(0) * 31 + v.id.length), main = v.road, streets = [[main, v.i - 46, v.i + 46, 0], ...v.lanes.map((l, k) => [l, 3, l.n - 4, k + 1])];
    for (const [r, i0, i1, row] of streets) for (const side of [1, -1]) for (let q = i0; q <= i1;) {
      const i = r.closed ? (q + r.n) % r.n : clamp(q, 0, r.n - 1), [tx, tz] = r.tan(i), slim = v.style === 'towers' ? 0.72 : 1, w = (5.2 + rr() * 3.4) * slim, d = (5 + rr() * 2.8) * slim, off = (r.half + (r.lane ? 0.75 : 2.5) + d / 2 + rr() * rr() * (r.lane ? 1.2 : 1.6)) * side; q += 1;
      if (v.houses.length >= 78 || rr() < 0.06) continue; const nx = -tz, nz = tx;
      const h = { x: r.x[i] + nx * off, z: r.z[i] + nz * off, w, d, floors: v.style === 'towers' ? 2 + ((rr() * 2.4) | 0) : v.style === 'mansion' ? 2 + (rr() < 0.3 ? 1 : 0) : rr() < (row ? 0.5 : 0.4) + (v.style === 'slate' ? 0.3 : 0) ? 2 : 1, seed: rr(), village: v, row, side, rot: Math.atan2(-nx * side, -nz * side) };
      if (coast(h.x, h.z) < (beachiness(h.x, h.z) > 0.5 ? 22 : 8.5) || Math.hypot(h.x - LAKE.x, h.z - LAKE.z) < LAKE.r + 14) continue;
      if (corners(h, 0.25).concat([[h.x, h.z]]).some(([x, z]) => sample(roadDist, x, z) < ROAD_HALF + 1.7 || sample(laneDist, x, z) < LANE + 0.35)) continue;
      if (plazas.some((p) => Math.hypot(p.x - h.x, p.z - h.z) < p.r + d * 0.5 + 0.4) || !v.houses.every((o) => Math.abs(o.x - h.x) > 14 || Math.abs(o.z - h.z) > 14 || apart(h, o, 0.45))) continue;
      let lo = 1e9, hi = -1e9; for (const a of [-1, 0, 1]) for (const b of [-1, 0, 1]) { const c = Math.cos(h.rot), e = Math.sin(h.rot), lx = a * w / 2, lz = b * d / 2, y = heightAt(h.x + lx * c + lz * e, h.z - lx * e + lz * c); lo = Math.min(lo, y); hi = Math.max(hi, y); }
      if (hi - lo > 6.5 || lo < 1.5) continue;
      h.street = heightAt(r.x[i] + nx * (r.half + 0.6) * side, r.z[i] + nz * (r.half + 0.6) * side); h.y = clamp(lerp(lo, hi, 0.72), h.street - 0.1, h.street + 1.3); h.lo = Math.min(lo, h.street); houses.push(h); v.houses.push(h);
      addSolid({ x: h.x, z: h.z, hw: w / 2 + 0.1, hd: d / 2 + 0.1, rot: h.rot });
    }
    for (const h of v.houses) stamp(h.x, h.z, 8, (o, d) => { pave[o] = Math.max(pave[o], smooth(8, 4.5, d) * 0.8); ao[o] = Math.max(ao[o], smooth(7.5, 3, d) * 0.45); });
  }
  const town = new Map(), plot = (i, j) => (i + 512) * 2048 + j + 512; for (const h of houses) { const i = Math.floor(h.x / 16), j = Math.floor(h.z / 16); for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const k = plot(i + a, j + b); (town.get(k) || town.set(k, []).get(k)).push(h); } } const NOBODY = [], housesNear = (x, z) => town.get(plot(Math.floor(x / 16), Math.floor(z / 16))) || NOBODY;
  const squareDist = (x, z) => Math.min(...VILLAGES.map((v) => Math.hypot((v.plaza || v).x - x, (v.plaza || v).z - z)));
  const villageAt = (x, z) => VILLAGES.find((v) => Math.hypot(v.x - x, v.z - z) < v.radius);

  // ---- plants ----
  const plants = []; // [species, x, y, z, scale, hue]
  const SP = (s, x, z, scale, solid = 0.35, shade = 2.6) => { const y = heightAt(x, z), own = R(); if (s !== 'bougain' && Math.hypot(heightAt(x + 1.5, z) - heightAt(x - 1.5, z), heightAt(x, z + 1.5) - heightAt(x, z - 1.5)) > 3) return; /* nothing grows out of a cliff face */ plants.push([s, x, y, z, scale, own]); if (solid) addSolid({ x, z, r: solid * scale, tree: s, tall: scale }); if (shade) stamp(x, z, shade * scale * 1.5, (o, d) => { ao[o] = Math.max(ao[o], 0.75 * smooth(shade * scale * 1.5, shade * scale * 0.4, d)); }); };
  const slopeAt = (x, z) => Math.hypot(heightAt(x + 2, z) - heightAt(x - 2, z), heightAt(x, z + 2) - heightAt(x, z - 2)) / 4;
  const free = (x, z, road, house) => sample(roadDist, x, z) > road && sample(laneDist, x, z) > LANE + 0.7 && housesNear(x, z).every((h) => Math.abs(h.x - x) > 14 || Math.abs(h.z - z) > 14 || Math.hypot(h.x - x, h.z - z) > Math.max(h.w, h.d) * 0.62 + house) && plazas.every((p) => Math.hypot(p.x - x, p.z - z) > p.r + 1.5);
  const at = (x, z) => row(z) * NX + col(x);
  const vil = Object.fromEntries(VILLAGES.map((v) => [v.id, v]));

  // fields first: lavender, sunflowers, vines
  const FIELDS = [
    { kind: 1, x: vil.levanda.x - 78, z: vil.levanda.z + 74, w: 62, d: 44, rot: 0.5 }, { kind: 1, x: vil.levanda.x + 66, z: vil.levanda.z + 92, w: 50, d: 40, rot: 0.2 }, { kind: 1, x: vil.levanda.x - 110, z: vil.levanda.z - 40, w: 34, d: 40, rot: -0.3 },
    { kind: 2, x: 145, z: 66, w: 70, d: 50, rot: 0.3 }, { kind: 2, x: 390, z: 95, w: 60, d: 44, rot: -0.3 }, { kind: 2, x: -520, z: 60, w: 54, d: 44, rot: 0.7 }, { kind: 2, x: 700, z: 90, w: 50, d: 40, rot: 0.2 },
    { kind: 3, x: 80, z: 265, w: 60, d: 60, rot: 0.2 }, { kind: 3, x: 130, z: -105, w: 60, d: 50, rot: 0.9 }, { kind: 3, x: -110, z: 255, w: 54, d: 50, rot: -0.2 }, { kind: 3, x: -330, z: -110, w: 56, d: 46, rot: 0.4 },
  ];
  // and more of them beside the country roads, each road with its own colour: 4 is a meadow full of poppies, 5 is wheat
  { const Q = rng(2027), KIND = { amber: 5, poppy: 4, heather: 1, shepherd: 5, marble: 3, kestrel: 4, thyme: 1, plane: 3, goat: 2, pine: 4, west: 5, east: 2, stars: 1, cape: 5, south: 3, north: 4, ridge: 2, meadow: 4, valley: 5, lake: 4, forest: 5, coast: 2 };
    for (const r of roads) { const kind = KIND[r.name]; if (!kind) continue; let left = r.name === 'coast' ? 7 : 2; for (let t = 0; t < 260 && left > 0; t++) { const i = Math.floor(Q() * r.n), w = 48 + Q() * 34, d = 34 + Q() * 20, sd = Q() < 0.5 ? 1 : -1, [tx, tz] = r.tan(i), off = 9 + d / 2, x = r.x[i] - tz * off * sd, z = r.z[i] + tx * off * sd, rot = Math.atan2(-tz, tx);
      if (coast(x, z) < 45 || VILLAGES.some((v) => Math.hypot(v.x - x, v.z - z) < 165) || Math.hypot(LAKE.x - x, LAKE.z - z) < 130 || FIELDS.some((f) => Math.hypot(f.x - x, f.z - z) < 115)) continue; const c = Math.cos(rot), s = Math.sin(rot); let lo = 1e9, hi = -1e9, clash = 0, n = 0; for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) { const X1 = x + a * w / 4.4 * c + b * d / 4.4 * s, Z1 = z - a * w / 4.4 * s + b * d / 4.4 * c, h = heightAt(X1, Z1); lo = Math.min(lo, h); hi = Math.max(hi, h); n++; if (sample(roadDist, X1, Z1) < 7) clash++; } if (hi - lo > (kind === 4 ? 13 : 9) || clash > 5) continue; FIELDS.push({ kind, x, z, w, d, rot }); left--; } } }
  const crops = [[], [], [], [], [], []];
  for (const f of FIELDS) { const c = Math.cos(f.rot), s = Math.sin(f.rot), gx = f.kind === 3 ? 2.4 : f.kind === 1 ? 0.8 : 1.5, gz = f.kind === 3 ? 3.4 : f.kind === 1 ? 1.75 : 1.8, wild = f.kind === 4;
    for (let a = -f.w / 2; a < f.w / 2; a += gx) for (let b = -f.d / 2; b < f.d / 2; b += gz) { if (f.kind === 5) continue; const jx = a + (R() - 0.5) * (wild ? 1.5 : 0.3), jz = b + (wild ? (R() - 0.5) * 1.8 : 0), x = f.x + jx * c + jz * s, z = f.z - jx * s + jz * c; if (sample(roadDist, x, z) < 7 || !free(x, z, 7, 3) || slopeAt(x, z) > 0.6 || (a / f.w) ** 4 + (b / f.d) ** 4 > (wild ? 0.02 + R() * 0.06 : 0.058)) continue;
      const o = at(x, z); field[o] = f.kind; pave[o] = Math.max(pave[o], 0); crops[f.kind].push([x, heightAt(x, z), z, 0.8 + R() * 0.45, R(), f.rot]); }
    stamp(f.x, f.z, Math.max(f.w, f.d) * 0.75, (o) => { const x = X(o % NX) - f.x, z = Z((o / NX) | 0) - f.z, a = x * c - z * s, b = x * s + z * c; if ((a / f.w) ** 4 + (b / f.d) ** 4 < 0.062 && roadDist[o] > 7) field[o] = f.kind; }); }

  // avenues along the roads
  for (const r of roads) if (!r.lane && !r.oneWay) for (let i = 4; i < r.n - 4; i += 1) {
    const x0 = r.x[i], z0 = r.z[i], [tx, tz] = r.tan(i), v = villageAt(x0, z0), b = beachiness(x0, z0), d0 = coast(x0, z0), zone = noise(i / 70 + r.index * 9, 3.3);
    for (const side of [1, -1]) {
      const off = side * (ROAD_HALF + 2.6 + R() * 0.7), x = x0 - tz * off, z = z0 + tx * off, sea = d0 < 90 && coast(x, z) < d0;
      if (!free(x, z, ROAD_HALF + 1.7, 0.6)) continue;
      if (v) { if (i % 5 === 0 && R() < 0.5) SP(v.style === 'rose' ? 'oleander' : v.style === 'lemon' ? 'lemon' : R() < 0.5 ? 'bougain' : 'oleander', x, z, 0.75 + R() * 0.3, 0, 1.2); continue; }
      const period = 8;
      if (!sea && zone > 0.16 && i % period === 0) SP(r.index === 0 && b > 0.6 ? 'palm' : zone > 0.42 ? 'pine' : 'cypress', x - tz * side * 1.2, z + tx * side * 1.2, 0.9 + R() * 0.3);
      else if (zone < 0.1 && i % 3 === 0 && R() < (sea ? 0.22 : 0.55)) SP(R() < 0.5 ? 'oleander' : R() < 0.6 ? 'bougain' : 'bush', x - tz * side * (R() * 1.6), z + tx * side * (R() * 1.6), 0.6 + R() * 0.55, 0, 1.4);
    }
  }
  // the wild island
  const step = 6.6;
  for (let gx = -HX + 60; gx < HX - 60; gx += step) for (let gz = -HZ + 60; gz < HZ - 60; gz += step) {
    if (inshore[at(gx, gz)] < -12) continue; const x = gx + (R() - 0.5) * step * 1.1, z = gz + (R() - 0.5) * step * 1.1, h = heightAt(x, z); if (h < 1.7) continue;
    const d = coast(x, z), b = beachiness(x, z), sl = slopeAt(x, z), sheer = Math.max(...[0, 1, 2, 3, 4, 5].map((q) => Math.abs(heightAt(x + Math.cos(q * 1.047) * 3.5, z + Math.sin(q * 1.047) * 3.5) - h))); if (sl > 0.85 || sheer > 2.7 || !free(x, z, ROAD_HALF + 3.4, 1.5) || field[at(x, z)]) continue;
    if (Math.hypot(x - LAKE.x, z - LAKE.z) < LAKE.r + 12 && h < LAKE.level + 0.5) continue;
    const v = villageAt(x, z), k = R(), f = fbm(x / 130 + 11, z / 130 - 4, 3);
    if (b > 0.5 && d < 62) { if (h > 1.9 && d > 24 && k < 0.17) SP(k < 0.12 ? 'palm' : 'bush', x, z, 0.8 + R() * 0.5, k < 0.12 ? 0.3 : 0); continue; }
    if (v) { if (k < 0.16) SP({ santorini: 'bougain', lemon: 'lemon', harbour: 'olive', rose: 'oleander', stone: 'cypress', lavender: k < 0.08 ? 'cypress' : 'olive', olive: 'olive', boats: 'palm', fair: 'palm', salt: 'bush', mansion: 'bougain', towers: 'cypress', clay: 'oleander', slate: 'pine', monks: 'cypress', pattern: 'lemon', stars: 'cypress' }[v.style], x, z, 0.75 + R() * 0.4, 0.3); continue; }
    const olive = Math.hypot(x - vil.elia.x, z - vil.elia.z) < 190 || Math.hypot(x - vil.petra.x, z - vil.petra.z) < 170, lemon = Math.hypot(x - vil.limonia.x, z - vil.limonia.z) < 160;
    lush[at(x, z)] = 1;
    if (f > 0.06) { if (k < 0.62) SP(h > 62 ? 'pine' : k < 0.3 ? 'pine' : k < 0.54 ? 'oak' : 'cypress', x, z, 0.85 + R() * 0.55); else if (k < 0.8) SP('bush', x, z, 0.7 + R() * 0.6, 0, 1.3); }
    else if (olive && f > -0.2) { if (k < 0.34) SP('olive', x, z, 0.85 + R() * 0.4); else if (k < 0.38) SP('cypress', x, z, 0.8 + R() * 0.4); }
    else if (lemon && f > -0.2) { if (k < 0.3) SP('lemon', x, z, 0.85 + R() * 0.4); }
    else if (k < 0.07) SP(k < 0.018 ? 'oak' : k < 0.03 ? 'cypress' : k < 0.05 ? 'bush' : 'oleander', x, z, 0.7 + R() * 0.7, k < 0.03 ? 0.35 : 0, 1.6);
  }
  // rocks: in the hills, at the feet of cliffs, out at sea
  const rocks = [];
  for (let k = 0; k < 39000; k++) { const x = (R() - 0.5) * 3300, z = (R() - 0.5) * 1800 + spine(x) * 0.5; if (inshore[at(x, z)] < -60) continue; const d = coast(x, z); if (d < -46) continue; const b = beachiness(x, z), h = heightAt(x, z), foot = d < 3 && d > -13 && b < 0.4, shallow = d < -4 && b > 0.4 && R() < 0.12, sq = d > 8 ? slopeAt(x, z) : 0, sl = d > 8 && sq < 1.1 && (sq > 0.55 || R() < 0.03);
    if (!(foot || shallow || (sl && R() < 0.5))) continue; if (sample(roadDist, x, z) < 9 || !free(x, z, 9, 3)) continue; if (d > 8 && field[at(x, z)]) continue;
    const s = foot ? 1.2 + R() * R() * 4.2 : 0.5 + R() * R() * 1.7; const turn_ = R(); if (foot && h > 0.8 && slopeAt(x, z) > 1.1) continue; /* none may hang in the wall of a cliff */ rocks.push([x, h - s * 0.12, z, s, turn_]); if (s > 0.9 && (h > -1.2 || h + s * 0.66 > -0.8)) /* what lies deep under water stops nobody */ addSolid({ x, z, r: s * 0.75 }); }
  for (let k = 0; k < 80; k++) { const a = R() * TAU, [cx, cz] = shoreAt(a, -22 - R() * 60); if (beachiness(cx, cz) > 0.4) continue; for (let q = 0; q < 3; q++) { const o = [cx + (R() - 0.5) * 14, -3 - q, cz + (R() - 0.5) * 14, (q ? 3 : 7) + R() * 4, R()]; rocks.push(o); addSolid({ x: o[0], z: o[2], r: o[3] * 0.7 }); } }

  // sea walls along cliffs, lamps and benches in villages
  const walls = [], lamps = [], benches = [];
  for (let i = 0; i < coastRoad.n; i += 1) { const x0 = coastRoad.x[i], z0 = coastRoad.z[i], [tx, tz] = coastRoad.tan(i), sg = coast(x0 - tz * 6, z0 + tx * 6) < coast(x0 + tz * 6, z0 - tx * 6) ? 1 : -1, x = x0 - tz * 5.5 * sg, z = z0 + tx * 5.5 * sg, b = beachiness(x0, z0);
    if (b < 0.45 && sample(roadDist, x, z) > 5.0 && noise(i / 26, 9.1) > -0.32 && coastRoad.main[i] > 14 && sample(laneDist, x, z) > LANE + 1.2) { walls.push([x, coastRoad.y[i], z, Math.atan2(tx, tz), R()]); addSolid({ x, z, hw: 0.35, hd: 1.05, rot: Math.atan2(tx, tz), top: coastRoad.y[i] + 0.9 }); } }
  for (const v of VILLAGES) for (let s = -78; s <= 78; s += 26) { const r = v.road, i = ((v.i + (s >> 1)) % r.n + r.n) % r.n, [tx, tz] = r.tan(i), sd = (s / 26) & 1 ? 1 : -1, x = r.x[i] - tz * 5.6 * sd, z = r.z[i] + tx * 5.6 * sd; if (sample(roadDist, x, z) < 5 || sample(laneDist, x, z) < 3) continue; lamps.push([x, heightAt(x, z), z, Math.atan2(tz * sd, -tx * sd)]); addSolid({ x, z, r: 0.2 }); }

  // a zebra crossing by every square, where the road is clear of side roads
  const crossings = VILLAGES.map((v) => { const r = v.road; let i = v.i; for (const o of [2, -2, 4, -4, 6, -6, 9, -9, 12, -12]) { const k = (v.i + o + r.n) % r.n, [tx, tz] = r.tan(k), clear = [6.4, -6.4].every((u) => { const x = r.x[k] - tz * u, z = r.z[k] + tx * u; return !solidsNear(x, z).some((s) => Math.hypot(s.x - x, s.z - z) < (s.r ?? Math.max(s.hw, s.hd)) + 1) && Math.abs(heightAt(x, z) - r.y[k]) < 1.4; }); if (r.stop[k] > 16 && r.main[k] > 9 && clear) { i = k; break; } } (r.zebras ||= []).push(i); return { road: r, i, x: r.x[i], z: r.z[i], v, busy: false }; });

  // ---- beach life ----
  const beach = [];
  for (let k = 0, tries = 0; k < 230 && tries < 16000; tries++) { const a = R() * TAU, [x, z] = shoreAt(a, 13 + R() * 17); if (beachiness(x, z) < 0.72) continue; if (sample(roadDist, x, z) < 9 || sample(laneDist, x, z) < 6 || beach.some((q) => Math.hypot(q.x - x, q.z - z) < 8.5) || heightAt(x, z) < 0.7 || Math.max(slopeAt(x, z), slopeAt(x + 3, z), slopeAt(x - 3, z), slopeAt(x, z + 3), slopeAt(x, z - 3)) > 0.24) continue; /* nobody sunbathes on a rock face */
    // face the sea
    const g = 3, sx = coast(x - g, z) - coast(x + g, z), sz = coast(x, z - g) - coast(x, z + g); beach.push({ x, z, y: heightAt(x, z), rot: Math.atan2(sx, sz), seed: R(), k: k++ }); }

  // blurred lushness makes the forest floor
  { const t = new Float32Array(ALL); for (let pass = 0; pass < 2; pass++) for (const s of [1, NX]) { t.set(lush); for (let o = 3 * NX; o < ALL - 3 * NX; o++) lush[o] = (t[o - 3 * s] + t[o - 2 * s] + t[o - s] + t[o] + t[o + s] + t[o + 2 * s] + t[o + 3 * s]) / (pass ? 7 : 3.4); } }
  const mask = new Uint8Array(ALL * 4), lane = new Uint8Array(ALL * 2), fieldT = new Float32Array(ALL * 4);
  for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) { const o = j * NX + i, l = heights[j * NX + Math.max(i - 1, 0)], r = heights[j * NX + Math.min(i + 1, NX - 1)], u = heights[Math.max(j - 1, 0) * NX + i], d = heights[Math.min(j + 1, NZ - 1) * NX + i];
    mask[o * 4] = clamp(ao[o], 0, 1) * 255; mask[o * 4 + 1] = clamp(pave[o], 0, 1) * 255; mask[o * 4 + 2] = clamp(lush[o], 0, 1) * 255; mask[o * 4 + 3] = field[o] === 4 ? 0 : Math.min(field[o] * 80, 255);
    fieldT[o * 4] = heights[o]; fieldT[o * 4 + 1] = (r - l) / (2 * CELL); fieldT[o * 4 + 2] = (d - u) / (2 * CELL); fieldT[o * 4 + 3] = roadDist[o]; lane[o * 2] = clamp(laneDist[o] / 12, 0, 1) * 255; }

  for (const r of roads) if (r.lane) enter(r);
  const nearestRoad = (x, z) => { const ci = Math.floor(x / PAGE), cj = Math.floor(z / PAGE); let bd = 1e18, br = null, bi = 0; for (let g = 0; g < 160; g++) { if (br && (g - 1) * PAGE > Math.sqrt(bd)) break; for (let i = ci - g; i <= ci + g; i++) for (let j = cj - g; j <= cj + g; j += i === ci - g || i === ci + g || !g ? 1 : 2 * g) for (const [r, k] of book.get(leaf(i, j)) || NOBODY) { if (r.lane && (k < 6 || k >= r.n - 6)) continue; const d = (r.x[k] - x) ** 2 + (r.z[k] - z) ** 2; if (d < bd) { bd = d; br = r; bi = k; } } } return { road: br, i: bi, d: Math.sqrt(bd) }; };
  // pools of evening light: everything that burns in the villages, on the same plan as the lanes
  const lights = lamps.map((l) => [l[0] + Math.sin(l[3]) * 0.6, l[2] + Math.cos(l[3]) * 0.6, 0.85, 7]);
  const kindle = () => { const g = new Float32Array(ALL); for (const [x, z, a, r] of lights) { const ci = (x + HX) / CELL - 0.5, cj = (z + HZ) / CELL - 0.5, w = (r * 1.7) / CELL; for (let j = Math.max(0, Math.ceil(cj - w)); j <= Math.min(NZ - 1, cj + w); j++) for (let i = Math.max(0, Math.ceil(ci - w)); i <= Math.min(NX - 1, ci + w); i++) { const d = Math.hypot(i - ci, j - cj) * CELL / r; g[j * NX + i] += a * Math.exp(-d * d * 1.6); } } for (let o = 0; o < g.length; o++) if (g[o]) lane[o * 2 + 1] = 255 * (1 - Math.exp(-g[o])); };
  return { isle, lights, kindle, heights, heightAt, roadDistAt: (x, z) => sample(roadDist, x, z), roadDist, laneDistAt: (x, z) => sample(laneDist, x, z), lane, junctions, mouth, segY, mask, fieldT, roads, houses, villages: VILLAGES, plazas, lookout, mid, rings, peak: PEAK, lake: LAKE, plants, crops, fields: FIELDS, rocks, walls, lamps, benches, beach, solidsNear, addSolid, crossings, islets, nearestRoad, slopeAt, coast, beachiness, villageAt, squareDist, vil };
}
