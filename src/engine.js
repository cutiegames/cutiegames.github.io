import * as THREE from 'three';
import { COMMON, FRAG, FULL_VS } from './glsl.js';
THREE.ColorManagement.enabled = false;
export { THREE };
const v3 = (x = 0, y = 0, z = 0) => ({ value: new THREE.Vector3(x, y, z) });
/** One set of uniforms, shared by every material. */
export const U = {
  uTime: { value: 0 }, uGlow: { value: 0 }, uNight: { value: 0 }, uMist: { value: 0 }, uBeam: { value: new THREE.Vector4(0, 0, 0, 1) }, uVanY: { value: 0 }, uCars: { value: [new THREE.Vector4(0, 9999, 0, 1), new THREE.Vector4(0, 9999, 0, 1), new THREE.Vector4(0, 9999, 0, 1)] }, uLamp: { value: new THREE.Vector4(0, -999, 0, 0) }, uPx: { value: 0.001 }, uCam: v3(), uSun: v3(0, 1, 0), uSunCol: v3(1, 1, 1), uShade: v3(0.7, 0.7, 0.85), uAir: v3(0.7, 0.8, 0.85),
  uSkyTop: v3(), uSkyMid: v3(), uSkyLow: v3(), uGrade: v3(1, 1, 1), uHonk: { value: new THREE.Vector4(0, 0, 0, 99) }, uVan: v3(), uRain: { value: new THREE.Vector4(0, 20, 0, 0) }, uKnock: { value: new THREE.Vector4(0, 0, 99, 0) }, uPool: { value: null },
  uNoise: { value: null }, uDab: { value: null }, uCell: { value: null }, uField: { value: null }, uMask: { value: null }, uH: { value: null }, uLane: { value: null }, uHill: { value: null }, uTread: { value: null }, uCloudMap: { value: null }, uPanA: { value: null }, uPanB: { value: null }, uPanOA: { value: new THREE.Vector4() }, uPanOB: { value: new THREE.Vector4() }, uPanMix: { value: 0 }, uLeaf: { value: null }, uWav: { value: null }, uShore: { value: null }, uRip: { value: null }, uRipAt: { value: new THREE.Vector4() },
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
export const clearShelf = () => shelf.clear();
/** Once the graphics card has a shape, our own copy of it is only weight: let it go. For shapes that never change and are never thrown away. */
export function spent(g) { const drop = function () { this.array = new this.array.constructor(0); }; for (const k in g.attributes) g.attributes[k].onUpload(drop); if (g.index) g.index.onUpload(drop); return g; }

/** Collects simple solids into one geometry. mat: 0 plain, 1 window, 2 fur, 3 plaster, 4 roof tiles, 5 stone, 6 cloth, 7 metal, 8 lamp, 9 wood, 10 skin/eye gloss */
export class Mesher {
  constructor() { this.p = []; this.n = []; this.c = []; this.a = []; this.v = []; this.i = []; this.j = []; this.h = []; this.big = []; this.split = false; this.stack = [new THREE.Matrix4()]; this.part = 0; this.pivot = [0, 0, 0]; }
  get m() { return this.stack[this.stack.length - 1]; }
  push(x = 0, y = 0, z = 0, ry = 0, rx = 0, rz = 0, s = 1) { const e = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')); e.scale(new THREE.Vector3(s, s, s)); e.setPosition(x, y, z); this.stack.push(this.m.clone().multiply(e)); return this; }
  pop() { this.stack.pop(); return this; }
  /** Everything added until endPart() moves together around the current origin. */
  begin(part) { this.part = part; const q = new THREE.Vector3().applyMatrix4(this.m); this.pivot = [q.x, q.y, q.z]; return this; }
  end() { this.part = 0; this.pivot = [0, 0, 0]; return this; }
  add(geo, col, mat = 0, ink = 1, fn, sx = 1, sy = 1, sz = 1) {
    const P = geo.attributes.position.array, N = geo.attributes.normal.array, n = P.length, base = this.p.length / 3, m = this.m, e = m.elements, k = nm.getNormalMatrix(m).elements, { p, n: no, c: co, a, v } = this, part = this.part, [v0, v1, v2] = this.pivot, even = sx === 1 && sy === 1 && sz === 1;
    for (let i = 0; i < n; i += 3) {
      let x = P[i] * sx, y = P[i + 1] * sy, z = P[i + 2] * sz, nx = N[i], ny = N[i + 1], nz = N[i + 2], c = col; if (!even) { nx /= sx || 1e-9; ny /= sy || 1e-9; nz /= sz || 1e-9; const l = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1; nx /= l; ny /= l; nz /= l; }
      if (fn) { qv.set(x, y, z); wv.set(nx, ny, nz); c = fn(qv, wv) || col; x = qv.x; y = qv.y; z = qv.z; nx = wv.x; ny = wv.y; nz = wv.z; }
      const a0 = k[0] * nx + k[3] * ny + k[6] * nz, a1 = k[1] * nx + k[4] * ny + k[7] * nz, a2 = k[2] * nx + k[5] * ny + k[8] * nz, l = Math.sqrt(a0 * a0 + a1 * a1 + a2 * a2) || 1;
      p.push(e[0] * x + e[4] * y + e[8] * z + e[12], e[1] * x + e[5] * y + e[9] * z + e[13], e[2] * x + e[6] * y + e[10] * z + e[14]); no.push(a0 / l, a1 / l, a2 / l); co.push(c[0], c[1], c[2]); a.push(mat, ink, part); v.push(v0, v1, v2); }
    let to = this.i; if (this.split) { if (!geo.boundingBox) geo.computeBoundingBox(); const b = geo.boundingBox, l = Math.hypot((b.max.x - b.min.x) * sx, (b.max.y - b.min.y) * sy, (b.max.z - b.min.z) * sz) * Math.cbrt(Math.abs(m.determinant())); to = l > 3 ? this.big : l > 1.25 ? this.i : l > 0.34 ? this.j : this.h; } // small things are only drawn close by
    if (geo.index) { const q = geo.index.array; for (let i = 0; i < q.length; i++) to.push(base + q[i]); } else for (let i = 0; i < n / 3; i++) to.push(base + i);
    return this;
  }
  /** Takes in something that was already built, with its own colours; what waits for a tint gets this one. */
  join(g, tint = [1, 1, 1]) { const A = g.attributes, m = this.m, base = this.p.length / 3, k = new THREE.Matrix3().getNormalMatrix(m), q = new THREE.Vector3(); for (let i = 0; i < A.position.count; i++) { q.fromBufferAttribute(A.position, i).applyMatrix4(m); this.p.push(q.x, q.y, q.z); q.fromBufferAttribute(A.normal, i).applyMatrix3(k).normalize(); this.n.push(q.x, q.y, q.z); const r = A.aCol.getX(i); if (r < 0) this.c.push(tint[0] * -r, tint[1] * -r, tint[2] * -r); else this.c.push(r, A.aCol.getY(i), A.aCol.getZ(i)); this.a.push(A.aMat.getX(i), A.aMat.getY(i), A.aMat.getZ(i)); q.fromBufferAttribute(A.aPivot, i).applyMatrix4(m); this.v.push(q.x, q.y, q.z); } for (const i of g.index.array) this.i.push(base + i); return this; }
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
    const g = new THREE.BufferGeometry(), f = (a, k) => new THREE.BufferAttribute(new Float32Array(a), k);
    g.setAttribute('position', f(this.p, 3)); g.setAttribute('normal', f(this.n, 3)); g.setAttribute('aCol', f(this.c, 3)); g.setAttribute('aMat', f(this.a, 3)); g.setAttribute('aPivot', f(this.v, 3));
    if (this.split) { const all = []; const mark = (a) => { for (const k of a) all.push(k); return all.length; }; g.userData.big = mark(this.big); g.userData.core = mark(this.i); g.userData.mid = mark(this.j); mark(this.h); this.i = all; } else g.userData.core = this.i.length;
    g.setIndex(this.p.length / 3 > 65535 ? new THREE.BufferAttribute(new Uint32Array(this.i), 1) : new THREE.BufferAttribute(new Uint16Array(this.i), 1)); g.computeBoundingSphere(); return spent(g);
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
export class Scatter {
  /** items: [x, y, z, scale, rotation, seed, r, g, b] */
  constructor(scene, shadowScene, items, { near, mid, far, mat, farMat, shadowMat, range = 60, midRange = 0, cut = 1e9, radius = 4, shadowGeo, pool }) {
    this.n = items.length; this.d = new Float32Array(this.n * 9); this.e = pool ? new Float32Array(this.n * 3) : null; /* what a creature is busy with: head turn, attention and paw, stride */ items.forEach((it, i) => this.d.set(it, i * 9));
    this.range = range; this.midRange = midRange; this.cut = cut; this.radius = radius; this.lists = []; this.pool = pool;
    const mk = (geo, m, where) => { const g = new THREE.InstancedBufferGeometry(); g.index = geo.index; g.boundingSphere = geo.boundingSphere; for (const k in geo.attributes) g.setAttribute(k, geo.attributes[k]);
      let buf = null, base = 0; if (pool) { base = pool.take(this.n); g.setAttribute('iI', new THREE.InstancedBufferAttribute(Float32Array.from({ length: this.n }, (_, i) => base + i), 1)); } else {
        buf = new THREE.InstancedInterleavedBuffer(new Float32Array(this.n * 9), 9); buf.setUsage(THREE.DynamicDrawUsage); g.setAttribute('iA', new THREE.InterleavedBufferAttribute(buf, 4, 0)); g.setAttribute('iB', new THREE.InterleavedBufferAttribute(buf, 2, 4)); g.setAttribute('iC', new THREE.InterleavedBufferAttribute(buf, 3, 6)); }
      g.instanceCount = 0; const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; where.add(mesh); const l = { mesh, buf, base, g, n: 0 }; this.lists.push(l); return l; };
    this.near = mk(near, mat, scene); this.mid = mid ? mk(mid, mat, scene) : null; this.far = far ? mk(far, farMat || mat, scene) : null; this.shadow = shadowMat ? mk(shadowGeo || near, shadowMat, shadowScene) : null;
  }
  update(cam, planes, focus, sr, reach = 1, back = null) {
    const d = this.d, E = this.e, R = this.range * this.range * reach * reach, B = this.midRange * this.midRange * reach * reach, C = this.cut * this.cut * (this.cut < 1e8 ? reach * reach : 1); let grow = 1; for (const l of this.lists) l.n = 0;
    const pl = this.pool, put = pl ? (l, o) => { const a = pl.a, q = (l.base + l.n++) * 12; for (let k = 0; k < 9; k++) a[q + k] = d[o + k]; a[q + 3] *= grow; const j = o / 3; a[q + 9] = E[j]; a[q + 10] = E[j + 1]; a[q + 11] = E[j + 2]; } : (l, o) => { const a = l.buf.array, q = l.n++ * 9; for (let k = 0; k < 9; k++) a[q + k] = d[o + k]; a[q + 3] *= grow; };
    for (let i = 0, o = 0; i < this.n; i++, o += 9) {
      const x = d[o], y = d[o + 1], z = d[o + 2], r = this.radius * d[o + 3], dx = x - cam.x, dz = z - cam.z, q = dx * dx + dz * dz; if (q > C) continue; grow = q > C * 0.64 ? 1 - ((Math.sqrt(q / C) - 0.8) / 0.2) ** 2 : 1; // far things grow in slowly instead of appearing
      if (this.gone && this.gone[i]) { grow *= HUSH[this.gone[i]]; if (grow < 0.02) continue; }
      if (this.shadow && Math.abs(x - focus.x) < sr + r && Math.abs(z - focus.z) < sr + r) put(this.shadow, o);
      let on = true; for (let k = 0; k < 5; k++) { const p = planes[k]; if (p.normal.x * x + p.normal.y * (y + r * 0.6) + p.normal.z * z + p.constant < -r) { on = false; break; } }
      if (!on && back && q < 90000) { on = true; for (let k = 0; k < 5; k++) { const p = back[k]; if (p.normal.x * x + p.normal.y * (y + r * 0.6) + p.normal.z * z + p.constant < -r) { on = false; break; } } } /* what the rear-view mirror sees */
      if (on) { const e = 0.75 + 0.5 * (d[o + 5] % 1); put(q < R * e || !this.far ? this.near : this.mid && q < B * e ? this.mid : this.far, o); }
    }
    for (const l of this.lists) { l.g.instanceCount = l.n; l.mesh.visible = l.n > 0; if (pl) { if (l.n) pl.tex.needsUpdate = true; } else if (l.n) { l.buf.clearUpdateRanges(); l.buf.addUpdateRange(0, l.n * 9); l.buf.needsUpdate = true; } }
  }
}
