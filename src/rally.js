// Three stretches of road against the clock. Drive through the striped arch and the clock starts; nobody minds if you don't.
import { Mesher } from './engine.js';
import { rng, TAU } from './util.js';
const { sin, cos, hypot, abs, min, max, atan2, round, floor } = Math;
const WHITE = [0.98, 0.96, 0.91], INK = [0.22, 0.24, 0.32], RED = [0.90, 0.34, 0.28], TEAL = [0.22, 0.58, 0.60], WOOD = [0.62, 0.45, 0.30], FLAGS = [[0.93, 0.38, 0.32], [0.98, 0.78, 0.34], [0.34, 0.62, 0.66], [0.97, 0.94, 0.86], [0.90, 0.56, 0.66]];
/* name, road and rough length in metres */
const RUNS = [{ id: 'cliff', name: 'The cliff race', road: 'coast', len: 1300 }, { id: 'ridge', name: 'The ridge sprint', road: 'ridge', from: 0.06, len: 900 }, { id: 'climb', name: 'The hill climb', road: 'lookout', from: 0.07, len: 500 }];

function arch(end) {
  const m = new Mesher(), W = 6.6, H = 5.5; for (const s of [1, -1]) { m.cyl(s * W, 0.25, 0, 0.55, 0.48, 0.7, INK, 5, 0.9, undefined, 14); for (let i = 0; i < 9; i++) m.cyl(s * W, 0.55 + i * 0.6, 0, 0.20, 0.20, 0.6, i & 1 ? WHITE : end ? RED : TEAL, 9, 0.8, undefined, 12); m.ball(s * W, H + 0.62, 0, 0.3, 0.3, 0.3, [0.98, 0.78, 0.34], 7, 0.9, undefined, 14); m.tube([[s * W, 4.4, 0], [s * (W + 1.5), 0.1, 1.6]], 0.03, INK, 0, 0.4, 4); m.tube([[s * W, 4.4, 0], [s * (W + 1.5), 0.1, -1.6]], 0.03, INK, 0, 0.4, 4); }
  /* the banner: two rows of squares between two beams */ m.box(0, H + 0.14, 0, W * 2, 0.2, 0.28, end ? RED : TEAL, 9, 0.9); m.box(0, H - 1.16, 0, W * 2, 0.16, 0.24, end ? RED : TEAL, 9, 0.9); const n = 22, q = (W * 2 - 0.5) / n; for (let i = 0; i < n; i++) for (let k = 0; k < 2; k++) m.box((i - n / 2 + 0.5) * q, H - 0.8 + k * 0.56, 0, q + 0.01, 0.57, 0.1, (i + k) & 1 ? INK : WHITE, 6, 0.4);
  for (let i = 0; i < 17; i++) { const x = (i - 8) / 8 * W, y = H - 1.28 - 0.30 * (1 - (i / 8 - 1) ** 2); m.push(x, y, 0, 0, 0, (i / 8 - 1) * -0.1).begin(3); m.ball(0, -0.2, 0, 0.17, 0.22, 0.02, FLAGS[i % 5], 6, 0.5, undefined, 6); m.end().pop(); } return m.build();
}
function marker(c) { const m = new Mesher(); m.cyl(0, 1.1, 0, 0.05, 0.04, 2.4, WHITE, 9, 0.7, undefined, 7); m.push(0, 2.0, 0).begin(7); m.extrude(0, 0, 0, [[0, 0.3], [0.9, 0.0], [0, -0.3]], 0.02, c, 6, 0.6); m.end().pop(); return m.build(); }

export function placeRuns(world, put) {
  const R = rng(70), H = world.heightAt, runs = (world.runs = []), extra = (world.extras ||= []), kinds = ['w_fox', 'w_bear', 'w_bunny', 'w_pig', 'w_dog', 'w_koala', 'w_duck', 'w_frog', 'w_hedgehog'];
  const calm = (r, i) => { /* a straight, lonely bit of road with room for the posts */ if (!r.closed && (i < 12 || i > r.n - 12) || (r.main?.[i] ?? 99) < 24) return false; const a = (i + r.n - 6) % r.n, b = (i + 6) % r.n, [ax, az] = r.tan(a), [bx, bz] = r.tan(b); if (abs(ax * bz - az * bx) > 0.26) return false; const [tx, tz] = r.tan(i); if (world.villages.some((v) => hypot(v.x - r.x[i], v.z - r.z[i]) < 130)) return false; for (const s of [1, -1]) { const x = r.x[i] - tz * 6.6 * s, z = r.z[i] + tx * 6.6 * s; if (abs(H(x, z) - r.y[i]) > 0.9 || world.solidsNear(x, z).some((o) => hypot(o.x - x, o.z - z) < (o.r ?? max(o.hw, o.hd)) + 1)) return false; } return true; };
  for (const d of RUNS) { const r = world.roads.find((q) => q.name === d.road), L = round(d.len / 2); if (!r) continue; let best = null, top = 1e9; for (let i = 0; i < r.n; i += 2) { if (!r.closed && i + L * 0.8 > r.n - 6) break; if (!calm(r, i)) continue; for (let l = L; l > L * 0.72; l -= 2) { const j = r.closed ? (i + l) % r.n : i + l; if (j >= r.n || !calm(r, j)) continue; let t = abs(l - L) * 0.2; if (r.closed) { for (let k = 0; k < l; k += 20) { const q = (i + k) % r.n; if (world.villages.some((v) => hypot(v.x - r.x[q], v.z - r.z[q]) < 110)) t += 25; t -= min(r.y[q], 60) * 0.6; } } else t += i * 0.3; if (t < top) { top = t; best = [i, j, l]; } break; } }
    if (!best) continue; const [a, b, l] = best, run = { ...d, road: r, a, b, l, at: (k) => (r.closed ? (a + k) % r.n : a + k) }; runs.push(run);
    for (const [i, end] of [[a, 0], [b, 1]]) { const [tx, tz] = r.tan(i), rot = atan2(tx, tz); put(arch(end), r.x[i], r.y[i] - 0.1, r.z[i], rot); for (const s of [1, -1]) world.addSolid({ x: r.x[i] - tz * 6.6 * s, z: r.z[i] + tx * 6.6 * s, r: 0.45 }); for (let k = 0; k < 9; k++) { const along = (end ? 3 : -3) + (R() - 0.3) * (end ? 14 : 7), sd = k & 1 ? 1 : -1, off = sd * (8 + R() * 2.6), x = r.x[i] - tz * off + tx * along, z = r.z[i] + tx * off + tz * along; if (!end && k > 3 || abs(H(x, z) - r.y[i]) > 1.6 || world.roadDistAt(x, z) < 6.5 || world.solidsNear(x, z).some((o) => hypot(o.x - x, o.z - z) < (o.r ?? max(o.hw, o.hd)) + 0.8) || extra.some((q) => hypot(q[1] - x, q[2] - z) < 1.3)) continue; extra.push([kinds[floor(R() * kinds.length)], x, z, atan2(r.x[i] - x, r.z[i] - z), 1.12]); } }
    for (let k = 1; k < 5; k++) { const i = run.at(round(l * k / 5)), [tx, tz] = r.tan(i), rot = atan2(tx, tz), g = marker(FLAGS[k % 3]); for (const s of [1, -1]) { const x = r.x[i] - tz * 6.2 * s, z = r.z[i] + tx * 6.2 * s; if (abs(H(x, z) - r.y[i]) < 1.5) put(g, x, H(x, z) - 0.1, z, rot); } }
    { const i = run.at(0), j = r.closed ? (i - 30 + r.n) % r.n : max(i - 8, 2); world.sights.push({ id: 'run-' + d.id, name: d.name, sub: `${(l * 2 / 1000).toFixed(1)} km against the clock`, x: r.x[j], z: r.z[j], road: r, i: j, at: [r.x[i], r.z[i]] }); } }
}

const tell = (t) => `${floor(t / 60)}:${(t % 60).toFixed(1).padStart(4, '0')}`;
export class Rally {
  constructor(world, ui, sound, el) { this.world = world; this.ui = ui; this.sound = sound; this.el = el; this.run = null; try { this.best = JSON.parse(localStorage.getItem('meltemi-runs') || '{}'); } catch { this.best = {}; } }
  ding(f, n = 1) { const s = this.sound; if (!s.c || !s.on) return; for (let i = 0; i < n; i++) s.tone(f * [1, 1.26, 1.5, 2][i % 4], s.c.currentTime + i * 0.12, 0.5, 0.10, 'triangle', s.out); }
  stop(text) { this.run = null; this.el.hidden = true; if (text) this.ui.hint(text, 3); }
  /** Where the van crossed a line since the last picture: how far through the step, or nothing. */
  cross(r, i, d) { const [tx, tz] = r.tan(i), side = (x, z) => (x - r.x[i]) * tx + (z - r.z[i]) * tz, a = side(this.x, this.z), b = side(d.x, d.z); if (hypot(d.x - r.x[i], d.z - r.z[i]) > 7.5 || a >= 0 || b < 0 || b - a > 9) return -1; return a / (a - b); }
  /** Returns true when the friends have something to cheer about. */
  update(dt, d) {
    let joy = false; if (this.x !== undefined && dt > 0 && !d.auto) {
      for (const q of this.world.runs || []) { const t = this.cross(q.road, q.a, d); if (t < 0) continue; this.run = q; this.t = (1 - t) * dt; this.k = 0; this.away = 0; this.cuts = []; this.key = q.id + (d.race ? '-race' : ''); this.el.hidden = false; this.old = this.best[this.key]; this.ding(660, 2); this.ui.hint(this.old ? `${q.name}. Your best: ${tell(this.old.t)}` : `${q.name}: the clock is running.`, 3); return true; }
      const q = this.run; if (q) { this.t += dt; const r = q.road; let bd = 1e9, bk = this.k; for (let k = max(0, this.k - 12); k <= min(q.l, this.k + 24); k++) { const i = q.at(k), e = (r.x[i] - d.x) ** 2 + (r.z[i] - d.z) ** 2; if (e < bd) { bd = e; bk = k; } } this.k = bk; this.away = bd > 900 ? this.away + dt : 0;
        const n = floor(bk / q.l * 5); if (n > this.cuts.length && n < 5) { this.cuts[n - 1] = this.t; for (let i = 0; i < n; i++) this.cuts[i] ??= this.t; this.ding(880); const o = this.old?.cuts?.[n - 1]; if (o) { const e = this.t - o; this.note = `${e < 0 ? '−' : '+'}${abs(e).toFixed(1)}`; this.noteT = 2.6; } }
        const e = this.cross(r, q.b, d); if (e >= 0 && bk > q.l * 0.9) { this.won = q; const t = this.t - dt + e * dt, o = this.old, first = !o || t < o.t; if (first) { this.best[this.key] = { t, cuts: this.cuts }; try { localStorage.setItem('meltemi-runs', JSON.stringify(this.best)); } catch { /* private window */ } } this.ding(523, first ? 4 : 2); this.ui.toast(tell(t), q.name, first ? (o ? `Your best, ${(o.t - t).toFixed(1)} seconds faster` : 'Your first time. Can you beat it?') : `Your best is ${tell(o.t)}`); this.stop(); joy = true; }
        else if (this.away > 4 || this.t > 600) this.stop('The clock stopped. The arch is always there for another go.');
        else { this.noteT = max(0, (this.noteT || 0) - dt); const s = tell(this.t) + (this.noteT > 0 ? `  ${this.note}` : ''); if (s !== this.shown) this.el.textContent = this.shown = s; } } }
    if (d.auto && this.run) this.stop(); this.x = d.x; this.z = d.z; return joy;
  }
}
