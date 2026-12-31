// Fish in the clear shallows, seen from above through the water. Each one keeps near its neighbours, swims the way they swim and
// leaves a little room; when the van, a gull or a boat comes near the whole school parts round it, and flanks flash silver in the turn.
import { Mesher } from './engine.js';
import { TAU, clamp, wrapPi, rng } from './util.js';

const { sin, cos, hypot, atan2, min, max, abs } = Math, EACH = 24, SCHOOLS = 4;
/** the shape of a fish from above, no thicker than paint */
function shade() { const m = new Mesher(), C = [-1, 0, 0]; m.ball(0, 0, 0.05, 0.052, 0.006, 0.17, C, 0, 0, undefined, 9); m.begin(2); m.ball(0, 0, -0.13, 0.022, 0.005, 0.10, C, 0, 0, undefined, 7); m.ball(0, 0, -0.235, 0.012, 0.005, 0.050, C, 0, 0, undefined, 6); m.end(); return m.build(); }

export function schools({ world, fly }) {
  const R = rng(8123), any = Math.random, H = world.heightAt, all = Array.from({ length: SCHOOLS }, () => ({ x: 9e4, z: 9e4, yaw: 0, fear: 0, fish: Array.from({ length: EACH }, () => ({ x: 0, z: 0, yaw: 0, v: 0.8, s: R(), deep: R() })) }));
  const good = (x, z) => { const g = H(x, z); return g < -1.0 && g > -3.6; }, lake = world.lake; world.schools = all;
  const place = (q, cam) => { for (let n = 0; n < 6; n++) { const a = any() * TAU, r = 34 + any() * 46, x = cam.x + sin(a) * r, z = cam.z + cos(a) * r; if (!good(x, z) || !good(x + 5, z) || !good(x - 5, z) || !good(x, z + 5) || !good(x, z - 5) || hypot(x - lake.x, z - lake.z) < 90 || all.some((o) => o !== q && hypot(o.x - x, o.z - z) < 24)) continue; q.x = x; q.z = z; q.yaw = any() * TAU; q.age = 0; for (const f of q.fish) { const b = any() * TAU, l = Math.sqrt(any()) * 2.2; f.x = x + sin(b) * l; f.z = z + cos(b) * l; f.yaw = q.yaw; f.v = 0.8; } return; } };
  const swim = (q, t, dt, van, cam) => {
    q.age += dt; q.fear = max(0, q.fear - dt * 0.5); let cx = 0, cz = 0; for (const f of q.fish) { cx += f.x; cz += f.z; } q.x = cx /= EACH; q.z = cz /= EACH;
    /* where to: a slow wandering course that bends away from the beach and from the deep */ q.yaw += (sin(t * 0.23 + q.fish[0].s * 40) * 0.5 + sin(t * 0.61 + q.fish[1].s * 40) * 0.4) * dt; if (!good(q.x + sin(q.yaw) * 6, q.z + cos(q.yaw) * 6)) { const l = good(q.x + sin(q.yaw + 1) * 6, q.z + cos(q.yaw + 1) * 6); q.yaw += (l ? 1.6 : -1.6) * dt; }
    const wx = sin(q.yaw), wz = cos(q.yaw), scare = []; if (van.wet > 0.3) scare.push([van.x, van.z, 5.5 + min(abs(van.v || 0), 8) * 0.5]); for (const g of world.gulls || []) if (g.y < 7 && abs(g.x - q.x) + abs(g.z - q.z) < 14) scare.push([g.x, g.z, 3.4]);
    for (const f of q.fish) { let x = wx * 0.5 + (cx - f.x) * 0.16, z = wz * 0.5 + (cz - f.z) * 0.16, flee = 0; const hx = sin(f.yaw), hz = cos(f.yaw);
      for (const o of q.fish) if (o !== f) { const dx = f.x - o.x, dz = f.z - o.z, d = dx * dx + dz * dz; if (d > 1.7) continue; const l = Math.sqrt(d) + 1e-3; if (l < 0.42) { const k = (0.42 - l) * 5; x += dx / l * k; z += dz / l * k; } x += sin(o.yaw) * 0.09; z += cos(o.yaw) * 0.09; }
      for (const [sx, sz, r] of scare) { const dx = f.x - sx, dz = f.z - sz, l = hypot(dx, dz) + 1e-3; if (l < r) { const k = (1 - l / r) * 9 + 1.5; x += dx / l * k; z += dz / l * k; flee = max(flee, 1 - l / r + 0.35); } }
      const g = H(f.x + hx * 1.2, f.z + hz * 1.2); if (g > -0.75) { x += (q.x - f.x) * 1.2 - hx; z += (q.z - f.z) * 1.2 - hz; }
      f.fear = max(flee, (f.fear || 0) - dt * 0.8); if (flee) q.fear = 1; else if (q.fear > 0.5) f.fear = max(f.fear, 0.3); const turn = clamp(wrapPi(atan2(x, z) - f.yaw), -1, 1) * (2.6 + f.fear * 9); f.turn = turn; f.yaw += turn * dt; const want = 0.55 + 0.3 * sin(t * 0.9 + f.s * 30) + f.fear * 4.6; f.v += (want - f.v) * min(1, dt * (want > f.v ? 9 : 1.6)); f.x += sin(f.yaw) * f.v * dt; f.z += cos(f.yaw) * f.v * dt; }
  };
  const fn = (t, i, s, d, o, cam, dt, van, e) => { const q = all[(i / EACH) | 0], j = i % EACH, f = q.fish[j]; dt = min(dt, 0.05);
    if (j === 0) { const l = hypot(q.x - cam.x, q.z - cam.z); q.l = l; if (l > 95 && (q.seek = (q.seek || 0) - dt) < 0) { q.seek = 0.4 + any() * 0.6; place(q, cam); } if (l < 95 && dt) swim(q, t, dt, van, cam); }
    if (q.x > 8e4 || q.l > 95) { d[o + 1] = -60; return; }
    d[o] = f.x; d[o + 2] = f.z; d[o + 1] = (world.sea ? world.sea.level(f.x, f.z) : 0) + 0.035; d[o + 3] = (1.05 + f.s * 0.5) * clamp(q.age / 2.5, 0, 1) * clamp((80 - q.l) / 12, 0, 1) * clamp((cam.y / max(q.l, 1) - 0.055) / 0.06, 0, 1); /* seen too flat, water only mirrors the sky */ d[o + 4] = f.yaw + sin(t * (5 + f.v * 7) + i) * 0.10;
    /* deeper fish take on more of the colour of the water; a hard turn shows the silver side */ const k = 0.30 * f.deep, flash = clamp(abs(f.turn || 0) * 0.35 - 0.75, 0, 1) * (0.5 + 0.5 * sin(t * 17 + i * 5)); d[o + 6] = 0.13 + 0.16 * k + flash * 0.62; d[o + 7] = 0.40 + 0.26 * k + flash * 0.50; d[o + 8] = 0.44 + 0.22 * k + flash * 0.46; };
  fn.geo = shade; fly('school', EACH * SCHOOLS, fn, 110);
}
