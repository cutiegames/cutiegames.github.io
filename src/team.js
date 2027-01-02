// Out of the van: the raccoon walks, runs, jumps and swims, and the other four come along as a team. Whoever is left behind finds the way back.
import { THREE, Mesher, U } from './engine.js';
import { STAND, Mood } from './friends.js';
import { TAU, clamp, lerp, damp, smooth, wrapPi } from './util.js';
const { sin, cos, hypot, abs, min, max, atan2, sign } = Math, R = Math.random, G = 17, HIP = 0.345;
export const NAMES = ['raccoon', 'cat', 'dog', 'rabbit', 'duck'];
const SIZE = [0.98, 0.94, 0.98, 0.90, 0.90], SLOT = [null, [1.45, 0.35], [-1.5, 0.45], [2.35, 1.35], [-2.4, 1.45]];
/** What walks about: a small upright body with feet on the ground. */
export class Body {
  constructor(world, r = 0.32) { Object.assign(this, { w: world, r, x: 0, y: 0, z: 0, yaw: 0, v: 0, vx: 0, vz: 0, vy: 0, ground: true, swim: false, wet: 0, off: 0, landed: 0, phase: 0, still: 0 }); }
  /** The ground under a place: the land, or the boards of a jetty when the feet are high enough to be on them. */
  floor(x, z, y) { let h = this.w.heightAt(x, z); for (const d of this.w.decks || []) { const ex = x - d.x, ez = z - d.z, a = cos(d.rot), b = sin(d.rot); if (abs(ex * a - ez * b) < d.hw && abs(ex * b + ez * a) < d.hd && d.y > h && y > d.y - (this.swim ? 2.2 : this.climb || 0.75)) h = d.y; } return h; }
  water(x, z, h) { const L = this.w.lake; return h < 1 || hypot(x - L.x, z - L.z) < 66 ? this.w.sea.level(x, z) : -99; }
  put(x, z, yaw = this.yaw, y = 1e3) { this.x = x; this.z = z; this.yaw = yaw; this.y = this.floor(x, z, y); this.vx = this.vz = this.vy = this.v = 0; this.ground = true; this.swim = false; return this; }
  hits(x, z, y, fn) { const w = this.w, r = this.r, one = (o) => { if (o.top !== undefined && y > o.top - 0.12) return; let dx, dz, d; if (o.r !== undefined) { dx = x - o.x; dz = z - o.z; const l = hypot(dx, dz) || 1; d = l - o.r; dx /= l; dz /= l; } else { const a = cos(o.rot), b = sin(o.rot), ex = x - o.x, ez = z - o.z, lx = ex * a - ez * b, lz = ex * b + ez * a, qx = lx - clamp(lx, -o.hw, o.hw), qz = lz - clamp(lz, -o.hd, o.hd), l = hypot(qx, qz); let mx = 0, mz = 0; if (l > 1e-4) { mx = qx / l; mz = qz / l; d = l; } else { const ax = o.hw - abs(lx), az = o.hd - abs(lz); if (ax < az) { mx = sign(lx) || 1; d = -ax; } else { mz = sign(lz) || 1; d = -az; } } dx = mx * a + mz * b; dz = -mx * b + mz * a; } if (d < r) fn(dx, dz, r - d, o); }; for (const o of w.solidsNear(x, z)) one(o); for (const o of w.dynamic || []) if (abs(o.x - x) + abs(o.z - z) < 6) one(o); for (const o of w.parked || []) one(o); }
  /** wx, wz: where it wants to go, in metres a second. jump: how fast it leaves the ground. */
  step(dt, wx, wz, { jump = 0, free = false, quick = 1 } = {}) {
    const g0 = this.floor(this.x, this.z, this.y + 0.3), lv = this.water(this.x, this.z, g0); this.wet = max(0, lv - g0); const deep = lv - g0 > 0.80; this.swim = deep && this.y < lv - 0.35 + (this.swim ? 0.25 : 0);
    const slow = this.swim ? 0.50 : this.wet > 0.12 ? lerp(1, 0.55, smooth(0.1, 0.8, this.wet)) : 1, k = 1 - Math.exp(-(this.ground || this.swim ? 11 * quick : 2.6) * dt); this.vx += (wx * slow - this.vx) * k; this.vz += (wz * slow - this.vz) * k;
    if (this.swim && g0 > -3 && this.w.sea.push) { this.vx += this.w.sea.sx * this.w.sea.push * 1.1 * dt; this.vz += this.w.sea.sz * this.w.sea.push * 1.1 * dt; }
    let nx = this.x + this.vx * dt, nz = this.z + this.vz * dt; const d = hypot(nx - this.x, nz - this.z);
    if (!free) { for (let n = 0; n < 2; n++) this.hits(nx, nz, this.y, (dx, dz, p, o) => { nx += dx * p; nz += dz * p; const into = this.vx * dx + this.vz * dz; if (into < 0) { this.vx -= dx * into; this.vz -= dz * into; this.bumped = o; } });
      if (d > 1e-5 && !this.swim) { /* too steep to walk up: go along it */ const up = (x, z) => this.floor(x, z, this.y + 0.3) - this.y, bad = (x, z) => { const u = up(x, z), l = hypot(x - this.x, z - this.z); if (u < 0.05) return false; const e = 0.4 / max(l, 1e-4), far = this.w.heightAt(this.x + (x - this.x) * e, this.z + (z - this.z) * e) - this.y; return u > 0.42 || far / 0.4 > 1.55; }; if (bad(nx, nz)) { if (!bad(nx, this.z)) nz = this.z; else if (!bad(this.x, nz)) nx = this.x; else { nx = this.x; nz = this.z; } this.steep = true; } else this.steep = false; } }
    this.v = hypot(nx - this.x, nz - this.z) / max(dt, 1e-4); this.x = nx; this.z = nz; const g = this.floor(nx, nz, this.y + 0.3), was = this.ground; this.off = this.ground ? 0 : this.off + dt;
    if (this.swim) { const l = this.water(nx, nz, g) - 0.62; if (jump && this.y > l - 0.15) { this.vy = jump * 0.55; } this.vy += ((l - this.y) * 26 - this.vy * 7) * dt; this.y = max(this.y + this.vy * dt, g); this.ground = false; this.off = 0; this.vy = clamp(this.vy, -9, 9); }
    else { if (jump && this.off < 0.13) { this.vy = jump; this.ground = false; this.off = 1; this.leapt = 1; } else if (this.ground && g > this.y - 0.38) { this.y = g; this.vy = 0; } else { this.ground = false; this.vy -= G * dt; this.y += this.vy * dt; if (this.y <= g) { if (!was && this.vy < -2) this.landed = -this.vy; this.y = g; this.vy = 0; this.ground = true; } } }
    return this.v;
  }
  face(a, dt, k = 10) { this.yaw = wrapPi(this.yaw + wrapPi(a - this.yaw) * (1 - Math.exp(-k * dt))); }
}
const arc = (a, b, t, h) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t) + h * 4 * t * (1 - t), lerp(a[2], b[2], t)];
export class Team {
  constructor(o) {
    Object.assign(this, o); const { world, van, scene } = o; this.mode = 'van'; this.ready = 0; this.trail = []; this.tn = 0; this.head = 0; this.cy = 0; this.cp = 0.26; this.idle = 9; this.ride = null; this.honk = 99; this.offers = []; this.offer = null; this.q = new THREE.Vector3(); this.skill = { run: 0, jump: 0, ride: 0, sail: 0, fly: 0 };
    this.m = STAND.map((make, i) => { const g = new THREE.Group(); g.visible = false; scene.add(g); return { i, make, g, forms: [], b: new Body(world), state: 'van', mood: null, act: null, actT: 2 + i, pose: { hip: [0, 0], knee: [0, 0], arm: [0, 0], out: [0.1, 0.1], splay: 0, wag: 0, y: 0, pitch: 0, roll: 0 }, seed: i * 1.37, k: 0, stuck: 0, look: 0 }; }); this.lead = this.m[0];
  }
  /** The walking bodies are made while the van drives its first metres, one shape at a time. */
  prepare(all) { do { if (this.ready >= 15) return true; const m = this.m[(this.ready / 3) | 0], k = [1, 2, 0][this.ready % 3]; Mesher.low = k; m.forms[k] = m.make(); Mesher.low = false; if (++this.ready % 3 === 0) { const mesh = (m.mesh = this.van.add([m.forms[1], m.forms[1], m.forms[2]], m.g, undefined, 1)); mesh.forms = m.forms; mesh.own = true; mesh.geometry = m.forms[1]; mesh.pose.x = 0.13 + m.i * 0.17; m.u = mesh.material.uniforms.uFace.value; m.mood = new Mood(m.i, m.u); m.g.scale.setScalar(SIZE[m.i]); } } while (all); return this.ready >= 15; }
  get out() { return this.mode !== 'van'; }
  /** Where the leader is, whatever it rides. */
  get me0() { return this.ride ? this.ride.me : this.mode === 'van' ? this.drive : this.lead.b; }
  get me() { const r = this.ride; if (r) return r.me; const b = this.lead.b; return Object.assign((this._me ||= { side: 0, rate: 0, auto: false, box: { hw: 0.30, hl: 0.30, lo: 0.1, hi: 1.5, m: 55 }, walks: true }), { x: b.x, y: b.y, z: b.z, yaw: b.yaw, v: b.v, vy: b.vy, wet: b.swim ? b.wet : b.wet, honk: this.honk, air: !b.ground && !b.swim, surface: b.wet > 0.1 ? 'water' : b.w.heightAt(b.x, b.z) < 2.8 ? 'sand' : 'grass', pitch: 0, roll: 0 }); }
  vanAt(x, z, y = 0) { const d = this.drive, s = sin(d.yaw), c = cos(d.yaw); return [d.x + c * x + s * z, d.y + y, d.z - s * x + c * z]; }
  free(x, z) { const b = this.m[0].b; let ok = true; b.hits(x, z, 0, () => { ok = false; }); return ok; }
  /** A place for the feet beside the van, where no wall is. */
  beside(i, n = 1) { const at = [[1.75, 0.7], [-1.75, 0.6], [1.85, -0.9], [-1.85, -0.8], [0.2, -3.0]][i]; for (const k of [1, -1]) for (const e of [1, 1.3, 1.7]) { const [x, , z] = this.vanAt(at[0] * k * e, at[1] * (e > 1.5 ? 1.5 : 1)); if (this.free(x, z)) return [x, z]; } const [x, , z] = this.vanAt(at[0], at[1]); return [x, z]; }
  /** Everyone hops out. */
  leave() {
    this.prepare(true); const d = this.drive; d.auto = false; this.mode = 'foot'; this.parked(true); this.trail.length = 0; for (const m of this.m) { if (m.state !== 'van') continue; const from = this.seat(m.i), [x, z] = this.beside(m.i); m.b.put(x, z, atan2(x - d.x, z - d.z)); this.hop(m, from, null, 0.50 + m.i * 0.07, m.i * 0.16, 'foot'); } this.cy = d.yaw; this.cp = 0.26; this.head = d.yaw; this.idle = 9; this.sound.hopOut?.();
  }
  parked(on) { const d = this.drive; this.vanBox = on ? [{ x: d.x, z: d.z, rot: d.yaw, hw: 0.98, hd: 2.05, yaw: d.yaw, van: 1, tall: d.y + 2.6 }] : []; this.world.parked = this.vanBox; }
  seat(i) { const g = this.van.friends[i].g; g.updateWorldMatrix(true, false); const p = this.q.setFromMatrixPosition(g.matrixWorld); return [p.x, p.y, p.z]; }
  hop(m, from, to, dur, wait, then) { m.hop = { from, to, t: -wait, dur, then, h: to ? 1.0 : 0.55 }; m.state = 'hop'; }
  enter() { const near = this.lead; this.mode = 'van'; this.ride = null; this.hop(near, [near.b.x, near.b.y + HIP, near.b.z], () => this.seat(0), 0.42, 0, 'van'); this.trail.length = 0; }
  /** What could be done right here, and the words for it. */
  choose(key) { let best = null, bd = 1e9; for (const f of this.offers) { const o = f(this); if (o && o.d < bd) { bd = o.d; best = o; } } this.offer = best; return best; }
  vanOffer() { if (this.mode !== 'foot') return null; const b = this.lead.b, d = this.drive, s = sin(d.yaw), c = cos(d.yaw), ex = b.x - d.x, ez = b.z - d.z, k = hypot(max(abs(ex * c - ez * s) - 1, 0), max(abs(ex * s + ez * c) - 2, 0)); return k < 2.2 && abs(b.y - d.y) < 2.5 ? { d: k + 0.6, text: 'Get into the van', go: () => this.enter() } : null; }
  whistle() { this.honk = 0; for (const m of this.m) { if (m.state === 'foot' && m.i && m.b.ground) { m.leap = 4.2; m.act = null; } m.calm = 0; } }
  /** Left stick or keys, seen from the camera. */
  control(dt, i) {
    const b = this.lead.b, m = this.lead; if (m.state !== 'foot') return; const l = min(hypot(i.mx || 0, i.my || 0), 1), sk = this.skill, walk = 3.3, run = 6.4 + sk.run * 0.95, a = l > 0.05 ? this.cy + atan2(-(i.mx || 0), i.my || 0) : 0, go = l > 0.05 ? (i.run ? lerp(walk, run, smooth(0.3, 0.9, l)) : walk * l) : 0;
    this.press = i.jump ? 0.14 : (this.press || 0) - dt; const J = Math.sqrt(2 * G * (1.05 + sk.jump * 0.42)); let j = 0; if (this.press > 0 && (b.ground || b.off < 0.13 || b.swim)) { j = J; this.press = 0; this.sound.hop?.(0.5); this.jumped = (this.jumped || 0) + 1; } b.step(dt, sin(a) * go, cos(a) * go, { jump: j }); if (!b.ground && b.vy > 3 && !i.jumpHeld && b.leapt) b.vy -= 22 * dt; /* a short press is a small jump */ if (b.ground) b.leapt = 0;
    if (go > 0.1) b.face(a, dt, b.ground ? 12 : 5); m.run = i.run && l > 0.3; b.still = b.v < 0.3 ? b.still + dt : 0;
  }
  /** Over the roads to the others: the next point to head for. */
  wayTo(m, b, dt, gap) { const L = this.me0;
    m.replan = (m.replan || 0) - dt; if (!m.way || m.replan < 0) { m.replan = 7 + R() * 4; const n = this.world.nearestRoad(L.x, L.z), w = gap > 60 ? this.nav.plan(b.x, b.z, b.yaw, { road: n.road, i: n.i }, 0) : null; m.way = w || { p: [[L.x, L.z]], k: 0, straight: 1 }; m.wk = 0; if (w) { let bd = 1e9; for (let q = 0; q < min(w.p.length, 60); q++) { const d = hypot(w.p[q][0] - b.x, w.p[q][1] - b.z); if (d < bd) { bd = d; m.wk = q; } } } }
      const P = m.way.p; while (m.wk < P.length - 1 && hypot(P[m.wk][0] - b.x, P[m.wk][1] - b.z) < 2.2) m.wk++; return m.wk >= P.length - 1 ? [L.x, L.z] : P[m.wk]; }
  /** Follow somebody: along the trail of footsteps, or straight when nothing is in between. */
  follow(m, dt, t, seen) {
    const L = this.me0, b = m.b, [sx, sb] = SLOT[m.i], h = this.head, still = this.mode === 'foot' && this.lead.b.still > 0.5, gap = hypot(L.x - b.x, L.z - b.z); let gx, gz, top = 7.4 + this.skill.run * 1.0, free = false; m.gap = gap; b.climb = this.mode === 'foot' && L.y > this.world.heightAt(L.x, L.z) + 0.5 || this.ride?.seats || m.want ? 2.4 : 0;
    if (gap < 13) m.late = 0; if (m.want) { const s = m.want, l = hypot(s.x - b.x, s.z - b.z); if (s.rider || l > 40) { s.owner = null; m.want = null; } else if (l < (s.reach || 1.25)) { m.want = null; this.getOn(m, s); return; } } const van = this.mode === 'van' && !this.ride, near = gap < (van ? 15 : 11);
    if (m.want) { gx = m.want.x; gz = m.want.z; top = 5.5; }
    else if (van && gap < 15 && abs(this.drive.v) < 4) { /* back into the van: each to its own side */ const s = m.i === 4 ? 0 : m.i & 1 ? -1.35 : 1.35, [x, , z] = this.vanAt(s, m.i === 4 ? -2.4 : m.i > 1 ? -0.6 : 0.6); gx = x; gz = z; if (hypot(x - b.x, z - b.z) < 1.1 || gap < 2.2) { this.hop(m, [b.x, b.y + HIP, b.z], () => this.seat(m.i), 0.40, 0, 'van'); return; } m.way = null; }
    else if (near && !van && !this.ride) { const thin = L.y > this.world.heightAt(L.x, L.z) + 0.5 || L.wet < -50, kx = thin ? sx * 0.12 : sx, kb = thin ? 0.5 + m.i * 0.95 : sb; gx = L.x - sin(h) * kb + cos(h) * kx; gz = L.z - cos(h) * kb - sin(h) * kx; m.way = null; }
    else if (!this.ride && this.mode === 'foot' && gap < 70 && this.trail.length > 3) { /* the trail: from the nearest footstep onwards */ const T = this.trail; if (m.k < this.tn - T.length || m.lostK !== this.lostK) { let bd = 1e9; T.forEach((p, q) => { const d = hypot(p[0] - b.x, p[1] - b.z); if (d < bd) { bd = d; m.k = this.tn - T.length + q; } }); m.lostK = this.lostK; } let p = T[m.k - this.tn + T.length]; while (p && hypot(p[0] - b.x, p[1] - b.z) < 1.3) p = T[++m.k - this.tn + T.length]; if (p) [gx, gz] = p; else { gx = L.x; gz = L.z; } top *= 1.25; m.late = (m.late || 0) + dt; if (m.late > 5) free = true; if (m.late > 9 && !seen) top = 15; }
    else { /* far behind: over the roads, like anyone else */
      [gx, gz] = this.wayTo(m, b, dt, gap); top = 6.6 + this.skill.run * 0.6; if (!seen) { top = gap > 250 ? 15 : 10; free = true; } }
    const dx = gx - b.x, dz = gz - b.z, l = hypot(dx, dz), stop = near && still ? 0.9 : 0.35; let want = l < stop || this.ride && !m.want && gap < 3.2 + m.i * 0.4 ? 0 : m.want ? top : near || van && gap < 15 ? min((l - stop * 0.5) * 2.4 + (near ? L.v * 0.85 : 0), top) : top; if (m.sit || m.act === 'sit') want = l > 2.2 ? want : 0;
    let ux = l > 0.01 ? dx / l : 0, uz = l > 0.01 ? dz / l : 0; if (want > 0.1) { /* not into the water, unless the others are in it */ const q = b.floor(b.x + ux * 1.6, b.z + uz * 1.6, b.y + 0.3), wl = L.wet > 0.8 && !this.ride; if (q < -0.45 && b.y > q + 0.1 && !wl && !free && !this.ride?.calls && hypot(b.x - this.world.lake.x, b.z - this.world.lake.z) > 66) { want = 0; m.shore = true; } else m.shore = false; }
    for (const o of this.m) if (o !== m && (o.state === 'foot' || o.state === 'hop')) { const ex = b.x - o.b.x, ez = b.z - o.b.z, d = hypot(ex, ez); if (d < 0.85 && d > 0.01) { b.vx += ex / d * (0.85 - d) * 16 * dt; b.vz += ez / d * (0.85 - d) * 16 * dt; } }
    let j = 0; if (want > 1.2 && b.v < want * 0.25) { m.stuck += dt; if (m.stuck > 0.5 && b.ground && R() < dt * 4) j = 6.5; if (m.stuck > 2.4) { const a = this.turnBy ||= {}; a[m.i] = (a[m.i] || 1) * -1; m.round = 0.8; } } else m.stuck = max(0, m.stuck - dt * 2); if (m.round > 0) { m.round -= dt; const a = (this.turnBy[m.i] || 1) * 1.3, c = cos(a), s = sin(a); [ux, uz] = [ux * c + uz * s, uz * c - ux * s]; } if (m.stuck > 7) free = true;
    if (m.leap) { j = m.leap; m.leap = 0; } else if (near && this.lead.b.leapt && !this.ride && this.mode === 'foot' && b.ground && gap < 6 && R() < dt * 2.2 && want > 1) j = 5; /* they jump because you do */
    b.step(dt, ux * want, uz * want, { jump: j, free }); if (want > 0.3) b.face(atan2(ux, uz), dt, 9); else if (b.still > 0.4 && m.act !== 'sit') { const a = atan2(L.x - b.x, L.z - b.z); if (abs(wrapPi(a - b.yaw)) > 0.9) m.turning = 1; if (m.turning) { b.face(a, dt, 3.5); if (abs(wrapPi(a - b.yaw)) < 0.25) m.turning = 0; } } b.still = b.v < 0.25 ? b.still + dt : 0; if (b.still < 0.2 && m.act) m.act = null;
    /* little habits while waiting */ if (b.still > 1.5 && (m.actT -= dt) < 0) { m.actT = 2.5 + R() * 5; const q = R(); m.act = q < 0.25 && b.still > 6 && !b.swim ? 'sit' : q < 0.42 ? 'wave' : q < 0.55 ? 'stretch' : null; if (q > 0.86 && m.i !== 1) m.leap = 3.2; }
  }
  update(dt, t, i, cam) {
    this.honk += dt; if (!this.out && !this.m.some((m) => m.state !== 'van')) return; const C = cam.position, e = cam.matrixWorld.elements;
    if (this.braking > 0) { this.braking -= dt; i = { ...i, gas: 0, brake: this.ride?.v > 0 ? 1 : 0 }; if (!this.ride) this.braking = 0; else if (abs(this.ride.v) < 2.5) this.onAlight(); }
    if (this.ride) { if (this.lead.state === 'seat') this.ride.update(min(dt, 0.05), i); } { if (this.mode === 'foot') this.control(dt, i); const b = this.mode === 'foot' ? this.lead.b : this.me0, T = this.trail, l = T[T.length - 1]; if (this.mode !== 'van' && (!l || hypot(l[0] - b.x, l[1] - b.z) > (this.ride ? 1.2 : 0.7))) { if (l) { const a = atan2(b.x - l[0], b.z - l[1]); this.head = wrapPi(this.head + wrapPi(a - this.head) * 0.35); } T.push([b.x, b.z]); this.tn++; if (T.length > 260) T.shift(); } }
    for (const m of this.m) { const b = m.b; m.cd = hypot(b.x - C.x, b.y - C.y, b.z - C.z); m.seen = m.cd < 130 && (b.x - C.x) * -e[8] + (b.z - C.z) * -e[10] > -6;
      if (m.state === 'hop') { const h = m.hop; h.t += dt; if (h.t >= h.dur) { m.state = h.then; m.hop = null; if (m.state === 'foot') m.on = null; if (m.state === 'van') this.van.friends[m.i].v -= 2.2; else { b.landed = 3; b.ground = true; } } }
      else if (m.state === 'foot' && m.i) this.follow(m, min(dt, 0.05), t, m.seen); }
    this.show(dt, t);
  }
  /** Numbers for the shader: how every joint stands. */
  show(dt, t) {
    const k = (x) => 1 - Math.exp(-x * dt), L = this.lead.b; for (const m of this.m) {
      const on = m.state === 'foot' || m.state === 'hop' || m.state === 'seat'; m.g.visible = on; U.uFeet.value[m.i].set(m.b.x, m.b.z, on && m.state === 'foot' ? clamp(1 - (m.b.y - m.b.w.heightAt(m.b.x, m.b.z)) * 1.2, 0, 1) : 0); if (!on || !m.mesh) continue; const b = m.b, P = m.pose, s = SIZE[m.i]; let hl = 0, hr = 0, kl = 0, kr = 0, al = 0, ar = 0, ol = 0.14, or = 0.14, sp = 0.02, y = HIP * s, pitch = 0, roll = 0, rate = 14, x = b.x, by = b.y, z = b.z, yaw = b.yaw; const v = b.v, low = m.cd > 11; m.mesh.geometry = m.forms[low ? 1 : 0];
      if (m.state === 'hop') { const h = m.hop, u = clamp(h.t / h.dur, 0, 1), e = u * u * (3 - 2 * u), to = h.to ? h.to() : [b.x, b.y + HIP * s, b.z], p = arc(h.from, to, e, h.h); x = p[0]; by = p[1] - HIP * s; z = p[2]; hl = -0.9 * sin(u * 3.1) - 0.3; hr = -0.5 * sin(u * 3.1) - 0.3; kl = 1.0; kr = 0.8; al = ar = -2.2 * sin(u * 3.1); ol = or = 0.7; if (h.yaw) yaw = h.yaw(); if (h.t < 0) { hl = hr = -1.3; kl = kr = 0.9; } rate = 30; }
      else if (m.state === 'seat') { const q = m.on.pose(m, dt, t); ({ x, y: by, z, yaw, pitch, roll } = q); if (q.set) { P.pitch = pitch; P.roll = roll; P.y = 0; } y = 0; hl = q.hip[0]; hr = q.hip[1]; kl = q.knee[0]; kr = q.knee[1]; al = q.arm[0]; ar = q.arm[1]; ol = q.out[0]; or = q.out[1]; sp = q.splay; rate = 18; b.x = x; b.y = by; b.z = z; b.yaw = yaw; }
      else if (b.swim) { const w = b.phase += dt * (2.5 + v * 2.6); if (m.i === 4) { y = HIP * s + 0.16; hl = 0.5 * sin(w * 1.6); hr = -hl; } else { pitch = 0.62 + 0.25 * smooth(0.5, 2, v); y = HIP * s - 0.02; hl = 0.45 * sin(w * 1.5); hr = -hl; kl = kr = 0.3; al = -1.9 + 1.0 * sin(w); ar = -1.9 - 1.0 * sin(w); ol = or = 0.35; } y += 0.03 * sin(t * 2 + m.seed); }
      else if (!b.ground) { const u = clamp(b.vy / 6, -1, 1); hl = -0.75 - 0.35 * u; hr = 0.25 + 0.45 * u; kl = 1.0; kr = 0.55 + 0.3 * u; al = ar = -1.5 - 0.9 * u; ol = or = 0.75 - 0.3 * u; pitch = 0.10 * u; if (m.i === 4) { ol = or = 1.3 + 0.9 * sin(t * 26); al = ar = -0.2; } }
      else if (v > 0.25) { const A = min(0.36 + v * 0.125, 1.22), w = min(v / (HIP * s * A), 19); b.phase += w * dt; const f = b.phase, run = smooth(3.8, 6, v), S = sin(f), C = cos(f); hl = -A * S - 0.10 * run; hr = A * S - 0.10 * run; kl = (0.75 + 0.75 * run) * max(0, sin(f + 1.9)) * min(A * 1.5, 1) + 0.08; kr = (0.75 + 0.75 * run) * max(0, -sin(f + 1.9)) * min(A * 1.5, 1) + 0.08; al = A * 0.85 * S - 0.55 * run; ar = -A * 0.85 * S - 0.55 * run; ol = or = 0.12 + 0.20 * run; y -= HIP * s * (1 - cos(A * S)) * (1 - 0.75 * run) * 0.9; y += run * 0.075 * abs(C); pitch = 0.05 + 0.17 * run; roll = 0.055 * S * (1 - run * 0.4); rate = 40; if (m.i === 4) roll *= 2.6; if (m.i === 3) y += 0.05 * abs(C) * smooth(1, 4, v); }
      else if (m.act === 'sit' || (m.mood.doze > 0.55 && m.i)) { hl = hr = -1.52; kl = kr = 0.12; y = 0.085 * s; al = ar = 0.25; ol = or = 0.35; sp = 0.16; pitch = -0.10; rate = 7; }
      else { const br = sin(t * 2.1 + m.seed * 9); al = 0.03 * br; ar = -0.03 * br; roll = 0.018 * sin(t * 0.7 + m.seed * 5); if (m.act === 'wave') { ar = -2.75 + 0.10 * br; or = 0.55 + 0.45 * sin(t * 10); } else if (m.act === 'stretch') { al = ar = -2.95; ol = or = 0.35; pitch = -0.12; } rate = 8; if (b.landed > 0.5) { } }
      if (m.carry && m.state === 'foot' && !b.swim) { al = -1.18 + al * 0.05; ar = -1.18 + ar * 0.05; ol = or = -0.10; }
      if (b.landed) { m.dip = min(b.landed * 0.03, 0.24); if (m.cd < 40 && m.state === 'foot') this.onLand?.(m, b.landed); b.landed = 0; } m.dip = damp(m.dip || 0, 0, 9, dt); if (b.ground && m.state === 'foot' && m.dip > 0.01) { y -= m.dip; hl -= m.dip * 2.6; hr -= m.dip * 2.6; kl += m.dip * 5; kr += m.dip * 5; }
      const q = k(rate), set = (o, a, c) => { o[0] += (a - o[0]) * q; o[1] += (c - o[1]) * q; }; set(P.hip, hl, hr); set(P.knee, kl, kr); set(P.arm, al, ar); set(P.out, ol, or); P.splay += (sp - P.splay) * q; P.y += (y - P.y) * k(rate > 20 ? 40 : 14); P.pitch += (pitch - P.pitch) * k(9); P.roll += (roll - P.roll) * k(rate > 20 ? 30 : 9); P.by = m.state === 'foot' && b.ground && abs((P.by ?? by) - by) < 0.5 ? damp(P.by ?? by, by, 22, dt) : by;
      m.g.position.set(x, P.by + P.y, z); m.g.rotation.set(P.pitch, yaw, P.roll, 'YXZ');
      // faces: what they feel, and whom they look at
      const c = this.feel ||= {}; c.speed = m.state === 'seat' ? abs(m.on.me.v || 0) : v * 1.6; c.lat = m.state === 'seat' ? m.on.me.lat || 0 : 0; c.acc = 0; c.slide = 0; c.air = m.state === 'seat' ? m.on.me.thrill > 0.5 : !b.ground && !b.swim && b.off > 0.15; c.honk = m.i ? this.honk : 99; c.bump = 0; c.still = b.still * (m.act === 'sit' ? 1 : 0.35); c.steer = 0; c.night = U.uNight.value; c.cheer = clamp(1.6 - (t - (this.cheer ?? -9)), 0, 1); c.kick = b.ground ? 0 : 0.05; m.mood.update(min(dt, 0.05), t, c);
      let to = null, up = 0; if (m.state === 'foot') { if (m.i && b.still > 0.3 && sin(t * 0.43 + m.seed * 3) > -0.35) { const a = wrapPi(atan2(L.x - b.x, L.z - b.z) - b.yaw); if (abs(a) < 1.9) to = clamp(a, -1.05, 1.05); } else if (!m.i) { const a = wrapPi(this.cy - b.yaw); to = b.still > 0.5 && abs(a) < 2 ? clamp(a, -0.9, 0.9) * 0.8 : null; } if (this.point && hypot(this.point[0] - b.x, this.point[2] - b.z) < 16) { const a = wrapPi(atan2(this.point[0] - b.x, this.point[2] - b.z) - b.yaw); if (abs(a) < 2) { to = clamp(a, -1.05, 1.05); up = clamp(atan2(this.point[1] - b.y - 1.1, hypot(this.point[0] - b.x, this.point[2] - b.z)), -0.5, 0.6); } } } m.look = damp(m.look, to ?? m.u[1].x, 6, dt); m.up = damp(m.up || 0, up, 5, dt); m.u[1].x = m.look; m.u[1].y += -m.up - P.pitch * 0.7;
      m.u[2].x = P.arm[0]; m.u[2].y = P.arm[1]; m.u[4].set(P.hip[0], P.hip[1], P.knee[0], P.knee[1]); m.u[5].set(P.splay, P.out[0], P.out[1], (m.i === 2 ? 0.75 * sin(t * (9 + m.mood.joy * 7)) * (0.3 + m.mood.joy) : 0.30 * sin(t * 1.7 + m.seed)) + (v > 0.5 ? 0.25 * sin(b.phase) : 0)); m.mesh.pose.w = clamp(c.speed / 22, 0, 1); m.g.updateMatrixWorld(true);
    }
  }
  /** On to something that carries: from where it stands now into the seat. */
  getOn(m, s) { const b = m.b; if (!s.seats) { s.rider = m; s.owner = null; } m.on = s; this.hop(m, [b.x, b.y + HIP, b.z], () => { const q = s.pose(m); return [q.x, q.y, q.z]; }, 0.42, 0, 'seat'); m.hop.yaw = () => s.yaw; m.stuck = m.rev = 0; }
  getOff(m, x, z) { const s = m.on, b = m.b; if (!s) return; if (x === undefined) { const c = cos(s.yaw), n = sin(s.yaw); for (const k of [0.9, -0.9, 1.5, -1.5]) { x = s.x + c * k; z = s.z - n * k; if (this.free(x, z)) break; } } const q = s.pose(m), from = [q.x, q.y, q.z]; if (s.rider === m) s.rider = null; b.put(x, z, s.yaw, s.y + 1); m.on = null; this.hop(m, from, null, 0.45, 0, 'foot'); m.stuck = m.late = 0; m.way = null; }
  start(mode, ride) { this.mode = mode; this.ride = ride; this.trail.length = 0; this.trailId = (this.trailId || 0) + 1; this.idle = 9; }
  /** The leader gets off; the others do as they arrive. */
  alight() { const r = this.ride; if (!r) return false; if (r.leave) return r.leave(); if (abs(r.v) > 3.2) { this.braking = 2.5; return false; } this.braking = 0; this.getOff(this.lead); this.start('foot', null); this.head = r.yaw; return true; }
  /** Back to the van at once, everybody. */
  home() { this.mode = 'van'; this.ride = null; this.trail.length = 0; for (const m of this.m) { m.state = 'van'; if (m.on?.rider === m) m.on.rider = null; if (m.want && !m.want.seats) m.want.owner = null; m.on = m.want = m.hop = m.way = null; m.g.visible = false; } }
  /** Looking around: the right stick or the mouse turns the view; left alone, it drifts round behind the back. */
  aim(dt, mx, my, i) {
    if (mx || my || abs(i.lookX) > 0.02 || abs(i.lookY) > 0.02) { this.idle = 0; this.cy = wrapPi(this.cy - mx - (i.lookX || 0) * 2.9 * dt); this.cp = clamp(this.cp + my + (i.lookY || 0) * 1.8 * dt, this.ride?.low ?? -0.35, 1.25); } else this.idle += dt;
    const r = this.ride; if (r) return r.aim?.(dt, this, i); const b = this.lead.b; if (b.v > 0.6 && this.idle > 0.9) { const a = wrapPi(b.yaw - this.cy); this.cy = wrapPi(this.cy + sin(a) * min(b.v * 0.22, 1.5) * (abs(a) > 2.6 ? 0.25 : 1) * dt); this.cp = damp(this.cp, 0.26, 0.5, dt); }
  }
  view() { const r = this.ride; if (r) return r.view(this); const b = this.lead.b; this.vy = this.vy === undefined || abs(this.vy - b.y) > 4 ? b.y : lerp(this.vy, b.y, b.ground ? 0.16 : 0.07); return { x: b.x, y: this.vy + 1.22, z: b.z, r: 5.5 + smooth(4, 9, b.v) * 0.9, fov: 56 + smooth(4, 10, b.v) * 6 }; }
  /** Names of those who are far away, for the map and for a word when they are back. */
  strays() { return this.m.filter((m) => m.i && m.state === 'foot' && m.gap > 26); }
}
