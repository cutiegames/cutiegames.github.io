// What the creatures say. Every voice is a small throat: a buzzing string, two resonances for the mouth, a breath that opens and closes.
// They come from where the creature stands: quieter and duller far away, left or right of the camera.
import { clamp } from './util.js';

const R = Math.random, pick = (a, b) => a + R() * (b - a);
export class Voices {
  constructor(sound) { this.s = sound; this.free = 0; this.last = {}; }
  /** kind, how far away in metres, -1 left to 1 right, loudness */
  say(kind, far, pan, k = 1) {
    const c = this.s.c; if (!c || c.state !== 'running') return; const t = c.currentTime, reach = { cow: 95, donkey: 110, gull: 110, dog: 90, horn: 120, owl: 150, frog: 130, stork: 120 }[kind] || 62, near = clamp(1.04 - far / reach, 0, 1); if (near < 0.03) return;
    const gap = { bell: 0.07, hello: 0.35, flap: 0.25 }[kind] || 0.16; if (t < this.free || t - (this.last[kind] || 0) < gap) return; this.free = t + 0.03; this.last[kind] = t;
    const end = c.createGain(), dull = c.createBiquadFilter(), side = c.createStereoPanner?.(); end.gain.value = near * near * k * 0.9; dull.type = 'lowpass'; dull.frequency.value = 900 + 7600 * near * near; end.connect(dull); if (side) { side.pan.value = clamp(pan, -1, 1) * 0.8; dull.connect(side).connect(this.s.out); } else dull.connect(this.s.out);
    this[kind]?.(t + 0.01, end); setTimeout(() => { end.disconnect(); dull.disconnect(); side?.disconnect(); }, 5000);
  }
  /** pitch: [time share, hertz] points; mouth: [hertz, sharpness, share] resonances; shake: [times a second, depth] */
  throat(t, len, pitch, mouth, vol, end, { type = 'sawtooth', shake, open = 0.05, close = 0.4, breath = 0 } = {}) {
    const c = this.s.c, o = c.createOscillator(), g = c.createGain(); o.type = type; pitch.forEach(([a, f], i) => (i ? o.frequency.linearRampToValueAtTime(f, t + a * len) : o.frequency.setValueAtTime(f, t)));
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + open * len + 0.006); g.gain.setValueAtTime(vol, t + len * (1 - close)); g.gain.exponentialRampToValueAtTime(vol * 0.01, t + len);
    if (shake) { const l = c.createOscillator(), a = c.createGain(), b = c.createGain(); l.frequency.value = shake[0]; a.gain.value = pitch[0][1] * shake[1]; b.gain.value = vol * 0.45; l.connect(a).connect(o.frequency); l.connect(b).connect(g.gain); l.start(t); l.stop(t + len); }
    for (const [f, q, m, to] of mouth) { const b = c.createBiquadFilter(), w = c.createGain(); b.type = 'bandpass'; b.Q.value = q; b.frequency.setValueAtTime(f, t); if (to) { b.frequency.linearRampToValueAtTime(to, t + len * 0.45); b.frequency.linearRampToValueAtTime(f * 0.9, t + len); } w.gain.value = m; o.connect(b).connect(w).connect(g); if (breath) { const n = c.createBufferSource(), v = c.createGain(); n.buffer = this.s.noise; v.gain.value = breath; n.connect(v).connect(b); n.start(t, R() * 2, len); } }
    g.connect(end); o.start(t); o.stop(t + len + 0.02);
  }
  sheep(t, end) { const f = pick(215, 330), n = pick(0.55, 0.95); this.throat(t, n, [[0, f * 0.92], [0.2, f * 1.06], [1, f * 0.88]], [[720, 4, 1.3], [1550, 6, 0.9], [2700, 6, 0.3]], 0.20, end, { shake: [pick(6.5, 8.5), 0.045], open: 0.1 }); }
  goat(t, end) { const f = pick(330, 470), n = pick(0.45, 0.8); this.throat(t, n, [[0, f], [0.15, f * 1.1], [1, f * 0.86]], [[950, 4, 1.2], [2050, 6, 0.9]], 0.17, end, { shake: [pick(10, 13), 0.06], open: 0.06 }); }
  seal(t, end) { let a = t; for (let i = 0, n = 1 + (R() * 3 | 0); i < n; i++) { const f = pick(175, 235), l = pick(0.32, 0.6); this.throat(a, l, [[0, f * 0.8], [0.3, f * 1.12], [1, f * 0.7]], [[520, 3, 1.5, 700], [1250, 4, 0.7]], 0.22, end, { breath: 0.45, shake: [24, 0.07], open: 0.08, close: 0.4 }); a += l + pick(0.08, 0.2); } }
  sealpuff(t, end) { const c = this.s.c, n = c.createBufferSource(), b = c.createBiquadFilter(), g = c.createGain(); n.buffer = this.s.noise; b.type = 'bandpass'; b.frequency.setValueAtTime(1500, t); b.frequency.exponentialRampToValueAtTime(600, t + 0.4); b.Q.value = 0.8; g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.16, t + 0.03); g.gain.exponentialRampToValueAtTime(0.0005, t + 0.45); n.connect(b).connect(g).connect(end); n.start(t, R() * 0.5); n.stop(t + 0.5); }
  /** no voice at all: the two halves of the bill beaten together */
  stork(t, end) { const c = this.s.c; let a = t, gap = pick(0.085, 0.10); for (let i = 0; i < 15; i++) { for (const [f, v] of [[pick(980, 1080), 0.10], [pick(1900, 2150), 0.05]]) { const o = c.createOscillator(), g = c.createGain(); o.type = 'triangle'; o.frequency.setValueAtTime(f, a); o.frequency.exponentialRampToValueAtTime(f * 0.6, a + 0.03); g.gain.setValueAtTime(v * (0.6 + 0.4 * Math.sin(i / 15 * Math.PI)), a); g.gain.exponentialRampToValueAtTime(0.0005, a + 0.035); o.connect(g).connect(end); o.start(a); o.stop(a + 0.04); } a += gap; gap = Math.max(0.048, gap * 0.94); } }
  brown(t, end) { this.goat(t, end); }
  cow(t, end) { const f = pick(98, 128), n = pick(1.2, 1.8); this.throat(t, n, [[0, f * 0.9], [0.35, f * 1.28], [0.75, f * 1.2], [1, f * 0.8]], [[330, 3, 1.5, 560], [900, 5, 0.6]], 0.30, end, { open: 0.25, close: 0.35 }); }
  donkey(t, end) { let a = t; for (let i = 0, n = 3 + (R() * 2 | 0); i < n; i++) { this.throat(a, 0.30, [[0, 470], [1, 560]], [[1200, 4, 1], [2300, 5, 0.6]], 0.13, end, { breath: 0.5 }); this.throat(a + 0.36, 0.42, [[0, 215], [1, 165]], [[700, 3, 1.4], [1500, 5, 0.6]], 0.20, end, { shake: [22, 0.05] }); a += 0.88; } }
  piggy(t, end) { let a = t; for (let i = 0, n = 2 + (R() * 3 | 0); i < n; i++) { this.throat(a, 0.13, [[0, 92], [1, 70]], [[480, 3, 1.6], [1300, 4, 0.8]], 0.26, end, { breath: 0.8, shake: [38, 0.1] }); a += pick(0.17, 0.3); } }
  dog(t, end) { let a = t; for (let i = 0, n = 1 + (R() * 3 | 0); i < n; i++) { const f = pick(400, 480); this.throat(a, 0.13, [[0, f * 0.8], [0.25, f * 1.2], [1, f * 0.55]], [[850, 2.5, 1.5], [1700, 4, 0.8]], 0.21, end, { breath: 0.5, open: 0.02, close: 0.6 }); a += pick(0.2, 0.32); } }
  cat(t, end) { const f = pick(480, 640), n = pick(0.38, 0.7); this.throat(t, n, [[0, f * 0.85], [0.35, f * 1.25], [1, f * 0.78]], [[850, 4, 1.2, 1650], [2500, 6, 0.5]], 0.24, end, { open: 0.18, close: 0.45 }); }
  hen(t, end) { let a = t; const n = 2 + (R() * 4 | 0); for (let i = 0; i < n; i++) { const f = pick(380, 460); this.throat(a, 0.07, [[0, f * 1.15], [1, f * 0.8]], [[1150, 4, 1.3], [2300, 5, 0.6]], 0.14, end, { open: 0.02 }); a += pick(0.13, 0.26); } if (R() < 0.3) this.throat(a, 0.32, [[0, 420], [0.5, 690], [1, 520]], [[1300, 4, 1.3], [2400, 5, 0.5]], 0.13, end); }
  duck(t, end) { let a = t; for (let i = 0, n = 2 + (R() * 3 | 0); i < n; i++) { const f = pick(225, 275) * (1 - i * 0.04); this.throat(a, 0.15, [[0, f], [1, f * 0.82]], [[1150, 5, 1.5], [2500, 6, 0.9]], 0.20 * (1 - i * 0.12), end, { open: 0.03 }); a += 0.2; } }
  swan(t, end) { this.throat(t, 0.34, [[0, 300], [0.5, 350], [1, 280]], [[800, 5, 1.4], [1700, 6, 0.7]], 0.15, end, { breath: 0.2 }); }
  gull(t, end) { let a = t; const f = pick(980, 1250); for (let i = 0, n = 2 + (R() * 4 | 0); i < n; i++) { this.throat(a, 0.26, [[0, f * 0.8], [0.2, f * 1.12], [1, f * 0.72]], [[1700, 3, 1.1], [3100, 5, 0.5]], 0.11, end, { open: 0.06, close: 0.5 }); a += pick(0.24, 0.34); } }
  dove(t, end) { const f = pick(390, 460); for (const [a, l, k] of [[0, 0.22, 0.9], [0.27, 0.42, 1.12], [0.74, 0.26, 0.95]]) this.s.tone(f * k, t + a, l, 0.05, 'sine', end, f * k * 0.9); }
  sparrow(t, end) { let a = t; for (let i = 0, n = 2 + (R() * 5 | 0); i < n; i++) { const f = pick(3000, 4300); this.s.tone(f, a, 0.07, 0.030, 'sine', end, f * pick(0.72, 1.3)); a += pick(0.07, 0.17); } }
  owl(t, end) { const f = pick(330, 390); for (const [a, l, v] of [[0, 0.42, 0.10], [0.95, 0.16, 0.06], [1.18, 0.16, 0.06], [1.42, 0.62, 0.11]]) this.s.tone(f, t + a, l, v, 'sine', end, f * 0.93); }
  frog(t, end) { const f = pick(120, 210), n = 1 + (R() * 3 | 0); let a = t; for (let i = 0; i < n; i++) { this.throat(a, 0.20, [[0, f], [0.6, f * 1.25], [1, f * 1.1]], [[760, 6, 1.5, 1050], [1900, 7, 0.6]], 0.13, end, { shake: [pick(34, 44), 0.05], open: 0.15 }); a += 0.28; } }
  horn(t, end) { const f = pick(330, 470); for (const [a, l] of R() < 0.5 ? [[0, 0.12], [0.18, 0.3]] : [[0, 0.32]]) for (const k of [1, 1.26]) this.s.tone(f * k, t + a, l, 0.05, 'square', end); }
  flap(t, end) { const c = this.s.c; for (let i = 0; i < 9; i++) { const n = c.createBufferSource(), b = c.createBiquadFilter(), g = c.createGain(), a = t + i * 0.062 + R() * 0.02; n.buffer = this.s.noise; b.type = 'bandpass'; b.frequency.value = 700 + R() * 600; b.Q.value = 0.8; g.gain.setValueAtTime(0.0001, a); g.gain.exponentialRampToValueAtTime(0.6 * (1 - i * 0.09), a + 0.012); g.gain.exponentialRampToValueAtTime(0.0002, a + 0.05); n.connect(b).connect(g).connect(end); n.start(a, R() * 2, 0.07); } }
  bell(t, end) { const f = pick(0.86, 1.2); for (const [h, v, l] of [[640, 0.055, 0.5], [1010, 0.035, 0.34], [1720, 0.022, 0.2]]) this.s.tone(h * f, t, l, v, 'triangle', end); }
  /** The villagers have a language of their own. */
  hello(t, end) { let a = t; const f = pick(260, 520), n = 2 + (R() * 3 | 0); for (let i = 0; i < n; i++) { const p = f * pick(0.88, 1.2) * (i === n - 1 ? 1.18 : 1), m = pick(480, 950); this.throat(a, 0.11, [[0, p], [1, p * pick(0.92, 1.12)]], [[m, 4, 1.4, m * pick(1.1, 1.9)], [2100, 6, 0.4]], 0.17, end, { type: 'square', open: 0.1 }); a += pick(0.11, 0.15); } }
}
