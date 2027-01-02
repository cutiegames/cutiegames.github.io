// The friends say a word now and then: about the road, the sea, the clouds, the milk. A small paper bubble over whoever speaks.
import { THREE } from './engine.js';
const { hypot, random, min, max, abs } = Math, V = new THREE.Vector3(), $ = (s) => document.querySelector(s);
// 1 the cat, 2 the dog, 3 the rabbit, 4 the duck
const LINES = {
  van: [[1, 'Wake me when there is fish.'], [1, 'I could live like this.'], [2, 'Wind in the ears! Best seat in the house!'], [2, 'Left! No, right! No, everywhere!'], [3, 'You are watching the road, yes?'], [3, 'Did anyone lock the door at home?'], [4, 'Who packed the sandwiches?'], [4, 'My scarf survived worse roads than this.'], [1, 'Nobody is in a hurry. I like that.'], [2, 'I smell lemons!']],
  fast: [[3, 'This is a camper van! A camper van!'], [2, 'FASTER! Please!'], [4, 'My scarf! Hold my scarf!'], [1, 'Hm. Now I am awake.'], [3, 'I will count to ten. With my eyes shut.']],
  foot: [[2, 'Walkies! All of us! At the same time!'], [1, 'My paws were not made for cobbles.'], [3, 'Stay together, everyone.'], [4, 'In a line, please. Ducks know how.'], [2, 'Race you to that bush!'], [1, 'There is sun on that wall. Just saying.'], [3, 'I packed three maps.'], [4, 'Waddle waddle. Do not laugh.']],
  scooter: [[2, 'Beep beep! I am a dog on a scooter!'], [3, 'Helmets would have been nice.'], [4, 'Coming through!'], [1, 'Finally, some speed without walking.'], [2, 'Look, one paw!']],
  boat: [[4, 'Ah. My kind of road.'], [3, 'Is it meant to lean like this?'], [1, 'Water. On all sides. Wonderful.'], [2, 'Can I bark at the dolphins?'], [4, 'Starboard is the other one, dear.'], [1, 'If somebody catches a fish, I saw it first.']],
  swim: [[4, 'Come in, it is lovely!'], [1, 'I want it written down that I said no.'], [2, 'Splash splash splash!'], [3, 'Something touched my foot!']],
  dragon: [[2, 'WE ARE ON A DRAGON!'], [3, 'I am not looking down. What is down there?'], [4, 'I can fly too, you know. I just choose not to.'], [1, 'Warm scales. Very good dragon.'], [2, 'Do the thing with the fire again!'], [3, 'The van looks like a biscuit from here.']],
  cloud: [[2, 'I licked a cloud!'], [3, 'It is soft. Why is it so soft?'], [4, 'Somebody should fluff this one up.'], [1, 'I would like to nap on that one.'], [2, 'Hello? Hello? Hello?']],
  night: [[3, 'So many stars. I lost count at nine.'], [1, 'My best hours start now.'], [4, 'Bedtime is a suggestion.'], [2, 'Can we make a fire on the beach?']],
  village: [[4, 'They have flowers on everything. Good.'], [1, 'I smell a kitchen.'], [2, 'People! So many people to greet!'], [3, 'Can we stay until the music stops?'], [1, 'That chair has my name on it.']],
  beach: [[2, 'SAND! May I dig? I am digging.'], [4, 'Last one in the water is a goose.'], [1, 'Sand between the toes. Hm. Acceptable.'], [3, 'I will guard the towels.']],
  alone: [[2, 'Wait for me! I am coming!'], [3, 'Do not worry about me. Well, a little.'], [4, 'I know a shortcut!'], [1, 'Go ahead. I will be there by dinner.']],
  back: [[2, 'There you are! I missed you SO much!'], [3, 'I only got lost twice.'], [4, 'I told you I would catch up.'], [1, 'Did you save me a seat?']],
  milk: [[1, 'One bottle would not be missed, would it?'], [3, 'Careful with the steps.'], [4, 'Good morning! Milk! Good morning!']], hens: [[2, 'I have got this one! I have not got this one.'], [4, 'Cousins! Be reasonable!'], [3, 'They are faster than they look.'], [1, 'I only want to talk to them.']],
  sea: [[4, 'Bottle ahead! I think. Or a gull.'], [3, 'I love getting letters.']], sail: [[4, 'Tighten the thingy!'], [2, 'We are winning! Are we winning?']], pizza: [[1, 'It smells like the wrong choice to give this away.'], [2, 'I am guarding the pizza. With my mouth.'], [3, 'Before the cheese gets cold, they said.']], sky: [[2, 'Through the ring! Through the ring!'], [3, 'Smaller ring or bigger dragon?']],
  win: [[2, 'We did it! Again! Again!'], [4, 'Naturally.'], [3, 'We are quite good at this.'], [1, 'And now a nap.']],
};
export class Chat {
  constructor(o) { Object.assign(this, o, { wait: 14, left: 0, who: 0, old: [], away: new Set() }); this.el = $('#say2'); this.on = o.store.get('chat', true); }
  set(on) { this.on = on; this.store.set('chat', on); if (!on) this.hush(); }
  hush() { this.left = 0; this.el.classList.add('off'); }
  /** What could be said right now. */
  mood(S, night) { const T = this.team, me = T.me0, q = this.quests.on?.q.type, far = T.m.some((m) => m.i && m.state === 'foot' && m.gap > 40); if (far && random() < 0.5) return 'alone'; if (q && random() < 0.45) return q; if (night > 0.5 && random() < 0.35) return 'night'; if (T.mode === 'dragon') return me.y > 420 && random() < 0.7 ? 'cloud' : 'dragon'; if (T.mode === 'boat' || T.mode === 'scooter') return T.mode; if (T.mode === 'foot') return T.lead.b.swim ? 'swim' : S.village && random() < 0.5 ? 'village' : this.world.heightAt(me.x, me.z) < 2.6 && random() < 0.6 ? 'beach' : 'foot'; return abs(me.v) > 24 ? 'fast' : S.village && random() < 0.4 ? 'village' : 'van'; }
  head(i) { const T = this.team, m = T.m[i]; if (m.state === 'van') { const s = T.seat(i); return V.set(s[0], s[1] + 0.95, s[2]); } return V.set(m.g.position.x, m.g.position.y + 1.02, m.g.position.z); }
  say(kind) { const L = LINES[kind]; if (!L) return false; const ok = L.filter((l) => !this.old.includes(l[1]) && this.seen(l[0], kind)); if (!ok.length) return false; const [i, text] = ok[(random() * ok.length) | 0]; this.old.push(text); if (this.old.length > 26) this.old.shift(); this.who = i; this.left = 2.6 + text.length * 0.055; this.el.textContent = text; this.el.classList.remove('off'); this.fresh = true; return true; }
  /** In the picture, and near enough to be heard. */
  seen(i, kind) { const m = this.team.m[i], c = this.cam, p = this.head(i), d = p.distanceTo(c.position); if (kind === 'alone' ? m.gap < 30 : d > 19) return kind === 'alone' && m.gap > 30 && m.state === 'foot'; p.project(c); return p.z < 1 && abs(p.x) < 0.8 && p.y > -0.7 && p.y < 0.72; }
  update(dt, S, show, night) {
    const T = this.team; if (!this.on || !show) { if (this.left) this.hush(); return; } for (const m of T.m) if (m.i) { if (m.state === 'foot' && m.gap > 60) this.away.add(m.i); else if (this.away.has(m.i) && m.gap < 7) { this.away.delete(m.i); if (!this.left && this.seen(m.i)) { const l = LINES.back.find((q) => q[0] === m.i); this.who = m.i; this.left = 4; this.el.textContent = l[1]; this.el.classList.remove('off'); this.fresh = true; this.wait = 20; } } }
    if (this.left > 0) { this.left -= dt; const m = T.m[this.who], c = this.cam, p = this.head(this.who), d = p.distanceTo(c.position); p.project(c); if (this.left <= 0) return this.hush(); let x = (p.x * 0.5 + 0.5) * innerWidth, y = (0.5 - p.y * 0.5) * innerHeight; const off = p.z > 1 || d > 40 || x < 0 || x > innerWidth || y < 0; if (off) { /* far away: the voice comes from the map */ const r = $('#map').getBoundingClientRect(); x = r.left + r.width * 0.5; y = document.body.classList.contains('touch') ? r.bottom + 70 : r.top - 4; x = max(x, 130); } x = min(max(x, 130), innerWidth - 130); y = min(max(y, 90), innerHeight - 60); if (this.fresh) { this.X = x; this.Y = y; this.fresh = false; } const k = 1 - Math.exp(-16 * dt); this.X += (x - this.X) * k; this.Y += (y - this.Y) * k; this.el.style.transform = `translate(${this.X.toFixed(1)}px,${this.Y.toFixed(1)}px) translate(-50%,-100%)`; return; }
    this.wait -= dt; if (this.wait < 0) { this.wait = this.say(this.mood(S, night)) ? 24 + random() * 26 : 4; }
  }
}
