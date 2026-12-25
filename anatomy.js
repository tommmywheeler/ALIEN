// Tools for making animals out of code: a hide shader with a palette per species, a mesh builder with bones, and the Animal
// class that every species shares: health, senses, finding a way round things, and blending from one pose to the next.
// Animals face +Z with +Y up. Bones rest unrotated, so a rotation of 0 is always the rest pose.
import * as T from 'three';
import { U, mat, height } from './ink.js';

const V = (x, y, z) => new T.Vector3(x, y, z), lerp = (a, b, t) => a + (b - a) * t, S = Math.sin, C = Math.cos, PI = Math.PI;
const cl = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), ss = (a, b, x) => { x = cl((x - a) / (b - a)); return x * x * (3 - 2 * x); };
const mix3 = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)], wrap = a => { a = (a + PI) % (2 * PI); return a < 0 ? a + PI : a - PI; };
// what a surface is: hide, soft belly, armour plate, bone and claw, the dark inside a mouth, glow, thin membrane
const HIDE = 0, SOFT = 1, PLATE = 2, BONE = 3, DARK = 4, GLOW = 5, FILM = 6;

// p = { hide, mark, soft, plate, edge, glow, film } colours, each [r, g, b]; pattern 0 spots, 1 stripes round the body, 2 flecks
export function hide(p, pattern = 0) {
  const c = k => ({ value: new T.Vector3(...p[k]) }), m = mat(`uniform vec3 cHide,cMark,cSoft,cPlate,cEdge,cGlow,cFilm; uniform vec4 uB; // uB: flash, hurt 0..1, dead 0..1, glow 0..2
    void main(){ vec3 n=normalize(gl_FrontFacing?vN:-vN); float k=floor(vP.x+.5), u=vP.y, v=vP.z, x=vP.w; vec3 E=normalize(cameraPosition-vW), L=normalize(uSun*vec3(.6,1.1,.6)+E*.55), r=vec3(abs(vR.x),vR.yz);
    float s=shadow(vW+uSun*.12), nz=n3(r*2.7), nf=n3(r*10.), l=dot(n,L), veins=0., glow=0., thin=0., id=vId; vec3 c=cHide;
    if(k==0.){ float w=${pattern === 1 ? 'fract(r.z*1.35+r.y*.35+(nz-.5)*1.1)+.0*x' : pattern === 2 ? 'n3(r*vec3(9.,5.,3.4))+(nz-.5)*.3' : 'n3(r*3.6+n3(r*2.)*1.4)+.06'}, e=${pattern === 1 ? 'min(w-.34,.70-w)*.5' : 'w-.60'}, b=smoothstep(-.012,.012,e+(nf-.5)*.05); c=mix(cHide,cMark,b); veins=(1.-smoothstep(.006,.02,abs(e+(nf-.5)*.05)))*.8; }
    else if(k==1.){ c=mix(cSoft,cSoft*.80,smoothstep(.5,.54,nz)); veins=(1.-smoothstep(.08,.14,abs(fract(r.z*3.2+r.y*1.4)-.5)))*.35; }
    else if(k==2.){ float e=max(u-.86+.05*sin(v*21.),abs(v-.5)*2.-.90)+(nf-.5)*.03, b=smoothstep(-.01,.01,e); c=mix(cPlate,cPlate*.72,smoothstep(.58,.61,nz+u*.12)); c=mix(c,cEdge,b); id+=b*.05; veins=max(pen(v*7.+nz,.10,8.)*.45,1.-smoothstep(.0,.03,abs(e))); }
    else if(k==3.){ c=mix(cEdge,cEdge*vec3(.70,.60,.62),smoothstep(.40,.95,1.-u)*.55+.2*step(.62,nf)); }
    else if(k==4.){ c=mix(vec3(.24,.10,.18),vec3(.46,.14,.22),smoothstep(.5,.55,nz)); }
    else if(k==5.){ glow=1.; float pu=.75+.25*sin(uTime*3.+vR.z*4.); c=mix(cGlow*.55,mix(cGlow,vec3(1.),smoothstep(.55,.95,l)*.7),cl2(uB.w*pu)); c=mix(c,vec3(.20,.14,.20),uB.z); }
    else { thin=1.; float f=abs(fract(u*5.+.02)-.5); c=mix(cFilm,cFilm*.70,smoothstep(.50,.53,nz)); veins=max(1.-smoothstep(.02,.05,f),(1.-smoothstep(0.,.05,1.-v))*.8); }
    float wd=smoothstep(.66-.20*uB.y,.70-.20*uB.y,n3(r*6.5+20.))*step(.05,uB.y)*(1.-glow); c=mix(c,vec3(.42,.70,.28),wd*.9);      // wounds bleed pale green
    float t=l+(nz-.5)*.2, sh=1.-smoothstep(.02,.07,t); if(thin>.5) sh*=.4; vec3 lo=c*vec3(.52,.44,.68), o=mix(c,lo,sh*.92); o=mix(o,c*1.08+vec3(.08,.06,.02),smoothstep(.70,.76,t)); o=mix(o,o*vec3(.58,.49,.72),(1.-s)*.75);
    float near=1.-smoothstep(20.,90.,vZ); o=mix(o,vec3(.10,.06,.16),pen(r.z*2.3+r.y*1.7+r.x*1.2+nz*.5,.24,7.)*smoothstep(.35,.6,n3(r*5.+1.))*sh*.45*near); o=mix(o,vec3(.10,.055,.15),veins*(.35+.45*near));
    if(glow>.5) o=c; o=mix(o,vec3(1.,.95,.86),uB.x*.85); o=mix(o,o*vec3(.72,.66,.74),uB.z*.6); float hz=1.-exp(-pow(vZ/620.,1.3)); o=mix(o,vec3(.78,.55,.86),hz*.8);
    put(o,(viewMatrix*vec4(n,0.)).xyz*(thin>.5?.6:1.),vZ,fract(id*.618)*.8+.1,hz); }`.replace('cl2(', 'min(1.,'), { cHide: c('hide'), cMark: c('mark'), cSoft: c('soft'), cPlate: c('plate'), cEdge: c('edge'), cGlow: c('glow'), cFilm: c('film'), uB: { value: new T.Vector4(0, 0, 0, 1) } }); return m;
}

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
    const { m = HIDE, seg = 10, n = ctrl.length * 4, x = 0, up = [0, 1, 0], pow = 1, ridge = 0, id } = o;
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
  ball(c, r, w, o = {}) { const R = Array.isArray(r) ? r : [r, r, r], P = [], F = [], A = [], { m = HIDE, a = 10, b = 7 } = o; for (let i = 0; i <= b; i++) for (let j = 0; j < a; j++) { const t = i / b * PI, g = j / a * 2 * PI; P.push([c[0] + S(t) * C(g) * R[0], c[1] + C(t) * R[1], c[2] + S(t) * S(g) * R[2]]); A.push([m, i / b, i / b, 0]); if (i < b) { const p = i * a + j, q = i * a + (j + 1) % a; F.push(p, q, p + a, q, q + a, p + a); } } this.part(P, F, i => A[i], w, o.id); }
  surf(fn, nu, nv, w, attr, id) { const P = [], F = [], A = []; for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) { P.push(fn(i / nu, j / nv)); A.push(attr(i / nu, j / nv)); if (i < nu && j < nv) { const a = i * (nv + 1) + j, b = a + nv + 1; F.push(a, a + 1, b, a + 1, b + 1, b); } } this.part(P, F, i => A[i], w, id); }
  mesh(hide = this.skin) { const g = new T.BufferGeometry(); const f = (n, a, k) => g.setAttribute(n, new T.Float32BufferAttribute(a, k)); f('position', this.p, 3); f('normal', this.n, 3); f('aP', this.a, 4); f('aId', this.d, 1); f('skinWeight', this.sw, 4); g.setAttribute('skinIndex', new T.Uint16BufferAttribute(this.si, 4)); g.setIndex(this.f);
    const m = new T.SkinnedMesh(g, hide); m.add(this.bones[0]); m.updateMatrixWorld(true); m.bind(new T.Skeleton(this.bones)); m.frustumCulled = false; m.layers.enable(1); return m; }
}
// build a creature once, then share its mesh between every copy
const built = new Map();
function cached(fn) { let c = built.get(fn); if (!c) { const B = fn(), src = B.bones; const m = B.mesh(B.skin); built.set(fn, c = { B, geo: m.geometry, par: src.map(b => src.indexOf(b.parent)), pos: src.map(b => b.position.clone()), skin: m.material }); }
  const bones = c.B.bones.map((b, i) => { const n = new T.Bone(); n.name = b.name; n.rest = b.rest; n.position.copy(c.pos[i]); return n; }); bones.forEach((b, i) => { if (c.par[i] >= 0) bones[c.par[i]].add(b); });
  return Object.assign(Object.create(c.B), { bones, mesh() { const m = new T.SkinnedMesh(c.geo, c.skin); m.add(bones[0]); m.updateMatrixWorld(true); m.bind(new T.Skeleton(bones)); m.frustumCulled = false; m.layers.enable(1); return m; } }); }


// a limb as three tapering segments on two or three bones: key+'h' at the hip, 'k' at the knee, 'a' at the ankle
function limb(B, key, parent, P, r, o = {}) {
  const n = P.length - 1, names = ['h', 'k', 'a'].slice(0, n).map((q, i) => B.bone(key + q, i ? key + 'hka'[i - 1] : parent, P[i])), m = o.m ?? HIDE;
  for (let i = 0; i < n; i++) { const a = P[i], b = P[i + 1], q = r[i], e = r[i + 1]; B.tube([{ p: a, r: q * .85 }, { p: mix3(a, b, .22), r: q * 1.08 }, { p: mix3(a, b, .6), r: lerp(q, e, .75) }, { p: b, r: e }], names[i], { m: i === n - 1 && o.tip !== undefined ? o.tip : m, seg: o.seg ?? 9, n: 9 }); if (i) B.ball(a, q * 1.12, names[i], { m: o.joint ?? m, a: 9, b: 6 }); }
  return names;
}

/* ---------- the animal ---------- */
const E = new T.Euler();
class Animal {
  // static numbers every species sets: hp, body (radius), tall, speed, sight (metres), drops { resource: chance or count }
  static hp = 50; static body = 1; static tall = 1.5; static speed = 6; static sight = 32; static drops = {}; static armour = 0;
  constructor(make) {
    const b = cached(make); this.g = new T.Group(); this.m = b.mesh(); this.g.add(this.m); this.b = {}; this.r = {}; this.w = {}; for (const q of b.bones) { this.b[q.name] = q; this.r[q.name] = [0, 0, 0]; this.w[q.name] = [0, 0, 0]; } this.root = b.bones[0].name; this.lift = 0; this.liftW = 0; this.pos = this.g.position; this.hits = [];
    this.m.boundingSphere = new T.Sphere(V(0, 1, 0), this.constructor.tall * 2.2 + 2); this.m.frustumCulled = true; this.m.onBeforeRender = (r, s, c, g, mt) => { const u = mt.uniforms?.uB; if (!u) return; u.value.set(cl(this.flash * 7), this.dead ? 1 : 1 - this.hp / this.maxHp, this.dead ? ss(.3, 2, this.gone) : 0, this.glow); mt.uniformsNeedUpdate = true; };
    this.revive();
  }
  revive() { const K = this.constructor; this.hp = this.maxHp = K.hp; this.body = K.body; this.dead = false; this.gone = 0; this.flash = 0; this.state = 'idle'; this.st = 0; this.cool = 1 + Math.random(); this.head = Math.random() * 6; this.stride = Math.random() * 6; this.vy = 0; this.air = false; this.seed = Math.random() * 40; this.size = .92 + Math.random() * .2; this.g.scale.setScalar(this.size); this.glow = 1; this.turnSign = Math.random() < .5 ? 1 : -1; this.awake = false; this.rate = 10; this.side = 0; this.leap = null; this.jams = 0; this.detour = 0; for (const n in this.r) this.r[n].fill(0); this.start?.(); }
  go(s) { this.state = s; this.st = 0; }
  // ask for a pose. Bones glide towards what was last asked for; anything not asked for goes back to rest
  set(name, x = 0, y = 0, z = 0) { const w = this.w[name]; w[0] = x; w[1] = y; w[2] = z; }
  settle(dt) { const k = 1 - Math.exp(-dt * this.rate); for (const n in this.r) { const r = this.r[n], w = this.w[n]; for (let i = 0; i < 3; i++) { r[i] += (w[i] - r[i]) * k; w[i] = 0; } this.b[n].quaternion.setFromEuler(E.set(r[0], r[1], r[2], 'YXZ')); } this.lift += (this.liftW - this.lift) * k; this.liftW = 0; const q = this.b[this.root]; q.position.y = q.rest.y + this.lift; }
  turn(yaw, dt, rate) { const d = wrap(yaw - this.head), s = cl(d, -rate * dt, rate * dt); this.head += s; return Math.abs(d); }
  aim(p) { return Math.atan2(p.x - this.pos.x, p.z - this.pos.z); }
  far(p) { return Math.hypot(p.x - this.pos.x, p.z - this.pos.z); }
  shut(G, x, z) { const y = this.pos.y, r = this.body; return G.blocks.some(f => f(x, z, y)) || Math.abs(G.ground(x, z, y + .6) - y) > 1.7 || y > -200 && G.solids.some(o => !(o.w && G.touch?.on(o.x, o.z)) && Math.abs(o.x - x) < o.r + r && Math.abs(o.z - z) < o.r + r && Math.hypot(o.x - x, o.z - z) < o.r + r * .7); }
  // walk towards a heading, feeling a little way ahead and turning along walls. They are not clever: a corner can hold them up
  walk(G, yaw, speed, dt, rate = 4) {
    // going nowhere? Try another way for a moment, and after a few tries jump over whatever it is
    if ((this.prog = (this.prog ?? .8) - dt) < 0) { const moved = Math.hypot(this.pos.x - (this.ox ?? 1e9), this.pos.z - (this.oz ?? 1e9)); this.ox = this.pos.x; this.oz = this.pos.z; this.prog = .8; if (moved < speed * .2) { this.jams = (this.jams || 0) + 1; this.turnSign = Math.random() < .5 ? 1 : -1; this.detour = 1.3; this.way = (1 + Math.random() * 1.6) * this.turnSign; if (this.jams > 2) this.hop(G, yaw); } else if (moved < 1e8) this.jams = Math.max(0, (this.jams || 0) - .5); }
    if (this.detour > 0) { this.detour -= dt; yaw += this.way; }
    if ((this.feel = (this.feel || 0) - dt) < 0) { this.feel = .16; const ahead = this.body + .7 + speed * .12, clear = a => !this.shut(G, this.pos.x + S(a) * ahead, this.pos.z + C(a) * ahead); this.veer = null; if (!clear(yaw)) for (const a of [.5, 1, 1.6, 2.3]) { if (clear(yaw + a * this.turnSign)) { this.veer = a * this.turnSign; break; } if (clear(yaw - a * this.turnSign)) { this.turnSign *= -1; this.veer = a * this.turnSign; break; } } }
    this.turn(yaw + (this.veer || 0), dt, rate); const x = this.pos.x + S(this.head) * speed * dt, z = this.pos.z + C(this.head) * speed * dt; this.stride += speed * dt; this.pace = speed; if (this.shut(G, x, z)) { if (!this.shut(G, x, this.pos.z)) this.pos.x = x; else if (!this.shut(G, this.pos.x, z)) this.pos.z = z; else return false; return true; } this.pos.x = x; this.pos.z = z; return true;
  }
  hop(G, yaw) { if (this.pos.y < -200) return; for (const d of [3, 5, 7, 9, 12]) for (const a of [0, .5, -.5, 1, -1, 1.6, -1.6, 2.4, -2.4, 3.1]) { const x = this.pos.x + S(yaw + a) * d, z = this.pos.z + C(yaw + a) * d, g = G.ground(x, z, Math.max(this.pos.y + 1.5, G.height(x, z) + 1.5)); if (G.blocks.some(f => f(x, z, g)) || G.solids.some(o => !(o.w && G.touch?.on(o.x, o.z)) && Math.hypot(o.x - x, o.z - z) < o.r + this.body)) continue; this.jams = 0; this.leap = { x0: this.pos.x, y0: this.pos.y, z0: this.pos.z, x, y: g, z, t: 0, T: .35 + d * .05 }; this.head = yaw + a; return; } }
  // in the middle of such a jump nothing else happens
  leaping(dt) { const l = this.leap; if (!l) return false; l.t += dt; const k = Math.min(1, l.t / l.T); this.pos.set(lerp(l.x0, l.x, k), lerp(l.y0, l.y, k) + S(k * PI) * (1.2 + l.T * 1.6), lerp(l.z0, l.z, k)); this.pace = 4; if (k >= 1) { this.leap = null; this.vy = 0; } return true; }
  // stay out of each other's way
  crowd(G) { for (const o of G.beasts) if (o !== this && !o.dead && !o.constructor.flies && !this.constructor.flies) { const x = this.pos.x - o.pos.x, z = this.pos.z - o.pos.z, r = (o.body + this.body) * .9, d = Math.hypot(x, z); if (d < r && d > .01) { const nx = this.pos.x + x / d * (r - d) * .4, nz = this.pos.z + z / d * (r - d) * .4; if (!this.shut(G, nx, nz)) { this.pos.x = nx; this.pos.z = nz; } } } }
  fall(G, dt) { const y = G.ground(this.pos.x, this.pos.z, this.pos.y + .7); if (this.air || this.pos.y > y + .7) { this.vy -= 17 * dt; this.pos.y += this.vy * dt; if (this.pos.y <= y) { this.pos.y = y; this.vy = 0; if (this.air) { this.air = false; this.land?.(G); } } } else this.pos.y += (y - this.pos.y) * Math.min(1, dt * 14); }
  hit(n, G, weak) { if (this.dead) return false; this.hp -= n * (weak ? 2 : 1 - this.constructor.armour * (this.soft ? 0 : 1)); this.flash = .14; this.rouse(G); this.onHit?.(G, n, weak); if (this.hp > 0) { this.cry(G, .5); return false; } this.dead = true; this.gone = 0; this.vy = 0; this.cry(G, 1.4, .6); this.die?.(G); G.killed?.(this); return true; }
  rouse(G) { if (this.awake || this.dead) return; this.awake = true; this.onWake?.(G); }
  // hit shapes in the world. Species fill them in with put(bone, offset, radius, weak)
  put(name, x, y, z, r, weak = false) { const s = this.hits[this.nh] ??= {}, e = this.b[name].matrixWorld.elements; s.x = e[0] * x + e[4] * y + e[8] * z + e[12]; s.y = e[1] * x + e[5] * y + e[9] * z + e[13]; s.z = e[2] * x + e[6] * y + e[10] * z + e[14]; s.r = r * this.size; s.weak = weak; this.nh++; }
  spheres() { this.nh = 0; this.shape(); this.hits.length = this.nh; return this.hits; }
  say(G, f, reach = 80) { const a = 1 - this.far(G.me.p) / reach; if (a > .06) f(G.snd, a * a); }
  cry(G, loud = 1, pitch = 1) { const [f, d, w] = this.constructor.voice || [300, .3, 'sawtooth']; this.say(G, (s, v) => { s.tone(f * pitch * (.9 + Math.random() * .2), d, .13 * v * loud, w, f * pitch * .45, .02); s.noise(d, f * 5, f * 1.5, .16 * v * loud, 'bandpass', 2.5, .02); }); }
  // one bite or blow, if you are in front and within reach
  strike(G, reach, dmg, push = 6, wide = 1) { const p = G.me.p, d = this.far(p); if (d < reach + this.body && Math.abs(wrap(this.aim(p) - this.head)) < wide && Math.abs(p.y - this.pos.y) < this.constructor.tall + 1) { G.hurt(dmg * (G.mount ? .45 : 1), this.pos, G.mount ? 0 : push); return true; } return false; }
}
export { T, U, height, V, lerp, S, C, PI, cl, ss, mix3, wrap, HIDE, SOFT, PLATE, BONE, DARK, GLOW, FILM, Build, limb, cached, Animal };
