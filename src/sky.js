// Clouds: heaps of vapour that really exist above the island. They are marched a small tile at a time into a picture of the
// whole sky, and once more from the sun into a map of their shadows, which the ground, the sea and the god rays all read.
import { THREE, U, pass, draw } from './engine.js';
const BASE = 430, TOP = 780, MID = 510, WIND = [5.4, 2.6], SPAN = 3200, FARC = 11000;
export const CLOUDS = /* glsl */ `
uniform sampler2D uPanA, uPanB; uniform vec4 uPanOA, uPanOB; uniform float uPanMix; // origin xyz, time
vec2 panUv(vec3 d) { return vec2(atan(d.x, -d.z) / TAU + .5, pow(sat(asin(clamp(d.y, 0., 1.)) / 1.5708), .6)); }
vec3 panDir(vec3 P, vec4 o) { return normalize(P - vec3(${WIND[0]}, 0., ${WIND[1]}) * (uTime - o.w) - o.xyz); }
// light, height, haze, cover for a direction seen from the eye
vec4 cloudsAt(vec3 d, vec2 jog) {
  vec3 P = uCam + d * min((${MID}. - uCam.y) / max(d.y, .012), 9000.);
  return mix(textureLod(uPanA, panUv(panDir(P, uPanOA)) + jog, 0.), textureLod(uPanB, panUv(panDir(P, uPanOB)) + jog, 0.), uPanMix); }
`;
const NOISE3 = /* glsl */ `uniform float uZ; in vec2 vUv; out vec4 o;
vec3 h33(vec3 p) { p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.xxy + p.yxx) * p.zyx); }
float wor(vec3 p, float n) { p *= n; vec3 i = floor(p), f = p - i; float d = 1.; for (int x = -1; x < 2; x++) for (int y = -1; y < 2; y++) for (int z = -1; z < 2; z++) { vec3 g = vec3(x, y, z), q = g + h33(mod(i + g, n) + n * 3.7) - f; d = min(d, dot(q, q)); } return 1. - sqrt(d); }
void main() { vec3 p = vec3(vUv, uZ); float a = wor(p, 4.), b = wor(p, 8.), c = wor(p, 16.), d = wor(p, 27.); o = vec4(a * .60 + b * .28 + c * .12, b * .58 + c * .29 + d * .13, 0., 1.); }`;
const FIELD = /* glsl */ `
precision highp sampler3D; uniform sampler3D uVol; uniform float uT;
float cover(vec2 q) { float a = textureLod(uNoise, q / 4700. + .13, 2.).g, b = textureLod(uNoise, q / 2300. + .4, 2.).r; return smoothstep(.49, .82, a * .45 + b * .55); }
float vapour(vec3 p, bool fine) {
  float h = (p.y - ${BASE}.) / ${TOP - BASE}.; if (h < 0. || h > 1.) return 0.;
  p.xz -= vec2(${WIND[0]}, ${WIND[1]}) * uT; float c = cover(p.xz); if (c < .02) return 0.;
  // heaps: big round lobes sit on a flat base, smaller ones on those
  float n = texture(uVol, p / vec3(1150., 1000., 1150.)).r, d = c * .95 + (n - .50) * 1.5 - h * h * .8 - h * .25 - .30; if (d < -.12) return 0.; if (fine) d += (texture(uVol, p.zyx / 330.).g - .52) * .55 * smoothstep(.0, .15, h);
  return sat(d * 6.) * smoothstep(0., .06, h); }`;
const PAN = FIELD + /* glsl */ `
in vec2 vUv; out vec4 o; uniform vec3 uFrom;
void main() {
  float az = (vUv.x - .5) * TAU, el = pow(vUv.y, 1. / .6) * 1.5708; vec3 d = vec3(sin(az) * cos(el), sin(el), -cos(az) * cos(el)); if (d.y < .012) { o = vec4(.6, .5, 1., 0.); return; }
  float t0 = (${BASE}. - uFrom.y) / d.y, t1 = min((${TOP}. - uFrom.y) / d.y, ${FARC}.); if (t0 > ${FARC}.) { o = vec4(.6, .5, 1., 0.); return; }
  const int S = 44; float st = (t1 - t0) / float(S), t = t0 + st * (.25 + .5 * h12(gl_FragCoord.xy)), T = 1., li = 0., hi = 0., fa = 0.; vec3 L = normalize(vec3(uSun.x, max(uSun.y, .22), uSun.z));
  for (int i = 0; i < S; i++) { vec3 p = uFrom + d * t; float v = vapour(p, true);
    if (v > .01) { float a = 1. - exp(-v * min(st, 60.) * .035), q = 0.; q += vapour(p + L * 16., true) * 22.; q += vapour(p + L * 44., false) * 34.; q += vapour(p + L * 92., false) * 60.; q += vapour(p + L * 180., false) * 100.;
      float hh = (p.y - ${BASE}.) / ${TOP - BASE}., lit = exp(-q * .021) * .82 + exp(-q * .005) * .18; lit = lit * .86 + .20 * hh; li += T * a * lit; hi += T * a * hh; fa += T * a * t; T *= 1. - a; if (T < .02) break; }
    t += st; }
  float A = 1. - T, k = max(A, .001); fa /= k; o = vec4(li / k, hi / k, sat(fa / 9000.), A * smoothstep(${FARC}., 5500., fa)); if (A < .004) o = vec4(.7, .5, .5, 0.); }`;
const SHADE = FIELD + /* glsl */ `in vec2 vUv; out vec4 o; void main() { vec2 g = (vUv - .5) * ${SPAN}.; vec2 k = uSun.xz / max(uSun.y, .3); float s = 0.; for (int i = 0; i < 9; i++) { float y = ${BASE}. + (float(i) + .5) * 38.; s += vapour(vec3(g + k * y, y).xzy, i > 0 && i < 5); } o = vec4(exp(-s * 1.1)); }`;
export const SHADOWSPAN = SPAN;

export class Clouds {
  constructor(r, still) {
    this.r = r; const L = THREE.LinearFilter, n = 64, vol = new THREE.WebGL3DRenderTarget(n, n, n, { depthBuffer: false }); vol.texture.wrapS = vol.texture.wrapT = vol.texture.wrapR = THREE.RepeatWrapping; vol.texture.minFilter = vol.texture.magFilter = L; const mk = pass(NOISE3, { uZ: { value: 0 } });
    for (let z = 0; z < n; z++) { mk.uniforms.uZ.value = (z + 0.5) / n; draw(r, mk, vol, z); }
    [this.w, this.h] = still ? [1536, 384] : [3072, 768]; this.nx = 8; this.ny = 6; const o = { depthBuffer: false, wrapS: THREE.RepeatWrapping, minFilter: L, magFilter: L };
    this.p = [0, 1, 2].map(() => new THREE.WebGLRenderTarget(this.w, this.h, o)); this.o = [0, 1, 2].map(() => new THREE.Vector4()); this.t = { value: 0 }; this.from = { value: new THREE.Vector3() }; const v = { value: vol.texture };
    this.pan = pass(PAN, { uVol: v, uT: this.t, uFrom: this.from }); this.shade = pass(SHADE, { uVol: v, uT: { value: 0 } }); this.map = new THREE.WebGLRenderTarget(512, 512, { depthBuffer: false, minFilter: L, magFilter: L }); U.uCloudMap.value = this.map.texture; this.k = 0; this.f = 0; this.full = true;
  }
  /** One tile of sky per frame; all of it at once the first time or when asked. */
  update(time, cam, all) {
    const r = this.r, N = this.nx * this.ny, far = this.o[1]; if (Math.hypot(cam.x - far.x, cam.y - far.y, cam.z - far.z) > 110 || Math.abs(time - far.w) > 14) all = true; /* carried somewhere else: paint it anew */ if (this.f++ % 3 === 0 || all) { this.shade.uniforms.uT.value = time; draw(r, this.shade, this.map); } if (all) this.k = 0;
    for (let turn = all || this.full ? 2 : 1; turn--;) { const c = this.p[2]; for (let q = all || this.full ? N : 1; q--;) { if (this.k === 0) { this.t.value = time; this.from.value.copy(cam); this.o[2].set(cam.x, cam.y, cam.z, time); }
      const i = this.k % this.nx, j = (this.k / this.nx) | 0, w = this.w / this.nx, h = this.h / this.ny; c.scissorTest = true; c.scissor.set(i * w, j * h, w, h); draw(r, this.pan, c); this.k++; }
      if (this.k === N) { this.k = 0; this.p.push(this.p.shift()); this.o.push(this.o.shift()); const [b, a] = [1, 0]; U.uPanA.value = this.p[a].texture; U.uPanB.value = this.p[b].texture; U.uPanOA.value = this.o[a]; U.uPanOB.value = this.o[b]; } }
    this.full = false; U.uPanMix.value = all ? 1 : this.k / N;
  }
}
