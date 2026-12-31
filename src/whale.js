// A humpback, now and then, far out where the water is deep: three slow breaths at the surface, each with a tall blow, then the back arches and the flukes go up.
import { Mesher } from './engine.js';
import { loft } from './skin.js';
const TAU = Math.PI * 2, { sin, cos, min, max, hypot, PI } = Math, BACK = [0.25, 0.34, 0.46], SIDE = [0.33, 0.43, 0.55], PALE = [0.90, 0.92, 0.92];
export function humpback() {
  const m = new Mesher(), seg = Mesher.low ? 10 : 20, oval = ([z, y, w, h]) => [[0, y, z], [w, 0, 0], [0, h, 0]];
  const skin = (q) => { const k = q.y + 0.35 - 0.10 * max(q.z, 0) + 0.12 * sin(q.z * 1.7); return k > 0.25 ? BACK : k > -0.35 ? SIDE : q.z > -0.8 && sin(q.x * 22) > 0.86 ? [0.62, 0.68, 0.72] : PALE; };
  const body = [[-2.6, 0.02, 0.82, 0.88], [-1.4, 0, 1.12, 1.18], [0, -0.04, 1.32, 1.36], [1.4, -0.08, 1.34, 1.34], [2.7, -0.10, 1.18, 1.14], [3.8, -0.10, 0.94, 0.88], [4.8, -0.12, 0.68, 0.60], [5.5, -0.16, 0.40, 0.33], [5.85, -0.18, 0.10, 0.08]];
  m.add(loft(body.map(oval), seg), SIDE, 11, 0.8, skin); for (let i = 0; i < 9; i++) m.ball((i % 3 - 1) * 0.30, 0.50 - (i / 3 | 0) * 0.13, 4.0 + (i / 3 | 0) * 0.55, 0.055, 0.045, 0.055, BACK, 11, 0.4, undefined, 6);
  const fin = (rows, col = BACK, fn) => m.add(loft(rows, 10), col, 11, 0.7, fn); m.ball(0, 1.18, 2.62, 0.20, 0.10, 0.30, BACK, 11, 0.5, undefined, 8);
  fin([[[0, 1.02, -1.7], [0.13, 0, 0], [0, 0, 0.62]], [[0, 1.30, -1.95], [0.08, 0, 0], [0, 0, 0.36]], [[0, 1.48, -2.22], [0.02, 0, 0], [0, 0, 0.09]]]);
  for (const s of [1, -1]) { fin([[[1.05 * s, -0.55, 2.4], [0, 0, 0.42 * s], [0, 0.13, 0]], [[1.9 * s, -0.85, 2.0], [0, 0, 0.40 * s], [0, 0.10, 0]], [[2.8 * s, -1.05, 1.45], [0, 0, 0.30 * s], [0, 0.07, 0]], [[3.5 * s, -1.12, 0.9], [0, 0, 0.05 * s], [0, 0.02, 0]]], PALE); m.ball(0.99 * s, -0.30, 3.45, 0.055, 0.075, 0.085, [0.10, 0.09, 0.13], 10, 0, undefined, 8); m.tube([[0.88 * s, -0.42, 3.7], [0.66 * s, -0.30, 4.7], [0.20 * s, -0.24, 5.66]], 0.022, [0.17, 0.23, 0.32], 0, 0, 4); }
  m.push(0, 0.02, -2.5).begin(8).push(0, -0.02, 2.5); m.add(loft([[-6.2, 0.05, 0.10, 0.14], [-5.4, 0.05, 0.20, 0.28], [-4.4, 0.04, 0.38, 0.50], [-3.4, 0.03, 0.62, 0.72], [-2.5, 0.02, 0.84, 0.90]].map(oval), seg), SIDE, 11, 0.8, skin);
  for (const s of [1, -1]) fin([[[0, 0.05, -6.1], [0, 0, 0.50 * s], [0, 0.10, 0]], [[0.95 * s, 0.07, -6.40], [0, 0, 0.56 * s], [0, 0.075, 0]], [[1.9 * s, 0.09, -6.80], [0, 0, 0.38 * s], [0, 0.05, 0]], [[2.7 * s, 0.10, -7.35], [0, 0, 0.05 * s], [0, 0.015, 0]]], BACK, (q) => (q.y < 0.048 + 0.018 * Math.abs(q.x) && Math.abs(q.x) > 0.35 ? PALE : BACK));
  m.pop().end().pop(); return m.build();
}
export function whale({ world, fly }) {
  const W = (world.whale = { t: 99, wait: 24, x: 0, z: 0, yaw: 0, blow: 0 }), stones = [...world.sea.crags, ...world.islets.feet], ease = (k) => k * k * (3 - 2 * k), S = (a, b, v) => ease(min(max((v - a) / (b - a), 0), 1)), deep = (x, z) => Math.abs(x) < 1050 && Math.abs(z) < 1050 && world.heightAt(x, z) < -5 && world.sea.coast(x, z)[0] > 55 && world.sea.coast(x, z)[3] > -0.01 && !stones.some((q) => hypot(q[0] - x, q[1] - z) < q[2] + 16);
  const fn = (t, i, s, d, o, cam, dt, van, e) => { dt = min(dt, 0.1); W.t += dt;
    if (W.t > 35) { d[o + 1] = -60; if ((W.wait -= dt) > 0) return; W.wait = 2; const a = (van.yaw || 0) + (Math.random() - 0.5) * 1.9, r = 85 + Math.random() * 95, x = cam.x + sin(a) * r, z = cam.z + cos(a) * r, y = a + (Math.random() < 0.5 ? 1 : -1) * (PI / 2 + (Math.random() - 0.5) * 0.7); /* side on, so its whole length shows */
      for (let q = 0; q <= 5; q++) if (!deep(x + sin(y) * q * 13, z + cos(y) * q * 13)) return; const mx = x + sin(y) * 28, mz = z + cos(y) * 28; if ((world.ferries || []).some((f) => hypot(f[0] - mx, f[1] - mz) < 120) || (world.crew || []).some((f) => f && f.x !== undefined && hypot(f.x - mx, f.z - mz) < 48)) return; Object.assign(W, { x, z, yaw: y, t: 0, blow: 0 }); W.wait = 55 + Math.random() * 70; }
    const u = W.t, v = 1.9 * (1 - 0.5 * S(24, 28, u)); W.x += sin(W.yaw) * v * dt; W.z += cos(W.yaw) * v * dt; const breath = [4, 11.5, 19].map((b) => Math.exp(-((u - b) ** 2) / 3.4)), up = breath[0] + breath[1] + breath[2], sea = world.sea.level(W.x, W.z), dive = S(22.5, 27, u), down = S(28, 34, u);
    const y = sea - 2.45 + 2.25 * min(up, 1) + 1.7 * S(20.5, 23.5, u) * (1 - dive) - 0.35 * dive - 11 * down - 3 * (1 - S(0, 3, u)), slope = [4, 11.5, 19].reduce((a, b, k) => a + breath[k] * (u - b), 0) * 0.10; d[o] = W.x; d[o + 1] = y; d[o + 2] = W.z; d[o + 3] = 1; d[o + 4] = W.yaw; e[i * 3] = (slope - 0.07 * min(up, 1)) * (1 - dive) + 1.22 * dive; e[i * 3 + 1] = -60; e[i * 3 + 2] = 0.04 * sin(u * 0.5) + 0.0001;
    if (dt && W.blow < 3 && u > [3.4, 10.9, 18.4][W.blow]) { W.blow++; world.splashes.push([W.x + sin(W.yaw) * 2.6, W.z + cos(W.yaw) * 2.6, 1, y + 1.25 - sea]); } if (dt && u > 27.5 && u < 31 && Math.random() < dt * 9) world.splashes.push([W.x - sin(W.yaw) * (1 + Math.random() * 2), W.z - cos(W.yaw) * (1 + Math.random() * 2), 0.5]); };
  fn.geo = humpback; fn.radius = 9; fly('whale', 1, fn, 420);
}
