// Pen lines, air and god rays. Nothing here is fixed to the screen: every brush mark lives on the things themselves.
import { THREE, U, pass, draw } from './engine.js';
export const NEAR = 0.25, FAR = 5200;
const DEPTH = /* glsl */ `uniform sampler2D tDepth; uniform mat4 uInv; float lin(float d) { return ${(2 * NEAR * FAR).toFixed(1)} / (${(FAR + NEAR).toFixed(2)} - (d * 2. - 1.) * ${(FAR - NEAR).toFixed(2)}); } vec3 world(vec2 uv, float d) { vec4 p = uInv * vec4(vec3(uv, d) * 2. - 1., 1.); return p.xyz / p.w; }`;
const PAINT = DEPTH + /* glsl */ `
uniform sampler2D tCol, tInfo; uniform vec2 uRes; in vec2 vUv; out vec4 o;
const vec3 L = vec3(.3, .59, .11);
vec3 oct(vec2 e) { e = e * 2. - 1.; vec3 n = vec3(e.x, 1. - abs(e.x) - abs(e.y), e.y); if (n.y < 0.) n.xz = (1. - abs(n.zx)) * vec2(n.x >= 0. ? 1. : -1., n.z >= 0. ? 1. : -1.); return normalize(n); }
void main() {
  vec2 px = 1. / uRes * max(uRes.y / 1000., 1.); float d0 = texture(tDepth, vUv).r, z = lin(d0); vec4 info = texture(tInfo, vUv), inkCol = texture(tCol, vUv); vec3 c = inkCol.rgb;
  // pen: where depth breaks off, things change or a face turns; lost toward the light
  float line = 0., own = z; vec2 e = px * .85; vec3 n0 = oct(info.rg);
  for (int i = 0; i < 2; i++) { vec2 s = i == 0 ? vec2(e.x, 0.) : vec2(0., e.y); float da = texture(tDepth, vUv + s).r, db = texture(tDepth, vUv - s).r, za = lin(da), zb = lin(db); vec4 ia = texture(tInfo, vUv + s), ib = texture(tInfo, vUv - s), ca = texture(tCol, vUv + s), cb = texture(tCol, vUv - s);
    float bend = abs(za + zb - 2. * z) / min(z, min(za, zb)), dep = smoothstep(.02, .06, bend), ids = step(.012, max(abs(ia.b - info.b), abs(ib.b - info.b))), nor = smoothstep(.35, 1.1, max(length(oct(ia.rg) - n0), length(oct(ib.rg) - n0))) * .6;
    vec4 k = za < zb ? ca : cb; if (min(za, zb) > z) k = inkCol; float strength = max(inkCol.a, max(ca.a, cb.a)); float l = max(max(dep, ids * .75), nor) * strength; if (l > line) { line = l; own = min(z, min(za, zb)); inkCol.rgb = k.rgb; } }
  line *= smoothstep(320., 40., own) * mix(.72, .45, smoothstep(10., 60., own)); c = mix(c, inkCol.rgb * vec3(.40, .35, .40), sat(line) * .8);
  // air
  if (info.a > .2) { vec3 W = world(vUv, d0); float dist = distance(W, uCam), air = 1. - exp(-max(dist - 40., 0.) / 1500.), low = exp(-max(W.y, 0.) / 60.); air = sat(air * (.75 + .5 * low)) * (info.a < .8 ? .4 : 1.); vec3 dir = (W - uCam) / dist; vec3 tone = mix(info.a < .8 ? seaAir(dir.xz) : uAir, uSunCol * vec3(1., .93, .78), .45 * pow(sat(dot(dir, uSun)), 5.)); float g = dot(c, L); c = mix(c, g * vec3(.86, 1.02, 1.08), air * .55); c = mix(c, tone, air * .72);
    // low mist: banks that lie on the sea and in the valleys, thick far away, clear at the top, drifting slowly; they belong to the land, not to the view
    float far = smoothstep(90., 620., dist) * (1. - .45 * smoothstep(1500., 3500., dist)), roll = textureLod(uNoise, W.xz / 760. + vec2(uTime * .0011, 0.), 0.).r * .65 + textureLod(uNoise, W.xz / 210. - vec2(uTime * .0019, uTime * .0007) + W.y * .004, 0.).r * .35, deep = exp(-max(W.y - 2. - 46. * smoothstep(.42, .72, roll), 0.) / 11.) * smoothstep(.30, .62, roll); c = mix(c, mix(uAir, uSkyLow, .45) * 1.04 + uSunCol * .10 * pow(sat(dot(dir, uSun)), 5.), far * deep * uMist * mix(1., .18, smoothstep(70., 260., uCam.y)) * (info.a < .8 ? .16 : .78)); }
  o = vec4(c, 1.); }`;
const RAYS = DEPTH + /* glsl */ `
uniform sampler2D tInfo; uniform vec3 uSunUv; uniform vec4 uLamp; in vec2 vUv; out vec4 o; float open_(vec4 i) { return i.a < .2 ? 1. - i.b * .92 : 0.; }
void main() {
  float d = texture(tDepth, vUv).r; vec3 W = world(vUv, d), dir = W - uCam; float dist = length(dir); dir /= dist; dist = min(dist, 2600.); ivec2 g = ivec2(gl_FragCoord.xy) & 3; float j = (float[16](0., 8., 2., 10., 12., 4., 14., 6., 3., 11., 1., 9., 15., 7., 13., 5.)[g.x + g.y * 4] + .5) / 16., lit = 0., sky = 0., mu = sat(dot(dir, uSun));
  float near = min(dist, 75.); for (int i = 0; i < 10; i++) { vec3 p = uCam + dir * near * (float(i) + j) / 10.; vec4 c = uShadowMat * vec4(p, 1.); lit += c.x > .01 && c.x < .99 && c.y > .01 && c.y < .99 ? texture(uShadowTex, vec3(c.xy, min(c.z, 1.))) : 1.; }
  // shafts between the clouds: how much sunlit haze lies along the view
  float len = min(dist, dir.y > .02 ? 420. / dir.y : 2600.), w = 0.; for (int i = 0; i < 12; i++) { float t = (float(i) + j) / 12.; t *= t; vec3 p = uCam + dir * len * t; float k = exp(-max(p.y, 0.) / 190.) * (.25 + t); sky += smoothstep(.15, .9, cloudT(p)) * k; w += k; } sky /= w; float haze = (1. - exp(-len / 1500.)) * exp(-max(uCam.y - 60., 0.) / 240.); /* high up the air is clear */
  // light that streams past leaves and cloud rims toward the eye
  float rad = 0., wsum = 0.; if (uSunUv.z > 0.) { vec2 st = (uSunUv.xy - vUv) * .62 / 18., q = vUv + st * j; float k = 1.; for (int i = 0; i < 18; i++) { q += st; float open = q.x < 0. || q.x > 1. || q.y < 0. || q.y > 1. ? .35 : open_(texture(tInfo, q)); rad += open * k; wsum += k; k *= .95; } rad /= wsum; }
  // the lighthouse sweeps its beam over sea and land: where the view passes close to that line of light
  float sweep = 0.; if (uNight > .3 && uLamp.y > 0.) { vec3 B = vec3(sin(uLamp.w), .012, cos(uLamp.w)), w0 = uCam - uLamp.xyz; float b = dot(dir, B), dn = dot(dir, w0), e = dot(B, w0), den = max(1. - b * b, .002), t = clamp((b * e - dn) / den, 0., dist), s = max(e + b * t, 0.); t = clamp(s * b - dn, 0., dist); s = max(dot(w0 + dir * t, B), 0.);
    float r = .7 + s * .045, off = length(w0 + dir * t - B * s) / r; sweep = exp(-off * off * 1.6) * exp(-s / 210.) * min(1. / sqrt(den), 3.) * uNight; }
  float near01 = near / 75., vol = lit / 10. * near01; o = vec4(vol * (.04 + .50 * pow(mu, 3.)) + (sky * 1.15 - .15) * haze * (.10 + .50 * mu * mu), rad * uSunUv.z * pow(mu, 5.), min(sweep, 1.), 1.); }`;
const FINAL = /* glsl */ `
uniform sampler2D tCol, tRay; uniform vec2 uRes; uniform float uFade; in vec2 vUv; out vec4 o;
void main() {
  vec3 c = texture(tCol, vUv).rgb; vec3 ray = vec3(0.); { /* nine looks weigh 4 by 4 grains exactly alike, so the grain of the light cancels out */ vec2 z = vec2(textureSize(tRay, 0)), t = vUv * z - 1., i = floor(t), f = t - i; vec3 px = vec3(i.x - .5 + 1. / (2. - f.x), i.x + 2., i.x + 3.5) / z.x, py = vec3(i.y - .5 + 1. / (2. - f.y), i.y + 2., i.y + 3.5) / z.y, wx = vec3(2. - f.x, 2., f.x) * .25, wy = vec3(2. - f.y, 2., f.y) * .25; for (int b = 0; b < 3; b++) for (int a = 0; a < 3; a++) ray += textureLod(tRay, vec2(px[a], py[b]), 0.).rgb * wx[a] * wy[b]; }
  vec3 beam = uSunCol * mix(vec3(1.05, .92, .68), vec3(.66, .86, 1.12), uNight) * uGrade.z; c = 1. - (1. - min(c, 1.)) * (1. - min(beam * (max(ray.r, 0.) * .85 + ray.g * .34), .8)); c = 1. - (1. - min(c, 1.)) * (1. - vec3(1., .86, .55) * ray.b * .55);
  float l = dot(c, vec3(.3, .59, .11)); c = mix(vec3(l), c, uGrade.x); c = mix(c, c * c * (3. - 2. * c), uGrade.y);
  c = mix(c, vec3(.98, .95, .88), uFade); o = vec4(c, 1.); }`;

export class Painter {
  constructor(renderer) {
    this.r = renderer; const RT = THREE.WebGLRenderTarget; this.g = new RT(4, 4, { count: 2, samples: 4, depthTexture: new THREE.DepthTexture(4, 4, THREE.FloatType) }); this.p = new RT(4, 4, { depthBuffer: false }); this.ray = new RT(4, 4, { depthBuffer: false });
    for (const t of [...this.g.textures, this.p.texture, this.ray.texture]) { t.minFilter = t.magFilter = THREE.LinearFilter; t.generateMipmaps = false; }
    this.g.depthTexture.minFilter = this.g.depthTexture.magFilter = THREE.NearestFilter; this.inv = { value: new THREE.Matrix4() }; this.res = { value: new THREE.Vector2() }; this.sunUv = { value: new THREE.Vector3() }; this.fade = { value: 0 };
    const D = { value: this.g.depthTexture }, C = { value: this.g.textures[0] }, I = { value: this.g.textures[1] };
    this.paint = pass(PAINT, { tCol: C, tInfo: I, tDepth: D, uInv: this.inv, uRes: this.res }); this.rays = pass(RAYS, { tInfo: I, tDepth: D, uInv: this.inv, uSunUv: this.sunUv }); this.final = pass(FINAL, { tCol: { value: this.p.texture }, tRay: { value: this.ray.texture }, uRes: this.res, uFade: this.fade });
    const S = 2048; this.sh = new RT(S, S, { depthTexture: new THREE.DepthTexture(S, S, THREE.UnsignedIntType) }); this.sh.depthTexture.compareFunction = THREE.LessEqualCompare; this.sh.depthTexture.minFilter = this.sh.depthTexture.magFilter = THREE.LinearFilter; U.uShadowTex.value = this.sh.depthTexture; this.sunCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 400);
  }
  tune(samples, size) { if (this.g.samples !== samples) { this.g.dispose(); this.g.samples = samples; } if (this.sh.width !== size) { this.sh.dispose(); this.sh.setSize(size, size); } }
  resize(w, h) { this.g.setSize(w, h); this.p.setSize(w, h); this.ray.setSize(Math.ceil(w / 4), Math.ceil(h / 4)); this.res.value.set(w, h); }
  aim(focus, R) { const c = this.sunCam, s = U.uSun.value, t = (2 * R) / 2048; c.left = c.bottom = -R; c.right = c.top = R; c.position.set(focus.x + s.x * 200, focus.y + s.y * 200, focus.z + s.z * 200); c.up.set(0, 1, 0); c.lookAt(focus.x, focus.y, focus.z); c.updateMatrixWorld(); const q = c.position.clone().applyMatrix4(new THREE.Matrix4().extractRotation(c.matrixWorldInverse)); const dx = Math.round(q.x / t) * t - q.x, dy = Math.round(q.y / t) * t - q.y; c.position.addScaledVector(new THREE.Vector3().setFromMatrixColumn(c.matrixWorld, 0), dx).addScaledVector(new THREE.Vector3().setFromMatrixColumn(c.matrixWorld, 1), dy); c.updateMatrixWorld(); c.updateProjectionMatrix(); U.uShadowMat.value.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.4988, 0, 0, 0, 1).multiply(c.projectionMatrix).multiply(c.matrixWorldInverse); }
  /** Hands every shape and every paint to the graphics card while the picture still loads, a few corners of each: nothing has to be sent over once you drive. */
  async warm(scene, shadowScene, cam, rest) {
    const r = this.r; for (const [S, to] of [[shadowScene, this.sh], [scene, this.g]]) { const all = []; S.traverse((o) => { if (o.isMesh || o.isPoints) all.push(o); }); const was = all.map((o) => [o.visible, o.frustumCulled, o.geometry.drawRange.start, o.geometry.drawRange.count, o.geometry.instanceCount]); for (const o of all) o.visible = false;
      for (let k = 0; k < all.length; k += 90) { const few = all.slice(k, k + 90); for (const o of few) { o.visible = true; o.frustumCulled = false; o.geometry.setDrawRange(0, 3); if (o.geometry.isInstancedBufferGeometry) o.geometry.instanceCount = 1; } r.setRenderTarget(to); if (S !== scene) U.uShadowTex.value = null; r.render(S, S === scene ? cam : this.sunCam); U.uShadowTex.value = this.sh.depthTexture; for (const o of few) o.visible = false; await rest(); }
      all.forEach((o, i) => { const w = was[i]; o.visible = w[0]; o.frustumCulled = w[1]; o.geometry.setDrawRange(w[2], w[3]); if (o.geometry.isInstancedBufferGeometry) o.geometry.instanceCount = w[4]; }); }
  }
  render(scene, shadowScene, cam, redraw = true) {
    const r = this.r; if (redraw) { U.uShadowTex.value = null; r.setRenderTarget(this.sh); r.clear(); r.render(shadowScene, this.sunCam); U.uShadowTex.value = this.sh.depthTexture; }
    this.inv.value.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse).invert(); const s = U.uSun.value.clone().multiplyScalar(1000).add(cam.position).project(cam), f = new THREE.Vector3(); cam.getWorldDirection(f); this.sunUv.value.set(s.x * 0.5 + 0.5, s.y * 0.5 + 0.5, Math.max(0, Math.min(1, f.dot(U.uSun.value) * 2.2 - 0.2)));
    r.setRenderTarget(this.g); r.setClearColor(0, 0); r.clear(); r.render(scene, cam); draw(r, this.rays, this.ray); draw(r, this.paint, this.p); this.mist?.draw(); draw(r, this.final, null);
  }
}
