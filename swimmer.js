import { T, U, height, normalAt, V, lerp, S, C, PI, cl, ss, mix3, M, Build, Beast, skin, Q, QI } from './kit.js';
import { mat } from './ink.js';

/* ---------- 10: the sand swimmer ---------- */
const SKIN = { HEAD: 20, JAW: 21, PLATE: 22, FLIP: 23, BELLY: 24, SAIL: 25, HORN: 26 };
const PAINT = /* glsl */`
  vec3 ink2=vec3(.255,.215,.375);
  if(k==20.){ // skull: navy with long red streaks that run to the nose, bone rim along the mouth
    float st=n2(vec2(v*8.5+n2(vec2(u*5.,v*3.))*.9,u*2.3+3.)), m=smoothstep(.60,.63,st+.10*sin(v*17.+u*3.)+(nf-.5)*.12)*smoothstep(.03,.12,u);
    c=mix(ink2,red,m); veins=line(st+.10*sin(v*17.+u*3.)+(nf-.5)*.12-.615)*.8;
    float q=max(v-.86+.022*sin(u*31.)+.012*sin(u*83.),max(.045-u,u-.93)); q=max(q,.055+.03*sin(u*23.)-v); float b=smoothstep(-.004,.010,q); c=mix(c,bone,b); id+=b*.05; }
  else if(k==21.){ float b=smoothstep(.02,.04,(.24-u)+(nz-.5)*.22+(v-.6)*.15); c=mix(mix(ink2,red,smoothstep(.56,.58,wv)),bone,b); id+=b*.05; }
  else if(k==22.){ // armour band: navy saddle, red flames licking up from the lower edge, thick bone rim that widens into the point
    float w=v*.95+u*.22+(n2(vec2(v*4.2+id*7.,u*2.4+id*3.))-.5)*.66+(nf-.5)*.10, m=smoothstep(.70,.72,w), isl=smoothstep(.60,.62,n3(r*3.6+11.));
    c=mix(ink2,red,m*(1.-isl)); veins=max(line(w-.71),line(n3(r*3.6+11.)-.61)*m);
    float q=max(u-.835+.10*v*v*v+.02*sin(v*37.+id),(v-.915)+.02*sin(u*9.)); q=max(q,.035+.05*u-v); float b=smoothstep(-.004,.012,q); c=mix(c,bone,b); id+=b*.05; }
  else if(k==23.){ // flipper: rays fan out from the shoulder, navy at the root and red at the tip
    float f=(v+1.25)/(.34+u*.95), ray=n2(vec2(f*6.5,u*1.7)), w=u*.95-v*.10+(ray-.5)*1.5+(nz-.5)*.18, m=smoothstep(.50,.53,w);
    c=mix(ink2,red*vec3(1.,1.08,1.08),m); veins=max(line(w-.515),pen(f*3.2+nz*.2,.10,13.)*.75*smoothstep(.1,.25,u)); }
  else if(k==24.){ float m=smoothstep(.50,.52,n3(r*vec3(3.4,3.,3.4)+4.)); c=mix(ink2*.92,red*.92,m); float b=smoothstep(.86,.88,u); c=mix(c,bone*.93,b); id+=b*.05; veins=line(n3(r*vec3(3.4,3.,3.4)+4.)-.51); }
  else if(k==25.){ // sail skin: u counts spines, v runs to the free edge
    thin=1.; c=mix(vec3(.78,.27,.28),vec3(.90,.41,.36),smoothstep(.1,.9,v+(nz-.5)*.4)); float bl=n3(r*vec3(3.,2.1,3.)+n3(r*5.)*.7); c=mix(c,vec3(.68,.20,.27),smoothstep(.72,.74,bl)*.8);
    float cr=abs(n3(r*vec3(2.,3.4,2.6))-.5); veins=max(pen(u*5.+nz*.35,.10,17.)*.7,(1.-smoothstep(0.,.012+fwidth(cr),cr))*.6); float b=smoothstep(.885,.90,v+.05*(nz-.5)); c=mix(c,bone,b); id+=b*.05; }
  else if(k==26.){ c=mix(bone,bone*vec3(.90,.84,.80),smoothstep(.55,.6,nf)); veins=pen(v*3.,.10,16.)*.4*smoothstep(.0,.3,1.-u); }
`;

// body cross-sections from nose to tail: z, half width, half height, centre height
const PROF = [[3.0, .34, .28, .50], [2.4, .54, .42, .56], [1.8, .72, .52, .62], [1, .88, .60, .70], [0, .92, .62, .74], [-1, .78, .54, .72], [-2, .56, .42, .66], [-3, .35, .28, .62], [-3.9, .18, .15, .63], [-4.9, .015, .015, .72]];
const at = z => { let i = 0; while (i < PROF.length - 2 && z < PROF[i + 1][0]) i++; const p = [i - 1, i, i + 1, i + 2].map(j => PROF[cl(j, 0, PROF.length - 1)]), t = cl((z - p[1][0]) / (p[2][0] - p[1][0]));
  return [1, 2, 3].map(k => { const [a, b, c, d] = p.map(q => q[k]); return Math.max(k < 3 ? .012 : -9, b + .5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)))); }); };
// spine joints. s1 and s0 lead to the head, s2..s8 lead to the tail
const JOINT = { s0: 1.95, s1: 1.15, s2: .55, s3: -.25, s4: -1.05, s5: -1.85, s6: -2.6, s7: -3.3, s8: -4 };
const MID = [['s0', 2.35], ['s1', 1.55], ['root', .85], ['s2', .15], ['s3', -.65], ['s4', -1.45], ['s5', -2.22], ['s6', -2.95], ['s7', -3.65], ['s8', -4.4]];
const spine = p => { const z = p[2]; let i = 0; while (i < MID.length - 2 && z < MID[i + 1][1]) i++; const t = ss(0, 1, (MID[i][1] - z) / (MID[i][1] - MID[i + 1][1])); return [[MID[i][0], 1 - t], [MID[i + 1][0], t]]; };
// flippers: z of the shoulder, length, half width, bone they hang from
const FLIP = [[1.62, 2.45, .48, 's1'], [-.25, 1.90, .40, 's3'], [-1.90, 1.95, .38, 's5']];
const RIBS = [[1.80, .72, .46], [1.08, 1.06, .40], [.50, 1.42, .48], [-.06, 1.68, .66], [-.54, 1.84, .92], [-.94, 1.24, .84], [-1.30, .86, .66], [-1.62, .56, .46], [-1.90, .34, .30]];  // base z, height, lean back

function swimmer() {
  const B = new Build(); B.skin = skin(PAINT);
  B.bone('root', null, [0, .6, .6]);
  for (let i = 2; i < 9; i++) B.bone('s' + i, i > 2 ? 's' + (i - 1) : 'root', [0, .6, JOINT['s' + i]]);
  B.bone('s1', 'root', [0, .6, JOINT.s1]); B.bone('s0', 's1', [0, .56, JOINT.s0]); B.bone('head', 's0', [0, .52, 2.45]); B.bone('jaw', 'head', [0, .36, 2.5]);
  // body under the armour, and belly scutes
  B.tube(PROF.map(([z, W, H, y]) => ({ p: [0, y, z], r: [W * .92, H * .92] })), spine, { m: SKIN.BELLY, seg: 18, n: 60 });
  for (let z = 2.35, l = .52; z > -4; z -= l * .9, l = lerp(.52, .26, cl((2.3 - z) / 6))) { const z0 = z, l0 = l; B.surf((u, v) => { const g = PI + (v - .5) * 2.9, zz = z0 - u * l0 * 1.15, [W, H, y] = at(zz), f = .955 + .06 * u; return [S(g) * W * f, y + C(g) * H * f, zz]; }, 3, 16, spine, (u, v) => [SKIN.BELLY, u, v, 0]); }
  // overlapping armour bands: each leans back towards its lower corners and ends there in a sharp point
  const bands = []; for (let z = 2.62; z > -4.45;) { const l = lerp(.60, .24, cl((2.4 - z) / 6.4)); bands.push([z, l]); z -= l * .86; }
  bands.forEach(([z, l], n) => {
    const fl = .13 * lerp(1, .8, cl(-z / 4));
    B.surf((u, v) => { const lip = u > .95, k = Math.min(1, u / .88), a = v * 2 - 1, A = Math.abs(a), g = a * (1.66 + .16 * k + .16 * ss(.7, 1, A) * k), pt = ss(.74, 1, A) * k;
      const zz = z - k * l * 1.18 - l * .80 * A * A - pt * l * 1.15 + (lip ? .05 : 0), [W, H, y] = at(zz), f = (1 + fl * Math.pow(k, 1.5) + .12 * pt) * (lip ? .90 : 1);
      return [S(g) * W * f, y + C(g) * H * f + .035 * k * Math.max(0, 1 - A * 7), zz]; }, 8, 28, spine, (u, v) => [SKIN.PLATE, Math.min(1, u / .88), Math.abs(v * 2 - 1), 0]);
    const zs = z - l * .85, [, H, y] = at(zs), h = zs > 1.85 ? .40 : zs < -2.0 ? lerp(.34, .13, cl((-2 - zs) / 2.5)) : 0;
    if (h) B.spike([0, y + H * .98, zs + h * .25], [0, y + H + h * .80, zs - h * 1.05], h * .34, spine, { m: SKIN.HORN, flat: .5, bend: [0, -h * .10, -h * .05], seg: 7, n: 6 });
  });
  head(B); sail(B); FLIP.forEach((f, i) => { flipper(B, i, 1, f); flipper(B, i, -1, f); });
  return B;
}

function head(B) {
  const Z = 2.42, L = 2.38, wd = q => .76 * Math.pow(1 - q, .86) * (1 + .10 * S(q * PI)) + .008, my = q => .50 - .27 * q - .05 * S(q * PI), hg = q => .62 * Math.pow(1 - q, .92) + .012;
  const back = A => -.42 * Math.exp(-(((A - .80) / .17) ** 2)) - .20 * (1 - A) ** 2;               // the rear edge sweeps back into a cheek point
  const shell = (q, a, s = 1) => { const A = Math.abs(a), t = A * PI / 2, flare = 1 + .10 * Math.exp(-(((A - .8) / .2) ** 2)) * (1 - q) ** 4; return [Math.sign(a) * wd(q) * Math.pow(S(t), .92) * flare * s, my(q) + hg(q) * (Math.pow(C(t) + 1e-6, .82) + .10 * Math.max(0, 1 - A * 6)) * s, Z + lerp(back(A), L, q)]; };
  B.surf((q, v) => shell(q, v * 2 - 1), 26, 28, 'head', (q, v) => [SKIN.HEAD, q, Math.abs(v * 2 - 1), 1]);
  // close the back of the skull: a rolled bone edge, then a wall that folds in to the neck
  B.surf((u, v) => { const p = shell(0, v * 2 - 1); const k = ss(0, 1, u), n = [p[0] * .62, lerp(.56, p[1], .62), Z + .34]; return mix3(p, n, k); }, 6, 34, 'head', u => [u < .3 ? M.BONE : M.DARK, u, .5, 0]);
  B.tube(Array.from({ length: 23 }, (_, i) => ({ p: shell(0, i / 11 - 1), r: .032 })), 'head', { seg: 6, n: 44 });
  B.surf((q, v) => { const a = v * 2 - 1; return [a * wd(q) * .96, my(q) + .01 + .10 * hg(q) * (1 - a * a), Z - .05 + L * q * .985]; }, 14, 6, 'head', () => [M.DARK, 0, 0, 0]);  // palate
  const gum = q => .150 * (1 - q * .82), side = (q, s, f = 1) => [s * wd(q) * f, my(q), Z - .04 + L * q];
  for (const s of [-1, 1]) {
    B.tube([0, .1, .25, .45, .65, .85, .995].map((q, i) => ({ p: side(q, s, 1.0), r: [.030, .046 - i * .005] })), 'head', { m: SKIN.HORN, seg: 7, n: 26 });   // bone lip
    B.surf((q, v) => { const p = side(q * .95, s, lerp(.975, .93, v)); p[1] -= gum(q * .95) * v * 1.15; return p; }, 18, 3, 'head', () => [M.DARK, 0, 0, 0]);
    for (let i = 0; i < 13; i++) { const q = .07 + .66 * i / 12, p = side(q, s, .965), r = .040 * (1.1 - q * .75) * (i % 3 === 1 ? .82 : 1); p[1] -= gum(q) * .60; B.ball(p, [r * .8, r * 1.15, r * 1.15], 'head', { m: M.GLOW, a: 8, b: 6, id: 3 }); }
    for (let i = 0; i < 8; i++) { const q = .12 + .58 * i / 7, p = side(q, s, .86), r = .034 * (1.1 - q * .7); p[1] -= gum(q) * .95; B.ball(p, [r * .8, r * 1.3, r], 'jaw', { m: M.GLOW, a: 6, b: 4, id: 3 }); }
    // jaw hinge: overlapping bone plates
    B.tube([{ p: [s * .66, .50, 2.72], r: [.03, .03] }, { p: [s * .70, .36, 2.52], r: [.06, .15] }, { p: [s * .66, .24, 2.30], r: [.05, .13] }, { p: [s * .56, .16, 2.10], r: .01 }], 'jaw', { m: SKIN.HORN, seg: 9, n: 14 });
    B.tube([{ p: [s * .66, .60, 2.34], r: [.03, .05] }, { p: [s * .72, .42, 2.20], r: [.05, .14] }, { p: [s * .68, .26, 2.02], r: [.04, .10] }, { p: [s * .60, .18, 1.80], r: .01 }], 's0', { m: SKIN.HORN, seg: 9, n: 14 });
  }
  // lower jaw: a shallow keel that closes up under the lip
  const jy = q => my(q) - gum(q), jd = q => .23 * Math.pow(1 - q, .8) + .012, jq = u => lerp(-.10, .955, u), jw = q => wd(Math.max(0, q)) * .95;
  B.surf((u, v) => { const q = jq(u), t = (v * 2 - 1) * PI / 2; return [jw(q) * Math.sign(t) * Math.pow(Math.abs(S(t)), .85), jy(q) - jd(Math.max(0, q)) * Math.pow(C(t) + 1e-6, .8), Z - .04 + L * q]; }, 20, 16, 'jaw', (u, v) => [SKIN.JAW, u, Math.abs(v * 2 - 1), 0]);
  B.surf((u, v) => { const q = jq(u), a = v * 2 - 1; return [jw(q) * a, jy(q) - .03 * (1 - a * a), Z - .04 + L * q]; }, 12, 6, 'jaw', () => [M.DARK, 0, 0, 0]);
  for (let i = 0; i < 6; i++) { const q = .60 - i * .115, h = .09 + i * .030, y = my(q) + hg(q) * 1.08; B.spike([0, y - .02, Z + L * q + h * .4], [0, y + h * .75, Z + L * q - h * 1.5], h * .42, 'head', { m: SKIN.HORN, flat: .55, bend: [0, -h * .06, 0], n: 5 }); }
}

function sail(B) {
  const base = i => { const z = RIBS[i][0], [, H, y] = at(z); return [0, y + H * 1.0, z]; }, rib = (i, t) => { const p = base(i), [, h, l] = RIBS[i]; p[1] += h * t; p[2] -= l * t - S(t * PI) * .10 * h; return p; };
  RIBS.forEach((r, i) => B.bone('r' + i, spine([0, 0, r[0]]).sort((a, b) => b[1] - a[1])[0][0], base(i)));
  const lo = i => i < 4 ? .80 : .965, hi = i => i < 4 ? .955 : .90;                                                  // where the free edge meets the spine in front and the spine behind
  const edge = (i, u) => { const p = mix3(rib(i, lo(i)), rib(i + 1, hi(i)), u), d = S(u * PI) * (i < 4 ? .115 : .17) * (RIBS[i][1] + RIBS[i + 1][1]) * .5; p[1] -= d * (i < 4 ? .85 : .80); p[2] += d * (i < 4 ? -.10 : .62); return p; };
  for (let i = 0; i < 8; i++) {
    const w = u => [['r' + i, 1 - u], ['r' + (i + 1), u]], NV = 12;
    B.surf((u, v) => { const b = mix3(rib(i, 0), rib(i + 1, 0), u), e = edge(i, u), m = mix3(rib(i, v * lo(i)), rib(i + 1, v * hi(i)), u), p = mix3(m, mix3(b, e, v), ss(0, 1, v)); p[1] -= .05 * (1 - v); p[0] = .035 * S(u * PI) * S(v * PI) * (i % 2 ? 1 : -1); return p; }, 10, NV, (p, n) => w(Math.floor(n / (NV + 1)) / 10), (u, v) => [SKIN.SAIL, i + u, v, 0], 50 + i);
    const h = (RIBS[i][1] + RIBS[i + 1][1]) * .5; let P = [0, .2, .4, .6, .8, 1].map(u => ({ p: edge(i, u), r: [.026, .030 + .030 * h] }));
    B.tube(P, (p, n) => w(cl(Math.floor(n / 6) / 10)), { m: SKIN.HORN, seg: 6, n: 10, up: [0, 1, .3] });                 // thick bone hem
  }
  RIBS.forEach((r, i) => { const k = .55 + r[1] * .36; B.tube([0, .10, .33, .66, .88, 1].map((t, j) => ({ p: rib(i, t), r: [.115, .070, .048, .040, .034, .004][j] * k })), 'r' + i, { m: SKIN.HORN, seg: 8, n: 16, up: [1, 0, 0] }); });
}

function flipper(B, i, s, [z, L, Wd, bone]) {
  const k = i + (s < 0 ? 'R' : 'L'), [W, , y] = at(z), o = [s * W * .80, y - .30, z], d = V(s * .68, -.21, -.70).normalize(), c = V(s * .42, -.50, .55); c.addScaledVector(d, -c.dot(d)).normalize();
  const n = V().crossVectors(d, c).multiplyScalar(-s).normalize(); if (n.y < 0) n.negate();
  B.bone('p' + k, bone, o); B.bone('q' + k, 'p' + k, [0, 1, 2].map(j => o[j] + d.getComponent(j) * L * .42));
  const half = u => Wd * Math.pow(S(PI * Math.pow(lerp(.055, 1, u), .80)), .70), pt = (u, a, f = 0) => { const w = half(u), sw = -.20 * L * u * u + .10 * L * S(u * PI), up = f + .13 * L * S(u * PI) * .6 - .10 * w * a * a; return [0, 1, 2].map(j => o[j] + d.getComponent(j) * L * (u + .07) + c.getComponent(j) * (a * w + sw * .7) + n.getComponent(j) * up); };
  const wt = p => { const t = (d.x * (p[0] - o[0]) + d.y * (p[1] - o[1]) + d.z * (p[2] - o[2])) / L, a = ss(.18, .75, t); return [['p' + k, 1 - a], ['q' + k, a]]; };
  for (const f of [1, -1]) B.surf((u, v) => { const a = v * 2 - 1; return pt(u, a, f * .060 * (1 - a * a) * (1.08 - u)); }, 18, 10, wt, (u, v) => [SKIN.FLIP, u, v * 2 - 1, 0], 70 + i);
  // leading edge: overlapping bone segments that shrink to a single blade at the tip
  const cut = [.02, .13, .25, .37, .50, 1]; for (let m = 0; m < 5; m++) B.surf((u, v) => { const g = lerp(cut[m] - .015, cut[m + 1] + (m < 4 ? .035 : 0), u), t = (v * 2 - 1) * 1.9, w = half(g), wide = lerp(.60, .34, g) * (1 - .25 * (1 - u) * (m > 0)), f = 1 + .35 * u * (m < 4); return pt(Math.min(g, .999), 1 + .10 * f - wide * (1 - C(t)) * .75, S(t) * (.070 * f * (1.06 - g)) + .0 * w); }, m < 4 ? 5 : 14, 8, wt, (u, v) => [SKIN.HORN, u, v, 0]);
  // shoulder: dark folded cuffs
  for (let m = 0; m < 3; m++) { const a = V(...o).addScaledVector(d, -.12 + m * .125), b = a.clone().addScaledVector(d, .19), r = Wd * (.56 - m * .07), up = [n.x, n.y, n.z]; B.tube([{ p: a.toArray(), r: [r * .85, r * .62] }, { p: mix3(a.toArray(), b.toArray(), .55), r: [r, r * .74] }, { p: b.toArray(), r: [r * .72, r * .52] }], 'p' + k, { m: m === 1 ? SKIN.BELLY : M.DARK, seg: 12, n: 6, up }); }
}

/* ---------- pushed-up sand: a small patch of mesh laid on the dune, coloured like it ---------- */
const heapMat = mat(/* glsl */`void main(){
  vec3 n=normalize(vN); float l=dot(n,uSun), s=shadow(vW+n*.12), nz=n2(vW.xz*2.3), t=l+(nz-.5)*.16;
  vec3 c=mix(vec3(.74,.29,.40),vec3(.935,.465,.49),smoothstep(.24,.30,t)); c=mix(c,vec3(.98,.60,.49),smoothstep(.42,.48,t)*.85); c=mix(c,vec3(1.,.80,.46),smoothstep(.58,.62,t)*.8);
  c=mix(c,vec3(.45,.22,.42),max(1.-s,1.-smoothstep(.0,.05,t))*.85);
  c=mix(c,c*vec3(.72,.55,.72),pen(vP.y*3.+nz*1.3,.16,10.)*.55*smoothstep(.02,.12,vP.x));
  vec2 g=vW.xz*17., o=fract(g)-.5; c-=step(.86,h1(floor(g)))*(1.-smoothstep(.15,.32,length(o)))*.20*(1.-smoothstep(6.,22.,vZ));
  if(vP.x<.012) discard; float hz=1.-exp(-pow(vZ/520.,1.35)); c=mix(c,vec3(.925,.565,.735),hz*.93);
  put(c,(viewMatrix*vec4(n,0.)).xyz*.75,vZ,0.,hz); }`);
class Heap extends T.Mesh {
  constructor(nu, nv, x0, x1, z0, z1) {
    const g = new T.BufferGeometry(), n = (nu + 1) * (nv + 1), ix = []; super(g, heapMat); this.n = n; this.at = [];
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const a = i / nu * 2 - 1; this.at.push(lerp(x0, x1, .5 + .5 * Math.sign(a) * Math.abs(a) ** 1.25), lerp(z0, z1, j / nv)); if (i < nu && j < nv) { const q = j * (nu + 1) + i; ix.push(q, q + nu + 1, q + 1, q + 1, q + nu + 1, q + nu + 2); } }
    g.setAttribute('position', new T.BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('normal', new T.BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('aP', new T.BufferAttribute(new Float32Array(n * 4), 4)); g.setAttribute('aId', new T.BufferAttribute(new Float32Array(n), 1)); g.setIndex(ix);
    this.frustumCulled = false; this.visible = false;
  }
  // lift(x,z) = extra height over the dune, in the frame of the animal
  lay(px, pz, yaw, lift) {
    const s = S(yaw), c = C(yaw), g = this.geometry.attributes, P = g.position.array, A = g.aP.array, y0 = height(px, pz); this.position.set(px, y0, pz);
    for (let i = 0; i < this.n; i++) { const x = this.at[i * 2], z = this.at[i * 2 + 1], h = lift(x, z), wx = x * c + z * s, wz = z * c - x * s; P[i * 3] = wx; P[i * 3 + 1] = height(px + wx, pz + wz) - y0 + h - .03; P[i * 3 + 2] = wz; A[i * 4] = h; A[i * 4 + 1] = Math.abs(x) + z * .35; }
    g.position.needsUpdate = g.aP.needsUpdate = true; this.geometry.computeVertexNormals(); this.visible = true;
  }
}

/* ---------- clips and behaviour ---------- */
const vA = V(), vB = V(), vF = V(), vS = V();
const LEAP = { T: 4, a: .22, b: .72, top: 2.35, drop: 6.1, span: 3.5 }, slope = z => Math.atan(2 * LEAP.drop / LEAP.span ** 2 * z);   // the arc of a breach: y = top - drop*(z/span)^2
export class Swimmer extends Beast {
  static first = 'swim'; static title = 'Sand Swimmer'; static hp = 170; static body = 1.2; static tall = 1.8; static speed = 5; static sight = 0; static drops = { meat: 6, coolant: 1 }; static voice = [120, .7, 'sawtooth'];
  constructor() { super(swimmer); this.next = 8; this.goal = 0; this.up = V(0, 1, 0); this.home = [0, 0]; this.dust = 0; this.wake = new Heap(24, 34, -3.8, 3.8, -6.5, 6); this.ring = new Heap(22, 22, -3.4, 3.4, -3.4, 3.4); this.rings = { t: 9, x: 0, z: 0, k: 1 }; this.dig = {}; }
  static list = ['rest', 'swim', 'submerge', 'breach'];
  clips = {
    // breathing on the sand: now and then one flipper lifts and pats down again
    rest(t, n, T) { const b = S(T * 1.25), sh = S(T * .37) ** 9; n('y', .13 + b * .030); n('br', b); n('jaw', .012 + .012 * S(T * 1.25 - .6) + .20 * ss(.93, 1, S(T * .31 + 1))); n('hy', S(T * .43) * .17 + S(T * 1.1) * .03); n('hx', -.05 + S(T * .71) * .045); n('hz', S(T * .43 + .8) * .05); n('wa', .30); n('wf', .85); n('idle', 1); n('pat', sh); n('sail', .5); },
    swim(t, n) { n('y', -.07 + S(t * 3.4) * .05); n('wa', 1); n('wf', 3.4); n('row', 1); n('hx', -.05 + S(t * 3.4) * .05); n('rx', S(t * 3.4 + 1) * .035); n('sail', 1); n('bow', .8); },
    // only the sail and the ridge of the back show, pushing a wave of sand
    submerge(t, n) { const d = ss(0, .8, t); n('y', (-1.20 + S(t * 2.1) * .06) * d); n('rx', S(d * PI) * .22 + S(t * 2.1 + 1) * .02); n('wa', 1.2); n('wf', 4.6); n('row', .8); n('hx', .06); n('sail', 1.3); n('fold', .10); n('bow', .8 + .45 * d); n('deep', d); },
    breach(t, n) {
      const L = LEAP, p = (t % L.T) / L.T, s = cl((p - L.a) / (L.b - L.a)) * 2 - 1, air = p > L.a && p < L.b, sink = ss(.02, .17, p), home = ss(.80, .99, p), arc = ss(.08, .19, p) * (1 - ss(.76, .90, p)), out = ss(-.95, -.45, s) * (1 - ss(.45, .85, s));
      let y = L.top - L.drop * s * s, z = L.span * s; if (p < L.a) { y = lerp(-1.05, L.top - L.drop - 1.1, sink); z = -L.span * ss(0, .18, p); } if (p >= L.b) { y = lerp(L.top - L.drop - .5 * ss(L.b, .78, p), -1.05, home); z = L.span * (1 - home); }
      if (air) y -= 1.1 * (1 - ss(-1, -.72, s));
      n('y', y); n('z', z); n('az', L.span * s); n('arc', arc); n('jaw', .62 * ss(-.95, -.55, s) * (1 - ss(.10, .42, s))); n('fl', out); n('fold', .30 * ss(.2, .7, s) * (1 - home)); n('hx', -.22 * out * (1 - ss(-.1, .4, s)));
      n('wa', air ? .35 : 1); n('wf', 3.2); n('row', 1 - out); n('sail', 1); n('bow', (1 - ss(.04, .12, p)) * 1.1 + ss(.90, 1, p) * 1.1); n('deep', 1); n('swell', ss(.07, .22, p) * (1 - ss(.235, .25, p)));
      const q = this.pp ?? 0, hit = a => q < a && p >= a; if (hit(.235)) this.burst = [-2.5, 1.25, 62]; if (hit(.29)) this.burst = [-1.8, 0, 40]; if (hit(.575)) this.burst = [3.0, 1.35, 74]; if (hit(.635)) this.burst = [2.7, 0, 44]; if (hit(.69)) this.burst = [1.9, 0, 26]; this.pp = p;
    },
  };
  apply(T, dt) {
    const c = q => this.cur[q] || 0; this.ph = (this.ph || 0) + c('wf') * dt; const w = this.ph, a = c('wa'), arc = c('arc'), az = c('az'), r = c('row'), fl = c('fl'), idle = c('idle'), g = this.b.root.position; g.y = .6 + c('y'); g.z = .6 + c('z');
    const base = slope(az) * arc; this.rot('root', c('rx') + base, S(w + .5) * .07 * a, S(w + .9) * .07 * a);
    let was = slope(az); for (let i = 2; i < 9; i++) { const k = i - 1, now = slope(az - (.6 - JOINT['s' + i] + .4) * .36); this.rot('s' + i, (now - was) * arc + c('br') * (i < 5 ? .008 : -.012), S(w - k * .66) * a * (.065 + k * .026), 0); was = now; }
    was = slope(az); for (const [n, d, k] of [['s1', .9, 0], ['s0', 1.5, 1]]) { const now = slope(az + d * .42); this.rot(n, (now - was) * arc - c('br') * .010, S(w + 1.5 + k * .7) * a * -.055, 0); was = now; }
    this.rot('head', c('hx') - c('rx') * .4, S(w + 1.1) * -.10 * a + c('hy'), c('hz') + S(w + .9) * -.05 * a); this.rot('jaw', c('jaw'));
    for (let i = 0; i < 9; i++) this.rot('r' + i, -c('fold') * (.6 + i * .06) + S(T * 1.1 + i * .4) * .012, 0, (S(w * 1.0 - i * .55) * .10 * a + S(T * 1.7 - i * .8) * .035) * c('sail'));
    for (let i = 0; i < 3; i++) for (const s of [1, -1]) {
      const k = i + (s > 0 ? 'L' : 'R'), p = w - i * 1.05 + (s < 0 ? PI : 0), sp = S(p), pw = Math.max(0, sp), rc = Math.max(0, -sp);     // pw = digging back through the sand, rc = lifting forward
      const lift = r * (rc * .52 - pw * .05) + fl * (.42 + S(T * 9 - i) * .05) + idle * ((s < 0 ? [1.25, .42, .16] : [.04, .05, .03])[i] + S(T * .9 + i * 1.3 + s) * .035 + (i === 0 && s > 0 ? .30 * c('pat') : 0)), sweep = r * -C(p) * .46 + fl * -.10 + idle * ((s < 0 ? [-.95, -.1, 0] : [-.05, 0, .04])[i] + S(T * .6 + i * 2 + s) * .04);
      this.rot('p' + k, r * (rc * .34 - pw * .20) + idle * (s < 0 ? [.22, .15, .10][i] : 0), s * sweep, s * lift); this.rot('q' + k, 0, s * (r * C(p - .9) * -.26 + fl * .12), s * (r * (S(p - .8) * .30 + .04) + fl * (.26 + S(T * 9 - i - .8) * .08) + idle * (s < 0 ? [.12 + S(T * .9 - .9) * .05, -.14, -.12][i] : -.02)));
      this.dig[k] = pw * r;
    }
  }
  shape() { this.put('head', 0, 0, .35, .55, true); this.put('root', 0, .1, 0, .95); this.put('s3', 0, .1, 0, .85); this.put('s5', 0, 0, 0, .6); this.put('s7', 0, 0, 0, .35); }
  hidden() { for (const h of [this.wake, this.ring]) { h.visible = false; h.removeFromParent(); } this.burst = null; this.rings.t = 9; }
  topple(k) { if (this.wake.parent) this.hidden(); this.m.rotation.z = .9 * k * this.turnSign; this.m.position.y = -.15 * k - (this.cur.y || 0) * k; }
  rest(dt, G) { this.prey2 = null; super.rest(dt, G); }
  // hurt it and it dives, comes at you under the sand, and bursts out
  act(dt, G, p, d, a) {
    this.next = 9; this.haste = 1.35; this.prey2 = this.clip === 'breach' && this.pp > .15 ? this.head : a;
    if (this.clip === 'breach') { this.haste = 1.15; if (this.pp > .24 && this.pp < .72 && !this.hurtIt) this.hurtIt = this.bite(G, 'head', 2.3, 21, 9) || this.bite(G, 'root', 1.9, 16, 9); if (this.t > 3.7) { this.play('swim'); this.wait = 1.2 + Math.random() * 1.6; this.haste = 1; } }
    else if (this.clip === 'submerge') { if (this.t > 1.2 && d < 8.5) { this.play('breach'); this.pp = 0; this.hurtIt = false; this.cry(G, 1.4); } }
    else if ((this.wait = (this.wait || 0) - dt) < 0) this.play('submerge'); else this.prey2 = a + 1.6 * this.turnSign;
    this.go_on(dt, G);
  }
  steer(dt) { this.next -= dt; if (this.next < 0 && !(this.clip === 'breach' && this.pp < .97 && this.pp > .03)) { const r = Math.random(); this.play(this.clip === 'submerge' ? 'breach' : r < .5 ? 'swim' : r < .68 ? 'rest' : 'submerge'); this.next = { breach: 3.9, submerge: 4.5, rest: 7, swim: 9 }[this.clip]; }
    const dx = this.home[0] - this.pos.x, dz = this.home[1] - this.pos.z; this.goal = Math.hypot(dx, dz) > 24 ? Math.atan2(dx, dz) : this.head + S(U.uTime.value * .31 + this.seed) * .7; if (this.prey2 != null) this.goal = this.prey2; const sp = { rest: 0, swim: 3.6, submerge: 5, breach: 4 }[this.clip] * this.haste; this.v = lerp(this.v || 0, sp, dt * 2.5); this.face(this.goal, dt, (this.prey2 != null ? 1.5 : .55) * Math.min(1, this.v / 2)); this.pos.x += S(this.head) * this.v * dt; this.pos.z += C(this.head) * this.v * dt; }
  place(dt, staged, fx) {
    const c = q => this.cur[q] || 0, pos = this.pos; pos.y = height(pos.x, pos.z); normalAt(pos.x, pos.z, 3.2, vA); this.up.lerp(vA, .06).normalize(); this.g.quaternion.setFromUnitVectors(vB.set(0, 1, 0), this.up).multiply(QI.setFromAxisAngle(vB, this.head));
    if (!this.wake.parent && this.g.parent) this.g.parent.add(this.wake, this.ring);
    vF.set(S(this.head), 0, C(this.head)); vS.set(vF.z, 0, -vF.x); const puff = (x, z, n, w, v) => { const X = pos.x + vS.x * x + vF.x * z, Z = pos.z + vS.z * x + vF.z * z; fx(X, height(X, Z), Z, n, w, v); };
    if (Math.hypot(pos.x - this.G.cam.position.x, pos.z - this.G.cam.position.z) > 95) { this.wake.visible = this.ring.visible = false; this.burst = null; return; }
    // bow wave and wake
    const bow = c('bow'), deep = c('deep'), t = U.uTime.value, zo = c('z');
    if (bow > .03) this.wake.lay(pos.x, pos.z, this.head, (x, z) => { z -= zo; const X = Math.abs(x), d = lerp(2.7, 2.9, deep) - z, D = Math.max(0, d), r = .30 + lerp(.62, .34, deep) * Math.pow(D, .72), wd = .24 + .055 * D + .22 * deep * Math.exp(-D * 1.5), e = (X - r) / wd, rough = .8 + .2 * S(z * 3.1 + t * 7) + .16 * S(x * 5 + z * 6.3 + t * 4);
      const f = d < 0 ? Math.exp(-(d * d + X * X * .5) * 4.5) : 1, fade = Math.exp(-D * .17) * ss(9.6, 6.5, d); return bow * f * fade * (Math.exp(-e * e) * lerp(.80, .36, deep) * (.45 + .55 * ss(0, 1.3, D)) * rough + deep * Math.exp(-X * X * 1.9) * .42 * ss(-.8, 2, d) * ss(6.5, 2, d)) * ss(3.8, 3, X); });
    else this.wake.visible = false;
    // breach: the sand swells, then opens in a crown that falls outward
    const R = this.rings, sw = c('swell'); if (this.burst) { const [z, k, n] = this.burst; if (k) { R.t = 0; R.k = k; R.x = pos.x + vF.x * z; R.z = pos.z + vF.z * z; } puff(0, z, n, 1.25, 4.4 + k * 1.6); puff(0, z, n >> 1, .7, 7.4); this.burst = null; }
    R.t += dt; if (sw > .02) { R.x = pos.x - vF.x * 2.5; R.z = pos.z - vF.z * 2.5; this.ring.lay(R.x, R.z, this.head, (x, z) => sw * 1.05 * Math.exp(-(x * x + z * z) * .75) * (1 + .10 * S(t * 40 + x * 5) + .12 * S(x * 7 + z * 4))); if (Math.random() < .35) puff(0, -2.5, 3, 1.1, 1.8); }
    else if (R.t < 1.3) { const q = R.t / 1.3, rad = .85 + 1.5 * Math.pow(q, .6), h = R.k * 1.15 * Math.min(1, R.t / .10) * (1 - q) ** 1.7, wd = .30 + .45 * q; this.ring.lay(R.x, R.z, this.head, (x, z) => { const d = Math.hypot(x, z), g = Math.atan2(x, z), e = (d - rad) / wd; return h * Math.exp(-e * e) * (.62 + .24 * S(g * 7 + 1) + .20 * S(g * 11 + R.k * 9)) * ss(3.4, 2.7, d); }); }
    else this.ring.visible = false;
    // flippers throw sand while they dig, the chest ploughs a little
    this.dust += dt; if (this.dust > .07) { this.dust = 0; const u = c('y') < -2 || c('fl') > .3; if (!u) FLIP.forEach(([z, L], i) => { for (const s of [1, -1]) if (this.dig[i + (s > 0 ? 'L' : 'R')] > .55) puff(s * (.8 + L * .5), z - L * .45 + zo, 2, .35, lerp(3.2, 1.9, deep)); });
      if (bow > .3) { const s = Math.random() < .5 ? -1 : 1, z = lerp(1.7, 3.2, deep) - Math.random() * 1.3; puff(s * (.5 + Math.random() * .6), z + zo, 2, .25, 1.5 + deep * 1.2); }
      const pt = this.cur.pat || 0; if (pt < .25 && this.pat > .25) puff(1.9, .7, 10, .5, 1.8); this.pat = pt; }
  }
}
