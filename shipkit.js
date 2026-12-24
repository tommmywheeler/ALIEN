// Shared kit for the crashed ship: skin shader, geometry builder, laid-on sand.
import * as T from 'three';
import { U, mat, height } from './ink.js';

let sd = 11; const rnd = (a = 0, b = 1) => { sd = (sd * 16807) % 2147483647; return a + (b - a) * (sd / 2147483647); };
const K = { WHITE: 0, DARK: 1, GLOW: 2, GLASS: 3, WALL: 4, CABLE: 5, CLOTH: 6, GRIP: 7, GLOVE: 8, SUIT: 9, SCREEN: 10, SAND: 11 };
const uOpen = { value: 0 }, uAlarm = { value: 1 };          // how far the door is open; 1 = red alert, 0 = calm cyan
export const AT = { x: 3, z: 8.4 };                         // cabin centre in the world. Local axes: +X nose, -Z out of the door

const skin = mat(/* glsl */`
uniform float uOpen, uAlarm; uniform vec3 uAt;
float tapS(vec3 w){ vec3 c=(uM0*vec4(w,1.)).xyz; return all(lessThan(abs(c-.5),vec3(.49)))?tap(uS0,c,.00012):1.; }
float edge(float d){ float f=fwidth(d)+1e-5; return 1.-smoothstep(0.,f,d); }
void main(){
  vec3 n=normalize(gl_FrontFacing?vN:-vN); float k=floor(vP.x+.5), u=vP.y, v=vP.z, in0=vP.w, l=dot(n,uSun), s=tapS(vW+n*.05);
  vec3 r=vR; float nz=n3(r*2.3), nf=n3(r*9.), pulse=.5+.5*sin(uTime*4.2);
  vec3 c=vec3(.87,.82,.80), gl=mix(vec3(.25,.95,.95),vec3(1.,.16,.12),uAlarm); float glow=0.,ink=0.;
  if(k==0.){ // ceramic armour: burnt, chipped, one broken orange band
    float q0=r.x+r.y*.85, band=max(step(abs(q0-4.15),.42),max(step(abs(q0-4.85),.09),step(abs(q0+5.6),.30)))*step(.36,nf*.6+nz*.4); c=mix(c,vec3(.93,.40,.20),band*(1.-in0));
    float burn=smoothstep(.50,.72,n3(r*vec3(.55,1.3,1.3)+3.)+(1.2-r.y)*.05); c=mix(c,vec3(.45,.36,.42),burn*.55*(1.-in0*.6));
    float wear=smoothstep(.52,.70,n3(r*1.7+8.)), cn=n3(r*vec3(17.,23.,19.))*.6+n3(r*vec3(39.,47.,41.))*.4, chip=smoothstep(.685,.70,cn+wear*.09-.05*in0); c=mix(c,vec3(.27,.22,.31),chip);
    float sc=ln(r.x*1.3+r.y*.55+nz*.12,.05)*step(.63,n3(r*vec3(1.2,6.,6.)+4.)); c=mix(c,vec3(.55,.47,.55),sc*.7); c=mix(c,c*.90,step(.5,fract(sin(floor(vId*37.)*12.9)*43.7))*.8); }
  else if(k==1.){ c=vec3(.255,.215,.315); c=mix(c,vec3(.36,.30,.42),step(.6,nz)*.6); ink=ln((abs(n.x)>.7?r.z:r.x)*2.1,.03)*.6; }
  else if(k==2.){ glow=1.; float f=u; c=f<.5?gl*(uAlarm>.5?.35+.75*pulse:1.):f<1.5?vec3(1.,.72,.25):f<2.5?mix(vec3(.16,.42,.50),vec3(.55,1.,1.),step(.55,n2(vec2(uTime*7.,vId)))*.8):vec3(1.,.86,.62)*uOpen+gl*(1.-uOpen); }
  else if(k==3.){ c=mix(vec3(.13,.10,.22),vec3(.42,.32,.60),smoothstep(.0,.5,n2(vec2(r.x*.5+r.y*2.3,1.)))); c=mix(c,vec3(.86,.74,.96),step(.72,fract((r.x+r.y*1.7)*.23))*.55);
    vec2 q=vec2(r.x-5.1,(r.y-2.05)*1.4); float a=atan(q.y,q.x), d=length(q); float cr=line2((fract(a*2.23+n2(vec2(a*3.,d*2.))*.5)-.5)*d*.45)*step(d,1.7); cr=max(cr,line2(fract(d*2.3+n2(vec2(a*2.,3.))*.8)*.3-.15)*step(d,1.1)); c=mix(c,vec3(.97,.92,1.),cr*.9); }
  else if(k==4.){ c=vec3(.37,.31,.42); vec2 q=abs(n.x)>.7?r.zy:abs(n.y)>.7?r.xz:r.xy; vec2 g=q*vec2(1.25,1.45)+vec2(.3,.1), id=floor(g), f=abs(fract(g)-.5); float e=max(f.x,f.y); c=mix(c,vec3(.45,.37,.48),step(.5,h1(id+3.))*.7);
    ink=max(line2(.47-e),line2(.41-e)*.5); if(h1(id)>.72){ ink=max(ink,ln(q.y*13.,.3)*step(e,.33)*.85); } if(length(fract(g)*vec2(1.)-vec2(.5)-sign(fract(g)-.5)*.39)<.022) ink=1.; }
  else if(k==5.){ c=u<.5?vec3(.24,.20,.29):u<1.5?vec3(.80,.40,.24):vec3(.82,.62,.36); ink=ln(v*9.,.12)*.6; }
  else if(k==6.){ c=vec3(.50,.20,.27); ink=max(ln(r.y*3.4,.03),ln(r.z*5.+.5,.03))*.6; }
  else if(k==7.){ c=vec3(.98,.70,.16); c=mix(c,vec3(.30,.22,.28),smoothstep(.62,.63,nf)); }
  else if(k==8.){ c=mix(vec3(.80,.77,.80),vec3(.29,.24,.36),step(.5,u)); ink=ln(v*4.,.07)*.55; }
  else if(k==9.){ c=vec3(.95,.45,.17); ink=smoothstep(.56,.6,n3(r*vec3(9.,26.,9.)))*.5; }
  else if(k==10.){ glow=1.; vec2 g=vec2(u,v); float b=step(fract(g.y*6.),.5)*step(g.x,.25+.65*h1(vec2(floor(g.y*6.),floor(uTime*1.5)))); c=mix(vec3(.10,.10,.20),gl*.9,b*step(.06,g.x)); if(n2(vec2(uTime*9.,3.))>.72) c*=.3; }
  else if(k==11.){ c=mix(vec3(.80,.36,.44),vec3(.95,.50,.48),smoothstep(-.1,.25,l)); ink=pen(r.z*1.3+r.x*.5+n2(r.xz*1.4)*1.3,.13,14.)*.35; }
  // daylight outside; inside, lamps plus whatever the open door lets in
  float t=(l+(nz-.5)*.16); vec3 lo=c*(k==0.?vec3(.62,.53,.74):vec3(.46,.38,.62)), o=mix(lo,c,smoothstep(.02,.08,t)*s); o=mix(o,c*1.08+vec3(.06,.045,.0),smoothstep(.52,.57,t)*s);
  float dk=1.-smoothstep(.02,.35,t)*s;
  if(in0>.5){ vec3 q=vW-uAt; vec3 d=vec3(0.,1.2,-1.9)-q; float dd=length(d), day=uOpen*max(dot(n,d/dd)*.75+.35,0.)/(1.+dd*dd*.20)*1.5;
    vec3 e=vec3(-1.7,2.35,-1.2)-q; float ee=length(e), red=max(dot(n,e/ee)*.6+.4,0.)/(1.+ee*ee*.35)*1.7; vec3 e2=vec3(1.9,2.2,.9)-q; float e3=length(e2); red+=max(dot(n,e2/e3)*.6+.4,0.)/(1.+e3*e3*.4)*1.1;
    day=floor(day*5.+nz*.5)/5.; red=floor(red*5.+nz*.6)/5.; vec3 a=vec3(.17,.13,.24)*(1.+uOpen*.75)+vec3(1.,.70,.74)*day*.85+gl*red*(uAlarm>.5?.30+.32*pulse:.22);
    o=c*a*mix(1.65,1.35,uOpen); o=mix(o,c*vec3(1.22,1.02,.88)+vec3(.10,.055,.03),s*smoothstep(.05,.12,l)*step(.02,uOpen)); dk=1.-clamp(day*1.4+red*.5+s*step(0.,l),0.,1.); }
  float h=pen((r.x+r.y*1.3+r.z*.8)*3.+nz*.5,.24,7.)*smoothstep(.36,.6,n3(r*3.7+2.)); if(k<10.) o=mix(o,vec3(.08,.05,.13),h*dk*.55);
  o=mix(o,vec3(.08,.05,.13),ink*.8*(1.-smoothstep(30.,110.,vZ))); if(glow>.5) o=c;
  float hz=1.-exp(-pow(vZ/520.,1.3)); o=mix(o,vec3(.80,.55,.86),hz*.85);
  put(o,(viewMatrix*vec4(n,0.)).xyz,vZ,fract(vId*.618)+.1,hz);
}`.replace('void main()', 'float line2(float d){ float f=fwidth(d)+1e-5; return 1.-smoothstep(f*.5*uPx,f*1.6*uPx,abs(d)); }\nvoid main()'), { uOpen, uAlarm, uAt: { value: new T.Vector3() } });

class Geo {
  constructor() { this.p = []; this.a = []; this.i = []; }
  tri(a, b, c, k, id, u = 0, w = 0, uv) { [a, b, c].forEach((q, j) => { this.p.push(...q); this.a.push(k, uv ? uv[j][0] : u, uv ? uv[j][1] : 0, w); this.i.push(id); }); }
  quad(a, b, c, d, k, id = rnd(0, 60), u = 0, w = 0, uv) { this.tri(a, b, c, k, id, u, w, uv && [uv[0], uv[1], uv[2]]); this.tri(a, c, d, k, id, u, w, uv && [uv[0], uv[2], uv[3]]); }
  // rings of points joined up, flat shaded, ends capped
  loft(R, k, o = {}) { const { id = rnd(0, 60), u = 0, w = 0, cap = 1 } = o, m = R[0].length; for (let j = 0; j + 1 < R.length; j++) for (let i = 0; i < m; i++) { const i2 = (i + 1) % m; this.quad(R[j][i], R[j][i2], R[j + 1][i2], R[j + 1][i], k, id, u, w, k === K.CABLE || k === K.GLOVE ? [[u, j], [u, j], [u, j + 1], [u, j + 1]] : null); }
    if (cap) for (const r of [R[0], R.at(-1)]) for (let i = 1; i + 1 < m; i++) this.tri(r[0], r[i], r[i + 1], k, id, u, w); }
  // chamfered box; rot is [x,y,z] turns about its centre
  box(c, s, k, o = {}) { const { ch = .12, rot = [0, 0, 0], ...q } = o, e = Math.min(...s) * ch, E = new T.Euler(...rot), R = []; for (const [x, i] of [[-s[0], e], [-s[0] + e, 0], [s[0] - e, 0], [s[0], e]]) { const Y = s[1] - i, Z = s[2] - i, f = e; R.push([[Y - f, -Z], [Y, -Z + f], [Y, Z - f], [Y - f, Z], [-Y + f, Z], [-Y, Z - f], [-Y, -Z + f], [-Y + f, -Z]].map(([y, z]) => { const v = new T.Vector3(x, y, z).applyEuler(E); return [c[0] + v.x, c[1] + v.y, c[2] + v.z]; })); } this.loft(R, k, q); }
  tube(P, r, k, o = {}) { const { seg = 7, n = P.length * 5, ...q } = o, cv = new T.CatmullRomCurve3(P.map(p => new T.Vector3(...p)), false, 'centripetal'), R = []; let up = new T.Vector3(.31, .9, .17).normalize(); for (let i = 0; i <= n; i++) { const t = i / n, c = cv.getPoint(t), d = cv.getTangent(t), a = up.clone().addScaledVector(d, -up.dot(d)).normalize(), b = d.clone().cross(a), rr = typeof r === 'function' ? r(t) : r; up = a; R.push(Array.from({ length: seg }, (_, j) => { const g = j / seg * 6.2832; return [c.x + (a.x * Math.cos(g) + b.x * Math.sin(g)) * rr, c.y + (a.y * Math.cos(g) + b.y * Math.sin(g)) * rr, c.z + (a.z * Math.cos(g) + b.z * Math.sin(g)) * rr]; })); } this.loft(R, k, q); }
  mesh(flat = true) { const g = new T.BufferGeometry(), f = (n, a, s) => g.setAttribute(n, new T.Float32BufferAttribute(a, s)); f('position', this.p, 3); f('aP', this.a, 4); f('aId', this.i, 1); g.computeVertexNormals(); const m = new T.Mesh(g, skin); m.layers.enable(1); return m; }
}
const mixp = (a, b, t) => a.map((q, i) => q + (b[i] - q) * t);
// armour plate floating a few centimetres off a quad, with a dark seam all round it
function plate(G, q, k, o = {}) {
  const { gap = .014, lift = .06, w = 0, id = rnd(0, 60) } = o, c = [0, 1, 2].map(i => (q[0][i] + q[1][i] + q[2][i] + q[3][i]) / 4), a = new T.Vector3(...q[1]).sub(new T.Vector3(...q[0])), b = new T.Vector3(...q[3]).sub(new T.Vector3(...q[0])), n = a.cross(b).normalize(), L = Math.max(.3, new T.Vector3(...q[0]).distanceTo(new T.Vector3(...q[2])) / 2);
  if (n.dot(new T.Vector3(c[0] * 0, c[1] - 1.4, c[2])) < 0) n.negate(); const f = (p, s, h) => mixp(c, p, 1 - s / L).map((x, i) => x + n.getComponent(i) * h), A = q.map(p => f(p, gap, .0)), B = q.map(p => f(p, gap, lift * .7)), C = q.map(p => f(p, gap * 2.4, lift)); G.loft([A, B, C], k, { w, id });
}

// sand laid over the dunes: drifts, the ploughed scar, the spill through the door. aP.y = how far to darken it
const sandMat = mat(/* glsl */`
void main(){ vec3 n=normalize(vN); if(n.y<0.) n=-n; vec2 p=vW.xz; float l=dot(n,uSun), h=vW.y, w0=n2(p*.075), w1=n2(p*.23+5.), w2=n2(p*1.7), t=l+(w2-.5)*.14, in0=vP.w;
  vec3 c0=(uM0*vec4(vW+n*.05,1.)).xyz; float s=all(lessThan(abs(c0-.5),vec3(.49)))?tap(uS0,c0,.00020):1.;
  vec3 c=mix(vec3(.79,.33,.47),vec3(.905,.425,.485),smoothstep(.20,.28,t)); c=mix(c,vec3(.96,.52,.47),smoothstep(.44,.52,t)*.65); c=mix(c,vec3(1.,.80,.42),smoothstep(.70,.73,t+(w1-.5)*.1));
  float r=dot(p,vec2(-.36,.90))*2.2+h*1.6+3.4*w0+1.1*w1+w2*.5; c=mix(c,vec3(.56,.20,.37),pen(r,.22*smoothstep(.25,.7,n2(vec2(r*.3,p.x*.6))),13.)*.55);
  float dark=max(1.-s,max(1.-smoothstep(.04,.09,t),vP.y*smoothstep(.47,.43,w2-vP.y*.30+.2))); vec3 dk=mix(vec3(.36,.19,.40),vec3(.13,.07,.21),pen(p.x*2.6+p.y*1.1+w2,.34,8.)*.6);
  c=mix(c,dk,dark*.86); c-=step(.93,h1(floor(p*24.)))*(1.-smoothstep(.12,.3,length(fract(p*24.)-.5)))*.22*(1.-smoothstep(3.,13.,vZ));
  float hz=1.-exp(-pow(vZ/290.,1.4)); put(c,(viewMatrix*vec4(n,0.)).xyz*.6,vZ,0.,hz); }`);
// f(i,j) -> [x,y,z,dark]
function sandMesh(ni, nj, f, inside = 0) { const p = [], a = [], ix = []; for (let i = 0; i <= ni; i++) for (let j = 0; j <= nj; j++) { const q = f(i, j); p.push(q[0], q[1], q[2]); a.push(11, q[3] || 0, 0, inside); if (i < ni && j < nj) { const o = i * (nj + 1) + j; ix.push(o, o + 1, o + nj + 1, o + 1, o + nj + 2, o + nj + 1); } } const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('aP', new T.Float32BufferAttribute(a, 4)); g.setAttribute('aId', new T.Float32BufferAttribute(new Float32Array(p.length / 3), 1)); g.setIndex(ix); g.computeVertexNormals(); const m = new T.Mesh(g, sandMat); m.layers.enable(1); return m; }
export { T, U, mat, height, rnd, K, uOpen, uAlarm, skin, Geo, mixp, plate, sandMesh };
