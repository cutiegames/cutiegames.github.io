// Whatever carries the whole team at once: the sailing boats and the dragons. Everyone has a seat of their own on it.
import { THREE } from './engine.js';
const { hypot, sin, cos } = Math, Q = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0), E = new THREE.Euler(0, 0, 0, 'YXZ'), V = new THREE.Vector3();
export class Carrier {
  constructor(team, x, z, yaw) { Object.assign(this, { team, x, z, yaw, y: 0, v: 0, st: 0, pitch: 0, roll: 0, home: [x, z, yaw], crew: [], t: Math.random() * 9 }); this.g = new THREE.Group(); this.g.rotation.order = 'YXZ'; this.g.visible = false; this.me = { side: 0, rate: 0, auto: false, surface: 'air', box: { hw: 0.8, hl: 2.5, lo: 0, hi: 2, m: 900 }, walks: true }; }
  settle() { this.g.position.set(this.x, this.y, this.z); this.g.rotation.set(-this.pitch, this.yaw, this.roll); this.g.updateMatrixWorld(true); const M = this.me; M.x = this.x; M.y = this.y; M.z = this.z; M.yaw = this.yaw; M.v = this.v; }
  /** Where a friend sits: the place on the carrier, turned and tilted with it. */
  pose(m) { const s = this.seats[m.i], P = (m.sit_ ||= { hip: [0, 0], knee: [0, 0], arm: [0, 0], out: [0, 0], set: 1 }); V.set(s.x, s.y, s.z).applyMatrix4(s.on ? s.on.matrixWorld : this.g.matrixWorld); P.x = V.x; P.y = V.y; P.z = V.z; (s.on || this.g).getWorldQuaternion(Q); Q.multiply(QY.setFromAxisAngle(Y, s.yaw || 0)); E.setFromQuaternion(Q); P.yaw = E.y; P.pitch = E.x; P.roll = E.z; P.hip[0] = P.hip[1] = s.hip ?? -1.45; P.knee[0] = P.knee[1] = s.knee ?? 1.3; P.splay = s.splay ?? 0.12; P.arm[0] = P.arm[1] = s.arm ?? -0.45; P.out[0] = P.out[1] = s.out ?? 0.2; this.gesture?.(m, P); return P; }
  /** Everybody who is near gets on, one after the other; the rest stays behind and waits. */
  board(mode) { const T = this.team; T.getOn(T.lead, this); T.start(mode, this); this.wait = 5; for (const m of T.m) if (m.i && m.state === 'foot' && hypot(m.b.x - this.x, m.b.z - this.z) < 36 && Math.abs(m.b.y - this.y) < 9) m.want = this; }
  get waiting() { return this.wait > 0 && (this.team.lead.state !== 'seat' || this.team.m.some((m) => m.want === this || m.on === this && m.state === 'hop')); }
  /** Standing room near by, for somebody who gets off: dry land or a jetty. */
  ground(taken, near = 1.9, far = 6.5, low = -0.35) { const b = this.team.lead.b, w = this.team.world; for (let r = near; r <= far; r += 0.7) for (let k = 0; k < 14; k++) { const a = this.yaw + Math.PI / 2 + (k & 1 ? 1 : -1) * ((k + 1) >> 1) * 0.449, x = this.x + sin(a) * r, z = this.z + cos(a) * r; if (taken.some((q) => hypot(q[0] - x, q[1] - z) < 0.85)) continue; const h = b.floor(x, z, this.y + 2.2); if (h < low || Math.abs(h - this.y) > 2.6 || (this.solidAt?.(x, z))) continue; if (this.team.free(x, z)) return [x, z]; } return null; }
  get aboard() { return this.team.m.filter((m) => m.on === this); }
}
const QY = new THREE.Quaternion();
