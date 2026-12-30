// Shared shader code. Colours are display colours: what is written is what is seen. The palette, the water depth ramp and
// the idea of painting everything with one tile of brush dabs come from Shadeland by Shikhar (MIT, see CREDITS.md).
import { SIZE, N } from './world.js';

export const COMMON = /* glsl */ `
precision highp float; precision highp int; precision highp sampler2D; precision highp sampler2DShadow;
#define TAU 6.2831853
#define sat(x) clamp(x, 0., 1.)
uniform float uTime, uGlow, uPx;
uniform vec3 uCam, uSun, uSunCol, uShade, uAir, uSkyTop, uSkyMid, uSkyLow, uGrade;
uniform vec4 uHonk;           // xyz where, w seconds since
uniform vec3 uVan;            // xz place, z speed
uniform sampler2D uNoise, uDab, uCell, uField, uMask, uH;
uniform sampler2DShadow uShadowTex; uniform mat4 uShadowMat;
float h11(float p) { p = fract(p * .1031); p *= p + 33.33; p *= p + p; return fract(p); }
float h12(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
vec3 h32(vec2 p) { vec3 q = fract(vec3(p.xyx) * vec3(.1031, .1030, .0973)); q += dot(q, q.yxz + 33.33); return fract((q.xxy + q.yzz) * q.zyx); }
vec2 rot(vec2 p, float a) { float c = cos(a), s = sin(a); return vec2(c * p.x + s * p.y, c * p.y - s * p.x); }
// Exact ground height, for vertices.
float groundAt(vec2 p) {
  vec2 q = clamp((p / ${SIZE}. + .5) * ${N}. - .5, 0., ${N - 1}.001 - 1.); ivec2 i = ivec2(q); vec2 f = q - vec2(i);
  return mix(mix(texelFetch(uH, i, 0).r, texelFetch(uH, i + ivec2(1, 0), 0).r, f.x), mix(texelFetch(uH, i + ivec2(0, 1), 0).r, texelFetch(uH, i + ivec2(1, 1), 0).r, f.x), f.y);
}
vec4 fieldAt(vec2 p) { return textureLod(uField, p / ${SIZE}. + .5, 0.); } // height, slope x, slope z, metres to the road
vec4 maskAt(vec2 p) { return textureLod(uMask, p / ${SIZE}. + .5, 0.); }   // shade, paving, lushness, crop
// Reach of the sea on the sand: every wave runs up a little differently along the shore.
float swash(vec2 p, float t) {
  float n = textureLod(uNoise, p / 130., 1.).r, k = t / 6.2 + n * 2.6, w = fract(k);
  float run = smoothstep(0., .32, w) * (1. - smoothstep(.36, 1., w));
  return .02 + .30 * run * (.6 + .5 * textureLod(uNoise, p / 47. + floor(k) * .17, 1.).g);
}
float cloudShade(vec2 p) { return 1. - .24 * smoothstep(.53, .68, textureLod(uNoise, (p + uTime * vec2(2.2, 1.1)) / 520., 1.).g); }
`;

export const FRAG = /* glsl */ `
layout(location = 0) out vec4 oCol;   // paint, ink strength
layout(location = 1) out vec4 oInfo;  // octahedral normal, id, kind (0 sky, .5 sea, 1 solid)
void put(vec3 c, vec3 n, float id, float ink, float kind) {
  n /= abs(n.x) + abs(n.y) + abs(n.z);
  vec2 e = n.y >= 0. ? n.xz : (1. - abs(n.zx)) * vec2(n.x >= 0. ? 1. : -1., n.z >= 0. ? 1. : -1.);
  oCol = vec4(c, ink); oInfo = vec4(e * .5 + .5, id, kind);
}
float sunShadow(vec3 w, vec3 n) {
  vec4 c = uShadowMat * vec4(w + n * .12, 1.);
  vec2 far = abs(c.xy - .5) * 2.; float edge = max(far.x, far.y);
  if (edge > .99 || c.z > 1.) return 1.;
  c.xy += (texture(uDab, (w.xz + w.y * .4) / 4.).rg - .5) * .0022;
  float s = 0.; const float T = 1.3 / 2048.;
  s += texture(uShadowTex, vec3(c.xy + vec2(-T, -T * .4), c.z)); s += texture(uShadowTex, vec3(c.xy + vec2(T * .4, -T), c.z));
  s += texture(uShadowTex, vec3(c.xy + vec2(T, T * .4), c.z)); s += texture(uShadowTex, vec3(c.xy + vec2(-T * .4, T), c.z));
  return mix(smoothstep(.1, .9, s * .25), 1., smoothstep(.85, .99, edge));
}
// Dabs on the plane that suits the face best. r,g: two tones, b: pigment rims, a: bristles
vec4 dabsOn(vec3 p, vec3 n, float m) { vec3 a = abs(n); vec2 q = a.y > max(a.x, a.z) ? p.xz : a.x > a.z ? p.zy : p.xy; return texture(uDab, q / m); }
vec4 noiseOn(vec3 p, vec3 n, float m) { vec3 a = abs(n); vec2 q = a.y > max(a.x, a.z) ? p.xz : a.x > a.z ? p.zy : p.xy; return texture(uNoise, q / m); }
// Three flat washes: cool shade, body, warm light; wob breaks their borders like a dry brush.
vec3 washes(vec3 base, float light, float shadow, float wob) {
  float v = light + wob, lit = smoothstep(-.04, .10, v) * shadow;
  vec3 c = base * mix(uShade, uSunCol, lit);
  c = mix(c, c * 1.07 + vec3(.035, .028, .008), smoothstep(.50, .60, v) * shadow);
  return c * (1. - .13 * smoothstep(-.32, -.46, v));
}
`;

export const FULL_VS = /* glsl */ `out vec2 vUv; void main() { vUv = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2.; gl_Position = vec4(vUv * 2. - 1., 0., 1.); }`;
