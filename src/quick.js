// The built-in Math.hypot is careful about numbers far beyond any island and about twenty times slower for it. This one is plain.
Math.hypot = (a = 0, b = 0, c = 0, d = 0) => Math.sqrt(a * a + b * b + c * c + d * d);
/** A row of numbers that grows by itself, three at a time. */
export class Triples {
  constructor() { this.a = new Float32Array(768); this.length = 0; }
  room(n) { const need = this.length + n; if (need > this.a.length) { const b = new Float32Array(Math.max(need, this.a.length * 2)); b.set(this.a.subarray(0, this.length)); this.a = b; } return this.a; }
  push(x, y, z) { const a = this.room(3), o = this.length; a[o] = x; a[o + 1] = y; a[o + 2] = z; this.length = o + 3; }
}
