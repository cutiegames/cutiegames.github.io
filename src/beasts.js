// Animals on four feet, with shoulders, haunches, knees, hocks and hooves. Cute heads for the small ones, true ones for the herds.
import { Mesher } from './engine.js';
import { head } from './animals.js';
import { limb } from './skin.js';
const INK = [0.13, 0.11, 0.13], mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k), dark = (c, k) => c.map((v) => v * k);
/* along the body: place, height, width, depth (in lengths and widths of the animal) */
const BODY = {
  cow: [[-0.99, 0.26, 0.34, 0.40], [-0.90, 0.20, 0.72, 0.78], [-0.66, 0.12, 0.90, 0.92], [-0.30, -0.02, 1.02, 1.02], [0.08, -0.06, 1.04, 1.06], [0.42, 0.02, 0.92, 0.98], [0.72, 0.10, 0.74, 0.88], [0.93, 0.12, 0.50, 0.66]],
  slim: [[-0.98, 0.24, 0.36, 0.42], [-0.88, 0.18, 0.74, 0.78], [-0.62, 0.12, 0.90, 0.86], [-0.28, 0.08, 0.92, 0.84], [0.08, 0.00, 0.98, 0.96], [0.42, 0.00, 0.94, 1.02], [0.72, 0.06, 0.76, 0.92], [0.94, 0.14, 0.48, 0.66]],
  small: [[-0.98, 0.10, 0.44, 0.48], [-0.86, 0.10, 0.80, 0.84], [-0.56, 0.08, 0.98, 0.94], [-0.18, 0.06, 0.90, 0.84], [0.20, 0.02, 0.94, 0.94], [0.56, 0.02, 0.92, 0.98], [0.82, 0.08, 0.70, 0.80], [0.96, 0.12, 0.44, 0.54]],
};
export function quad(o) {
  const m = new Mesher(), { fur, belly = fur, L = 0.5, H = 0.55, W = 0.26, wool, kind = 'small' } = o, k = o.leg || 1, cy = H + W * 0.55, herd = kind !== 'small', bodyRows = BODY[kind === 'cow' ? 'cow' : herd ? 'slim' : 'small'];
  const under = (y) => mix(belly, fur, Math.min(1, Math.max(0, (y - cy + W * 0.55) / (W * 0.3))));
  const spot = (x, y, z) => Math.sin(z * 5.2 + 1.3 + 1.5 * Math.sin(y * 4.1 + x * 2.3)) + Math.sin(x * 6.1 + y * 3.7 + 0.6) * 0.8 + 0.25 * Math.sin(z * 15 + y * 11), blot = (x, y, z, c) => { const k = Math.min(1, Math.max(0, (spot(x, y, z) - 0.36) / 0.30)); return k <= 0 ? c : mix(c, o.spots, k * k * (3 - 2 * k)); }, coat = (x, y, z) => {  if (o.back) { const up = (y - cy) / W; if (up > 0.80 && Math.abs(x) < W * 0.42) return o.back; if (kind === 'donkey' && Math.abs(z - L * 0.52) < 0.05 && up > 0) return o.back; } return o.spots ? blot(x, y, z, under(y)) : under(y); };
  limb(m, bodyRows.map(([z, y, w, h]) => [0, cy + y * W, z * L, w * W, h * W * 0.98]), fur, { seg: herd ? 20 : 14, fine: herd ? 4 : 3, ink: 0.8, fn: (q) => coat(q.x, q.y, q.z) });
  if (wool) for (let i = 0; i < 74; i++) { const a = i * 2.4, z = -1 + ((i + 0.5) / 74) * 2, r = Math.sqrt(Math.max(1 - z * z * 0.92, 0.1)), w = 0.105 + 0.030 * Math.sin(i * 7.3); m.ball(Math.cos(a) * r * W * 0.98, cy + 0.03 + Math.sin(a) * r * W * 0.92, z * L * 1.0, w, w * 0.92, w, i % 5 === 0 ? mix(fur, belly, 0.8) : i % 3 ? fur : mix(fur, belly, 0.35), 2, 0.38, undefined, 7); }
  // legs: a and b are the same limb in front and behind
  const r = 0.055 * k, s = H / 0.55, FRONT = [[0.26, 0, 1.0, 1.5], [0.08, 0, 1.5, 2.3], [-0.16, 0.012, 1.3, 1.65], [-0.38, 0.006, 0.98, 1.08], [-0.50, 0.014, 1.08, 1.18], [-0.61, 0.004, 0.76, 0.82], [-0.80, 0, 0.68, 0.76], [-0.88, 0.008, 0.88, 0.98], [-0.93, 0.02, 0.86, 0.98]], HIND = [[0.28, 0.01, 1.1, 2.2], [0.08, 0.0, 1.65, 3.0], [-0.14, 0.012, 1.4, 2.2], [-0.33, -0.016, 0.98, 1.35], [-0.47, -0.058, 0.90, 1.30], [-0.58, -0.050, 0.74, 0.88], [-0.80, -0.022, 0.68, 0.76], [-0.88, -0.008, 0.88, 0.98], [-0.93, 0.008, 0.86, 0.98]];
  for (const [x, z, p] of [[1, 1, 4], [-1, 1, 5], [1, -1, 5], [-1, -1, 4]]) {
    const X = x * W * 0.56, Z = z * L * (z > 0 ? 0.60 : 0.66); m.push(X, H, Z).begin(p); const rows = z > 0 ? FRONT : HIND, thin = o.legs || fur, inward = (y) => -x * W * 0.10 * Math.min(1, Math.max(0, y + 0.1) * 3);
    limb(m, rows.map(([y, dz, w, d]) => [inward(y), y * H, dz * s, r * w, r * d]), fur, { ref: [0, 0, 1], seg: herd ? 9 : 8, fine: 2, ink: 0.6, fn: (q) => (q.y > -H * 0.2 ? (o.legs && !wool ? fur : wool ? (q.y > -H * 0.12 ? belly : thin) : coat(X + q.x, Math.max(H + q.y, cy - W * 0.25), Z + q.z)) : o.sock && q.y < -H * 0.62 ? o.sock : thin) });
    if (herd) limb(m, [[0, -H * 0.915, 0.016 * s, r * 0.94, r * 1.08], [0, -H * 0.955, 0.026 * s, r * 1.06, r * 1.26], [0, -H + 0.004, 0.034 * s, r * 1.14, r * 1.40]], o.hoof || INK, { ref: [0, 0, 1], seg: 8, fine: 1, mat: 11, ink: 0.4 });
    else { m.ball(0, -H + 0.034, 0.03, r * 1.12, 0.036, r * 1.5, o.hoof || o.sock || belly, 2, 0.5, undefined, 9); } m.end().pop();
  }
  if (kind === 'cow') { m.ball(0, cy - W * 0.98, -L * 0.42, 0.15, 0.10, 0.17, [0.99, 0.80, 0.76], 2, 0.5, undefined, 10); for (const [a, b] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) m.ball(0.07 * a, cy - W * 0.98 - 0.09, -L * 0.42 + 0.07 * b, 0.02, 0.045, 0.02, [0.97, 0.70, 0.67], 2, 0.3, undefined, 6); }
  // neck and head turn together
  const nk = o.neck || 0.1, ny = H + W * 1.1 + nk, nz = L * 0.9 + nk * 0.5, sy = H + W * 0.75, sz = L * 0.62; m.push(0, sy, sz).begin(1);
  const root = [0, cy + W * 0.16 - sy, L * 0.62 - sz], to = [0, ny - sy, nz - sz], deep = kind === 'cow' ? 1.12 : kind === 'donkey' ? 0.96 : 0.90, neckEnd = o.head ? 0.60 : 1;
  limb(m, [[0, root[1] - 0.02, root[2] - W * 0.25, W * 0.60, W * 0.74 * deep], [0, root[1] + (to[1] - root[1]) * 0.35, root[2] + (to[2] - root[2]) * 0.42, W * 0.50 * (o.head ? 1.1 : 1), W * 0.62 * deep], [0, root[1] + (to[1] - root[1]) * 0.72, root[2] + (to[2] - root[2]) * 0.72, W * 0.38 * (o.head ? 1.2 : 1), W * 0.46 * deep], [0, to[1] + (o.head ? -0.02 : 0), to[2] - (o.head ? 0.03 : 0), W * 0.33 * neckEnd * 1.2, W * 0.37 * neckEnd * 1.1]], fur, { ref: kind === 'cow' || nk < 0.15 ? [0, 1, 0] : [0, 0.5, -1], seg: 12, fine: 3, ink: 0.55, fn: (q) => (o.spots ? blot(q.x + 0.3, q.y + sy, q.z + sz, fur) : fur) });
  if (kind === 'cow') { limb(m, [[0, root[1] - W * 0.72, root[2] - 0.02, 0.025, 0.05], [0, root[1] - W * 0.62, root[2] + 0.18, 0.03, 0.12], [0, to[1] - 0.20, to[2] + 0.02, 0.022, 0.05]], belly, { seg: 7, ink: 0.4 }); }
  if (wool) for (let i = 0; i < 20; i++) { const a = i * 2.4, t = (i % 5) / 5, w = 0.085 + 0.015 * Math.sin(i * 5); m.ball(Math.cos(a) * W * (0.50 - 0.16 * t), root[1] + (to[1] - root[1]) * t + Math.sin(a) * W * 0.45, root[2] + 0.03 + (to[2] - root[2]) * t, w, w, w, i % 3 ? fur : mix(fur, belly, 0.4), 2, 0.38, undefined, 7); }
  if (o.bell) { const y = root[1] + (to[1] - root[1]) * 0.72, z = root[2] + (to[2] - root[2]) * 0.72, a = Math.atan2(to[1] - root[1], to[2] - root[2]), c = Math.cos(a), n = Math.sin(a), w = W * 0.38 + 0.012, h = W * 0.46 * deep + 0.012; limb(m, [[0, y - n * 0.024, z - c * 0.024, w * 1.03, h * 1.03], [0, y + n * 0.024, z + c * 0.024, w, h]], [0.62, 0.30, 0.22], { ref: kind === 'cow' || nk < 0.15 ? [0, 1, 0] : [0, 0.5, -1], seg: 12, fine: 1, mat: 6, ink: 0.5 }); const by = y - c * (h + 0.02) - 0.045, bz = z + n * (h + 0.02); m.cyl(0, by, bz, 0.052, 0.030, 0.085, [0.95, 0.76, 0.34], 7, 0.6, undefined, 9); m.ball(0, by - 0.045, bz, 0.016, 0.016, 0.016, [0.45, 0.33, 0.2], 7, 0.2, undefined, 6); }
  if (o.mane) { const n = 12; for (let i = 0; i < n; i++) { const t = i / (n - 1); m.ball(0, root[1] + (to[1] - root[1]) * (0.35 + 0.75 * t) + W * (0.50 - 0.18 * t), root[2] + (to[2] - root[2]) * (0.25 + 0.75 * t) - W * (0.30 + 0.02 * t), 0.026, 0.075, 0.06, o.mane, 2, 0.3, [-0.75, 0, 0], 7); } }
  m.push(0, ny - sy, nz - sz); if (o.head) head(m, o.head, o.wear, o.hs || 0.8); else trueHead(m, o, kind); m.end().pop().pop();
  // tail
  m.push(0, cy + W * (herd ? 0.56 : 0.35), -L * 0.95).begin(2); const tc = o.tailCol || fur, tr = o.tailR || 0.035;
  if (o.puff) m.ball(0, 0, -0.03, 0.085, 0.085, 0.085, o.puff, 2, 0.7, undefined, 9);
  else if (wool) limb(m, [[0, 0, 0.02, 0.05, 0.05], [0, -0.10, -0.07, 0.065, 0.06], [0, -0.24, -0.09, 0.03, 0.03]], belly, { ref: [0, 0, 1], seg: 8, ink: 0.5 });
  else if (o.brush) limb(m, [[0, -0.02, 0.03, 0.04, 0.04], [0, 0.02, -0.12, 0.075, 0.075], [0, 0.0, -0.28, 0.115, 0.11], [0, 0.05, -0.44, 0.085, 0.085], [0, 0.11, -0.54, 0.02, 0.02]], tc, { seg: 10, ink: 0.6, fn: (q) => (q.z < -0.39 ? [1, 0.97, 0.92] : tc) });
  else if (o.curl) limb(m, [[0, 0, 0.02, 0.03, 0.03], [0.05, 0.05, -0.05, 0.026, 0.026], [0.03, 0.11, -0.10, 0.023, 0.023], [-0.04, 0.09, -0.12, 0.02, 0.02], [-0.03, 0.03, -0.14, 0.012, 0.012]], tc, { seg: 7, ink: 0.5 });
  else if (o.tailUp) limb(m, herd ? [[0, -0.01, 0.03, 0.05, 0.035], [0, 0.07, -0.05, 0.055, 0.035], [0, 0.17, -0.09, 0.03, 0.02]] : [[0, -0.02, 0.03, tr * 1.2, tr * 1.2], [0, 0.06, -0.12, tr * 1.05, tr * 1.05], [0, 0.22, -0.18, tr, tr], [0, 0.35, -0.14, tr * 0.95, tr * 0.95], [0, 0.42, -0.06, tr * 0.6, tr * 0.6]], tc, { seg: 7, ink: 0.55, ref: [0, 0.4, 1] });
  else { const l = H * 0.92; limb(m, [[0, 0, 0.04, 0.045, 0.05], [0, -0.08, -0.05, 0.032, 0.034], [0, -l * 0.5, -0.075, 0.02, 0.022], [0, -l * 0.74, -0.075, 0.02, 0.022]], tc, { ref: [0, 0, 1], seg: 7, ink: 0.5 }); limb(m, [[0, -l * 0.70, -0.075, 0.022, 0.024], [0, -l * 0.84, -0.08, 0.05, 0.05], [0, -l * 1.02, -0.075, 0.008, 0.008]], o.tuft || dark(tc, 0.7), { ref: [0, 0, 1], seg: 7, ink: 0.5 }); }
  m.end().pop();
  if (o.pack) { for (const sd of [1, -1]) { m.rounded(sd * (W + 0.12), H + W * 0.7, -0.05, 0.24, 0.32, 0.46, 0.05, [0.80, 0.60, 0.36], 9, 0.8); for (let i = 0; i < 7; i++) m.ball(sd * (W + 0.12) + ((i % 2) - 0.5) * 0.12, H + W * 0.7 + 0.18, -0.22 + i * 0.055, 0.07, 0.07, 0.07, [[1, 0.80, 0.2], [0.98, 0.5, 0.6], [0.65, 0.5, 0.9]][i % 3], 0, 0.3, undefined, 7); } m.ball(0, H + W * 1.45, -0.05, W * 0.8, 0.06, 0.26, [0.88, 0.38, 0.33], 6, 0.6); }
  return m.build();
}
/** Along the face: place, height, half width, half height */
const FACE = {
  cow: [[-0.10, 0.06, 0.105, 0.115], [0.00, 0.045, 0.142, 0.145], [0.10, 0.02, 0.138, 0.140], [0.20, -0.025, 0.108, 0.115], [0.29, -0.065, 0.096, 0.092], [0.365, -0.090, 0.108, 0.088], [0.415, -0.100, 0.088, 0.066]],
  donkey: [[-0.10, 0.05, 0.090, 0.105], [0.00, 0.045, 0.118, 0.135], [0.10, 0.015, 0.112, 0.132], [0.20, -0.035, 0.084, 0.105], [0.31, -0.085, 0.076, 0.082], [0.39, -0.115, 0.088, 0.076], [0.44, -0.125, 0.068, 0.054]],
  goat: [[-0.09, 0.05, 0.085, 0.095], [0.00, 0.045, 0.112, 0.122], [0.09, 0.015, 0.104, 0.115], [0.18, -0.025, 0.076, 0.090], [0.27, -0.065, 0.062, 0.066], [0.33, -0.085, 0.058, 0.055]],
  sheep: [[-0.09, 0.04, 0.090, 0.095], [0.00, 0.035, 0.118, 0.124], [0.09, 0.005, 0.108, 0.118], [0.18, -0.045, 0.080, 0.092], [0.27, -0.090, 0.070, 0.070], [0.33, -0.110, 0.064, 0.056]],
};
function trueHead(m, o, kind) {
  const face = o.face || o.fur, muzzle = o.muzzle || face, rows = FACE[kind], end = rows[rows.length - 1][0], s = o.hs || 1; m.push(0, 0.02, 0.06, 0, 0, 0, s);
  const blaze = (q) => (o.blaze && Math.abs(q.x) < 0.045 + 0.02 * Math.sin(q.z * 20) && q.y > -0.02 ? o.blaze : q.z > end - 0.13 ? muzzle : o.cheek && Math.abs(q.x) > 0.04 && q.z > -0.02 ? o.cheek : face);
  limb(m, rows.map(([z, y, w, h]) => [0, y, z, w, h]), face, { seg: 16, fine: 3, ink: 0.7, fn: blaze });
  const nz = end - 0.005, ny = rows[rows.length - 1][1]; for (const sd of [1, -1]) {
    m.ball(rows[rows.length - 2][2] * 0.48 * sd, ny + 0.030, nz + 0.012, 0.013, 0.017, 0.013, mix(muzzle, INK, 0.75), 0, 0, [0, 0, 0.5 * sd], 7); m.tube([[0.004 * sd, ny - 0.028, nz + 0.02], [0.05 * sd, ny - 0.036, nz - 0.01], [0.075 * sd, ny - 0.018, nz - 0.07]], 0.005, mix(muzzle, INK, 0.55), 0, 0, 3);
    const ex = rows[2][2] * 0.90, ey = rows[2][1] + 0.040, ez = 0.085; if (o.eyeRing) m.ball((ex - 0.012) * sd, ey, ez, 0.040, 0.058, 0.058, o.eyeRing, 2, 0, undefined, 9); m.ball(ex * sd, ey, ez, 0.033, 0.041, 0.038, INK, 10, 0.2, undefined, 10); m.ball((ex + 0.022) * sd, ey + 0.016, ez + 0.020, 0.009, 0.011, 0.009, [1, 1, 1], 8, 0, undefined, 6);
    limb(m, [[(ex + 0.004) * sd, ey + 0.026, ez - 0.045, 0.012, 0.010], [(ex + 0.022) * sd, ey + 0.044, ez, 0.016, 0.012], [(ex + 0.002) * sd, ey + 0.026, ez + 0.044, 0.010, 0.008]], dark(o.spots && kind === 'cow' ? o.spots : face, 0.92), { seg: 6, fine: 2, ink: 0.3 });
    const long = o.longEar, tip = long ? [0.13 * sd, 0.42, -0.07] : [0.27 * sd, kind === 'cow' ? 0.045 : 0.0, -0.05], b = [0.075 * sd, 0.115, -0.045], mid = [(b[0] + tip[0]) / 2 + (long ? 0.02 : 0.01) * sd, (b[1] + tip[1]) / 2 + (long ? 0 : 0.028), (b[2] + tip[2]) / 2], ear = o.ear || (o.spots && kind === 'cow' ? o.spots : face), ref = long ? [-1 * sd, 0, 0.25] : [0, 1, 0];
    const leaf = (dz, k2, col, ink) => limb(m, [[b[0], b[1], b[2] + dz, 0.022 * k2, 0.016], [mid[0], mid[1], mid[2] + dz, 0.052 * k2, 0.014], [mid[0] * 0.4 + tip[0] * 0.6, mid[1] * 0.4 + tip[1] * 0.6, mid[2] + dz, 0.043 * k2, 0.012], [tip[0], tip[1], tip[2] + dz, 0.008, 0.006]], col, { ref: long ? [0, 0, 1] : ref, seg: 8, fine: 2, ink }); leaf(0, 1, ear, 0.6); if (!Mesher.low) { m.push(0, long ? 0 : 0.0, long ? 0.013 : 0.016); leaf(0, 0.6, mix(ear, [1, 0.76, 0.70], 0.7), 0); m.pop(); }
    if (o.horn) { const H = o.horn, C = [0.80, 0.74, 0.64], pts = H === 'cow' ? [[0.07, 0.14, -0.03, 0.030, 0.030], [0.15, 0.19, -0.03, 0.025, 0.025], [0.205, 0.27, 0.0, 0.017, 0.017], [0.20, 0.35, 0.03, 0.005, 0.005]] : H === 'long' ? [[0.045, 0.13, 0.01, 0.026, 0.034], [0.07, 0.28, -0.05, 0.022, 0.030], [0.10, 0.38, -0.18, 0.017, 0.022], [0.12, 0.38, -0.33, 0.010, 0.012], [0.125, 0.31, -0.42, 0.003, 0.003]] : [[0.045, 0.13, 0.0, 0.022, 0.028], [0.065, 0.24, -0.04, 0.018, 0.022], [0.085, 0.30, -0.13, 0.011, 0.013], [0.095, 0.30, -0.21, 0.003, 0.003]]; limb(m, pts.map(([x, y, z, w, d]) => [x * sd, y, z, w, d]), C, { ref: [0, 0, 1], seg: 7, fine: 3, mat: 11, ink: 0.55, fn: (q) => (Math.sin(q.y * 95 - q.z * 60) > 0.55 ? dark(C, 0.82) : q.y > 0.33 && H === 'cow' ? dark(C, 0.55) : C) }); }
  }
  if (o.wool) for (let i = 0; i < 9; i++) m.ball(Math.cos(i * 2.4) * 0.075 * Math.sqrt(i / 6), 0.145 + 0.02 * Math.cos(i * 1.9), -0.03 + Math.sin(i * 2.4) * 0.085 * Math.sqrt(i / 6), 0.062, 0.055, 0.062, o.fur, 2, 0.35, undefined, 7);
  if (o.beard) limb(m, [[0, ny - 0.03, nz - 0.07, 0.026, 0.026], [0, ny - 0.10, nz - 0.065, 0.024, 0.020], [0, ny - 0.19, nz - 0.045, 0.004, 0.004]], o.belly, { ref: [0, 0, 1], seg: 7, ink: 0.45 });
  if (o.mane) for (let i = 0; i < 5; i++) m.ball((i - 2) * 0.016, 0.15 - i % 2 * 0.012, 0.0 + i * 0.008, 0.022, 0.03, 0.07, o.mane, 2, 0.25, [0.7, 0, 0], 7);
  if (o.tuft && kind === 'cow') for (let i = 0; i < 7; i++) m.ball((i - 3) * 0.024, 0.165 - Math.abs(i - 3) * 0.008, 0.015 + (i % 2) * 0.018, 0.028, 0.030, 0.050, o.tuft, 2, 0.3, [0.6, 0, 0], 7);
  if (o.flowers) for (let i = 0; i < 7; i++) m.ball(Math.cos(i * 0.52) * 0.13, 0.185 + 0.02 * (i % 2), Math.sin(i * 0.52) * 0.09 - 0.03, 0.045, 0.045, 0.045, [[0.98, 0.45, 0.55], [1, 0.82, 0.3], [0.98, 0.96, 0.93]][i % 3], 0, 0.3, undefined, 7);
  m.pop();
}
