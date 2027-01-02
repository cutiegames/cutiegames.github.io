// Fireworks over the nearest village on some nights. Every spark works out its own way from the time alone, so a show costs the processor nothing.
import { THREE, material } from './engine.js';
const SHELLS = 7, EACH = 170, { hypot, random, floor, min } = Math;
const INKS = [[1.0, 0.42, 0.40], [1.0, 0.80, 0.36], [0.45, 0.88, 0.95], [0.98, 0.56, 0.86], [0.62, 0.95, 0.56], [0.80, 0.66, 1.0], [1.0, 0.94, 0.80]];
export class Rockets {
  constructor(scene, world) {
    this.world = world; this.at = Array.from({ length: SHELLS }, () => new THREE.Vector4(0, 0, 0, -99)); this.ink = Array.from({ length: SHELLS }, () => new THREE.Vector4()); this.boom = []; this.k = 0; this.left = 0; this.next = 0;
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.instanceCount = SHELLS * EACH;
    this.mesh = new THREE.Mesh(g, material(`uniform vec4 uAt[${SHELLS}], uInk[${SHELLS}]; out vec2 vP; flat out vec3 vC; float rnd(float n) { return fract(sin(n * 12.9898) * 43758.5453); }
      void main() { int s = gl_InstanceID / ${EACH}, i = gl_InstanceID % ${EACH}; vec4 A = uAt[s], K = uInk[s]; float n = float(i), r = rnd(n + .5), t = uTime - A.w, up = 1.5, size = .5; vec3 p = A.xyz, c = K.rgb, go = vec3(0., 30., 0.); int way = int(K.w);
        vec3 R = vec3(viewMatrix[0].x, viewMatrix[1].x, viewMatrix[2].x), Y = vec3(viewMatrix[0].y, viewMatrix[1].y, viewMatrix[2].y);
        if (t < up) { /* on its way up it trails a few sparks */ float q = (t - n * .035) / up; if (i > 13 || q < 0.) t = -1.; float e = 1. - (1. - q) * (1. - q); p.y -= 78. * (1. - e); p.xz += vec2(sin(q * 9. + A.x), cos(q * 8. + A.z)) * .5 * q; c = vec3(1., .86, .55); size = .42 * (1. - n / 15.); }
        else { t -= up; float life = way == 2 ? 3.9 : 2.5, q = t / (life * (.72 + .28 * r)), z = 1. - 2. * (n + .5) / ${EACH}., a = n * 2.39996, drag = (1. - exp(-t * 1.9)) / 1.9; vec3 d = vec3(sqrt(1. - z * z) * cos(a), z, sqrt(1. - z * z) * sin(a)); float v = 46.;
          if (way == 1) { float w = n / ${EACH}. * 6.2832 * 2.; bool inner = i >= ${EACH / 2}; d = normalize(vec3(cos(w), .35 * sin(w + A.x), sin(w))); if (inner) { d = d.xzy; v = 26.; c = c.brg; } }
          else if (way == 2) { v = 34. * (.7 + .6 * r); c = vec3(1., .80, .42); }
          else if (way == 3) { float w = n / ${EACH}. * 6.2832, k = sin(w), x = 16. * k * k * k, y = 13. * cos(w) - 5. * cos(2. * w) - 2. * cos(3. * w) - cos(4. * w); d = (R * x + Y * y) / 15.; v = 42. * (.95 + .08 * r); }
          else if (r > .66) { v = 27.; c = c.gbr; }
          p += d * v * drag; float fall = way == 2 ? 3.4 : 2.; p.y -= fall * t * t; go = d * v * exp(-t * 1.9) - vec3(0., 2. * fall * t, 0.); c = mix(vec3(1., .98, .90), c, smoothstep(0., .28, q)); float tw = q > .6 ? step(.35, rnd(floor(uTime * 11.) + n)) : 1.; size = (way == 2 ? .62 : .78) * (1. - q * q) * tw; if (q > 1.) t = -1.; }
        vec3 dv = p - uCam; size *= max(1., length(dv) / 150.); /* a spark is a short stroke of the brush, drawn out the way it flies */ vec2 f = vec2(dot(go, R), dot(go, Y)); float sp = length(f), tail = min(sp * .11, 5.) * step(0., size); f = sp > .1 ? f / sp : vec2(0., 1.); vec2 q2 = f * (position.y * size + (position.y < 0. ? -tail : 0.)) + vec2(f.y, -f.x) * position.x * size; vP = position.xy; vC = c; gl_Position = t < 0. ? vec4(2., 2., 2., 1.) : projectionMatrix * viewMatrix * vec4(p + R * q2.x + Y * q2.y, 1.); }`,
    `in vec2 vP; flat in vec3 vC; void main() { float y = vP.y, w = mix(.25, 1., smoothstep(-1., .5, y)) * sqrt(max(0., 1. - smoothstep(.5, 1., y) * smoothstep(.5, 1., y))); if (abs(vP.x) > w) discard; put(mix(vC * mix(.55, 1., smoothstep(-1., .2, y)), vec3(1., .99, .94), smoothstep(.1, .8, y) * (1. - abs(vP.x)) * .8), vec3(0., 1., 0.), .5, 0., 1.); }`, { uniforms: { uAt: { value: this.at }, uInk: { value: this.ink } } })); this.mesh.frustumCulled = false; this.mesh.visible = false; scene.add(this.mesh);
  }
  shoot(x, y, z, t, way = floor(random() * 4)) { const k = (this.k = (this.k + 1) % SHELLS); this.at[k].set(x, y, z, t); this.ink[k].set(...INKS[floor(random() * INKS.length)], way); this.boom.push([x, y, z, t + 1.5]); this.last = t; }
  update(t, cam, night, sound) {
    if (night > 0.75) { if (!this.show) this.show = t + 14; else if (t > this.show && !this.left) { /* the village next to you has a feast, as long as you are not right beneath it or too far off */ let v = null, bd = 620; for (const q of this.world.villages) { const l = hypot(q.x - cam.x, q.z - cam.z); if (l < bd) { bd = l; v = q; } } if (v) { this.left = 16; this.v = v; this.next = t; } this.show = t + 95; }
      if (this.left && t > this.next) { const v = this.v, a = random() * 6.28, r = 25 + random() * 45, x = v.x + Math.sin(a) * r, z = v.z + Math.cos(a) * r; this.left--; this.next = t + (this.left < 4 ? 0.45 : 1.3 + random() * 1.5); this.shoot(x, this.world.heightAt(x, z) + 84 + random() * 26, z, t, this.left === 0 ? 3 : undefined); } } else { this.show = 0; this.left = 0; }
    for (let i = this.boom.length; i--;) { const [x, y, z, at] = this.boom[i], l = hypot(x - cam.x, y - cam.y, z - cam.z); if (t > at + min(l / 340, 1.6)) { this.boom.splice(i, 1); sound?.boom?.(min(1, 90 / l)); } }
    this.mesh.visible = t - (this.last ?? -99) < 6;
  }
}
