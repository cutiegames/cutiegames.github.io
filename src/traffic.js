// Traffic over the whole island: cars follow long round trips over the real road network (right-hand lane, round the roundabouts, turning at junctions)
// and always drive somewhere near you. Whoever is left far behind starts again on another road, far out of sight.
import { clamp, wrapPi, rng } from './util.js';
import { Nav } from './route.js';
const { hypot, sin, cos, min, max, abs, exp, atan, atan2 } = Math, TAU = Math.PI * 2, NEAR = 400, GONE = 640;

/** Round trips through every road, as lines of points with the metres driven so far. */
function tours(world, count, R) {
  const nav = new Nav(world), stops = nav.roads.filter((r) => !r.oneWay).map((r) => ({ road: r, i: r.n >> 1 })), out = [], deck = []; const draw = () => { if (!deck.length) deck.push(...stops.map((s) => [R(), s]).sort((a, b) => a[0] - b[0]).map((a) => a[1])); return deck.pop(); };
  for (let q = 0; q < count; q++) {
    const A = draw(), [tx, tz] = A.road.tan(A.i), yaw0 = atan2(tx, tz), P = []; let x = A.road.x[A.i], z = A.road.z[A.i], yaw = yaw0, ok = false;
    for (let leg = 0; leg < 9; leg++) { const home = leg > 1 && (leg & 1) === 0, to = home ? A : draw(); if (to === A && !home) continue; const w = nav.way(x, z, yaw, to, 900); if (!w) break; for (let k = P.length ? 3 : 0; k < w.p.length; k++) P.push(w.p[k]); const a = P[P.length - 1], b = P[P.length - 4]; x = a[0]; z = a[1]; yaw = atan2(a[0] - b[0], a[1] - b[1]); if (home && cos(yaw - yaw0) > 0.5) { ok = true; break; } }
    if (!ok || P.length < 60) continue; const n = P.length, X = new Float32Array(n), Z = new Float32Array(n), S = new Float32Array(n + 1);
    for (let k = 0; k < n; k++) { X[k] = P[k][0]; Z[k] = P[k][1]; } for (let k = 0; k < n; k++) S[k + 1] = S[k] + hypot(X[(k + 1) % n] - X[k], Z[(k + 1) % n] - Z[k]); out.push({ X, Z, S, n, L: S[n] });
  }
  return out;
}
export function traffic({ world, fly, kinds, each = 3 }) {
  const R = rng(4177), any = Math.random, T = tours(world, 14, R), N = kinds.length * each, H = world.heightAt; world.tours = T; if (!T.length) { world.dynamic = []; return; }
  const cars = (world.dynamic = Array.from({ length: N }, (_, i) => ({ x: 0, z: 0, r: 1, dx: 0, dz: 0, k: 0, s: 0, v: 0, tour: null, top: [9.5, 7.5, 9, 8.5, 7.5, 10.5, 8][i % kinds.length] * (0.9 + R() * 0.25), stuck: 0 })));
  const seek = (t, s, k) => { while (t.S[k + 1] < s) k++; while (t.S[k] > s) k--; return k; }, at = (c, ds) => { const t = c.tour; let s = c.s + ds; s = ((s % t.L) + t.L) % t.L; let k = c.k; if (abs(t.S[k] - s) > 60) { let a = 0, b = t.n - 1; while (a < b) { const m = (a + b + 1) >> 1; if (t.S[m] <= s) a = m; else b = m - 1; } k = a; } k = clamp(seek(t, s, k), 0, t.n - 1); const u = (s - t.S[k]) / max(t.S[k + 1] - t.S[k], 1e-3), j = (k + 1) % t.n; return [t.X[k] + (t.X[j] - t.X[k]) * u, t.Z[k] + (t.Z[j] - t.Z[k]) * u, k]; };
  /* somewhere on a round trip that is far enough not to be seen arriving, and near enough to be met */
  const place = (c, cam, lo, hi) => { for (let q = 0; q < 60; q++) { const t = T[(any() * T.length) | 0], k = (any() * t.n) | 0, d = hypot(t.X[k] - cam.x, t.Z[k] - cam.z); if (d < lo || d > hi || cars.some((o) => o !== c && o.tour && hypot(o.x - t.X[k], o.z - t.Z[k]) < 32)) continue; c.tour = t; c.k = k; c.s = t.S[k] + 0.01; c.v = c.top * 0.8; c.x = t.X[k]; c.z = t.Z[k]; c.ox = c.oz = c.or = c.sx = c.sz = c.sr = 0; c.P = c.Q = undefined; c.fresh = 1; c.stuck = 0; return true; } return false; };
  kinds.forEach(([geo], q) => { const f = (t, i, s, d, o, cam, dt, van, ex) => {
    const c = cars[q * each + i], me = q * each + i; if (!c.tour && !place(c, cam, 60, 520)) { d[o + 1] = -60; return; } c.look = (c.look || any()) - dt; if (c.look < 0) { c.look = 0.7 + any() * 0.6; if (hypot(c.x - cam.x, c.z - cam.z) > GONE) place(c, cam, NEAR, 560); }
    const [fx, fz, k] = at(c, 1.25), [bx, bz] = at(c, -1.25); c.k = k; let yaw = atan2(fx - bx, fz - bz), x = (fx + bx) / 2, z = (fz + bz) / 2; const tx = sin(yaw), tz = cos(yaw);
    /* eyes on the road: the bend ahead, the van, other cars, whoever crosses */
    const [qx, qz] = at(c, 11), [rx, rz] = at(c, 17), bend = abs(wrapPi(atan2(rx - qx, rz - qz) - yaw)); let want = c.top * clamp(1.12 - bend * 0.55, 0.42, 1); const gx = van.x - x, gz = van.z - z, ah = gx * tx + gz * tz, sd = abs(gx * tz - gz * tx), van_ = ah > -1 && ah < 8.5 && sd < 2.6, m = ah > 0 && ah < 22 && sd < 2.4 ? max(0, (ah - 7.5) * 0.8) : 99; want = min(want, m + max(0, (van.v || 0) * cos((van.yaw || 0) - yaw)) * (m < 90 ? 1 : 0)); let held = false;
    for (let j = 0; j < N; j++) { const e = cars[j]; if (j === me || !e.tour) continue; const ex_ = e.x - x, ez = e.z - z; if (abs(ex_) + abs(ez) > 26) continue; const a = ex_ * tx + ez * tz, b = abs(ex_ * tz - ez * tx), same = cos((e.yaw || 0) - yaw); if (a > 0 && a < 17 && b < (same > 0.3 ? 2.2 : 1.5 + a * 0.12) && same > -0.6 && (same > 0.5 || me > j)) { want = min(want, max(0, (a - 6.2) * 0.7)); held = true; } }
    for (const z_ of world.crossings || []) { if (!z_.busy) continue; const a = (z_.x - x) * tx + (z_.z - z) * tz, b = abs((z_.x - x) * tz - (z_.z - z) * tx), w = (z_.wide || 0) * 1.2; if (a > 1.5 && a < 20 + w && b < 5) { want = min(want, max(0, (a - 5.5 - w) * 0.8)); held = true; } }
    c.stuck = held && c.v < 0.3 ? c.stuck + dt : 0; if (c.stuck > 14 && !van_) want = max(want, 2); if (c.dazed > 0 || van_) want = 0;
    const v0 = c.v; c.v += clamp(want - c.v, -9 * dt, 2.6 * dt); c.v = max(0, c.v); c.s += c.v * dt; if (c.s > c.tour.L) { c.s -= c.tour.L; c.k = 0; }
    /* a knock shoves them aside; they sit there a moment, say what they think of it, and find their lane again. Block the road and they sound the horn. */
    if (c.hit) { const h = c.hit; c.hit = null; c.sx = (c.sx || 0) + h[0]; c.sz = (c.sz || 0) + h[1]; c.sr = (c.sr || 0) + h[2]; if (hypot(h[0], h[1]) > 1.2) { c.dazed = 1.6; if ((c.cross || 0) <= 0) { c.cross = 3; world.voices?.push(['horn', x, z, 1], ['hello', x, z, 1]); } } } c.dazed = (c.dazed || 0) - dt; c.cross = (c.cross || 0) - dt; c.wait = van_ && abs(van.v || 0) < 1.5 ? (c.wait || 0) + dt : 0; if (c.wait > 2.6) { c.wait = -3 - s[0] * 4; world.voices?.push(['horn', x, z, 0.8]); }
    const slow = exp(-3.2 * dt), clear = hypot(van.x - x - (c.ox || 0), van.z - z - (c.oz || 0)) > 3.6 && c.dazed <= 0 ? exp(-1.3 * dt) : 1; c.sx = (c.sx || 0) * slow; c.sz = (c.sz || 0) * slow; c.sr = (c.sr || 0) * slow; c.ox = clamp(((c.ox || 0) + c.sx * dt) * clear, -3, 3); c.oz = clamp(((c.oz || 0) + c.sz * dt) * clear, -3, 3); c.or = clamp(((c.or || 0) + c.sr * dt) * clear, -0.9, 0.9); x += c.ox; z += c.oz; yaw += c.or;
    { /* all wheels on the road: up and down with the hills, nose down when braking, wheels that roll as far as the car goes */ const sn = sin(yaw), cs = cos(yaw), L = 1.05, far = abs(x - cam.x) + abs(z - cam.z) > 260 && !c.fresh, e = i * 3; c.n = (c.n || 0) + 1; if (!far || c.n % 3 === 0 || c.y4 === undefined) { const a1 = H(x + sn * L, z + cs * L), a2 = H(x - sn * L, z - cs * L), b1 = H(x + cs * 0.7, z - sn * 0.7), b2 = H(x - cs * 0.7, z + sn * 0.7); c.y4 = (a1 + a2 + b1 + b2) / 4; c.p4 = -atan((a1 - a2) / (2 * L)); c.q4 = atan((b1 - b2) / 1.4); }
      const g = 1 - exp(-dt * 9), brake = (v0 - c.v) / max(dt, 0.005); c.fresh = 0; c.dive = (c.dive || 0) + (clamp(brake * 0.006, -0.03, 0.045) - (c.dive || 0)) * min(1, dt * 5); c.P = c.P === undefined ? c.p4 : c.P + (c.p4 - c.P) * g; c.Q = c.Q === undefined ? c.q4 : c.Q + (c.q4 - c.Q) * g; c.roll = ((c.roll || 0) + (c.v * dt) / 0.35) % TAU; ex[e] = c.P + c.dive; ex[e + 1] = -60 - c.roll; ex[e + 2] = c.Q || 0.0001; d[o] = x; d[o + 1] = c.y4 + 0.015; d[o + 2] = z; d[o + 3] = 1.12; d[o + 4] = yaw; }
    c.x = x; c.z = z; c.yaw = yaw; c.dx = tx; c.dz = tz; }; f.geo = geo; fly('x', each, f, NEAR + 20, true); });
}
