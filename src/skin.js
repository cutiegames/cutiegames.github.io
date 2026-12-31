// Smooth bodies: a skin drawn over a row of ovals that follow a line, the way a sculptor thinks of a limb.
import { THREE, Mesher } from './engine.js';
const TAU = Math.PI * 2, cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit = (a) => { const l = Math.hypot(...a) || 1; return a.map((v) => v / l); };
/** rows: [centre, half width vector, half height vector] */
export function loft(rows, seg) {
  const p = [], ix = []; for (const [c, a, b] of rows) for (let k = 0; k < seg; k++) { const w = (k / seg) * TAU, u = Math.cos(w), v = Math.sin(w); p.push(c[0] + a[0] * u + b[0] * v, c[1] + a[1] * u + b[1] * v, c[2] + a[2] * u + b[2] * v); }
  for (let r = 0; r < rows.length - 1; r++) for (let k = 0; k < seg; k++) { const a = r * seg + k, b = r * seg + ((k + 1) % seg), c = a + seg, d = b + seg; ix.push(a, b, c, b, d, c); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); g.computeVertexNormals(); return g;
}
/** A limb along pts: [x, y, z, half width, half depth]. ref tells which way "depth" lies for the first oval; fn(q, n, k) paints. */
export function limb(m, pts, col, { ref = [0, 1, 0], seg = 10, fine = 3, mat = 2, ink = 0.7, fn, flat = 0.35 } = {}) {
  if (Mesher.low) { fine = 1; seg = Math.min(seg, 6); if (Mesher.low > 1) seg = 5; }
  const n = pts.length - 1, at = (i) => pts[Math.max(0, Math.min(n, i))], line = []; for (let i = 0; i < n; i++) for (let s = 0; s < fine; s++) { const t = s / fine, a = at(i - 1), b = at(i), c = at(i + 1), d = at(i + 2); line.push(b.map((v, k) => { const w = 0.5 * (2 * v + (c[k] - a[k]) * t + (2 * a[k] - 5 * v + 4 * c[k] - d[k]) * t * t + (3 * v - a[k] - 3 * c[k] + d[k]) * t * t * t); return k > 2 ? Math.max(w, 0.002) : w; })); }
  line.push(pts[n]); const rows = line.map((q, i) => { const a = line[Math.max(0, i - 1)], b = line[Math.min(line.length - 1, i + 1)], t = unit([b[0] - a[0], b[1] - a[1], b[2] - a[2]]), side = unit(cross(ref, t)), up = cross(t, side); return [[q[0], q[1], q[2]], side.map((v) => v * q[3]), up.map((v) => v * q[4])]; });
  const cap = ([c, a, b], t) => [c.map((v, k) => v + t[k]), a.map((v) => v * 0.03), b.map((v) => v * 0.03)], dir = (i, j) => { const r = Math.min(Math.hypot(...rows[i][1]), Math.hypot(...rows[i][2])) * flat; return unit(rows[i][0].map((v, k) => v - rows[j][0][k])).map((v) => v * r); };
  m.add(loft([cap(rows[0], dir(0, 1)), ...rows, cap(rows[rows.length - 1], dir(rows.length - 1, rows.length - 2))], seg), col, mat, ink, fn); return m;
}
