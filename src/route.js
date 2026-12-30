// Finding the way: shortest drive over the road network, turned into a line down the right-hand lane.
import { clamp, wrapPi } from './util.js';
export const ROADNAME = { coast: 'Coast road', roundabout: 'The roundabout', west: 'Lavender road', east: 'Olive road', north: 'Mountain road', south: 'Vineyard road', lake: 'Lake road', meadow: 'Meadow road', cape: 'Cape road', lookout: 'Lookout road' };
export class Nav {
  constructor(world) {
    this.w = world; this.roads = world.roads.filter((r) => !r.lane); this.base = []; let n = 0; for (const r of this.roads) { this.base.push(n); n += r.n; } this.n = n; this.links = new Map(); const id = (r, i) => this.base[this.roads.indexOf(r)] + i, add = (a, b, d) => { (this.links.get(a) || this.links.set(a, []).get(a)).push([b, d]); };
    for (const r of this.roads) for (const [q, e] of r.ends.entries()) if (e) { const a = id(r, q ? r.n - 1 : 0), b = id(e.road, e.i); add(a, b, 1); add(b, a, 1); }
    this.id = id; this.places = [...world.villages.map((v) => ({ id: v.id, name: v.name, sub: v.sub, style: v.style, x: v.x, z: v.z, road: v.road, i: v.i })), (() => { const r = this.roads[this.roads.length - 1]; return { id: 'lookout', name: 'The lookout', sub: 'the top of the island', x: world.lookout.x, z: world.lookout.z, road: r, i: r.n - 3 }; })(), ...(world.sights || [])];
  }
  split(k) { let q = this.base.length - 1; while (this.base[q] > k) q--; return [this.roads[q], k - this.base[q]]; }
  near(x, z) { let b = null, bd = 1e9; for (const r of this.roads) for (let i = 0; i < r.n; i++) { const d = (r.x[i] - x) ** 2 + (r.z[i] - z) ** 2; if (d < bd) { bd = d; b = [r, i]; } } return b; }
  /** Way from a pose to a place. Turning round on the spot is allowed but costs 500 m. */
  plan(x, z, yaw, to, back = 500) {
    const [r0, i0] = this.near(x, z), start = this.id(r0, i0), goal = this.id(to.road, to.i), dist = new Float64Array(this.n).fill(Infinity), prev = new Int32Array(this.n).fill(-1), heap = [], [tx, tz] = r0.tan(i0), fwd = r0.oneWay || (Math.sin(yaw) * tx + Math.cos(yaw) * tz >= 0 ? 1 : -1);
    const push = (d, k) => { let i = heap.push([d, k]) - 1; while (i) { const p = (i - 1) >> 1; if (heap[p][0] <= d) break; heap[i] = heap[p]; i = p; } heap[i] = [d, k]; }, pop = () => { const t = heap[0], l = heap.pop(); if (heap.length) { let i = 0; for (;;) { let c = 2 * i + 1; if (c >= heap.length) break; if (c + 1 < heap.length && heap[c + 1][0] < heap[c][0]) c++; if (heap[c][0] >= l[0]) break; heap[i] = heap[c]; i = c; } heap[i] = l; } return t; };
    dist[start] = 0; push(0, start);
    while (heap.length) { const [d, k] = pop(); if (d > dist[k]) continue; if (k === goal) break; const [r, i] = this.split(k), go = (q, c) => { if (d + c < dist[q]) { dist[q] = d + c; prev[q] = k; push(d + c, q); } }; for (const s of [1, -1]) { if (r.oneWay && s !== r.oneWay) continue; let j = i + s; if (r.closed) j = (j + r.n) % r.n; else if (j < 0 || j >= r.n) continue; go(this.id(r, j), 2 + (k === start && s !== fwd ? back : 0)); } for (const [q, c] of this.links.get(k) || []) go(q, c); }
    if (dist[goal] === Infinity) return null; const ks = []; for (let k = goal; k >= 0; k = prev[k]) ks.push(k); ks.reverse(); if (ks.length < 3) return null;
    const pts = []; for (let q = 0; q < ks.length; q++) { const [r, i] = this.split(ks[q]), [r2, i2] = this.split(ks[Math.min(q + 1, ks.length - 1)]), [r1, i1] = this.split(ks[Math.max(q - 1, 0)]); let s = 0; const sgn = (a, b) => { let d = b - a; if (r.closed && Math.abs(d) > r.n / 2) d = -d; return Math.sign(d); }; if (r2 === r && i2 !== i) s = sgn(i, i2); else if (r1 === r && i1 !== i) s = sgn(i1, i); const [ax, az] = r.tan(i), o = r.oneWay ? 0.4 * s : 2.1 * s; pts.push([r.x[i] - az * o, r.z[i] + ax * o, r]); }
    // round off the corners where one road hands over to the next
    const out = []; for (let q = 0; q < pts.length; q++) { const c = pts[q][2], near = [-5, -4, -3, -2, -1, 1, 2, 3, 4, 5].some((e) => pts[clamp(q + e, 0, pts.length - 1)][2] !== c); if (near && q > 1 && q < pts.length - 2 && (pts[q - 1][2] !== c || pts[q + 1][2] !== c)) continue; out.push(pts[q].slice()); } for (let t = 0; t < 7; t++) for (let q = 1; q < out.length - 1; q++) for (const e of [0, 1]) out[q][e] = out[q][e] * 0.5 + (out[q - 1][e] + out[q + 1][e]) * 0.25;
    const L = [0]; for (let q = 1; q < out.length; q++) L.push(L[q - 1] + Math.hypot(out[q][0] - out[q - 1][0], out[q][1] - out[q - 1][1])); return { p: out, L, k: 0, to, len: L[L.length - 1] };
  }
  /** Moves the marker along the way; returns how far off it we are. */
  follow(way, x, z) { const { p } = way; let b = way.k, bd = 1e9; for (let k = Math.max(0, way.k - 6); k < Math.min(p.length, way.k + 30); k++) { const d = (p[k][0] - x) ** 2 + (p[k][1] - z) ** 2; if (d < bd) { bd = d; b = k; } } way.k = b; return Math.sqrt(bd); }
  ahead(way, m) { const { p, L } = way, t = L[way.k] + m; let k = way.k; while (k < p.length - 1 && L[k] < t) k++; return k; }
  /** The next real turn: 'left', 'right', 'round' and the metres to it. */
  turn(way) { const { p, L } = way; for (let k = way.k + 1; k < p.length - 9; k++) { if (p[k][2] === p[k - 1][2]) continue; const into = p[k][2], from = p[k - 1][2]; if (from.oneWay) continue; const d = L[k] - L[way.k]; if (into.oneWay) { let e = k; while (e < p.length - 1 && p[e][2] === into) e++; const o = p[Math.min(e + 3, p.length - 1)][2]; return { kind: 'round', d, road: ROADNAME[o.name] || '' }; } const a = Math.atan2(p[k - 6 < 0 ? 0 : k - 2][0] - p[Math.max(k - 8, 0)][0], p[k - 2 < 0 ? 0 : k - 2][1] - p[Math.max(k - 8, 0)][1]), b = Math.atan2(p[k + 8][0] - p[k + 2][0], p[k + 8][1] - p[k + 2][1]), w = wrapPi(b - a); return { kind: Math.abs(w) < 0.4 ? 'straight' : w > 0 ? 'left' : 'right', d, road: ROADNAME[into.name] || '' }; } return null; }
}
