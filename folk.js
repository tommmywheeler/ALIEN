// The people who built Meridian: tall, thin and quick. The Hunters think you have come to take their city. The Friends wear blue, and carry smaller guns.
import { T, V, lerp, S, C, PI, cl, ss, mix3, wrap, HIDE, SOFT, PLATE, BONE, DARK, GLOW, FILM, Build, limb, Animal, hide } from './anatomy.js';
const R = Math.random, two = f => { f(1, 'L'); f(-1, 'R'); };
const PAL = {
  hunter: { hide: [.24, .15, .28], mark: [.60, .16, .24], soft: [.62, .56, .72], plate: [.16, .10, .20], edge: [.86, .26, .28], glow: [1, .24, .20], film: [.55, .14, .22] },
  friend: { hide: [.86, .80, .74], mark: [.26, .50, .82], soft: [.66, .62, .80], plate: [.24, .42, .72], edge: [.98, .82, .42], glow: [.42, .96, 1], film: [.25, .55, .90] },
};
// 2.5 m tall. Arms hang straight down at rest, and the gun runs on along the right forearm, so raising the arm points it
export const person = (pal, big) => () => {
  const B = new Build(); B.skin = hide(PAL[pal], 2); B.bone('hip', null, [0, 1.28, 0]); B.bone('chest', 'hip', [0, 1.36, 0]); B.bone('neck', 'chest', [0, 1.96, .02]); B.bone('head', 'neck', [0, 2.16, .04]); B.bone('cape', 'chest', [0, 1.90, -.12]);
  B.tube([{ p: [0, 1.16, 0], r: [.13, .10] }, { p: [0, 1.30, 0], r: [.15, .11] }, { p: [0, 1.42, 0], r: [.11, .09] }], 'hip', { seg: 12 }); B.tube([{ p: [0, 1.34, 0], r: [.11, .09] }, { p: [0, 1.60, .01], r: [.15, .11] }, { p: [0, 1.84, .01], r: [.19, .12] }, { p: [0, 1.95, 0], r: [.10, .08] }], 'chest', { seg: 14 });
  B.surf((u, v) => { const a = (v - .5) * 2.6; return [S(a) * (.19 + .02 * u), 1.90 - u * .40, .02 + C(a) * (.135 + .02 * u)]; }, 5, 10, 'chest', (u, v) => [PLATE, u, v, 0]); B.surf((u, v) => { const a = (v - .5) * 3.4; return [S(a) * (.15 + .05 * u), 1.30 - u * .34, C(a) * (.12 + .05 * u)]; }, 4, 12, 'hip', (u, v) => [PLATE, u, v, 0]); B.ball([0, 1.74, .16], [.035, .035, .02], 'chest', { m: GLOW, a: 8, b: 6 });
  B.surf((u, v) => { const x = (v - .5) * (.40 + .30 * u); return [x, 1.92 - u * 1.12, -.13 - .10 * u - .06 * S(v * 9)]; }, 9, 10, 'cape', (u, v) => [FILM, v, u, 0]);
  B.tube([{ p: [0, 1.92, 0], r: .055 }, { p: [0, 2.05, .02], r: .045 }, { p: [0, 2.18, .03], r: .055 }], 'neck', { m: SOFT, seg: 9 }); B.tube([{ p: [0, 2.14, .07], r: [.055, .06] }, { p: [0, 2.24, .05], r: [.10, .12] }, { p: [0, 2.38, .0], r: [.11, .14] }, { p: [0, 2.52, -.10], r: [.085, .11] }, { p: [0, 2.62, -.20], r: [.03, .04] }], 'head', { m: SOFT, seg: 14, n: 18 }); two(s => { B.ball([.062 * s, 2.29, .135], [.040, .062, .025], 'head', { m: DARK, a: 10, b: 7 }); B.ball([.064 * s, 2.29, .150], [.026, .046, .02], 'head', { m: GLOW, a: 10, b: 7, id: 3 }); });
  if (big) { B.surf((u, v) => { const a = (v - .5) * 4.4; return [S(a) * (.125 + .02 * u), 2.48 - u * .16, -.02 + C(a) * (.155 + .02 * u)]; }, 4, 14, 'head', (u, v) => [PLATE, u, v, 0]); B.surf((u, v) => { const a = (v - .5) * 2.2; return [S(a) * .085, 2.20 - u * .10, .05 + C(a) * .10]; }, 3, 8, 'head', (u, v) => [FILM, u, v, 0]); } else B.surf((u, v) => { const a = v * 2 * PI; return [S(a) * (.075 + .035 * u), 2.02 - u * .07, .01 + C(a) * (.07 + .035 * u)]; }, 3, 14, 'neck', (u, v) => [FILM, u, v, 0]);
  two((s, k) => { limb(B, 'a' + k, 'chest', [[.21 * s, 1.86, 0], [.25 * s, 1.38, -.02], [.25 * s, .92, .02]], [.058, .040, .030], { tip: SOFT }); B.ball([.21 * s, 1.88, 0], [.085, .07, .085], 'chest', { m: PLATE, a: 10, b: 6 }); for (let i = 0; i < 3; i++) B.tube([{ p: [(.235 + i * .016) * s, .93, .03 - i * .02], r: .014 }, { p: [(.235 + i * .02) * s, .80, .04 - i * .025], r: .011 }, { p: [(.235 + i * .02) * s, .72, .05 - i * .02], r: .004 }], 'a' + k + 'k', { m: SOFT, seg: 5, n: 6 });
    limb(B, 'l' + k, 'hip', [[.085 * s, 1.20, 0], [.10 * s, .64, .04], [.095 * s, .08, -.04]], [.085, .055, .036], { tip: HIDE }); B.tube([{ p: [.095 * s, .05, -.09], r: [.04, .035] }, { p: [.10 * s, .045, .05], r: [.05, .035] }, { p: [.10 * s, .02, .18], r: [.035, .015] }], 'l' + k + 'k', { m: DARK, seg: 8 }); });
  const x = -.25, L = big ? .95 : .34; B.tube([{ p: [x, 1.02, .07], r: [.03, .045] }, { p: [x, .86, .07], r: [.035, .06] }, { p: [x, .70, .06], r: [.028, .04] }], 'aRk', { m: DARK, seg: 8 }); B.tube([{ p: [x, .74, .07], r: .022 }, { p: [x, .74 - L, .07], r: .018 }], 'aRk', { m: PLATE, seg: 8, n: 4 }); B.ball([x, .72 - L, .07], .026, 'aRk', { m: GLOW, a: 8, b: 6 }); if (big) { B.tube([{ p: [x, 1.05, .07], r: [.02, .05] }, { p: [x, 1.38, .03], r: [.02, .06] }], 'aRk', { m: DARK, seg: 7 }); B.tube([{ p: [x, .80, .13], r: .02 }, { p: [x, .60, .13], r: .02 }], 'aRk', { m: GLOW, seg: 7 }); }
  return B;
};
export class Folk extends Animal {
  static flies = false;
  shape() { this.put('chest', 0, .28, 0, .30); this.put('hip', 0, -.2, 0, .26); this.put('head', 0, .16, 0, .19, true); }
  muzzle(out) { const e = this.b.aRk.matrixWorld.elements, x = 0, y = -(this.constructor.reach || .5), z = .07; return out.set(e[0] * x + e[4] * y + e[8] * z + e[12], e[1] * x + e[5] * y + e[9] * z + e[13], e[2] * x + e[6] * y + e[10] * z + e[14]); }
  pose(dt) { const s = this.state, t = this.G.time + this.seed, v = this.pace || 0, run = cl(v / 3), q = this.stride * (v > 6 ? 1.25 : 1.9); this.rate = 12; if (this.dead) { this.rate = 5; this.set('hip', -1.45, 0, .15); this.liftW = -1.12; this.set('aLh', -.6, 0, .7); this.set('aRh', -.3, 0, -.9); this.set('lLh', .2); this.set('lRh', -.3); this.set('lRk', .5); return; }
    const amp = v > 6 ? .95 : .55; two((x, k) => { const p = q + (x > 0 ? 0 : PI); this.set('l' + k + 'h', -S(p) * amp * run, 0, x * .02); this.set('l' + k + 'k', (Math.max(0, C(p)) * 1.25 + .08) * run); this.set('a' + k + 'h', S(p) * amp * .7 * run + .04 * S(t * 1.6), 0, x * .10); this.set('a' + k + 'k', -.25 - .6 * run); }); this.liftW = Math.abs(S(q)) * .06 * run; this.set('hip', v > 6 ? .16 : .02); this.set('chest', v > 6 ? .22 : .02 * S(t * 1.4)); this.set('cape', .10 + cl(v / 12) * .9 + .06 * S(t * 3)); this.set('head', v > 6 ? -.3 : 0, .25 * S(t * .7) * (1 - run));
    if (s === 'sneak') { this.liftW = -.34 + .03 * S(q); this.set('hip', .42); this.set('chest', .35); this.set('neck', -.35); this.set('head', -.35); two((x, k) => { const p = q + (x > 0 ? 0 : PI); this.set('l' + k + 'h', -.75 - S(p) * .4 * run); this.set('l' + k + 'k', 1.0 + Math.max(0, C(p)) * .5 * run); }); this.set('aRh', -.55); this.set('aRk', -.9); this.set('aLh', -.3); this.set('aLk', -1.0); }
    if (s === 'aim' || s === 'shoot') { const e = this.pitch || 0; this.set('hip', 0, .25); this.set('chest', .05, .2); this.set('aRh', -1.52 + e + (s === 'shoot' ? .12 * Math.max(0, S(this.st * 28)) : 0), -.30); this.set('aRk', -.04); this.set('aLh', -1.35 + e, -.75); this.set('aLk', -.35); this.set('head', e * .7, -.3); this.set('lLh', -.35); this.set('lLk', .35); this.set('lRh', .30); }
    if (s === 'wave') { this.set('aLh', -2.75, 0, .45); this.set('aLk', -.25, 0, .55 * S(this.st * 9)); this.set('head', 0, 0, .10 * S(this.st * 4)); }
    if (s === 'talk') { this.set('aLh', -.8 + .2 * S(t * 3), 0, .2); this.set('aLk', -1.0 + .3 * S(t * 2.3)); this.set('head', .08 * S(t * 3), .1 * S(t * 1.7)); }
    if (s === 'work') { this.set('hip', .45); this.set('chest', .25); this.set('aLh', -1.2 + .25 * S(t * 7)); this.set('aRh', -1.1 - .25 * S(t * 7)); } }
}
export class Hunter extends Folk {
  static title = 'Meridian hunter'; static hp = 95; static body = .45; static tall = 2.5; static speed = 9.5; static sight = 75; static reach = 1.2; static drops = { circuit: 1, alloy: 1, lens: .25, snack: .3 }; static voice = [520, .28, 'triangle']; static folk = true;
  constructor() { super(Hunter.make ??= person('hunter', true)); } start() { this.side = R() < .5 ? -1 : 1; this.shots = 0; this.ran = 0; }
  onWake() { if (this.state !== 'flee') this.go('sneak'); } onHit(G) { if (this.state === 'sneak') this.go('dash'); if (this.hp < this.maxHp * .45 && this.state !== 'flee' && R() < .55) this.go('flee'); }
  // is the player looking this way?
  seen(G) { const p = G.me.p, dx = this.pos.x - p.x, dz = this.pos.z - p.z, d = Math.hypot(dx, dz) || 1; return -(dx * S(G.me.yaw) + dz * C(G.me.yaw)) / d > .80; }
  vanish(G) { G.fx(this.pos.x, this.pos.y + .3, this.pos.z, 40, 1, 4); this.say(G, (q, v) => { q.noise(.5, 2400, 300, .3 * v); q.tone(900, .4, .08 * v, 'sine', 200); }); G.fauna.remove(this); G.emit('vanish', this); }
  act(dt, G, p, d, a) { const s = this.state; this.pitch = cl(-Math.atan2(p.y + 1.1 - (this.pos.y + 1.8), d), -.5, .5);
    if (s === 'flee') { this.walk(G, a + PI + this.side * .35, 14.5, dt, 8); if (this.st > 1.2 && d > 38 || this.st > 5) return this.vanish(G); return; }
    if (s === 'sneak') { const eyed = this.seen(G) && d < 48; if (eyed && this.st > .5) { this.watch = (this.watch || 0) + dt; this.pace = 0; this.turn(a, dt, 5); if (this.watch > .55) { this.watch = 0; this.go(d < 32 ? 'aim' : 'dash'); } return; } if (d < 15) return this.go('aim'); this.walk(G, a + this.side * .25, 4.4, dt, 5); return; }
    if (s === 'aim') { this.pace = 0; this.turn(a, dt, 7); if (this.st > .62) { this.go('shoot'); this.shots = 0; } return; }
    if (s === 'shoot') { this.pace = 0; this.turn(a, dt, 2.6); const n = Math.floor(this.st / .17); if (n > this.shots - 1 && this.shots < 3) { this.shots++; G.folk?.shot(this, p, 6, 1); } if (this.st > .72) { this.go('dash'); if (R() < .4) this.side *= -1; } return; }
    if (s === 'dash') { this.walk(G, a + (d < 11 ? PI * .75 : d > 26 ? .5 : PI * .5) * this.side, 11.5, dt, 9); if (this.st > .75 + this.seed % .6) this.go(this.st > 0 && d < 46 ? 'aim' : 'sneak'); return; }
    this.go('sneak'); }
  get striking() { return this.state === 'aim' || this.state === 'shoot'; }
}
export class Friend extends Folk { static title = 'Meridian friend'; static hp = 200; static body = .45; static tall = 2.5; static speed = 9; static sight = 0; static meek = true; static reach = .55; static drops = {}; static voice = [640, .22, 'sine']; static folk = true; constructor() { super(Friend.make ??= person('friend', false)); } act() { this.awake = false; } }
export const FOLK = { Hunter, Friend };
