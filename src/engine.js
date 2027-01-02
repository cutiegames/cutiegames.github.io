import { Triples, forget } from './quick.js';
import * as THREE from 'three';
import { COMMON, FRAG, FULL_VS } from './glsl.js';
THREE.ColorManagement.enabled = false;
export { THREE };
const v3 = (x = 0, y = 0, z = 0) => ({ value: new THREE.Vector3(x, y, z) });
/** One set of uniforms, shared by every material. */
export const U = {
  uTime: { value: 0 }, uGlow: { value: 0 }, uNight: { value: 0 }, uMist: { value: 0 }, uBeam: { value: new THREE.Vector4(0, 0, 0, 1) }, uVanY: { value: 0 }, uIsle: { value: new THREE.Vector4(0, 0, 0, 0) }, uFeet: { value: [0, 1, 2, 3, 4].map(() => new THREE.Vector3(0, 9999, 0)) }, uMe: { value: new THREE.Vector4(0, 0, 0, 1) }, uCars: { value: [new THREE.Vector4(0, 9999, 0, 1), new THREE.Vector4(0, 9999, 0, 1), new THREE.Vector4(0, 9999, 0, 1)] }, uLamp: { value: new THREE.Vector4(0, -999, 0, 0) }, uPx: { value: 0.001 }, uReach: { value: 1 }, uCam: v3(), uSun: v3(0, 1, 0), uSunCol: v3(1, 1, 1), uShade: v3(0.7, 0.7, 0.85), uAir: v3(0.7, 0.8, 0.85),
  uSkyTop: v3(), uSkyMid: v3(), uSkyLow: v3(), uGrade: v3(1, 1, 1), uHonk: { value: new THREE.Vector4(0, 0, 0, 99) }, uVan: v3(), uVolume: { value: 0 }, uRain: { value: new THREE.Vector4(0, 20, 0, 0) }, uKnock: { value: new THREE.Vector4(0, 0, 99, 0) }, uPool: { value: null },
  uNoise: { value: null }, uDab: { value: null }, uCell: { value: null }, uField: { value: null }, uMask: { value: null }, uH: { value: null }, uLane: { value: null }, uHill: { value: null }, uFarShade: { value: null }, uTread: { value: null }, uCloudMap: { value: null }, uPanA: { value: null }, uPanB: { value: null }, uPanOA: { value: new THREE.Vector4() }, uPanOB: { value: new THREE.Vector4() }, uPanMix: { value: 0 }, uLeaf: { value: null }, uWav: { value: null }, uShore: { value: null }, uRip: { value: null }, uRipAt: { value: new THREE.Vector4() },
  uShadowTex: { value: null }, uShadowMat: { value: new THREE.Matrix4() },
};
export function material(vs, fs, { uniforms = {}, side = THREE.FrontSide, shadow = false, defines = {}, raw = false, ...rest } = {}) {
  return new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: COMMON + vs, fragmentShader: COMMON + (raw || shadow ? '' : FRAG) + fs, uniforms: { ...U, ...uniforms }, side, defines: shadow ? { ...defines, SHADOW: 1 } : defines, blending: THREE.NoBlending, toneMapped: false, ...rest });
}
const tri = new THREE.BufferGeometry(); tri.setAttribute('position', new THREE.BufferAttribute(new Float32Array(9), 3)); tri.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e9);
const passCam = new THREE.Camera(), passScene = new THREE.Scene(), passMesh = new THREE.Mesh(tri); passMesh.frustumCulled = false; passScene.add(passMesh);
export function pass(fs, uniforms = {}, rest = {}) { return material(FULL_VS, fs, { uniforms, raw: true, depthTest: false, depthWrite: false, ...rest }); }
export function draw(renderer, mat, target, layer = 0) { passMesh.material = mat; renderer.setRenderTarget(target, layer); renderer.render(passScene, passCam); }

// basic shapes are made once and stretched to size: thousands of them make up the villages
const shelf = new Map(), stock = (key, make) => { let g = shelf.get(key); if (!g) shelf.set(key, (g = make())); return g; }, nm = new THREE.Matrix3(), qv = new THREE.Vector3(), wv = new THREE.Vector3(), NONE = [0, 0, 0];
export const clearShelf = () => { shelf.clear(); forget(); };
/** Once the graphics card has a shape, our own copy of it is only weight: let it go. For shapes that never change and are never thrown away. */
export function spent(g) { const drop = function () { this.array = new this.array.constructor(0); }; for (const k in g.attributes) g.attributes[k].onUpload(drop); if (g.index) g.index.onUpload(drop); return g; }

/** Corners in 32 bytes in place of 60: place, direction (bytes), colour and kind (short numbers in the -1 to 1 form every card reads by itself: any other form makes Windows translate each paint a second time at its first use; see MOVE in paint.js), and a pivot only for what moves. */
export function pack(g, p, n, c, a, v, order, count = p.length / 3) {
  const N = order ? order.length : count, P = new Float32Array(N * 3), D = new Int8Array(N * 4), C = new Int16Array(N * 4), M = new Int16Array(N * 4), V = v ? new Float32Array(N * 3) : null;
  for (let i = 0, o = 0, k = 0; i < N; i++, o += 3, k += 4) { const q = (order ? order[i] : i) * 3, q1 = q + 1, q2 = q + 2; P[o] = p[q]; P[o + 1] = p[q1]; P[o + 2] = p[q2];
    let x = n[q] * 127; D[k] = x < 0 ? x - 0.5 : x + 0.5; x = n[q1] * 127; D[k + 1] = x < 0 ? x - 0.5 : x + 0.5; x = n[q2] * 127; D[k + 2] = x < 0 ? x - 0.5 : x + 0.5;
    C[k] = c[q] * 4096 + 0.5; C[k + 1] = c[q1] * 4096 + 0.5; C[k + 2] = c[q2] * 4096 + 0.5; M[k] = a[q] * 256 + 0.5; M[k + 1] = a[q1] * 256 + 0.5; M[k + 2] = a[q2] * 256 + 0.5; if (V) { V[o] = v[q]; V[o + 1] = v[q1]; V[o + 2] = v[q2]; } }
  g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(D, 4, true)); g.setAttribute('aCol', new THREE.BufferAttribute(C, 4, true)); g.setAttribute('aMat', new THREE.BufferAttribute(M, 4, true)); if (V) g.setAttribute('aPivot', new THREE.BufferAttribute(V, 3)); return g;
}

/** The ball around a shape, as three.js measures it, without its detours. */
function ball(g) { const p = g.attributes.position.array; let a = 1e9, b = 1e9, c = 1e9, d = -1e9, e = -1e9, f = -1e9, r = 0; for (let i = 0; i < p.length; i += 3) { const x = p[i], y = p[i + 1], z = p[i + 2]; if (x < a) a = x; if (x > d) d = x; if (y < b) b = y; if (y > e) e = y; if (z < c) c = z; if (z > f) f = z; } const x = (a + d) / 2, y = (b + e) / 2, z = (c + f) / 2; for (let i = 0; i < p.length; i += 3) { const u = p[i] - x, v = p[i + 1] - y, w = p[i + 2] - z, q = u * u + v * v + w * w; if (q > r) r = q; } g.boundingSphere = new THREE.Sphere(new THREE.Vector3(x, y, z), p.length ? Math.sqrt(r) : 0); }

/** Collects simple solids into one geometry. mat: 0 plain, 1 window, 2 fur, 3 plaster, 4 roof tiles, 5 stone, 6 cloth, 7 metal, 8 lamp, 9 wood, 10 skin/eye gloss */
export class Mesher {
  constructor() { this.p = new Triples(); this.n = new Triples(); this.c = new Triples(); this.a = new Triples(); this.v = new Triples(); this.i = []; this.j = []; this.h = []; this.big = []; this.split = false; this.stack = [new THREE.Matrix4()]; this.part = 0; this.pivot = [0, 0, 0]; }
  get m() { return this.stack[this.stack.length - 1]; }
  push(x = 0, y = 0, z = 0, ry = 0, rx = 0, rz = 0, s = 1) { const e = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')); e.scale(new THREE.Vector3(s, s, s)); e.setPosition(x, y, z); this.stack.push(this.m.clone().multiply(e)); return this; }
  pop() { this.stack.pop(); return this; }
  /** Everything added until endPart() moves together around the current origin. */
  begin(part) { this.part = part; const q = new THREE.Vector3().applyMatrix4(this.m); this.pivot = [q.x, q.y, q.z]; return this; }
  end() { this.part = 0; this.pivot = [0, 0, 0]; return this; }
  add(geo, col, mat = 0, ink = 1, fn, sx = 1, sy = 1, sz = 1) {
    const P = geo.attributes.position.array, N = geo.attributes.normal.array, n = P.length, base = this.p.length / 3, m = this.m, e = m.elements, k = nm.getNormalMatrix(m).elements, p = this.p.room(n), no = this.n.room(n), co = this.c.room(n), a = this.a.room(n), v = this.v.room(n), part = this.part, [v0, v1, v2] = this.pivot, even = sx === 1 && sy === 1 && sz === 1;
    for (let i = 0, o = this.p.length; i < n; i += 3, o += 3) {
      let x = P[i] * sx, y = P[i + 1] * sy, z = P[i + 2] * sz, nx = N[i], ny = N[i + 1], nz = N[i + 2], c = col; if (!even) { nx /= sx || 1e-9; ny /= sy || 1e-9; nz /= sz || 1e-9; const l = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1; nx /= l; ny /= l; nz /= l; }
      if (fn) { qv.set(x, y, z); wv.set(nx, ny, nz); c = fn(qv, wv) || col; x = qv.x; y = qv.y; z = qv.z; nx = wv.x; ny = wv.y; nz = wv.z; }
      const a0 = k[0] * nx + k[3] * ny + k[6] * nz, a1 = k[1] * nx + k[4] * ny + k[7] * nz, a2 = k[2] * nx + k[5] * ny + k[8] * nz, l = Math.sqrt(a0 * a0 + a1 * a1 + a2 * a2) || 1;
      const o1 = o + 1, o2 = o + 2; p[o] = e[0] * x + e[4] * y + e[8] * z + e[12]; p[o1] = e[1] * x + e[5] * y + e[9] * z + e[13]; p[o2] = e[2] * x + e[6] * y + e[10] * z + e[14]; no[o] = a0 / l; no[o1] = a1 / l; no[o2] = a2 / l; co[o] = c[0]; co[o1] = c[1]; co[o2] = c[2]; a[o] = mat; a[o1] = ink; a[o2] = part; v[o] = v0; v[o1] = v1; v[o2] = v2; } this.p.length = this.n.length = this.c.length = this.a.length = this.v.length = base * 3 + n; if (part) this.parts = true;
    let to = this.i; if (this.split) { if (!geo.boundingBox) geo.computeBoundingBox(); const b = geo.boundingBox, l = Math.hypot((b.max.x - b.min.x) * sx, (b.max.y - b.min.y) * sy, (b.max.z - b.min.z) * sz) * Math.cbrt(Math.abs(m.determinant())); to = l > 3 ? this.big : l > 1.25 ? this.i : l > 0.34 ? this.j : this.h; } // small things are only drawn close by
    if (geo.index) { const q = geo.index.array; for (let i = 0; i < q.length; i++) to.push(base + q[i]); } else for (let i = 0; i < n / 3; i++) to.push(base + i);
    return this;
  }
  /** Takes in something that was already built, with its own colours; what waits for a tint gets this one. */
  join(g, tint = [1, 1, 1]) { const A = g.attributes, m = this.m, base = this.p.length / 3, k = new THREE.Matrix3().getNormalMatrix(m), q = new THREE.Vector3(); for (let i = 0; i < A.position.count; i++) { q.fromBufferAttribute(A.position, i).applyMatrix4(m); this.p.push(q.x, q.y, q.z); q.fromBufferAttribute(A.normal, i).applyMatrix3(k).normalize(); this.n.push(q.x, q.y, q.z); const Q = 32767 / 4096, K = 32767 / 256, r = A.aCol.getX(i) * Q; if (r < 0) this.c.push(tint[0] * -r, tint[1] * -r, tint[2] * -r); else this.c.push(r, A.aCol.getY(i) * Q, A.aCol.getZ(i) * Q); this.a.push(A.aMat.getX(i) * K, A.aMat.getY(i) * K, A.aMat.getZ(i) * K); if (A.aPivot) { q.fromBufferAttribute(A.aPivot, i); this.parts = true; } else q.set(0, 0, 0); q.applyMatrix4(m); this.v.push(q.x, q.y, q.z); } for (const i of g.index.array) this.i.push(base + i); return this; }
  at(x, y, z, geo, col, mat, ink, fn, r = NONE, sx, sy, sz) { this.push(x, y, z, r[1], r[0], r[2]); this.add(geo, col, mat, ink, fn, sx, sy, sz); return this.pop(); }
  box(x, y, z, w, h, d, col, mat = 0, ink = 1, r) { return this.at(x, y, z, stock('box', () => new THREE.BoxGeometry(1, 1, 1)), col, mat, ink, null, r, w, h, d); }
  ball(x, y, z, rx, ry, rz, col, mat = 0, ink = 1, r, seg = 14, fn) { if (Mesher.low) { if (Math.max(rx, ry, rz) < 0.034) return this; seg = seg > 9 ? 7 : 5; } return this.at(x, y, z, stock('ball' + seg, () => new THREE.SphereGeometry(1, seg, Math.max(6, (seg * 0.7) | 0))), col, mat, ink, fn, r, rx, ry, rz); }
  cyl(x, y, z, r0, r1, h, col, mat = 0, ink = 1, r, seg = 10) { if (Mesher.low) seg = Math.min(seg, 6); return this.at(x, y, z, stock(`cyl${r1},${r0},${h},${seg}`, () => new THREE.CylinderGeometry(r1, r0, h, seg)), col, mat, ink, null, r); }
  tube(pts, r, col, mat = 0, ink = 1, seg = 6, closed = false, steps = pts.length * 4) { if (Mesher.low) { seg = Math.min(seg, 4); if (Mesher.low > 1 && r < 0.02) return this; if (pts.length > 14) pts = pts.filter((_, i) => i % 3 === 0 || i === pts.length - 1); steps = Math.min(steps, pts.length + 2); } return this.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)), closed), steps, r, seg, closed), col, mat, ink); }
  torus(x, y, z, R, r, col, mat = 0, ink = 1, rr, seg = 20) { if (Mesher.low) seg = Math.min(seg, 10); return this.at(x, y, z, new THREE.TorusGeometry(R, r, 7, seg), col, mat, ink, null, rr); }
  /** A flat outline in xy, pushed out along z. */
  extrude(x, y, z, pts, depth, col, mat = 0, ink = 1, r) { const s = new THREE.Shape(pts.map((p) => new THREE.Vector2(...p))); return this.at(x, y, z, new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false }), col, mat, ink, null, r); }
  rounded(x, y, z, w, h, d, r, col, mat = 0, ink = 1, rr) { const s = new THREE.Shape(), a = w / 2 - r, b = h / 2 - r; s.moveTo(-a, -b); s.lineTo(a, -b); s.lineTo(a, b); s.lineTo(-a, b); s.closePath(); const g = new THREE.ExtrudeGeometry(s, { depth: Math.max(d - 2 * r, 0.001), bevelSize: r, bevelThickness: r, bevelSegments: 3, curveSegments: 1 }); g.translate(0, 0, -(d - 2 * r) / 2); return this.at(x, y, z, g, col, mat, ink, null, rr); }
  build() {
    const g = new THREE.BufferGeometry(); let order = null;
    if (this.split) { const all = []; const mark = (a) => { for (const k of a) all.push(k); return all.length; }; g.userData.big = mark(this.big); g.userData.core = mark(this.i); g.userData.mid = mark(this.j); mark(this.h); this.i = all; /* corners in the same order, so that a shader can tell small pieces by their number */ const N = this.p.length / 3, to = new Uint32Array(N).fill(4294967295), from = new Uint32Array(N); let m = 0; for (let k = 0; k < all.length; k++) { if (k === g.userData.big) g.userData.v1 = m; if (k === g.userData.core) g.userData.v2 = m; if (k === g.userData.mid) g.userData.v3 = m; const v = all[k]; if (to[v] === 4294967295) { from[m] = v; to[v] = m++; } all[k] = to[v]; } for (const k of ['v1', 'v2', 'v3']) g.userData[k] ??= m; order = from.subarray(0, m); } else g.userData.core = this.i.length;
    pack(g, this.p.a, this.n.a, this.c.a, this.a.a, this.parts ? this.v.a : null, order, this.p.length / 3); const count = g.attributes.position.count;
    g.setIndex(count > 65535 ? new THREE.BufferAttribute(new Uint32Array(this.i), 1) : new THREE.BufferAttribute(new Uint16Array(this.i), 1)); ball(g); for (const k of ['p', 'n', 'c', 'a', 'v']) this[k].done(); return spent(g);
  }
}

/** One texture holds the places of all the animals and their things: a single upload a frame in place of one per kind. Three texels each. */
export const POOLW = 1536;
export class Pool {
  constructor() { this.n = 0; }
  take(n) { const at = this.n; this.n += n; return at; }
  open() { const h = Math.ceil((this.n * 3) / POOLW); this.a = new Float32Array(POOLW * h * 4); this.tex = new THREE.DataTexture(this.a, POOLW, h, THREE.RGBAFormat, THREE.FloatType); this.tex.needsUpdate = true; U.uPool.value = this.tex; }
}

/** Many copies of one thing. Every frame the ones in view are gathered into a near and a far buffer, and those near the van into a shadow buffer. */
/** How much of [everyone, the day people, the night people, those of the dark] is about just now: 0 to 1. */
export const HUSH = [1, 1, 0, 0];
/** Nothing may be seen to change shape: a copy that steps to a lighter or heavier shape dissolves from one into the other within this many seconds. */
const SOFT = 0.45, NONE_ = 9, CELLW = 64;
export const LOD = { snap: false };
export class Scatter {
  /** items: [x, y, z, scale, rotation, seed, r, g, b]. steps: [{ geo, to, count }] shapes of one crown that only differ in how many sprays are drawn; they blend by themselves. still: nothing moves, so whole squares of land can be skipped. */
  constructor(scene, shadowScene, items, { near, mid, far, mat, farMat, shadowMat, range = 60, midRange = 0, cut = 1e9, radius = 4, shadowGeo, pool, still, steps }) {
    if (still) { const key = (it) => Math.floor(it[0] / CELLW) + 200 + (Math.floor(it[2] / CELLW) + 200) * 1000; items = items.map((it) => [key(it), it]).sort((a, b) => a[0] - b[0]); this.cells = []; let last = -1; items.forEach(([k, it], i) => { const r = radius * it[3]; if (k !== last) { this.cells.push({ a: i, b: i, x0: 1e9, x1: -1e9, y0: 1e9, y1: -1e9, z0: 1e9, z1: -1e9 }); last = k; } const c = this.cells[this.cells.length - 1]; c.b = i + 1; c.x0 = Math.min(c.x0, it[0] - r); c.x1 = Math.max(c.x1, it[0] + r); c.z0 = Math.min(c.z0, it[2] - r); c.z1 = Math.max(c.z1, it[2] + r); c.y0 = Math.min(c.y0, it[1] - r * 0.5); c.y1 = Math.max(c.y1, it[1] + r * 1.7); }); items = items.map((q) => q[1]); }
    this.n = items.length; this.d = new Float32Array(this.n * 9); this.e = pool ? new Float32Array(this.n * 3) : null; /* what a creature is busy with: head turn, attention and paw, stride */ items.forEach((it, i) => this.d.set(it, i * 9));
    this.lv = new Uint8Array(this.n).fill(NONE_); this.pv = new Uint8Array(this.n); this.pr = new Float32Array(this.n).fill(1); this.seen = new Uint32Array(this.n); this.frame = 1; this.last = 0;
    this.range = range; this.midRange = midRange; this.cut = cut; this.radius = radius; this.lists = []; this.pool = pool; this.smooth = !!steps;
    const mk = (geo, m, where, count) => { const g = new THREE.InstancedBufferGeometry(); g.index = geo.index; g.boundingSphere = geo.boundingSphere; for (const k in geo.attributes) g.setAttribute(k, geo.attributes[k]); if (count) g.setDrawRange(0, count);
      let buf = null, base = 0; if (pool) { base = pool.take(this.n); g.setAttribute('iI', new THREE.InstancedBufferAttribute(Float32Array.from({ length: this.n }, (_, i) => base + i), 1)); } else {
        buf = new THREE.InstancedInterleavedBuffer(new Float32Array(this.n * 9), 9); buf.setUsage(THREE.DynamicDrawUsage); g.setAttribute('iA', new THREE.InterleavedBufferAttribute(buf, 4, 0)); g.setAttribute('iB', new THREE.InterleavedBufferAttribute(buf, 2, 4)); g.setAttribute('iC', new THREE.InterleavedBufferAttribute(buf, 3, 6)); }
      g.instanceCount = 0; const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.matrixAutoUpdate = false; where.add(mesh); const l = { mesh, buf, base, g, n: 0 }; this.lists.push(l); return l; };
    /* the shapes from heavy to light, each with the distance up to which it is used */
    this.ways = steps ? steps.map((q) => ({ l: mk(q.geo, mat, scene, q.count), to: q.to })) : [{ l: mk(near, mat, scene), to: far ? range : 1e9 }, ...(mid ? [{ l: mk(mid, mat, scene), to: midRange }] : []), ...(far ? [{ l: mk(far, farMat || mat, scene), to: 1e9 }] : [])];
    this.shadow = shadowMat ? mk(shadowGeo || near, shadowMat, shadowScene) : null;
  }
  update(cam, planes, focus, sr, reach = 1, back = null, slack = 0) { /* slack: this picture may still be used for the next frame, so look a little over its edges */
    sr += slack * 2; const d = this.d, E = this.e, n = this.n, cut = this.cut < 1e8 ? this.cut * reach : 1e9, C = cut * cut, IN = C * 0.72, W = this.ways, nw = W.length, { lv, pv, pr, seen, pool: pl, radius } = this, f = ++this.frame, now = U.uTime.value, step = Math.min(Math.max(now - this.last, 0), 0.1) / SOFT, snap = LOD.snap; this.last = now; let grow = 1; for (const l of this.lists) l.n = 0;
    /* k: how much of it is there, in the hundreds of the size. 1 to 15: this many sixteenths; 17 to 31: all but that many */
    const put = pl ? (l, o, k) => { const a = pl.a, q = (l.base + l.n++) * 12; for (let j = 0; j < 9; j++) a[q + j] = d[o + j]; a[q + 3] = a[q + 3] * grow + k * 100; const j = o / 3; a[q + 9] = E[j]; a[q + 10] = E[j + 1]; a[q + 11] = E[j + 2]; } : (l, o, k) => { const a = l.buf.array, q = l.n++ * 9; for (let j = 0; j < 9; j++) a[q + j] = d[o + j]; a[q + 3] = a[q + 3] * grow + k * 100; };
    const one = (i, o) => {
      const x = d[o], y = d[o + 1], z = d[o + 2], r = radius * d[o + 3], dx = x - cam.x, dz = z - cam.z, q = dx * dx + dz * dz; if (q > C) { lv[i] = NONE_; pr[i] = 1; return; } grow = 1;
      if (this.gone && this.gone[i]) { grow = HUSH[this.gone[i]]; if (grow < 0.02) return; }
      if (this.shadow && Math.abs(x - focus.x) < sr + r && Math.abs(z - focus.z) < sr + r) put(this.shadow, o, 0);
      const m = Math.sqrt(q), edge = -r - slack * (2 + m * 0.06); let on = true; for (let k = 0; k < 5; k++) { const p = planes[k]; if (p.normal.x * x + p.normal.y * (y + r * 0.6) + p.normal.z * z + p.constant < edge) { on = false; break; } }
      if (!on && back && q < 90000) { on = true; for (let k = 0; k < 5; k++) { const p = back[k]; if (p.normal.x * x + p.normal.y * (y + r * 0.6) + p.normal.z * z + p.constant < -r) { on = false; break; } } } /* what the rear-view mirror sees */
      if (!on) return;
      const e = this.smooth ? 1 : 0.8 + 0.4 * (d[o + 5] % 1); let to = nw - 1; for (let k = 0; k < nw - 1; k++) if (m < W[k].to * e * reach) { to = k; break; }
      if (snap) { lv[i] = to; pr[i] = 1; } else if (seen[i] !== f - 1) { /* just came into the picture */ if (q > IN) { if (lv[i] === NONE_ || pr[i] < 1) { pv[i] = NONE_; lv[i] = to; pr[i] = Math.max(0, pr[i] < 1 ? pr[i] : 0); } else lv[i] = to; } else { lv[i] = to; pr[i] = 1; } }
      else if (this.smooth) { lv[i] = to; } else if (lv[i] !== to && pr[i] >= 1) { pv[i] = lv[i]; lv[i] = to; pr[i] = 0; }
      seen[i] = f;
      if (pr[i] < 1) { const t = (pr[i] = Math.min(1, pr[i] + step)), k = Math.min(15, Math.max(1, Math.round(t * 16))); if (t < 1) { put(W[lv[i]].l, o, k); if (pv[i] !== NONE_) put(W[pv[i]].l, o, 16 + k); return; } }
      put(W[lv[i]].l, o, 0); };
    if (this.cells) { for (const c of this.cells) { const ex = Math.max(c.x0 - cam.x, cam.x - c.x1, 0), ez = Math.max(c.z0 - cam.z, cam.z - c.z1, 0); if (ex * ex + ez * ez > C) { if (!c.out) { c.out = 1; for (let i = c.a; i < c.b; i++) { lv[i] = NONE_; pr[i] = 1; } } continue; } c.out = 0;
      const sh = this.shadow && c.x0 - focus.x < sr && focus.x - c.x1 < sr && c.z0 - focus.z < sr && focus.z - c.z1 < sr; if (!sh && !(back && ex * ex + ez * ez < 90000)) { const edge = slack ? -slack * (2 + (Math.sqrt(ex * ex + ez * ez) + 64) * 0.06) : 0; let on = true; for (let k = 0; k < 5; k++) { const p = planes[k].normal; if (p.x * (p.x > 0 ? c.x1 : c.x0) + p.y * (p.y > 0 ? c.y1 : c.y0) + p.z * (p.z > 0 ? c.z1 : c.z0) + planes[k].constant < edge) { on = false; break; } } if (!on) continue; }
      for (let i = c.a; i < c.b; i++) one(i, i * 9); } } else for (let i = 0; i < n; i++) one(i, i * 9);
    for (const l of this.lists) { l.g.instanceCount = l.n; l.mesh.visible = l.n > 0; if (pl) { if (l.n) pl.tex.needsUpdate = true; } else if (l.n) { l.buf.clearUpdateRanges(); l.buf.addUpdateRange(0, l.n * 9); l.buf.needsUpdate = true; } }
  }
}
