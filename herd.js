// The animals of the open country. Striders graze the sand in small herds and run from you, Cragbacks are their cousins in the mountains,
// Howlers hunt in packs. Two burrowers live in hives and look almost the same: Tumblers are friendly and will lead you to buried
// things, Nippers wait under the sand and swarm you. Look at the eyes: a Tumbler's are blue-green, a Nipper's are red, and its tail is banded.
import { T, V, lerp, S, C, PI, cl, ss, wrap, HIDE, SOFT, PLATE, BONE, DARK, GLOW, FILM, Build, limb, Animal, hide } from './anatomy.js';

export const R = Math.random, two = f => { f(1, 'L'); f(-1, 'R'); }, busy = G => G.beasts.reduce((n, b) => n + (!b.dead && b.striking ? 1 : 0), 0);
const PAL = {
  stride: { hide: [.93, .72, .56], mark: [.62, .36, .50], soft: [.99, .88, .76], plate: [.70, .44, .56], edge: [.98, .90, .78], glow: [.55, .95, .95], film: [.96, .55, .46] },
  crag:   { hide: [.82, .78, .90], mark: [.56, .48, .72], soft: [.95, .90, .92], plate: [.48, .40, .62], edge: [.90, .82, .72], glow: [.55, .95, .95], film: [.70, .62, .86] },
  howl:   { hide: [.30, .17, .32], mark: [.18, .10, .24], soft: [.80, .46, .44], plate: [.44, .22, .36], edge: [.98, .86, .66], glow: [1, .55, .12], film: [.86, .40, .34] },
  tumble: { hide: [.86, .58, .42], mark: [.58, .34, .36], soft: [.98, .84, .70], plate: [.72, .42, .38], edge: [.98, .90, .76], glow: [.40, .98, .90], film: [.9, .6, .5] },
  nip:    { hide: [.83, .55, .41], mark: [.52, .29, .34], soft: [.95, .78, .66], plate: [.69, .39, .37], edge: [.97, .86, .72], glow: [1, .22, .16], film: [.9, .6, .5] },
};
const eyes = (B, bone, list) => { for (const [x, y, z, r] of list) two(s => { B.ball([x * s, y, z - r * .3], r * 1.35, bone, { m: DARK, a: 9, b: 6 }); B.ball([x * s * 1.05, y + r * .1, z + r * .4], r * .9, bone, { m: GLOW, a: 9, b: 6, id: 3 }); }); };
// four legs in a walk, a trot or a gallop
export const gait = (b, k, amp, run, gallop) => two((x, s) => { const p = b.stride * k + (x > 0 ? 0 : gallop ? .7 : PI); b.set('f' + s + 'h', -S(p) * amp * run); b.set('f' + s + 'k', Math.max(0, C(p)) * amp * 1.3 * run); b.set('b' + s + 'h', S(p + (gallop ? .9 : 0)) * amp * run); b.set('b' + s + 'k', -Math.max(0, C(p + .8)) * amp * run); });

/* ================= grazers ================= */
const grazer = (pal, o) => () => {
  const B = new Build(), L = o.leg, y = L + .1; B.skin = hide(PAL[pal], o.spots); B.bone('body', null, [0, y, -.1]); B.bone('neck', 'body', [0, y + .12, .55]); B.bone('head', 'neck', [0, y + o.neck, .55 + o.reach]); B.bone('jaw', 'head', [0, y + o.neck - .06, .62 + o.reach]); B.bone('tail', 'body', [0, y + .08, -.86]);
  B.tube([{ p: [0, y + .02, -.92], r: [.13, .16] }, { p: [0, y, -.55], r: [.30, .33] }, { p: [0, y - .03, 0], r: [.35 * o.fat, .38 * o.fat] }, { p: [0, y + .06, .45], r: [.29, .33] }, { p: [0, y + .16, .68], r: [.17, .20] }], 'body', { seg: 16, n: 24 });
  B.tube([{ p: [0, y - .26, -.6], r: [.18, .10] }, { p: [0, y - .32 * o.fat, 0], r: [.24, .13] }, { p: [0, y - .20, .45], r: [.17, .10] }], 'body', { m: SOFT, seg: 10 });
  B.tube([{ p: [0, y + .10, .50], r: [.17, .22] }, { p: [0, y + o.neck * .45, .62 + o.reach * .45], r: [.11, .13] }, { p: [0, y + o.neck, .55 + o.reach], r: [.10, .11] }], p => p[1] < y + o.neck * .3 ? [['body', .5], ['neck', .5]] : [['neck', 1]], { seg: 11, n: 16 });
  const hy = y + o.neck, hz = .55 + o.reach; B.tube([{ p: [0, hy + .02, hz - .10], r: [.10, .11] }, { p: [0, hy + .04, hz + .08], r: [.135, .13] }, { p: [0, hy - .02, hz + .30], r: [.085, .075] }, { p: [0, hy - .06, hz + .42], r: [.06, .05] }], 'head', { m: HIDE, seg: 12 }); B.tube([{ p: [0, hy - .08, hz + .10], r: [.07, .035] }, { p: [0, hy - .11, hz + .38], r: [.045, .022] }], 'jaw', { m: SOFT, seg: 8 }); eyes(B, 'head', [[.115, hy + .07, hz + .11, .036]]);
  if (o.horns) { two(s => B.tube([{ p: [.07 * s, hy + .13, hz], r: .075 }, { p: [.24 * s, hy + .34, hz - .18], r: .068 }, { p: [.42 * s, hy + .22, hz - .40], r: .055 }, { p: [.44 * s, hy - .04, hz - .30], r: .038 }, { p: [.36 * s, hy - .10, hz - .06], r: .006 }], 'head', { m: BONE, seg: 8, n: 20 })); for (let i = 0; i < 9; i++) two(s => B.spike([.18 * s, y + .26, .5 - i * .16], [.40 * s, y - .12 - (i % 3) * .06, .42 - i * .17], .10, 'body', { m: SOFT, flat: .5 })); }
  else { two(s => B.spike([.06 * s, hy + .13, hz - .02], [.17 * s, hy + .52, hz - .20], .030, 'head', { m: BONE, bend: [.03 * s, .02, .06] })); B.surf((u, v) => { const z = lerp(.52, -.80, u), h = (.10 + .52 * S(PI * Math.pow(u, .8))) * v; return [0, y + .30 + h, z - h * .35]; }, 14, 3, 'body', (u, v) => [FILM, u, v, 0]); for (let i = 0; i < 6; i++) { const u = .08 + i * .165, z = lerp(.52, -.80, u), h = .10 + .52 * S(PI * Math.pow(u, .8)); B.spike([0, y + .26, z], [0, y + .32 + h, z - h * .35], .022, 'body', { m: BONE, n: 3 }); } }
  two((s, k) => { limb(B, 'f' + k, 'body', [[.17 * s, y - .06, .44], [.20 * s, L * .52, .50], [.18 * s, .03, .44]], [.115, .055, .036], { joint: HIDE, tip: PLATE }); limb(B, 'b' + k, 'body', [[.18 * s, y - .04, -.62], [.22 * s, L * .55, -.50], [.20 * s, .03, -.70]], [.14, .06, .036], { joint: HIDE, tip: PLATE }); });
  B.tube([{ p: [0, y + .08, -.88], r: .05 }, { p: [0, y - .10, -1.14], r: .03 }, { p: [0, y - .42, -1.20], r: .045 }, { p: [0, y - .55, -1.20], r: .01 }], 'tail', { seg: 7 }); return B;
};
export class Grazer extends Animal {
  static meek = true; static pen = true;
  shape() { this.put('body', 0, 0, -.35, .46); this.put('body', 0, .05, .35, .42); this.put('head', 0, 0, .12, .24, true); this.put('neck', 0, .3, .1, .22); }
  pose(dt) { const t = this.G.time + this.seed, v = this.pace || 0, run = cl(v / 3); this.rate = 9; if (this.dead) { this.rate = 4; this.set('body', 0, 0, 1.45); this.liftW = -(this.constructor.leg - .25); this.set('neck', .4); two((x, k) => { this.set('f' + k + 'h', -.4 * x); this.set('b' + k + 'h', .4 * x); }); return; }
    gait(this, v > 5 ? 1.5 : 2.1, v > 5 ? .75 : .42, run, v > 5); this.liftW = v > 5 ? Math.abs(S(this.stride * 1.5)) * .16 : 0; this.set('tail', .2 * S(t * 2), .5 * S(t * 3.1)); const eat = !this.awake && v < .2 && S(t * .23 + this.seed) > -.1; if (this.eating || eat) { this.set('neck', this.constructor.dip); this.set('head', .5); this.set('jaw', .16 * Math.max(0, S(t * 7))); } else { this.set('neck', v > 5 ? .35 : .08 * S(t * .8), .35 * S(t * .5) * (1 - run)); this.set('head', 0, .3 * S(t * .7)); } }
  onWake(G) { this.cry(G, .8); }
  act(dt, G, p, d, a) { if (d > 62 || this.st > 14 && d > 30) { this.awake = false; this.home = [this.pos.x, this.pos.z]; return this.go('idle'); } this.walk(G, a + PI + this.turnSign * .35 * S(this.st * .7), this.constructor.speed * (d < 26 ? 1 : .75), dt, 4); }
}
export class Strider extends Grazer { static title = 'Strider'; static hp = 60; static body = .55; static tall = 2.6; static speed = 9.4; static sight = 20; static leg = 1.35; static dip = 1.35; static drops = { meat: 2, seed: .25 }; static voice = [420, .5, 'triangle'];
  static make = grazer('stride', { leg: 1.35, neck: .85, reach: .32, fat: 1, spots: 1, horns: false }); constructor() { super(Strider.make); } }
export class Cragback extends Grazer { static title = 'Cragback'; static hp = 85; static body = .6; static tall = 1.8; static speed = 8.6; static sight = 22; static leg = .78; static dip = .9; static drops = { meat: 3 }; static voice = [230, .45, 'triangle'];
  static make = grazer('crag', { leg: .78, neck: .42, reach: .30, fat: 1.22, spots: 2, horns: true }); constructor() { super(Cragback.make); } }

/* ================= Howler: a long-jawed pack hunter ================= */
export function howler() {
  const B = new Build(); B.skin = hide(PAL.howl, 1); B.bone('body', null, [0, .86, -.1]); B.bone('neck', 'body', [0, .96, .48]); B.bone('head', 'neck', [0, 1.10, .74]); B.bone('jaw', 'head', [0, 1.02, .80]); B.bone('tail', 'body', [0, .90, -.74]);
  B.tube([{ p: [0, .88, -.78], r: [.11, .12] }, { p: [0, .86, -.45], r: [.17, .20] }, { p: [0, .84, 0], r: [.18, .22] }, { p: [0, .88, .36], r: [.25, .29] }, { p: [0, .98, .60], r: [.16, .19] }], 'body', { seg: 14, n: 22 }); B.tube([{ p: [0, .92, .45], r: [.17, .20] }, { p: [0, 1.06, .72], r: [.13, .14] }], 'neck', { seg: 11 });
  B.tube([{ p: [0, 1.12, .64], r: [.13, .12] }, { p: [0, 1.13, .82], r: [.15, .12] }, { p: [0, 1.08, 1.08], r: [.085, .065] }, { p: [0, 1.05, 1.30], r: [.05, .035] }], 'head', { m: PLATE, seg: 12 }); B.tube([{ p: [0, 1.02, .80], r: [.10, .045] }, { p: [0, .98, 1.05], r: [.07, .03] }, { p: [0, .97, 1.24], r: [.035, .02] }], 'jaw', { m: DARK, seg: 9 }); for (let i = 0; i < 4; i++) two(s => { B.spike([(.085 - i * .013) * s, 1.05, .96 + i * .085], [(.09 - i * .013) * s, .95, .98 + i * .085], .02, 'head', { m: BONE, n: 3 }); }); eyes(B, 'head', [[.115, 1.18, .90, .032], [.085, 1.16, 1.0, .020]]);
  for (let i = 0; i < 7; i++) B.spike([0, 1.10 - Math.abs(i - 1) * .015, .50 - i * .19], [0, 1.38 - i * .045, .30 - i * .20], .05 - i * .003, i ? 'body' : 'neck', { m: PLATE, flat: .5 }); two(s => B.spike([.10 * s, 1.20, .72], [.22 * s, 1.48, .52], .055, 'head', { m: HIDE, flat: .4 }));
  two((s, k) => { limb(B, 'f' + k, 'body', [[.17 * s, .84, .40], [.20 * s, .44, .32], [.19 * s, .04, .42]], [.11, .06, .042], { tip: PLATE }); limb(B, 'b' + k, 'body', [[.15 * s, .84, -.55], [.19 * s, .48, -.40], [.17 * s, .04, -.64]], [.13, .062, .042], { tip: PLATE }); for (const [n, x, z] of [['f' + k + 'k', .19, .42], ['b' + k + 'k', .17, -.64]]) for (const e of [-.3, .3]) B.spike([x * s, .05, z + .02], [x * s + S(e) * .12, .01, z + .16], .03, n, { m: BONE, n: 3 }); });
  B.tube([{ p: [0, .90, -.74], r: .06 }, { p: [0, .86, -1.1], r: .05 }, { p: [0, .98, -1.42], r: .055 }, { p: [0, 1.08, -1.62], r: .006 }], 'tail', { seg: 8, ridge: .8 }); return B;
}
export class Howler extends Animal {
  static title = 'Howler'; static hp = 70; static body = .5; static tall = 1.4; static speed = 10.2; static sight = 44; static drops = { meat: 1, cable: .3 }; static voice = [330, 1.0, 'sawtooth'];
  constructor(m = howler) { super(m); } start() { this.side = R() < .5 ? -1 : 1; }
  shape() { this.put('body', 0, 0, -.3, .30); this.put('body', 0, .05, .35, .36); this.put('head', 0, 0, .18, .22, true); }
  pose(dt) { const s = this.state, t = this.G.time + this.seed, v = this.pace || 0, run = cl(v / 3); this.rate = 13; if (this.dead) { this.rate = 5; this.set('body', 0, 0, 1.5); this.liftW = -.60; two((x, k) => { this.set('f' + k + 'h', -.5 * x); this.set('b' + k + 'h', .5 * x); }); return; }
    gait(this, 1.7, v > 5 ? .85 : .4, run, v > 5); this.liftW = Math.abs(S(this.stride * 1.7)) * .12 * run; this.set('tail', -.15 + .2 * S(t * 2), .4 * S(t * 2.6)); let open = .06 + .08 * Math.max(0, S(t * 6));
    if (s === 'howl') { this.set('neck', -.7); this.set('head', -.5); open = .5; } else if (s === 'crouch') { this.liftW = -.22; this.set('body', .14); this.set('neck', -.2); open = .45; } else if (s === 'leap') { this.set('body', -.25); two((x, k) => { this.set('f' + k + 'h', -1.0); this.set('b' + k + 'h', .9); }); open = .7; } else this.set('neck', this.awake ? .2 : .1 + .2 * S(t * .6), .3 * S(t * .9) * (1 - run)); this.set('jaw', open); }
  onWake(G) { this.go('howl'); this.cry(G, 1.6, 1.5); }
  act(dt, G, p, d, a) { const s = this.state;
    if (s === 'howl') { this.pace = 0; this.turn(a, dt, 4); if (this.st > .9) this.go('hunt'); return; }
    if (s === 'crouch') { this.pace = 0; this.turn(a, dt, 8); if (this.st > .38) { this.go('leap'); this.air = true; this.vy = 5.2; this.bit = false; } return; }
    if (s === 'leap') { const x = this.pos.x + S(this.head) * 12 * dt, z = this.pos.z + C(this.head) * 12 * dt; if (!this.shut(G, x, z)) { this.pos.x = x; this.pos.z = z; } if (!this.bit && d < 1.7 && Math.abs(p.y - this.pos.y) < 2) { this.bit = true; this.strike(G, 1.6, 10, 5, 3); } if (!this.air || this.st > .9) { this.go('off'); this.cool = 1.8 + R() * 1.4; } return; }
    if (s === 'off') { this.walk(G, a + PI + this.side * 1.0, 9, dt, 7); if (this.st > .9) this.go('hunt'); return; }
    if (d < 6.5 && this.cool < 0 && busy(G) < 2) return this.go('crouch'); this.walk(G, d < 13 ? a + this.side * (1.35 - cl((d - 7) / 8) * .8) : a + this.side * .35, d > 14 ? this.constructor.speed : 7.4, dt, 6); if (d < 13 && R() < dt * .25) this.side *= -1; }
  get striking() { return this.state === 'crouch' || this.state === 'leap'; }
}

/* ================= the two burrowers ================= */
const burrower = mean => () => {
  const B = new Build(); B.skin = hide(PAL[mean ? 'nip' : 'tumble'], 0); B.bone('body', null, [0, .30, 0]); B.bone('head', 'body', [0, .34, .30]); B.bone('jaw', 'head', [0, .28, .36]); B.bone('tail', 'body', [0, .30, -.38]);
  B.tube([{ p: [0, .30, -.44], r: [.12, .11] }, { p: [0, .30, -.22], r: [.24, .22] }, { p: [0, .31, .08], r: [.26, .24] }, { p: [0, .33, .32], r: [.18, .17] }], 'body', { seg: 14, n: 18 }); B.tube([{ p: [0, .15, -.3], r: [.14, .06] }, { p: [0, .13, .1], r: [.17, .07] }, { p: [0, .20, .32], r: [.12, .06] }], 'body', { m: SOFT, seg: 9 });
  for (let i = 0; i < 4; i++) B.surf((u, v) => { const z = .24 - i * .16 - u * .22, g = (v - .5) * 2.7, w = (.27 - Math.abs(i - 1.2) * .025) * (1 + u * .08); return [S(g) * w, .31 + C(g) * w * .95, z]; }, 4, 12, 'body', (u, v) => [PLATE, u, v, 0]);
  B.tube([{ p: [0, .35, .24], r: [.16, .15] }, { p: [0, .37, .40], r: [.165, .145] }, { p: [0, .32, .56], r: [.095, .08] }, { p: [0, .31, .64], r: [.05, .04] }], 'head', { seg: 12 }); B.ball([0, .325, .645], [.04, .032, .03], 'head', { m: DARK, a: 8, b: 6 }); eyes(B, 'head', [[.125, .43, .45, .045]]); B.tube([{ p: [0, .25, .38], r: [.09, .035] }, { p: [0, .25, .57], r: [.05, .02] }], 'jaw', { m: DARK, seg: 8 }); for (const s of [-1, 1]) B.spike([.025 * s, .285, .60], [.022 * s, .215, .625], .02, 'head', { m: BONE, n: 3 });
  two(s => B.tube([{ p: [.10 * s, .48, .34], r: [.055, .02] }, { p: [.17 * s, .62, .28], r: [.06, .02] }, { p: [.19 * s, .70, .22], r: .004 }], 'head', { m: SOFT, seg: 8 }));
  two((s, k) => { limb(B, 'f' + k, 'body', [[.17 * s, .24, .22], [.27 * s, .13, .28], [.27 * s, .03, .38]], [.075, .062, .05], { tip: PLATE }); limb(B, 'b' + k, 'body', [[.17 * s, .24, -.26], [.25 * s, .13, -.22], [.23 * s, .03, -.14]], [.08, .055, .04], { tip: PLATE }); for (let i = -1; i < 2; i++) B.spike([(.27 + i * .03) * s, .04, .39], [(.28 + i * .05) * s, .01, .54], .022, 'f' + k + 'k', { m: BONE, n: 3 }); });
  B.tube([{ p: [0, .30, -.40], r: .06 }, { p: [0, .32, -.58], r: .045 }, { p: [0, .42, -.72], r: .055 }, { p: [0, .48, -.78], r: .01 }], 'tail', { m: HIDE, seg: 8 }); if (mean) for (const [y, z] of [[.33, -.60], [.39, -.69]]) B.ball([0, y, z], [.062, .062, .022], 'tail', { m: DARK, a: 9, b: 6 }); return B;
};
class Burrower extends Animal {
  static burrows = true;
  shape() { if (this.state === 'under') return; this.put('body', 0, .02, -.05, .30); this.put('head', 0, .02, .12, .19, true); }
  pose(dt) { const s = this.state, t = this.G.time + this.seed, v = this.pace || 0, run = cl(v / 2.5); this.rate = 16; if (this.dead) { this.rate = 6; this.set('body', 0, 0, 3.0); this.liftW = .02; return; }
    gait(this, 5.5, .8, run, v > 5); this.set('tail', .3 * S(t * 5), .5 * S(t * 4)); this.liftW = Math.abs(S(this.stride * 5.5)) * .05 * run;
    if (s === 'under') { this.rate = 9; this.liftW = -1.1; this.set('body', .9); } else if (s === 'dive') { this.rate = 7; this.liftW = -1.1 * cl((this.st - .15) * 2.4); this.set('body', .9); two((x, k) => this.set('f' + k + 'h', .8 * S(t * 40 + x))); } else if (s === 'rise') { this.rate = 14; this.set('body', -.4 * (1 - cl(this.st * 2.5))); } else if (s === 'dig') { this.set('body', .35); two((x, k) => this.set('f' + k + 'h', .9 * S(t * 26 + x * 1.5))); } else if (s === 'sit') { this.set('body', -.75); this.liftW = .08; this.set('head', .6, .4 * S(t * 2)); } else this.set('head', .1 * S(t * 3), .4 * S(t * 1.3) * (1 - run)); this.set('jaw', this.awake && this.constructor.mean ? .3 + .2 * S(t * 16) : .05); }
  dust(G, n = 14) { G.fx(this.pos.x, this.pos.y + .1, this.pos.z, n, .5, 2.6); this.say(G, (q, v) => q.noise(.25, 700, 200, .22 * v)); }
  dive(G) { this.go('dive'); this.pace = 0; this.dust(G); }
  // come up somewhere else, d metres from the hive
  surface(G, x, z) { if (this.pos.y < -200) { this.go('rise'); return; } if (!this.shutAt(G, x, z)) { this.pos.x = x; this.pos.z = z; this.pos.y = G.ground(x, z, G.landY(x, z) + 1.5); } this.go('rise'); this.dust(G, 20); }
  shutAt(G, x, z) { if (this.pos.y < -200) return false; const y = G.ground(x, z, G.landY(x, z) + 1.5); return G.blocks.some(f => f(x, z, y)); }
  hit(n, G, w) { return this.state === 'under' ? false : super.hit(n, G, w); }
}
export class Tumbler extends Burrower {
  static title = 'Tumbler'; static hp = 22; static body = .32; static tall = .7; static speed = 7.5; static sight = 0; static meek = true; static pen = true; static drops = { meat: 1 }; static voice = [900, .14, 'triangle'];
  constructor() { super(Tumbler.make ??= burrower(false)); }
  onWake(G) { this.scared = 6; }
  act(dt, G, p, d) { this.rest(dt, G, d); this.awake = this.scared > 0; }
  rest(dt, G, far) { const p = G.me.p, d = far ?? this.far(p), s = this.state, H = this.home; this.scared = Math.max(0, (this.scared || 0) - dt); this.lead = (this.lead ?? 5 + R() * 25) - dt; this.pace = 0;
    if (s === 'under') { if (this.st > 3 + (this.seed % 4) && d > 8) { const a = R() * 6.28, r = 2 + R() * 6; this.surface(G, H[0] + S(a) * r, H[1] + C(a) * r); } return; } if (s === 'dive') { if (this.st > .55) this.go('under'); return; } if (s === 'rise') { if (this.st > .5) this.go('idle'); return; }
    if (this.bait) return; if (s === 'lead') { const [x, z] = this.goal, e = Math.hypot(x - this.pos.x, z - this.pos.z); if (this.scared > 5 || this.st > 60 || d > 60) return this.dive(G); if (e < 1.2) { this.go('dig'); return; } if (d > 15) { this.turn(this.aim(p), dt, 6); this.go2 = (this.go2 || 0) - dt; if (this.go2 < 0) { this.go2 = 1.6; this.cry(G, 1, 1.2); } return; } this.walk(G, Math.atan2(x - this.pos.x, z - this.pos.z), d < 6 ? 6.4 : 4.4, dt, 7); return; }
    if (s === 'dig') { if ((this.puff = (this.puff || 0) - dt) < 0) { this.puff = .22; this.dust(G, 7); } if (this.st > 2.4) { const t = R(), r = t < .4 ? 'plate' : t < .6 ? 'cable' : t < .75 ? 'circuit' : t < .88 ? 'coolant' : 'seed'; G.drop(r, this.pos.x + S(this.head) * .8, this.pos.z + C(this.head) * .8, r === 'plate' ? 3 : 1 + (R() < .4), this.pos.y + .6); this.lead = 50 + R() * 40; this.cry(G, 1.2, 1.4); this.dive(G); } return; }
    if (d < 5 && G.mode === 'play' && (Math.hypot(G.me.v.x, G.me.v.z) > 6 || this.scared > 0 || G.mount)) return this.dive(G);
    if (this.lead < 0 && d < 16 && d > 2 && !G.mount && G.mode === 'play' && !G.beasts.some(b => b !== this && b.state === 'lead')) { const a = Math.atan2(this.pos.x - p.x, this.pos.z - p.z) + (R() - .5) * 1.4, q = 22 + R() * 16; this.goal = [this.pos.x + S(a) * q, this.pos.z + C(a) * q]; this.go('lead'); this.cry(G, 1.2, 1.3); if (!G.flags.led) { G.flags.led = 1; G.toast('It wants you to follow it'); } return; }
    this.nap = (this.nap ?? R() * 3) - dt; if (this.nap < 0) { this.nap = 1.5 + R() * 4; const e = Math.hypot(H[0] - this.pos.x, H[1] - this.pos.z), q = R(); this.roam = e > 9 ? Math.atan2(H[0] - this.pos.x, H[1] - this.pos.z) : q < .5 ? R() * 6.28 : null; this.go(this.roam == null && q > .75 ? 'sit' : 'idle'); if (q > .93) return this.dive(G); } if (this.roam != null) this.walk(G, this.roam, 2.2, dt, 5); }
}
export class Nipper extends Burrower {
  static title = 'Nipper'; static hp = 24; static body = .34; static tall = .7; static speed = 8.8; static sight = 17; static mean = true; static drops = { meat: .6, cable: .25 }; static voice = [700, .16, 'sawtooth'];
  constructor() { super(Nipper.make ??= burrower(true)); } start() { this.side = R() * 2 - 1; }
  // it plays at being a Tumbler until you are close
  rest(dt, G) { const s = this.state, H = this.home; this.pace = 0; if (s === 'dive') { if (this.st > .55) this.go('under'); return; } if (s === 'under') { if (this.st > 5 + this.seed % 6) { const a = R() * 6.28, r = 2 + R() * 6; this.surface(G, H[0] + S(a) * r, H[1] + C(a) * r); } return; } if (s === 'rise') { if (this.st > .5) this.go('idle'); return; } this.nap = (this.nap ?? R() * 3) - dt; if (this.nap < 0) { this.nap = 1.5 + R() * 4; const e = Math.hypot(H[0] - this.pos.x, H[1] - this.pos.z), q = R(); this.roam = e > 9 ? Math.atan2(H[0] - this.pos.x, H[1] - this.pos.z) : q < .5 ? R() * 6.28 : null; this.go(this.roam == null && q > .75 ? 'sit' : 'idle'); if (q > .85) return this.dive(G); } if (this.roam != null) this.walk(G, this.roam, 2.2, dt, 5); }
  onWake(G) { this.cry(G, 1.2, 1.2); if (this.state !== 'under') this.go('chase'); }
  act(dt, G, p, d, a) { const s = this.state;
    if (s === 'dive') { this.pace = 0; if (this.st > .45) this.go('under'); return; }
    if (s === 'under') { this.pace = 0; if ((this.puff = (this.puff || 0) - dt) < 0) { this.puff = .3; if (d < 30) G.fx(p.x + S(this.seed) * 2, p.y, p.z + C(this.seed) * 2, 3, .3, 1); } if (this.st > .8 + this.seed % 1.4) { const q = R() * 6.28, r = 2.4 + R() * 2.2; this.surface(G, p.x + S(q) * r, p.z + C(q) * r); this.head = Math.atan2(p.x - this.pos.x, p.z - this.pos.z); this.bites = 0; } return; }
    if (s === 'rise') { this.pace = 0; this.turn(a, dt, 9); if (this.st > .45) this.go('chase'); return; }
    if (s === 'bite') { this.pace = 0; this.turn(a, dt, 8); if (this.st > .22 && !this.bit) { this.bit = true; this.strike(G, 1.0, 5, 2, 1.3); } if (this.st > .5) { this.cool = .7 + R() * .6; this.bites = (this.bites || 0) + 1; if (this.bites > 1) this.dive(G); else this.go('chase'); } return; }
    if (d < 1.5 && this.cool < 0 && Math.abs(p.y - this.pos.y) < 1.6) { this.bit = false; return this.go('bite'); } if (d > 15 && this.st > 1) return this.dive(G); this.walk(G, a + this.side * cl(d / 9) * .8, this.constructor.speed * (d < 3 ? .6 : 1), dt, 8); }
  get striking() { return this.state === 'bite'; }
}
export const WILD = { Strider, Cragback, Howler, Tumbler, Nipper };

// where they live out in the open. open = they are seen from far off. hive = a mound of holes stands there
export const HERDS = [
  { id: 'h1', x: -165, z: -150, r: 22, pack: { Strider: 4 } }, { id: 'h2', x: 330, z: -560, r: 26, pack: { Strider: 5 } }, { id: 'h3', x: -480, z: -640, r: 26, pack: { Strider: 4 } }, { id: 'h4', x: 860, z: 260, r: 28, pack: { Strider: 5 } }, { id: 'h5', x: -760, z: 420, r: 26, pack: { Strider: 4 } }, { id: 'h6', x: 1000, z: -1250, r: 28, pack: { Strider: 5 } }, { id: 'h7', x: -300, z: -1850, r: 28, pack: { Strider: 4 } },
  { id: 'v1', x: 130, z: -165, r: 9, hive: 1, pack: { Tumbler: 5 } }, { id: 'v2', x: -420, z: 250, r: 9, hive: 1, pack: { Tumbler: 5 } }, { id: 'v3', x: 720, z: -760, r: 9, hive: 1, pack: { Nipper: 6 } }, { id: 'v4', x: -900, z: -520, r: 9, hive: 1, pack: { Nipper: 6 } }, { id: 'v5', x: 330, z: 520, r: 9, hive: 1, pack: { Nipper: 5 } }, { id: 'v6', x: 1330, z: 640, r: 9, hive: 1, pack: { Tumbler: 5 } }, { id: 'v7', x: -1380, z: -700, r: 9, hive: 1, pack: { Nipper: 6 } }, { id: 'v8', x: 180, z: -1050, r: 9, hive: 1, pack: { Tumbler: 6 } },
  { id: 'p1', x: -900, z: -1500, r: 30, pack: { Howler: 3 } }, { id: 'p2', x: 1050, z: 760, r: 30, pack: { Howler: 3 } }, { id: 'p3', x: 960, z: -1750, r: 30, pack: { Howler: 4 } }, { id: 'p4', x: -1300, z: 480, r: 30, pack: { Howler: 3 } },
  // the mountains
  { id: 'm1', x: 130, z: 1590, r: 26, pack: { Cragback: 5 } }, { id: 'm2', x: 500, z: 1690, r: 20, pack: { Cragback: 4 } }, { id: 'm3', x: 255, z: 2060, r: 22, pack: { Rimefang: 4 } }, { id: 'm4', x: 125, z: 1850, r: 18, pack: { Tusker: 2, Puffling: 3 } }, { id: 'm5', x: 262, z: 1300, r: 20, pack: { Snowhorn: 3 } }, { id: 'm6', x: 330, z: 1540, r: 16, pack: { Cragback: 3 } }, { id: 'm7', x: 290, z: 2190, r: 20, pack: { Skygrazer: 2, Puffling: 4 } },
  { id: 'm8', x: 560, z: 1735, r: 16, pack: { Bouldermaw: 1 } }, { id: 'm9', x: 110, z: 1740, r: 20, pack: { Skygrazer: 3 } }, { id: 'm10', x: 420, z: 1610, r: 18, pack: { Frostmane: 1, Puffling: 4 } }, { id: 'm11', x: 200, z: 1980, r: 22, pack: { Icecrawler: 5 } }, { id: 'm12', x: 260, z: 1530, r: 18, pack: { Rimespitter: 2, Icecrawler: 3 } }, { id: 'm13', x: 262, z: 1780, r: 40, pack: { Icewing: 3 } }, { id: 'm14', x: 290, z: 1430, r: 18, pack: { Rimefang: 3 } }, { id: 'm15', x: 240, z: 2130, r: 20, pack: { Snowhorn: 3 } },
  // right inside the way in, so you meet them as soon as you arrive
  { id: 'm16', x: 262, z: 1108, r: 20, pack: { Snowhorn: 3, Puffling: 3 } }, { id: 'm17', x: 168, z: 1190, r: 18, pack: { Skygrazer: 2 } }, { id: 'm18', x: 330, z: 1215, r: 18, pack: { Tusker: 3 } },
  // more in the streets of the city
  { id: 'c1', x: 520, z: -2330, r: 16, pack: { Howler: 4 } }, { id: 'c2', x: 520, z: -2600, r: 14, pack: { Skitter: 4, Kite: 1 } }, { id: 'c3', x: 520, z: -2960, r: 14, pack: { Howler: 4 } }, { id: 'c4', x: 760, z: -2520, r: 14, pack: { Skitter: 5 } }, { id: 'c5', x: 260, z: -2560, r: 16, pack: { Howler: 3, Burster: 2 } }, { id: 'c6', x: 830, z: -2700, r: 16, pack: { Nipper: 5 } },
].map(n => ({ ...n, open: !/^c/.test(n.id) }));
