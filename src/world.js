// The island as formulas: coastline, heights, roads, villages, plants and beach life. Everything else reads this.
import { TAU, clamp, lerp, smooth, rng, noise, fbm } from './util.js';

export const SIZE = 1600, N = 1024, CELL = SIZE / N, HALF = SIZE / 2, ROAD_HALF = 4.3;
const DEG = Math.PI / 180;
const bump = (a, c, w) => { let d = Math.abs(((a / DEG - c + 540) % 360) - 180); d /= w; return Math.exp(-d * d); };

export const VILLAGES = [
  { id: 'kalliste', name: 'Kallisti', sub: 'the white village on the cliff', style: 'santorini', at: 200, h: 30 },
  { id: 'limonia', name: 'Limonia', sub: 'where everything smells of lemons', style: 'lemon', at: 252 },
  { id: 'varka', name: 'Varka', sub: 'the little painted harbour', style: 'harbour', at: 320 },
  { id: 'rodini', name: 'Rodini', sub: 'the village of roses', style: 'rose', at: 22 },
  { id: 'petra', name: 'Petra', sub: 'warm stone and old cypresses', style: 'stone', at: 93 },
  { id: 'levanda', name: 'Levanda', sub: 'windmills over the lavender', style: 'lavender', x: -165, z: 85 },
  { id: 'elia', name: 'Elia', sub: 'olive trees by the quiet lake', style: 'olive', x: 195, z: -45 },
];
const LAKE = { x: 262, z: -95, r: 46, level: 0 };
const PEAK = { x: -35, z: -205, h: 104, r: 175 };

const RES = 4096, shape = new Float32Array(RES), slope = new Float32Array(RES), beachT = new Float32Array(RES), cliffT = new Float32Array(RES), roadD = new Float32Array(RES);
for (let i = 0; i < RES; i++) {
  const a = (i / RES) * TAU;
  shape[i] = 560 + 52 * Math.sin(2 * a + 0.6) + 34 * Math.sin(3 * a + 2.1) + 18 * Math.sin(5 * a + 0.3) - 74 * bump(a, 146, 23) - 62 * bump(a, 320, 12) - 34 * bump(a, 95, 12) - 26 * bump(a, 254, 13) + 34 * bump(a, 201, 14) + 26 * bump(a, 58, 12);
  beachT[i] = clamp(1.25 * (bump(a, 146, 30) + bump(a, 253, 15) + bump(a, 320, 15) + bump(a, 94, 16) + bump(a, 352, 8)) - 0.12, 0, 1);
  cliffT[i] = 15 + 17 * bump(a, 200, 16) + 12 * bump(a, 286, 14) + 14 * bump(a, 58, 16) + 5 * bump(a, 20, 12);
  roadD[i] = 25 + 20 * smooth(0.3, 0.9, beachT[i]) + 34 * bump(a, 200, 7) + 14 * bump(a, 22, 7) + 8 * bump(a, 146, 18);
}
for (let i = 0; i < RES; i++) slope[i] = (shape[(i + 1) % RES] - shape[(i + RES - 1) % RES]) / ((2 / RES) * TAU);
function polar(x, z) { let a = Math.atan2(z, x); if (a < 0) a += TAU; return ((a / TAU) * RES) % RES; }
const pick = (t, f) => { const i = f | 0, k = f - i; return t[i % RES] * (1 - k) + t[(i + 1) % RES] * k; };

/** Metres inland from the waterline (negative at sea). */
export function coast(x, z) {
  const f = polar(x, z), r = Math.hypot(x, z), s = pick(slope, f) / Math.max(r, 200);
  const near = smooth(220, 60, Math.abs(pick(shape, f) - r));
  return (pick(shape, f) - r) / Math.sqrt(1 + s * s) + near * (fbm(x / 95 + 3, z / 95, 3) * 24 + (1 - pick(beachT, f)) * fbm(x / 21, z / 21 + 8, 2) * 9);
}
export const beachiness = (x, z) => pick(beachT, polar(x, z));

function wildHeight(x, z) {
  const f = polar(x, z), d = coast(x, z), b = pick(beachT, f), hc = pick(cliffT, f);
  const beach = d < 0 ? Math.max(d < -32 ? -1.92 + (d + 32) * 0.12 : d * 0.06, -14) : d < 34 ? d * 0.068 : 2.3 + (Math.min(d, 110) - 34) * 0.05 + smooth(34, 70, d) * 2.2;
  const dc = d + fbm(x / 9, z / 9, 2) * 3;
  const cliff = d < -3 ? Math.max(-1.5 + (d + 3) * 0.28, -14) : lerp(-1.5, hc, smooth(-3, 6.5, dc) * 0.92 + 0.08 * smooth(4, 40, d));
  let h = lerp(cliff, beach, smooth(0.35, 0.75, b));
  h = lerp(h, 17, smooth(80, 290, d));
  if (d > 20) {
    const ramp = smooth(30, 210, d);
    h += ramp * (17 + 34 * fbm(x / 210 + 5.2, z / 210 - 1.7, 4) + 7 * fbm(x / 60, z / 60, 3));
    const p = Math.hypot(x - PEAK.x, z - PEAK.z) / PEAK.r;
    h += PEAK.h * Math.exp(-p * p * 2.1) * (1 + 0.16 * fbm(x / 45 + 9, z / 45, 3));
    const q = Math.hypot(x + 165, z - 85) / 120; h += 26 * Math.exp(-q * q * q);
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

export function buildWorld() {
  const R = rng(77);
  const heights = new Float32Array(N * N), roadDist = new Float32Array(N * N).fill(99), ao = new Float32Array(N * N), pave = new Float32Array(N * N), lush = new Float32Array(N * N), field = new Uint8Array(N * N);
  const X = (i) => (i + 0.5) * CELL - HALF;
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const x = X(i), z = X(j), r = Math.hypot(x, z); heights[j * N + i] = r > 790 ? -14 : wildHeight(x, z); }
  const sample = (a, x, z) => {
    const u = clamp((x + HALF) / CELL - 0.5, 0, N - 1.001), v = clamp((z + HALF) / CELL - 0.5, 0, N - 1.001), i = u | 0, j = v | 0, f = u - i, g = v - j, o = j * N + i;
    return (a[o] * (1 - f) + a[o + 1] * f) * (1 - g) + (a[o + N] * (1 - f) + a[o + N + 1] * f) * g;
  };
  const heightAt = (x, z) => sample(heights, x, z);

  // ---- roads ----
  const roads = [];
  const loop = [];
  for (let k = 0; k < 900; k++) { const f = (k / 900) * RES, a = (k / 900) * TAU, want = pick(roadD, f); let r = pick(shape, f) + 70; const c = Math.cos(a), s = Math.sin(a);
    while (r > 200 && coast(c * r, s * r) < want) r -= 1.5; loop.push([c * r, s * r]); }
  smoothPath(loop, true, 26);
  const addRoad = (pts, closed, name, pins = [], climb = 0) => {
    const p = resample(pts, closed, 2), n = p.length, h = p.map(([x, z]) => [Math.max(heightAt(x, z), 2.4)]);
    smoothPath(h, closed, closed ? 300 : 900);
    const y = h.map((v, i) => climb ? lerp(pins[0][1], climb, i / (n - 1)) : Math.max(v[0], 2.2));
    for (const [i0, want] of pins) { const i = i0 < 0 ? n + i0 : i0, d = want - y[i]; for (let k = 0; k < n; k++) y[k] += d * smooth(climb ? 1 : 95, 3, Math.abs(k - i)); }
    const road = { name, closed, n, x: Float32Array.from(p, (q) => q[0]), z: Float32Array.from(p, (q) => q[1]), y: Float32Array.from(y), fade: new Float32Array(n), index: roads.length };
    road.tan = (i) => { const a = closed ? (i + n - 1) % n : Math.max(i - 1, 0), b = closed ? (i + 1) % n : Math.min(i + 1, n - 1), dx = road.x[b] - road.x[a], dz = road.z[b] - road.z[a], l = Math.hypot(dx, dz) || 1; return [dx / l, dz / l]; };
    roads.push(road); return road;
  };
  const coastRoad = addRoad(loop, true, 'coast');
  const nearestOn = (road, x, z) => { let best = 0, bd = 1e9; for (let i = 0; i < road.n; i++) { const d = (road.x[i] - x) ** 2 + (road.z[i] - z) ** 2; if (d < bd) { bd = d; best = i; } } return best; };
  const onCoast = (deg) => { const f = (deg / 360) * 900 | 0; return nearestOn(coastRoad, loop[f][0], loop[f][1]); };
  const join = (deg) => { const i = onCoast(deg); return { i, p: [coastRoad.x[i], coastRoad.z[i]], y: coastRoad.y[i] }; };
  const A = join(207), B = join(14), C = join(263), D = join(100), E = join(337), MID = [22, 30];
  const west = addRoad(catmull([A.p, [-420, -95], [-300, 10], [-165, 62], [-70, 70], MID, [110, 8], [195, -22], [300, 10], [410, 60], B.p]), false, 'valley', [[0, A.y], [-1, B.y]]);
  const midI = nearestOn(west, ...MID), midY = west.y[midI];
  addRoad(catmull([C.p, [-175, -380], [-190, -230], [-120, -90], [-40, -30], MID]), false, 'west', [[0, C.y], [-1, midY]]);
  addRoad(catmull([D.p, [-10, 370], [40, 260], [-10, 160], MID]), false, 'south', [[0, D.y], [-1, midY]]);
  const elI = nearestOn(west, 205, -20), EL = [west.x[elI], west.z[elI]];
  addRoad(catmull([E.p, [352, -172], [275, -176], [205, -142], [188, -78], EL]), false, 'lake', [[0, E.y], [-1, west.y[elI]]]);
  // a road that winds up to the lookout
  const wr = roads[2], sI = nearestOn(wr, -180, -190), spiral = [[wr.x[sI], wr.z[sI]]];
  for (let k = 1; k <= 26; k++) { const t = k / 26, a = Math.atan2(spiral[0][1] - PEAK.z, spiral[0][0] - PEAK.x) - t * TAU * 1.42, r = lerp(142, 11, Math.pow(t, 0.9)); spiral.push([PEAK.x + Math.cos(a) * r, PEAK.z + Math.sin(a) * r]); }
  const up = addRoad(smoothPath(catmull(spiral), false, 6), false, 'lookout', [[0, wr.y[sI]]], heightAt(PEAK.x, PEAK.z) - 6);

  // fade lane paint where roads meet
  for (const r of roads) for (let i = 0; i < r.n; i++) { let m = 99; for (const q of roads) if (q !== r) for (let k = 0; k < q.n; k += 2) { const d = Math.hypot(q.x[k] - r.x[i], q.z[k] - r.z[i]); if (d < m) m = d; } r.fade[i] = smooth(5, 13, m); }

  // ---- villages ----
  const plazas = [];
  for (const v of VILLAGES) {
    const road = v.at !== undefined ? coastRoad : west;
    v.i = v.at !== undefined ? onCoast(v.at) : nearestOn(west, v.x, v.z);
    v.road = road; v.x = road.x[v.i]; v.z = road.z[v.i]; v.y = road.y[v.i];
    const [tx, tz] = road.tan(v.i); let nx = -tz, nz = tx;
    if (v.at !== undefined) { if (nx * v.x + nz * v.z > 0) { nx = -nx; nz = -nz; } } else if (v.id === 'elia') { if (nx * (LAKE.x - v.x) + nz * (LAKE.z - v.z) < 0) { nx = -nx; nz = -nz; } } else if (nz < 0) { nx = -nx; nz = -nz; }
    v.nx = nx; v.nz = nz; v.tx = tx; v.tz = tz; v.radius = 92;
    v.plaza = { x: v.x + nx * 20, z: v.z + nz * 20, r: 14, y: v.y + 0.15 };
    plazas.push(v.plaza);
  }
  const lookout = { x: PEAK.x, z: PEAK.z, r: 15, y: up.y[up.n - 1] + 0.1 }; plazas.push(lookout);
  const mid = { x: MID[0], z: MID[1], r: 15, y: midY }; plazas.push(mid);

  // ---- carve ----
  const wSum = new Float32Array(N * N), hSum = new Float32Array(N * N), wMax = new Float32Array(N * N);
  for (const r of roads) {
    const best = new Float32Array(N * N).fill(1e9), bh = new Float32Array(N * N), REACH = 26;
    for (let i = 0; i < (r.closed ? r.n : r.n - 1); i++) { const k = (i + 1) % r.n, ax = r.x[i], az = r.z[i], dx = r.x[k] - ax, dz = r.z[k] - az, L = dx * dx + dz * dz;
      const i0 = Math.max(0, ((Math.min(ax, r.x[k]) - REACH + HALF) / CELL) | 0), i1 = Math.min(N - 1, ((Math.max(ax, r.x[k]) + REACH + HALF) / CELL) | 0), j0 = Math.max(0, ((Math.min(az, r.z[k]) - REACH + HALF) / CELL) | 0), j1 = Math.min(N - 1, ((Math.max(az, r.z[k]) + REACH + HALF) / CELL) | 0);
      for (let j = j0; j <= j1; j++) for (let q = i0; q <= i1; q++) { const px = X(q) - ax, pz = X(j) - az, t = clamp((px * dx + pz * dz) / L, 0, 1), d = Math.hypot(px - dx * t, pz - dz * t), o = j * N + q; if (d < best[o]) { best[o] = d; bh[o] = lerp(r.y[i], r.y[k], t); } } }
    for (let o = 0; o < N * N; o++) { const d = best[o]; if (d > 1e8) continue; if (d < roadDist[o]) roadDist[o] = d;
      const w = smooth(ROAD_HALF + 18, ROAD_HALF + 2, d); if (w <= 0) continue; const k = Math.pow(w, 3) / (1 + d * d * 0.2) + 1e-6; wSum[o] += k; hSum[o] += k * bh[o]; wMax[o] = Math.max(wMax[o], w); }
  }
  for (let o = 0; o < N * N; o++) if (wMax[o] > 0) heights[o] = lerp(heights[o], hSum[o] / wSum[o], wMax[o]);
  const stamp = (x, z, r, fn) => { const i0 = clamp(((x - r + HALF) / CELL) | 0, 0, N - 1), i1 = clamp(((x + r + HALF) / CELL) | 0, 0, N - 1), j0 = clamp(((z - r + HALF) / CELL) | 0, 0, N - 1), j1 = clamp(((z + r + HALF) / CELL) | 0, 0, N - 1);
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const d = Math.hypot(X(i) - x, X(j) - z); if (d < r) fn(j * N + i, d); } };
  for (const p of plazas) stamp(p.x, p.z, p.r + 16, (o, d) => { const w = smooth(p.r + 15, p.r, d) * (1 - smooth(ROAD_HALF + 8, ROAD_HALF + 1, roadDist[o])); heights[o] = lerp(heights[o], p.y, w); pave[o] = Math.max(pave[o], smooth(p.r + 1, p.r - 1, d)); });
  // the lake
  LAKE.level = 13.6;
  stamp(LAKE.x, LAKE.z, 75, (o, d) => { if (roadDist[o] < 9) return; const edge = LAKE.r + 9 * noise(X(o % N) / 26, X((o / N) | 0) / 26), t = d - edge, keep = smooth(9, 22, roadDist[o]); heights[o] = lerp(heights[o], t < 0 ? LAKE.level + Math.max(t * 0.16, -4) : Math.max(LAKE.level + t * 0.12, lerp(LAKE.level + t * 0.12, heights[o], smooth(0, 24, t))), keep); });

  // ---- collision grid ----
  const grid = new Map(), GC = 16, key = (i, j) => i * 4096 + j;
  const addSolid = (s) => { const e = s.r ?? Math.hypot(s.hw, s.hd); for (let i = Math.floor((s.x - e) / GC); i <= Math.floor((s.x + e) / GC); i++) for (let j = Math.floor((s.z - e) / GC); j <= Math.floor((s.z + e) / GC); j++) { const k = key(i + 500, j + 500); (grid.get(k) || grid.set(k, []).get(k)).push(s); } };
  const solidsNear = (x, z) => grid.get(key(Math.floor(x / GC) + 500, Math.floor(z / GC) + 500)) || [];

  // ---- houses ----
  const houses = [];
  const fits = (h, gap) => houses.every((o) => Math.hypot(o.x - h.x, o.z - h.z) > (Math.max(o.w, o.d) + Math.max(h.w, h.d)) * 0.5 + gap) && plazas.every((p) => Math.hypot(p.x - h.x, p.z - h.z) > p.r + Math.max(h.w, h.d) * 0.5 + 0.5);
  for (const v of VILLAGES) {
    v.houses = []; const r = v.road, rr = rng(v.id.charCodeAt(0) * 31 + v.id.length);
    for (let row = 0; row < 5; row++) for (const side of [1, -1]) for (let s = -84; s <= 84; s += 5.5) {
      if (v.houses.length > 38) continue;
      if (Math.abs(s) > 84 - row * 9 || rr() < 0.12 + row * 0.05) continue;
      const i = ((v.i + Math.round((s + rr() * 3) / 2)) % r.n + r.n) % r.n, [tx, tz] = r.tan(i); let nx = -tz, nz = tx; if (nx * v.nx + nz * v.nz < 0) { nx = -nx; nz = -nz; }
      const w = 6 + rr() * 3.2, d = 5.5 + rr() * 2.6, off = (ROAD_HALF + 2.4 + d / 2 + row * 11.5 + rr() * 2) * side;
      const h = { x: r.x[i] + nx * off, z: r.z[i] + nz * off, w, d, floors: rr() < 0.42 ? 2 : 1, seed: rr(), village: v, row, side };
      if (coast(h.x, h.z) < (v.style === 'santorini' || v.style === 'rose' ? 9 : 24)) continue;
      if (sample(roadDist, h.x, h.z) < ROAD_HALF + 1.6 + d / 2) continue;
      if (Math.hypot(h.x - LAKE.x, h.z - LAKE.z) < LAKE.r + 16) continue;
      if (!fits(h, row === 0 ? 1.2 : 1.6)) continue;
      h.rot = Math.atan2(-nx * side, -nz * side) + (row ? (rr() - 0.5) * 0.24 : 0);
      let lo = 1e9, hi = -1e9; for (const a of [-1, 0, 1]) for (const b of [-1, 0, 1]) { const c = Math.cos(h.rot), q = Math.sin(h.rot), lx = a * w / 2, lz = b * d / 2, y = heightAt(h.x + lx * c + lz * q, h.z - lx * q + lz * c); lo = Math.min(lo, y); hi = Math.max(hi, y); }
      if (hi - lo > 6 || lo < 1.5) continue;
      h.y = lerp(lo, hi, 0.72); h.lo = lo; houses.push(h); v.houses.push(h);
      addSolid({ x: h.x, z: h.z, hw: w / 2 + 0.1, hd: d / 2 + 0.1, rot: h.rot });
    }
    for (const h of v.houses) stamp(h.x, h.z, 9, (o, d) => { pave[o] = Math.max(pave[o], smooth(9, 4.5, d) * 0.85); ao[o] = Math.max(ao[o], smooth(8, 3, d) * 0.5); });
  }
  const villageAt = (x, z) => VILLAGES.find((v) => Math.hypot(v.x - x, v.z - z) < v.radius);

  // ---- plants ----
  const plants = []; // [species, x, y, z, scale, hue]
  const SP = (s, x, z, scale, solid = 0.35, shade = 2.6) => { const y = heightAt(x, z); plants.push([s, x, y, z, scale, R()]); if (solid) addSolid({ x, z, r: solid * scale }); if (shade) stamp(x, z, shade * scale * 1.5, (o, d) => { ao[o] = Math.max(ao[o], 0.75 * smooth(shade * scale * 1.5, shade * scale * 0.4, d)); }); };
  const slopeAt = (x, z) => Math.hypot(heightAt(x + 2, z) - heightAt(x - 2, z), heightAt(x, z + 2) - heightAt(x, z - 2)) / 4;
  const free = (x, z, road, house) => sample(roadDist, x, z) > road && houses.every((h) => Math.abs(h.x - x) > 14 || Math.abs(h.z - z) > 14 || Math.hypot(h.x - x, h.z - z) > Math.max(h.w, h.d) * 0.62 + house) && plazas.every((p) => Math.hypot(p.x - x, p.z - z) > p.r + 1.5);
  const at = (x, z) => clamp(((z + HALF) / CELL) | 0, 0, N - 1) * N + clamp(((x + HALF) / CELL) | 0, 0, N - 1);
  const vil = Object.fromEntries(VILLAGES.map((v) => [v.id, v]));

  // fields first: lavender, sunflowers, vines
  const FIELDS = [
    { kind: 1, x: vil.levanda.x - 78, z: vil.levanda.z + 74, w: 62, d: 44, rot: 0.5 }, { kind: 1, x: vil.levanda.x + 66, z: vil.levanda.z + 92, w: 50, d: 40, rot: 0.2 }, { kind: 1, x: vil.levanda.x - 110, z: vil.levanda.z - 40, w: 34, d: 40, rot: -0.3 },
    { kind: 2, x: 105, z: 88, w: 60, d: 46, rot: 0.3 }, { kind: 2, x: 330, z: 118, w: 52, d: 40, rot: -0.4 }, { kind: 2, x: -345, z: -30, w: 40, d: 34, rot: 0.7 },
    { kind: 3, x: 60, z: 330, w: 56, d: 60, rot: 0.2 }, { kind: 3, x: 90, z: -110, w: 54, d: 46, rot: 0.9 }, { kind: 3, x: -70, z: 320, w: 44, d: 48, rot: -0.2 },
  ];
  const crops = [[], [], [], []];
  for (const f of FIELDS) { const c = Math.cos(f.rot), s = Math.sin(f.rot), gx = f.kind === 3 ? 2.4 : f.kind === 1 ? 0.8 : 1.5, gz = f.kind === 3 ? 3.4 : f.kind === 1 ? 1.75 : 1.8;
    for (let a = -f.w / 2; a < f.w / 2; a += gx) for (let b = -f.d / 2; b < f.d / 2; b += gz) { const jx = a + (R() - 0.5) * 0.3, x = f.x + jx * c + b * s, z = f.z - jx * s + b * c; if (sample(roadDist, x, z) < 7 || !free(x, z, 7, 3) || slopeAt(x, z) > 0.6 || (a / f.w) ** 4 + (b / f.d) ** 4 > 0.058) continue;
      const o = at(x, z); field[o] = f.kind; pave[o] = Math.max(pave[o], 0); crops[f.kind].push([x, heightAt(x, z), z, 0.8 + R() * 0.45, R(), f.rot]); }
    stamp(f.x, f.z, Math.max(f.w, f.d) * 0.75, (o) => { const x = X(o % N) - f.x, z = X((o / N) | 0) - f.z, a = x * c - z * s, b = x * s + z * c; if ((a / f.w) ** 4 + (b / f.d) ** 4 < 0.062 && roadDist[o] > 7) field[o] = f.kind; }); }

  // avenues along the roads
  for (const r of roads) for (let i = 4; i < r.n - 4; i += 1) {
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
    const d = coast(x, z), b = beachiness(x, z), sl = slopeAt(x, z); if (sl > 0.85 || !free(x, z, ROAD_HALF + 3.4, 1.5) || field[at(x, z)]) continue;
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
  for (let k = 0; k < 9000; k++) { const x = (R() - 0.5) * 1500, z = (R() - 0.5) * 1500, d = coast(x, z); if (d < -46) continue; const b = beachiness(x, z), h = heightAt(x, z), foot = d < 3 && d > -13 && b < 0.4, shallow = d < -4 && b > 0.4 && R() < 0.12, sl = d > 8 && (slopeAt(x, z) > 0.55 || R() < 0.03);
    if (!(foot || shallow || (sl && R() < 0.5))) continue; if (sample(roadDist, x, z) < 9 || !free(x, z, 9, 3)) continue; if (d > 8 && field[at(x, z)]) continue;
    const s = foot ? 1.2 + R() * R() * 4.2 : 0.5 + R() * R() * 1.7; rocks.push([x, h - s * 0.12, z, s, R()]); if (s > 0.9 && d > 0) addSolid({ x, z, r: s * 0.75 }); }
  for (let k = 0; k < 26; k++) { const a = R() * TAU, f = (a / TAU) * RES, r = pick(shape, f) + 34 + R() * 60; if (pick(beachT, f) > 0.5) continue; for (let q = 0; q < 3; q++) rocks.push([Math.cos(a) * r + (R() - 0.5) * 14, -3 - q, Math.sin(a) * r + (R() - 0.5) * 14, (q ? 3 : 7) + R() * 4, R()]); }

  // sea walls along cliffs, lamps and benches in villages
  const walls = [], lamps = [], benches = [];
  for (let i = 0; i < coastRoad.n; i += 1) { const x0 = coastRoad.x[i], z0 = coastRoad.z[i], [tx, tz] = coastRoad.tan(i), sg = coast(x0 - tz * 6, z0 + tx * 6) < coast(x0 + tz * 6, z0 - tx * 6) ? 1 : -1, x = x0 - tz * 5.5 * sg, z = z0 + tx * 5.5 * sg, b = beachiness(x0, z0);
    if (b < 0.45 && sample(roadDist, x, z) > 5.0 && noise(i / 26, 9.1) > -0.32 && coastRoad.fade[i] > 0.9) { walls.push([x, coastRoad.y[i], z, Math.atan2(tx, tz), R()]); addSolid({ x, z, hw: 0.35, hd: 1.05, rot: Math.atan2(tx, tz) }); } }
  for (const v of VILLAGES) for (let s = -78; s <= 78; s += 26) { const r = v.road, i = ((v.i + (s >> 1)) % r.n + r.n) % r.n, [tx, tz] = r.tan(i), sd = (s / 26) & 1 ? 1 : -1, x = r.x[i] - tz * 5.6 * sd, z = r.z[i] + tx * 5.6 * sd; if (sample(roadDist, x, z) < 5) continue; lamps.push([x, heightAt(x, z), z, Math.atan2(tz * sd, -tx * sd)]); addSolid({ x, z, r: 0.2 }); }

  // ---- beach life ----
  const beach = [];
  for (let k = 0, tries = 0; k < 92 && tries < 9000; tries++) { const a = R() * TAU, f = (a / TAU) * RES; if (pick(beachT, f) < 0.72) continue; const want = 13 + R() * 17; let r = pick(shape, f) + 40; while (coast(Math.cos(a) * r, Math.sin(a) * r) < want && r > 200) r -= 1; const x = Math.cos(a) * r, z = Math.sin(a) * r; if (sample(roadDist, x, z) < 9 || beach.some((q) => Math.hypot(q.x - x, q.z - z) < 8.5) || heightAt(x, z) < 0.7) continue;
    // face the sea
    const g = 3, sx = coast(x - g, z) - coast(x + g, z), sz = coast(x, z - g) - coast(x, z + g); beach.push({ x, z, y: heightAt(x, z), rot: Math.atan2(sx, sz), seed: R(), k: k++ }); }

  // blurred lushness makes the forest floor
  { const t = new Float32Array(N * N); for (let pass = 0; pass < 2; pass++) for (const s of [1, N]) { t.set(lush); for (let o = 3 * N; o < N * N - 3 * N; o++) lush[o] = (t[o - 3 * s] + t[o - 2 * s] + t[o - s] + t[o] + t[o + s] + t[o + 2 * s] + t[o + 3 * s]) / (pass ? 7 : 3.4); } }
  const mask = new Uint8Array(N * N * 4), fieldT = new Float32Array(N * N * 4);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const o = j * N + i, l = heights[j * N + Math.max(i - 1, 0)], r = heights[j * N + Math.min(i + 1, N - 1)], u = heights[Math.max(j - 1, 0) * N + i], d = heights[Math.min(j + 1, N - 1) * N + i];
    mask[o * 4] = clamp(ao[o], 0, 1) * 255; mask[o * 4 + 1] = clamp(pave[o], 0, 1) * 255; mask[o * 4 + 2] = clamp(lush[o], 0, 1) * 255; mask[o * 4 + 3] = field[o] * 80;
    fieldT[o * 4] = heights[o]; fieldT[o * 4 + 1] = (r - l) / (2 * CELL); fieldT[o * 4 + 2] = (d - u) / (2 * CELL); fieldT[o * 4 + 3] = roadDist[o]; }

  const nearestRoad = (x, z) => { let best = null, bd = 1e9; for (const r of roads) for (let i = 0; i < r.n; i += 2) { const d = (r.x[i] - x) ** 2 + (r.z[i] - z) ** 2; if (d < bd) { bd = d; best = { road: r, i }; } } best.d = Math.sqrt(bd); return best; };
  return { heights, heightAt, roadDistAt: (x, z) => sample(roadDist, x, z), roadDist, mask, fieldT, roads, houses, villages: VILLAGES, plazas, lookout, mid, lake: LAKE, plants, crops, rocks, walls, lamps, benches, beach, solidsNear, addSolid, nearestRoad, slopeAt, coast, beachiness, villageAt, vil };
}
