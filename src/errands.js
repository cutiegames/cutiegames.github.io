// A parcel stand in every village. Stop beside it, honk, and the parcel travels on the roof to another village. Every village you bring something to gives the van a small flag.
import { Mesher, THREE } from './engine.js';
import { rng } from './util.js';
const { sin, cos, hypot, abs, max, atan2, round, random } = Math;
const W = [0.98, 0.95, 0.88], WOOD = [0.66, 0.47, 0.31], DARK = [0.46, 0.31, 0.22], CARD = [0.84, 0.66, 0.45], STRING = [0.90, 0.34, 0.28], GOLD = [0.98, 0.76, 0.30];
export const FLAGS = [[0.93, 0.38, 0.32], [0.98, 0.78, 0.34], [0.30, 0.60, 0.66], [0.97, 0.94, 0.86], [0.90, 0.56, 0.66], [0.40, 0.56, 0.82], [0.56, 0.72, 0.42], [0.70, 0.54, 0.80]];
const GOODS = { kalliste: 'a tin of blue paint', limonia: 'a crate of lemons', varka: 'a basket of sardines', rodini: 'six jars of rose jam', petra: 'a wheel of cheese', levanda: 'lavender soap', elia: 'a can of olive oil', armira: 'a mended fishing net', karouza: 'a box of toffee apples', almyra: 'a sack of sea salt', selini: 'a bundle of love letters', pyrgos: 'mountain honey', kerames: 'a very fragile jug', platanos: 'a walnut cake', aeria: 'beeswax candles', xysta: 'an embroidered cushion', asteri: 'a map of the stars' };
const WHO = ['w_fox', 'w_bear', 'w_bunny', 'w_pig', 'w_dog', 'w_koala', 'w_duck', 'w_frog', 'w_hedgehog'];

function parcel(m, x, y, z, w, h, d, r = 0, col = CARD) { m.push(x, y + h / 2, z, r); m.rounded(0, 0, 0, w, h, d, 0.025, col, 9, 0.9); m.box(0, 0, 0, w + 0.012, h + 0.012, 0.035, STRING, 0, 0.3); m.box(0, 0, 0, 0.035, h + 0.012, d + 0.012, STRING, 0, 0.3); for (const s of [1, -1]) m.ball(s * 0.055, h / 2 + 0.03, 0, 0.055, 0.028, 0.03, STRING, 0, 0.5, [0, 0, s * 0.35], 8); m.box(w * 0.27, h / 2 + 0.008, d * 0.24, w * 0.26, 0.006, d * 0.24, W, 0, 0.5); m.pop(); }
function stand(c) {
  const m = new Mesher(); m.split = true; m.box(0, 0.44, 0.15, 1.9, 0.96, 0.6, WOOD, 9, 0.9); m.box(0, 0.95, 0.15, 2.1, 0.07, 0.78, DARK, 9, 0.9); for (let i = 0; i < 6; i++) m.box(-0.8 + i * 0.32, 0.46, 0.462, 0.27, 0.78, 0.03, i & 1 ? W : c, 9, 0.6);
  for (const s of [1, -1]) { m.cyl(s * 0.98, 1.2, 0.46, 0.035, 0.035, 2.4, W, 9, 0.7, undefined, 8); m.cyl(s * 0.98, 1.3, -0.72, 0.035, 0.035, 2.6, W, 9, 0.7, undefined, 8); }
  for (let i = 0; i < 8; i++) { const x = -0.98 + i * 0.28, k = i & 1 ? W : c; m.box(x, 2.49, -0.12, 0.282, 0.035, 1.5, k, 6, 0.8, [0.15, 0, 0]); m.begin(3); m.extrude(x, 2.37, 0.60, [[-0.14, 0], [0.14, 0], [0.14, -0.14], [0, -0.22], [-0.14, -0.14]], 0.02, k, 6, 0.6); m.end(); }
  /* the sign: a letter with a red seal */ m.push(0, 2.86, 0.30, 0, -0.06); m.rounded(0, 0, 0, 0.84, 0.54, 0.06, 0.03, W, 9, 1); for (const s of [1, -1]) m.box(s * 0.20, 0.075, 0.034, 0.46, 0.025, 0.012, DARK, 0, 0, [0, 0, s * 0.50]); m.ball(0, -0.03, 0.04, 0.07, 0.07, 0.025, STRING, 0, 0.6, undefined, 12); for (const s of [1, -1]) m.cyl(s * 0.3, -0.34, -0.02, 0.02, 0.02, 0.3, DARK, 9, 0.5, undefined, 6); m.pop();
  parcel(m, -0.55, 0.985, 0.1, 0.5, 0.3, 0.38, 0.2); parcel(m, -0.5, 1.285, 0.1, 0.32, 0.2, 0.28, -0.25, [0.72, 0.80, 0.80]); parcel(m, 0.62, 0.985, 0.12, 0.38, 0.22, 0.3, -0.2, [0.93, 0.80, 0.62]); m.cyl(0.12, 1.0, 0.2, 0.05, 0.07, 0.03, GOLD, 7, 0.6, undefined, 12); m.ball(0.12, 1.02, 0.2, 0.06, 0.055, 0.06, GOLD, 7, 0.7, undefined, 12); m.ball(0.12, 1.085, 0.2, 0.014, 0.014, 0.014, DARK, 0, 0.4, undefined, 7);
  parcel(m, 1.42, 0.0, 0.05, 0.62, 0.48, 0.5, 0.15); parcel(m, 1.38, 0.48, 0.02, 0.42, 0.26, 0.36, -0.3, [0.93, 0.80, 0.62]); parcel(m, -1.40, 0.0, 0.2, 0.5, 0.36, 0.44, -0.3, [0.72, 0.80, 0.80]); return m.build();
}
export function placeErrands(world, put) {
  const R = rng(52), list = (world.errands = []), extra = (world.extras ||= []); const free = (x, z, r) => !world.solidsNear(x, z).some((o) => hypot(o.x - x, o.z - z) < (o.r ?? max(o.hw, o.hd) * 1.15) + r) && !world.plants.some((p) => p[0] !== 'sill' && abs(p[1] - x) < 6 && hypot(p[1] - x, p[3] - z) < r + 0.5 + p[4] * (p[0] === 'geranium' ? 0.2 : p[0] === 'bougain' ? 1.5 : 0.7));
  world.villages.forEach((v, n) => { const r = v.road; let best = null, top = 1e9; for (let o = -60; o <= 60; o++) for (const s of [1, -1]) for (const u of [6.7, 7.4, 8.2, 9.2]) { const i = ((v.i + o) % r.n + r.n) % r.n, [tx, tz] = r.tan(i), x = r.x[i] - tz * u * s, z = r.z[i] + tx * u * s, y = world.heightAt(x, z); if (abs(y - r.y[i]) > 0.8 || world.roadDistAt(x, z) < 6.2 || world.laneDistAt(x, z) < 2.9 || world.crossings.some((c) => hypot(c.x - x, c.z - z) < 9.5)) continue; let lo = y, hi = y; for (const [a, b] of [[1.3, 0.5], [-1.3, 0.5], [1.3, -1], [-1.3, -1]]) { const h = world.heightAt(x + tx * a - tz * s * b, z + tz * a + tx * s * b); lo = Math.min(lo, h); hi = max(hi, h); } if (hi - lo > 0.6 || !free(x, z, 1.7)) continue; const t = abs(o) + u * 3 + (hi - lo) * 40; if (t < top) { top = t; best = { x, z, y: lo, rot: atan2(tz * s, -tx * s), i }; } }
    if (!best) return; const { x, z, y, rot } = best; put(stand(FLAGS[n % FLAGS.length]), x, y, z, rot); world.addSolid({ x, z, hw: 1.7, hd: 0.85, rot }); world.lights.push([x, z, 0.5, 4]); extra.push([WHO[(R() * WHO.length) | 0], x - sin(rot) * 0.85, z - cos(rot) * 0.85, rot, 1.14]); list.push({ v, n, ...best, good: GOODS[v.id] }); });
}
/** What the van carries: the parcel on its two boards, and the row of flags along the roof rail. */
function load() { const m = new Mesher(); for (const z of [-1.02, -1.36]) m.box(0, 2.475, z, 1.84, 0.035, 0.11, WOOD, 9, 0.7); parcel(m, 0.1, 2.49, -1.18, 0.74, 0.42, 0.56, 0.08); for (const z of [-1.02, -1.36]) m.box(0.1, 2.715, z, 0.79, 0.44, 0.03, DARK, 9, 0.3); return m.build(); }
function flags(N) { const m = new Mesher(); for (let i = 0; i < N; i++) { const s = i & 1 ? 1 : -1, z = 0.80 - (i >> 1) * 0.262; m.push(0.875 * s, 2.44, z, Math.PI / 2).begin(3); m.extrude(0, 0, -0.008, [[-0.085, 0], [0.085, 0], [0, -0.19]], 0.012, FLAGS[i % FLAGS.length], 6, 0.5); m.end().pop(); } return m.build(); }

export class Errands {
  constructor(world, ui, van, sound) {
    this.world = world; this.ui = ui; this.sound = sound; this.list = world.errands || []; this.load = null; this.offer = null; this.told = 0; try { this.done = new Set(JSON.parse(localStorage.getItem('meltemi-flags') || '[]')); } catch { this.done = new Set(); }
    this.box = van.add(load()); this.box.visible = false; const g = flags(world.villages.length); this.per = g.index.count / world.villages.length; this.row = van.add(g, undefined, THREE.DoubleSide); this.hang();
  }
  hang() { const n = this.done.size; this.row.visible = n > 0; this.row.geometry.setDrawRange(0, n * this.per); }
  look(d, key, far) {
    if (this.load) { this.offer = null; const q = this.load.to; if (abs(d.v) < 10 && (hypot(q.x - d.x, q.z - d.z) < 26 || hypot(q.v.x - d.x, q.v.z - d.z) < 26)) return this.give(d); return false; }
    let best = null, near = null; for (const q of this.list) { const l = hypot(q.x - d.x, q.z - d.z); if (l < 12 && abs(d.v) < 1.2) best = q; if (l < 20) near = q; }
    if (best && best !== this.offer && best !== this.last) { const fresh = this.list.filter((q) => q !== best && !this.done.has(q.v.id)), from = (fresh.length ? fresh : this.list.filter((q) => q !== best)).map((q) => [hypot(q.x - best.x, q.z - best.z), q]).filter((q) => q[0] > 260).sort((a, b) => a[0] - b[0]).slice(0, 4); this.to = from[(random() * from.length) | 0][1]; this.ui.hint(`Take ${best.good} to ${this.to.v.name}? ${key}`, 7); }
    else if (near && near !== this.seen && !best && !this.done.size && this.told < 4 && !d.auto) { this.told++; this.ui.hint('A parcel stand. Stop beside it if you like to run an errand.', 4); }
    this.seen = near; if (!near) this.last = null; this.offer = best && best !== this.last ? best : null; return false;
  }
  take() { const q = this.offer; this.load = { from: q, to: this.to, good: q.good }; this.offer = null; this.box.visible = true; this.ding([523, 659, 784]); return this.to.v; }
  give() { const { to, good } = this.load, first = !this.done.has(to.v.id); this.load = null; this.box.visible = false; this.last = to; if (first) { this.done.add(to.v.id); try { localStorage.setItem('meltemi-flags', JSON.stringify([...this.done])); } catch { /* private window */ } } this.hang(); const n = this.done.size, all = this.world.villages.length; this.ui.toast('Delivered', `${good}, for ${to.v.name}`, first ? (n === all ? 'A flag from every village. What a van!' : `${to.v.name} gives you a flag for the van: ${n} of ${all}`) : 'They were already waiting for you'); this.ding([523, 659, 784, 1047]); return true; }
  ding(list) { const s = this.sound; if (!s.c || !s.on) return; list.forEach((f, i) => s.tone(f, s.c.currentTime + i * 0.11, 0.5, 0.09, 'triangle', s.out)); }
}
