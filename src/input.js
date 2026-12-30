// Keyboard, any game controller, and touch: whatever was used last leads.
import { clamp } from './util.js';
const dead = (v, d = 0.14) => (Math.abs(v) < d ? 0 : ((Math.abs(v) - d) / (1 - d)) * Math.sign(v));
// How far the wheel follows the stick (0 to 1 both ways): close to straight, so a quarter push is a slight bend and the rim is full lock.
export const wheelFor = (m) => Math.pow(clamp(m, 0, 1), 1.12);
export class Input {
  constructor() {
    this.keys = new Set(); this.hits = new Set(); this.mode = matchMedia('(pointer: coarse)').matches ? 'touch' : 'keys'; this.prev = []; this.touch = { steer: 0, gas: 0, brake: 0 }; this.look = [0, 0]; this.drag = null; this.padName = ''; this.onMode = () => {};
    addEventListener('keydown', (e) => { if (e.ctrlKey || e.metaKey || e.altKey) return; if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab'].includes(e.code)) e.preventDefault(); if (!e.repeat) this.hits.add(e.code); this.keys.add(e.code); this.setMode('keys'); }); addEventListener('keyup', (e) => this.keys.delete(e.code)); addEventListener('blur', () => this.keys.clear());
    addEventListener('gamepadconnected', (e) => { this.setMode('pad', e.gamepad); this.joined = true; }); addEventListener('gamepaddisconnected', () => { this.setMode('keys'); this.left = true; });
  }
  setMode(m, pad) { if (pad) this.padName = pad.id; if (m !== this.mode) { this.mode = m; this.onMode(m); } }
  bindLook(el) { el.addEventListener('pointerdown', (e) => { if (e.pointerType === 'mouse' || e.target === el) this.drag = [e.clientX, e.clientY, e.pointerId]; }); addEventListener('pointermove', (e) => { if (!this.drag || e.pointerId !== this.drag[2]) return; this.look[0] += (e.clientX - this.drag[0]) * 0.006; this.look[1] += (e.clientY - this.drag[1]) * 0.004; this.drag[0] = e.clientX; this.drag[1] = e.clientY; }); const up = (e) => { if (this.drag && e.pointerId === this.drag[2]) this.drag = null; }; addEventListener('pointerup', up); addEventListener('pointercancel', up); }
  rumble(k, ms = 120) { const p = this.pad; try { p?.vibrationActuator?.playEffect?.('dual-rumble', { duration: ms, strongMagnitude: clamp(k, 0, 1), weakMagnitude: clamp(k * 0.7, 0, 1) })?.catch?.(() => {}); } catch { /* not every pad can */ } }
  // Some pads only ever report "nothing" or "all the way". Then the stick is treated like a key, so the wheel still winds up bit by bit.
  study(x) { const a = Math.abs(x), L = (this.log ||= { bins: Array(21).fill(0), part: 0, full: 0, was: 0 }); L.bins[Math.min(20, Math.round(a * 20))]++; if (a > 0.12 && a < 0.9) L.part++; if (a > 0.97 && L.was <= 0.97) L.full++; L.was = a; this.blunt = L.full >= 4 && L.part < 2; }
  read() {
    const K = (...c) => c.some((k) => this.keys.has(k)), H = (...c) => c.some((k) => this.hits.has(k)), o = { steer: (K('KeyA', 'ArrowLeft') ? 1 : 0) - (K('KeyD', 'ArrowRight') ? 1 : 0), gas: K('KeyW', 'ArrowUp') ? 1 : 0, brake: K('KeyS', 'ArrowDown') ? 1 : 0, hand: K('Space') ? 1 : 0, lookX: 0, lookY: 0, horn: H('KeyH'), camera: H('KeyC'), hour: H('KeyT'), auto: H('KeyF'), reset: H('KeyR'), pause: H('Escape', 'KeyP'), paint: H('KeyV'), music: H('KeyM'), map: H('KeyG', 'Tab'), ok: H('Enter', 'Space'), photo: H('KeyO'), up: H('ArrowUp', 'KeyW'), down: H('ArrowDown', 'KeyS'), leftHit: H('ArrowLeft', 'KeyA'), rightHit: H('ArrowRight', 'KeyD') };
    this.hits.clear(); let pads = []; try { pads = [...(navigator.getGamepads?.() || [])].filter((p) => p && p.connected); } catch { /* blocked inside some frames */ }
    // the pad that was touched last leads; until then one with the standard layout (some computers list a second, silent one)
    const good = pads.filter((p) => p.axes.length >= 2 && p.buttons.length >= 8), rest = (this.at0 ||= {}), busy = (p) => Math.abs(p.axes[0] - (rest[p.index] ??= Math.abs(p.axes[0]) < 0.3 || Math.abs(p.axes[0]) > 1 ? p.axes[0] : 0)) > 0.06 || p.buttons.some((q) => q.pressed), std1 = (l) => l.find((p) => p.mapping === 'standard') || l[0], now = good.find((p) => p.index === this.lead);
    if (!now || !busy(now)) { const q = std1(good.filter(busy)); if (q) this.lead = q.index; } const pad = (this.pad = good.find((p) => p.index === this.lead) || std1(good)); this.raw = null;
    if (pad) {
      const b = (i) => pad.buttons[i]?.value || 0, on = (i) => !!pad.buttons[i]?.pressed, hit = (i) => on(i) && !this.prev[i], std = pad.mapping === 'standard';
      const x0 = pad.axes[0] || 0, ax = dead(x0, 0.055); let lx, ly, rt, lt; if (std) { lx = dead(pad.axes[2] || 0); ly = dead(pad.axes[3] || 0); rt = b(7); lt = b(6); } else { // DirectInput-style layouts: triggers share an axis or are plain buttons
        const a = pad.axes; lx = dead(a.length > 4 ? a[3] : a[2] || 0); ly = dead(a.length > 4 ? a[4] : a[3] || 0); rt = Math.max(b(7), 0); lt = Math.max(b(6), 0); if (a.length > 5) { const T = (v, k) => { this.rest ||= {}; if (v !== 0) this.rest[k] = 1; return this.rest[k] ? (v + 1) / 2 : 0; }; rt = Math.max(rt, T(a[5], 5)); lt = Math.max(lt, T(a[2], 2)); } }
      this.study(x0); if (Math.abs(ax) > 0.02 || rt > 0.2 || lt > 0.2 || pad.buttons.some((q) => q.pressed)) this.setMode('pad', pad);
      if (this.mode === 'pad') { const s = Math.sign(ax) * wheelFor(Math.abs(ax) * 1.05); if (s) { o.stick = !this.blunt; o.steer = -s; } else o.stick = !o.steer; this.raw = { x: x0, name: pad.id, blunt: this.blunt };
        o.gas = Math.max(o.gas, rt > 0.04 ? rt : 0, on(0) ? 1 : 0); o.brake = Math.max(o.brake, lt > 0.04 ? lt : 0, on(2) ? 1 : 0); o.hand = Math.max(o.hand, on(5) ? 1 : 0); o.lookX = lx; o.lookY = ly; o.horn ||= hit(1) || hit(10); o.camera ||= hit(3); o.auto ||= hit(4); o.pause ||= hit(9); o.reset ||= hit(8); o.hour ||= hit(12); o.paint ||= hit(13); o.photo ||= hit(11); o.map ||= hit(14) || hit(15); o.ok ||= hit(0) || hit(9); const y = pad.axes[1] || 0, was = this.py || 0, xh = pad.axes[0] || 0, wx = this.pxx || 0; o.up ||= hit(12) || (y < -0.6 && was >= -0.6); o.down ||= hit(13) || (y > 0.6 && was <= 0.6); o.leftHit ||= hit(14) || (xh < -0.6 && wx >= -0.6); o.rightHit ||= hit(15) || (xh > 0.6 && wx <= 0.6); this.py = y; this.pxx = xh; o.back = hit(1); }
      this.prev = pad.buttons.map((q) => q.pressed); }
    if (this.mode === 'touch') { o.steer = this.touch.steer || o.steer; o.gas = Math.max(o.gas, this.touch.gas); o.brake = Math.max(o.brake, this.touch.brake); }
    return o;
  }
}
