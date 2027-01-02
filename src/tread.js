// Grass remembers: tyres press it down along the way they went, and it takes most of a minute to stand up again.
import { THREE, U } from './engine.js';
const N = 256, CELL = 0.25, SPAN = N * CELL, HALF = N / 2, REST = 50; // a sheet of 64 metres that wraps round and travels with the van
export class Tread {
  constructor() { this.px = new Uint8Array(N * N * 4); for (let i = 0; i < this.px.length; i += 4) this.px[i + 1] = this.px[i + 2] = 128; const x = (this.tex = new THREE.DataTexture(this.px, N, N, THREE.RGBAFormat, THREE.UnsignedByteType)); x.minFilter = x.magFilter = THREE.LinearFilter; x.wrapS = x.wrapT = THREE.RepeatWrapping; x.needsUpdate = true; U.uTread.value = x; this.i = this.j = null; this.k = 0; this.life = 0; this.last = [null, null, null]; }
  wipe(k) { const o = k * 4, P = this.px; P[o] = 0; P[o + 1] = P[o + 2] = 128; }
  move(i, j) { // what comes into the sheet on one side has just left it on the other
    if (this.i === null || Math.abs(i - this.i) >= N || Math.abs(j - this.j) >= N) { for (let k = 0; k < N * N; k++) this.wipe(k); this.i = i; this.j = j; return; }
    while (this.i !== i) { const d = Math.sign(i - this.i), c = (((this.i + (d > 0 ? HALF : -HALF - 1 + 1)) % N) + N) % N; this.i += d; for (let y = 0; y < N; y++) this.wipe(y * N + c); } while (this.j !== j) { const d = Math.sign(j - this.j), r = (((this.j + (d > 0 ? HALF : -HALF)) % N) + N) % N; this.j += d; for (let x = 0; x < N; x++) this.wipe(r * N + x); } }
  press(x, z, r, a, dx, dz) { const q = r / CELL, cx = x / CELL, cz = z / CELL, P = this.px; for (let b = Math.ceil(cz - q); b <= cz + q; b++) for (let c = Math.ceil(cx - q); c <= cx + q; c++) { const e = a * Math.min(1, 1.6 * (1 - Math.hypot(c - cx, b - cz) / q)) * 255; if (e <= 0) continue; const o = ((((b % N) + N) % N) * N + (((c % N) + N) % N)) * 4; if (P[o] > e) continue; P[o] = e; P[o + 1] = 128 + dx * 120; P[o + 2] = 128 + dz * 120; } this.life = REST; }
  update(dt, d, team) {
    if (team) { this.move(Math.floor(d.x / CELL), Math.floor(d.z / CELL)); this.last = [null, null, null]; for (const m of team) { const b = m.b; if (m.state !== 'foot' || !b.ground || b.v < 0.4) continue; if (Math.hypot(b.x - d.x, b.z - d.z) < 26) this.press(b.x, b.z, 0.34, 0.55, Math.sin(b.yaw), Math.cos(b.yaw)); } return this.rise(dt); }
    this.move(Math.floor(d.x / CELL), Math.floor(d.z / CELL)); const s = Math.sin(d.yaw), c = Math.cos(d.yaw), on = (d.surface === 'grass' || d.surface === 'sand') && !d.air, way = d.v < 0 ? -1 : 1, wide = d.race ? 0.52 : 0.38;
    [[0.95, wide, 1], [-0.95, wide, 1], [0, 0.8, 0.42]].forEach(([e, r, a], w) => { if (w === 2 && d.surface === 'sand') { this.last[w] = null; return; } const x = d.x + c * e - s * 1.28 * way, z = d.z - s * e - c * 1.28 * way, l = this.last[w]; if (!on) { this.last[w] = null; return; } const m = l ? Math.hypot(x - l[0], z - l[1]) : 0; if (l && m < 0.12) return; if (l && m < 4) { const n = Math.ceil(m / 0.2), ux = (x - l[0]) / m, uz = (z - l[1]) / m; for (let k = 1; k <= n; k++) this.press(l[0] + (x - l[0]) * k / n, l[1] + (z - l[1]) * k / n, r, a, ux, uz); } this.last[w] = [x, z]; });
    this.rise(dt);
  }
  rise(dt) {
    if (this.life <= 0) return; this.life -= dt; const P = this.px, n = Math.min(N * N, Math.ceil((dt * N * N * 255) / REST / 2)); for (let q = 0; q < n; q++) { const o = this.k * 4; if (P[o] > 1) P[o] -= 2; else P[o] = 0; this.k = (this.k + 1) % (N * N); } this.tex.needsUpdate = true;
  }
}
