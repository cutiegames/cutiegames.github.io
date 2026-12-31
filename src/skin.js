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
/** Coachwork: rows along z of [z, bottom, top, half width, roundness], every section a box with soft corners. */
export function hull(m, rows, col, { seg = 20, fine = 4, mat = 11, ink = 0.9, fn } = {}) {
  if (Mesher.low) { fine = Mesher.low > 1 ? 1 : 2; seg = 10; } const n = rows.length - 1, at = (i) => rows[Math.max(0, Math.min(n, i))], line = []; for (let i = 0; i < n; i++) for (let s = 0; s < fine; s++) { const t = s / fine, a = at(i - 1), b = at(i), c = at(i + 1), d = at(i + 2); line.push(b.map((v, k) => 0.5 * (2 * v + (c[k] - a[k]) * t + (2 * a[k] - 5 * v + 4 * c[k] - d[k]) * t * t + (3 * v - a[k] - 3 * c[k] + d[k]) * t * t * t))); } line.push(rows[n]);
  const ring = [], P = [], ix = []; const put = ([z, lo, hi, w, e], k = 1) => { for (let i = 0; i < seg; i++) { const a = ((i + 0.5) / seg) * TAU, c = Math.cos(a), s = Math.sin(a), r = Math.pow(Math.abs(c) ** e + Math.abs(s) ** e, -1 / e) * k; P.push(w * c * r, (lo + hi) / 2 + ((hi - lo) / 2) * s * r, z); } }; put(line[0], 0.02); for (const q of line) put(q); put(line[line.length - 1], 0.02);
  for (let r = 0; r < line.length + 1; r++) for (let k = 0; k < seg; k++) { const a = r * seg + k, b = r * seg + ((k + 1) % seg), c = a + seg, d = b + seg; ix.push(a, b, c, b, d, c); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(ix); g.computeVertexNormals(); m.add(g, col, mat, ink, fn); return m;
}
/** A thin skin stretched over an outline of [x, y, z]: wings, petals, webbing. `c` is where the folds meet, `dome` lifts the middle. */
export function pane(m, pts, col, { c, rings = 4, dome = 0, mat = 2, ink = 0.4, fn } = {}) {
  if (Mesher.low) rings = 1; const n = pts.length; c = c || [0, 1, 2].map((k) => pts.reduce((a, p) => a + p[k], 0) / n); const P = [...c.map((v, k) => v + (k === 1 ? dome : 0))], ix = []; for (let r = 1; r <= rings; r++) for (const p of pts) { const t = r / rings; P.push(c[0] + (p[0] - c[0]) * t, c[1] + (p[1] - c[1]) * t + dome * (1 - t * t), c[2] + (p[2] - c[2]) * t); }
  for (let i = 0; i < n; i++) { const j = (i + 1) % n; ix.push(0, 1 + i, 1 + j); for (let r = 0; r < rings - 1; r++) { const a = 1 + r * n + i, b = 1 + r * n + j; ix.push(a, a + n, b, b, a + n, b + n); } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(ix); g.computeVertexNormals(); const N = g.attributes.normal; let up = 0; for (let i = 0; i < N.count; i++) up += N.getY(i); if (up < 0) { for (let i = 0; i < N.array.length; i++) N.array[i] *= -1; const q = g.index.array; for (let i = 0; i < q.length; i += 3) { const t = q[i]; q[i] = q[i + 1]; q[i + 1] = t; } } m.add(g, col, mat, ink, fn); return m;
}
/** A striped ball: every gore its own piece, so the seams stay crisp. */
export function beachBall(m, y, r, cols, cap) {
  const n = cols.length, lo = Mesher.low ? 1 : 4, k = Mesher.low ? 6 : 14; cols.forEach((c, i) => m.at(0, y, 0, new THREE.SphereGeometry(r, lo, k, (i / n) * TAU, TAU / n, 0.24, Math.PI - 0.48), c, 11, 0.9)); for (const s of [0, Math.PI - 0.24]) m.at(0, y, 0, new THREE.SphereGeometry(r, Mesher.low ? 6 : 14, 2, 0, TAU, s, 0.24), cap, 11, 0.6); return m;
}
