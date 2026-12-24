import * as T from 'three';
import { U, Ink, Shadows, bakeDuneShadow, height, mat } from './ink.js';
import { Sand, sky, ruins, solids } from './world.js';
import { KINDS } from './creatures.js';
import { ship } from './ship.js';
import { makeOpening } from './opening.js';
import { machines, strip } from './machines.js';

const $ = i => document.getElementById(i), cv = $('view'), R = new T.WebGLRenderer({ canvas: cv, antialias: false, powerPreference: 'high-performance' });
R.outputColorSpace = T.LinearSRGBColorSpace; R.autoClear = false;
const scene = new T.Scene(), cam = new T.PerspectiveCamera(62, 1, .08, 4000), ink = new Ink(R), sh = new Shadows(R), sand = new Sand(), sk = sky(), old = ruins();
scene.add(sand, old, sk); const craft = ship(scene), wrecks = machines(); scene.add(wrecks);
let scale = 1;
function size() { const w = innerWidth, h = innerHeight, d = Math.min(devicePixelRatio || 1, 2) * scale; R.setPixelRatio(d); R.setSize(w, h, false); cam.aspect = w / h; cam.fov = w < h ? 78 : 62; cam.updateProjectionMatrix(); ink.size(Math.floor(w * d), Math.floor(h * d), Math.max(.6, h * d / 860)); }
addEventListener('resize', size); size();

for (const s of wrecks.solids) if (!solids.some(o => o === s)) solids.push(s);
/* ---- taking machines apart: E pulls the next loose part off the nearest one ---- */
const bag = {}; let near = null;
function salvage(dt) { near = null; if (look !== null || S.opening) return $('take').hidden = true; let best = 1e9; wrecks.list.forEach((w, i) => { const s = wrecks.solids[i] || w.position, d = Math.hypot(s.x - me.p.x, s.z - me.p.z) - (s.r || 1), left = w.userData.parts.findIndex(p => !p.gone); if (left >= 0 && d < 2.6 && d < best) { best = d; near = [w, left]; } }); $('take').hidden = !near; if (near) $('take').textContent = (TOUCH ? 'Tap here' : 'Press E') + ' to take the ' + near[0].userData.parts[near[1]].name; }
function take() { if (!near) return; const [w, i] = near, r = strip(w, i); w.userData.parts[i].gone = true; if (r) { bag[r] = (bag[r] || 0) + 1; $('bag').textContent = Object.entries(bag).map(([k, n]) => k + ' ' + n).join('   '); noise(.35, 2600, 300, .3); tone(180, .2, .12, 'triangle', 90); } }

/* ---- sand kicked up by the animals ---- */
const NG = 420, grains = new T.InstancedMesh(new T.TetrahedronGeometry(1), mat(`void main(){ vec3 n=normalize(vN); float l=dot(n,uSun); vec3 c=mix(vec3(.55,.27,.36),mix(vec3(.90,.47,.46),vec3(1.,.80,.50),fract(vId*3.7)),smoothstep(-.1,.1,l)); put(c,(viewMatrix*vec4(n,0.)).xyz,vZ,-1.,0.); }`), NG);
{ const n = grains.geometry.attributes.position.count; grains.geometry.setAttribute('aP', new T.Float32BufferAttribute(new Float32Array(n * 4), 4)); grains.geometry.setAttribute('aId', new T.Float32BufferAttribute(new Float32Array(n), 1)); }
grains.frustumCulled = false; scene.add(grains);
const gr = Array.from({ length: NG }, () => ({ p: new T.Vector3(0, -99, 0), v: new T.Vector3(), l: 0, s: 0, r: Math.random() * 6 })); let gi = 0;
const fx = (x, y, z, n, w, v) => { while (n--) { const g = gr[gi = (gi + 1) % NG], a = Math.random() * 6.283, q = Math.random(); g.p.set(x + Math.cos(a) * w * q, y, z + Math.sin(a) * w * q); g.v.set(Math.cos(a) * v * .55 * q, v * (.5 + Math.random() * .7), Math.sin(a) * v * .55 * q); g.l = 1; g.s = .015 + Math.random() ** 3 * .11; } };
const D = new T.Object3D(); function dust(dt) { gr.forEach((g, i) => { if (g.l > 0) { g.v.y -= 9 * dt; g.p.addScaledVector(g.v, dt); g.r += dt * 6; if (g.v.y < 0 && g.p.y < height(g.p.x, g.p.z)) g.l = 0; } D.position.copy(g.p); D.rotation.set(g.r, g.r * .7, i); D.scale.setScalar(g.l > 0 ? g.s : 0); D.updateMatrix(); grains.setMatrixAt(i, D.matrix); }); grains.instanceMatrix.needsUpdate = true; }

/* ---- animals ---- */
const zoo = [[0, [-6, -30], 2.2], [0, [40, -60], 0], [0, [-60, -90], 1], [1, [-1.5, -17], -1.9], [1, [36, -46], .6], [1, [-24, 12], 2], [1, [30, 24], 0], [2, [14, -34], -1.25], [2, [-30, 48], 1]].map(([k, p, h], i) => { const b = new KINDS[k](); b.kind = k; b.seed = i * 3.7; b.home = p; b.head = h; b.pos.set(p[0], height(...p) + (k ? 0 : 13 + i * 4), p[1]); if (!k) { b.cx = p[0]; b.cz = p[1]; b.R = 24 + i * 14; b.H = 15 + i * 6; } scene.add(b.g); return b; });

/* ---- player ---- */
const me = { p: new T.Vector3(craft.eye[0], 0, craft.eye[1]), yaw: 0, pit: 0, v: new T.Vector3(), g: true, bob: 0, eye: 1.72 }; me.p.y = craft.floor;
const keys = {}, joy = [0, 0]; let look = null;       // look = index of the animal kind being inspected
const orb = { yaw: .5, pit: .1, d: 6 }, STAGE = [[7.6, 1.02, -.24, 4.4], [5.6, .52, .10, 1.15], [8.8, .48, .20, .9]];
const buttons = () => { $('acts').innerHTML = look === null ? '' : KINDS[look].list.map((c, i) => `<button data-c="${c}" id="act-${c}">${c}</button>`).join(''); document.querySelectorAll('#who button').forEach((b, i) => b.setAttribute('aria-pressed', String((look ?? 3) === i))); mark(); };
const star = () => zoo.find(b => b.kind === look), mark = () => { if (look !== null) document.querySelectorAll('#acts button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.c === star().clip))); };
function inspect(k) {
  if (S.opening) endOpening(); cut = look === null; look = k; $('pad').hidden = k !== null; if (k !== null) { document.exitPointerLock?.(); const b = star(); const s = STAGE[k]; b.saved ??= 1; const at = [[-1, -18], [0, -13], [0, -15]][k]; b.pos.set(at[0], height(...at) + (k ? 0 : 4.6), at[1]); b.head = -1.25; b.play(['glide', 'idle', 'rest'][k]); orb.d = s[0]; orb.yaw = b.head + 1.571 - s[1]; orb.pit = s[2]; }
  if (k !== null) for (const b of zoo) if (!b.kind && b !== star() && Math.hypot(b.pos.x - 4, b.pos.z + 9) < 26) b.pos.set(-40, height(-40, -70) + 24, -70); else if (b !== star() && Math.hypot(b.pos.x - 4, b.pos.z + 9) < 14) { const a = b.seed; b.pos.set(b.home[0], 0, b.home[1]); if (Math.hypot(b.home[0] - 4, b.home[1] + 9) < 14) b.pos.set(-8 + Math.cos(a) * 6, 0, -44); }
  $('hint').textContent = k === null ? HINT : TOUCH ? 'Drag to turn. Pick an animation below.' : 'Drag to turn, scroll to zoom, Q and E change the animation, F goes back to walking.'; buttons();
}
const TOUCH = matchMedia('(pointer:coarse)').matches, HINT = TOUCH ? 'Drag to look. Left pad walks.' : 'Click to look around. WASD walk, Shift run, Space jump. 1, 2, 3 inspect an alien. E takes machines apart. R replays the opening.';
$('who').addEventListener('click', e => { const b = e.target.closest('button'); if (b) { const i = +b.dataset.i; inspect(i === 3 ? null : i); b.blur(); } });
$('acts').addEventListener('click', e => { const b = e.target.closest('button'); if (b) { star().play(b.dataset.c); mark(); b.blur(); } });
addEventListener('keydown', e => { if (e.metaKey || e.ctrlKey) return; keys[e.code] = 1; if (/^Digit[123]$/.test(e.code)) inspect(+e.code[5] - 1); if (e.code === 'KeyE' && !e.repeat && look === null && !S.opening) take(); if (e.code === 'KeyF') inspect(null); if (e.code === 'KeyR' && look === null) startOpening(); if (look !== null && (e.code === 'KeyE' || e.code === 'KeyQ')) { const L = KINDS[look].list; star().play(L[(L.indexOf(star().clip) + (e.code === 'KeyE' ? 1 : 3)) % 4]); mark(); } if (/Space|Arrow/.test(e.code)) e.preventDefault(); });
addEventListener('keyup', e => keys[e.code] = 0); addEventListener('blur', () => { for (const k in keys) keys[k] = 0; });
const turn = (x, y, s) => { if (look === null) { me.yaw -= x * s; me.pit = Math.max(-1.4, Math.min(1.4, me.pit - y * s)); } else { orb.yaw -= x * s * 1.6; orb.pit = Math.max(-.12, Math.min(1.3, orb.pit + y * s * 1.6)); } };
const drag = new Map(); cv.addEventListener('pointerdown', e => { cv.setPointerCapture(e.pointerId); drag.set(e.pointerId, [e.clientX, e.clientY]); if (look === null && e.pointerType === 'mouse') try { cv.requestPointerLock()?.catch?.(() => { }); } catch { } });
cv.addEventListener('pointermove', e => { if (document.pointerLockElement === cv) return turn(e.movementX, e.movementY, .0021); const d = drag.get(e.pointerId); if (d) { turn(e.clientX - d[0], e.clientY - d[1], .0045); d[0] = e.clientX; d[1] = e.clientY; } });
for (const n of ['pointerup', 'pointercancel']) cv.addEventListener(n, e => drag.delete(e.pointerId));
addEventListener('wheel', e => { if (look !== null) orb.d = Math.max(2.5, Math.min(26, orb.d * Math.exp(e.deltaY * .0012))); }, { passive: true });
{ const pad = $('pad'), kn = $('knob'); const mv = e => { const r = pad.getBoundingClientRect(); let x = (e.clientX - r.left) / r.width * 2 - 1, y = (e.clientY - r.top) / r.height * 2 - 1; const l = Math.max(1, Math.hypot(x, y)); joy[0] = x / l; joy[1] = y / l; kn.style.transform = `translate(${joy[0] * 34}px,${joy[1] * 34}px)`; }; let on = 0; pad.addEventListener('pointerdown', e => { on = 1; pad.setPointerCapture(e.pointerId); mv(e); }); pad.addEventListener('pointermove', e => on && mv(e)); for (const n of ['pointerup', 'pointercancel']) pad.addEventListener(n, () => { on = 0; joy[0] = joy[1] = 0; kn.style.transform = ''; }); }

function walk(dt) {
  let x = (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0) + joy[0], z = (keys.KeyS || keys.ArrowDown ? 1 : 0) - (keys.KeyW || keys.ArrowUp ? 1 : 0) + joy[1]; const l = Math.hypot(x, z), sp = keys.ShiftLeft || keys.ShiftRight ? 10.5 : 5; if (l > 1) { x /= l; z /= l; }
  const c = Math.cos(me.yaw), s = Math.sin(me.yaw), k = 1 - Math.exp(-dt * (me.g ? 11 : 2.5)); me.v.x += ((x * c + z * s) * sp - me.v.x) * k; me.v.z += ((z * c - x * s) * sp - me.v.z) * k; me.v.y -= 15 * dt; const ox = me.p.x, oz = me.p.z; me.p.addScaledVector(me.v, dt);
  for (const o of solids) { const dx = me.p.x - o.x, dz = me.p.z - o.z, r = o.r + .4, d = Math.hypot(dx, dz); if (d < r && d > .001) { me.p.x = o.x + dx / d * r; me.p.z = o.z + dz / d * r; } }
  if (!craft.free(me.p.x, me.p.z)) { if (craft.free(me.p.x, oz)) me.p.z = oz; else if (craft.free(ox, me.p.z)) me.p.x = ox; else if (craft.free(ox, oz)) { me.p.x = ox; me.p.z = oz; } }
  const d = Math.hypot(me.p.x, me.p.z); if (d > 440) { me.p.x *= 440 / d; me.p.z *= 440 / d; }
  const g = craft.ground(me.p.x, me.p.z); if (me.p.y <= g || (me.g && me.p.y < g + .35 && me.v.y <= 0)) { me.p.y = g; me.v.y = 0; me.g = true; } else me.g = false; if (me.g && keys.Space) { me.v.y = 6.6; me.g = false; }
  if (me.g) me.bob += Math.hypot(me.v.x, me.v.z) * dt * 1.5;
}
const { mute, startOpening, endOpening, openingStep, noise, tone, sound, S } = makeOpening({ $, craft, me, keys, hint: () => HINT, held: () => held });
let held = false;
let muted = true; try { muted = localStorage.getItem('dune-sound') !== 'on'; } catch { }          // silent until the player turns sound on
function setMuted(v) { muted = v; mute(v); $('mute').textContent = v ? 'Sound off (M)' : 'Sound on (M)'; $('mute').setAttribute('aria-pressed', String(!v)); try { localStorage.setItem('dune-sound', v ? 'off' : 'on'); } catch { } }
setMuted(muted); $('mute').addEventListener('click', e => { sound(); setMuted(!muted); e.currentTarget.blur(); });
addEventListener('keydown', e => { if (e.code === 'KeyM' && !e.repeat && !e.metaKey && !e.ctrlKey) { sound(); setMuted(!muted); } });
for (const n of ['keydown', 'pointerdown']) addEventListener(n, sound);
cv.addEventListener('pointerdown', () => held = true); for (const n of ['pointerup', 'pointercancel']) addEventListener(n, () => held = false);
let cut = false; const at = new T.Vector3(), eye = new T.Vector3();
function step(dt) {
  U.uTime.value += dt; craft.update(U.uTime.value); if (S.opening) openingStep(dt); else if (look === null) walk(dt);
  for (const b of zoo) { const st = b.kind === look && b === star(); b.pose(dt); if (!st) b.think(dt, me.p); b.place(dt, st, fx); b.apply(U.uTime.value + b.seed, dt); }
  if (old.city) old.city.position.y = Math.sin(U.uTime.value * .25) * .8;
  dust(dt); wrecks.update(U.uTime.value); salvage(dt);
  if (S.opening) { const o = S.opening; cam.position.set(craft.eye[0] + o.sx, craft.floor + 1.62 - o.drop, craft.eye[1] + o.sz); cam.rotation.set(me.pit + o.px, me.yaw + o.py, o.roll, 'YXZ'); }
  else if (look === null) { const m = Math.min(1, Math.hypot(me.v.x, me.v.z) / 5); cam.position.set(me.p.x, me.p.y + me.eye + Math.sin(me.bob * 2) * .035 * m, me.p.z); cam.rotation.set(me.pit, me.yaw, Math.sin(me.bob) * .003 * m, 'YXZ'); }
  else { const b = star(), s = STAGE[look]; at.set(b.pos.x, height(b.pos.x, b.pos.z) + s[3], b.pos.z); if (look === 1) at.y += Math.max(0, b.cur.y || 0) * .5; eye.set(Math.sin(orb.yaw) * Math.cos(orb.pit), Math.sin(orb.pit), Math.cos(orb.yaw) * Math.cos(orb.pit)).multiplyScalar(orb.d * Math.min(1.6, Math.max(1, 1.25 / cam.aspect))).add(at); eye.y = Math.max(eye.y, height(eye.x, eye.z) + .35); cam.position.lerp(eye, me.snap || cut ? 1 : 1 - Math.exp(-dt * 9)); cam.lookAt(at); cut = false; }
  cam.updateMatrixWorld(); sand.follow(cam.position); sk.position.copy(cam.position);
}
function draw() { const f = look === null ? me.p.clone().add(at.set(-Math.sin(me.yaw) * 24, 0, -Math.cos(me.yaw) * 24)) : star().pos; sh.draw(scene, sh.near, f, U.uM0); ink.render(scene, cam); }

inspect(null); $('hint').textContent = HINT; startOpening(); $('take').addEventListener('click', take); $('skip').addEventListener('click', endOpening);
U.uS1.value = sh.far.rt.depthTexture; bakeDuneShadow(R); for (const b of zoo) b.g.visible = false; scene.updateMatrixWorld(true); sh.draw(scene, sh.far, new T.Vector3(0, 0, -60), U.uM1); for (const b of zoo) b.g.visible = true;
step(.016); draw(); $('load').remove();
if (location.hash === '#still') window.world = { step, draw, me, zoo, orb, inspect, cam, U, R, get look() { return look; }, craft, keys, wrecks, solids, take, get near() { return near; }, get opening() { return S.opening; }, endOpening, startOpening };   // for taking test pictures
else { let last = performance.now(), slow = 0, n = 0, was = 0, done = false; R.setAnimationLoop(t => { const dt = (t - last) / 1000; last = t; step(Math.min(.05, Math.max(.001, dt))); draw(); if (dt < .3 && !done) { slow += dt; if (++n === 50) { const a = slow / n;   // lower the resolution until it runs smoothly, but only while that helps
    if (was && a > was * .93) { scale = Math.min(1, scale / .8); size(); done = true; } else if (a > .024 && scale > .5) { was = a; scale *= .8; size(); } else was = 0; n = slow = 0; } } }); }
