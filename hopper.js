import { T, U, height, normalAt, V, lerp, S, C, PI, cl, ss, mix3, M, Build, chain, Beast, skin, E, Q, Q2, QI } from './kit.js';

/* ---------- 07: the hopper ---------- */
// rest joints of the left legs: h = hip or shoulder, k = knee or elbow, a = ankle. The right side is mirrored.
const HOP = { f: { h: [.42, 1.00, .56], k: [.80, .84, .16], a: [.72, .27, .78] }, b: { h: [.46, .72, -.52], k: [.84, 1.36, -1.66], a: [.86, .30, -1.08] } };
const LIMB = 20, ANT = 21, HAUNCH = 22, SHELL = 23;
const SKIN = /* glsl */`
  if(k==20.){ // limbs: bone at the joints and along the top edge, navy panels between
    float e=min(u,1.-u)+(nz-.5)*.16, q=min(e-.15-.10*x, min(v-.36,.72+.3*x-v)*.55+(nf-.5)*.08);
    float b=smoothstep(-.006,.006,q); c=mix(bone,navy*1.08,b); veins=line(q)*.8; float rd=smoothstep(.70,.72,n3(r*vec3(5.,3.,5.)+2.)); c=mix(c,vec3(.55,.27,.35),rd*b*.7); id+=b*.04; }
  else if(k==21.){ float q=fract(u*x), b=smoothstep(.60,.64,q)*(1.-smoothstep(.96,1.,q)); c=mix(bone,navy*.8,b); }
  else if(k==22.){ // haunch: arches sweeping up from the low front tip
    float d=length(vec2(u+.92,(v+.10)*1.12))+(n3(r*vec3(2.,1.7,1.7)+4.)-.5)*.34+(nf-.5)*.07;
    float b1=min(d-.62,.90-d), b2=min(d-1.14,1.47-d), q=max(b1,b2); q=max(q,min(-.42-u,-.30-v)*.8);
    float m=smoothstep(-.008,.008,q); c=mix(navy,red,m); veins=max(line(q),pen(v*9.+n2(vec2(u*3.,v*4.))*2.2,.10,6.)*.45*smoothstep(.40,.6,nf));
    float seam=min(abs(d-1.02+.3*v),abs(v-.28*sin(u*2.+1.))+step(.55,abs(u))); veins=max(veins,line(seam)*.7);
    c=mix(c,c*.72,smoothstep(.80,.95,length(vec2(u,v)))); }
  else if(k==23.){ // body armour: a red flame down each flank, a thin bone edge at the back
    float h=n3(r*vec3(2.4,2.4,1.9)+3.), w=atan(r.x,r.y-1.)+r.z*.42+(h-.5)*1.5+(nf-.5)*.12, q=min(min(w-.42,1.12-w),w-.42+.0*u); q=max(q,min(w-1.52,1.95-w))*.4;
    float m=smoothstep(-.006,.006,q); c=mix(navy,red,m); veins=line(q); float b=smoothstep(.0,.01,u-.93-.03*nz); c=mix(c,bone*.93,b); id+=b*.05; }
  else if(k==3.){ // head: long red stripes from brow to snout, bone lip, bone tip
    float w=v+(n2(vec2(u*6.,v*3.))-.5)*.16+(nf-.5)*.03, q=max(min(w-.17,.37-w),min(w-.52,.66-w)*min(1.,.4+u*2.)); q=min(q,min(u-.06,.82-u)); q=min(q,(.70-n2(vec2(u*15.,v*8.+3.)))*.5);
    float m=smoothstep(-.005,.005,q); c=mix(navy,red,m); veins=line(q);
    float e=max(v-.80+.015*sin(u*31.)-.10*u,max(.045-u,u-.84+.05*sin(v*17.))); e=max(e,(.075-v)*step(.30,u)); float b=smoothstep(-.004,.008,e); c=mix(c,bone,b); id+=b*.05; veins=max(veins*(1.-b),line(e)); }
`;
function hopper() {
  const B = new Build(), O = [0, 1.05, 0]; B.skin = skin(SKIN);
  B.bone('root', null, O); B.bone('chest', 'root', [0, 1.05, .35]); B.bone('neck', 'chest', [0, 1.14, .85]); B.bone('head', 'neck', [0, 1.20, 1.08]); B.bone('jaw', 'head', [0, 1.05, 1.08]); B.bone('tail', 'root', [0, 1.0, -.5]);
  const bw = chain(['tail', 'root', 'chest', 'neck'], [-1.1, -.45, .30, .92], p => p[2], .8);
  B.tube([{ p: [0, .92, -1.42], r: [.05, .05] }, { p: [0, .92, -1.1], r: [.30, .34] }, { p: [0, .94, -.55], r: [.49, .54] }, { p: [0, 1.03, .05], r: [.50, .55] }, { p: [0, 1.08, .52], r: [.41, .45] }, { p: [0, 1.10, .88], r: [.28, .32] }, { p: [0, 1.12, 1.15], r: [.25, .26] }], bw, { m: M.CARA, seg: 18, n: 44 });
  // overlapping armour along the back, softer plates under the belly
  for (let i = 0; i < 5; i++) { const z = .56 - i * .36, R = [.45, .54, .57, .53, .42][i], y = [1.09, 1.06, 1.01, .97, .94][i]; B.surf((u, v) => { const a = (v - .5) * 3.3, q = R * (1.0 + .13 * u - .10 * u ** 6 - [0, 0, .04, .20, .42][i] * u * u); return [S(a) * q, y + C(a) * q * 1.05 - (i > 3 ? .10 * u : 0), z - u * .44 + .14 * Math.abs(v - .5)]; }, 8, 26, bw, (u, v) => [SHELL, u, v, 0]); }
  for (let i = 0; i < 5; i++) { const z = .52 - i * .34, R = [.44, .52, .54, .50, .38][i], y = [1.04, 1.0, .97, .95, .93][i]; B.surf((u, v) => { const a = PI + (v - .5) * 2.5, q = R * (1 + .09 * u - [0, 0, 0, .18, .40][i] * u * u); return [S(a) * q, y + C(a) * q * 1.07, z - u * .40]; }, 4, 16, bw, () => [M.CARA, 0, 0, 1]); }
  // bone collar: a narrow band over the neck that drops into a long pointed flap on each shoulder
  for (const s of [-1, 1]) B.surf((u, v) => { const a = v * 1.95, q = lerp(.39, .52, u), pt = Math.max(0, 1 - Math.abs(v - .66) * 4.2) * .34 + Math.max(0, 1 - Math.abs(v - .30) * 7) * .10; return [s * S(a) * q, 1.10 + C(a) * q * 1.08, lerp(1.00, .78, u) - u * pt]; }, 6, 28, 'chest', () => [M.BONE, 0, 0, 0]);
  // crest: broad blades swept back, biggest over the shoulders
  for (let i = 0; i < 6; i++) { const z = .98 - i * .34, y = [1.48, 1.58, 1.62, 1.58, 1.50, 1.40][i], h = [.26, .38, .38, .32, .24, .15][i], l = [.40, .52, .52, .46, .38, .28][i];
    B.tube([{ p: [0, y - .10, z + .10], r: [.10, .10] }, { p: [0, y + h * .22, z - .10], r: [.085, .13] }, { p: [0, y + h * .62, z - l * .62], r: [.05, .07] }, { p: [0, y + h, z - l], r: .004 }], bw, { seg: 8, n: 9 }); }
  B.head({ at: [0, 1.17, 1.14], L: 1.24, W: .42, H: .32, crest: .06, lift: .05, corner: .40, droop: .10, pitch: .20, beads: 9 });
  B.tube([{ p: [0, 1.03, .88], r: [.32, .32] }, { p: [0, 1.01, 1.02], r: [.35, .33] }, { p: [0, 1.0, 1.13], r: [.31, .30] }], 'neck', { m: M.DARK, seg: 16 });
  B.tube([{ p: [0, 1.06, 1.12], r: [.30, .29] }, { p: [0, 1.05, 1.20], r: [.345, .32] }, { p: [0, 1.03, 1.32], r: [.27, .24] }], 'neck', { m: M.BONE, seg: 16 });
  for (const s of [-1, 1]) {
    const k = s < 0 ? 'R' : 'L', X = p => [p[0] * s, p[1], p[2]];
    // a long bone: flared at both joints, thin in the middle, slightly bowed
    const limb = (a, b, r0, rm, r1, w, o = {}) => { const { bow = [0, 0, 0], up = [0, 1, 0], x = 0 } = o, R = [r0 * .80, r0 * 1.12, r0 * .92, rm, rm * .94, r1 * .82, r1 * 1.16, r1 * .85]; B.tube([0, .07, .20, .40, .60, .80, .93, 1].map((t, i) => { const p = mix3(a, b, t), e = S(t * PI); return { p: X([p[0] + bow[0] * e, p[1] + bow[1] * e, p[2] + bow[2] * e]), r: [R[i] * .88, R[i] * 1.08] }; }), w, { m: LIMB, seg: 12, n: 22, up, x }); };
    const hinge = (p, q, w) => B.tube([[-1, .72], [-.8, 1], [0, .90], [.8, 1], [1, .72]].map(([t, e]) => ({ p: X([p[0] + t * q * .88, p[1], p[2]]), r: q * e })), w, { seg: 12, n: 10 }); const paw = (a, w, r, toes) => { B.ball(X(a), [r * .34, r * .30, r * .34], w, { m: LIMB }); for (const [g, l] of toes) { const d = [S(g), C(g)], q = r * l, P = (f, y) => X([a[0] + d[0] * q * f, y, a[2] + d[1] * q * f]);
      B.tube([{ p: X([a[0], a[1] - .01, a[2]]), r: r * .24 }, { p: P(.38, a[1] * .66), r: r * .19 }, { p: P(.62, a[1] * .46), r: r * .21 }, { p: P(1, .075), r: r * .15 }], w, { m: LIMB, seg: 8, n: 10, x: .55 }); B.spike(P(.92, .085), P(1.42, .004), r * .16, w, { bend: [0, r * .16, 0], n: 5 }); } };
    // antennae: four bones each, arching up and out to the side
    const ap = [[.11, 1.46, 1.42], [.24, 1.98, 1.40], [.52, 2.34, 1.52], [.92, 2.36, 1.80], [1.22, 1.94, 2.10]], an = []; ap.slice(0, 4).forEach((p, i) => { an.push(B.bone('a' + i + k, i ? 'a' + (i - 1) + k : 'head', X(p))); });
    B.tube(ap.map((p, i) => ({ p: X(p), r: [.046, .036, .030, .023, .010][i] })), (p, i) => { const f = Math.min(3, Math.floor(i / 7) / 56 * 4), a = Math.floor(f), t = f - a; return a < 3 ? [[an[a], 1 - t], [an[a + 1], t]] : [[an[3], 1]]; }, { m: ANT, x: 26, seg: 7, n: 56 }); B.ball(X([.11, 1.44, 1.41]), .075, 'head', { m: M.DARK });
    for (const [q, J] of Object.entries(HOP)) { B.bone(q + 'h' + k, q === 'f' ? 'chest' : 'root', X(J.h)); B.bone(q + 'k' + k, q + 'h' + k, X(J.k)); B.bone(q + 'a' + k, q + 'k' + k, X(J.a)); }
    const f = HOP.f, b = HOP.b;
    // foreleg
    B.ball(X([.43, 1.0, .56]), [.18, .22, .22], 'chest', { m: M.DARK, a: 14, b: 9 }); B.tube([{ p: X([.50, 1.0, .53]), r: .19 }, { p: X([.55, .98, .48]), r: .20 }, { p: X([.58, .965, .44]), r: .15 }], 'fh' + k, { seg: 12 });
    limb(mix3(f.h, f.k, .15), f.k, .15, .125, .115, 'fh' + k); hinge(f.k, .115, 'fk' + k);
    limb(f.k, mix3(f.k, f.a, .97), .115, .080, .095, 'fk' + k, { up: [0, .4, -1], bow: [.02, .01, -.03] }); for (const t of [.38, .56]) { const p = mix3(f.k, f.a, t); B.spike(X([p[0], p[1] - .02, p[2] - .05]), X([p[0], p[1] - .11, p[2] - .15]), .032, 'fk' + k); }
    paw(f.a, 'fa' + k, .29, [[-.55 * s, .95], [0, 1.12], [.62 * s, .95]].map(([g, l]) => [g * s, l]));
    // the great haunch: a tall lens leaning back, edged with overlapping bone plates
    const c = [.76, 1.58, -.92], ax = [.09, .87, -.49], ay = [0, .49, .87], N = V(1, -.10, .02).normalize(), LA = 1.20, LB = .60;
    const disc = (g, r, o) => X([0, 1, 2].map(i => c[i] + (ax[i] * C(g) * LA + ay[i] * S(g) * LB * (1 - .10 * C(g))) * r + [N.x, N.y, N.z][i] * o)), dome = r => .03 + .15 * Math.sqrt(Math.max(0, 1 - r * r));
    for (const e of [1, -1]) B.surf((u, v) => disc(v * 2 * PI, u * .99, e * dome(u) * (e < 0 ? .7 : 1)), 14, 44, 'bh' + k, (u, v) => [HAUNCH, u * C(v * 2 * PI), u * S(v * 2 * PI), 0]);
    const NP = 17; for (let i = 0; i < NP; i++) { const g0 = PI + .25 - i / NP * 2 * PI, sp = 2 * PI / NP * (1.0), fr = ss(-.35, .8, S(g0 - .35)), wd = lerp(.11, .30, fr), q0 = .9 + .2 * ((i * 7 % 5) / 5);
      B.surf((u, v) => { const w = v * 2 - 1, A = Math.abs(w), t = u * (1.16 + .22 * (1 - A) * q0), r = 1.045 + .055 * t * q0 - wd * A ** 1.5, y = Math.sign(w) * ss(0, .42, A) * (dome(Math.min(1, r)) * (w < 0 ? .75 : 1) + .018 + .032 * t) * (1 - .25 * ss(.85, 1, A)); return disc(g0 - t * sp, r, y); }, 5, 14, 'bh' + k, () => [M.BONE, 0, 0, 0]); }
    // thigh comes out from behind the haunch, then the long shin
    limb([.44, .62, -.40], b.k, .19, .165, .125, 'bh' + k, { bow: [0, -.06, -.02] }); hinge(b.k, .135, 'bk' + k);
    limb(b.k, mix3(b.k, b.a, .97), .135, .090, .115, 'bk' + k, { up: [0, .35, -1], bow: [.01, 0, -.05] }); for (const t of [.34, .52, .70]) { const p = mix3(b.k, b.a, t); B.spike(X([p[0], p[1], p[2] - .08]), X([p[0], p[1] - .10, p[2] - .21]), .036, 'bk' + k); }
    paw(b.a, 'ba' + k, .36, [[-.45, 1], [.12, 1.12], [.72, .95], [2.75, .66]]);
  }
  return B;
}

const vA = V(), vB = V(), vC = V(), vD = V(), vE = V(), q1 = new T.Quaternion(), q2 = new T.Quaternion();
const FEET = [['f', 'L', 1], ['f', 'R', -1], ['b', 'L', 1], ['b', 'R', -1]], hash = i => { const x = S(i * 127.1 + 3.7) * 43758.5; return (x - Math.floor(x)) * 2 - 1; };
// Walk numbers belong together: a planted foot covers STRIDE while the body moves at SPEED, so nothing slides.
const SPEED = 1.3, SWING = .36, STRIDE = .86, STEP = STRIDE / SPEED / (1 - SWING), HOPS = 1.9, UPAT = .31, DOWN = .72, LEAP = 8.2;
// knees always bend towards where they sit in the rest pose
const POLE = Object.fromEntries(Object.entries(HOP).map(([q, J]) => { const h = V(...J.h), d = V(...J.a).sub(h).normalize(), k = V(...J.k).sub(h); return [q, k.addScaledVector(d, -k.dot(d)).normalize()]; }));
// glance: hold a direction, then flick to the next one, like an insect
const glance = (t, every, seed) => { const i = Math.floor(t / every), f = t / every - i; return lerp(hash(i - 1 + seed), hash(i + seed), ss(0, .22 / every * 1.6, f)); };

export class Hopper extends Beast {
  static first = 'idle'; static title = 'Hopper'; static hp = 90; static body = 1; static tall = 2.6; static speed = 5; static sight = 0; static drops = { meat: 3 }; static voice = [210, .35, 'triangle'];
  constructor() { super(hopper); this.next = 1 + Math.random() * 3; this.goal = 0; this.up = V(0, 1, 0); this.home = [0, 0]; this.ph = 0; this.sp = 0; this.a = -1; this.puffs = []; this.feet = FEET.map(([q, k, s]) => ({ q, k, s, A: HOP[q].a, w: V(1e6), from: V(), u: 1, y: 0, was: 1, h: V() })); }
  static list = ['idle', 'walk', 'hop', 'attack'];
  clips = {
    idle(t, n, T) {
      const br = S(T * 1.9), sh = S(T * .42) + .4 * S(T * .97 + 1); n('y', -.035 + br * .022); n('br', br); n('x', sh * .055); n('rz', -sh * .035); n('ry', S(T * .31) * .03); n('rx', S(T * .5) * .015);
      n('hy', glance(T, 2.3, 0) * .50); n('hx', glance(T, 2.3, 40) * .14 + br * .015); n('hz', glance(T, 3.1, 80) * .16); n('jaw', .05 + .04 * br + .22 * Math.max(0, S(T * 14)) * ss(.93, 1, S(T * .7))); n('ant', 1);
    },
    walk(t, n, T) { const w = this.ph * 2 * PI; n('y', S(w * 2 + .6) * .03 - .03); n('x', S(w + .5) * .035); n('rz', -S(w + .5) * .055); n('ry', C(w) * .05); n('rx', S(w * 2 + 1.6) * .018); n('hy', -C(w) * .05 + glance(T, 2.9, 7) * .20); n('hx', S(w * 2 + 2.2) * .045 + .03); n('jaw', .05); n('ant', .7); n('bob', S(w * 2)); },
    hop(t, n, T) {
      const p = (t % HOPS) / HOPS, a = (p - UPAT) / (DOWN - UPAT), air = a > 0 && a < 1; this.a = air ? a : -1; this.p = p;
      const cr = ss(.02, .20, p) * (1 - ss(UPAT - .045, UPAT, p)), push = ss(UPAT - .045, UPAT, p) * (1 - ss(0, .30, a)), q = (p - DOWN) * HOPS / .10, hit = q > 0 ? q * Math.exp(1 - q) : 0, reb = q > 0 ? ss(2.6, 4, q) * (1 - ss(4, 6.6, q)) : 0;
      n('y', (air ? 8.4 * a * (1 - a) : 0) - cr * (.34 + .012 * S(t * 46)) - hit * .33 + reb * .05); n('z', air ? 0 : -cr * .16 + hit * .10); n('rx', cr * .06 - push * .36 + (air ? lerp(-.12, .30, ss(.15, .95, a)) : 0) + hit * .07 + (q > 0 ? .30 * Math.exp(-q * 2.6) : 0) - reb * .04);
      n('hx', cr * -.12 + push * .16 - (air ? .22 * ss(.4, .9, a) : 0) + hit * .10 - (q > 0 ? .22 * Math.exp(-q * 2.2) : 0)); n('jaw', .05 + hit * .22 + push * .18); n('ant', .35); n('sweep', (air ? S(Math.min(1, a * 1.3) * PI) * 1.1 : 0) - hit * .8 - cr * .25);
      if (this.lastP !== undefined && this.lastP < UPAT && p >= UPAT) this.kick = true; if (this.lastP < DOWN && p >= DOWN) this.landed = true; this.lastP = p;
    },
    attack(t, n, T) {
      const p = (t % 1.7) / 1.7, r = ss(.02, .30, p) * (1 - ss(.38, .45, p)), l = ss(.38, .455, p) * (1 - ss(.60, .92, p)), sn = ss(.38, .44, p) * (1 - ss(.48, .62, p));
      n('y', r * .30 - l * .16); n('z', -r * .34 + l * .62); n('rx', -r * .60 + l * .13); n('hx', -r * .10 + r * r * .36 - sn * .12 + l * .06); n('hz', r * S(T * 9) * .03); n('fr', r); n('fz', ss(.30, .40, p) * (1 - ss(.90, .99, p))); n('hold', p > .02 && p < .66 ? 1 : 0);
      n('jaw', ss(.10, .34, p) * (1 - ss(.445, .475, p)) * (.85 + .05 * S(T * 40)) + ss(.52, .58, p) * (1 - ss(.60, .64, p)) * .32); n('ant', .2); n('sweep', r * .8 + l * 1.1);
    },
  };
  // two-bone reach: puts the ankle at a point given in the creature's own space
  leg(q, k, s, tx, ty, tz, fp, fy) {
    const h = this.b[q + 'h' + k], kn = this.b[q + 'k' + k], an = this.b[q + 'a' + k], par = h.parent; h.getWorldPosition(vA); this.g.worldToLocal(vA); par.getWorldQuaternion(Q); this.g.getWorldQuaternion(Q2).invert(); Q.premultiply(Q2);
    const l1 = kn.position.length(), l2 = an.position.length(), T0 = vB.set(tx, ty, tz).sub(vA), d = cl(T0.length(), Math.abs(l1 - l2) + .22, l1 + l2 - .012); T0.normalize(); const a = (l1 * l1 - l2 * l2 + d * d) / (2 * d), hh = Math.sqrt(Math.max(0, l1 * l1 - a * a));
    vC.copy(POLE[q]); vC.x *= s; vC.addScaledVector(T0, -vC.dot(T0)).normalize(); const K = vD.copy(T0).multiplyScalar(a).addScaledVector(vC, hh); T0.multiplyScalar(d).sub(K).normalize(); K.normalize();
    q1.setFromUnitVectors(vC.copy(kn.position).normalize(), K); q2.setFromUnitVectors(vC.copy(an.position).normalize(), T0);
    h.quaternion.copy(Q).invert().multiply(q1); kn.quaternion.copy(q1).invert().multiply(q2); an.quaternion.copy(q2).invert().multiply(QI.setFromEuler(E.set(fp, fy, 0, 'YXZ'))); E.order = 'XYZ';
  }
  // where a foot rests (world), moved forward by z
  spot(f, z, out) { out.set(f.A[0] * f.s, 0, f.A[2] + z); return this.g.localToWorld(out); }
  apply(T, dt = .016) {
    const c = q => this.cur[q] || 0, b = this.b, sw = c('sweep'), an = c('ant');
    b.root.position.set(c('x'), 1.05 + c('y'), c('z')); this.rot('root', c('rx'), c('ry'), c('rz')); this.rot('chest', c('rx') * .15 - c('br') * .012, c('ry') * -.8, c('rz') * -.4); this.rot('neck', c('hx') * .5 - c('rx') * .4, c('hy') * .5); this.rot('head', c('hx') * .6 - c('rx') * .35, c('hy') * .6, c('hz') - c('hy') * .15); this.rot('jaw', c('jaw')); this.rot('tail', S(T * 1.9 + 1) * .03 - sw * .12 + c('bob') * .03, S(T * .8) * .04 * an); const br = 1 + c('br') * .022; b.tail.scale.set(br, br, 1);
    for (const [k, s] of [['L', 1], ['R', -1]]) { const tw = glance(T + s, 1.3, s * 9) * .20 * an, fl = S(T * 23 + s) * .09 * ss(.80, 1, S(T * 1.1 + s * 1.9)) * an; for (let i = 0; i < 4; i++) this.rot('a' + i + k, S(T * 1.9 - i * .7 + s) * .07 * an - sw * .24 + (i ? fl * i * .5 : tw), (i ? 0 : tw * s), s * S(T * 1.3 - i * .6 + s * 2) * .07 * an + s * sw * .05); }
    this.g.updateMatrixWorld(true);
    this.stepFeet(T, dt, c);
  }
  // Feet live in the world. Each one is planted on the sand until it is its turn to swing.
  stepFeet(T, dt, c) {
    const a = this.a, y = c('y'), walk = this.clip === 'walk', drop = !(a > 0) && y > .22; let busy = this.feet.some(f => f.u < 1);
    this.feet.forEach((f, i) => {
      const hind = f.q === 'b'; let lift = 0, fp = 0, air = 0, ax = 0, ay = 0;
      this.spot(f, 0, vE); if (Math.hypot(f.w.x - vE.x, f.w.z - vE.z) > 2.4 && !(a > 0)) { f.w.copy(vE); f.u = 1; f.y = this.head; }
      if (a > 0 || drop) { // airborne: the hind feet push until the legs are straight, trail, tuck, then reach for the ground
        const ex = 1 - ss(.30, .56, a), tk = ss(.34, .58, a) * (1 - ss(.70, .94, a)), rc = ss(.62, .86, a) * (1 - ss(.92, 1, a)); air = drop ? 1 : hind ? ss(.15, .30, a) : ss(0, .10, a);
        if (drop) ay = y; else if (hind) { ax = -1.50 * ex + .22 * tk + .12 * rc; ay = y - .72 * ex + .46 * tk - .05 * rc; fp = 1.15 * ex + .55 * tk - .15 * rc; } else { ax = -.10 * tk + .26 * rc; ay = y + .42 * ss(0, .14, a) * (1 - ss(.60, .86, a)) - .06 * rc; fp = .75 * ss(0, .14, a) * (1 - ss(.62, .86, a)) - .15 * rc; }
        if (air >= 1) { f.w.copy(vE); f.y = this.head; } f.u = 1; f.was = 1;
      } else if (!hind && c('fr') > .02) { const r = c('fr'); this.spot(f, r * .10 + c('fz') * .50, f.w); f.y = this.head; f.u = 1; lift = r * (.78 + .08 * S(T * 7 + f.s * 1.6)); fp = r * .55; f.slam = true;
      } else {
        if (f.slam) { f.slam = false; this.puffs.push(f.w.x, f.w.z, 8); }
        let to = 0, start = false;
        if (walk) { const ph = (this.ph + (hind ? .56 : 0) + (f.s > 0 ? 0 : .5)) % 1, sw = ph < SWING; if (sw && f.was >= 1) start = true; f.was = sw ? ph / SWING : 1; if (sw) { f.u = f.was; } else if (f.u < 1) f.u = 1; to = STRIDE * .5 * Math.min(1, this.sp / SPEED); this.spot(f, to, vE); }
        else { // standing: step back under the body when left behind, and shuffle a little now and then
          const sh = Math.floor(T / 5 + i * .27); vE.set(f.A[0] * f.s + hash(sh + i * 9) * .05, 0, f.A[2] + hash(sh + i * 17) * .10); this.g.localToWorld(vE);
          if (f.u < 1) f.u = Math.min(1, f.u + dt / .26); else if (!busy && !c('hold') && Math.hypot(f.w.x - vE.x, f.w.z - vE.z) > .115) { start = true; f.u = .001; busy = true; }
        }
        if (start) { f.from.copy(f.w); f.y0 = f.y; }
        if (f.u < 1) { const e = ss(0, 1, f.u), len = Math.hypot(vE.x - f.from.x, vE.z - f.from.z); f.w.lerpVectors(f.from, vE, e); f.y = lerp(f.y0, this.head, e); lift = S(PI * f.u ** .85) * Math.min(.24, .07 + len * .24); fp = S(PI * f.u) * .55 - ss(.6, .95, f.u) * (1 - ss(.95, 1, f.u)) * .25; f.dn = walk; }
        else if (f.dn) { f.dn = false; f.w.x = vE.x; f.w.z = vE.z; this.puffs.push(f.w.x, f.w.z, 2); }
      }
      // sit the foot on the real sand under it, tipped to the local slope
      const gx = S(f.y), gz = C(f.y), g0 = height(f.w.x, f.w.z), g1 = height(f.w.x + gx * .3, f.w.z + gz * .3); vA.set(f.w.x, g0, f.w.z); this.g.worldToLocal(vA); vB.set(f.w.x + gx * .3, g1, f.w.z + gz * .3); this.g.worldToLocal(vB); const tip = Math.atan2(vA.y - vB.y, .3);
      let tx = vA.x, ty = vA.y + f.A[1] + lift, tz = vA.z; if (air) { tx = lerp(tx, f.A[0] * f.s, air); ty = lerp(ty, f.A[1] + ay, air); tz = lerp(tz, f.A[2] + ax, air); }
      this.leg(f.q, f.k, f.s, tx, ty, tz, fp + cl(tip, -.6, .6) * (1 - air), (f.y - this.head) * (1 - air));
    });
  }
  shape() { this.put('root', 0, -.05, -.1, .62); this.put('chest', 0, .05, .25, .5); this.put('head', 0, 0, .45, .36, true); this.put('bhL', .3, .75, -.4, .62); this.put('bhR', -.3, .75, -.4, .62); }
  // hurt it and it comes after you in leaps, rears up and slams down
  act(dt, G, p, d, a) {
    this.haste = 1.55; this.next = 9; const free = this.clip !== 'hop' || this.p > .95 || this.p < .05;
    if (this.clip === 'attack') { this.face(a, dt, 2.2); const q = (this.t % 1.7) / 1.7; if (q < .4) this.hurtIt = false; else if (q < .56 && !this.hurtIt) this.hurtIt = this.strike(G, 3.0, 17, 8, .8); if (d > 5 && q > .8) this.play('hop'); return; }
    if (d < 3.6 && free) { this.play('attack'); this.hurtIt = true; this.cry(G, 1.3); } else if (this.clip !== 'hop' && free) this.play('hop'); this.goal = a; if (!(this.a > 0)) this.face(a, dt, 3); this.go_on(dt, G);
  }
  steer(dt) {
    this.next -= dt; if (this.next < 0 && (this.clip !== 'hop' || this.p > .97 || this.p < .03)) { const r = Math.random(); this.play(this.clip !== 'idle' && r < .45 ? 'idle' : r < .75 ? 'walk' : 'hop'); this.next = this.clip === 'idle' ? 2 + Math.random() * 3 : 3.4 + Math.random() * 4; const dx = this.home[0] - this.pos.x, dz = this.home[1] - this.pos.z; this.goal = Math.hypot(dx, dz) > 16 ? Math.atan2(dx, dz) : this.head + (Math.random() - .5) * 2.6; }
    const v = this.a > 0 && this.clip === 'hop' ? LEAP * this.haste : this.sp; if (v > .2) this.face(this.goal, dt, this.a > 0 ? 1.6 : .7 * v / SPEED); this.pos.x += S(this.head) * v * dt; this.pos.z += C(this.head) * v * dt;
  }
  place(dt, staged, fx) {
    if (this.clip !== 'hop') { this.a = -1; this.lastP = undefined; }
    const w = this.clip === 'walk'; this.sp += cl((w ? SPEED : 0) - this.sp, -4.5 * dt, 2.6 * dt); if (this.sp < .001) this.sp = 0; if (w) this.ph += dt / STEP * Math.max(.35, this.sp / SPEED);
    if (staged && this.sp) for (const f of this.feet) for (const p of [f.w, f.from]) { p.x -= S(this.head) * this.sp * dt; p.z -= C(this.head) * this.sp * dt; }   // on the stage the sand runs backwards instead
    this.pos.y = height(this.pos.x, this.pos.z); normalAt(this.pos.x, this.pos.z, 1.3, vA); this.up.lerp(vA, 1 - Math.exp(-dt * 7)).normalize(); this.g.quaternion.setFromUnitVectors(vB.set(0, 1, 0), this.up).multiply(QI.setFromAxisAngle(vB, this.head));
    if (this.kick) { this.kick = false; fx(this.pos.x - S(this.head) * 1.1, this.pos.y, this.pos.z - C(this.head) * 1.1, 18, .8, 2.4); } if (this.landed) { this.landed = false; fx(this.pos.x, this.pos.y, this.pos.z, 30, 1.2, 2.6); }
    for (let i = 0; i < this.puffs.length; i += 3) fx(this.puffs[i], height(this.puffs[i], this.puffs[i + 1]), this.puffs[i + 1], this.puffs[i + 2], .16, .9); this.puffs.length = 0;
  }
}
