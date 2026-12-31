// The island as formulas: coastline, heights, roads, villages, plants and beach life. Everything else reads this.
import { TAU, clamp, lerp, smooth, rng, noise, fbm } from './util.js';

export const SIZE = 2200, N = 1408, CELL = SIZE / N, HALF = SIZE / 2, ROAD_HALF = 4.3;
const DEG = Math.PI / 180, A0 = 850, B0 = 415; // half length and half width of the island
const bump = (a, c, w) => { let d = Math.abs(((a / DEG - c + 540) % 360) - 180); d /= w; return Math.exp(-d * d); };

export const VILLAGES = [
  { id: 'kalliste', name: 'Kallisti', sub: 'the white village on the cliff', style: 'santorini', at: 200 },
  { id: 'limonia', name: 'Limonia', sub: 'where everything smells of lemons', style: 'lemon', at: 252 },
  { id: 'varka', name: 'Varka', sub: 'the little painted harbour', style: 'harbour', at: 318 },
  { id: 'rodini', name: 'Rodini', sub: 'the village of roses', style: 'rose', at: 24 },
  { id: 'petra', name: 'Petra', sub: 'warm stone and old cypresses', style: 'stone', at: 90 },
  { id: 'levanda', name: 'Levanda', sub: 'windmills over the lavender', style: 'lavender', x: -290, z: 62 },
  { id: 'elia', name: 'Elia', sub: 'olive trees by the quiet lake', style: 'olive', x: 300, z: -28 },
];
const LAKE = { x: 392, z: -92, r: 46, level: 0 };
const PEAK = { x: -52, z: -196, h: 118, r: 170 };
const HILLS = [[610, 158, 40, 105], [-610, -58, 34, 110], [120, 175, 30, 90], [-560, 190, 22, 90]];
/** The island bends like a slice of melon: its long axis follows this line. */
export const spine = (x) => 105 * (x / 800) * (x / 800) - 34;

// Round the island: position t (0..360, evenly spread along the ellipse) against compass angle
const angOf = (t) => Math.atan2(B0 * Math.sin(t), A0 * Math.cos(t)), tOf = (a) => Math.atan2(A0 * Math.sin(a), B0 * Math.cos(a));
const RES = 4096, shape = new Float32Array(RES), slope = new Float32Array(RES), beachT = new Float32Array(RES), cliffT = new Float32Array(RES), roadD = new Float32Array(RES);
for (let i = 0; i < RES; i++) {
  const th = (i / RES) * TAU; let a = tOf(th); if (a < 0) a += TAU;
  const E = (A0 * B0) / Math.hypot(B0 * Math.cos(th), A0 * Math.sin(th));
  shape[i] = E + 0.8 * (30 * Math.sin(3 * a + 2.1) + 20 * Math.sin(5 * a + 0.3) + 9 * Math.sin(9 * a + 1) - 74 * bump(a, 146, 20) - 66 * bump(a, 318, 12) - 30 * bump(a, 92, 11) - 26 * bump(a, 254, 12) + 46 * bump(a, 201, 13) + 44 * bump(a, 60, 10) + 34 * bump(a, 284, 9) + 40 * bump(a, 118, 7) + 30 * bump(a, 178, 7));
  beachT[i] = clamp(1.25 * (bump(a, 146, 19) + bump(a, 253, 13) + bump(a, 318, 13) + bump(a, 91, 13) + bump(a, 1, 9)) - 0.12, 0, 1);
  cliffT[i] = 19 + 25 * bump(a, 203, 20) + 31 * bump(a, 284, 16) + 34 * bump(a, 58, 16) + 20 * bump(a, 118, 8) + 13 * bump(a, 178, 9) + 6 * bump(a, 24, 10);
  roadD[i] = 27 + 20 * smooth(0.3, 0.9, beachT[i]) + 30 * bump(a, 200, 7) + 14 * bump(a, 24, 7) + 8 * bump(a, 146, 18);
}
for (let i = 0; i < RES; i++) slope[i] = (shape[(i + 1) % RES] - shape[(i + RES - 1) % RES]) / ((2 / RES) * TAU);
function polar(x, z) { let a = Math.atan2(z - spine(x), x); if (a < 0) a += TAU; return ((a / TAU) * RES) % RES; }
const radius = (x, z) => Math.hypot(x, z - spine(x)), ring = (a, r) => { const x = Math.cos(a) * r; return [x, Math.sin(a) * r + spine(x)]; };
const pick = (t, f) => { const i = f | 0, k = f - i; return t[i % RES] * (1 - k) + t[(i + 1) % RES] * k; };

/** Metres inland from the waterline (negative at sea). */
export function coast(x, z) {
  const f = polar(x, z), r = radius(x, z), R = pick(shape, f), s = pick(slope, f) / R;
  const near = smooth(220, 60, Math.abs(R - r));
  return (R - r) / Math.sqrt(1 + s * s) + (near > 0 ? near * (fbm(x / 95 + 3, z / 95, 3) * 24 + (1 - pick(beachT, f)) * fbm(x / 21, z / 21 + 8, 2) * 9) : 0);
}
export const beachiness = (x, z) => pick(beachT, polar(x, z));
/** A point on the shore at compass angle a, `want` metres inland. */
export function shoreAt(a, want = 0) { const f = (((a % TAU) + TAU) % TAU) / TAU * RES; let r = pick(shape, f) + 90, p = ring(a, r); while (r > 120 && coast(p[0], p[1]) < want) { r -= 1.5; p = ring(a, r); } return p; }

function wildHeight(x, z) {
  const f = polar(x, z), d = coast(x, z), b = pick(beachT, f), hc = pick(cliffT, f);
  const beach = d < 0 ? Math.max(d < -32 ? -1.92 + (d + 32) * 0.12 : d * 0.06, -14) : d < 34 ? d * 0.068 : 2.3 + (Math.min(d, 110) - 34) * 0.05 + smooth(34, 70, d) * 2.2;
  // tall cliffs fall in two steps with a ledge between
  const dc = d < -3 || d > 25 ? d : d + fbm(x / 9, z / 9, 2) * 3 + fbm(x / 34 + 4, z / 34, 2) * 5, tall = smooth(26, 40, hc), step = lerp(smooth(-3, 6.5, dc), 0.56 * smooth(-3, 5, dc) + 0.44 * smooth(8.5, 15, dc), tall);
  const cliff = d < -3 ? Math.max(-1.5 + (d + 3) * 0.28, -14) : lerp(-1.5, hc, step * 0.94 + 0.06 * smooth(8, 40, d));
  let h = lerp(cliff, beach, smooth(0.35, 0.75, b));
  h = lerp(h, 20, smooth(80, 290, d));
  if (d > 20) {
    const ramp = smooth(30, 210, d);
    h += ramp * (15 + 34 * fbm(x / 210 + 5.2, z / 210 - 1.7, 4) + 7 * fbm(x / 60, z / 60, 3));
    const p = Math.hypot(x - PEAK.x, z - PEAK.z) / PEAK.r;
    if (p < 2.4) h += PEAK.h * Math.exp(-p * p * 2.1) * (1 + 0.16 * fbm(x / 45 + 9, z / 45, 3));
    for (const [a, c, up, r] of HILLS) { const k = Math.hypot(x - a, z - c) / r; if (k < 2.2) h += ramp * up * Math.exp(-k * k) * (1 + 0.2 * fbm(x / 40, z / 40 + 5, 2)); }
    const q = Math.hypot(x + 290, z - 62) / 120; h += 24 * Math.exp(-q * q * q);
    const l = Math.hypot(x - LAKE.x, z - LAKE.z) / 130; h = lerp(h, 15, Math.exp(-l * l * l * 1.3));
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
  const r = rng(12), cliffy = [], out = { stacks: [] }; for (let k = 0; k < 72; k++) { const a = (k / 72) * TAU, p = shoreAt(a, -38); if (beachiness(...p) < 0.12) cliffy.push(a); }
  const [ax, az] = shoreAt(cliffy[(cliffy.length * 0.32) | 0], -48); out.arch = { a: cliffy[(cliffy.length * 0.32) | 0], x: ax, z: az };
  let b = cliffy[0]; const off = (q) => Math.abs(((q - 1.12 * Math.PI + 3 * Math.PI) % TAU) - Math.PI); for (const q of cliffy) if (off(q) < off(b)) b = q; const [cx, cz] = shoreAt(b, -130); out.chapel = { a: b, x: cx, z: cz };
  cliffy.forEach((a, k) => { if (k % 3) return; const [x, z] = shoreAt(a, -20 - r() * 22), n = 1 + ((r() * 3) | 0), parts = []; if (Math.hypot(x - ax, z - az) < 42) return; for (let q = 0; q < n; q++) { const w = 3.2 + r() * 4.2; parts.push([(r() - 0.5) * 16, (r() - 0.5) * 16, w, 7 + r() * 15 * (q ? 0.6 : 1), w * (0.8 + r() * 0.4), r() * 6, k * 5 + q]); } out.stacks.push({ x, z, parts }); });
  out.feet = [...out.stacks.flatMap((s) => s.parts.map((p) => [s.x + p[0], s.z + p[1], p[2] * 0.95])), [cx, cz, 19], ...[-1, 1].map((e) => [ax - Math.cos(Math.PI / 2 - out.arch.a) * 0 + Math.cos(-out.arch.a) * 13.5 * e, az - Math.sin(-out.arch.a) * 13.5 * e, 6])];
  return out;
}

export function buildWorld() {
  const R = rng(77);
  const heights = new Float32Array(N * N), roadDist = new Float32Array(N * N).fill(99), laneDist = new Float32Array(N * N).fill(99), ao = new Float32Array(N * N), pave = new Float32Array(N * N), lush = new Float32Array(N * N), field = new Uint8Array(N * N);
  const X = (i) => (i + 0.5) * CELL - HALF;
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const x = X(i), z = X(j); heights[j * N + i] = radius(x, z) > pick(shape, polar(x, z)) + 130 ? -14 : wildHeight(x, z); }
  const sample = (a, x, z) => {
    const u = clamp((x + HALF) / CELL - 0.5, 0, N - 1.001), v = clamp((z + HALF) / CELL - 0.5, 0, N - 1.001), i = u | 0, j = v | 0, f = u - i, g = v - j, o = j * N + i;
    return (a[o] * (1 - f) + a[o + 1] * f) * (1 - g) + (a[o + N] * (1 - f) + a[o + N + 1] * f) * g;
  };
  const heightAt = (x, z) => sample(heights, x, z);

  // the sea bed comes up around rocks that stand in the water
  const islets = planIslets(); for (const [x, z, rad] of islets.feet) { const c = Math.ceil((rad + 26) / CELL), i0 = Math.round((x + HALF) / CELL - 0.5), j0 = Math.round((z + HALF) / CELL - 0.5); for (let j = j0 - c; j <= j0 + c; j++) for (let i = i0 - c; i <= i0 + c; i++) { if (i < 0 || j < 0 || i >= N || j >= N) continue; const d = Math.hypot(X(i) - x, X(j) - z) - rad, o = j * N + i; heights[o] = Math.max(heights[o], d < 0 ? 0.3 : Math.max(-14, 0.3 - d * 0.36 - Math.max(0, d - 7) * 0.4)); } }

  // ---- roads ----
  // One ring along the coast, a spine through the middle with a roundabout, and links between them. A side road always
  // meets the road it joins square on; `ends` remembers what it joins so that surfaces, signs and drivers agree.
  const roads = [];
  const loop = [];
  for (let k = 0; k < 900; k++) { const a = (k / 900) * TAU; loop.push(shoreAt(a, pick(roadD, (k / 900) * RES))); }
  const segY = (r, x, z, i0, span = 14) => { let bd = 1e9, y = 0; for (let k = -span; k <= span; k++) { let a = i0 + k, b = a + 1; if (r.closed) { a = (a + r.n * 2) % r.n; b = (b + r.n * 2) % r.n; } else if (a < 0 || b > r.n - 1) continue; const dx = r.x[b] - r.x[a], dz = r.z[b] - r.z[a], t = clamp(((x - r.x[a]) * dx + (z - r.z[a]) * dz) / (dx * dx + dz * dz), 0, 1), d = (r.x[a] + dx * t - x) ** 2 + (r.z[a] + dz * t - z) ** 2; if (d < bd) { bd = d; y = lerp(r.y[a], r.y[b], t); } } return [y, Math.sqrt(bd)]; };
  const nearestOn = (road, x, z) => { let best = 0, bd = 1e9; for (let i = 0; i < road.n; i++) { const d = (road.x[i] - x) ** 2 + (road.z[i] - z) ** 2; if (d < bd) { bd = d; best = i; } } return best; };
  const addRoad = (pts, closed, name, { from, to, flat, climb, ref, rise } = {}) => {
    const p = smoothPath(resample(pts, closed, 2), closed, name === 'coast' ? 90 : name === 'lookout' ? 8 : closed ? 0 : 30), n = p.length, h = p.map(([x, z]) => [flat ?? Math.max(heightAt(x, z), 2.4)]);
    if (ref) for (let i = 0; i < n; i++) { const [y] = segY(ref, p[i][0], p[i][1], nearestOn(ref, ...p[i])); h[i][0] = clamp(h[i][0], y - rise, y + rise); }
    smoothPath(h, closed, closed ? 1500 : ref ? 60 : 900);
    let y = h.map((v) => Math.max(v[0], 2.2)); const pin = (i0, want) => { const d = want - y[i0]; for (let k = 0; k < n; k++) y[k] += d * smooth(ref ? 30 : 150, 5, Math.abs(k - i0)); };
    if (climb) y = y.map((_, i) => lerp(from.y, climb, i / (n - 1))); else if (ref && n < 24) y = y.map((_, i) => lerp(from.y, to.y, smooth(0, 1, i / (n - 1)) * 0.4 + 0.6 * clamp((i / (n - 1) - 0.08) / 0.84, 0, 1))); else { if (from) pin(0, from.y); if (to) pin(n - 1, to.y); }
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
  const mouth = (road, i, x, z) => { const [tx, tz] = road.tan(i), px = road.x[i], pz = road.z[i], s = (x - px) * -tz + (z - pz) * tx > 0 ? 1 : -1; return { road, i, x: px, z: pz, y: road.y[i], lead: [0, 12, 26].map((d) => [px - tz * d * s, pz + tx * d * s]) }; };
  const link = (a, mid, b, name, o = {}) => addRoad(catmull([...a.lead, ...mid, ...(b ? b.lead.slice().reverse() : [])]), false, name, { from: a, to: b, ...o });
  const MID = [22, 26], RING = 17, midY = heightAt(...MID) * 0.5 + 0.5 * (heightAt(MID[0] + 40, MID[1]) + heightAt(MID[0] - 40, MID[1])) / 2;
  const circle = addRoad(Array.from({ length: 60 }, (_, k) => [MID[0] + Math.cos((k / 60) * TAU) * RING, MID[1] + Math.sin((k / 60) * TAU) * RING]), true, 'roundabout', { flat: midY }); circle.oneWay = -1;
  const off = (x, z) => { const a = Math.atan2(z - MID[1], x - MID[0]); return mouth(circle, nearestOn(circle, MID[0] + Math.cos(a) * RING, MID[1] + Math.sin(a) * RING), x, z); };
  const shore = (t) => { const i = onCoast(t); return mouth(coastRoad, i, 0, spine(0)); };
  const west = link(shore(211), [[-560, -120], [-470, -20], [-380, 48], [-290, 62], [-180, 74], [-90, 50]], off(-90, 50), 'west');
  const east = link(off(130, 6), [[130, 6], [210, -14], [300, -28], [400, 0], [500, 52], [610, 52]], shore(8), 'east');
  link(shore(266), [[-72, -325], [-150, -305], [-222, -235], [-215, -150], [-150, -90], [-60, -45]], off(-60, -45), 'north');
  link(off(22, 120), [[22, 120], [-20, 200], [-100, 262]], shore(102), 'south');
  { const i = nearestOn(east, 250, -24); link(shore(300), [[415, -250], [430, -178], [350, -165], [290, -115]], mouth(east, i, 270, -90), 'lake'); }
  { const i = nearestOn(west, -430, 20); link(mouth(west, i, -440, 120), [[-440, 110], [-420, 190]], shore(133), 'meadow'); }
  { const i = nearestOn(east, 470, 40); link(mouth(east, i, 460, 120), [[455, 130], [475, 215]], shore(54), 'cape'); }
  // a road that winds up to the lookout
  const wr = roads[4], sI = nearestOn(wr, -190, -190), m0 = mouth(wr, sI, PEAK.x, PEAK.z), spiral = [...m0.lead]; const last = m0.lead[2], a0 = Math.atan2(last[1] - PEAK.z, last[0] - PEAK.x), r0 = Math.hypot(last[0] - PEAK.x, last[1] - PEAK.z);
  for (let k = 2; k <= 26; k++) { const t = k / 26, a = a0 - t * TAU * 1.42, r = lerp(Math.min(r0 - 6, 112), 13, Math.pow(t, 0.9)); spiral.push([PEAK.x + Math.cos(a) * r, PEAK.z + Math.sin(a) * r]); }
  const up = addRoad(catmull(spiral), false, 'lookout', { from: m0, climb: heightAt(PEAK.x, PEAK.z) - 6 });
  // junctions, and how far every sample is from the nearest one
  const junctions = []; for (const r of roads) for (const [q, e] of r.ends.entries()) if (e) junctions.push({ x: e.x, z: e.z, main: e.road, i: e.i, side: r, end: q });
  for (const r of roads) { r.fade = new Float32Array(r.n).fill(1); r.stop = new Float32Array(r.n).fill(99); r.main = new Float32Array(r.n).fill(99); for (const j of junctions) { if (j.side === r) for (let k = 0; k < 30; k++) { const i = j.end ? r.n - 1 - k : k, d = Math.hypot(r.x[i] - j.x, r.z[i] - j.z); r.stop[i] = Math.min(r.stop[i], d); r.fade[i] = Math.min(r.fade[i], smooth(9.4, 9.8, d)); } if (j.main === r) for (let i = 0; i < r.n; i++) r.main[i] = Math.min(r.main[i], Math.hypot(r.x[i] - j.x, r.z[i] - j.z)); } }

  // ---- villages ----
  const plazas = [];
  for (const v of VILLAGES) {
    const road = v.at !== undefined ? coastRoad : v.id === 'elia' ? east : west;
    v.i = v.at !== undefined ? onCoast(v.at) : nearestOn(road, v.x, v.z);
    v.road = road; v.x = road.x[v.i]; v.z = road.z[v.i]; v.y = road.y[v.i];
    const [tx, tz] = road.tan(v.i); let nx = -tz, nz = tx;
    if (v.at !== undefined) { if (nx * v.x + nz * (v.z - spine(v.x)) > 0) { nx = -nx; nz = -nz; } } else if (v.id === 'elia') { if (nx * (LAKE.x - v.x) + nz * (LAKE.z - v.z) < 0) { nx = -nx; nz = -nz; } } else if (nz < 0) { nx = -nx; nz = -nz; }
    v.nx = nx; v.nz = nz; v.tx = tx; v.tz = tz; v.radius = 112;
    v.plaza = { x: v.x + nx * 20, z: v.z + nz * 20, r: 14, y: v.y + 0.15 };
    plazas.push(v.plaza);
  }
  const lookout = { x: PEAK.x, z: PEAK.z, r: 15, y: up.y[up.n - 1] + 0.1 }; plazas.push(lookout);
  const mid = { x: MID[0], z: MID[1], r: 11, y: midY }; plazas.push(mid);

  // ---- village lanes: narrow, paved, climbing round the back of the houses and joining up again ----
  const LANE = 2.15; for (const r of roads) r.half = ROAD_HALF;
  for (const v of VILLAGES) {
    v.lanes = []; for (const flip of v.at === undefined ? [1, -1] : [1]) { const r = v.road, sg = flip * (-v.tz * v.nx + v.tx * v.nz) > 0 ? 1 : -1; // side of the road that `n` is on
    const at = (st, i0, s, b) => { let i = i0 + Math.round(s / 2); if (st.closed) i = (i + st.n) % st.n; else i = clamp(i, 2, st.n - 3); const [tx, tz] = st.tan(i); return { i, x: st.x[i] - tz * b * sg, z: st.z[i] + tx * b * sg }; };
    const spot = (s, b) => at(r, v.i, s, b), good = (p, sea) => coast(p.x, p.z) > (sea ? 13 : 16) && heightAt(p.x, p.z) > 2.2 && Math.hypot(p.x - LAKE.x, p.z - LAKE.z) > LAKE.r + 14 && roads.every((q) => q === r || q.half < 3 || q.x.every((x, k) => k % 3 || Math.hypot(x - p.x, q.z[k] - p.z) > 15));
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
  const wSum = new Float32Array(N * N), hSum = new Float32Array(N * N), wMax = new Float32Array(N * N);
  const best = new Float32Array(N * N), bh = new Float32Array(N * N), smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };
  for (const r of roads) {
    const REACH = 26; let ia = N, ib = 0, ja = N, jb = 0; for (let i = 0; i < r.n; i++) { const q = ((r.x[i] + HALF) / CELL) | 0, j = ((r.z[i] + HALF) / CELL) | 0, e = Math.ceil(REACH / CELL) + 3; ia = Math.min(ia, q - e); ib = Math.max(ib, q + e); ja = Math.min(ja, j - e); jb = Math.max(jb, j + e); } ia = Math.max(ia, 0); ja = Math.max(ja, 0); ib = Math.min(ib, N - 1); jb = Math.min(jb, N - 1); for (let j = ja; j <= jb; j++) best.fill(1e9, j * N + ia, j * N + ib + 1); const last = r.closed ? -9 : r.n - 2;
    for (let i = 0; i < (r.closed ? r.n : r.n - 1); i++) { const k = (i + 1) % r.n, ax = r.x[i], az = r.z[i], dx = r.x[k] - ax, dz = r.z[k] - az, L = dx * dx + dz * dz;
      const i0 = Math.max(0, ((Math.min(ax, r.x[k]) - REACH + HALF) / CELL) | 0), i1 = Math.min(N - 1, ((Math.max(ax, r.x[k]) + REACH + HALF) / CELL) | 0), j0 = Math.max(0, ((Math.min(az, r.z[k]) - REACH + HALF) / CELL) | 0), j1 = Math.min(N - 1, ((Math.max(az, r.z[k]) + REACH + HALF) / CELL) | 0);
      for (let j = j0; j <= j1; j++) for (let q = i0; q <= i1; q++) { const px = X(q) - ax, pz = X(j) - az, t0 = (px * dx + pz * dz) / L, t = clamp(t0, 0, 1), over = (i === 0 && !r.closed && t0 < 0) || (i === last && t0 > 1) ? Math.abs(t0 - t) * Math.sqrt(L) * 3 : 0, d = Math.hypot(px - dx * t, pz - dz * t) + over, o = j * N + q; if (d < best[o]) { best[o] = d; bh[o] = lerp(r.y[i], r.y[k], t); } } }
    const H = r.half; for (let j = ja; j <= jb; j++) for (let o = j * N + ia; o <= j * N + ib; o++) { const d = best[o]; if (d > 1e8) continue; if (r.lane) laneDist[o] = laneDist[o] > 90 ? d : smin(laneDist[o], d, 5); else roadDist[o] = roadDist[o] > 90 ? d : smin(roadDist[o], d, 14);
      const w = smooth(H + (r.lane ? 8 : 18), H + (r.lane ? 0.9 : 2), d); if (w <= 0) continue; const k = Math.pow(w, 3) * (r.lane ? 0.05 : 1) / (1 + d * d * 0.2) + 1e-6; wSum[o] += k; hSum[o] += k * bh[o]; wMax[o] = Math.max(wMax[o], w); }
  }
  for (let o = 0; o < N * N; o++) if (wMax[o] > 0) heights[o] = lerp(heights[o], hSum[o] / wSum[o], wMax[o]);
  const stamp = (x, z, r, fn) => { const i0 = clamp(((x - r + HALF) / CELL) | 0, 0, N - 1), i1 = clamp(((x + r + HALF) / CELL) | 0, 0, N - 1), j0 = clamp(((z - r + HALF) / CELL) | 0, 0, N - 1), j1 = clamp(((z + r + HALF) / CELL) | 0, 0, N - 1);
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const d = Math.hypot(X(i) - x, X(j) - z); if (d < r) fn(j * N + i, d); } };
  for (const p of plazas) stamp(p.x, p.z, p.r + 16, (o, d) => { const w = smooth(p.r + 15, p.r, d) * (1 - smooth(ROAD_HALF + 8, ROAD_HALF + 1, roadDist[o])) * (1 - smooth(5, 2.5, laneDist[o])); heights[o] = lerp(heights[o], p.y, w); pave[o] = Math.max(pave[o], smooth(p.r + 1, p.r - 1, d)); });
  // the lake
  LAKE.level = 13.6;
  stamp(LAKE.x, LAKE.z, 75, (o, d) => { if (roadDist[o] < 9) return; const edge = LAKE.r + 9 * noise(X(o % N) / 26, X((o / N) | 0) / 26), t = d - edge, keep = smooth(9, 22, roadDist[o]); heights[o] = lerp(heights[o], t < 0 ? LAKE.level + Math.max(t * 0.16, -4) : Math.max(LAKE.level + t * 0.12, lerp(LAKE.level + t * 0.12, heights[o], smooth(0, 24, t))), keep); });

  // ---- collision grid ----
  const grid = new Map(), GC = 16, key = (i, j) => i * 4096 + j;
  const addSolid = (s) => { const e = s.r ?? Math.hypot(s.hw, s.hd); for (let i = Math.floor((s.x - e) / GC); i <= Math.floor((s.x + e) / GC); i++) for (let j = Math.floor((s.z - e) / GC); j <= Math.floor((s.z + e) / GC); j++) { const k = key(i + 500, j + 500); (grid.get(k) || grid.set(k, []).get(k)).push(s); } };
  const solidsNear = (x, z) => grid.get(key(Math.floor(x / GC) + 500, Math.floor(z / GC) + 500)) || [];

  // ---- houses ----
  const houses = [];
  const corners = (h, g = 0) => { const c = Math.cos(h.rot), q = Math.sin(h.rot); return [[1, 1], [1, -1], [-1, -1], [-1, 1]].map(([a, b]) => { const x = a * (h.w / 2 + g), z = b * (h.d / 2 + g); return [h.x + x * c + z * q, h.z - x * q + z * c]; }); };
  const apart = (a, b, gap) => { const A = corners(a, gap), B = corners(b); for (const r of [a.rot, b.rot]) for (const [ux, uz] of [[Math.cos(r), -Math.sin(r)], [Math.sin(r), Math.cos(r)]]) { let a0 = 1e9, a1 = -1e9, b0 = 1e9, b1 = -1e9; for (const [x, z] of A) { const t = x * ux + z * uz; a0 = Math.min(a0, t); a1 = Math.max(a1, t); } for (const [x, z] of B) { const t = x * ux + z * uz; b0 = Math.min(b0, t); b1 = Math.max(b1, t); } if (a1 < b0 || b1 < a0) return true; } return false; };
  for (const v of VILLAGES) {
    v.houses = []; const rr = rng(v.id.charCodeAt(0) * 31 + v.id.length), main = v.road, streets = [[main, v.i - 46, v.i + 46, 0], ...v.lanes.map((l, k) => [l, 3, l.n - 4, k + 1])];
    for (const [r, i0, i1, row] of streets) for (const side of [1, -1]) for (let q = i0; q <= i1;) {
      const i = r.closed ? (q + r.n) % r.n : clamp(q, 0, r.n - 1), [tx, tz] = r.tan(i), w = 5.2 + rr() * 3.4, d = 5 + rr() * 2.8, off = (r.half + (r.lane ? 0.75 : 2.5) + d / 2 + rr() * rr() * (r.lane ? 1.2 : 1.6)) * side; q += 1;
      if (v.houses.length >= 78 || rr() < 0.06) continue; const nx = -tz, nz = tx;
      const h = { x: r.x[i] + nx * off, z: r.z[i] + nz * off, w, d, floors: rr() < (row ? 0.5 : 0.4) ? 2 : 1, seed: rr(), village: v, row, side, rot: Math.atan2(-nx * side, -nz * side) };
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
  const squareDist = (x, z) => Math.min(...VILLAGES.map((v) => Math.hypot((v.plaza || v).x - x, (v.plaza || v).z - z)));
  const villageAt = (x, z) => VILLAGES.find((v) => Math.hypot(v.x - x, v.z - z) < v.radius);

  // ---- plants ----
  const plants = []; // [species, x, y, z, scale, hue]
  const SP = (s, x, z, scale, solid = 0.35, shade = 2.6) => { const y = heightAt(x, z), own = R(); if (s !== 'bougain' && Math.hypot(heightAt(x + 1.5, z) - heightAt(x - 1.5, z), heightAt(x, z + 1.5) - heightAt(x, z - 1.5)) > 3) return; /* nothing grows out of a cliff face */ plants.push([s, x, y, z, scale, own]); if (solid) addSolid({ x, z, r: solid * scale, tree: s, tall: scale }); if (shade) stamp(x, z, shade * scale * 1.5, (o, d) => { ao[o] = Math.max(ao[o], 0.75 * smooth(shade * scale * 1.5, shade * scale * 0.4, d)); }); };
  const slopeAt = (x, z) => Math.hypot(heightAt(x + 2, z) - heightAt(x - 2, z), heightAt(x, z + 2) - heightAt(x, z - 2)) / 4;
  const free = (x, z, road, house) => sample(roadDist, x, z) > road && sample(laneDist, x, z) > LANE + 0.7 && houses.every((h) => Math.abs(h.x - x) > 14 || Math.abs(h.z - z) > 14 || Math.hypot(h.x - x, h.z - z) > Math.max(h.w, h.d) * 0.62 + house) && plazas.every((p) => Math.hypot(p.x - x, p.z - z) > p.r + 1.5);
  const at = (x, z) => clamp(((z + HALF) / CELL) | 0, 0, N - 1) * N + clamp(((x + HALF) / CELL) | 0, 0, N - 1);
  const vil = Object.fromEntries(VILLAGES.map((v) => [v.id, v]));

  // fields first: lavender, sunflowers, vines
  const FIELDS = [
    { kind: 1, x: vil.levanda.x - 78, z: vil.levanda.z + 74, w: 62, d: 44, rot: 0.5 }, { kind: 1, x: vil.levanda.x + 66, z: vil.levanda.z + 92, w: 50, d: 40, rot: 0.2 }, { kind: 1, x: vil.levanda.x - 110, z: vil.levanda.z - 40, w: 34, d: 40, rot: -0.3 },
    { kind: 2, x: 145, z: 66, w: 70, d: 50, rot: 0.3 }, { kind: 2, x: 390, z: 95, w: 60, d: 44, rot: -0.3 }, { kind: 2, x: -520, z: 60, w: 54, d: 44, rot: 0.7 }, { kind: 2, x: 700, z: 90, w: 50, d: 40, rot: 0.2 },
    { kind: 3, x: 80, z: 265, w: 60, d: 60, rot: 0.2 }, { kind: 3, x: 130, z: -105, w: 60, d: 50, rot: 0.9 }, { kind: 3, x: -110, z: 255, w: 54, d: 50, rot: -0.2 }, { kind: 3, x: -330, z: -110, w: 56, d: 46, rot: 0.4 },
  ];
  const crops = [[], [], [], []];
  for (const f of FIELDS) { const c = Math.cos(f.rot), s = Math.sin(f.rot), gx = f.kind === 3 ? 2.4 : f.kind === 1 ? 0.8 : 1.5, gz = f.kind === 3 ? 3.4 : f.kind === 1 ? 1.75 : 1.8;
    for (let a = -f.w / 2; a < f.w / 2; a += gx) for (let b = -f.d / 2; b < f.d / 2; b += gz) { const jx = a + (R() - 0.5) * 0.3, x = f.x + jx * c + b * s, z = f.z - jx * s + b * c; if (sample(roadDist, x, z) < 7 || !free(x, z, 7, 3) || slopeAt(x, z) > 0.6 || (a / f.w) ** 4 + (b / f.d) ** 4 > 0.058) continue;
      const o = at(x, z); field[o] = f.kind; pave[o] = Math.max(pave[o], 0); crops[f.kind].push([x, heightAt(x, z), z, 0.8 + R() * 0.45, R(), f.rot]); }
    stamp(f.x, f.z, Math.max(f.w, f.d) * 0.75, (o) => { const x = X(o % N) - f.x, z = X((o / N) | 0) - f.z, a = x * c - z * s, b = x * s + z * c; if ((a / f.w) ** 4 + (b / f.d) ** 4 < 0.062 && roadDist[o] > 7) field[o] = f.kind; }); }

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
  for (let gx = -HALF + 60; gx < HALF - 60; gx += step) for (let gz = -HALF + 60; gz < HALF - 60; gz += step) {
    const x = gx + (R() - 0.5) * step * 1.1, z = gz + (R() - 0.5) * step * 1.1, h = heightAt(x, z); if (h < 1.7) continue;
    const d = coast(x, z), b = beachiness(x, z), sl = slopeAt(x, z), sheer = Math.max(...[0, 1, 2, 3, 4, 5].map((q) => Math.abs(heightAt(x + Math.cos(q * 1.047) * 3.5, z + Math.sin(q * 1.047) * 3.5) - h))); if (sl > 0.85 || sheer > 2.7 || !free(x, z, ROAD_HALF + 3.4, 1.5) || field[at(x, z)]) continue;
    if (Math.hypot(x - LAKE.x, z - LAKE.z) < LAKE.r + 12 && h < LAKE.level + 0.5) continue;
    const v = villageAt(x, z), k = R(), f = fbm(x / 130 + 11, z / 130 - 4, 3);
    if (b > 0.5 && d < 62) { if (h > 1.9 && d > 24 && k < 0.17) SP(k < 0.12 ? 'palm' : 'bush', x, z, 0.8 + R() * 0.5, k < 0.12 ? 0.3 : 0); continue; }
    if (v) { if (k < 0.16) SP({ santorini: 'bougain', lemon: 'lemon', harbour: 'olive', rose: 'oleander', stone: 'cypress', lavender: k < 0.08 ? 'cypress' : 'olive', olive: 'olive' }[v.style], x, z, 0.75 + R() * 0.4, 0.3); continue; }
    const olive = Math.hypot(x - vil.elia.x, z - vil.elia.z) < 190 || Math.hypot(x - vil.petra.x, z - vil.petra.z) < 170, lemon = Math.hypot(x - vil.limonia.x, z - vil.limonia.z) < 160;
    lush[at(x, z)] = 1;
    if (f > 0.06) { if (k < 0.62) SP(h > 62 ? 'pine' : k < 0.3 ? 'pine' : k < 0.54 ? 'oak' : 'cypress', x, z, 0.85 + R() * 0.55); else if (k < 0.8) SP('bush', x, z, 0.7 + R() * 0.6, 0, 1.3); }
    else if (olive && f > -0.2) { if (k < 0.34) SP('olive', x, z, 0.85 + R() * 0.4); else if (k < 0.38) SP('cypress', x, z, 0.8 + R() * 0.4); }
    else if (lemon && f > -0.2) { if (k < 0.3) SP('lemon', x, z, 0.85 + R() * 0.4); }
    else if (k < 0.07) SP(k < 0.018 ? 'oak' : k < 0.03 ? 'cypress' : k < 0.05 ? 'bush' : 'oleander', x, z, 0.7 + R() * 0.7, k < 0.03 ? 0.35 : 0, 1.6);
  }
  // rocks: in the hills, at the feet of cliffs, out at sea
  const rocks = [];
  for (let k = 0; k < 13000; k++) { const x = (R() - 0.5) * 1960, z = (R() - 0.5) * 1100 + spine((x)), d = coast(x, z); if (d < -46) continue; const b = beachiness(x, z), h = heightAt(x, z), foot = d < 3 && d > -13 && b < 0.4, shallow = d < -4 && b > 0.4 && R() < 0.12, sq = d > 8 ? slopeAt(x, z) : 0, sl = d > 8 && sq < 1.1 && (sq > 0.55 || R() < 0.03);
    if (!(foot || shallow || (sl && R() < 0.5))) continue; if (sample(roadDist, x, z) < 9 || !free(x, z, 9, 3)) continue; if (d > 8 && field[at(x, z)]) continue;
    const s = foot ? 1.2 + R() * R() * 4.2 : 0.5 + R() * R() * 1.7; const turn_ = R(); if (foot && h > 0.8 && slopeAt(x, z) > 1.1) continue; /* none may hang in the wall of a cliff */ rocks.push([x, h - s * 0.12, z, s, turn_]); if (s > 0.9 && (h > -1.2 || h + s * 0.66 > -0.8)) /* what lies deep under water stops nobody */ addSolid({ x, z, r: s * 0.75 }); }
  for (let k = 0; k < 46; k++) { const a = R() * TAU, [cx, cz] = shoreAt(a, -22 - R() * 60); if (beachiness(cx, cz) > 0.4) continue; for (let q = 0; q < 3; q++) { const o = [cx + (R() - 0.5) * 14, -3 - q, cz + (R() - 0.5) * 14, (q ? 3 : 7) + R() * 4, R()]; rocks.push(o); addSolid({ x: o[0], z: o[2], r: o[3] * 0.7 }); } }

  // sea walls along cliffs, lamps and benches in villages
  const walls = [], lamps = [], benches = [];
  for (let i = 0; i < coastRoad.n; i += 1) { const x0 = coastRoad.x[i], z0 = coastRoad.z[i], [tx, tz] = coastRoad.tan(i), sg = coast(x0 - tz * 6, z0 + tx * 6) < coast(x0 + tz * 6, z0 - tx * 6) ? 1 : -1, x = x0 - tz * 5.5 * sg, z = z0 + tx * 5.5 * sg, b = beachiness(x0, z0);
    if (b < 0.45 && sample(roadDist, x, z) > 5.0 && noise(i / 26, 9.1) > -0.32 && coastRoad.main[i] > 14 && sample(laneDist, x, z) > LANE + 1.2) { walls.push([x, coastRoad.y[i], z, Math.atan2(tx, tz), R()]); addSolid({ x, z, hw: 0.35, hd: 1.05, rot: Math.atan2(tx, tz) }); } }
  for (const v of VILLAGES) for (let s = -78; s <= 78; s += 26) { const r = v.road, i = ((v.i + (s >> 1)) % r.n + r.n) % r.n, [tx, tz] = r.tan(i), sd = (s / 26) & 1 ? 1 : -1, x = r.x[i] - tz * 5.6 * sd, z = r.z[i] + tx * 5.6 * sd; if (sample(roadDist, x, z) < 5 || sample(laneDist, x, z) < 3) continue; lamps.push([x, heightAt(x, z), z, Math.atan2(tz * sd, -tx * sd)]); addSolid({ x, z, r: 0.2 }); }

  // a zebra crossing by every square, where the road is clear of side roads
  const crossings = VILLAGES.map((v) => { const r = v.road; let i = v.i; for (const o of [2, -2, 4, -4, 6, -6, 9, -9, 12, -12]) { const k = (v.i + o + r.n) % r.n, [tx, tz] = r.tan(k), clear = [6.4, -6.4].every((u) => { const x = r.x[k] - tz * u, z = r.z[k] + tx * u; return !solidsNear(x, z).some((s) => Math.hypot(s.x - x, s.z - z) < (s.r ?? Math.max(s.hw, s.hd)) + 1) && Math.abs(heightAt(x, z) - r.y[k]) < 1.4; }); if (r.stop[k] > 16 && r.main[k] > 9 && clear) { i = k; break; } } (r.zebras ||= []).push(i); return { road: r, i, x: r.x[i], z: r.z[i], v, busy: false }; });

  // ---- beach life ----
  const beach = [];
  for (let k = 0, tries = 0; k < 130 && tries < 9000; tries++) { const a = R() * TAU, [x, z] = shoreAt(a, 13 + R() * 17); if (beachiness(x, z) < 0.72) continue; if (sample(roadDist, x, z) < 9 || sample(laneDist, x, z) < 6 || beach.some((q) => Math.hypot(q.x - x, q.z - z) < 8.5) || heightAt(x, z) < 0.7 || Math.max(slopeAt(x, z), slopeAt(x + 3, z), slopeAt(x - 3, z), slopeAt(x, z + 3), slopeAt(x, z - 3)) > 0.24) continue; /* nobody sunbathes on a rock face */
    // face the sea
    const g = 3, sx = coast(x - g, z) - coast(x + g, z), sz = coast(x, z - g) - coast(x, z + g); beach.push({ x, z, y: heightAt(x, z), rot: Math.atan2(sx, sz), seed: R(), k: k++ }); }

  // blurred lushness makes the forest floor
  { const t = new Float32Array(N * N); for (let pass = 0; pass < 2; pass++) for (const s of [1, N]) { t.set(lush); for (let o = 3 * N; o < N * N - 3 * N; o++) lush[o] = (t[o - 3 * s] + t[o - 2 * s] + t[o - s] + t[o] + t[o + s] + t[o + 2 * s] + t[o + 3 * s]) / (pass ? 7 : 3.4); } }
  const mask = new Uint8Array(N * N * 4), lane = new Uint8Array(N * N * 2), fieldT = new Float32Array(N * N * 4);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const o = j * N + i, l = heights[j * N + Math.max(i - 1, 0)], r = heights[j * N + Math.min(i + 1, N - 1)], u = heights[Math.max(j - 1, 0) * N + i], d = heights[Math.min(j + 1, N - 1) * N + i];
    mask[o * 4] = clamp(ao[o], 0, 1) * 255; mask[o * 4 + 1] = clamp(pave[o], 0, 1) * 255; mask[o * 4 + 2] = clamp(lush[o], 0, 1) * 255; mask[o * 4 + 3] = field[o] * 80;
    fieldT[o * 4] = heights[o]; fieldT[o * 4 + 1] = (r - l) / (2 * CELL); fieldT[o * 4 + 2] = (d - u) / (2 * CELL); fieldT[o * 4 + 3] = roadDist[o]; lane[o * 2] = clamp(laneDist[o] / 12, 0, 1) * 255; }

  const nearestRoad = (x, z) => { let best = null, bd = 1e9; for (const r of roads) for (let i = r.lane ? 6 : 0; i < r.n - (r.lane ? 6 : 0); i += 2) { const d = (r.x[i] - x) ** 2 + (r.z[i] - z) ** 2; if (d < bd) { bd = d; best = { road: r, i }; } } best.d = Math.sqrt(bd); return best; };
  // pools of evening light: everything that burns in the villages, on the same plan as the lanes
  const lights = lamps.map((l) => [l[0] + Math.sin(l[3]) * 0.6, l[2] + Math.cos(l[3]) * 0.6, 0.85, 7]);
  const kindle = () => { const g = new Float32Array(N * N); for (const [x, z, a, r] of lights) { const ci = (x / SIZE + 0.5) * N - 0.5, cj = (z / SIZE + 0.5) * N - 0.5, w = (r * 1.7) / CELL; for (let j = Math.max(0, Math.ceil(cj - w)); j <= Math.min(N - 1, cj + w); j++) for (let i = Math.max(0, Math.ceil(ci - w)); i <= Math.min(N - 1, ci + w); i++) { const d = Math.hypot(i - ci, j - cj) * CELL / r; g[j * N + i] += a * Math.exp(-d * d * 1.6); } } for (let o = 0; o < g.length; o++) if (g[o]) lane[o * 2 + 1] = 255 * (1 - Math.exp(-g[o])); };
  return { lights, kindle, heights, heightAt, roadDistAt: (x, z) => sample(roadDist, x, z), roadDist, laneDistAt: (x, z) => sample(laneDist, x, z), lane, junctions, mouth, segY, mask, fieldT, roads, houses, villages: VILLAGES, plazas, lookout, mid, lake: LAKE, plants, crops, rocks, walls, lamps, benches, beach, solidsNear, addSolid, crossings, islets, nearestRoad, slopeAt, coast, beachiness, villageAt, squareDist, vil };
}
