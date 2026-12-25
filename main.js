// Puts the game together: world, player, input, and the order things happen in each frame.
import * as T from 'three';
import { U, Ink, Shadows, bakeDuneShadow, shadowsDirty, height, mat } from './ink.js';
import { Sand, sky, ruins, solids, solidsNear, softKinds } from './world.js';
import { ship } from './ship.js';
import { makeOpening } from './opening.js';
import { machines, strip } from './machines.js';
import { makeGame } from './game.js'; import { RES, SHIP } from './data.js';
import { WORLD_R, PLACES, pitDepth } from './sites.js';
import * as Hud from './hud.js'; import * as Loot from './loot.js'; import * as Wild from './wild.js'; import * as Buggy from './buggy.js';
import { makePad } from './pad.js';
import { mothership, isTorn } from './mothership.js';
import * as Gun from './gun.js'; import * as Base from './base.js'; import * as Repair from './repair.js'; import * as Relics from './relics.js'; import * as Fauna from './fauna.js'; import * as Turret from './turret.js'; import * as Tank from './watertank.js'; import * as Travel from './travel.js'; import * as Carry from './carry.js'; import * as Salvage from './salvage.js'; import { makeTouch } from './touchable.js';

const $ = i => document.getElementById(i), cv = $('view'), R = new T.WebGLRenderer({ canvas: cv, antialias: false, powerPreference: 'high-performance' });
R.outputColorSpace = T.LinearSRGBColorSpace; R.autoClear = false;
const scene = new T.Scene(), cam = new T.PerspectiveCamera(62, 1, .05, 4000), ink = new Ink(R), sh = new Shadows(R), sand = new Sand(), sk = sky(), old = ruins();
scene.add(sand, old, sk, cam); const craft = ship(scene), wrecks = machines(); scene.add(wrecks);
let scale = 1, baseFov = 62;
function size() { const w = innerWidth, h = innerHeight, d = Math.min(devicePixelRatio || 1, 2) * scale; R.setPixelRatio(d); R.setSize(w, h, false); cam.aspect = w / h; baseFov = w < h ? 78 : 62; cam.fov = baseFov; cam.updateProjectionMatrix(); ink.size(Math.floor(w * d), Math.floor(h * d), Math.max(.6, h * d / 860)); }
addEventListener('resize', size); size();
{ const known = new Set(solids); for (const s of wrecks.solids) { s.w = 1; if (!known.has(s)) solids.push(s); } }

/* ---- sand kicked up by the animals ---- */
const NG = 420, grains = new T.InstancedMesh(new T.TetrahedronGeometry(1), mat(`void main(){ vec3 n=normalize(vN); float l=dot(n,uSun); vec3 c=mix(vec3(.55,.27,.36),mix(vec3(.90,.47,.46),vec3(1.,.80,.50),fract(vId*3.7)),smoothstep(-.1,.1,l)); put(c,(viewMatrix*vec4(n,0.)).xyz,vZ,-1.,0.); }`), NG);
{ const n = grains.geometry.attributes.position.count; grains.geometry.setAttribute('aP', new T.Float32BufferAttribute(new Float32Array(n * 4), 4)); grains.geometry.setAttribute('aId', new T.Float32BufferAttribute(new Float32Array(n), 1)); }
grains.frustumCulled = false; scene.add(grains);
const gr = Array.from({ length: NG }, () => ({ p: new T.Vector3(0, -99, 0), v: new T.Vector3(), l: 0, s: 0, r: Math.random() * 6 })); let gi = 0;
const fx = (x, y, z, n, w, v) => { while (n--) { const g = gr[gi = (gi + 1) % NG], a = Math.random() * 6.283, q = Math.random(); g.p.set(x + Math.cos(a) * w * q, y, z + Math.sin(a) * w * q); g.v.set(Math.cos(a) * v * .55 * q, v * (.5 + Math.random() * .7), Math.sin(a) * v * .55 * q); g.l = 1; g.s = .015 + Math.random() ** 3 * .11; } };
const D = new T.Object3D(); function dust(dt) { gr.forEach((g, i) => { if (g.l > 0) { g.v.y -= 9 * dt; g.p.addScaledVector(g.v, dt); g.r += dt * 6; if (g.v.y < 0 && g.p.y < height(g.p.x, g.p.z)) g.l = 0; } D.position.copy(g.p); D.rotation.set(g.r, g.r * .7, i); D.scale.setScalar(g.l > 0 ? g.s : 0); D.updateMatrix(); grains.setMatrixAt(i, D.matrix); }); grains.instanceMatrix.needsUpdate = true; }

/* ---- player and game ---- */
const TOUCH = matchMedia('(pointer:coarse)').matches, HINT = TOUCH ? 'Drag to look. Left pad walks.' : 'Click to look around. WASD walk, Shift run. Tab for the menu.';
const me = { p: new T.Vector3(craft.eye[0], 0, craft.eye[1]), yaw: 0, pit: 0, v: new T.Vector3(), g: true, bob: 0, eye: 1.72 }; me.p.y = craft.floor;
const keys = {}, joy = [0, 0]; let held = false;
const { mute, bus, startOpening, endOpening, openingStep, noise, tone, sound, S } = makeOpening({ $, craft, me, keys, hint: () => HINT, held: () => held });
const G = makeGame({ T, scene, cam, me, keys, joy, solids, height, fx, snd: { noise, tone, get bus() { return bus(); } }, U, craft, wrecks, $, TOUCH, S, input: { fire: false, aim: false } });
const hud = Hud.make(G, { replay: () => startOpening() });
const great = G.great = mothership(G); G.grounds.push(great.ground); G.blocks.push((x, z, y) => !G.touch?.on(x, z, y) && great.blocks(x, z, y));
G.solidRoots = [old, ...great.solid, craft.body, craft.lost, wrecks];
const mods = [Loot, Gun, Wild, Base, Buggy, Carry, Salvage, Fauna, Turret, Tank, Repair, Relics, Travel].map(M => M.make(G));

// everything solid collides as the very shape you see: the wreck, the shuttle, towns, machines, the tank, heaps and camp roofs
const soft = o => { for (let q = o; q; q = q.parent) { if (great.solid.includes(q)) return isTorn; if (q === old) return softKinds(o); } return null; };
G.touch = makeTouch(G.solidRoots, { get p() { return G.mode === 'fly' ? fly : me.p; } }, (x, z, y) => pitDepth(x, z) !== null || craft.cabin(x, z, y), soft);
// true once the place round here has been built and its shapes are in the collision map
let settledAt = 0, stood = false; G.built = (x, z) => G.touch.ready(x, z) && G.time - settledAt > 1.2 && stood; const watchBuild = () => { const c = G.cam.position, all = !old.places.some(P => !P.done && Math.hypot(P.x - c.x, P.z - c.z) < 900); if (all && !stood) settledAt = G.time; stood = all; };
craft.exact = (x, z, y) => G.touch.on(x, z, y); G.grounds.push((x, z, y) => G.touch.floor(x, z, y)); G.blocks.push((x, z, y) => G.touch.wall(x, z, y));

/* ---- taking machines apart ---- */
const partIndex = w => w.userData.parts.findIndex(p => !p.gone);
wrecks.list.forEach((w, i) => { const s = wrecks.solids[i]; G.use({ x: s.x, z: s.z, r: s.r + 2.6, hold: .7, label: () => { const p = w.userData.parts[partIndex(w)]; return p ? 'take the ' + p.name : ''; }, act() { const j = partIndex(w), r = strip(w, j); w.userData.parts[j].gone = true; if (r) { G.add(r, RES[r].big ? 1 : r === 'plate' ? 3 : 2); noise(.35, 2600, 300, .3); tone(180, .2, .12, 'triangle', 90); } } }); });
G.saves.machines = { get: () => wrecks.list.map(w => w.userData.parts.map(p => +!!p.gone)), set(d) { d.forEach((ps, i) => ps.forEach((g, j) => { const p = wrecks.list[i]?.userData.parts[j]; if (g && p) { p.gone = p.stripped = true; p.mesh.visible = false; } })); } };

/* ---- commands: press / and type one ---- */
const fly = new T.Vector3(); let pace = 24;
function dev(on, here) {
  if (S.opening) endOpening(); G.mount = null; document.body.classList.toggle('flying', on);
  if (on) { G.emit('leave'); if (!G.infinite) { G.infinite = true; G.emit('bag'); } G.mode = 'fly'; fly.copy(cam.position); $('hint').textContent = 'Dev mode. WASD fly, E up, Q down, Shift faster, scroll sets speed. /dev goes back, /here lands you here. Everything is free to build, upgrade and repair until you type /dev off.'; }
  else { G.mode = 'play'; if (here) { G.arrive(fly.x, fly.z, fly.y); } }
}
function flight(dt) {
  const f = (keys.KeyW || keys.ArrowUp ? 1 : 0) - (keys.KeyS || keys.ArrowDown ? 1 : 0) - joy[1] - G.pad.y, r = (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0) + joy[0] + G.pad.x, u = (keys.KeyE || keys.Space ? 1 : 0) - (keys.KeyQ ? 1 : 0), v = pace * (keys.ShiftLeft || keys.ShiftRight ? 4 : 1) * dt, c = Math.cos(me.pit);
  fly.x += (-Math.sin(me.yaw) * c * f + Math.cos(me.yaw) * r) * v; fly.z += (-Math.cos(me.yaw) * c * f - Math.sin(me.yaw) * r) * v; fly.y += (Math.sin(me.pit) * f + u) * v; fly.y = Math.max(fly.y, height(fly.x, fly.z) + .4); const d = Math.hypot(fly.x, fly.z); if (d > 6000) { fly.x *= 6000 / d; fly.z *= 6000 / d; }
}
const COMMANDS = {
  dev: a => { if (a === 'off') { if (G.mode === 'fly') dev(false); G.infinite = false; G.emit('bag'); return G.toast('Dev mode off. Things cost materials again'); } dev(G.mode !== 'fly'); }, here: () => G.mode === 'fly' && dev(false, true),
  storm: () => G.stormNow?.(),
  god: () => { G.god = !G.god; G.toast(G.god ? 'Nothing can hurt you' : 'You can be hurt again'); },
  give: () => { for (const r in G.bag) if (!RES[r].big) G.bag[r] += 20; G.emit('bag'); G.toast('20 of everything small. /dev makes everything free'); },
  go: id => { const t = id === 'ship' ? { x: craft.eye[0], z: craft.eye[1] - 7 } : PLACES.find(t => t.id === id); if (!t) return G.toast('Places: ship, ' + PLACES.map(t => t.id).join(', ')); if (G.mode === 'fly') fly.set(t.x, height(t.x, t.z) + 30, t.z + 60); else G.arrive(t.x, t.z + (t.r || 0)); },
};
$('cmd').addEventListener('keydown', e => { e.stopPropagation(); if (e.code === 'Escape' || e.code === 'Enter') { const [c, a] = $('cmd').value.replace(/^\//, '').trim().toLowerCase().split(/\s+/); $('cmd').hidden = true; $('cmd').blur(); if (e.code === 'Enter' && c) COMMANDS[c] ? COMMANDS[c](a) : G.toast('Commands: /dev, /dev off, /here, /god, /give, /storm, /go city'); } });
G.on('wheel', d => { if (G.mode === 'fly') pace = Math.max(3, Math.min(200, pace * (d > 0 ? .85 : 1.18))); });

/* ---- input ---- */
const press = c => {
  if (S.opening || !$('title').hidden) return; if (c === 'Tab' || c === 'Escape') { if (G.mode === 'build' || G.mode === 'bench') G.emit('leave'); else if (G.mode === 'fly') dev(false); else hud.menu(G.mode !== 'menu'); return; } if (G.mode === 'menu' || G.dead || G.mode === 'cut' || G.mode === 'fly') return; if (c === 'KeyC') G.eat(); G.emit('key', c);
};
addEventListener('keydown', e => { if (e.metaKey || e.ctrlKey) return; if (/Space|Arrow|Tab/.test(e.code)) e.preventDefault(); if ((e.key === '/' || e.code === 'Slash') && $('title').hidden && G.mode !== 'cut' && G.mode !== 'menu') { e.preventDefault(); for (const k in keys) keys[k] = 0; $('cmd').hidden = false; $('cmd').value = '/'; $('cmd').focus(); return; } keys[e.code] = 1; if (!e.repeat) press(e.code); });
addEventListener('keyup', e => keys[e.code] = 0); addEventListener('blur', () => { for (const k in keys) keys[k] = 0; G.input.fire = G.input.aim = false; });
document.addEventListener('pointerlockchange', () => { if (!document.pointerLockElement && G.mode === 'play' && !G.dead && !G.won && !S.opening && !TOUCH && !G.freeMouse) hud.menu(true); });   // Esc releases the mouse, so pause too
const turn = (x, y, s) => { if (G.mode === 'cut' || G.dead) return; s *= cam.fov / baseFov; me.yaw -= x * s; me.pit = Math.max(-1.45, Math.min(1.45, me.pit - y * s)); };
const drag = new Map(); cv.addEventListener('pointerdown', e => { cv.setPointerCapture(e.pointerId); drag.set(e.pointerId, [e.clientX, e.clientY]); if (e.pointerType !== 'mouse') return; const locked = document.pointerLockElement === cv; if (!locked) try { cv.requestPointerLock()?.catch?.(() => { }); } catch { } if (e.button === 0 && !S.opening) { G.input.fire = true; G.emit('click'); } if (e.button === 2) G.input.aim = true; });
cv.addEventListener('contextmenu', e => e.preventDefault()); addEventListener('mousedown', e => { if (document.pointerLockElement === cv) { if (e.button === 0 && !G.input.fire) { G.input.fire = true; G.emit('click'); } if (e.button === 2) G.input.aim = true; } }); addEventListener('mouseup', e => { if (e.button === 0) G.input.fire = false; if (e.button === 2) G.input.aim = false; });
cv.addEventListener('pointermove', e => { if (document.pointerLockElement === cv) return turn(e.movementX, e.movementY, .0021); const d = drag.get(e.pointerId); if (d) { turn(e.clientX - d[0], e.clientY - d[1], .0045); d[0] = e.clientX; d[1] = e.clientY; } });
for (const n of ['pointerup', 'pointercancel']) cv.addEventListener(n, e => drag.delete(e.pointerId));
addEventListener('wheel', e => { G.emit('wheel', Math.sign(e.deltaY)); }, { passive: true });
for (const b of document.querySelectorAll('#touch button')) { const k = b.dataset.k; b.addEventListener('pointerdown', () => { if (k === 'fire') { G.input.fire = true; G.emit('click'); } }); if (k !== 'fire') b.addEventListener('click', () => { if (k === 'aim') G.input.aim = !G.input.aim; else press(k); });          // on click, so the same tap cannot also press what opens under it
  for (const n of ['pointerup', 'pointercancel']) b.addEventListener(n, () => { if (k === 'fire') G.input.fire = false; }); }
$('use').addEventListener('pointerdown', () => keys.KeyE = 1); for (const n of ['pointerup', 'pointercancel']) $('use').addEventListener(n, () => keys.KeyE = 0);
{ const pad = $('pad'), kn = $('knob'); const mv = e => { const r = pad.getBoundingClientRect(); let x = (e.clientX - r.left) / r.width * 2 - 1, y = (e.clientY - r.top) / r.height * 2 - 1; const l = Math.max(1, Math.hypot(x, y)); joy[0] = x / l; joy[1] = y / l; kn.style.transform = `translate(${joy[0] * 34}px,${joy[1] * 34}px)`; }; let on = 0; pad.addEventListener('pointerdown', e => { on = 1; pad.setPointerCapture(e.pointerId); mv(e); }); pad.addEventListener('pointermove', e => on && mv(e)); for (const n of ['pointerup', 'pointercancel']) pad.addEventListener(n, () => { on = 0; joy[0] = joy[1] = 0; kn.style.transform = ''; }); }

let climb = null; function hoist(dt) { const c = climb; c.t += dt; const k = Math.min(1, c.t / c.T), up = Math.min(1, k * 1.5), on = Math.max(0, k * 1.6 - .6); me.p.set(c.a + (c.x - c.a) * on, c.b + (c.y - c.b) * up, c.c + (c.z - c.c) * on); me.v.set((c.x - c.a) * .8, 0, (c.z - c.c) * .8); if (k >= 1) { climb = null; me.g = true; } }
function walk(dt) {
  if (climb) return hoist(dt);
  let x = (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0) + joy[0] + G.pad.x, z = (keys.KeyS || keys.ArrowDown ? 1 : 0) - (keys.KeyW || keys.ArrowUp ? 1 : 0) + joy[1] + G.pad.y; const l = Math.hypot(x, z), sp = (G.burden ? 5 * G.burden * (keys.ShiftLeft || keys.ShiftRight ? 1.35 : 1) : keys.ShiftLeft || keys.ShiftRight ? 10.5 : 5) * (G.input.aim ? .55 : 1); if (l > 1) { x /= l; z /= l; }
  const c = Math.cos(me.yaw), s = Math.sin(me.yaw), k = 1 - Math.exp(-dt * (me.g ? 11 : 2.5)); me.v.x += ((x * c + z * s) * sp - me.v.x) * k; me.v.z += ((z * c - x * s) * sp - me.v.z) * k; me.v.y -= 15 * dt; const ox = me.p.x, oy = me.p.y, oz = me.p.z; me.p.addScaledVector(me.v, dt);
  for (const o of solidsNear(me.p.x, me.p.z)) { if (o.w && G.touch.on(o.x, o.z)) continue; if (o.top !== undefined && me.p.y > o.top - .5) continue; const dx = me.p.x - o.x, dz = me.p.z - o.z, r = o.r + .4, d = Math.hypot(dx, dz); if (d < r && d > .001) { me.p.x = o.x + dx / d * r; me.p.z = o.z + dz / d * r; } }
  const okAt = (a, b, y) => craft.free(a, b, y) && !G.blocks.some(f => f(a, b, y)), ok = (a, b) => okAt(a, b, me.p.y);
  if (me.v.y > 0 && !okAt(ox, oz, me.p.y) && okAt(ox, oz, oy)) { me.p.y = oy; me.v.y = 0; }          // bumped your head
  if (!ok(me.p.x, me.p.z)) {
    // jump at a ledge, or walk into a low one, and you pull yourself up onto it
    const mx = me.p.x - ox, mz = me.p.z - oz, ml = Math.hypot(mx, mz); if (ml > .002 && !G.burden && (!me.g || keys.Space)) { for (const r of [.55, .8, 1.1]) { const a = ox + mx / ml * r, b = oz + mz / ml * r, t = G.ground(a, b, me.p.y + 1.35); if (t > me.p.y + .35 && t < me.p.y + 1.95 && okAt(a, b, t + .02)) { climb = { a: ox, b: me.p.y, c: oz, x: a, y: t + .02, z: b, t: 0, T: .16 + (t - me.p.y) * .13 }; me.p.set(ox, me.p.y, oz); noise(.16, 700, 300, .10); return; } } }
    const go = t => { const k = Math.max(.4, Math.cos(t)); return [ox + (mx * Math.cos(t) - mz * Math.sin(t)) * k, oz + (mx * Math.sin(t) + mz * Math.cos(t)) * k]; }, way = [.6, -.6, 1.15, -1.15, 1.6, -1.6].map(go).find(q => ok(...q)); if (way) { me.p.x = way[0]; me.p.z = way[1]; } else if (ok(me.p.x, oz)) me.p.z = oz; else if (ok(ox, me.p.z)) me.p.x = ox; else if (ok(ox, oz)) { me.p.x = ox; me.p.z = oz; }
    else { let best = null; for (const r of [.3, .6, 1, 1.6, 2.4]) { for (let i = 0; i < 12 && !best; i++) { const a = ox + Math.cos(i * .5236) * r, b = oz + Math.sin(i * .5236) * r; if (ok(a, b)) best = [a, b]; } if (best) break; } if (best) { me.p.x = ox + (best[0] - ox) * Math.min(1, dt * 9); me.p.z = oz + (best[1] - oz) * Math.min(1, dt * 9); } }      // never stay stuck inside something
  }
  const d = Math.hypot(me.p.x, me.p.z); if (d > WORLD_R) { me.p.x *= WORLD_R / d; me.p.z *= WORLD_R / d; }
  const g = G.ground(me.p.x, me.p.z, me.p.y); if (me.p.y <= g || (me.g && me.p.y < g + .35 && me.v.y <= 0)) { me.p.y = g; me.v.y = 0; me.g = true; } else me.g = false; if (me.g && keys.Space) { me.v.y = 6.6; me.g = false; }
  if (me.g) me.bob += Math.hypot(me.v.x, me.v.z) * dt * 1.5;
}
let muted = true; try { muted = localStorage.getItem('dune-sound') !== 'on'; } catch { }          // silent until the player turns sound on
function setMuted(v) { muted = v; mute(v); $('mute').textContent = v ? 'Sound off (M)' : 'Sound on (M)'; $('mute').setAttribute('aria-pressed', String(!v)); try { localStorage.setItem('dune-sound', v ? 'off' : 'on'); } catch { } }
setMuted(muted); $('mute').addEventListener('click', e => { sound(); setMuted(!muted); e.currentTarget.blur(); });
addEventListener('keydown', e => { if (e.code === 'KeyM' && !e.repeat && !e.metaKey && !e.ctrlKey) { sound(); setMuted(!muted); } });
for (const n of ['keydown', 'pointerdown']) addEventListener(n, sound);
cv.addEventListener('pointerdown', () => held = true); for (const n of ['pointerup', 'pointercancel']) addEventListener(n, () => held = false);

/* ---- one frame ---- */
const at = new T.Vector3(), eye = new T.Vector3();
const pollPad = makePad(G, { press, turn });
function step(dt) {
  pollPad(dt);
  const paused = G.mode === 'menu' || !$('title').hidden; if (paused) { hud.update(0); return; }
  U.uTime.value += dt * (G.lapse || 1); craft.update(U.uTime.value); const live = !S.opening; great.update(dt); if (relight && (relight -= dt) <= 0) { relight = 0; shadowsDirty(); }
  if (S.opening) openingStep(dt); else if (live && !G.dead && G.mode !== 'cut') { if (G.mode === 'fly') flight(dt); else if (G.mount) G.mount.drive(dt); else walk(dt); }
  if (live) { G.update(dt); G.touch.update(dt); watchBuild(); }
  old.update?.(dt, G); if (old.city) old.city.position.y = Math.sin(U.uTime.value * .25) * .8; wrecks.update(U.uTime.value);
  if (S.opening) { const o = S.opening; cam.position.set(craft.eye[0] + o.sx, craft.floor + 1.62 - o.drop, craft.eye[1] + o.sz); cam.rotation.set(me.pit + o.px, me.yaw + o.py, o.roll, 'YXZ'); }
  else if (G.mode === 'cut') G.cutCam?.(dt);
  else if (G.mode === 'fly') { cam.position.copy(fly); cam.rotation.set(me.pit, me.yaw, 0, 'YXZ'); if (cam.fov !== baseFov) { cam.fov = baseFov; cam.updateProjectionMatrix(); } }
  else { const m = Math.min(1, Math.hypot(me.v.x, me.v.z) / 5), e = me.eye * (G.dead ? .25 : 1); if (G.mount?.camera) G.mount.camera(dt); else cam.position.set(me.p.x, me.p.y + e + (G.mount ? 0 : Math.sin(me.bob * 2) * .035 * m), me.p.z); if (!G.mount?.camera) cam.rotation.set(me.pit + (me.kick || 0), me.yaw, (G.dead ? .9 : 0) + Math.sin(me.bob) * .003 * m, 'YXZ'); }
  cam.updateMatrixWorld(); for (const m of mods) if (live) m.update(dt); dust(dt); cam.updateMatrixWorld(); hud.update(dt); sand.follow(cam.position); sk.position.copy(cam.position);
}
let relight = 0; const farShadow = () => sh.draw(scene, sh.far, new T.Vector3(0, 0, -60), U.uM1);
for (const e of ['fixed', 'built', 'hub']) G.on(e, () => relight = 6);          // the ship changed shape, so its big shadow must be drawn again
function draw() { const f = G.mode === 'cut' || G.mode === 'fly' ? cam.position : me.p.clone().add(at.set(-Math.sin(me.yaw) * 24, 0, -Math.cos(me.yaw) * 24)); sh.draw(scene, sh.near, f, U.uM0); ink.render(scene, cam); }

$('skip').addEventListener('click', endOpening); G.baseFov = () => baseFov;
U.uS1.value = sh.far.rt.depthTexture; bakeDuneShadow(R); scene.updateMatrixWorld(true); farShadow();
const test = location.hash === '#still';
if (!test && G.peek()) { $('title').hidden = false; endOpening(); $('cont').onclick = () => { $('title').hidden = true; G.load(); }; $('fresh').onclick = () => { G.wipe(); $('title').hidden = true; startOpening(); }; } else startOpening();
step(.016); draw(); $('load').remove();
if (test) window.world = { G, mods, SHIP, great, COMMANDS, fly, step, draw, me, cam, U, R, scene, press, hud, craft, keys, wrecks, solids, get opening() { return S.opening; }, endOpening, startOpening };   // for taking test pictures
else { let last = performance.now(), slow = 0, n = 0, was = 0, done = false; R.setAnimationLoop(t => { const dt = (t - last) / 1000; last = t; step(Math.min(.05, Math.max(.001, dt))); draw(); if (dt < .3 && !done) { slow += dt; if (++n === 50) { const a = slow / n;   // lower the resolution until it runs smoothly, but only while that helps
    if (was && a > was * .93) { scale = Math.min(1, scale / .8); size(); done = true; } else if (a > .024 && scale > .5) { was = a; scale *= .8; size(); } else was = 0; n = slow = 0; } } }); }
