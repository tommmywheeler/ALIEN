// Dead machines of the old civilisation: six kinds, each a gutted frame plus parts that come off.
//   machines()        -> Group with .list (machine groups), .solids ({x,z,r}) and .update(t). Shapes are only made when you come near.
//   strip(machine, i) -> pops part i off, drops it on the sand, returns its resource (null if already taken)
// Every machine: userData = { machine, parts:[{ name, resource, mesh, stripped }] }.
// To save draw calls, the frames, sand drifts and litter of machines that lie close together are one mesh.
import * as T from 'three';
import { U, VERT, mat, height, normalAt } from './ink.js';
import { SITES } from './sites.js';
import { pitGround } from './world.js';

const S = Math.sin, C = Math.cos, PI = Math.PI, V = (x, y, z) => new T.Vector3(x, y, z), lerp = (a, b, t) => a + (b - a) * t, cl = x => Math.min(1, Math.max(0, x));
// where the baked dune shadows are centred. They follow the player (world.js moves them)
U.uDunB = { value: null }; U.uDunC = { value: new T.Vector2() };
export const DUNSH = `uniform sampler2D uDunB; uniform vec2 uDunC;\nfloat dunSh(vec2 p){ vec2 q=(p-uDunC)/1600.; float e=max(abs(q.x),abs(q.y)); return mix(texture(uDunB,q+.5).r,1.,smoothstep(.46,.498,e)); }\n`;
let seed = 41; export const seedIO = v => v === undefined ? seed : (seed = v); const rnd = (a = 0, b = 1) => { seed = seed * 16807 % 2147483647; return a + (b - a) * seed / 2147483647; };
export const SHELL = 0, DARK = 1, CABLE = 2, BOARD = 3, GLOW = 4, LENS = 5, VENT = 6, SAND = 7, GOLD = 8, TANK = 9, FLOOR = 10, PANE = 11, BONE = 12, CLOTH = 13;
export const CYAN = 0, AMBER = 1;

/* ---------- surface ---------- */
// aP = kind, u, v (metres over the surface), w (cable: how far it sways; glow: 0 cyan, 1 amber)
const skinSrc = DUNSH + /* glsl */`
float band(float d,float w){ float f=fwidth(d)+1e-5; return 1.-smoothstep(w,w+f*uPx,abs(d)); }
void main(){
  vec3 n=normalize(gl_FrontFacing?vN:-vN); float k=floor(vP.x+.5), u=vP.y, v=vP.z, sd=fract(vId*7.13), id=fract(vId*.618)+.1;
  float hz=1.-exp(-pow(vZ/520.,1.3)), far=1.-smoothstep(25.,140.,vZ), s=shadow(vW+n*.10+uSun*.06), sun=dot(n,uSun);
  if(k==7.){ // drifted sand, coloured like the dunes so the join disappears
    vec2 p=vW.xz; float e=clamp(vZ*.0035,.10,1.6); n=normalize(mix(n,normalize(vec3(dune(p-vec2(e,0))-dune(p+vec2(e,0)),2.*e,dune(p-vec2(0,e))-dune(p+vec2(0,e)))),smoothstep(.35,.85,v))); sun=dot(n,uSun);
    float a=dot(p,WD), b=dot(p,PD), st=n2(vec2(b*1.1+a*.12,a*.07))*.6+n2(vec2(b*3.1,a*.16+9.))*.4-.5, big=fb2(p*.022)-.5, t=sun+st*.13;
    vec3 c=mix(vec3(.80,.325,.42),vec3(.935,.465,.49),smoothstep(.22,.30,t)); c=mix(c,vec3(.965,.535,.47),smoothstep(.42,.50,t+big*.35)*.8); c=mix(c,vec3(1.,.815,.42),smoothstep(.53,.56,t+big*.12));
    float dk=max(1.-min(s,smoothstep(.40,.46,dunSh(p)+st*.1)),1.-smoothstep(.13,.17,t));
    float r=p.y*.62+p.x*.20+2.6*n2(p*.085)+1.1*n2(p*.27)+sin(b*.05)*2.; c=mix(c,c*vec3(.75,.6,.75),pen(r,.13,15.)*smoothstep(.3,.52,n2(vec2(r*.35,p.x*.23-p.y*.06)+3.))*(1.-dk)*.7);
    vec3 dc=mix(vec3(.33,.19,.40),vec3(.47,.25,.46),smoothstep(-.1,.16,sun)*.7+(big+.1)*.4); dc=mix(dc,vec3(.17,.09,.25),pen(b*.9+a*.10+1.2*n2(p*.16),.34,7.5)*smoothstep(.25,.6,n2(vec2(b*.7,a*.11)))*.7); dc=mix(dc,vec3(.72,.32,.45),pen(b*.9+a*.1+.5+1.2*n2(p*.16),.10,19.)*.4); c=mix(c,dc,dk); c=mix(c,vec3(.925,.565,.735),hz*.93);
    put(c,(viewMatrix*vec4(n,0.)).xyz*.75,vZ,0.,hz); return; }
  vec3 E=normalize(cameraPosition-vW), L=normalize(uSun*vec3(.7,1.1,.7)+E*.5); float l=dot(n,L), nz=n3(vR*2.3+sd*9.), nf=n3(vR*9.);
  vec3 c=vec3(.40,.275,.50), gold=vec3(1.,.80,.36); float ink=0., g=0., hot=1.;
  if(k==0.){ c=mix(vec3(.37,.25,.48),vec3(.45,.31,.55),sd);
    float jog=clamp((fract(u*.42+sd)-.5)*7.,0.,1.)*(1.-clamp((fract(u*.42+sd)-.86)*7.,0.,1.));       // thin gold inlay that steps sideways like a circuit
    float lane=fract(v*.95+jog*.22+sd*.3)-.5; g=band(lane,.014); vec2 q=vec2(fract(u*.42+sd)-.32,fract(v*.95+sd*.3)-.5)*vec2(2.38,1.05); float rr=length(q);
    g=max(g*step(.105,rr),band(rr-.105,.013)); g=max(g,1.-smoothstep(.03,.04,rr)); g*=smoothstep(.34,.42,n3(vR*.9+sd*7.));
    ink=max(band(fract(u*.55+sd*2.)-.5,.006),band(fract(v*.6+sd*5.)-.5,.006))*.7;                    // panel seams
    float chip=smoothstep(.70,.72,n3(vR*3.1+3.)); c=mix(c,vec3(.55,.36,.50),chip*.8); }
  else if(k==1.){ c=mix(vec3(.23,.155,.33),vec3(.30,.20,.38),sd); g=band(fract(u*1.6+sd)-.5,.03)*.35*step(.6,sd); }
  else if(k==2.){ c=sd<.34?vec3(.22,.15,.32):sd<.58?vec3(.76,.33,.36):sd<.80?vec3(.25,.47,.56):vec3(.80,.57,.33); ink=band(fract(u*3.2+sd)-.5,.07)*.65; hot=.4; }
  else if(k==3.){ c=vec3(.17,.17,.33); vec2 q=vec2(u,v)*8., i=floor(q), f=fract(q)-.5; float h=h1(i+sd*31.); g=h<.36?band(f.y,.09):h<.66?band(f.x,.09):h<.8?max(band(f.x+f.y,.10),0.):1.-smoothstep(.20,.26,length(f));
    float cp=step(.86,h1(floor(q/2.5)+sd*17.)); g*=1.-cp; c=mix(c,vec3(.42,.27,.47),cp); }
  else if(k==5.){ c=vec3(.13,.09,.22); float r=length(vec2(u,v)); ink=band(fract(r*3.5)-.5,.05)*.6; c=mix(c,vec3(.52,.44,.72),smoothstep(.72,.74,l)*.8); float cr=abs(n3(vR*4.+sd*5.)-.5); c=mix(c,vec3(.75,.66,.86),1.-smoothstep(.0,.012+fwidth(cr),cr)); }
  else if(k==6.){ c=vec3(.34,.23,.43); float q=fract(v*7.); c=mix(c,vec3(.11,.07,.18),smoothstep(.42,.48,q)*(1.-smoothstep(.93,.99,q))); }
  else if(k==11.){ vec2 q=vec2(u*.8,v*1.1), i=floor(q), f=fract(q)-.5; float a=h1(i+floor(sd*40.)), d=max(abs(f.x),abs(f.y)); c=mix(vec3(.12,.09,.22),vec3(.19,.15,.33),a); c=mix(c,vec3(.36,.30,.56),step(.62,fract(u*.55+v*.75+sd*3.))*step(.35,a)*.75);      // window band: dark glass, a few panes gone, one or two still lit
    float on=step(.93,a)*step(.4,h1(vec2(floor(uTime*6.),a*91.)))*step(.35,fract(uTime*.09+a*7.)); c=mix(c,vec3(.45,.86,.86),on*step(d,.40)); c=mix(c,vec3(.07,.045,.13),step(a,.2)*step(d,.42)); ink=smoothstep(.455,.47,d)*.9; hot=.25; }
  else if(k==8.) c=vec3(.86,.60,.33);
  else if(k==9.){ c=mix(vec3(.50,.36,.58),vec3(.56,.42,.62),sd); ink=band(fract(v*1.1)-.5,.012); float w=max(abs(fract(u*.5+.5)-.5)*2.-.11,abs(v-1.35)-.62);      // coolant tank with a sight glass
    c=mix(c,v<1.05+.04*sin(uTime*.7+u*9.)?vec3(.20,.66,.72):vec3(.13,.09,.22),1.-smoothstep(0.,fwidth(w)+.01,w)); ink=max(ink,band(w,.022)); g=band(fract(v*.45)-.5,.022); }
  else if(k==12.){ c=mix(vec3(.80,.62,.66),vec3(.93,.80,.72),smoothstep(.42,.5,n3(vR*.35+sd*9.))); ink=pen(u*.9+n3(vR*.5)*1.6,.12*smoothstep(.45,.7,n3(vR*.8+3.)),10.)*.7; hot=.6; }   // old bone
  else if(k==13.){ float q=fract(u*.9+sd*3.); c=sd<.4?mix(vec3(.72,.34,.42),vec3(.86,.55,.47),step(.5,q)):sd<.7?mix(vec3(.24,.42,.52),vec3(.60,.55,.66),step(.62,q)):mix(vec3(.80,.55,.36),vec3(.62,.36,.48),step(.7,q)); c*=.82+.3*n3(vR*1.3+sd*9.); ink=band(fract(u*.9+sd*3.)-.5,.008)*.6+pen(v*3.+nz*.8,.07,16.)*.4; hot=.5; }   // sun-bleached awning
  else if(k==10.){ c=mix(vec3(.34,.245,.45),vec3(.42,.31,.52),sd); vec2 q=abs(vec2(u,v)-1.15); float e=max(q.x,q.y); g=band(e-.98,.018)*step(.35,sd)+band(length(vec2(u,v)-1.15)-.5,.016)*step(.72,sd)+band(u-1.15,.014)*step(.5,length(vec2(u,v)-1.15))*step(.72,sd); ink=band(e-1.12,.02); }   // deck plate
#ifdef BIG
  if(k==0.||k==1.||k==6.) c=c*1.26+vec3(.045,.04,.065);
#endif
  float t=l+(nz-.5)*.26, sh=1.-smoothstep(.12,.18,t), ha=(1.-smoothstep(.34,.56,t))*(1.-sh);
  vec3 lo=c*vec3(.50,.44,.62)+vec3(.01,.0,.03);
#ifdef BIG
  lo=mix(lo,c,.28);
#endif
  vec3 o=mix(c,lo,sh);
  o=mix(o,c*1.18+vec3(.07,.045,.06),smoothstep(.70,.74,t)*.9);
  o=mix(o,o*vec3(.60,.54,.72),(1.-s)*.72);
#ifdef BIG
  float bn=n3(vR*.55+sd*5.)-.5, fk=n2(vec2(u*2.4+v*.5,v*.4+sd*30.))-.5; o=mix(o,vec3(.80,.55,.64),smoothstep(.40,.44,sun*s+bn*.35)*.62*min(1.,hot+.1)); o=mix(o,vec3(1.,.80,.42),smoothstep(.80,.83,sun*s+bn*.55+fk*.22)*.88*hot);
#else
  o=mix(o,vec3(1.,.80,.42),smoothstep(.62,.66,sun*s+(nz-.5)*.30)*.85*hot);
#endif
                              // low sun catches the edges gold
  o=mix(o,mix(gold*vec3(.62,.50,.62),gold,clamp(s*.5+smoothstep(.1,.5,l)*.6,0.,1.)),clamp(g,0.,1.)*(k==0.?.92:.8)*(.35+.65*far));
  o=mix(o,vec3(.10,.06,.16),ink*(.35+.45*far));
  if(far>0.){ float h=pen((vR.y*1.5+vR.x*1.1+vR.z*.7)*1.4+nz*.5,.30,7.)*smoothstep(.36,.56,n3(vR*2.2+4.)); o=mix(o,vec3(.10,.06,.16),h*(sh*.55+ha*.32+(1.-s)*.15)*far*(k==2.?.3:1.));
  if(k<1.5){ float cr=abs(n3(vR*1.7+sd*5.)-.5); o=mix(o,vec3(.12,.07,.19),(1.-smoothstep(0.,.008+fwidth(cr),cr))*.8*far*step(.52,nf*.5+nz*.5)); } }
  float du=smoothstep(.60,.66,n.y*.75+(nz-.5)*.55+(nf-.5)*.12); if(k!=5.&&k!=4.&&k!=10.){ o=mix(o,mix(vec3(.50,.25,.42),mix(vec3(.90,.45,.48),vec3(1.,.80,.44),smoothstep(.45,.55,sun)),s),du*.92); id+=du*.05; }  // sand on top
  if(k==10.){ float w=smoothstep(.50,.55,n3(vec3(vW.xz*.42,3.))*.72+n3(vec3(vW.xz*1.7,8.))*.34); vec3 sa=mix(vec3(.45,.235,.42),mix(vec3(.90,.44,.48),vec3(.97,.56,.46),smoothstep(.45,.55,sun)),s); o=mix(o,sa,w); }
  if(k==4.){ float ph=fract(vP.w*.5+sd)*40., am=step(.5,vP.w), T=uTime; float fl=.62+.38*step(.35,n2(vec2(T*7.+ph,ph))); fl*=.55+.45*smoothstep(.22,.4,n2(vec2(T*.9,ph+3.)));      // failing light
    vec3 a=mix(vec3(.14,.62,.72),vec3(.92,.45,.12),am), b=mix(vec3(.74,1.,.94),vec3(1.,.90,.50),am); if(vP.w>2.5){ a=vec3(.86,.20,.42); b=vec3(1.,.62,.76); fl=1.; } else if(vP.w>1.5){ a=vec3(.70,.10,.16); b=vec3(1.,.50,.40); } float cr2=abs(n3(vR*3.1+sd*5.)-.5), rim=1.-abs(dot(n,E));
    o=mix(a*.42,mix(a,b,smoothstep(.62,.25,rim+(nz-.5)*.5)),fl); o=mix(o,vec3(.10,.07,.18),1.-smoothstep(.012,.02+fwidth(cr2),cr2)); hz*=.6; }
  o=mix(o,vec3(.80,.55,.86),hz*.85);
  put(o,(viewMatrix*vec4(n,0.)).xyz*(k==4.?0.:1.),vZ,id,hz);
}`, sway = { vertexShader: 'uniform float uTime;\n' + VERT.replace('vW=w.xyz;', 'if(aP.x>1.5&&aP.x<2.5) w.xyz+=aP.w*vec3(sin(uTime*1.3+w.z*1.7),.25*sin(uTime*2.1+w.x),sin(uTime*.9+w.x*1.9)); vW=w.xyz;') };
// the same skin for whole towns (end = where they melt into the sky) and for the great city, which has to read from 1.5 km
export const AIR = /* glsl */`
vec3 skyAt(vec3 w){ float y=normalize(w-cameraPosition).y; vec3 c=mix(vec3(.94,.65,.90),vec3(.80,.58,.94),smoothstep(0.,.17,y)); c=mix(c,vec3(.61,.48,.92),smoothstep(.12,.40,y)); return mix(c,vec3(.46,.37,.82),smoothstep(.4,1.,y)); }
void melt(float z,float a,float b){ float f=(z-a)/(b-a); if(f>0.&&h1(floor(gl_FragCoord.xy))<f) discard; }
float cityAir(float z,float y){ return 1.-exp(-pow(z/mix(430.,980.,smoothstep(-8.,150.,y)),1.45)); }
`;
export const INST = v => v.replace('vId+=float(gl_InstanceID)*.13;', 'float q0=fract(instanceMatrix[3].x*.0137+instanceMatrix[3].z*.0071); vId+=floor(q0*32.)*.25; vR+=q0*60.;');   // each copy keeps its own wear
const airy = (src, hz, a, b) => AIR + src.replace('float hz=1.-exp(-pow(vZ/520.,1.3))', `melt(vZ,${a},${b}); float hz=${hz}`).replace('o=mix(o,vec3(.80,.55,.86),hz*.85);', 'o=mix(o,skyAt(vW),hz*.94);');
export const townSkin = mat('#define BIG\n' + airy(skinSrc, '1.-exp(-pow(vZ/470.,1.4))', '640.', '720.'), {}, sway);
export const citySkin = mat('#define BIG\n' + airy(skinSrc, 'cityAir(vZ,vW.y)', '1650.', '1950.'), {}, { vertexShader: INST(sway.vertexShader) });
export const skin = mat(skinSrc, {}, sway), bigSkin = mat('#define BIG\n' + skinSrc, {}, sway);

/* ---------- geometry kit ---------- */
export const M4 = (x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, s = 1) => new T.Matrix4().compose(V(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz)), Array.isArray(s) ? V(...s) : V(s, s, s));
// set .thin on a kit to build it with fewer sides
export class Kit {
  constructor() { this.p = []; this.n = []; this.a = []; this.d = []; this.f = []; this.base = new T.Matrix4(); }
  // take any geometry; uv = metres per uv unit
  add(g, k, { m, uv = [1, 1], w = 0, id = rnd(0, 60), raw } = {}) {
    if (m) g.applyMatrix4(m); if (!raw) g.applyMatrix4(this.base);
    const o = this.p.length / 3, q = g.attributes, N = q.position.count, ix = g.index?.array;
    for (let i = 0; i < N; i++) { this.p.push(q.position.getX(i), q.position.getY(i), q.position.getZ(i)); this.n.push(q.normal.getX(i), q.normal.getY(i), q.normal.getZ(i)); this.a.push(k, q.uv.getX(i) * uv[0], q.uv.getY(i) * uv[1], typeof w === 'function' ? w(q.uv.getX(i)) : w); this.d.push(id); }
    for (let i = 0; i < (ix ? ix.length : N); i++) this.f.push(o + (ix ? ix[i] : i)); return this;
  }
  grid(fn, nu, nv, k, o = {}) { // fn(u,v) -> Vector3
    const p = [], t = [], f = []; for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) { const q = fn(i / nu, j / nv); p.push(q.x, q.y, q.z); t.push(i / nu, j / nv); if (i < nu && j < nv) { const a = i * (nv + 1) + j, b = a + nv + 1; f.push(a, b, a + 1, a + 1, b, b + 1); } }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(t, 2)); g.setIndex(f); g.computeVertexNormals(); return this.add(g, k, o);
  }
  // a curved plate with real thickness: shell outside, dark inside, gold cut edge
  plate(fn, nu, nv, th, o = {}) {
    const e = 1e-3, inn = (u, v) => { const q = fn(u, v), U0 = Math.min(u, 1 - e), V0 = Math.min(v, 1 - e), a = fn(U0 + e, V0).sub(fn(U0, V0)), b = fn(U0, V0 + e).sub(fn(U0, V0)); return q.addScaledVector(a.cross(b).normalize(), -th); }, id = o.id ?? rnd(0, 60), { k = SHELL, ki = DARK, ...r } = o;
    this.grid(fn, nu, nv, k, { ...r, id }); this.grid(inn, nu, nv, ki, { ...r, id: id + 3 });
    for (const [f, n] of [[(t, w) => [t, 0, w], nu], [(t, w) => [t, 1, w], nu], [(t, w) => [0, t, w], nv], [(t, w) => [1, t, w], nv]]) this.grid((t, w) => { const [a, b] = f(t, w); return w < .5 ? fn(a, b) : inn(a, b); }, n, 1, GOLD, { ...r, id: id + 7 });
    return this;
  }
  // tube through points; r = number or fn(t)
  tube(pts, r, k = CABLE, { seg = 6, n = pts.length * 3, w = 0, raw, id = rnd(0, 60) } = {}) {
    if (this.thin) { if (r < .1) seg = this.thin; else seg = Math.min(seg, 7); n = Math.max(1, Math.ceil(n * .7)); }      // big scenes: slimmer pipes
    const P = pts.map(q => { const a = Array.isArray(q) ? V(...q) : q.clone(); return raw ? a : a.applyMatrix4(this.base); }), cv = new T.CatmullRomCurve3(P, false, 'centripetal'), fr = cv.computeFrenetFrames(n), L = cv.getLength(), R = typeof r === 'function' ? r : () => r, ctr = Array.from({ length: n + 1 }, (_, i) => cv.getPointAt(i / n));
    this.grid((u, v) => { const i = Math.round(u * n), a = v * 2 * PI, q = R(u); return ctr[i].clone().addScaledVector(fr.normals[i], C(a) * q).addScaledVector(fr.binormals[i], S(a) * q); }, n, seg, k, { raw: true, uv: [L, 1], w: w ? t => w * S(t * PI) : 0, id }); return this;
  }
  // slack cable: ends are in machine space, the sag always hangs straight down
  cable(a, b, sag, r = .035, o = {}) { const A = V(...a).applyMatrix4(this.base), B = V(...b).applyMatrix4(this.base), q = []; for (let i = 0; i <= 4; i++) { const t = i / 4, p = A.clone().lerp(B, t); p.y -= sag * 4 * t * (1 - t); if (i % 4) p.add(V(rnd(-1, 1), 0, rnd(-1, 1)).multiplyScalar(o.wild ?? .06)); q.push(p); } return this.tube(q, r, CABLE, { seg: this.thin ?? 4, n: this.thin ? 7 : 8, w: .012 + sag * .03, ...o, raw: true }); }
  loom(a, b, sag, n = 5, sp = .1, r = .032) { const j = () => rnd(-sp, sp); for (let i = 0; i < n; i++) this.cable([a[0] + j(), a[1] + j(), a[2] + j()], [b[0] + j(), b[1] + j(), b[2] + j()], sag * rnd(.55, 1.3), r * rnd(.6, 1.5)); return this; }
  // cable torn at one end: drops, curls and stops
  torn(a, d, len, r = .035) { const p = V(...a), q = [p.clone()], v = V(...d); for (let i = 1; i < 5; i++) { v.y -= .45; p.addScaledVector(v.clone().normalize(), len / 4); q.push(p.clone()); } this.tube(q, r, CABLE, { seg: this.thin ?? 4, n: this.thin ? 6 : 8, w: .03 }); const e = q.at(-1); return this.ball([e.x, e.y, e.z], r * 1.5, GOLD, 4, 3); }
  ball(c, r, k, a = 16, b = 11, o = {}) { const R = Array.isArray(r) ? r : [r, r, r]; return this.add(new T.SphereGeometry(1, a, b), k, { m: M4(...c, 0, 0, 0, R), uv: [R[0] * 5, R[1] * 3], ...o }); }
  ring(c, R, r, rot = [0, 0, 0], k = GOLD, n = 28, arc = 2 * PI, sg = 5) { if (this.thin) { sg = r < .12 ? 3 : 4; n *= .8; } return this.add(new T.TorusGeometry(R, r, sg, Math.ceil(n * .72), arc), k, { m: M4(...c, ...rot), uv: [R * arc, 1] }); }
  cyl(c, r0, r1, h, k, rot = [0, 0, 0], n = 16, o = {}) { return this.add(new T.CylinderGeometry(r0, r1, h, n, 1), k, { m: M4(...c, ...rot), uv: [r1 * 6.28, h], ...o }); }
  box(c, w, h, d, k, rot = [0, 0, 0], b = .06, o = {}) { // soft-cornered block; small bevels are left out
    if (b <= .03) { const g = new T.BoxGeometry(w, h, d), a = g.attributes.uv; for (let i = 0; i < 24; i++) { const f = i >> 2; a.setXY(i, a.getX(i) * (f < 2 ? d : w), a.getY(i) * (f > 1 && f < 4 ? d : h)); } return this.add(g, k, { m: M4(...c, ...rot), ...o }); }
    const x = w / 2 - b, y = h / 2 - b, r = Math.min(x, y) * .5, s = new T.Shape(); s.moveTo(-x + r, -y); s.lineTo(x - r, -y); s.quadraticCurveTo(x, -y, x, -y + r); s.lineTo(x, y - r); s.quadraticCurveTo(x, y, x - r, y); s.lineTo(-x + r, y); s.quadraticCurveTo(-x, y, -x, y - r); s.lineTo(-x, -y + r); s.quadraticCurveTo(-x, -y, -x + r, -y);
    const g = new T.ExtrudeGeometry(s, { depth: Math.max(.001, d - 2 * b), bevelSize: b, bevelThickness: b, bevelSegments: 1, curveSegments: 1 }); g.translate(0, 0, -Math.max(.001, d - 2 * b) / 2); return this.add(g, k, { m: M4(...c, ...rot), ...o }); }
  lathe(pr, k, n = 22, o = {}) { let L = 0; for (let i = 1; i < pr.length; i++) L += Math.hypot(pr[i][0] - pr[i - 1][0], pr[i][1] - pr[i - 1][1]); return this.add(new T.LatheGeometry(pr.map(q => new T.Vector2(...q)), n), k, { uv: [4, L], ...o }); }
  geo() { const g = new T.BufferGeometry(), f = (n, a, k) => g.setAttribute(n, new T.Float32BufferAttribute(a, k)); f('position', this.p, 3); f('normal', this.n, 3); f('aP', this.a, 4); f('aId', this.d, 1); g.setIndex(this.f); return g; }
  // copy another kit in, moved by a matrix
  merge(o, m) { const N = new T.Matrix3().getNormalMatrix(m), v = V(), b = this.p.length / 3, dd = rnd(0, 9); for (let i = 0; i < o.d.length; i++) { v.fromArray(o.p, i * 3).applyMatrix4(m); this.p.push(v.x, v.y, v.z); v.fromArray(o.n, i * 3).applyMatrix3(N).normalize(); this.n.push(v.x, v.y, v.z); this.a.push(o.a[i * 4], o.a[i * 4 + 1], o.a[i * 4 + 2], o.a[i * 4 + 3]); this.d.push(o.d[i] + dd); } for (const i of o.f) this.f.push(i + b); }
}
// jagged offset for broken edges
export const jag = (t, s, a) => a * (Math.abs((t * 5.3 + s) % 1 - .5) * 1.6 + .5 * Math.abs((t * 13.1 + s * 3) % 1 - .5) - .5);
// piece of a body of revolution about Y: angles a0..a1, heights y0..y1, radius r(y)
export const rev = (r, a0, a1, y0, y1, o = {}) => (u, v) => { const j = o.jag ?? 0, a = lerp(a0, a1, u) + (u > .99 ? jag(v, 1, j) : u < .01 ? jag(v, 2, j) : 0), y = lerp(y0, y1, v) + (v > .99 ? jag(u, 3, o.top ?? 0) : v < .01 ? jag(u, 4, o.bot ?? 0) : 0), R = r(y) + (o.out ?? 0); return V(C(a) * R, y, -S(a) * R); };
const moved = (fn, m) => (u, v) => fn(u, v).applyMatrix4(m);

/* ---------- the six machines: metres, base near y=0, front +Z ---------- */
// each returns [frame, [name, resource, kit]..., solid radius]
const KINDS = {
  'power core'() { // a split egg lying on its side, its cell still leaking light
    const F = new Kit(), cell = new Kit(), pl = new Kit(), co = new Kit(), cb = new Kit(), B = M4(0, .82, 0, 0, 0, -1.40).multiply(M4(0, 0, 0, 0, PI + .3, 0)); for (const k of [F, cell, pl, co, cb]) k.base = B;
    const r = y => 1.22 * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(y) / 2.15, 2.6)), .5);
    for (const s of [-1, 1]) { F.plate(rev(r, 0, 2 * PI, s < 0 ? -2.14 : 1.12, s < 0 ? -1.05 : 2.14, s < 0 ? { top: .22 } : { bot: .22 }), 26, 5, .07, { uv: [7, 1.2] }); F.ring([0, s * 1.02, 0], 1.0, .07, [PI / 2, 0, 0], DARK, 30); F.cyl([0, s * 1.28, 0], .62, .62, .28, VENT, [0, 0, 0], 20); F.ring([0, s * 1.12, 0], .55, .05, [PI / 2, 0, 0]); F.ring([0, s * 2.02, 0], .42, .06, [PI / 2, 0, 0]); }
    F.ring([0, 0, 0], 1.14, .06, [PI / 2, 0, 0], DARK, 34);
    for (let i = 0; i < 9; i++) { const a = i / 9 * 2 * PI + .2, broke = i === 2 || i === 4; F.tube([-1.1, -.55, 0, .55, 1.1].slice(0, broke ? 3 : 5).map(y => [C(a) * r(y) * .93, y, -S(a) * r(y) * .93]), t => .05 * (broke ? 1.15 - t * .6 : 1), DARK, { seg: 5, n: 10 }); }
    F.plate(rev(r, 2.55, 4.6, -1.05, 1.05, { jag: .16 }), 14, 8, .06, { uv: [2.4, 2] }); F.plate(rev(r, .9, 1.5, .2, 1.05, { jag: .12, bot: .25 }), 5, 4, .06);
    cell.cyl([0, 0, 0], .36, .36, 1.75, GLOW, [0, 0, 0], 20, { w: CYAN }); for (const y of [-.95, -.32, .4, .95]) cell.ring([0, y, 0], .39, .055, [PI / 2, 0, 0], y * y > .5 ? DARK : GOLD, 22); for (const a of [.4, 2.5, 4.6]) cell.tube([[C(a) * .42, -.95, S(a) * .42], [C(a) * .42, .95, S(a) * .42]], .03, DARK, { n: 2 });
    pl.plate(moved(rev(r, 5.0, 6.15, -.98, 1.0, { jag: .1, top: .16 }), M4(.52, .1, .42, .0, -.32, -.16)), 10, 9, .07, { uv: [1.6, 2] }); for (const y of [-.6, .55]) pl.box([1.32, y, .95], .2, .12, .22, GOLD, [0, .6, 0], .03);
    co.tube(Array.from({ length: 34 }, (_, i) => { const a = i / 33 * 5.5 * 2 * PI, y = -.9 + 1.8 * i / 33; return [C(a) * .58, y, S(a) * .58]; }), .045, TANK, { n: 90, seg: 4 });
    cb.loom([.5, -1.0, .5], [.6, 1.0, .5], .42, 6, .12); cb.loom([.9, -1, -.2], [.7, 1.0, .2], -.25, 3, .1); cb.torn([.8, .7, .6], [.6, 0, .9], 1.5, .05); cb.torn([.7, -.4, .8], [.3, .2, 1], 1.2, .04);
    return [F, ['Cracked power cell', 'core', cell], ['Shell plate', 'plate', pl], ['Coolant coil', 'coolant', co], ['Cell wiring', 'cable', cb], 1.9];
  },
  'dead walker'() { // four-legged loader sunk on its belly, knees above its back
    const F = new Kit(), eye = new Kit(), ca = new Kit(), ht = new Kit(), cb = new Kit(), B = M4(0, 1.02, 0, .17, 0, -.10); for (const k of [F, eye, ca, ht, cb]) k.base = B;
    const body = (a0, a1, z0, z1, j = 0, g = 0) => (u, v) => { const z = lerp(z0, z1, v), q = z / 1.6, w = Math.pow(Math.max(0, 1 - Math.abs(q) ** 2.5), .5) * (1 + q * .22), a = lerp(a0, a1, u) + (j && (u < .01 || u > .99) ? jag(v, 1, j) : 0); return V(C(a) * (.86 * w + g), S(a) * (S(a) > 0 ? .78 : .52) * w + S(a) * g, z); };
    F.plate(body(PI * .98, PI * 2.02, -1.58, 1.5), 13, 10, .06, { uv: [2.6, 3] }); F.plate(body(1.75, PI * .98, -1.58, 1.2, .14), 9, 12, .06, { uv: [1.6, 3] }); F.plate(body(0, 1.75, -1.58, -.8, 0), 9, 4, .06);
    for (let i = 0; i < 6; i++) { const z = -.75 + i * .33, w = Math.pow(1 - Math.abs(z / 1.6) ** 2.5, .5) * .92; F.tube([0, .5, 1, 1.5, 1.9].map(a => [C(a) * .84 * w, S(a) * .74 * w, z]), .042, DARK, { seg: 5, n: 9 }); }
    F.tube([[0, -.1, -1.3], [0, -.18, 0], [0, -.1, 1.25]], .14, DARK, { seg: 8 }); F.box([0, -.22, .2], .95, .16, 1.7, BOARD, [0, 0, 0], .03); F.ring([0, .08, 1.42], .47, .075, [0, 0, 0], DARK, 26); F.box([0, .06, 1.2], .5, .5, .3, DARK);
    eye.ball([0, .08, 1.47], [.41, .41, .30], LENS, 22, 14); eye.ring([0, .08, 1.52], .44, .05, [0, 0, 0], GOLD, 28); for (let i = 0; i < 3; i++) eye.ball([-.38 + i * .38, .66 - Math.abs(i - 1) * .10, 1.32], .085, LENS, 9, 7); eye.plate((u, v) => { const a = lerp(.35, PI - .35, u); return V(C(a) * (.52 + v * .05), .08 + S(a) * (.52 + v * .05), 1.38 + v * .42); }, 12, 2, .05);
    ca.plate(moved(body(.12, 1.7, -.76, 1.22, .10, .05), M4(.16, .10, 0, 0, 0, -.26)), 12, 11, .07, { uv: [1.6, 2] }); ca.box([.55, .78, -.2], .16, .10, .9, VENT, [0, 0, -.9], .02);
    ht.ball([.05, .16, .1], .27, GLOW, 18, 12, { w: AMBER }); ht.ring([.05, .16, .1], .34, .045, [PI / 2, 0, 0]); ht.ring([.05, .16, .1], .34, .045, [0, .5, 0], DARK); ht.cyl([.05, -.06, .1], .2, .3, .2, DARK);
    cb.loom([.1, .2, .35], [0, .1, 1.1], .1, 4, .1); cb.loom([.2, .25, -.6], [.25, .2, .9], -.18, 5, .13); cb.loom([.4, .3, .2], [1.35, -.8, .7], -.25, 4, .1, .035); cb.torn([.6, .2, -.3], [1, .5, -.1], 1.3, .045);
    F.base = new T.Matrix4(); // legs in ground space: hip, knee, foot
    const leg = (h, k, f, cut) => { const m = [0, 1, 2].map(i => (h[i] + k[i]) / 2 + (i === 1 ? .12 : 0)); F.ball(h, .26, DARK, 12, 8); F.tube([h, m, k], t => .13 + .10 * S(t * PI * .9), SHELL, { seg: 9, n: 8 }); F.tube([[h[0], h[1] - .16, h[2]], [m[0], m[1] - .32, m[2]], [k[0], k[1] - .16, k[2]]], .045, GOLD, { seg: 5 }); F.ball(k, .22, GOLD, 12, 8); F.ball(k, [.27, .15, .27], DARK, 12, 6);
      if (cut) { F.torn(k, [.5, .1, .2], .8, .045); F.torn(k, [.2, -.1, .6], .6, .035); return; } const s = [0, 1, 2].map(i => lerp(k[i], f[i], .45) + (i === 1 ? .10 : (k[i] - h[i]) * .12)); F.tube([k, s, f], t => .17 * (1 - t) + .05 + .06 * S(t * PI), SHELL, { seg: 8, n: 10 }); F.cable(h, s, .1, .035); };
    leg([.72, 1.05, .75], [1.75, 2.0, 1.35], [2.35, -.25, 2.0]); leg([-.72, 1.1, .75], [-1.5, 1.25, 1.75], [-1.75, -.1, 3.35]); leg([-.7, 1.3, -.85], [-1.7, 2.75, -1.5], [-2.5, -.3, -1.9]); leg([.72, 1.2, -.85], [1.6, 1.75, -1.75], 0, 1);
    F.tube([[2.2, .12, -.9], [2.9, .26, -1.5], [3.7, .05, -1.75]], t => .20 - .13 * t, SHELL, { seg: 8, n: 9 }); F.ball([2.2, .12, -.9], .23, GOLD, 10, 7);
    return [F, ['Dead eye', 'circuit', eye], ['Back carapace', 'plate', ca], ['Walker heart', 'core', ht], ['Nerve cables', 'cable', cb], 1.9];
  },
  'coil pylon'() { // tuning-fork mast; one arm has snapped and hangs by its wires
    const F = new Kit(), coil = new Kit(), em = new Kit(), arm = new Kit(), cb = new Kit();
    F.tube([[0, -.6, 0], [.05, 1.2, 0], [.02, 2.6, 0], [-.05, 3.55, 0]], t => .34 - .19 * t, DARK, { seg: 12, n: 14 });
    F.lathe([[1.0, -.4], [.98, .12], [.7, .42], [.46, .95], [.40, 1.35], [.33, 1.4]], SHELL, 24); F.ring([0, .44, 0], .72, .05, [PI / 2, 0, 0]);
    for (let i = 0; i < 3; i++) { const a = i / 3 * 2 * PI + .5; F.tube([[C(a) * .5, .95, S(a) * .5], [C(a) * 1.1, .72, S(a) * 1.1], [C(a) * 1.65, -.3, S(a) * 1.65]], t => .17 - .08 * t, SHELL, { seg: 8, n: 9 }); }
    F.ball([-.05, 3.6, 0], [.42, .34, .36], SHELL, 16, 11); F.ring([-.05, 3.6, 0], .40, .05, [PI / 2, 0, 0]);
    F.tube([[-.2, 3.6, 0], [-1.0, 3.72, 0], [-1.42, 4.35, 0], [-1.32, 5.15, 0]], t => .24 - .13 * t, SHELL, { seg: 9, n: 14 }); F.tube([[-.3, 3.42, 0], [-1.12, 3.5, 0], [-1.6, 4.3, 0]], .045, GOLD, { seg: 5 });
    F.tube([[.1, 3.6, 0], [.5, 3.64, 0], [.86, 3.76, .02]], t => .23 - .05 * t, SHELL, { seg: 9, n: 6 }); for (let i = 0; i < 5; i++) { const a = i * 1.25; F.tube([[.8, 3.74 + S(a) * .1, C(a) * .1], [1.02 + rnd(0, .2), 3.8 + S(a) * .2, C(a) * .16]], t => .05 * (1.1 - t), DARK, { seg: 4, n: 2 }); }
    for (let i = 0; i < 7; i++) { const y = 1.62 + i * .24; coil.ring([.03, y, 0], .56 - i * .035, .075, [PI / 2 + (i === 5 ? .16 : 0), 0, 0], i % 3 === 1 ? DARK : GOLD, 26); } for (const a of [.5, 2.6, 4.7]) coil.tube([[C(a) * .5, 1.5, S(a) * .5], [C(a) * .36, 3.2, S(a) * .36]], .035, DARK, { n: 3 });
    em.ring([-1.3, 5.3, 0], .36, .06, [0, 0, 0], GOLD, 26, 5.2); em.ball([-1.3, 5.3, 0], .19, GLOW, 14, 10, { w: AMBER }); em.tube([[-1.32, 5.02, 0], [-1.3, 5.2, 0]], .08, DARK, { n: 2 });
    arm.tube([[1.15, 2.35, .25], [1.55, 1.7, .4], [2.05, .95, .5], [2.05, .1, .6]], t => .20 - .07 * t, SHELL, { seg: 9, n: 13 }); arm.tube([[1.35, 2.3, .28], [1.78, 1.65, .4], [2.26, .9, .5]], .04, GOLD, { seg: 5 }); arm.ring([2.05, .0, .62], .34, .055, [0, .3, 0], GOLD, 20, 3.6); for (let i = 0; i < 4; i++) arm.tube([[1.15, 2.33, .25], [1.0 + rnd(-.1, .1), 2.62 + rnd(0, .1), .2 + rnd(-.1, .1)]], t => .05 * (1.1 - t), DARK, { seg: 4, n: 2 });
    cb.loom([.9, 3.74, .05], [1.16, 2.5, .25], .1, 5, .07); cb.cable([-.35, 3.5, .2], [.5, 1.0, .5], .75, .045); cb.cable([-1.0, 3.55, .1], [-.95, .55, .5], .55, .04, { wild: .15 }); cb.torn([.7, 3.6, .15], [.3, .1, .6], 1.7, .04); cb.loom([.35, 1.0, .35], [1.3, .02, 1.2], .15, 3, .08, .04);
    return [F, ['Induction coil', 'coil', coil], ['Emitter head', 'circuit', em], ['Snapped arm', 'plate', arm], ['Hanging cables', 'cable', cb], 1.25];
  },
  'memory monolith'() { // tall rounded slab with its doors hanging open and its boards sliding out
    const F = new Kit(), dr = new Kit(), bd = new Kit(), cb = new Kit(), mc = new Kit(), H = 3.5;
    const sec = (q, y, g = 0) => { const s = Math.pow(Math.max(0, 1 - Math.pow(cl(y / H), 5.5)), .5), a = q * 2 * PI, p = x => Math.sign(x) * Math.abs(x) ** .42; return V(p(S(a)) * (1.06 * s + g), y, p(C(a)) * (.62 * s + g)); };   // q=0 is the middle of the front
    F.plate((u, v) => sec(lerp(.10, .90, u), lerp(-.8, H - .015, v ** .8)), 30, 9, .09, { uv: [5, 4] });
    for (let i = 0; i < 6; i++) { const y = .3 + i * .5; F.box([0, y, -.08], 1.8 - (i > 4 ? .35 : 0), .07, .85, DARK, [0, 0, i === 3 ? .1 : 0], .025); } for (const x of [-.62, .62]) F.box([x, 1.4, .3], .09, 3.1, .09, GOLD, [0, 0, 0], .02); F.grid((u, v) => V(lerp(-.92, .92, u), lerp(0, 3, v), -.42), 1, 1, BOARD, { uv: [1.8, 3] });
    F.box([-.3, .52, .1], .5, .05, .8, BOARD, [.1, .1, .14], .015); F.box([.3, 1.98, -.05], .06, .36, .6, BOARD, [0, 0, .3], .015);
    F.plate(moved((u, v) => { const q = sec(lerp(.0, .10, u), lerp(.1, 1.5, v) + (v > .99 ? jag(u, 2, .3) : 0)); q.x -= 1.0; q.z -= .5; return q; }, M4(1.05, -.12, .55, .12, 1.95, .13)), 6, 7, .06, { uv: [1, 1.4] });
    dr.plate(moved((u, v) => { const q = sec(lerp(.90, 1, u), lerp(.35, 3.0, v)); q.x += 1.0; q.z -= .5; return q; }, M4(-1.05, -.22, .56, .1, -2.05, -.12)), 8, 14, .07, { uv: [1.1, 2.6] }); dr.box([-1.12, 2.45, .62], .18, .2, .18, GOLD, [0, .5, 0], .03);
    for (let i = 0; i < 7; i++) { const y = .56 + Math.floor(i / 3) * .5 + (i > 5 ? .5 : 0), x = -.45 + i % 3 * .42; bd.box([x, y + .27, .1 + (i * 7 % 4) * .17], .05, .38, .74, BOARD, [0, rnd(-.12, .12), rnd(-.16, .16)], .012); } bd.box([.18, .66, .95], .55, .05, .8, BOARD, [.42, .3, .1], .015); bd.box([-.25, 1.75, .55], .7, .05, .7, BOARD, [.28, -.1, 0], .015);
    mc.ball([0, 2.62, .16], .25, GLOW, 18, 12, { w: AMBER }); mc.ring([0, 2.62, .16], .36, .05); mc.ring([0, 2.62, .16], .31, .035, [0, 1.2, 0], DARK); mc.box([0, 2.34, .1], .5, .16, .4, DARK, [0, 0, 0], .03);
    cb.loom([-.1, 2.35, .3], [.55, .2, 1.15], .5, 6, .16); cb.loom([.5, 1.9, .3], [-.55, .9, .5], .5, 4, .1); cb.loom([-.4, 1.2, .4], [-.7, -.05, 1.5], .3, 4, .12, .04); cb.torn([.6, 2.9, .3], [.1, .1, 1], 1.3, .04); cb.torn([-.5, 2.85, .3], [-.2, -.1, 1], 1.0, .035);
    return [F, ['Door panel', 'plate', dr], ['Memory boards', 'circuit', bd], ['Memory core', 'core', mc], ['Spilled wiring', 'cable', cb], 1.6];
  },
  'dew condenser'() { // three pods round a finned stack, fat hoses looping between them
    const F = new Kit(), t1 = new Kit(), t2 = new Kit(), cw = new Kit(), hs = new Kit();
    const pod = (R, H) => y => R * Math.pow(Math.max(0, S(Math.pow(cl(y / H), .78) * PI)), .55), tank = (K, c, R, H, rz, rx) => { K.base = M4(...c, rx, 0, rz); K.grid((u, v) => rev(pod(R, H), 0, 2 * PI, 0.01, H - .01)(u, v), 24, 15, TANK, { uv: [2, 2.7] }); for (const q of [.22, .72]) K.ring([0, H * q, 0], pod(R, H)(H * q) + .015, .045, [PI / 2, 0, 0], DARK, 26); K.cyl([0, H + .02, 0], .13, .19, .26, GOLD, [0, 0, 0], 12); };
    tank(t1, [-1.05, .05, .15], .72, 3.0, .10, 0); tank(t2, [1.0, .05, .55], .56, 2.0, -.22, .12);
    F.lathe([[1.75, -.6], [1.72, .02], [1.45, .22], [.8, .3], [.42, .42], [.42, 2.1], [.3, 2.2]], SHELL, 28); F.ring([0, .22, 0], 1.5, .05, [PI / 2, 0, 0]);
    for (let i = 0; i < 9; i++) F.cyl([0, .7 + i * .16, 0], .60, .60, .035, i === 4 ? GOLD : DARK, [i === 6 ? .12 : 0, 0, 0], 20);
    for (const [x, z, r] of [[-1.05, .15, .72], [1.0, .55, .56]]) { F.ring([x, .32, z], r * .8, .07, [PI / 2, 0, 0], DARK, 22); for (const a of [.6, 2.7, 4.8]) F.tube([[x + C(a) * r * .8, .3, z + S(a) * r * .8], [x + C(a) * r * 1.12, .9, z + S(a) * r * 1.12], [x + C(a) * r * 1.1, 1.3, z + S(a) * r * 1.1]], t => .07 - .04 * t, DARK, { seg: 5, n: 5 }); }
    F.base = M4(.15, .1, -1.05, -.28, 0, .06); const p3 = pod(.62, 2.5); F.plate(rev(p3, .5, 4.4, .02, 1.7, { top: .5, jag: .15 }), 18, 9, .05, { uv: [2.6, 2], k: TANK }); for (let i = 0; i < 6; i++) { const a = i * 1.05; F.tube([.3, .9, 1.5, 2.0].map(y => [C(a) * p3(y) * .93, y, -S(a) * p3(y) * .93]), .03, DARK, { seg: 4, n: 6 }); } F.ring([0, 2.0, 0], p3(2) * .93, .04, [PI / 2, 0, 0], GOLD, 20); F.base = new T.Matrix4();
    cw.base = M4(.02, 2.15, 0, .16, 0, .14); cw.lathe([[.5, 0], [.62, .15], [.66, .75], [.95, 1.05], [.98, 1.14]], VENT, 24, { uv: [3, 1.35] }); cw.lathe([[.0, .72], [.62, .74], [.9, 1.12], [.98, 1.14]], DARK, 24); cw.ring([0, 1.14, 0], .97, .045, [PI / 2, 0, 0], GOLD, 30); for (let i = 0; i < 8; i++) { const a = i / 8 * PI; cw.box([0, 1.02, 0], 1.75, .16, .04, DARK, [0, a, 0], .01); }
    const hose = (a, b, up, r) => hs.tube([a, [lerp(a[0], b[0], .2), a[1] + up, lerp(a[2], b[2], .2) + .12], [lerp(a[0], b[0], .7), lerp(a[1], b[1], .4) + up * .7, lerp(a[2], b[2], .7) + .3], b], r, CABLE, { seg: 8, n: 18, w: .01 });
    hose([-1.35, 3.1, .15], [-.1, 1.7, .4], .45, .095); hose([1.45, 2.1, .8], [.3, .9, .5], .5, .085); hose([-1.35, 3.05, .1], [.9, 1.0, 1.2], .1, .06); hs.torn([.35, 1.9, .2], [1, .6, .2], 1.9, .08); hs.torn([.2, .5, .5], [.3, .2, 1], 1.6, .07); hs.loom([-.35, 1.9, .3], [.5, .35, 1.0], .35, 4, .08);
    return [F, ['Coolant pod', 'coolant', t1], ['Small coolant pod', 'coolant', t2], ['Vent cowl', 'plate', cw], ['Hoses', 'cable', hs], 1.9];
  },
  'relay dish'() { // big petal dish that has dropped forward off its yoke, one petal gone
    const F = new Kit(), pt = new Kit(), fd = new Kit(), dc = new Kit(), cb = new Kit(), D = M4(0, 1.85, .35, 1.02, 0, .16);
    F.lathe([[1.15, -.5], [1.12, .1], [.85, .4], [.5, .62], [.42, .95], [0, 1.0]], SHELL, 24, { m: M4(0, 0, -.75) }); F.ring([0, .42, -.75], .84, .05, [PI / 2, 0, 0]);
    for (const x of [-1, 1]) F.tube([[x * .3, .8, -.75], [x * .78, 1.15, -.75], [x * .74, 1.75, -.25], [x * .42, 1.9, .1]], t => .17 - .05 * t, x < 0 ? SHELL : DARK, { seg: 8, n: 11 });
    F.base = pt.base = fd.base = dc.base = D; const R = 2.45, z = r => .20 * r * r, N = 9, petal = (K, i, m) => { const a0 = i / N * 2 * PI + .035, a1 = (i + 1) / N * 2 * PI - .035, f = (u, v) => { const r = lerp(.42, R, v) - (v > .99 ? .10 * Math.abs(u - .5) * 2 + (i % 3 === 1 ? .3 * Math.abs(jag(u, i, 1)) : 0) : 0), a = lerp(a1, a0, u); return V(C(a) * r, z(r), S(a) * r); }; K.plate(m ? moved(f, m) : f, 4, 5, .06, { ki: SHELL, uv: [1.3, 2] }); };
    for (let i = 0; i < N; i++) { const a = i / N * 2 * PI; F.tube([.4, 1.1, 1.8, i === 7 ? 2.0 : 2.42].map(r => [C(a) * r, z(r) - .09, S(a) * r]), t => .06 - .025 * t, DARK, { seg: 5, n: 8 }); if (i === 6) continue; petal(i === 7 || i === 8 ? pt : F, i, i === 7 ? M4(.0, .16, -.10, -.10, 0, .05) : null); }
    for (const r of [1.2, 1.9]) F.ring([0, z(r) - .11, 0], r, .035, [PI / 2, 0, 0], GOLD, 40); F.lathe([[.0, -.22], [.36, -.2], [.46, .06], [.3, .12], [0, .12]], DARK, 18); F.tube([[1.1, .25, 0], [.75, .95, 0]], .035, DARK, { n: 2 });
    for (const a of [2.3, 4.2]) fd.tube([[C(a) * 1.25, .33, S(a) * 1.25], [C(a) * .7, 1.1, S(a) * .7], [.05, 1.75, 0]], .04, DARK, { seg: 5, n: 6 }); fd.lathe([[0, 1.45], [.16, 1.5], [.30, 1.78], [.26, 1.95], [0, 2.02]], SHELL, 14); fd.ball([0, 1.52, 0], [.2, .12, .2], LENS, 12, 7); fd.ring([0, 1.78, 0], .30, .035, [PI / 2, 0, 0], GOLD, 18); fd.tube([[.2, 1.8, 0], [.75, 1.55, .1], [1.0, 1.2, .15]], .035, DARK, { seg: 5 });
    dc.cyl([0, -.42, 0], .3, .3, .42, GLOW, [0, 0, 0], 16, { w: CYAN }); for (const y of [-.62, -.42, -.22]) dc.ring([0, y, 0], .32, .05, [PI / 2, 0, 0], y === -.42 ? GOLD : DARK, 20); dc.lathe([[0, -.75], [.25, -.72], [.32, -.62]], SHELL, 14);
    cb.loom([.1, 1.9, -.3], [.35, .35, .25], -.1, 5, .1, .04); cb.loom([-.4, 1.7, -.2], [-1.2, .05, -1.2], .3, 4, .08); cb.cable([.3, 2.0, 1.5], [.7, 1.2, .5], .35, .035); cb.torn([.5, 1.9, 0], [1, .3, -.4], 1.6, .045); cb.torn([-.1, 2.9, 1.2], [.1, .1, 1], 1.4, .035);
    return [F, ['Dish petals', 'plate', pt], ['Feed horn', 'circuit', fd], ['Drive cell', 'core', dc], ['Signal cables', 'cable', cb], 1.8];
  },
  'data rack'() { // cabinet from the machine halls, door off, half its blades still in it
    const F = new Kit(), bl = new Kit(), pw = new Kit(); rackFrame(F, 0);
    for (let i = 0; i < 6; i++) bl.box([-.5 + i * .2, 1.98 + (i % 2) * .03, .12 + (i * 5 % 4) * .09], .06, .5, .72, BOARD, [0, 0, rnd(-.06, .06)], .012); bl.box([.1, 1.08, .42], .9, .05, .8, BOARD, [.3, .1, .05], .015); bl.loom([-.3, 1.8, .45], [.3, 1.1, .7], .2, 3, .08, .025);
    pw.cyl([0, .52, .1], .24, .24, .95, GLOW, [0, 0, PI / 2], 14, { w: CYAN }); for (const x of [-.42, 0, .42]) pw.ring([x, .52, .1], .27, .045, [0, PI / 2, 0], x ? DARK : GOLD, 16); pw.torn([.4, .5, .3], [.3, .4, 1], 1, .035);
    F.loom([-.4, 2.9, .3], [.7, .1, 1.3], .5, 4, .12); F.torn([.3, 2.95, .4], [.1, 0, 1], 1.2, .035);
    return [F, ['Logic blades', 'circuit', bl], ['Power brick', 'core', pw], 1.05];
  },
  'sand skiff'() { // street car that floated once: teardrop hull, nose down in the sand
    const F = new Kit(), ca = new Kit(), th = new Kit(), no = new Kit();
    const hull = (a0, a1, v0, v1, g = 0) => (u, v) => { const q = lerp(v0, v1, v), z = lerp(-2.5, 2.7, q), w = Math.pow(S(PI * (.06 + .94 * q) ** .72), .62), a = lerp(a0, a1, u); return V(C(a) * (1.12 * w + g), .62 + S(a) * ((S(a) > 0 ? .62 : .5) * w + g), z); };
    F.plate(hull(PI, 2 * PI, 0, 1), 12, 14, .05, { uv: [3, 5] }); F.plate(hull(0, PI, 0, .30), 12, 5, .05, { uv: [3, 1.5] }); F.plate(hull(0, PI, .74, 1), 12, 5, .05, { uv: [3, 1.4] }); for (const s of [0, 1]) F.plate(hull(s ? PI - .5 : 0, s ? PI : .5, .3, .74), 3, 6, .05, { uv: [.6, 2.4] });
    F.box([0, .42, .2], 1.7, .1, 2.2, DARK, [0, 0, 0], .03); for (const x of [-.42, .42]) { F.box([x, .62, -.25], .6, .34, .6, DARK, [0, 0, 0], .08); F.box([x, 1.0, -.55], .56, .8, .16, SHELL, [-.25, 0, 0], .06); } F.box([0, .82, 1.0], 1.4, .3, .3, BOARD, [.5, 0, 0], .04); F.ring([.42, 1.0, .72], .2, .03, [.7, 0, 0], GOLD, 16, 4.4);
    for (const s of [-1, 1]) { F.plate((u, v) => V(s * (1.0 + v * .75), .55 + .10 * S(u * PI) - v * .16, lerp(-1.7, 1.0 - v * 1.5, u)), 6, 2, .06, { uv: [2, .8] }); F.tube([[s * 1.72, .42, -1.9], [s * 1.78, .44, -.9], [s * 1.7, .4, -.1]], t => .17 + .10 * S(t * PI), SHELL, { seg: 8, n: 7 }); F.ring([s * 1.72, .42, -1.9], .19, .035, [0, 0, 0], GOLD, 14); }
    F.plate((u, v) => V(.02 + .06 * u, 1.05 + v * .95, -2.35 + u * 1.1 - v * .45), 3, 3, .05);
    const arch = (u, v) => { const z = lerp(-.95, 1.35, v), a = lerp(.45, PI - .45, u), w = Math.pow(S(PI * lerp(.18, .88, v)), .6); return V(C(a) * 1.0 * w, .78 + S(a) * .86 * w, z); }; ca.plate(moved(arch, M4(.5, .16, -.25, .08, .12, -.42)), 9, 6, .045, { k: LENS, uv: [2, 2] }); for (const v of [0, .5, 1]) ca.tube([0, .2, .4, .6, .8, 1].map(u => arch(u, v).applyMatrix4(M4(.5, .19, -.25, .08, .12, -.42))), .035, GOLD, { seg: 4, n: 8 });
    th.cyl([0, .66, -2.42], .40, .30, .3, DARK, [PI / 2, 0, 0], 16); th.ring([0, .66, -2.58], .38, .07, [0, 0, 0], GOLD, 20); th.ball([0, .66, -2.5], [.26, .26, .16], GLOW, 14, 8, { w: CYAN }); for (let i = 0; i < 6; i++) { const a = i / 6 * 2 * PI; th.box([C(a) * .3, .66 + S(a) * .3, -2.62], .05, .26, .12, DARK, [0, 0, a], .012); }
    no.ball([0, .72, 2.5], [.2, .13, .22], GLOW, 12, 8, { w: AMBER }); no.ring([0, .72, 2.52], .2, .03, [.3, 0, 0], GOLD, 16); no.box([0, .92, 2.1], .5, .1, .4, BOARD, [.35, 0, 0], .02); F.loom([.3, .8, .9], [1.3, .3, 1.7], .1, 3, .08, .03); F.torn([-.5, .9, .9], [-.8, .4, .3], 1.2, .035);
    return [F, ['Canopy', 'plate', ca], ['Thruster', 'coil', th], ['Nose sensor', 'circuit', no], 1.75];
  },
  'street screen'() { // tall curved sign, face cracked and hanging off its hinge
    const F = new Kit(), fc = new Kit(), cb = new Kit(), slab = (x0, x1, y0, y1, z) => (u, v) => { const x = lerp(x0, x1, u); return V(x, lerp(y0, y1, v), z - x * x * .16); };
    F.lathe([[.9, -.5], [.88, .1], [.6, .3], [.32, .5], [.26, .9]], SHELL, 16); F.ring([0, .3, 0], .62, .045, [PI / 2, 0, 0]); for (const x of [-.7, .7]) F.tube([[x * .3, .4, 0], [x, 1.1, 0], [x, 4.4, -.05]], .09, SHELL, { seg: 6, n: 8 });
    F.plate(slab(-1.2, 1.2, 1.25, 4.6, .1), 6, 3, .10, { uv: [2.4, 3.3], ki: BOARD }); F.grid(slab(-1.02, 1.02, 1.45, 4.4, .13), 6, 2, BOARD, { uv: [2, 3] }); F.box([0, 4.72, .02], 2.2, .16, .34, GOLD, [0, 0, 0], .05); for (let i = 0; i < 4; i++) F.box([-.6 + i * .42, 1.7 + i * .5, .19], .34, .22, .12, DARK, [0, 0, 0], .03); F.ball([.95, 4.45, .16], .08, GLOW, 8, 6, { w: AMBER });
    fc.plate(moved(slab(-1.04, 1.04, 0, 2.7, 0), M4(.22, 1.35, .42, .10, .14, -.17)), 7, 4, .06, { k: LENS, uv: [2, 2.6] }); fc.box([.1, 2.2, .5], .9, .05, .03, GLOW, [.1, .14, -.17], .01, { w: CYAN }); fc.box([.0, 2.35, .52], .5, .05, .03, GLOW, [.1, .14, -.17], .01, { w: CYAN });
    cb.loom([.4, 4.4, .2], [.5, 3.9, .5], -.1, 3, .1); cb.loom([-.7, 4.2, .15], [-.4, 1.0, .5], .2, 4, .1); cb.torn([-.9, 3.4, .2], [-.2, 0, 1], 1.5, .035); cb.torn([.8, 1.5, .2], [.2, .1, 1], 1.1, .035);
    return [F, ['Screen face', 'circuit', fc], ['Loose wiring', 'cable', cb], .95];
  },
  'light projector'() { // the city's lamps: a brass throat on a yoke, its lenses still whole
    const F = new Kit(), l1 = new Kit(), l2 = new Kit(), hd = new Kit(), bd = new Kit(), B = M4(0, 2.0, .1, .32, 0, .12); for (const k of [l1, l2, hd]) k.base = B;
    F.lathe([[1.3, -.5], [1.28, .1], [.9, .3], [.5, .5], [.4, .8]], SHELL, 22); F.ring([0, .3, 0], .95, .05, [PI / 2, 0, 0]); for (const x of [-1, 1]) F.tube([[x * .25, .7, 0], [x * 1.05, 1.0, 0], [x * 1.15, 1.7, 0], [x * 1.05, 2.05, .1]], t => .18 - .05 * t, SHELL, { seg: 7, n: 9 });
    F.base = B; F.lathe([[.55, -1.3], [.75, -.9], [.8, 0], [1.0, .7], [1.05, .95]], DARK, 24, { m: M4(0, 0, 0, PI / 2) }); for (const z of [-.8, -.1, .6]) F.ring([0, 0, z], .92, .06, [0, 0, 0], z > .5 ? GOLD : DARK, 26); F.base = new T.Matrix4();
    l1.ball([0, 0, 1.0], [.92, .92, .26], LENS, 22, 10); l1.ring([0, 0, 1.0], .95, .07, [0, 0, 0], GOLD, 28); l2.ball([0, 0, -1.35], [.5, .5, .2], GLOW, 16, 8, { w: AMBER }); l2.ring([0, 0, -1.35], .54, .06, [0, 0, 0], GOLD, 20);
    hd.plate((u, v) => { const a = lerp(.3, PI - .3, u), q = 1.12 + v * .1; return V(C(a) * q, S(a) * q, lerp(.2, 1.7, v)); }, 12, 3, .07, { uv: [3, 1.5] }); bd.box([.62, .75, .72], .7, .5, .3, BOARD, [-.4, .5, 0], .05); bd.loom([.4, .8, .6], [.3, 1.8, -.6], .4, 4, .1);
    return [F, ['Great lens', 'lens', l1], ['Heart lens', 'lens', l2], ['Alloy hood', 'alloy', hd], ['Aiming brain', 'circuit', bd], 1.6];
  },
  'gyro engine'() { // three nested rings that kept the city level, seized for good
    const F = new Kit(), a1 = new Kit(), a2 = new Kit(), co = new Kit(), tk = new Kit();
    F.lathe([[1.7, -.6], [1.65, .15], [1.2, .35], [.9, .3]], SHELL, 26); F.ring([0, .3, 0], 1.3, .06, [PI / 2, 0, 0]); for (const x of [-1, 1]) F.box([x * 1.75, 1.0, 0], .5, 2.6, .9, SHELL, [0, 0, x * -.12], .1);
    F.ring([0, 1.9, 0], 1.62, .13, [0, .3, 0], DARK, 40); a1.ring([0, 1.9, 0], 1.42, .15, [PI / 2 + .5, .2, 0], GOLD, 40); a1.box([1.4, 1.9, 0], .3, .4, .4, DARK); a2.ring([0, 1.9, 0], 1.1, .14, [.4, 1.2, 0], SHELL, 34); a2.ring([0, 1.9, 0], 1.1, .05, [.4, 1.2, .1], GOLD, 34, 4);
    co.ball([0, 1.9, 0], .52, GLOW, 18, 12, { w: CYAN }); co.ring([0, 1.9, 0], .6, .06, [PI / 2, 0, 0], DARK, 22); co.ring([0, 1.9, 0], .6, .06, [0, 0, 0], GOLD, 22); tk.cyl([-1.2, .7, 1.1], .32, .36, 1.2, TANK, [0, 0, .1], 14); tk.ring([-1.2, 1.3, 1.1], .3, .05, [PI / 2, 0, 0], GOLD, 14); tk.torn([-1.1, 1.3, 1.1], [.6, .5, 0], 1.4, .05);
    F.loom([1.5, .6, .4], [.3, .1, 1.9], .2, 5, .15, .045);
    return [F, ['Gold gimbal', 'alloy', a1], ['Inner gimbal', 'alloy', a2], ['Spin core', 'core', co], ['Damper fluid', 'coolant', tk], 2.0];
  },
  'sky anchor'() { // one claw of the chains that held the floating city, fallen nose first
    const F = new Kit(), c1 = new Kit(), c2 = new Kit(), pl = new Kit(), cb = new Kit(), B = M4(0, .3, 0, .22, 0, -.2); for (const k of [F, c1, c2, pl, cb]) k.base = B;
    F.tube([[0, -1, 0], [0, 1.2, 0], [.05, 3.2, 0], [.2, 4.6, 0]], t => .42 - .18 * t, SHELL, { seg: 9, n: 9 }); for (const y of [1.0, 2.0, 3.1]) F.ring([.03, y, 0], .48 - y * .04, .09, [PI / 2, 0, 0], DARK, 20); F.ring([.25, 5.1, 0], .5, .13, [0, .4, 0], GOLD, 24);
    const claw = (K, a) => { K.tube([[C(a) * .3, 2.4, S(a) * .3], [C(a) * 1.3, 2.5, S(a) * 1.3], [C(a) * 1.75, 1.4, S(a) * 1.75], [C(a) * 1.35, .2, S(a) * 1.35]], t => .26 - .2 * t, GOLD, { seg: 7, n: 14 }); K.ball([C(a) * 1.3, 2.5, S(a) * 1.3], .24, DARK, 10, 7); }; claw(c1, .5); claw(c2, 2.6); claw(F, 4.7);
    pl.plate(rev(() => .62, .2, 2.6, 2.7, 4.0, { jag: .1 }), 8, 3, .06); cb.loom([.2, 4.9, 0], [1.9, .1, .8], .3, 5, .15, .06); cb.torn([.25, 5.4, 0], [-.6, .4, .5], 2.6, .07);
    return [F, ['Anchor claw', 'alloy', c1], ['Second claw', 'alloy', c2], ['Alloy sleeve', 'alloy', pl], ['Chain cable', 'cable', cb], 1.7];
  },
  'dry planter'() { // a garden trough; the plants are dust but the pods are sleeping
    const F = new Kit(), p = [new Kit(), new Kit()], tr = new Kit(); F.plate((u, v) => { const a = u * 2 * PI, q = 1 + .12 * v, pw = (x, e) => Math.sign(x) * Math.abs(x) ** e; return V(pw(C(a), .5) * 1.25 * q, lerp(-.4, .75, v), pw(S(a), .5) * .6 * q); }, 24, 3, .09, { uv: [5, 1] }); F.grid((u, v) => V((u - .5) * 2.4, .6 + .08 * S(u * 9 + v * 4), (v - .5) * 1.1), 6, 3, SAND, { uv: [2, 1] });
    for (let i = 0; i < 7; i++) { const x = -1 + i * .33, h = 1.0 + (i * 5 % 4) * .28, K = i % 7 === 2 ? p[0] : i % 7 === 4 ? p[1] : F, z = (i % 3 - 1) * .22; K.tube([[x, .5, z], [x + .08, .6 + h * .5, z], [x + .3 * S(i * 2), .6 + h, z + .15]], t => .045 - .02 * t, CABLE, { seg: 4, n: 5 }); if (K !== F) { K.ball([x + .3 * S(i * 2), .55 + h, z + .15], [.17, .24, .17], GLOW, 10, 8, { w: AMBER }); for (const e of [-1, 1]) K.ball([x + .06 + e * .12, .7 + h * .4, z + .06], [.11, .15, .11], GOLD, 8, 6); } }
    tr.tube([[-1.4, .1, .5], [-1.45, 1.2, .5], [0, 1.9, .3], [1.45, 1.2, .5], [1.4, .1, .5]], .045, TANK, { seg: 5, n: 12 }); for (const x of [-.6, 0, .6]) tr.ball([x, 1.72, .33], .07, GOLD, 6, 5);
    return [F, ['Sleeping pods', 'seed', p[0]], ['Sleeping pods', 'seed', p[1]], ['Watering pipe', 'coolant', tr], 1.35];
  },
  'water pump'() { // the heart of a small town: fat cylinder, flywheel, gauges
    const F = new Kit(), fw = new Kit(), cy = new Kit(), gg = new Kit(), hs = new Kit(); F.box([0, .1, 0], 2.4, .5, 1.6, DARK, [0, 0, 0], .08); F.lathe([[.55, .3], [.62, .5], [.62, 1.9], [.45, 2.2], [.2, 2.35], [.2, 2.7]], SHELL, 18, { m: M4(-.5, 0, 0) }); for (const y of [.7, 1.7]) F.ring([-.5, y, 0], .64, .05, [PI / 2, 0, 0]); F.box([.75, 1.0, 0], .3, 1.6, .5, SHELL, [0, 0, 0], .06);
    fw.ring([.95, 1.5, 0], .85, .1, [0, PI / 2, 0], SHELL, 30); for (let i = 0; i < 5; i++) fw.tube([[.95, 1.5, 0], [.95, 1.5 + S(i * 1.257) * .82, C(i * 1.257) * .82]], .045, DARK, { seg: 4, n: 1 }); fw.ball([.95, 1.5, 0], .16, GOLD, 10, 7); cy.cyl([-.5, 1.2, .78], .2, .22, 1.3, TANK, [0, 0, 0], 12); cy.cyl([-.05, 1.0, .7], .16, .18, 1.0, TANK, [0, 0, 0], 12);
    gg.box([-.5, 2.0, .62], .62, .4, .12, DARK, [-.2, 0, 0], .03); for (const x of [-.65, -.35]) gg.ball([x, 2.0, .7], [.12, .12, .05], LENS, 10, 6); hs.tube([[-.5, 2.7, 0], [-.2, 3.1, .1], [.6, 2.6, .5], [1.3, .9, 1.1], [1.7, .05, 1.6]], .12, CABLE, { seg: 7, n: 16 }); hs.torn([-.9, .6, .3], [-1, .2, .5], 1.5, .07);
    return [F, ['Flywheel', 'plate', fw], ['Water cylinders', 'coolant', cy], ['Gauges', 'circuit', gg], ['Hoses', 'cable', hs], 1.55];
  },
  'sand cart'() { // hand cart on three fat wheels, loaded and never unloaded
    const F = new Kit(), w1 = new Kit(), bd = new Kit(), ld = new Kit(), rp = new Kit(); F.box([0, .75, 0], 1.5, .14, 2.5, DARK, [0, 0, 0], .04); F.tube([[-.5, .8, 1.2], [-.45, 1.1, 2.0], [0, 1.25, 2.3], [.45, 1.1, 2.0], [.5, .8, 1.2]], .05, GOLD, { seg: 5, n: 10 });
    const wheel = (K, x, z, r) => { K.cyl([x, r, z], r, r, .3, SHELL, [0, 0, PI / 2], 18); K.ring([x + .16 * Math.sign(x || 1), r, z], r * .6, .05, [0, PI / 2, 0], GOLD, 16); }; wheel(F, -.9, -.7, .55); wheel(w1, .9, -.7, .55); wheel(F, .01, 1.0, .42);
    bd.plate((u, v) => V(lerp(-.75, .75, u), .82 + v * .7, -1.2 - .12 * v), 4, 1, .06); for (const s of [-1, 1]) bd.plate((u, v) => V(s * (.75 + v * .12), .82 + v * .6, lerp(-1.2, 1.1, u)), 4, 1, .06); ld.box([-.2, 1.2, -.5], .8, .7, .8, SHELL, [0, .3, 0], .07); ld.box([.3, 1.1, .4], .6, .5, .6, SHELL, [0, -.4, .05], .07); ld.box([-.2, 1.2, -.5], .82, .08, .82, GOLD, [0, .3, 0], .02);
    for (let i = 0; i < 4; i++) rp.ring([-.3, .9 + i * .07, .5], .3 - i * .02, .045, [PI / 2, 0, 0], CABLE, 18); rp.torn([-.6, 1.0, .5], [-.6, .2, .3], 1.4, .045);
    return [F, ['Wheel', 'plate', w1], ['Cart sides', 'plate', bd], ['Sealed boxes', 'plate', ld], ['Rope coil', 'cable', rp], 1.45];
  },
  'kitchen range'() { // where a whole street ate
    const F = new Kit(), dr = new Kit(), hd = new Kit(), dl = new Kit(), pp = new Kit(); F.box([0, .55, 0], 2.2, 1.3, .9, SHELL, [0, 0, 0], .1); F.box([0, 1.22, 0], 2.3, .08, 1.0, DARK, [0, 0, 0], .03); for (const x of [-.65, 0, .65]) F.ring([x, 1.28, 0], .24, .035, [PI / 2, 0, 0], GOLD, 16); F.lathe([[0, 0], [.2, .02], [.26, .28], [.24, .3]], DARK, 14, { m: M4(-.65, 1.28, 0) });
    dr.plate((u, v) => V(lerp(-.55, .55, u), lerp(.1, .85, v), .5 + .4 * (1 - v)), 4, 2, .06); dr.tube([[-.35, .85, .56], [.35, .85, .56]], .035, GOLD, { n: 2 }); hd.plate((u, v) => V(lerp(-1.1, 1.1, u) * (1 - v * .65), 2.0 + v * .9, lerp(.5, .1, v)), 6, 3, .06); hd.tube([[0, 2.9, .0], [0, 3.6, -.05], [.1, 4.3, -.1]], .17, SHELL, { seg: 8, n: 5 });
    dl.box([.85, 1.6, -.3], .45, .5, .1, BOARD, [0, -.2, 0], .02); dl.box([.85, 1.6, -.22], .2, .05, .04, GLOW, [0, -.2, 0], .01, { w: AMBER }); pp.loom([.9, 1.4, -.3], [1.4, .05, .5], .3, 4, .1, .04); return [F, ['Oven door', 'plate', dr], ['Cooker hood', 'plate', hd], ['Heat control', 'circuit', dl], ['Range wiring', 'cable', pp], 1.3];
  },
};
// carcass of a cabinet, also used for the dead rows in the machine hall; v picks how gutted it is
export function rackFrame(F, v) {
  for (const x of [-.78, .78]) F.box([x, 1.5, 0], .12, 3.7, 1.0, SHELL, [0, 0, 0], .05); F.box([0, 3.32, 0], 1.72, .2, 1.1, SHELL, [0, 0, 0], .07); F.box([0, 1.55, -.44], 1.5, 3.4, .06, BOARD, [0, 0, 0], .02); F.box([0, .12, .02], 1.6, .3, 1.02, DARK, [0, 0, 0], .05); F.box([0, 3.33, .56], 1.2, .05, .04, GOLD, [0, 0, 0], .015);
  for (let i = 1; i < 5; i++) F.box([0, .15 + i * .62, 0], 1.5, .05, .86, DARK, [0, 0, v && i === v ? .16 : 0], .015);
  if (!v) return; for (let i = 0; i < 4; i++) { const y = .45 + i * .62; if ((v + i) % 4 === 1) continue; if ((v * 3 + i) % 3) F.box([(v + i) % 2 * .12 - .06, y, .05 + (v * i % 3) * .10], 1.36, .44, .8, (v + i) % 3 ? DARK : VENT, [0, rnd(-.05, .05), 0], .03); else for (let j = 0; j < 5; j++) if ((j * v + i) % 4) F.box([-.5 + j * .25, y, .05 + (j * 3 % 4) * .08], .05, .46, .74, BOARD, [0, 0, rnd(-.12, .12)], .012); }
  if (v % 2) F.box([.45, 2.62, .5], .10, .05, .03, GLOW, [0, 0, 0], .01, { w: v % 4 === 1 ? AMBER : CYAN });
}

/* ---------- the places worth raiding: middle x, z and heading, straight from sites.js; local +Z is the way in ---------- */
export const AREAS = Object.fromEntries(SITES.map(s => [s.id, [s.x, s.z, s.a]]));
export const inArea = ([x, z, a], r, f) => [x + r * C(a) + f * S(a), z - r * S(a) + f * C(a)];      // r = to the right of someone walking out, f = toward the way in

/* ---------- where they lie: kind, metres right, metres toward the way in, yaw, lean x, lean z, how far sunk, size, lift ---------- */
// lift: metres above the sand (indoors), or the name of a height in TOPS. In the city r and f are metres from the Light Well, f back toward the crash.
// what each place is good for follows RES 'from' in data.js. Saved games count machines in this order, so only ever add new ones at the very end.
const hC = (X, Z) => height(520 + X, -2750 + Z);
export const TOPS = { well: 12.4, steps: Math.max(...[[-22, 18], [22, 18], [0, 0], [-22, -18], [22, -18]].map(([a, b]) => hC(52 + a, 300 + b))) + 24.3, lookout: hC(-205, -72) + 42, high: hC(-58, 392) + 21.4 }; TOPS.garden = TOPS.steps + 1;
export const MACHINES = {
  hall: [['data rack', 3.9, 9.4, -1.35, .03, -.05, .1, 1], ['data rack', -4.1, -1.2, 1.4, -.04, .06, .15, 1], ['power core', 6.9, -8.5, -.7, .04, .05, .15, .95],
    ['memory monolith', -37, 24, .5, -.06, .08, .3, 1.1], ['data rack', -43, -3, 1.2, .05, .04, .1, 1.05], ['memory monolith', -34, -31, 2.4, .10, -.08, .4, 1.15],
    ['dead walker', 10, 34, -2.0, .05, -.08, .15, 1.1], ['relay dish', -14, 43, .5, .05, -.06, .15, 1.1], ['data rack', 41, 14, -1.5, .05, -.10, .1, 1]],
  street: [['sand skiff', -2.6, 14, .5, .10, .12, .28, 1.05], ['sand skiff', 2.9, -13, -2.5, -.12, -.16, .35, 1.05], ['street screen', 4.7, 1.5, -.9, .04, .09, .15, 1],
    ['dew condenser', -41, 3, .4, -.05, .08, .25, 1.1], ['dew condenser', -36, -7, 2.0, .06, -.05, .25, 1], ['dew condenser', 41, 11, -1.4, .04, .05, .2, 1], ['dew condenser', 15, 47, 2.8, .04, .06, .2, 1],
    ['sand skiff', 32, -30, 1.3, .10, -.10, .3, 1.05], ['street screen', -19, 31, 2.7, .05, -.08, .15, 1.05], ['dead walker', -4, -52, .3, .05, .10, .15, 1.05]],
  yard: [['coil pylon', -7.5, 5, .4, .08, .10, .25, 1.25], ['relay dish', 8.2, -3.4, -.5, -.05, .08, .25, 1.05], ['power core', -33, 25, .9, .05, .06, .15, 1.05], ['power core', 25, -22, -1.9, -.05, .08, .2, 1.1],
    ['coil pylon', 35, 10, -.4, -.06, .14, .3, 1.15], ['coil pylon', -24, -38, 1.9, .07, -.09, .3, 1.2], ['relay dish', 27, 37, 2.6, .05, .06, .2, 1.15], ['dead walker', -41, -4, 1.2, .04, -.08, .15, 1.1]],
  row: [['kitchen range', -14.9, 62, 1.57, 0, 0, 0, 1, .1], ['sand cart', 1.6, 55, .4, .04, .03, .12, 1], ['dry planter', -6.4, 53.5, 1.5, .03, .02, .1, 1], ['street screen', 5.4, 45, -1.3, .04, .08, .15, .9], ['sand cart', -2.4, 33, 2.6, .05, -.05, .15, 1.05], ['water pump', 19, 14, -1.6, .02, .03, .1, 1.1],
    ['dry planter', 6.4, 22, 1.6, .02, .04, .1, 1], ['dew condenser', -20, -24, 1.4, .04, .05, .2, .95], ['sand cart', 2.2, 4, -.5, .08, .1, .2, 1], ['street screen', -5.6, -4, 1.4, .05, -.07, .15, .9], ['kitchen range', 14.6, -30, -1.57, .02, .02, .05, 1], ['sand cart', -1.6, -22, 3.5, .04, .06, .12, 1],
    ['water pump', 8, -60, -.6, .02, .03, .1, 1.1], ['dry planter', -6.5, -38, 1.5, .04, .02, .12, 1], ['dew condenser', 21, -8, -1.8, .05, .05, .2, 1], ['street screen', 5.6, -48, -1.2, .03, .08, .15, .95], ['sand cart', -8, -62, 1.1, .05, .06, .15, 1.05], ['sand cart', 20, 40, .6, .1, .05, .2, 1]],
  dunes: [['sand cart', -13, 21, .8, .05, .04, .12, 1], ['water pump', -36, 20, 1.6, .02, .03, .1, 1.15], ['sand cart', -14, 38, 2.4, .04, .06, .15, 1], ['kitchen range', -17, 12, 1.4, .03, .02, .08, 1], ['dew condenser', -39, -10, .8, .04, .05, .2, 1], ['dry planter', -20, -5, 0, .02, .03, .1, 1], ['street screen', -14, 5, 1.3, .03, .08, .15, .95],
    ['sand cart', 3, 8, 1.7, .06, .08, .15, 1.05], ['dew condenser', 26, 14, -1.2, .05, .04, .2, 1], ['sand cart', -14, -34, -.6, .05, .04, .12, 1], ['water pump', 10, -50, 2.8, .03, .03, .12, 1.1], ['dry planter', -17, 50, .3, .02, .03, .1, 1], ['street screen', -3, 52, 2.8, .04, .08, .15, .9], ['sand cart', 25, -20, 2.0, .1, .1, .25, 1],
    ['water pump', -26, -62, .4, .03, .03, .1, 1.1], ['dew condenser', -52, 42, 1.2, .05, .04, .2, 1], ['sand cart', 34, 8, -.8, .08, .05, .2, 1.05]],
  mast: [['sand cart', 3.4, 44, .5, .05, .04, .12, 1], ['water pump', -21, 24, 1.5, .02, .03, .1, 1.15], ['kitchen range', 21, 40, -1.4, .03, .02, .06, 1], ['dry planter', -4, 30, 1.5, .02, .02, .1, 1], ['street screen', 4.6, 20, -1.2, .03, .08, .15, .95], ['sand cart', -2.4, 12, 2.4, .05, .06, .15, 1],
    ['dew condenser', 20, -8, -1.4, .04, .05, .2, 1], ['dry planter', 4.6, 2, 1.6, .02, .03, .1, 1], ['sand cart', 2.2, -20, -.7, .05, .05, .12, 1.05], ['street screen', -4.8, -14, 1.3, .04, -.08, .15, .9], ['water pump', 20, -34, -1.0, .02, .03, .12, 1.1], ['kitchen range', -5, -42, 1.4, .03, .03, .08, 1],
    ['sand cart', -4, -52, 1.9, .06, .05, .15, 1], ['dew condenser', -24, -6, 1.2, .05, .04, .2, 1], ['dry planter', 22, 18, .2, .03, .02, .1, 1], ['street screen', 14, 58, 2.4, .04, .08, .15, .95], ['water pump', 9, -64, .4, .03, .02, .1, 1.1], ['sand cart', -14, 60, 1.2, .08, .06, .18, 1]],
  maw: [['light projector', 7.6, -1, 2.2, .04, .05, .1, 1, 'pit'], ['power core', -52, 24, 1.6, .05, .05, .2, 1.1], ['dead walker', 54, -12, -1.4, .05, -.08, .15, 1.15], ['gyro engine', -7.5, 2, -1, .03, .05, .1, 1, 'pit'], ['sand cart', 8, 54, .6, .05, .04, .12, 1.05], ['sand cart', 42, 34, 2.2, .06, .06, .15, 1], ['data rack', 26, 54, 2.8, .04, .06, .1, 1], ['dead walker', -34, -48, .7, .05, .06, .15, 1.1], ['water pump', -30, 56, 2.6, .03, .02, .1, 1.1]],
  city: [['light projector', 92, 291, .4, 0, 0, .05, 1, 'garden'], ['light projector', -205, -72, 2.2, 0, 0, .05, 1.1, 'lookout'], ['light projector', -266, 327, -2.0, 0, 0, .05, 1, 'high'], ['gyro engine', 27, -8, -1.4, 0, 0, .05, 1.2, 'well'], ['gyro engine', -26, 10, 1.4, 0, 0, .05, 1.2, 'well'], ['light projector', 6, -27, 0, 0, 0, .05, 1.2, 'well'],
    ['sky anchor', 44, 289, .5, .04, .05, .1, 1, 'steps'], ['sky anchor', -72, 330, .8, .08, .1, .3, 1.2], ['sky anchor', 104, 160, -1.4, .1, .06, .3, 1.15], ['gyro engine', 160, 188, .3, .05, .04, .2, 1.1], ['data rack', -38, 116, 2.4, .03, .04, .1, 1], ['memory monolith', 52, 128, -1.2, .04, .05, .2, 1.05], ['data rack', -40, 258, 1.6, .03, .04, .1, 1], ['data rack', 62, 236, -1.5, .04, .04, .1, 1],
    ['memory monolith', 126, 232, 3, .05, .05, .2, 1], ['light projector', 178, 162, -1.5, .03, .03, .1, 1], ['sky anchor', 0, -318, .3, .08, .05, .3, 1.25], ['gyro engine', -30, -172, 1.4, .04, .04, .15, 1.05], ['dead walker', 40, -194, -1.6, .04, .05, .15, 1], ['memory monolith', 40, -286, -1.5, .05, .04, .2, 1.05], ['sky anchor', -156, 78, 2.6, .08, .05, .3, 1.15], ['data rack', -146, 44, -1.5, .03, .04, .1, 1],
    ['memory monolith', -214, -2, .2, .04, .06, .2, 1.05], ['light projector', 236, -168, .7, .03, .03, .1, 1.1], ['gyro engine', 268, -214, -2.4, .06, .05, .2, 1.15], ['sky anchor', 152, -94, .7, .06, .05, .2, 1], ['dead walker', -256, 62, 0, .05, .05, .15, 1.05], ['gyro engine', -318, 36, 1.6, .06, .04, .2, 1.15], ['sky anchor', -210, 90, -1, .08, .06, .3, 1.2], ['dead walker', 22, 402, -2.4, .06, .08, .2, 1.15],
    ['relay dish', -26, 436, .7, .05, .06, .2, 1.15], ['coil pylon', 260, 110, -1, .06, .08, .25, 1.2], ['coil pylon', -290, -120, .8, .06, .08, .25, 1.2], ['dead walker', 120, -262, .4, .05, .08, .2, 1.1], ['sand skiff', 210, 240, 1, .1, .1, .3, 1.05], ['street screen', -22, 214, 1.5, .04, .08, .15, 1.1], ['street screen', 22, 168, -1.5, .04, .08, .15, 1.1], ['sand cart', 110, 207, .8, .05, .05, .15, 1.05], ['sand cart', 190, 206, 2.2, .05, .05, .15, 1.05], ['sand cart', -90, 60, 1.2, .06, .05, .15, 1.05], ['sky anchor', -100, -290, 1.9, .08, .05, .3, 1.2]],
};

function drift(G, x, z, r, yaw) { // sand banked against the windward side, tailing off behind
  const R = r * 1.9, cx = x + S(yaw) * r * .5, cz = z + C(yaw) * r * .5, o = rnd(0, 9);
  G.grid((u, v) => { const a = u * 2 * PI, q = v * R * (1 + .25 * C(a - yaw * -1) + .10 * S(a * 3 + o)), X = cx + S(a) * q, Z = cz + C(a) * q, b = (1 - v * v) ** 2; return V(X, height(X, Z) - .10 + b * (.42 + .16 * S(a * 2 + o)) * Math.min(1, r / 1.6) * (1 - .35 * S(v * 9 + a) * v), Z); }, 24, 7, SAND, { raw: true });
}
export const onSand = (x, z, y = 0) => V(x, height(x, z) + y, z);
function litter(G, x, z, r) {
  for (let i = 0; i < 9; i++) { const a = rnd(0, 6.28), d = r + rnd(.2, 2.6), X = x + S(a) * d, Z = z + C(a) * d, s = rnd(.14, .42), m = M4(X, height(X, Z) + s * .06, Z, rnd(-.6, .6), rnd(0, 6), rnd(-.6, .6));
    if (i % 3 === 2) G.ring([X, height(X, Z) + .03, Z], s * .6, s * .13, [PI / 2 + rnd(-.5, .5), rnd(-.5, .5), 0], i % 2 ? GOLD : DARK, 12, rnd(3, 6.28), 5); else if (i % 3) G.box([0, 0, 0], 1, 1, 1, i % 2 ? BOARD : DARK, [0, 0, 0], .06, { m: m.multiply(M4(0, 0, 0, 0, 0, 0, [s, .09, s * .7])) }); else G.plate(moved((u, v) => V((u - .5) * s * 1.8 * (1 - v * .4), .18 * s * C((u - .5) * 3) , (v - .5) * s * 1.4 + jag(u, i, .1)), m), 4, 2, .035); }
  for (let i = 0; i < 2; i++) { let a = rnd(0, 6.28), X = x + S(a) * r * .5, Z = z + C(a) * r * .5; const q = []; for (let j = 0; j < 7; j++) { q.push(onSand(X, Z, j < 1 ? .25 : .035 + .06 * S(j * 2.1 + i))); X += S(a) * .75; Z += C(a) * .75; a += rnd(-.7, .7); } G.tube(q, rnd(.035, .065), CABLE, { seg: 5, n: 20 }); }
}

let SPARK = {};
const live = new WeakMap(), up = V(0, 1, 0), nrm = V(), qa = new T.Quaternion();
// [how wide, [[part, what it gives]...]] for every kind, so nothing has to be built just to know it
const TABLE = {
  'power core': [1.9, [['Cracked power cell', 'core'], ['Shell plate', 'plate'], ['Coolant coil', 'coolant'], ['Cell wiring', 'cable']]],
  'dead walker': [1.9, [['Dead eye', 'circuit'], ['Back carapace', 'plate'], ['Walker heart', 'core'], ['Nerve cables', 'cable']]],
  'coil pylon': [1.25, [['Induction coil', 'coil'], ['Emitter head', 'circuit'], ['Snapped arm', 'plate'], ['Hanging cables', 'cable']]],
  'memory monolith': [1.6, [['Door panel', 'plate'], ['Memory boards', 'circuit'], ['Memory core', 'core'], ['Spilled wiring', 'cable']]],
  'dew condenser': [1.9, [['Coolant pod', 'coolant'], ['Small coolant pod', 'coolant'], ['Vent cowl', 'plate'], ['Hoses', 'cable']]],
  'relay dish': [1.8, [['Dish petals', 'plate'], ['Feed horn', 'circuit'], ['Drive cell', 'core'], ['Signal cables', 'cable']]],
  'data rack': [1.05, [['Logic blades', 'circuit'], ['Power brick', 'core']]],
  'sand skiff': [1.75, [['Canopy', 'plate'], ['Thruster', 'coil'], ['Nose sensor', 'circuit']]],
  'street screen': [0.95, [['Screen face', 'circuit'], ['Loose wiring', 'cable']]],
  'light projector': [1.6, [['Great lens', 'lens'], ['Heart lens', 'lens'], ['Alloy hood', 'alloy'], ['Aiming brain', 'circuit']]],
  'gyro engine': [2, [['Gold gimbal', 'alloy'], ['Inner gimbal', 'alloy'], ['Spin core', 'core'], ['Damper fluid', 'coolant']]],
  'sky anchor': [1.7, [['Anchor claw', 'alloy'], ['Second claw', 'alloy'], ['Alloy sleeve', 'alloy'], ['Chain cable', 'cable']]],
  'dry planter': [1.35, [['Sleeping pods', 'seed'], ['Sleeping pods', 'seed'], ['Watering pipe', 'coolant']]],
  'water pump': [1.55, [['Flywheel', 'plate'], ['Water cylinders', 'coolant'], ['Gauges', 'circuit'], ['Hoses', 'cable']]],
  'sand cart': [1.45, [['Wheel', 'plate'], ['Cart sides', 'plate'], ['Sealed boxes', 'plate'], ['Rope coil', 'cable']]],
  'kitchen range': [1.3, [['Oven door', 'plate'], ['Cooker hood', 'plate'], ['Heat control', 'circuit'], ['Range wiring', 'cable']]],
};
const kits = {}, none = new T.BufferGeometry(); none.setAttribute('position', new T.Float32BufferAttribute([], 3));
const kitOf = kind => kits[kind] ??= (() => { const d = KINDS[kind](); d.pop(); const [frame, ...ps] = d; return { frame, ps: ps.map(([name, resource, k]) => { const g = k.geo(), c = V(); g.computeBoundingBox(); g.boundingBox.getCenter(c); g.translate(-c.x, -c.y, -c.z); g.computeBoundingBox(); return { name, resource, g, c }; }) }; })();
export const kindInfo = () => Object.keys(KINDS).map(k => { const d = KINDS[k](), r = d.pop(); return [k, r, d.slice(1).map(q => [q[0], q[1]])]; });
const SHOW = 170, PARTS = 62;                          // metres: the carcasses, and the loose parts on them
export function machines() {
  const out = new T.Group(); out.list = []; out.solids = []; out.sites = [];
  for (const [place, L] of Object.entries(MACHINES)) { const A = AREAS[place];
    for (const [kind, r, f, turn, lx, lz, sink, size, lift = 0] of L) {
      const [x, z] = inArea(A, r, f), [R, parts] = TABLE[kind], m = new T.Group(); m.name = kind; m.position.set(x, (lift === 'pit' ? pitGround(x, z) : typeof lift === 'string' ? TOPS[lift] : height(x, z) + lift) - sink, z); m.scale.setScalar(size);
      (lift ? nrm.copy(up) : normalAt(x, z, 1.5, nrm)).lerp(up, .4).normalize(); m.quaternion.setFromUnitVectors(up, nrm).multiply(new T.Quaternion().setFromEuler(new T.Euler(lx, A[2] + turn, lz, 'YXZ'))); m.updateMatrixWorld(true);
      m.userData = { machine: kind, r: R * size, lift, parts: parts.map(([name, resource]) => { const mesh = new T.Mesh(none, skin); mesh.name = name; mesh.visible = false; mesh.layers.enable(1); m.add(mesh); return { name, resource, mesh, stripped: false }; }) };
      let s = out.sites.find(q => q.place === place && Math.hypot(q.x - x, q.z - z) < 55); if (!s) { s = { place, x, z, n: 0, list: [], box: new T.Group(), kit: null, done: false }; out.sites.push(s); } s.list.push(m); s.box.add(m);
      out.list.push(m); out.solids.push({ x, z, r: R * size }); live.set(m, out);
    } }
  // one small piece of work per frame: a kind of machine, then one carcass, then the finished mesh
  const build = s => {
    const m = s.list[s.n]; if (m && !kits[m.name]) { const k = seed; seed = 41 + m.name.length * 977; kitOf(m.name); seed = k; return; }
    if (m) { const K = kitOf(m.name), { x, z } = m.position; s.kit ??= new Kit(); s.n++; seed = 1000 + Math.round(Math.abs(x * 31 + z * 17)); s.kit.merge(K.frame, m.matrixWorld); if (!m.userData.lift) { drift(s.kit, x, z, m.userData.r, 2.5 + rnd(-.5, .5)); litter(s.kit, x, z, m.userData.r); } K.ps.forEach(({ g, c }, i) => { const p = m.userData.parts[i]; p.mesh.geometry = g; if (!p.stripped) { p.mesh.position.copy(c); p.mesh.visible = true; } }); return; }
    const f = new T.Mesh(s.kit.geo(), skin); f.layers.enable(1); s.box.add(f); s.kit = null; s.done = true; };
  let beat = 0; out.src = [];
  out.near = p => { let best = null, bd = SHOW + 60; for (const s of out.sites) { const d = Math.hypot(s.x - p.x, s.z - p.z), on = d < SHOW; if (on !== (s.box.parent === out)) on ? out.add(s.box) : out.remove(s.box); if (!s.done && d < bd) { bd = d; best = s; } if (on) for (const m of s.list) m.visible = Math.hypot(m.position.x - p.x, m.position.z - p.z) < PARTS; }
    if (best) build(best); if (!(beat++ % 40)) out.src = out.list.filter((m, i) => SPARK[m.name] && i % 3 === 0 && Math.hypot(m.position.x - p.x, m.position.z - p.z) < 110).slice(0, 7).map(m => m.localToWorld(V(...SPARK[m.name]))); };
  out.busy = () => out.sites.some(s => s.box.parent === out && !s.done);

  // sparks from a few torn wires
  const NS = 28, sp = new T.InstancedMesh(new T.TetrahedronGeometry(1), mat('void main(){ put(mix(vec3(.55,.95,1.),vec3(1.,.93,.62),vP.x),vec3(0.),vZ,.5,0.); }'), NS), O = new T.Object3D();
  { const n = sp.geometry.attributes.position.count; sp.geometry.setAttribute('aP', new T.Float32BufferAttribute(new Float32Array(n * 4).fill(1), 4)); sp.geometry.setAttribute('aId', new T.Float32BufferAttribute(new Float32Array(n), 1)); } sp.frustumCulled = false; out.add(sp);
  SPARK = { 'power core': [.9, 1.3, 1.1], 'memory monolith': [.3, 2.4, .8], 'coil pylon': [.95, 3.8, .1], 'relay dish': [.3, 1.6, .4], 'data rack': [.3, 2.6, .5], 'sand skiff': [.9, 1.2, .8], 'street screen': [.5, 3.9, .4], 'gyro engine': [1.5, 1.4, .5], 'water pump': [-.4, 2.2, .6] };
  out.falling = []; let last = null;
  out.update = t => {
    const dt = last === null ? 0 : Math.min(.05, Math.max(0, t - last)); last = t;
    const src = out.src; sp.visible = src.length > 0; if (src.length) for (let i = 0; i < NS; i++) { const e = i % src.length, beat = t * .45 + e * .37, k = Math.floor(beat), a = (beat - k) / .45, h = q => { const s = S(k * 127.1 + i * 311.7 + q * 74.7) * 43758.5; return s - Math.floor(s); }, on = a < .55 && h(9 - i) < .75 && Math.floor(h(5) * 1.4) === 0; O.position.copy(src[e]); if (on) { O.position.x += (h(1) - .5) * 3 * a; O.position.z += (h(2) - .5) * 3 * a; O.position.y += h(3) * 2.4 * a - 5 * a * a; } O.scale.setScalar(on ? .035 * (1 - a / .55) : 0); O.rotation.set(i, a * 9, 0); O.updateMatrix(); sp.setMatrixAt(i, O.matrix); } sp.instanceMatrix.needsUpdate = true;
    for (let i = out.falling.length; i--;) { const f = out.falling[i], p = f.mesh.position; f.t += dt; f.v.y -= 11 * dt; p.addScaledVector(f.v, dt); f.mesh.quaternion.premultiply(qa.setFromAxisAngle(f.axis, f.spin * dt)); const g = height(p.x, p.z) + f.rest, near = cl(1 - (p.y - g) / 1.0);
      f.mesh.quaternion.slerp(f.q, 1 - Math.exp(-dt * (2 + 12 * near))); if (p.y <= g) { p.y = g; f.spin *= .3; f.v.x *= .45; f.v.z *= .45; f.v.y = f.v.y < -1.5 ? -f.v.y * .22 : 0; }
      if (f.t > 2.2 || (f.t > .8 && p.y - g < .01 && Math.abs(f.v.y) < .2 && f.mesh.quaternion.angleTo(f.q) < .01)) { p.y = g; f.mesh.quaternion.copy(f.q); out.falling.splice(i, 1); } }
  };
  return out;
}

export function strip(machine, i) {
  const part = machine.userData.parts[i], out = live.get(machine); if (!part || part.stripped || !out) return null;
  part.stripped = true; const o = part.mesh, s = o.geometry.boundingBox.getSize(V()).multiplyScalar(machine.scale.x), ax = s.x < s.y && s.x < s.z ? V(1, 0, 0) : s.y < s.z ? V(0, 1, 0) : V(0, 0, 1), thin = Math.min(s.x, s.y, s.z);
  out.attach(o); const p = o.position, d = V(p.x - machine.position.x, 0, p.z - machine.position.z), f = V(S(i * 2.2 + .4), 0, C(i * 2.2 + .4)); d.lengthSq() < .12 ? d.copy(f) : d.normalize().addScaledVector(f, .5); d.normalize();
  // it comes to rest flat on its thinnest side, pressed a little way into the sand
  const L = p.clone().addScaledVector(d, 2.2), n = normalAt(L.x, L.z), face = ax.clone().applyQuaternion(o.quaternion); if (face.y < 0) face.negate();
  const q = new T.Quaternion().setFromUnitVectors(face, n).multiply(o.quaternion);
  out.falling.push({ mesh: o, v: d.clone().multiplyScalar(2.9).setY(2.6), axis: V(d.z, 0, -d.x), spin: 2.6, q, rest: thin * .36, t: 0 });
  return part.resource;
}
