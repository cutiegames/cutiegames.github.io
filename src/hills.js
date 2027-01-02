// The shade that the island throws on itself: hills and cliffs over valleys, roads and villages.
// For every spot it keeps how high the shadow stands there, so roofs and tree tops can still catch the sun.
import { THREE, U, pass, draw } from './engine.js';
import { SX, SZ } from './world.js';

const MARCH = /* glsl */ `in vec2 vUv; layout(location = 0) out vec4 oC;
void main() {
  vec2 p = (vUv - .5) * SPAN, s = normalize(uSun.xz); float rise = uSun.y / length(uSun.xz), t = 7., top = -90., far = 0.;
  for (int i = 0; i < 110; i++) { vec2 q = p + s * t; if (abs(q.x) > ${SX / 2}. || abs(q.y) > ${SZ / 2}. || t * rise > 260.) break; float h = textureLod(uField, q / SPAN + .5, 0.).r - t * rise; if (h > top) { top = h; far = t; } t += 2.2 + t * .032; }
  oC = vec4(top, min(far / 1000., 1.), 0., 1.);
}`;
export class Hills {
  constructor(r) { this.r = r; this.m = pass(MARCH); this.t = new THREE.WebGLRenderTarget(1440, 800, { depthBuffer: false, type: THREE.HalfFloatType, format: THREE.RGFormat, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter }); U.uHill.value = this.t.texture; this.was = new THREE.Vector3(9, 9, 9); }
  /** Only when the sun has moved. */
  update() { const s = U.uSun.value; if (s.distanceToSquared(this.was) < 1e-6) return; this.was.copy(s); U.uHill.value = null; draw(this.r, this.m, this.t); U.uHill.value = this.t.texture; }
}
