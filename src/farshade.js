// The shadows of trees, bushes and houses far from the van. Close by, the real shadow picture draws them leaf by leaf;
// beyond its rim the ground reads them from this plan of the whole island, so no shadow ever has to appear out of nothing.
import { THREE, U, material } from './engine.js';
import { SPECIES } from './grove.js';
const SIZE = { palm: [1.9, 4.6, 6.4] };
for (const k in SPECIES) { if (k === 'sill' || k === 'geranium') continue; let r = 0, lo = 99, hi = 0, n = 0; for (const f of SPECIES[k].forms) for (const [x, y, z, w, h] of f.masses) { const q = Math.hypot(x, z) + w * 0.8; r += q * q; n++; lo = Math.min(lo, y - h * 0.8); hi = Math.max(hi, y + h * 0.9); } SIZE[k] = [Math.sqrt(r / n) * (k === 'cypress' ? 0.95 : 1.08), Math.max(0, lo), hi]; }
const VS = /* glsl */ `in vec4 iA, iB; out vec3 vQ;
// where the shade of a point this high above the foot meets the ground
vec2 lands(vec3 foot, float up, vec2 d, float rise) { float s = up / rise; vec2 q = foot.xz + d * s; for (int i = 0; i < 4; i++) { s = mix(s, clamp((foot.y + up - textureLod(uField, q / SPAN + .5, 0.).r) / rise, 0., 90.), .6); q = foot.xz + d * s; } return q; }
void main() {
  float rise = max(uSun.y / length(uSun.xz), .1); vec2 d = -normalize(uSun.xz), v = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2. - 1.; float house = step(.5, iB.z), w = iA.w;
  vec2 a = lands(iA.xyz, iB.x, d, rise), b = lands(iA.xyz, iB.y, d, rise), e = b - a; float l = length(e); e = l > .1 ? e / l : d; vec2 s = vec2(-e.y, e.x);
  float half_ = l * .5 + w * mix(.45, 1., house); vec2 p = (a + b) * .5 + e * v.y * half_ * 1.15 + s * v.x * w * 1.15; vQ = vec3(v * 1.15, house); gl_Position = vec4(p / SPAN * 2., 0., 1.);
}`;
const FS = /* glsl */ `in vec3 vQ; layout(location = 0) out vec4 oC; void main() { float r = vQ.z > .5 ? max(abs(vQ.x), abs(vQ.y)) : length(vQ.xy), v = clamp(.5 + (1. - r) * 1.6, 0., 1.); if (v <= 0.) discard; oC = vec4(v); }`;
export class FarShade {
  constructor(r, world) {
    this.r = r; const A = [], B = []; for (const p of world.plants) { const s = SIZE[p[0]]; if (!s || p[2] > 400) continue; const k = p[4]; A.push(p[1], p[2], p[3], s[0] * k); B.push(s[1] * k, s[2] * k, 0, 0); if (s[1] > 1.4) { A.push(p[1], p[2], p[3], 0.5 * k); B.push(0, (s[1] + 0.6) * k, 0, 0); } /* and its trunk */ }
    for (const h of world.houses) { A.push(h.x, world.heightAt(h.x, h.z), h.z, (h.w + h.d) * 0.27); B.push(0, h.floors * 3 + 0.4, 1, h.rot); }
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(12), 3)); g.setIndex([0, 1, 2, 2, 1, 3]); g.setAttribute('iA', new THREE.InstancedBufferAttribute(new Float32Array(A), 4)); g.setAttribute('iB', new THREE.InstancedBufferAttribute(new Float32Array(B), 4)); g.instanceCount = A.length / 4;
    this.mesh = new THREE.Mesh(g, material(VS, FS, { raw: true, side: THREE.DoubleSide, depthTest: false, depthWrite: false, transparent: true, blending: THREE.CustomBlending, blendEquation: THREE.MaxEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor })); this.mesh.frustumCulled = false; this.scene = new THREE.Scene(); this.scene.add(this.mesh); this.cam = new THREE.Camera();
    this.t = new THREE.WebGLRenderTarget(2880, 1600, { depthBuffer: false, format: THREE.RedFormat, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: true }); U.uFarShade.value = this.t.texture; this.was = new THREE.Vector3(9, 9, 9);
  }
  /** Only when the sun has moved. */
  update() { const s = U.uSun.value; if (s.distanceToSquared(this.was) < 1e-6) return; this.was.copy(s); U.uFarShade.value = null; const c = new THREE.Color(), a = this.r.getClearAlpha(); this.r.getClearColor(c); this.r.setClearColor(0, 0); this.r.setRenderTarget(this.t); this.r.clear(); this.r.render(this.scene, this.cam); this.r.setClearColor(c, a); U.uFarShade.value = this.t.texture; }
}
