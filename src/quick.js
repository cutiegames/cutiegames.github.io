// The built-in Math.hypot is careful about numbers far beyond any island and about twenty times slower for it. This one is plain.
Math.hypot = (a = 0, b = 0, c = 0, d = 0) => Math.sqrt(a * a + b * b + c * c + d * d);
/** Long rows that are done with, by size, for the next shape to write in: fresh memory costs more time than the numbers in it. */
const old = new Map();
const fresh = (n) => old.get(n)?.pop() || new Float32Array(n);
export const forget = () => old.clear();
/** A row of numbers that grows by itself, three at a time. */
export class Triples {
  constructor() { this.a = fresh(768); this.length = 0; }
  done() { const a = this.a; if (!old.has(a.length)) old.set(a.length, []); if (old.get(a.length).length < 40) old.get(a.length).push(a); this.a = new Float32Array(0); this.length = 0; }
  room(n) { const need = this.length + n; if (need > this.a.length) { let k = this.a.length || 384; while (k < need) k *= 2; const b = fresh(k); b.set(this.a.subarray(0, this.length)); const a = this.a; if (a.length) { if (!old.has(a.length)) old.set(a.length, []); if (old.get(a.length).length < 40) old.get(a.length).push(a); } this.a = b; } return this.a; }
  push(x, y, z) { const a = this.room(3), o = this.length; a[o] = x; a[o + 1] = y; a[o + 2] = z; this.length = o + 3; }
}
