// Dolphins: three to a pod. They cruise along the shore just under the surface, roll over it to breathe, leap in a true arc, and come to look at a van that floats.
import { THREE, Mesher } from './engine.js';
const TAU = Math.PI * 2, hash = (n) => { const s = Math.sin(n * 127.1) * 43758.5453; return s - Math.floor(s); };
/** A skin over a row of ovals: [centre, half width vector, half height vector] */
function loft(rows, seg) {
  const p = [], ix = []; for (const [c, a, b] of rows) for (let k = 0; k < seg; k++) { const w = (k / seg) * TAU, u = Math.cos(w), v = Math.sin(w); p.push(c[0] + a[0] * u + b[0] * v, c[1] + a[1] * u + b[1] * v, c[2] + a[2] * u + b[2] * v); }
  for (let r = 0; r < rows.length - 1; r++) for (let k = 0; k < seg; k++) { const a = r * seg + k, b = r * seg + ((k + 1) % seg), c = a + seg, d = b + seg; ix.push(a, b, c, b, d, c); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); g.computeVertexNormals(); return g;
}
const BACK = [0.33, 0.44, 0.58], FLANK = [0.56, 0.67, 0.77], BELLY = [0.95, 0.96, 0.96], INK = [0.10, 0.09, 0.13];
export function dolphin() {
  const m = new Mesher(), seg = 14;
  /* z, middle, half width, half height */
  const body = [[-0.42, 0.030, 0.125, 0.155], [-0.18, 0.022, 0.185, 0.215], [0.10, 0.010, 0.220, 0.245], [0.36, 0.000, 0.215, 0.235], [0.58, -0.005, 0.180, 0.200], [0.74, -0.015, 0.145, 0.165], [0.84, -0.035, 0.105, 0.118], [0.875, -0.060, 0.062, 0.058], [0.98, -0.070, 0.046, 0.038], [1.07, -0.072, 0.034, 0.027], [1.11, -0.072, 0.004, 0.004]];
  const tail = [[-1.14, 0.040, 0.012, 0.026], [-1.02, 0.040, 0.030, 0.050], [-0.84, 0.040, 0.052, 0.080], [-0.62, 0.036, 0.090, 0.120], [-0.40, 0.030, 0.128, 0.158]], oval = ([z, y, w, h]) => [[0, y, z], [w, 0, 0], [0, h, 0]];
  const skin = (q) => { const k = q.y + 0.03 + 0.10 * Math.sin(q.z * 3.2 + 0.4) * (q.z < 0.7 ? 1 : 0); return k > 0.075 ? BACK : k > -0.075 ? FLANK : BELLY; };
  m.add(loft(body.map(oval), seg), FLANK, 11, 0.8, skin);
  const fin = (rows, col = BACK) => m.add(loft(rows, 8), col, 11, 0.7);
  fin([[[0, 0.20, -0.03], [0.026, 0, 0], [0, 0, 0.17]], [[0, 0.30, -0.10], [0.020, 0, 0], [0, 0, 0.115]], [[0, 0.385, -0.18], [0.013, 0, 0], [0, 0, 0.062]], [[0, 0.43, -0.25], [0.003, 0, 0], [0, 0, 0.012]]]);
  for (const s of [1, -1]) {
    fin([[[0.15 * s, -0.13, 0.36], [0, 0.026, 0], [0, 0, 0.095 * s]], [[0.27 * s, -0.21, 0.28], [0, 0.020, 0], [0, 0, 0.078 * s]], [[0.36 * s, -0.27, 0.18], [0, 0.012, 0], [0, 0, 0.045 * s]], [[0.40 * s, -0.295, 0.11], [0, 0.003, 0], [0, 0, 0.008 * s]]].map(([c, a, b]) => [c, b, a]));
    m.ball(0.142 * s, 0.005, 0.70, 0.020, 0.027, 0.027, INK, 10, 0, undefined, 8); m.ball(0.157 * s, 0.016, 0.708, 0.006, 0.009, 0.009, [1, 1, 1], 8, 0, undefined, 5);
    m.tube([[0.066 * s, -0.075, 0.87], [0.050 * s, -0.076, 0.97], [0.022 * s, -0.076, 1.08]], 0.005, [0.22, 0.28, 0.38], 0, 0, 3);
  }
  m.push(0, 0.03, -0.40).begin(8).push(0, -0.03, 0.40); m.add(loft(tail.map(oval), seg), FLANK, 11, 0.8, skin);
  for (const s of [1, -1]) fin([[[0, 0.04, -1.06], [0, 0, 0.085 * s], [0, 0.024, 0]], [[0.13 * s, 0.045, -1.13], [0, 0, 0.075 * s], [0, 0.017, 0]], [[0.25 * s, 0.045, -1.23], [0, 0, 0.045 * s], [0, 0.010, 0]], [[0.33 * s, 0.045, -1.33], [0, 0, 0.008 * s], [0, 0.003, 0]]]);
  m.pop().end().pop(); return m.build();
}
/** Every pod keeps to a long loop off its own shore; splashes are left in world.splashes as [x, z, size]. */
export function pods({ world, fly, homes, outward }) {
  const N = 5, AIR = 0.30, T = 3.3, SPEED = 5.6, splashes = (world.splashes = []), pods = [];
  for (let k = 0; k < N; k++) {
    const h = homes[(k * 2) % 9], [ux, uz] = outward[(k * 2) % 9]; let off = 46; const deep = (o) => { for (let a = 0; a < 12; a++) { const u = o + Math.cos(a / 12 * TAU) * 10, v = Math.sin(a / 12 * TAU) * 40; if (world.heightAt(h[0] + ux * u - uz * v, h[1] + uz * u + ux * v) > -3) return false; } return true; };
    while (off < 130 && !deep(off)) off += 6; pods.push({ hx: h[0] + ux * off, hz: h[1] + uz * off, x: h[0] + ux * off, z: h[1] + uz * off, ux, uz, near: 0, a: hash(k + 3) * TAU, t: 0 });
  }
  const fn = (t, i, s, d, o, cam, dt, van, e) => {
    const q = pods[(i / 3) | 0], j = i % 3; if (j === 0) {
      const l = Math.hypot(van.x - q.hx, van.z - q.hz), call = van.wet > 1.6 && l < 230, tx = call ? van.x + Math.sin(van.yaw) * 5 : q.hx, tz = call ? van.z + Math.cos(van.yaw) * 5 : q.hz, ex = tx - q.x, ez = tz - q.z, r = Math.hypot(ex, ez), st = Math.min(r, dt * 7); if (r > 0.01) { q.x += ex / r * st; q.z += ez / r * st; }
      q.near += ((call && r < 60 ? 1 : 0) - q.near) * Math.min(1, dt * 0.5); q.A = 40 - 28 * q.near; q.B = 10 + 1.5 * q.near; q.a += dt * SPEED / Math.hypot(q.A * Math.sin(q.a), q.B * Math.cos(q.a));
    }
    const a = q.a - (j * 2.6) / Math.hypot(q.A * Math.sin(q.a), q.B * Math.cos(q.a)), side = 1 + (j - 1) * 0.16, v = Math.cos(a) * q.A, u = Math.sin(a) * q.B * side, x = q.x + q.ux * u - q.uz * v, z = q.z + q.uz * u + q.ux * v; let gone = Math.hypot(x - d[o], z - d[o + 2]);
    if (gone > 0.02 && dt) { const yaw = Math.atan2(x - d[o], z - d[o + 2]), old = d[o + 4]; let turn = yaw - old; turn -= Math.round(turn / TAU) * TAU; d[o + 4] = gone > 5 ? yaw : old + turn * Math.min(1, dt * 6); e[(o / 9) * 3 + 2] = Math.max(-0.5, Math.min(0.5, -turn * 1.5)); }
    const w = t / T + j * 0.13 + ((i / 3) | 0) * 0.37, n = Math.floor(w), f = w - n, top = (m) => { const r = hash(m * 3 + i * 1.7); return r > 0.55 ? 0.9 + r * 0.75 : 0.28; }, H0 = top(n), H1 = top(n + 1), air = AIR * T, sea = world.sea ? world.sea.level(x, z) : 0; let y, vy;
    if (f < AIR) { const c = f / AIR; y = 4 * H0 * c * (1 - c); vy = 4 * H0 * (1 - 2 * c) / air; }
    else { const c = (f - AIR) / (1 - AIR), D = T - air, m0 = -4 * H0 / air * D, m1 = 4 * H1 / air * D; y = m0 * (c * c * c - 2 * c * c + c) + m1 * (c * c * c - c * c); vy = (m0 * (3 * c * c - 4 * c + 1) + m1 * (3 * c * c - 2 * c)) / D; }
    d[o] = x; d[o + 1] = sea + y * 1.15 - 0.22; d[o + 2] = z; d[o + 3] = 1.45; e[(o / 9) * 3] = -Math.atan2(vy, SPEED); e[(o / 9) * 3 + 1] = -60;
    const up = f < AIR ? 1 : 0; if (dt && s.up !== undefined && s.up !== up && Math.hypot(x - cam.x, z - cam.z) < 170) splashes.push([x, z, up ? H0 * 0.55 : H0]); s.up = up;
  }; fn.geo = dolphin; fly('dolphin', N * 3, fn, 420);
}
