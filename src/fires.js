// Evenings on the beach: a ring of stones, three logs, friends and a guitar. The fire is lit when the lanterns are.
import { Mesher, U } from './engine.js';
import { rng, smooth, TAU } from './util.js';
import { shoreAt, beachiness } from './world.js';

/** Chosen while the villages are built, so that their light is baked with that of the lanterns. */
export function pickFires(world) {
  const R = rng(77), out = [];
  for (let t = 0; t < 9000 && out.length < 15; t++) {
    const [x, z] = shoreAt(R() * TAU, 13 + R() * 9), y = world.heightAt(x, z);
    if (beachiness(x, z) < 0.7 || y < 0.7 || y > 2.4 || [0, 1, 2, 3, 4, 5, 6, 7].some((k) => Math.abs(world.heightAt(x + Math.sin(k * TAU / 8) * 2.6, z + Math.cos(k * TAU / 8) * 2.6) - y) > 0.55) /* level sand to sit on */ || world.roadDistAt(x, z) < 9 || world.laneDistAt(x, z) < 6 || out.some((q) => Math.hypot(q[0] - x, q[2] - z) < 110) || world.beach.some((q) => Math.hypot(q.x - x, q.z - z) < 7.5) || world.solidsNear(x, z).some((s) => Math.hypot(s.x - x, s.z - z) < (s.r ?? Math.max(s.hw, s.hd)) + 3.4) || world.plants.some((p) => Math.abs(p[1] - x) < 3.5 && Math.abs(p[3] - z) < 3.5)) continue;
    out.push([x, y, z]); world.lights.push([x, z, 1.0, 7.5]); world.addSolid({ x, z, r: 0.55 });
  }
  world.fires = out;
}

export function lightFires({ world, geos, put }) {
  const F = world.fires || []; if (!F.length) return () => {}; const R = rng(78), WOOD = [0.52, 0.36, 0.25], ASH = [0.42, 0.39, 0.40];
  geos.hearth = () => { const m = new Mesher(); m.ball(0, 0.0, 0, 0.62, 0.07, 0.62, ASH, 0, 0.4); for (let k = 0; k < 11; k++) { const a = (k / 11) * TAU; m.ball(Math.cos(a) * 0.68, 0.06, Math.sin(a) * 0.68, 0.17 + (k % 3) * 0.02, 0.13 + (k % 2) * 0.03, 0.15, [0.72, 0.68, 0.64], 5, 0.8, [0, k, 0], 8); }
    for (let k = 0; k < 5; k++) { const a = (k / 5) * TAU, c = Math.cos(a), s = Math.sin(a); m.tube([[c * 0.46, 0.06, s * 0.46], [c * 0.05, 0.50, s * 0.05]], 0.065, k & 1 ? WOOD : [0.42, 0.30, 0.24], 9, 0.8, 7); }
    return m.build(); };
  geos.log = () => { const m = new Mesher(); m.tube([[-0.78, 0.14, 0], [0.78, 0.14, 0]], 0.17, WOOD, 9, 1, 9); for (const q of [1, -1]) m.ball(0.78 * q, 0.14, 0, 0.05, 0.155, 0.155, [0.84, 0.66, 0.46], 9, 0.7, undefined, 9); return m.build(); };
  const hot = [1, 0.90, 0.04], tongues = (n, r, h, w, col, spin) => () => { const m = new Mesher(); for (let k = 0; k < n; k++) { const a = k * 2.4 + spin, q = k ? r * (0.6 + 0.4 * ((k * 0.37) % 1)) : 0, H = h * (k ? 0.45 + 0.4 * ((k * 0.61) % 1) : 1), x = Math.cos(a) * q, z = Math.sin(a) * q; m.ball(x, 0.16 + H * 0.42, z, w, H * 0.5, w, col, 8, 0, undefined, 9, (v) => { const u = Math.max(v.y / (H * 0.5), 0); v.x *= 1 - 0.85 * u * u; v.z *= 1 - 0.85 * u * u; v.x += 0.10 * u * u * Math.cos(k * 1.9); v.y += u * u * H * 0.18; const g = smooth(-0.55, 0.75, v.y / (H * 0.5)); return hot.map((c, i) => c + (col[i] - c) * g); }); } return m.build(); };
  geos.flameA = tongues(6, 0.24, 1.15, 0.19, [1, 0.36, 0.02], 0); geos.flameB = tongues(4, 0.13, 0.78, 0.13, [1, 0.66, 0.03], 1.1);
  const burn = (spin, w) => (t, i, s, d, o) => { const q = F[i], lit = smooth(0.35, 0.75, U.uGlow.value); d[o] = q[0]; d[o + 1] = lit > 0 ? q[1] : -60; d[o + 2] = q[2]; d[o + 3] = Math.max(lit * (0.95 + 0.09 * Math.sin(t * 9.1 * w + i * 2) + 0.07 * Math.sin(t * 14.3 * w + i)), 0.01); d[o + 4] = spin * t + 0.5 * Math.sin(t * 5.3 * w); };
  const SIT = ['duck', 'hedgehog', 'raccoon', 'rabbit', 'greycat', 'bear', 'panda', 'otter'].map((k) => 's_' + k);
  F.forEach(([x, y, z], n) => { const r0 = R() * TAU; put('hearth', x, z, r0, 1, y); for (let k = 0; k < 3; k++) { const a = (k / 3) * TAU + 0.5 + r0, X = x + Math.sin(a) * 2.05, Z = z + Math.cos(a) * 2.05, e = 0.7; { const p = world.heightAt(X + Math.cos(a) * e, Z - Math.sin(a) * e), q = world.heightAt(X - Math.cos(a) * e, Z + Math.sin(a) * e); put('log', X, Z, a, 1, Math.max(world.heightAt(X, Z) - 0.08, Math.min(p, q) + Math.min(Math.abs(p - q) * 0.5, 0.10) - 0.07)); } }
    for (let k = 0; k < 3; k++) for (const e of k === n % 3 ? [0] : [0.36, -0.36]) { const a = (k / 3) * TAU + 0.5 + r0, X = x + Math.sin(a) * 2.0 + Math.cos(a) * e, Z = z + Math.cos(a) * 2.0 - Math.sin(a) * e; put(k === n % 3 ? 'guitar' : SIT[(n * 3 + k * 2 + (e > 0 ? 1 : 0)) % 8], X, Z, a + Math.PI, 1.0, world.heightAt(X, Z) + 0.26); } });
  return (fly) => { fly('flameA', F.length, burn(1.1, 1), 420); fly('flameB', F.length, burn(-1.6, 1.3), 420); };
}
