// Where the animals live and what they throw at you. None in the open desert, a few in each old town, and a great many in the
// city, thickest round the machines worth taking apart. Only the ones near you exist.
import * as T from 'three';
import { mat } from './ink.js';
import { TOWN } from './species.js';
import { WILD, HERDS } from './herd.js';
import { PEAKS } from './peaks.js';
import { hives } from './hives.js'; import { FOLK } from './folk.js'; import { MADE } from './made.js'; import { FIRST, ROAM } from './first.js';

const { sin, cos, hypot } = Math, PI2 = Math.PI * 2, R = Math.random;
export const KINDS = { ...TOWN, ...WILD, ...PEAKS, ...FOLK, ...MADE, ...FIRST };
export const NESTS = [                                        // id, x, z, how far they roam from it, who
  { id: 'row',    x: -650, z: -1130, r: 34, pack: { Skitter: 3, Burster: 1 } },
  { id: 'dunes',  x: 1290, z: -560,  r: 34, pack: { Skitter: 3, Spitter: 1 } },
  { id: 'mast',   x: -1010, z: 900,  r: 34, pack: { Skitter: 2, Kite: 2 } },
  { id: 'maw',    x: 1118, z: 1470,  r: 26, pack: { Lurker: 2, Spitter: 1, Skitter: 2 } },
  { id: 'gate',   x: 520, z: -2390,  r: 30, pack: { Skitter: 5 } },
  { id: 'hall',   x: 400, z: -2550,  r: 34, pack: { Ram: 1, Skitter: 4, Spitter: 1 } },
  { id: 'market', x: 690, z: -2560,  r: 34, pack: { Burster: 4, Lurker: 2 } },
  { id: 'street', x: 700, z: -2715,  r: 36, pack: { Lurker: 3, Kite: 2, Skitter: 3 } },
  { id: 'yard',   x: 405, z: -2920,  r: 36, pack: { Spitter: 2, Ram: 1, Burster: 3 } },
  { id: 'west',   x: 330, z: -2735,  r: 34, pack: { Skitter: 6, Spitter: 1 } },
  { id: 'south',  x: 575, z: -2985,  r: 34, pack: { Lurker: 2, Kite: 3, Burster: 2 } },
  { id: 'made1',  x: 628, z: -2905, r: 30, pack: { MadeHowler: 2, MadeSkitter: 3 } },
  { id: 'made2',  x: 455, z: -2650, r: 28, pack: { MadeLurker: 1, MadeSkitter: 3 } },
  { id: 'made3',  x: 610, z: -2600, r: 28, pack: { MadeRam: 1, MadeHowler: 1 } },
  { id: 'well',   x: 534, z: -2694,  r: 14, y: 13, pack: { Matron: 1 } },
  ...HERDS, ...ROAM,
];
const BACK = 900;                                             // seconds before a killed animal's place is taken by another. The Matron stays dead
const ball = (a, b) => { const g = new T.IcosahedronGeometry(1, 2), n = g.attributes.position.count; g.setAttribute('aP', new T.Float32BufferAttribute(new Float32Array(n * 4), 4)); g.setAttribute('aId', new T.Float32BufferAttribute(new Float32Array(n), 1)); return g; };
export function make(G) {
  const me = G.me, home = Object.fromEntries(NESTS.map(n => [n.id, { on: false, dead: {} }])), pool = {}, O = new T.Object3D(), V = new T.Vector3(); let warned = false; hives(G);
  const inst = (n, frag, g = ball()) => { const m = new T.InstancedMesh(g, mat(frag), n); m.frustumCulled = false; m.visible = false; G.scene.add(m); return m; };
  const acid = inst(60, `void main(){ vec3 n=normalize(vN); float l=dot(n,uSun); put(mix(vec3(.45,.72,.12),mix(vec3(.72,1.,.22),vec3(.96,1.,.72),step(.6,l)),step(-.1,l)),(viewMatrix*vec4(n,0.)).xyz*.5,vZ,.62,0.); }`), pools = inst(24, `void main(){ vec3 n=normalize(vN); float q=n3(vec3(vW.xz*2.2,uTime*.6)); put(q>.62?vec3(.94,1.,.62):q>.45?vec3(.70,.96,.22):vec3(.46,.70,.16),vec3(0.,0.,0.),vZ,.63,0.); }`), fire = inst(40, `void main(){ vec3 n=normalize(vN); float q=n3(vW*1.4-vec3(0.,uTime*2.,0.)); put(q>.6?vec3(1.,.97,.74):q>.44?vec3(1.,.72,.24):vec3(.94,.34,.22),vec3(0.),vZ,-1.,0.); }`);
  const torus = new T.TorusGeometry(1, .03, 6, 60).rotateX(Math.PI / 2); { const n = torus.attributes.position.count; torus.setAttribute('aP', new T.Float32BufferAttribute(new Float32Array(n * 4), 4)); torus.setAttribute('aId', new T.Float32BufferAttribute(new Float32Array(n), 1)); } const rings = inst(4, `void main(){ put(vec3(1.,.90,.55),vec3(0.),vZ,.7,0.); }`, torus);
  const globs = [], puddles = [], bangs = [], waves = [];
  // a gob of acid thrown so that it comes down where you will be
  G.spit = (from, at, T0, off, who) => { const t = Math.max(.5, T0 * Math.min(1.5, hypot(at.x - from.x, at.z - from.z) / 16)), lead = G.mount ? .5 : .7, a = R() * PI2, x = at.x + (G.mount ? 0 : me.v.x) * t * lead + cos(a) * off, z = at.z + (G.mount ? 0 : me.v.z) * t * lead + sin(a) * off; globs.push({ p: from.clone(), v: new T.Vector3((x - from.x) / t, (at.y - from.y) / t + 9 * t, (z - from.z) / t), who, t: 0 }); };
  G.blast = (x, y, z, r, dmg, who) => { for (let i = 0; i < 9; i++) bangs.push({ x: x + (R() - .5) * r * .5, y: y + R() * r * .3, z: z + (R() - .5) * r * .5, r: r * (.25 + R() * .3), t: 0, d: .35 + R() * .3 }); G.fx(x, y - .5, z, 60, 1.5, 6); const d = hypot(me.p.x - x, me.p.z - z), far = Math.max(0, 1 - d / 90); G.snd.noise(1, 900, 60, .9 * far * far); G.snd.tone(80, .7, .6 * far * far, 'sine', 26); if (d < r && Math.abs(me.p.y - y) < 4) G.hurt(dmg * (1 - d / r * .6) * (G.mount ? .5 : 1), { x, z }, 9); for (const b of [...G.beasts]) if (b !== who && !b.dead) { const e = hypot(b.pos.x - x, b.pos.z - z); if (e < r + b.body) b.hit(45, G, false); } };
  G.quake = (x, y, z, r, dmg) => { waves.push({ x, y, z, r, dmg, t: 0, hit: false }); G.fx(x, y, z, 70, 3, 6); G.snd.noise(1.2, 400, 50, .9); G.snd.tone(55, 1, .7, 'sine', 24); };
  G.brood = (b, n) => { for (let i = 0; i < n; i++) { const a = b.head + Math.PI + (i - n / 2) * .6; add('Skitter', null, b.pos.x + sin(a) * 5, b.pos.z + cos(a) * 5, 'brood' + i, b.home).rouse(G); } };
  function add(kind, nest, x, z, slot, at) { const K = KINDS[kind], b = pool[kind]?.pop() || new K(); b.G = G; b.nest = nest; b.slot = slot; b.lured = b.entry = b.penned = b.goalTrap = b.think = b.go2 = b.leap = null; b.tame = b.riding = false; b.pet = b.friend = b.prey = b.goal = null; b.brood = null; b.hailed = b.camp = b.mate = null; b.fed = b.munch = b.blow = b.v = 0; b.quarry = b.vex = b.raid = b.corpse = b.weak = null; b.sleepy = false; b.eating = false; if (Object.hasOwn(b, 'hit')) delete b.hit; b.kind = b.kindName = kind; b.revive(); b.home = at || [x, z]; b.pos.set(x, G.ground(x, z, at ? me.p.y + 2 : nest?.y ?? G.landY(x, z) + 1.5) + (K.flies ? 14 : 0), z); b.m.visible = true; G.scene.add(b.g); G.beasts.push(b); b.g.rotation.set(0, b.head, 0); return b; }
  const remove = b => { b.hidden?.(); G.scene.remove(b.g); G.beasts.splice(G.beasts.indexOf(b), 1); (pool[b.kind] ??= []).push(b); };
  const open = (x, z, y0) => { const y = G.ground(x, z, y0 ?? G.landY(x, z) + 1.5); if (y0 && y < y0 - 3) return false; return !G.blocks.some(f => f(x, z, y)) && !G.solids.some(o => !(o.w && G.touch?.on(o.x, o.z)) && hypot(o.x - x, o.z - z) < o.r + 1.2); };
  G.killed = (b, self) => { G.kills[b.kind] = (G.kills[b.kind] || 0) + 1; if (b.nest) home[b.nest.id].dead[b.slot] = Math.round(G.time); if (!self) for (const [r, n] of Object.entries(b.constructor.drops)) { const k = n < 1 ? +(R() < n) : n; if (k) G.drop(r, b.pos.x, b.pos.z, k, b.pos.y + 1); } G.emit('kill', b); if (b.constructor.boss) { G.toast('The Matron is dead'); G.flags.matron = 1; } };
  G.saves.nests = { get: () => Object.fromEntries(NESTS.filter(n => Object.keys(home[n.id].dead).length).map(n => [n.id, home[n.id].dead])), set(d) { for (const b of [...G.beasts]) remove(b); for (const k in home) { home[k].on = false; home[k].dead = d[k] || {}; } } };
  // gunfire carries: anything close enough comes to look
  G.on('shot', loud => { for (const b of G.beasts) if (!b.dead && !b.tame && b.far(me.p) < loud) b.rouse(G); });
  let scan = 0;
  function wander(b, dt) { if (b.lured?.(dt, G)) return; if (b.rest) return b.rest(dt, G); if (b.kind === 'Lurker' && b.state !== 'home') { b.pace = 0; return; } b.nap = (b.nap ?? R() * 4) - dt; if (b.nap < 0) { b.nap = 2 + R() * 6; const d = hypot(b.pos.x - b.home[0], b.pos.z - b.home[1]); b.roam = R() < .45 && d < 14 ? null : d > 10 ? Math.atan2(b.home[0] - b.pos.x, b.home[1] - b.pos.z) : R() * PI2; } if (b.state === 'home') { const d = hypot(b.pos.x - b.home[0], b.pos.z - b.home[1]); if (d < 4 || b.st > 25) b.go('idle'); else return b.walk(G, Math.atan2(b.home[0] - b.pos.x, b.home[1] - b.pos.z), b.constructor.speed * .6, dt); } b.pace = 0; if (b.roam != null) b.walk(G, b.roam, b.constructor.speed * .22, dt, 2); }
  // an animal going for something other than you: it sees the same game, with its prey standing where you would be. q = { p, hurt(n, who) }
  const mock = Object.create(G), them = { p: null, v: { x: 0, y: 0, z: 0 }, yaw: 0, pit: 0, g: true }; let prey = null, hunter = null; Object.assign(mock, { me: them, mount: null, hurt: n => prey.hurt(n, hunter), spit: (f, at, ...r) => { G.spit(f, at, ...r); prey.hurt(9, hunter); }, quake: (x, y, z, r, dmg) => { G.quake(x, y, z, r, dmg); if (hypot(prey.p.x - x, prey.p.z - z) < r) prey.hurt(dmg * .5, hunter); }, blast: (x, y, z, r, dmg, who) => { G.blast(x, y, z, r, dmg, who); if (hypot(prey.p.x - x, prey.p.z - z) < r + 1.5) prey.hurt(dmg * 2, hunter); } });
  const instead = (b, q) => { prey = q; hunter = b; them.p = q.p; return mock; };
  G.fauna = { add, remove, home };
  return { NESTS, add, remove, home, update(dt) {
    const eye = G.mode === 'fly' ? G.cam.position : me.p, awake = !G.dead && !G.won && G.mode !== 'fly' && G.mode !== 'cut';
    if ((scan -= dt) < 0) { scan = .5; for (const n of NESTS) { const h = home[n.id], d = hypot(n.x - eye.x, n.z - eye.z); if (!h.on && (n.open ? d < n.r + 165 && true : d < n.r + 78 && G.built(n.x, n.z))) { h.on = true; for (const [k, c] of Object.entries(n.pack)) for (let i = 0; i < c; i++) { const slot = k + i, t = h.dead[slot]; if (t !== undefined && (KINDS[k].boss || G.time - t < BACK)) continue; delete h.dead[slot]; let x = n.x, z = n.z; for (let q = 0; q < 40; q++) { const a = R() * PI2, e = Math.sqrt(R()) * n.r * (KINDS[k].boss ? .3 : 1); x = n.x + cos(a) * e; z = n.z + sin(a) * e; if (open(x, z, n.y) && hypot(x - eye.x, z - eye.z) > 24) break; } add(k, n, x, z, slot); } } else if (h.on && d > n.r + (n.open ? 215 : 125)) { h.on = false; for (const b of [...G.beasts]) if (b.nest === n && !b.awake) remove(b); } } for (const b of [...G.beasts]) if (b.far(eye) > 260 && !(b.entry && G.farm?.follow.includes(b.entry))) remove(b); }
    for (const b of [...G.beasts]) { b.st += dt; b.flash = Math.max(0, b.flash - dt); const d = b.far(me.p), K = b.constructor;
      if (b.dead) { b.gone += dt; if (b.corpse) b.gone = Math.min(b.gone, 3); if (K.flies) b.fallDead(G, dt); else b.fall(G, dt); if (b.gone > 12) { remove(b); continue; } if (b.gone > 9) b.pos.y -= dt * .5; }
      else { b.cool -= dt; b.pace = b.striking ? b.pace : 0; const out = hypot(me.p.x - b.home[0], me.p.z - b.home[1]);
        if (!b.awake && !b.tame && awake && d < K.sight * (G.flags.left && !K.meek ? 1.5 : 1) * (G.mount ? 1.3 : G.isNight?.() && !G.torchOn() ? .55 : 1) && Math.abs(me.p.y - b.pos.y) < 25 && !G.god) { b.rouse(G); for (const o of G.beasts) if (o.kind === b.kind && !o.awake && !o.dead && o.kind !== 'Lurker' && o.pos.distanceTo(b.pos) < 22) o.rouse(G); if (!warned && !K.meek && !G.gunOut && !G.mount) { warned = true; G.toast(G.TOUCH ? 'Something has seen you. Tap Fire to draw your gun' : 'Something has seen you. Click to draw your gun'); } }
        if (b.awake && !b.raid && (!awake || (!K.meek && out > 110) || d > 95)) { b.awake = false; b.go('home'); }
        if (b.leaping(dt)) { } else if (b.awake) { const q = b.quarry?.(dt); if (q) b.act(dt, instead(b, q), q.p, b.far(q.p), b.aim(q.p)); else b.act(dt, G, me.p, d, b.aim(me.p)); if ((b.growl = (b.growl ?? 2) - dt) < 0) { b.growl = 3 + R() * 6; b.cry(G, .4, .8 + R() * .5); } } else wander(b, dt); if (!b.leap) { b.crowd(G); if (!K.flies && !b.air && b !== G.pets?.ridden && d < b.body + .6 && d > .01 && Math.abs(me.p.y - b.pos.y) < K.tall) { const k = (b.body + .6 - d) * Math.min(1, dt * 8), x = b.pos.x + (b.pos.x - me.p.x) / d * k, z = b.pos.z + (b.pos.z - me.p.z) / d * k; if (!b.shut(G, x, z)) { b.pos.x = x; b.pos.z = z; } } if (!K.flies) b.fall(G, dt); }
        // run over by the buggy
        if (G.mount && d < b.body + 1.7 && !b.rammed) { const v = Math.abs(me.p.y - b.pos.y) > 4 ? 0 : Math.abs((G.mount.kind === 'buggy' ? G.buggy : G.mount).speed || 0); if (v > 7) { b.rammed = .7; b.hit(v * 5, G, false); G.fx(b.pos.x, b.pos.y + .6, b.pos.z, 18, 1, 4); if (!K.boss && b.body < 1.2) { b.vy = 5; b.air = true; } G.buggy.body.v.multiplyScalar(b.body > 1.1 ? .35 : .85); } } b.rammed = b.rammed ? Math.max(0, b.rammed - dt) : 0; }
      if (b.far(G.cam.position) < 230) { b.pose(dt); if (b.sleepy) b.liftW = -.40 * K.tall; b.settle(dt); } if (!b.own) b.g.rotation.set(0, b.head, 0); b.g.updateMatrixWorld(true); }
    // acid in the air, acid on the ground
    for (let i = globs.length; i--;) { const g = globs[i]; g.t += dt; g.v.y -= 18 * dt; g.p.addScaledVector(g.v, dt); const y = G.ground(g.p.x, g.p.z, g.p.y + .4), near = hypot(g.p.x - me.p.x, g.p.z - me.p.z) < 1.1 && g.p.y < me.p.y + 2.2 && g.p.y > me.p.y - .5; if (near || g.p.y < y + .15 || g.t > 5 || (g.t > .3 && G.blocks.some(f => f(g.p.x, g.p.z, g.p.y - 1)))) { globs.splice(i, 1); const d = hypot(g.p.x - me.p.x, g.p.z - me.p.z); if (near || d < 1.9) G.hurt((near ? 11 : 6) * (G.mount ? .4 : 1), g.p, 3); if (puddles.length > 22) puddles.shift(); puddles.push({ x: g.p.x, y, z: g.p.z, r: 1.3 + R() * .5, t: 0 }); const f = Math.max(0, 1 - d / 60); G.snd.noise(.5, 3800, 900, .3 * f * f, 'bandpass', 1.2); G.fx(g.p.x, y, g.p.z, 10, .8, 2.4); } }
    for (let i = puddles.length; i--;) { const q = puddles[i]; q.t += dt; if (q.t > 5) { puddles.splice(i, 1); continue; } if (me.g && !G.mount && Math.abs(me.p.y - q.y) < .6 && hypot(q.x - me.p.x, q.z - me.p.z) < q.r && q.t < 4.3 && (q.b = (q.b || 0) - dt) < 0) { q.b = .5; G.hurt(3); } }
    for (let i = bangs.length; i--;) if ((bangs[i].t += dt) > bangs[i].d) bangs.splice(i, 1);
    for (let i = waves.length; i--;) { const w = waves[i]; w.t += dt; const r = w.t * 15; if (r > w.r) { waves.splice(i, 1); continue; } const d = hypot(me.p.x - w.x, me.p.z - w.z); if (!w.hit && Math.abs(d - r) < .9) { w.hit = true; if (me.g || G.mount) G.hurt(w.dmg * (1 - r / w.r * .5) * (G.mount ? .5 : 1), w, 8); } }
    const draw = (m, L, f) => { const n = Math.min(L.length, m.instanceMatrix.count); m.count = n; m.visible = n > 0; for (let i = 0; i < n; i++) { f(L[i]); O.updateMatrix(); m.setMatrixAt(i, O.matrix); } if (n) m.instanceMatrix.needsUpdate = true; };
    draw(acid, globs, g => { O.position.copy(g.p); O.rotation.set(0, Math.atan2(g.v.x, g.v.z), 0); O.scale.set(.19, .19, .28); }); draw(pools, puddles, q => { O.position.set(q.x, q.y, q.z); O.rotation.set(0, q.x, 0); const s = q.r * Math.min(1, q.t * 5) * Math.min(1, (5 - q.t) * 1.4); O.scale.set(s, .06, s * .85); }); draw(fire, bangs, b => { const k = b.t / b.d; O.position.set(b.x, b.y + k * .8, b.z); O.rotation.set(b.x, k * 2, b.z); O.scale.setScalar(b.r * 2 * Math.sqrt(k) * (1 - k * k) + .001); }); draw(rings, waves, w => { O.position.set(w.x, w.y + .35, w.z); O.rotation.set(0, 0, 0); O.scale.set(w.t * 15 + .1, 9 * (1 - w.t * 15 / w.r) + .5, w.t * 15 + .1); });
  } };
}
