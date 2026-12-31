// Animals from a handful of soft shapes. One recipe per species, a few poses for all of them.
import { Mesher } from './engine.js';
import { TAU, lerp } from './util.js';
const INK = [0.13, 0.11, 0.13], WHITE = [0.98, 0.96, 0.92], PINK = [0.95, 0.62, 0.60];
export const KIND = {
  raccoon: { fur: [0.60, 0.57, 0.56], belly: [0.84, 0.81, 0.78], ears: 'round', mask: true, snout: 0.15, nose: INK, tail: 'ring' },
  cat: { fur: [0.95, 0.62, 0.30], belly: [1.0, 0.88, 0.72], ears: 'cat', stripes: [0.80, 0.42, 0.18], snout: 0.07, nose: PINK, whisk: 1, tail: 'thin' },
  greycat: { fur: [0.62, 0.65, 0.72], belly: [0.93, 0.93, 0.93], ears: 'cat', stripes: [0.45, 0.48, 0.56], snout: 0.07, nose: PINK, whisk: 1, tail: 'thin' },
  whitecat: { fur: [0.97, 0.94, 0.90], belly: [1, 1, 1], ears: 'cat', snout: 0.07, nose: PINK, whisk: 1, tail: 'thin' },
  dog: { fur: [0.93, 0.84, 0.69], belly: [0.99, 0.94, 0.85], ears: 'flop', shaggy: true, snout: 0.17, nose: INK, tongue: true, tail: 'puff' },
  rabbit: { fur: [0.67, 0.49, 0.36], belly: [0.88, 0.76, 0.62], ears: 'lop', snout: 0.08, nose: [0.75, 0.48, 0.44], tail: 'ball', teeth: true },
  bunny: { fur: [0.95, 0.91, 0.87], belly: [1, 1, 1], ears: 'long', snout: 0.08, nose: PINK, tail: 'ball', teeth: true },
  duck: { fur: [0.99, 0.97, 0.92], belly: [1, 0.99, 0.95], bill: [1.0, 0.66, 0.18], ears: '', tail: 'duck' },
  bear: { fur: [0.62, 0.43, 0.31], belly: [0.86, 0.70, 0.53], ears: 'round', snout: 0.13, pale: true, nose: INK, tail: 'ball' },
  panda: { fur: [0.97, 0.95, 0.92], belly: [1, 0.98, 0.95], ears: 'round', earCol: INK, limbs: [0.20, 0.18, 0.20], patch: true, snout: 0.11, nose: INK, tail: 'ball' },
  pig: { fur: [0.98, 0.72, 0.70], belly: [1, 0.83, 0.79], ears: 'pig', snout: 0.10, disc: true, nose: [0.93, 0.55, 0.56], tail: 'ball' },
  fox: { fur: [0.93, 0.50, 0.25], belly: [1, 0.94, 0.87], ears: 'cat', earCol: [0.30, 0.20, 0.18], snout: 0.18, pale: true, nose: INK, tail: 'brush' },
  otter: { fur: [0.52, 0.38, 0.29], belly: [0.86, 0.75, 0.61], ears: 'tiny', snout: 0.10, pale: true, nose: INK, whisk: 1, tail: 'thin' },
  hedgehog: { fur: [0.87, 0.71, 0.54], belly: [0.97, 0.88, 0.75], ears: 'tiny', spikes: [0.48, 0.36, 0.29], snout: 0.16, nose: INK },
  koala: { fur: [0.66, 0.68, 0.74], belly: [0.92, 0.91, 0.91], ears: 'big', snout: 0.08, bignose: true, nose: INK },
  frog: { fur: [0.52, 0.76, 0.38], belly: [0.91, 0.94, 0.68], ears: 'frog', snout: 0, nose: null },
};
/** A head round the origin, looking along +z. wear: glasses, scarf (kerchief), hat, closed (eyes) */
export function head(m, k, wear = {}, s = 1) {
  const R = 0.34; m.push(0, 0, 0, 0, 0, 0, s);
  const paint = (q) => { const x = q.x / R, y = q.y / R, z = q.z / R; if (k.mask && z <= 0.1) { const w = Math.abs(x) - 0.20 * (1 - Math.max(-y, 0)); if (w < 0 && y > -0.6) return [0.33, 0.30, 0.31]; if (y < -0.45) return [0.80, 0.77, 0.74]; } if (k.mask && z > 0.1) { const b = Math.abs(y - 0.04 + Math.abs(x) * 0.32); if (b < 0.25 && Math.abs(x) > 0.11) return [0.20, 0.17, 0.19]; if (y > 0.2 && y < 0.62) return Math.abs(x) < 0.12 ? [0.36, 0.32, 0.33] : [0.95, 0.93, 0.90]; if (y < -0.2) return [0.94, 0.91, 0.88]; }
    if (k.stripes && y > 0.3 && Math.sin(x * 17) > 0.35) return k.stripes; if (k.stripes && Math.abs(x) > 0.7 && Math.sin(y * 15) > 0.5) return k.stripes; if (k.pale && y < -0.12 && z > 0.2) return k.belly; return k.fur; };
  m.ball(0, 0, 0, R * 1.05, R * (k.bill ? 1.02 : 0.95), R * 0.96, k.fur, 2, 0.8, undefined, 26, paint);
  if (!k.bill && k.fur !== KIND.frog.fur) for (const sd of [1, -1]) m.ball(0.15 * sd, -0.12, 0.13, 0.17, 0.14, 0.17, k.mask || k.pale ? k.belly : k.fur, 2, 0.3, undefined, 10); // cheeks
  if (k.shaggy) for (let i = 0; i < 46; i++) { const a = i * 2.4, y = 0.98 - (i / 46) * 1.55, r = Math.sqrt(Math.max(1 - y * y, 0.02)), nx = Math.cos(a) * r, nz = Math.sin(a) * r; if (nz > 0.45 && y < 0.6) continue; const w = 0.93 + 0.07 * Math.sin(i * 5.1), low = 1 - 0.13 * (0.5 - y * 0.5); m.push(nx * R, y * R * 0.93, nz * R * 0.95); m.push(0, 0, 0, Math.atan2(nx, nz), -Math.asin(y) * 0.92); m.ball(0, -0.05, -0.01, 0.07, 0.15, 0.048, k.fur.map((v, q) => v * w * (q === 2 ? low : 1)), 2, 0.12, [0.13, 0, Math.sin(i * 3.3) * 0.5], 8); m.pop().pop(); } // locks of hair that hang and overlap
  if (k.spikes) for (let i = 0; i < 84; i++) { const a = i * 2.4, y = 1 - (i / 84) * 1.62, r = Math.sqrt(Math.max(1 - y * y, 0)); if (Math.sin(a) * r > 0.30) continue; m.push(Math.cos(a) * r * R, y * R, Math.sin(a) * r * R); const g = [Math.cos(a) * r, y, Math.sin(a) * r]; m.push(0, 0, 0, Math.atan2(g[0], g[2]), Math.acos(Math.max(-1, Math.min(1, y)))); m.cyl(0, 0.055, 0, 0.055, 0.004, 0.20, i % 3 ? k.spikes : k.spikes.map((v) => v * 1.28), 2, 0.4, undefined, 4); m.pop().pop(); }
  // muzzle
  if (k.bill) { m.ball(0, -0.05, R * 1.12, 0.15, 0.045, 0.22, k.bill, 11, 0.9, [0.08, 0, 0]); m.ball(0, -0.115, R * 1.02, 0.125, 0.035, 0.17, [0.95, 0.55, 0.15], 11, 0.8, [0.28, 0, 0]); }
  else { const sn = k.snout, mc = k.mask ? [0.95, 0.93, 0.90] : k.pale || k.shaggy ? k.belly : k.disc ? k.nose : k.belly; if (sn > 0) { if (k.disc) m.cyl(0, -0.06, R * 0.95 + 0.04, 0.12, 0.105, 0.14, mc, 0, 0.9, [Math.PI / 2, 0, 0], 14); else { m.ball(0, -0.09, R * 0.80 + sn * 0.35, 0.145, 0.11, 0.09 + sn * 0.7, mc, 2, 0.6, undefined, 14); }
      const nz = R * 0.80 + sn * 1.05 + 0.09; if (k.disc) for (const sd of [1, -1]) m.ball(0.04 * sd, -0.06, R * 0.95 + 0.115, 0.018, 0.028, 0.01, [0.70, 0.35, 0.38], 0, 0); else if (k.bignose) m.ball(0, -0.01, R + 0.04, 0.065, 0.10, 0.06, k.nose, 10, 0.5); else m.ball(0, -0.05, nz - 0.01, k.nose === INK ? 0.058 : 0.036, k.nose === INK ? 0.045 : 0.028, 0.035, k.nose, 10, 0.4, undefined, 10); }
    if (k.tongue) m.ball(0.02, -0.20, R * 0.92 + 0.05, 0.05, 0.025, 0.09, [0.95, 0.48, 0.50], 11, 0.4, [0.7, 0, 0], 8); m.tube([[-0.07, -0.16, R + 0.055], [0, -0.185, R + 0.075], [0.07, -0.16, R + 0.055]], 0.008, INK, 0, 0, 4); if (k.teeth) m.box(0, -0.20, R + 0.05, 0.05, 0.04, 0.015, WHITE, 0, 0); }
  // eyes
  const ex = k.bill ? 0.17 : 0.135, ez = R * (k.bill ? 0.80 : 0.87), ey = 0.05; if (k.patch) for (const sd of [1, -1]) m.ball(ex * sd * 1.1, 0.02, ez - 0.03, 0.09, 0.105, 0.05, INK, 2, 0, [0, 0, 0.5 * sd]);
  for (const sd of [1, -1]) { if (k.ears === 'frog') { m.ball(0.17 * sd, 0.28, 0.13, 0.115, 0.115, 0.115, k.fur, 11, 0.7); m.ball(0.17 * sd, 0.30, 0.20, 0.07, 0.075, 0.06, INK, 10, 0.2); continue; } if (wear.closed) m.tube([[(ex - 0.05) * sd, ey, ez + 0.015], [ex * sd, ey - 0.03, ez + 0.03], [(ex + 0.05) * sd, ey, ez]], 0.012, INK, 0, 0, 4); else { if (k.mask) m.ball(ex * sd, ey, ez - 0.012, 0.062, 0.064, 0.05, [0.36, 0.28, 0.24], 0, 0, undefined, 10); m.ball(ex * sd, ey, ez, 0.052, 0.060, 0.050, INK, 10, 0.2, undefined, 10); } }
  if (!k.mask && !k.patch) { const c = k.fur.map((v, i) => v * 0.45 + [0.98, 0.50, 0.50][i] * 0.55); for (const sd of [1, -1]) m.ball(0.235 * sd, k.bill ? -0.07 : -0.055, R * (k.bill ? 0.70 : 0.745), 0.052, 0.036, 0.045, c, 0, 0, [0, 0.75 * sd, 0], 9); } // rosy cheeks
  if (wear.closed && k.bill) m.ball(0, -0.2, R, 0.05, 0.03, 0.05, PINK, 0, 0);
  if (k.whisk) for (const sd of [1, -1]) for (const q of [0.05, 0, -0.05]) m.tube([[0.10 * sd, -0.09 + q * 0.5, R], [0.24 * sd, -0.08 + q * 1.3, R - 0.01], [0.38 * sd, -0.10 + q * 2.2, R - 0.10]], 0.004, WHITE, 0, 0, 3);
  // ears
  const ec = k.earCol || k.fur; for (const sd of [1, -1]) { const e = k.ears; if (e === 'round') { m.ball(0.23 * sd, 0.27, -0.02, 0.115, 0.125, 0.055, ec, 2, 0.8); m.ball(0.23 * sd, 0.265, 0.025, 0.07, 0.08, 0.03, k.mask ? WHITE : k.earCol ? ec : k.belly, 2, 0); }
    if (e === 'big') { m.ball(0.34 * sd, 0.17, 0, 0.18, 0.18, 0.07, ec, 2, 0.8); m.ball(0.35 * sd, 0.16, 0.045, 0.12, 0.12, 0.04, WHITE, 2, 0); } if (e === 'tiny') m.ball(0.25 * sd, 0.21, 0, 0.055, 0.055, 0.035, ec, 2, 0.6);
    if (e === 'cat') { m.push(0.20 * sd, 0.29, -0.01, 0, 0, -0.32 * sd); m.cyl(0, 0.05, 0, 0.115, 0.008, 0.27, ec, 2, 0.9, undefined, 4); m.cyl(0, 0.035, 0.042, 0.075, 0.005, 0.19, PINK, 2, 0, undefined, 4); m.pop(); }
    if (e === 'pig') { m.push(0.20 * sd, 0.28, 0.06, 0, 0.7, -0.4 * sd); m.cyl(0, 0.04, 0, 0.09, 0.01, 0.2, ec, 0, 0.9, undefined, 5); m.pop(); }
    if (e === 'flop') { m.push(0.33 * sd, 0.19, -0.03, 0, 0, 0.42 * sd); m.ball(0, -0.15, 0, 0.085, 0.25, 0.14, [k.fur[0] * 0.90, k.fur[1] * 0.80, k.fur[2] * 0.68], 2, 0.8); m.pop(); }
    if (e === 'lop') { m.push(0.20 * sd, 0.27, -0.10); if (!m.part) m.begin(3); m.ball(0.02 * sd, 0.05, 0, 0.09, 0.11, 0.08, ec, 2, 0.8, undefined, 10); m.ball(0.12 * sd, -0.21, -0.05, 0.095, 0.33, 0.10, ec, 2, 0.9, [0, 0, 0.24 * sd]); m.ball(0.165 * sd, -0.22, -0.02, 0.06, 0.26, 0.08, [0.84, 0.62, 0.54], 2, 0, [0, 0, 0.13 * sd]); m.pop(); }
    if (e === 'long') { m.push(0.12 * sd, 0.30, -0.03, 0, -0.1, -0.16 * sd); m.ball(0, 0.22, 0, 0.075, 0.27, 0.045, ec, 2, 0.9); m.ball(0, 0.22, 0.03, 0.04, 0.20, 0.025, PINK, 2, 0); m.pop(); } }
  if (k.shaggy) for (let i = 0; i < 6; i++) m.ball(-0.12 + i * 0.05, 0.27 - Math.abs(i - 2.5) * 0.01, 0.20, 0.06, 0.09, 0.05, k.belly, 2, 0.3, [0.5, 0, 0.4 - i * 0.16], 7);
  // things to wear
  if (wear.glasses) { const c = wear.glasses; for (const sd of [1, -1]) { m.ball(0.145 * sd, 0.05, R * 0.96, 0.105, 0.10, 0.028, INK, 10, 0.6, [0, 0.12 * sd, 0], 16); m.torus(0.145 * sd, 0.05, R * 0.97, 0.105, 0.012, c, 7, 0.4, [0, 0.12 * sd, 0]); m.tube([[0.25 * sd, 0.06, R * 0.9], [0.36 * sd, 0.08, 0.05]], 0.010, c, 7, 0, 4); } m.tube([[-0.05, 0.07, R + 0.02], [0.05, 0.07, R + 0.02]], 0.012, c, 7, 0, 4); }
  if (wear.hat) { m.cyl(0, 0.27, -0.02, 0.44, 0.40, 0.035, wear.hat, 6, 0.9, [-0.08, 0, 0], 20); m.cyl(0, 0.38, -0.03, 0.25, 0.20, 0.2, wear.hat, 6, 0.8, [-0.08, 0, 0], 16); m.cyl(0, 0.31, -0.025, 0.258, 0.25, 0.06, wear.band || [0.85, 0.35, 0.30], 6, 0, [-0.08, 0, 0], 16); }
  if (wear.scarf) { m.ball(0, 0.035, -0.055, R * 1.13, R * 1.08, R * 1.0, wear.scarf, 6, 0.9, undefined, 24); for (let i = 0; i < 30; i++) { const a = i * 2.4, y = 0.97 - (i / 30) * 1.45, r = Math.sqrt(Math.max(1 - y * y, 0)), nx = Math.cos(a) * r, nz = Math.sin(a) * r; if (nz > 0.72) continue; m.push(nx * R * 1.13, 0.035 + y * R * 1.08, -0.055 + nz * R); m.push(0, 0, 0, Math.atan2(nx, nz), -Math.asin(y)); for (let p = 0; p < 5; p++) m.ball(Math.cos(p * 1.257) * 0.022, Math.sin(p * 1.257) * 0.022, 0.002, 0.017, 0.017, 0.006, i % 3 ? [0.88, 0.36, 0.40] : [0.40, 0.56, 0.80], 6, 0.1, undefined, 6); m.ball(0, 0, 0.005, 0.013, 0.013, 0.007, [0.98, 0.80, 0.34], 6, 0, undefined, 6); m.pop().pop(); } m.push(0, -0.13, -0.39, Math.PI, 0.25); m.at(0, 0.08, 0, tri(0.40, 0.30), wear.scarf, 6, 0.9); m.pop(); m.ball(0, -0.31, 0.16, 0.07, 0.05, 0.05, wear.scarf, 6, 0.6); for (const sd of [1, -1]) m.ball(0.10 * sd, -0.36, 0.17, 0.10, 0.045, 0.03, wear.scarf, 6, 0.6, [0, 0, -0.5 * sd]); }
  m.pop();
}
const limb = (k) => k.limbs || k.fur;
function tail(m, k, x, y, z) {
  m.push(x, y, z).begin(2);
  if (k.tail === 'ring') for (let i = 0; i < 6; i++) m.ball(0, 0.05 + i * 0.045, -0.08 - i * 0.10, 0.085 + 0.02 * Math.sin(i), 0.085, 0.08, i % 2 ? [0.24, 0.21, 0.22] : k.fur, 2, 0.4, undefined, 9);
  if (k.tail === 'thin') m.tube([[0, 0, 0], [0, 0.02, -0.25], [0, 0.18, -0.42], [0.06, 0.40, -0.40]], 0.045, k.fur, 2, 0.7, 7); if (k.tail === 'ball') m.ball(0, 0.04, -0.06, 0.09, 0.09, 0.09, k.belly, 2, 0.6, undefined, 9);
  if (k.tail === 'puff') { m.ball(0, 0.14, -0.10, 0.09, 0.2, 0.09, k.fur, 2, 0.6, [-0.6, 0, 0], 9); m.ball(0, 0.28, -0.20, 0.10, 0.12, 0.10, k.belly, 2, 0.5, undefined, 8); }
  if (k.tail === 'brush') { m.ball(0, 0.10, -0.22, 0.10, 0.11, 0.24, k.fur, 2, 0.7, [-0.4, 0, 0]); m.ball(0, 0.22, -0.44, 0.075, 0.08, 0.11, k.belly, 2, 0.4, [-0.4, 0, 0]); } if (k.tail === 'duck') m.ball(0, 0.05, -0.08, 0.10, 0.06, 0.16, k.fur, 2, 0.7, [0.6, 0, 0]);
  m.end().pop();
}
/** Sitting upright, feet forward. */
export function sit(m, k, wear = {}, arms = 'rest') {
  m.ball(0, 0.34, 0, 0.27, 0.36, 0.25, k.fur, 2, 0.8, undefined, 16, (q) => (q.z > 0.10 && Math.abs(q.x) < 0.17 ? k.belly : k.fur)); if (!wear.seated) tail(m, k, 0, 0.12, -0.2);
  for (const sd of [1, -1]) { m.ball(0.16 * sd, 0.10, 0.26, 0.10, 0.09, 0.22, k.bill ? k.fur : limb(k), 2, 0.7); m.ball(0.17 * sd, 0.14, 0.47, 0.085, 0.12, 0.06, k.bill || (k.limbs ? limb(k) : k.belly), k.bill ? 11 : 2, 0.7);
    if (arms === 'rest') { m.push(0.24 * sd, 0.52, 0.02).begin(sd > 0 ? 12 : 13); m.ball(0.03 * sd, -0.16, 0.10, 0.075, 0.21, 0.085, limb(k), 2, 0.7, [-0.7, 0, 0.25 * sd]); m.end().pop(); } if (arms === 'wheel') { m.ball(0.27 * sd, 0.44, 0.17, 0.08, 0.24, 0.085, limb(k), 2, 0.7, [-1.15, 0, 0.12 * sd]); m.ball(0.24 * sd, 0.50, 0.40, 0.065, 0.06, 0.065, k.mask ? INK : k.belly, 2, 0.6); }
    if (arms === 'hold') { m.ball(0.23 * sd, 0.42, 0.17, 0.075, 0.20, 0.08, limb(k), 2, 0.7, [-1.1, 0, -0.45 * sd]); m.ball(0.11 * sd, 0.50, 0.32, 0.065, 0.06, 0.065, k.limbs ? limb(k) : k.belly, 2, 0.5); } if (arms === 'behind') { m.push(0.25 * sd, 0.56, -0.02).begin(3); m.ball(0.13 * sd, 0.12, -0.04, 0.075, 0.2, 0.08, limb(k), 2, 0.7, [0, 0, -0.75 * sd]); m.ball(0.12 * sd, 0.30, -0.08, 0.075, 0.17, 0.08, limb(k), 2, 0.7, [0, 0, 0.85 * sd]); m.end().pop(); } }
  if (wear.bandana) { m.torus(0, 0.63, 0.0, 0.18, 0.055, wear.bandana, 6, 0.6, [Math.PI / 2 - 0.12, 0, 0]); m.push(0, 0.60, 0.17).begin(7); m.at(0, 0, 0.05, tri(0.36, 0.27), wear.bandana, 6, 0.8, null, [-0.32, 0, 0]); m.end().pop(); m.push(0.15, 0.63, -0.14).begin(7); m.at(0, 0, 0, tri(0.13, 0.30), wear.bandana, 6, 0.8, null, [0.9, 0.5, 0]); m.end().pop(); }
  if (wear.neck) { m.torus(0, 0.64, 0.0, 0.19, 0.075, wear.neck, 6, 0.7, [Math.PI / 2 - 0.1, 0, 0]); for (const sd of [1, 0.2]) { m.push(0.12 * sd - 0.03, 0.60, 0.21).begin(7); m.box(0.03, -0.17, 0.02, 0.12, 0.38, 0.03, wear.neck, 6, 0.7, [-0.16, 0, 0.16 * sd]); m.end().pop(); } }
  m.push(0, 0.92, 0.04).begin(1); head(m, k, wear); m.end().pop();
}
import * as THREE from 'three';
function tri(w, h) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-w / 2, 0, 0, w / 2, 0, 0, 0, -h, 0.02, w / 2, 0, -0.012, -w / 2, 0, -0.012, 0, -h, 0.008]), 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array([0, 0.3, 1, 0, 0.3, 1, 0, 0.3, 1, 0, 0.3, -1, 0, 0.3, -1, 0, 0.3, -1]), 3)); g.setIndex([0, 2, 1, 3, 5, 4]); return g; }
/** Lying in the sun on a towel, feet to the sea (+z). Towel colour comes from the instance. */
export function bather(k, wear) {
  const m = new Mesher(); m.box(0, 0.03, 0, 1.05, 0.05, 2.2, [-1, 0, 0], 6, 0.8); for (const z of [-0.8, -0.5, 0.5, 0.8]) m.box(0, 0.035, z, 1.06, 0.05, 0.13, WHITE, 6, 0); m.ball(0, 0.10, -0.85, 0.32, 0.09, 0.18, WHITE, 6, 0.6);
  m.push(0, 0.24, -0.02); m.ball(0, 0, 0, 0.28, 0.21, 0.42, k.fur, 2, 0.8, undefined, 16, (q) => (q.y > 0.05 && Math.abs(q.x) < 0.18 ? k.belly : k.fur)); for (const sd of [1, -1]) { m.ball(0.14 * sd, -0.06, 0.50, 0.095, 0.095, 0.26, limb(k), 2, 0.7, [0, 0.12 * sd, 0]); m.push(0.18 * sd, 0.0, 0.76).begin(3); m.ball(0, 0.05, 0, 0.08, 0.13, 0.055, k.bill || (k.limbs ? limb(k) : k.belly), k.bill ? 11 : 2, 0.7); m.end().pop(); m.ball(0.30 * sd, -0.02, -0.42, 0.075, 0.075, 0.20, limb(k), 2, 0.7, [0, -0.8 * sd, 0]); m.ball(0.27 * sd, 0.0, -0.66, 0.07, 0.07, 0.17, limb(k), 2, 0.7, [0, 0.9 * sd, 0]); }
  m.push(0, 0.15, -0.62, 0, -0.95).begin(1); head(m, k, wear); m.end().pop(); m.pop(); return m.build();
}
/** On two feet, one paw waving. Shirt colour comes from the instance. */
export function stand(k, wear = {}) {
  const m = new Mesher(); m.ball(0, 0.64, 0, 0.262, 0.34, 0.225, k.fur, 2, 0.7, undefined, 14); m.ball(0, 0.725, 0, 0.283, 0.30, 0.245, [-1, 0, 0], 6, 0.8, undefined, 16); // a shirt over the round belly, with a clean hem
  if (wear.sailor) for (const y of [-0.17, -0.07, 0.03, 0.13]) { const c = Math.sqrt(1 - (y / 0.30) ** 2) * 1.035; m.ball(0, 0.725 + y, 0, 0.283 * c, 0.020, 0.245 * c, WHITE, 6, 0, undefined, 14); } tail(m, k, 0, 0.45, -0.18);
  for (const sd of [1, -1]) { m.push(0.13 * sd, 0.42, 0).begin(sd > 0 ? 4 : 5); m.ball(0, -0.2, 0, 0.095, 0.22, 0.10, k.bill ? k.bill : limb(k), 2, 0.7); m.ball(0, -0.38, 0.06, 0.10, 0.055, 0.15, k.bill || (k.limbs ? limb(k) : k.belly), 2, 0.7); m.end().pop(); }
  if (wear.apron) { m.box(0, 0.52, 0.215, 0.34, 0.36, 0.05, WHITE, 6, 0.7, [0.08, 0, 0]); m.box(0, 0.70, 0.0, 0.53, 0.05, 0.47, WHITE, 6, 0.4); }
  if (wear.tray) { m.ball(0.31, 0.92, 0.12, 0.07, 0.19, 0.075, limb(k), 2, 0.7, [-0.7, 0, -0.35]); m.cyl(0.36, 1.10, 0.26, 0.27, 0.27, 0.025, [0.85, 0.87, 0.90], 7, 0.8, undefined, 16); m.cyl(0.28, 1.20, 0.22, 0.04, 0.05, 0.17, [1, 0.84, 0.38], 11, 0.5, undefined, 8); m.cyl(0.45, 1.20, 0.30, 0.04, 0.05, 0.17, [0.90, 0.36, 0.42], 11, 0.5, undefined, 8); m.ball(0.38, 1.15, 0.16, 0.09, 0.05, 0.07, [0.95, 0.75, 0.42], 0, 0.5, undefined, 7); }
  else { m.push(0.235, 0.83, 0.02).begin(12); m.ball(0.055, -0.20, 0.03, 0.075, 0.23, 0.08, limb(k), 2, 0.7, [-0.2, 0, 0.3]); m.end().pop(); }
  if (wear.basket || wear.tray) m.ball(-0.29, 0.62, 0.05, 0.075, 0.23, 0.08, limb(k), 2, 0.7, [-0.2, 0, -0.3]); else { m.push(-0.235, 0.83, 0.02).begin(13); m.ball(-0.055, -0.20, 0.03, 0.075, 0.23, 0.08, limb(k), 2, 0.7, [-0.2, 0, -0.3]); m.end().pop(); }
  if (wear.basket) { m.ball(-0.38, 0.36, 0.12, 0.17, 0.11, 0.13, [0.80, 0.62, 0.38], 9, 0.8); m.torus(-0.38, 0.43, 0.12, 0.13, 0.015, [0.68, 0.50, 0.30], 9, 0.5); for (let i = 0; i < 6; i++) m.ball(-0.46 + i * 0.032, 0.45 + (i % 2) * 0.03, 0.12 + (i % 3 - 1) * 0.05, 0.055, 0.055, 0.055, [[1, 0.8, 0.2], [0.95, 0.4, 0.35], [0.98, 0.62, 0.75]][i % 3], 11, 0.3, undefined, 7); }
  m.push(0, 1.22, 0.03).begin(1); head(m, k, wear); m.end().pop(); return m.build();
}
export function sitting(k, wear, arms) { const m = new Mesher(); sit(m, k, wear, arms); return m.build(); }
export function crab() { const m = new Mesher(), c = [0.95, 0.42, 0.30]; m.ball(0, 0.13, 0, 0.19, 0.10, 0.14, c, 11, 0.8); for (const sd of [1, -1]) { for (let i = 0; i < 3; i++) m.tube([[0.15 * sd, 0.12, -0.06 + i * 0.06], [0.28 * sd, 0.15, -0.09 + i * 0.09], [0.33 * sd, 0, -0.10 + i * 0.10]], 0.015, c, 0, 0.5, 4); m.push(0.17 * sd, 0.14, 0.09).begin(8); m.tube([[0, 0, 0], [0.09 * sd, 0.07, 0.07]], 0.02, c, 0, 0.5, 4); m.ball(0.10 * sd, 0.12, 0.09, 0.07, 0.085, 0.045, c, 11, 0.7); m.end().pop(); m.cyl(0.05 * sd, 0.24, 0.08, 0.01, 0.01, 0.08, c, 0, 0, undefined, 4); m.ball(0.05 * sd, 0.29, 0.08, 0.032, 0.036, 0.032, INK, 10, 0.2, undefined, 8); } return m.build(); }
export function turtle() { const m = new Mesher(), g = [0.56, 0.72, 0.42]; m.ball(0, 0.18, 0, 0.36, 0.22, 0.42, [0.60, 0.50, 0.32], 5, 0.9); m.ball(0, 0.12, 0, 0.39, 0.07, 0.45, [0.85, 0.78, 0.52], 0, 0.6); for (const [x, z] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) m.ball(x * 0.35, 0.07, z * 0.30, 0.17, 0.05, 0.10, g, 11, 0.7, [0, x * z * 0.5, 0], 9); m.push(0, 0.2, 0.46).begin(1); m.ball(0, 0.03, 0.06, 0.12, 0.11, 0.13, g, 11, 0.8); for (const sd of [1, -1]) m.ball(0.08 * sd, 0.07, 0.12, 0.028, 0.032, 0.028, INK, 10, 0.1, undefined, 8); m.end().pop(); return m.build(); }
export function seal(fur, belly) { const m = new Mesher(); m.ball(0, 0.27, -0.10, 0.32, 0.27, 0.70, fur, 11, 0.8, [-0.12, 0, 0], 16, (q) => (q.y < -0.06 ? belly : fur)); m.ball(0, 0.46, 0.44, 0.23, 0.30, 0.24, fur, 11, 0.6, [0.35, 0, 0], 14, (q) => (q.z > 0.08 ? belly : fur)); for (const sd of [1, -1]) { m.ball(0.34 * sd, 0.09, 0.28, 0.20, 0.04, 0.11, fur, 11, 0.7, [0, 0.5 * sd, -0.2 * sd]); m.ball(0.12 * sd, 0.14, -0.86, 0.09, 0.035, 0.20, fur, 11, 0.7, [0.2, -0.4 * sd, 0]); } m.push(0, 0.78, 0.54).begin(1); m.ball(0, 0, 0, 0.21, 0.20, 0.21, fur, 11, 0.8); m.ball(0, -0.05, 0.17, 0.10, 0.075, 0.08, belly, 11, 0.4); m.ball(0, 0, 0.235, 0.032, 0.025, 0.02, INK, 10, 0); for (const sd of [1, -1]) { m.ball(0.10 * sd, 0.05, 0.165, 0.040, 0.046, 0.035, INK, 10, 0, undefined, 9); for (const q of [0.02, -0.02]) m.tube([[0.06 * sd, -0.05, 0.23], [0.22 * sd, -0.05 + q * 2, 0.20]], 0.004, WHITE, 0, 0, 3); } m.end().pop(); return m.build(); }
export { INK, WHITE, PINK };
