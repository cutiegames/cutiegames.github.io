// The helpers' own small program, see crew.js and build.mjs.
import './quick.js';
import { rawRows } from './world.js';
onmessage = (e) => { const r = rawRows(...e.data); postMessage(r, r.map((a) => a.buffer)); };
