// The big water tank that broke off the great ship and landed on its feet beside the shuttle. It never runs dry.
import * as T from 'three';
import { Prop, M4, COLOUR as C, propMat } from './props.js';

const X = -17, Z = -7, H = Math.PI / 2;
export function make(G) {
  const q = new Prop(), R = 2.05, y0 = 1.1; q.cyl(R, 3.7, C.bone, M4(0, y0 + 1.85, 0), 40); q.add(new T.SphereGeometry(R, 40, 12, 0, 6.3, 0, H), C.bone, M4(0, y0 + 3.7, 0, 0, 0, 0, 1, .38, 1)); q.cyl(R * .75, .5, C.grey, M4(0, y0 - .22, 0), 32, R); for (const y of [.35, 3.35]) q.cyl(R + .05, .26, C.orange, M4(0, y0 + y, 0), 40); q.cyl(R + .03, .07, C.dark, M4(0, y0 + 1.85, 0), 40); q.cyl(.5, .22, C.grey, M4(0, y0 + 4.5, 0), 20); q.ring(.36, .06, C.dark, M4(0, y0 + 4.66, 0, H), 20);
  for (let i = 0; i < 5; i++) { const a = i / 5 * 6.283 + .3, s = Math.sin(a), c = Math.cos(a); q.box(.18, 2.4, .18, C.dark, M4(s * 1.75, .55, c * 1.75, -.16 * c, 0, .16 * s)); q.cyl(.34, .14, C.grey, M4(s * 1.95, .12, c * 1.95), 14); }
  // a window that shows the water, a painted drop, pipe and tap: all on the side that faces the shuttle door
  const f = 1.86, at = (a, y, r = 0, ...k) => new T.Matrix4().multiplyMatrices(M4(0, 0, 0, 0, f + a, 0), M4(0, y, R + r, ...k)); q.box(.34, 2.5, .10, C.dark, at(.75, y0 + 1.85, -.04)); q.box(.20, 1.85, .10, C.teal, at(.75, y0 + 1.55, .02), .8); q.box(.20, .42, .09, C.pale, at(.75, y0 + 2.7, .02));
  { const d = []; for (let i = 0; i <= 26; i++) { const t = i / 26 * 6.283, r = .52, x = Math.sin(t) * r * (Math.cos(t) > 0 ? 1 - Math.cos(t) * .75 : 1), y = -Math.cos(t) * -r * (Math.cos(t) > 0 ? 1.9 : 1); d.push([x, y]); } const g = new T.BufferGeometry(), p = [], n = []; for (let i = 0; i < 26; i++) for (const [x, y] of [[0, 0], d[i], d[i + 1]]) { const a = x / R; p.push(Math.sin(a) * (R + .035), y, Math.cos(a) * (R + .035) - R); n.push(0, 0, 1); } g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(n, 3)); q.add(g, C.teal, at(0, y0 + 2.05, 0), .25); }
  q.box(.5, .42, .24, C.grey, at(0, .98, -.05)); q.cyl(.075, .5, C.dark, at(0, .98, .25, H), 12); q.cyl(.07, .26, C.dark, at(0, .84, .48), 12); q.ring(.13, .03, C.orange, at(0, 1.16, .36, H), 16); q.cyl(.03, .16, C.orange, at(0, 1.08, .36), 8); q.box(1.0, .10, .7, C.dark, at(0, .06, .45)); q.box(.9, .02, .6, C.teal, at(0, .115, .45), .5);
  const m = new T.Mesh(q.done(), propMat()), y = Math.min(...[0, 1, 2, 3, 4, 5].map(i => G.height(X + Math.cos(i) * 1.9, Z + Math.sin(i) * 1.9))); m.position.set(X, y - .05, Z); m.rotation.set(.03, 0, -.045); m.layers.enable(1); G.scene.add(m); G.solids.push({ x: X, z: Z, r: 2.25, w: 1 }); G.solidRoots.push(m);
  const tap = { x: X + Math.sin(f) * 2.6, z: Z + Math.cos(f) * 2.6 };
  G.tank = { x: X, z: Z }; const sip = () => { G.drink(); G.snd.noise(.5, 900, 2200, .14, 'bandpass', 3, .05); G.snd.tone(520, .12, .05, 'sine', 780); G.toast('Cool, clean water'); };
  G.use({ x: X, z: Z, r: 4.2, hold: .4, label: () => G.water < .97 ? 'drink from the water tank' : 'drink, though you are not thirsty', act: sip });
  // drops fall from the tap now and then
  let t = 0; return { update(dt) { if (Math.hypot(G.me.p.x - tap.x, G.me.p.z - tap.z) > 14 || (t -= dt) > 0) return; t = 1.4; G.snd.tone(1300, .05, .02, 'sine', 700); } };
}
