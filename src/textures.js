// Tiles every surface is painted with, made on the graphics card at start. Noise, dabs and cells follow Shadeland (MIT).
import { THREE, U, draw, material } from './engine.js';
import { rng, TAU } from './util.js';
import { FULL_VS } from './glsl.js';

const HASH = /* glsl */ `
in vec2 vUv; out vec4 o;
uvec3 pcg(uvec3 v) { v = v * 1664525u + 1013904223u; v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y; v ^= v >> 16u; v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y; return v; }
vec3 h3(ivec2 p, int per, int s) { p = (p + per * 4) % per; return vec3(pcg(uvec3(p, s))) / 4294967295.; }`;
const NOISE = HASH + /* glsl */ `
float gr(ivec2 i, vec2 f, int per, int s) { float a = h3(i, per, s).x * TAU; return dot(vec2(cos(a), sin(a)), f); }
float perlin(vec2 p, int per, int s) { ivec2 i = ivec2(floor(p)); vec2 f = fract(p), u = f * f * f * (f * (f * 6. - 15.) + 10.);
  return mix(mix(gr(i, f, per, s), gr(i + ivec2(1, 0), f - vec2(1, 0), per, s), u.x), mix(gr(i + ivec2(0, 1), f - vec2(0, 1), per, s), gr(i + ivec2(1, 1), f - vec2(1, 1), per, s), u.x), u.y); }
float fb(vec2 uv, int per, int oct, int s) { float v = 0., a = .62; for (int k = 0; k < oct; k++) { v += a * perlin(uv * float(per), per, s + k); per *= 2; a *= .5; } return v + .5; }
void main() { vec2 q = vUv * 16.; ivec2 c = ivec2(floor(q)); float d = 9.;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { ivec2 n = c + ivec2(x, y); vec2 r = vec2(n) + h3(n, 16, 71).xy - q; d = min(d, dot(r, r)); }
  o = vec4(fb(vUv, 8, 4, 3), fb(vUv, 4, 4, 40), sqrt(d), h3(ivec2(gl_FragCoord.xy), 65536, 9).x); }`;
const CELLS = HASH + /* glsl */ `
vec2 seat(ivec2 c) { return vec2(c) + .06 + .88 * h3(c, 24, 17).xy; }
void main() { vec2 q = vUv * 24. + (textureLod(uNoise, vUv * 2., 0.).rg - .5) * 1.1 + (textureLod(uNoise, vUv * 5. + .3, 0.).rg - .5) * .5; ivec2 c = ivec2(floor(q)), own = c; float near = 9.;
  for (int y = -2; y <= 2; y++) for (int x = -2; x <= 2; x++) { ivec2 n = c + ivec2(x, y); float d = distance(seat(n), q); if (d < near) { near = d; own = n; } }
  vec2 mid = seat(own); float b = 9.;
  for (int y = -2; y <= 2; y++) for (int x = -2; x <= 2; x++) { ivec2 n = own + ivec2(x, y); if (n != own) b = min(b, dot((mid + seat(n)) * .5 - q, normalize(seat(n) - mid))); }
  o = vec4(clamp(b * 1.8, 0., 1.), h3(own, 24, 17).z, clamp((q - mid) * .6 + .5, 0., 1.)); }`;
const DAB_VS = /* glsl */ `in vec4 iRect; in vec4 iStyle; out vec2 vP; flat out vec4 vS; flat out vec2 vH;
void main() { vP = position.xy * 2.6 - 1.3; vS = iStyle; vH = iRect.zw; float c = cos(iStyle.x), s = sin(iStyle.x); vec2 p = iRect.xy + mat2(c, s, -s, c) * (vP * iRect.zw); gl_Position = vec4(p * 2. - 1., 0., 1.); }`;
const DAB_FS = /* glsl */ `in vec2 vP; flat in vec4 vS; flat in vec2 vH; uniform float uCh; out vec4 o;
void main() { vec2 q = vP * vH, n = texture(uNoise, q * 3.1 + vS.w).rg - .5, p = vP + n * vec2(.5, .75); float body = 1. - length(max(abs(p) - vec2(.62, .45), 0.)) / .5;
  float st = texture(uNoise, vec2(q.x * .55, q.y * 9.) + vS.w * 1.7).r, dry = smoothstep(.15, 1., p.x) * smoothstep(.38, .62, st), a = smoothstep(.02, .13, body - dry * .9);
  o = vec4(clamp(vS.y + (st - .5) * .16 + n.x * .1, 0., 1.), 0., 0., a * vS.z); if (o.a < .01) discard; }`;
const MERGE = /* glsl */ `in vec2 vUv; uniform sampler2D uA, uB; out vec4 o;
void main() { float a = texture(uNoise, vUv * vec2(1., 14.)).r, b = texture(uNoise, vUv * vec2(3., 31.) + .37).g; o = vec4(texture(uA, vUv).r, texture(uB, vUv).r, 0., clamp((a * .6 + b * .4 - .5) * 2.2 + .5, 0., 1.)); }`;

const target = (w, h, o = {}) => new THREE.WebGLRenderTarget(w, h, { depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, anisotropy: 4, ...o });

export function bakeTextures(renderer) {
  const bake = (fs, size, u = {}) => { const t = target(size, size); draw(renderer, material(FULL_VS, fs, { raw: true, uniforms: u, depthTest: false }), t); return t.texture; };
  U.uNoise.value = bake(NOISE, 512); U.uCell.value = bake(CELLS, 512);
  const cam = new THREE.Camera(), quad = [0, 0, 0, 1, 0, 0, 0, 1, 0, 1, 0, 0, 1, 1, 0, 0, 1, 0];
  const layer = (seed) => { const R = rng(seed), rect = [], style = [];
    for (const [count, size, alpha] of [[70, 0.17, 0.75], [170, 0.085, 0.8], [420, 0.042, 0.85], [600, 0.021, 0.8]]) for (let i = 0; i < count; i++) { const x = R(), y = R(), w = size * (0.6 + R() * 0.9), h = w * (0.24 + R() * 0.3), st = [(R() - 0.5) * 0.9 + (R() < 0.5 ? Math.PI : 0), R(), alpha * (0.55 + 0.45 * R()), R()];
      for (let k = 0; k < 9; k++) { const X = x + (k % 3) - 1, Y = y + ((k / 3) | 0) - 1; if (X < -0.3 || X > 1.3 || Y < -0.3 || Y > 1.3) continue; rect.push(X, Y, w, h); style.push(...st); } }
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(quad), 3)); g.setAttribute('iRect', new THREE.InstancedBufferAttribute(new Float32Array(rect), 4)); g.setAttribute('iStyle', new THREE.InstancedBufferAttribute(new Float32Array(style), 4)); g.instanceCount = rect.length / 4;
    const m = new THREE.Mesh(g, material(DAB_VS, DAB_FS, { raw: true, uniforms: { uCh: { value: 0 } }, depthTest: false, blending: THREE.NormalBlending, transparent: true, side: THREE.DoubleSide })); m.frustumCulled = false; const s = new THREE.Scene(); s.add(m); const t = target(1024, 1024, { generateMipmaps: false, minFilter: THREE.LinearFilter });
    renderer.setRenderTarget(t); renderer.setClearColor(0x808080, 1); renderer.clear(); renderer.autoClear = false; renderer.render(s, cam); renderer.autoClear = true; return t.texture; };
  const A = layer(11), B = layer(29); U.uDab.value = bake(MERGE, 1024, { uA: { value: A }, uB: { value: B } });
  U.uLeaf.value = leaves();
}

// Four sprays of foliage, drawn by hand (almost): broad leaves, thin leaves, blossoms, needles. r: tone, g: petal, b: a number for every leaf, a: cover. After Anime Meadow (MIT)
function leaves() {
  const S = 512, c = document.createElement('canvas'); c.width = c.height = S * 2; const g = c.getContext('2d'), R = rng(5);
  // twigs that stick out all round, each with pairs of leaves; inside, leaves laid like tiles that all hang much the same way. Every leaf has a light and a dark half
  const leaf = (x, y, a, l, w, tone, b) => { g.save(); g.translate(x, y); g.rotate(a); for (const k of [-1, 1]) { const v = Math.round(Math.max(0, Math.min(1, tone + k * 0.07)) * 255); g.fillStyle = `rgb(${v},0,${b})`; g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(l * 0.30, k * w * 1.25, l, 0); g.lineTo(0, -k * 0.6); g.fill(); } g.restore(); };
  const put = (cx, cy, kind) => { g.save(); g.beginPath(); g.rect(cx + 1, cy + 1, S - 2, S - 2); g.clip(); g.translate(cx + S / 2, cy + S / 2); const U = S / 2, [L, W, body, twigs] = [[0.15, 0.052, 300, 25], [0.15, 0.024, 300, 28], [0.11, 0.04, 190, 20], [0.20, 0.0085, 520, 40]][kind], hang = R() * TAU, G = () => R() + R() + R() - 1.5;
    const edge = (a) => 0.70 + 0.05 * Math.cos(3 * a + kind) + 0.045 * Math.cos(5 * a + 1 + kind * 2);
    for (let i = 0; i < twigs; i++) { const a = ((i + (R() - 0.5) * 0.6) / twigs) * TAU, tip = Math.min(0.83, edge(a) * (0.96 + R() * 0.2)), root = tip - 0.3, lean = a + (R() - 0.5) * 0.7, x0 = Math.cos(a) * root, y0 = Math.sin(a) * root, x1 = x0 + Math.cos(lean) * 0.3, y1 = y0 + Math.sin(lean) * 0.3, tone = 0.46 + R() * 0.28, b = R() * 255 | 0; g.strokeStyle = `rgb(70,0,${b})`; g.lineWidth = 1.6; g.beginPath(); g.moveTo(x0 * U, y0 * U); g.lineTo(x1 * U, y1 * U); g.stroke();
      for (const [t, k] of [[0.1, -1], [0.16, 1], [0.44, -1], [0.52, 1], [0.8, -1], [0.86, 1], [1, 0]]) leaf((x0 + (x1 - x0) * t) * U, (y0 + (y1 - y0) * t) * U, lean + k * (0.65 + R() * 0.4), L * U * (0.8 + R() * 0.3), W * U * (0.85 + R() * 0.3), tone + (R() - 0.5) * 0.2, b); }
    const list = []; for (let i = 0; i < body; i++) { const a = i * 2.39996, r = Math.sqrt((i + 0.5) / body) * 0.95 * edge(a) * 0.93; list.push([Math.cos(a) * r + (R() - 0.5) * 0.06, Math.sin(a) * r + (R() - 0.5) * 0.06, hang + G() * 0.95 + (0.35 + 0.65 * r) * Math.sin(a - hang)]); } list.sort((p, q) => (q[0] * Math.cos(hang) + q[1] * Math.sin(hang)) - (p[0] * Math.cos(hang) + p[1] * Math.sin(hang)) + (R() - 0.5) * 0.4);
    for (const [x, y, a] of list) leaf(x * U, y * U, a, L * U * (0.85 + R() * 0.4), W * U * (0.9 + R() * 0.3), 0.5 + (R() - 0.5) * 0.36, R() * 255 | 0);
    if (kind === 2) for (let i = 0; i < 58; i++) { const a = i * 2.39996 + 1, r = Math.sqrt((i + 0.5) / 58) * 0.80, q = S * (0.030 + R() * 0.014), tone = Math.round(80 + R() * 160); g.save(); g.translate(Math.cos(a) * r * U + (R() - 0.5) * 26, Math.sin(a) * r * U + (R() - 0.5) * 26); g.rotate(R() * TAU); for (let k = 0; k < 5; k++) { g.rotate(TAU / 5); g.fillStyle = `rgb(${Math.max(40, tone - (k & 1) * 26)},255,128)`; g.beginPath(); g.ellipse(q * 0.8, 0, q * 0.85, q * 0.62, 0, 0, TAU); g.fill(); } g.fillStyle = 'rgb(255,140,128)'; g.beginPath(); g.arc(0, 0, q * 0.36, 0, TAU); g.fill(); g.restore(); }
    g.restore(); };
  put(0, 0, 0); put(S, 0, 1); put(0, S, 2); put(S, S, 3);
  // colour bleeds under the transparent parts so edges stay clean
  const d = g.getImageData(0, 0, S * 2, S * 2); for (let i = 0; i < d.data.length; i += 4) if (d.data[i + 3] < 8) { d.data[i] = 125; d.data[i + 2] = 128; d.data[i + 1] = ((i / 4 / (S * 2)) | 0) >= S && (i / 4) % (S * 2) < S ? 200 : 0; }
  const t = new THREE.DataTexture(new Uint8Array(d.data.buffer), S * 2, S * 2); t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = 4; t.needsUpdate = true; return t;
}

// Cumulus painted once into a strip that goes round the sky three times. Heads upon heads, lit from the upper left.
const AZ = 120, EL = 34;
const PUFF_VS = /* glsl */ `in vec4 iRect; in vec4 iColor; in vec4 iEdge; out vec2 vP, vDeg; flat out vec4 vC, vE; flat out vec2 vH;
void main() { vP = (position.xy * 2. - 1.) * 1.6; vC = iColor; vE = iEdge; vH = iRect.zw; vDeg = vP * iRect.zw; gl_Position = vec4((iRect.xy + vDeg) / vec2(${AZ}., ${EL}.) * 2. - 1., 0., 1.); }`;
const PUFF_FS = /* glsl */ `in vec2 vP, vDeg; flat in vec4 vC, vE; flat in vec2 vH; out vec4 o;
float lobes(vec2 q, float busy) { q += (texture(uNoise, (q + vE.w * 7.) / 6.).rg - .5) * .5; return (.46 - texture(uNoise, (q + vE.w * 31.) / 12.).b) * .55 + (.46 - texture(uNoise, (q + vE.w * 17.) / 6.).b) * .26 * mix(.35, 1., busy) + (.46 - texture(uNoise, (q + vE.w * 5.) / 2.9).b) * .12 * busy; }
float dome(vec2 p) { return sqrt(max(1.2 - dot(p, p), 0.)); }
void main() {
  if (vE.z < 0.) { // a modelled head
    vec2 q = vDeg / vH.y, ts = vec2(-.51, .86) * .2; float drift = texture(uNoise, (q + vE.w * 13.) / 7.).g - .5, busy = smoothstep(-.02, .16, drift), here = lobes(q, busy);
    float rise = (dome(vP) + here - dome(vP + ts * vH.y / vH) - lobes(q + ts, busy)) / .2, light = rise * .75 + dot(vP, vec2(-.22, .42)) + drift * .7 - vC.g + .34;
    float v = mix(.18, .42, smoothstep(-.62, -.52, light)); v = mix(v, .7, smoothstep(-.30, -.22, light)); v = mix(v, 1., smoothstep(.02, .09, light));
    float d = 1. - length(vP) + here, a = smoothstep(0., mix(vE.x, vE.y, smoothstep(.25, -.75, vP.y + drift)), d) * vC.a; o = vec4(v * a, a, 0., a); return; }
  vec2 big = texture(uNoise, (vDeg + vE.w * 37.) / 32.).rg - .5, fine = texture(uNoise, (vDeg + vE.w * 11.) / 6.5).rg - .5; float cell = texture(uNoise, (vDeg + vE.w * 23.) / 27.).b;
  float d = 1. - length(vP) + (big.x * .8 + fine.x * .32 + (.45 - cell) * .55) * vE.z, side = smoothstep(-.7, .7, dot(normalize(vP + 1e-4), normalize(vec2(1., -1.2))) + big.y), a = smoothstep(0., mix(vE.x, vE.y, side), d) * vC.a; o = vec4(vC.r * a, a, 0., a); }`;
function clouds(renderer) {
  const R = rng(7), all = [];
  const cumulus = (x, y, w, h) => { const veil = [], heads = [], belly = [], strips = [], dir = R() < 0.7 ? 1 : -1, peak = -0.35 + R() * 0.2, crown = (u) => (u < peak ? Math.pow(Math.max((u + 1) / (peak + 1), 0), 0.55) : Math.pow(Math.max((1 - u) / (1 - peak), 0), 1.35));
    const puff = (l, u, py, rx, ry, v, al, a, b, rough) => l.push([x + u * w * dir, py, rx, ry, v, 0, 0, al, a, b, rough, R()]), head = (px, py, r, foot) => heads.push([px, py, r * (1.1 + R() * 0.35), r, 0, Math.max(0, 0.78 - (py - y) / (h * 0.62)), 0, 0.97, 0.05, foot, -1, R()]);
    for (let i = 0; i < 6; i++) puff(veil, R() * 1.1 - 0.2, y + h * (0.1 + R() * 0.6), w * 0.42, h * 0.36, 0.75, 0.42, 0.6, 1, 1);
    for (let i = 0; i < 6; i++) puff(strips, R() * 1.9 - 0.6, y + h * (R() * 0.16 - 0.03), w * (0.25 + R() * 0.3), h * (0.05 + R() * 0.05), R() < 0.45 ? 0.5 : 0.95, 0.75, 0.35, 0.9, 1);
    const n = h < 1.5 ? 0 : 6 + Math.round((w / h) * 1.3);
    for (let i = 0; i < n; i++) { const u = ((i + 0.5) / n) * 2 - 1 + (R() - 0.5) * 0.3, top = h * crown(u) * (0.62 + 0.38 * R()); if (top < h * 0.2) continue; let r = h * (0.2 + 0.17 * R()) * (0.5 + 0.5 * crown(u));
      for (let py = y + Math.max(top - r * 0.8, r * 0.3); py > y + r * 0.2; py -= r * (0.75 + R() * 0.6)) { const px = x + (u + (R() - 0.5) * 0.16) * w * dir; head(px, py, r, 0.9); for (let k = 0; k < 2; k++) { const a = Math.PI * (0.12 + 0.86 * R()), s = r * (0.28 + 0.3 * R()); head(px + Math.cos(a) * r * 1.05, py + Math.sin(a) * r * 0.8, s, 0.8); } r *= 0.95 + R() * 0.35; } }
    heads.sort((a, b) => b[1] - b[3] * 0.4 - (a[1] - a[3] * 0.4)); all.push(...veil, ...heads, ...belly, ...strips); };
  const bank = (count, y, spread, w, h) => { for (let i = 0; i < count; i++) { const k = 0.55 + R() * 0.75; cumulus(((i + R() * 0.8) / count) * AZ, y + (R() - 0.5) * spread, w * k * (0.8 + R() * 0.5), h * k); } };
  bank(3, 16, 4, 11, 6); bank(5, 1.1, 0.7, 9, 1.1); bank(3, 7.5, 2.4, 12, 6.8); bank(4, 1.9, 1, 12.5, 11);
  const rep = all.flatMap((p) => [-AZ, 0, AZ].filter((d) => p[0] + d > -40 && p[0] + d < AZ + 40).map((d) => [p[0] + d, ...p.slice(1)]));
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([0, 0, 0, 1, 0, 0, 0, 1, 0, 1, 0, 0, 1, 1, 0, 0, 1, 0]), 3)); ['iRect', 'iColor', 'iEdge'].forEach((k, i) => g.setAttribute(k, new THREE.InstancedBufferAttribute(new Float32Array(rep.flatMap((p) => p.slice(i * 4, i * 4 + 4))), 4))); g.instanceCount = rep.length;
  const m = new THREE.Mesh(g, material(PUFF_VS, PUFF_FS, { raw: true, depthTest: false, transparent: true, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor })); m.frustumCulled = false;
  const s = new THREE.Scene(); s.add(m); const t = target(3072, 896, { wrapT: THREE.ClampToEdgeWrapping }); renderer.setRenderTarget(t); renderer.setClearColor(0, 0); renderer.clear(); renderer.autoClear = false; renderer.render(s, new THREE.Camera()); renderer.autoClear = true; return t.texture;
}
export const CLOUD = { AZ, EL };
