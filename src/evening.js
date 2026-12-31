// The day of the island: who goes home when it gets dark, and who only then comes out.
// Sunbathers, picnics and small birds leave with the light; bats, an owl, hedgehogs and the frogs of the lake take over.
import { bat, owl } from './night-shapes.js';
import { TAU, clamp, smooth, wrapPi, rng } from './util.js';
import { U, HUSH, Mesher } from './engine.js';
import { INK } from './animals.js';

const { sin, cos, atan2, hypot, max, abs } = Math, DAY = 1, NIGHT = 2, DARK = 3;

/** Once a frame: how much of each company is about. */
export function daylight() { const n = smooth(0.2, 0.8, U.uNight.value); HUSH[DAY] = 1 - n; HUSH[NIGHT] = n; HUSH[DARK] = smooth(0.6, 0.95, U.uGlow.value); }

function hedgehog() { const m = new Mesher(), f = [0.87, 0.71, 0.54], k = [0.44, 0.33, 0.27], R = rng(5); m.ball(0, 0.15, -0.03, 0.155, 0.13, 0.20, k, 2, 0.8, undefined, 14); m.ball(0, 0.08, 0.0, 0.13, 0.07, 0.19, f, 2, 0.6, undefined, 10);
  for (let i = 0; i < 120; i++) { const a = i * 2.4, y = 1 - (i / 120) * 1.15, r = Math.sqrt(max(1 - y * y, 0)), nx = cos(a) * r, nz = sin(a) * r; if (nz > 0.72) continue; m.cyl(nx * 0.165, 0.15 + y * 0.14, -0.03 + nz * 0.21, 0.013, 0.001, 0.085, i % 3 ? k : [0.72, 0.60, 0.48], 0, 0.6, [atan2(nz, y) * 0.8 - 0.35, 0, -atan2(nx, max(y, 0.1)) * 0.8 + (R() - 0.5) * 0.3], 4); }
  m.push(0, 0.12, 0.16).begin(1); m.ball(0, 0, 0.02, 0.085, 0.08, 0.08, f, 2, 0.7, undefined, 11); m.ball(0, -0.015, 0.10, 0.038, 0.034, 0.065, f, 2, 0.5, undefined, 9); m.ball(0, 0, 0.165, 0.020, 0.018, 0.016, INK, 11, 0, undefined, 7); for (const s of [1, -1]) { m.ball(0.048 * s, 0.03, 0.075, 0.016, 0.019, 0.014, INK, 10, 0, undefined, 7); m.ball(0.066 * s, 0.065, 0.0, 0.028, 0.030, 0.014, f, 2, 0.4, undefined, 7); } m.end().pop();
  for (const [x, z] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) m.ball(x * 0.085, 0.022, z * 0.10, 0.032, 0.026, 0.045, f, 2, 0.5, undefined, 7); return m.build(); }

export function nightlife({ world, fly, geos }) {
  const H = world.heightAt, say = (k, x, z, v = 1) => { if (world.voices.length < 12) world.voices.push([k, x, z, v]); }, R = rng(631), any = Math.random, still = () => HUSH[DARK] < 0.02;
  geos.bat = bat; geos.hedgehog = hedgehog; geos.owl = owl;
  const edge = (x, z, cam, r) => clamp((r - max(abs(x - cam.x), abs(z - cam.z))) / 9, 0, 1);
  // bats: never straight, never still, under the trees and round the lanterns
  const T = 76, wrap = (v, c) => v + Math.floor((c - v) / T + 0.5) * T, way = (t, s, i) => [s[0] * T + 11 * sin(t * 0.61 + i) + 4.5 * sin(t * 1.73 + i * 3) + 1.4 * sin(t * 4.1 + i * 5), s[1] * T + 11 * cos(t * 0.53 + i * 2) + 4.5 * sin(t * 1.49 + i * 4) + 1.4 * cos(t * 3.7 + i * 7), 6 + s[2] * 5 + 1.8 * sin(t * 1.3 + i * 2) + 0.7 * sin(t * 3.9 + i)];
  const lift = new Float32Array(16), floor_ = new Float32Array(16);
  fly('bat', 16, (t, i, s, d, o, cam, dt, van, e) => { if (still()) { d[o + 1] = -60; return; } t *= 0.68; const [a, b, h] = way(t, s, i), [a1, b1, h1] = way(t + 0.06, s, i), x = wrap(a, cam.x), z = wrap(b, cam.z), yaw = atan2(a1 - a, b1 - b); /* up and over the roofs */ const px = x + sin(yaw) * 5, pz = z + cos(yaw) * 5, roof = world.solidsNear(px, pz).some((q) => hypot(q.x - px, q.z - pz) < (q.r ?? max(q.hw, q.hd)) + 2.5); lift[i] += ((roof ? 8 : 0) - lift[i]) * Math.min(1, dt * (roof ? 2.4 : 0.9)); const g = max(H(x, z), H(px, pz), 0); floor_[i] = Math.abs(x - d[o]) + Math.abs(z - d[o + 2]) > 20 ? g : floor_[i] + (g - floor_[i]) * Math.min(1, dt * 3.5); d[o] = x; d[o + 1] = max(floor_[i] + h + lift[i], H(x, z) + 2); d[o + 2] = z; d[o + 3] = 1.7 * edge(x, z, cam, T / 2); const was = d[o + 4]; d[o + 4] = yaw; e[i * 3] = clamp(0.6 + (h1 - h) * 3, 0.25, 1); e[i * 3 + 1] = 34; e[i * 3 + 2] += (clamp(-wrapPi(yaw - was) / max(dt, 0.004) * 0.12, -0.9, 0.9) - e[i * 3 + 2]) * Math.min(1, dt * 8); }, 70, true);
  // the owl: one long silent glide over the fields, then a few slow beats
  const O = 230, owrap = (v, c) => v + Math.floor((c - v) / O + 0.5) * O, glide = (t, s, i) => [s[0] * O + 58 * sin(t * 0.093 + i * 3) + 20 * sin(t * 0.21 + i), s[1] * O + 58 * cos(t * 0.079 + i * 2) + 20 * cos(t * 0.17 + i * 5)]; let wait = 6, croak = 0;
  fly('owl', 3, (t, i, s, d, o, cam, dt, van, e) => { if (i === 0) { const n = HUSH[NIGHT], L = world.lake; if (n > 0.5 && (wait -= dt) < 0) { wait = 11 + any() * 22; const a = any() * TAU; say('owl', cam.x + sin(a) * 42, cam.z + cos(a) * 42); } if (HUSH[DARK] > 0.5 && (croak -= dt) < 0) { croak = 0.12 + any() * 0.7; if (hypot(cam.x - L.x, cam.z - L.z) < 130) { const a = any() * TAU; say('frog', L.x + sin(a) * 36, L.z + cos(a) * 36, 0.6 + any() * 0.4); } } }
    if (HUSH[NIGHT] < 0.02) { d[o + 1] = -60; return; } const [a, b] = glide(t, s, i), [a1, b1] = glide(t + 0.1, s, i), x = owrap(a, cam.x), z = owrap(b, cam.z), yaw = atan2(a1 - a, b1 - b), g = max(H(x, z), H(x + (a1 - a) * 25, z + (b1 - b) * 25), 0) + 11 + 3 * sin(t * 0.31 + i); if (!(d[o + 1] > -40) || abs(x - d[o]) + abs(z - d[o + 2]) > 40) d[o + 1] = g; d[o + 1] += (g - d[o + 1]) * Math.min(1, dt * 0.8); const was = d[o + 4]; d[o] = x; d[o + 2] = z; d[o + 3] = edge(x, z, cam, O / 2); d[o + 4] = yaw; e[i * 3] = 0.75 * smooth(0.55, 0.75, 0.5 + 0.5 * sin(t * 0.8 + i * 2)); e[i * 3 + 1] = 7; e[i * 3 + 2] += (clamp(-wrapPi(yaw - was) / max(dt, 0.004) * 1.6, -0.5, 0.5) - e[i * 3 + 2]) * Math.min(1, dt * 3); }, 190, true);
  // hedgehogs: noses down through the grass, a ball of needles as soon as something rumbles
  const hogs = Array.from({ length: 9 }, () => ({ x: 9e4, z: 0, yaw: 0, s: R(), t: 0, v: 0, tuck: 0, again: 0 }));
  fly('hedgehog', hogs.length, (t, i, s, d, o, cam, dt, van) => { const a = hogs[i]; dt = Math.min(dt, 0.05); if (still()) { a.x = 9e4; d[o + 1] = -60; return; } if (hypot(a.x - cam.x, a.z - cam.z) > 58) { d[o + 1] = -60; if ((a.again -= dt) > 0) return; a.again = 0.4 + any(); const b = any() * TAU, r = 34 + any() * 20, x = cam.x + sin(b) * r, z = cam.z + cos(b) * r; if (H(x, z) < 3 || world.roadDistAt(x, z) < 6.5 || world.slopeAt(x, z) > 0.5 || world.solidsNear(x, z).some((q) => hypot(q.x - x, q.z - z) < (q.r ?? max(q.hw, q.hd)) + 0.6)) return; Object.assign(a, { x, z, yaw: any() * TAU, t: any() * 3, in: 0 }); }
    const vl = hypot(a.x - van.x, a.z - van.z), near = vl < 9 + abs(van.v || 0) * 0.5; a.hold = near ? 2.5 + a.s * 2 : (a.hold || 0) - dt; a.tuck += ((a.hold > 0 ? 1 : 0) - a.tuck) * (1 - Math.exp(-dt * (a.hold > 0 ? 9 : 2))); a.in = Math.min(1, (a.in || 0) + dt); a.t -= dt; if (a.t < 0) { a.t = 1 + any() * 3.5; a.go = any() < 0.65; a.turn = (any() - 0.5) * 1.4; } let want = a.go && a.hold <= 0 ? 0.42 + a.s * 0.2 : 0; const fx = a.x + sin(a.yaw) * 1.2, fz = a.z + cos(a.yaw) * 1.2; if (want && (world.roadDistAt(fx, fz) < 6 || H(fx, fz) < 2.6 || world.solidsNear(fx, fz).some((q) => hypot(q.x - fx, q.z - fz) < (q.r ?? max(q.hw, q.hd)) + 0.35))) { a.turn = 2.2; want *= 0.3; } a.v += (want - a.v) * Math.min(1, dt * 5); if (want) a.yaw += (a.turn || 0) * dt; a.x += sin(a.yaw) * a.v * dt; a.z += cos(a.yaw) * a.v * dt; a.w = (a.w || 0) + a.v * dt * 26;
    d[o] = a.x; d[o + 1] = H(a.x, a.z) - a.tuck * 0.07 + abs(sin(a.w)) * 0.012; d[o + 2] = a.z; d[o + 3] = (1.55 - a.tuck * 0.12) * a.in; d[o + 4] = a.yaw + sin(a.w) * 0.09; }, 60, true);
}

/** Who belongs to the day: found once, by what they are and where they are. */
export function goodnight({ world, named, movers }) {
  const mark = (s, i, k) => { (s.gone ||= new Uint8Array(s.n))[i] = k; }, all = (s, k) => { for (let i = 0; i < s.n; i++) mark(s, i, k); }, fires = world.fires || [];
  const byDay = /^(b_|umbrella|board|cooler|icecart|picnic|guide|beekeeper|kite|ring)/;
  for (const [n, s] of named) { if (byDay.test(n)) { all(s, DAY); continue; } if (!/^[ws]_|^guitar/.test(n)) continue;
    for (let i = 0; i < s.n; i++) { const x = s.d[i * 9], z = s.d[i * 9 + 2]; if (fires.some((f) => hypot(f[0] - x, f[2] - z) < 8)) continue; if (world.beach.some((b) => hypot(b.x - x, b.z - z) < 7) || (!world.villageAt(x, z) && world.squareDist(x, z) > 30)) mark(s, i, DAY); else if (/^w_/.test(n) && i % 3 === 0) mark(s, i, DAY); } }
  for (const { n, s } of movers) { if (/^(surf|sparrow|dove|hen|piper|butterfly|kite|ring|ball)/.test(n)) all(s, DAY); else if (/^g_/.test(n)) { if (s.cut === 230 || s.n === 7) all(s, DAY); else for (let i = 0; i < s.n; i++) if (i % 5 < 2) mark(s, i, DAY); } else if (n === 'gull') for (let i = 0; i < s.n; i++) if (i % 3) mark(s, i, DAY); if (n === 'bat' || n === 'hedgehog') all(s, DARK); if (n === 'owl') all(s, NIGHT); }
}
