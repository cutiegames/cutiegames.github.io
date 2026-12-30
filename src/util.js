export const TAU = Math.PI * 2;
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt));
export const wrapPi = (a) => { a = (a + Math.PI) % TAU; return (a < 0 ? a + TAU : a) - Math.PI; };
export function rng(seed) {
  let s = seed >>> 0;
  return () => { s = (s + 0x6d2b79f5) >>> 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
// 2D gradient noise, about -1..1
const P = new Uint8Array(512), GX = new Float32Array(256), GY = new Float32Array(256);
{ const r = rng(1234), p = [...Array(256).keys()];
  for (let i = 255; i > 0; i--) { const j = (r() * (i + 1)) | 0; [p[i], p[j]] = [p[j], p[i]]; }
  for (let i = 0; i < 512; i++) P[i] = p[i & 255];
  for (let i = 0; i < 256; i++) { const a = r() * TAU; GX[i] = Math.cos(a); GY[i] = Math.sin(a); } }
export function noise(x, y) {
  const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi, X = xi & 255, Y = yi & 255;
  const u = fx * fx * fx * (fx * (fx * 6 - 15) + 10), v = fy * fy * fy * (fy * (fy * 6 - 15) + 10);
  const a = P[X + P[Y]], b = P[X + 1 + P[Y]], c = P[X + P[Y + 1]], d = P[X + 1 + P[Y + 1]];
  const l = (GX[a] * fx + GY[a] * fy) * (1 - u) + (GX[b] * (fx - 1) + GY[b] * fy) * u;
  const m = (GX[c] * fx + GY[c] * (fy - 1)) * (1 - u) + (GX[d] * (fx - 1) + GY[d] * (fy - 1)) * u;
  return (l * (1 - v) + m * v) * 1.5;
}
export function fbm(x, y, oct = 4) { let s = 0, a = 0.5; for (let i = 0; i < oct; i++) { s += a * noise(x, y); x = x * 2.03 + 17.1; y = y * 2.03 - 9.7; a *= 0.5; } return s; }
export const hex = (h) => [((h >> 16) & 255) / 255, ((h >> 8) & 255) / 255, (h & 255) / 255];

// the shader's swell, without its slow bend (near enough for hulls)
const WAVES = [[0.150, 0.085, 0.36, 0.95], [0.255, 0.190, 0.20, 1.45], [0.31, -0.27, 0.12, 1.8], [0.62, 0.50, 0.075, 2.55]];
export function swell(x, z, t) { let h = 0, sx = 0, sz = 0; for (const [a, b, A, w] of WAVES) { const q = x * a + z * b - t * w; h += A * (Math.sin(q) - 0.28 * Math.cos(2 * q)); const d = A * (Math.cos(q) + 0.56 * Math.sin(2 * q)); sx += d * a; sz += d * b; } return [h, sx, sz]; }
