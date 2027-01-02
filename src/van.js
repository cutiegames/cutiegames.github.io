// The camper van and the five friends in it.
import { THREE, Mesher } from './engine.js';
import { solidMaterial } from './paint.js';
import { WHITE, INK } from './animals.js';
import { MAKE, Mood } from './friends.js';
import { body, roadWheel, raceWheel, caliper, CREAM, CHROME } from './coach.js';
export const PAINTS = [{ name: 'Apricot', c: [0.90, 0.47, 0.28] }, { name: 'Aegean', c: [0.30, 0.60, 0.80] }, { name: 'Mint', c: [0.50, 0.77, 0.62] }, { name: 'Lemon', c: [0.97, 0.77, 0.30] }, { name: 'Rose', c: [0.93, 0.56, 0.60] }, { name: 'Lavender', c: [0.66, 0.58, 0.85] }];

export class Van {
  constructor(scene, shadowScene) {
    this.root = new THREE.Group(); this.tilt = new THREE.Group(); this.root.add(this.tilt); scene.add(this.root); this.parts = []; this.shadowScene = shadowScene; this.tint = new THREE.Vector3(...PAINTS[0].c);
    const SET = { road: roadWheel, front: () => raceWheel(0.27), rear: () => raceWheel(0.32), grip: caliper, body }, make = (f) => [0, 1, 2].map((k) => { Mesher.low = k; const g = f(); Mesher.low = false; return g; }); geo = {}; for (const k in SET) geo[k] = make(SET[k]); /* each shape three times: in full, lighter for slower computers, and a plain one that only throws the shadow */ const add = (geo, parent = this.tilt, side, hero = 0) => { const mat = solidMaterial({ side, hero }), sm = solidMaterial({ shadow: true, hero }), many = Array.isArray(geo), mesh = new THREE.Mesh(many ? geo[0] : geo, mat), tw = new THREE.Mesh(many ? geo[2] : geo, sm); if (many) mesh.forms = geo; mat.uniforms.uTint.value = this.tint; sm.uniforms.uPose = mat.uniforms.uPose; if (hero) sm.uniforms.uFace = mat.uniforms.uFace; mesh.frustumCulled = tw.frustumCulled = false; mesh.renderOrder = -2; tw.matrixAutoUpdate = false; parent.add(mesh); shadowScene.add(tw); this.parts.push([mesh, tw]); mesh.pose = mat.uniforms.uPose.value; return mesh; }; this.add = add;
    this.body = add(geo.body, this.tilt, THREE.DoubleSide); this.wheels = [[0.885, 1.28], [-0.885, 1.28], [0.885, -1.28], [-0.885, -1.28]].map(([x, z]) => { const p = new THREE.Group(); p.position.set(x, 0.39, z); this.root.add(p); const w = new THREE.Group(); p.add(w); w.hub = p; w.road = add(geo.road, w); w.race = add(z > 0 ? geo.front : geo.rear, w); w.grip = add(geo.grip, p); w.race.visible = w.grip.visible = false; return w; }); this.swap = 0; this.raceOn = false;
    const st = new Mesher(); st.torus(0, 0, 0, 0.22, 0.025, CREAM, 11, 0.8, [0, 0, 0], 22); for (let i = 0; i < 3; i++) st.tube([[0, 0, -0.03], [Math.cos(i * 2.09 + 1.57) * 0.21, Math.sin(i * 2.09 + 1.57) * 0.21, 0]], 0.018, CREAM, 11, 0.4, 5); st.ball(0, 0, -0.03, 0.055, 0.055, 0.03, CHROME, 7, 0.4); const hold = new THREE.Group(); hold.position.set(0.43, 1.38, 1.12); hold.rotation.set(-0.42, 0, 0); this.tilt.add(hold); this.steer = add(st.build(), hold);
    // a blue eye against bad luck swings from the mirror
    { const c = new Mesher(); c.cyl(0, -0.09, 0, 0.004, 0.004, 0.18, [0.85, 0.30, 0.28], 0, 0, undefined, 5); [[0.058, [0.12, 0.26, 0.66], 0], [0.040, WHITE, 0.004], [0.026, [0.42, 0.72, 0.92], 0.008], [0.013, INK, 0.012]].forEach(([q, k, e]) => c.ball(0, -0.225, 0, q, q, 0.012 + e, k, 11, q > 0.05 ? 0.9 : 0.4, undefined, 16)); for (let i = 0; i < 5; i++) c.tube([[0, -0.285, 0], [(i - 2) * 0.008, -0.33, (i % 2) * 0.008], [(i - 2) * 0.013, -0.385, (i % 2) * 0.01]], 0.005, [0.93, 0.66, 0.24], 6, 0.3, 4); this.charm = new THREE.Group(); this.charm.position.set(0, 2.16, 1.54); this.tilt.add(this.charm); add(c.build(), this.charm); this.charm.w = [0, 0, 0, 0]; }
    // the raccoon's own paws, for when you look through its eyes
    { const p = new Mesher(), F = [0.47, 0.48, 0.53], D = [0.30, 0.29, 0.34]; for (const s of [1, -1]) { p.tube([[0.20 * s, 0.03, -0.03], [0.255 * s, -0.10, -0.20], [0.27 * s, -0.24, -0.46]], 0.062, F, 2, 0.7, 9); p.ball(0.205 * s, 0.045, -0.01, 0.068, 0.075, 0.062, D, 2, 0.8, undefined, 12); for (let i = 0; i < 4; i++) p.ball((0.165 + i * 0.027) * s, 0.10 - i * 0.012, 0.028, 0.019, 0.030, 0.022, D, 2, 0.6, undefined, 7); p.ball(0.155 * s, 0.035, 0.0, 0.022, 0.034, 0.022, D, 2, 0.6, undefined, 7); } this.paws = add(p.build(), hold); this.paws.visible = false; }
    // raccoon and cat in front; dog, rabbit and duck behind them, a little higher
    this.friends = [[0.425, 0.85, 0.62, 0.95], [-0.43, 0.85, 0.58, 0.95], [-0.545, 1.06, -0.60, 0.92], [0.0, 1.00, -0.56, 0.86], [0.545, 1.06, -0.60, 0.90]].map(([x, y, z, s], i) => { const g = new THREE.Group(); g.position.set(x, y, z); g.scale.setScalar(s); this.tilt.add(g); const mesh = add(make(MAKE[i]), g, undefined, 1); mesh.pose.x = 0.13 + i * 0.17; return { g, mesh, y, v: 0, o: 0, k: 1 + i * 0.13, mood: new Mood(i, mesh.material.uniforms.uFace.value) }; });
  }
  detail(low) { if (low === this.low) return; this.low = low; for (const [a] of this.parts) if (a.forms && !a.own) a.geometry = a.forms[low ? 1 : 0]; }
  /** Changing the wheels: one set shrinks into the hub while the other grows out of it. */
  wheelsFor(race, dt) {
    this.raceOn = race; const to = race ? 1 : 0; if (this.swap !== to) this.swap += Math.sign(to - this.swap) * Math.min(dt * 1.9, Math.abs(to - this.swap)); const t = this.swap, back = (u) => 1 + 2.2 * (u - 1) ** 3 + 1.2 * (u - 1) ** 2, a = Math.max(back(Math.min(Math.max(1 - t * 2, 0), 1)), 0.01), b = Math.max(back(Math.min(Math.max(t * 2 - 1, 0), 1)), 0.01);
    this.wheels.forEach((w, i) => { w.road.visible = t < 0.5; w.race.visible = w.grip.visible = t >= 0.5; w.road.scale.set(a, 0.7 + 0.3 * a, 0.7 + 0.3 * a); w.race.scale.set(b, 0.7 + 0.3 * b, 0.7 + 0.3 * b); w.hub.position.x = (i % 2 ? -1 : 1) * (0.885 + (t >= 0.5 ? (i < 2 ? 0.035 : 0.045) * b : 0)); });
  }
  sync() { this.root.updateMatrixWorld(true); for (const [a, b] of this.parts) { b.matrixWorld.copy(a.matrixWorld); b.matrixWorldAutoUpdate = false; b.visible = a.visible && a.parent.visible; } }
}
let geo;
