// The rules of the sea for the graphics card; src/sea.js tells the same story to everything that floats.
import { TAU } from './util.js';
import { SIZE } from './world.js';

const G = 9.81 * 0.62; // a little slow motion: the sea reads as larger and calmer
export const WAVES = [[0.88, 0.47, 34, 0.30], [0.72, 0.69, 23, 0.19], [0.98, -0.20, 17, 0.125], [0.55, 0.83, 12.5, 0.085], [0.93, 0.36, 9.2, 0.058], [0.30, 0.95, 6.9, 0.034]].map(([x, z, L, A]) => { const l = Math.hypot(x, z), k = TAU / L; return [x / l * k, z / l * k, A, Math.sqrt(G * k)]; });
export const PERIOD = 6.6;

const f = (v) => { const s = v.toFixed(5); return s; };
export const SEA_GLSL = /* glsl */ `
uniform sampler2D uWav, uShore, uRip; uniform vec4 uRipAt;
vec4 wav(vec2 p) { return textureLod(uWav, p, 0.); }
vec4 coastAt(vec2 p) { return textureLod(uShore, p / ${SIZE}. + .5, 0.); } // metres out to sea, unit vector to the land, how much of a beach
// Height and slope of the open sea, and how high the set stands.
vec4 swell(vec2 p, float t) { vec4 r = vec4(0.), n = wav(p / 900.); p += (n.rg - .5) * 46.; float set = .55 + .9 * wav(p / 1300. - t * vec2(.0021, .0012)).b;
  const vec4 W[6] = vec4[6](${WAVES.map((w) => `vec4(${w.map(f).join(', ')})`).join(', ')});
  for (int i = 0; i < 6; i++) { float a = dot(p, W[i].xy) - t * W[i].w, s = sin(a), A = W[i].z * (i < 3 ? set : 1.); r.x += A * (s - .30 * cos(2. * a)); r.yz += A * W[i].xy * (cos(a) + .60 * sin(2. * a)); } r.w = set; return r; }
float beat(vec2 p, float t) { return t / ${f(PERIOD)} + wav(p / 620.).r * 2.4; }
float surfAt(float S, float k, float big) { float w = fract(k + .5) - .5, broke = smoothstep(15., 8., S), h = mix(.12, .74, smoothstep(72., 22., S)) * mix(1., .62, broke) * smoothstep(.0, 9., S), face = mix(.24, .085, smoothstep(60., 16., S));
  return big * h * (w > 0. ? exp(-w * mix(5., 7.5, broke)) : smoothstep(-face, 0., w)) - big * h * .16; }
// One breaker after another: height, slope towards the land, white water, place behind the crest.
vec4 surf(vec2 p, vec4 c, float t) { float S = c.x; if (S < .05 || S > 78. || c.w < .02) return vec4(0., 0., 0., .5); float b = beat(p, t), k = b + .40 * sqrt(S), id = floor(k + .5), big = c.w * (.42 + .95 * smoothstep(.30, .72, wav(p / 300. + id * .37).g));
  float h = surfAt(S, k, big), h1 = surfAt(S + .7, b + .40 * sqrt(S + .7), big), w = fract(k + .5) - .5; return vec4(h, (h - h1) / .7, smoothstep(9. + 13. * big, 5. + 9. * big, S) * smoothstep(.10, .3, big), w); }
// Reach of the wash on the sand: every wave runs up as far as its breaker was tall.
float swash(vec2 p, float t) { float k = beat(p, t), w = fract(k); return .02 + .36 * smoothstep(0., .26, w) * (1. - smoothstep(.30, 1., w)) * (.35 + .95 * smoothstep(.30, .72, wav(p / 300. + floor(k) * .37).g)); }
`;

