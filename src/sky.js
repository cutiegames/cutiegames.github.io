// Clouds: heaps of vapour that really exist above the island. They are marched a small tile at a time into a picture of the
// whole sky, and once more from the sun into a map of their shadows, which the ground, the sea and the god rays all read.
import { THREE, U, pass, draw } from './engine.js';
import { rng } from './util.js';
const TAU = Math.PI * 2;
const BASE = 430, TOP = 960, MID = 520, WIND = [5.4, 2.6], SPAN = 3200, FARC = 11000, WRAP = 9600, HN = 512;
export const CLOUDS = /* glsl */ `
uniform sampler2D uPanA, uPanB; uniform vec4 uPanOA, uPanOB; uniform float uPanMix; // origin xyz, time
vec2 panUv(vec3 d) { return vec2(atan(d.x, -d.z) / TAU + .5, pow(sat(asin(clamp(d.y, 0., 1.)) / 1.5708), .6)); }
vec3 panDir(vec3 P, vec4 o) { return normalize(P - vec3(${WIND[0]}, 0., ${WIND[1]}) * (uTime - o.w) - o.xyz); }
// light, height, haze, cover for a direction seen from the eye
vec4 cloudsAt(vec3 d, vec2 jog) {
  vec3 P = uCam + d * min((${MID}. - uCam.y) / max(d.y, .012), 9000.);
  return mix(textureLod(uPanA, panUv(panDir(P, uPanOA)) + jog, 0.), textureLod(uPanB, panUv(panDir(P, uPanOB)) + jog, 0.), uPanMix); }
`;
// Skin: round caps with sharp creases between them, and small heads that only grow on big heads.
const NOISE3 = /* glsl */ `uniform float uZ; in vec2 vUv; out vec4 o;
vec3 h33(vec3 p) { p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.xxy + p.yxx) * p.zyx); }
float cap(vec3 p, float n) { p *= n; vec3 i = floor(p), f = p - i; float d = 1.; for (int x = -1; x < 2; x++) for (int y = -1; y < 2; y++) for (int z = -1; z < 2; z++) { vec3 g = vec3(x, y, z), q = g + h33(mod(i + g, n) + n * 3.7) - f; d = min(d, dot(q, q)); } float b = max(0., 1. - min(1., d * 1.15) - .04) / .96; return b * inversesqrt(b + .1) * 1.0488; }
void main() { vec3 p = vec3(vUv, uZ), w = p + .02 * vec3(sin(TAU * (p.y * 2. + p.z)), sin(TAU * (p.z * 2. + p.x)), sin(TAU * (p.x * 2. + p.y))); float a = cap(w, 4.), b = cap(p, 8.), c = cap(p, 16.), d = cap(p, 26.); o = vec4(a * (.62 + .38 * b * (.6 + .4 * c)), b * (.6 + .4 * c * (.6 + .4 * d)), 0., 1.); }`;
/** Where the heaps stand: every cloud is a crowd of domes on one flat base. Red: height, green: steepness, blue: metres to the nearest cloud. */
function heaps() {
  const R = rng(41), H = new Float32Array(HN * HN), G = new Float32Array(HN * HN).fill(1), C = WRAP / HN, clouds = [];
  const kinds = [[13, 470, 520], [46, 300, 270], [84, 185, 140]]; for (const [n, size, tall] of kinds) for (let k = 0, t = 0; k < n && t < 2400; t++) { const x = R() * WRAP, z = R() * WRAP, r = size * (0.75 + R() * 0.5), wrap = (v) => v - Math.round(v / WRAP) * WRAP; if (clouds.some((c) => Math.hypot(wrap(c.x - x), wrap(c.z - z)) < (c.r + r) * 0.88 + 60)) continue; clouds.push({ x, z, r }); k++;
    const turn = 0.45 + (R() - 0.5) * 1.2, ca = Math.cos(turn), sa = Math.sin(turn), m = size > 500 ? 26 : size > 200 ? 16 : 9, soft = size > 500 ? 3.4 : size > 200 ? 2.2 : 1.5, /* the smaller the cloud, the rounder its shoulders */ th = tall * (size > 200 ? 0.75 + R() * 0.5 : 0.7 + R() * 0.3), px = (R() - 0.5) * 0.5, lean = 0.55 + R() * 0.25;
    const grain = size > 500 ? 1 : size > 200 ? 0.8 : 0.42; /* how deep the folds cut: small clouds stay whole and round */
    // one head on the heap: a dome of radius rr whose crown stands top metres above the base
    const head = (ex, ez, rr, top) => { const lx = x + (ex * ca - ez * sa) * r, lz = z + (ex * sa + ez * ca) * r, w = Math.ceil(rr / C) + 1, i0 = Math.round(lx / C), j0 = Math.round(lz / C), ry = Math.min(rr * 0.95, top), cy = top - ry;
      for (let j = j0 - w; j <= j0 + w; j++) for (let i = i0 - w; i <= i0 + w; i++) { const d = Math.hypot(i * C - lx, j * C - lz) / rr; if (d >= 1) continue; const o = (((j % HN) + HN) % HN) * HN + (((i % HN) + HN) % HN), u = Math.min(1, (1 - d) * soft), y = cy * u * (2 - u) + ry * Math.sqrt(1 - d * d); const v = Math.min(y, TOP - BASE - 25); if (v > H[o]) { H[o] = v; G[o] = grain; } } };
    // a broad low body, a summit (often with a lower twin) and turrets that step down from it, each with smaller heads at its shoulders
    const twin = R() < 0.6, tx = -px * 1.3 + (R() - 0.5) * 0.7, tz = (R() - 0.5) * 0.4, second = 0.5 + R() * 0.35, steep = 0.6 + R() * 0.7;
    for (let q = 0; q < m; q++) { const a = q * 2.4 + R() * 0.8, e = q === 0 ? 0 : Math.sqrt((q + R() * 0.5) / m) * 0.92, ex = q ? Math.cos(a) * e : px, ez = q ? Math.sin(a) * e * lean : 0, far = Math.min(1, Math.hypot(ex - px, ez) / 1.15), off = twin ? Math.min(1, Math.hypot(ex - tx, ez - tz) / 0.62) : 1;
      const roof = Math.max(Math.pow(1 - far * far, 1 + steep), second * Math.pow(1 - off * off, steep)), rr = r * (0.18 + 0.10 * R() + 0.12 * (1 - far)), top = Math.max(rr * 0.55, th * roof * (q ? 0.62 + 0.42 * R() : 1)); head(ex, ez, rr, top);
      if (top > rr * 0.9) for (let k = 0; k < (size > 200 ? 3 : 1); k++) { const b = R() * TAU, s = rr * (0.42 + R() * 0.22); head(ex + Math.cos(b) * rr * 0.72 / r, ez + Math.sin(b) * rr * 0.72 / r, s, top * (0.70 + R() * 0.24)); } } }
  const D = new Float32Array(HN * HN); for (let o = 0; o < D.length; o++) D[o] = H[o] > 0 ? 0 : 1e4; const at = (i, j) => ((j + HN) % HN) * HN + ((i + HN) % HN);
  for (let pass = 0; pass < 2; pass++) { for (let j = 0; j < HN; j++) for (let i = 0; i < HN; i++) { const o = at(i, j); D[o] = Math.min(D[o], D[at(i - 1, j)] + C, D[at(i, j - 1)] + C, D[at(i - 1, j - 1)] + C * 1.41, D[at(i + 1, j - 1)] + C * 1.41); } for (let j = HN - 1; j >= 0; j--) for (let i = HN - 1; i >= 0; i--) { const o = at(i, j); D[o] = Math.min(D[o], D[at(i + 1, j)] + C, D[at(i, j + 1)] + C, D[at(i + 1, j + 1)] + C * 1.41, D[at(i - 1, j + 1)] + C * 1.41); } }
  const out = new Uint16Array(HN * HN * 4), h = THREE.DataUtils.toHalfFloat; for (let j = 0; j < HN; j++) for (let i = 0; i < HN; i++) { const o = at(i, j), sx = (H[at(i + 1, j)] - H[at(i - 1, j)]) / (2 * C), sz = (H[at(i, j + 1)] - H[at(i, j - 1)]) / (2 * C); out[o * 4] = h(H[o]); out[o * 4 + 1] = h(Math.min(Math.hypot(sx, sz), 6)); out[o * 4 + 2] = h(Math.min(D[o], 3000)); out[o * 4 + 3] = h(G[o]); }
  const t = new THREE.DataTexture(out, HN, HN, THREE.RGBAFormat, THREE.HalfFloatType); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return t;
}
export const CLOUDBOX = { BASE, TOP, WRAP, WIND };
export const FIELD = /* glsl */ `
precision highp sampler3D; uniform sampler3D uVol; uniform sampler2D uHeap; uniform float uT;
// metres inside a cloud (negative: metres of clear air to go)
float skin; float heap(vec3 p, bool fine) {
  float y = p.y - ${BASE}.; p.xz -= vec2(${WIND[0]}, ${WIND[1]}) * uT; vec2 w = vec2(sin(y * .034 + p.z * .0111265 + sin(p.x * .0071995) * 2.), cos(y * .029 - p.x * .0117810 + sin(p.z * .0058905) * 2.)) * 34. * smoothstep(20., 150., y); /* the sides swell and draw in on the way up, never a straight wall */ vec4 m = textureLod(uHeap, (p.xz + w) / ${WRAP}. + .5 / ${HN}., 0.); if (m.r < 1.) return -max(m.b - 40., 12.);
  float s = (m.r - y) / sqrt(1. + m.g * m.g); if (s < -75.) return s + 70.;
  float n = texture(uVol, p / 457.1428571).r; skin = n; s += ((n - .62) * 135. + 8. * (1. - m.a)) * m.a - 48. * m.a * (1. - smoothstep(0., 110., y)); s = min(s, y * .8 + (n - .5) * 26.); if (fine && s > -30. && s < 60.) { float g = texture(uVol, p.zyx / 213.3333333).g; skin = n * .55 + g * .6; s += (g - .55) * 48. * mix(.55, 1., m.a); }
  return s; }
float vapour(vec3 p, bool fine) { return p.y < ${BASE}. || p.y > ${TOP}. ? 0. : sat(heap(p, fine) / 26.); }`;
const PAN = FIELD + /* glsl */ `
in vec2 vUv; out vec4 o; uniform vec3 uFrom;
void main() {
  float az = (vUv.x - .5) * TAU, el = pow(vUv.y, 1. / .6) * 1.5708; vec3 d = vec3(sin(az) * cos(el), sin(el), -cos(az) * cos(el)); if (d.y < .012) { o = vec4(.6, .5, 1., 0.); return; }
  float t0 = (${BASE}. - uFrom.y) / d.y, t1 = min((${TOP}. - uFrom.y) / d.y, ${FARC}.); if (t0 > ${FARC}.) { o = vec4(.6, .5, 1., 0.); return; }
  float t = t0 + 14. * h12(gl_FragCoord.xy), T = 1., li = 0., hi = 0., fa = 0.; bool met = false; vec3 L = normalize(vec3(uSun.x, max(uSun.y, .22), uSun.z)), free = normalize(L - d + vec3(0., .6, 0.));
  for (int i = 0; i < 56 && t < t1; i++) { vec3 p = uFrom + d * t; float s = heap(p, true), sk = skin, v = sat(s / 26.), st = clamp(t * .009, 14., 80.);
    if (T == 1. && s > 5. && !met) { met = true; t = max(t - s * .95, t0); continue; } /* overshot: step back to the skin, so that neighbours meet it at the same depth */
    if (v > .01) { float a = 1. - exp(-v * st * .045), q = 0.; q += vapour(p + L * 14., true) * 20.; q += vapour(p + L * 38., true) * 30.; q += vapour(p + L * 84., false) * 58.; q += vapour(p + L * 170., false) * 100.;
      float hh = (p.y - ${BASE}.) / ${TOP - BASE}., low = smoothstep(0., .30, hh);
      float nook = sat(-heap(p + free * 55., false) / 55.), build = mix(.50, 1.12, 1. - exp(-max(s, 0.) * .07)), fold = smoothstep(.36, .80, sk);
      float sun = exp(-q * .022) * .66 + exp(-q * .0060) * .34, sky = mix(.45, 1., nook) * mix(.55, 1., low);
      float lit = sun * mix(1., build, .75) * mix(.52, 1.06, nook) * mix(.55, 1.06, fold) * .80 + sky * mix(.70, 1.05, fold) * .16 + (1. - low) * .07 * smoothstep(.40, .80, texture(uVol, p / 620.).r); /* light off the sea finds the bulges of the flat base */ li += T * a * lit; hi += T * a * hh; fa += T * a * t; T *= 1. - a; if (T < .02) break; t += st; }
    else t += max(st * .8, -s * .8); }
  float A = 1. - T, k = max(A, .001); fa /= k; o = vec4(li / k, hi / k, sat(fa / 9000.), A * smoothstep(${FARC}., 5500., fa)); if (A < .004) o = vec4(.7, .5, .5, 0.); }`;
const SHADE = FIELD + /* glsl */ `in vec2 vUv; out vec4 o; void main() { vec2 g = (vUv - .5) * ${SPAN}.; vec2 k = uSun.xz / max(uSun.y, .3); float s = 0.; for (int i = 0; i < 8; i++) { float y = ${BASE}. + (float(i) + .4) * ${(TOP - BASE) / 8}; s += vapour(vec3(g + k * y, y).xzy, false); } o = vec4(exp(-s * 1.3)); }`;
export const SHADOWSPAN = SPAN;

export class Clouds {
  constructor(r, still) {
    this.r = r; const L = THREE.LinearFilter, n = 80, vol = new THREE.WebGL3DRenderTarget(n, n, n, { depthBuffer: false }); vol.texture.wrapS = vol.texture.wrapT = vol.texture.wrapR = THREE.RepeatWrapping; vol.texture.minFilter = vol.texture.magFilter = L; const mk = pass(NOISE3, { uZ: { value: 0 } });
    for (let z = 0; z < n; z++) { mk.uniforms.uZ.value = (z + 0.5) / n; draw(r, mk, vol, z); }
    [this.w, this.h] = still ? [2304, 576] : [3072, 768]; this.nx = 8; this.ny = 6; const o = { depthBuffer: false, wrapS: THREE.RepeatWrapping, minFilter: L, magFilter: L };
    this.p = [0, 1, 2].map(() => new THREE.WebGLRenderTarget(this.w, this.h, o)); this.o = [0, 1, 2].map(() => new THREE.Vector4()); this.t = { value: 0 }; this.from = { value: new THREE.Vector3() }; const v = { value: vol.texture }, hp = { value: heaps() };
    this.pan = pass(PAN, { uVol: v, uHeap: hp, uT: this.t, uFrom: this.from }); this.shade = pass(SHADE, { uVol: v, uHeap: hp, uT: { value: 0 } }); this.map = new THREE.WebGLRenderTarget(512, 512, { depthBuffer: false, minFilter: L, magFilter: L }); U.uCloudMap.value = this.map.texture; this.k = 0; this.f = 0; this.full = true; this.sun = this.pan.uniforms.uSun = { value: new THREE.Vector3(0, 9, 0) }; /* every round of tiles keeps the sun it began with */
  }
  /** A smaller picture of the sky for slower cards. */
  size(w) { this.w = w; }
  /** One tile of sky per frame; all of it at once the first time or when asked. */
  update(time, cam, all, skip, hurry, high) {
    const r = this.r, N = this.nx * this.ny, far = this.o[1]; if (!this.rush && !high && (Math.hypot(cam.x - far.x, cam.y - far.y, cam.z - far.z) > 110 || Math.abs(time - far.w) > 14)) { this.rush = N * 2; this.k = 0; } /* carried somewhere else: paint it anew, some tiles a frame so that nothing hitches */ if (skip && !all && !this.rush && !this.full) return; if (this.f++ % 3 === 0 || all) { this.shade.uniforms.uT.value = time; draw(r, this.shade, this.map); } if (all) this.k = 0;
    for (let turn = all || this.full ? 2 : 1; turn--;) { const c = this.p[2]; for (let q = all || this.full ? N : this.rush ? (hurry ? 8 : 3) : this.sun.value.distanceToSquared(U.uSun.value) > 1e-6 ? 2 : 1; q--;) { if (this.rush) this.rush--; if (this.k === 0) { this.t.value = time; this.from.value.copy(cam); this.sun.value.copy(U.uSun.value); if (c.width !== this.w) c.setSize(this.w, this.w / 4); this.o[2].set(cam.x, cam.y, cam.z, time); }
      const i = this.k % this.nx, j = (this.k / this.nx) | 0, w = c.width / this.nx, h = c.height / this.ny; c.scissorTest = true; c.scissor.set(i * w, j * h, w, h); draw(r, this.pan, c); if (++this.k >= N) break; }
      if (this.k >= N) { this.k = 0; this.p.push(this.p.shift()); this.o.push(this.o.shift()); const [b, a] = [1, 0]; U.uPanA.value = this.p[a].texture; U.uPanB.value = this.p[b].texture; U.uPanOA.value = this.o[a]; U.uPanOB.value = this.o[b]; } }
    if (all) this.rush = 0; this.full = false; U.uPanMix.value = all ? 1 : this.k / N;
  }
}
