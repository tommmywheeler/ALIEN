// Raids on your base. They are rare: now and then on a dark night, and tougher ones inside a dust storm. Raiders go for everything: you, your
// animals and your walls. Also what stands against them: turrets that shoot by themselves and spike traps that snap.
import * as T from 'three';
import { Prop, propMat, turretBase, turretGun } from './props.js';
import { BUILD } from './data.js';
import * as M from './basemodels.js';
const { sin: S, cos: C, PI, min, max, hypot, abs, atan2, random: R, round } = Math, cl = (v, a = 0, b = 1) => min(b, max(a, v)), rnd = L => L[Math.floor(R() * L.length)];
const NAME = Object.fromEntries(BUILD.map(b => [b.id, b.name.toLowerCase()])), WANT = ['you', 'stuff', 'pen'], REST = 1500;      // seconds before there can be another
export function make(G) {
  const { me, snd } = G, F = () => G.flags, V = new T.Vector3(), D = new T.Vector3(), E = new T.Vector3(), pieces = () => G.camp.grid() ? G.camp.pieces() : [];
  let raid = null, plan = null, dark = false, said = 0;
  // the middle of everything you have built
  const middle = () => { const L = pieces(); if (!L.length) return null; let x = 0, z = 0; for (const p of L) { const [a, b] = G.camp.middle(p); x += a; z += b; } return { x: x / L.length, z: z / L.length }; };
  const ready = () => { const L = pieces(); return L.length >= 9 && L.filter(p => p.t === 'wall' || p.t === 'door').length >= 3; }, home = r => { const m = middle(); return m && !G.under && hypot(m.x - me.p.x, m.z - me.p.z) < r ? m : null; };
  const pack = kind => { const k = F().raids || 0, L = []; if (kind === 'storm') { for (let i = 0; i < 4 + min(3, k); i++) L.push(rnd(['Howler', 'Tusker', 'MadeSkitter', 'MadeHowler'])); if (k > 0) L.push(rnd(['Frostmane', 'Lurker'])); if (k > 2) L.push('Ram'); } else { for (let i = 0; i < 5 + min(4, k); i++) L.push(i % 4 === 3 ? 'Howler' : i === 5 ? 'Burster' : 'Skitter'); } return L; };

  function start(kind = 'night') {
    const m = middle(); if (raid || !m || G.under || G.won) return false; const a = R() * 6.28, L = pack(kind); raid = { kind, broke: 0, t: 0, all: L.length, list: [], m, over: false };
    L.forEach((k, i) => { for (let q = 0; q < 16; q++) { const b = a + (R() - .5) * (.9 + q * .15), r = 58 + R() * 14 + i * 1.5, x = m.x + S(b) * r, z = m.z + C(b) * r, y = G.landY(x, z); if (G.blocks.some(f => f(x, z, y + .2)) || G.solids.some(o => hypot(o.x - x, o.z - z) < o.r + 1.5)) continue; const e = G.fauna.add(k, null, x, z, 0, [x, z]); e.pos.y = y; e.head = atan2(m.x - x, m.z - z); e.raid = raid; e.want = WANT[i % 3]; e.quarry = aim; e.awake = true; e.onWake?.(G); e.pickT = 0; raid.list.push(e); break; } });
    raid.all = raid.list.length; if (!raid.all) { raid = null; return false; } F().raidWait = round(G.time) + REST; const x = m.x + S(a) * 60, z = m.z + C(a) * 60; raid.from = { x, z }; G.toast(kind === 'storm' ? 'Something big is coming in the storm! Defend your base' : 'Raiders! They are coming for your base');
    for (const [f, q] of [[196, 0], [185, .5], [196, 1], [165, 1.5]]) snd.tone(f, .45, .16, 'sawtooth', f * .8, q); snd.noise(1.6, 300, 900, .3, 'bandpass', 1, .3); G.rumble?.(.7, 500); G.emit('raid', kind); return true;
  }
  function finish(won) { if (!raid || raid.over) return; raid.over = true; for (const b of raid.list) if (!b.dead && G.beasts.includes(b)) { b.quarry = leave; b.gone2 = 0; } if (won) { F().raids = (F().raids || 0) + 1; const n = 4 + min(6, F().raids); G.add('plate', n); G.toast(`You saved your base! ${n} scrap from what they left behind`); [392, 523, 659, 784].forEach((f, i) => snd.tone(f, .4, .10, 'triangle', f, i * .12)); } else G.toast('The raiders have run off'); raid = null; F().raidWait = round(G.time) + REST; G.save(); }
  const leave = function (dt) { const b = this; if ((b.gone2 += dt) > 9 || b.far(me.p) > 75) { b.quarry = b.raid = null; b.hp = 0; G.fauna.remove(b); return null; } const a = atan2(b.pos.x - me.p.x, b.pos.z - me.p.z); return b.away ??= { p: new T.Vector3(b.pos.x + S(a) * 120, b.pos.y, b.pos.z + C(a) * 120), hurt() { } }; };

  // ---- what a raider goes for ----
  const near = (p, b, out) => { if (G.camp.EDGE[p.t]) { const [x, z, u, v] = G.camp.along(p), k = cl((b.pos.x - x) * u + (b.pos.z - z) * v, -1.3, 1.3); return out.set(x + u * k, p.y, z + v * k); } const [x, z] = G.camp.middle(p), dx = b.pos.x - x, dz = b.pos.z - z, d = hypot(dx, dz) || 1, r = min(d, G.camp.half(p)); return out.set(x + dx / d * r, p.y, z + dz / d * r); };
  const loot = p => p.t !== 'floor' && p.t !== 'portal' && p.t !== 'roof' && p.on !== 2, gap = (p, b) => { near(p, b, V); return hypot(V.x - b.pos.x, V.z - b.pos.z); };
  const closest = (b, f, r = 1e9) => { let best = null, bd = r; for (const p of pieces()) { if (!loot(p) || !f(p)) continue; const d = gap(p, b); if (d < bd) { bd = d; best = p; } } return best; };
  function whack(p, n) { if (!pieces().includes(p)) return; const old = p.hurt || 0, all = G.camp.strength(p); p.hurt = old + n; const [x, z] = G.camp.middle(p); G.fx(x, p.y + 1, z, 8, .8, 2.5); const far = 1 - hypot(x - me.p.x, z - me.p.z) / 70; if (far > 0) { snd.noise(.22, 900, 160, .45 * far); snd.tone(110, .2, .22 * far, 'triangle', 55); } if (old < all * .45 && p.hurt >= all * .45 && G.time > said) { said = G.time + 6; G.toast(`They are breaking your ${NAME[p.t]}!`); } if (p.hurt >= all) { G.toast(`They broke your ${NAME[p.t]}!`); G.camp.smash(p); if (raid && ++raid.broke > 3) finish(false); } }
  // called every frame by fauna.js. null = you
  function aim(dt) {
    const b = this, v = G.pets.vexed.call(b, dt); if (v) return v; const d = b.far(me.p), free = !G.dead && !G.god && G.mode !== 'fly' && G.mode !== 'cut' && !G.under, indoors = G.camp.roofed(me.p.x, me.p.z);
    if ((b.pickT -= dt) < 0) {
      b.pickT = .7 + R() * .4; b.goal2 = null; b.beast = null;
      // stuck behind something? Then that is what gets broken
      const g = hypot(b.pos.x - (b.wasX ?? 1e9), b.pos.z - (b.wasZ ?? 1e9)); b.wasX = b.pos.x; b.wasZ = b.pos.z; b.held = g < .7 ? (b.held || 0) + 1 : 0; if (b.held > 2) { const p = closest(b, () => true, 3.4); if (p) { b.goal2 = p; b.pickT = 3.5; return target(b, p, dt); } }
      if (free && d < 10 && !indoors) { return null; }
      const pet = G.pets.list.map(s => G.pets.body(s)).find(q => q && !q.weak && q !== G.pets.ridden && b.far(q.pos) < 7 && abs(q.pos.y - b.pos.y) < 3); if (pet && R() < .4) { b.vex = { b: pet, t: 3 }; return G.pets.vexed.call(b, 0); }
      if (b.want === 'pen') { let bd = 45; for (const q of G.beasts) if (q.penned && !q.dead) { const e = b.far(q.pos); if (e < bd) { bd = e; b.beast = q; } } if (b.beast) { const fence = b.beast.penned; if (gap(fence, b) < 1.6 + b.body && b.held > 0) b.goal2 = fence; } }
      if (!b.goal2 && !b.beast) b.goal2 = b.want === 'you' && free ? (indoors && d < 22 ? closest(b, p => G.camp.EDGE[p.t]) : null) : closest(b, p => b.want !== 'stuff' || true); b.just = !b.goal2 && !b.beast; if (b.just && (!free || d > 60)) b.goal2 = closest(b, () => true);
    }
    if (b.beast && !b.goal2) { const q = b.beast; if (q.dead || !q.penned) { b.pickT = 0; return null; } return q.asLoot ??= { p: q.pos, hurt: n => { if (!q.dead && q.penned) q.hit(n * 1.2, G, false); } }; }
    if (b.goal2) return target(b, b.goal2, dt); return free ? null : target(b, null, dt);
  }
  // a wall, a door, a bench: walk up to it and beat it down
  function target(b, p, dt) { const q = b.asWall ??= { p: new T.Vector3(), hurt() { } }; if (!p || !pieces().includes(p)) { b.pickT = 0; q.p.set(raid?.m.x ?? b.pos.x, b.pos.y, raid?.m.z ?? b.pos.z); return q; } near(p, b, q.p); q.p.y = b.pos.y; const d = b.far(q.p); b.gnaw = (b.gnaw ?? 1) - dt; if (d < b.body + 1.7 && b.gnaw < 0) { b.gnaw = 1.15 + R() * .5; b.cry(G, .5, .9); whack(p, 6 + b.body * 9); } return q; }

  // ---- turrets and traps ----
  const mesh = f => { const q = new Prop(); f(q); return q.done(); }, gB = mesh(q => turretBase(q)), gG = mesh(q => turretGun(q)), mat1 = propMat(), guns = [], jaws = [], RANGE = 38;
  const gunAt = i => guns[i] ??= (() => { const g = new T.Group(), a = new T.Mesh(gB, mat1), b = new T.Mesh(gG, mat1); for (const m of [a, b]) m.layers.enable(1); b.position.y = .36; b.rotation.order = 'YXZ'; g.add(a, b); G.scene.add(g); return { g, b }; })(), jawAt = i => jaws[i] ??= (() => { const m = M.toMesh(M.jaws(), M.skin); m.layers.enable(1); G.scene.add(m); return m; })();
  function turrets(dt, c) { const L = pieces().filter(p => p.t === 'gunpost'); for (let i = L.length; i < guns.length; i++) guns[i].g.visible = false; L.forEach((p, i) => {
    const m = gunAt(i), [x, z, yaw0] = G.camp.spotOf(p), d = hypot(x - c.x, z - c.z); m.g.visible = d < 260 && !G.under; m.g.position.set(x, p.y + .76, z); p.yaw ??= yaw0; p.pit ??= 0; p.wait = (p.wait || 0) - dt; if (d > 170 || G.under) return;
    if ((p.look = (p.look ?? R() * .3) - dt) < 0) { p.look = .25; V.set(x, p.y, z); p.foe = G.pets.foe(V, RANGE); } const f = p.foe; let want = p.yaw + dt * .35, tilt = .02, on = false;
    if (f && !f.dead && G.beasts.includes(f)) { E.set(f.pos.x, f.pos.y + f.constructor.tall * .5, f.pos.z); V.set(x, p.y + 1.15, z); D.subVectors(E, V); const l = D.length(); D.normalize(); want = atan2(-D.x, -D.z); tilt = Math.asin(cl(D.y, -.9, .9)); on = abs(atan2(S(want - p.yaw), C(want - p.yaw))) < .10; if (on && p.wait < 0) { p.wait = .34; E.copy(V).addScaledVector(D, 1.15); const w = G.gunfx.walls.ray(E, D, l), clear = w.t > l - 1.15 - f.body - .8; if (!clear) { p.wait = .6; p.foe = null; } else { V.copy(E).addScaledVector(D, l - 1.15); G.gunfx.air.bolt(E, V, [1, .72, .25], .026); f.hit(17, G, false); G.fx(V.x, V.y, V.z, 4, .2, 2); p.kick = 1; const q = 1 - d / 90; if (q > 0) { snd.noise(.07, 5200, 1100, .22 * q, 'highpass', .7, .001); snd.tone(190, .10, .20 * q, 'sine', 60, .001); } } } }
    const e = atan2(S(want - p.yaw), C(want - p.yaw)); p.yaw += cl(e, -dt * 4.5, dt * 4.5); p.pit += (tilt - p.pit) * min(1, dt * 8); p.kick = max(0, (p.kick || 0) - dt * 9); m.b.rotation.set(p.pit, p.yaw, 0); m.b.position.set(S(p.yaw) * p.kick * .08, .36, C(p.yaw) * p.kick * .08); }); }
  function traps(dt, c) { const L = pieces().filter(p => p.t === 'spikes'); for (let i = L.length; i < jaws.length; i++) jaws[i].visible = false; L.forEach((p, i) => {
    const m = jawAt(i), [x, z, yaw] = G.camp.spotOf(p), d = hypot(x - c.x, z - c.z); p.snap = max(0, (p.snap || 0) - dt); m.visible = d < 120 && !G.under && p.snap > 0; const k = p.snap > 2.9 ? (3 - p.snap) * 10 : cl(p.snap / 1.4); m.position.set(x, p.y - .9 + .9 * k, z); m.rotation.y = yaw; if (d > 170 || p.snap > 0) return;
    for (const b of G.beasts) if (!b.dead && b.awake && !b.tame && !b.pet && !b.friend && !b.constructor.meek && !b.constructor.flies && hypot(b.pos.x - x, b.pos.z - z) < 1.05 + b.body * .6 && abs(b.pos.y - p.y) < 1.5) { p.snap = 3; b.hit(55, G, false); b.vy = 4; b.air = true; const q = 1 - d / 60; if (q > 0) { snd.noise(.2, 3600, 500, .5 * q); snd.tone(300, .25, .25 * q, 'square', 90); } G.fx(x, p.y + .4, z, 16, .8, 3); break; } }); }

  G.on('storm', () => { if (!raid && !plan && ready() && home(120) && G.time > (F().raidWait || 0) && R() < .4) plan = { kind: 'storm', t: 36 }; });
  G.on('die', () => { plan = null; }); G.on('respawn', () => { if (raid && !raid.over) finish(false); });
  G.raid = { start, get now() { return raid; }, set plan(p) { plan = p; }, get plan() { return plan; }, whack, finish }; G.saves.raid = { get: () => 0, set() { raid = plan = null; } };
  { const old = G.marks; G.marks = () => { const L = old?.() || []; if (raid) { let n = null, bd = 1e9; for (const b of raid.list) if (!b.dead && b.raid) { const d = b.far(me.p); if (d < bd) { bd = d; n = b; } } if (n && bd > 9) L.push({ n: 'Raiders', x: n.pos.x, z: n.pos.z, c: 'goal' }); } return L; }; }
  let beat = 0; return { update(dt) {
    const c = G.cam.position; turrets(dt, c); traps(dt, c); if (G.won) return;
    if ((beat -= dt) < 0) { beat = .5; const n = !!G.isNight?.() && !G.under; if (n && !dark && !raid && !plan && ready() && home(120) && G.time > (F().raidWait || 0) && R() < .3) plan = { kind: 'night', t: 12 + R() * 30 }; dark = n; }      // about one night in three, and never two in a row
    if (plan && G.mode !== 'menu' && G.mode !== 'cut' && (plan.t -= dt) < 0) { const k = plan.kind; plan = null; if (home(140)) start(k); }
    if (!raid) return; raid.t += dt; const left = raid.list.filter(b => b.raid && !b.dead && G.beasts.includes(b)).length; G.boss?.(raid.kind === 'storm' ? 'Storm raid' : 'Raid', left / raid.all, `${left} left. ${raid.t < 12 ? 'Defend your base!' : left < 3 ? 'Nearly done' : 'They break walls, animals and you'}`);
    if (!left) finish(raid.list.some(b => b.dead)); else if (raid.t > 130 || hypot(raid.m.x - me.p.x, raid.m.z - me.p.z) > 210) finish(false);
  } };
}
