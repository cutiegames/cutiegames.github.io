// The brushes: one shader each for ground, road, sea, sky, solid things, foliage and grass.
import { THREE, U, material } from './engine.js';
import { ROAD_HALF } from './world.js';
import { CLOUDS } from './sky.js';

const OUTSIDE = /* glsl */ `bool outside(vec2 at) { /* well outside the picture, seen on the map: such a clump is dropped before it costs anything */ vec2 f = -vec2(viewMatrix[0].z, viewMatrix[2].z), r = vec2(viewMatrix[0].x, viewMatrix[2].x), d = at - uCam.xz; float l = length(f); if (l < .75) return false; f /= l; float along = dot(d, f); return along < -5. || abs(dot(d, r)) > (max(along, 0.) + 5.) * 1.45 / projectionMatrix[0][0]; }
`;
const MEADOW = /* glsl */ `

vec4 lodN(vec2 p, float m) { return textureLod(uNoise, p / m, 2.); }
// Broad washes of the open land; grass blades take their colour from here too. lush 0..1 turns it to forest floor.
vec3 meadow(vec2 p, vec2 slope, float lush, float rough) {
  vec4 big = lodN(p, 170.), mid = lodN(p + 40., 58.);
  float face = dot(normalize(vec3(-slope.x, 1., -slope.y)), normalize(vec3(-.55, .8, -.3))) - .8, t = face * 1.1 + (big.g - .5) * .55 + (mid.r - .5) * .3 + rough;
  vec3 c = mix(vec3(.405, .610, .285), vec3(.560, .735, .325), smoothstep(-.12, -.03, t));
  c = mix(c, vec3(.680, .800, .370), smoothstep(.02, .09, t)); c = mix(c, vec3(.850, .820, .470), smoothstep(.15, .23, t) * .85);
  vec4 sm = lodN(p + 9., 13.); c = mix(c, c * vec3(.74, .88, .92), .75 * smoothstep(.53, .60, mid.g * .6 + sm.r * .4 + rough)); c = mix(c, c * vec3(1.14, 1.06, .92), .6 * smoothstep(.47, .40, mid.g * .6 + sm.r * .4 + rough)); c = mix(c, vec3(.845, .790, .500), .5 * smoothstep(.62, .68, big.r + rough));
  return mix(c, mix(vec3(.300, .500, .280), vec3(.470, .600, .290), smoothstep(.48, .54, mid.g + rough)), lush * .75);
}`;

const ROCK = /* glsl */ `
  vec3 rockPaint(vec3 w, vec3 n, vec4 dab, float sh, float ndl) {
    // layered limestone: beds of uneven thickness, split into blocks by upright joints; every block faces its own way
    float side = step(.5 + (dab.r - .5) * .5, abs(n.x) / (abs(n.x) + abs(n.z) + 1e-4)), u = mix(w.x, w.z, side) * 1.12;
    vec4 big = texture(uNoise, w.xz / 90.), mid = texture(uNoise, vec2(u, w.y * 1.6) / 26.);
    float y = w.y + big.r * 7. + (mid.r - .5) * .9 + (dab.r - .5) * .35, Y = y / 2.7 + .30 * sin(y * .9), b = floor(Y), f = fract(Y), k = h11(b + 3.7);
    float U = u / mix(3.2, 8.5, h11(b * 1.7 + 9.)) + k * 17. + (mid.g - .5) * .35 + (dab.g - .5) * .07, j = floor(U), q = fract(U), h = h11(j * 7.31 + b * 13.17);
    float seam = min(q, 1. - q), cut = smoothstep(.07, .0, seam) * step(.35, h11(j + b * 3.1)), under = smoothstep(.26, .0, f) * step(.3, h11(b * 5.1 + 2.)), lip = smoothstep(.66, .92, f);
    vec4 chip = texture(uCell, vec2(u, w.y * 1.25) / 13.);
    vec3 c = mix(vec3(.930, .815, .630), vec3(.850, .675, .490), smoothstep(.45, .85, k)); c = mix(c, vec3(.925, .880, .800), smoothstep(.5, .8, h11(b * 2.3 + 1.)) * .7); c = mix(c, vec3(.845, .700, .610), smoothstep(.72, .95, h) * .55);
    c *= mix(.93, 1.05, h11(j * 3.1 + b)); c = mix(c, c * vec3(.82, .80, .88), smoothstep(.52, .70, texture(uNoise, vec2(u / 11., w.y / 70.)).g + (dab.g - .5) * .2) * .55);
    float facet = (h - .5) * 1.0 + lip * .45 - under * .75 - cut * .5 + dot(chip.ba - .5, vec2(-.55, .45)) + (dab.r - .5) * .3;
    c = washes(c, ndl * .9 + facet * .75, sh, (dab.g - .5) * .2); c = mix(c, c * vec3(.62, .54, .60), max(under * .55, cut * .6) * (.6 + .4 * dab.b));
    return c;
  }`;

export const FAR = { value: 1 };
export function terrainMaterial(cells) {
  return material(/* glsl */ `
  uniform float uCellInv, uFar, uRange; in vec3 iPatch; in float aSkirt; out vec3 vW; out float vCell;
  float lie(vec2 q, float cell) { return groundAt(q) - smoothstep(${ROAD_HALF}+ .6 + cell, ${ROAD_HALF} - .6, fieldAt(q).a) * (.16 + cell * .16); }
  void main() { vec2 xz = iPatch.xy + position.xz * iPatch.z; float cell = iPatch.z * uCellInv, h = lie(xz, cell);
    /* before a patch hands over to the next coarser one, every second point has slid onto the line between its neighbours, where the coarser land lies: nothing jumps and nothing gapes */
    float range = uRange * uFar, k = range > 0. ? smoothstep(range * .52, range * .97, distance(xz, uCam.xz)) : 0.;
    if (k > 0.) { ivec2 g = ivec2(position.xz / uCellInv + .5) & 1; vec2 e = g.x + g.y == 2 ? vec2(1., -1.) : vec2(g); float c2 = cell * 2.; h = mix(h, g.x + g.y == 0 ? lie(xz, c2) : .5 * (lie(xz + e * cell, c2) + lie(xz - e * cell, c2)), k); }
    vCell = cell; vW = vec3(xz.x, h - aSkirt * (1.5 + cell * 1.5), xz.y); gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.); }`, MEADOW + ROCK + /* glsl */ `
  in vec3 vW; in float vCell; uniform float uLake;
  void main() {
    vec2 p = vW.xz; vec4 f = fieldAt(p), m = maskAt(p); float h = f.r, dist = length(uCam - vW), sl = length(f.gb);
    vec3 n = normalize(vec3(-f.g, 1., -f.b)); vec4 dab = texture(uDab, p / 9.), fine = texture(uDab, p.yx / 2.6), nz = texture(uNoise, p / 23.), wide = texture(uDab, p / 41.);
    float rough = (dab.r - .5) * .16 + (fine.g - .5) * .10 * smoothstep(70., 10., dist) + (wide.r - .5) * .1;
    float sh = groundShadow(vW, n) * cloudShade(vW), ndl = dot(n, uSun);
    vec3 c = meadow(p, f.gb, m.b, rough), base = c;
    // forest litter, trodden earth
    c = mix(c, mix(vec3(.700, .560, .380), vec3(.80, .67, .46), step(.5, fine.r)), m.b * .5 * smoothstep(.52, .6, nz.r + rough));
    // crops: ploughed earth between the rows
    float crop = m.a * 255. / 80.; if (crop > .5) c = mix(c, mix(vec3(.72, .58, .42), vec3(.80, .68, .48), smoothstep(.45, .55, dab.r)), .75); if (crop > 3.08) c = mix(c, mix(vec3(.80, .62, .26), vec3(.95, .80, .42), sat(.5 + (lodN(p, 27.).r * .6 + dab.g * .4 - .5) * 2.2)), .9); /* ripe wheat */
    if (dist < 44.) c = mix(c, c * vec3(.84, .84, .70) + vec3(.03, .015, 0.), .85 * smoothstep(.36, .78, treadAt(p).x + (dab.r - .5) * .7)); // where wheels have been
    // roadside: pale dust that frays into the grass
    float dust = smoothstep(${ROAD_HALF} + 3.4, ${ROAD_HALF} + .6, f.a + (nz.g - .5) * 5. + (dab.g - .5) * 2.5); c = mix(c, mix(vec3(.875, .790, .610), vec3(.93, .86, .70), smoothstep(.45, .6, dab.r)), dust * .92);
    // village lanes: big pale flagstones with whitewashed joints
    float ln = laneAt(p) + (dab.r - .5) * .35, way = smoothstep(2.55, 2.4, ln), pv = max(smoothstep(.35, .55, m.g + (dab.r - .5) * .35), way); pv *= smoothstep(.92, .74, sl + (dab.r - .5) * .22); /* a bank too steep to walk on is living rock, not pavement */
    if (pv > 0.) { vec4 cell = texture(uCell, rot(p, .3) / 12.), cl2 = texture(uCell, p / 19.); vec3 flag = mix(vec3(.770, .715, .660), vec3(.880, .825, .740), cell.g); flag = mix(flag, flag * vec3(.90, .93, 1.), step(.72, cell.g)); vec3 white = vec3(.985, .970, .935);
      flag = mix(flag, white, smoothstep(.17, .10, cell.r + (fine.r - .5) * .06) * mix(.85, .25, smoothstep(60., 160., dist)));
      flag = mix(flag, white, smoothstep(1.95, 2.1, ln) * way * .9); float climb = smoothstep(.13, .19, sl) * way * smoothstep(${ROAD_HALF} + 1., ${ROAD_HALF} + 3., f.a);
      float st = fract(h / .34), lip = smoothstep(.0, .06, st) * smoothstep(.36, .22, st); flag *= 1. - .30 * climb * smoothstep(90., 30., dist) * smoothstep(.80, .97, st); flag = mix(flag, white, climb * lip * .75 * smoothstep(120., 40., dist)); // broad low steps
      c = mix(c, flag * (1. + (fine.r - .5) * .09 + (wide.g - .5) * .08), pv); }
    // sand below, with the wet edge the last wave left
    float gloss = 0.;
    float lakeside = uLake > 0. ? smoothstep(75., 60., distance(p, vec2(590., -112.))) : 0., sea = lakeside > .5 ? 13.6 : 0., up = h - sea;
    float sandTop = lakeside > .5 ? .5 : 2.7, sandy = smoothstep(sandTop + .35, sandTop - .1, up + (nz.r - .5) * 1.5 + (dab.r - .5) * .7) * smoothstep(.75, .5, sl);
    float cliff = smoothstep(.62, .80, sl + (dab.r - .5) * .28 + (nz.g - .5) * .3) * (1. - pv);
    if (sandy > 0.) { vec2 q = rot(p, .35); vec4 s = texture(uDab, q / vec2(26., 15.)); vec3 sand = mix(vec3(.972, .885, .725), vec3(.955, .840, .660), smoothstep(.46, .60, s.r + (nz.r - .5) * .6)); sand = mix(sand, vec3(.99, .935, .80), .6 * smoothstep(.56, .62, s.g));
      sand *= 1. + (fine.a - .5) * .05 + (texture(uNoise, p * 1.3).a - .5) * .06 * smoothstep(25., 4., dist);
      float ripple = sin(q.y * 7. + nz.r * 26. + s.r * 4.); sand *= 1. + .035 * smoothstep(.3, .9, ripple) * smoothstep(40., 8., dist) * smoothstep(.45, .6, nz.g);
      float reach = lakeside > .5 ? .05 : max(swash(p, uTime), max(swash(p, uTime - 1.3), swash(p, uTime - 2.6)) * .96), wet = smoothstep(.03, -.03, up - reach - .02 + (dab.r - .5) * .03); sand = mix(sand, mix(vec3(.800, .655, .490), vec3(.80, .74, .71), .5 * smoothstep(.45, .6, s.g)), wet * .85); gloss = wet * sandy;
      if (dist < 44.) { // grooves of the tyres: a dark side, a lit side and the bars of the tread, until a wave smooths them out
        vec3 tr = treadAt(p); float keep = smoothstep(.0, .09, up - reach) * smoothstep(44., 32., dist), deep_ = smoothstep(.12, .55, tr.x + (fine.r - .5) * .22) * keep; if (tr.x > .02) { vec2 ls = normalize(uSun.xz + 1e-4) * .13; float rim_ = (treadAt(p + ls).x - treadAt(p - ls).x) * keep; float bars = sin(dot(p, normalize(tr.yz + 1e-4)) * 24.); sand *= 1. - .17 * deep_ * (.75 + .25 * smoothstep(-.3, .5, bars)); sand = mix(sand, sand * vec3(.72, .70, .74), smoothstep(.06, .34, -rim_) * .75); sand = mix(sand, sand * 1.10 + .02, smoothstep(.06, .34, rim_) * .8); } }
      if (sea < 1. && dist < 60.) { // what the tide left behind: a frayed line of dark weed, shells and round pebbles
        float tide = smoothstep(.10, .02, abs(up - .62 - (nz.g - .5) * .34 - (dab.g - .5) * .12)) * smoothstep(.50, .60, fine.r + (s.g - .5) * .5) * smoothstep(60., 25., dist); sand = mix(sand, mix(vec3(.46, .42, .27), vec3(.60, .50, .34), step(.62, fine.g)), tide * .75);
        vec2 g = p / .62, id = floor(g); vec3 hs = h32(id + 11.); float there = step(.90 - .16 * smoothstep(.5, .1, abs(up - .6)), hs.z) * smoothstep(1.7, 1.2, up); vec2 o_ = (g - id - .25 - .5 * hs.xy) * .62; o_ = rot(o_, hs.x * 6.3) / vec2(1., .72 + .28 * hs.y); float l_ = length(o_), r_ = .034 + .046 * fract(hs.z * 57.), e_ = max(dist * uPx, .004);
        vec3 sc = hs.x < .4 ? vec3(.99, .93, .88) : hs.x < .62 ? vec3(.96, .72, .66) : hs.x < .8 ? vec3(.62, .60, .60) : vec3(.93, .83, .62); if (hs.x < .62) sc *= 1. - .10 * step(.35, sin(atan(o_.y, o_.x + r_ * .8) * 16.)); float k_ = there * smoothstep(60., 30., dist) * smoothstep(r_ + e_, r_ - e_, l_); sand = mix(sand, sand * .72, there * smoothstep(r_ * 1.9, r_ * .9, length(o_ - vec2(.012, -.01))) * .35 * step(dist, 30.)); sand = mix(sand, sc * (1.08 - .16 * smoothstep(.5, 1., l_ / r_)), k_); }
      sand *= mix(vec3(1.), vec3(.90, 1.03, 1.16), sat((uSunCol.r - uSunCol.b) * 1.9 - .15)); /* a low sun must not turn it to orange peel */ c = mix(c, sand, sandy); c *= 1. - .12 * sandy * smoothstep(.6, .9, m.r); }
    c *= 1. - .30 * m.r * (1. - .6 * sandy) * mix(.5, 1., smoothstep(60., 110., dist));
    vec3 lit = c * mix(uShade, uSunCol, smoothstep(-.02, .14, ndl) * sh); float ink = 0.;
    if (cliff > 0.) { vec3 r = rockPaint(vW, n, texture(uDab, vec2(abs(n.x) > abs(n.z) ? p.y : p.x, vW.y) / 9.), sh, ndl); if (dist < 46.) { /* close by: cracks, chips and lichen, seen flat on from whichever side the face looks */ vec2 q = vec2(abs(n.x) > abs(n.z) ? p.y : p.x, vW.y * 1.1); vec4 k1 = texture(uCell, q / 7.), k2 = texture(uCell, q.yx / 15. + .3); float near = smoothstep(46., 16., dist); r *= 1. + (k1.g - .5) * .16 * near; r = mix(r, r * vec3(.70, .62, .66), near * max(smoothstep(.09, .02, k1.r + (fine.r - .5) * .10) * step(.38, k2.g), smoothstep(.07, .02, k2.r) * .8) * .75); r = mix(r, mix(vec3(.80, .76, .46), vec3(.62, .70, .48), step(.5, k1.b)), near * .36 * smoothstep(.60, .68, nz.g + (dab.g - .5) * .5) * step(.55, k1.b)); } r = mix(r, r * vec3(.62, .60, .58), smoothstep(1.1, .3, vW.y - sea + (dab.r - .5))); lit = mix(lit, r, cliff); ink = cliff * .6; }
    if (gloss > .01) { // wet sand is a mirror for the sky, more so the flatter one looks at it
      vec3 V = (uCam - vW) / dist; float gz = pow(1. - max(V.y, 0.), 3.), up_ = V.y + (fine.r - .5) * .22 + (dab.g - .5) * .16; vec3 sky = mix(uSkyLow, uSkyMid, smoothstep(.02, .34, up_)); sky += uSunCol * vec3(1., .86, .62) * .55 * pow(sat(dot(normalize(vec3(-V.x, V.y + .05, -V.z)), uSun)), 24.) * sh; lit = mix(lit, sky * mix(.80, 1., sh), gloss * (.10 + .72 * gz) * smoothstep(.34, .56, dab.r * .5 + fine.g * .3 + .18)); }
    put(lamplit(lit, vW, n, dab.r - .5), n, .02 + .3 * step(.5, cliff), ink, 1.);
  }`, { uniforms: { uLake: { value: 1 }, uCellInv: { value: 1 / cells }, uFar: FAR, uRange: { value: { 80: 70, 40: 190, 20: 480 }[cells] || 0 } } });
}

export function roadMaterial() {
  return material(/* glsl */ `in vec4 aRoad; in vec2 aZebra; out vec4 vR; out vec2 vZ; out vec3 vW; out vec3 vN; void main() { vR = aRoad; vZ = aZebra; vN = normal; vW = position; vW.y += min(distance(position, uCam) * .0012, .5); gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.); }`, /* glsl */ `
  in vec4 vR; in vec2 vZ; in vec3 vW, vN;
  void main() { // vR: across, along, 1 away from crossings, metres to the road it joins; vZ: metres to a zebra crossing, side that must stop
    const float H = ${ROAD_HALF}; vec2 p = vW.xz; float d = fieldAt(p).a; if (d > H + .9) discard; float dist = length(uCam - vW), a = abs(vR.x), px = max(dist * uPx / max((uCam.y - vW.y) / dist, .05), .004), aa = min(px, .3), thin = .10 / max(.10, px * .5);
    vec4 dab = texture(uDab, p / 9.), fine = texture(uDab, p.yx / 2.9), nz = texture(uNoise, p / 31.), wide = texture(uDab, rot(p, .7) / 37.);
    vec3 c = mix(vec3(.610, .590, .615), vec3(.690, .665, .665), smoothstep(.40, .60, dab.r * .6 + wide.r * .4 + (nz.r - .5) * .6)); c = mix(c, vec3(.565, .550, .600), .5 * smoothstep(.60, .66, dab.g)); c = mix(c, vec3(.750, .715, .690), .4 * smoothstep(.58, .66, wide.g));
    c *= 1. - .07 * vR.z * smoothstep(.8, .2, abs(a - 1.3)) * (.6 + .8 * fine.g) - .07 * vR.z * smoothstep(.7, .2, abs(a - 3.)); c *= 1. + (fine.a - .5) * .08 + (texture(uNoise, p * 1.7).a - .5) * .10 * smoothstep(30., 4., dist);
    // mended patches and cracks
    vec2 pc = floor(vec2(vR.x / 2.1 + 9., vR.y / 5.3)); if (h12(pc) > .93 && vR.z > .9) c *= mix(1., .89, smoothstep(.42, .36, max(abs(fract(vR.x / 2.1 + 9.) - .5), abs(fract(vR.y / 5.3) - .5) ) + (fine.r - .5) * .08));
    float worn = smoothstep(.22, .40, nz.g + (fine.r - .5) * .4), lane = smoothstep(2.3, 2.9, laneAt(p)), edge = smoothstep(.085 + aa, .085, abs(d - H + .6)) * lane * thin;
    float dash = smoothstep(.075 + aa, .075, a) * smoothstep(-.03, .03, sin(vR.y * TAU / 7.) - .15) * vR.z * thin, bar = step(0., vZ.y * vR.x) * smoothstep(.2, .3, a) * step(d, H - .75) * smoothstep(.26 + aa * .5, .22, abs(vR.w - 8.4)) * step(abs(vZ.y), 1.5) * (abs(vZ.y) > .75 ? 1. : step(.5, fract(vR.x * 1.1)));
    float zb = smoothstep(1.55 + aa, 1.5, abs(vZ.x)) * smoothstep(.24, .30, abs(fract(vR.x / 1.1) - .5)) * step(d, H - .5);
    c = mix(c, vec3(.965, .945, .900), max(max(max(dash, edge), bar), zb) * worn * .9);
    c = mix(c, vec3(.865, .785, .625), smoothstep(H - .32, H + .05, d + (dab.r - .5) * .5 + (fine.g - .5) * .4)); if (d > H + .25 + (fine.g - .5) * .9) discard;
    float sh = groundShadow(vW, vN) * cloudShade(vW); c *= mix(uShade, uSunCol, smoothstep(-.02, .14, dot(vN, uSun)) * sh); put(lamplit(c, vW, vN, dab.r - .5), vN, .02, 0., 1.);
  }`, { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 });
}

export const SKYFN = CLOUDS + /* glsl */ `
vec3 skyWash(float h) { vec3 c = mix(uSkyLow, mix(uSkyLow, uSkyMid, .55), smoothstep(0., .13, h)); c = mix(c, uSkyMid, smoothstep(.08, .28, h)); return mix(c, uSkyTop, smoothstep(.22, .85, h)); }
// Cloud paint: violet-grey undersides, a warm body and thick cream where the sun lands.
vec3 cloudPaint(vec4 k, float s, float wob, float wide) {
  float v = k.r + wob; vec3 low = mix(vec3(.70, .75, .87), uShade * 1.12, .5), mid = mix(vec3(.86, .885, .94), uSunCol * vec3(.94, .90, .95), .5 + .35 * uGlow), top = mix(vec3(1., .985, .95), uSunCol * vec3(1.06, 1.02, 1.), .55 + .4 * uGlow);
  low = mix(low * vec3(.90, .92, .97), low, smoothstep(.05, .5, k.g)); vec3 c = mix(low, mix(low, mid, .5), smoothstep(.13, .20, v)); c = mix(c, mid * vec3(.95, .95, .98), smoothstep(.25, .33, v)); c = mix(c, mix(mid, top, .6), smoothstep(.39, .47, v)); c = mix(c, top, smoothstep(.55, .68, v));
  c *= mix(vec3(1.), vec3(.36, .43, .62), uNight); c = mix(c, c * mix(vec3(.96, .95, 1.), vec3(1.03, 1.01, .97), smoothstep(.4, .6, wide)), .8); c += uSunCol * vec3(1., .85, .6) * .28 * pow(s, 7.) * (1. - k.a * .5); return mix(c, mix(uSkyLow, uAir, .4), smoothstep(.25, 1., k.b) * .75); }
vec3 skySoft(vec3 d) { float h = max(d.y, 0.), s = sat(dot(d, uSun)); d.y = max(d.y, .03); vec4 k = cloudsAt(normalize(d), vec2(0.)); return mix(skyWash(h), cloudPaint(k, s, 0., .5), k.a) + uSunCol * vec3(.16, .12, .05) * pow(s, 10.); }`;

export function waterMaterial(lake) {
  return material(/* glsl */ `out vec3 vW; ${lake ? '' : 'uniform vec3 uGrid;'}
  void main() { vec3 p = position; ${lake ? 'vW = (modelMatrix * vec4(p, 1.)).xyz;' : /* glsl */ `p.xz = uGrid.xy + p.xz; vec4 cs = coastAt(p.xz); float gr = fieldAt(p.xz).r, deep = smoothstep(-1., -6., gr), near = smoothstep(420., 60., distance(p.xz, uCam.xz));
    p.y = (swell(p.xz, uTime).x * deep + surf(p.xz, cs, uTime).x) * near + swash(p.xz, uTime) * smoothstep(-1.2, 0., gr) + .02; vW = p;`}
    gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.); }`, SKYFN + /* glsl */ `
  in vec3 vW;
  vec3 ramp(float d) { const vec3 S = vec3(.875, .745, .600); vec3 c = mix(S, vec3(.808, .690, .555), sat(d / .07)); c = mix(c, vec3(.725, .765, .655), sat((d - .07) / .2)); c = mix(c, vec3(.645, .805, .720), sat((d - .27) / .34)); c = mix(c, vec3(.480, .765, .735), sat((d - .61) / .5)); c = mix(c, vec3(.255, .665, .720), sat((d - 1.1) / .8)); c = mix(c, vec3(.125, .555, .690), sat((d - 1.9) / 1.2)); c = mix(c, vec3(.070, .430, .640), sat((d - 3.1) / 2.)); return mix(c, vec3(.062, .345, .580), sat((d - 5.1) / 6.)); }
  float web(vec2 p, float t) { vec2 w = (texture(uNoise, p / 9. + t * .013).rg - .5) * 1.6; float a = texture(uCell, (p + w + t * vec2(.05, .03)) / 30.).r, b = texture(uCell, (p.yx * 1.13 - w + t * vec2(-.04, .05)) / 34. + .4).r; return smoothstep(.16, .0, a) * .8 + smoothstep(.13, .0, b) * .5; }
  void main() {
    vec2 p = vW.xz; vec4 f = fieldAt(p); float dist = length(uCam - vW), away = max(abs(p.x) - 1788., abs(p.y) - 988.); vec3 V = (uCam - vW) / dist;
    float ground = away > 0. ? -14. : f.r, level = ${lake ? 'vW.y' : 'swash(p, uTime) * smoothstep(-1.2, 0., ground) + .02'}; ${lake ? 'vec4 br = vec4(0., 0., 0., .5), cs = vec4(0.);' : 'vec4 cs = away > 0. ? vec4(99., 0., 0., 0.) : coastAt(p), br = surf(p, cs, uTime);'} float d = level + br.x - ground; if (d < -.004) discard; { vec2 in_ = p - uBeam.xy; if (abs(dot(in_, uBeam.zw)) < 1.86 && abs(dot(in_, vec2(uBeam.w, -uBeam.z))) < .80 && vW.y < uVanY + 1.) discard; } /* no sea inside the van */
    float slope = max(length(f.gb), .035), shore = d / slope; // metres to the edge
    vec4 dab = texture(uDab, p / 21. + uTime * .0022), dab2 = texture(uDab, rot(p, .6) / vec2(74., 31.) - uTime * .001), nz = texture(uNoise, p / 63. + uTime * .0016), broad = texture(uNoise, p / 420.);
    float tone = (dab.r - .5) * .34 + (nz.r - .5) * .9 + (dab2.g - .5) * .3, dd = d * (1. + tone * smoothstep(.1, 1.2, d)); vec3 c = ramp(dd);
    // reefs and weed on the bed
    float reef = smoothstep(.57, .63, texture(uNoise, p / 88. + .3).r + (dab.g - .5) * .2) * smoothstep(1., 2., d) * smoothstep(6., 3., d); c = mix(c, c * vec3(.62, .84, .74), reef * .8);
    c = mix(c, c * mix(vec3(.86, .93, .98), vec3(1.12, 1.07, 1.02), smoothstep(.47, .53, broad.g + (dab2.r - .5) * .3)), smoothstep(3., 8., d) * .7 * smoothstep(6., 55., dist));
    float sh = sunShadow(vW, vec3(0., 1., 0.)) * cloudShade(vW);
    float ca = web(p, uTime) * smoothstep(.12, .6, d) * smoothstep(5.5, 1.5, d) * smoothstep(120., 30., dist); c = mix(c, mix(c * 1.22, vec3(.90, .98, .90), .45), sat(ca) * .62 * sh);
    // the swell: lit backs, deep green-blue faces, and strokes that ride on it
    float open = smoothstep(.8, 3.5, d), px = dist * uPx / max(V.y, .04), nearW = smoothstep(2.4, .5, px), midW = smoothstep(14., 3., px); vec4 sw = ${lake ? 'vec4(0.)' : 'swell(p, uTime)'}; vec2 drift = uTime * vec2(.9, .5);
    vec4 r1 = texture(uDab, rot(p + drift * .6, .52) / vec2(5.5, 13.)), r2 = texture(uDab, rot(p + drift, .46) / vec2(17., 44.)), r3 = texture(uDab, rot(p, .5) / vec2(70., 170.) + uTime * .0006), ry = vec4((r1.r - .5) * nearW, (r2.r - .5) * midW, (r2.g - .5) * midW, r3.r - .5);
    vec2 g2 = sw.yz * open * midW + (vec2(r1.r + r2.r, r1.g + r2.g) - 1.) * vec2(.16) * mix(.3, 1., open); vec2 roll_ = cs.yz * br.y; g2 += roll_ * nearW; vec4 rp = vec4(.5, .5, 0., 0.); if (uRipAt.w > 0.) { vec2 rq = (p - uRipAt.xy) * uRipAt.z + .5; if (max(abs(rq.x - .5), abs(rq.y - .5)) < .49) { rp = texture(uRip, rq); g2 += (rp.rg - .502) * 1.7 * uRipAt.w; } } float cl = smoothstep(75., 12., dist) * smoothstep(.25, 2., d); vec2 wv = vec2(0.); if (cl > .01) { // close by: wavelets that run before the wind, short ones on the backs of longer ones
      vec2 q1 = rot(p - uTime * vec2(1.25, .75), .53) / vec2(5.5, 13.), q2 = rot(p - uTime * vec2(.75, .62), .20) / vec2(2.3, 4.6); wv = (texture(uNoise, q1).rg - .5) * 1.05 + (texture(uNoise, q2 + wv * .1).gr - .5) * .75; g2 += wv * .50 * cl; }
    vec3 wn = normalize(vec3(-g2.x, 1., -g2.y));
    float gust = textureLod(uNoise, p / 150. + uTime * .004, 1.).r, face = (-dot(g2, normalize(vec2(.87, .49))) * 2.4 + sw.x * .40 * midW * open) * smoothstep(.10, .6, gust) + ry.x * .5 + ry.y * .75 + ry.w * .55 + (gust - .5) * .25;
    c = mix(c, c * vec3(.70, .85, .92), smoothstep(.06, .16, -face) * .62 * open); c = mix(c, c * 1.10 + vec3(.03, .065, .055), smoothstep(.10, .20, face) * .60 * open); c = mix(c, mix(c, vec3(.42, .80, .78), .5), smoothstep(.30, .46, face) * .7 * open);
    if (cl > .01) { float k = dot(wv, normalize(V.xz + 1e-4)), e = (r1.r - .5) * .16; c = mix(c, c * vec3(.80, .90, .95), smoothstep(.05, .10, k + e) * .60 * cl); c = mix(c, c * vec3(.80, .88, .94), smoothstep(.20, .26, k + e) * .55 * cl); c = mix(c, c * 1.10 + vec3(.02, .05, .055), smoothstep(-.07, -.13, k + e) * .65 * cl); c = mix(c, mix(c, uSkyMid * vec3(.92, 1.04, 1.02), .42), smoothstep(-.22, -.28, k + e) * .75 * cl); }
    { float thin = smoothstep(.25, .85, sw.x + (r2.g - .5) * .25) * midW * open, back = pow(sat(dot(-V, normalize(vec3(uSun.x, .0, uSun.z))) * .5 + .5), 2.); c = mix(c, mix(vec3(.16, .62, .68), vec3(.40, .84, .76), back) * mix(vec3(1.), uSunCol, .5), thin * (.22 + .42 * back) * mix(.4, 1., sh)); } // light through the tops of the waves
    // Seen from afar the wind draws on the sea: ruffled dark patches, long streaks where the air rolls, and slicks where it rests
    float away_ = smoothstep(60., 420., dist) * smoothstep(3., 9., d), calm = 0.; if (away_ > .01) {
      vec2 wa = vec2(dot(p, vec2(.90, .43)), dot(p, vec2(-.43, .90))); vec4 reg = textureLod(uNoise, p / 2600. + .3, 1.), gu = textureLod(uNoise, p / 760. + reg.rg * .35 + uTime * .0011, 1.); float roll = textureLod(uNoise, vec2(wa.x / 1900. - uTime * .0016, wa.y / 210.) + reg.r * .3, 1.).r, paw = textureLod(uDab, rot(p, .46) / vec2(150., 420.) + uTime * .0012, 1.).r;
      float ruf = (reg.g - .5) * 1.1 + (gu.r - .5) * 1.3 + (roll - .5) * .9 + (paw - .5) * .5 + (r3.r - .5) * .35; calm = smoothstep(.10, .17, -ruf + (r3.g - .5) * .16);
      c = mix(c, c * vec3(.74, .84, .90), smoothstep(.07, .12, ruf) * .55 * away_); c = mix(c, c * vec3(.80, .88, .93), smoothstep(.22, .28, ruf) * .5 * away_); c = mix(c, mix(c, uSkyMid * vec3(.80, .98, 1.02), .42), calm * away_ * .75); }
    // sky on the water at low angles
    float fr = pow(1. - max(dot(V, wn), 0.), 4.5); vec3 R = reflect(-V, normalize(mix(vec3(0., 1., 0.), wn, .55))); R.y = abs(R.y) + .03; vec3 sky = skySoft(normalize(R)); vec4 st = vec4(r2.r * .5 + r3.r * .5, r2.g * .5 + r3.g * .5, 0., 0.);
    float far_ = smoothstep(120., 900., dist), warm = sat((uSkyLow.r - uSkyLow.b) * 2.2), warmAll = warm, sunward = pow(sat(dot(-normalize(V.xz + 1e-4), normalize(uSun.xz)) * .5 + .5), 2.5); warm *= mix(.12, 1., sunward); /* only the water under the low sun turns gold, the rest keeps the blue of the sky */ sky = mix(sky, uSkyTop * vec3(.75, .95, 1.05), .30 * (1. - .8 * warm * far_)); sky = mix(sky, mix(uSkyLow, uSunCol, .25) * vec3(1.0, .93, .92), warm * far_ * .6); c = mix(c, sky, sat(fr * (1.05 + .5 * far_ * warm)) * mix(.62, .80, far_ * warm) * smoothstep(.12, .5, fr * .6 + r2.g * .5 + r1.g * .15) * smoothstep(.04, .5, d)); c = mix(c, sky, (.05 + .30 * max(warm, uNight)) * smoothstep(.03, .3, d) * smoothstep(4., 1., d) * smoothstep(.35, .62, r2.g * .6 + dab2.r * .4)); c = mix(c, c * vec3(.55, .85, 1.18), uNight * smoothstep(3., .4, d) * .8); vec3 beam = mix(uSunCol, mix(vec3(dot(uSunCol, vec3(.33))), uSkyMid * vec3(1.05, .98, 1.02), .5), warmAll * .85); c *= mix(mix(mix(vec3(.90, .93, .95), uShade, .42), beam, warm * .35), beam, sh) * mix(vec3(1.), vec3(.62, .70, .78), uNight); // a low sun gilds the sea by its reflection, it does not turn the water brown
    // the sun's road
    vec3 H = normalize(V + uSun); float gl = pow(max(dot(normalize(vec3(-g2.x * 1.3 + (r1.g - .5) * .45, 1., -g2.y * 1.3 + (r1.r - .5) * .45)), H), 0.), 110.); c = mix(c, uSunCol * vec3(1.02, .99, .90), smoothstep(.35, .6, gl) * .8 * sh * smoothstep(.2, 1., d));
    float lost = mix(.0035, .050, smoothstep(.3, 14., px)) * mix(.55, 1.35, gust); vec2 tilt = H.xz / max(H.y, .05) + g2 * .6;
    float road = exp(-dot(tilt, tilt) / (2. * lost)), torn = (r2.r - .5) * .55 * midW + (r3.r - .5) * .75 + (gust - .5) * .5; road = smoothstep(.30, .42, road + torn * (1. - road * .6)) * .55 + smoothstep(.62, .74, road + torn * .8) * .45;
    c = mix(c, uSunCol * vec3(1.03, .99, .88), road * smoothstep(40., 260., dist) * mix(.22, .85, sh) * open);
    // after dark every lantern and lit window near the shore lies on the water as a trembling golden road
    if (uGlow > .3 && dist < 1100. && away < -8.) { float run = max(length(V.xz), .02), rise = V.y / run; vec2 dir = -V.xz / run, side = vec2(-dir.y, dir.x), trem = (vec2(r1.g, r2.g) - .5) * vec2(nearW, midW) + vec2(nz.g - .5, r3.g - .5) * .5; float gold = 0., t = 4. + 3. * r1.r;
      for (int k = 0; k < 7; k++) { float jig = (trem.x + trem.y) * (1. + t * .10); vec2 q = p + dir * t * (1. + trem.y * .5) + side * jig * .55; float g = textureLod(uLane, q / SPAN + .5, 0.).g; if (g > .02) { float h = max(fieldAt(q).r, 0.) + 2.6, e = (t * rise - h) / (1.6 + h * .5 + t * .16); gold += g * exp(-e * e) * mix(1., .55, t / 200.); } t *= 1.72; }
      gold *= smoothstep(.3, 1., uGlow) * smoothstep(.05, .5, d); float dash = r1.r * .45 * nearW + r2.r * .55 * midW + r3.r * (.55 * (1. - midW) + .45 * (1. - nearW)), lit = smoothstep(.02, .22, gold) * smoothstep(.18, .60, gold * 1.05 + (dash - .5) * 1.15); c = mix(c, mix(vec3(.98, .56, .16), vec3(1., .86, .50), smoothstep(.45, 1.1, gold + (dash - .5) * .8)), lit * mix(.38, .85, uNight)); }
    // foam: a lace at the edge, combers behind it, a collar round the cliffs
    vec4 lace = texture(uCell, (p + (nz.rg - .5) * 5.) / 21.), lace2 = texture(uCell, p.yx / 9. + uTime * .004); float holes = smoothstep(.34, .10, lace.r) * .7 + smoothstep(.3, .06, lace2.r) * .4 + (dab.r - .5) * .3;
    ${lake ? 'float foam = smoothstep(.35, .1, shore) * .5;' : /* glsl */ `
    float steep = smoothstep(.22, .4, length(f.gb)), run = shore + (nz.g - .5) * 1.4, foam = smoothstep(.55, .05, run) * .95, trail = smoothstep(5.5, .4, run) * smoothstep(-.02, .06, swash(p, uTime - .5) - level + .05); foam = max(foam, trail * smoothstep(.42, .6, holes + .22 * smoothstep(3., 0., run)));
    /* the breaker: a glassy green face with light in it, a white lip that tumbles down, torn lace on its back */
    float stand = smoothstep(.02, .10, -br.y) * smoothstep(-.30, -.02, br.w) * step(br.w, .02), glow = smoothstep(.10, .42, br.x) * smoothstep(-.20, .0, br.w) * smoothstep(.16, .0, br.w);
    { /* from above or afar a swell that has not broken yet shows in pieces, never as one unbroken line */ float bits = smoothstep(.40, .66, textureLod(uNoise, p / 95. + uTime * .003, 1.).g * .75 + nz.r * .35 + (r2.r - .5) * .35), sure = max(smoothstep(110., 35., dist), br.z); stand *= mix(bits, 1., sure); glow *= mix(bits, 1., sure); }
    c = mix(c, c * vec3(.58, .84, .84), stand * .75 * (1. - glow)); c = mix(c, mix(vec3(.46, .86, .80), uSunCol * vec3(.70, .98, .86), .35) * mix(uShade, vec3(1.), sh), glow * .62 * (1. - br.z * .5));
    float tumble = br.z * smoothstep(-.085, -.01, br.w + (r1.r - .5) * .05) * smoothstep(.26, .03, br.w + (dab.g - .5) * .10), wake_ = br.z * smoothstep(0., .02, br.w) * smoothstep(.50, .06, br.w); foam = max(foam, tumble * smoothstep(.22, .50, holes * .45 + tumble * .72)); foam = max(foam, wake_ * .85 * smoothstep(.40, .56, holes * .8 + wake_ * .42));
    float lip = (1. - br.z) * smoothstep(.30, .52, br.x) * smoothstep(-.05, -.01, br.w) * smoothstep(.05, .01, br.w); foam = max(foam, lip * smoothstep(.45, .6, r1.g * .6 + r2.r * .5) * nearW);
    float collar = smoothstep(4.6, .3, away > 0. ? 99. : d * 1.25 + (nz.r - .5) * 5. + .9 * sin(uTime * .9 + nz.g * 22.)) * steep * smoothstep(9.5, 3., shore + (dab.g - .5) * 7. + (nz.g - .5) * 6.); foam = max(foam, collar * smoothstep(.28, .5, holes + .3)); { float rk = max(-cs.w, 0.), beat_ = .5 + .5 * sin(uTime * 1.05 + p.x * .11 + p.y * .07), ring_ = smoothstep(.62 - .34 * beat_, .95 - .3 * beat_, rk + (nz.r - .5) * .7 + (dab.g - .5) * .3 + sw.x * .15); foam = max(foam, ring_ * smoothstep(.34, .54, holes * .7 + ring_ * .35)); c = mix(c, c * 1.12 + vec3(.02, .07, .07), rk * .6); }
    float crest = smoothstep(.40, .62, sw.x * .92 - .38 * smoothstep(.56, .44, textureLod(uNoise, rot(p - uTime * vec2(2.6, 1.5), .5) / vec2(62., 96.), 1.).r) + (broad.r - .5) * .9 + (r2.g - .5) * .5) * smoothstep(.44, .56, holes * .45 + r1.g * .7) * smoothstep(3., 8., d) * midW, far = smoothstep(.66, .70, r2.g * .6 + r3.g * .35 + (broad.r - .5) * .35) * smoothstep(4., 9., d) * smoothstep(1500., 200., dist) * (1. - calm); foam = max(foam, max(crest * .8, far * .45 * smoothstep(30., 140., dist)));`} foam = max(foam, smoothstep(.30, .55, rp.b * 1.1 * uRipAt.w - .35 + holes * .62));
    float puff = (r1.g - .5) * .8 * nearW + (dab.r - .5) * .6 + (holes - .5) * .35; vec3 fc = mix(vec3(.80, .86, .95), vec3(.99, .98, .955), smoothstep(.2, .7, foam)) * mix(uShade * 1.12, uSunCol, sh); fc *= mix(vec3(1.), vec3(.80, .89, .97), smoothstep(.02, .20, -puff) * .65 + ${lake ? '0.' : 'br.z * smoothstep(-.01, -.06, br.w) * .5'}); c = mix(c, fc, sat(foam));
    vec3 sair = seaAir(-V.xz); c = mix(c, sair, smoothstep(700., 4200., dist) * .7); c = mix(c, sair, smoothstep(2400., 4400., dist) * smoothstep(20., 90., uCam.y));
    put(c, wn, .5, 0., .5);
  }`, { uniforms: lake ? {} : { uGrid: { value: new THREE.Vector3() } }, side: THREE.DoubleSide });
}

export function skyMaterial() {
  return material(/* glsl */ `uniform mat4 uInv; out vec3 vD; void main() { vec2 p = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 4. - 1.; vec4 w = uInv * vec4(p, 1., 1.); vD = w.xyz / w.w - uCam; gl_Position = vec4(p, 1., 1.); }`, SKYFN + /* glsl */ `
  in vec3 vD; uniform vec4 uRain; uniform float uVolume; /* a shower far out at sea: which way, how wide (degrees), how heavy, how bright its rainbow */
  void main() {
    vec3 d = normalize(vD); float az = degrees(atan(d.x, -d.z)), el = degrees(asin(d.y)), h = max(d.y, 0.); vec2 q = vec2(az, el + az * 42. / 360.);
    float band = textureLod(uNoise, q / vec2(120., 42.), 0.).g - .5, streak = textureLod(uNoise, q / vec2(120., 14.) + .37, 0.).r - .5; vec3 c = skyWash(max(h + (band * .3 + streak * .07) * smoothstep(0., .2, h), 0.));
    float s = sat(dot(d, uSun)); if (uNight > .01) { // stars, a few big ones with a soft ring, and the pale band of the Milky Way
      vec3 a = abs(d); vec2 g = a.y > max(a.x, a.z) ? d.xz / a.y : a.x > a.z ? d.zy / a.x : d.xy / a.z; float st = 0.; for (int k = 0; k < 2; k++) { vec2 e = g * (k == 0 ? 26. : 9.) + float(k) * 7.3, i = floor(e); vec3 r = h32(i + 40.); vec2 o = e - i - .2 - .6 * r.xy; float l = length(o), z = (k == 0 ? .055 : .035) * (.5 + r.z), tw = .72 + .28 * sin(uTime * (1.1 + r.x * 2.) + r.y * 40.); st += (smoothstep(z, z * .4, l) + (k == 1 ? .16 * smoothstep(.20, .02, l + (band + .1) * .1) : 0.)) * step(k == 0 ? .52 : .60, r.z + r.x * .3) * tw; }
      const vec3 N0 = vec3(.5487, .2494, -.7980), A0 = vec3(.8240, 0., .5666); /* its clouds and its dark lane run along the band */ float w0 = dot(d, N0), t0 = atan(dot(d, cross(N0, A0)), dot(d, A0)) / 6.28318; vec2 m0 = vec2(t0 * 3., w0 * .8); vec3 n0 = textureLod(uNoise, m0, 0.).rgb - .5, n1_ = textureLod(uNoise, m0 * vec2(3., 3.1) + .3, 0.).rgb - .5;
      float way = w0 + n0.r * .30, soft_ = n0.g * .9 + n1_.r * .7, lane = exp(-pow((way + n1_.g * .10 + .02) * 15., 2.)) * smoothstep(-.12, .18, n0.b + n1_.b * .5), milk = exp(-way * way * 22.) * (.40 + 1.05 * smoothstep(-.22, .30, soft_)) * (1. - .62 * lane); c += (vec3(.10, .12, .20) * milk + vec3(.95, .93, .82) * st * (.75 + .5 * milk)) * uNight * smoothstep(.02, .22, h); }
    c += uSunCol * mix(vec3(1., .82, .5), vec3(.75, .85, 1.) * .8, uNight) * (.26 * pow(s, 9.) + .24 * pow(s, 60.)); c = mix(c, mix(uSunCol * vec3(1.04, 1.02, .93), vec3(1., .97, .86) * (1. - .10 * smoothstep(.0, .1, streak + band)), uNight), smoothstep(.9987, .9992, s + band * .0006));
    float cov = 0.; if (el > .5) { // brush marks belong to the clouds: they drift and turn with them
      vec3 P = uCam + d * min((510. - uCam.y) / max(d.y, .012), 9000.); vec2 g = panUv(panDir(P, uPanOB)) * vec2(1., .30); vec4 d1 = textureLod(uDab, g * 26., 1.), d2 = textureLod(uDab, g * 70., 1.), n1 = textureLod(uNoise, g * 13., 0.);
      vec2 jog = (d1.rg - .5) * vec2(.0012, .0045) + (d2.rg - .5) * vec2(.0004, .0016); vec4 k = cloudsAt(d, jog); k.a = mix(k.a, smoothstep(.25, .60, k.a + (d1.g - .5) * .22 + (d2.r - .5) * .1), .85) * smoothstep(.5, 4., el) * (1. - uVolume); cov = k.a;
      c = mix(c, cloudPaint(k, s, (d1.r - .5) * .11 + (d2.g - .5) * .05, n1.r), k.a); }
    // other islands, far away
    float r1 = 1.6 * smoothstep(.5, .75, textureLod(uNoise, vec2(az / 180., .31), 1.).g) * (1. + .5 * textureLod(uNoise, vec2(az / 24., .7), 0.).r) , r2 = 2.6 * smoothstep(.55, .78, textureLod(uNoise, vec2(az / 360. + .4, .62), 1.).r) * (.7 + .7 * textureLod(uNoise, vec2(az / 36., .2), 0.).g);
    float aa = fwidth(el) * 1.2, in2 = smoothstep(aa, -aa, el - r2), in1 = smoothstep(aa, -aa, el - r1); vec3 day = mix(uShade, uSunCol, .5) * 1.13; c = mix(c, mix(uAir, uSkyMid * vec3(.80, .86, .95), .55), in2 * .9);
    if (in1 + in2 > 0.) { float fold = textureLod(uNoise, vec2(az / 26. + el * .05, el * .05 + .37), 0.).g + (textureLod(uDab, vec2(az / 9., el * .4), 0.).r - .5) * .16; c *= 1. + in2 * .09 * (smoothstep(.40, .60, fold) - .5); c = mix(c, mix(uAir, vec3(.44, .58, .64) * day, .58) * (1. + .11 * (smoothstep(.40, .60, fold) - .5)), in1 * .95);
      vec2 at = vec2(az * 5., el * 9.), id = floor(at); float home = step(.80, h12(id)) * step(.52, textureLod(uNoise, vec2(az / 60., .9), 0.).r) * smoothstep(.36, .2, length((fract(at) - .5) * vec2(1., .8))) * smoothstep(.62, .3, el) * smoothstep(.0, .1, el) * max(in1, in2 * .8); c = mix(c, mix(uSunCol * vec3(.98, .97, .95), vec3(1., .80, .46), uGlow), home * .8); }
    if (uRain.z > .01 && el < 60.) { float off = abs(mod(az - uRain.x + 540., 360.) - 180.), slant = az + el * .55; vec4 v1 = textureLod(uNoise, vec2(slant / 38., el / 300. + uTime * .0016), 1.), v2 = textureLod(uNoise, vec2(slant / 13., el / 150. + uTime * .004), 2.); float wide = off / uRain.y + (textureLod(uNoise, vec2(az / 30., .5), 0.).r - .5) * .7, veil = smoothstep(1., .35, wide) * smoothstep(12., 5.5, el + (textureLod(uNoise, vec2(az / 22., el / 40.), 0.).g - .5) * 9.) * uRain.z;
      vec3 rain = mix(mix(uAir, uShade, .55) * .90, uSkyLow, .45 * smoothstep(.40, .66, v2.r)); c = mix(c, rain, veil * (.34 + .52 * smoothstep(.34, .66, v1.r * .6 + v2.g * .4)));
      float th = degrees(acos(clamp(dot(d, -uSun), -1., 1.))) + (v1.b - .5) * .2, near = smoothstep(75., 18., off) * uRain.w * smoothstep(-.5, 1.5, el) * (1. - .55 * cov); if (near > .01) { float t = (th - 39.9) / 2.9; vec3 bow = sat(vec3(1.5 - abs(t - .92) * 3.4, 1.35 - abs(t - .55) * 3.2, 1.45 - abs(t - .20) * 3.2)); float on = smoothstep(-.12, .16, t) * smoothstep(1.16, .90, t); c = 1. - (1. - min(c, 1.)) * (1. - bow * uSunCol * on * near * .40); c = mix(c, bow * uSunCol, on * near * .22); c += uSunCol * smoothstep(40.5, 24., th) * step(th, 40.5) * smoothstep(18., 38., th) * near * .045;
        float t2 = (54. - th) / 4.; vec3 b2 = sat(vec3(1.5 - abs(t2 - .92) * 3.4, 1.35 - abs(t2 - .55) * 3.2, 1.45 - abs(t2 - .20) * 3.2)); c = 1. - (1. - min(c, 1.)) * (1. - b2 * uSunCol * smoothstep(-.12, .2, t2) * smoothstep(1.16, .85, t2) * near * .13); } }
    /* past the last of the water */ put(mix(c, seaAir(d.xz), smoothstep(.12, -.05, el)), vec3(0., 1., 0.), cov, 0., 0.);
  }`, { uniforms: { uInv: { value: new THREE.Matrix4() }, uVolume: U.uVolume }, depthWrite: false, depthFunc: THREE.LessEqualDepth });
}

// ---- things ----
const WAYS = 'uniform vec4 uWay, uHow;\n'; // critter, steps aside, boat, grazes | stride, walks by its own clock, sways, one of the friends
const MOVE = /* glsl */ `
in vec3 aCol, aMat, aPivot; /* short whole numbers, see pack() in engine.js */
#define aCol (floor(aCol * 32767. + .5) / 4096.)
#define aMat (floor(aMat * 32767. + .5) / 256.)
#ifdef POOL
in float iI; uniform sampler2D uPool; vec4 iA; vec2 iB; vec3 iC, iE; void fetch() { int q = int(iI + .5) * 3; ivec2 a = ivec2(q % 1536, q / 1536); iA = texelFetch(uPool, a, 0); vec4 b = texelFetch(uPool, a + ivec2(1, 0), 0); iB = b.xy; vec4 e = texelFetch(uPool, a + ivec2(2, 0), 0); iC = vec3(b.zw, e.x); iE = e.yzw; } // iE: head turn, attention (fraction) and raised paw (whole part), stride so far
#elif defined(INST)
in vec4 iA; in vec2 iB; in vec3 iC;
#else
uniform vec4 uPose; uniform vec3 uTint; uniform vec2 uMelt; // x seed, y walk phase, z walk amount, w wind
#endif
#ifndef POOL
const vec3 iE = vec3(0.);
#endif
vec3 spinX(vec3 p, float a) { return vec3(p.x, rot(p.yz, -a)); } vec3 spinY(vec3 p, float a) { vec2 q = rot(p.xz, a); return vec3(q.x, p.y, q.y); } vec3 spinZ(vec3 p, float a) { return vec3(rot(p.xy, -a), p.z); }
#ifndef INST // the five friends up close: src/friends.js gives the numbers. x of a part's pivot tells left from right
uniform vec4 uFace[6]; /* 4: hips and knees, left and right; 5: legs apart, arms away from the body left and right, tail */ // blink, gaze x, gaze y, jaw | head turn, nod, tilt, brow | arm left, arm right, ears, glasses | neck, squint
void hero(inout vec3 p, inout vec3 n, float seed, float wind) {
  float k = floor(aMat.z + .5), sd = aPivot.x < 0. ? -1. : 1., t = uTime + seed * 40.; vec3 q = p - aPivot; if (k < 20.5) { float b = sin(t * 2.1) * .012; p.xz *= 1. + b * smoothstep(.1, .5, p.y); return; }
  float rx = 0., ry = 0., rz = 0.;
  if (k == 22.) { rx = mix(-.98, 1.02, clamp(uFace[0].x, -.3, 1.)) - .10 * uFace[1].w; rz = uFace[1].w * -.22 * sd * (uFace[1].w < 0. ? 1.6 : .7); }
  else if (k == 29.) rx = mix(.95, .28, uFace[3].w); else if (k == 23.) { ry = uFace[0].y; rx = uFace[0].z; } else if (k == 24.) rx = uFace[0].w * .52;
  else if (k == 25. || k == 26.) { float s = k == 25. ? 1. : -1.; rz = uFace[2].z * s * .95; rx = -uFace[2].z * .30; ry = -uFace[2].z * s * .25; } else if (k == 27.) { q.y += uFace[1].w * .030; rz = uFace[1].w * .30 * -sd; }
  else if (k == 28.) { rx = -uFace[2].w; q.y += uFace[2].w * .06; } else if (k == 31.) rx = uFace[2].x; else if (k == 32.) rx = uFace[2].y;
  else if (k == 34.) { float l = length(q); vec3 d = vec3(sin(uTime * 7. + l * 7.) * .10, sin(uTime * 9. + l * 8. + 1.) * .12 + wind * .75, -wind * .9) * l; q += d * (.25 + wind * .9) * smoothstep(0., .12, l); }
  q = spinY(spinX(spinZ(q, rz), rx), ry); n = spinY(spinX(spinZ(n, rz), rx), ry); if (k > 34.5) { /* a leg: the shin bends at the knee, softly, then the whole leg swings from the hip */
    float l = sd > 0. ? 0. : 1., kn = smoothstep(-.09, -.21, q.y) * (l < .5 ? uFace[4].z : uFace[4].w), hp = l < .5 ? uFace[4].x : uFace[4].y; vec3 c = vec3(0., -.15, 0.); q = c + spinX(q - c, kn); n = spinX(n, kn); q = spinZ(spinX(q, hp), uFace[5].x * sd); n = spinZ(spinX(n, hp), uFace[5].x * sd); p = aPivot + q; return; }
  if (k > 30.5 && k < 32.5) { float w = k < 31.5 ? uFace[5].y : -uFace[5].z; q = spinZ(q, w); n = spinZ(n, w); } else if (k == 33.) { ry = uFace[5].w * smoothstep(0., .35, length(q)); q = spinY(q, ry); n = spinY(n, ry); }
  p = aPivot + q; if (k > 30.5) return;
  vec3 c = uFace[3].xyz; q = spinY(spinX(spinZ(p - c, uFace[1].z), uFace[1].y), uFace[1].x); n = spinY(spinX(spinZ(n, uFace[1].z), uFace[1].y), uFace[1].x); p = c + q; p.y += .008 * sin(t * 2.1);
}
#endif
void animate(inout vec3 p, inout vec3 n, float seed, float walk, float amount, float wind) {
  
#ifndef INST
  if (HERO == 1) { hero(p, n, seed, wind); return; }
#endif
  float part = aMat.z, t = uTime + seed * 40.; vec3 q = p - aPivot; float chat = CRITTER * (amount > 0. ? 0. : 1.) * step(p.y, 1.8); if (part < .5) { p.y *= 1. + .012 * sin(t * 2.1) * CRITTER; }
  else {
  float ey = iE.y < -50. ? 0. : iE.y, ex = iE.y < -50. ? 0. : iE.x;
  if (part < 1.5) { float a = .10 * sin(t * .9) + .05 * sin(t * 2.3), b = .28 * sin(t * .37 + sin(t * .21) * 2.), c = .09 * sin(t * 1.3), at = smoothstep(.0, .6, fract(abs(ey))); b = mix(b, ex, at); a *= 1. - .6 * at; c = mix(c, .14 * sin(seed * 60. + floor(uTime * .4 + seed * 9.) * 2.4), at); if (ey < 0.) { float dn = floor(-ey); a += dn < 30. ? dn / 20. * 1.5 : (30. - dn) / 10.; } /* from 30 on: thrown back */ q = spinY(spinX(spinZ(q, c), a), b); n = spinY(n, b); }
  else if (part < 2.5) q = spinY(q, .55 * sin(t * 6.5) * smoothstep(-.3, .6, sin(t * .7)));
  else if (part < 3.5) q = spinZ(q, .10 * sin(t * 3.1 + p.x * 3.) + wind * .16 * sin(uTime * 14. + p.x * 5.));
  else if (part < 5.5) { float ph = walk + (part < 4.5 ? 0. : 3.1416);
#ifdef INST
    if (GRAZE == 1 && STRIDE_ON == 1) {
    float dz = floor(iB.y / 10.), fore = step(0., aPivot.z); if (dz == 3.) ph = walk + (fore > .5 ? 0. : 2.5) + (aPivot.x > 0. ? .5 : 0.); /* a gallop */ if (dz == 4.) { if (fore > .5) { q.y *= 1.22; q = spinX(q, .56); } else q.y *= .30; } if (dz == 5.) { /* lying down: the legs fold and the feet stay where they are */ float a = acos(1. - .71 * mod(floor(iB.y), 10.) / 9.), kn = -.5 * aPivot.y; if (fore > .5 && q.y < kn) { q.y -= kn; q = spinX(q, a) + spinX(vec3(0., kn, 0.), -a); } else q = spinX(q, -a); }
    }
#endif
    float knee = max(0., sin(ph + 1.25)) * amount * 1.3 * smoothstep(-.35, -1., q.y / max(aPivot.y, .1)); q = spinX(q, sin(ph) * amount); q.z -= knee * aPivot.y * .30; q.y += knee * aPivot.y * .16; }
  else if (part < 6.5) { if (iE.y < -99.) { float k = -100. - iE.y, sd = sign(aPivot.x); if (k < 9.) q = spinZ(q, mix(.17 + .03 * sin(t * 1.7), .14 + .72 * sin(t * 8.5), min(k, 1.)) * sd); else q = spinY(spinZ(q, .17 * (11. - k) * sd), 1.25 * (k - 10.) * sd); } else { float beat_ = iE.y > 0. ? mix(.20 + .03 * sin(t * 1.7), .12 + .80 * sin(t * iE.y), iE.x) : .15 + .75 * sin(t * 7.); q = spinZ(q, beat_ * sign(q.x)); } }
  else if (part < 7.5) { float l = length(q); q += vec3(sin(uTime * 7. + l * 6.) * .12, sin(uTime * 9. + l * 7. + 1.) * .16, 0.) * l * (.35 + wind); }
  else if (part > 14.5 && part < 15.5) q = spinZ(q, uTime * .09); else if (part > 15.5 && part < 16.5) { p = spinZ(aPivot, uTime * .09) + q; q = p - aPivot; } else if (part > 16.5 && part < 17.5) { q = spinY(q, uTime * .42); n = spinY(n, uTime * .42); }
  else if (part < 8.5) q = spinX(q, .22 * sin(t * 1.7)); else if (part < 9.5) q = spinZ(q, uTime * .7);
  else if (part > 13.5 && part < 14.5) q = spinX(q, iE.y < -50. ? -60. - iE.y : 0.);
  else if (part > 11.5 && part < 13.5) { float sd = part < 12.5 ? 1. : -1., up = floor(abs(iE.y)) / 20. * (sd > 0. && iE.y > 0. ? 1. : 0.); q = spinX(q, -sd * sin(walk) * amount * .75 * (1. - up) + .06 * sin(t * 1.1)); { /* talking with the hands, or a sip: up for a moment, each at its own time */ float w = t * .37 + (sd > 0. ? 0. : 2.4), g = smoothstep(.62, .92, sin(w + 1.7 * sin(t * .13))) * chat * (1. - up); q = spinX(q, -g * (.62 + .10 * sin(t * 6.3))); } float a = sd * up * (2.45 + .36 * sin(uTime * 9.5 + seed * 20.)); q = spinZ(q, a); n = spinZ(n, a); }
#ifdef INST
  else if (BOAT == 1 && part < 10.5) q = spinY(q, iC.x * (.95 + .04 * sin(uTime * 2.3 + seed * 30.))) * vec3(iC.x > 0. ? 1. : -1., 1., 1.);
#endif

  p = aPivot + q; }
  if (chat > 0.) { /* they lean toward each other, sit back, and shake with laughter now and then */ float y2 = p.y * p.y, joke = smoothstep(.90, .99, sin(t * .21)); p.xz += y2 * vec2(.030 * sin(t * .53), .038 * sin(t * .41 + 1.)); p.y *= 1. + joke * .022 * sin(t * 15.); }
}`;
const PLACE = /* glsl */ `
#ifdef INST
  #ifdef POOL
  fetch();
  #endif
  vec3 o = iA.xyz; float mk = floor(iA.w / 100.), s = iA.w - mk * 100., seed = iB.y, doing = floor(seed / 10.); seed -= doing * 10.; if (doing == 5.) seed = fract(seed); vec3 tint = iC; float gait = iE.z != 0. && STRIDE_ON == 1 ? iE.z : uTime * (doing == 3. ? 13. : 7.) + seed * 9.;
  if (GRAZE == 1) {
    float down = STRIDE_ON == 1 ? (iE.y < -29.5 && iE.y > -50. ? 0. /* head thrown back */ : iE.z != 0. ? floor(abs(iE.y)) / 20. : step(1.5, doing) * step(doing, 2.5)) : smoothstep(-.1, .25, sin(uTime * .23 + seed * 40.)); if (aMat.z > .5 && aMat.z < 1.5) { vec3 g = p - aPivot; float a = down * (1.35 + .08 * sin(uTime * 3. + seed * 50.)); g = spinX(g, a); n = spinX(n, a); p = g + aPivot + vec3(0., -.12 * aPivot.y, 0.) * down; }
  }
  animate(p, n, seed, gait, doing == 0. ? STRIDE : doing == 3. ? STRIDE * 1.45 : 0., 0.); vec3 loc = p;
  if (GRAZE == 1 && STRIDE_ON == 1) {
    if (doing == 4.) { float pv = -.16; p.z -= pv; p = spinX(p, -.56); n = spinX(n, -.56); p.z += pv; if (aMat.z == 1.) { vec3 g = p - vec3(0., aPivot.y + .1, aPivot.z * .85); g = spinX(g, .5); n = spinX(n, .5); p = g + vec3(0., aPivot.y + .1, aPivot.z * .85); } }
    if (doing == 3.) p = spinX(p, .09 * sin(gait + .8));
    { vec4 fs = fieldAt(o.xz); vec2 f = rot(vec2(0., 1.), iB.x), r = rot(vec2(1., 0.), iB.x); float pt = -atan(clamp(dot(fs.gb, f), -.7, .7)), rl = atan(clamp(dot(fs.gb, r), -.6, .6)) * .7; p = spinZ(spinX(p, pt), rl); n = spinZ(spinX(n, pt), rl); }
  } else if (STRIDE_ON == 0 && BOAT == 0) {
    if (iE.z != 0.) { p = spinZ(p, iE.z); n = spinZ(n, iE.z); } if (iE.y < -50.) { p = spinX(p, iE.x); n = spinX(n, iE.x); }
  }
  float yaw = iB.x;
  float wake = 0.; if (BOAT == 1) {
    vec3 sw = swell(o.xz, uTime).xyz * smoothstep(-1., -6., fieldAt(o.xz).r); vec2 fw = rot(vec2(0., 1.), yaw), rt = rot(vec2(1., 0.), yaw); wake = step(10.5, aMat.z); float lean = iC.y + dot(sw.yz, rt) * .8, trim = -dot(sw.yz, fw) * .9;
    if (wake < .5) { p = spinX(p, trim); p = spinZ(p, lean); n = spinZ(spinX(n, trim), lean); o.y += sw.x * .85; } else if (iC.z < .5) p *= 0.;
  }
  vec2 xz = rot(p.xz, yaw);
  if (STRIDE_ON == 1) {
    if (doing == 3.) o.y += abs(sin(gait)) * .13; else if (doing < .5) { float lg = sin(gait); o.y -= .055 * s * lg * lg; } /* walking, the body sinks as the legs open, so that a foot is always on the ground */
  }
  if (SOFT == 1) {
    vec2 aw = o.xz - uVan.xy, across = vec2(uBeam.w, -uBeam.z); float s0 = dot(aw, across), push = max(1.75 - abs(s0), 0.) * smoothstep(5., 2.6, abs(dot(aw, uBeam.zw))) * uMe.w; /* one step aside, never through a wall */ float g0 = STRIDE_ON == 1 ? groundAt(o.xz) : 0.; o.xz += across * (s0 < 0. ? -push : push); o.y = (STRIDE_ON == 1 ? o.y + groundAt(o.xz) - g0 /* may lie down or sit */ : max(o.y, groundAt(o.xz))) + min(push, 1.) * CRITTER * (.12 + .4 * abs(sin(uTime * 9.)));
    float hd = distance(iA.xz, uHonk.xz), ht = uHonk.w - hd / 60. - seed * .15; if (CRITTER > .5 && ht > 0. && ht < 1.1) o.y += abs(sin(ht * 5.7)) * (1.1 - ht) * .55 * smoothstep(60., 20., hd);
  }
  if (SWAY == 2)
    { float h = p.y * p.y * s; xz += ((windAt(o.xz) + vec2(sin(uTime * .9 + o.x), cos(uTime * .7 + o.z)) * .06) * .0050 + shiver(o.xz) * .006) * h; } /* a trunk moves with its crown */
  else if (SWAY == 1) {
    xz += vec2(.8, .5) * sin(uTime * 1.3 + o.x * .2 + o.z * .13) * .02 * p.y * p.y * .25; xz += shiver(o.xz) * p.y * p.y * s * .006;
  }
  vec3 w = o + vec3(xz.x, p.y, xz.y) * s;
    if (wake > .5) w.y = swell(w.xz, uTime).x + .07;
  vec2 nx = rot(n.xz, yaw); n = vec3(nx.x, n.y, nx.y);
#else
  float seed = uPose.x, mk = float(gl_VertexID) >= uMelt.x ? uMelt.y : 0.; vec3 tint = uTint; animate(p, n, seed, uPose.y, uPose.z, uPose.w); vec3 loc = p; vec3 w = (modelMatrix * vec4(p, 1.)).xyz; n = mat3(modelMatrix) * n;
#endif
`;
export function solidMaterial({ inst = false, critter = 0, soft = 0, sway = 0, stride = 0, boat = 0, graze = 0, pool = 0, hero = 0, shadow = false, side } = {}) {
  /* what a shape can do is a switch and not a paint of its own: on Windows every paint costs most of a second at the first visit. Shadows are simple, theirs stay separate */
  const ways = { CRITTER: critter.toFixed(1), SOFT: soft, SWAY: sway, BOAT: boat, HERO: hero, GRAZE: graze, STRIDE: stride.toFixed(2), STRIDE_ON: stride ? 1 : 0 }, defines = { ...(shadow ? ways : { CRITTER: 'uWay.x', SOFT: 'int(uWay.y)', BOAT: 'int(uWay.z)', GRAZE: 'int(uWay.w)', STRIDE: 'uHow.x', STRIDE_ON: 'int(uHow.y)', SWAY: 'int(uHow.z)', HERO: 'int(uHow.w)' }), ...(inst ? { INST: 1 } : {}), ...(pool ? { POOL: 1 } : {}) };
  const uniforms = inst ? (pool ? { uPool: U.uPool } : {}) : { uPose: { value: new THREE.Vector4() }, uTint: { value: new THREE.Vector3(1, 1, 1) }, uMelt: { value: new THREE.Vector2(1e9, 0) }, uFace: { value: [0, 1, 2, 3, 4, 5].map(() => new THREE.Vector4()) } }; if (!shadow) { uniforms.uWay = { value: new THREE.Vector4(critter, soft, boat, graze) }; uniforms.uHow = { value: new THREE.Vector4(stride, stride ? 1 : 0, sway, hero) }; }
  if (shadow) return material(MOVE + /* glsl */ `void main() { vec3 p = position, n = normal; ${PLACE} gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.); }`, `void main() {}`, { defines, uniforms, shadow: true, side: THREE.DoubleSide, colorWrite: false });
  return material(WAYS + MOVE + /* glsl */ `out vec3 vW, vN, vL, vLN; out vec3 vC; flat out vec3 vM; flat out float vSeed, vMelt;
  void main() { vec3 p = position, n = normal; vLN = n; ${PLACE} vL = position; vW = w; vN = n; vM = aMat; vC = aCol.x < 0. ? tint * -aCol.x : aCol; vSeed = seed; vMelt = mk; gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.); }`, WAYS + SKYFN + ROCK + /* glsl */ `
  in vec3 vW, vN, vL, vLN, vC; flat in vec3 vM; flat in float vSeed, vMelt;
  void main() { if (melts(vMelt)) discard;
    vec3 n = normalize(vN), ln = normalize(vLN), V = normalize(uCam - vW), c = vC; if (!gl_FrontFacing) n = -n; float mat = floor(vM.x + .5), dist = length(uCam - vW), id = fract(.13 + vSeed * .61 + mat * .117 + (HERO == 1 && (mat == 2. || mat == 6.) ? 0. : dot(vC, vec3(.31, .17, .23)))), ink = vM.y;
    vec3 L = vL + vSeed * 7.; float sh = dot(n, uSun) < -.15 ? 0. : sunShadow(vW, n) * cloudShade(vW), /* what looks away from the sun is in the shade already */ ndl = dot(n, uSun), wob = 0.; vec4 dab;
    if (mat == 13.) { float t = sat((1.9 - vL.z) / 11.), e = abs(vL.x) / (.75 + t * 2.2); float w1 = texture(uDab, vW.xz / 9.).g - .5, q = texture(uCell, vW.xz / 15. + w1 * .05).r + w1 * .22, arm = smoothstep(.30, .04, abs(e - .74 + w1 * .3)) * (1. - t), churn = smoothstep(.62, .1, e + w1 * .5) * smoothstep(.62, .0, t); if (q > .46 * max(arm, churn) - .015) discard; put(vec3(.98, .975, .95) * mix(uShade * 1.1, uSunCol, sh), vec3(0., 1., 0.), .5, 0., .5); return; }
    if (SWAY == 2 && (distance(uCam, vW) < 2.6 || hides(vW, texture(uDab, (vW.xz + vW.y) / 4.).r - .5))) discard; /* a branch or a lemon right before the lens makes way */
    #ifndef INST
      if (mat == 6. && hides(vW, texture(uDab, (vW.xz + vW.y) / 4.).r - .5)) discard;
    #endif
    if (mat == 2.) { // fur: short strokes laid down the body
      dab = dabsOn(L * vec3(1., .42, 1.), ln, .9); vec4 f2 = dabsOn(L * vec3(1., .3, 1.), ln, .23); wob = (dab.r - .5) * .34 + (f2.g - .5) * .42 * smoothstep(16., 5., dist); c *= 1. + (dab.g - .5) * .15 + (f2.r - .5) * .26 * smoothstep(16., 5., dist);
      float rim = pow(1. - max(dot(n, V), 0.), 2.5); c = washes(c, ndl, sh, wob * .6); c += rim * .22 * uSunCol * mix(.4, 1., sh); }
    else if (mat == 3.) { // lime plaster
      dab = dabsOn(L, ln, 6.); vec4 b = noiseOn(L, ln, 9.); c *= 1. + (dab.r - .5) * .09 + (b.r - .5) * .09; c = mix(c, c * vec3(.97, .92, .85), .55 * smoothstep(.54, .66, b.g + (dab.g - .5) * .2)); wob = (dab.g - .5) * .12; float cool = 1. - smoothstep(-.02, .14, ndl) * sh; c = washes(c, ndl, sh, wob); c *= mix(vec3(1.), mix(vec3(.90, .94, 1.05), vec3(1.15, 1.03, .88), smoothstep(.34, .66, b.r * .7 + b.g * .3 + (dab.r - .5) * .35)), cool * .5 * (1. - uNight)); /* walls in the shade catch warm light off the street and cool light off the sky */ }
    else if (mat == 4.) { // clay tiles
      float along = abs(ln.x) > abs(ln.z) ? L.z : L.x, u = fract(along * 2.6), row = floor(L.y * 2.2 + .5 * step(.5, fract(floor(along * 2.6) * .5))), r = h12(vec2(floor(along * 2.6), row)); dab = dabsOn(L, ln, 3.); c *= mix(vec3(.86, .80, .80), vec3(1.12, 1.08, 1.0), r) * (1. + (dab.r - .5) * .2); c *= mix(.70, 1.05, smoothstep(.0, .38, .5 - abs(u - .5))) ; wob = (.5 - u) * .6; c = washes(c, ndl, sh, wob * .5); }
    else if (mat == 5.) { // field stone
      vec3 a = abs(ln); vec2 q = a.y > max(a.x, a.z) ? L.xz : a.x > a.z ? L.zy : L.xy; vec4 k = texture(uCell, q * vec2(.8, 1.25) / 7.5); dab = dabsOn(L, ln, 2.7); c *= mix(vec3(.80, .78, .80), vec3(1.14, 1.10, 1.02), k.g) * (1. + (dab.r - .5) * .22); c = mix(c * vec3(.60, .56, .58), c, smoothstep(.02, .12, k.r)); wob = dot(k.ba - .5, vec2(-.6, .7)) + (dab.g - .5) * .2; c = washes(c, ndl, sh, wob * .6); }
    else if (mat == 12.) { dab = dabsOn(L * 3., ln, 7.); vec3 q = vW * 1.7 + vSeed * 90.; c = rockPaint(q, n, dab, sh, ndl) * mix(vec3(1.), vC * 1.3, .45); float wet = smoothstep(1.3, .35, vW.y + (dab.r - .5) * .9) * smoothstep(3., -1., fieldAt(vW.xz).r); c = mix(c, c * vec3(.55, .56, .58), wet); }
    else if (mat == 15.) { // bark: long strokes run up the wood, a little moss at the foot and along the top of the limbs
      vec2 q = L.xz * vec2(1., 1.) + vec2(L.y * .10, -L.y * .12); float br = smoothstep(.35, .65, texture(uNoise, vec2(L.y / 9., (q.x + q.y) / 7.)).r), ridge = mix(texture(uNoise, q / 1.7).r, texture(uNoise, q / 1.4 + .3).r, br), fine2 = texture(uNoise, q / .5 + L.y * .05).g, near = smoothstep(40., 10., dist); dab = dabsOn(L * vec3(1., .3, 1.), ln, 2.2);
      c *= mix(.66, 1.22, smoothstep(.32, .68, ridge + (fine2 - .5) * .4 * near)) * (1. + (dab.r - .5) * .16); c = mix(c, c * vec3(.42, .38, .40), smoothstep(.40, .30, ridge) * .6 * near); float moss = smoothstep(.75, .05, L.y + (ridge - .5) * 1.4 - vSeed * 7.) * .7 + smoothstep(.45, .95, n.y) * .35; c = mix(c, vec3(.40, .52, .24) * (.8 + .4 * fine2), sat(moss) * .8);
      float light = smoothstep(-.10, .62, ndl + (ridge - .5) * .5 * near) * sh; c = mix(c * uShade * mix(.84, 1.14, smoothstep(-.7, .8, n.y * .6 - n.x * .5 + n.z * .3)), c * uSunCol * 1.06, light); }
    else if (mat == 16.) { // boulders: warm planes in the light, teal ones in the shade, cracks, layers and cushions of moss
      dab = dabsOn(L * 1.6, ln, 3.); vec4 f2 = dabsOn(L, ln, .75), wide = noiseOn(L, ln, 5.), k = texture(uCell, (abs(ln.y) > .6 ? L.xz : vec2(L.x + L.z, L.y * 1.25)) / 7.); float near = smoothstep(60., 14., dist), worn = vC.r, sea = smoothstep(9., 3., vW.y) * smoothstep(3.2, 1.6, vW.y + (wide.r - .5) * 3.);
      vec3 cr = normalize(n + (vec3(k.b, k.a, f2.r) - .5) * .55 * near); float tone = sat(h11(vSeed * 91.) * .5 + (k.g - .5) * .5 + (dab.r - .5) * .7 + (wide.r - .5) * .6 + .28); c = mix(vec3(.655, .665, .665), vec3(.845, .800, .700), tone); c = mix(c, c * vec3(1.10, .96, .78), smoothstep(.35, .6, fract(vSeed * 5.3)) * .7); c *= 1. + (dab.g - .5) * .26 + (f2.g - .5) * .20 * near;
      float seam = smoothstep(.80, .87, vC.g) * smoothstep(.98, .91, vC.g) * smoothstep(.7, .3, n.y); c *= 1. - .30 * seam * near; float crack = smoothstep(.085, .015, k.r + (f2.r - .5) * .06) * smoothstep(.40, .56, wide.g); c = mix(c, c * vec3(.46, .45, .52), crack * .75 * near); c = mix(c, vec3(.93, .87, .74), worn * smoothstep(-.3, .5, n.y) * .55 * smoothstep(.3, .6, dab.g));
      float edge = (wide.r - .5) * 1.0 + (dab.r - .5) * .42 + (f2.r - .5) * .25, foot = vW.y - fieldAt(vW.xz).r, look = n.y + edge * .75 + .30 * smoothstep(.5, 0., foot) - .2 * worn, moss = smoothstep(.84, .90, look) * (1. - sea) * step(.25, fract(vSeed * 3.7) + .1), damp = smoothstep(.74, .84, look) * (1. - moss);
      vec3 green = mix(vec3(.30, .50, .20), vec3(.55, .72, .30), sat(.5 + (dab.r - .5) * 1.1 + (f2.g - .5) * .9)); c *= mix(vec3(1.), vec3(.80, .84, .78), damp * (1. - sea)); c = mix(c, green, moss); c = mix(c, c * vec3(.55, .56, .58), smoothstep(1.3, .35, vW.y + (dab.r - .5) * .9) * smoothstep(3., -1., fieldAt(vW.xz).r));
      float d = dot(cr, uSun), light = smoothstep(.02, .30, d + (dab.r - .5) * .22) * sh, up = n.y * .5 + .5; vec3 lit = c * uSunCol * mix(.80, 1.12, smoothstep(.08, .9, d)), shade = c * uShade * vec3(.86, .98, .98) * mix(.70, 1.06, up * up) + c * vec3(.10, .08, .03) * (1. - up); c = mix(shade, lit, light) * mix(.70, 1., smoothstep(-.02, .45, foot + (dab.g - .5) * .2)); ink = .35; }
    else if (mat == 1.) { float r = smoothstep(.02, .06, fract((L.x + L.y + L.z) * .7) - .55); c = mix(vec3(.23, .38, .50), skySoft(reflect(-V, n)), .35 + .25 * r); c *= mix(uShade, uSunCol, sh * step(0., ndl) * .6 + .3); c = mix(c, vec3(1., .80, .42) * (1. - .25 * fract(L.y)), uGlow * step(.35, h12(floor(vW.xz / 3.)))); }
    else if (mat == 7.) { vec3 r = reflect(-V, n); float y = r.y + (dabsOn(L, ln, 1.1).r - .5) * .3; float sd = dot(normalize(r.xz + 1e-4), normalize(uSun.xz)), bd = dabsOn(L, ln, 2.6).g - .5; vec3 low = mix(vec3(.44, .43, .48), vec3(.74, .68, .60), smoothstep(.10, .35, abs(sd + bd * .3)) * (.45 + .55 * smoothstep(-.9, -.1, y))); c = mix(low, vec3(.93, .95, .97), smoothstep(-.12, .02, y)); c = mix(c, uSkyMid, smoothstep(.15, .5, y) * .7) * mix(uShade, uSunCol, sh * .6 + .4); c = mix(c, vec3(1.), smoothstep(.93, .97, dot(r, uSun)) * sh); }
    else if (mat == 8.) { c = mix(washes(c, ndl, sh, 0.), vC.b < .05 ? vC * 1.06 : vC.r > vC.g * 2. ? vec3(1., .30, .20) : vec3(1., .88, .56), max(uGlow, .25)); }
    else if (mat == 14.) { // enamel: the van's paint, with the sky and the sun lying softly on it
      dab = dabsOn(L, ln, 2.2); c *= 1. + (dab.r - .5) * .09; wob = (dab.g - .5) * .12; vec3 base = c; c = washes(c, ndl, sh, wob); vec3 r = reflect(-V, normalize(n + vec3(dab.r - .5, dab.g - .5, dab.b - .5) * .10)); float f = .06 + .50 * pow(1. - sat(dot(n, V)), 3.), up = smoothstep(-.05, .28, r.y); c = mix(c, mix(base * uShade * .75, skySoft(r) * mix(uShade * .9, uSunCol, .35 + .65 * sh), up), f * (.35 + .65 * up)); float s = dot(reflect(-V, n), uSun); c = mix(c, vec3(1., .985, .95) * uSunCol, (.55 * smoothstep(.955, .975, s) + .14 * smoothstep(.80, .93, s + (dab.g - .5) * .06)) * sh); }
    else if (mat == 10.) { c = washes(c, ndl * .5 + .2, sh, 0.); vec3 h = normalize(V + normalize(vec3(-.4, .8, 0.) + uSun * .3)); c = mix(c, vec3(1.), smoothstep(.90, .93, dot(n, h))); }
    else { float m = mat == 6. ? 1.3 : mat == 9. ? 1.8 : 2.4; dab = dabsOn(mat == 9. ? L * vec3(1., .3, 1.) : L, ln, m); c *= 1. + (dab.r - .5) * (mat == 9. ? .35 : .17); wob = (dab.g - .5) * .2; c = washes(c, ndl, sh, wob); if (mat == 11.) c = mix(c, vec3(1.), .5 * smoothstep(.94, .97, dot(reflect(-V, n), uSun)) * sh); }
    c += vC * vec3(.10, .07, .03) * smoothstep(.2, -.8, n.y); // light off the ground
    if (mat != 1. && mat != 8.) { c -= max(min(c.r, min(c.g, c.b)) - .80, 0.) * (.40 + .5 * (1. - dab.r)); /* white walls keep their brush marks in full sun */ c = lamplit(c, vW, n, dab.r - .5); } put(c, n, id, ink, 1.);
  }`, { defines, uniforms, side: side ?? THREE.FrontSide });
}

const CARD = /* glsl */ `
in vec3 aCol, aMat; in vec4 aCrown; in vec4 iA; in vec2 iB; in vec3 iC; out vec2 vUv; out vec3 vN, vC, vW; flat out vec3 vK; out vec4 vG; out vec2 vS;
flat out float vMelt;
void main() { float mk = floor(iA.w / 100.), s = iA.w - mk * 100., kind = floor(aMat.x), high = fract(aMat.x) * 8., wide = aCrown.w; vec2 q = rot(position.xz, iB.x), nq = rot(normal.xz, iB.x), mid = rot(aCrown.xz, iB.x); vec3 o = iA.xyz + vec3(q.x, position.y, q.y) * s; vN = vec3(nq.x, normal.y, nq.y);
  float sd = fract(aMat.y * 7.3 + iB.y); vec2 wind = windAt(o.xz), toss = vec2(sin(uTime * 2.3 + sd * 41.), cos(uTime * 1.9 + sd * 67.)); float bend = position.y * s; o.xz += (windAt(iA.xz) + vec2(sin(uTime * .9 + iA.x), cos(uTime * .7 + iA.z)) * .06) * bend * bend * .0050 + wind * .10 + toss * (.010 + .030 * length(wind));
  { vec2 k = shiver(iA.xz); o.xz += k * (bend * bend * .006 + .10) + toss.yx * length(k) * .16; vec2 off = o.xz - uVan.xy; float near = smoothstep(2.6, 1.2, length(off)) * smoothstep(3.6, 2.4, o.y - uMe.y); o.xz += normalize(off + 1e-3) * near * .30 + sin(uTime * 31. + sd * 50.) * near * min(abs(uVan.z) * .01, .09); } /* a bump shakes the crown, a passing van brushes the leaves aside */ o.y -= dot(wind, vN.xz) * .08 - toss.x * .010;
  vec3 right = vec3(viewMatrix[0].x, viewMatrix[1].x, viewMatrix[2].x), up = vec3(viewMatrix[0].y, viewMatrix[1].y, viewMatrix[2].y); vec2 k = rot(sign(aCol.xy), aMat.y * TAU + toss.y * (.04 + .12 * length(wind))) * aCol.z * s; vMelt = mk;
#ifndef SHADOW
  { /* further away fewer and larger sprays make up the same crown: each one draws in when its turn comes, never all at once */ float a0 = (abs(aCol.y) - 1.) * 100.; if (a0 > .5) { float F = clamp(pow(a0 * uReach / max(distance(uCam.xz, iA.xz), .1), 1.5), .12, 1.), rank = abs(aCol.x) - 1., on = sat((F * 1.2 - rank) / (F * .2)); k *= on * max(1., inversesqrt(F * 1.12)); if (on <= 0.) { gl_Position = vec4(2., 2., 2., 1.); return; } } }
  k *= smoothstep(.4, 1.5, distance(uCam, o)); // leaves against the lens draw in
#endif
  vec3 out1 = right * k.x + up * k.y; vW = o + out1;
  // how much of its own crown the sun has to get through to reach this spray
  vec3 r = vec3(q.x - mid.x, position.y - aCrown.y, q.y - mid.y) / vec3(wide, high, wide), d = uSun / vec3(wide, high, wide); float a = dot(d, d), b = dot(r, d), e = b * b - a * (dot(r, r) - .92), thick = e > 0. ? max(0., (sqrt(e) - b) / a) : 0.;
  vG = vec4(smoothstep(-.34, .90, dot(normalize(vN + out1 / max(aCol.z * s, .01) * .30), uSun)) * exp(-thick * .75 / wide), aMat.z, 1. - abs(dot(vN, normalize(uCam - o))), wide * s * 1.1);
  vK = vec3(kind, sd, iB.y); vC = iC; vUv = (sign(aCol.xy) * .5 + .5) * .5 + vec2(mod(kind, 2.), floor(kind * .5)) * .5;
#ifndef SHADOW
  vS = vec2(shadeAt(vW + uSun * vG.w + vN * .12), textureLod(uNoise, (vW.xz + vW.y * vec2(.7, -.6)) / 34., 0.).b - .5);
#endif
  gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.); }`;
export function cardMaterial(shadow) {
  if (shadow) return material(CARD, /* glsl */ `in vec2 vUv; in vec3 vW; uniform sampler2D uLeaf; void main() { if (texture(uLeaf, vUv).a < .4) discard; vec2 q = vW.xz - uSun.xz / max(uSun.y, .2) * vW.y; if (texture(uNoise, q / 5.5).r + (texture(uDab, q / 2.6).g - .5) * .5 > .67) discard; /* holes line up with the sun, so flecks of light come through */ }`, { shadow: true, side: THREE.DoubleSide, colorWrite: false });
  return material(CARD, /* glsl */ `in vec2 vUv, vS; in vec3 vN, vC, vW; flat in vec3 vK; in vec4 vG; flat in float vMelt; uniform sampler2D uLeaf;
  void main() { if (melts(vMelt)) discard; vec4 t = texture(uLeaf, vUv); float dist = length(uCam - vW), far = smoothstep(25., 110., dist); if (t.a < mix(.5, .26, smoothstep(20., 160., dist)) || hides(vW, t.r - .5)) discard;
    vec3 n = normalize(vN), V = (uCam - vW) / dist; bool petal = vK.x == 2. && t.g > mix(.5, .34 + .42 * vK.y, far); float sh = vS.x, lit = sat(vG.x) * sh, leaf = (t.r - .5) * mix(.45, 1.35, smoothstep(.1, .75, lit)) * (1. - far * .55), broad = vS.y;
    float light = sat(lit * 1.02 + leaf * .62 + broad * .5 * (.3 + lit)); vec3 c = vK.x == 2. ? vec3(.36, .56, .26) : vC; c *= mix(.80, 1., vG.y) * (.95 + .12 * vK.y);
    if (petal) { c = vC * mix(.70, 1.16, t.r) * mix(vec3(1., .88, .95), vec3(1.02, 1.08, 1.03), vK.y); c *= 1. - .10 * step(.72, vK.y); vec3 cool = c * uShade * mix(.80, 1.10, vG.y) * (.90 + .2 * n.y); c = mix(cool, c * uSunCol, smoothstep(.05, .55, light)); c = mix(c, c * 1.06 + .04, smoothstep(.6, 1., light)); c -= max(min(c.r, min(c.g, c.b)) - .74, 0.) * vec3(.72, .70, .52) * (1.45 - t.r); }
    else { float gold = smoothstep(1.02, 1.22, vC.r / max(vC.g, .01)); // golden leaves stay warm in the shade, green ones cool toward teal
      vec3 deep = c * uShade * mix(vec3(.74, .92, .80), vec3(1.05, .92, .62), gold) * (.80 + .42 * (n.y * .5 + .5)) * (1. + (t.r - .5) * mix(1.15, .5, far)) * (.90 + .24 * vK.y), body = c * mix(uShade * vec3(1.12, 1.18, .92), uSunCol, .62), warm = c * uSunCol * mix(vec3(1.50, 1.24, .92), vec3(1.16, 1.22, 1.15), gold) + vec3(.02, .03, 0.);
      c = mix(deep * mix(.80, 1.12, vG.y), body, smoothstep(.0, .42, light + (vG.y - .7) * .2 + (t.r - .5) * .12 * (1. - far))); c = mix(c, warm, smoothstep(.40, .98, light) * (.80 + .4 * (t.b - .5))); }
    float glow = pow(sat(dot(-V, uSun)), 3.) * sh; c += (petal ? c * .22 : vC * vec3(.95, .80, .16)) * glow * (.12 + .88 * vG.z * vG.z) * (.5 + t.r) * uSunCol; // the thin rim lets the sun through
    put(lamplit(c, vW, n, 0.), n, .55 + .4 * vK.z, .10, 1.); }`, { uniforms: { uLeaf: U.uLeaf }, side: THREE.DoubleSide });
}

/** Grass and meadow flowers: a carpet that travels with the eye; every clump finds its own ground. */
/* the floating garden is no part of the map of the land: whoever grows grass asks here, and finds its meadow when the team is up there */
const ALOFT = /* glsl */ `bool up_(vec2 p) { return uIsle.w > 0. && distance(p, uIsle.xy) < uIsle.w; } vec4 landAt(vec2 p) { return up_(p) ? vec4(uIsle.z, 0., 0., 20.) : fieldAt(p); } vec4 coverAt(vec2 p) { return up_(p) ? vec4(0.) : maskAt(p); } float footAt(vec2 p) { return up_(p) ? uIsle.z : groundAt(p); } float pathAt(vec2 p) { return up_(p) ? 20. : laneAt(p); }
  float seg_(vec2 p, vec2 a, vec2 b) { vec2 d = b - a; return distance(p, a + d * clamp(dot(p - a, d) / dot(d, d), 0., 1.)); }
  float bare(vec2 w) { if (!up_(w)) return 1.; vec2 p = w - uIsle.xy; float d = min(min(min(seg_(p, vec2(-3., 16.6), vec2(-2.4, 9.)), seg_(p, vec2(-2.4, 9.), vec2(-5.2, 1.5))), min(seg_(p, vec2(-5.2, 1.5), vec2(-7.8, -7.6)), seg_(p, vec2(-3.4, 5.5), vec2(2., 6.4)))), min(seg_(p, vec2(2., 6.4), vec2(8.9, 7.8)), min(seg_(p, vec2(-4.4, 3.2), vec2(-9., 4.6)), seg_(p, vec2(-9., 4.6), vec2(-16., 6.))))); float k = smoothstep(.25, .85, d); k *= smoothstep(1.0, 1.7, distance(p, vec2(10.5, 7.5))) * smoothstep(1.9, 2.6, distance(p, vec2(11.5, -3.5))) * smoothstep(3.2, 4.4, distance(p, vec2(-9., -11.5))) * smoothstep(1.0, 2.0, seg_(p, vec2(12.5, -3.8), vec2(23., -12.))); return k * .8; }
`;
export function grassMaterial(flowers, T, afar = false) {
  return material(MEADOW + OUTSIDE + /* glsl */ `${ALOFT}in vec3 aTip; in vec3 iG; out vec3 vC, vN, vW; out float vT, vS;
  void main() { vec2 q = iG.xy, w = q + floor((uCam.xz - q) / ${T}. + .5) * ${T}.; if (distance(w, uCam.xz) > ${(T / 2).toFixed(1)} || outside(w)) { gl_Position = vec4(2., 2., 2., 1.); vC = vN = vW = vec3(0.); vT = vS = 0.; return; } vec4 f = landAt(w), m = coverAt(w); float h = f.r, r = distance(w, uCam.xz), sl = length(f.gb); vec4 nz = lodN(w, 34.), patchy = lodN(w + 70., 71.);
    float crop = m.a * 255. / 80., grow = smoothstep(${ROAD_HALF} + 1.1, ${ROAD_HALF} + 2.6, f.a + (nz.r - .5) * 3.) * smoothstep(.55, .3, m.g) * smoothstep(2.5, 3.2, pathAt(w)) * smoothstep(2.6, 3.4, h + (nz.r - .5) * 1.5) * smoothstep(.75, .55, sl) * (crop > 3.08 ? 1.25 : crop > .5 ? .35 : 1. - .97 * smoothstep(.08, .26, crop));
    float s = grow * smoothstep(${T / 2}., ${(T * (afar ? 0.30 : 0.36)).toFixed(2)}, r)${afar ? ' * smoothstep(' + (flowers ? '23., 39.' : '48., 70.') + ', r) * mix(1.35, 2.1, smoothstep(40., 100., r))' : ''}; ${flowers ? 's *= step(.0, patchy.g - .47 + (iG.z - .5) * .16 + .10 * smoothstep(9., 5., f.a)) * (crop > .5 ? 0. : 1.) * (1. - .7 * m.b);' : 's *= mix(1., .65, m.b);'} s *= (.7 + .6 * fract(iG.z * 7.7)) * bare(w);
    vec3 p = position; float a = iG.z * 40.; vec2 xz = rot(p.xz, a); float g = sin(uTime * 1.7 + w.x * .23 + w.y * .17) + .6 * sin(uTime * 3.3 + w.x * .9); vec2 push = w - uVan.xy; float pl = length(push), fl = smoothstep(2.4, 1.1, pl); s *= 1. - .72 * treadAt(w).x;
    vec3 o = vec3(w.x, footAt(w), w.y); o.xz += xz * s + (vec2(.8, .5) * g * .10 + push / max(pl, .1) * fl * .5) * p.y * s; o.y += p.y * s * (1. - .65 * fl); vW = o; vT = aTip.x; vN = normalize(vec3(-f.g, 1., -f.b));
    vec3 c = meadow(w, f.gb, m.b, (fract(iG.z * 3.1) - .5) * .12); if (crop > 3.08) c = mix(vec3(.80, .62, .26), vec3(.95, .80, .42), sat(.5 + (lodN(w, 27.).r * .6 + fract(iG.z * 3.1) * .4 - .5) * 2.2));
    ${flowers ? /* glsl */ `if (aTip.y > .5) { float k = floor(lodN(w + 13., 47.).r * 9. + fract(iG.z * 17.) * 2.6); k = mod(k, 7.); c = k < 1. ? vec3(.97, .36, .30) : k < 2. ? vec3(1., .80, .24) : k < 3. ? vec3(.98, .96, .92) : k < 4. ? vec3(.93, .47, .68) : k < 5. ? vec3(.62, .52, .90) : k < 6. ? vec3(.99, .97, .93) : vec3(1., .62, .42); if (aTip.y > 1.5) c = vec3(.98, .74, .20); } else c *= .85;` : 'c = mix(c * vec3(.80, .88, .80), c * vec3(1.10, 1.09, 1.02) + .02, aTip.x);'} vC = c; vS = s < .05 ? 1. : shadeAt(vec3(vW.x, mix(o.y, vW.y, .8), vW.z) + vN * .12);
    gl_Position = s < .05 ? vec4(2., 2., 2., 1.) : projectionMatrix * viewMatrix * vec4(o, 1.); }`, /* glsl */ `in vec3 vC, vN, vW; in float vT, vS;
  void main() { float sh = vS; vec3 c = vC * mix(uShade * vec3(.95, 1.03, .95), uSunCol, sh * smoothstep(-.02, .14, dot(vN, uSun))); vec3 V = normalize(uCam - vW); c += vec3(.22, .22, .03) * pow(sat(dot(-V, uSun)), 4.) * sh * vT; put(lamplit(c, vW, vN, 0.), vN, .02, 0., 1.); }`, { side: THREE.DoubleSide });
}
/** kind 0: blades close by, 1: broader ones further off. The carpet slides along ahead of the eye; every tuft keeps its own spot on the ground. */
export function bladeMaterial(T, inner, outer, thick, tall) {
  return material(MEADOW + OUTSIDE + /* glsl */ `${ALOFT}in vec4 aBlade; in vec4 iG; uniform vec2 uMid; uniform float uThin; out vec3 vRoot, vTip, vN, vW; out vec3 vT;
  void main() { gl_Position = vec4(2., 2., 2., 1.); vRoot = vTip = vW = vec3(0.); vN = vec3(0., 1., 0.); vT = vec3(0.);
    vec2 mid = iG.xy + floor((uMid - iG.xy) / ${T}. + .5) * ${T}., at = mid + rot(aBlade.xy, iG.z); float seed = fract(iG.w + aBlade.w * 7.31), away = distance(uCam.xz, at), border = max(abs(at.x - uMid.x), abs(at.y - uMid.y)) / ${(T / 2).toFixed(1)}; if (border > 1. || outside(at)) return;
    float size = smoothstep(1., .84, border) * smoothstep(${(inner * 0.72).toFixed(1)}, ${inner.toFixed(1)} + .01, away + seed * 3.) * (1. - smoothstep(${(outer * 0.76).toFixed(1)}, ${outer.toFixed(1)}, away + seed * 5.)); if (size < .03) return;
    vec4 f = landAt(at), m = coverAt(at); float h = f.r, sl = length(f.gb); vec4 nz = lodN(at, 34.), tuft = lodN(at + 70., 19.); float crop = m.a * 255. / 80.;
    size *= smoothstep(${ROAD_HALF} + .9, ${ROAD_HALF} + 2.4, f.a + (nz.r - .5) * 3. + (seed - .5) * .8) * smoothstep(.55, .3, m.g) * smoothstep(2.5, 3.2, pathAt(at)) * smoothstep(2.6, 3.4, h + (nz.r - .5) * 1.5) * smoothstep(.78, .56, sl) * (crop > 3.08 ? 1.2 : crop > .5 ? .35 : 1. - .97 * smoothstep(.08, .26, crop)) * mix(1., .72, m.b) * bare(at); size *= smoothstep(.35, 1.5, distance(uCam, vec3(at.x, h + .2, at.y))); if (size < .05) return;
    float up = position.y, tallness = (.42 + 1.1 * smoothstep(.30, .72, tuft.g)) * smoothstep(${ROAD_HALF} + .5, ${ROAD_HALF} + 7., f.a) + .22; if (crop > 3.08) tallness = 1.55; float high = ${tall.toFixed(2)} * tallness * (.70 + .6 * seed) * size; vec3 base = vec3(at.x, footAt(at) - .03, at.y);
    // long slow gusts roll across the field, and every blade trembles on its own
    vec2 wind = windAt(at), push = wind + vec2(sin(uTime * 2.3 + at.x * 1.3 + seed * 6.), cos(uTime * 2. + at.y * 1.5 + seed * 5.)) * (.05 + .08 * length(wind)); float gust = sat(length(wind) * 1.5 - .15);
    // the van lays it flat and its wake of air combs it, a step parts it
    vec2 off = at - uVan.xy; float s0 = dot(off, vec2(uBeam.w, -uBeam.z)), f0 = dot(off, uBeam.zw), under = smoothstep(1.5, .9, abs(s0)) * smoothstep(2.9, 2.3, abs(f0)) * uMe.w, near = smoothstep(mix(1.1, 3.4, uMe.w), mix(.2, 1.1, uMe.w), length(off)); push += normalize(off + 1e-3) * near * .9; float sp = min(abs(uVan.z) / 22., 1.6); push -= uBeam.zw * sign(uVan.z) * sp * smoothstep(5., 1.2, abs(s0)) * smoothstep(-14., -2., f0) * smoothstep(3., 0., f0) * (.8 + .5 * sin(uTime * 17. + at.x * 3. + at.y * 2.)); high *= 1. - .75 * under; vec3 td = treadAt(at); td.x *= .82 + .18 * seed; push = mix(push, td.yz * 1.25, sat(td.x * 1.3)); high *= 1. - .62 * td.x;
    float turn = aBlade.z + iG.z; vec3 side = vec3(cos(turn), 0., sin(turn)), front = vec3(-side.z, 0., side.x); push += front.xz * (.14 + .34 * fract(seed * 5.7)); float bent = length(push); push *= min(1., 1.2 / max(bent, .01)); bent = min(bent, 1.2);
    float width = ${thick.toFixed(4)} * uThin * (.75 + .5 * fract(seed * 3.3)) * (1. - pow(up, 1.6)) * smoothstep(0., .5, size); vec3 p = base + side * position.x * width + vec3(push.x, 0., push.y) * up * up * high + vec3(0., up * high * (1. - .36 * bent * bent * up), 0.);
    vec3 c = meadow(at, f.gb, m.b, (fract(iG.w * 3.1) - .5) * .10); c *= mix(vec3(1.), vec3(.80, .83, .74), td.x); vRoot = c * vec3(.80, .90, .78); vTip = mix(c * vec3(1.14, 1.13, .92), vec3(.72, .86, .36), .34 + .30 * (seed - .5)); vTip = mix(vTip, vec3(.90, .96, .50), sat(gust * .55 + bent * .08) * (.55 + .45 * seed) * (1. - m.b * .6)); if (crop > 3.08) { c = mix(vec3(.80, .62, .26), vec3(.95, .80, .42), sat(.5 + (lodN(at, 27.).r * .6 + seed * .4 - .5) * 2.2)); vRoot = c * vec3(.74, .70, .62); vTip = c * vec3(1.10, 1.08, 1.02) + gust * .06; } // bent blades show their pale side: that is what makes a gust visible
    vW = p; vN = normalize(vec3(-f.g, 1., -f.b)); vT = vec3(up, smoothstep(14., ${outer > 40 ? '60' : '34'}., away), shadeAt(vec3(p.x, p.y - up * .2, p.z) + vN * .12)); gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.); }`, /* glsl */ `in vec3 vRoot, vTip, vN, vW, vT;
  void main() { float up = sat(vT.x), sh = vT.z * smoothstep(-.02, .14, dot(vN, uSun)); vec3 c = mix(vRoot, vTip, smoothstep(.05, .95, up) * (1. - vT.y * .45)), V = normalize(uCam - vW); c *= mix(uShade * vec3(.90, 1.04, .92), uSunCol, sh); c += vec3(.24, .27, .03) * pow(sat(dot(-V, uSun)), 3.) * up * sh * uSunCol; put(lamplit(c, vW, vN, 0.), vN, .02, 0., 1.); }`, { side: THREE.DoubleSide, uniforms: { uMid: { value: new THREE.Vector2() }, uThin: { value: 1 } } });
}

/** One of every material the island uses, so that their shaders can be prepared ahead of time. The sources have to match those asked for later. */
export function everyPaint() { /* petals and waterfalls are in the scene from the start and compile with it */
  const both = THREE.DoubleSide, pool = (o) => solidMaterial({ inst: true, pool: 1, ...o }), critter = { critter: 1, soft: 1 };
  return [[terrainMaterial(80), waterMaterial(false), skyMaterial(), ...[[true, 84, false], [false, 236, true], [true, 210, true]].map((a) => grassMaterial(...a)), bladeMaterial(46, 0, 27, 0.022, 0.52), bladeMaterial(128, 19, 74, 0.062, 0.56)], [roadMaterial(), waterMaterial(true), cardMaterial(), cardMaterial(true), // the second lot is for shapes with normals
    solidMaterial(), solidMaterial({ side: both }), solidMaterial({ shadow: true }), solidMaterial({ hero: 1 }), solidMaterial({ hero: 1, shadow: true }), solidMaterial({ inst: true, sway: 0 }), solidMaterial({ inst: true, shadow: true }), solidMaterial({ inst: true, sway: 1, side: both }), solidMaterial({ inst: true, sway: 1, shadow: true }), solidMaterial({ inst: true, sway: 2 }), solidMaterial({ inst: true, sway: 2, shadow: true }),
    pool(critter), pool({ ...critter, shadow: true }), pool({ ...critter, graze: 1 }), pool({ ...critter, graze: 1, shadow: true }), pool({ soft: 1, side: both }), pool({ soft: 1, shadow: true }), pool({ critter: 1, side: both }), pool({}), pool({ shadow: true }), pool({ boat: 1, side: both }), ...[{ stride: 0.55 }, { stride: 0.5, graze: 1 }].flatMap((o) => [pool({ ...critter, ...o }), pool({ ...critter, ...o, shadow: true })])]];
}
