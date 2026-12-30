import { THREE, U } from './engine.js';
import { buildWorld, N, SIZE, coast, ROAD_HALF } from './world.js';
import { bakeTextures } from './textures.js';
import { buildGround } from './ground.js';
import { buildFlora } from './flora.js';
import { buildTown } from './town.js';
import { buildLife } from './life.js';
import { Van, PAINTS } from './van.js';
import { Painter, NEAR, FAR } from './post.js';
import { Clouds } from './sky.js';
import { setHour, HOURS } from './light.js';
import { Drive } from './drive.js';
import { Input } from './input.js';
import { Sound } from './audio.js';
import { Fx } from './fx.js';
import { UI, bindTouch, $ } from './ui.js';
import { clamp, lerp, damp, wrapPi, smooth, TAU } from './util.js';

const Q = new URLSearchParams(location.search), canvas = $('#view'), pause = () => new Promise((r) => setTimeout(r, 0));
const say = async (t, k) => { $('#say').textContent = t; $('#bar i').style.width = `${k * 100}%`; await pause(); await pause(); };
const store = { get(k, d) { try { return JSON.parse(localStorage.getItem('meltemi-' + k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem('meltemi-' + k, JSON.stringify(v)); } catch { /* fine */ } } };

async function boot() {
  await say('Mixing the paints', 0.04);
  let renderer; try { renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' }); } catch { $('#say').textContent = 'This browser can’t open a 3D picture (WebGL 2). Try a recent Chrome, Edge, Firefox or Safari with hardware acceleration switched on.'; $('#bar').hidden = true; return; }
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace; renderer.info.autoReset = false; renderer.setPixelRatio(1);
  const scene = new THREE.Scene(), shadowScene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(52, 1, NEAR, FAR);
  await say('Raising the island', 0.12); const world = buildWorld();
  await say('Making brushes', 0.3); const tex = (d, f, t, filt) => { const x = new THREE.DataTexture(d, N, N, f, t); x.minFilter = x.magFilter = filt; x.needsUpdate = true; return x; };
  U.uH.value = tex(world.heights, THREE.RedFormat, THREE.FloatType, THREE.NearestFilter); const half = new Uint16Array(world.fieldT.length); for (let i = 0; i < half.length; i++) half[i] = THREE.DataUtils.toHalfFloat(world.fieldT[i]);
  U.uField.value = tex(half, THREE.RGBAFormat, THREE.HalfFloatType, THREE.LinearFilter); U.uMask.value = tex(world.mask, THREE.RGBAFormat, THREE.UnsignedByteType, THREE.LinearFilter); U.uLane.value = tex(world.lane, THREE.RedFormat, THREE.UnsignedByteType, THREE.LinearFilter); bakeTextures(renderer);
  const painter = new Painter(renderer), clouds = new Clouds(renderer, Q.has('still')), ground = buildGround(world, scene);
  await say('Building seven villages', 0.42); buildTown(world, scene, shadowScene);
  await say('Planting trees and flowers', 0.56); const flora = buildFlora(world, scene, shadowScene);
  await say('Waking the animals', 0.68); const life = buildLife(world, scene, shadowScene), van = new Van(scene, shadowScene), fx = new Fx(scene), scatters = [...flora.scatters, ...life.scatters];

  const drive = new Drive(world), input = new Input(), sound = new Sound(); input.bindLook(canvas); bindTouch(input);
  const S = { t: 8, playing: false, paused: false, photo: false, hour: store.get('hour', 0), hourNow: 0, view: store.get('view', 0), paint: store.get('paint', 0), quality: store.get('quality', 0), honk: 99, village: null, idle: 0, fade: 1 }; S.hourNow = S.hour; let yawOff = 0, pitOff = 0, camYaw = 0, lookIdle = 0, clip = 1, shake = 0; const camPos = new THREE.Vector3(), camAt = new THREE.Vector3(), camV = new THREE.Vector3();
  const VIEWS = ['Behind', 'Close', 'On the roof', 'Face to face', 'From above'];
  const start = world.vil.limonia, coastRoad = world.roads[0]; drive.placeOnRoad(coastRoad, (coastRoad.n + start.i - 70) % coastRoad.n, 1); drive.auto = true; camYaw = drive.yaw;

  const act = (k, dir = 1) => {
    if (k === 'hour') { S.hour = (((S.hour | 0) + dir) % 4 + 4) % 4; store.set('hour', S.hour); ui.label('hour', HOURS[S.hour].name); if (!S.paused) ui.hint(HOURS[S.hour].name, 1.6); }
    if (k === 'camera') { S.view = (S.view + dir + VIEWS.length) % VIEWS.length; store.set('view', S.view); yawOff = pitOff = 0; if (!S.paused) ui.hint(`Camera: ${VIEWS[S.view].toLowerCase()}`, 1.6); }
    if (k === 'auto') { drive.auto = !drive.auto; drive.rail = null; ui.label('auto', drive.auto ? 'Take the wheel' : 'Sit back'); if (!S.paused) ui.hint(drive.auto ? 'The raccoon drives. Steer or press the pedal to take over.' : 'You have the wheel.', 3); }
    if (k === 'paint') { S.paint = (S.paint + dir + PAINTS.length) % PAINTS.length; store.set('paint', S.paint); van.tint.set(...PAINTS[S.paint].c); if (!S.paused) ui.hint(`${PAINTS[S.paint].name} van`, 1.6); }
    if (k === 'music') { sound.setMusic(!sound.musicOn); if (!S.paused) ui.hint(sound.musicOn ? 'Music on' : 'Music off', 1.6); }
    if (k === 'reset') { drive.reset(); S.fade = 0.8; camYaw = drive.yaw; camPos.set(0, -999, 0); }
    if (k === 'photo') { S.photo = !S.photo; document.body.classList.toggle('photo', S.photo); }
    if (k === 'pause' && S.playing) { S.paused = !S.paused; ui.menu(S.paused, rows); if (S.photo) act('photo'); }
    if (k === 'horn') { S.honk = 0; U.uHonk.value.set(drive.x, drive.y, drive.z, 0); sound.horn(); input.rumble(0.25, 90); for (const f of van.friends) f.v += 1.3 + Math.random(); }
    if (k === 'quality') { S.quality = (S.quality + dir + 3) % 3; store.set('quality', S.quality); step = 0; size(); }
  };
  const rows = [{ name: 'Keep driving', go: () => act('pause') }, { name: 'Time of day', value: () => HOURS[S.hour].name, go: (d) => act('hour', d) }, { name: 'Van colour', value: () => PAINTS[S.paint].name, go: (d) => act('paint', d) }, { name: 'Camera', value: () => VIEWS[S.view], go: (d) => act('camera', d) }, { name: 'Who drives', value: () => (drive.auto ? 'The raccoon' : 'You'), go: () => act('auto') }, { name: 'Music', value: () => (sound.musicOn ? 'On' : 'Off'), go: () => act('music') }, { name: 'All sound', value: () => (sound.on ? 'On' : 'Off'), go: () => sound.setOn(!sound.on) }, { name: 'Picture', value: () => ['Automatic', 'Sharp', 'Light'][S.quality], go: (d) => act('quality', d) }, { name: 'Full screen', value: () => (document.fullscreenElement ? 'On' : 'Off'), go: () => { try { (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen())?.catch?.(() => {}); } catch { /* not offered here */ } } }, { name: 'Back to the road', go: () => { act('pause'); act('reset'); } }];
  const ui = new UI(world, act); van.tint.set(...PAINTS[S.paint].c); ui.label('hour', HOURS[S.hour].name); ui.mode(input.mode); input.onMode = (m) => { ui.mode(m); if (S.playing && m === 'pad') ui.hint('Controller connected. <kbd>RT</kbd> go, <kbd>LT</kbd> brake, <kbd>Start</kbd> menu', 5); };
  const go = () => { if (S.playing) return; S.playing = ui.playing = true; ui.mode(input.mode); drive.auto = false; drive.rail = null; $('#title').classList.add('off'); $('#go').disabled = true; document.body.classList.remove('quiet'); canvas.focus(); sound.start(); ui.hint(input.mode === 'pad' ? '<kbd>RT</kbd> go &nbsp; <kbd>LT</kbd> brake &nbsp; <kbd>B</kbd> honk &nbsp; <kbd>Y</kbd> camera &nbsp; <kbd>LB</kbd> sit back' : input.mode === 'touch' ? 'Steer on the left, pedals on the right' : '<kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> drive &nbsp; <kbd>H</kbd> honk &nbsp; <kbd>C</kbd> camera &nbsp; <kbd>F</kbd> sit back', 9); };
  $('#go').addEventListener('click', go); addEventListener('pointerdown', () => S.playing && sound.start()); addEventListener('keydown', () => S.playing && sound.start()); document.addEventListener('visibilitychange', () => { if (document.hidden) sound.c?.suspend?.(); else if (S.playing) sound.c?.resume?.(); });

  // picture size follows what the graphics card can do
  let step = 0, slow = 0, fast = 0, W = 0, H = 0, patience = 400; const STEPS = [1, 0.85, 0.72, 0.6, 0.5, 0.42];
  function size() { const w = innerWidth, h = innerHeight, dpr = Math.min(devicePixelRatio || 1, S.quality === 1 ? 2 : S.quality === 2 ? 0.7 : 1.5), budget = S.quality === 1 ? 5e6 : S.quality === 2 ? 0.9e6 : 2.5e6, k = Math.min(dpr, Math.sqrt(budget / (w * h))) * (S.quality === 0 ? STEPS[step] : 1); W = Math.max(2, Math.round(w * k)); H = Math.max(2, Math.round(h * k)); renderer.setSize(W, H, false); painter.resize(W, H); cam.aspect = w / h; }
  const adapt = (ms) => { if (S.quality) return; slow = ms > 24 ? slow + (ms > 60 ? 3 : 1) : Math.max(0, slow - 1.5); fast = ms < 17.6 ? fast + 1 : 0; if (slow > 32 && step < STEPS.length - 1) { step++; slow = fast = 0; patience *= 2; size(); } else if (fast > patience && step > 0) { step--; fast = 0; size(); } };
  addEventListener('resize', size); size();

  const fr = new THREE.Frustum(), M = new THREE.Matrix4(), V = new THREE.Vector3(), focus = new THREE.Vector3();
  function camera(dt, title) {
    const s = Math.sin(drive.yaw), c = Math.cos(drive.yaw), sp = Math.abs(drive.v); camYaw += wrapPi(drive.yaw - camYaw) * (1 - Math.exp(-(2.2 + sp * 0.09) * dt)); let fov = 54 + smooth(8, 27, sp) * 9, px, py, pz, ax, ay, az, k = 12;
    const at = (x, y, z) => { const p = V.set(x, y, z).applyMatrix4(van.root.matrixWorld); return [p.x, p.y, p.z]; };
    if (title) { const a = S.t * 0.05 + 2.4, r = 10.5 + 3 * Math.sin(S.t * 0.09); px = drive.x + Math.sin(drive.yaw + a) * r; pz = drive.z + Math.cos(drive.yaw + a) * r; py = drive.y + 3.4 + 1.6 * Math.sin(S.t * 0.07); ax = drive.x + Math.cos(drive.yaw + a) * -2.4; az = drive.z - Math.sin(drive.yaw + a) * -2.4; ay = drive.y + 1.5; k = 2.4; fov = 48; }
    else if (S.view === 2 || S.view === 3) { const y = yawOff + (S.view === 3 ? 0.30 : 0), p = clamp(0.12 + pitOff, -0.3, 0.9); if (S.view === 2) { [px, py, pz] = at(0, 2.95, -0.62); ax = px + Math.sin(camYaw + yawOff) * 10; az = pz + Math.cos(camYaw + yawOff) * 10; ay = py - 2.1 - pitOff * 8; k = 30; } else { px = drive.x + Math.sin(drive.yaw + y) * 5.6; pz = drive.z + Math.cos(drive.yaw + y) * 5.6; py = drive.y + 1.9 + p * 3; [ax, ay, az] = at(0, 1.45, 0.4); k = 16; fov = 50; } }
    else { const [d, h] = [[8.2, 2.15], [5.7, 1.75], 0, 0, [16, 9]][S.view], back = drive.v < -1 && !yawOff ? 0 : 0, a = camYaw + Math.PI + yawOff + back - drive.steer * 0.10 * smooth(2, 12, sp), el = clamp(Math.atan2(h, d) + pitOff - drive.pitch * -0.45, -0.12, 1.35), r = Math.hypot(d, h) * (1 + smooth(5, 27, sp) * 0.10); px = drive.x + Math.sin(a) * Math.cos(el) * r; pz = drive.z + Math.cos(a) * Math.cos(el) * r; py = drive.y + 1.55 + Math.sin(el) * r; ax = drive.x + s * 1.6; az = drive.z + c * 1.6; ay = drive.y + 1.65; k = 14; }
    // keep the eye out of houses and hills
    if (S.view !== 2 || title) { let far = 1; for (let i = 3; i <= 10; i++) { const t = i / 10, x = lerp(drive.x, px, t), z = lerp(drive.z, pz, t), y = lerp(drive.y + 1.8, py, t); if (y < world.heightAt(x, z) + 6.5) for (const o of world.solidsNear(x, z)) if (o.hw > 2) { const a = Math.cos(o.rot), b = Math.sin(o.rot), ex = x - o.x, ez = z - o.z; if (Math.abs(ex * a - ez * b) < o.hw + 0.4 && Math.abs(ex * b + ez * a) < o.hd + 0.4) { far = Math.min(far, Math.max(t - 0.12, 0.3)); } } if (far < 1) break; } clip = far < clip ? damp(clip, far, 14, dt) : damp(clip, far, 1.6, dt); px = lerp(drive.x, px, clip); pz = lerp(drive.z, pz, clip); py = lerp(drive.y + 1.9, py, clip); py = Math.max(py, world.heightAt(px, pz) + 0.75, 0.9); }
    if (camPos.y < -900 || camPos.distanceTo(V.set(px, py, pz)) > 60) { camPos.set(px, py, pz); camAt.set(ax, ay, az); } else { const q = 1 - Math.exp(-k * dt), rel = 1 - Math.exp(-(k + 6) * dt); camPos.lerp(V.set(px, py, pz), S.view === 2 && !title ? 1 : q); camAt.lerp(V.set(ax, ay, az), S.view === 2 && !title ? 1 : rel); }
    shake = damp(shake, 0, 6, dt); cam.position.copy(camPos); cam.position.y += Math.sin(S.t * 41) * shake * 0.12; cam.lookAt(camAt); cam.fov = damp(cam.fov, cam.aspect < 1 ? fov * 1.22 : fov, 4, dt); cam.updateProjectionMatrix(); cam.updateMatrixWorld();
  }
  function vanPose(dt) {
    van.root.position.set(drive.x, drive.y + 0.03, drive.z); van.root.rotation.set(0, drive.yaw, 0); const e = new THREE.Euler(drive.pitch, 0, -drive.roll, 'YXZ'); van.root.quaternion.multiply(new THREE.Quaternion().setFromEuler(e)); const sp = Math.abs(drive.v), acc = clamp((drive.v - (vanPose.v ?? 0)) / Math.max(dt, 1e-3), -14, 14); vanPose.v = drive.v; vanPose.a = damp(vanPose.a || 0, acc, 6, dt); const lat = drive.steer * Math.min(sp, 18) * drive.v / Math.max(sp, 1);
    van.tilt.position.y = clamp(drive.bounce, -0.22, 0.2) + Math.sin(S.t * 24) * 0.0025; van.tilt.rotation.set(-vanPose.a * 0.006, 0, clamp(lat * 0.0042, -0.09, 0.09)); van.steer.rotation.z = -drive.steer * 1.5; van.wheels.forEach((w, i) => { w.hub.rotation.y = i < 2 ? drive.steer * 0.48 : 0; w.rotation.x = drive.spin; }); const wind = clamp(sp / 22, 0, 1);
    van.friends.forEach((f, i) => { f.v += (-f.o * 130 - f.v * 9) * dt * f.k - (drive.bounce - (f.b || 0)) * 22; f.b = drive.bounce; f.o = clamp(f.o + f.v * dt, -0.05, 0.28); f.g.position.y = f.y + f.o; f.g.rotation.set(-vanPose.a * 0.013, 0, damp(f.g.rotation.z, clamp(-lat * 0.011, -0.2, 0.2), 5, dt)); f.mesh.pose.w = wind; }); van.body.pose.w = wind; van.body.pose.x = 0.1; van.sync();
  }
  function effects(dt) {
    const sp = Math.abs(drive.v), s = Math.sin(drive.yaw), c = Math.cos(drive.yaw), R = Math.random; for (const [i, k] of [[0, 0.95], [1, -0.95]]) { const x = drive.x - s * 1.28 + c * k, z = drive.z - c * 1.28 - s * k; fx.track(i, x, z, drive.yaw, world.heightAt, S.t, !drive.air && drive.surface === 'sand' && sp > 0.4); if (!drive.air && R() < dt * sp * (drive.surface === 'road' ? (input.lastHand ? 0.9 : 0) : 1.1)) { const col = { sand: [0.95, 0.85, 0.66], grass: [0.84, 0.80, 0.60], water: [0.93, 0.98, 0.99], road: [0.90, 0.88, 0.86] }[drive.surface], w = drive.surface === 'water'; fx.puff(x, drive.y + (w ? 0.6 : 0.2), z, -s * sp * 0.12 + (R() - 0.5) * 1.5 + c * k * (w ? 2 : 0), w ? 2.6 + R() * 2 : 0.7, -c * sp * 0.12 + (R() - 0.5) * 1.5 - s * k * (w ? 2 : 0), w ? 0.16 + R() * 0.2 : 0.22 + R() * 0.32, 0.7 + R() * 0.6, col); fx.v[fx.i][6] = w; } }
    if (drive.landed > 2.5) { shake = Math.min(1, drive.landed / 9); input.rumble(shake * 0.8, 160); sound.thud(shake); for (let i = 0; i < 8; i++) fx.puff(drive.x + (R() - 0.5) * 2.4, drive.y + 0.2, drive.z + (R() - 0.5) * 3.4, (R() - 0.5) * 3, 1, (R() - 0.5) * 3, 0.4, 0.8, [0.9, 0.84, 0.7]); for (const f of van.friends) f.v += 2.2; } drive.landed = 0; if (drive.bump > 0.35 && !effects.b) { input.rumble(drive.bump, 140); sound.thud(drive.bump); shake = drive.bump * 0.6; for (const f of van.friends) f.v += drive.bump * 2.4; } effects.b = drive.bump > 0.35; fx.update(dt);
  }
  function light(dt) { let d = S.hour - S.hourNow; if (d > 2) d -= 4; if (d < -2) d += 4; S.hourNow = Math.abs(d) < 0.002 ? S.hour : (S.hourNow + clamp(d * 1.2, -0.7, 0.7) * dt + 4) % 4; if (d || !light.once) { setHour(S.hourNow); light.once = 1; } }
  function render() {
    U.uTime.value = S.t; U.uCam.value.copy(cam.position); U.uPx.value = (2 * Math.tan((cam.fov * Math.PI) / 360)) / H; U.uVan.value.set(drive.x, drive.z, drive.v); U.uHonk.value.w = S.honk; cam.getWorldDirection(V); const r = S.view === 4 && S.playing ? 84 : 62; focus.set(cam.position.x + V.x * r * 0.66, 0, cam.position.z + V.z * r * 0.66); focus.y = world.heightAt(focus.x, focus.z); painter.aim(focus, r);
    fr.setFromProjectionMatrix(M.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); ground.update(cam.position, fr); for (const s of scatters) s.update(cam.position, fr.planes, focus, r); ground.sky.material.uniforms.uInv.value.copy(M).invert(); painter.fade.value = S.fade; renderer.info.reset(); clouds.update(S.t, cam.position, render.all || Math.abs(render.h - S.hourNow) > 0.5); render.all = false; if (S.hour === S.hourNow) render.h = S.hourNow; painter.render(scene, shadowScene, cam);
  }
  function tick(dt, forced, blind) {
    const i = forced ? { steer: 0, gas: 0, brake: 0, hand: 0, lookX: 0, lookY: 0, ...forced } : input.read(); S.t += dt; S.honk += dt; S.fade = Math.max(0, S.fade - dt * 1.6); input.lastHand = i.hand;
    if (!S.playing) { if (i.ok || i.gas > 0.5) go(); } else if (S.paused) { if (i.pause || i.back) act('pause'); else ui.nav(i); } else { for (const k of ['horn', 'camera', 'hour', 'auto', 'reset', 'pause', 'paint', 'music', 'photo']) if (i[k]) act(k); if (drive.auto && (Math.abs(i.steer) > 0.35 || i.gas > 0.3 || i.brake > 0.3)) act('auto'); }
    const run = !S.paused; light(dt); if (run) {
      const cmd = { steer: i.steer, gas: i.gas, brake: i.brake, hand: i.hand }; let lost = false; const n = Math.max(1, Math.ceil(dt / 0.0125)); for (let q = 0; q < n; q++) lost = drive.update(dt / n, cmd) || lost; if (lost) { for (let q = 0; q < 14; q++) fx.puff(drive.x + Math.random() * 3 - 1.5, 0.3, drive.z + Math.random() * 3 - 1.5, Math.random() * 4 - 2, 4, Math.random() * 4 - 2, 0.4, 1, [0.93, 0.98, 1]); act('reset'); ui.hint('Splash. The van was carried back to the road.', 3.5); }
      const [mx, my] = input.look; input.look = [0, 0]; if (mx || my || i.lookX || i.lookY) { lookIdle = 0; yawOff = wrapPi(yawOff - mx); pitOff = clamp(pitOff + my, -0.45, 1.1); } else lookIdle += dt; if (input.mode === 'pad') { yawOff = damp(yawOff, -i.lookX * 2.7, 7, dt); pitOff = damp(pitOff, i.lookY * 0.75, 7, dt); } else if (lookIdle > 1.6 && Math.abs(drive.v) > 2) { yawOff = damp(yawOff, 0, 1.6, dt); pitOff = damp(pitOff, 0, 1.6, dt); }
      life.move(S.t, cam.position, dt, drive); vanPose(dt); effects(dt); const v = world.villageAt(drive.x, drive.z), inside = v && Math.hypot(v.x - drive.x, v.z - drive.z) < 74 ? v : null; if (S.playing && inside && inside !== S.village) { if (ui.arrive(inside)) { sound.chime(); input.rumble(0.3, 200); } } if (!v || inside) S.village = inside; if (S.playing && !S.top && Math.hypot(drive.x - world.lookout.x, drive.z - world.lookout.z) < 18) { S.top = 1; ui.toast('The lookout', 'you can see the whole island from here'); sound.chime(); } }
    camera(run ? dt : dt * 0.2, !S.playing); if (!blind) render(); ui.tick(dt); if ((tick.n = (tick.n || 0) + 1) % 4 === 0) ui.drawMap(drive);
    const d = coast(cam.position.x, cam.position.z), o = clamp(((drive.z / SIZE + 0.5) * N) | 0, 0, N - 1) * N + clamp(((drive.x / SIZE + 0.5) * N) | 0, 0, N - 1); sound.update(dt, { v: drive.v, gas: S.paused ? 0 : drive.auto ? 0.4 : i.gas, time: S.t, sea: smooth(150, 6, d), forest: world.mask[o * 4 + 2] / 255, high: smooth(40, 130, drive.y), surface: drive.air ? 'air' : drive.surface, quiet: S.paused, day: 1 - U.uGlow.value });
  }
  await say('Letting the colours dry', 0.8); light(0); vanPose(0.016); life.move(S.t, camPos, 0, drive); camPos.y = -999; camera(0.016, true); try { await renderer.compileAsync(scene, cam); await renderer.compileAsync(shadowScene, cam); } catch { /* compiled on first use instead */ } await say('Almost there', 0.95); render(); await pause();
  window.__game = { S, fresh() { render.all = true; }, drive, world, tick, act, input, ui, renderer, cam, go, painter, size: (w, h) => { W = w; H = h; renderer.setSize(w, h, false); painter.resize(w, h); cam.aspect = w / h; }, VIEWS, camReset() { camPos.y = -999; camYaw = drive.yaw; }, free(eye, at, hour, fov = 52) { S.hour = hour; S.hourNow = hour; setHour(hour); cam.position.set(...eye); cam.lookAt(...at); cam.fov = fov; cam.updateProjectionMatrix(); cam.updateMatrixWorld(); life.move(S.t, cam.position, 0, drive); vanPose(0.016); S.fade = 0; render.all = true; render(); } };
  $('#veil').classList.add('gone'); setTimeout(() => ($('#veil').hidden = true), 1400); window.ready = true; if (Q.has('still')) return;
  // add #speed to the address to see frames per second
  const meter = location.hash === '#speed' && document.body.appendChild(Object.assign(document.createElement('div'), { style: 'position:fixed;left:50%;top:8px;z-index:9;font:14px monospace;background:#fff;padding:2px 6px' })); let mt = 0, mn = 0, mb = 0, cpu = 0;
  const read = (ms, c) => { mt += ms; mn++; cpu += c; mb = Math.max(mb, ms); if (mt > 1000) { meter.textContent = `${(mn * 1000 / mt).toFixed(0)} fps, worst ${mb.toFixed(0)} ms, cpu ${(cpu / mn).toFixed(1)} ms, ${W}x${H}, step ${step}`; mt = mn = mb = cpu = 0; } };
  let last = performance.now(); renderer.setAnimationLoop((now) => { const ms = now - last; last = now; if (document.hidden) return; adapt(ms); const c0 = performance.now(); tick(clamp(ms / 1000, 0.001, 0.06)); if (meter) read(ms, performance.now() - c0); });
}
canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); $('#veil').hidden = false; $('#veil').classList.remove('gone'); $('#say').innerHTML = 'The graphics card took a break.<br>Reload the page to carry on.'; $('#bar').hidden = true; });
boot().catch((e) => { console.error(e); $('#say').textContent = 'Something went wrong while painting. Please reload the page.'; });
