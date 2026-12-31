// Pelicans, the pride of a Greek harbour. They waddle over the jetty among the anglers and beg, preen, stretch their pouches, paddle about
// beyond the last boats and scoop for fish; now and then one takes off and rounds the bay low over the water, a few beats and a long glide.
import { Mesher, U } from './engine.js';
import { limb } from './skin.js';
import { TAU, clamp, wrapPi, smooth, lerp } from './util.js';

const { sin, cos, hypot, atan2, min, max, abs, PI, floor } = Math, W = [0.98, 0.95, 0.92], K = [0.20, 0.18, 0.22], BILL = [0.62, 0.70, 0.80], POUCH = [0.99, 0.72, 0.26], FACE = [0.98, 0.74, 0.66], FOOT = [0.97, 0.66, 0.42], EYE = [0.10, 0.07, 0.09];
/** Head with the great bill, looking along +z; bag: how far the pouch hangs. */
function crown(m, bag) {
  limb(m, [[0, 0.004, -0.095, 0.040, 0.042], [0, 0.014, -0.045, 0.074, 0.072], [0, 0.012, 0.025, 0.076, 0.070], [0, -0.004, 0.090, 0.050, 0.046]], W, { seg: 11, fine: 3, ink: 0.7, fn: (q) => (q.z > 0.022 && abs(q.x) > 0.028 ? FACE : W) });
  limb(m, [[0, 0.012, 0.080, 0.042, 0.020], [0, 0.000, 0.24, 0.034, 0.014], [0, -0.016, 0.44, 0.040, 0.012], [0, -0.026, 0.53, 0.030, 0.012], [0, -0.048, 0.565, 0.010, 0.016]], BILL, { seg: 8, fine: 3, mat: 11, ink: 0.6, fn: (q) => (q.z > 0.515 ? [0.93, 0.36, 0.26] : BILL) });
  limb(m, [[0, -0.022, 0.050, 0.036, 0.034], [0, -0.030 - bag * 0.4, 0.14, 0.046, 0.034 + bag * 0.5], [0, -0.034 - bag * 0.5, 0.26, 0.042, 0.026 + bag * 0.5], [0, -0.034 - bag * 0.15, 0.42, 0.034, 0.013 + bag * 0.1], [0, -0.034, 0.53, 0.018, 0.008]], POUCH, { seg: 9, fine: 3, mat: 11, ink: 0.6 });
  for (const d of [1, -1]) { m.ball(0.066 * d, 0.020, 0.040, 0.016, 0.019, 0.019, EYE, 10, 0, undefined, 8); m.ball(0.078 * d, 0.027, 0.047, 0.005, 0.006, 0.006, [1, 1, 1], 8, 0, undefined, 5); }
  for (let i = 0; i < 4; i++) limb(m, [[0, 0.050 - i * 0.012, -0.070, 0.012, 0.010], [(i - 1.5) * 0.020, 0.045 - i * 0.026, -0.17 - (i & 1) * 0.02, 0.003, 0.003]], W, { seg: 4, fine: 1, ink: 0.4 }); // the ruffled crest
}
function standing() {
  const m = new Mesher(), y = 0.45; limb(m, [[0, y - 0.03, -0.40, 0.055, 0.026], [0, y - 0.02, -0.28, 0.135, 0.095], [0, y, -0.08, 0.205, 0.180], [0, y + 0.035, 0.10, 0.190, 0.190], [0, y + 0.085, 0.23, 0.100, 0.120]], W, { seg: 14, fine: 3, ink: 0.8 });
  for (const d of [1, -1]) {
    limb(m, [[0.130 * d, y + 0.085, 0.14, 0.032, 0.070], [0.186 * d, y + 0.055, 0.03, 0.040, 0.122], [0.190 * d, y + 0.030, -0.13, 0.038, 0.118], [0.135 * d, y + 0.010, -0.31, 0.030, 0.070], [0.060 * d, y - 0.010, -0.47, 0.012, 0.024]], W, { seg: 10, fine: 3, ink: 0.7, fn: (q) => (q.z < -0.26 || (q.y < y - 0.045 && q.z < 0.02) ? K : W) });
    m.push(0.092 * d, y - 0.13, -0.02).begin(d > 0 ? 4 : 5); limb(m, [[0, 0.05, 0, 0.056, 0.064], [0, -0.06, 0.004, 0.034, 0.038]], W, { ref: [0, 0, 1], seg: 8, fine: 2, ink: 0.4 }); limb(m, [[0, -0.04, 0, 0.022, 0.024], [0, -0.30, 0.006, 0.019, 0.020]], FOOT, { ref: [0, 0, 1], seg: 6, fine: 1, ink: 0.5 });
    for (const a of [-0.46, 0, 0.46]) limb(m, [[0, -0.300, -0.01, 0.020, 0.014], [sin(a) * 0.10, -0.310, cos(a) * 0.10, 0.026, 0.009], [sin(a) * 0.165, -0.313, cos(a) * 0.165, 0.007, 0.006]], FOOT, { seg: 5, fine: 1, ink: 0.4 }); limb(m, [[0, -0.314, 0.01, 0.022, 0.004], [0, -0.314, 0.125, 0.066, 0.004]], [0.93, 0.58, 0.36], { seg: 6, fine: 1, ink: 0.3 }); m.end().pop();
  }
  /* the neck folds back in an S, the bill rests on it */
  m.push(0, y + 0.10, 0.19).begin(1); limb(m, [[0, -0.085, -0.060, 0.045, 0.055], [0, -0.03, -0.03, 0.094, 0.104], [0, 0.07, 0.045, 0.066, 0.078], [0, 0.18, 0.050, 0.048, 0.056], [0, 0.29, -0.010, 0.044, 0.050], [0, 0.375, -0.020, 0.046, 0.050], [0, 0.415, 0.015, 0.052, 0.050]], W, { ref: [0, 0.35, -1], seg: 10, fine: 4, ink: 0.7 }); m.push(0, 0.425, 0.050, 0, 0.30); crown(m, 0.055); m.pop(); m.end().pop(); return m.build();
}
function flying() {
  const m = new Mesher(); limb(m, [[0, 0.010, -0.46, 0.060, 0.016], [0, 0.005, -0.30, 0.120, 0.078], [0, 0, -0.06, 0.185, 0.160], [0, 0.005, 0.14, 0.160, 0.155], [0, 0.045, 0.27, 0.085, 0.110]], W, { seg: 13, fine: 3, ink: 0.7 }); limb(m, [[0, 0.03, 0.22, 0.085, 0.105], [0, 0.105, 0.30, 0.060, 0.064], [0, 0.120, 0.38, 0.054, 0.054]], W, { seg: 9, fine: 3, ink: 0.5 }); m.push(0, 0.125, 0.42, 0, 0.10); crown(m, 0.018); m.pop();
  for (const d of [1, -1]) {
    limb(m, [[0.060 * d, -0.06, -0.30, 0.024, 0.022], [0.060 * d, -0.05, -0.46, 0.018, 0.014], [0.065 * d, -0.05, -0.60, 0.052, 0.007]], FOOT, { seg: 6, fine: 1, ink: 0.4 }); m.push(0.13 * d, 0.07, 0.03).begin(6);
    limb(m, [[0, 0, 0.02, 0.190, 0.040], [0.28 * d, 0.055, 0.060, 0.205, 0.034], [0.62 * d, 0.070, 0.070, 0.195, 0.024], [0.98 * d, 0.045, 0.030, 0.165, 0.016], [1.26 * d, 0.020, -0.030, 0.110, 0.011]], W, { seg: 10, fine: 4, ink: 0.6, fn: (q) => (q.z < -0.055 + 0.015 * abs(q.x) || abs(q.x) > 0.98 ? K : W) });
    for (let i = 0; i < 6; i++) { const a = -0.66 + i * 0.24, x = 1.20 * d, l = 0.40 - abs(i - 3.1) * 0.035, z = -0.11 + i * 0.036; limb(m, [[x, 0.018, z, 0.032, 0.007], [x + d * cos(a) * l * 0.6, 0.040, z + sin(a) * l * 0.6, 0.027, 0.006], [x + d * cos(a) * l, 0.078, z + sin(a) * l, 0.005, 0.003]], K, { seg: 5, fine: 1, ink: 0.4 }); } m.end().pop();
  }
  return m.build();
}

const DECK = 1.012, SIZE = 1.12;
export function pelicans({ world, fly, geos }) {
  const v = world.villages.find((q) => q.jetty); if (!v) return; const [jx, jz, dx, dz] = v.jetty, any = Math.random, H = world.heightAt, level = (x, z) => (world.sea ? world.sea.level(x, z) : 0), at = (o, l) => [jx + dx * o - dz * l, jz + dz * o + dx * l], say = (k, x, z, q = 1) => { if (world.voices.length < 12) world.voices.push([k, x, z, q]); };
  geos.pelican = standing; geos.pelicanfly = flying;
  /* o runs out along the jetty, l across it; the open water where they swim begins beyond the last boat */
  const N = 5, all = Array.from({ length: N }, (_, i) => { const wet = i > 2, o = wet ? 29 + i * 1.7 : 6 + i * 6.3, l = wet ? (i - 3.5) * 5 : 0.3 * (i - 1), [x, z] = at(o, l); return { i, s: (i * 0.381) % 1, o, l, x, z, y: wet ? 0 : DECK, yaw: i * 2.1, v: 0, w: 0, wet, mode: wet ? 'swim' : 'stand', t: 3 + i * 4, act: '', a: 0, dip: 0, toss: 0, look: 0, ph: 0.01, pitch: 0, bank: 0, beat: 0 }; });
  const spare = (b, o, l) => all.every((c) => c === b || c.mode === 'fly' || hypot(c.o - o, c.l - l) > 0.95), ANGLERS = [[22, 1], [15, -1], [9, 1], [3, -1]];
  const aim = (b) => { for (let q = 0; q < 12; q++) { if (b.wet) { const o = 27 + any() * 12, l = (any() - 0.5) * 20, [x, z] = at(o, l); if (H(x, z) < -0.7 && spare(b, o, l)) return [o, l]; } else { const beg = any() < 0.55 && ANGLERS[(any() * 4) | 0], o = beg ? beg[0] + (any() < 0.5 ? 1.25 : -1.25) : 2 + any() * 21, l = beg ? beg[1] * 0.15 : (any() - 0.5) * 1.3; if (spare(b, o, l)) { b.beg = beg || null; return [o, l]; } } } return null; };
  /** a curve through points over the bay, walked by its length */
  const launch = (b, down) => {
    const P = [[b.x, b.y + 0.02, b.z]], put = (o, l, y) => { const [x, z] = at(o, l); P.push([x, max(y, H(x, z) + 1.6), z]); }, side = any() < 0.5 ? 1 : -1, far = 0.8 + any() * 0.5; let end;
    if (b.wet) { const f = [sin(b.yaw), cos(b.yaw)]; P.push([b.x + f[0] * 4, 0.55, b.z + f[1] * 4]); } else put(b.o + 4, b.l + side * 1.2, 1.9);
    if (!(down && any() < 0.45)) { put(38, side * 9, 1.7); put(38 + 26 * far, side * 34 * far, 2.6); put(44 + 34 * far, 4 * side, 4.6); put(40 + 18 * far, -side * 32 * far, 3.2); }
    if (down) { const o = 31 + any() * 6, l = (any() - 0.5) * 12; put(o + 7, l - side * 4, 1.3); put(o + 2.4, l - side * 1.2, 0.42); const [x, z] = at(o, l); P.push([x, 0, z]); end = [o, l, true]; } else { const o = 5 + any() * 15; put(o + 13, -side * 1.6, 2.9); put(o + 4, -side * 0.3, 1.75); const [x, z] = at(o, 0); P.push([x, DECK, z]); end = [o, 0, false]; }
    /* Catmull-Rom, cut fine */ const L = [], S = [0], n = P.length; for (let i = 0; i < n - 1; i++) { const a = P[max(i - 1, 0)], p = P[i], q = P[i + 1], c = P[min(i + 2, n - 1)]; for (let k = 0; k < 24; k++) { const u = k / 24, u2 = u * u, u3 = u2 * u; L.push([0, 1, 2].map((j) => 0.5 * (2 * p[j] + (q[j] - a[j]) * u + (2 * a[j] - 5 * p[j] + 4 * q[j] - c[j]) * u2 + (3 * p[j] - a[j] - 3 * q[j] + c[j]) * u3))); } } L.push(P[n - 1]); for (let i = 1; i < L.length; i++) S.push(S[i - 1] + hypot(L[i][0] - L[i - 1][0], L[i][1] - L[i - 1][1], L[i][2] - L[i - 1][2]));
    b.path = { L, S, end, k: 0, d: 0, all: S[S.length - 1] }; b.mode = 'fly'; b.v = 1.6; b.w = 0; b.flap = 3; b.act = ''; say('flap', b.x, b.z, 0.9); if (b.wet && world.splashes) world.splashes.push([b.x, b.z, 0.22]);
  };
  const live = (b, dt, t, van, cam) => {
    const night = U.uNight.value > 0.45, near = hypot(van.x - b.x, van.z - b.z); b.t -= dt;
    if (b.mode === 'fly') {
      const p = b.path, left = p.all - p.d, want = left < 9 ? lerp(p.end[2] ? 3.4 : 1.5, 6.4, smooth(0, 9, left)) : 7.4; b.v += (want - b.v) * min(1, dt * 1.6); p.d = min(p.d + b.v * dt, p.all); while (p.k < p.S.length - 2 && p.S[p.k + 1] < p.d) p.k++; const A = p.L[p.k], B = p.L[p.k + 1], u = clamp((p.d - p.S[p.k]) / (p.S[p.k + 1] - p.S[p.k] || 1), 0, 1), was = b.yaw, C = p.L[min(p.k + 5, p.L.length - 1)]; b.x = lerp(A[0], B[0], u); b.z = lerp(A[2], B[2], u); b.y = lerp(A[1], B[1], u); if (left > 0.6) b.yaw += wrapPi(atan2(C[0] - b.x, C[2] - b.z) - b.yaw) * min(1, dt * 4);
      if (p.end[2] || left > 12) b.y = max(b.y, level(b.x, b.z) + 0.10); const turn = dt ? wrapPi(b.yaw - was) / dt : 0; b.bank += (clamp(-turn * 0.75, -0.7, 0.7) - b.bank) * min(1, dt * 3); const rise = (B[1] - A[1]) / (hypot(B[0] - A[0], B[2] - A[2]) || 1), flare = smooth(5.5, 0.6, left); b.pitch += (clamp(-rise * 0.8, -0.3, 0.3) * (1 - flare) - 0.50 * flare - b.pitch) * min(1, dt * 5);
      /* a few deep beats, then a long glide; hard work at the start and at the end */ b.flap -= dt; if (b.flap < -2.6 - b.s) b.flap = 1.5 + any() * 1.2; const amp = max(p.d < 12 ? 1 : 0, flare > 0.05 ? 0.9 : 0, b.flap > 0 ? 0.62 : 0); b.beat += (amp - b.beat) * min(1, dt * 4);
      if (left < 0.02) { b.mode = p.end[2] ? 'swim' : 'stand'; b.wet = p.end[2]; b.o = p.end[0]; b.l = p.end[1]; b.path = null; b.t = 3 + any() * 4; b.goal = null; b.v = b.wet ? 1.3 : 0.5; b.bank = 0; b.act = ''; b.fold = 1; if (b.wet && world.splashes && hypot(cam.x - b.x, cam.z - b.z) < 160) world.splashes.push([b.x, b.z, 0.5]); } return;
    }
    b.fold = max(0, (b.fold || 0) - dt * 2); const alarm = !b.wet && ((near < 3.2 && abs(van.v || 0) > 1.5) || (U.uHonk.value.w < 0.6 && near < 22)); if (alarm) { launch(b, any() < 0.6); return; }
    if (b.act) { b.a += dt; if (b.a > b.T) { b.act = ''; b.t = max(b.t, 0.6 + any() * 2); } }
    if (!b.act && !b.goal && b.t < 0) { const r = any(), start = (n, T) => { b.act = n; b.a = 0; b.T = T; }; if (b.wet) { if (!night && r < 0.10 && all.filter((c) => c.mode === 'fly').length < 2) { launch(b, any() < 0.35); return; } if (r < 0.52) start('scoop', 3.4); else if (r < 0.62) start('preen', 5); else b.goal = aim(b); } else if (night) { start('sleep', 25 + any() * 30); } else if (r < 0.07 && all.filter((c) => c.mode === 'fly').length < 2) { launch(b, any() < 0.55); return; } else if (r < 0.27) start('preen', 5 + any() * 4); else if (r < 0.42) start('yawn', 2.6); else b.goal = aim(b); b.t = 1.5 + any() * 5; }
    let go = 0, dip = b.wet ? 0.05 : 0, toss = 0, look = 0.55 * sin(t * 0.37 + b.i * 2.2) * smooth(0.2, 0.8, abs(sin(t * 0.21 + b.i))), want = b.yaw;
    if (b.goal) { const [gx, gz] = at(...b.goal), l = hypot(gx - b.x, gz - b.z); want = atan2(gx - b.x, gz - b.z); const on = abs(wrapPi(want - b.yaw)) < 0.7 ? 1 : 0.15, o2 = b.o + (b.goal[0] - b.o) * min(1, 0.8 / l), l2 = b.l + (b.goal[1] - b.l) * min(1, 0.8 / l), free = spare(b, o2, l2) || l < 0.8; go = free ? on * (b.wet ? 0.62 : 0.42) * smooth(0, 0.5, l + 0.1) : 0; b.stuck = free ? 0 : (b.stuck || 0) + dt; look *= 0.3; if (l < 0.18 || b.stuck > 1.4) { b.goal = null; b.stuck = 0; b.t = b.beg ? 4 + any() * 5 : 1 + any() * 4; b.hope = b.beg; } }
    else if (b.hope && !b.wet) { /* begging: eyes on the angler, bill up a little, now and then a hopeful wag */ const [ax, az] = at(b.hope[0], b.hope[1]); want = atan2(ax - b.x, az - b.z); toss = 0.18 + 0.10 * max(0, sin(t * 3.1 + b.i)); look = 0.12 * sin(t * 1.7); if (b.act || b.t < 0.05) b.hope = null; }
    if (b.act === 'scoop') { const a = b.a; dip = 0.92 * smooth(0, 0.35, a) * smooth(1.35, 0.95, a); toss = 0.62 * smooth(1.5, 1.95, a) * smooth(3.2, 2.7, a) * (1 + 0.10 * sin(a * 17)); look = 0; go = 0.35 * smooth(0, 0.3, a) * smooth(1.3, 0.8, a); if (a > 0.24 && !b.hit) { b.hit = true; if (world.splashes && hypot(cam.x - b.x, cam.z - b.z) < 90) world.splashes.push([b.x + sin(b.yaw) * 0.7, b.z + cos(b.yaw) * 0.7, 0.16]); } } else b.hit = false;
    if (b.act === 'preen') { const u = smooth(0, 0.6, b.a) * smooth(b.T, b.T - 0.6, b.a), sd = b.s > 0.4 ? 1 : -1; look = 2.25 * sd * u; dip = 0.34 * u + 0.07 * u * max(0, sin(t * 11)) * step(sin(t * 1.3)); }
    if (b.act === 'yawn') { const u = smooth(0, 0.7, b.a) * smooth(b.T, b.T - 0.7, b.a); toss = 0.85 * u; look *= 1 - u; }
    if (b.act === 'sleep') { const u = smooth(0, 1.5, b.a) * smooth(b.T, b.T - 1.5, b.a); look = 2.5 * u * (b.i & 1 ? 1 : -1); dip = 0.40 * u + 0.01 * sin(t * 1.4); }
    const e = 1 - Math.exp(-dt * 9); b.dip += (dip - b.dip) * e; b.toss += (toss - b.toss) * e; b.look += (look - b.look) * (1 - Math.exp(-dt * 5)); b.w += (clamp(wrapPi(want - b.yaw) * 2, -1.3, 1.3) - b.w) * min(1, dt * 4); b.yaw += b.w * dt; b.v += (go - b.v) * min(1, dt * (b.wet ? 1.1 : 4)); b.x += sin(b.yaw) * b.v * dt; b.z += cos(b.yaw) * b.v * dt;
    const rx = b.x - jx, rz = b.z - jz; b.o = rx * dx + rz * dz; b.l = -rx * dz + rz * dx; if (!b.wet && (abs(b.l) > 0.95 || b.o < 0.5 || b.o > 23.3)) { b.l = clamp(b.l, -0.95, 0.95); b.o = clamp(b.o, 0.5, 23.3); [b.x, b.z] = at(b.o, b.l); }
    if (b.wet) { const y = level(b.x, b.z) - 0.37 * SIZE; b.y += (y - b.y) * min(1, dt * 6); } else { b.y = DECK; b.ph = (b.ph + b.v * dt * 12.5) % (TAU * 64) + 1e-4; }
  };
  const step = (q) => (q > 0 ? 1 : 0), home = at(16, 0);
  fly('pelican', N, (t, i, s, d, o, cam, dt, van, e) => { const b = all[i], k = i * 3; if (abs(home[0] - cam.x) + abs(home[1] - cam.z) > 620 && d[o]) return; if (dt) live(b, min(dt, 0.05), t, van, cam); if (b.mode === 'fly') { d[o + 1] = -60; return; } const walks = !b.wet && b.v > 0.07; d[o] = b.x; d[o + 1] = b.y; d[o + 2] = b.z; d[o + 3] = SIZE; d[o + 4] = b.yaw + (walks ? 0.13 * sin(b.ph) : 0); d[o + 5] = (walks ? 0 : 10) + b.s * 0.99; e[k] = b.look; e[k + 1] = b.toss > 0.04 ? -(30.5 + floor(b.toss * 14)) : -(floor(clamp(b.dip, 0, 1.1) * 25) + 0.5); e[k + 2] = walks ? b.ph : 0; }, 330, 'walk');
  fly('pelicanfly', N, (t, i, s, d, o, cam, dt, van, e) => { const b = all[i], k = i * 3; if (b.mode !== 'fly') { d[o + 1] = -60; return; } d[o] = b.x; d[o + 1] = b.y + 0.42; d[o + 2] = b.z; d[o + 3] = SIZE; d[o + 4] = b.yaw; e[k] = b.pitch; e[k + 1] = -100 - clamp(b.beat, 0, 0.9); e[k + 2] = b.bank; }, 560);
  world.pelicans = all;
}
