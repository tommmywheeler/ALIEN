import { T, height, V, lerp, S, C, PI, cl, ss, mix3, M, Build, chain, Beast, skin } from './kit.js';
import * as World from './world.js';

/* ---------- 01: the flyer ----------
   A pterosaur-like glider. Each wing finger has its own bones, so the wing closes like an umbrella:
   sh shoulder > el elbow > wr wrist > f1 f2 f3 the long leading finger, g1..g4 + h1..h4 the four fingers inside it.
   ib carries the trailing edge between elbow and hip. */

const K = { HEAD: 20, HIDE: 21, WING: 22, TAIL: 23, ARMSKIN: 24 };
const SKIN = /* glsl */`
  if(k==20.){ // head shell: u beak tip to crest tip, v ridge to rim
    float w=n2(vec2(u*9.,v*4.))*.9, st=sin(v*9.5-u*6.+w*3.2+1.1), m=smoothstep(.30,.38,st+(nf-.5)*.5)*smoothstep(.10,.24,u)*(1.-smoothstep(.93,.96,u));
    c=mix(navy,red,m); veins=line(st+(nf-.5)*.5-.34)*.8*smoothstep(.1,.2,u);
    float saw=abs(fract(u*6.5+.2)-.5), q=max(v-.80+.16*saw*smoothstep(.2,.5,u)+.05*(nf-.5),max(.085-u-.04*(1.-v),u-.955)); q=max(q,(.075-v)*step(u,.62)*.8);
    float b=smoothstep(-.004,.012,q); c=mix(c,bone,b); veins*=1.-b; id+=b*.05; }
  else if(k==21.){ // hide: navy with ember flecks; x=1 adds throat and belly folds
    float w=n3(r*vec3(4.6,4.6,2.6)+nz*1.5)-.16*v, m=smoothstep(.60,.615,w); c=mix(navy,red,m); id+=m*.04; veins=line(w-.607);
    veins=max(veins,x*ln(u*30.+S1(v)*.8,.10)*smoothstep(.34,.46,v+.15*(nz-.5))*.8); c=mix(c,navy*.8,x*smoothstep(.55,.9,v)); }
  else if(k==22.){ // membrane: u counts fingers, v runs wrist to trailing edge
    thin=1.; c=mem; float wob=n3(r*vec3(1.7,1.,1.7)+3.)*.85+n3(r*4.1)*.28;
    float st=sin(v*10.5+wob*7.+u*.5), b=smoothstep(.36,.40,st)*smoothstep(.16,.24,v)*(1.-smoothstep(.80,.88,v+.1*(nz-.5)));
    c=mix(c,vec3(.735,.30,.355),b); c=mix(c,vec3(.985,.545,.45),smoothstep(.70,.95,v)*.55);
    float dk=1.-smoothstep(0.,.03,v-.13-.13*nz-.05*nf+.05*abs(u-2.)*step(u,4.)); c=mix(c,vec3(.36,.20,.36),dk*.85);
    float f=smoothstep(.10,.35,v);
    veins=max(line(st-.38)*.75*smoothstep(.16,.24,v)*(1.-smoothstep(.80,.88,v)),ln(u*3.+.0+.05*sin(v*9.),.035)*f*.8);
    veins=max(veins,pen(u*21.+nz*1.2,.13,9.)*.32*smoothstep(.46,.56,n3(r*vec3(5.,5.,5.)))*f); }
  else if(k==23.){ // tail: bone with dark saddles
    float q=fract(u*x), j=n2(vec2(floor(u*x)*3.7,v*3.)), b=smoothstep(.40,.44,q+(j-.5)*.35-.22*v); c=mix(vec3(.93,.70,.52),mix(navy,red*.95,step(.62,h1(vec2(floor(u*x),3.)))),b); c=mix(c,navy,smoothstep(.62,.72,v)*.55); }
  else if(k==24.){ // skin in front of the arm: navy with a red flame along it
    float w=v+(n2(vec2(u*9.,v*2.))-.5)*.7, m=smoothstep(.30,.34,w)*(1.-smoothstep(.72,.76,w)); c=mix(navy,red,m); veins=line(w-.32); }
`.replace('S1(v)', '(v*v)');

// piecewise-linear profile: P(table)(x), table = [[x, y], ..]
const P = tb => x => { let i = 0; while (i < tb.length - 2 && x > tb[i + 1][0]) i++; const [a, p] = tb[i], [b, q] = tb[i + 1]; return lerp(p, q, ss(0, 1, (x - a) / (b - a)) * .5 + cl((x - a) / (b - a)) * .5); };
const scale = (W, k) => W.map(([n, w]) => [n, w * k]);

function flyer() {
  const B = new Build(); B.skin = skin(SKIN);
  // a sheet whose weights come from its own (u, v), not from where the point sits
  const sheet = (nu, nv, fn, wf, attr, id) => B.surf(fn, nu, nv, (p, i) => wf(Math.floor(i / (nv + 1)) / nu, (i % (nv + 1)) / nv), attr, id);
  const rod = (ctrl, wf, o) => { const n = o.n ?? ctrl.length * 4, g = o.seg ?? 10; B.tube(ctrl, (p, i) => wf(i >= (n + 1) * g ? i - (n + 1) * g : Math.floor(i / g) / n), { ...o, n, seg: g }); };

  B.bone('root', null, [0, 0, 0]); B.bone('n1', 'root', [0, .12, .50]); B.bone('n2', 'n1', [0, .36, .82]); B.bone('head', 'n2', [0, .66, 1.06]); B.bone('hip', 'root', [0, -.06, -.45]);

  /* body: deep chest, slim waist, S-curved neck */
  const body = chain(['hip', 'root', 'n1', 'n2', 'head'], [-.95, -.25, .55, .86, 1.12], p => p[2] + Math.max(0, p[1] - .3) * .25, .7);
  const ctrl = [{ p: [0, -.11, -1.02], r: [.075, .06] }, { p: [0, -.09, -.72], r: [.135, .125] }, { p: [0, -.05, -.36], r: [.155, .165] }, { p: [0, .0, .02], r: [.245, .25] }, { p: [0, .06, .32], r: [.265, .27] }, { p: [0, .20, .60], r: [.175, .20] }, { p: [0, .40, .82], r: [.125, .145] }, { p: [0, .60, .98], r: [.115, .125] }, { p: [0, .72, 1.12], r: [.10, .09] }];
  B.tube(ctrl, body, { m: K.HIDE, seg: 18, n: 56, x: 1 });
  const cv = new T.CatmullRomCurve3(ctrl.map(c => V(...c.p)), false, 'centripetal');
  const on = (u, a, off) => { const q = cv.getPoint(u), t = cv.getTangent(u), sd = V(0, 1, 0).cross(t).normalize(), up = t.clone().cross(sd), f = u * (ctrl.length - 1), k = Math.min(ctrl.length - 2, Math.floor(f)), e = ss(0, 1, f - k), rx = lerp(ctrl[k].r[0], ctrl[k + 1].r[0], e) + off, ry = lerp(ctrl[k].r[1], ctrl[k + 1].r[1], e) + off; return q.addScaledVector(sd, S(a) * rx).addScaledVector(up, C(a) * ry).toArray(); };
  // bone plate lying on the body: from u0 (rear point) to u1, centred on angle a, half-width w; its edges sink into the hide
  const plate = (u0, u1, a, w, o = {}) => { const { th = .045, rear = 1, front = .55, lift = 0, slant = 0 } = o; B.surf((p, q) => { const s = q * 2 - 1, hw = w * Math.pow(S(PI * lerp(.02, lerp(1, .5, front), p) + 1e-4), .7 * rear), dome = Math.pow(Math.max(0, 1 - s * s), .35) * Math.min(1, p * 9 + .2) * Math.min(1, (1 - p) * 9); return on(lerp(u0, u1, p) + slant * s * s, a + s * hw, -.02 + (th + .02) * dome + lift * (1 - p) ** 3 * (1 - s * s)); }, 14, 10, body, (p, q) => [M.BONE, p, .3, 0]); };
  for (let i = 0; i < 6; i++) { const u = .985 - i * .066; plate(u - .085, u + .01, 0, 1.25 - i * .05, { th: .03, lift: .075, front: .75, slant: .022 }); }      // vertebrae down the nape
  for (const s of [-1, 1]) {
    plate(.40, .625, s * 1.02, .52, { th: .05, lift: .05, front: .7, slant: .03 });     // shoulder blade
    plate(.23, .43, s * 1.28, .50, { th: .035, front: .8, slant: .02 });                 // ribs
    plate(.10, .27, s * .85, .55, { th: .03, front: .7 });                              // hip
    plate(.34, .60, s * 2.55, .34, { th: .03, front: .7 });                             // breast
    B.spike(on(.52, s * .55, -.02), [s * .22, .50, .06], .075, 'root', { flat: .6, bend: [0, .03, .04] });
  }
  for (let i = 0; i < 6; i++) { const u = .50 - i * .068; plate(u - .06, u + .03, 0, .42, { th: .03, lift: .05 }); }

  /* head: one long wedge from beak tip to crest tip. q = 0 at the tip, 1 at the crest */
  {
    const pit = .22, c = C(pit), s = S(pit), G = (x, y, z) => [x, .70 + y * c - z * s, 1.10 + y * s + z * c], Z = q => lerp(1.42, -1.06, q);
    const hi = P([[0, .012], [.12, .085], [.28, .20], [.45, .295], [.58, .315], [.70, .255], [.82, .15], [.92, .065], [1, .004]]), wd = P([[0, .008], [.12, .05], [.28, .115], [.45, .195], [.57, .245], [.68, .225], [.79, .135], [.90, .055], [1, .003]]), low = P([[0, 0], [.3, -.005], [.6, -.045], [.76, -.05], [.84, .01], [1, 0]]);
    B.surf((q, v) => { const a = v * 2 - 1, A = Math.abs(a), w = wd(q); return G(w * S(a * PI / 2) * (1 + .07 * ss(.75, 1, A)), low(q) * A * A + hi(q) * Math.pow(C(a * PI / 2) + 1e-6, .9) + hi(q) * .10 * Math.max(0, 1 - A * 6), Z(q)); }, 44, 26, 'head', (q, v) => [K.HEAD, q, Math.abs(v * 2 - 1), 1]);
    B.surf((q, v) => { const a = v * 2 - 1; return G(wd(q) * a * .985, low(q) * a * a + .06 * (1 - a * a) * S(q * PI) + .002, Z(q)); }, 30, 6, 'head', (q, v) => [q < .6 ? M.DARK : K.HIDE, .2, .9, 0]);
    // gum behind the teeth, then the ember teeth themselves
    B.tube([.03, .2, .4, .56, .66].map((q, i) => ({ p: G(0, low(q) - .012, Z(q)), r: [wd(q) * .86, [.012, .035, .055, .06, .02][i]] })), 'head', { m: M.DARK, seg: 12 });
    for (const e of [-1, 1]) for (let i = 0; i < 11; i++) { const q = .53 - .042 * i, r = lerp(.030, .011, i / 10); B.ball(G(e * wd(q) * .85, low(q) - .036 + .012 * i / 10, Z(q)), [r * .75, r, r * 1.25], 'head', { m: M.GLOW, a: 7, b: 5, id: 3 }); }
    B.bone('jaw', 'head', G(0, -.07, Z(.55)));
    B.tube([.035, .18, .34, .48, .585].map((q, i) => ({ p: G(0, low(q) - [.018, .055, .098, .125, .09][i], Z(q)), r: [wd(q) * [.6, .80, .84, .84, .60][i], [.008, .022, .040, .055, .055][i]] })), 'jaw', { m: K.HIDE, seg: 14, n: 18, x: 0 });
    B.tube([.035, .16, .30].map((q, i) => ({ p: G(0, low(q) - [.018, .058, .115][i], Z(q)), r: [wd(q) * [.65, .7, .3][i], [.010, .024, .018][i]] })), 'jaw', { m: M.BONE, seg: 8, n: 8 });
    for (const e of [-1, 1]) { B.tube([{ p: G(e * .19, -.10, Z(.63)), r: [.03, .035] }, { p: G(e * .185, -.105, Z(.55)), r: [.035, .055] }, { p: G(e * .15, -.10, Z(.44)), r: [.022, .018] }], 'jaw', { seg: 8, n: 8 }); // jaw hinge
      for (let i = 0; i < 5; i++) { const q = .20 + i * .075; B.spike(G(e * wd(q) * .62, low(q) - .055 - i * .012, Z(q)), G(e * wd(q) * .72, low(q) + .005 - i * .004, Z(q) + .02), .013, 'jaw', { n: 3 }); }
      B.spike(G(e * .17, -.03, Z(.74)), G(e * .19, -.10, Z(.86)), .05, 'head', { flat: .5 }); }
    for (let i = 0; i < 3; i++) { const q = .24 + i * .11, y = hi(q) * 1.08; B.spike(G(0, y - .02, Z(q)), G(0, y + .055 + .01 * i, Z(q + .075)), .035, 'head', { flat: .45 }); }
  }

  for (const s of [-1, 1]) {
    const k = s < 0 ? 'R' : 'L', X = p => [p[0] * s, p[1], p[2]];
    const J = { sh: [.22, .13, .22], el: [.98, .19, -.12], wr: [1.86, .27, .42], f1: [2.98, .30, .58], f2: [4.08, .27, .22], f3: [5.0, .20, -.58], tip: [5.68, .10, -2.0] };
    const tips = [J.tip, [3.98, .12, -1.50], [3.14, .08, -1.86], [2.36, .04, -2.48], [1.52, .0, -1.84]], hem = [.72, -.04, -1.42];
    const bone = (n, par, at) => B.bone(n + k, par === 'root' || par === 'hip' ? par : par + k, X(at));
    bone('sh', 'root', J.sh); bone('el', 'sh', J.el); bone('wr', 'el', J.wr); bone('f1', 'wr', J.f1); bone('f2', 'f1', J.f2); bone('f3', 'f2', J.f3); bone('ib', 'root', J.sh);
    const lead = new T.CatmullRomCurve3([J.wr, J.f1, J.f2, J.f3, J.tip].map(p => V(...p)));
    const rays = [r => lead.getPoint(cl(r)).toArray()], wts = [chain(['wr', 'f1', 'f2', 'f3'].map(n => n + k), [0, .25, .5, .75], r => r, .5)];
    for (let i = 1; i < 5; i++) { const e = tips[i], f = r => { const p = mix3(J.wr, e, r), b = S(cl(r) * PI) * (.34 - i * .09); return [p[0] + b * .35, p[1] + S(cl(r) * PI) * .08, p[2] + b * .6]; }; rays.push(f); bone('g' + i, 'wr', J.wr); bone('h' + i, 'g' + i, f(.5)); wts.push(chain(['g' + i + k, 'h' + i + k], [0, .5], r => r, .5)); }
    const inner = r => { const p = mix3(J.el, hem, r); return [p[0] + S(r * PI) * .06, p[1], p[2]]; }, innerW = r => { const a = ss(0, .6, r); return [['sh' + k, 1 - a], ['ib' + k, a]]; };
    const flank = r => mix3([.12, .06, .16], [.05, -.10, -.92], r), flankW = r => body(X(flank(r))).slice(0, 2);
    // membrane: panels between neighbouring rays, with a deep hooked scallop between their ends
    const panel = (a, wa, b, wb, u, sc, puff, n = 12) => sheet(20, n, (r, t) => { const c = 4 * t * (1 - t), q = r * (1 - sc * Math.pow(c, .8)), p = mix3(a(q), b(q), t); p[1] += S(r * PI) * puff * S(t * PI); return X(p); }, (r, t) => { const q = r * (1 - sc * Math.pow(4 * t * (1 - t), .8)); return [...scale(wa(q), 1 - t), ...scale(wb(q), t)]; }, (r, t) => [K.WING, u + t, r, 0], 40 + (s + 1) * .1);
    [.27, .15, .19, .20].forEach((sc, i) => panel(rays[i], wts[i], rays[i + 1], wts[i + 1], i, sc, .06, i ? 12 : 16));
    panel(rays[4], wts[4], inner, innerW, 4, .13, .05); panel(inner, innerW, flank, flankW, 5, .10, .04);
    for (let i = 1; i < 5; i++) rod([0, .2, .4, .6, .8, 1.03].map((r, j) => ({ p: X(rays[i](r)), r: [.019, .013, .010, .008, .006, .003][j] })), r => wts[i](r * 1.03), { m: M.DARK, seg: 5, n: 18, id: 40 + (s + 1) * .1 });
    // skin stretched from neck to wrist in front of the arm
    const arm = r => r < .45 ? mix3(J.sh, J.el, r / .45) : mix3(J.el, J.wr, (r - .45) / .55), front = r => { const p = mix3([.10, .20, .52], [1.86, .28, .48], r); p[2] -= S(r * PI) * .20; return p; };
    sheet(16, 4, (r, t) => X(mix3(arm(r), front(r), t)), (r, t) => { const e = ss(.35, .55, r); return [['sh' + k, (1 - t) * (1 - e)], ['el' + k, (1 - t) * e + t * r], ['root', t * (1 - r)]]; }, (r, t) => [K.ARMSKIN, r, t, 0], 47);
    // arm: bone over a dark muscle
    const W = (...n) => r => n.length < 2 ? [[n[0] + k, 1]] : chain(n.map(q => q + k), [0, .9], q => q, .3)(r);
    B.ball(X([.20, .11, .20]), [.15, .15, .19], 'sh' + k, { m: K.HIDE, a: 12, b: 9 });
    rod([{ p: X(J.sh), r: .12 }, { p: X([.55, .10, .02]), r: [.085, .10] }, { p: X([.92, .15, -.10]), r: .055 }], W('sh'), { m: K.HIDE, seg: 9, n: 9 });
    rod([{ p: X([.26, .19, .20]), r: [.07, .06] }, { p: X([.42, .20, .12]), r: .075 }, { p: X([.72, .20, -.01]), r: .058 }, { p: X([.93, .20, -.10]), r: .078 }], W('sh'), { seg: 9, n: 12 });
    B.ball(X(J.el), [.092, .085, .092], 'el' + k); B.spike(X([.98, .20, -.16]), X([.94, .24, -.36]), .05, 'el' + k);
    rod([{ p: X(J.el), r: .080 }, { p: X(mix3(J.el, J.wr, .25)), r: .064 }, { p: X(mix3(J.el, J.wr, .65)), r: .052 }, { p: X(J.wr), r: .078 }], W('el'), { seg: 9, n: 12 });
    B.ball(X(J.wr), [.098, .088, .098], 'wr' + k);
    const thick = P([[0, .078], [.06, .068], [.24, .056], [.26, .056], [.5, .040], [.75, .025], [1, .004]]);
    rod(Array.from({ length: 13 }, (_, i) => ({ p: X(rays[0](i / 12)), r: thick(i / 12) })), wts[0], { seg: 8, n: 48 });
    for (const [r, n] of [[.25, 'f1'], [.5, 'f2'], [.75, 'f3']]) B.ball(X(rays[0](r)), thick(r) * 1.28, n + k, { a: 8, b: 6 });
    B.tube([{ p: X([1.84, .29, .44]), r: .066 }, { p: X([1.80, .37, .68]), r: .052 }, { p: X([1.70, .36, .92]), r: .030 }, { p: X([1.58, .24, 1.08]), r: .004 }], 'wr' + k, { seg: 7, n: 12 }); // wrist claw

    /* legs hang and trail */
    bone('th', 'hip', [.11, -.12, -.50]); bone('sn', 'th', [.19, -.50, -.72]); bone('ft', 'sn', [.20, -.90, -.94]);
    B.tube([{ p: X([.07, -.05, -.42]), r: .10 }, { p: X([.13, -.20, -.54]), r: [.095, .125] }, { p: X([.18, -.38, -.65]), r: [.07, .085] }, { p: X([.19, -.51, -.72]), r: .045 }], 'th' + k, { m: K.HIDE, seg: 11, n: 14 });
    B.surf((p, q) => { const a = q * 2 - 1, hw = Math.pow(S(PI * lerp(.12, 1, p)), .8) * 1.0, c = mix3([.09, -.08, -.42], [.20, -.50, -.68], p), rr = lerp(.135, .05, p) * (1 + .12 * (1 - a * a)); return X([c[0] + C(a * hw - .15) * rr * .9, c[1] + S(a * hw - .15) * rr * .35 + .02, c[2] + S(a * hw) * rr + .02]); }, 12, 8, 'th' + k, () => [M.BONE, 0, .3, 0]);
    B.ball(X([.195, -.505, -.715]), .052, 'sn' + k);
    B.tube([{ p: X([.19, -.50, -.72]), r: .046 }, { p: X([.20, -.64, -.82]), r: .040 }, { p: X([.20, -.80, -.90]), r: .024 }, { p: X([.20, -.91, -.94]), r: .034 }], 'sn' + k, { m: M.LIMB, seg: 8, n: 10 });
    for (const j of [-1, 0, 1, 2]) { const b = j > 1, dx = b ? 0 : j * .055, z = b ? -1 : 1, a = [.20, -.91, -.94]; // three toes and a back claw, curled as if to grab
      B.tube([{ p: X(a), r: .024 }, { p: X([.20 + dx, -.99, -.94 + z * (b ? .05 : .09)]), r: .017 }, { p: X([.20 + dx * 1.7, -1.08, -.94 + z * (b ? .07 : .13)]), r: .015 }], 'ft' + k, { m: M.LIMB, seg: 6, n: 6 });
      B.spike(X([.20 + dx * 1.7, -1.07, -.94 + z * (b ? .07 : .13)]), X([.20 + dx * 1.8, -1.21, -.94 + z * (b ?   .02 : .08)]), .015, 'ft' + k, { bend: [0, 0, z * .035], n: 5 }); }

    /* twin whip tails, each ending in a leaf */
    const N = 10, nm = [], st = [], tx = t => s * (.045 + t * .34), ZT = t => lerp(-.86, -5.1, t);
    for (let i = 0; i < N; i++) { const t = i / N; bone('t' + i, i ? 't' + (i - 1) : 'hip', [Math.abs(tx(t)), -.10, ZT(t)]); nm.push('t' + i + k); st.push(ZT(t)); }
    const tw = chain(nm, st, p => p[2], .5);
    B.tube([0, .08, .25, .5, .8, 1].map((t, i) => ({ p: [tx(t), -.10, ZT(t)], r: [.075, .052, .040, .032, .025, .020][i] })), tw, { m: K.TAIL, x: 30, seg: 8, n: 70 });
    const lw = P([[0, .02], [.10, .06], [.32, .185], [.5, .19], [.72, .115], [.9, .035], [1, .002]]);
    B.surf((u, v) => { const a = v * 2 - 1; return [tx(1) + a * lw(u) * .78 + s * .06 * u * u, -.10 - s * a * lw(u) * .62 + .05 * (1 - Math.abs(a)) * S(u * PI) + .008, lerp(ZT(1) + .10, ZT(1) - 1.25, u)]; }, 20, 8, tw, (u, v) => [M.LEAF, u, v * 2 - 1, 0]);
    B.tube([0, .5, 1].map(t => ({ p: [tx(1) + s * .06 * t * t, -.10 + .05 * S(t * PI) + .008, lerp(ZT(1) + .1, ZT(1) - 1.2, t)], r: [.021, .013, .003][t * 2] })), tw, { m: M.LIMB, seg: 6, n: 12 });
  }
  return B;
}

/* ---------- movement ---------- */
// wingbeat: 1 = wings up, -1 = wings down. The downstroke is the quick part.
const DOWN = .40, fr = x => x - Math.floor(x), beat = x => { x = fr(x); return x < DOWN ? C(PI * x / DOWN) : -C(PI * (x - DOWN) / (1 - DOWN)); };
const rise = x => { x = fr(x); return x < DOWN ? 0 : S(PI * (x - DOWN) / (1 - DOWN)) ** 2; };                 // 0..1 through the upstroke
const push = x => { x = fr(x); return x < DOWN ? S(PI * x / DOWN) : -.55 * S(PI * (x - DOWN) / (1 - DOWN)); };   // air pressure on the wing

function flap(n, x, a = 1) {
  const u = rise(x - .03) * a;
  n('sh', .16 + .64 * a * beat(x)); n('el', .02 + .20 * a * beat(x - .08) + .10 * u); n('wr', .24 * a * beat(x - .15) - .34 * u); n('f1', .14 * a * beat(x - .21) - .08 * u); n('f2', .13 * a * beat(x - .27)); n('f3', .12 * a * beat(x - .33));
  n('fold', .46 * u); n('sw', .10 * a * beat(x - .5)); n('tw', .20 * a * push(x)); n('puff', .20 * a * push(x - .05)); n('y', -.24 * a * beat(x - .11));
}

export class Flyer extends Beast {
  static first = 'glide'; static title = 'Flyer'; static hp = 60; static body = 1.1; static tall = 1.6; static speed = 11; static sight = 0; static flies = true; static drops = { meat: 2, lens: .2 }; static voice = [760, .6, 'sawtooth'];
  static list = ['fly', 'glide', 'dive', 'screech'];
  constructor() {
    super(flyer); this.next = 3; this.side = Math.random() < .5 ? 1 : -1;
    this.sp = 11; this.vy = 0; this.bend = 0; this.bank = 0; this.pit = 0; this.lag = new Float32Array(36);
  }
  clips = {
    fly(t, n, T) { const x = t / 1.18; flap(n, x); n('px', -.20 + .07 * beat(x - .3)); n('leg', .34 + .10 * beat(x - .35)); n('knee', .12 * beat(x - .45)); n('hy', S(T * .6) * .10); },
    glide(t, n, T) { // held wings, never quite still
      const g = S(T * .53) * S(T * .31 + 1), c = S(T * .9) * .5 + S(T * 1.7 + 2) * .3, d = Math.max(0, S(T * .47 + .8)) ** 8;
      n('sh', .17 + .045 * S(T * .8) - .05 * d); n('el', .05 + .03 * S(T * .8 - .5)); n('wr', -.07 + .03 * S(T * 1.1) + .04 * d); n('f1', -.07 + .03 * S(T * 1.1 - .6)); n('f2', -.07 + .03 * S(T * 1.1 - 1.2)); n('f3', -.06 + .035 * S(T * 2.3)); n('fold', .07 + .05 * g + .12 * d);
      n('roll', c * .07); n('tw', c * .02); n('trim', c * .09); n('puff', .07 + .02 * S(T * 1.3)); n('flut', 1); n('y', .07 * S(T * .8 - .7)); n('px', -.20 + .03 * S(T * .6)); n('leg', .30 + .04 * S(T * .8)); n('hy', S(T * .45) * .26); n('gz', .05 * S(T * .7)); },
    dive(t, n, T) { // falcon stoop: a lift of the wings, then they snap shut and the head leads
      const o = 1 - ss(.0, .38, t), b = S(T * 23) * .5 + S(T * 31) * .5;
      n('sh', .16 + .55 * o); n('el', .10); n('wr', -.10); n('f1', -.03); n('f2', -.03); n('f3', -.02); n('fold', (1 - o) * (.97 + .03 * S(T * 2.2)) + .1 * o); n('flut', 1.6); n('roll', .05 * S(T * 1.9)); n('trim', .03 * S(T * 1.9 + 1)); n('y', .012 * b);
      n('stoop', 1 - o * .8); n('leg', 1.0); n('knee', .55); n('toe', .7); n('tail', .02); n('jaw', .03); },
    screech(t, n, T) { // rear up, wings thrown wide, then the neck drives forward with the jaw open
      const p = (t % 2.7) / 2.7, a = ss(0, .16, p) * (1 - ss(.20, .30, p)), k = ss(.20, .30, p) * (1 - ss(.70, .92, p)), r = ss(.02, .25, p) * (1 - ss(.74, 1, p)), q = S(T * 41) * k;
      flap(n, t / .9, .34); n('px', -.20 - .52 * r); n('sh', .16 + .22 * beat(t / .9) + .30 * r); n('fold', .10 * (1 - r) + .10 * rise(t / .9)); n('nk', -.55 * a + .34 * k); n('gz', -.30 * a - .24 * k + q * .012); n('jaw', .05 + .62 * k + .03 * q); n('hz', q * .025); n('hy', .20 * S(p * 2 * PI) * k); n('leg', .30 - .55 * r); n('knee', -.35 * r); n('toe', -.5 * r); n('flut', 1 + k); n('tail', -.03 * r); },
  };
  apply(T, dt = .016) {
    const c = q => this.cur[q] || 0, f = c('fold'), px = c('px'), y = c('y'), sto = c('stoop'), nk = c('nk'), rl = c('roll'), L = this.lag;
    this.b.root.position.y = y; this.rot('root', px, 0, rl); this.rot('hip', -px * .35);
    // the neck takes up the heave of the body so the head rides level
    const n1 = nk * .7 + y * 1.15 - px * .40 + sto * .34, n2 = nk * .3 + y * .5 - px * .25 + sto * .26, up = this.up || 0;
    this.rot('n1', n1, c('hy') * .35 + this.bend * .22, -rl * .4); this.rot('n2', n2, c('hy') * .35 + this.bend * .18, -rl * .3 - this.bank * .25); this.rot('head', .08 + c('gz') - (px + n1 + n2) - up * .35 - sto * .27, c('hy') * .4, c('hz') - rl * .3 - this.bank * .35); this.rot('jaw', c('jaw'));
    // tails: every joint heads for where the one before it was a moment ago. L holds three delay lines: height, pitch, heading
    if (Math.abs(this.head - L[24]) > 1.5) for (let i = 0; i < 12; i++) L[24 + i] = this.head;
    const e = 1 - Math.exp(-dt * 15); for (const [o, v] of [[0, y], [12, this.pit + px * .6], [24, this.head]]) { for (let i = 11; i > 0; i--) L[o + i] += (L[o + i - 1] - L[o + i]) * e; L[o] = v; }
    const still = 1 - sto * .75, fl = c('flut');
    for (const [k, s] of [['L', 1], ['R', -1]]) {
      const tr = s * c('trim'), tw = c('tw') + tr, u = c('puff');
      this.rot('sh' + k, tw, s * (f * .56 + c('sw')), s * c('sh')); this.rot('ib' + k, tw * .5, s * f * .10, s * c('sh') * .72); this.rot('el' + k, tr * .5, s * -f * .98, s * c('el')); this.rot('wr' + k, tw * .4, s * f * 1.34, s * c('wr'));
      this.rot('f1' + k, 0, s * -f * .10, s * (c('f1') + tr * .3)); this.rot('f2' + k, 0, s * -f * .06, s * c('f2')); this.rot('f3' + k, 0, s * -f * .12, s * (c('f3') + fl * .012 * S(T * 9 + s)));
      for (let i = 1; i < 5; i++) { const w = S(T * (8.5 + i * .7) - i * 1.3 + s) * .022 * fl;     // trailing edge ripples
        this.rot('g' + i + k, u * (.16 + .06 * i) * -1, s * -f * [0, .17, .38, .64, .90][i], s * (-f * .055 * i + c('f1') * [0, .8, .5, .2, 0][i])); this.rot('h' + i + k, -u * .5 + w * 2 + f * .02, s * -f * .05 * i, s * (c('f2') * [0, .8, .5, .2, 0][i] + w)); }
      this.rot('th' + k, c('leg') + this.pit * .2 + S(T * 1.7 + s) * .04, 0, s * .06); this.rot('sn' + k, c('knee') - .06 + S(T * 2.1 + s * 1.3) * .06); this.rot('ft' + k, c('toe') + .10 * S(T * 1.3 + s * 2));
      for (let i = 0; i < 10; i++) { const a = (L[i + 1] - L[i]) / .42 - (i ? (L[i] - L[i - 1]) / .42 : 0), g = L[13 + i] - L[12 + i], h = L[25 + i] - L[24 + i];
        this.rot('t' + i + k, cl(a, -.3, .3) + g + c('tail') + still * ([-.07, -.06, -.02, .03, .05, .05, .04, .02, -.03, -.08][i] + S(T * 2.3 - i * .62 + s * .6) * .06), h * .8 + still * (S(T * 1.5 - i * .55 + s * 1.5) * .07 + s * (i < 4 ? .035 : -.03)), 0); }
    }
  }
  revive() { super.revive(); this.side = Math.random() < .5 ? 1 : -1; this.R = 22 + Math.random() * 22; this.H = 13 + Math.random() * 12; this.sp = 11; this.vy = this.bend = this.bank = this.pit = 0; this.dodge = 0; this.lag?.fill(0); }
  shape() { this.put('root', 0, 0, 0, .42); this.put('head', 0, .05, .2, .42, true); for (const k of ['L', 'R']) { this.put('el' + k, 0, 0, -.2, .45); this.put('wr' + k, 0, 0, -.3, .5); } }
  rest(dt) { this.stung = false; this.R0 ??= 0; this.steer(dt, { x: this.home[0], z: this.home[1] }); }
  get striking() { return this.state === 'stoop'; }
  // hurt it and it circles over you, then folds its wings and drops
  act(dt, G, p, d, a) {
    const s = this.pos;
    if (this.state === 'stoop') { const h = s.y - p.y - 1.2; let w = (a - this.head + PI) % (2 * PI); if (w < 0) w += 2 * PI; w -= PI; this.bend += (cl(w * 2, -1.4, 1.4) - this.bend) * Math.min(1, dt * 5); this.head += this.bend * dt; this.sp += (21 - this.sp) * Math.min(1, dt * 1.6); this.vy += (cl(-h / Math.max(.35, d / this.sp), -19, 3) - this.vy) * Math.min(1, dt * 5); s.x += S(this.head) * this.sp * dt; s.z += C(this.head) * this.sp * dt; s.y = Math.max(height(s.x, s.z) + 1.1, s.y + this.vy * dt);
      if (!this.bit && d < 2.6 && Math.abs(h) < 2.4) { this.bit = true; G.hurt(15 * (G.mount ? .45 : 1), s, G.mount ? 0 : 7); } if (this.bit || this.st > 3.4 || (d < 3 && this.st > 1)) { this.go('rise'); this.play('fly'); this.vy = 4; this.next = 3; this.cool = 3 + Math.random() * 3; } return; }
    this.R = 20; this.H = 14; this.steer(dt, p); if (this.cool < 0 && d < 34 && s.y - p.y > 6) { this.go('stoop'); this.play('dive'); this.bit = false; this.cry(G, 1.5); }
  }
  fallDead(G, dt) { this.vy = Math.max(-16, Math.min(0, this.vy) - 9 * dt); const y = height(this.pos.x, this.pos.z) + .35; if (this.pos.y > y + .05) { this.pos.x += S(this.head) * this.sp * .5 * dt; this.pos.z += C(this.head) * this.sp * .5 * dt; } this.pos.y = Math.max(y, this.pos.y + this.vy * dt); this.down = this.pos.y <= y + .05; }
  topple(k, dt) { if (!this.down) { this.m.rotation.z += dt * 3.2 * this.turnSign; this.m.rotation.x = .7 * k; } else { const e = Math.min(1, dt * 9); this.m.rotation.x += (.05 - this.m.rotation.x) * e; this.m.rotation.z += (Math.round(this.m.rotation.z / PI) * PI - this.m.rotation.z) * e; } }
  // steer round a centre; speed trades for height; the turn sets the bank
  steer(dt, me) {
    const p = this.pos, g0 = height(p.x, p.z), hx = S(this.head), hz = C(this.head);
    let g = g0; for (const d of [5, 11, 19, 29]) g = Math.max(g, height(p.x + hx * d, p.z + hz * d) - d * .05);   // look ahead for rising dunes
    const h = p.y - g, floor = 7.5;
    if ((this.next -= dt) < 0) {
      const r = Math.random(), near = Math.hypot(p.x - me.x, p.z - me.z) < 34;
      this.play(this.clip === 'dive' ? 'glide' : h > 15 && r < .24 ? 'dive' : near && r > .82 ? 'screech' : h < this.H * .8 || (this.clip === 'glide' && r < .5) ? 'fly' : 'glide');
      this.next = { dive: 2.6, screech: 2.7, fly: 3.5 + Math.random() * 4, glide: 4 + Math.random() * 5 }[this.clip]; if (Math.random() < .12) this.side *= -1;
    }
    if (this.clip === 'dive' && h < floor + 4) { this.play('glide'); this.next = 3; } else if (this.clip === 'glide' && h < floor + 1 && this.sp < 13) { this.play('fly'); this.next = 4; } else if (this.clip === 'fly' && h > this.H + 9) { this.play('glide'); this.next = 5; }
    const want = { fly: 9.5, glide: 11, dive: 20, screech: 7 }[this.clip]; this.sp += (want - this.sp) * (1 - Math.exp(-dt * (this.clip === 'dive' ? 1.1 : .45)));
    let vy = { fly: 1.9, glide: -.9 + Math.max(0, this.sp - 12) * .8, dive: -12, screech: .3 }[this.clip];
    vy = Math.max(vy, h > floor ? -Math.sqrt(2 * 7 * (h - floor)) : (floor - h) * 1.6); this.vy += cl((vy - this.vy) * (vy > this.vy ? 3.2 : 1.6), -10, 16) * dt;   // never sinks faster than it can pull out
    this.cx = me.x; this.cz = me.z;
    const dx = p.x - this.cx, dz = p.z - this.cz, r = Math.hypot(dx, dz), aim = Math.atan2(dx, dz) + this.side * (PI / 2 + cl((r - this.R) / this.R, -.8, 1.2));
    let d = fr((aim - this.head) / (2 * PI) + .5) * 2 * PI - PI; let w = cl(d * .8, -.55, .55) * (this.clip === 'dive' ? .5 : 1);
    let k0 = 0, dodge = 0; for (const o of World.solids || []) { // swerve round the nearest tower in the way
      if (o.r < 2.5) continue; const ox = o.x - p.x, oz = o.z - p.z, f = ox * hx + oz * hz, l = ox * hz - oz * hx, b = o.r + 7; if (f < -o.r || f > 40 || Math.abs(l) > b) continue;
      const k = cl(1.35 - f / 40); if (k > k0) { k0 = k; dodge = l < 0 ? 1 : -1; } }
    this.dodge = k0 ? this.dodge || dodge : 0; w = lerp(w, this.dodge, k0);   // keep to the side it chose until clear
    this.bend += (cl(w, -.9, .9) - this.bend) * (1 - Math.exp(-dt * (1.4 + k0 * 1.6))); this.head += this.bend * dt;
    p.x += S(this.head) * this.sp * dt; p.z += C(this.head) * this.sp * dt; p.y = Math.max(p.y + this.vy * dt, height(p.x, p.z) + 4.5);
  }
  place(dt, staged) {
    let bank, pit; const e = k => 1 - Math.exp(-dt * k);
    if (staged) { this.bend += -this.bend * e(4); this.vy = 0; this.sp = 11; pit = this.clip === 'dive' ? 1.0 * ss(.05, .5, this.t) : 0; bank = this.clip === 'dive' ? 0 : -.12; this.pos.y += (height(this.pos.x, this.pos.z) + (this.clip === 'dive' ? 4.2 : 4.6) - this.pos.y) * e(5); }
    else { pit = -Math.atan2(this.vy, this.sp) * (this.vy < 0 ? 1.15 : .7); bank = -Math.atan(this.sp * this.bend / 9.8) * 1.15; }
    this.bank += (bank - this.bank) * e(4); this.pit += (pit - this.pit) * e(5); this.up = this.clip === 'dive' ? 0 : this.pit;
    this.g.rotation.set(0, this.head, 0); this.m.rotation.set(this.pit, 0, this.bank);
  }
}
