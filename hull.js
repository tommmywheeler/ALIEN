// Outside of the escape pod: a stubby armoured capsule round the cabin, with the skid trail and sand it threw up.
// Local axes: +X nose, -Z the door side, y 0 = just under the cabin floor. The cabin (cabin.js) sits at x -3.5..3.7, |z| < 1.95, y .3...2.9
import { T, U, mat, height, rnd, K, uOpen, AT } from './shipkit.js';
import { Sand } from './world.js';

/* ---------- surface ---------- */
// aP = kind, u, v, w.  Kinds below. Armour: u = metres to the nearest plate edge, v = tone (0 bone, 1 graphite, 2 orange), w = 1 on the ship itself (decals, holes, scorch)
const A = 0, DARK = 1, GLOW = 2, GLASS = 3, METAL = 4, CABLE = 5, BLADE = 6;
const HOLES = [[3.5, 1.05, -1, .62, .36], [-4.05, 2.55, -1, .55, .36], [-2.3, 2.45, 1, 1.0, .34], [3.3, 1.2, 1, .6, .34]];     // x, y, side, half length, half height
const stencil = (() => { const c = document.createElement('canvas'); c.width = 1024; c.height = 256; const g = c.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, 1024, 256); g.fillStyle = '#fff'; g.textBaseline = 'middle';
  g.font = '900 190px "Arial Narrow", Arial, sans-serif'; g.fillText('VX·07', 10, 136, 500);
  g.font = '700 50px Arial, sans-serif'; g.fillText('RESCUE', 540, 40); g.fillRect(540, 72, 200, 6); g.font = '700 26px Arial, sans-serif'; g.fillText('PULL TO OPEN', 540, 100);
  g.beginPath(); g.moveTo(770, 20); g.lineTo(840, 55); g.lineTo(770, 90); g.fill();
  for (let i = 0; i < 26; i++) g.fillRect(540 + i * 13, 140, 3 + (i * 7) % 8, 44); g.fillText('DRIVE BAY 2   NO STEP', 540, 214);
  const t = new T.CanvasTexture(c); t.anisotropy = 8; return t; })();
export const uSeam = { value: 0 }, uVisor = { value: 0 }, uPower = { value: 0 }, uScan = { value: new T.Vector4() }, uScanK = { value: 0 };   // drive seam, new visor, engine light (0..1); scan: world centre and radius, and how far across it is
export const SCAN = `if(uScan.w>0.){ vec3 sq=vW-uScan.xyz; float sr=length(sq); if(sr<uScan.w){ float sx=sq.x+sq.y*.25, at=mix(-uScan.w,uScan.w,uScanK), d=sx-at, fd=fwidth(sx)+1e-5; o=mix(o,vec3(.45,1.,1.),(1.-smoothstep(.02,.02+fd*1.5,abs(d)))); float tr=smoothstep(-1.1,0.,d)*step(d,0.); o=mix(o,vec3(.30,.90,.95),tr*(.12+.55*max(ln(vW.y*7.,.10),ln(sx*7.,.10)))); } }`;
const hullMat = mat(/* glsl */`
uniform sampler2D uSt; uniform float uOpen,uSeam,uVisor,uPower,uScanK; uniform vec4 uScan;
#ifdef FIX
in float vHot;
#endif
 uniform vec4 uH[4]; uniform vec4 uHs; uniform vec3 uC,uE1,uE2;
float tapS(vec3 w){ vec3 c=(uM0*vec4(w,1.)).xyz; return all(lessThan(abs(c-.5),vec3(.49)))?tap(uS0,c,.00012):1.; }
float st(vec2 p,vec2 a,vec2 s,vec4 q){ vec2 u=(p-a)/s; if(any(lessThan(u,vec2(0.)))||any(greaterThan(u,vec2(1.)))) return 0.; return textureLod(uSt,mix(q.xy,q.zw,u),max(0.,log2(fwidth(p.x)/s.x*(q.z-q.x)*1024.))).r; }
float hole(vec3 r){ float m=9.; for(int i=0;i<4;i++){ if(r.z*uHs[i]<0.) continue; vec2 d=(r.xy-uH[i].xy)/uH[i].zw; float a=atan(d.y,d.x)*1.9099+float(i);
  float z=abs(fract(a)-.5)*2., y=abs(fract(a*2.37+.3)-.5)*2.; m=min(m,length(d)+z*.30+y*.16-.12); } return m; }
void main(){
  vec3 n=normalize(vN); bool back=dot(n,cameraPosition-vW)<0.; if(back) n=-n; float k=floor(vP.x+.5), u=vP.y, v=vP.z; bool ship=vP.w>.5;
  vec3 r=vR; float l=dot(n,uSun), s=tapS(vW+n*.05), nz=n3(r*2.3), nf=n3(r*9.), ink=0., glow=0., far=1.-smoothstep(22.,70.,vZ); vec3 c;
  if(k==0.){
    float ho=9.; if(ship){ ho=hole(r); if(ho<1.) discard; }
    c=v<.5?vec3(.915,.875,.865):v<1.5?vec3(.47,.41,.55):v<2.5?vec3(.95,.42,.17):v<3.5?vec3(.46,.33,.62):vec3(.90,.72,.50);
    if(v>2.5&&v<3.5){ float g0=abs(u-.13); c=mix(c,vec3(1.,.78,.34),step(g0,.022)); c=mix(c,vec3(.36,.25,.50),ln((r.x+r.y*.4)*2.6,.05)*step(.2,u)); }                  // plate cut from a city monolith
    if(v>3.5){ c=mix(c,vec3(.74,.52,.36),smoothstep(.5,.56,fract((r.x*.9+r.z*.6)*2.2+nz*.5))*.7); }                                                            // chitin, banded like a shell c*=.95+.09*fract(vId*3.17);
    if(ship){ float q=r.x+r.y*.62; if(v<.5&&r.y>.95){ float b=max(step(abs(q-4.05),.30),step(abs(q-4.62),.08)); b=max(b,max(step(abs(q+3.05),.10),step(abs(q+3.55),.24))*step(0.,r.z)); c=mix(c,vec3(.95,.42,.17),b); }
      if(v<.5){ float f=r.z<0.?1.:-1.; float d=st(vec2(-r.x*sign(-r.z),r.y),r.z<0.?vec2(2.80,1.50):vec2(.1,1.5),vec2(1.75,.88),vec4(0.,0.,.5,1.)); d=max(d,st(vec2(-r.x*sign(-r.z),r.y),r.z<0.?vec2(1.86,1.72):vec2(-1.6,1.15),vec2(.62,.24),vec4(.52,.52,.88,1.))); d=max(d,st(vec2(-r.x*sign(-r.z),r.y),r.z<0.?vec2(-2.75,1.60):vec2(4.2,1.3),vec2(.62,.21),vec4(.52,.02,.94,.50))); c=mix(c,vec3(.30,.22,.36),step(.5,d)*step(.17,nf)); } }
    // scorch: long tongues of soot swept back from the nose, along the belly and out of each hole
    float to=n2(vec2(r.x*.32,(r.y+abs(r.z)*.6)*2.7))*.62+n2(vec2(r.x*.9+4.,(r.y+abs(r.z)*.6)*7.))*.38;
    float hot=ship?smoothstep(1.6,5.6,r.x)*.50+smoothstep(1.5,.2,r.y)*.30+smoothstep(-3.4,-5.4,r.x)*.24+.06:.05; if(ship) hot+=.75*smoothstep(1.75,1.,ho); else hot+=.34*smoothstep(.7,0.,v<.5?u*.5:9.);
    float so=to+hot; c=mix(c,c*vec3(.74,.66,.74),smoothstep(.80,.815,so)); c=mix(c,vec3(.26,.19,.29),smoothstep(.98,.995,so)*.9);
    if(ship&&ho<1.055) c=mix(c,vec3(.98,.80,.62),step(nf,.75));
    if(ship&&v<.5) ink=(1.-smoothstep(.009,.009+fwidth(u)+.003,abs(u-.19)))*step(.50,n3(r*vec3(.45,.8,.8)+11.))*.75*far;
    // scrapes: bundles of long scratches low on the flank, then bare metal along worn edges
    float low=ship?smoothstep(1.9,.7,r.y):.6, by=r.y*1.0+r.x*.10; float sc=ln(by*9.+nz*.25,.20)*smoothstep(.60,.66,n2(vec2(r.x*.55+floor(by*9.+.5)*3.7,floor(by*9.+.5)*.9+7.)))*low; c=mix(c,v<.5?vec3(.55,.45,.56):vec3(.72,.62,.76),sc*.85*far);
    float ed=u-.018-.075*smoothstep(.56,.80,n3(r*vec3(2.7,3.,3.)+5.)+nf*.12); c=mix(c,v<.5?vec3(.50,.42,.54):vec3(.80,.72,.84),step(ed,0.)*step(.40,nz)*.9*far); }
  else if(k==1.){ c=mix(vec3(.27,.225,.34),vec3(.37,.31,.44),step(.55,nz)); ink=ln((abs(n.x)>.7?r.z:r.x)*1.7,.035)*.5; }
  else if(k==2.){ glow=1.; float fl=step(.62,n2(vec2(uTime*6.,floor(vId)))); if(u<.5){ c=mix(vec3(.10,.24,.34),mix(vec3(.12,.42,.50),vec3(.60,1.,1.),fl),step(.45,n2(vec2(r.x*1.3,floor(vId+.5))))); c=mix(c,vec3(.45,1.,1.)*(.86+.14*sin(uTime*2.-r.x)),smoothstep(0.,.25,uSeam*1.3-.25*h1(vec2(floor(vId),4.)))); } else if(u<1.5){ float e=n3(r*5.+vec3(0.,0.,uTime*.35)); c=e>.60?vec3(1.,.86,.42):e>.42?vec3(1.,.48,.16):vec3(.55,.13,.16); } else if(u<2.5) c=mix(vec3(.13,.30,.38),vec3(.62,.93,1.),uPower); else c=mix(vec3(.14,.24,.52),mix(vec3(.25,.62,1.),vec3(.90,.99,1.),step(.55,n3(r*4.+vec3(0.,0.,uTime*2.)))),uPower); }
  else if(k==3.){ float w=r.x*.55+r.y*1.1+abs(r.z)*.25; c=mix(vec3(.10,.07,.19),vec3(.20,.14,.36),smoothstep(.48,.5,fract(w*.55+.06*nz))); c=mix(c,vec3(.62,.44,.78),smoothstep(.85,.86,fract(w*.55+.06*nz))*step(.0,l)*.8);
    vec2 q=vec2(dot(r-uC,uE1),dot(r-uC,uE2)); if(r.z>.35) q+=9.; float a=atan(q.y,q.x), d=length(q), id=floor(a*2.546), rag=(n2(vec2(d*3.2,id*3.))-.5)*.16, f0=abs(fract(a*2.546)-.5+rag)*d*.4;
    float cr=1.-smoothstep(.007,.007+fwidth(f0)*1.5+.002,f0); cr*=step(d,.55+1.5*h1(vec2(id,3.))); float rr=d*3.+n2(vec2(a*2.6,2.))*1.7; cr=max(cr,ln(rr,.05)*step(d,1.1)*step(.35,h1(vec2(id,floor(rr+.5)))));
    c=mix(c,vec3(.93,.88,1.),cr*.95); if(d<.17+.10*abs(fract(a*1.75)-.5)*2.) c=vec3(.04,.02,.08);
    float ny=mix(9.2,3.,uVisor); if(r.x>ny){ c=mix(vec3(.10,.20,.40),vec3(.20,.50,.66),smoothstep(.40,.44,fract(w*.40+.05*nz))); c=mix(c,vec3(.55,.92,.95),smoothstep(.80,.81,fract(w*.40+.05*nz))); c=mix(c,vec3(.95,1.,1.),smoothstep(.955,.96,fract(w*.40+.2))); if(uVisor<1.&&r.x<ny+.12) c=vec3(1.,.95,.7); } if(u<.03) c=vec3(.5,.42,.6); }
  else if(k==4.){ c=mix(vec3(.66,.58,.70),vec3(.78,.69,.76),step(.5,nz)); if(v>.5) c=mix(c,vec3(.36,.25,.36),smoothstep(.45,.5,nz+.3*nf)); }
  else if(k==5.){ c=u<.5?vec3(.25,.20,.31):u<1.5?vec3(.86,.42,.22):vec3(.84,.65,.38); ink=ln(v*7.,.12)*.5; }
  else { // wing and fin skin: u,v are metres along the span and across the chord
    c=vec3(.915,.875,.865); float row=floor(v/.92), se=min(abs(fract(v/.92)-.0),1.-fract(v/.92))*.92, sp=u+row*.83, f=min(fract(sp/2.1),1.-fract(sp/2.1))*2.1; float e=min(se,f);
    float wi=floor(vId*4.+.5); c*=.94+.10*h1(vec2(floor(sp/2.1),row+wi)); c=mix(c,vec3(.47,.41,.55),step(.70,h1(vec2(floor(sp/2.1)+3.,row+wi*7.)))); float bz=u+v*.45; c=mix(c,vec3(.95,.42,.17),max(step(abs(bz-3.35),.30),step(abs(bz-3.95),.08)));
    ink=(1.-smoothstep(.012,.012+fwidth(e)+.004,e))*1.1; float so=n2(vec2(u*2.9,v*.5))*.6+n2(vec2(u*8.,v*1.2+3.))*.4+smoothstep(.9,0.,vP.w)*.6; c=mix(c,c*vec3(.74,.66,.74),smoothstep(.70,.715,so)); c=mix(c,vec3(.26,.19,.29),smoothstep(.93,.945,so)*.9);
    float sc=ln(v*8.+nz*.3,.18)*smoothstep(.62,.68,n2(vec2(u*.6+floor(v*8.+.5)*3.7,7.))); c=mix(c,vec3(.56,.46,.57),sc*.7*far); if(vP.w<.045) c=vec3(.98,.82,.66); }
  if(back&&k!=3.&&k!=2.&&k!=5.) c=vec3(.33,.27,.40);
  float t=l+(nz-.5)*.10; vec3 lo=c*(k==0.||k==6.||k==4.?vec3(.63,.55,.80):vec3(.55,.46,.72)); vec3 o=mix(lo,c,smoothstep(.02,.07,t)*s); o=mix(o,c*1.07+vec3(.06,.045,0.),smoothstep(.56,.60,t)*s);
  o=mix(o,o*vec3(.80,.72,.84),smoothstep(-.42,-.47,n.y)); float dk=1.-smoothstep(.02,.30,t)*s;
  float h=pen((r.x+r.y*1.3+r.z*.8)*2.6+nz*.4,.20,8.)*smoothstep(.40,.62,n3(r*1.9+2.)); if(k!=2.&&k!=3.) o=mix(o,vec3(.10,.06,.16),h*dk*.42);
  o=mix(o,vec3(.09,.05,.14),min(1.,ink)*.85*(1.-smoothstep(40.,120.,vZ)*.6)); if(glow>.5) o=c; if(k==3.) o=c*mix(.8,1.,s);
  
#ifdef FIX
  o=mix(o,mix(vec3(1.,.34,.10),vec3(1.,.93,.60),vHot),clamp(vHot*1.6,0.,1.)*(k==0.?smoothstep(.20,.03,u):.45));     // fresh welds glow
#endif
  ${SCAN}
  float hz=1.-exp(-pow(vZ/520.,1.3)); o=mix(o,vec3(.80,.55,.86),hz*.85);
  put(o,(viewMatrix*vec4(n,0.)).xyz,vZ,fract(vId*.618)+.1,hz);
}`, { uSt: { value: stencil }, uOpen, uSeam, uVisor, uPower, uScan, uScanK, uH: { value: HOLES.map(h => new T.Vector4(h[0], h[1], h[3], h[4])) }, uHs: { value: new T.Vector4(...HOLES.map(h => h[2])) }, uC: { value: new T.Vector3() }, uE1: { value: new T.Vector3() }, uE2: { value: new T.Vector3() } });

/* ---------- repairs: loose pieces that fly in and snap on ---------- */
// piece(G, when, build): everything build() adds to G moves as one piece and lands FLY seconds after `when`
export const FLY = .55;
export function piece(G, when, build) { const a = G.p.length; build(G); const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (let i = a; i < G.p.length; i++) { lo[i % 3] = Math.min(lo[i % 3], G.p[i]); hi[i % 3] = Math.max(hi[i % 3], G.p[i]); } const c = lo.map((q, i) => (q + hi[i]) / 2); (G.f ??= []); for (let i = a; i < G.p.length; i += 3) G.f.push(...c, when); (G.land ??= []).push([when + FLY, c]); }
// the same surface, but its pieces fly in from uFrom (the player) as uB, the seconds since the repair began, goes up
export function flying(m, o) {
  const u = { ...m.uniforms, uB: { value: 0 }, uFrom: { value: new T.Vector3() } }, M = new T.ShaderMaterial({ glslVersion: T.GLSL3, side: T.DoubleSide, defines: { FIX: '' }, uniforms: u, fragmentShader: m.fragmentShader, vertexShader: m.vertexShader.replace('void main(){', 'attribute vec4 aF; uniform float uB; uniform vec3 uFrom; varying float vHot;\nvoid main(){').replace('vec4 w=modelMatrix*q;', `
  float kk=clamp((uB-aF.w)/${FLY},0.,1.), e=1.-kk*kk, ang=e*7., ca=cos(ang), sa=sin(ang); vec3 ax=vec3(.6,.64,.48), d=(q.xyz-aF.xyz)*mix(.08,1.,kk*kk)*step(.001,kk);
  d=d*ca+cross(ax,d)*sa+ax*dot(ax,d)*(1.-ca); n=n*ca+cross(ax,n)*sa+ax*dot(ax,n)*(1.-ca); q.xyz=mix(aF.xyz,uFrom,e)+vec3(0.,1.3*sin(kk*3.1416),0.)+d; vHot=kk<1.?0.:exp(-(uB-aF.w-${FLY})*1.5);
  vec4 w=modelMatrix*q;`) });
  o.material = M; o.geometry.setAttribute('aF', new T.Float32BufferAttribute(o.pieces, 4)); o.frustumCulled = false; return o;
}

/* ---------- mesh building: smooth normals where a surface curves, hard ones where it folds ---------- */
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], add = (a, b, s = 1) => [a[0] + b[0] * s, a[1] + b[1] * s, a[2] + b[2] * s], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], len = a => Math.hypot(...a), norm = a => { const l = len(a) || 1; return a.map(q => q / l); }, mix = (a, b, t) => a.map((q, i) => q + (b[i] - q) * t);
class Mesh {
  constructor() { this.p = []; this.n = []; this.a = []; this.i = []; this.m = null; }
  v(p, n, a, id) { if (this.m) { p = new T.Vector3(...p).applyMatrix4(this.m).toArray(); n = new T.Vector3(...n).transformDirection(this.m).toArray(); } this.p.push(...p); this.n.push(...n); this.a.push(...a); this.i.push(id); }
  tri(P, N, A3, id) { for (let i = 0; i < 3; i++) this.v(P[i], N[i], A3[i], id); }
  quad(P, N, a, id = rnd(0, 60)) { const A4 = Array.isArray(a[0]) ? a : [a, a, a, a], N4 = Array.isArray(N?.[0]) ? N : Array(4).fill(N || norm(cross(sub(P[2], P[0]), sub(P[3], P[1])))); this.tri([P[0], P[1], P[2]], [N4[0], N4[1], N4[2]], [A4[0], A4[1], A4[2]], id); this.tri([P[0], P[2], P[3]], [N4[0], N4[2], N4[3]], [A4[0], A4[2], A4[3]], id); }
  // closed solid from rings of points, hard edges, normals pushed away from the middle
  loft(R, a, id = rnd(0, 60), cap = 1) { const m = R[0].length, mid = R.map(r => r.reduce((s, q) => add(s, q, 1 / m), [0, 0, 0])), all = mid.reduce((s, q) => add(s, q, 1 / mid.length), [0, 0, 0]); for (let j = 0; j + 1 < R.length; j++) for (let i = 0; i < m; i++) { const q = [R[j][i], R[j][(i + 1) % m], R[j + 1][(i + 1) % m], R[j + 1][i]]; let n = norm(cross(sub(q[2], q[0]), sub(q[3], q[1]))); if (dot(n, sub(mix(q[0], q[2], .5), mix(mid[j], mid[j + 1], .5))) < 0) n = n.map(x => -x); this.quad(q, n, a, id); }
    if (cap) for (const [r, c] of [[R[0], mid[0]], [R.at(-1), mid.at(-1)]]) { let n = norm(cross(sub(r[1], r[0]), sub(r[2 % m], r[0]))); if (dot(n, sub(c, all)) < 0) n = n.map(x => -x); for (let i = 1; i + 1 < m; i++) this.tri([r[0], r[i], r[i + 1]], [n, n, n], [a, a, a], id); } }
  box(c, s, a, rot = [0, 0, 0], ch = .25) { const e = Math.min(...s) * ch, E = new T.Euler(...rot), ring = (x, g) => [[s[1] - g, -s[2] + g], [s[1] - g, s[2] - g], [-s[1] + g, s[2] - g], [-s[1] + g, -s[2] + g]].map(([y, z]) => add(c, new T.Vector3(x, y, z).applyEuler(E).toArray())); this.loft([ring(-s[0], e), ring(-s[0] + e, 0), ring(s[0] - e, 0), ring(s[0], e)], a); }
  tube(P, r, a, seg = 6, n = P.length * 4) { const cv = new T.CatmullRomCurve3(P.map(p => new T.Vector3(...p)), false, 'centripetal'), R = []; let up = new T.Vector3(.31, .9, .17).normalize(); const id = rnd(0, 60); for (let i = 0; i <= n; i++) { const c = cv.getPoint(i / n), d = cv.getTangent(i / n), x = up.clone().addScaledVector(d, -up.dot(d)).normalize(), y = d.clone().cross(x); up = x; R.push(Array.from({ length: seg }, (_, j) => { const g = j / seg * 6.2832, m = x.clone().multiplyScalar(Math.cos(g)).addScaledVector(y, Math.sin(g)); return [c.clone().addScaledVector(m, r).toArray(), m.toArray()]; })); }
    for (let i = 0; i < n; i++) for (let j = 0; j < seg; j++) { const k = (j + 1) % seg, q = [R[i][j], R[i][k], R[i + 1][k], R[i + 1][j]]; this.quad(q.map(x => x[0]), q.map(x => x[1]), [[a[0], a[1], i, 0], [a[0], a[1], i, 0], [a[0], a[1], i + 1, 0], [a[0], a[1], i + 1, 0]], id); } }
  mesh() { const g = new T.BufferGeometry(); for (const [n, a, s] of [['position', this.p, 3], ['normal', this.n, 3], ['aP', this.a, 4], ['aId', this.i, 1]]) g.setAttribute(n, new T.Float32BufferAttribute(a, s)); const m = new T.Mesh(g, hullMat); m.layers.enable(1); if (this.f) { m.pieces = this.f; m.land = this.land; flying(hullMat, m); } return m; }
}
const wires = (G, P, n, spread, r = .04) => { for (let i = 0; i < n; i++) G.tube(P.map((p, j) => p.map(q => q + rnd(-spread, spread) * (.4 + j * .5))), r * rnd(.7, 1.3), [CABLE, i % 3, 0, 0], 5, P.length * 3); };

/* ---------- hull shape ---------- */
//            x   half w  keel  chine  top
const ST = [[-5.3, 1.45, .35, 1.25, 2.85], [-4.7, 2.05, -.15, 1.1, 3.45], [-3.2, 2.42, -.6, .95, 3.98], [-1.5, 2.44, -.65, .9, 4.1], [1.8, 2.42, -.65, .9, 4.05], [3.4, 2.34, -.5, .95, 3.82], [4.5, 2.0, -.15, 1.1, 3.35], [5.1, 1.55, .3, 1.25, 2.8]];
const at = x => { let i = 0; while (i < ST.length - 2 && x > ST[i + 1][0]) i++; const a = ST[Math.max(0, i - 1)], b = ST[i], c = ST[i + 1], d = ST[Math.min(ST.length - 1, i + 2)], h = c[0] - b[0], t = (x - b[0]) / h; return [1, 2, 3, 4].map(k => { const m0 = (c[k] - a[k]) / (c[0] - a[0]) * h, m1 = (d[k] - b[k]) / (d[0] - b[0]) * h, t2 = t * t, t3 = t2 * t; return (2 * t3 - 3 * t2 + 1) * b[k] + (t3 - 2 * t2 + t) * m0 + (3 * t2 - 2 * t3) * c[k] + (t3 - t2) * m1; }); };
const QC = .35;                                                 // q: 0 keel, QC the chine, 1 top centre
const pt = (x, q, s) => { const [w, yk, yc, yt] = at(x), f = (v, e) => Math.pow(Math.max(0, v), e); if (q >= QC) { const a = (q - QC) / (1 - QC) * 1.5708, e = .77; return [x, yc + (yt - yc) * f(Math.sin(a), e), s * w * f(Math.cos(a), e)]; } const a = (1 - q / QC) * 1.5708; return [x, yc - (yc - yk) * f(Math.sin(a), 1.17), s * w * f(Math.cos(a), 1.17)]; };
const nrm = (x, q, s) => { const e = .012, q0 = q < QC ? Math.min(QC - .03, Math.max(.02, q)) : Math.min(.985, Math.max(QC + .03, q)), n = norm(cross(sub(pt(x + .02, q0, s), pt(x - .02, q0, s)), sub(pt(x, q0 + e, s), pt(x, q0 - e, s)))); return dot(n, [0, q0 < QC ? -1 : .25, s]) < 0 ? n.map(v => -v) : n; };
const on = (x, q, s, h) => add(pt(x, q, s), nrm(x, q, s), h);
const qAt = (x, y) => { let a = 0, b = 1; for (let i = 0; i < 24; i++) { const m = (a + b) / 2; pt(x, m, 1)[1] < y ? a = m : b = m; } return a; };
// one curved armour plate: x runs from fa(q) to fb(q), with a gap, a chamfered rim and an open seam round it
function shell(G, s, qa, qb, fa, fb, k = A, tone = 0, lift = .10, base = -.06, gap = .035) {
  const F = v => typeof v === 'function' ? v : () => v; fa = F(fa); fb = F(fb); const qm = (qa + qb) / 2, L = Math.abs(fb(qm) - fa(qm)), W = len(sub(pt(fa(qm) * .5 + fb(qm) * .5, qa, s), pt(fa(qm) * .5 + fb(qm) * .5, qb, s))) + .01, nu = Math.max(2, Math.ceil(L / .55)), nv = Math.max(2, Math.ceil(W / .34)), c = .045, id = rnd(0, 60), W1 = G.w ?? 1;
  const P = (u, v, h) => { const q = qa + (qb - qa) * v, x = fa(q) + (fb(q) - fa(q)) * u; return [on(x, q, s, h), nrm(x, q, s)]; }, U0 = gap / L, V0 = gap / W, u = i => U0 + c / L + (1 - 2 * (U0 + c / L)) * i / nu, v = j => V0 + c / W + (1 - 2 * (V0 + c / W)) * j / nv, D = (i, j) => Math.min(Math.min(i, nu - i) / nu * L, Math.min(j, nv - j) / nv * W);
  for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const C = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]], q = C.map(([a, b]) => P(u(a), v(b), lift)); G.quad(q.map(x => x[0]), q.map(x => x[1]), C.map(([a, b]) => [k, D(a, b) + .03, tone, W1]), id); }
  const E = []; for (let i = 0; i < nu; i++) E.push([[u(i), v(0)], [u(i + 1), v(0)], [0, -1]], [[u(i), v(nv)], [u(i + 1), v(nv)], [0, 1]]); for (let j = 0; j < nv; j++) E.push([[u(0), v(j)], [u(0), v(j + 1)], [-1, 0]], [[u(nu), v(j)], [u(nu), v(j + 1)], [1, 0]]);
  for (const [a, b, d] of E) { const o = p => [p[0] + d[0] * c / L, p[1] + d[1] * c / W], A0 = P(...a, lift), B0 = P(...b, lift), A1 = P(...o(a), lift - .035), B1 = P(...o(b), lift - .035), A2 = P(...o(a), base), B2 = P(...o(b), base), out = norm(sub(A1[0], A0[0])), n1 = norm(add(A0[1], out, 1.1)); G.quad([A0[0], B0[0], B1[0], A1[0]], n1, [[k, .02, tone, W1], [k, .02, tone, W1], [k, 0, tone, W1], [k, 0, tone, W1]], id); G.quad([A1[0], B1[0], B2[0], A2[0]], out, [k === GLASS ? DARK : k, .2, tone === 1 || !W1 ? tone : 0, W1], id); }
}
// thin blade (wing, fin, strake). f(t, c) -> middle surface, t along the span, c across the chord; ends torn along `cut` if given
function blade(G, f, up, th, { cut = null, start = null, n = 12, m = 12, id = rnd(0, 60), ribs = 0, bare = 0, skin = null } = {}) {
  const zig = [.0, .30, .08, .55, .22, .9, .35, .12, .62, .28, .75, .1, .3], sp = len(sub(f(1, .5), f(0, .5))), ed = (j, a) => a.at + zig[(j * a.k + a.o) % 13] * a.amp;
  const T0 = (i, j) => { const a = start ? ed(j, start) : 0, b = cut ? ed(j, cut) : 1; return a + (b - a) * i / n; }, prof = c => .06 + .94 * Math.pow(Math.min(1, Math.min(c / .30, (1 - c) / .42)), .8);
  const P = (i, j, s) => { const t = T0(i, j), c = j / m, p = f(t, c), ch = len(sub(f(t, 1), f(t, 0))); return [add(p, up, s * th(t) * prof(c)), t * sp, c * ch, Math.min(cut ? (T0(n, j) - t) * sp : 9, start ? (t - T0(0, j)) * sp : 9)]; };
  if (!bare) for (const s of [-1, 1]) for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const q = [P(i, j, s), P(i + 1, j, s), P(i + 1, j + 1, s), P(i, j + 1, s)]; let N = norm(cross(sub(q[2][0], q[0][0]), sub(q[3][0], q[1][0]))); if (dot(N, up) * s < 0) N = N.map(x => -x); G.quad(q.map(x => x[0]), N, q.map(x => skin || [BLADE, x[1], x[2], x[3]]), id); }
  if (!bare) for (const j of [0, m]) for (let i = 0; i < n; i++) G.quad([P(i, j, -1)[0], P(i + 1, j, -1)[0], P(i + 1, j, 1)[0], P(i, j, 1)[0]], null, [DARK, 0, 0, 0], id + .3);
  if (!cut && !bare) for (let j = 0; j < m; j++) G.quad([P(n, j, -1)[0], P(n, j + 1, -1)[0], P(n, j + 1, 1)[0], P(n, j, 1)[0]], null, [DARK, 0, 0, 0], id + .3);
  // spars and ribs left standing out of a torn end
  const tear = (e, dir) => { if (!e) return; const w = .5 / sp; for (const [c, r] of [[.24, 1.5], [.48, .9], [.70, 1.7]]) { const t0 = e.at - dir * .6 * w * 2, t1 = e.at + dir * (r + e.amp * sp * .5) * w * 1.3, q = [t0, (t0 + t1) / 2, t1].map((t, i) => { const p = f(t, c + i * .012), y = th(t) * .62 * (i === 2 ? .7 : 1); return [add(p, up, y), add(add(p, up, y), sub(f(t, c + .05), f(t, c)), .8), add(add(p, up, -y), sub(f(t, c + .05), f(t, c)), .8), add(p, up, -y)]; }); G.loft(q, [METAL, 0, 1, 0]); }
    for (const o of [-.1, .45]) { const t = e.at + dir * o * w * 2, C = Array.from({ length: 9 }, (_, i) => .14 + i * .085), h = c => th(t) * prof(c); for (const s of [-1, 1]) for (let i = 0; i < 8; i++) { const a = C[i], b = C[i + 1]; if (o > 0 && (i + (s > 0 ? 2 : 0)) % 5 === 4) continue; const A0 = f(t, a), B0 = f(t, b), d = f(t + dir * .06 / sp, a), k = sub(d, A0); G.loft([[add(A0, up, s * h(a) * .9), add(A0, up, s * h(a) * .5), add(add(A0, k), up, s * h(a) * .5), add(add(A0, k), up, s * h(a) * .9)], [add(B0, up, s * h(b) * .9), add(B0, up, s * h(b) * .5), add(add(B0, k), up, s * h(b) * .5), add(add(B0, k), up, s * h(b) * .9)]], [METAL, 0, 0, 0]); } }
    for (let i = 0; i < 7; i++) { const c = .2 + i * .09, p = f(e.at - dir * .3 * w, c), d = norm(sub(f(e.at + dir * .1, c), p)); G.tube([p, add(p, d, .55 + rnd(0, .3)), add(add(p, d, .8 + rnd(0, .5)), [rnd(-.2, .2), -rnd(.15, .5), rnd(-.2, .2)])], .032, [CABLE, i % 3, 0, 0], 5, 9); } };
  if (ribs) { tear(cut, 1); tear(start, -1); }
}
// ring drive: a split armoured hoop with visible blades round a dead core. Local axis = +X (front); placed by a matrix
function ring(G, M, R, { ember = 0, lost = -1, odd = -1, part = 'all', drive = 0 } = {}) {
  G.m = M; const c = (x, r, a) => [x, Math.cos(a) * r, Math.sin(a) * r], sweep = (P, a0, a1, n, a, id, smooth = 1) => { for (let j = 0; j + 1 < P.length; j++) { const [x0, r0] = P[j], [x1, r1] = P[j + 1], dx = x1 - x0, dr = r1 - r0, l = Math.hypot(dx, dr) || 1, nn = t => [-dr / l * -1 * -1, dx / l * Math.cos(t), dx / l * Math.sin(t)]; for (let i = 0; i < n; i++) { const s = a0 + (a1 - a0) * i / n, e = a0 + (a1 - a0) * (i + 1) / n; G.quad([c(x0, r0, s), c(x0, r0, e), c(x1, r1, e), c(x1, r1, s)], [nn(s), nn(e), nn(e), nn(s)], a, id); } } };
  if (part !== 'rotor') {
  sweep([[-1.0 * R, .80 * R], [-1.02 * R, .98 * R], [.72 * R, 1.0 * R], [.70 * R, .80 * R]].reverse().map(p => p).reverse(), 0, 6.2832, 30, [DARK, 0, 0, 0], 3);           // inner hoop, outside
  for (let i = 0; i < 30; i++) { const a = i / 30 * 6.2832, b = (i + 1) / 30 * 6.2832, n = t => [0, -Math.cos(t), -Math.sin(t)]; G.quad([c(-1.0 * R, .80 * R, a), c(-1.0 * R, .80 * R, b), c(.70 * R, .80 * R, b), c(.70 * R, .80 * R, a)], [n(a), n(b), n(b), n(a)], [i % 5 === 2 ? METAL : DARK, 0, 0, 0], 4 + (i % 5 === 2 ? .5 : 0)); G.quad([c(.36 * R, .785 * R, a), c(.36 * R, .785 * R, b), c(.46 * R, .785 * R, b), c(.46 * R, .785 * R, a)], [n(a), n(b), n(b), n(a)], [GLOW, drive ? 3 : ember ? 1 : 0, 0, 0], 5); }
  for (let i = 0; i < 6; i++) { if (i === lost) continue; const a0 = i / 6 * 6.2832 + .06, a1 = (i + 1) / 6 * 6.2832 - .06, h = i % 3 === 1 ? 1.05 : 1.12, tone = i === odd ? 3 : i % 3 === 1 ? 1 : 0, pr = [[-1.12, .86], [-1.16, .98], [-.95, h], [.35, h + .05], [.80, h - .06], [.90, .93], [.84, .84]].map(p => p.map(q => q * R)), id = rnd(0, 60); sweep(pr, a0, a1, 6, [A, .3, tone, 0], id); for (const a of [a0, a1]) { const n = [0, (a === a0 ? 1 : -1) * Math.sin(a), (a === a0 ? -1 : 1) * Math.cos(a)]; for (let j = 0; j + 1 < pr.length; j++) G.quad([c(pr[j][0], pr[j][1], a), c(pr[j + 1][0], pr[j + 1][1], a), c(pr[j + 1][0], .82 * R, a), c(pr[j][0], .82 * R, a)], n, [DARK, 0, 0, 0], id); } }
  }
  if (part !== 'shell') {
  // blades: twisted, light-faced; one or two snapped short on the dead engine
  const nb = 11; for (let i = 0; i < nb; i++) { const a = i / nb * 6.2832, tip = ember && (i === 2 || i === 6) ? .55 : .79, B = [.2, .4, .6, tip].map((r, j) => { const tw = .35 + j * .22, w = (.10 + j * .035) * R, d = [Math.sin(tw) * w * .9, 0, 0], t = [0, -Math.sin(a) * Math.cos(tw) * w, Math.cos(a) * Math.cos(tw) * w], p = c(.30 * R - j * .03 * R, r * R, a + j * .05), th = .012 * R; return [add(add(p, d), t), add(add(p, d), t).map((q, k) => q + (k ? 0 : th * 2)), add(add(p, d, -1), t, -1).map((q, k) => q + (k ? 0 : th * 2)), add(add(p, d, -1), t, -1)]; }); G.loft(B, [METAL, 0, 0, 0], 10 + i); }
  sweep([[-.9, .05], [-.8, .24], [.1, .30], [.38, .27]].map(p => p.map(q => q * R)), 0, 6.2832, 14, [DARK, 0, 0, 0], 7); sweep([[.38, .27], [.52, .21]].map(p => p.map(q => q * R)), 0, 6.2832, 14, [METAL, 0, 0, 0], 8); sweep([[.52, .21], [.66, .13], [.72, .001]].map(p => p.map(q => q * R)), 0, 6.2832, 14, [GLOW, drive ? 3 : ember ? 1 : 2, 0, 0], 9);
  }
  if (part !== 'rotor')
  for (let i = 0; i < 4; i++) { const a = i / 4 * 6.2832 + .4; G.loft([.22, .82].map(r => [c(-.55 * R, r * R, a - .06 / r * .3), c(-.55 * R, r * R, a + .06 / r * .3), c(-.72 * R, r * R, a + .06 / r * .3), c(-.72 * R, r * R, a - .06 / r * .3)]), [DARK, 0, 0, 0]); }
  G.m = null;
}

/* ---------- the pod ---------- */
function hull() {
  const G = new Mesh(), top = .975, sk = x => q => x - (q - QC) * .35 * Math.sign(x);
  // dark core under the armour
  for (const s of [-1, 1]) for (let i = 0; i < 26; i++) { const x0 = -5.2 + i * .4, x1 = Math.min(5.05, x0 + .4); for (let j = 0; j < 14; j++) { const q0 = j / 14, q1 = (j + 1) / 14; if (s < 0 && x1 > -1.6 && x0 < 1.6 && j > 0 && j < 9) continue; const C = [[x0, q0], [x1, q0], [x1, q1], [x0, q1]]; G.quad(C.map(([x, q]) => on(x, q, s, -.16)), C.map(([x, q]) => nrm(x, q, s)), [DARK, 0, 0, 0], 2); } }
  // armour: few, big, thick plates, with orange shoulders so rescuers can find it
  let P = (...a) => shell(G, -1, ...a);
  P(.38, .62, sk(-4.95), -1.78, A, 0, .16); P(.38, .62, 1.78, sk(4.75), A, 0, .16); P(.62, top, sk(-4.95), -1.45, A, 0, .16); P(.665, top, -1.45, 1.6, A, 2, .14); P(.62, top, 1.72, sk(4.75), A, 0, .16); P(.05, .33, -4.9, -1.8, A, 1); P(.05, .33, 1.8, 4.7, A, 1);
  P = (...a) => shell(G, 1, ...a); P(.38, .62, sk(-4.95), -1.2, A, 0, .16); P(.38, .62, -1.2, 1.9, A, 2, .16); P(.38, .62, 1.9, sk(4.75), A, 0, .16); P(.62, top, sk(-4.95), -1.45, A, 0, .16); P(.62, top, -1.45, 1.6, A, 0, .14); P(.62, top, 1.72, sk(4.75), A, 0, .16); P(.05, .33, -4.9, 0, A, 1); P(.05, .33, 0, 4.7, A, 1);
  for (const s of [-1, 1]) { shell(G, s, .70, .90, sk(-4.2), -2.3, A, 1, .28, .04, 0); shell(G, s, .70, .90, 2.4, sk(4.0), A, 1, .28, .04, 0); for (const [a, b] of s < 0 ? [[-4.7, -1.9], [1.9, 4.5]] : [[-4.7, 4.5]]) for (let x = a; x < b - .01; x += .4) { const e = Math.min(b, x + .4), y = .032, f = (x, d) => { const p = pt(x, QC, s); return [x, p[1] + d, p[2] + s * .035]; }; G.quad([f(x, -y), f(e, -y), f(e, y), f(x, y)], [0, 0, s], [GLOW, 0, 0, 0], 20 + Math.floor(x)); } }
  // frame hoops, bolted lifting eyes and a grab rail
  for (const x of [-1.62, 1.62]) for (const s of [-1, 1]) for (let i = 0; i < 8; i++) { const a = .60 + i * .05, b = a + .05; if (b > 1) break; G.loft([a, b].map(q => [on(x - .13, q, s, .02), on(x + .13, q, s, .02), on(x + .11, q, s, .27), on(x - .11, q, s, .27)]), [A, .3, 1, 0], 33 + s); }
  for (const x of [-3.1, 3.1]) { G.box([x, 4.22, 0], [.34, .18, .3], [A, .3, 1, 0]); G.tube([[x - .2, 4.35, 0], [x - .12, 4.62, 0], [x + .12, 4.62, 0], [x + .2, 4.35, 0]], .05, [METAL, 0, 0, 0], 6, 8); }
  for (const s of [-1, 1]) G.tube([[-4.4, 2.5, s * 2.06], [-4.2, 2.62, s * 2.42], [-2.5, 2.68, s * 2.6], [-2.2, 2.6, s * 2.42]], .04, [METAL, 0, 0, 0], 6, 14);
  // door bay: a deep dark collar standing just proud of the hull
  { const O = g => [[-1.02 - g + .26, .46 - g], [1.02 + g - .26, .46 - g], [1.02 + g, .72 - g], [1.02 + g, 2.32 + g], [.72 + g, 2.62 + g], [-.72 - g, 2.62 + g], [-1.02 - g, 2.32 + g], [-1.02 - g, .72 - g]], R = [[.41, -2.09], [.46, -2.50], [.56, -2.56], [.70, -2.50], [.80, -1.75]].map(([g, z]) => O(g).map(p => [...p, z]));
    for (let j = 0; j < 4; j++) for (let i = 0; i < 8; i++) { const k = (i + 1) % 8, q = [R[j][i], R[j][k], R[j + 1][k], R[j + 1][i]]; let n = norm(cross(sub(q[2], q[0]), sub(q[3], q[1]))); const c = [mix(q[0], q[2], .5)[0], mix(q[0], q[2], .5)[1] - 1.54, 0], w = j === 0 ? -1 : 1; if (j === 1 || j === 2 ? n[2] > 0 : dot(n, c) * w < 0) n = n.map(x => -x); G.quad(q, n, j === 0 ? [DARK, 0, 0, 0] : [A, .3, j === 3 && i !== 0 ? 0 : 1, 0], 14 + j * .4); }
    for (const x of [-1.62, 1.62]) { G.box([x, 1.35, -2.52], [.05, .30, .03], [GLOW, 0, 0, 0]); G.box([x, 2.0, -2.52], [.07, .12, .04], [A, .3, 2, 0]); } }
  // lathe round +X: list of [x, radius], squashed to the pod's section
  const lathe = (R, a, cy = 1.6, cz = 0, n = 26, sy = 1) => { const id = rnd(0, 60), c = ([x, r], i) => [x, cy + Math.cos(i / n * 6.2832) * r * sy, cz + Math.sin(i / n * 6.2832) * r]; for (let j = 0; j + 1 < R.length; j++) for (let i = 0; i < n; i++) G.quad([c(R[j], i), c(R[j], i + 1), c(R[j + 1], i + 1), c(R[j + 1], i)], null, a, id); };
  // heat shield: a burnt dish on the front, cracked tiles on its rim
  lathe([[4.5, 2.0], [4.7, 2.42], [4.95, 2.5], [5.12, 2.42]], [A, .3, 1, 0]); lathe([[5.12, 2.42], [5.45, 1.95], [5.72, 1.2], [5.84, .5], [5.86, .01]], [DARK, 0, 0, 0]);
  for (let i = 0; i < 18; i++) { if (i === 4 || i === 11 || i === 12) continue; const a = i / 18 * 6.2832; G.loft([[5.10, 2.34], [5.47, 1.9], [5.70, 1.26]].map(([x, r]) => { const w = .155 * r, u = [0, Math.cos(a), Math.sin(a)], t = [0, -Math.sin(a), Math.cos(a)]; return [[-w, 0], [w, 0], [w * .9, .09], [-w * .9, .09]].map(([b, h]) => [x + h, 1.6 + u[1] * (r + h * .4) + t[1] * b, u[2] * (r + h * .4) + t[2] * b]); }), [A, .05, i % 5 ? 1 : 0, 0], 70 + i * .7); }
  // back: thruster block with four small nozzles round a docking ring
  lathe([[-4.9, 1.75], [-5.35, 1.7], [-5.5, 1.5], [-5.5, .01]], [A, .3, 1, 0], 1.65); lathe([[-5.5, .72], [-5.95, .72], [-5.95, .5], [-5.6, .5], [-5.6, .01]], [METAL, 0, 0, 0], 1.65, 0, 16);
  for (const [y, z] of THR) { lathe([[-5.3, .3], [-5.6, .26], [-6.15, .46], [-6.17, .4], [-5.7, .2], [-5.7, .01]], [DARK, 0, 0, 0], y, z, 12); lathe([[-5.72, .19], [-5.75, .01]], [GLOW, 2, 0, 0], y, z, 10); }
  for (const x of [-3.7, 3.4]) for (const s of [-1, 1]) { const c = on(x, .52, s, .12); G.box(c, [.34, .24, .14], [A, .3, 1, 0], [s * -.25, 0, 0]); for (const d of [-.15, .15]) G.box([c[0] + d, c[1], c[2] + s * .13], [.09, .12, .06], [DARK, 0, 0, 0], [s * -.25, 0, 0]); }          // steering jets
  // the torn umbilical that tied it to the great ship: a socket on the roof, and what is left of the hose
  G.box([-3.95, 3.95, .5], [.42, .3, .42], [A, .3, 2, 0], [0, 0, .25]); G.tube([[-4.0, 4.2, .5], [-4.5, 4.75, .8], [-5.6, 4.3, 1.5], [-6.4, 2.6, 2.1], [-7.0, 1.0, 2.6]], .17, [CABLE, 1, 0, 0], 8, 26); wires(G, [[-6.95, 1.1, 2.55], [-7.2, .75, 2.8], [-7.9, .55, 3.2]], 8, .16, .035); wires(G, [[3.2, 1.2, -2.2], [3.5, .8, -2.45], [3.7, .1, -2.5]], 5, .12, .03);
  return { mesh: G.mesh() };
}
const THR = [[2.75, -1.0], [2.75, 1.0], [.7, -1.0], [.7, 1.0]];

// the outside of the shut door, only needed once the ship flies
function hatch() { const G = new Mesh(), O = (g, z) => [[-.78 + g, .44 + g], [.78 - g, .44 + g], [1.04 - g, .70 + g], [1.04 - g, 2.34 - g], [.74 - g, 2.64 - g], [-.74 + g, 2.64 - g], [-1.04 + g, 2.34 - g], [-1.04 + g, .70 + g]].map(p => [...p, z]); G.loft([O(0, -1.92), O(0, -2.04)], [DARK, 0, 0, 0]); G.loft([O(.07, -2.0), O(.07, -2.09), O(.10, -2.12)], [A, .3, 0, 0]);
  G.box([0, 1.98, -2.12], [.52, .24, .03], [DARK, 0, 0, 0]); G.box([0, 1.98, -2.15], [.46, .18, .02], [GLOW, 0, 0, 0]); G.box([0, 1.30, -2.13], [.90, .07, .02], [A, .3, 2, 0]); G.box([.70, .95, -2.14], [.06, .20, .05], [METAL, 0, 0, 0]); const m = G.mesh(); m.visible = false; return m; }

/* ---------- engine fire: flat bands of light with a ragged tip. aP.yzw points along the jet, aId runs 0..1 down it ---------- */
export const uJet = { value: 0 }, uLift = { value: 0 };
function jets() {
  const p = [], a = [], id = [], add3 = (c, dir, r, L, down) => { const d = norm(dir), e = norm(cross(d, [.3, .2, 1])), f = cross(d, e), N = 16, M = 6; for (let i = 0; i < M; i++) for (let j = 0; j < N; j++) for (const [x, y] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) { const t = (i + x) / M, g = (j + y) / N * 6.2832, w = r * (1 - .8 * t * t); p.push(...add(add(c, e, Math.cos(g) * w), f, Math.sin(g) * w)); a.push(down, ...d.map(q => q * L * t)); id.push(t); } };
  for (const [y, z] of THR) add3([-6.1, y, z], [-1, 0, 0], .4, 5, 0); for (const [x, z] of [[-3, -1.1], [-3, 1.1], [3, -1], [3, 1]]) add3([x, -.4, z], [0, -1, 0], .38, 4.5, 1);
  const g = new T.BufferGeometry(), F = (n, q, s) => g.setAttribute(n, new T.Float32BufferAttribute(q, s)); F('position', p, 3); F('normal', p.map(() => .5), 3); F('aP', a, 4); F('aId', id, 1);
  const m = mat(`uniform float uJet,uLift; void main(){ float t=vId, on=vP.x>.5?uLift:uJet, e=n3(vec3(vR.yz*3.,t*5.-uTime*16.))+n2(vec2(t*4.-uTime*11.,vR.y+vR.z))*.4; if(on<.02||t+e*.42>1.02) discard; float b=t+e*.35; vec3 c=b<.40?vec3(1.,1.,1.):b<.62?vec3(.72,.97,1.):b<.86?vec3(.30,.78,1.):vec3(.24,.42,.95); put(c,vec3(0.),vZ,-1.,0.); }`, { uJet, uLift }); m.vertexShader = m.vertexShader.replace('void main(){', 'uniform float uJet,uLift,uTime;\nvoid main(){').replace('vec4 w=modelMatrix*q;', 'q.xyz+=aP.yzw*(aP.x>.5?uLift:uJet)*(.92+.08*sin(uTime*47.)); vec4 w=modelMatrix*q;');
  const o = new T.Mesh(g, m); o.frustumCulled = false; o.visible = false; return o;
}

/* ---------- laid-on sand: the dunes' own shader, so its edges vanish ---------- */
const over = (() => { const f = new Sand().L[0].material.fragmentShader; const i = f.lastIndexOf('in vec3 vW'); return mat(f.slice(i).replace(/in vec3 vW;\s*in float vZ;/, '').replace(/vec3 n=normalize\([^;]*;/, 'vec3 n=normalize(vec3(-du.y,1.,-du.z)); { vec3 m=normalize(vN); if(m.y<0.) m=-m; n=normalize(mix(n,m,clamp(vP.z,0.,1.))); du.x+=(vW.y-du.x)*.8*vP.z; du.w*=1.-vP.z; }').replace(/float hz=/, 'c=mix(c,mix(vec3(.30,.15,.30),vec3(.13,.07,.20),pen(p.x*2.6+p.y*1.1+w1,.34,8.)*.7),smoothstep(.50,.53,vP.y*.9+(n2(p*1.3)-.5)*.22)); float hz=')); })();
// f(i, j) -> [x, y, z, burnt 0..1, blend 0 at the rim .. 1]
function sandLay(ni, nj, f) { const p = [], a = [], ix = []; for (let i = 0; i <= ni; i++) for (let j = 0; j <= nj; j++) { const q = f(i, j); p.push(q[0], q[1], q[2]); a.push(11, q[3] || 0, q[4] ?? 1, 0); if (i < ni && j < nj) { const o = i * (nj + 1) + j; ix.push(o, o + 1, o + nj + 1, o + 1, o + nj + 2, o + nj + 1); } } const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('aP', new T.Float32BufferAttribute(a, 4)); g.setAttribute('aId', new T.Float32BufferAttribute(new Float32Array(p.length / 3), 1)); g.setIndex(ix); g.computeVertexNormals(); const m = new T.Mesh(g, over); m.layers.enable(1); return m; }

/* ---------- the skid trail ---------- */
const scar = t => { const a = AT.x - 3.2, b = AT.z + .6, u = 1 - t; return [u * u * a + 2 * u * t * (a - 21) + t * t * (a - 15), u * u * b + 2 * u * t * (b + 3) + t * t * (b + 31)]; }, sm = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };     // from the pod back to where it first touched
function wreck(g) {
  { const N = 100, M = 28; g.add(sandLay(N, M, (i, j) => { const t = i / N * 1.05, [x, z] = scar(t), [x1, z1] = scar(t + .01), L = Math.hypot(x1 - x, z1 - z), wob = 1 + .18 * Math.sin(i * .37) + .12 * Math.sin(i * .83 + 2), u = (j / M * 2 - 1) * 4.4, a = Math.abs(u) / wob, X = x - (z1 - z) / L * u, Z = z + (x1 - x) / L * u, end = sm(-.02, .06, t) * sm(1.05, .9, t), jag = .5 + .5 * Math.sin(i * .5 + (u > 0 ? 0 : 2)) * Math.sin(i * .23 + 1);
    const bank = Math.exp(-(((a - 2.5) / .55) ** 2)) * (.42 + .22 * jag), rid = Math.exp(-(((u - .3 * Math.sin(i * .2)) / .25) ** 2)) * .08 * jag, w = sm(4.2, 2.9, a) * end; return [X, height(X, Z) - .05 + (.075 + bank + rid) * w, Z, sm(2.2, 1.3, a) * (.62 - .14 * t) * end, w]; })); }
  // broken tiles and torn plates left along it
  const D = new Mesh(); for (let i = 0; i < 14; i++) { const t = .12 + i / 14 * .9, [cx, cz] = scar(t), side = i % 2 ? -1 : 1, x = cx + side * rnd(1.4, 4.6), z = cz + rnd(-1, 1), s = rnd(.15, .55), E = new T.Euler(rnd(-.35, .35), rnd(0, 6), rnd(-.35, .35)), y = height(x, z) + s * .16, n = 6, rim = Array.from({ length: n }, (_, k) => { const a = k / n * 6.2832, r = s * rnd(.6, 1.15); return [Math.cos(a) * r * 1.3, Math.abs(Math.cos(a)) * s * .22, Math.sin(a) * r * .8]; }); D.loft([0, .05].map(h => rim.map(p => add([x, y, z], new T.Vector3(p[0], p[1] + h, p[2]).applyEuler(E).toArray()))), i % 3 === 2 ? [DARK, 0, 0, 0] : [A, .3, [0, 1, 2][i % 3], 0]); } g.add(D.mesh());
}
// sand heaped against the pod, and the bow wave ahead of its shield: x, z, reach x, reach z, height
const HEAPS = [[5.9, 0, 3.8, 3.8, 1.45], [3.7, -2.7, 2.3, 1.8, .55], [-3.7, -2.8, 2.6, 1.9, .55], [.4, 2.8, 6.6, 3.4, 1.0], [-5.4, .6, 2.4, 2.8, .5]];
const heap = ([x, z, rx, rz, h], X, Z) => { const a = Math.atan2((Z - z) / rz, (X - x) / rx), r = Math.min(1, Math.hypot((X - x) / rx, (Z - z) / rz)); return h * Math.pow(Math.cos(r * 1.5708), 1.5) * (1 + .14 * r * Math.sin(a * 3 + x)) || 0; };
function drifts(g) { for (const H of HEAPS) g.add(sandLay(12, 36, (i, j) => { const r = i / 12, a = -j / 36 * 6.2832, x = H[0] + Math.cos(a) * H[2] * r, z = H[1] + Math.sin(a) * H[3] * r, inside = Math.abs(z) < 2.3 && x > -3.7 && x < 3.9, w = Math.min(heap(H, x, z), inside ? 0 : 9); return [AT.x + x, height(AT.x + x, AT.z + z) - .05 + w, AT.z + z, 0, Math.min(1, w / H[4] * 3)]; })); }
// for walking: how much sand is heaped here, and what is solid (both from the same numbers as the shapes above)
const heaped = (x, z) => { let m = .05; for (const H of HEAPS) m = Math.max(m, heap(H, x - AT.x, z - AT.z)); return m - .05; };
function blocks(x, z) { const X = x - AT.x, Z = z - AT.z, a = Math.abs(Z); return (X > -6.4 && X < 6.1 && a < at(Math.max(-5.3, Math.min(5.1, X)))[0] + .45) || (Math.abs(X) < 2.1 && Z < 0 && Z > -2.9); }          // body, door bay
export { hull, jets, hatch, wreck, drifts, sandLay, heaped, blocks };
