// Shared creature kit: skin shader, mesh builder, and the Beast base class that plays clips.
// Each alien lives in its own file: one skinned mesh built in code, plus the clips that move its bones.
// Creatures face +Z with +Y up. Bones rest unrotated, so a rotation of 0 is always the rest pose.
import * as T from 'three';
import { U, mat, height, normalAt } from './ink.js';
import { Animal } from './anatomy.js';

const V = (x, y, z) => new T.Vector3(x, y, z), lerp = (a, b, t) => a + (b - a) * t, S = Math.sin, C = Math.cos, PI = Math.PI;
const cl = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), ss = (a, b, x) => { x = cl((x - a) / (b - a)); return x * x * (3 - 2 * x); };
const mix3 = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
const M = { BONE: 0, CARA: 1, PLATE: 2, HEAD: 3, DISC: 4, WING: 5, DARK: 6, GLOW: 7, BAND: 8, FLIP: 9, SAIL: 10, LEAF: 11, LIMB: 12 };

// extra = GLSL run after the built-in skins: use it for new skin numbers from 20 up, e.g. 'if(k==20.){ c=...; }'
export const skin = (extra = '') => mat(/* glsl */`uniform vec4 uB; // flash, hurt, dead
float line(float d){ float f=fwidth(d)+1e-5; return 1.-smoothstep(f*.5*uPx,f*1.5*uPx,abs(d)); }
void main(){
  vec3 n=normalize(gl_FrontFacing?vN:-vN); float k=floor(vP.x+.5), u=vP.y, v=vP.z, x=vP.w;
  vec3 V=normalize(cameraPosition-vW), L=normalize(uSun*vec3(.55,1.15,.55)+V*.62);   // comic key light: always reads the form
  vec3 r=vec3(abs(vR.x),vR.yz); float l=dot(n,L), s=shadow(vW+uSun*.12), nz=n3(r*3.1), nf=n3(r*11.);
  vec3 bone=vec3(.925,.805,.62), navy=vec3(.285,.245,.395), red=vec3(.80,.325,.275), dark=vec3(.20,.165,.28), mem=vec3(.93,.44,.385);
  vec3 c=bone; float id=vId, veins=0., glow=0., thin=0.;
  float wv=n3(r*vec3(3.9,3.9,2.7)+n3(r*3.1)*1.7);
  float bs=.575+.12*(k==1.?x:0.), blot=smoothstep(bs-.01,bs+.01,wv);
  if(k==1.) { c=mix(navy,red,blot); id+=blot*.04; veins=line(wv-bs); }
  else if(k==2.){ // armour band: navy top, flame-shaped red edge, bone rim
    float w=v+u*.30+(n2(vec2(v*5.+id*9.,u*3.))-.5)*.55, m=smoothstep(.64,.665,w+(nz-.5)*.35); m*=1.-smoothstep(.62,.64,n3(r*4.+3.))*.9;
    c=mix(navy,red,m); veins=line(w+(nz-.5)*.35-.65); float q=max(u-.80-.05*sin(v*23.),(v-.93)*1.5); float b=smoothstep(-.004,.012,q); c=mix(c,bone,b); id+=b*.05; }
  else if(k==3.){ float st=sin(v*9.5+n2(vec2(u*5.,v*3.))*3.2-u*2.6), m=smoothstep(.36,.46,st+(nf-.5)*.35)*smoothstep(.02,.16,u)*(1.-smoothstep(.74,.9,u)); c=mix(navy,red,m);
    float q=max(v-.76+.03*sin(u*40.)*x-.10*u,max(.07-u-.05*(1.-v),u-.90)); q=max(q,(.10-v)*step(.52,u)*.9); float b=smoothstep(-.004,.012,q); c=mix(c,bone,b); id+=b*.05; }
  else if(k==4.){ float d=length(vec2(u+.42,(v+.30)*1.15)), st=sin(d*8.2+(n3(r*1.5+5.)-.5)*5.2+(nz-.5)*1.3+2.4), m=smoothstep(.05,.14,st); c=mix(navy,red,m*(1.-smoothstep(.90,.95,length(vec2(u,v))))); veins=line(st-.1); }
  else if(k==5.){ thin=1.; float a=u*7.+.5; c=mem; float mo=n3(vec3(r.x*1.1,r.z*1.5,2.)+n3(r*1.7)*1.1); c=mix(c,vec3(.80,.32,.36),smoothstep(.50,.52,mo)*(1.-smoothstep(.585,.605,mo))*.85); c=mix(c,vec3(.45,.24,.38),(1.-smoothstep(0.,.26,v+(nz-.5)*.2))*.75);
    c=mix(c,vec3(.97,.53,.44),smoothstep(.62,.95,v)*.6); veins=max(ln(a,.05)*.75*smoothstep(.12,.3,v),pen(u*30.+nz*2.,.12,9.)*.30*smoothstep(.45,.55,nf)); }
  else if(k==6.) c=dark;
  else if(k==7.){ glow=1.; c=vec3(1.,.55,.10); }
  else if(k==8.){ float q=fract(u*x), b=smoothstep(.40,.42,q); c=mix(bone,mix(navy,red,step(.5,fract(u*x*.5))),b); c=mix(c,c*.6,smoothstep(.6,.7,v)*.8); }
  else if(k==9.){ float m=smoothstep(.36,.42,u*.75+(n2(vec2(v*9.,u*2.2))-.5)*.85+v*.16); c=mix(navy,red*vec3(1.,1.1,1.1),m); c=mix(c,navy,smoothstep(.55,.62,n2(vec2(v*13.+u*3.,u*2.)))*m); veins=pen(v*3.2+u*1.6,.13,12.)*.65; float b=smoothstep(.60,.615,v*1.0+.04*sin(u*30.)); c=mix(c,bone,b); id+=b*(.05+floor(u*11.)*.03); }
  else if(k==10.){ thin=1.; c=mix(vec3(.83,.29,.29),vec3(.90,.42,.36),v); c=mix(c,vec3(.66,.20,.28),smoothstep(.55,.58,n3(r*vec3(3.,1.8,3.)))*.8); veins=max(pen(u*7.+nz*.8,.12,11.)*.55,0.); float b=smoothstep(.865,.88,v+.03*nz); c=mix(c,bone,b); id+=b*.05; }
  else if(k==11.){ c=mix(mem,vec3(.80,.33,.38),smoothstep(.5,.54,nz)*.7); veins=max(ln(abs(v)*2.5-u*5.,.09)*.7,1.-smoothstep(.02,.06,abs(v))); }
  else if(k==12.){ float b=smoothstep(.47,.49,n3(r*vec3(4.5,2.6,4.5)+7.)+(v-.5)*.35); c=mix(navy*1.05,bone,1.-b); id+=b*.04; }
  ${extra}
  bool isB=c.r>.88&&c.g>.7;
  float t=l+(nz-.5)*.22; float sh=1.-smoothstep(.02,.07,t), ha=(1.-smoothstep(.20,.42,t))*(1.-sh);
  if(thin>.5){ float back=smoothstep(-.1,.3,dot(-n,uSun)); c*=.92+.12*back; sh*=.35; ha*=.5; }
  vec3 lo=c*vec3(.55,.46,.66); if(isB) lo=vec3(.66,.49,.47);
  vec3 o=mix(c,lo,sh*.9); o=mix(o,mix(c*1.10+vec3(.05,.035,.03),vec3(1.,.93,.76),isB?.7:.0),smoothstep(.70,.76,t));
  o=mix(o,o*vec3(.60,.50,.72),(1.-s)*.75);
  float near=1.-smoothstep(25.,120.,vZ);
  float h=pen(r.z*2.1+r.y*1.5+r.x*1.2+nz*.45,.26,6.5)*smoothstep(.35,.6,n3(r*5.+1.)); o=mix(o,vec3(.10,.06,.16),h*(sh*.42+ha*.34)*near);
  float cr=abs(n3(r*5.2+9.)-.5); o=mix(o,o*.45,(1.-smoothstep(0.,.012+fwidth(cr),cr))*.5*near*(1.-thin)*(1.-glow)*step(.42,nf));
  o=mix(o,vec3(.11,.06,.16),veins*(.35+.4*near));
  if(glow>.5) o=mix(vec3(.98,.42,.06),vec3(1.,.88,.35),smoothstep(.45,.85,l));
  o=mix(o,vec3(1.,.95,.86),uB.x*.85); o=mix(o,o*vec3(.72,.66,.74),uB.z*.6);
  float hz=1.-exp(-pow(vZ/520.,1.3)); o=mix(o,vec3(.80,.55,.86),hz*.85);
  put(o,(viewMatrix*vec4(n,0.)).xyz*(thin>.5?.5:1.),vZ,fract(id*.618)+.1,hz);
}`, { uB: { value: new T.Vector4(0, 0, 0, 1) } });

const base = skin();

/* ---------- mesh builder ---------- */
class Build {
  constructor() { this.bones = []; this.ix = {}; this.p = []; this.n = []; this.a = []; this.d = []; this.si = []; this.sw = []; this.f = []; this.id = 1; }
  bone(name, parent, at) { const b = new T.Bone(), i = this.bones.length; b.name = name; b.rest = V(...at); if (parent) { const q = this.bones[this.ix[parent]]; q.add(b); b.position.copy(b.rest).sub(q.rest); } else b.position.copy(b.rest); this.ix[name] = i; this.bones.push(b); return name; }
  part(P, F, A, w, id = this.id += 1.37) {     // P points, F triangles, A(i) -> [mat,u,v,x], w = bone name or fn(point)->[[bone,weight]..]
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P.flat(), 3)); g.setIndex(F); g.computeVertexNormals();
    const o = this.p.length / 3; this.p.push(...P.flat()); this.n.push(...g.attributes.normal.array);
    P.forEach((q, i) => { this.a.push(...A(i)); this.d.push(id); let W = typeof w === 'string' ? [[w, 1]] : w(q, i); const s = W.reduce((t, e) => t + e[1], 0) || 1; for (let k = 0; k < 4; k++) { this.si.push(W[k] ? this.ix[W[k][0]] : 0); this.sw.push(W[k] ? W[k][1] / s : 0); } });
    for (const i of F) this.f.push(i + o);
  }
  // tube through control points {p:[x,y,z], r:[side,up] or number}
  tube(ctrl, w, o = {}) {
    const { m = M.BONE, seg = 10, n = ctrl.length * 4, x = 0, up = [0, 1, 0], pow = 1, ridge = 0, id } = o;
    const cv = new T.CatmullRomCurve3(ctrl.map(c => V(...c.p)), false, 'centripetal'), P = [], F = [], A = [], R = ctrl.map(c => Array.isArray(c.r) ? c.r : [c.r, c.r]);
    for (let i = 0; i <= n; i++) {
      const u = i / n, q = cv.getPoint(u), t = cv.getTangent(u), sd = V(...up).cross(t).normalize(), uv = t.clone().cross(sd).normalize(), f = u * (ctrl.length - 1), k = Math.min(ctrl.length - 2, Math.floor(f)), e = ss(0, 1, f - k), rx = lerp(R[k][0], R[k + 1][0], e), ry = lerp(R[k][1], R[k + 1][1], e);
      for (let j = 0; j < seg; j++) { const a = j / seg * 2 * PI, sa = S(a), ca = C(a), g = b => Math.sign(b) * Math.abs(b) ** pow, rr = 1 + ridge * Math.max(0, ca) ** 8;
        P.push([q.x + sd.x * g(sa) * rx + uv.x * g(ca) * ry * rr, q.y + sd.y * g(sa) * rx + uv.y * g(ca) * ry * rr, q.z + sd.z * g(sa) * rx + uv.z * g(ca) * ry * rr]); A.push([m, u, Math.min(j, seg - j) / seg * 2, x]);
        if (i < n) { const a = i * seg + j, b = i * seg + (j + 1) % seg; F.push(a, b, a + seg, b, b + seg, a + seg); } }
    }
    for (const e of [0, n]) { const c = P.length, q = cv.getPoint(e / n); P.push([q.x, q.y, q.z]); A.push([m, e / n, .5, x]); for (let j = 0; j < seg; j++) { const a = e * seg + j, b = e * seg + (j + 1) % seg; e ? F.push(a, b, c) : F.push(b, a, c); } }
    this.part(P, F, i => A[i], w, id);
  }
  spike(a, b, r, w, o = {}) { const { bend = [0, 0, 0], flat = 1, n = 5 } = o, md = mix3(a, b, .5).map((q, i) => q + bend[i]); this.tube([{ p: a, r: [r * flat, r] }, { p: md, r: [r * .62 * flat, r * .62] }, { p: b, r: .004 }], w, { seg: 6, n, ...o }); }
  ball(c, r, w, o = {}) { const R = Array.isArray(r) ? r : [r, r, r], P = [], F = [], A = [], { m = M.BONE, a = 10, b = 7 } = o; for (let i = 0; i <= b; i++) for (let j = 0; j < a; j++) { const t = i / b * PI, g = j / a * 2 * PI; P.push([c[0] + S(t) * C(g) * R[0], c[1] + C(t) * R[1], c[2] + S(t) * S(g) * R[2]]); A.push([m, i / b, i / b, 0]); if (i < b) { const p = i * a + j, q = i * a + (j + 1) % a; F.push(p, q, p + a, q, q + a, p + a); } } this.part(P, F, i => A[i], w, o.id); }
  surf(fn, nu, nv, w, attr, id) { const P = [], F = [], A = []; for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) { P.push(fn(i / nu, j / nv)); A.push(attr(i / nu, j / nv)); if (i < nu && j < nv) { const a = i * (nv + 1) + j, b = a + nv + 1; F.push(a, a + 1, b, a + 1, b + 1, b); } } this.part(P, F, i => A[i], w, id); }
  // the wedge head all three share: striped shell, bone rim, dark mouth with a row of ember teeth
  head(o) {
    const { at, L, W, H, crest = 0, lift = 0, corner = .2, droop = .12, pitch = 0, b = 'head', j = 'jaw', beads = 9 } = o, c = C(pitch), s = S(pitch), G = (x, y, z) => [at[0] + x, at[1] + y * c - z * s, at[2] + y * s + z * c];
    const wd = q => W * Math.pow(1 - q, .82) * (1 + .10 * S(q * PI)) + .006, hg = q => H * Math.pow(1 - q, .85) * (1 + .22 * S(Math.min(1, q * 1.6) * PI)) + .012, dr = q => -droop * L * q * q;
    const zb = a => -crest * Math.pow(1 - a, 2.4) - corner * a ** 3.5;
    const shell = (q, v) => { const a = v * 2 - 1, A = Math.abs(a), z = lerp(zb(A), L, q), f = (1 - q) ** 2; const fl = 1 + .13 * ss(.72, 1, A) * (1 - q); return G(wd(q) * S(a * PI / 2) * fl, dr(q) + hg(q) * Math.pow(C(a * PI / 2) + 1e-6, .92) + hg(q) * .20 * Math.max(0, 1 - A * 5) + lift * Math.pow(1 - A, 3) * f - .10 * H * ss(.8, 1, A), z); };
    this.surf(shell, 30, 26, b, (q, v) => [M.HEAD, q, Math.abs(v * 2 - 1), 1]);
    const inn = (q, v) => { const a = v * 2 - 1; const p = lerp(-corner * .6 * Math.abs(a) ** 3, L * .985, q); return G(wd(q) * a * .97, dr(q) - .02 * H + hg(q) * .10 * (1 - a * a), p); };
    this.surf(inn, 14, 6, b, () => [M.DARK, 0, 0, 0]);
    this.tube([0, .3, .6, .93].map(q => ({ p: G(0, dr(q) - H * .22 * (1 - q), L * q), r: [wd(q) * .84, H * .36 * (1 - q) + .008] })), b, { m: M.DARK, seg: 12 });
    for (const e of [-1, 1]) for (let i = 0; i < beads; i++) { const q = .10 + .62 * i / (beads - 1), r = (L * .012 + H * .032) * (1.12 - q * .85); this.ball(G(e * (wd(q) * .86), dr(q) - H * .25 * (1 - q * .75), L * q), [r, r * 1.15, r * 1.2], b, { m: M.GLOW, a: 7, b: 5, id: 3 }); }
    this.tube([-.04, .25, .55, .90].map((q, i) => ({ p: G(0, dr(q) - H * .66 * (1 - q * .88), L * q), r: [wd(Math.max(0, q)) * [.80, .84, .82, .55][i], H * [.27, .24, .15, .03][i]] })), j, { m: M.DARK, seg: 14, n: 14 });
    for (const e of [-1, 1]) { this.tube([-.10, .04, .16].map((q, i) => ({ p: G(e * W * .72, -H * .46, L * q), r: [W * .20, H * [.36, .40, .12][i]] })), j, { m: M.BONE, seg: 8, n: 6 }); }
    for (let i = 0; i < 3; i++) { const q = .12 + i * .2, y = dr(q) + hg(q) * 1.12; this.spike(G(0, y, L * q), G(0, y + H * .22 * (1 - q), L * (q - .13)), H * .10, b, { flat: .5 }); }
    this.G = G;
  }
  mesh(hide = base) { const g = new T.BufferGeometry(); const f = (n, a, k) => g.setAttribute(n, new T.Float32BufferAttribute(a, k)); f('position', this.p, 3); f('normal', this.n, 3); f('aP', this.a, 4); f('aId', this.d, 1); f('skinWeight', this.sw, 4); g.setAttribute('skinIndex', new T.Uint16BufferAttribute(this.si, 4)); g.setIndex(this.f);
    const m = new T.SkinnedMesh(g, hide); m.add(this.bones[0]); m.updateMatrixWorld(true); m.bind(new T.Skeleton(this.bones)); m.frustumCulled = false; m.layers.enable(1); return m; }
}
// weight helper: blend along an axis through a chain of bones placed at stops
const chain = (names, stops, axis, soft = .5) => p => { const x = axis(p); let i = 0; while (i < stops.length - 1 && (stops[i + 1] - x) * Math.sign(stops[1] - stops[0]) <= 0) i++; const W = [[names[i], 1]]; if (i < stops.length - 1) { const t = (x - stops[i]) / (stops[i + 1] - stops[i]); const k = ss(1 - soft, 1, t) * .5; if (k > 0) { W[0][1] = 1 - k; W.push([names[i + 1], k]); } } if (i > 0) { const t = (x - stops[i]) / ((stops[i + 1] ?? stops[i] + (stops[i] - stops[i - 1])) - stops[i]); const k = (1 - ss(0, soft, t)) * .5; if (k > 0) { W[0][1] -= k; W.push([names[i - 1], k]); } } return W; };
function foot(B, a, w, s, toes = 3, yaw = 0) { for (let i = 0; i < toes; i++) { const g = yaw + (i - (toes - 1) / 2) * .62, d = [S(g), 0, C(g)], e = [a[0] + d[0] * s, a[1] - s * .42, a[2] + d[2] * s]; B.tube([{ p: a, r: s * .17 }, { p: [a[0] + d[0] * s * .55, a[1] - s * .06, a[2] + d[2] * s * .55], r: s * .15 }, { p: e, r: s * .10 }], w, { m: M.DARK, seg: 6, n: 6 }); B.spike(e, [e[0] + d[0] * s * .42, e[1] - s * .16, e[2] + d[2] * s * .42], s * .11, w, { bend: [0, s * .07, 0], n: 4 }); } }

/* ---------- clips and behaviour ---------- */
const E = new T.Euler(), Q = new T.Quaternion(), Q2 = new T.Quaternion(), QI = new T.Quaternion();
// a lighter copy of a model for when it is far off: points close together become one
const light = new Map(); function lighter(g, q = .15) {
  let o = light.get(g); if (o) return o; const P = g.attributes.position.array, N = g.attributes.normal.array, I = g.index.array, D = g.attributes.aId.array, seen = new Map(), to = new Uint32Array(P.length / 3), F = [];
  for (let i = 0; i < to.length; i++) { const key = Math.round(P[i * 3] / q) + ',' + Math.round(P[i * 3 + 1] / q) + ',' + Math.round(P[i * 3 + 2] / q) + ',' + D[i].toFixed(1) + (N[i * 3 + 1] > 0); if (!seen.has(key)) seen.set(key, i); to[i] = seen.get(key); }
  for (let i = 0; i < I.length; i += 3) { const a = to[I[i]], b = to[I[i + 1]], c = to[I[i + 2]]; if (a !== b && b !== c && a !== c) F.push(a, b, c); }
  o = new T.BufferGeometry(); for (const n in g.attributes) o.setAttribute(n, g.attributes[n]); o.setIndex(F); light.set(g, o); return o;
}
// Beast sits on top of Animal, so these can be shot, chased and fought like every other animal here, but they keep their own way of moving.
// They mind their own business until somebody hurts them.
class Beast extends Animal {
  constructor(make) { super(make); this.names = Object.keys(this.b); this.own = true; this.full = this.m.geometry; this.lite = lighter(this.full); }
  revive() { super.revive(); this.size = .9 + Math.random() * .25; this.g.scale.setScalar(this.size); this.cur = {}; this.clip = this.constructor.first; this.t = 0; this.k = 1; this.from = {}; this.haste = 1; this.stung = false; this.tip = 0; this.next = 1 + Math.random() * 4; this.m.rotation.set(0, 0, 0); this.m.position.set(0, 0, 0); }
  hit(n, G, weak) { this.stung = true; return super.hit(n, G, weak); }
  rouse(G) { if (this.stung) super.rouse(G); }
  settle() { } hop() { }
  fall(G, dt) { if (this.dead) this.pos.y += (height(this.pos.x, this.pos.z) - this.pos.y) * Math.min(1, dt * 6); }
  // one frame of movement, taken back if it would go into something
  go_on(dt, G, at) { const x = this.pos.x, z = this.pos.z; this.steer(dt, at); if ((this.pos.x !== x || this.pos.z !== z) && this.shut(G, this.pos.x, this.pos.z)) { this.pos.x = x; this.pos.z = z; this.head += this.turnSign * dt * 2.5; this.goal = this.head; if (Math.random() < dt * .4) this.turnSign *= -1; } }
  rest(dt, G) { this.haste = 1; if (this.stung && !this.awake) this.stung = false; this.go_on(dt, G, { x: this.home[0], z: this.home[1] }); }
  // does this bone touch whoever it is after?
  bite(G, bone, r, dmg, push) { const e = this.b[bone].matrixWorld.elements, p = G.me.p; if (Math.hypot(e[12] - p.x, e[14] - p.z) < r && Math.abs(e[13] - p.y - .9) < r + .6) { G.hurt(dmg * (G.mount ? .45 : 1), this.pos, G.mount ? 0 : push); return true; } return false; }
  pose(dt) { const far = this.far(this.G.cam.position), g = far > (this.m.geometry === this.lite ? 30 : 34) ? this.lite : this.full; if (this.m.geometry !== g) this.m.geometry = g; if (this.dead) { this.tip = Math.min(1, this.tip + dt * 1.5); return this.topple(ss(0, 1, this.tip), dt); } this.clipOn(dt * this.haste); this.place(dt, false, this.G.fx); this.apply(U.uTime.value + this.seed, dt); }
  topple(k) { this.m.rotation.z = 1.35 * k * this.turnSign; this.m.position.y = -.25 * k; }
  play(c) { if (c === this.clip) return; this.from = { ...this.cur }; this.clip = c; this.t = 0; this.k = 0; }
  // a clip fills P with channels; channels fade from the previous clip over .35 s
  clipOn(dt) { this.t += dt; this.k = Math.min(1, this.k + dt / .35); const P = {}, n = (a, v) => P[a] = v; this.clips[this.clip].call(this, this.t, n, U.uTime.value + this.seed); const e = ss(0, 1, this.k); for (const c of new Set([...Object.keys(P), ...Object.keys(this.from)])) this.cur[c] = lerp(this.from[c] ?? 0, P[c] ?? 0, this.k < 1 ? e : 1); if (this.k >= 1) { this.from = {}; this.cur = P; } }
  rot(name, x = 0, y = 0, z = 0) { this.b[name].quaternion.setFromEuler(E.set(x, y, z)); }
  face(yaw, dt, rate = 2) { let d = (yaw - this.head + PI) % (2 * PI); if (d < 0) d += 2 * PI; d -= PI; const s = cl(d, -rate * dt, rate * dt); this.head += s; return s / Math.max(dt, .001); }
}


export { T, U, height, normalAt, V, lerp, S, C, PI, cl, ss, mix3, M, Build, chain, foot, Beast, E, Q, Q2, QI };
