// Evenings on the square: the children go home, seven villagers take each other's hands and dance the kalamatianos in an open ring,
// seven beats to the bar, slow, quick, quick. The two musicians play the tune, and the feet keep to it.
import { HUSH } from './engine.js';
import { KIND, stand } from './animals.js';
import { smooth } from './util.js';

const { sin, cos, floor, PI } = Math, DARK = 3, E = 0.165, PHRASE = 28, SET = 16, REST = 2;
/** twelve steps in four bars: when each foot lands (in eighths), how far it carries along the ring, how far towards the middle */
const STEPS = [[0, 0.42, 0], [3, 0.36, 0], [5, 0.36, 0], [7, 0.42, 0], [10, 0.36, 0], [12, 0.36, 0], [14, 0.40, 0.08], [17, 0.26, 0.16], [19, 0.02, 0.10], [21, -0.20, -0.12], [24, -0.12, -0.14], [26, 0.06, -0.08]], ROUND = STEPS.reduce((a, s) => a + s[1], 0);

/** Where the dance is at time t: the tune and the feet both read it here. */
export function beatAt(t) { const e = t / E, all = PHRASE * (SET + REST), set = floor(e / all), at = e - set * all, on = at < PHRASE * SET; return { e, set, at, on, phrase: floor(at / PHRASE), eighth: at % PHRASE }; }

function stepAt(t) {
  const b = beatAt(t), done = b.set * SET + (b.on ? b.phrase : SET); if (!b.on) return { along: done * ROUND, into: 0, hop: 0, leg: 0.001, still: true, turn: 0 };
  let along = done * ROUND, into = 0, i = 0; while (i < 11 && STEPS[i + 1][0] <= b.eighth) { along += STEPS[i][1]; into += STEPS[i][2]; i++; }
  const s = STEPS[i], len = (i < 11 ? STEPS[i + 1][0] : PHRASE) - s[0], u = Math.min(1, (b.eighth - s[0]) / Math.min(len, 2.4)), k = u * u * (3 - 2 * u);
  return { along: along + s[1] * k, into: into + s[2] * k, hop: sin(PI * u) * (len > 2 ? 0.075 : 0.05), leg: PI * (i + k) + 0.001, still: false, turn: s[1] > 0.2 ? 1 : s[1] < 0 ? -0.6 : 0 };
}

export function dancers({ world, fly, geos }) {
  const hat = [0.96, 0.93, 0.86], RING = [['fox', {}], ['bunny', { basket: 1 }], ['bear', { hat }], ['duck', { scarf: [0.98, 0.86, 0.60], basket: 1 }], ['whitecat', { sailor: 1 }], ['pig', { basket: 1 }], ['koala', { hat: [0.97, 0.88, 0.66] }]], R0 = 3.95, SIZE = 1.12, GAP = 2 * Math.asin(0.61 * SIZE / R0), n = world.rings.length;
  let now = -1, st; const at = (t) => (t === now ? st : (now = t, st = stepAt(t)));
  RING.forEach(([k, wear], j) => { const name = 'h_' + k; geos[name] = () => stand(KIND[k], { ...wear, ring: j === 0 ? 'first' : j === RING.length - 1 ? 'last' : 'mid' });
    fly(name, n, (t, i, s, d, o, cam, dt, van, e) => { const P = world.rings[i], q = i * 3, up = HUSH[DARK]; if (up < 0.02) { d[o + 1] = -60; return; }
      const v = at(t), r = R0 - v.into + 0.03 * sin(t * 2 + j * 2), a = i * 1.7 - v.along / R0 + j * GAP; d[o] = P.x + cos(a) * r; d[o + 2] = P.z + sin(a) * r; d[o + 1] = P.y + v.hop * (0.8 + s[0] * 0.4); d[o + 3] = SIZE * smooth(0, 0.6, up);
      const face = Math.atan2(-cos(a), -sin(a)) - 0.13 * v.turn; d[o + 4] = dt && Math.abs(face - d[o + 4]) < 1 ? d[o + 4] + (face - d[o + 4]) * Math.min(1, dt * 9) : face; d[o + 5] = (v.still ? 10 : 0) + s[1] * 0.99; e[q + 2] = v.still ? 0 : v.leg; e[q] = 0.25 * sin(t * 0.7 + j * 1.9); e[q + 1] = 0.7; }, 190, 'walk'); });
  /* whoever stands or sits where the ring goes round moves back a little and watches */
  for (const P of world.rings) for (const [name, s] of world.namedLife) if (/^[ws]_/.test(name)) for (let k = 0; k < s.n; k++) { const o = k * 9, x = s.d[o] - P.x, z = s.d[o + 2] - P.z, l = Math.hypot(x, z) || 1; if (l < 2.9 || l > 5.35 || Math.abs(s.d[o + 1] - P.y) > 1) continue;
    for (const turn of [0, 0.25, -0.25, 0.5, -0.5, 0.8, -0.8]) { const a = Math.atan2(x, z) + turn, X = P.x + sin(a) * 5.75, Z = P.z + cos(a) * 5.75; if (Math.abs(world.heightAt(X, Z) - P.y) > 0.25 || world.solidsNear(X, Z).some((c) => Math.hypot(c.x - X, c.z - Z) < (c.r ?? Math.max(c.hw, c.hd)) + 0.4)) continue; s.d[o] = X; s.d[o + 2] = Z; s.d[o + 4] = Math.atan2(-sin(a), -cos(a)); break; } }
  /** the nearest ring that is dancing: where, and how loud */
  world.band = (x, z) => { let best = null, l = 75; if (HUSH[DARK] > 0.5) for (const P of world.rings) { const q = Math.hypot(P.x - x, P.z - z); if (q < l) { l = q; best = P; } } return best && { x: best.x, z: best.z, far: l, loud: (1 - l / 75) ** 1.6 }; };
}

/* ---- the tune: our own, in the scale such dances like, D with a low second and a high third ---- */
const A = [[7, 3], [5, 2], [4, 2], [5, 1], [4, 1], [5, 1], [7, 2], [8, 2], [7, 3], [5, 1], [4, 1], [1, 2], [0, 3], [4, 2], [7, 2]], A2 = [[7, 3], [5, 2], [4, 2], [5, 1], [4, 1], [5, 1], [7, 2], [8, 2], [7, 1], [5, 1], [4, 1], [1, 2], [-2, 2], [0, 7]],
  B = [[12, 3], [10, 2], [8, 2], [10, 1], [8, 1], [7, 1], [8, 2], [7, 2], [5, 3], [7, 2], [8, 2], [7, 7]], B2 = [[12, 3], [13, 2], [12, 2], [10, 1], [12, 1], [10, 1], [8, 2], [7, 2], [5, 1], [7, 1], [5, 1], [4, 2], [1, 2], [0, 7]];
const D = [0, 4, 7], G = [5, 8, 12], C = [-2, 1, 5], TUNE = [[A, [D, G, C, D]], [A2, [D, G, C, D]], [B, [G, C, G, D]], [B2, [D, G, C, D]]].map(([line, chords]) => { const at = {}; let k = 0; for (const [note, len] of line) { at[k] = [note, len]; k += len; } return { at, chords }; });
const hz = (n) => 293.66 * Math.pow(2, n / 12);

/** The bouzouki and the guitar, heard from where they sit. */
export class Band {
  constructor(sound) { this.s = sound; this.last = -1; this.loud = 0; }
  play(time, near, pan) {
    const s = this.s, c = s.c; if (!c || c.state !== 'running') return 0; const t = c.currentTime;
    if (!this.out) { this.out = c.createGain(); this.dull = c.createBiquadFilter(); this.dull.type = 'lowpass'; this.side = c.createStereoPanner?.(); this.out.gain.value = 0; this.out.connect(this.dull); if (this.side) this.dull.connect(this.side).connect(s.out); else this.dull.connect(s.out); }
    const loud = near && s.musicOn ? near.loud : 0; this.out.gain.setTargetAtTime(loud * 0.9, t, 0.25); this.dull.frequency.setTargetAtTime(700 + 4200 * loud, t, 0.25); if (this.side) this.side.pan.setTargetAtTime(pan * 0.7, t, 0.15);
    const off = t - time; if (this.off === undefined || Math.abs(off - this.off) > 0.12) { this.off = off; this.last = floor(time / E); } else this.off += (off - this.off) * 0.05;
    if (loud < 0.01) { this.last = floor((time + 0.2) / E); return 0; }
    while ((this.last + 1) * E < time + 0.2) { const n = ++this.last, b = beatAt(n * E + 0.001), when = n * E + this.off; if (!b.on || when < t) continue; const k = floor(b.eighth), T = TUNE[b.phrase % 4], hit = T.at[k], bar = floor(k / 7), i = k % 7;
      if (hit) { const [note, len] = hit, L = len * E, f = hz(note), v = 0.075 * (i === 0 ? 1.2 : 1); if (len > 2) for (let q = 0, p = E / 2; q * p < L - 0.03; q++) this.string(f, when + q * p, 0.16, v * (q ? 0.55 + 0.25 * sin(PI * q * p / L) : 1.1)); else this.string(f, when, L * 1.5, v); }
      const [r, th, fi] = T.chords[bar]; if (i === 0) { s.tone(hz(r - 24), when, 0.75, 0.13, 'triangle', this.out); s.tone(hz(r - 12), when, 0.4, 0.04, 'triangle', this.out); } else if (i === 3 || i === 5) for (const [q, m] of [r, th, fi].entries()) this.string(hz(m - 12), when + q * 0.011, 0.24, 0.020); }
    return loud;
  }
  string(f, t, len, v) { const s = this.s; s.tone(f, t, len, v, 'sawtooth', this.out); s.tone(f * 1.004, t, len * 0.9, v * 0.8, 'sawtooth', this.out); s.tone(f * 2.001, t, len * 0.5, v * 0.5, 'triangle', this.out); }
}
