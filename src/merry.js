// The merry-go-round on the square of Karouza: its wooden horses, who rides on them, and where a rider is at any moment. The roundabout itself (carousel in src/ten.js) turns in the vertex shader, part 17.
import { ConeGeometry } from 'three';
import { Mesher } from './engine.js';
import { KIND, sit, sitting } from './animals.js';
import { limb } from './skin.js';
import { TAU } from './util.js';
const { sin, cos, PI } = Math;
const TURN = 0.42; /* radians a second, as part 17 in src/paint.js */
const WHITE = [0.99, 0.97, 0.93], GOLD = [0.98, 0.78, 0.34], INK = [0.16, 0.14, 0.18];
const COATS = [[WHITE, [0.96, 0.52, 0.56], [0.90, 0.36, 0.32]], [[0.95, 0.80, 0.62], [0.99, 0.95, 0.86], [0.36, 0.62, 0.82]], [[0.78, 0.60, 0.50], [0.98, 0.84, 0.56], [0.95, 0.72, 0.30]], [[0.98, 0.76, 0.78], WHITE, [0.44, 0.66, 0.60]]]; /* coat, mane, saddle */
/** A painted wooden horse in full leap. The middle of its belly is the origin, its saddle is 0.3 above it. */
function horse([coat, mane, seat]) {
  const m = new Mesher(), w = { mat: 11, ink: 0.8 }, along = { ...w, ref: [0, 1, 0], seg: 14 };
  limb(m, [[0, 0.02, -0.66, 0.12, 0.14], [0, 0.04, -0.52, 0.22, 0.24], [0, 0.02, -0.24, 0.235, 0.25], [0, -0.01, 0.10, 0.22, 0.235], [0, 0.03, 0.40, 0.225, 0.26], [0, 0.09, 0.56, 0.13, 0.17]], coat, along);
  limb(m, [[0, 0.08, 0.42, 0.15, 0.20], [0, 0.34, 0.60, 0.115, 0.155], [0, 0.60, 0.72, 0.095, 0.125], [0, 0.72, 0.78, 0.08, 0.10]], coat, { ...w, ref: [0, 0, 1], seg: 12 });
  limb(m, [[0, 0.77, 0.68, 0.085, 0.09], [0, 0.74, 0.80, 0.105, 0.115], [0, 0.65, 0.95, 0.078, 0.085], [0, 0.57, 1.07, 0.070, 0.072], [0, 0.54, 1.12, 0.045, 0.045]], coat, along);
  for (const e of [1, -1]) { m.ball(e * 0.098, 0.755, 0.84, 0.026, 0.034, 0.030, INK, 0, 0.3, undefined, 9); m.ball(e * 0.115, 0.768, 0.85, 0.009, 0.010, 0.009, WHITE, 8, 0, undefined, 5); m.ball(e * 0.045, 0.575, 1.11, 0.012, 0.012, 0.012, INK, 0, 0, undefined, 5); m.at(e * 0.055, 0.90, 0.70, CONE(), coat, 11, 0.6);
    /* front legs tucked up, hind legs stretched back */ const u = e > 0 ? 0.06 : -0.04; limb(m, [[e * 0.12, -0.06, 0.42, 0.10, 0.12], [e * 0.13, -0.20, 0.66 + u, 0.062, 0.07], [e * 0.13, -0.28, 0.80 + u, 0.052, 0.055], [e * 0.13, -0.44, 0.68 + u, 0.042, 0.045], [e * 0.13, -0.55, 0.60 + u, 0.05, 0.05]], coat, { ...w, ref: [1, 0, 0], seg: 8 }); m.ball(e * 0.13, -0.59, 0.57 + u, 0.06, 0.055, 0.07, GOLD, 7, 0.6, undefined, 8);
    limb(m, [[e * 0.12, -0.04, -0.46, 0.12, 0.15], [e * 0.13, -0.24, -0.62 - u, 0.072, 0.085], [e * 0.13, -0.36, -0.80 - u, 0.048, 0.052], [e * 0.13, -0.54, -0.90 - u, 0.042, 0.045], [e * 0.13, -0.62, -0.98 - u, 0.05, 0.05]], coat, { ...w, ref: [1, 0, 0], seg: 8 }); m.ball(e * 0.13, -0.66, -1.01 - u, 0.06, 0.055, 0.07, GOLD, 7, 0.6, undefined, 8);
    m.tube([[e * 0.10, 0.60, 1.00], [e * 0.17, 0.56, 0.72], [e * 0.13, 0.46, 0.36]], 0.012, seat, 7, 0.3, 5); m.ball(e * 0.105, 0.60, 1.0, 0.024, 0.024, 0.024, GOLD, 7, 0.3, undefined, 7); m.ball(e * 0.235, 0.02, 0.36, 0.02, 0.06, 0.06, GOLD, 7, 0.3, undefined, 8); }
  for (let k = 0; k < 7; k++) { const a = k / 6, y = 0.92 - a * 0.66, z = 0.66 - a * 0.34; m.ball((k & 1 ? 1 : -1) * 0.035, y, z, 0.07, 0.115, 0.075, mane, 6, 0.6, [-0.7, 0, 0], 9); } m.ball(0, 0.90, 0.80, 0.04, 0.05, 0.085, mane, 6, 0.5, [0.5, 0, 0], 8);
  limb(m, [[0, 0.10, -0.66, 0.05, 0.05], [0, 0.20, -0.80, 0.085, 0.085], [0, 0.06, -0.98, 0.10, 0.10], [0, -0.18, -1.04, 0.07, 0.07], [0, -0.34, -1.00, 0.02, 0.02]], mane, { ...w, mat: 6, ref: [1, 0, 0], seg: 9 });
  /* cloth, saddle and bridle */ m.ball(0, 0.03, -0.06, 0.25, 0.262, 0.30, seat, 6, 0.8, undefined, 16); m.ball(0, 0.03, -0.06, 0.244, 0.255, 0.335, GOLD, 7, 0.4, undefined, 16); m.rounded(0, 0.28, -0.06, 0.30, 0.09, 0.42, 0.045, [0.62, 0.38, 0.26], 9, 0.7); m.rounded(0, 0.35, -0.27, 0.28, 0.14, 0.07, 0.03, [0.62, 0.38, 0.26], 9, 0.6); m.torus(0, 0.585, 1.02, 0.078, 0.012, seat, 7, 0.2, [1.0, 0, 0], 12);
  return m.build();
}
const CONE = () => new ConeGeometry(0.035, 0.13, 7);
export function runMerry(world, fly) {
  const M = world.merry; if (!M) return;
  /* the belly of horse i of nine, going up and down, and which way it looks */ M.seat = (t, i) => { const r = i % 3 === 1 ? 2.5 : 3.5, b = i * TAU / 9 + t * TURN; return [M.x + sin(b) * r, M.y + 1.42 + 0.20 * sin(t * 1.9 + i * 2.1), M.z + cos(b) * r, b + PI / 2]; };
  const put = (name, i, geo, up, size) => { const fn = (t, n, s, d, o) => { const q = M.seat(t, i); d[o] = q[0]; d[o + 1] = q[1] + up; d[o + 2] = q[2]; d[o + 3] = size; d[o + 4] = q[3]; }; fn.geo = geo; fn.radius = 2; fly(name, 1, fn, 320, up ? 'flock' : 'prop'); };
  for (let i = 0; i < 9; i++) put('horse' + i, i, () => horse(COATS[i % 4]), 0, 1);
  [[0, 'bunny', { hat: [0.97, 0.86, 0.60] }], [2, 'fox', {}], [3, 'koala', {}], [5, 'cat', {}], [6, 'duck', {}]].forEach(([i, kind, wear]) => put('rider' + i, i, () => sitting(KIND[kind] || KIND.cat, wear, 'wheel'), 0.33, 0.82));
}

/* ---- its music box: a little waltz of our own in F ---- */
const BEAT = 0.34, AIR = [[7, 1], [9, 1], [7, 1], [4, 2], [0, 1], [2, 1], [4, 1], [5, 1], [4, 3], [7, 1], [9, 1], [12, 1], [9, 2], [5, 1], [4, 1], [5, 1], [2, 1], [0, 3], [9, 2], [12, 1], [11, 1], [9, 1], [7, 1], [5, 2], [9, 1], [7, 3], [5, 1], [4, 1], [5, 1], [9, 2], [7, 1], [4, 1], [2, 1], [-1, 1], [0, 3]];
const F = [0, 4, 7], GM = [2, 5, 9], BB = [5, 9, 12], C7 = [7, 11, 14], BARS = [F, F, GM, F, F, BB, C7, F, BB, C7, BB, C7, BB, BB, C7, F], NOTES = {}; { let k = 0; for (const [note, len] of AIR) { NOTES[k] = [note, len]; k += len; } }
const pitch = (n) => 698.46 * Math.pow(2, n / 12);
export class MusicBox {
  constructor(sound) { this.s = sound; this.last = -1; }
  /** Keeps playing while somebody is near; says how loud it is, so that the other music can step back. */
  play(time, far, pan, quiet) {
    const s = this.s, c = s.c; if (!c || c.state !== 'running') return 0; const t = c.currentTime, loud = s.musicOn && !quiet && far < 48 ? (1 - far / 48) ** 1.5 : 0;
    if (!this.out) { if (!loud) return 0; this.out = c.createGain(); this.out.gain.value = 0; this.side = c.createStereoPanner?.(); if (this.side) this.out.connect(this.side).connect(s.out); else this.out.connect(s.out); }
    this.out.gain.setTargetAtTime(loud, t, 0.3); if (this.side) this.side.pan.setTargetAtTime(pan * 0.6, t, 0.15);
    const off = t - time; if (this.off === undefined || Math.abs(off - this.off) > 0.12) { this.off = off; this.last = Math.floor(time / BEAT); } else this.off += (off - this.off) * 0.05; if (loud < 0.01) { this.last = Math.floor((time + 0.2) / BEAT); return 0; }
    const ting = (f, at, v, len) => { s.tone(f, at, len, v, 'sine', this.out); s.tone(f * 2.76, at, len * 0.35, v * 0.28, 'sine', this.out); s.tone(f * 5.4, at, len * 0.12, v * 0.12, 'sine', this.out); };
    while ((this.last + 1) * BEAT < time + 0.2) { const n = ++this.last, when = n * BEAT + this.off; if (when < t) continue; const k = n % 48, chord = BARS[(k / 3) | 0], turn = ((n / 48) | 0) % 2, hit = NOTES[k];
      if (hit) { ting(pitch(hit[0]), when, 0.085, 0.9 + hit[1] * 0.3); if (turn && hit[1] === 1) ting(pitch(hit[0] + 12), when + BEAT / 2, 0.03, 0.6); if (hit[1] > 2) [0, 1, 2].forEach((q) => ting(pitch(chord[q] + 12), when + BEAT * (1 + q * 0.5), 0.028, 0.7)); }
      if (k % 3 === 0) ting(pitch(chord[0] - 24), when, 0.085, 1.1); else for (const q of [1, 2]) ting(pitch(chord[q] - 12), when + q * 0.008, 0.026, 0.5); }
    return loud;
  }
}

/** The big wheel on the beach (bigWheel in src/ten.js, parts 15 and 16): where its cabins hang, and who sits in them. */
export function runWheel(world, fly) {
  if (!world.wheel) return; const [x, y, z, ry, r] = world.wheel, N = 14;
  const W = world.wheel; W.angle = (t, k) => k * TAU / N - t * 0.09; W.seat = (t, k) => { const a = W.angle(t, k); return [x + sin(a) * r * cos(ry), y + 3 + r + cos(a) * r, z - sin(a) * r * sin(ry)]; };
  /* the cabin that has just risen over the ticket office, one with friends in it */ W.next = (t) => { let best = 0, bd = 9; for (const k of [0, 2, 4, 6, 7, 9, 11, 12]) { const a = (((PI - 0.8 - W.angle(t, k)) % TAU) + TAU) % TAU, d = Math.min(a, TAU - a); if (d < bd) { bd = d; best = k; } } return best; };
  [[['bunny', 'bear'], [0, 7]], [['fox', 'cat'], [2, 9]], [['duck', 'koala'], [4, 11]], [['pig', 'panda'], [6, 12]]].forEach(([who, cabins], q) => { const fn = (t, i, s, d, o) => { const p = W.seat(t, cabins[i]); d[o] = p[0]; d[o + 1] = p[1] - 1.72; d[o + 2] = p[2]; d[o + 3] = 1; d[o + 4] = ry + PI; };
    fn.geo = () => { const m = new Mesher(); who.forEach((k, i) => { m.push((i - 0.5) * 0.68, 0, 0, (i - 0.5) * 0.5, 0, 0, 0.60); sit(m, KIND[k] || KIND.cat, i ? {} : { hat: [0.97, 0.88, 0.66] }); m.pop(); }); return m.build(); }; fn.radius = 2; fly('cabinfolk' + q, 2, fn, 200, 'flock'); });
}
