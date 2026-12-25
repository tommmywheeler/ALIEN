// Turning the great ship into building material: heaps of torn wreckage you cut up, and the hull itself, which never runs out.
import * as T from 'three';
import { mat } from './ink.js';
import { props } from './props.js';

const { sin, cos, hypot } = Math, FULL = 5;                  // cuts in one heap
// x, z, size. Mostly along the side of the wreck you can see from the shuttle, a few further out
const HEAPS = [[-30, 46, 1.2], [18, 40, 1], [52, 46, 1.3], [84, 30, 1.1], [-66, 34, 1], [-104, 40, 1.3], [118, 42, 1.4], [136, 14, 1.2], [152, -34, 1.1], [100, -20, .9], [-148, 60, 1.3], [-190, 40, 1.1], [-236, 74, 1.4], [-290, 110, 1.2], [44, 22, .8], [-14, 28, .8], [70, 64, 1], [-300, 60, 1], [-664, -1090, 1], [1262, -520, 1], [-1040, 925, 1], [1200, 1440, 1.1], [470, -2470, 1.1], [660, -2660, 1], [430, -2870, 1]];
function pile() {                                            // a tangle of bent plates, ribs and pipe, about 3 m across
  const p = [], n = [], a = [], id = []; let sd = 5, k = 0; const rnd = (x = 0, y = 1) => { sd = (sd * 16807) % 2147483647; return x + (y - x) * sd / 2147483647; }, M = new T.Matrix4(), E = new T.Euler(), S = new T.Vector3(1, 1, 1), Q = new T.Quaternion(), V = new T.Vector3();
  const put = (g, c, x, y, z, r1, r2, r3) => { g = g.index ? g.toNonIndexed() : g; g.applyMatrix4(M.compose(V.set(x, y, z), Q.setFromEuler(E.set(r1, r2, r3, 'YXZ')), S)); const P = g.attributes.position, N = g.attributes.normal; k += .17; for (let i = 0; i < P.count; i++) { p.push(P.getX(i), P.getY(i), P.getZ(i)); n.push(N.getX(i), N.getY(i), N.getZ(i)); a.push(...c, 0); id.push(k); } };
  const bone = [.90, .86, .85], grey = [.50, .44, .58], dark = [.27, .22, .34], orange = [.95, .43, .18];
  for (let i = 0; i < 13; i++) { const t = i * 2.4, r = .25 + (i % 5) * .22, w = rnd(.8, 1.7), g = new T.BoxGeometry(w, .06, rnd(.6, 1.2), 4, 1, 1), P = g.attributes.position, b = rnd(-.5, .5); for (let j = 0; j < P.count; j++) { const x = P.getX(j); P.setY(j, P.getY(j) + b * x * x); } const h = g.toNonIndexed(); h.computeVertexNormals(); put(h, i % 6 === 2 ? orange : i % 3 === 1 ? grey : bone, cos(t) * r, .25 + rnd(0, .75) * (1.2 - r), sin(t) * r, rnd(-.9, .9), rnd(0, 6), rnd(-.7, .7)); }
  for (let i = 0; i < 8; i++) { const t = i * 1.9 + 1; put(new T.BoxGeometry(.10, rnd(1.1, 2.3), .10), i % 2 ? dark : grey, cos(t) * .6, .65, sin(t) * .6, rnd(-.9, .9), t, rnd(-.9, .9)); }
  for (let i = 0; i < 4; i++) put(new T.CylinderGeometry(.09, .09, rnd(1, 1.8), 10), i ? grey : [.86, .48, .25], cos(i * 1.6) * .8, .32, sin(i * 1.6) * .8, 1.2, i * 1.9, rnd(-.5, .5));
  const g = new T.BufferGeometry(); for (const [m, q, s] of [['position', p, 3], ['normal', n, 3], ['aP', a, 4], ['aId', id, 1]]) g.setAttribute(m, new T.Float32BufferAttribute(q, s)); return g;
}
export function make(G) {
  const { me, snd, cam } = G, left = HEAPS.map(() => FULL), at = HEAPS.map(([x, z, s]) => ({ x, z, s, ok: false }));
  const m = props(G.scene, 'plate', HEAPS.length, 34); m.m.geometry = pile();                 // same paint as the other props, bigger shape
  const O = new T.Object3D(), far = { x: 1e6, z: 1e6 }, F = new T.Vector3(); let near = null, wall = null, look = 0, tick = 0, dirty = true;
  const spot = o => { const bad = (x, z) => !G.craft.free(x, z) || G.blocks.some(f => f(x, z, G.ground(x, z) + .1)) || G.solids.some(q => !q.buggy && !q.heap && hypot(q.x - x, q.z - z) < q.r + 1.2); for (let i = 0; i < 60; i++) { const a = i * 2.4, d = Math.sqrt(i) * 1.3; if (!bad(o.x + cos(a) * d, o.z + sin(a) * d)) { o.x += cos(a) * d; o.z += sin(a) * d; break; } } o.ok = true; G.solids.push(o.solid = { x: o.x, z: o.z, r: left[at.indexOf(o)] ? .8 * o.s : 0, heap: 1 }); };
  const sparks = (() => { const g = new T.TetrahedronGeometry(1), c = g.attributes.position.count; g.setAttribute('aP', new T.Float32BufferAttribute(new Float32Array(c * 4), 4)); g.setAttribute('aId', new T.Float32BufferAttribute(new Float32Array(c), 1)); const N = 90, s = new T.InstancedMesh(g, mat(`void main(){ put(mix(vec3(1.,.55,.15),vec3(1.,.96,.72),step(.5,fract(vId*3.7))),vec3(0.),vZ,-1.,0.); }`), N); s.frustumCulled = false; s.visible = false; G.scene.add(s); const q = Array.from({ length: N }, () => ({ p: new T.Vector3(), v: new T.Vector3(), l: 0 })); let i = 0, busy = 0;
    return { burst(x, y, z, n) { busy = 1.2; while (n--) { const b = q[i = (i + 1) % N], a = Math.random() * 6.283; b.p.set(x, y, z); b.v.set(cos(a) * 2.4, Math.random() * 3 - .4, sin(a) * 2.4).multiplyScalar(.4 + Math.random()); b.l = .3 + Math.random() * .6; } }, step(dt) { s.visible = (busy -= dt) > 0; if (!s.visible) return; q.forEach((b, j) => { b.l -= dt; b.v.y -= 9 * dt; b.p.addScaledVector(b.v, dt); O.position.copy(b.p); O.scale.set(.05, .008, .008).multiplyScalar(b.l > 0 ? 1 : 0); O.rotation.set(0, Math.atan2(-b.v.z, b.v.x), Math.atan2(b.v.y, hypot(b.v.x, b.v.z)), 'YXZ'); O.updateMatrix(); s.setMatrixAt(j, O.matrix); }); s.instanceMatrix.needsUpdate = true; } }; })();
  const done = (n, c) => { G.add('plate', n); if (c) G.add('cable', c); G.flags.cut = 1; snd.noise(.4, 2600, 240, .32); snd.tone(170, .3, .13, 'triangle', 70); };
  G.use({ pos: () => near || far, r: 3.6, hold: .9, label: () => near && !G.burden ? 'cut up the wreckage' : '', act() { const i = at.indexOf(near); left[i]--; done(3, left[i] % 2 ? 1 : 0); sparks.burst(near.x, me.p.y + .9, near.z, 26); G.fx(near.x, me.p.y, near.z, 14, 1.2, 2); if (left[i] <= 0) near.solid.r = 0; dirty = true; } });
  G.use({ pos: () => wall ? me.p : far, r: 1, face: false, last: 6, hold: 1.4, label: () => wall && !G.burden ? 'cut scrap from the hull' : '', act() { done(2, 0); sparks.burst(wall.x, wall.y, wall.z, 34); } });
  G.saves.salvage = { get: () => left, set(d) { d.forEach((v, i) => { left[i] = v; if (at[i].solid) at[i].solid.r = v ? .8 * at[i].s : 0; }); dirty = true; } };
  return { update(dt) {
    sparks.step(dt); const p = me.p; near = null; let nd = 3.6;
    at.forEach((o, i) => { const d = hypot(o.x - p.x, o.z - p.z); if (!o.ok && d < 170) { spot(o); dirty = true; } if (left[i] && d < nd) { nd = d; near = o; } });
    if (dirty) { dirty = false; at.forEach((o, i) => { if (!left[i] || !o.ok) return m.set(i); const k = (.45 + .55 * left[i] / FULL) * o.s; m.set(i, o.x, G.ground(o.x, o.z) - .12 * k, o.z, 0, i * 1.7, 0, k); }); m.flush(); }
    if ((look -= dt) < 0) { look = .15; wall = null; if (!near && G.mode === 'play' && !G.mount && p.z > -170 && Math.abs(p.x) < 280) { const s = -sin(me.yaw), c = -cos(me.yaw); for (const d of [1, 1.8, 2.6]) { const x = p.x + s * d, z = p.z + c * d; if (G.great.blocks(x, z, p.y)) { wall = { x: p.x + s * Math.max(.6, d - .5), y: p.y + 1.3, z: p.z + c * Math.max(.6, d - .5) }; break; } } } }
    if (G.holding > 0 && wall && !near && G.near?.text?.includes('hull') && (tick -= dt) < 0) { tick = .08; sparks.burst(wall.x, wall.y + Math.random() * .3, wall.z, 5); snd.noise(.07, 6500, 3200, .05, 'highpass'); }
    if (G.holding > 0 && near && G.near?.text?.includes('wreckage') && (tick -= dt) < 0) { tick = .1; sparks.burst(near.x + (p.x - near.x) * .4, p.y + .8, near.z + (p.z - near.z) * .4, 4); snd.noise(.07, 6500, 3200, .05, 'highpass'); }
  } };
}
