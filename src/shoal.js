// Shoals of small silver fish that skip over the water when something frightens them, and the gulls that live off them:
// gulls bank into their turns, ride the air along the shore with still wings, trail the ferry, and drop like a stone on a shoal that shows itself.
import { Mesher } from './engine.js';
import { limb, pane } from './skin.js';
import { INK } from './animals.js';
const TAU = Math.PI * 2, { sin, cos, max, min, hypot, atan2, exp } = Math, R = Math.random, clamp = (v, a, b) => max(a, min(b, v)), turnBy = (a, b) => { const d = b - a; return d - Math.round(d / TAU) * TAU; };
export function fish() {
  const m = new Mesher(), back = [0.26, 0.45, 0.62], silver = [0.86, 0.91, 0.94], S = 1.0;
  limb(m, [[0, 0, -0.17, 0.007, 0.012], [0, 0, -0.11, 0.013, 0.024], [0, 0.002, -0.01, 0.024, 0.046], [0, 0.001, 0.08, 0.022, 0.042], [0, -0.003, 0.145, 0.012, 0.022], [0, -0.005, 0.165, 0.004, 0.006]], silver, { seg: 9, fine: 3, mat: 11, ink: 0.7, fn: (p) => (p.y > 0.014 ? back : p.y > 0.006 ? [0.95, 0.86, 0.55] : silver) });
  const fan = (pts, col = back) => pane(m, pts, col, { rings: 1, mat: 11, ink: 0.3 }); fan([[0, 0.006, -0.16], [0, 0.058, -0.245], [0, 0.040, -0.240], [0, 0, -0.200], [0, -0.040, -0.240], [0, -0.058, -0.245], [0, -0.006, -0.16]]); fan([[0, 0.040, 0.045], [0, 0.082, 0.0], [0, 0.066, -0.02], [0, 0.040, -0.045]]); fan([[0, -0.038, 0.01], [0, -0.064, -0.02], [0, -0.034, -0.03]]);
  for (const s of [1, -1]) { m.ball(0.0165 * s, 0.006, 0.118, 0.006, 0.011, 0.011, [0.98, 0.97, 0.90], 11, 0, undefined, 7); m.ball(0.0205 * s, 0.006, 0.120, 0.004, 0.0065, 0.0065, INK, 10, 0, undefined, 6); fan([[0.020 * s, -0.008, 0.075], [0.060 * s, -0.026, 0.035], [0.050 * s, -0.026, 0.018], [0.021 * s, -0.012, 0.045]], silver); }
  return m.build();
}
export function shoals({ world, fly, homes }) {
  const H = world.heightAt, N = 6, EACH = 11, all = Array.from({ length: N }, () => ({ x: 9e4, z: 9e4, yaw: 0, t: 1 + R() * 5, on: 0, seek: R() })), shown = (world.shoals = []);
  const wet = (x, z) => { const g = H(x, z); return g < -1.5 && g > -9; };
  const fn = (t, i, s, d, o, cam, dt, van, e) => {
    const q = all[(i / EACH) | 0], j = i % EACH, k = (o / 9) * 3; dt = min(dt, 0.05);
    if (j === 0) { q.t -= dt; const l = hypot(q.x - cam.x, q.z - cam.z);
      if (l > 130 && (q.seek -= dt) < 0) { q.seek = 0.3 + R() * 0.5; const a = R() * TAU, r = 16 + R() * 75, x = cam.x + sin(a) * r, z = cam.z + cos(a) * r; if (wet(x, z) && wet(x + 7, z) && wet(x - 7, z) && wet(x, z + 7) && wet(x, z - 7) && Math.hypot(x - world.lake.x, z - world.lake.z) > 90) { q.x = x; q.z = z; q.t = 1 + R() * 6; q.yaw = R() * TAU; q.on = 0; } }
      if (l < 160) { const near = van.wet > 0.6 && hypot(van.x - q.x, van.z - q.z) < 9 + Math.abs(van.v || 0); if ((q.t < 0 || (near && q.t < 6)) && q.on <= 0) { if (near) q.yaw = atan2(q.x - van.x, q.z - van.z); else q.yaw += (R() - 0.5) * 2.4; for (let n = 0; n < 5 && !wet(q.x + sin(q.yaw) * 14, q.z + cos(q.yaw) * 14); n++) q.yaw += 1.1; q.on = 2.6 + R() * 1.4; q.t = 9 + R() * 14; shown.push({ x: q.x + sin(q.yaw) * 6, z: q.z + cos(q.yaw) * 6, t, free: 3 }); if (shown.length > 6) shown.shift(); }
        if (q.on > 0) { q.on -= dt; if (wet(q.x + sin(q.yaw) * 3, q.z + cos(q.yaw) * 3)) { q.x += sin(q.yaw) * 4.2 * dt; q.z += cos(q.yaw) * 4.2 * dt; } else q.yaw += 2 * dt; } } }
    if (q.x > 8e4 || (q.on <= 0 && !(s.air > 0))) { d[o + 1] = -60; s.air = 0; return; }
    /* each fish: a low arc of about half a second, a moment under water, another arc */
    if (!(s.air > 0)) { s.wait = (s.wait ?? s[0] * 0.6) - dt; if (s.wait > 0) { d[o + 1] = -60; return; } s.wait = 0.25 + R() * 0.7; s.up = 1.7 + R() * 1.9; s.len = s.air = (2 * s.up) / 9.8 + 0.12; s.yaw = q.yaw + (R() - 0.5) * 0.7; s.v = 3.4 + R() * 1.6; const a = R() * TAU, r = Math.sqrt(R()) * 3.4; s.x = q.x + sin(a) * r; s.z = q.z + cos(a) * r; s.sea = world.sea ? world.sea.level(s.x, s.z) : 0; s.roll = (R() - 0.5) * 0.9; if (R() < 0.5) world.splashes.push([s.x, s.z, 0.07]); }
    s.air -= dt; const c = s.len - s.air - 0.06, y = s.up * c - 4.9 * c * c; s.x += sin(s.yaw) * s.v * dt; s.z += cos(s.yaw) * s.v * dt; if (s.air <= 0) { d[o + 1] = -60; if (R() < 0.6) world.splashes.push([s.x, s.z, 0.10]); return; }
    d[o] = s.x; d[o + 1] = s.sea + y; d[o + 2] = s.z; d[o + 3] = 1.35 + s[1] * 0.5; d[o + 4] = s.yaw + sin(t * 38 + i) * 0.13; e[k] = -atan2(s.up - 9.8 * c, s.v); e[k + 1] = -60; e[k + 2] = s.roll;
  }; fn.geo = fish; fly('fish', N * EACH, fn, 150);

  // ---- gulls ----
  let ferry; const birds = Array.from({ length: 45 }, () => ({}));
  fly('gull', 45, (t, i, s, d, o, cam, dt, van, e) => {
    const b = birds[i], k = (o / 9) * 3, h = homes[i % 9]; dt = min(dt, 0.06); if (i === 0 && !ferry) ferry = (world.movers || []).find((m) => m.n === 'ferry');
    let hx = h[0], hz = h[1], r = 16 + s[1] * 40, top = 15 + s[0] * 22; const f = i % 9 === 4 && ferry ? ferry.s.d : null; if (f) { hx = f[0] - sin(f[4]) * 12; hz = f[2] - cos(f[4]) * 12; r = 7 + s[1] * 9; top = 9 + s[0] * 7; }
    if (b.x === undefined || hypot(b.x - hx, b.z - hz) > 400) { const a = s[2] * TAU; Object.assign(b, { x: hx + cos(a) * r, z: hz + sin(a) * r, y: top, yaw: a, v: 9, bank: 0, beat: 0, pitch: 0, mode: 0, cool: s[2] * 6, spin: i & 1 ? 1 : -1 }); }
    b.cool -= dt; let want = b.yaw, climb = 0, amp = 0, fold = 0;
    if (b.mode === 0 && b.cool < 0) { b.cool = 0.4 + R() * 0.4; for (const q of shown) if (q.free > 0 && t - q.t < 3 && t >= q.t && hypot(q.x - b.x, q.z - b.z) < 95) { q.free--; b.mode = 1; b.tx = q.x + (R() - 0.5) * 5; b.tz = q.z + (R() - 0.5) * 5; b.until = t + 11; world.voices?.push(['gull', b.x, b.z, 0.9]); break; } }
    if (b.mode === 0) { // round and round, but never the same round: the ring breathes and the wind carries it
      const dx = b.x - hx, dz = b.z - hz, l = hypot(dx, dz) || 1, R0 = r * (1 + 0.35 * sin(t * 0.11 + i)), out = clamp((l - R0) / R0, -1, 1.2), a = atan2(dx, dz); want = a + b.spin * (Math.PI / 2 + out * 0.9) + 0.35 * sin(t * 0.5 + i * 2.1); if (R() < dt * 0.02) b.spin = -b.spin;
      const g = max(H(b.x, b.z), 0), goal = max(top + 5 * sin(t * 0.17 + i * 1.3), g + 6); climb = clamp((goal - b.y) * 0.4, -1.8, 2.2); b.v += (9 + s[0] * 2 - b.v) * min(1, dt); amp = climb > 0.5 ? 1 : sin(t * 0.45 + i * 1.9) > 0.72 ? 0.8 : 0;
    } else if (b.mode === 1) { const dx = b.tx - b.x, dz = b.tz - b.z, l = hypot(dx, dz); want = atan2(dx, dz); climb = clamp((9.5 - b.y) * 0.9, -7, 3); b.v += (13 - b.v) * min(1, dt * 2); amp = b.y < 9 ? 1 : 0.55; if (l < 3.5) { b.mode = 2; b.f = 0; b.h = b.y; } else if (t > b.until) b.mode = 0; } // over the shoal
    if (b.mode === 2) { b.f += dt; const T = 0.95, c = min(b.f / T, 1); fold = min(1, b.f * 3.5); b.y = b.h * (1 - c * c); b.v = 2.4; b.pitch += (1.25 - b.pitch) * min(1, dt * 9); climb = 0; if (c >= 1) { b.mode = 3; b.f = 0; world.splashes.push([b.x, b.z, 0.55]); } }
    else if (b.mode === 3) { b.f += dt; fold = 1; b.v = 0.3; b.y = (world.sea ? world.sea.level(b.x, b.z) : 0) + 0.10 - 0.9 * max(0, 0.45 - b.f); b.pitch += (0 - b.pitch) * min(1, dt * 8); if (b.f > 1.6 + s[1] * 3) { b.mode = 0; b.cool = 14 + R() * 20; b.v = 5; world.splashes.push([b.x, b.z, 0.2]); b.rise = 1.6; } } // swims a moment, shakes and is off again
    else { b.rise = max(0, (b.rise || 0) - dt); if (b.rise) { climb = 3.4; amp = 1.1; } b.y += climb * dt; b.pitch += (clamp(-climb / max(b.v, 3), -0.4, 0.55) - b.pitch) * min(1, dt * 3); }
    const turn = clamp(turnBy(b.yaw, want) * 1.4, -1.0, 1.0) * (b.mode > 1 ? 0 : 1); b.w = (b.w || 0) + (turn - (b.w || 0)) * (1 - exp(-dt * 2.2)); b.yaw += b.w * dt; b.bank += (-b.w * 0.85 - b.bank) * min(1, dt * 4); b.x += sin(b.yaw) * b.v * dt; b.z += cos(b.yaw) * b.v * dt; b.beat += (amp - b.beat) * min(1, dt * 3.5); b.fold = (b.fold || 0) + (fold - (b.fold || 0)) * min(1, dt * 7);
    d[o] = b.x; d[o + 1] = b.y; d[o + 2] = b.z; d[o + 4] = b.yaw; e[k] = b.pitch; e[k + 1] = b.fold > 0.02 ? -110 - b.fold : -100 - clamp(b.beat, 0, 1.2); e[k + 2] = b.bank;
  }, 700);
}
