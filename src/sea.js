// The sea as one set of rules, told twice: once for the graphics card (GLSL below) and once for everything that floats (class Sea).
// Swell: six long-crested waves that travel at deep-water speed and come in sets. Surf: where the bed rises the same sea turns into rows of
// breakers that bunch up, steepen, topple and run up the sand; one clock drives the breaker, its foam and the wash, so they always arrive together.
import { THREE, U } from './engine.js';
import { SX, SZ, NX, NZ } from './world.js';
import { WAVES, PERIOD } from './waves.js';
import { rng, clamp, smooth } from './util.js';

const NW = 128, NW2 = NX / 2, NH2 = NZ / 2; // cells in the wave tiles, and in the map of the shore
/** Metres from the waterline, the way to the nearest land, and where the beaches are: measured once from the finished island. */
function shoreMap(world) {
  const D = new Float32Array(NW2 * NH2), cell = SX / NW2, INF = 1e12, H = world.heights, at = (i, j) => (j * 2 + 1) * NX + i * 2 + 1, n = NW2, m = NH2;
  for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) D[j * n + i] = H[at(i, j)] > 0 ? 0 : INF;
  const v = new Int32Array(n), z = new Float64Array(n + 1), g = new Float64Array(n), line = (o, s, n) => { let k = 0; for (let q = 0; q < n; q++) g[q] = D[o + q * s]; v[0] = 0; z[0] = -INF; z[1] = INF; for (let q = 1; q < n; q++) { let x; for (;;) { x = (g[q] + q * q - g[v[k]] - v[k] * v[k]) / (2 * q - 2 * v[k]); if (x > z[k] || k === 0) break; k--; } if (x <= z[k]) { v[k] = q; } else { v[++k] = q; z[k] = x; } z[k + 1] = INF; } k = 0; for (let q = 0; q < n; q++) { while (z[k + 1] < q) k++; const d = q - v[k]; D[o + q * s] = d * d + g[v[k]]; } };
  for (let i = 0; i < n; i++) line(i, n, m); for (let j = 0; j < m; j++) line(j * n, 1, n);
  for (let o = 0; o < D.length; o++) D[o] = Math.min(Math.sqrt(D[o]) * cell, 400);
  const T = new Float32Array(D.length); const blur = (a, b) => { for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const o = j * n + i, l = i ? o - 1 : o, r = i < n - 1 ? o + 1 : o, u = j ? o - n : o, d = j < m - 1 ? o + n : o; b[o] = a[o] * 0.4 + (a[l] + a[r] + a[u] + a[d]) * 0.15; } }; for (let q = 0; q < 3; q++) { blur(D, T); blur(T, D); }
  const out = new Float32Array(n * m * 4);
  for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const o = j * n + i, x = ((i + 0.5) / n - 0.5) * SX, y = ((j + 0.5) / m - 0.5) * SZ, gx = D[j * n + Math.min(i + 2, n - 1)] - D[j * n + Math.max(i - 2, 0)], gz = D[Math.min(j + 2, m - 1) * n + i] - D[Math.max(j - 2, 0) * n + i], l = Math.hypot(gx, gz) || 1, h = world.heightAt(x, y); let d = D[o];
    if (h > 0) d = 0; else if (d < 9) { const near = -h / Math.max(world.slopeAt(x, y), 0.05); d = d * smooth(3, 9, d) + Math.min(near, d + 3) * (1 - smooth(3, 9, d)); }
    out[o * 4] = d; out[o * 4 + 1] = -gx / l; out[o * 4 + 2] = -gz / l; out[o * 4 + 3] = d < 90 && Math.hypot(x - world.lake.x, y - world.lake.z) > 90 ? smooth(0.38, 0.8, world.beachiness(x, y)) : 0; }
  return out;
}

/* how far a rock comes out of the water, and how wide it is at the water line */
const tip = (o) => o[1] + 0.78 * o[3], girth = (o) => o[3] * 1.2 * Math.sqrt(Math.max(0.12, 1 - (o[1] / (0.78 * o[3])) ** 2));
export class Sea {
  constructor(world) {
    this.w = world; this.t = 0; const R = rng(77), W = (this.wavs = new Float32Array(NW * NW * 4)), per = [4, 6, 5, 16]; // four smooth tiles
    for (let c = 0; c < 4; c++) { const P = per[c], g = Array.from({ length: P * P }, () => R()), S = (v) => v * v * v * (v * (v * 6 - 15) + 10); let lo = 9, hi = -9; for (let j = 0; j < NW; j++) for (let i = 0; i < NW; i++) { const x = i / NW * P, y = j / NW * P, a = x | 0, b = y | 0, u = S(x - a), v = S(y - b), q = (m, n) => g[(n % P) * P + (m % P)], k = (q(a, b) * (1 - u) + q(a + 1, b) * u) * (1 - v) + (q(a, b + 1) * (1 - u) + q(a + 1, b + 1) * u) * v; W[(j * NW + i) * 4 + c] = k; lo = Math.min(lo, k); hi = Math.max(hi, k); } for (let o = c; o < W.length; o += 4) W[o] = (W[o] - lo) / (hi - lo); }
    const half = (a) => { const h = new Uint16Array(a.length); for (let i = 0; i < a.length; i++) h[i] = THREE.DataUtils.toHalfFloat(a[i]); return h; }, tex = (d, n, m, wrap) => { const x = new THREE.DataTexture(half(d), n, m, THREE.RGBAFormat, THREE.HalfFloatType); x.minFilter = x.magFilter = THREE.LinearFilter; if (wrap) x.wrapS = x.wrapT = THREE.RepeatWrapping; x.needsUpdate = true; return x; };
    this.shore = shoreMap(world); /* rocks that stand in the water: the same map says, below zero, how close they are */ for (const o of [...world.rocks.filter((o) => o[3] > 1.4 && tip(o) > -0.6).map((o) => [o[0], o[2], girth(o), smooth(-0.6, 0.25, tip(o))]), ...world.islets.stacks.flatMap((o) => o.parts.map((p) => [o.x + p[0], o.z + p[1], (p[2] + p[4]) * 0.33]))]) { const e = Math.ceil((o[2] + 6) / SX * NW2), i = Math.round((o[0] / SX + 0.5) * NW2 - 0.5), j = Math.round((o[1] / SZ + 0.5) * NH2 - 0.5); for (let y = Math.max(0, j - e); y <= Math.min(NH2 - 1, j + e); y++) for (let x = Math.max(0, i - e); x <= Math.min(NW2 - 1, i + e); x++) { const p = (y * NW2 + x) * 4, d = Math.hypot(((x + 0.5) / NW2 - 0.5) * SX - o[0], ((y + 0.5) / NH2 - 0.5) * SZ - o[1]) - o[2]; if (this.shore[p] > 0 && this.shore[p + 3] < 0.3) this.shore[p + 3] = Math.min(this.shore[p + 3], -smooth(5.5, 0.2, d) * (o[3] ?? 1)); } }
    U.uWav.value = tex(W, NW, NW, true); U.uShore.value = tex(this.shore, NW2, NH2); this.rip = new Ripples(world, this); this.crags = world.rocks.filter((o) => o[1] < 0.6 && o[3] > 1.4 && tip(o) > -0.1 && world.heightAt(o[0], o[2]) < -0.4).map((o) => [o[0], o[2], girth(o), 0]).concat(world.islets.stacks.flatMap((o) => o.parts.map((p) => [o.x + p[0], o.z + p[1], Math.max(p[2], p[4]) * 0.55, 0])));
    for (let j = 2; j < NH2 - 2; j += 2) for (let i = 2; i < NW2 - 2; i += 2) { const o = (j * NW2 + i) * 4, S = this.shore[o]; if (S > 0.8 && S < 3.6 && this.shore[o + 3] < 0.06) this.crags.push([((i + 0.5) / NW2 - 0.5) * SX, ((j + 0.5) / NH2 - 0.5) * SZ, 0.2, 0]); } this.near = []; this.q = [0, 0, 0, 0]; this.k = [0, 0, 0, 0];
  }
  wav(x, y, out = this.q) { x = (x - Math.floor(x)) * NW - 0.5; y = (y - Math.floor(y)) * NW - 0.5; const a = Math.floor(x), b = Math.floor(y), u = x - a, v = y - b, M = NW - 1, W = this.wavs, p = (((b & M) * NW) + (a & M)) * 4, q = (((b & M) * NW) + ((a + 1) & M)) * 4, r = ((((b + 1) & M) * NW) + (a & M)) * 4, s = ((((b + 1) & M) * NW) + ((a + 1) & M)) * 4; for (let c = 0; c < 4; c++) out[c] = (W[p + c] * (1 - u) + W[q + c] * u) * (1 - v) + (W[r + c] * (1 - u) + W[s + c] * u) * v; return out; }
  coast(x, z, out = this.k) { x = clamp((x / SX + 0.5) * NW2 - 0.5, 0, NW2 - 1.001); z = clamp((z / SZ + 0.5) * NH2 - 0.5, 0, NH2 - 1.001); const a = x | 0, b = z | 0, u = x - a, v = z - b, W = this.shore, p = (b * NW2 + a) * 4; for (let c = 0; c < 4; c++) out[c] = (W[p + c] * (1 - u) + W[p + 4 + c] * u) * (1 - v) + (W[p + NW2 * 4 + c] * (1 - u) + W[p + NW2 * 4 + 4 + c] * u) * v; return out; }
  swell(x, z, t = this.t) { const n = this.wav(x / 900, z / 900); x += (n[0] - 0.5) * 46; z += (n[1] - 0.5) * 46; const set = 0.55 + 0.9 * this.wav(x / 1300 - t * 0.0021, z / 1300 - t * 0.0012)[2]; let h = 0; for (let i = 0; i < 6; i++) { const w = WAVES[i], a = x * w[0] + z * w[1] - t * w[3]; h += w[2] * (i < 3 ? set : 1) * (Math.sin(a) - 0.3 * Math.cos(2 * a)); } return h; }
  surf(S, k, big) { const w = k + 0.5 - Math.floor(k + 0.5) - 0.5, broke = smooth(15, 8, S), h = (0.12 + 0.62 * smooth(72, 22, S)) * (1 - 0.38 * broke) * smooth(0, 9, S), face = 0.24 - 0.155 * smooth(60, 16, S); return big * h * (w > 0 ? Math.exp(-w * (5 + 2.5 * broke)) : smooth(-face, 0, w)) - big * h * 0.16; }
  /** Height of the water at a place, and in `push` how hard it shoves towards the land. */
  level(x, z, t = this.t) {
    this.push = 0; const L = this.w.lake; if (Math.hypot(x - L.x, z - L.z) < 66) return L.level; const g = this.w.heightAt(x, z), c = this.coast(x, z), S = c[0], beach = c[3], deep = smooth(-1, -6, g); this.sx = c[1]; this.sz = c[2]; let y = 0.02 + (deep > 0 ? this.swell(x, z, t) * deep : 0);
    const b = t / PERIOD + this.wav(x / 620, z / 620)[0] * 2.4; if (S > 0.05 && S < 78 && beach > 0.02) { const k = b + 0.4 * Math.sqrt(S), id = Math.floor(k + 0.5), big = beach * (0.42 + 0.95 * smooth(0.3, 0.72, this.wav(x / 300 + id * 0.37, z / 300 + id * 0.37)[1])); y += this.surf(S, k, big); const w = k + 0.5 - id - 0.5; this.push = big * smooth(24, 12, S) * (w > -0.05 && w < 0.22 ? 1 : w > 0.3 ? -0.22 : 0); }
    if (g > -1.2) { const k = Math.floor(b), w = b - k; y += smooth(-1.2, 0, g) * (0.02 + 0.36 * smooth(0, 0.26, w) * (1 - smooth(0.3, 1, w)) * (0.35 + 0.95 * smooth(0.3, 0.72, this.wav(x / 300 + k * 0.37, z / 300 + k * 0.37)[1]))); } return y;
  }
  /** The breaker that is on its way here: metres to the beach, the way to it, how far its crest still is (below zero: coming, above: gone by) and how big it is. */
  breaker(x, z, t = this.t) { const c = this.coast(x, z), S = c[0], b = t / PERIOD + this.wav(x / 620, z / 620)[0] * 2.4, k = b + 0.4 * Math.sqrt(S), id = Math.floor(k + 0.5); return { S, sx: c[1], sz: c[2], beach: c[3], b, id, w: k - id, big: c[3] * (0.42 + 0.95 * smooth(0.3, 0.72, this.wav(x / 300 + id * 0.37, z / 300 + id * 0.37)[1])) }; }
  /** A place where waves meet rock, not far from the eye. */
  crag(x, z) { if (!this.nx || Math.hypot(x - this.nx, z - this.nz) > 30) { this.nx = x || 1; this.nz = z; this.near = this.crags.filter((q) => Math.hypot(q[0] - x, q[1] - z) < 130); } return this.near[(Math.random() * this.near.length) | 0]; }
  /** Level and tilt under something that floats, `r` metres long. */
  float(x, z, r = 1, t = this.t) { const a = this.level(x + r, z, t), b = this.level(x - r, z, t), c = this.level(x, z + r, t), d = this.level(x, z - r, t); return [(a + b + c + d) / 4, (a - b) / (2 * r), (c - d) / (2 * r)]; }
}

/** Rings, wakes and foam around the van: a small sheet of water that really is a sheet of water. It travels with the van in whole cells. */
const NR = 128, CR = 0.42;
class Ripples {
  constructor(world, sea) { this.w = world; this.h = new Float32Array(NR * NR); this.o = new Float32Array(NR * NR); this.f = new Float32Array(NR * NR); this.wet = new Uint8Array(NR * NR); this.t = new Float32Array(NR * NR); this.px = new Uint8Array(NR * NR * 4); for (let i = 0; i < this.px.length; i += 4) { this.px[i] = this.px[i + 1] = 128; } const x = (this.tex = new THREE.DataTexture(this.px, NR, NR, THREE.RGBAFormat, THREE.UnsignedByteType)); x.minFilter = x.magFilter = THREE.LinearFilter; x.needsUpdate = true; U.uRip.value = x; U.uRipAt.value.set(0, 0, 0, 0); this.i = this.j = 1e9; this.life = 0; this.acc = 0; }
  move(i, j) { const di = i - this.i, dj = j - this.j; if (!di && !dj) return; const far = Math.abs(di) >= NR || Math.abs(dj) >= NR; for (const a of [this.h, this.o, this.f]) { if (far) { a.fill(0); continue; } this.t.set(a); for (let y = 0; y < NR; y++) for (let x = 0; x < NR; x++) { const X = x + di, Y = y + dj; a[y * NR + x] = X >= 0 && Y >= 0 && X < NR && Y < NR ? this.t[Y * NR + X] : 0; } }
    this.i = i; this.j = j; for (let y = 0; y < NR; y++) for (let x = 0; x < NR; x++) { const wx = (i + x - NR / 2) * CR, wz = (j + y - NR / 2) * CR, L = this.w.lake; this.wet[y * NR + x] = this.w.heightAt(wx, wz) < (Math.hypot(wx - L.x, wz - L.z) < 66 ? L.level : 0.05) ? 1 : 0; } }
  /** Push the water at a place: `a` metres up (or down), over `r` metres, leaving `foam`. */
  poke(x, z, r, a, foam = 0) { const cx = x / CR - this.i + NR / 2, cz = z / CR - this.j + NR / 2, q = r / CR; if (cx < 2 || cz < 2 || cx > NR - 3 || cz > NR - 3) return; if (!this.on) return; this.life = 6; for (let y = Math.max(1, Math.ceil(cz - q * 2)); y <= Math.min(NR - 2, cz + q * 2); y++) for (let k = Math.max(1, Math.ceil(cx - q * 2)); k <= Math.min(NR - 2, cx + q * 2); k++) { const d = ((k - cx) ** 2 + (y - cz) ** 2) / (q * q), o = y * NR + k, e = Math.exp(-d * 1.4); if (!this.wet[o]) continue; this.h[o] += a * e; if (foam) this.f[o] = Math.min(1, this.f[o] + foam * e); } }
  /** The sheet follows the van while there is something to show on it. */
  begin(x, z) { this.life = 6; this.move(Math.round(x / CR), Math.round(z / CR)); this.on = true; }
  update(dt, x, z) {
    if (!this.on) return; this.life -= dt; if (this.life <= 0) { this.on = false; this.h.fill(0); this.o.fill(0); this.f.fill(0); U.uRipAt.value.w = 0; return; }
    this.move(Math.round(x / CR), Math.round(z / CR)); this.acc = Math.min(this.acc + dt, 0.04); let steps = 0; const wet = this.wet, f = this.f;
    while (this.acc >= 1 / 60) { this.acc -= 1 / 60; steps++; const h = this.h, o = this.o; for (let y = 1; y < NR - 1; y++) for (let q = y * NR + 1, e = y * NR + NR - 1; q < e; q++) { if (!wet[q]) { o[q] = 0; continue; } const m = h[q], a = wet[q - 1] ? h[q - 1] : m, b = wet[q + 1] ? h[q + 1] : m, c = wet[q - NR] ? h[q - NR] : m, d = wet[q + NR] ? h[q + NR] : m; o[q] = (m + (m - o[q]) * 0.985 + 0.17 * (a + b + c + d - 4 * m)) * 0.9985; f[q] *= 0.988; } this.h = o; this.o = h; }
    if (!steps) return; const H = this.h, P = this.px; for (let y = 1; y < NR - 1; y++) { const ey = Math.min(y, NR - 1 - y); for (let q = 1; q < NR - 1; q++) { const k = y * NR + q, p = k * 4, e = Math.min(1, Math.min(ey, q, NR - 1 - q) / 14); P[p] = clamp(128 + (H[k + 1] - H[k - 1]) / (2 * CR) * 150 * e, 0, 255); P[p + 1] = clamp(128 + (H[k + NR] - H[k - NR]) / (2 * CR) * 150 * e, 0, 255); P[p + 2] = f[k] * 255 * e; } }
    this.tex.needsUpdate = true; U.uRipAt.value.set(this.i * CR, this.j * CR, 1 / (NR * CR), Math.min(1, this.life));
  }
}
