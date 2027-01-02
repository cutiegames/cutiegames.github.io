// The postcard album: a small picture is taken on every first visit, and kept in this browser only.
const $ = (q) => document.querySelector(q), W = 420, H = 280;
export class Album {
  constructor(world, ui, canvas) {
    this.ui = ui; this.canvas = canvas; this.open = false; this.cards = [...world.villages, { id: 'lookout', name: 'The lookout', sub: 'the top of the island', x: world.lookout.x, z: world.lookout.z }, ...(world.sights || []).filter((q) => !q.id.startsWith('run-'))]; this.pics = {}; this.y = (c) => c.plaza?.y ?? world.heightAt(c.x, c.z);
    for (const c of this.cards) try { const p = localStorage.getItem('meltemi-pic-' + c.id); if (p?.startsWith('data:image/')) this.pics[c.id] = p; } catch { /* private window */ }
    ui.total = this.cards.length; ui.cards(); this.list = $('#pages'); this.list.addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) { if (+b.dataset.i === this.sel) this.go(); else this.pick(+b.dataset.i); } }); this.sel = 0;
  }
  /** A visit: if there is no picture of this place yet, look out for a good moment. */
  visit(id) { const c = this.cards.find((q) => q.id === id); if (c && !this.pics[id] && this.want?.c !== c) this.want = { c, t: 0 }; }
  /** Called straight after a picture was drawn, while it is still there to be copied. */
  update(dt, cam) {
    const w = this.want; if (!w || this.busy) return; w.t += dt; w.n = (w.n || 0) + 1; if (w.n % 6) return; const e = cam.matrixWorldInverse.elements, { x, z } = w.c.plaza || w.c, y = this.y(w.c) + 4, vx = e[0] * x + e[4] * y + e[8] * z + e[12], vy = e[1] * x + e[5] * y + e[9] * z + e[13], far = -(e[2] * x + e[6] * y + e[10] * z + e[14]);
    const d = Math.hypot(vx, far), good = far > 14 && d < 75 && Math.abs(vx) < far * 0.5 && Math.abs(vy) < far * 0.45; if (w.t < 1.2 || !good && w.t < 9) return; if (!good && d > 160) { this.want = null; return; } if (!good && w.t < 30 && d < 75) return;
    this.want = null; this.busy = true; const c = w.c, from = this.canvas, k = Math.min(from.width / W, from.height / H) * 0.94, sw = Math.round(W * k), sh = Math.round(H * k);
    createImageBitmap(from, Math.round((from.width - sw) / 2), Math.round((from.height - sh) * 0.36), sw, sh, { resizeWidth: W, resizeHeight: H, resizeQuality: 'medium' }).then((b) => { const p = document.createElement('canvas'); p.width = W; p.height = H; p.getContext('2d').drawImage(b, 0, 0); b.close(); const u = p.toDataURL('image/jpeg', 0.84); this.pics[c.id] = u; try { localStorage.setItem('meltemi-pic-' + c.id, u); } catch { /* no room: it stays for today */ } this.show(c, u); }).catch(() => {}).then(() => { this.busy = false; });
  }
  show(c, u) { const s = $('#snap'); s.querySelector('img').src = u; s.querySelector('b').textContent = c.name; s.hidden = false; void s.offsetWidth; s.classList.remove('off'); clearTimeout(this.timer); this.timer = setTimeout(() => s.classList.add('off'), 5200); }
  toggle(on = !this.open) {
    this.open = on; $('#album').hidden = !on; if (!on) { this.list.textContent = ''; return; } const got = this.ui.got; $('#acount').textContent = `${this.cards.filter((c) => got.has(c.id)).length} of ${this.cards.length}`; this.list.textContent = '';
    this.cards.forEach((c, i) => { const b = document.createElement('button'), n = document.createElement('b'), have = got.has(c.id); b.dataset.i = i; n.textContent = c.name; if (this.pics[c.id]) { const p = document.createElement('img'); p.src = this.pics[c.id]; p.alt = ''; b.append(p); } else { const s = document.createElement('i'); s.textContent = have ? 'Drive by again for a picture' : 'Not visited yet'; b.append(s); b.className = 'empty'; } b.append(n); this.list.append(b); }); this.pick(this.sel, true);
  }
  pick(i, still) { const n = this.cards.length, L = this.list.children; this.sel = (i + n) % n; [...L].forEach((b, k) => b.classList.toggle('on', k === this.sel)); $('#asub').textContent = `${this.cards[this.sel].name}: ${this.cards[this.sel].sub}. Choose it again to find it on the map.`; if (!still) L[this.sel].scrollIntoView({ block: 'nearest' }); }
  across() { const L = this.list.children, y = L[0]?.offsetTop; let n = 0; while (n < L.length && L[n].offsetTop === y) n++; return n || 1; }
}
