// The bare land is worked out by a few helpers at once while the graphics driver starts on its paints.
import { NX, NZ, rawRows } from './world.js';
/* global ROWS */
export async function rawLand() {
  const n = Math.min(Math.max((navigator.hardwareConcurrency || 2) - 1, 1), 6); if (n < 2) return rawRows(0, NZ);
  const url = URL.createObjectURL(new Blob([ROWS], { type: 'text/javascript' })), crew = [];
  try {
    const out = [new Float32Array(NX * NZ), new Float32Array(NX * NZ)], size = 32; let next = 0;
    await Promise.all(Array.from({ length: n }, () => new Promise((done, fail) => {
      const w = new Worker(url); crew.push(w); let at = 0; const more = () => { if (next >= NZ) return done(); at = next; next += size; w.postMessage([at, Math.min(next, NZ)]); };
      w.onerror = fail; w.onmessage = (e) => { e.data.forEach((a, k) => out[k].set(a, at * NX)); more(); }; more(); })));
    return out;
  } catch { return rawRows(0, NZ); } finally { crew.forEach((w) => w.terminate()); URL.revokeObjectURL(url); }
}
