// Big parts: hull panels, girders, drive coils and power cores. They never go in the bag. You carry one at a time in your
// arms, or stack them in the buggy. Whatever you build or repair uses the ones that lie within reach of you.
import * as T from 'three';
import { RES, CARRY } from './data.js';
import { PLACES } from './sites.js';
import { props } from './props.js';
import { shadowsDirty } from './ink.js';

const BIG = Object.keys(RES).filter(r => RES[r].big), { sin, cos, hypot, abs } = Math;
// where the first ones lie: type, x, z. The great ship spilled the panels and girders, the rest is in the old places
const START = [
  ['panel', -26, 34], ['panel', 34, 30], ['panel', -58, 40], ['panel', 58, 18], ['panel', -92, 42], ['panel', 96, 34], ['panel', 128, 4], ['panel', -140, 38], ['panel', -190, 34], ['panel', 66, -44], ['panel', -210, 88], ['panel', 40, 66], ['panel', 110, 58], ['panel', -262, 70],
  ['girder', -12, 42], ['girder', 78, 36], ['girder', -74, 30], ['girder', 112, 20], ['girder', -120, 48], ['girder', 140, -30], ['girder', -230, 52], ['girder', 20, 72],
  ['turret', -24, -20],
  ['panel', -632, -1108], ['girder', -668, -1118], ['core', -640, -1150], ['panel', 1270, -540], ['coil', 1300, -575], ['girder', 1310, -545], ['core', -1000, 915], ['coil', -1025, 890], ['panel', -990, 885],
  ['coil', 1118, 1490], ['coil', 1190, 1485], ['core', 1105, 1440], ['girder', 1170, 1500],
  ['coil', 415, -2530], ['core', 440, -2545], ['core', 690, -2690], ['coil', 715, -2705], ['girder', 380, -2900], ['core', 430, -2905], ['panel', 520, -2480], ['panel', 505, -2560], ['coil', 540, -2620],
];
const DECK = { x: 0, y: 1.10, z: 1.52 };                    // the middle of the buggy's load bed, in its own axes
export function make(G) {
  const { me, cam, snd } = G, items = [], loose = {}, stowed = {}, V = new T.Vector3(), M = new T.Matrix4(), L = new T.Matrix4(), O = new T.Object3D();
  for (const r of BIG) { loose[r] = props(G.scene, r, 60, 42); stowed[r] = props(G.scene, r, 12, 0); }
  const spot = (x, z) => { const bad = (a, b) => !G.craft.free(a, b) || G.blocks.some(f => f(a, b, G.ground(a, b) + .1)) || G.solids.some(o => !o.buggy && hypot(o.x - a, o.z - b) < o.r + 1); for (let i = 0; i < 60; i++) { const a = i * 2.4, d = Math.sqrt(i) * 1.1, p = [x + cos(a) * d, z + sin(a) * d]; if (!bad(...p)) return p; } return [x, z]; };
  const put = (r, x, z, y = null) => { const q = { r, x, z, y, a: x * 1.7 + z * .9, at: 'ground', settled: y !== null }; items.push(q); return q; };
  const begin = () => { items.length = 0; for (const [r, x, z] of START) Math.abs(z) < 200 && Math.abs(x) < 400 && r !== 'turret' ? put(r, x * .6 + 5, Math.min(z * .8, 44)) : put(r, x, z); };
  const buggy = () => G.buggy?.state > 5 ? G.buggy : null, tail = () => { const b = G.buggy, c = cos(b.yaw), s = sin(b.yaw), z = 2.55; return { x: b.pos.x + s * z, z: b.pos.z + c * z }; };
  const held = () => items.find(q => q.at === 'held'), load = () => items.filter(q => q.at === 'trunk'), name = q => RES[q.r].name.toLowerCase();
  const packed = () => items.filter(q => q.at === 'pack'), packer = () => G.pets?.packer;
  const reach = q => q.at === 'held' ? 0 : q.at === 'pack' ? packer() ? packer().far(me.p) : 1e9 : q.at === 'trunk' ? G.buggy ? hypot(G.buggy.pos.x - me.p.x, G.buggy.pos.z - me.p.z) : 1e9 : hypot(q.x - me.p.x, q.z - me.p.z), here = r => items.filter(q => q.r === r && reach(q) < CARRY.reach);
  for (const r of BIG) Object.defineProperty(G.bag, r, { enumerable: true, configurable: true, get: () => count[r], set() { } }); const count = Object.fromEntries(BIG.map(r => [r, 0]));
  const recount = () => { let ch = false; for (const r of BIG) { const n = here(r).length; if (n !== count[r]) { count[r] = n; ch = true; } } if (ch) G.emit('bag'); };
  const thud = () => { snd.noise(.3, 700, 160, .3); snd.tone(95, .22, .16, 'sine', 55); };
  function down(q = held(), x, z) { if (!q) return; if (x === undefined) { x = me.p.x - sin(me.yaw) * 1.5; z = me.p.z - cos(me.yaw) * 1.5; const y = me.p.y; if (!G.craft.free(x, z) || G.blocks.some(f => f(x, z, y))) { x = me.p.x; z = me.p.z; } } q.at = 'ground'; q.x = x; q.z = z; q.y = G.ground(x, z, me.p.y + .4); q.a = me.yaw; q.settled = true; thud(); G.fx(x, q.y, z, 14, .8, 1.6); recount(); G.save(); }
  G.big = { items, held, load,
    make(r, n = 1) { for (let i = 0; i < n; i++) { const a = me.yaw + .5 + i * 1.1, x = me.p.x - sin(a) * 1.9, z = me.p.z - cos(a) * 1.9, q = put(r, x, z, G.ground(x, z, me.p.y + 1)); G.fx(x, q.y, z, 10, .7, 1.6); } thud(); G.toast(`${RES[r].name}. Too big for your bag: carry it, or load it into the buggy`); recount(); },
    drop(r, x, z, n = 1) { for (let i = 0; i < n; i++) put(r, x + cos(i * 2.4) * 1.6 * (i > 0), z + sin(i * 2.4) * 1.6 * (i > 0), G.ground(x, z, me.p.y + 2)); recount(); },
    // use up the nearest ones: from your hands first, then the ground, then the buggy
    spend(r, n) { for (const q of here(r).sort((a, b) => reach(a) + (a.at === 'trunk' ? 40 : 0) - reach(b) - (b.at === 'trunk' ? 40 : 0)).slice(0, n)) items.splice(items.indexOf(q), 1); recount(); },
    nearest(r, ok = () => true) { let best = null; for (const q of items) if (q.r === r && q.at === 'ground' && ok(q) && (!best || reach(q) < reach(best))) best = q; return best; } };
  // ---- E: pick up, load, take out, put down ----
  let close = null; const far = { x: 1e6, z: 1e6 };
  G.use({ pos: () => close || far, r: 2.7, label: () => !held() && close ? `pick up the ${name(close)}` : '', act() { const q = close; if (!q) return; q.at = 'held'; close = null; G.gunOut = false; snd.noise(.25, 900, 220, .25); snd.tone(120, .2, .13, 'sine', 78); recount(); if (!G.flags.lifted) { G.flags.lifted = 1; G.toast('Heavy. You can carry one at a time. The buggy takes eight'); } } });
  G.use({ pos: () => buggy() ? tail() : far, r: 2.6, face: false, label: () => { const q = held(), n = load().length; return q ? n < CARRY.trunk ? `load the ${name(q)} into the buggy (${n} of ${CARRY.trunk})` : 'the buggy is full' : n ? `take out the ${name(load().at(-1))}` : ''; },
    act() { const q = held(), l = load(); if (q) { if (l.length >= CARRY.trunk) return; items.splice(items.indexOf(q), 1); items.push(q); q.at = 'trunk'; G.flags.hauled = 1; thud(); snd.tone(300, .12, .06, 'triangle', 180); recount(); G.save(); } else if (l.length) { l.at(-1).at = 'held'; G.gunOut = false; snd.noise(.25, 900, 220, .25); recount(); } } });
  G.use({ pos: () => packer() && !G.mount && (held() || packed().length && G.keys.ShiftLeft) ? packer().pos : far, r: 3.4, face: false, last: -3, label: () => { const q = held(), n = packed().length, k = packer()?.constructor.title; if (!k || !q && !n) return ''; return q ? n < G.pets.room ? `load the ${name(q)} onto the ${k} (${n} of ${G.pets.room})` : `the ${k} can carry no more` : `take the ${name(packed().at(-1))} off the ${k}`; },
    act() { const q = held(), l = packed(); if (q) { if (l.length >= G.pets.room) return; items.splice(items.indexOf(q), 1); items.push(q); q.at = 'pack'; G.flags.hauled = 1; thud(); packer().cry(G, .6); if (!G.flags.packed) { G.flags.packed = 1; G.toast('It carries this for you. Hold Shift beside it to take things off again'); } } else if (l.length) { l.at(-1).at = 'held'; G.gunOut = false; } recount(); G.save(); } });
  G.use({ pos: () => buggy() && held()?.r === 'turret' ? buggy().pos : far, r: 4, face: false, last: -20, hold: 1.2, label: () => held()?.r === 'turret' ? 'bolt the heavy gun to the buggy' : '', act() { const q = held(); if (!q) return; items.splice(items.indexOf(q), 1); G.flags.turret = 1; for (const [f, t] of [[180, 0], [240, 160], [320, 320]]) setTimeout(() => { snd.tone(f, .14, .14, 'square', f * .6); snd.noise(.12, 2600, 400, .3); }, t); G.toast(G.TOUCH ? 'Gun mounted. Drive and hold Fire' : G.pad.used ? 'Gun mounted. Drive and hold RB to shoot' : 'Gun mounted. Drive and hold the left mouse button to shoot'); recount(); G.save(); } });
  G.use({ pos: () => held() ? me.p : far, r: 1, face: false, last: 40, label: () => held() ? `put down the ${name(held())}` : '', act: () => down() });
  G.on('die', () => down()); G.on('leave', () => { if (G.mode !== 'play') down(); }); G.on('hub', () => recount());
  G.saves.big = { get: () => items.map(q => [BIG.indexOf(q.r), +q.x.toFixed(1), +q.z.toFixed(1), q.settled ? +q.y.toFixed(1) : null, +(q.a % 6.283).toFixed(2), ['ground', 'held', 'trunk', 'pack'].indexOf(q.at)]), set(d) { items.length = 0; for (const [r, x, z, y, a, at] of d) items.push({ r: BIG[r], x, z, y, a, settled: y !== null, at: ['ground', 'held', 'trunk', 'pack'][at] }); recount(); } };
  begin();
  let tick = 0; const n = {}, slot = V.clone(), Y = new T.Vector3(0, 1, 0);
  // how the load is stacked: panels flat at the bottom, girders along the top of them, then coils and cores standing
  function stack(l) { let y = DECK.y; const out = [], P = l.filter(q => q.r === 'panel'), B = l.filter(q => q.r === 'girder'), S = l.filter(q => q.r === 'coil' || q.r === 'core' || q.r === 'turret'); for (const q of P) { out.push([q, 0, y - .06, DECK.z, 0, .86]); y += .15; } if (P.length) y += .16; B.forEach((q, i) => { out.push([q, (i % 3 - 1) * .30 * (B.length > 1 ? 1 : 0), y + Math.floor(i / 3) * .36, DECK.z + .1, Math.PI / 2, .82]); }); if (B.length) y += Math.ceil(B.length / 3) * .33; S.forEach((q, i) => { const k = i % 4, one = S.length === 1; out.push([q, one ? 0 : (k % 2 - .5) * .72, y + Math.floor(i / 4) * .75, DECK.z + (one ? 0 : k < 2 ? -.32 : .38), i, .80]); }); return out; }
  return { update(dt) {
    if ((tick -= dt) < 0) { tick = .25; recount(); }
    const h = held(); G.burden = h ? CARRY.pace : 0; if (h) { if (G.gunOut) { G.gunOut = false; G.toast('Your hands are full'); } if (G.mount) down(); }
    close = null; let cd = 2.7; for (const r of BIG) n[r] = 0;
    for (const q of items) { if (q.at !== 'ground') continue; const dx = q.x - cam.position.x, dz = q.z - cam.position.z, d = hypot(dx, dz); if (d > 420) continue;
      if (!q.settled) { if (!G.built(q.x, q.z)) continue; [q.x, q.z] = spot(q.x, q.z); q.y = G.ground(q.x, q.z); q.settled = true; }   // find a clear place for it once the ground there has been built
      const e = reach(q); if (e < cd && abs(q.y - me.p.y) < 2) { cd = e; close = q; } const s = q.y - G.height(q.x, q.z) < .15 ? 1 : 0, f = .7, gx = s * (G.height(q.x + f, q.z) - G.height(q.x - f, q.z)) / (2 * f), gz = s * (G.height(q.x, q.z + f) - G.height(q.x, q.z - f)) / (2 * f);
      O.position.set(q.x, q.y - .03, q.z); O.quaternion.setFromUnitVectors(Y, V.set(-gx, 1, -gz).normalize()); O.rotateY(q.a); O.scale.setScalar(1); O.updateMatrix(); loose[q.r].mat(n[q.r]++, O.matrix); }
    for (const r of BIG) { loose[r].flush(n[r]); n[r] = 0; }
    if (h) { const bob = Math.sin(me.bob * 2) * .025, a = me.yaw, back = h.r === 'girder' ? 1.15 : .95, k = h.r === 'coil' || h.r === 'core' ? .74 : h.r === 'turret' ? .8 : .72; O.position.set(me.p.x - sin(a) * back, me.p.y + (h.r === 'coil' || h.r === 'core' ? .62 : .90) + bob, me.p.z - cos(a) * back); O.rotation.set(h.r === 'panel' ? .5 : 0, a, 0, 'YXZ'); O.scale.setScalar(k); O.updateMatrix(); if (G.mode !== 'fly') stowed[h.r].mat(n[h.r]++, O.matrix); }
    const l = load(); if (l.length && G.buggy) { G.buggy.model.g.updateMatrixWorld(true); for (const [q, x, y, z, a, s] of stack(l)) { O.position.set(x, y, z); O.rotation.set(0, a, 0); O.scale.setScalar(s); O.updateMatrix(); stowed[q.r].mat(n[q.r]++, M.multiplyMatrices(G.buggy.model.g.matrixWorld, O.matrix)); } }
    const pb = packer(), pl = packed(); if (pb && pl.length) { const [h] = G.pets.seat(pb); pb.g.updateMatrixWorld(true); pl.forEach((q, i) => { const s = i % 2 ? 1 : -1, tall = q.r === 'coil' || q.r === 'core' || q.r === 'turret'; O.position.set(tall ? 0 : s * (.42 + pb.body * .25), h - (tall ? .32 : .35) + Math.floor(i / 2) * .3, -.45 - (tall ? .1 * i : 0)); O.rotation.set(0, Math.PI / 2, tall ? 0 : s * 1.25, 'YXZ'); O.scale.setScalar(tall ? .55 : .5); O.updateMatrix(); if (n[q.r] < 12) stowed[q.r].mat(n[q.r]++, M.multiplyMatrices(pb.g.matrixWorld, O.matrix)); }); }
    for (const r of BIG) stowed[r].flush(n[r]);
  } };
}
