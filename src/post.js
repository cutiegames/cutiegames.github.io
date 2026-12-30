// From picture to painting: brush filter, pen lines, air, god rays, paper.
import { THREE, U, pass, draw } from './engine.js';
export const NEAR = 0.25, FAR = 5200;
const DEPTH = /* glsl */ `uniform sampler2D tDepth; uniform mat4 uInv; float lin(float d) { return ${(2 * NEAR * FAR).toFixed(1)} / (${(FAR + NEAR).toFixed(2)} - (d * 2. - 1.) * ${(FAR - NEAR).toFixed(2)}); } vec3 world(vec2 uv, float d) { vec4 p = uInv * vec4(vec3(uv, d) * 2. - 1., 1.); return p.xyz / p.w; }`;
const PAINT = DEPTH + /* glsl */ `
uniform sampler2D tCol, tInfo; uniform vec2 uRes; uniform float uBrush; in vec2 vUv; out vec4 o;
const vec3 L = vec3(.3, .59, .11);
vec3 oct(vec2 e) { e = e * 2. - 1.; vec3 n = vec3(e.x, 1. - abs(e.x) - abs(e.y), e.y); if (n.y < 0.) n.xz = (1. - abs(n.zx)) * vec2(n.x >= 0. ? 1. : -1., n.z >= 0. ? 1. : -1.); return normalize(n); }
void main() {
  vec2 px = 1. / uRes * uRes.y / 900.; float d0 = texture(tDepth, vUv).r, z = lin(d0); vec4 info = texture(tInfo, vUv);
  // brush: of four overlapping sectors the calmest wins, which lays colour in flat ragged strokes
  vec2 wob = (texture(uNoise, vUv * uRes / uRes.y * 7.).rg - .5) * 5.; float far = smoothstep(12., 160., z); vec2 r = px * mix(.75, 1.7, far) * uBrush, at = vUv + wob * px * (.4 + far * .6);
  vec4 mid = texture(tCol, at); vec3 sum = vec3(0.); float w = 0.;
  for (int i = 0; i < 6; i++) { float a = float(i) * 1.0472 + .3; vec2 d = vec2(cos(a), sin(a)), t = vec2(-d.y, d.x); vec3 a0 = texture(tCol, at + d * 1.3 * r).rgb, a1 = texture(tCol, at + (d * 2.8 + t) * r).rgb, a2 = texture(tCol, at + (d * 2.8 - t) * r).rgb, m = (mid.rgb + a0 + a1 + a2) * .25, v = (mid.rgb * mid.rgb + a0 * a0 + a1 * a1 + a2 * a2) * .25 - m * m; float k = 1. / (1. + 3e4 * pow(max(dot(v, vec3(1.)), 0.), 1.4)); k *= k; sum += m * k; w += k; }
  vec3 c = mix(mid.rgb, sum / max(w, 1e-5), .85 * smoothstep(1e-5, 3e-3, w));
  vec3 all = (texture(tCol, at + vec2(4., 2.) * r).rgb + texture(tCol, at + vec2(-4., -2.) * r).rgb + texture(tCol, at + vec2(-2., 4.) * r).rgb + texture(tCol, at + vec2(2., -4.) * r).rgb) * .25; float rim = sat((dot(all, L) - dot(c, L) - .03) * 3.); c = mix(vec3(dot(c, L)), c, 1. + .25 * rim) * (1. - .10 * rim); // pigment settles at the darker side
  // pen: where depth breaks off, things change or a face turns; broken where the hand lifts, lost toward the light
  float line = 0., own = z; vec4 inkCol = texture(tCol, vUv); vec2 e = px * .85; vec3 n0 = oct(info.rg); float silh = 0.;
  for (int i = 0; i < 2; i++) { vec2 s = i == 0 ? vec2(e.x, 0.) : vec2(0., e.y); float da = texture(tDepth, vUv + s).r, db = texture(tDepth, vUv - s).r, za = lin(da), zb = lin(db); vec4 ia = texture(tInfo, vUv + s), ib = texture(tInfo, vUv - s), ca = texture(tCol, vUv + s), cb = texture(tCol, vUv - s);
    float bend = abs(za + zb - 2. * z) / min(z, min(za, zb)), dep = smoothstep(.02, .06, bend), ids = step(.012, max(abs(ia.b - info.b), abs(ib.b - info.b))), nor = smoothstep(.35, 1.1, max(length(oct(ia.rg) - n0), length(oct(ib.rg) - n0))) * .6;
    vec4 k = za < zb ? ca : cb; if (min(za, zb) > z) k = inkCol; float strength = max(inkCol.a, max(ca.a, cb.a)); float l = max(max(dep, ids * .75), nor) * strength; if (l > line) { line = l; own = min(z, min(za, zb)); inkCol.rgb = k.rgb; } }
  float hand = texture(uNoise, vUv * uRes / uRes.y * 2.7 + uCam.xz * .004).r; line *= smoothstep(.30, .52, hand) * smoothstep(420., 40., own) * mix(.8, .55, smoothstep(10., 60., own));
  c = mix(c, inkCol.rgb * vec3(.36, .31, .36), sat(line) * .82);
  // air
  if (info.a > .2) { vec3 W = world(vUv, d0); float dist = distance(W, uCam), air = 1. - exp(-max(dist - 30., 0.) / 900.), low = exp(-max(W.y, 0.) / 60.); air = sat(air * (.75 + .5 * low)) * (info.a < .8 ? .4 : 1.); vec3 dir = (W - uCam) / dist; vec3 tone = mix(uAir, uSunCol * vec3(1., .93, .78), .45 * pow(sat(dot(dir, uSun)), 5.)); float g = dot(c, L); c = mix(c, g * vec3(.86, 1.02, 1.08), air * .55); c = mix(c, tone, air * .72); }
  o = vec4(c, 1.); }`;
const RAYS = DEPTH + /* glsl */ `
uniform sampler2D tInfo; uniform vec3 uSunUv; in vec2 vUv; out vec4 o;
void main() {
  float d = texture(tDepth, vUv).r; vec3 W = world(vUv, d), dir = W - uCam; float dist = min(length(dir), 600.); dir = normalize(dir); float j = h12(gl_FragCoord.xy), lit = 0., sky = 0., mu = sat(dot(dir, uSun));
  float near = min(dist, 75.); for (int i = 0; i < 12; i++) { vec3 p = uCam + dir * near * (float(i) + j) / 12.; vec4 c = uShadowMat * vec4(p, 1.); lit += c.x > .01 && c.x < .99 && c.y > .01 && c.y < .99 ? texture(uShadowTex, vec3(c.xy, min(c.z, 1.))) : 1.; }
  for (int i = 0; i < 9; i++) { vec3 p = uCam + dir * dist * (float(i) + j) / 9.; vec2 q = p.xz - uSun.xz / max(uSun.y, .25) * p.y; sky += smoothstep(.50, .62, textureLod(uNoise, (q + uTime * 2.) / 330., 1.).r) * smoothstep(260., 20., p.y); }
  // light that streams past leaves and cloud rims toward the eye
  float rad = 0., wsum = 0.; if (uSunUv.z > 0.) { vec2 st = (uSunUv.xy - vUv) * .62 / 18., q = vUv + st * j; float k = 1.; for (int i = 0; i < 18; i++) { q += st; float open = q.x < 0. || q.x > 1. || q.y < 0. || q.y > 1. ? .35 : step(texture(tInfo, q).a, .2); rad += open * k; wsum += k; k *= .95; } rad /= wsum; }
  float near01 = near / 75., vol = lit / 12. * near01; o = vec4(vol * (.05 + .55 * pow(mu, 3.)) + sky / 9. * (.05 + .42 * mu * mu) * smoothstep(30., 400., dist), rad * uSunUv.z * pow(mu, 5.), 0., 1.); }`;
const FINAL = /* glsl */ `
uniform sampler2D tCol, tRay; uniform vec2 uRes; uniform float uFade; in vec2 vUv; out vec4 o;
void main() {
  vec2 px = 1. / uRes; vec3 c = texture(tCol, vUv).rgb; vec3 a = texture(tCol, vUv + px * vec2(.5, .5)).rgb, b = texture(tCol, vUv - px * vec2(.5, .5)).rgb; c = mix(c, (a + b) * .5, .45);
  vec2 k = 5. * px, ray = (texture(tRay, vUv + k).rg + texture(tRay, vUv - k).rg + texture(tRay, vUv + vec2(k.x, -k.y)).rg + texture(tRay, vUv - vec2(k.x, -k.y)).rg + texture(tRay, vUv).rg) * .2; float brush = .8 + .4 * texture(uDab, vUv * vec2(1.3, .8)).r;
  vec3 beam = uSunCol * vec3(1.05, .92, .68) * uGrade.z; c = 1. - (1. - min(c, 1.)) * (1. - min(beam * (ray.r * .85 + ray.g * .34) * brush, .8));
  float l = dot(c, vec3(.3, .59, .11)); c = mix(vec3(l), c, uGrade.x); c = mix(c, c * c * (3. - 2. * c), uGrade.y);
  vec2 p = vUv * uRes / uRes.y; float paper = (texture(uNoise, p * 3.1).a - .5) * .022 + (texture(uNoise, p * 2.3).r - .5) * .035; c *= 1. + paper; vec2 v = vUv - .5; c *= 1. - .16 * smoothstep(.4, 1., dot(v, v) * 2.); c = mix(c, vec3(.98, .95, .88), uFade); o = vec4(c, 1.); }`;

export class Painter {
  constructor(renderer) {
    this.r = renderer; const RT = THREE.WebGLRenderTarget; this.g = new RT(4, 4, { count: 2, samples: 4, depthTexture: new THREE.DepthTexture(4, 4, THREE.FloatType) }); this.p = new RT(4, 4, { depthBuffer: false }); this.ray = new RT(4, 4, { depthBuffer: false });
    for (const t of [...this.g.textures, this.p.texture, this.ray.texture]) { t.minFilter = t.magFilter = THREE.LinearFilter; t.generateMipmaps = false; }
    this.g.depthTexture.minFilter = this.g.depthTexture.magFilter = THREE.NearestFilter; this.inv = { value: new THREE.Matrix4() }; this.res = { value: new THREE.Vector2() }; this.sunUv = { value: new THREE.Vector3() }; this.fade = { value: 0 }; this.brush = { value: 1 };
    const D = { value: this.g.depthTexture }, C = { value: this.g.textures[0] }, I = { value: this.g.textures[1] };
    this.paint = pass(PAINT, { tCol: C, tInfo: I, tDepth: D, uInv: this.inv, uRes: this.res, uBrush: this.brush }); this.rays = pass(RAYS, { tInfo: I, tDepth: D, uInv: this.inv, uSunUv: this.sunUv }); this.final = pass(FINAL, { tCol: { value: this.p.texture }, tRay: { value: this.ray.texture }, uRes: this.res, uFade: this.fade });
    const S = 2048; this.sh = new RT(S, S, { depthTexture: new THREE.DepthTexture(S, S, THREE.UnsignedIntType) }); this.sh.depthTexture.compareFunction = THREE.LessEqualCompare; this.sh.depthTexture.minFilter = this.sh.depthTexture.magFilter = THREE.LinearFilter; U.uShadowTex.value = this.sh.depthTexture; this.sunCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 400);
  }
  resize(w, h) { this.g.setSize(w, h); this.p.setSize(w, h); this.ray.setSize(Math.ceil(w / 4), Math.ceil(h / 4)); this.res.value.set(w, h); }
  aim(focus, R) { const c = this.sunCam, s = U.uSun.value, t = (2 * R) / 2048; c.left = c.bottom = -R; c.right = c.top = R; c.position.set(focus.x + s.x * 200, focus.y + s.y * 200, focus.z + s.z * 200); c.up.set(0, 1, 0); c.lookAt(focus.x, focus.y, focus.z); c.updateMatrixWorld(); const q = c.position.clone().applyMatrix4(new THREE.Matrix4().extractRotation(c.matrixWorldInverse)); const dx = Math.round(q.x / t) * t - q.x, dy = Math.round(q.y / t) * t - q.y; c.position.addScaledVector(new THREE.Vector3().setFromMatrixColumn(c.matrixWorld, 0), dx).addScaledVector(new THREE.Vector3().setFromMatrixColumn(c.matrixWorld, 1), dy); c.updateMatrixWorld(); c.updateProjectionMatrix(); U.uShadowMat.value.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.4988, 0, 0, 0, 1).multiply(c.projectionMatrix).multiply(c.matrixWorldInverse); }
  render(scene, shadowScene, cam) {
    const r = this.r; U.uShadowTex.value = null; r.setRenderTarget(this.sh); r.clear(); r.render(shadowScene, this.sunCam); U.uShadowTex.value = this.sh.depthTexture;
    this.inv.value.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse).invert(); const s = U.uSun.value.clone().multiplyScalar(1000).add(cam.position).project(cam), f = new THREE.Vector3(); cam.getWorldDirection(f); this.sunUv.value.set(s.x * 0.5 + 0.5, s.y * 0.5 + 0.5, Math.max(0, Math.min(1, f.dot(U.uSun.value) * 2.2 - 0.2)));
    r.setRenderTarget(this.g); r.setClearColor(0, 0); r.clear(); r.render(scene, cam); draw(r, this.rays, this.ray); draw(r, this.paint, this.p); draw(r, this.final, null);
  }
}
