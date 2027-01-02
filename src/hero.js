// What the five have learnt on the way: experience points, levels, and stars to spend on running, jumping, riding, sailing and flying.
const $ = (s) => document.querySelector(s), { min, max, floor } = Math;
export const SKILLS = [
  ['run', 'Running', 'Everyone runs faster', 'and swims fast too'], ['jump', 'Jumping', 'Higher jumps, for the high blue eyes', 'and can jump again in the air'], ['ride', 'Scooters', 'Faster scooters', 'and they hop twice as high'], ['sail', 'Sailing', 'More speed from the same wind', 'and jump calls a gust'], ['fly', 'Dragons', 'Faster wings', 'and a roar gives a burst of speed'],
];
const RANK = ['Newcomers', 'Strollers', 'Day trippers', 'Pathfinders', 'Islanders', 'Wanderers', 'Deckhands', 'Trailblazers', 'Storytellers', 'Navigators', 'Cloud riders', 'Captains', 'Dragon friends', 'Legends of the island'];
const TOP = 5, need = (l) => 90 + (l - 1) * 12;
export class Hero {
  constructor(team, store, ui, sound) {
    Object.assign(this, { team, store, ui, sound, open: false, sel: 0, road: 0, pops: 0 }); const s = store.get('hero', null) || {}; this.xp = +s.xp || 0; this.once = new Set(s.once || []); for (const [k] of SKILLS) team.skill[k] = min(max(s.skill?.[k] | 0, 0), TOP);
    $('#lvl').addEventListener('click', () => { this.toggle(); $('#lvl').blur(); }); $('#hero').addEventListener('pointerdown', (e) => { if (e.target.id === 'hero') this.toggle(false); }); $('#hclose').addEventListener('click', () => this.toggle(false)); this.bar();
  }
  /** Level, points into it, points it takes. */
  get at() { let l = 1, r = this.xp; while (r >= need(l)) { r -= need(l); l++; } return [l, r, need(l)]; }
  get level() { return this.at[0]; }
  get stars() { let n = this.level - 1; for (const [k] of SKILLS) n -= this.team.skill[k]; return min(n, SKILLS.length * TOP - SKILLS.reduce((a, [k]) => a + this.team.skill[k], 0)); }
  save() { this.store.set('hero', { xp: Math.round(this.xp), once: [...this.once], skill: { ...this.team.skill } }); }
  /** Experience, with a word about what it was for. An id counts only the first time. */
  gain(n, why, id) {
    if (id) { if (this.once.has(id)) return false; this.once.add(id); } const was = this.level; this.xp += n; if (why) this.pop(`+${Math.round(n)}`, why); const now = this.level; this.save(); this.bar(); if (now > was) this.up(now); return true;
  }
  up(l) { const T = this.team; setTimeout(() => { this.ui.toast(`Level ${l}`, RANK[min(floor((l - 1) / 2), RANK.length - 1)], this.stars > 0 ? `A star to spend: ${T.pad?.() ? 'press the left stick' : T.touchy?.() ? 'tap the level' : 'press K'}` : '', 5.5); this.sound.levelUp?.(); const c = this.paints?.find((q) => q.lv === l); if (c) setTimeout(() => this.ui.hint(`A new colour for the van: ${c.name}.`, 5), 2500); T.cheer = T.time(); const b = T.me0; for (let i = 0; i < 5; i++) T.hearts?.(b.x, b.y + 1.6, b.z, 1); if (T.mode === 'foot') for (const m of T.m) if (m.i && m.b.ground) m.leap = 4.6; }, 900); }
  pop(a, b) { const e = document.createElement('div'); e.innerHTML = '<b></b> <span></span>'; e.firstChild.textContent = a; e.lastChild.textContent = b; const box = $('#pops'); box.append(e); while (box.children.length > 4) box.firstChild.remove(); setTimeout(() => e.classList.add('off'), 2600); setTimeout(() => e.remove(), 3400); }
  bar() { const [l, r, n] = this.at, s = this.stars; $('#lvl b').textContent = `Level ${l}`; $('#lvl i').style.width = `${(r / n * 100).toFixed(1)}%`; $('#lvl em').textContent = s > 0 ? '★'.repeat(min(s, 3)) + (s > 3 ? '+' : '') : ''; if (this.open) this.draw(); }
  /** Going about gives a little as well: a point for every stretch of the way. */
  roam(dt, me, on) { if (!on) { this.px = undefined; return; } if (this.px === undefined) { this.px = me.x; this.pz = me.z; return; } const d = Math.hypot(me.x - this.px, me.z - this.pz); this.px = me.x; this.pz = me.z; if (d > 6) return; this.road += d / ({ van: 130, foot: 32, scooter: 90, boat: 60, dragon: 170 }[this.team.mode] || 100); if (this.road >= 5) { this.road -= 5; this.gain(5); } }
  toggle(on = !this.open) { if (on === this.open) return; this.open = on; $('#hero').hidden = !on; if (on) { this.sel = this.stars > 0 ? max(SKILLS.findIndex(([k]) => this.team.skill[k] < TOP), 0) : 0; this.draw(); } }
  rows() { return [...SKILLS.map(([k, name, sub, more]) => ({ k, name, sub: this.team.skill[k] >= 3 ? `${sub}, ${more}` : `${sub}. Three stars: ${more.replace(/^and /, '')}`, n: this.team.skill[k] })), ...(this.quests?.list || []).map((q) => ({ q }))]; }
  draw() {
    const [l, r, n] = this.at, s = this.stars; $('#hl').textContent = `Level ${l}`; $('#hr').textContent = RANK[min(floor((l - 1) / 2), RANK.length - 1)]; $('#hb i').style.width = `${(r / n * 100).toFixed(1)}%`; $('#hx').textContent = `${Math.round(r)} of ${n} points to the next level`; $('#hs').textContent = s > 0 ? `${s} ${s > 1 ? 'stars' : 'star'} to spend` : 'Quests, new places and wild dragons bring points. Every level brings a star.';
    const R = (this.list = this.rows()), ul = $('#skills'), qs = $('#qlist'); ul.innerHTML = qs.innerHTML = ''; R.forEach((w, i) => { const b = document.createElement('button'); b.className = 'row' + (i === this.sel ? ' on' : ''); const a = document.createElement('span'), c = document.createElement('span'); b.append(a, c); if (w.k) { a.innerHTML = '<b></b><small></small>'; a.firstChild.textContent = w.name; a.lastChild.textContent = w.sub; c.textContent = '★'.repeat(w.n) + '☆'.repeat(TOP - w.n); c.className = 'st'; } else { const on = this.quests.on?.q === w.q, m = this.quests.best(w.q); a.innerHTML = '<b></b><small></small>'; a.firstChild.textContent = w.q.title; a.lastChild.textContent = w.q.v.name; c.textContent = on ? 'Under way' : m ? ['', 'Done', 'Done, silver', 'Done, gold'][m] : 'New'; if (on) b.classList.add('now'); } b.addEventListener('click', () => { this.sel = i; this.ok(); }); (w.k ? ul : qs).append(b); });
    document.querySelector('#hero .on')?.scrollIntoView({ block: 'nearest' }); const w = R[this.sel]; $('#hnote').textContent = w.k ? (w.n >= TOP ? 'As good as it gets.' : s > 0 ? 'Press to spend a star here.' : 'No star left for now.') : this.quests.on?.q === w.q ? 'Press to stop this quest.' : 'Press to be shown the way there.';
  }
  ok() { const w = this.list[this.sel]; if (w.k) { if (this.stars > 0 && w.n < TOP) { this.team.skill[w.k]++; this.save(); this.sound.star?.(); this.bar(); } this.draw(); } else if (this.quests.on?.q === w.q) { this.quests.stop(); this.draw(); } else { this.toggle(false); this.quests.lead(w.q); } }
  nav(i) { const n = this.list.length, k = SKILLS.length; if (i.up) this.sel = (this.sel + n - 1) % n; if (i.down) this.sel = (this.sel + 1) % n; if (i.rightHit && this.sel < k) this.sel = k; else if (i.leftHit && this.sel >= k) this.sel = 0; if (i.ok) return this.ok(); if (i.up || i.down || i.leftHit || i.rightHit) this.draw(); }
}
