// Two rides without the van: a cabin of the cable car, and the basket of a balloon high above the island. Honk at the station to get on, honk again to get off.
const { hypot } = Math;
export class Rides {
  constructor(world, ui) {
    this.world = world; this.ui = ui; this.on = null; this.offer = null; this.list = []; const C = world.cable, B = world.meadow, J = world.ferryStop, M = world.merry, W = world.wheel;
    if (C) for (const [q, side] of [[C.f, 0], [C.t, 1]]) this.list.push({ name: 'the cable car', x: q[0], z: q[1], r: side ? 60 : 34, side, tell: 'Hop on the cable car?', eye: (t) => C.seat(t, this.seat), start: (t) => { this.seat = C.next(t, side); }, yaw: (side ? C.rot + Math.PI : C.rot) + 0.34, far: 6.6, up: 1.5 });
    if (B && world.balloonAt) this.list.push({ name: 'a balloon', x: B.x, z: B.z, r: 62, tell: 'Fly along in a balloon?', eye: (t) => { const [x, y, z] = world.balloonAt(0, t); return [x, y + 1.9, z]; }, start() {}, yaw: 1.2, far: 8.5, up: 2.5 });
    if (J && world.ferryAt) { const at = (t) => world.ferryAt(this.ship || 0, t), off = (d, a) => [d[0] + Math.sin(d[4]) * a, d[2] + Math.cos(d[4]) * a]; this.list.push({ name: 'the ferry', horn: 1, x: J[0], z: J[1], r: 17, tell: 'Take the ferry round the island?', eye: (t) => { const d = at(t), [x, z] = off(d, -4); return [x, 12.5 + Math.sin(t * 0.5) * 0.25, z]; }, start: (t) => { const l = [0, 1].map((i) => { const d = world.ferryAt(i, t); return hypot(d[0] - J[0], d[2] - J[1]); }); this.ship = l[1] < l[0] ? 1 : 0; }, turn: (t) => at(t)[4], yaw: 0.35, far: 19, up: 0.5 }); }
    if (W?.seat) { const n = world.nearestRoad(W[0], W[2]), far = hypot(n.road.x[n.i] - W[0], n.road.z[n.i] - W[2]); this.list.push({ name: 'the big wheel', x: W[0], z: W[2], r: Math.max(34, far + 12.5), tell: 'Up in the big wheel?', eye: (t) => { const p = W.seat(t, this.cabin || 0); return [p[0], p[1] - 1.1, p[2]]; }, start: (t) => { this.cabin = W.next(t); }, yaw: W[3] - 0.35 + Math.PI, far: 5.6, up: 0.3 }); }
    if (M) this.list.push({ name: 'the merry-go-round', x: M.x, z: M.z, r: 29, tell: 'A round on the merry-go-round?', eye: (t) => { const [x, y, z] = M.seat(t, 0); return [x, y + 1.0, z]; }, start() {}, turn: (t) => M.seat(t, 0)[3], yaw: 0.25, far: 3.1, up: 0.5 });
  }
  /** A van that stands still beside a station gets the offer. */
  look(d, key) { let best = null, near = 1; if (!this.on && Math.abs(d.v) < 1.2) for (const q of this.list) { const k = hypot(q.x - d.x, q.z - d.z) / q.r; if (k < near) { near = k; best = q; } } if (best && best !== this.offer) this.ui.hint(`${best.tell} ${key}`, 6); this.offer = best; }
  begin(t) { this.on = this.offer; this.offer = null; this.on.start(t); }
  end() { this.on = null; }
}
