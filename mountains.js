// The White Teeth: a whole region of mountains south of the crash. A road runs in through the main valley and out the far side,
// a track winds up the tallest peak, and there is snow on everything high. One grid of heights is both what you see and what you walk on.
import * as T from 'three';
import { height, toRoute } from './ink.js';
import { PLACES, LANDS, RANGE, CRASH } from './sites.js';
import { rock } from './lands.js';
import { Kit, M4, bigSkin, SHELL, DARK, GLOW, GOLD, AMBER, CYAN } from './machines.js';

const { sin: S, cos: C, PI, hypot, max, min, abs, floor } = Math, cl = v => min(1, max(0, v)), ez = t => (t = cl(t), t * t * (3 - 2 * t)), mix = (a, b, t) => a + (b - a) * t;
const hash = (i, j) => { let h = Math.imul(i, 374761393) + Math.imul(j, 668265263) | 0; h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
const nz = (x, z) => { const i = floor(x), j = floor(z), a = x - i, b = z - j, u = a * a * (3 - 2 * a), v = b * b * (3 - 2 * b); return mix(mix(hash(i, j), hash(i + 1, j), u), mix(hash(i, j + 1), hash(i + 1, j + 1), u), v); };
const ridge = (x, z) => { let s = 0, a = .55, f = 1; for (let i = 0; i < 4; i++) { const r = 1 - abs(2 * nz(x * f + i * 17, z * f - i * 9) - 1); s += a * r * r; a *= .5; f *= 2.1; } return s; };

export const TOP = 285, MAIN = [60, 60], STEP = 8, W0 = 760;                       // height of the tallest peak over the valley, where it stands, metres between points of the grid, half the region
const PEAKS = [[-270, -130, 190, 150], [-250, 250, 215, 165], [350, 190, 205, 160], [270, -250, 160, 150], [-60, -400, 85, 90], [500, -40, 120, 120], [-490, 70, 125, 130], [230, 440, 140, 130], [-120, 480, 110, 110]];
const spline = P => { const c = new T.CatmullRomCurve3(P.map(p => new T.Vector3(p[0], p[2] || 0, p[1])), false, 'centripetal'), n = P.length * 14; return Array.from({ length: n + 1 }, (_, i) => { const p = c.getPointAt(i / n); return [p.x, p.z, p.y]; }); };
// the valley road, north to south, and a side valley that ends under a cliff: [x, z, metres above the sand]
export const ROAD = spline([[20, -740, 0], [30, -560, 1], [80, -420, 5], [-70, -270, 9], [-60, -130, 13], [-105, 20, 17], [-90, 190, 19], [40, 320, 16], [90, 480, 9], [60, 620, 3], [40, 740, 0]]), SIDE = spline([[-62, -200, 11], [60, -190, 12], [180, -110, 14], [300, -30, 17], [360, 20, 20]]);
const R0 = hypot(-90 - 60, 190 - 60), A0 = Math.atan2(-150, 130), TURNS = 2.15, NT = 220;
export const TRACK = Array.from({ length: NT + 1 }, (_, i) => { const t = i / NT, r = mix(R0, 13, t), a = A0 + t * TURNS * 2 * PI; return [MAIN[0] + S(a) * r, MAIN[1] + C(a) * r, mix(19, TOP, t)]; });
const nearest = (P, x, z) => { let b = 1e9, y = 0; for (let i = 1; i < P.length; i++) { const p = P[i - 1], q = P[i], a = q[0] - p[0], c = q[1] - p[1], t = cl(((x - p[0]) * a + (z - p[1]) * c) / (a * a + c * c)), d = hypot(p[0] + a * t - x, p[1] + c * t - z); if (d < b) { b = d; y = mix(p[2], q[2], t); } } return [b, y]; };
// the region gives way round anything that was there first
function clear(X, Z) { let m = 1; for (const p of PLACES) m = min(m, ez((hypot(p.x - X, p.z - Z) - p.r - 30) / 160)); for (const p of LANDS) m = min(m, ez((hypot(p.x - X, p.z - Z) - p.r - 20) / 130)); m = min(m, ez((hypot(CRASH.x - X, CRASH.z - Z) - 560) / 200)); if (m > 0) m = min(m, ez((toRoute(X, Z).d - 26) / 90)); return m; }

let H = null, N = 0, base = 0;
function build() {
  N = Math.ceil(W0 * 2 / STEP) + 1; H = new Float32Array(N * N).fill(-1e6); const all = []; for (let i = 0; i < 400; i++) { const a = i * 2.4, r = 500 * Math.sqrt(i / 400); all.push(height(RANGE.x + S(a) * r, RANGE.z + C(a) * r)); } all.sort((a, b) => a - b); base = all[floor(all.length * .8)];
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const x = i * STEP - W0, z = j * STEP - W0, d = hypot(x, z), a = Math.atan2(x, z), R = 690 * (1 + .07 * S(a * 3 + 1) + .05 * S(a * 5)); if (d > R) continue; const X = RANGE.x + x, Z = RANGE.z + z, m = ez((1 - d / R) / .32) * clear(X, Z); if (m <= 0) continue;
    const h0 = height(X, Z), wx = x + 26 * (nz(x * .012, z * .012 + 40) - .5), wz = z + 26 * (nz(x * .012 + 70, z * .012) - .5); let s = 0; for (const [px, pz, h, w] of PEAKS) s += (h * Math.exp(-Math.pow(hypot(wx - px, wz - pz) / w, 1.5))) ** 3; let y = Math.cbrt(s) * (.62 + .75 * ridge(x * .0065, z * .0065)) + 16 * ridge(x * .021 + 5, z * .021) + 6;
    const r = hypot(x - MAIN[0], z - MAIN[1]), cone = r < 13 ? TOP : TOP * (1 - (r - 13) / (R0 - 6)); y = max(y * ez((r - 40) / 150), cone > 0 ? cone * (r < 13 ? 1 : .90 + .22 * ridge(x * .019, z * .019)) : 0);
    const v = nearest(ROAD, x, z), w = nearest(SIDE, x, z), k = [min(v[0], w[0]), v[0] < w[0] ? v[1] : w[1]]; y = mix(k[1], y, ez((k[0] - 15) / 48)); if (r < R0 + 40) { const t = nearest(TRACK, x, z); y = mix(t[1], y, ez((t[0] - 7) / 8)); }
    const Y = mix(h0, base, ez(m * 1.6)) + y * m; H[j * N + i] = m < .02 ? h0 - .9 : max(Y, h0 + (m > .3 ? .6 : -.9)); } }
// how high the mountains are here, or null where there are none
export function rangeY(X, Z) { if (!H) return null; const u = (X - RANGE.x + W0) / STEP, v = (Z - RANGE.z + W0) / STEP, i = floor(u), j = floor(v); if (i < 0 || j < 0 || i >= N - 1 || j >= N - 1) return null; const a = H[j * N + i], b = H[j * N + i + 1], c = H[(j + 1) * N + i], d = H[(j + 1) * N + i + 1], p = u - i, q = v - j; if (min(a, b, c, d) < -1e5) return null; return p + q < 1 ? a + (b - a) * p + (c - a) * q : d + (c - d) * (1 - p) + (b - d) * (1 - q); }
export const inRange = (x, z, e = 0) => hypot(x - RANGE.x, z - RANGE.z) < RANGE.r + e;

const CRATES = [{ id: 'mt1', at: [MAIN[0], MAIN[1]], gives: { alloy: 6, lens: 2 }, says: 'The top of the world' }, { id: 'mt2', at: [362, 24], gives: { circuit: 4, coolant: 3 } }, { id: 'mt3', at: [-94, 60], gives: { plate: 10, cable: 4 } }, { id: 'mt4', at: [78, 470], gives: { seed: 3, circuit: 2, cable: 3 } }];
export function make(G) {
  build(); const g = new T.Group(), CH = 27; G.scene.add(g);
  for (let cj = 0; cj < N - 1; cj += CH) for (let ci = 0; ci < N - 1; ci += CH) { const p = [], n = [], a = [], id = []; const tri = (...q) => { const [A, B, D] = q, ux = B[0] - A[0], uy = B[1] - A[1], uz = B[2] - A[2], vx = D[0] - A[0], vy = D[1] - A[1], vz = D[2] - A[2], x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx, l = hypot(x, y, z); for (const e of q) { p.push(e[0], e[1], e[2]); n.push(x / l, y / l, z / l); a.push(7, e[3], 0, 0); id.push(3); } };
    for (let j = cj; j < min(N - 1, cj + CH); j++) for (let i = ci; i < min(N - 1, ci + CH); i++) { const V = (e, f) => { const X = RANGE.x + (i + e) * STEP - W0, Z = RANGE.z + (j + f) * STEP - W0, y = H[(j + f) * N + i + e]; return [X, y, Z, y - height(X, Z)]; }, A = V(0, 0), B = V(1, 0), D = V(0, 1), E = V(1, 1); if (min(A[1], B[1], D[1], E[1]) < -1e5) continue; if (max(A[3], B[3], D[3]) > -.7) tri(A, D, B); if (max(E[3], B[3], D[3]) > -.7) tri(D, E, B); }
    if (!p.length) continue; const o = new T.BufferGeometry(), f = (k, v, s) => o.setAttribute(k, new T.Float32BufferAttribute(v, s)); f('position', p, 3); f('normal', n, 3); f('aP', a, 4); f('aId', id, 1); o.computeBoundingSphere(); const m = new T.Mesh(o, rock); m.layers.enable(1); g.add(m); }
  // boulders down the valley, cairns up the track, four supply crates left by the people who lived here
  const K = new Kit(), at = (x, z) => [RANGE.x + x, rangeY(RANGE.x + x, RANGE.z + z), RANGE.z + z];
  for (let i = 6; i < TRACK.length; i += 9) { const [x, z] = TRACK[i], [u, v] = TRACK[i - 1], L = hypot(x - u, z - v), o = 6.2 * (i % 2 ? 1 : -1), [X, Y, Z] = at(x + (z - v) / L * o, z - (x - u) / L * o); if (Y === null) continue; K.base = M4(X, Y, Z, 0, i, 0); K.tube([[0, -.5, 0], [0, 2.1, 0]], .06, DARK, { seg: 5, n: 1 }); K.ball([0, 2.15, 0], .13, GLOW, 8, 6, { w: i % 4 ? CYAN : AMBER }); }
  for (const c of CRATES) { const [x, y, z] = at(...c.at); Object.assign(c, { x, y, z }); K.base = M4(x, y, z, 0, x, 0); K.box([0, .42, 0], 1.3, .8, .85, SHELL, [0, 0, 0], .08); K.box([0, .86, 0], 1.36, .12, .9, DARK, [0, 0, 0], .04); K.box([0, .45, .44], .3, .2, .04, GLOW, [0, 0, 0], .02, { w: AMBER }); for (const s of [-1, 1]) K.box([s * .5, .44, 0], .1, .84, .9, GOLD, [0, 0, 0], .02); G.use({ x, z, r: 2.6, hold: .6, label: () => G.finds[c.id] || abs(G.me.p.y - c.y) > 3 ? '' : 'open the supply crate', act() { G.found(c.id, c.says || 'Mountain supplies', x, z, 'sign'); for (const [r, n] of Object.entries(c.gives)) G.add(r, n); G.save(); } }); }
  const kit = new T.Mesh(K.geo(), bigSkin); kit.layers.enable(1); kit.frustumCulled = false; g.add(kit); G.solidRoots.push(g);
  G.landY = (x, z) => { const h = height(x, z), y = rangeY(x, z); return y !== null && y > h ? y : h; };
  // the mountains are ground, like the sand: nothing on foot or on wheels can ever get below them, however steep the rock
  { const g0 = G.craft.ground; G.craft.ground = (x, z, y) => { const a = g0(x, z, y), b = rangeY(x, z); return b !== null && b > a ? b : a; }; } let t = 0;
  // Killing cold on every peak that has no track up it. 0 = fine, 1 = at the summit. The lit track up the tallest mountain is always safe
  const tops = PEAKS.map(([x, z, , w]) => { let b = [x, z, -1e9]; for (let i = -10; i <= 10; i++) for (let j = -10; j <= 10; j++) { const X = x + i * 8, Z = z + j * 8, y = rangeY(RANGE.x + X, RANGE.z + Z); if (y > b[2]) b = [X, Z, y]; } return [...b, w]; });
  G.cold = (X, Z, Y) => { const x = X - RANGE.x, z = Z - RANGE.z; if (hypot(x, z) > 760 || Y < base) return 0; if (hypot(x - MAIN[0], z - MAIN[1]) < 26 || nearest(TRACK, x, z)[0] < 13) return 0; let c = 0; if (hypot(x - MAIN[0], z - MAIN[1]) < R0) c = cl(((Y - base) / TOP - .45) / .55); for (const [a, b, y, w] of tops) if (hypot(a - x, b - z) < w * .8) c = max(c, cl(((Y - base) / (y - base) - .5) / .5)); return c; };
  let bite = 0, warned = 0; const freeze = dt => { if (G.mode !== 'play' || G.dead || G.god || G.under || G.mount?.warm) return; const c = G.cold(G.me.p.x, G.me.p.z, G.me.p.y); if (c <= 0) { warned = max(0, warned - dt); return; } if (warned <= 0) G.toast('You are freezing! Go back down. Only the track with the lamps is safe to climb'); warned = 8; const n = G.maxHp * mix(.08, .75, c) * dt; G.hp -= n; G.calm = 0; if ((bite -= dt) < 0) { bite = .45; G.emit('hurt', { n: G.maxHp * .06, from: null }); G.snd.noise(.3, 5200, 2400, .10, 'bandpass', 3); } if (G.hp <= 0) { G.hp = 0; G.ward = 0; G.hurt(1); } };
  return { group: g, update(dt) { freeze(dt); kit.visible = inRange(G.cam.position.x, G.cam.position.z, 500); if ((t -= dt) < 0) { t = .6; if (G.mode === 'play' && !G.finds.range && inRange(G.me.p.x, G.me.p.z, 20)) G.found('range', RANGE.name, RANGE.x, RANGE.z, 'town'); } } };
}
