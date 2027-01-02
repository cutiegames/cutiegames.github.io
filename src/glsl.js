// Shared shader code. Colours are display colours: what is written is what is seen. The palette, the water depth ramp and
// the idea of painting everything with one tile of brush dabs come from Shadeland by Shikhar (MIT, see CREDITS.md).
import { SEA_GLSL } from './waves.js';
import { SX, SZ, NX, NZ } from './world.js';

export const COMMON = /* glsl */ `
precision highp float; precision highp int; precision highp sampler2D; precision highp sampler2DShadow;
#define TAU 6.2831853
#define sat(x) clamp(x, 0., 1.)
uniform float uTime, uGlow, uNight, uMist, uReach, uPx, uVanY; uniform vec4 uBeam, uCars[3], uMe; uniform vec4 uIsle; uniform vec3 uFeet[5]; /* uMe: whoever leads, the van or someone on foot; w says van */ // van place, way it points
uniform vec3 uCam, uSun, uSunCol, uShade, uAir, uSkyTop, uSkyMid, uSkyLow, uGrade;
uniform vec4 uHonk;           // xyz where, w seconds since
uniform vec3 uVan;            // xz place, z speed
uniform vec4 uKnock;          // a tree the van ran into: xz where, z seconds since, w how hard
vec2 shiver(vec2 root) { if (uKnock.w <= 0. || distance(root, uKnock.xy) > .6) return vec2(0.); float t = uKnock.z; return vec2(sin(t * 15.), sin(t * 12.3 + .6)) * exp(-t * 2.1) * uKnock.w; }
uniform sampler2D uNoise, uDab, uCell, uField, uMask, uH, uLane, uCloudMap, uHill, uTread, uFarShade;
uniform sampler2DShadow uShadowTex; uniform mat4 uShadowMat;
// leaves and washing between the eye and the van make room, so that the van is always in sight
bool hides(vec3 w, float rough) { vec3 v = uMe.xyz + vec3(0., 1.2, 0.) - uCam, q = w - uCam; float l = length(v); if (l < 4. - 2. * (1. - uMe.w) || l > 24.) return false; v /= l; float t = dot(q, v); return t < l - mix(1., 3.2, uMe.w) && length(q - v * t) + rough * 1.6 < mix(.5 + .6 * uMe.w, 1. + 1.3 * uMe.w, sat(t / (l - mix(1., 3.2, uMe.w)))); }
const vec2 SPAN = vec2(${SX}., ${SZ}.); // metres the maps of the island cover
float h11(float p) { p = fract(p * .1031); p *= p + 33.33; p *= p + p; return fract(p); }
float h12(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
vec3 h32(vec2 p) { vec3 q = fract(vec3(p.xyx) * vec3(.1031, .1030, .0973)); q += dot(q, q.yxz + 33.33); return fract((q.xxy + q.yzz) * q.zyx); }
vec2 rot(vec2 p, float a) { float c = cos(a), s = sin(a); return vec2(c * p.x + s * p.y, c * p.y - s * p.x); }
// Exact ground height, for vertices.
float groundAt(vec2 p) {
  vec2 q = clamp((p / SPAN + .5) * vec2(${NX}., ${NZ}.) - .5, vec2(0.), vec2(${NX - 2}.999, ${NZ - 2}.999)); ivec2 i = ivec2(q); vec2 f = q - vec2(i);
  return mix(mix(texelFetch(uH, i, 0).r, texelFetch(uH, i + ivec2(1, 0), 0).r, f.x), mix(texelFetch(uH, i + ivec2(0, 1), 0).r, texelFetch(uH, i + ivec2(1, 1), 0).r, f.x), f.y);
}
// Long slow gusts that roll over the island: grass, bushes and trees all bend to the same one.
vec2 windAt(vec2 at) { float r = textureLod(uNoise, at / 94. - vec2(uTime * .0068, uTime * .0026), 0.).r; return vec2(.86, .34) * (.10 + .62 * smoothstep(.50, .74, r)); }
vec4 fieldAt(vec2 p) { return textureLod(uField, p / SPAN + .5, 0.); } // height, slope x, slope z, metres to the road
/* how flat the grass lies here, and which way: only near the van */
vec3 treadAt(vec2 p) { vec2 q = abs(p - uVan.xy); vec4 t = textureLod(uTread, p / 64. + .5 / 256., 0.); return vec3(t.r, (t.gb - .502) * 2.) * smoothstep(31., 26., max(q.x, q.y)); }
float laneAt(vec2 p) { return textureLod(uLane, p / SPAN + .5, 0.).r * 12.; } // metres to the middle of the nearest village lane
vec4 maskAt(vec2 p) { return textureLod(uMask, p / SPAN + .5, 0.); }   // shade, paving, lushness, crop
${SEA_GLSL}float cloudT(vec3 p) { vec2 q = (p.xz - uSun.xz / max(uSun.y, .3) * p.y) / 3200. + .5; vec2 e = abs(q - .5); return mix(textureLod(uCloudMap, q, 0.).r, .8, smoothstep(.42, .5, max(e.x, e.y))); } // sunlight that gets past the clouds
/* shade of the land itself: how high the shadow of the hills reaches at this spot, and how far away the hill is that throws it */
float hillShade(vec3 p) { vec2 k = textureLod(uHill, p.xz / SPAN + .5, 0.).rg; float w = .5 + k.g * 14., d = textureLod(uDab, (p.xz + p.y * .6) / 23., 0.).r - .5; return smoothstep(-w, w, p.y + .4 - k.r + d * (1. + k.g * 22.)); }
/* the air over far water, along a level direction: gold under a low sun, blue everywhere else */
vec3 seaAir(vec2 d) { float w = clamp((uSkyLow.r - uSkyLow.b) * 2.2, 0., 1.) * (1. - uNight), s = pow(clamp(dot(normalize(d + 1e-4), normalize(uSun.xz + 1e-4)) * .5 + .5, 0., 1.), 2.5); return mix(uAir, mix(uSkyMid, uSkyTop, .30) * vec3(1.02, 1., 1.02), .78 * w * (1. - s)); }
float cloudShade(vec3 p) { return mix(.22, 1., smoothstep(.03, .5, cloudT(p))); }
/* all the shade at one spot, for things that are too small to need it at every pixel: leaves, blades of grass */
float shadeAt(vec3 w) { float k = hillShade(w) * cloudShade(w); vec4 c = uShadowMat * vec4(w, 1.); vec2 far = abs(c.xy - .5) * 2.; float edge = max(far.x, far.y); if (edge > .99 || c.z > 1. || k < .01) return k; const float T = 1.6 / 2048.;
  float s = texture(uShadowTex, vec3(c.xy + vec2(-T, -T * .5), c.z)) + texture(uShadowTex, vec3(c.xy + vec2(T, -T * .5), c.z)) + texture(uShadowTex, vec3(c.xy + vec2(0., T), c.z)); return k * mix(s / 3., 1., smoothstep(.85, .99, edge)); }
`;

export const FRAG = /* glsl */ `
/* a fixed grain of 8 by 8 dots: one shape goes where the other one comes */
float grain(vec2 f) { ivec2 i = ivec2(f) & 7; int a = i.x ^ i.y, v = ((a & 1) << 5) | ((i.y & 1) << 4) | ((a & 2) << 2) | ((i.y & 2) << 1) | ((a & 4) >> 1) | ((i.y & 4) >> 2); return (float(v) + .5) / 64.; }
bool melts(float k) { if (k < .5) return false; float g = grain(gl_FragCoord.xy); return k < 16.5 ? g > k / 16. : g < (k - 16.) / 16.; }

layout(location = 0) out vec4 oCol;   // paint, ink strength
layout(location = 1) out vec4 oInfo;  // octahedral normal, id, kind (0 sky, .5 sea, 1 solid)
void put(vec3 c, vec3 n, float id, float ink, float kind) {
  n /= abs(n.x) + abs(n.y) + abs(n.z);
  vec2 e = n.y >= 0. ? n.xz : (1. - abs(n.zx)) * vec2(n.x >= 0. ? 1. : -1., n.z >= 0. ? 1. : -1.);
  oCol = vec4(c, ink); oInfo = vec4(e * .5 + .5, id, kind);
}
/* the dark under the van: deepest where the tyres touch, soft below the floor, gone when it jumps */
float dark(vec2 r, vec2 a, vec2 box, vec2 tyre) { vec2 b = abs(vec2(dot(r, vec2(a.y, -a.x)), dot(r, a))), q = max(b - box, 0.), t = (b - tyre) * vec2(1., .72); return .56 * exp(-dot(q, q) * 7.) + .66 * exp(-dot(t, t) * 13.); }
vec3 beneath(vec3 c, vec3 p, vec3 n, float wob) { if (n.y < .55) return c; vec2 r = p.xz - uBeam.xy; float k = 0.; if (dot(r, r) < 8.) k = dark(r, uBeam.zw, vec2(.62, 1.62), vec2(.90, 1.28)) * smoothstep(.75, .12, uVanY - textureLod(uField, uBeam.xy / SPAN + .5, 0.).r);
  for (int i = 0; i < 3; i++) { r = p.xz - uCars[i].xy; if (dot(r, r) < 7.) k = max(k, dark(r, uCars[i].zw, vec2(.50, 1.30), vec2(.72, 1.08))); } /* and under the others on the road */
  if (uMe.w < .5 && distance(p.xz, uMe.xz) < 16.) for (int i = 0; i < 5; i++) { r = p.xz - uFeet[i].xy; k = max(k, .62 * exp(-dot(r, r) * 9.) * uFeet[i].z); } /* and under whoever walks */
  if (k < .01 || abs(p.y - textureLod(uField, p.xz / SPAN + .5, 0.).r) > .24) return c; return c * mix(vec3(1.), vec3(.30, .27, .40), min(k * (1. + wob * .5), .80)); }
// Evening light of the villages: lanterns, windows and garlands, baked as pools on the plan of the island.
vec3 lamplit(vec3 c, vec3 p, vec3 n, float wob) { c = beneath(c, p, n, wob); if (uGlow < .3) return c; c = mix(c, dot(c, vec3(.3, .59, .11)) * vec3(.62, .82, 1.12), uNight * .46); /* moonlight takes the colour out, lamps put it back */ vec2 q = (p.xz + n.xz * 1.6) / SPAN + .5; float g = textureLod(uLane, q, 0.).g;
  float up = p.y - textureLod(uField, q, 0.).r - 1.6, on = p.y - textureLod(uField, (p.xz - n.xz * 4.) / SPAN + .5, 0.).r - 1.6; if (abs(on) < abs(up)) up = on; /* a house on a cliff stands on the rock behind it */ g *= exp(-up * up / (up > 0. ? 14. : 30.)) * (.72 + .28 * n.y) * smoothstep(.3, 1., uGlow);
  // the headlights of the van
  vec2 r = p.xz - uBeam.xy; float f = dot(r, uBeam.zw), s = abs(dot(r, vec2(uBeam.w, -uBeam.z))), h = p.y - uVanY - .8, w = .9 + max(f, 0.) * .30, b = exp(-pow(s / w, 2.) * 1.3) * smoothstep(1.7, 3.6, f) * exp(-max(f, 0.) / 44.) * exp(-h * h / (6. + max(f, 0.) * .5)) * mix(max(dot(n.xz, -uBeam.zw), 0.) * .9 + .1, 1., n.y * n.y) * 2.3 * mix(.45, 1., uNight) * smoothstep(.6, 1., uGlow);
  if (b > .01) { /* pale twin cones, soft at the rim, so the road reads far ahead */ float twin = .72 + .28 * exp(-pow((s - w * .45) / (w * .4), 2.)), q2 = smoothstep(.0, .9, b * twin + wob * .10); float pale = mix(1., .42, smoothstep(.14, .46, dot(c, vec3(.33)))); /* pale stone keeps its joints instead of burning out */ vec3 l = c * (1. + q2 * pale * vec3(1.75, 1.55, .95)) + q2 * vec3(.05, .042, .02); c = mix(l, .52 + .36 * (1. - exp((.52 - l) / .36)), step(.52, l)) * mix(vec3(1.), vec3(1.02, .98, .84), q2); }
  if (g < .01) return c; float edge = smoothstep(.01, .42, g); g = g * .62 + .22 * smoothstep(.14, .32, g + wob * .16) + .16 * smoothstep(.42, .62, g + wob * .2); vec3 k = mix(vec3(1.10, .68, .12), vec3(2.7, 1.45, .20), uNight) * mix(1.45, .62, smoothstep(.12, .62, dot(c, vec3(.33)))); /* lamps fill the shadows first */ k = c * (1. + g * k) + g * vec3(.055, .030, .0); return mix(c, mix(k, .56 + .38 * (1. - exp((.56 - k) / .38)), step(.56, k)) * mix(vec3(1.), vec3(1.03, .88, .64), min(g * 1.2, 1.) * mix(.35, 1., uNight)), edge); }
float sunShadow(vec3 w, vec3 n) {
  vec4 c = uShadowMat * vec4(w + n * .12, 1.);
  vec2 far = abs(c.xy - .5) * 2.; float edge = max(far.x, far.y);
  float hill = hillShade(w); if (edge > .99 || c.z > 1. || hill < .01) return hill;
  c.z += (.40 - .32 * (1. - max(dot(n, uSun), 0.))) / 399.; /* a shadow starts right under the feet; only where the light grazes it needs more room */
  c.xy += (texture(uDab, (w.xz + w.y * .4) / 4.).rg - .5) * .0016;
  float s = 0.; const float T = 1.3 / 2048.;
  s += texture(uShadowTex, vec3(c.xy + vec2(-T, -T * .4), c.z)); s += texture(uShadowTex, vec3(c.xy + vec2(T * .4, -T), c.z));
  s += texture(uShadowTex, vec3(c.xy + vec2(T, T * .4), c.z)); s += texture(uShadowTex, vec3(c.xy + vec2(-T * .4, T), c.z));
  return min(hill, mix(smoothstep(.1, .9, s * .25), 1., smoothstep(.85, .99, edge)));
}
// The same for the ground: beyond the rim of the shadow picture the plan of all far shadows takes over.
float groundShadow(vec3 w, vec3 n) {
  float s = sunShadow(w, n); vec2 e = abs((uShadowMat * vec4(w, 1.)).xy - .5) * 2.; float k = smoothstep(.74, .96, max(e.x, e.y)); if (k <= 0. || s < .01) return s;
  float v = texture(uFarShade, w.xz / SPAN + .5).r + (texture(uDab, w.xz / 7.).r - .5) * .40 + (texture(uDab, w.zx / 2.3).g - .5) * .30; return min(s, 1. - k * smoothstep(.34, .58, v) * .94);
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
