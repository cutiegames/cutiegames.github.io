import { U } from './engine.js';
import { lerp } from './util.js';
// Hours of the day as palettes. grade: saturation, contrast, god rays
export const HOURS = [
  { name: 'Morning', az: 100, el: 27, sun: [1.05, 0.97, 0.87], shade: [0.70, 0.74, 0.92], air: [0.76, 0.86, 0.90], top: [0.33, 0.60, 0.84], mid: [0.62, 0.81, 0.91], low: [0.95, 0.92, 0.86], glow: 0, grade: [1.07, 0.06, 1.0] },
  { name: 'Midday', az: 215, el: 56, sun: [1.04, 1.01, 0.955], shade: [0.70, 0.76, 0.94], air: [0.70, 0.83, 0.91], top: [0.25, 0.52, 0.81], mid: [0.50, 0.75, 0.90], low: [0.86, 0.93, 0.93], glow: 0, grade: [1.08, 0.08, 0.7] },
  { name: 'Golden hour', az: 262, el: 21, sun: [1.10, 0.92, 0.70], shade: [0.68, 0.67, 0.86], air: [0.93, 0.83, 0.74], top: [0.37, 0.56, 0.79], mid: [0.76, 0.80, 0.83], low: [1.0, 0.86, 0.68], glow: 0.25, grade: [1.07, 0.06, 1.2] },
  { name: 'Dusk', az: 284, el: 9, sun: [0.98, 0.70, 0.62], shade: [0.52, 0.53, 0.77], air: [0.71, 0.62, 0.75], top: [0.23, 0.31, 0.58], mid: [0.60, 0.55, 0.74], low: [1.0, 0.72, 0.60], glow: 1, grade: [1.08, 0.06, 1.1] },
];
const mix = (a, b, t) => (Array.isArray(a) ? a.map((v, i) => lerp(v, b[i], t)) : lerp(a, b, t));
export function setHour(h) { // 0..3, wraps around
  h = ((h % 4) + 4) % 4; const i = h | 0, t = h - i, a = HOURS[i], b = HOURS[(i + 1) % 4], g = (k) => mix(a[k], b[k], t); let bz = b.az; if (bz < a.az - 180) bz += 360;
  const az = (lerp(a.az, bz, t) * Math.PI) / 180, el = (g('el') * Math.PI) / 180; U.uSun.value.set(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el));
  U.uSunCol.value.fromArray(g('sun')); U.uShade.value.fromArray(g('shade')); U.uAir.value.fromArray(g('air')); U.uSkyTop.value.fromArray(g('top')); U.uSkyMid.value.fromArray(g('mid')); U.uSkyLow.value.fromArray(g('low')); U.uGrade.value.fromArray(g('grade')); U.uGlow.value = g('glow');
}
