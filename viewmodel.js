// The rifle in the player's hands: its shape, its own ink shader, and the parts that move.
// Gun space: x right, y up, -z towards the muzzle. The origin is just above the pistol grip. Lengths are real metres.
// It hangs on the camera and is drawn into the very front slice of the depth range, so it never cuts into walls.
import * as T from 'three';
import { U, COMMON, OUT, VERT } from './ink.js';

export const VM = {                           // what the shader needs to know about the gun right now
  uVP: { value: new T.Matrix4() }, uHeat: { value: 0 }, uCharge: { value: 0 }, uMode: { value: 0 }, uVent: { value: 0 }, uBoot: { value: 1 }, uAds: { value: 0 },
  uTint: { value: new T.Vector3(.35, .95, .98) }, uFlash: { value: 0 }, uMuz: { value: new T.Vector3() }, uZone: { value: new T.Vector3(0, 0, 0) },
};
const K = { WHITE: 0, DARK: 1, GLOW: 2, HOT: 3, ORANGE: 4, STEEL: 5, RUBBER: 6, SUIT: 7, SCREEN: 8, CELL: 9, GLOVE: 10, LENS: 11, FLASH: 12, ARMOUR: 13 };

const skin = new T.ShaderMaterial({ glslVersion: T.GLSL3, side: T.DoubleSide, uniforms: { ...U, ...VM },
  vertexShader: VERT.replace('void main(){', 'uniform mat4 uVP;\nvoid main(){').replace(/vec4 v=viewMatrix\*w;.*$/m, 'vec4 v=modelViewMatrix*q; vZ=-v.z; gl_Position=uVP*v; gl_Position.z=gl_Position.z*.1-gl_Position.w*.89;'),
  fragmentShader: COMMON + OUT + /* glsl */`
in vec4 vP; in float vId, vZ; in vec3 vR, vW, vN;
uniform float uHeat, uCharge, uMode, uVent, uBoot, uAds, uFlash; uniform vec3 uTint, uMuz, uZone; uniform mat4 uVP;
float seg(vec2 p,vec2 a,vec2 b){ vec2 d=b-a; return length(p-a-d*clamp(dot(p-a,d)/dot(d,d),0.,1.)); }
void main(){
  vec3 n=normalize(gl_FrontFacing?vN:-vN), r=vR*30.; float k=floor(vP.x+.5), u=vP.y, v=vP.z, id=vId;
  vec3 V=normalize(cameraPosition-vW), up=normalize(vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1])), rt=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]);
  vec3 L=normalize(uSun*.75+up*.65-rt*.30+V*.35); float l=dot(n,L), s=shadow(vW), nz=n3(r*.45), nf=n3(r*1.9), glow=0., ink=0., spec=.3;
  vec3 INK=vec3(.085,.05,.14), hot=mix(vec3(1.,.48,.10),vec3(1.,.92,.60),smoothstep(.55,1.,uHeat)), c=vec3(.90,.87,.87), warm=mix(mix(uTint,vec3(1.,.80,.25),smoothstep(.38,.48,uHeat)),mix(vec3(1.,.52,.14),vec3(1.,.27,.22),smoothstep(.86,.90,uHeat)),smoothstep(.66,.72,uHeat));
  if(k==0.||k==13.){                                                       // ceramic: bevels (u=1) rubbed bright, chips along them
    c=mix(c,vec3(.985,.95,.92),u*.8); float chip=u*smoothstep(.66,.68,n3(r*2.7)); c=mix(c,vec3(.36,.30,.42),chip); c=mix(c,c*vec3(.86,.82,.90),smoothstep(.62,.64,n3(r*vec3(.7,1.6,.5)+4.))*.55); spec=.55;
    ink=ln(r.z*.9+r.y*.35+nz*.1,.035)*step(.66,n3(r*vec3(.6,2.4,.6)+9.))*.6; }
  else if(k==1.){ c=mix(vec3(.245,.21,.315),vec3(.315,.27,.395),step(.58,nz)*.6); c=mix(c,vec3(.55,.49,.63),u*.8); }
  else if(k==2.){ glow=1.; c=uTint*(.75+.25*uBoot); c=mix(c,vec3(1.),uCharge*.6*step(.5,fract(uTime*18.))); if(u>.5) c=warm; }
  else if(k==3.){ float h=smoothstep(.05,.85,uHeat); float rib=step(.5,fract(vR.z*62.)); c=mix(vec3(.30,.25,.37),vec3(.19,.15,.25),rib); vec3 e=mix(vec3(.85,.20,.16),hot,h); glow=step(.12,h); c=mix(c,e*(rib>.5?.72:1.),smoothstep(.08,.35,h)); spec=.6; }
  else if(k==4.){ c=mix(vec3(.96,.45,.16),vec3(1.,.62,.28),u*.8); c=mix(c,vec3(.45,.30,.34),smoothstep(.66,.68,n3(r*2.9))*.9); }
  else if(k==5.){ c=vec3(.62,.58,.69); c=mix(c,vec3(.87,.84,.90),step(.55,fract(vR.y*9.+vR.x*14.+nz*.5))*.6); spec=1.; }
  else if(k==6.){ c=vec3(.19,.16,.25); ink=ln((vR.y+vR.z*.5)*190.,.30)*.7; spec=.12; }
  else if(k==7.){ c=mix(vec3(.95,.44,.16),vec3(.76,.29,.15),smoothstep(.50,.55,n2(vec2(v*5.+u*2.,u*9.)))*.75); ink=max(ln(v*11.+.12*sin(u*18.),.05)*.45,smoothstep(.60,.63,n2(vec2(v*46.,u*7.)))*.6); spec=.1; }
  else if(k==10.){ c=mix(vec3(.275,.235,.35),vec3(.36,.31,.44),step(.55,nz)*.5); ink=ln(v*5.,.09)*.55; spec=.15; }
  else if(k==9.){                                                          // energy cell: full when cool, drains as the gun heats
    glow=1.; float lv=1.-uHeat, y=v, b=step(y,lv); vec3 e=warm; float fl=.5+.5*sin(y*38.-uTime*9.+sin(u*6.283)*1.6); c=mix(vec3(.10,.08,.17),e*(.80+.32*step(.55,fl)),b); c=mix(c,vec3(1.,.99,.92),smoothstep(.05,.02,abs(y-lv))*step(.02,uHeat)); c=mix(c,vec3(1.),step(.70,dot(n,normalize(L+up)))*.75); }
  else if(k==8.){                                                          // the little screen: mode mark on top, heat bar below
    glow=1.; vec2 q=vec2(u,v); c=vec3(.075,.06,.15); vec3 e=warm; float a=0.; vec2 w=fwidth(q);
    float x=(q.x-.08)/.84, bars=step(0.,x)*step(x,1.)*step(.12,q.y)*step(q.y,.40); float cell=step(.18,fract(x*10.)); float lit=step(floor(x*10.)/10.+.02,uHeat); c=mix(c,mix(e*.26,e,lit),bars*cell);
    if(uZone.z>.5){ float z=step(uZone.x,x)*step(x,uZone.y); c=mix(c,vec3(1.,.84,.41),bars*z*.8); c=mix(c,vec3(1.),step(abs(x-uVent),.03)*bars); }
    vec2 p=vec2((q.x-.5)*1.5,q.y-.68); if(uMode<.5){ for(int i=0;i<3;i++) a=max(a,step(seg(p,vec2(-.38+float(i)*.28,0.),vec2(-.22+float(i)*.28,0.)),.055)); }
    else if(uMode<1.5){ a=max(step(seg(p,vec2(-.45,0.),vec2(.30,0.)),.030),step(abs(p.x-.38)*.8+abs(p.y),.11)); a=max(a,step(seg(p,vec2(-.45,0.),vec2(-.45+.75*uCharge,0.)),.085)); }
    else { for(int i=0;i<4;i++){ float g=(float(i)-1.5)*.15; a=max(a,step(seg(p,vec2(-.12,g*.45),vec2(.34,g)),.028)); } a=max(a,step(length(p+vec2(.24,0.)),.07)); }
    c=mix(c,e,a); if(uHeat>.93||uZone.z>.5) c=mix(c,hot,a*step(.5,fract(uTime*5.))*.8); c*=.88+.12*step(.5,fract(q.y*17.)); float on=smoothstep(0.,.02,uBoot-abs(q.y-.5)*2.*(1.-uBoot)-.02); c=mix(vec3(.05,.04,.10),c,on); }
  else if(k==11.){                                                         // sight glass. The mark sits at the true aim point however the gun moves
    vec4 q=uVP*(viewMatrix*vec4(vW,1.)); vec2 a=q.xy/q.w; a.x*=uVP[1][1]/uVP[0][0]; float d=length(a), px=fwidth(d)+1e-5, m=0.;
    float R=uMode<.5?.045:uMode<1.5?.030:.085; m=max(1.-smoothstep(px*.8,px*1.8,abs(d-R)-.0022),step(d,.0050+px*.5)); if(uMode<1.5) m=max(m,step(min(abs(a.x),abs(a.y)),.0024+px*.5)*step(R,d)*step(d,R+.035)); if(uMode>.5&&uMode<1.5) m=max(m,step(abs(d-R+.010),.006)*step(atan(a.x,a.y)/6.283+.5,uCharge));
    float h=max(1.-step(.0052,abs(d-R)),step(d,.0085)); if(uMode<1.5) h=max(h,step(min(abs(a.x),abs(a.y)),.0050)*step(R-.004,d)*step(d,R+.039)); m*=step(.55,uAds); h*=step(.55,uAds); float gl=step(.5,fract((u+v*.6)*1.15+.1))*step(fract((u+v*.6)*1.15+.1),.60); if(max(m,h)<.5&&(gl<.5||uAds>.4)) discard; c=m>.5?mix(vec3(1.,.97,.86),uTint,.30):h>.5?INK:vec3(.80,.93,1.); put(c,vec3(0.,0.,1.),vZ,-1.,0.); return; }
  else if(k==12.){ glow=1.; float w=v; c=u<.5?vec3(1.,.99,.90):mix(vec3(1.,.80,.30),uTint,step(1.5,u)); }

  float t=l+(nz-.5)*.14, lit=smoothstep(.10,.15,t)*mix(.0,1.,s), sh=1.-smoothstep(.10,.15,t);
  vec3 lo=c*(k==0.||k==13.?vec3(.62,.53,.76):vec3(.50,.42,.66)), o=mix(lo,c,smoothstep(.10,.15,t)); o=mix(o,o*vec3(.70,.60,.82),(1.-s)*.8);
  o=mix(o,mix(c*1.10+vec3(.05,.04,.0),vec3(1.,.93,.74),k==0.||k==13.?.55:.12),smoothstep(.70,.74,t)*s);
  vec3 H=normalize(L+V); o+=spec*vec3(.55,.45,.36)*step(.965,dot(n,H)+(nf-.5)*.02)*(.35+.65*s);
  float hz=pen((r.x+r.y*1.25+r.z*.75)*1.3+nz*.5,.24,6.5)*smoothstep(.34,.56,n3(r*.9+2.)); if(k!=6.) o=mix(o,INK,hz*(sh*.55+(1.-smoothstep(.15,.34,t))*.25));
  o=mix(o,INK,ink*.8);
  vec3 f=uMuz-vW; float fd=length(f); o+=mix(c,vec3(1.),.35)*mix(uTint,vec3(1.,.82,.45),.6)*uFlash*floor(max(dot(n,f/fd)*.75+.30,0.)/(1.+fd*fd*5.)*4.+.5)/4.;
  vec3 e2=vW-uMuz; o+=c*hot*smoothstep(.5,1.,uHeat)*max(dot(n,normalize(f+up*.05)),0.)*.22/(1.+fd*fd*9.);   // heat glowing back along the gun
  if(glow>.5) o=c;
  put(o,(viewMatrix*vec4(n,0.)).xyz*(glow>.5?.35:1.),vZ,fract(id*.618)+.1,0.);
}` });

/* ---------- geometry ---------- */
const add = (a, b, s = 1) => [a[0] + b[0] * s, a[1] + b[1] * s, a[2] + b[2] * s], sub = (a, b) => add(a, b, -1), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], nrm = a => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }, mix3 = (a, b, t) => a.map((q, i) => q + (b[i] - q) * t);
let ids = 1; const nid = () => ids += 1.37;
class Form {
  constructor() { this.p = []; this.a = []; this.i = []; }
  tri(a, b, c, k, id, A) { for (const [j, q] of [a, b, c].entries()) { this.p.push(q[0], q[1], q[2]); const e = A[j] || A[0]; this.a.push(k, e[0], e[1], 0); this.i.push(id); } }
  quad(a, b, c, d, k, id = nid(), A = [[0, 0]]) { this.tri(a, b, c, k, id, [A[0], A[1] || A[0], A[2] || A[0]]); this.tri(a, c, d, k, id, [A[0], A[2] || A[0], A[3] || A[0]]); }
  loft(R, k, { id = nid(), u = 0, cap = 3, uv = 0 } = {}) { const m = R[0].length, q = R.length - 1; for (let j = 0; j < q; j++) for (let i = 0; i < m; i++) { const e = (i + 1) % m; this.quad(R[j][i], R[j][e], R[j + 1][e], R[j + 1][i], k, id, uv ? [[i / m, j / q], [(i + 1) / m, j / q], [(i + 1) / m, (j + 1) / q], [i / m, (j + 1) / q]] : [[Array.isArray(u) ? u[j] : u, 0]]); } for (const [b, r] of [[1, R[0]], [2, R[q]]]) if (cap & b) for (let i = 1; i + 1 < m; i++) this.tri(r[0], r[i], r[i + 1], k, id, [[Array.isArray(u) ? 0 : u, b > 1 ? 1 : 0]]); }
  // flat plate on a frame F = {o, x, y, n}: outline pts in x,y, standing from height a to b, with a bright bevel
  slab(F, pts, a, b, k, { bev = .003, id = nid(), u = 0 } = {}) {
    const n = pts.length, at = ([x, y], z) => add(add(add(F.o, F.x, x), F.y, y), F.n, z), I = pts.map((p, i) => { const q = pts[(i + n - 1) % n], r = pts[(i + 1) % n], A = [p[0] - q[0], p[1] - q[1]], B = [r[0] - p[0], r[1] - p[1]], la = Math.hypot(...A) || 1, lb = Math.hypot(...B) || 1, N = [-A[1] / la - B[1] / lb, A[0] / la + B[0] / lb], w = 2 / Math.max(.6, N[0] ** 2 + N[1] ** 2); return [p[0] + N[0] * w * bev, p[1] + N[1] * w * bev]; }), s = Math.sign(b - a);
    const e = k === K.WHITE || k === K.ARMOUR || k === K.DARK || k === K.ORANGE ? 1 : u; this.loft([pts.map(p => at(p, a)), pts.map(p => at(p, b - s * bev))], k, { id, u, cap: 0 }); this.loft([pts.map(p => at(p, b - s * bev)), I.map(p => at(p, b))], k, { id, u: e, cap: 0 }); for (let i = 1; i + 1 < n; i++) this.tri(at(I[0], b), at(I[i], b), at(I[i + 1], b), k, id, [[u, 0]]);
  }
  // side view outline [forward, up], from x = a out to x = b
  side(pts, a, b, k, o) { const F = { o: [0, 0, 0], x: [0, 0, -1], y: [0, 1, 0], n: [1, 0, 0] }; this.slab(F, pts, a, b, k, o); }
  both(pts, a, b, k, o) { this.side(pts, a, b, k, o); this.side(pts, -a, -b, k, o); }
  box(c, h, k, o = {}) { const F = o.F || { o: c, x: [0, 0, -1], y: [0, 1, 0], n: [1, 0, 0] }; F.o = c; const [n, y, x] = h; this.slab(F, [[-x, -y], [x, -y], [x, y], [-x, y]], -n, n, k, { bev: Math.min(n, y, x) * .3, ...o }); }
  tube(P, r, k, { seg = 12, n = P.length * 4, cap = 3, flat = 1, up = [.31, .9, .17], ...o } = {}) { const cv = new T.CatmullRomCurve3(P.map(p => new T.Vector3(...p)), false, 'centripetal'), R = []; let U0 = nrm(up); for (let i = 0; i <= n; i++) { const t = i / n, c = cv.getPoint(t).toArray(), d = cv.getTangent(t).toArray(), a = nrm(add(U0, d, -dot(U0, d))), b = cross(d, a), rr = typeof r === 'function' ? r(t) : r; U0 = a; R.push(Array.from({ length: seg }, (_, j) => { const g = j / seg * 6.28318; return add(add(c, a, Math.cos(g) * rr * flat), b, Math.sin(g) * rr); })); } this.loft(R, k, { cap, uv: 1, ...o }); }
  // rings round the barrel line: [forward, radius] pairs
  spin(L, k, { y = BORE, x = 0, seg = 12, turn = 0, ...o } = {}) { this.loft(L.map(([f, r]) => Array.from({ length: seg }, (_, j) => { const g = (j + turn) / seg * 6.28318; return [x + Math.sin(g) * r, y + Math.cos(g) * r, -f]; })), k, o); }
  mesh() {                                    // smooth where faces meet gently, sharp across real edges
    const p = this.p, N = p.length / 3, fn = new Float32Array(p.length), at = new Map(), out = new Float32Array(p.length);
    for (let i = 0; i < N; i += 3) { const j = i * 3, a = p.slice(j, j + 3), n = cross(sub(p.slice(j + 3, j + 6), a), sub(p.slice(j + 6, j + 9), a)); for (let q = 0; q < 3; q++) { fn.set(n, j + q * 3); const key = p.slice(j + q * 3, j + q * 3 + 3).map(e => Math.round(e * 2e4)).join(); (at.get(key) || at.set(key, []).get(key)).push(i + q); } }
    for (const L of at.values()) for (const i of L) { const a = [fn[i * 3], fn[i * 3 + 1], fn[i * 3 + 2]], la = Math.hypot(...a) || 1e-12, s = [0, 0, 0]; for (const e of L) { if (this.i[e] !== this.i[i]) continue; const b = [fn[e * 3], fn[e * 3 + 1], fn[e * 3 + 2]], c = dot(a, b) / la / (Math.hypot(...b) || 1e-12); if (c > .66) { s[0] += b[0]; s[1] += b[1]; s[2] += b[2]; } } out.set(nrm(s), i * 3); }
    const g = new T.BufferGeometry(), f = (n, a, s) => g.setAttribute(n, new T.Float32BufferAttribute(a, s)); f('position', p, 3); f('normal', out, 3); f('aP', this.a, 4); f('aId', this.i, 1); const m = new T.Mesh(g, skin); m.frustumCulled = false; return m;
  }
}
const BORE = .034, SIGHT = [.128, .070], MUZZLE = [0, BORE, -.655];     // height of the barrel line, sight window centre (up, forward), end of the barrel

function body(G) {
  // graphite spine running the whole length, showing in every gap between the plates
  G.both([[-.20, -.026], [.215, -.030], [.245, -.004], [.245, .050], [.20, .060], [-.20, .055]], 0, .0205, K.DARK);
  // white shells: cross sections, drawn along the gun. [forward, half width, bottom, top, shoulder]
  const shell = (S, k, o) => G.loft(S.map(([f, w, b, t, c]) => [[-w * .86, b, -f], [-w, b + c * .5, -f], [-w, t - c, -f], [-w + c * .8, t, -f], [w - c * .8, t, -f], [w, t - c, -f], [w, b + c * .5, -f], [w * .86, b, -f]]), k, o);
  shell([[-.215, .021, .002, .052, .012], [-.205, .025, -.002, .058, .014], [-.075, .030, -.004, .069, .016], [-.066, .0275, .0, .066, .015]], K.WHITE, { u: [1, 0, 1] });
  shell([[-.052, .0285, .002, .067, .015], [-.043, .0315, -.001, .071, .017], [.128, .0305, .008, .070, .017], [.196, .0265, .020, .062, .014], [.204, .0235, .023, .058, .012]], K.WHITE, { u: [1, 0, 0, 1] });
  shell([[-.066, .024, .004, .063, .014], [-.052, .024, .004, .063, .014]], K.GLOW, { cap: 0 });                             // lit seam between them
  // lower plates, the orange flash, and small hardware
  G.both([[-.036, -.024], [.150, -.026], [.176, -.004], [.150, .005], [-.036, -.004]], .019, .0265, K.WHITE, { bev: .003 });
  G.both([[-.150, -.022], [-.080, -.024], [-.064, -.008], [-.150, -.006]], .019, .0245, K.DARK, { bev: .002 });
  G.both([[.150, .036], [.166, .036], [.150, .060], [.134, .060]], .0285, .0318, K.ORANGE, { bev: .0012 }); G.both([[.174, .034], [.180, .034], [.164, .058], [.158, .058]], .0265, .0305, K.ORANGE, { bev: .0008 });
  G.both([[-.185, .020], [-.110, .022], [-.100, .034], [-.185, .031]], .026, .0305, K.DARK, { bev: .0015 }); for (let i = 0; i < 4; i++) G.both([[-.178 + i * .018, .0225], [-.168 + i * .018, .0225], [-.164 + i * .018, .030], [-.174 + i * .018, .030]], .030, .0312, K.GLOW, { bev: .0004, u: 1 });
  for (const [f, y] of [[-.020, -.014], [.136, -.012], [-.190, .008]]) for (const s of [-1, 1]) G.spinX(f, y, s * .026, s * .0285, .0045, K.STEEL);
  for (const [a, b, k, h] of [[-.182, -.092, K.DARK, .0022], [-.204, -.194, K.ORANGE, .0016], [-.190, -.1865, K.ORANGE, .0016]]) G.slab({ o: [0, 0, 0], x: [0, 0, -1], y: [-1, 0, 0], n: [0, 1, 0] }, [[a, -.0135], [b, -.0150], [b, .0150], [a, .0135]], .058, .0655 + (k === K.DARK ? .0012 : -.0050) + h * .5, k, { bev: .0014 }); for (let i = 0; i < 5; i++) G.box([0, .0680, .100 + i * .0165], [.0085, .0011, .0036], i > 3 ? K.ORANGE : i ? K.STEEL : K.GLOW);
  for (const s of [-1, 1]) G.slab({ o: [0, 0, 0], x: [0, 0, -1], y: [0, 1, 0], n: [s, 0, 0] }, [[-.034, .040], [.050, .040], [.062, .052], [-.034, .052]].slice()[s > 0 ? 'slice' : 'reverse'](), .029, .0325, K.WHITE, { bev: .0012 });
  // energy cell clipped into the left flank, in a cage with an orange latch
  G.side([[-.028, .010], [.122, .012], [.128, .022], [.118, .046], [-.028, .046]], -.030, -.0365, K.DARK, { bev: .0025 }); G.tube([[-.0445, .029, .012], [-.0445, .029, -.104]], .0118, K.CELL, { seg: 14, n: 1, cap: 0 });
  for (const f of [-.022, .104]) G.loft([0, 1, 2, 3].map(i => Array.from({ length: 10 }, (_, j) => { const g = (j + .5) / 10 * 6.28318, r = [.0135, .0160, .0160, .0135][i]; return [-.0445 + Math.sin(g) * r, .029 + Math.cos(g) * r, -(f + [0, .003, .013, .016][i])]; })), K.DARK, { u: [1, 0, 1] });
  for (const y of [.0145, .0435]) G.tube([[-.0475, y, .016], [-.0475, y, -.108]], .0024, K.STEEL, { seg: 6, n: 1 }); G.box([-.0500, .029, -.041], [.0125, .0165, .0042], K.DARK); G.box([-.0575, .029, .022], [.0035, .009, .006], K.ORANGE);
  // top rail, sight frame and its glass
  G.box([0, .0735, -.055], [.0105, .0045, .098], K.DARK); for (let i = 0; i < 9; i++) if (i < 3 || i > 6) G.box([0, .0790, .030 - i * .021], [.0095, .0022, .0055], K.DARK);
  { const [sy, sf] = SIGHT, rr = (w, h, c, f) => [[-w + c, -h], [w - c, -h], [w, -h + c], [w, h - c], [w - c, h], [-w + c, h], [-w, h - c], [-w, -h + c]].map(([x, y]) => [x, sy + y, -f]);
    G.loft([rr(.0315, .0225, .008, sf - .010), rr(.0345, .0255, .009, sf - .013), rr(.0385, .0290, .011, sf - .009), rr(.0385, .0290, .011, sf + .012), rr(.0350, .0260, .010, sf + .016), rr(.0315, .0225, .008, sf + .013), rr(.0315, .0225, .008, sf - .010)], K.WHITE, { cap: 0, u: [1, 1, 0, 1, 1, 0] });
    G.box([0, .0915, -sf], [.020, .0095, .013], K.DARK); G.box([.0395, sy, -sf - .001], [.0030, .011, .006], K.DARK); G.box([-.0395, sy, -sf - .001], [.0030, .008, .005], K.ORANGE); G.box([0, sy + .0305, -sf], [.010, .0022, .007], K.DARK); G.box([0, sy + .0300, -sf + .0110], [.0065, .0016, .0012], K.GLOW);
    G.quad([-.031, sy - .022, -sf], [.031, sy - .022, -sf], [.031, sy + .022, -sf], [-.031, sy + .022, -sf], K.LENS, 77, [[0, 0], [1, 0], [1, 1], [0, 1]]); }
  // screen on an arm, tipped back at the player
  { const n = nrm([-.30, .30, .90]), x = nrm(cross([0, 1, 0], n)), y = cross(n, x), o = [-.0400, .0890, -.022], F = { o, x, y, n }, oct = (w, h, c) => [[-w, -h + c], [-w + c, -h], [w - c, -h], [w, -h + c], [w, h - c], [w - c, h], [-w + c, h], [-w, h - c]]; G.slab(F, oct(.0215, .0160, .004), -.007, 0, K.DARK, { bev: .0014 }); G.slab({ ...F, n: [-n[0], -n[1], -n[2]] }, oct(.016, .011, .003).reverse(), .007, .012, K.WHITE, { bev: .001 });
    const q = (a, b) => add(add(add(o, x, a), y, b), n, .0006); G.quad(q(-.0188, -.0132), q(.0188, -.0132), q(.0188, .0132), q(-.0188, .0132), K.SCREEN, 91, [[0, 0], [1, 0], [1, 1], [0, 1]]); G.tube([[-.012, .068, -.034], [-.024, .076, -.032], [-.036, .086, -.031]], .0048, K.DARK, { seg: 8 }); G.slab(F, [[.010, .0160], [.017, .0160], [.017, .0178], [.010, .0178]], -.006, -.002, K.ORANGE, { bev: .0004 }); }
  // cable from the cell up into the sight, and one along the far side
  G.tube([[-.0445, .029, -.121], [-.047, .036, -.140], [-.036, .058, -.142], [-.018, .075, -.120]], .0040, K.ORANGE, { seg: 8, n: 14 });
  // forend: what the left hand holds
  G.both([[.205, -.030], [.480, -.026], [.500, -.014], [.500, .004], [.235, .006], [.205, -.008]], 0, .019, K.DARK); G.both([[.225, -.033], [.455, -.030], [.478, -.012], [.455, -.004], [.236, -.004], [.216, -.018]], .0185, .0255, K.WHITE, { bev: .003 }); G.both([[.252, -.021], [.420, -.019], [.420, -.012], [.252, -.013]], .025, .0265, K.DARK, { bev: .0008 }); G.box([0, -.034, -.345], [.0165, .0045, .115], K.RUBBER);
  // hub the vanes hinge on
  G.spin([[.198, .026], [.206, .033], [.226, .034], [.236, .029]], K.DARK, { seg: 14, u: [1, 0, 1] }); G.spin([[.227, .0350], [.231, .0350]], K.GLOW, { seg: 14, u: 1 });
  // grip, trigger and guard
  G.both([[-.050, -.022], [.012, -.026], [-.004, -.060], [-.020, -.150], [-.074, -.142], [-.062, -.070]], 0, .0165, K.RUBBER, { bev: .005 }); G.both([[-.024, -.148], [-.020, -.158], [-.080, -.150], [-.076, -.138]].reverse(), 0, .019, K.DARK, { bev: .002 });
  G.tube([[0, -.027, -.066], [0, -.060, -.062], [0, -.074, -.040], [0, -.072, -.006]], .0045, K.DARK, { seg: 8, n: 16 }); G.tube([[0, -.028, -.030], [0, -.044, -.034], [0, -.056, -.028]], .0038, K.ORANGE, { seg: 6 });
  // stock: a strut and a pad, only seen when the gun turns
  G.both([[-.300, .010], [-.200, .008], [-.200, .044], [-.300, .050]], 0, .013, K.DARK); G.both([[-.325, -.055], [-.285, -.040], [-.262, .018], [-.268, .056], [-.325, .060]], 0, .0185, K.WHITE, { bev: .004 }); G.both([[-.340, -.060], [-.322, -.056], [-.322, .062], [-.340, .064]], 0, .0195, K.RUBBER);
}
Form.prototype.spinX = function (f, y, a, b, r, k) { this.loft([a, b].map(x => Array.from({ length: 6 }, (_, j) => { const g = j / 6 * 6.28318; return [x, y + Math.sin(g) * r, -f + Math.cos(g) * r]; })), k); };

function barrel(G) {                          // slides back with every shot
  G.spin([[.20, .0150], [.52, .0150]], K.HOT, { seg: 14, cap: 0 }); for (let i = 0; i < 6; i++) G.spin([[.250 + i * .044, .0150], [.252 + i * .044, .0205], [.260 + i * .044, .0205], [.262 + i * .044, .0150]], K.HOT, { seg: 14, cap: 0 });
  G.spin([[.505, .022], [.512, .0275], [.560, .0285], [.572, .0240]], K.WHITE, { seg: 8, turn: .5, u: [1, 0, 1] }); G.spin([[.528, .0292], [.538, .0294]], K.ORANGE, { seg: 8, turn: .5 }); G.spin([[.570, .0175], [.600, .0175]], K.GLOW, { seg: 12 });
  G.spin([[.598, .0215], [.603, .0245], [.624, .0235], [.630, .0195], [.630, .0115], [.590, .0105]], K.DARK, { seg: 8, turn: .5, cap: 2, u: [1, 0, 1, 0, 0] });
  for (let i = 0; i < 4; i++) { const a = (i + .5) / 4 * 6.28318, s = Math.sin(a), c = Math.cos(a), F = { o: [s * .0215, BORE + c * .0215, 0], x: [0, 0, -1], y: [c, -s, 0], n: [s, c, 0] }; G.slab(F, [[.566, -.006], [.655, -.0035], [.655, .0035], [.566, .006]], -.004, .0045, K.WHITE, { bev: .0015 }); G.slab(F, [[.640, -.0040], [.652, -.0040], [.652, .0040], [.640, .0040]], .002, .0055, K.ORANGE, { bev: .0006 }); }
}
// one cooling vane, hinged at its rear end; five sit round the barrel
const VANES = [-1.72, -.86, 0, .86, 1.72], HINGE = .232;
function vane(G) { const w = .0135, L = .262, arc = (f, r, s = 1) => [-1, -.5, .5, 1].map(q => [q * w * s, r - Math.abs(q) ** 2 * .0055, -f]), ring = (f, r, t, s) => [...arc(f, r, s), ...arc(f, r - t, s * .9).reverse()]; G.loft([ring(.002, .0285, .004, .8), ring(.010, .0315, .006, 1), ring(L - .05, .0315, .006, 1), ring(L, .0265, .003, .62)], K.WHITE, { u: [1, 0, 1] }); G.loft([ring(.040, .0327, .002, .36), ring(L - .080, .0327, .002, .36)], K.DARK); G.loft([ring(L - .070, .0327, .002, .5), ring(L - .058, .0325, .002, .5)], K.ORANGE); }

/* ---------- gloved hands ---------- */
// a finger through its joints; `out` points away from the thing it holds, so the armour rides on the back of it
function finger(G, J, r, out) {
  const id = nid(); G.tube(J, t => r * (t > .9 ? Math.sqrt(Math.max(.06, 1 - ((t - .9) / .105) ** 2)) : 1.02 - .06 * Math.sin(t * 9.42)), K.GLOVE, { seg: 10, n: 18, id });
  for (let i = 0; i + 1 < J.length; i++) { const a = J[i], b = J[i + 1], x = nrm(sub(b, a)), L = Math.hypot(...sub(b, a)), m = mix3(a, b, .5), o0 = typeof out === 'function' ? out(m, i) : out, n = nrm(add(o0, x, -dot(o0, x))), F = { o: a, x, y: cross(n, x), n }, e = i === J.length - 2, w = r * .84; G.slab(F, [[L * .14, -w * .7], [L * .30, -w], [L * .80, -w * .92], [L * (e ? 1.02 : .93), -w * .5], [L * (e ? 1.02 : .93), w * .5], [L * .80, w * .92], [L * .30, w], [L * .14, w * .7]], r * .35, r * 1.34, K.ARMOUR, { bev: r * .22 }); if (!e) G.slab(F, [[L * .36, -w * .34], [L * .72, -w * .30], [L * .72, w * .30], [L * .36, w * .34]], r * 1.3, r * 1.46, K.DARK, { bev: r * .06 }); }
}
// wrist seal and orange sleeve running from the wrist to the elbow; n = which way the back of the wrist faces
function sleeve(G, wrist, elbow, n) {
  const d = nrm(sub(elbow, wrist)), L = Math.hypot(...sub(elbow, wrist)), at = f => add(wrist, d, f), ring = (a, b, r, k, u = 0) => G.tube([at(a), at(b)], r, k, { seg: 18, n: 1, u, uv: 0 }), N = nrm(add(n, d, -dot(n, d))), Y = cross(N, d);
  G.tube([at(-.035), at(0), at(.02)], t => .027 + .006 * t + .0016 * Math.sin(t * 25), K.GLOVE, { seg: 16, n: 14 });
  G.tube([at(.010), at(.018), at(.044), at(.050)], t => .0375 + .0045 * Math.sin(t * 2.6), K.ARMOUR, { seg: 18, n: 6 }); ring(.049, .055, .0400, K.STEEL); ring(.054, .061, .0390, K.GLOW); ring(.060, .072, .0445, K.DARK); ring(.071, .076, .0420, K.STEEL); for (let i = 0; i < 4; i++) { const a = i / 4 * 6.283 + .5, m = add(add(at(.058), N, Math.cos(a) * .0435), Y, Math.sin(a) * .0435); G.box(m, [.0035, .0055, .013], K.ORANGE, { F: { x: d, y: add([Y[0] * Math.cos(a), Y[1] * Math.cos(a), Y[2] * Math.cos(a)], N, -Math.sin(a)), n: add([N[0] * Math.cos(a), N[1] * Math.cos(a), N[2] * Math.cos(a)], Y, Math.sin(a)) } }); }
  G.tube([at(.074), at(.10), at(L * .5), at(L)], t => .0420 + .020 * Math.min(1, t * 2.2) + .0030 * Math.sin(t * 70) * Math.exp(-t * 4.5) + .0020 * Math.sin(t * 27 + 1), K.SUIT, { seg: 20, n: 44 });
  const F = { o: at(0), x: d, y: Y, n: N }; G.slab(F, [[.105, -.012], [.125, -.022], [L * .72, -.026], [L * .80, -.014], [L * .80, .014], [L * .72, .026], [.125, .022], [.105, .012]], .040, .0665, K.ARMOUR, { bev: .005 }); G.slab(F, [[.135, -.007], [L * .60, -.008], [L * .64, 0], [L * .60, .008], [.135, .007]], .066, .0688, K.DARK, { bev: .0012 }); for (let i = 0; i < 3; i++) G.slab(F, [[.148 + i * .02, -.005], [.156 + i * .02, -.005], [.163 + i * .02, .005], [.155 + i * .02, .005]], .0682, .0700, K.ORANGE, { bev: .0004 });
  G.tube([at(.205), at(.222)], .0660, K.DARK, { seg: 18, n: 1 });
}
function rightHand(G) {
  const c = [.034, -.075, .066], wr = [.050, -.118, .142];
  G.tube([[.030, -.048, .020], [.036, -.066, .046], c, wr], t => .0235 + .0085 * Math.sin(t * 2.7), K.GLOVE, { seg: 14, n: 14, flat: 1.25, up: [.1, 1, .3] });
  for (let i = 0; i < 3; i++) { const y = -.066 - i * .0245, b = i * .0052; finger(G, [[.036, y + .004, .036 + b], [.036, y, -.004 + b], [.012, y - .001, -.0265 + b], [-.018, y - .002, -.018 + b], [-.029, y - .003, .004 + b]], .0122 - i * .0006, m => [m[0] * 1, 0, m[2] - .022 - b]); }
  finger(G, [[.033, -.036, .030], [.034, -.036, -.006], [.021, -.044, -.030], [.002, -.047, -.040]], .0115, m => [1, .35, -.3]);
  finger(G, [[.024, -.052, .078], [-.004, -.036, .070], [-.028, -.032, .044], [-.032, -.034, .012]], .0135, m => [-.75, .75, .25]);
  G.slab({ o: [.046, -.078, .070], x: nrm([.18, -.50, .84]), y: nrm(cross([.92, .28, .1], nrm([.18, -.50, .84]))), n: nrm([.92, .30, -.02]) }, [[-.046, -.022], [-.020, -.032], [.030, -.024], [.044, -.012], [.044, .014], [.026, .028], [-.030, .030], [-.046, .016]], .002, .0175, K.ARMOUR, { bev: .004 });
  sleeve(G, wr, [.150, -.330, .440], [.35, .85, .2]);
}
function leftHand(G) {
  const wr = [-.058, -.112, -.212]; G.tube([[-.004, -.058, -.372], [-.012, -.066, -.330], [-.030, -.078, -.275], wr], t => .0235 + .010 * Math.sin(t * 2.6), K.GLOVE, { seg: 14, n: 14, flat: 1.0, up: [-.5, 1, 0] });
  for (let i = 0; i < 4; i++) { const z = -.392 + i * .0262; finger(G, [[-.012, -.062, z], [.026, -.060, z - .002], [.041, -.034, z - .003], [.036, -.006, z - .004], [.028, .004, z - .004]], [.0122, .0128, .0124, .0112][i], m => [m[0], m[1] + .018, 0]); }
  finger(G, [[-.036, -.070, -.288], [-.046, -.044, -.318], [-.041, -.016, -.352], [-.034, .000, -.384]], .0142, m => [-.9, .15, .35]);
  // plates on the side of the hand that faces you: along the thumb root and over the knuckles
  const x = nrm([.38, .42, -.82]), n = nrm([-.80, .30, .22]), N = nrm(add(n, x, -dot(n, x))); G.slab({ o: [-.040, -.082, -.262], x, y: cross(N, x), n: N }, [[-.034, -.015], [-.012, -.023], [.034, -.018], [.048, -.004], [.036, .016], [-.014, .021], [-.034, .012]], .014, .0305, K.ARMOUR, { bev: .004 }); G.slab({ o: [-.040, -.082, -.262], x, y: cross(N, x), n: N }, [[-.018, -.008], [.018, -.008], [.024, .0], [.018, .007], [-.018, .007]], .030, .0325, K.DARK, { bev: .0008 });
  sleeve(G, wr, [-.190, -.340, .080], [-.30, .90, .35]);
}
// a jagged star with long streaks forward; flipped and spun at random each shot
function burst(G) { const star = (r0, r1, n, z, u, id) => { for (let i = 0; i < n * 2; i++) { const f = j => { const a = j / n / 2 * 6.28318, r = j % 2 ? r0 : r1 * (j % 4 ? .72 : 1); return [Math.sin(a) * r, Math.cos(a) * r, z]; }; G.tri([0, 0, z - .01], f(i), f(i + 1), K.FLASH, id, [[u, 0]]); } }; star(.055, .200, 6, 0, 2, 201); star(.050, .150, 6, .012, 1, 201); star(.036, .095, 6, .024, 0, 201);
  for (let i = 0; i < 3; i++) { const a = i / 3 * 3.14159, x = Math.cos(a), y = Math.sin(a); for (const [w, l, u] of [[.060, .34, 2], [.034, .22, 0]]) G.quad([0, 0, .0], [x * w, y * w, -.05], [0, 0, -l], [-x * w, -y * w, -.05], K.FLASH, 201, [[u, 0]]); } }

/* ---------- the other guns ---------- */
// grip, trigger and guard sit just where they do on the rifle, so the same hand fits
function grip(G) { G.both([[-.050, -.022], [.012, -.026], [-.004, -.060], [-.020, -.150], [-.074, -.142], [-.062, -.070]], 0, .0165, K.RUBBER, { bev: .005 }); G.both([[-.024, -.148], [-.020, -.158], [-.080, -.150], [-.076, -.138]].reverse(), 0, .019, K.DARK, { bev: .002 }); G.tube([[0, -.027, -.066], [0, -.060, -.062], [0, -.074, -.040], [0, -.072, -.006]], .0045, K.DARK, { seg: 8, n: 16 }); G.tube([[0, -.028, -.030], [0, -.044, -.034], [0, -.056, -.028]], .0038, K.ORANGE, { seg: 6 }); }
function stock(G) { G.both([[-.300, .004], [-.060, -.012], [-.060, .040], [-.300, .044]], 0, .013, K.DARK); G.both([[-.330, -.060], [-.285, -.045], [-.250, .010], [-.258, .050], [-.330, .056]], 0, .0185, K.WHITE, { bev: .004 }); G.both([[-.345, -.064], [-.327, -.060], [-.327, .058], [-.345, .060]], 0, .0195, K.RUBBER); }
const pipe = (G, f0, f1, r, k, y = BORE, x = 0, o = {}) => G.spin([[f0, r], [f1, r]], k, { y, x, seg: 14, ...o });
const mouth = (G, f, r, y = BORE, x = 0) => { G.spin([[f - .030, r * 1.02], [f - .024, r * 1.30], [f - .004, r * 1.28], [f, r * 1.05], [f, r * .62], [f - .03, r * .56]], K.DARK, { y, x, seg: 12, cap: 2, u: [1, 0, 1, 0, 0, 0] }); G.spin([[f - .040, r * 1.06], [f - .032, r * 1.06]], K.GLOW, { y, x, seg: 12 }); };
const SHAPE = {
  hand(G, { L = .24, fat = 1, barrels = 1, mag = 0 }) {
    grip(G); const w = .0175 * fat, t = .058 + .008 * (fat - 1) * 2; G.both([[-.078, .004], [L * .92, .006], [L * .96, .018], [L * .96, t - .010], [L * .90, t], [-.070, t], [-.084, t - .012]], 0, w, K.WHITE, { bev: .004 }); G.both([[-.060, -.026], [.060, -.028], [L * .74, -.012], [L * .74, .006], [-.060, .006]], 0, w * .86, K.DARK);
    for (let i = 0; i < 5; i++) G.both([[-.066 + i * .012, .014], [-.060 + i * .012, .014], [-.060 + i * .012, t - .012], [-.066 + i * .012, t - .012]], w - .001, w + .0022, K.DARK, { bev: .0006 }); G.both([[.030, .022], [L * .70, .024], [L * .66, .034], [.030, .034]], w - .001, w + .0016, K.GLOW, { bev: .0006, u: 1 }); G.both([[L * .72, .012], [L * .80, .012], [L * .74, t - .012], [L * .66, t - .012]], w - .001, w + .0022, K.ORANGE, { bev: .0008 });
    for (const x of barrels > 1 ? [-.0085, .0085] : [0]) { pipe(G, L * .90, L + .012, .0085 * fat, K.STEEL, BORE, x); mouth(G, L + .024, .0092 * fat, BORE, x); } G.box([0, t + .006, .060], [.010, .006, .006], K.DARK); for (const s of [-1, 1]) G.box([s * .0066, t + .011, .060], [.0030, .006, .005], K.DARK); G.box([0, t + .008, -L * .84], [.0026, .008, .006], K.ORANGE); if (mag) G.both([[-.014, -.150], [-.010, -.215], [-.066, -.208], [-.070, -.142]], 0, .012, K.CELL, { bev: .002 }); if (fat > 1.2) { G.both([[.020, t - .002], [L * .8, t - .002], [L * .76, t + .012], [.030, t + .012]], 0, .008, K.DARK); for (let i = 0; i < 4; i++) G.box([0, t + .005, -.060 - i * .042], [.009, .004, .009], K.HOT); }
    return { muzzle: [0, BORE, -(L + .024)], sight: [t + .016, -.02] }; },
  shot(G, { L = .6, fat = 1, barrels = 1, drum = 0 }) {
    grip(G); stock(G); G.both([[-.090, -.024], [.140, -.028], [.165, .000], [.165, .050], [.130, .062], [-.080, .058], [-.100, .030]], 0, .024 * (barrels > 1 ? 1.2 : 1), K.WHITE, { bev: .004 }); G.both([[-.040, .012], [.080, .012], [.080, .036], [-.040, .036]], .022, .0265 * (barrels > 1 ? 1.16 : 1), K.DARK, { bev: .001 }); for (let i = 0; i < 4; i++) G.both([[-.030 + i * .026, .016], [-.014 + i * .026, .016], [-.014 + i * .026, .032], [-.030 + i * .026, .032]], .026, .029 * (barrels > 1 ? 1.16 : 1), i ? K.ORANGE : K.GLOW, { bev: .001, u: 1 });
    const r = .0165 * fat; for (const x of barrels > 1 ? [-.0175, .0175] : [0]) { pipe(G, .150, L, r, K.STEEL, BORE, x); mouth(G, L + .012, r, BORE, x); for (let i = 0; i < 3; i++) G.spin([[.24 + i * .10, r], [.243 + i * .10, r * 1.18], [.253 + i * .10, r * 1.18], [.256 + i * .10, r]], K.HOT, { x, seg: 14, cap: 0 }); }
    pipe(G, .150, L - .07, .0115, K.DARK, BORE - .032); G.spin([[L - .075, .0140], [L - .060, .0140]], K.ORANGE, { y: BORE - .032, seg: 12 }); G.both([[.245, -.034], [.440, -.032], [.452, -.016], [.440, .006], [.245, .006], [.232, -.014]], 0, .0245, K.WHITE, { bev: .004 }); for (let i = 0; i < 6; i++) G.both([[.258 + i * .030, -.030], [.268 + i * .030, -.030], [.268 + i * .030, .002], [.258 + i * .030, .002]], .0235, .0265, K.DARK, { bev: .0008 });
    if (drum) { G.spinX(.060, -.070, -.030, .030, .052, K.DARK); G.spinX(.060, -.070, -.034, .034, .036, K.CELL); } if (fat > 1.2) G.both([[.18, .054], [L - .05, .052], [L - .08, .068], [.20, .072]], 0, .006, K.ORANGE); G.box([0, BORE + r + .010, -(L - .03)], [.0028, .008, .006], K.ORANGE); G.box([0, .068, .02], [.012, .005, .010], K.DARK);
    return { muzzle: [0, BORE, -(L + .012)], sight: [BORE + r + .024, -.02] }; },
  snipe(G, { L = .85, brake = 0, rails = 0, mag = 0 }) {
    grip(G); stock(G); G.both([[-.110, -.022], [.180, -.026], [.230, -.002], [.230, .044], [.170, .058], [-.090, .058], [-.120, .030]], 0, .0215, K.WHITE, { bev: .004 }); G.both([[-.040, .014], [.140, .016], [.128, .030], [-.040, .030]], .020, .0232, K.GLOW, { bev: .0008, u: 1 }); G.both([[.150, .008], [.166, .008], [.150, .046], [.134, .046]], .020, .0240, K.ORANGE, { bev: .001 });
    G.both([[.220, -.026], [.500, -.020], [.520, -.004], [.500, .008], [.220, .010]], 0, .0195, K.WHITE, { bev: .004 }); G.box([0, -.031, -.345], [.0165, .0045, .115], K.RUBBER);
    if (rails) { for (const s of [-1, 1]) G.both([[.23, .018], [L, .022], [L + .01, .034], [L, .046], [.23, .050]], .0075, .0145, K.DARK, { bev: .002 }); G.both([[.25, .031], [L - .01, .031], [L - .01, .037], [.25, .037]], 0, .004, K.GLOW, { u: 1 }); for (let i = 0; i < 6; i++) G.spin([[.32 + i * .10, .022], [.324 + i * .10, .0265], [.336 + i * .10, .0265], [.34 + i * .10, .022]], i % 2 ? K.WHITE : K.ORANGE, { seg: 8, turn: .5 }); }
    else { pipe(G, .20, L, .0105, K.STEEL); G.spin([[.30, .0140], [.304, .0165], [.46, .0165], [.464, .0140]], K.HOT, { seg: 12 }); mouth(G, L + .02, .0125); if (brake) for (let i = 0; i < 3; i++) G.box([0, BORE, -(L - .05 + i * .026)], [.026, .010, .007], K.DARK); }
    // the long scope
    { const y = .108, S2 = [[-.085, .0225], [-.080, .0245], [-.045, .0245], [-.030, .0165], [.090, .0165], [.115, .0265], [.170, .0285], [.176, .0265]]; G.spin(S2, K.DARK, { y, seg: 16, u: [1, 0, 0, 0, 0, 1, 0, 1] }); G.spin([[-.0855, .0200], [-.0860, .0200]], K.GLOW, { y, seg: 16 }); G.spin([[.1765, .0235], [.1770, .0235]], K.CELL, { y, seg: 16 }); G.spin([[.020, .0195], [.046, .0195]], K.ORANGE, { y, seg: 16 }); for (const f of [-.015, .075]) G.both([[f, .056], [f + .022, .056], [f + .018, .096], [f + .004, .096]], 0, .010, K.WHITE, { bev: .002 }); G.box([.022, y, -.032], [.008, .009, .009], K.DARK); }
    if (mag) G.both([[.030, -.026], [.078, -.026], [.070, -.100], [.026, -.096]], 0, .014, K.CELL, { bev: .002 }); for (const s of [-1, 1]) G.tube([[s * .012, -.004, -.480], [s * .034, -.030, -.560], [s * .046, -.052, -.640]], .0042, K.DARK, { seg: 6 });
    return { muzzle: [0, BORE, -(L + .02)], sight: [.108, -.10] }; },
  // grown, not built: ribs of bone-white shell round something that is alight inside
  alien(G, { L = .5, form = 0 }) {
    grip(G); const big = form === 3 ? 1.25 : 1, arcs = form === 1 ? 5 : form === 3 ? 6 : 3; G.tube([[0, .010, .160], [0, .034, .080], [0, .030, -.040], [0, BORE, -.200], [0, BORE, -L * .7]], t => (.030 - .016 * Math.abs(t - .35)) * big, K.DARK, { seg: 14, n: 26 }); G.tube([[0, .040, .060], [0, .046, -.020], [0, .040, -.120], [0, BORE, -L * .62]], t => (.024 + .008 * Math.sin(t * 9)) * big, K.CELL, { seg: 12, n: 22 });
    for (let i = 0; i < 7; i++) { const f = .02 + i * .045, r = (.040 - .0024 * i) * big; G.tube(Array.from({ length: 7 }, (_, j) => { const a = -2.3 + j / 6 * 4.6; return [Math.sin(a) * r, .036 + Math.cos(a) * r * 1.08, -f - .012 * Math.cos(a)]; }), t => .0052 * (1 - .75 * Math.abs(t * 2 - 1)) + .001, K.WHITE, { seg: 7, n: 16 }); }
    G.tube([[0, .058, .070], [0, .092, .000], [0, .088, -.110], [0, .060, -.240]], t => .0085 * (1 - t * .6), K.WHITE, { seg: 8, n: 18 }); G.tube([[0, .012, .130], [0, -.026, .210], [0, -.040, .290], [0, .010, .330]], t => .0165 - .006 * t, K.WHITE, { seg: 9, n: 16 });
    for (let i = 0; i < arcs; i++) { const a = i / arcs * 6.283 + .5, s = Math.sin(a), c = Math.cos(a), o = form === 1 ? .062 : form === 2 ? .030 : .046; G.tube([[s * .020, BORE + c * .020, -L * .45], [s * o * big, BORE + c * o * big, -L * .68], [s * o * .9 * big, BORE + c * o * .9 * big, -L * .90], [s * .012, BORE + c * .012, -L * 1.06]], t => (.0090 - .0068 * t) * big, i % 2 ? K.ARMOUR : K.WHITE, { seg: 8, n: 20 }); G.tube([[s * .010, BORE + c * .010, -L * .50], [s * o * .62, BORE + c * o * .62, -L * .74], [s * .004, BORE + c * .004, -L * .98]], .0026, K.GLOW, { seg: 5, n: 12 }); }
    if (form !== 1) G.spin([[L * .74, .004], [L * .77, .016 * big], [L * .81, .016 * big], [L * .84, .004]], K.GLOW, { seg: 12 }); if (form === 2) for (const f of [.42, .56, .70]) G.tube(Array.from({ length: 13 }, (_, j) => [Math.sin(j / 12 * 6.283) * .040, BORE + Math.cos(j / 12 * 6.283) * .040, -L * f]), .0034, K.ORANGE, { seg: 6, n: 24, cap: 0 });
    if (form === 3) for (const [r, f, k] of [[.082, .60, K.ORANGE], [.066, .78, K.GLOW], [.050, .94, K.ORANGE]]) G.tube(Array.from({ length: 17 }, (_, j) => [Math.sin(j / 16 * 6.283) * r, BORE + Math.cos(j / 16 * 6.283) * r, -L * f - .012 * Math.sin(j / 16 * 12.566)]), .0042, k, { seg: 6, n: 34, cap: 0 });
    return { muzzle: [0, BORE, -L * 1.04], sight: [.112, .0] }; },
};

/* ---------- put together ---------- */
export function viewmodel(cam) {
  const make = f => { const G = new Form(); f(G); return G.mesh(); }, root = new T.Group(), gun = new T.Group(), left = make(leftHand), bar = make(barrel), flash = make(burst), one = make(vane), vanes = new T.InstancedMesh(one.geometry, skin, 5), O = new T.Object3D(), proj = new T.PerspectiveCamera(50, 1, .02, 60), v = new T.Vector3();
  const rifle = make(body), hand = make(rightHand), worn = new Map(); let now = null;
  vanes.frustumCulled = false; gun.add(rifle, hand, left, bar, vanes, flash); root.add(gun); cam.add(root); flash.position.set(...MUZZLE); flash.visible = false; O.rotation.order = 'ZYX';
  const M = { root, gun, left, bar, flash, SIGHT, proj,
    // put another gun in the hands: null is the rifle
    wear(m) { if (now) now.visible = false; now = null; rifle.visible = bar.visible = vanes.visible = !m; left.visible = m?.fam !== 'hand'; let mz = [0, BORE, -.655], st = [.128, .070];
      if (m) { let q = worn.get(m.id); if (!q) { const G = new Form(), r = SHAPE[m.fam](G, m.look); q = { mesh: G.mesh(), ...r }; gun.add(q.mesh); worn.set(m.id, q); } now = q.mesh; now.visible = true; mz = q.muzzle; st = q.sight; }
      MUZZLE.splice(0, 3, ...mz); SIGHT.splice(0, 2, ...st); flash.position.set(...mz); },
    lens(aspect, tall) { proj.aspect = aspect; proj.fov = tall ? 64 : 50; proj.updateProjectionMatrix(); VM.uVP.value.copy(proj.projectionMatrix); },
    open(a, slide) { VANES.forEach((g, i) => { O.position.set(0, BORE, -HINGE + slide * .4); O.rotation.set(0, 0, -g); O.updateMatrix(); const m = O.matrix, e = a * (.36 + .06 * (i % 2)); O.position.set(0, .022, 0); O.rotation.set(e, 0, 0); const h = m.clone(); O.updateMatrix(); h.multiply(O.matrix); O.position.set(0, -.022, 0); O.rotation.set(0, 0, 0); O.updateMatrix(); vanes.setMatrixAt(i, h.multiply(O.matrix)); }); vanes.instanceMatrix.needsUpdate = true; bar.position.z = slide; },
    // a point on the gun, moved to where it appears to be in the world (the gun has its own lens)
    world(p, out) { v.set(...p); gun.updateMatrix(); v.applyMatrix4(gun.matrix); const k = Math.tan(cam.fov * .00872665) / Math.tan(proj.fov * .00872665); v.x *= k; v.y *= k; return out.copy(v).applyMatrix4(cam.matrixWorld); }, MUZZLE };
  M.open(0, 0); return M;
}
