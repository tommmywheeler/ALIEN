// The planet: dunes, sky with the ringed giant, and what is left of the old civilisation.
import * as T from 'three';
import { U, COMMON, OUT, mat, height, hex } from './ink.js';
import { Kit, M4, bigSkin, jag, onSand, rackFrame, AREAS, inArea, SHELL, DARK, CABLE, BOARD, GLOW, LENS, VENT, SAND, GOLD, FLOOR, PANE, CYAN, AMBER } from './machines.js';

export const solids = [];                      // {x,z,r} circles the player bumps into
let seed = 7;
const rnd = (a = 0, b = 1) => { seed = (seed * 16807) % 2147483647; return a + (b - a) * (seed / 2147483647); };
const pick = a => a[Math.floor(rnd(0, a.length))];

/* ---------- sand ---------- */
const sandFrag = /* glsl */`
in vec3 vW; in float vZ;
void main(){
  vec2 p=vW.xz; vec4 du=duneG(p,clamp(vZ*.0022,.04,2.)); vec3 n=normalize(vec3(-du.y,1.,-du.z));
  float a=dot(p,WD), b=dot(p,PD), l=dot(n,uSun), h=du.x, f=1.-smoothstep(50.,380.,vZ);
  float streak=n2(vec2(b*1.3+a*.10+h*.5,a*.06))*.6+n2(vec2(b*3.7+h,a*.13+9.))*.4-.5, big=n2(p*.021)-.5;
  float dz=texture(uDune,p/1600.+.5).r, lit=min(smoothstep(.40,.46,dz+streak*.10),shadow(vW+n*.12));
  vec3 rose=vec3(.79,.33,.47), pink=vec3(.905,.425,.485), gold=vec3(1.,.80,.42), line=vec3(.56,.20,.37);
  float t=l+streak*.10;
  vec3 c=mix(rose,pink,smoothstep(.23,.30,t)); c=mix(c,vec3(.96,.52,.47),smoothstep(.44,.52,t+big*.2)*.65);
  // the crest catches the low sun: gold with a brushed edge that runs out along the wind
  float gl=smoothstep(.0,.03,du.w*.62-.30+clamp(l-.5,-.2,.10)+streak*.34);
  c=mix(c,gold,gl); float dark=max(1.-lit,1.-smoothstep(.13,.165,t));
  // wind ripples: tapered brush strokes that follow the ground, forking where one size hands over to the next
  float w0=n2(p*.075), w1=n2(p*.23+5.), r=dot(p,vec2(-.36,.90))*1.25+h*.9+3.4*w0+1.1*w1;
  float br=n2(vec2(r*.22+7.,dot(p,vec2(.93,.36))*.21)), wd=.37*smoothstep(.27,.80,br+(w1-.5)*.5+big*.3+.13*(1.-smoothstep(12.,45.,vZ)));
  float rip=pen(r,wd,17.)*step(.02,wd), day=1.-dark, q=day*(1.-gl);
  c=mix(c,line,rip*q*(.10+.55*f*f)); c=mix(c,vec3(1.,.60,.52),pen(r-.27,.07,19.)*q*f*.5*smoothstep(.3,.6,br));
  c=mix(c,vec3(.93,.60,.36),pen(b*.7+h*.6+w1,.16,17.)*smoothstep(.5,.7,br)*gl*f*.7);
  c-=step(.955,h1(floor(p*24.)))*(1.-smoothstep(.12,.3,length(fract(p*24.)-.5)))*.22*(1.-smoothstep(3.,13.,vZ));
  // slip faces: plum, scored down the slope
  vec3 dk=mix(vec3(.265,.155,.335),vec3(.50,.25,.44),smoothstep(-.06,.15,l)*.8+big*.25+.13*(1.-smoothstep(12.,45.,vZ)));
  float hc=b*.9+a*.14+h*.35+1.3*w1, hb=n2(vec2(b*.8,a*.13+h*.2));
  dk=mix(dk,vec3(.13,.07,.21),pen(hc,.42*smoothstep(.2,.7,hb),8.)*(.35+.45*f));
  dk=mix(dk,vec3(.74,.33,.47),pen(hc+.5,.20*smoothstep(.45,.8,1.-hb+l*.8),13.)*.75*f);
  c=mix(c,dk,dark);
  float hz=1.-exp(-pow(vZ/290.,1.4)); c=mix(c,mix(vec3(.93,.53,.70),vec3(.82,.62,.93),smoothstep(.25,1.,hz)),hz*.95);
  put(c,(viewMatrix*vec4(n,0.)).xyz*.75,vZ,0.,hz);
}`;
export class Sand extends T.Group {
  constructor() {
    super(); this.L = [];
    const N = 128, grid = hole => {
      const v = [], ix = [], H = N / 2, q = hole ? H / 2 - 2 : 0;
      for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) v.push(i - H, 0, j - H);
      for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
        if (hole && i - H >= -q && i - H < q && j - H >= -q && j - H < q) continue;
        const a = j * (N + 1) + i; ix.push(a, a + N + 1, a + N + 2, a, a + N + 2, a + 1);   // split along the way most crests run
      }
      const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(v, 3)); g.setIndex(ix); return g;
    }, g0 = grid(false), g1 = grid(true);
    for (let i = 0; i < 7; i++) {
      const s = .4 * 2 ** i, m = new T.ShaderMaterial({ glslVersion: T.GLSL3, uniforms: { ...U, s: { value: s }, c: { value: new T.Vector2() }, eye: { value: new T.Vector2() } },
        vertexShader: '#define VS\n' + COMMON + `uniform float s; uniform vec2 c,eye; out vec3 vW; out float vZ;
          void main(){ vec2 g=position.xz; vec2 w=c+g*s; vec2 d=abs(g)/64.; float k=clamp((max(d.x,d.y)-.72)/.17,0.,1.);
            w-=mod(g,2.)*s*k; w=snap(w,s*(1.+k)); vW=vec3(w.x,dune(w),w.y); vec4 v=viewMatrix*vec4(vW,1.); vZ=-v.z; gl_Position=projectionMatrix*v; }`,
        fragmentShader: COMMON + OUT + sandFrag });
      const o = new T.Mesh(i ? g1 : g0, m); o.frustumCulled = false; this.add(o); this.L.push(o);
    }
  }
  follow(p) { for (const o of this.L) { const u = o.material.uniforms, s = u.s.value * 2; u.c.value.set(Math.round(p.x / s) * s, Math.round(p.z / s) * s); } }
}

/* ---------- sky ---------- */
export const PLANET = new T.Vector3(Math.sin(.53) * Math.cos(.345), Math.sin(.345), -Math.cos(.53) * Math.cos(.345)).normalize();
const RING = (() => {                          // ring plane: seen a little from above, right side tipped up
  const r = new T.Vector3().crossVectors(PLANET, new T.Vector3(0, 1, 0)).normalize(), u = new T.Vector3().crossVectors(r, PLANET);
  const roll = .36, tip = .115, up = u.clone().multiplyScalar(Math.cos(roll)).addScaledVector(r, -Math.sin(roll));
  return up.multiplyScalar(Math.cos(tip)).addScaledVector(PLANET, -Math.sin(tip)).normalize();
})();
export function sky() {
  const m = new T.ShaderMaterial({ glslVersion: T.GLSL3, side: T.BackSide, depthWrite: false, depthFunc: T.LessEqualDepth, uniforms: { ...U, uP: { value: PLANET }, uR: { value: RING } },
    vertexShader: `out vec3 d; void main(){ d=position; vec4 q=projectionMatrix*vec4(mat3(viewMatrix)*position,1.); gl_Position=q.xyww; }`,
    fragmentShader: COMMON + OUT + /* glsl */`in vec3 d; uniform vec3 uP, uR;
    void main(){ vec3 v=normalize(d); float y=v.y, az=abs(atan(v.x*cos(.8)-v.z*sin(.8),-v.z*cos(.8)-v.x*sin(.8)));   // mirrored, so the clouds have no seam
      vec3 c=mix(vec3(.94,.65,.90),vec3(.80,.58,.94),smoothstep(0.,.17,y)); c=mix(c,vec3(.61,.48,.92),smoothstep(.12,.40,y)); c=mix(c,vec3(.46,.37,.82),smoothstep(.4,1.,y));
      // long flat brushed clouds, broken into strokes
      float low=1.-smoothstep(.10,.42,y); vec2 q=vec2(az*2.6+y*3.,y*30.+sin(az*2.)*1.1+uTime*.003); float cl=fb2(q), st=n2(vec2(az*9.+y*20.,y*150.));
      c=mix(c,vec3(.98,.70,.88),smoothstep(.50,.54,cl+(st-.5)*.20)*low*.50); c=mix(c,vec3(.70,.53,.90),smoothstep(.56,.60,fb2(q*vec2(1.2,1.5)+31.)+(st-.5)*.16)*low*.40);
      // the ringed planet: sphere at distance 1 with radius R, brushed along its bands
      const float R=.198; float bb=dot(v,uP), D=bb*bb-1.+R*R, tp=9.;
      if(D>0.&&bb>0.){ tp=bb-sqrt(D); vec3 n=(v*tp-uP)/R, e1=normalize(cross(uR,uP)), e2=cross(e1,uR); vec3 s=vec3(dot(n,e1),dot(n,uR),dot(n,e2));
        s.y-=.16*s.x*s.x-.10*s.x; float w=n3(vec3(s.x*3.5,s.y*9.,s.z*3.5))-.5;
        float A=n3(vec3(s.x*1.6,s.y*11.+w*1.2,s.z*1.6)), B=n3(vec3(s.x*8.,s.y*42.+w*7.,s.z*8.)), C=n3(vec3(s.x*21.,s.y*95.+w*16.,s.z*21.));
        float li=dot(n,normalize(cross(uP,vec3(0,1,0))*.62+vec3(0,.62,0)-uP*.55)), m=A*.47+B*.52+C*.42-.79+li*.24;
        vec3 pc=mix(vec3(.75,.61,.94),vec3(.985,.85,.94),smoothstep(-.012,.012,m)); pc=mix(pc,vec3(.86,.71,.95),smoothstep(.10,.12,abs(m-.02))*step(m,.0)*.55);
        pc=mix(pc,vec3(1.,.93,.95),smoothstep(.16,.18,m)*.7); pc=mix(pc,vec3(1.,.93,.97),smoothstep(.90,.985,1.-abs(dot(n,v)))*step(.1,li)*.6);
        float ap=smoothstep(-.62,.12,li+(B-.5)*.22)*smoothstep(.05,.26,y); c=mix(c,pc,ap*.95); }
      float tr=dot(uP,uR)/dot(v,uR); if(tr>0.&&tr<tp){ float r=length(v*tr-uP)/R, g=fwidth(r)*.7+.001;
        #define B(x,w) (1.-smoothstep(w-g,w+g,abs(r-x)))
        float al=max(max(B(1.62,.035)*.75,B(1.76,.060)),max(max(B(1.93,.075),B(2.10,.050)*.85),max(B(2.25,.055),B(2.40,.018)*.7)));
        float gv=max(max(B(1.735,.007),B(1.90,.009)),max(B(1.965,.006),B(2.262,.007))); al=max(al*(1.-gv*.7),smoothstep(1.55,1.58,r)*(1.-smoothstep(2.42,2.45,r))*.22);
        c=mix(c,vec3(.80,.64,.94),smoothstep(1.55,1.56,r)*(1.-smoothstep(2.42,2.43,r))*.55*smoothstep(.0,.26,y)*step(.5,D>0.?1.:0.)); c=mix(c,mix(vec3(.99,.87,.95),vec3(.93,.74,.95),n2(vec2(r*30.,2.))),al*smoothstep(.0,.26,y)); }
      oCol=vec4(c,0.); oGeo=vec4(0.,0.,0.,0.); }` });
  const o = new T.Mesh(new T.IcosahedronGeometry(1, 3), m); o.frustumCulled = false; o.renderOrder = 9; return o;
}

/* ---------- stone ---------- */
// aP = (kind, metres across the face from its middle, metres up it, random offset)
// kinds: 0 plain, 1 machine skin (seams, lost panels, vents, screens, gold traces), 2 dead windows, 3 bright gold, 4 red bedrock,
//        5 dark inside of a doorway, 6 cable, 7 failing light
const stone = mat(/* glsl */`
float z1(float x,float s){ float i=floor(x); return mix(h1(vec2(i,s)),h1(vec2(i+1.,s)),x-i); }
float th(float d,float w){ float f=fwidth(d); return (1.-smoothstep(w,w+f*1.2+.004,abs(d)))*min(1.,.35+w/max(f,1e-5)); }
void main(){
  float k=vP.x, u=vP.y, v=vP.z, sd=fract(round(vId*32.)*.223);
  if(k>2.5&&k<3.5){ float hz=1.-exp(-pow(vZ/600.,1.4)); put(mix(vec3(1.,.86,.42),vec3(.90,.70,.80),hz*.6),vec3(0.),vZ,-1.,hz); return; }
  if(k>6.5){ float b=step(.35,h1(vec2(floor(uTime*9.),sd)))*step(.25,fract(uTime*.13+sd*5.)), hz=1.-exp(-pow(vZ/600.,1.4)); put(mix(vec3(.45,.27,.42),vec3(1.,.90,.62),.12+.88*b),vec3(0.),vZ,-1.,hz); return; }
  vec3 n=normalize(gl_FrontFacing?vN:-vN); float l=dot(n,uSun), s=shadow(vW+n*.25), f=1.-smoothstep(35.,300.,vZ);
  float dirt=n3(vR*.6+sd*9.), fine=n3(vR*vec3(3.1,2.3,3.1)), t=l*s, up=max(n.y,0.);
  vec3 lo=vec3(.185,.15,.30), mid=mix(vec3(.385,.31,.575),vec3(.45,.35,.60),sd), wr=vec3(.63,.45,.60), hi=vec3(.95,.77,.38);
  if(k>3.5&&k<4.5){ mid=vec3(.74,.36,.47); wr=vec3(.88,.46,.48); hi=vec3(1.,.74,.44); lo=vec3(.36,.19,.36); }
  float am=up*.55+max(dot(n,normalize(vec3(-.3,.2,.9))),0.)*.42+(dirt-.5)*.22;      // sky light on what the sun misses
  vec3 c=mix(lo,mid,smoothstep(.16,.24,am+t*.7)); c=mix(c,wr,smoothstep(.40,.45,t+(dirt-.5)*.28)*.75);
  float gd=n3(vec3(u*.35+sd*9.,v*.16,sd*5.)), gs=n2(vec2(u*2.6+v*.5,v*.35+sd*30.));   // gold comes off in long vertical flakes
  c=mix(c,hi,smoothstep(.0,.03,(t-.44-.16*up*step(k,.5))*.7+(gd-.60-.05*step(k,.5))*.75+(gs-.5)*.30)); if(k>4.5&&k<5.5) c=vec3(.10,.07,.17);
  if(k>5.5){ c=mix(vec3(.15,.11,.24),vec3(.36,.27,.50),smoothstep(.1,.5,n.y)); c=mix(c,vec3(.93,.70,.38),smoothstep(.42,.5,t)); c=mix(c,vec3(.72,.36,.46),step(.86,fract(v*.31+sd))*.8); }
  // pen hatching: dense strokes on faces turned from the sun, a few on the rest
  float dk=1.-smoothstep(.02,.34,am*.8+t), x=u+v*.30+(fine-.5)*.16, gate=n3(vec3(vR*.9+4.));
  float ht=pen(x*1.4,.46*smoothstep(.25,.60,gate+dk*.12),6.5)*dk, h2=pen((v-u*.45+fine*.12)*1.3,.34*smoothstep(.50,.72,gate),8.)*(.35+.65*dk);
  c=mix(c,vec3(.085,.06,.16),max(ht*.85,h2*.6)*(.18+.82*f)*step(k,4.5));
  c=mix(c,c*1.22+vec3(.03,.01,.03),pen(x*1.4+.5,.13,13.)*.45*f);
  // cracks: straight-sided, one or two to a face
  float cf=f*step(k,4.5), ca=u+(h1(vec2(sd,3.))-.5)*2.6+(z1(v*.8,sd)-.5)*1.5+(z1(v*2.9,sd+3.)-.5)*.34, cb=v-2.+(z1(u*.9,sd+5.)-.5)*1.7+(z1(u*3.3,sd+8.)-.5)*.3-3.7*floor((v)/3.7);
  float cw=.028*smoothstep(.36,.62,dirt)+.002; c=mix(c,vec3(.08,.05,.15),max(th(ca,cw)*step(.38,dirt),th(cb,cw)*step(.47,dirt)*step(u*sign(sd-.5),.4))*.9*cf);
  if(k<.5||k>.5&&k<2.5){ float H=k<.5?3.1:2.3, row=floor((v+vP.w)/H), j=th(fract((v+vP.w)/H)*H-.03,.02)*step(.3,h1(vec2(row,sd)))*step(.35,gate); c=mix(c,vec3(.12,.08,.2),j*.7*cf); }
  float g=0.;
  if(k>.5&&k<1.5&&abs(n.y)<.8){ // skin of plates: some gone, some vents, some screens
      vec2 G=vec2(2.6,3.2), y=vec2(u+1.3,v+vP.w)/G, id=floor(y), q=(y-id-.5)*G; float r=h1(id+sd*17.), r2=h1(id.yx+sd*31.+3.), jag=(z1(q.x*2.3+q.y*1.7,r)-.5)*.5*step(.5,r2), ff=.35+.65*f;
      c=mix(c,vec3(.12,.08,.2),max(th(abs(q.x)-1.28,.02),th(abs(q.y)-1.58,.02))*.75*ff); c=mix(c,vec3(.12,.08,.2),(1.-smoothstep(.045,.06+fwidth(u),length(abs(q)-vec2(1.12,1.42))))*.8*f);
      if(r<.21){ float d=max(abs(q.x)-1.12,abs(q.y)-1.42)+jag, in_=1.-smoothstep(0.,fwidth(d)+.01,d);          // plate gone: ribs, circuit traces
        vec3 w=vec3(.085,.06,.155); w=mix(w,mix(vec3(.27,.20,.42),vec3(.80,.58,.40),smoothstep(.2,.5,t)),max(step(abs(fract(q.x/.74+.5)-.5),.085),step(abs(q.y-.5*(r2-.5)),.09))); float tr=0.;
        for(int i=0;i<3;i++){ float o=(float(i)-1.)*.62+(r2-.5)*.3, s=float(i&1)*2.-1.; tr=max(tr,th(q.x-o-s*clamp(q.y-(h1(vec2(r,float(i)))-.5)*1.6,0.,.34),.022)); tr=max(tr,th(length(q-vec2(o,-1.05+.3*float(i)))-.09,.025)); }
        w=mix(w,mix(vec3(1.,.80,.38),vec3(.93,.42,.50),step(.6,r2)),tr*(.55+.4*step(.8,r2)*step(.4,h1(vec2(floor(uTime*7.),r))))); c=mix(c,w,in_*ff); c=mix(c,vec3(.07,.04,.13),th(d,.035)*ff); g=-in_; }
      else if(r<.31){ float d=max(abs(q.x)-.95,abs(q.y)-.62), in_=1.-smoothstep(0.,fwidth(d)+.01,d); c=mix(c,mix(vec3(.085,.06,.155),c*1.1,step(.5,fract(q.y/.25+q.x*.0))),in_*ff); c=mix(c,vec3(.07,.04,.13),th(d,.03)*ff); g=-in_; }
      else if(r<.38){ float d=length(max(abs(q)-vec2(.85,.55),0.))-.16, in_=1.-smoothstep(0.,fwidth(d)+.01,d), on=step(.72,r2)*step(.45,h1(vec2(floor(uTime*8.),r)))*step(.3,fract(uTime*.11+r2*7.));      // screen: dead, or nearly
        vec3 w=mix(vec3(.11,.085,.22),vec3(.30,.24,.47),smoothstep(.0,.03,sin(q.x*3.+q.y*4.2+r*9.)-.72)); w=mix(w,vec3(.95,.66,.55),on*(.35+.45*step(.5,fract(q.y*7.)))*step(q.x,(z1(q.y*6.,r)-.2)*1.4));
        c=mix(c,w,in_*ff); c=mix(c,vec3(.92,.70,.36),th(d,.025)*ff); g=-in_; } }
  if(k>.5&&k<1.5&&abs(n.y)<.8){ // thin gold inlay, broken where the stone has worn
      float y=v+vP.w, ce=floor(y/8.5), fy=y-ce*8.5-3., a=abs(u), rr=length(vec2(u,fy)), w=.045;
      float cov=g; g=max(th(rr-.78,w),th(rr-.60,w*.6)); g=max(g,th(a,w)*step(.78,rr)); g=max(g,th(a-.20,w*.6)*step(1.4,abs(fy)));
      g=max(g,th(a-1.75*abs(sin(fy*.3696)),w*.8)*step(.9,abs(fy))); g=max(g,th(fy-.02,w*.7)*step(.78,a)); g=max(g,th(a-.8*abs(fy)+1.1,w*.6)*step(1.6,abs(fy))*step(h1(vec2(ce,sd)),.6));
      g*=smoothstep(.36,.44,n3(vR*.42+2.))*step(.27,n3(vR*2.7+11.)); g*=(.35+.65*smoothstep(-.35,.25,l))*(1.+cov); }
  if(k>1.5&&k<2.5){ vec2 q=vec2(u/3.4,v/4.4), id=floor(q), w=(fract(q)-vec2(.5,.42))*vec2(3.4,4.4); float d=w.y>.5?length(w-vec2(0,.5))-.95:max(abs(w.x)-.95,-w.y-1.35);
      if(abs(n.y)<.5&&h1(id+sd)>.22){ c=mix(c,vec3(.14,.10,.26),1.-smoothstep(0.,fwidth(d)+.02,d)); g=max(g,(1.-smoothstep(.06,.08+fwidth(d),abs(d-.16)))*.6*smoothstep(.0,.3,l+.35)); } }
  if(k>4.5&&k<5.5){ v-=2.; float rr=length(vec2(u,v)); g=max(th(rr-1.5,.03),max(th(rr-1.2,.015),th(abs(u)-.0,.02)*step(1.5,rr)))*.8*step(.3,fine); }
  c=mix(c,vec3(1.,.82,.36),clamp(g,0.,1.)*.95);
  float hz=1.-exp(-pow(vZ/310.,1.4)); c=mix(c,mix(vec3(.83,.60,.90),vec3(.64,.51,.92),smoothstep(0.,70.,vW.y)),hz*.92);
  put(c,(viewMatrix*vec4(n,0.)).xyz,vZ,fract(vId*.618)+.1,hz); }`);

class Geo {
  constructor() { this.p = []; this.a = []; this.i = []; this.off = 0; }
  // convex block cut out by planes [nx,ny,nz,d]; flat faces, so every edge is sharp. M places it.
  poly(planes, k, M, id = rnd(0, 50), off = rnd(0, 20)) {
    id = Math.round(id * 32) / 32; const c = [0, 0, 0], q = new T.Vector3();
    planes.forEach(([a, b, e, d], i) => {
      let ux = -e, uz = a; const L = Math.hypot(ux, uz); if (L < .12) { ux = 1; uz = 0; const t = (ux * a + uz * e); ux -= t * a; uz -= t * e; } else { ux /= L; uz /= L; }
      const uy = L < .12 ? -(a) * b : 0, vx = b * uz - e * uy, vy = e * ux - a * uz, vz = a * uy - b * ux, B = 400;
      let P = [[-B, -B], [B, -B], [B, B], [-B, B]].map(([s, t]) => [a * d + ux * s + vx * t, b * d + uy * s + vy * t, e * d + uz * s + vz * t]);
      for (let j = 0; j < planes.length && P.length; j++) { if (j === i) continue; const m = planes[j], D = P.map(p => p[0] * m[0] + p[1] * m[1] + p[2] * m[2] - m[3]), O = [];
        for (let n = 0; n < P.length; n++) { const n2 = (n + 1) % P.length; if (D[n] <= 0) O.push(P[n]); if (D[n] <= 0 !== D[n2] <= 0) { const t = D[n] / (D[n] - D[n2]); O.push(P[n].map((x, z) => x + (P[n2][z] - x) * t)); } } P = O; }
      if (P.length < 3) return;
      const up = vy < 0 ? -1 : 1, uv = P.map(p => [(p[0] * ux + p[1] * uy + p[2] * uz), (p[0] * vx + p[1] * vy + p[2] * vz) * up]), mu = (Math.min(...uv.map(x => x[0])) + Math.max(...uv.map(x => x[0]))) / 2, mv = k === 5 ? uv.reduce((s, x) => s + x[1], 0) / uv.length : 0;
      const W = P.map(p => { q.set(...p).applyMatrix4(M); return [q.x, q.y, q.z]; });
      for (let n = 1; n + 1 < P.length; n++) for (const z of [0, n, n + 1]) { this.p.push(...W[z]); this.a.push(k, uv[z][0] - mu, uv[z][1] - mv, off); this.i.push(id); }
    });
  }
  // open strip between two rings of points (tubes, dishes); u goes round, v along
  strip(A, B, k, id, v, dv, wide = 1) { id = Math.round(id * 32) / 32; const m = A.length; for (let i = 0; i < m; i++) { const j = (i + 1) % m, u = i / m * wide, w = (i + 1) / m * wide; for (const [p, a, b] of [[A[i], u, v], [A[j], w, v], [B[j], w, v + dv], [A[i], u, v], [B[j], w, v + dv], [B[i], u, v + dv]]) { this.p.push(...p); this.a.push(k, a, b, 0); this.i.push(id); } } }
  mesh() {
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(this.p, 3)); g.setAttribute('aP', new T.Float32BufferAttribute(this.a, 4)); g.setAttribute('aId', new T.Float32BufferAttribute(this.i, 1));
    g.computeVertexNormals(); const m = new T.Mesh(g, stone); m.layers.enable(1); return m;
  }
}
const eu = new T.Euler(), place = (x, y, z, yaw = 0, pit = 0, rol = 0) => new T.Matrix4().makeRotationFromEuler(eu.set(pit, -yaw, rol, 'YXZ')).setPosition(x, y, z);
const nrm = (x, y, z) => { const l = Math.hypot(x, y, z); return [x / l, y / l, z / l]; };
const solid = (x, z, r) => solids.push({ x, z, r });
// six rough sides plus `bev` corners knocked off; `cut` adds planes of your own
function planes([X, Y, Z], { bev = 4, chip = .3, rough = .06, cut = [] } = {}) {
  const sup = n => Math.abs(n[0]) * X + Math.abs(n[1]) * Y + Math.abs(n[2]) * Z, j = () => rnd(-rough, rough), O = [];
  for (const [n, d] of [[[1, j(), j()], X], [[-1, j(), j()], X], [[j(), 1, j()], Y], [[j(), -1, j()], Y], [[j(), j(), 1], Z], [[j(), j(), -1], Z]]) O.push([...nrm(...n), d]);
  for (let i = 0; i < bev; i++) { const n = nrm(pick([-1, 1]) * rnd(.3, 1) / X, rnd() > .25 ? rnd(.4, 1) / Y : rnd(-.5, 0) / Y, pick([-1, 1, 0]) * rnd(.3, 1) / Z); O.push([...n, sup(n) * (1 - chip * rnd(.4, 1))]); }
  return O.concat(cut);
}
// a block centred on x,y,z with half sizes h
const block = (G, x, y, z, h, o = {}) => G.poly(planes(h, o), o.k ?? 0, place(x, y, z, o.yaw, o.pit, o.rol), o.id, o.off);
// the same, split by cracks into slightly shifted pieces along its length
function cracked(G, x, y, z, h, o = {}) {
  const n = o.n ?? 2, P = planes(h, o), id = rnd(0, 50), tilt = rnd(-.4, .4), ny = rnd(-.25, .25), M = place(x, y, z, o.yaw, o.pit, o.rol);
  for (let i = 0; i < n; i++) { const a = h[0] * (-1 + 2 * i / n), b = h[0] * (-1 + 2 * (i + 1) / n), c = nrm(1, ny, tilt), w = h[0] * .010 + .02, Q = [...P];
    if (i) Q.push([-c[0], -c[1], -c[2], -a * c[0] - w]); if (i < n - 1) Q.push([...c, b * c[0] - w]);
    G.poly(Q, o.k ?? 0, M.clone().multiply(place(0, rnd(-.05, .05) * h[1], rnd(-.05, .05) * h[2], rnd(-.03, .03), rnd(-.03, .03), rnd(-.025, .025))), id + i * .37); }
}
// angular rock, a third buried
function rock(G, x, z, r, o = {}) {
  const h = [r * rnd(1.05, 1.5), r * rnd(.5, .75), r * rnd(.7, 1)], q = { yaw: rnd(0, 6.28), pit: rnd(-.3, .3), rol: rnd(-.35, .35), bev: 5, chip: .42, rough: .16, ...o }, y = height(x, z) + h[1] * (o.lift ?? .35);
  (r > 1.5 ? cracked : block)(G, x, y, z, h, q); if (r > .75) solid(x, z, r * 1.05);
}
// rubble spilling away from a point, big to small
function rubble(G, x, z, r, n, big = 1.4) { for (let i = 0; i < n; i++) { const a = rnd(0, 6.283), d = r * Math.sqrt(rnd(.1, 1)); rock(G, x + Math.cos(a) * d, z + Math.sin(a) * d, big * Math.pow(rnd(.25, 1), 2.2) + .12); } }
// standing pillar: courses stacked with small slips, narrowing upward, top snapped at a slant
function pillar(G, x, z, w, d, hgt, o = {}) {
  const { yaw = rnd(0, 1.5), k = 1, slant = rnd(-.7, .7), base = height(x, z) - 3, n = Math.max(1, Math.round(hgt / rnd(9, 14))), taper = .16, wall = 1 } = o, off = rnd(0, 20); let y = base; const H = hgt + height(x, z) - base;
  for (let i = 0; i < n; i++) { const t = i / n, s = 1 - t * taper, h = H / n * (i < n - 1 ? 1 : 1), top = i === n - 1, hh = h / 2, tn = taper / n * w / h;
    const cut = top ? [[...nrm(slant, 1, rnd(-.4, .4)), hh * .9 * nrm(slant, 1, .2)[1]], [...nrm(-slant * 1.6, 1, rnd(-.6, .6)), hh * nrm(slant * 1.6, 1, .3)[1]]] : [];
    G.poly([[1, tn, 0, w * s], [-1, tn, 0, w * s], [0, tn, 1, d * s], [0, tn, -1, d * s], [0, 1, 0, hh], [0, -1, 0, hh], ...[[1, 1], [-1, 1], [1, -1], [-1, -1]].map(([a, b]) => { const n = nrm(a, 0, b); return [...n, (Math.abs(n[0]) * w + Math.abs(n[2]) * d) * s * rnd(.86, .97)]; }), ...cut], k, place(x + rnd(-.03, .03) * w, y + hh, z + rnd(-.03, .03) * w, yaw + rnd(-.02, .02), 0, 0), undefined, off + y);
    if (!top && w > 1.6) G.poly(planes([w * s * 1.05, .22 + w * .04, d * s * 1.05], { bev: 2 }), 0, place(x, y + h, z, yaw)); y += h; }
  if (wall) solid(x, z, Math.max(w, d) * 1.15);
  if (w > 1.25) { conduit(G, x, z, w, d, base, base + H * .93, yaw, pick([0, 1, -1]), w > 2.2 ? 4 : 2); if (w > 2.2) conduit(G, x, z, w, d, base, base + H * .7, yaw, 0, 3); }
  return [x, base + H * .9, z];
}
const mono = (G, x, z, w, h, o) => pillar(G, x, z, w, w * rnd(.7, .95), h, o);
// round column drum lying or standing
function drum(G, x, y, z, r, h, yaw = 0, pit = 0, rol = 0, k = 0) { const P = [[0, 1, 0, h], [...nrm(rnd(-.12, .12), -1, rnd(-.12, .12)), h]]; for (let i = 0; i < 10; i++) { const a = i / 10 * 6.283; P.push([Math.cos(a), 0, Math.sin(a), r * (i % 5 ? 1 : rnd(.85, 1))]); } G.poly(P, k, place(x, y, z, yaw, pit, rol)); }
// curved run of cut stone through points; half height h, half depth d
function run(G, pts, h, d, o = {}) {
  const { k = 1, face = 0, taper = () => 1, wall = 0 } = o, N = new T.Vector3(-Math.sin(face), 0, Math.cos(face)), V = pts.map(p => new T.Vector3(...p)), off = rnd(0, 20); let v = 0;
  const dir = j => V[Math.min(V.length - 1, j + 1)].clone().sub(V[Math.max(0, j - 1)]).normalize();
  for (let i = 0; i + 1 < V.length; i++) {
    const L = V[i + 1].clone().sub(V[i]), len = L.length(), t = L.clone().normalize(), u = new T.Vector3().crossVectors(N, t).normalize(), s = taper((i + .5) / (V.length - 1)), M = new T.Matrix4().makeBasis(u, t, N).setPosition(V[i].clone().add(V[i + 1]).multiplyScalar(.5));
    const cap = (j, g) => { if (j === 0 || j === V.length - 1) return [rnd(-.25, .25), g, rnd(-.3, .3), len / 2]; const b = dir(j); return [g * b.dot(u), g * b.dot(t), 0, len / 2 * b.dot(t)]; };   // mitred so blocks meet
    const e = i % 2 ? 1 : rnd(.97, 1.04), hh = h * s * e, P = [cap(i, -1), cap(i + 1, 1), [1, 0, 0, hh], [-1, 0, 0, hh], [0, 0, 1, d * s * e], [0, 0, -1, d * s * e]].map(q => [...nrm(q[0], q[1], q[2]), q[3]]);
    if (rnd() > .55) { const n = nrm(pick([-1, 1]), rnd(-.5, .5), pick([-1, 1])); P.push([...n, (Math.abs(n[0]) * hh + Math.abs(n[2]) * d * s) * rnd(.84, .95)]); }
    G.poly(P, k, M, rnd(0, 50), off + v); v += len;
    if (wall) { const m = V[i]; if (m.y - height(m.x, m.z) < h + 2.4) solid(m.x, m.z, Math.max(h, d) * s * 1.05); }
  }
}
const arc = (x, y, z, r, a0, a1, face, n = 14, ry = r) => Array.from({ length: n + 1 }, (_, i) => { const a = a0 + (a1 - a0) * i / n; return [x + Math.cos(a) * r * Math.cos(face), y + Math.sin(a) * ry, z + Math.cos(a) * r * Math.sin(face)]; });
// stone fang hanging from x,y,z: a tall wedge with shorter splinters stepped round it
function fang(G, x, y, z, w, len, o = {}) {
  const { k = 0, n = 3 } = o;
  for (let i = 0; i <= n; i++) { const a = rnd(0, 6.283), q = i ? rnd(.35, .62) : 1, W = w * q, L = i ? len * rnd(.30, .72) : len, r = i ? w * rnd(.45, .8) : 0, m = 6, P = [[...nrm(rnd(-.2, .2), 1, rnd(-.2, .2)), i ? rnd(0, .12) * len : 0]], ph = rnd(0, 1);
    for (let j = 0; j < m; j++) { const g = (j + rnd(-.25, .25) + ph) / m * 6.283, R = W * rnd(.75, 1.05), tip = L * rnd(.88, 1.02), c = nrm(Math.cos(g) * tip, -R, Math.sin(g) * tip); P.push([...c, -c[1] * tip]); }
    for (let j = 0; j < 3; j++) { const g = rnd(0, 6.283); P.push([Math.cos(g), 0, Math.sin(g), W * rnd(.5, .8)]); }
    G.poly(P, i ? 0 : k, place(x + Math.cos(a) * r, y - (i ? rnd(0, .12) * len : 0), z + Math.sin(a) * r)); }
}
// lone drifting splinter: broken cap, long point
function shard(G, x, y, z, w) { fang(G, x, y, z, w, w * rnd(3.4, 5), { n: 2 }); block(G, x, y + w * .5, z, [w * .62, w * rnd(.6, 1.1), w * .55], { yaw: rnd(0, 3), bev: 5, chip: .4 }); }

function mastTop(G, x, y, z, w, h) { for (let i = 0; i < 3; i++) { const g = i * 2.094, p = t => V3(x + Math.cos(g) * w * (1 - t * .8), y + h * t, z + Math.sin(g) * w * (1 - t * .8)), q = t => { const a = g + 2.094; return V3(x + Math.cos(a) * w * (1 - t * .8), y + h * t, z + Math.sin(a) * w * (1 - t * .8)); }; tube(G, [p(0), p(1)], w * .09, 0); for (let j = 0; j < 6; j++) tube(G, [p(j / 6), q((j + 1) / 6)], w * .05, 0); } }
function floating(G, cx, cy, cz, S, gold, o = {}) {     // hanging mass: one great cluster of fangs, two long arms of broken slabs
  const { arms = [[1, -.45, 3.1], [-1, -.30, 2.6], [.35, -1, 1.6]] } = o, at = (x, y, z) => [cx + x * S, cy + y * S, cz + z * S];
  fang(G, ...at(.02, .5, .1), S * .50, S * 2.9, { k: 1, n: 5 });
  for (const [x, z, w, L] of [[-.55, .15, .34, 1.85], [.48, .05, .32, 1.75], [-.95, -.1, .27, 1.25], [.95, -.05, .27, 1.2], [.2, -.5, .4, 1.7], [-.35, -.55, .36, 1.5], [-.25, .5, .24, 1.45], [.38, .48, .20, 1.15], [1.28, -.2, .18, .75], [-1.3, .05, .19, .85], [-.75, .4, .17, .8]]) fang(G, ...at(x, rnd(.3, .65), z), S * w, S * L * rnd(.92, 1.1), { n: 3, k: rnd() > .6 ? 1 : 0 });
  for (let i = 0; i < 22; i++) { const x = rnd(-1.25, 1.25), z = rnd(-.55, .55), m = 1 - Math.abs(x) / 1.7, w = rnd(.12, .27), h = rnd(.15, .75) * m + .08; block(G, ...at(x, .35 + h * .5, z), [w * S, h * S * .8, w * S * rnd(.6, 1)], { yaw: rnd(-.12, .12), bev: 3, chip: .2, k: i % 3 ? 0 : 1 }); }
  for (let i = 0; i < 7; i++) block(G, ...at(rnd(-.8, .8), rnd(-.55, .1), rnd(.25, .6)), [S * rnd(.10, .2), S * rnd(.08, .2), S * rnd(.10, .18)], { yaw: rnd(-.2, .2), bev: 2, chip: .2, k: 1 });   // ledges
  for (const [ax, az, len] of arms) { const l = Math.hypot(ax, az), dx = ax / l, dz = az / l, yaw = Math.atan2(dz, dx), n = Math.round(len / .24);
    for (let i = 0; i < n; i++) { const t = i / n, d = .75 + i * .24, q = 1 - t * .55, x = dx * d, z = dz * d, y = -.02 - t * .06 * len;
      block(G, ...at(x, y, z), [S * .15 * rnd(.9, 1.2), S * .050 * q * rnd(.7, 1.2), S * .19 * q * rnd(.7, 1.1)], { yaw: yaw + rnd(-.05, .05), bev: 3, chip: .25 });
      block(G, ...at(x + rnd(-.05, .05), y - .085 * q, z), [S * .12 * rnd(.7, 1.1), S * .035 * q, S * .15 * q * rnd(.5, 1)], { yaw: yaw + rnd(-.08, .08), bev: 3 });
      if (rnd() > .35) block(G, ...at(x, y + .07 * q, z + rnd(-.05, .05)), [S * rnd(.03, .10), S * rnd(.02, .08) * q, S * rnd(.03, .09)], { yaw, bev: 2, k: 1 });
      if (i % 3 === 1 || i === n - 1) { const L = rnd(.30, .8) * (i === n - 1 ? 1 : q); fang(G, ...at(x, y - .06, z), S * L * .24, S * L * 1.15, { n: 3 }); if (rnd() > .5) block(G, ...at(x, y + .1, z), [S * .08, S * rnd(.08, .16), S * .08], { yaw, k: 1 }); } } }
  for (let i = 0; i < 16; i++) { const a = rnd(0, 6.28), d = S * rnd(1.5, 3.6); shard(G, cx + Math.cos(a) * d, cy + S * rnd(-1.5, .7), cz + Math.sin(a) * d * .7, S * Math.pow(rnd(.3, 1), 2) * .13); }
  for (let i = 0; i < 15; i++) torn(G, ...at(rnd(-1.3, 1.3), rnd(-.5, .1), rnd(-.4, .6)), S * rnd(.5, 1.7), S * .0065, 2, i % 3 === 0);       // torn ends under the core
  for (const [ax, az, len] of arms) { const l = Math.hypot(ax, az), p = d => at(ax / l * d, -.08, az / l * d + .12); for (let d = .5; d < len + .3; d += .55) { cables(G, p(d), p(d + .55), S * rnd(.08, .22), 2, S * .0055); if (rnd() > .5) torn(G, ...p(d), S * rnd(.3, .9), S * .005, 2); } cables(G, at(ax / l * .2, 1, az / l * .2), at(ax / l * len * .7, .06, az / l * len * .7), S * .12, 2, S * .005); }
  for (let i = 0; i < 8; i++) block(G, ...at(rnd(-1.1, 1.1), rnd(-.2, .7), .62 + rnd(-.1, .1)), [S * .012, S * .012, S * .012], { k: 7, bev: 0 });
  mastTop(G, ...at(-.3, .9, 0), S * .05, S * .8); mastTop(G, ...at(.5, .7, -.2), S * .04, S * .55);
  for (const [x, y, z, r, tl] of [[.35, -.25, .2, 1.0, .05], [-.55, -.42, .1, 1.25, -.03], [.1, -.75, 0, .8, .06], [0, -.12, -.2, 2.1, -.03]]) { const g = new T.TorusGeometry(S * r, S * .0095, 4, 120, r > 2 ? 5.1 : 6.284); g.rotateX(Math.PI / 2); g.rotateZ(tl); g.translate(x * S, y * S, z * S); gold.push([g, cx, cy, cz]); }
  for (let i = 0; i < 9; i++) { const a = rnd(0, 6.28), L = S * rnd(.8, 2.6), g = new T.CylinderGeometry(S * .0032, S * .0032, L, 3); g.translate(Math.cos(a) * S * rnd(.9, 1.5), -L * .4, Math.sin(a) * S * .7); gold.push([g, cx, cy, cz]); }
}

// causeway on tall arches from A to B [x,z,deck height]; gap = where it has fallen, arches = [t, radius, from, to angle]
function bridge(G, A, B, gap, gw, arches, n) {
  const L = Math.hypot(A[0] - B[0], A[1] - B[1]), f = Math.atan2(B[1] - A[1], B[0] - A[0]), at = t => [A[0] + (B[0] - A[0]) * t, A[2] + (B[2] - A[2]) * t, A[1] + (B[1] - A[1]) * t], sl = Math.atan2(B[2] - A[2], L);
  for (let i = 0; i < n; i++) { const t = (i + .5) / n, g = Math.abs(t - gap), near = g < gw * 3; if (g < gw || (near && i % 4 === 0)) continue; const [x, y, z] = at(t), o = near ? rnd(-1.1, 1.1) : rnd(-.12, .12), hl = L / n * .53;
    block(G, x, y + o, z, [hl, 1.25, 4.2], { yaw: f, rol: sl + (near ? rnd(-.09, .09) : 0), bev: near ? 5 : 1, chip: .22, k: 1 }); block(G, x, y - 1.8 + o, z, [hl * rnd(.8, 1), .7, 3.4], { yaw: f, bev: 2 });
    for (const s of [-1, 1]) if (rnd() > .42) block(G, x - Math.sin(f) * 3.7 * s, y + 1.7 + o, z + Math.cos(f) * 3.7 * s, [hl * rnd(.35, .95), rnd(.4, 1.1), .5], { yaw: f, bev: 2 });
    if (near && rnd() > .3) fang(G, x, y - 1.6 + o, z, rnd(1.1, 2), rnd(4, 11), { n: 2 }); }
  for (let i = 0; i < 5; i++) { const [x, y, z] = at(gap + rnd(-.09, .09)); shard(G, x + rnd(-5, 5), y - rnd(5, 20), z + rnd(-5, 5), rnd(.5, 1.9)); }
  for (const s of [-1, 1]) { let q = null; for (let t = .01; t < 1; t += .075) { const [x, y, z] = at(t), p = [x - Math.sin(f) * 4.4 * s, y - .8, z + Math.cos(f) * 4.4 * s]; if (q && Math.abs(t - .04 - gap) > gw * 2.2) cables(G, q, p, rnd(1.5, 4.5), 2, .16); else if (q) { torn(G, ...q, rnd(9, 17), .17, 3, true); torn(G, ...p, rnd(7, 15), .17, 3); } q = p; } }
  const legs = [];
  for (const [t, r, a0 = 0, a1 = Math.PI] of arches) { const [x, y, z] = at(t); run(G, arc(x, y - r - 2.4, z, r, a0, a1, f, 14), 1.5, 3.5, { face: f, k: 1 }); if (a0 < .3) legs.push(t + r / L); if (a1 > 2.9) legs.push(t - r / L); }
  legs.sort((a, b) => a - b); for (let i = 0; i < legs.length; i++) { let t = legs[i], w = 1.6; if (i + 1 < legs.length && (legs[i + 1] - t) * L < 9) { w += (legs[i + 1] - t) * L / 2; t = (t + legs[++i]) / 2; } const [x, y, z] = at(t), g = height(x, z);
    block(G, x, (g - 5 + y - 1) / 2, z, [w, (y + 4 - g) / 2, 3.3], { yaw: f, k: 1, bev: 1, chip: .08, rough: .015 }); block(G, x, g + 1.2, z, [w * 1.5, 2.6, 4.6], { yaw: f, bev: 3 }); solid(x, z, Math.max(w * 1.4, 4)); solid(x - Math.sin(f) * 2.4, z + Math.cos(f) * 2.4, 3.2); solid(x + Math.sin(f) * 2.4, z - Math.cos(f) * 2.4, 3.2); rubble(G, x, z, 13, 7, 2); }
}
// broken paving laid along a line of points, sunk and tilted, thinning out toward its edges
function paving(G, pts, wide, keep = .72) {
  for (let i = 0; i + 1 < pts.length; i++) { const [x0, z0] = pts[i], [x1, z1] = pts[i + 1], L = Math.hypot(x1 - x0, z1 - z0), yaw = Math.atan2(z1 - z0, x1 - x0), n = Math.round(L / 2.5), m = Math.round(wide / 2.5);
    for (let a = 0; a < n; a++) for (let b = 0; b < m; b++) { if (rnd() > keep * (1 - Math.abs(b - (m - 1) / 2) / m * .7)) continue; const s = (a + .5 + (b % 2) * .4) / n, q = (b - (m - 1) / 2) * 2.5, x = x0 + (x1 - x0) * s - Math.sin(yaw) * q, z = z0 + (z1 - z0) * s + Math.cos(yaw) * q;
      const c = Math.cos(yaw), w = Math.sin(yaw), e = 1, dl = (height(x + c * e, z + w * e) - height(x - c * e, z - w * e)) / 2, dw = (height(x - w * e, z + c * e) - height(x + w * e, z - c * e)) / 2;
      block(G, x, height(x, z) + rnd(-.16, .04), z, [1.2, .26, 1.2], { yaw: yaw + rnd(-.04, .04), rol: Math.atan(dl) + rnd(-.05, .05), pit: -Math.atan(dw) + rnd(-.05, .05), bev: rnd() > .5 ? 3 : 1, chip: .28, rough: .03 }); } }
}
// rows of round columns, most of them snapped, some lying in the sand as loose drums
function colonnade(G, cx, cz, yaw, n, gap, r) {
  const c = Math.cos(yaw), s = Math.sin(yaw), P = (a, b) => [cx + c * a - s * b, cz + s * a + c * b];
  paving(G, [P(-n / 2 * gap, 0), P(n / 2 * gap, 0)], gap * 1.7, .8);
  for (const side of [-1, 1]) { let whole = 0, prev = null; for (let i = 0; i < n; i++) { const [x, z] = P((i - (n - 1) / 2) * gap, side * gap), g = height(x, z), h = (side < 0 ? [5, 5, 3, 1, 4, 5, 5] : [2, 1, 4, 5, 5, 3, 1])[i % 7];
    block(G, x, g + .1, z, [r * 1.5, .5, r * 1.5], { yaw, bev: 2 }); solid(x, z, r * 1.25);
    for (let j = 0; j < h; j++) drum(G, x + rnd(-.05, .05), g + .6 + r * 1.1 + j * r * 2.2, z + rnd(-.05, .05), r * (1 - j * .03), r * 1.09, rnd(0, 1), 0, j === h - 1 && h < 5 ? .0 : 0);
    if (h === 5) { block(G, x, g + .6 + r * 11.4, z, [r * 1.5, r * .4, r * 1.5], { yaw, bev: 2 }); if (whole) { const [X, Z] = P((i - .5 - (n - 1) / 2) * gap, side * gap); cracked(G, X, height(X, Z) + .6 + r * 12.5, Z, [gap * .62, r * .75, r * 1.1], { yaw, k: 1, bev: 3 }); } } { const top = [x, g + .6 + h * r * 2.2, z]; if (prev && rnd() > .3) cables(G, prev, top, rnd(.8, 2.4), 3, .07); else torn(G, x + r * 1.1, top[1], z, rnd(1.5, 3.5), .07); prev = top; } whole = h === 5;
    if (h < 4) { const a = yaw + side * 1.57 + rnd(-.5, .5); for (let j = 0; j < 5 - h; j++) { const d = 3 + j * r * 2.5, X = x + Math.cos(a) * d, Z = z + Math.sin(a) * d; drum(G, X, height(X, Z) + r * .45, Z, r, r * 1.05, a + rnd(-.15, .15), 0, 1.571 + rnd(-.1, .1)); solid(X, Z, r * 1.2); } } } }
}
// a doorway up to its shoulders in sand; the wall runs back into the dune
function doorway(G, x, z, face) {
  const c = Math.cos(face), s = Math.sin(face), y = height(x, z), P = (a, b) => [x - s * a + c * b, z + c * a + s * b], yaw = face + Math.PI / 2;      // a = along the wall, b = out of it
  const B = (a, up, b, h, o) => { const [X, Z] = P(a, b); block(G, X, y + up, Z, h, { yaw, ...o }); };
  B(0, 1, -2.2, [2.7, 6, .3], { k: 5, bev: 0, rough: 0 });
  for (const q of [-1, 1]) { B(q * 3.7, 2, 0, [1.15, 7, 1.9], { k: 1, bev: 2, chip: .1, rough: .02 }); B(q * 5.6, 1, -.9, [1.1, 5.6, 1.6], { bev: 2 }); B(q * 9, -.4, -1.8, [3.1, 4.8 + q * .8, 1.5], { k: 1, bev: 4, chip: .3 }); B(q * 14, -1.6, -2.4, [2.8, 3.4, 1.4], { bev: 5, chip: .4, rol: q * -.08 });
    for (const [a, b, r] of [[3.9, 0, 2.2], [7, -1.4, 2.1], [10.5, -1.8, 2.2], [14.5, -2.2, 2.3]]) solid(...P(q * a, b), r); }
  solid(...P(0, -2.6), 2.6); { const [X, Z] = P(.2, .1); cracked(G, X, y + 8.1, Z, [6.1, 1.25, 2.3], { yaw, k: 1, bev: 3, chip: .16 }); } B(-.8, 10.1, -.3, [3.6, .9, 1.7], { k: 0, bev: 5 });
  for (const q of [-1, 1]) { const [X, Z] = P(q * 2.3, 2), [X2, Z2] = P(q * 10, .4); cables(G, [X, y + 7, Z], [X2, y + 3.6, Z2], 1.6, 3, .08); torn(G, X, y + 7, Z, 3.4, .07, 3, q > 0); B(q * 3.7, 5.4, 1.98, [.16, .16, .06], { k: 7, bev: 0 }); }
  for (let i = 0; i < 4; i++) B(rnd(-.3, .3), .25 - i * .30, 2.6 + i * 1.3, [3.3 - i * .1, .35, .8], { bev: 2, rough: .03 });        // steps going under the sand
  for (const [a, b, r] of [[-6.5, 4.5, 1.3], [6, 3.6, .9], [8.6, 5, 1.7], [-10, 3.4, .8], [-5.2, 6.8, .5], [4.8, 7, .4]]) rock(G, ...P(a, b), r);
}

/* ---- wiring ---- */
const SIDES = 5, V3 = (x, y, z) => new T.Vector3(x, y, z);
function tube(G, pts, r, k = 6) {               // bent pipe or cable through points
  const id = rnd(0, 50), up = V3(.31, .11, .94).normalize(), a = new T.Vector3(), b = new T.Vector3(), t = new T.Vector3(); let last = null, v = 0;
  pts.forEach((p, i) => { t.copy(pts[Math.min(pts.length - 1, i + 1)]).sub(pts[Math.max(0, i - 1)]).normalize(); a.crossVectors(t, Math.abs(t.dot(up)) > .95 ? V3(1, 0, 0) : up).normalize(); b.crossVectors(t, a);
    const R = Array.from({ length: SIDES }, (_, j) => { const g = j / SIDES * 6.283, c = Math.cos(g) * r, s = Math.sin(g) * r; return [p.x + a.x * c + b.x * s, p.y + a.y * c + b.y * s, p.z + a.z * c + b.z * s]; });
    if (last) { const d = p.distanceTo(pts[i - 1]); G.strip(last, R, k, id, v, d); v += d; } last = R; });
}
// bundle of cables sagging from A to B; it lies on the sand if it reaches it
function cables(G, A, B, sag, n = 3, r = .09) {
  A = V3(...A); B = V3(...B); const m = Math.max(8, Math.min(22, Math.round(A.distanceTo(B) / 3)));
  for (let i = 0; i < n; i++) { const s = sag * rnd(.7, 1.35), o = V3(rnd(-.4, .4), rnd(-.3, .3), rnd(-.4, .4));
    tube(G, Array.from({ length: m + 1 }, (_, j) => { const t = j / m, p = A.clone().lerp(B, t).addScaledVector(o, 1); p.y -= s * 4 * t * (1 - t); p.y = Math.max(p.y, height(p.x, p.z) + r * .6); return p; }), r * rnd(.6, 1.3)); }
}
// torn bundle hanging free: splits into frayed ends, sometimes with a live one
function torn(G, x, y, z, len, r = .1, n = 3, live = rnd() > .55) {
  for (let i = 0; i < n; i++) { const L = len * rnd(.45, 1), a = rnd(0, 6.283), w = rnd(.06, .22) * L, m = 8, P = Array.from({ length: m + 1 }, (_, j) => { const t = j / m; return V3(x + Math.cos(a) * w * t * t + Math.sin(t * 5 + a) * w * .15, y - L * (t - .10 * t ** 6), z + Math.sin(a) * w * t * t); }), e = P[m]; tube(G, P, r * rnd(.6, 1.2));
    for (let q = 0; q < 2; q++) tube(G, [e, V3(e.x + rnd(-6, 6) * r, e.y - rnd(2, 7) * r, e.z + rnd(-6, 6) * r)], r * .35, 6); if (!i && live) block(G, e.x, e.y - r, e.z, [r * 1.5, r * 1.5, r * 1.5], { k: 7, bev: 0 }); }
}
// pipes clipped to one face of a pillar, with a jog on the way up and brackets
function conduit(G, x, z, w, d, y0, y1, yaw, side, n = 3) {
  const c = Math.cos(yaw), s = Math.sin(yaw), at = (a, y, o) => { const q = 1 - .16 * (y - y0) / (y1 - y0); const [A, B] = side ? [d * 0 + (w * q + o) * side, a] : [a, d * q + o]; return V3(x + A * c - B * s, y, z + A * s + B * c); };
  const a0 = rnd(-.5, .3) * (side ? d : w), jog = rnd(-.35, .35) * w, yj = y0 + (y1 - y0) * rnd(.35, .6), r = Math.min(.24, w * .055), o = r * 1.3;
  for (let i = 0; i < n; i++) { const a = a0 + i * r * 2.7, end = y1 - rnd(0, .28) * (y1 - y0) * (i ? 1 : .2); tube(G, [at(a, y0, o), at(a, yj, o), at(a + jog, yj + Math.abs(jog), o), at(a + jog, end, o), at(a + jog + rnd(-1, 1) * w * .3, end - w * .1, o + w * .45), at(a + jog + rnd(-1, 1) * w * .4, end - w * .9, o + w * .55)], r * rnd(.75, 1.1)); }
  for (let y = y0 + 2.5; y < y1 * .97 + y0 * .03; y += 4.6) { const p = at(a0 + r * 2.7 + (y > yj + Math.abs(jog) ? jog : 0), y, o * .8); if (y > yj && y < yj + Math.abs(jog)) continue; block(G, p.x, p.y, p.z, side ? [r * 1.6, .16, r * n * 1.7] : [r * n * 1.7, .16, r * 1.6], { yaw, bev: 0, rough: 0 }); }
}
// lattice mast, snapped: the top hangs over
function mast(G, x, z, w, h) {
  const y = height(x, z) - 1, a = rnd(0, 6.28), br = h * .62, P = (i, t) => { const g = i / 4 * 6.283 + .4, k = w * (1 - t * .6), yy = Math.min(t * h, br + (t * h - br) * .35), o = Math.max(0, t * h - br) * .9; return V3(x + Math.cos(g) * k + Math.cos(a) * o, y + yy, z + Math.sin(g) * k + Math.sin(a) * o); }, n = 9;
  for (let i = 0; i < 4; i++) { tube(G, Array.from({ length: n + 1 }, (_, j) => P(i, j / n)), w * .07, 0); for (let j = 0; j < n; j++) if (rnd() > .12) tube(G, [P(i, j / n), P((i + 1) % 4, (j + 1) / n)], w * .04, 0); }
  const e = P(0, 1); torn(G, e.x, e.y, e.z, h * .22, .07); solid(x, z, w * 1.1); return [x + Math.cos(a) * 0, y + br, z];
}
// big listening dish, tipped over and half full of sand
function dish(G, x, y, z, R, yaw, pit) {
  const M = place(x, y, z, yaw, pit), id = rnd(0, 50), n = 18, q = V3(0, 0, 0), ring = (t, o) => Array.from({ length: n }, (_, i) => { const a = i / n * 6.283, r = R * t * (t > .9 && (i % 7 === 2 || i % 7 === 3) ? .84 : 1); q.set(Math.cos(a) * r, Math.sin(a) * r, -R * .32 * (1 - t * t) + o).applyMatrix4(M); return [q.x, q.y, q.z]; });
  const T_ = [.08, .4, .72, 1]; for (let i = 0; i < 3; i++) G.strip(ring(T_[i], 0), ring(T_[i + 1], 0), 0, id, 0, R * .32, R * 6 * T_[i]); for (let i = 0; i < 3; i++) G.strip(ring(T_[i + 1], -.35), ring(T_[i], -.35), 0, id + 9, 0, R * .32, R * 6 * T_[i]); G.strip(ring(1, 0), ring(1, -.35), 0, id + 5, 0, .35, R * 6);
  const f = V3(0, 0, R * .75).applyMatrix4(M); for (const a of [.6, 2.7, 4.8]) tube(G, [V3(Math.cos(a) * R * .8, Math.sin(a) * R * .8, -R * .1).applyMatrix4(M), f], R * .022, 0); block(G, f.x, f.y, f.z, [R * .07, R * .07, R * .12], { yaw, k: 0, bev: 2 }); torn(G, f.x, f.y, f.z, R * .5, .06);
}

/* ---------- three places to raid: built from the machines' smooth shells, with stone towers behind ---------- */
// Everything is laid out in the area's own metres: r = across, f = toward the way in, y = up from the sand in the middle.
const { sin: S, cos: C, PI } = Math, lerp = (a, b, t) => a + (b - a) * t;
const brk = (t, s, a) => jag(t * .42, s, a) + .25 * jag(t, s + 3, a);       // long broken edge
class Site {
  constructor(name) { this.A = AREAS[name]; this.K = new Kit(); this.K.thin = 3; this.y0 = height(this.A[0], this.A[1]); this.big = new T.Matrix4().makeRotationY(this.A[2]).setPosition(this.A[0], this.y0, this.A[1]); this.whole(); }
  xz(r, f) { return inArea(this.A, r, f); }
  g(r, f) { return height(...this.xz(r, f)) - this.y0; }                       // sand level here, in the area's own height
  whole() { this.K.base = this.big; return this.K; }                            // draw in area metres
  at(r, f, yaw = 0, y = 0, rx = 0, rz = 0) { this.K.base = this.big.clone().multiply(M4(r, this.g(r, f) + y, f, rx, yaw, rz)); return this.K; }   // draw one thing standing on the sand
  world(r, y, f) { const p = V3(r, y, f).applyMatrix4(this.big); return [p.x, p.y, p.z]; }
  solid(r, f, q) { solid(...this.xz(r, f), q); }
  wall(r0, f0, r1, f1, q = .9) { const n = Math.ceil(Math.hypot(r1 - r0, f1 - f0) / (q * 1.7)); for (let i = 0; i <= n; i++) this.solid(lerp(r0, r1, i / n), lerp(f0, f1, i / n), q); }
  // deck plates lying flush on the sand, some lost, some under it
  deck(r0, r1, f0, f1, keep = .8, s = 2.3) { const n = Math.round((r1 - r0) / s), m = Math.round((f1 - f0) / s); this.whole();
    for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { if (rnd() > keep) continue; const a = r0 + (i + .5) * s, b = f0 + (j + .5) * s, up = rnd(.02, .07), tr = rnd(-.02, .02), tf = rnd(-.02, .02); this.K.grid((u, v) => { const p = (u - .5) * (s - .06), q = (v - .5) * (s - .06); return V3(a + p, this.g(a + p, b + q) + up + p * tr + q * tf, b + q); }, 2, 2, FLOOR, { uv: [2.3, 2.3] }); } }
  // sand blown into a heap; q = half length across and along
  bank(r, f, qr, qf, h, yaw = 0) { const [x, z] = this.xz(r, f), a0 = this.A[2] + yaw, o = rnd(0, 9); this.K.grid((u, v) => { const a = u * 2 * PI, w = v * (1 + .13 * S(a * 3 + o)), p = C(a) * w * qr, q = -S(a) * w * qf, X = x + p * C(a0) + q * S(a0), Z = z - p * S(a0) + q * C(a0), b = (1 - v * v) ** 2; return V3(X, height(X, Z) - .08 + (h + .08) * b, Z); }, 16, 4, SAND, { raw: true }); }
  // cable lying about on the sand
  snake(r, f, a, len, q = .06) { const P = [], n = Math.ceil(len / .8); for (let i = 0; i <= n; i++) { const [x, z] = this.xz(r, f); P.push(onSand(x, z, q * .6 + .04 * S(i * 2.3))); r += S(a) * .8; f += C(a) * .8; a += rnd(-.55, .55); } this.K.tube(P, q, CABLE, { raw: true, seg: 5, n: n * 2.4 }); }
  // broken bits of shell and board on the floor
  scrap(r, f, q, n) { for (let i = 0; i < n; i++) { const a = rnd(0, 6.283), d = q * Math.sqrt(rnd()), s = rnd(.2, .75), K = this.at(r + C(a) * d, f + S(a) * d, rnd(0, 6.28), .04, rnd(-.35, .35), rnd(-.35, .35)); if (i % 3) K.plate((u, v) => V3((u - .5) * s * 2 * (1 - v * .3), .2 * s * C((u - .5) * 3), (v - .5) * s * 1.5 + brk(u, i, .15 * s)), 3, 2, .04); else K.box([0, .04, 0], s, .1, s * .7, i % 2 ? BOARD : DARK, [0, 0, 0], .03); } this.whole(); }
  lamp(r, f, yaw, lean, w = 1) { const K = this.at(r, f, yaw, 0, 0, lean); K.lathe([[.42, -.5], [.4, .1], [.2, .35], [.13, .6]], SHELL, 10); K.tube([[0, .3, 0], [0, 3, 0], [.15, 4.6, 0], [.9, 5.3, 0], [1.7, 5.25, 0]], t => .13 - .06 * t, SHELL, { seg: 6, n: 12 }); K.ball([1.75, 5.16, 0], [.34, .13, .2], DARK, 10, 6); K.ball([1.75, 5.07, 0], [.24, .1, .13], GLOW, 8, 6, { w }); K.torn([1.2, 5.2, 0], [.2, 0, .5], 1.6, .03); this.solid(r, f, .3); this.whole(); }
  mesh() { const m = new T.Mesh(this.K.geo(), bigSkin); m.layers.enable(1); return m; }
}

const RAY = [];                                                                  // light falling through holes: slabs of [near corner, near corner, length]
function shafts() {
  const p = [], a = []; for (const q of RAY) { const e = q.map(c => { const b = c.clone(); let t = 0; while (t < 60 && b.y > height(b.x, b.z)) { b.addScaledVector(U.uSun.value, -.5); t += .5; } return [b, t]; });
    for (let i = 0; i < 4; i++) { const j = (i + 1) % 4, w = q[i].distanceTo(q[j]); for (const [c, end, u] of [[i, 0, 0], [j, 0, w], [j, 1, w], [i, 0, 0], [j, 1, w], [i, 1, 0]]) { const P = end ? e[c][0] : q[c]; p.push(P.x, P.y, P.z); a.push(0, u, end ? e[c][1] : 0, end); } } }
  const g = new T.BufferGeometry(), n = p.length / 3; g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(new Float32Array(p.length), 3)); g.setAttribute('aP', new T.Float32BufferAttribute(a, 4)); g.setAttribute('aId', new T.Float32BufferAttribute(new Float32Array(n), 1));
  // alpha 0 in the second target leaves the ink pass's normals and depth alone
  return new T.Mesh(g, mat(`void main(){ float s=n2(vec2(vP.y*2.2+vP.z*.03,uTime*.05+vId))*.6+n2(vec2(vP.y*7.,vP.z*.12))*.4; float a=(.012+.15*smoothstep(.50,.60,s))*(1.-.5*vP.w)*smoothstep(1.5,6.,vZ)*(1.-smoothstep(60.,110.,vZ)); oCol=vec4(1.,.80,.58,a); oGeo=vec4(0.); }`, {}, { transparent: true, depthWrite: false }));
}

// 1. machine hall: a ribbed vault like a whale's back, sunny side of the roof fallen in, dead racks and a cracked reactor
function hall() {
  const Q = new Site('hall'), K = Q.K, HW = 10, pow = (x, e) => Math.sign(x) * Math.abs(x) ** e;
  const vault = (a, z, o = 0) => { const t = a * PI; return V3(pow(C(t), .72) * (HW + o), -1.6 + (13.4 + o) * pow(S(t), .74), z); };         // a: 0 sunny foot, .5 crown, 1 far foot
  const ribs = 9, bay = 4.25, zOf = i => 17 - i * bay;
  // roof plates, 1 = still there
  const roof = ['1111111', '1011111', '1001111', '1000011', '1101011', '1000111', '0010010', '1000011'];
  roof.forEach((row, i) => { for (let j = 0; j < 7; j++) { const z0 = zOf(i) - .12, z1 = zOf(i + 1) + .12, a0 = j / 7 + .004, a1 = (j + 1) / 7 - .004;
    if (row[j] === '1') { const lo = row[j - 1] === '0' ? .8 : 0, hi = row[j + 1] === '0' ? .8 : 0, bk = roof[i + 1]?.[j] === '0' ? .9 : 0, s = i * 1.3 + j; K.plate((u, v) => vault(lerp(a0, a1, v) + (v < .01 ? -brk(u, s, lo / 18) : v > .99 ? brk(u, s, hi / 18) : 0), lerp(z0, z1, u) - (u > .99 ? brk(v, s, bk) : 0), .12), 4, 4, .16, { uv: [2.6, 2.6] }); }
    else if (j < 4 && (i === 2 || i === 3 || i === 5)) RAY.push([vault(a0, z0), vault(a0, z1), vault(a1, z1), vault(a1, z0)].map(p => p.applyMatrix4(Q.big))); } });
  for (let i = 0; i < ribs; i++) { const z = zOf(i), cut = i === 3 ? [[0, .22], [.55, 1]] : i === 6 ? [[0, .40], [.50, 1]] : i === 8 ? [[0, .30], [.72, 1]] : [[0, 1]];
    for (const [a, b] of cut) { const n = Math.round(14 * (b - a)) + 2, P = o => Array.from({ length: n }, (_, k) => vault(lerp(a, b, k / (n - 1)), z, o)); K.tube(P(-.18), t => .30, i % 2 ? DARK : SHELL, { seg: 6, n: n * 2 }); K.tube(P(-.52), .05, GOLD, { seg: 4, n: n * 2 });
      for (const [e, d] of [[a, 1], [b, -1]]) if (e > .05 && e < .95) { const p = vault(e, z, -.2); for (let k = 0; k < 3; k++) K.torn([p.x + rnd(-.2, .2), p.y, p.z + rnd(-.2, .2)], [rnd(-.5, .5), .1, rnd(-.6, .6)], rnd(1.6, 4), .05); } }
    for (const s of [-1, 1]) { K.tube([[s * 7.6, 9.3, z], [s * 11.4, 6.6, z], [s * 13.3, 1.2, z], [s * 13.6, -1.8, z]], t => .20 + .34 * t, SHELL, { seg: 7, n: 9 }); K.box([s * 13.4, Q.g(s * 13.4, z) + .1, z], 1.7, 1.1, 1.5, DARK, [0, 0, 0], .15); K.ring([s * 13.2, 2.2, z], .56, .05, [PI / 2, 0, 0], GOLD, 14); Q.solid(s * 13.4, z, .95); } }
  for (const s of [-1, 1]) Q.wall(s * 10.1, 16, s * 10.1, -17, .95);
  // front: a fascia with a round-shouldered doorway, 8 m clear; the sunny half has cracked away at the top
  const door = a => { const t = a * PI; return V3(pow(C(t), .5) * 4.4, -1.6 + 8.6 * pow(S(t), .5), 17.5); }, face = (a0, a1, j0, j1) => K.plate((u, v) => { const a = lerp(a0, a1, u) + (u < .01 ? -brk(v, 1, j0) : u > .99 ? brk(v, 4, j1) : 0), p = door(a), q = vault(a, 17, .3); p.lerp(q, v); p.z += .9 * S(v * PI); return p; }, 12, 5, .28, { uv: [9, 5] });
  face(0, .30, 0, .10); face(.44, 1, .12, 0); K.tube(Array.from({ length: 12 }, (_, i) => { const p = door(.44 + .56 * i / 11); p.z += .15; return p; }), .16, GOLD, { seg: 6, n: 22 }); K.tube(Array.from({ length: 7 }, (_, i) => { const p = door(.27 * i / 6); p.z += .15; return p; }), .16, GOLD, { seg: 6, n: 10 });
  for (const s of [-1, 1]) { Q.wall(s * 5.6, 17.6, s * 9.4, 17.4, .95); for (let i = 0; i < 3; i++) K.box([s * 5.5, 2.0 + i * 1.1, 18.45], .16, .75, .1, GLOW, [0, 0, 0], .03, { w: i === 1 && s > 0 ? CYAN : AMBER }); }
  Q.at(5.2, 20.4, .35, -.25, -1.32, .1).plate((u, v) => V3((u - .5) * 3.4, .3 * C((u - .5) * 2.4), lerp(0, 5.2, v) + (v > .99 ? brk(u, 2, .8) : 0)), 6, 3, .2, { uv: [3, 5] });                                      // the door leaf, flat on its face outside
  Q.at(-3.75, 16.6, 0, 0, 0, .06).plate((u, v) => V3((u - .5) * 2.6, lerp(-.6, 6.1, v) + (v > .99 ? brk(u, 5, 1) : 0), .25 * C((u - .5) * 2.4)), 5, 4, .2, { uv: [2.6, 6] }); Q.solid(-4.1, 16.6, 1.0); Q.whole();       // the other, jammed half shut
  { const p = vault(.31, 17); for (let i = 0; i < 6; i++) K.torn([4.4 + i * .5, 7.6 - i * .3, 17.7], [rnd(-.3, .3), .2, .5], rnd(1.4, 4.2), .05); }
  K.cable([-6.4, 8.8, 18], [3.6, 7.5, 18], 1.5, .07); K.cable([-6.4, 8.8, 18], [3.6, 7.5, 18], 2.3, .05);
  // floor, blown sand
  Q.deck(-3.5, 3.5, -4, 18.5, .84); Q.deck(-9, -5.6, -14, 14, .5); Q.deck(5.6, 9, -14, 14, .4); Q.deck(-9, 9, -16.5, -4, .55);
  Q.bank(-1.6, 18.2, 3.6, 4.6, .42, .2); Q.bank(8.2, 3.5, 2.2, 6, 1.7); Q.bank(8.5, -12, 2, 4, 1.2); Q.bank(-8.8, 13, 1.5, 4, .9); Q.bank(-8.8, -6, 1.4, 5, .7); Q.bank(12, 6, 2.4, 9, 1.5); Q.bank(-12.2, 0, 2.6, 12, 1.1); Q.bank(-1, -17, 5, 3, .4);
  // racks: two rows down the nave, some down like dominoes
  const rack = (r, f, yaw, v, rx = 0, rz = 0, y = 0) => { rackFrame(Q.at(r, f, yaw, y, rx, rz), v); Q.whole(); };
  for (const [f, v] of [[12, 1], [9.9, 2], [7.8, 3], [5.7, 5], [3.6, 7], [1.5, 4]]) { rack(-4.6, f, PI / 2 + rnd(-.04, .04), v); Q.solid(-4.6, f, 1.0); }
  for (const [f, v, rz, y] of [[12, 6, 0, 0], [6.4, 1, .1, 0], [4.1, 2, .62, .1], [1.7, 3, .80, .05], [-1.0, 5, .95, 0]]) { rack(4.7, f, -PI / 2, v, 0, -rz, y); Q.solid(4.7, f, 1.05); }
  for (const [r, f, yaw, v] of [[-8.7, 9.2, PI / 2, 2], [-8.7, 6.9, PI / 2, 5], [-8.7, 0.4, PI / 2, 7], [-8.8, -12, PI / 2, 3]]) { rack(r, f, yaw, v); Q.solid(r, f, 1.0); }
  // looms: from the crown down to the racks, along the walls, and torn
  for (const [f, v] of [[12, 1], [7.8, 1], [3.6, 0]]) { const p = vault(.62, f + rnd(-.4, .4), -.4); K.loom([p.x, p.y, p.z], [-4.6, 3.4, f], rnd(-.4, .6), 5, .22, .045); } K.loom([4.5, 10.2, 12.75], [4.7, 3.5, 12], .5, 5, .2, .045);
  for (const [a, sag] of [[.60, 1.3], [.70, 1.0], [.80, .8]]) for (let i = 0; i < 7; i++) { if (rnd() < .22) { const p = vault(a, zOf(i), -.5); K.torn([p.x, p.y, p.z], [.2, 0, -.7], rnd(2, 4), .06); continue; } const p = vault(a, zOf(i), -.5), q = vault(a, zOf(i + 1), -.5); K.loom([p.x, p.y, p.z], [q.x, q.y, q.z], sag * rnd(.5, 1.2), 3, .16, .055); }
  for (const [a, f, L] of [[.45, 8.5, 5], [.52, 4.4, 6.5], [.42, 12.7, 4.5], [.56, 0, 5]]) { const p = vault(a, f, -.4); for (let i = 0; i < 4; i++) K.torn([p.x + rnd(-.3, .3), p.y, p.z + rnd(-.3, .3)], [rnd(-.4, .4), 0, rnd(-.4, .4)], L * rnd(.5, 1), .055); }
  for (const s of [-1]) for (const [y, r] of [[1.6, .16], [2.1, .11], [5.2, .2]]) K.tube([[s * 9.6, y, 16], [s * 9.6, y, 8], [s * 9.5, y + .5, 6.5], [s * 9.5, y + .5, -3], [s * 9.4, y, -5], [s * 9.4, y, -15]], r, SHELL, { seg: 6, n: 14 });
  // roof panels hanging by a wire
  for (const [r, f, y, yaw, rx, rz, L] of [[1.6, 6.4, 5.6, .5, .25, .35, 5.8], [5.4, -4.6, 4.4, -.8, -.2, -.5, 6], [-2.6, 1.0, 6.6, 1.2, .3, .2, 4.8]]) { Q.K.base = Q.big.clone().multiply(M4(r, y, f, rx, yaw, rz)); K.plate((u, v) => V3((u - .5) * 2.2, (v - .5) * 2.6 + brk(u, 3, .5), .25 * C((u - .5) * 2.5)), 5, 4, .1, { uv: [2, 2.6] }); K.torn([.6, -1.1, .2], [.2, 0, .3], 1, .03); Q.whole(); K.cable([r, y + 1.1, f], [r * .95, y + L, f + .3], -.0, .035, { wild: .2 }); K.cable([r + .3, y + 1.0, f], [r * .9, y + L, f - .3], -.0, .025, { wild: .3 }); }
  // the reactor: a cracked well, rods standing in it and its core still hung from the crown
  const RF = -10, B = (o = 0, y = 0, rx = 0, rz = 0) => Q.at(0, RF, o, y, rx, rz), bowl = [[4.75, -1], [4.6, .75], [4.2, 1.15], [3.75, 1.12], [3.45, .75], [3.2, .22], [1.2, .10], [0, .10]].map(q => new T.Vector2(...q));
  for (const [a, w, y, rx, rz] of [[.2, 2.5, 0, 0, 0], [2.85, 1.75, -.12, .05, .03], [4.75, 1.45, .06, -.03, .06]]) B(0, y, rx, rz).add(new T.LatheGeometry(bowl, 14, a, w), SHELL, { uv: [w * 4, 6] });
  B().cyl([0, .16, 0], 3.3, 3.3, .1, DARK, [0, 0, 0], 28); for (const R of [3.05, 2.2, 1.35]) K.ring([0, .25, 0], R, .05, [PI / 2, 0, 0], GOLD, 40, R === 2.2 ? 4.4 : 6.28);
  for (let i = 0; i < 6; i++) { let a = i * 1.05 + .3, P = []; for (let k = 0; k < 5; k++) { P.push([C(a) * (.5 + k * .68), .24, S(a) * (.5 + k * .68)]); a += rnd(-.22, .22); } K.tube(P, t => .085 * (1.1 - t), GLOW, { seg: 4, n: 8, w: CYAN }); }                                          // cracks in the floor of it, still leaking light
  for (let i = 0; i < 7; i++) { const a = i / 7 * 6.283, h = [2.6, 1.2, 3.3, .8, 2.9, 1.9, 1.1][i], t = [0, .1, 0, .3, 0, -.2, 0][i]; K.tube([[C(a) * 1.75, .1, S(a) * 1.75], [C(a) * 1.75 + t * h, h, S(a) * 1.75]], .15, i % 2 ? DARK : SHELL, { seg: 7, n: 2 }); K.ring([C(a) * 1.75 + t * h, h, S(a) * 1.75], .17, .04, [PI / 2, 0, 0], GOLD, 10); }
  K.base = Q.big.clone().multiply(M4(.3, 6.1, RF + .2, .14, 0, -.2)); K.cyl([0, 0, 0], .5, .5, 2.6, GLOW, [0, 0, 0], 16, { w: CYAN }); for (const y of [-1.4, -.5, .5, 1.4]) K.ring([0, y, 0], y * y > 1 ? .72 : .6, .09, [PI / 2, 0, 0], y * y > 1 ? DARK : GOLD, 22); for (let i = 0; i < 5; i++) { const a = i * 1.257; K.tube([[C(a) * .68, -1.5, S(a) * .68], [C(a) * .72, 1.5, S(a) * .72]], .05, DARK, { seg: 5, n: 2 }); } K.lathe([[.0, -2.9], [.25, -2.5], [.62, -1.6], [.72, -1.4]], SHELL, 14); K.lathe([[.75, 1.4], [.9, 1.8], [.6, 2.3], [.3, 2.5], [.25, 3.4]], SHELL, 14); for (let i = 0; i < 5; i++) K.torn([C(i) * .5, 1.7, S(i) * .5], [C(i), 0, S(i)], rnd(1, 2.4), .04);
  Q.whole(); K.ring([0, 10.7, RF], 2.6, .22, [PI / 2, 0, 0], SHELL, 34, 6.283, 6); K.ring([0, 10.45, RF], 2.6, .06, [PI / 2, 0, 0], GOLD, 34); for (const a of [.4, 1.9, 3.3, 5.1]) K.loom([C(a) * 2.5, 10.6, RF + S(a) * 2.5], [.6 + C(a) * .4, 8.6, RF + S(a) * .4], .5, 3, .12, .05); K.loom([-3.4, 1.0, RF + 2.6], [-8.7, 3.2, -12], .9, 4, .15, .06); K.loom([-3.2, 1.0, RF + 3], [-4.6, 3.3, 1.5], 1.2, 4, .15, .05);
  Q.solid(0, RF, 4.6); for (const [r, f, a, L] of [[3.2, -4.4, -.4, 7], [-2.2, 10, .3, 8], [1.8, 13, 3.4, 9], [-3, -4, 1, 6], [2, 16, .4, 9], [-6.6, -9, .2, 8]]) Q.snake(r, f, a, L, rnd(.04, .08));
  Q.scrap(2, 3, 5, 12); Q.scrap(6.5, -2, 3, 7); Q.scrap(1.5, 20, 5, 7);
  // cooling stack beside it, its crown ring slipped down one side: the thing you steer by
  { const L = Q.at(-17.5, -5, .3, 0, .02, -.06), R = y => 2.0 + 1.5 * ((y - 15) / 16) ** 2, seg = (a0, a1, y0, y1, o) => L.plate((u, v) => { const a = lerp(a0, a1, u), y = lerp(y0, y1, v) + (v > .99 ? brk(u, 3, o) : 0); return V3(C(a) * R(y), y, -S(a) * R(y)); }, 18, 5, .22, { uv: [10, y1 - y0] });
    seg(0, 6.283, -2, 8, 0); seg(0, 6.283, 8.25, 16, 0); seg(-.6, 3.4, 16.25, 25.5, 3.4); seg(3.6, 5.5, 16.25, 18.5, 1.6); for (const y of [2.2, 8.12, 16.1]) L.ring([0, y, 0], R(y) + .12, .16, [PI / 2, 0, 0], y > 3 ? DARK : GOLD, 34); L.ring([.7, 19.4, 0], 4.3, .20, [PI / 2 + .1, .42, 0], GOLD, 54, 5.6); L.ring([.7, 19.4, 0], 3.8, .08, [PI / 2 + .1, .42, 0], DARK, 44, 5.0); for (let i = 0; i < 6; i++) L.tube([[C(i) * 2.6, 15.6, S(i) * 2.6], [C(i) * 2.3, 20 + i % 3, S(i) * 2.3]], .09, DARK, { seg: 4, n: 2 }); for (let i = 0; i < 5; i++) L.torn([C(i * 1.3) * 2.4, 16.5, S(i * 1.3) * 2.4], [C(i * 1.3), .2, S(i * 1.3)], rnd(3, 7), .08); for (let i = 0; i < 3; i++) L.box([C(.2 + i * 2) * (R(12) + .1), 12, -S(.2 + i * 2) * (R(12) + .1)], .3, .5, .3, GLOW, [0, .2 + i * 2, 0], .05, { w: AMBER });
    Q.whole(); Q.solid(-17.5, -5, 3.9); for (const [y, f] of [[5.4, -4], [6.6, -6]]) K.tube([[-15.4, y, f], [-13, y + .7, f], [-10.4, y + .2, f], [-9, y - .3, f]], .42, SHELL, { seg: 9, n: 8 }); Q.bank(-19.5, -4, 4, 6, 1.4); }
  return Q.mesh();
}

// 2. broken street: towers either side, conduits overhead, a fallen gantry, dead screens and cars
function street(G) {
  const Q = new Site('street'), K = Q.K;
  const stone = (r, f, w, h, o) => { const [x, z] = Q.xz(r, f); pillar(G, x, z, w, w * .86, h, { yaw: -Q.A[2], ...o }); return [r, Q.g(r, f) + h, f]; };
  stone(-10.2, 6.5, 2.7, 27, { slant: .5, n: 3 }); stone(-10.6, -18.5, 3.1, 35, { slant: -.4, n: 4 }); stone(9.8, 20.5, 2.1, 13, { slant: .6, n: 1 }); stone(10, -5, 2.4, 19, { slant: -.6, n: 2 }); stone(-15.5, -4, 2.2, 22, { slant: .3, n: 2 }); stone(16.5, 9, 2.4, 24, { slant: -.5, n: 2 });
  // shell towers: bands of smooth wall with a dark window slot between, each storey a little more broken
  const tower = (r, f, R, floors, turn, keep) => { const L = Q.at(r, f, turn, 0, rnd(-.03, .03), rnd(-.03, .03)), H = 4.1, rad = y => R * (1 - .010 * y) + (y < 1 ? .5 * (1 - Math.max(0, y)) : 0);
    for (let i = 0; i < floors; i++) { const y0 = i ? i * H + .05 : -2, y1 = (i + 1) * H - 1.15, n = i < floors - keep ? 1 : 0; const arcs = n ? [[0, 6.283]] : i === floors - 1 ? [[.4, 2.3]] : [[0, 2.9], [3.9, 5.6]];
      for (const [a0, a1] of arcs) { L.plate((u, v) => { const a = lerp(a0, a1, u), y = lerp(y0, y1, v) + (v > .99 && !n ? brk(u, i, 1.5) : 0), q = rad(y); return V3(C(a) * q, y, -S(a) * q); }, Math.ceil((a1 - a0) * 2.8), 2, .18, { uv: [(a1 - a0) * R * .55, (y1 - y0) * .6] });
        if (n || i < floors - 1) { L.plate((u, v) => { const a = lerp(a0, a1, u), q = rad(y1) - .34; return V3(C(a) * q, lerp(y1 - .1, y1 + 1.3, v), -S(a) * q); }, Math.ceil((a1 - a0) * 2.5), 1, .08, { k: PANE, uv: [(a1 - a0) * R, 1] }); for (let j = 0; j < 9; j++) { const a = j / 9 * 6.283 + .1; if (a < a0 || a > a1) continue; L.box([C(a) * (rad(y1) - .12), y1 + .6, -S(a) * (rad(y1) - .12)], .28, 1.35, .16, SHELL, [0, a, 0], .04); } } }
      L.cyl([0, y1 + .1, 0], rad(y1) - .3, rad(y1) - .3, .24, DARK, [0, 0, 0], 20); L.ring([0, y0 + .35, 0], rad(y0) + .02, .055, [PI / 2, 0, 0], GOLD, 34, n ? 6.283 : arcs[0][1]); if (i === 1 || i === 3) L.box([rad(y0 + 1) + .05, y0 + 1.2, 0], .1, 1.1, .16, GLOW, [0, 0, 0], .04, { w: i > 1 ? CYAN : AMBER });
      if (!n) for (let j = 0; j < 5; j++) { const a = rnd(0, 6.28), q = rad(y0) * .8; L.tube([[C(a) * q, y0 - .5, -S(a) * q], [C(a) * q + rnd(-.3, .3), y0 + rnd(2, 5), -S(a) * q + rnd(-.3, .3)]], .09, DARK, { seg: 4, n: 2 }); L.torn([C(a) * rad(y0), y0 - .1, -S(a) * rad(y0)], [C(a), .1, -S(a)], rnd(2, 5), .06); } }
    Q.whole(); Q.solid(r, f, R + .25); return [r, Q.g(r, f), f]; };
  tower(-9.8, 17, 3.9, 5, 2.2, 2); tower(10.4, 10.5, 4.3, 7, 3.4, 2); tower(-10.2, -6.5, 3.7, 4, .4, 2); tower(10.6, -15.5, 4.0, 5, 2.8, 2);
  Q.wall(-11, 23, -15, 24, 1); Q.wall(-10.6, 12, -11.5, 11, 1); Q.wall(11.5, 1.5, 11.5, 3.5, 1.1);
  for (const [r, f, h] of [[-9.4, 11.8, 3.4], [10.6, 3, 4.6], [-9.6, .4, 4.4], [9.6, 16, 2.6], [-10, -12.6, 5], [10.2, -9.9, 3]]) { const s = Math.sign(r); K.base = Q.big.clone().multiply(M4(r, Q.g(r, f), f, 0, s < 0 ? PI / 2 : -PI / 2, 0)); K.plate((u, v) => V3((u - .5) * 5.4, lerp(-1, h - u * f * .06, v) + (v > .99 ? brk(u, f, 1.0) : 0), .5 * C((u - .5) * 2.2)), 8, 3, .2, { uv: [5.4, h] }); K.box([-1, 1.2, .55], 1.3, 2.0, .16, VENT, [0, 0, 0], .05); K.box([1.2, 1.7, .5], .5, .3, .1, GLOW, [0, 0, 0], .04, { w: f > 0 ? AMBER : CYAN }); Q.whole(); Q.wall(r, f - 2, r, f + 2, 1); }     // low broken walls joining them up
  // conduits across the street, one bundle snapped
  const over = (a, b, r, n = 3) => { for (let i = 0; i < n; i++) { const o = i * r * 2.6; K.tube([[a[0], a[1], a[2] + o], [a[0] * .55, a[1] - .5, a[2] + o], [b[0] * .55, b[1] - .5, b[2] + o], [b[0], b[1], b[2] + o]], r, i % 2 ? DARK : SHELL, { seg: 7, n: 10 }); } for (const t of [.3, .5, .7]) K.box([lerp(a[0], b[0], t), lerp(a[1], b[1], t) - .45, lerp(a[2], b[2], t) + r * 2.6], .24, r * 3, r * 9, GOLD, [0, 0, 0], .05); K.loom([a[0], a[1] - .3, a[2]], [b[0], b[1] - .3, b[2]], rnd(1.2, 2.6), 4, .2, .06); };
  over([-7, 8.6, 16], [7, 9.8, 11.4], .24); over([-8, 13.4, 6], [7, 15.6, 9], .30); over([-7.5, 9.4, -5.5], [8.6, 11.2, -5.4], .22); over([-8.6, 17, -17], [7.6, 13.4, -14.6], .28);
  for (const s of [-1, 1]) { K.tube([[s * 8, 6.4, 2.4], [s * 4.6, 6.2, 2.1], [s * 2.2, 5.7, 1.8]], .26, SHELL, { seg: 7, n: 7 }); for (let i = 0; i < 5; i++) K.torn([s * 2.3, 5.7 + rnd(-.1, .1), 1.8 + rnd(-.1, .1)], [-s * .8, .1, rnd(-.3, .3)], rnd(1.4, 3.6), .05); }
  // footbridge between the first two towers: a third of it is missing
  const span = (r0, r1, y, f, j) => { K.plate((u, v) => { const r = lerp(r0, r1, u) + (u > .99 ? brk(v, 2, j) : 0), a = lerp(PI * 1.08, PI * 1.92, v); return V3(r, y + S(a) * 1.0 + .7 + (u * u) * -.35, f + C(a) * 1.5 + r * -.2); }, 7, 6, .16, { uv: [6, 3.4] }); for (const s of [-1, 1]) K.tube([0, .5, .92].map(u => { const r = lerp(r0, r1, u); return [r, y + 1.35 - u * u * .35, f + s * 1.45 + r * -.2]; }), .07, GOLD, { seg: 4, n: 6 }); for (let i = 0; i < 6; i++) K.torn([r1, y + .1, f + rnd(-1, 1) + r1 * -.2], [Math.sign(r1 - r0) * .8, .1, 0], rnd(1.2, 4), .055); };
  span(-7, .6, 12.4, 13.6, 1.4); span(7.4, 4.4, 12.4, 13.6, 1);
  // gantry crane, one leg gone: its beam lies from the right-hand tower down into the sand on the left
  { const a = V3(7.2, 8.2, -9), b = V3(-6.6, -.7, -11.6), n = 9, d = b.clone().sub(a), s = V3(0, .0, .62), u = V3(.35, .62, 0), c = (i, k) => a.clone().addScaledVector(d, i / n).addScaledVector(s, k & 1 ? 1 : -1).addScaledVector(u, k & 2 ? 1 : -1);
    for (let k = 0; k < 4; k++) K.tube([c(0, k), c(n / 2, k), c(n, k)], .12, k < 2 ? SHELL : DARK, { seg: 5, n: 4 }); for (let i = 0; i < n; i++) for (const [p, q] of [[0, 1], [1, 3], [3, 2], [2, 0]]) K.tube([c(i, p), c(i + 1, q)], .06, i % 3 ? DARK : GOLD, { seg: 4, n: 1 }); for (const t of [.25, .5]) { const p = a.clone().addScaledVector(d, t); K.loom([p.x, p.y - .5, p.z], [p.x + .5, p.y - 2.4, p.z + .4], .2, 4, .15, .045); } { const p = a.clone().addScaledVector(d, .34); K.box([p.x, p.y - 1.0, p.z], 1.2, .7, 1.3, SHELL, [0, 0, .5], .12); K.ring([p.x + .2, p.y - 2.5, p.z], .32, .08, [0, .4, 0], GOLD, 16, 4.6); K.cable([p.x, p.y - 1.2, p.z], [p.x + .2, p.y - 2.2, p.z], 0, .04); }
    Q.solid(-6.2, -11.4, 1.3); Q.solid(-4.4, -11.1, 1.0); Q.solid(-3.0, -10.9, .7); Q.bank(-6.2, -11.2, 3, 2.4, .9); }
  // a street tram, sunk to its windows
  { const L = Q.at(3.6, 7.2, .22, -.95, -.05, .10), tr = (a0, a1, v0, v1) => (u, v) => { const q = lerp(v0, v1, v), a = lerp(a0, a1, u), w = Math.pow(S(PI * lerp(.045, .955, q)), .28); return V3(pw(C(a), .55) * 1.35 * w, 1.55 + pw(S(a), .6) * 1.55 * w, lerp(-4.2, 4.2, q)); }, pw = (x, e) => Math.sign(x) * Math.abs(x) ** e;
    L.plate(tr(PI * 1.0, PI * 2.0, 0, 1), 10, 10, .07, { uv: [4, 8] }); L.plate(tr(.62, PI - .62, 0, .62), 8, 8, .07, { uv: [3, 5] }); L.plate(tr(.75, PI - .62, .80, 1), 8, 4, .07, { uv: [3, 1.7] }); L.plate(tr(0, .25, .0, 1), 2, 10, .07, { uv: [.6, 8] }); L.plate(tr(PI - .25, PI, 0, 1), 2, 10, .07, { uv: [.6, 8] }); for (const s of [0, 1]) for (let i = 0; i < 7; i++) if ((i + s * 2) % 5) L.plate(tr(s ? PI - .60 : .27, s ? PI - .27 : .60, i / 7 + .012, (i + 1) / 7 - .012), 2, 2, .04, { k: PANE, uv: [.6, 1] });
    for (let i = 1; i < 7; i++) L.tube([.02, .25, .5, .75, .98].map(u => tr(0, PI, 0, 1)(u, i / 7)), .05, GOLD, { seg: 4, n: 9 }); L.box([0, 2.5, 4.05], .8, .10, .12, GLOW, [-.2, 0, 0], .03, { w: AMBER }); L.loom([.2, 2.9, .9], [.9, 1.2, 1.8], .2, 4, .15, .04); Q.whole(); for (let i = -1; i < 2; i++) Q.solid(3.6 + i * 2.6 * S(.22), 7.2 + i * 2.6, 1.5); Q.bank(5.2, 8.6, 1.9, 5, .9); Q.bank(3, 11.8, 2, 1.6, .45); }
  // dead screens up on the walls and one still ticking
  const sign = (r, y, f, yaw, w, h, rx, rz, live) => { K.base = Q.big.clone().multiply(M4(r, y, f, rx, yaw, rz)); const c = (x0, x1, y0, y1, z) => (u, v) => { const x = lerp(x0, x1, u); return V3(x, lerp(y0, y1, v), z - x * x * .10); }; K.plate(c(-w, w, -h, h, 0), 6, 2, .16, { uv: [w * 2, h * 2] }); K.plate(c(-w * .92, w * .92, -h * .93, h * .93, .10), 6, 2, .04, { k: PANE, uv: [w * 1.2, h * 1.2] }); K.box([0, h + .08, -.05], w * 1.7, .12, .3, GOLD, [0, 0, 0], .04); if (live) for (let i = 0; i < 5; i++) K.box([-w * .3 + (i % 2) * .3, h * (.6 - i * .3), .13], w * (.9 - (i * 3 % 4) * .15), .07, .04, GLOW, [0, 0, 0], .015, { w: CYAN }); K.torn([-w * .8, -h, .1], [0, 0, .5], 1.6, .04); K.torn([w * .5, -h, .1], [.2, 0, .4], 2.4, .05); K.tube([[0, h * .5, -.1], [0, h * .8, -1.2], [0, h, -2.2]], .1, DARK, { seg: 5, n: 4 }); Q.whole(); };
  sign(-5.6, 5.4, 19.4, 1.1, 1.1, 2.0, .02, .05, true); sign(5.5, 6.2, 13.6, -1.0, 1.3, 2.3, .1, -.22, false); sign(-6.0, 6.2, -2.8, 1.0, 1.0, 1.9, .0, .34, false); sign(6.4, 6.6, -18.4, -1.0, 1.2, 2.2, 0, .06, true); K.cable([-5.7, 8.2, -2.6], [-7.4, 9.4, -3.6], .2, .05);
  Q.lamp(-5.4, 21.5, .1, .10); Q.lamp(5.6, 3.2, PI, .16, CYAN); Q.lamp(-5.3, 3.4, 0, -.12); Q.lamp(-5.2, -16.4, .2, .06, CYAN); Q.lamp(5.9, 20.4, 3.0, -.22);
  Q.deck(-5.75, 5.75, -21, 23, .66); Q.bank(-6.4, 7, 2, 5, .9); Q.bank(6.4, -3.5, 1.9, 5, .8); Q.bank(-6.6, -17, 2, 4, 1); Q.bank(6.4, 18, 2, 4, .8); Q.bank(-1, 23, 4.4, 2.4, .35); Q.bank(1, -7, 3.6, 2, .30);
  for (const [r, f, a, L] of [[-3, 20, 3.4, 12], [2, 2, 2.9, 12], [-4.6, 4, 3, 9], [4.8, -8, 3.4, 9], [-1, -13, 3.1, 7]]) Q.snake(r, f, a, L, rnd(.05, .1)); Q.scrap(0, 14, 5, 9); Q.scrap(0, -4, 5, 9); Q.scrap(-2, -16, 4, 6);
  return Q.mesh();
}

// 3. relay yard: a ring of leaning tusk pylons round a piece of the floating city that came down on them
function yard(G) {
  const Q = new Site('yard'), K = Q.K, tops = [];
  // tusk: rooted off the ring, bowed inward, coil stack and split tip
  const tusk = (a, R, H, bow, side, cut) => { const r = S(a) * R, f = C(a) * R, y = Q.g(r, f), p = t => V3(r - S(a) * bow * t * t * R * .55 + C(a) * side * t * t * 5, y - 2 + (H + 2) * t * (1 - .10 * t * bow), f - C(a) * bow * t * t * R * .55 - S(a) * side * t * t * 5), P = Array.from({ length: 9 }, (_, i) => p(i / 8 * cut)), w = t => (1.05 - .88 * t * cut) * (H / 20) ** .5;
    K.tube(P, w, SHELL, { seg: 10, n: 18 }); K.tube(P.map((q, i) => { const t = w(i / 8) + .05; return [q.x - S(a) * t, q.y, q.z - C(a) * t]; }), .07, GOLD, { seg: 4, n: 14 }); for (const k of [.18, .34]) if (k < cut) { const q = p(k); K.ring([q.x, q.y, q.z], w(k / cut) + .10, .13, [PI / 2, 0, 0], DARK, 22); }
    Q.at(r, f, a).lathe([[2.1, -.8], [2.0, .15], [1.5, .6], [1.25, 1.5]], SHELL, 20); K.ring([0, .55, 0], 1.62, .07, [PI / 2, 0, 0], GOLD, 28); for (const s of [-1, 1]) K.box([s * .5, 1.0, -1.35], .22, .5, .12, GLOW, [-.3, 0, 0], .04, { w: s > 0 ? AMBER : CYAN }); Q.whole(); Q.solid(r, f, 1.75); Q.bank(r + S(a) * 1.6, f + C(a) * 1.6, 2.8, 3.6, .9, a);
    const e = p(cut), d = p(cut).sub(p(cut - .06)).normalize(), qn = new T.Quaternion().setFromUnitVectors(V3(0, 1, 0), d);
    if (cut === 1) { const m = Q.big.clone().multiply(new T.Matrix4().makeRotationFromQuaternion(qn).setPosition(p(.80))); K.base = m; for (let i = 0; i < 5; i++) K.ring([0, i * .62 - 1.2, 0], 1.15 - i * .10, .17, [PI / 2 + (i === 3 ? .2 : 0), 0, 0], i % 2 ? DARK : GOLD, 26); for (const g of [0, 2.1, 4.2]) K.tube([[C(g) * 1.1, -1.4, S(g) * 1.1], [C(g) * .72, 1.5, S(g) * .72]], .06, DARK, { seg: 4, n: 2 });
      K.base = Q.big.clone().multiply(new T.Matrix4().makeRotationFromQuaternion(qn).setPosition(e)); for (const s of [-1, 1]) K.tube([[0, -.4, 0], [s * .8, .3, 0], [s * 1.0, 1.4, 0], [s * .75, 2.6, 0]], t => .20 - .14 * t, SHELL, { seg: 6, n: 8 }); K.ball([0, 1.1, 0], .3, GLOW, 12, 8, { w: AMBER }); K.ring([0, 1.1, 0], .46, .05, [0, 0, 0], GOLD, 20); Q.whole(); }
    else for (let i = 0; i < 6; i++) K.torn([e.x + rnd(-.2, .2), e.y, e.z + rnd(-.2, .2)], [rnd(-.6, .6), .3, rnd(-.6, .6)], rnd(2, 5), .07);
    tops.push(cut === 1 ? p(.88) : e); return p; };
  tusk(.42, 18, 17, .5, .2, 1); tusk(1.30, 18.5, 23, .75, -.5, 1); tusk(2.45, 19, 26, .55, .3, 1); tusk(-2.55, 19, 20, .8, .5, .55); tusk(-1.62, 18.5, 25, .60, -.7, 1); tusk(-.62, 18, 15, .6, .4, 1);
  // the top of the snapped one, lying where it fell
  { const L = Q.at(-9.2, -5.4, -.9, 0, 0, 0); L.tube([[0, .45, -4.4], [.3, .75, -1.6], [.2, .7, 1.4], [-.8, .35, 4.2]], t => .62 - .45 * t, SHELL, { seg: 10, n: 14 }); for (let i = 0; i < 4; i++) L.ring([.15 - i * .12, .72 - i * .04, 1.0 + i * .6], .92 - i * .1, .15, [0, -.2, 0], i % 2 ? DARK : GOLD, 24); for (let i = 0; i < 6; i++) L.torn([rnd(-.3, .3), .5, -4.4], [rnd(-.4, .4), .5, -.8], rnd(1, 2.6), .06); Q.whole(); for (let i = -2; i < 3; i++) Q.solid(-9.2 + S(-.9) * i * 1.9, -5.4 + C(-.9) * i * 1.9, 1.0); Q.bank(-10.4, -4.4, 2, 4, .6, -.9); }
  // lines from tusk to tusk; two have come down
  for (const [i, j, s] of [[0, 1, 3.5], [1, 2, 4.5], [4, 5, 4], [5, 0, 2.6]]) { const a = tops[i], b = tops[j]; K.loom([a.x, a.y, a.z], [b.x, b.y, b.z], s, 4, .3, .08); }
  for (const [i, r, f] of [[2, 5, -5], [4, -8, 1.5]]) { const t = tops[i], e = V3(r, Q.g(r, f) + .08, f); K.loom([t.x, t.y, t.z], [e.x, e.y, e.z], 3.2, 3, .3, .08); Q.snake(r, f, i, 8, .08); }
  // big induction coils: three on their sides half under, one upright and split
  const coil = (r, f, yaw, R, n, y, rz = 0) => { const L = Q.at(r, f, yaw, y, 0, rz); for (let i = 0; i < n; i++) L.ring([0, 0, (i - (n - 1) / 2) * .62], R * (i === 2 ? 1.05 : 1), .25, [i === n - 1 ? .12 : 0, 0, 0], i % 3 === 1 ? DARK : GOLD, 34, i === 1 ? 5.2 : 6.283, 6); L.cyl([0, 0, 0], R * .42, R * .42, n * .62 + 1.6, SHELL, [PI / 2, 0, 0], 18); for (const s of [-1, 1]) { L.cyl([0, 0, s * (n * .31 + .5)], R * .8, R * .7, .2, DARK, [s * PI / 2, 0, 0], 20); L.ring([0, 0, s * (n * .31 + .62)], R * .5, .06, [0, 0, 0], GOLD, 22); L.ball([0, 0, s * (n * .31 + .75)], R * .16, GLOW, 10, 7, { w: s > 0 ? AMBER : CYAN }); } for (let i = 0; i < 4; i++) L.torn([R * .8 * C(i), R * .8 * S(i), n * .31 + .5], [C(i), .2, .8], rnd(1.2, 2.8), .06); Q.whole(); for (const s of [-1, 0, 1]) Q.solid(r + S(yaw) * s * n * .24, f + C(yaw) * s * n * .24, R * .92); Q.bank(r + R * .7, f, R, n * .5, .8, yaw); };
  coil(8.6, 12.4, .5, 1.9, 6, .9); coil(-11.6, 10.4, -.7, 1.7, 5, .8, .1); coil(13.2, -1.6, 1.4, 2.2, 6, 1.0);
  // insulator stacks and a control desk
  for (const [r, f, h, t] of [[-4.2, -14, 4.6, .05], [-6.4, -13.2, 3.6, -.12], [-13.5, 2.6, 4.2, .14], [6.6, 5.0, 3.2, -.2]]) { const L = Q.at(r, f, 0, 0, t, t * .6); L.cyl([0, h / 2 - .4, 0], .24, .24, h + .8, DARK, [0, 0, 0], 10); for (let i = 0; i < h / .42; i++) L.lathe([[.24, .3 + i * .42], [.62 - (i % 2) * .14, .36 + i * .42], [.24, .52 + i * .42]], i % 4 === 3 ? GOLD : SHELL, 14); L.ball([0, h + .3, 0], .26, GOLD, 10, 7); L.torn([0, h + .3, 0], [.6, .2, .4], 2.2, .05); Q.whole(); Q.solid(r, f, .65); }
  { const L = Q.at(3.8, 2.2, -.5, 0, .04, -.05); L.lathe([[1.5, -.4], [1.48, .1], [1.2, .25]], SHELL, 22); L.plate((u, v) => { const a = lerp(.35, PI - .35, u); return V3(C(a) * (1.35 - v * .3), .2 + v * .95, -S(a) * (1.1 - v * .35)); }, 10, 3, .1, { uv: [3, 1] }); L.plate((u, v) => { const a = lerp(.35, PI - .35, u), q = lerp(1.18, .55, v); return V3(C(a) * q, 1.22 - v * .28, -S(a) * q * .85); }, 10, 2, .07, { k: BOARD, uv: [2.6, .7] }); for (let i = 0; i < 4; i++) { const a = .7 + i * .55; L.box([C(a) * .9, 1.18, -S(a) * .76], .26, .05, .16, i === 2 ? GLOW : LENS, [.35, 0, 0], .015, { w: CYAN }); } L.loom([.4, .9, -.6], [1.3, .05, .9], .1, 4, .1, .035); Q.whole(); Q.solid(3.8, 2.2, 1.2); }
  // the way in: two short horns with lamps, 6 m apart
  for (const s of [-1, 1]) { const L = Q.at(s * 4.4, 17.4, 0, 0, 0, s * .06); L.lathe([[1.0, -.6], [.95, .15], [.6, .5]], SHELL, 14); L.tube([[0, 0, 0], [s * .5, 2.4, 0], [s * .1, 4.9, 0], [-s * 1.5, 6.7, 0]], t => .5 - .4 * t, SHELL, { seg: 9, n: 12 }); L.tube([[-s * .4, .5, .2], [s * .12, 2.4, .2], [-s * .2, 4.8, .2], [-s * 1.4, 6.5, .1]], .05, GOLD, { seg: 4, n: 10 }); L.ball([-s * 1.6, 6.5, 0], .26, GLOW, 10, 7, { w: AMBER }); L.torn([-s * 1.2, 6.3, 0], [0, 0, .4], s > 0 ? 3.4 : 2, .05); Q.whole(); Q.solid(s * 4.4, 17.4, .85); }
  K.cable([-3, 6.6, 17.4], [1.2, 3.2, 17.7], .6, .06);
  Q.deck(-2.4, 2.4, 4, 19, .74); Q.deck(-7, 4.8, -4, 5, .42);
  // the piece of the floating city, tip down in the sand, its gold halo snapped round it
  { const t = new Geo(), sd = 5.2; fang(t, 0, 0, 0, 2.7, 15, { k: 1, n: 5 }); for (const [x, z, w, L] of [[-2.9, .5, 1.5, 8], [2.7, .2, 1.5, 7.4], [.8, -2.4, 1.7, 7], [-1, 2.3, 1.2, 6]]) fang(t, x, 1.2, z, w, L, { n: 2, k: 1 }); for (let i = 0; i < 15; i++) { const x = rnd(-4.4, 4.4), z = rnd(-2.4, 2.4), h = rnd(.6, 3.2) * (1.2 - Math.abs(x) / 5.5); block(t, x, 1 + h * .6, z, [rnd(.6, 1.4), h, rnd(.6, 1.2)], { yaw: rnd(-.12, .12), bev: 3, chip: .2, k: i % 3 ? 1 : 0 }); } for (let i = 0; i < 9; i++) block(t, 4.4 + i * 1.15, .6 - i * .06, rnd(-.2, .2), [.75, .28 + rnd(0, .15), 1.1 - i * .07], { yaw: rnd(-.06, .06), bev: 3, chip: .25, k: i % 2 }); for (const [x, y] of [[6.4, .2], [9.5, 0], [13.2, -.1]]) fang(t, x, y, 0, .6, rnd(2.4, 4), { n: 2 }); for (let i = 0; i < 6; i++) block(t, rnd(-3.5, 3.5), rnd(.2, 1.6), 2.6, [.09, .09, .09], { k: 7, bev: 0 }); mastTop(t, -1.5, 3.6, 0, .32, 4);
    const M = Q.big.clone().multiply(M4(3.4, 8.8, -10.2, .30, .5, -.50)), v = V3(0, 0, 0); for (let i = 0; i < t.p.length; i += 3) { v.fromArray(t.p, i).applyMatrix4(M); G.p.push(v.x, v.y, v.z); } for (const q of t.a) G.a.push(q); for (const q of t.i) G.i.push(q);
    K.base = M; K.ring([0, -3.2, 0], 6.6, .17, [PI / 2 + .12, 0, .5], GOLD, 80, 4.9, 6); K.ring([0, -5.4, 0], 4.6, .11, [PI / 2 - .08, 0, 2], GOLD, 60, 5.2, 5); for (let i = 0; i < 12; i++) K.torn([rnd(-3.6, 3.6), rnd(-1.4, .6), rnd(-2, 2)], [rnd(-.5, .5), .2, rnd(-.5, .5)], rnd(2, 6), .08); Q.whole();
    for (const [r, f, h] of [[-1.7, -14.4, 2.4], [-.6, -13, 2.3], [.4, -12, 2]]) Q.solid(r, f, h); Q.bank(-1, -13.4, 7, 6.4, 1.7); Q.bank(-4, -17, 6, 4, 1.4);
    for (const [r, f, q] of [[4.6, -8.4, 1.1], [-5.6, -9.6, .9], [2.6, -6.6, .6], [6.4, -13, 1.4], [-3.4, -7.4, .5], [6.8, -7.4, .45]]) rock(G, ...Q.xz(r, f), q, { k: 1 }); }
  for (const [r, f, a, L] of [[7, 11, 3.6, 12], [-10, 9, 2.2, 11], [3.6, 1, 3.4, 9], [11.5, -2, -1.9, 9], [-5, -12, .2, 8]]) Q.snake(r, f, a, L, rnd(.06, .12)); Q.scrap(0, 0, 9, 16); Q.scrap(1, -8, 6, 8);
  return Q.mesh();
}

export function ruins() {
  const G = new Geo(), F = new Geo(), gold = [], out = new T.Group();
  // --- the opening view, left side: great pillar, snapped arch, curved shard, tumbled slabs round the edge of the clearing ---
  pillar(G, -29, -29, 4.3, 3.8, 52, { yaw: .34, n: 5, taper: .10 }); pillar(G, -37.5, -30, 3.5, 3.4, 22, { yaw: .15, k: 0, slant: -.45, n: 2 }); pillar(G, -22.5, -38, 1.7, 1.6, 13, { yaw: .5, slant: .6 });
  block(G, -34, height(-34, -26) + 4, -26, [2.2, 9, 1.8], { yaw: .3, bev: 5, chip: .3 }); solid(-34, -26, 2.8);
  { const x = -18.6, z = -20.5, y = height(x, z) + 1, f = -.30; run(G, arc(x, y, z, 8.2, 3.45, 1.0, f, 13, 9.4), 2.0, 2.1, { face: f, k: 1, taper: t => 1.25 - t * .42, wall: 1 }); const e = arc(x, y, z, 8.2, 1.0, .86, f, 1, 9.4)[1]; block(G, e[0] - .4, e[1] - .5, e[2], [1.0, 1.5, 1.4], { bev: 6, chip: .5, rol: .5 }); }
  { const [x, z] = [-10.4, -32], y = height(x, z); run(G, Array.from({ length: 6 }, (_, i) => { const t = i / 5; return [x + 1.2 - 3.6 * t * t, y - 2 + t * 13, z]; }), 2.0, 1.7, { face: -.25, k: 1, taper: t => 1.1 - t * t * .35 }); block(G, x - 2.6, y + 11, z + .6, [1.5, 1.1, 1.3], { bev: 6, chip: .5, rol: .4 }); solid(x, z, 2.9); }
  mono(G, -12.5, -40, 1.35, 9, { slant: .5, n: 1, yaw: .4 }); run(G, [[-6, 0], [-6.3, 1.7], [-7.2, 3.6]].map(([x, y]) => [x, height(-6, -56) - .6 + y, -56]), .9, .8, { k: 0, taper: t => 1.1 - t * .4 }); solid(-6.2, -56, 1.3);
  cracked(G, -13.7, height(-12.6, -7.6) + .5, -7.6, [4.6, 1.7, 2.7], { yaw: .16, pit: .24, rol: .20, n: 3, bev: 2, chip: .16, rough: .05 }); for (const [x, z] of [[-15.4, -8.2], [-12.6, -7.6], [-10.8, -7]]) solid(x, z, 2.7);
  cracked(G, -17.4, height(-17, -11.5) + 1, -11.5, [4.6, 2.1, 3], { yaw: .2, pit: .2, rol: .2, n: 2, bev: 2, chip: .16, rough: .05 }); solid(-15.8, -11.4, 3); solid(-19.4, -12.4, 3);
  cables(G, [-26, height(-29, -29) + 25, -26.5], [-22, height(-22, -38) + 11.5, -37.5], 5, 4, .13); cables(G, [-26, height(-29, -29) + 20, -26], [-20.5, height(-18, -20) + 11, -19.5], 2.5, 3, .11); cables(G, [-22, height(-22, -38) + 10, -37], [-13, height(-10, -32) + 9.5, -31.5], 3.5, 3, .10); cables(G, [-13, height(-10, -32) + 9, -32], [-12.5, height(-12.5, -40) + 7.5, -39.4], 1.6, 2, .08); cables(G, [-34, height(-34, -30) + 18, -28], [-27, height(-29, -29) + 16, -25.5], 3, 3, .12);
  torn(G, -13.6, height(-14, -21) + 9, -21.2, 5, .10, 4, true); torn(G, -24.8, height(-29, -29) + 23, -26, 9, .12, 4, true); torn(G, -12.9, height(-10, -32) + 9.6, -31, 4, .08, 3); { const m = mast(G, -45, -46, 2.2, 30); cables(G, m, [-31, height(-29, -29) + 30, -31], 6, 3, .13); }
  for (const [x, z, r, rol] of [[-9.8, -14.4, 1.9, -.3], [-7.6, -17.6, 1.25, -.35], [-12.6, -14.6, 1.9, .2], [-5.4, -19.9, .8, -.3], [-6.4, -21.6, 1.5, -.35], [-4.1, -21.7, .75, -.3], [-2.9, -22.7, .4, 0], [-9.2, -21.5, .5, 0], [-20.5, -23, 3, -.3], [-16.5, -26.6, 2.2, -.35], [-9, -31.6, 1.1, 0], [-7.4, -32.6, .6, 0], [-10, -41.6, .9, 0], [-14.6, -41, 1.3, 0], [-4.4, -57, .7, 0], [-11, -1.2, 1.2, .2], [-13.6, .6, 1.9, -.2], [17.6, -13.2, .55, -.2], [18.9, -12, .35, 0], [19.4, -14.6, .8, -.3], [20.8, -13.4, .3, 0], [18.8, -17.4, .3, 0]]) rock(G, x, z, r, { rol });
  for (const [x, z, w, h] of [[16, -92, 1.4, 9], [70, -100, 1.9, 15], [76, -97, 1.3, 8], [63.5, -103, 1.1, 5.5], [-20, -72, 1.7, 13], [-24, -75, 1.1, 6], [-52, -112, 2, 18], [26, 74, 1.6, 12], [-34, 30, 1.4, 9], [-38, 33, 1, 5], [44, 14, 1, 6], [120, -60, 2, 17], [126, -57, 1.4, 9]]) { mono(G, x, z, w, h); rubble(G, x, z, w * 4, 5, w * .7); }
  // --- the broken bridge, right to middle distance ---
  bridge(G, [180, -182, 50], [-32, -340, 37], .50, .022, [[.105, 20], [.30, 17, 1.35, Math.PI], [.70, 15, 0, 1.75], [.84, 14], [.955, 12]], 52);
  for (const [x, z, h, w] of [[169, -192, 62, 3], [181, -186, 80, 3.4], [195, -190, 58, 2.6], [209, -176, 68, 3.6], [187, -166, 40, 3], [-36, -348, 60, 3], [-22, -352, 48, 2.6], [-46, -340, 38, 4]]) pillar(G, x, z, w, w * .85, h, { slant: .6, taper: .2 });
  for (const [x, z, r] of [[169, -168, 9], [187, -174, 12], [201, -164, 11], [213, -182, 13], [159, -184, 6], [223, -164, 9], [195, -204, 10], [149, -176, 4]]) { cracked(G, x, height(x, z) + r * .15, z, [r * 1.3, r * .55, r], { k: 4, yaw: rnd(0, 3), n: 3, bev: 6, chip: .4, rough: .14 }); solid(x, z, r); }
  // --- places to walk to ---
  paving(G, [[2, -52], [-4, -80], [-2, -104], [-14, -132]], 7.5, .6);                                             // old road across the valley floor
  doorway(G, -50, -12, .30);                                                                                     // the buried door
  colonnade(G, 64, 40, .42, 7, 7.5, 1.05); paving(G, [[21, 25], [30, 33], [40, 32]], 5, .4);                          // the fallen hall
  { const x = 92, z = -22, f = 1.15, y = height(x, z) + 5; run(G, arc(x, y, z, 15, -.5, 3.95, f, 26), 1.9, 2.3, { face: f, k: 1, wall: 1 }); run(G, arc(x, y, z, 11.6, .2, 2.4, f, 16), .5, 1.2, { face: f, k: 0 }); rubble(G, x + 3, z + 4, 16, 14, 2.2); }   // the great wheel
  { const p = []; for (let i = 0; i < 7; i++) { const x = -104 - i * 15.5, z = -34 + i * 9 + i * i * .9, r = 7.4 - i * .1; p.push([x, z]); if (i === 3) { rubble(G, x, z, 9, 12, 2.6); continue; } run(G, arc(x, height(x, z) + 3.5 - i * .9, z, r, i === 4 ? 1.1 : -.35, 3.5, 2.5, 13), 1.35, 1.9, { face: 2.5, k: 1, wall: 1 }); } }   // drowned aqueduct
  { const x = -92, z = 84, y = height(x, z); G.poly(planes([5.4, 5.4, 26], { bev: 7, chip: .45, rough: .10, cut: [[...nrm(.9, 0, .22), 5.2], [...nrm(-.8, .3, .2), 5.3], [...nrm(0, .9, .24), 5.4]] }), 1, place(x, y + 4, z, .7, -.42, .3)); const c = Math.cos(.7), s = Math.sin(.7); for (let i = -4; i < 4; i++) solid(x - s * i * 5, z + c * i * 5, 5.4); rubble(G, x + 10, z + 16, 24, 26, 3.4); }   // a piece of the city that fell
  for (const s of [-1, 1]) { pillar(G, 6 + s * 11, 118, 3.4, 3, 30 + s * 5, { yaw: .1 * s, n: 3 }); rubble(G, 6 + s * 13, 114, 9, 8, 1.9); } paving(G, [[5, 74], [6, 100], [7, 150]], 10, .55);                                            // south gate
  cables(G, [-4, height(-5, 118) + 27, 118], [16, height(17, 118) + 29, 118], 5, 4, .13); torn(G, 9.5, height(7, 118) + 21, 118, 8, .11, 4, true);
  { const [x, z] = [7, 118]; cracked(G, x - 4.6, height(x, z) + 22, z, [7.4, 1.6, 2.4], { rol: .07, k: 1, n: 2, bev: 3, chip: .18 }); }
  for (const [x, z, R] of [[-150, 170, 22], [170, 120, 17]]) { const y = height(x, z) - R * .15, P = [], n = 14; for (let j = 0; j < 5; j++) for (let i = 0; i < n; i++) { const e = .08 + j * .32, a = (i + (j % 2) * .5) / n * 6.283; if (j === 4 && i % 3) continue; P.push([Math.cos(a) * Math.cos(e), Math.sin(e), Math.sin(a) * Math.cos(e), R * rnd(.985, 1.01)]); } P.push([...nrm(.5, .8, -.3), R * .86], [0, -1, 0, 5]); G.poly(P, 1, place(x, y, z)); solid(x, z, R * 1.0); rubble(G, x, z, R * 1.6, 18, 2.6); }   // sunken domes
  for (const [x, z, r, a, t] of [[-70, -300, 20, .3, 2.6], [-108, -330, 16, -.2, 3.14], [-150, -210, 15, .8, 2.2], [260, 30, 22, 1.4, 2.5], [90, 250, 22, .2, 2.9], [-250, 60, 19, 1.2, 3.14], [-60, 260, 14, -.4, 2.3]]) { run(G, arc(x, height(x, z) + 2, z, r, -.2, t, a, 18), 2.2, 2.8, { face: a, k: 1, wall: 1 }); rubble(G, x, z, r, 9, 2.4); }
  bridge(G, [-120, 300, 44], [40, 372, 36], .42, .03, [[.12, 17], [.70, 16], [.90, 15]], 38);
  // --- masts, dishes and lines strung across the desert ---
  dish(G, -72, height(-72, 34) + 5, 34, 8.5, -.6, -.55); for (const [x, z] of [[-72, 34], [-68, 31], [-76, 37]]) solid(x, z, 4.2); dish(G, 118, height(118, 62) + 8, 62, 13, 2.5, -.7); for (const [x, z] of [[118, 62], [124, 57], [112, 67]]) solid(x, z, 6); dish(G, -44, height(-44, -205) + 11, -205, 12, .1, -.45); block(G, -44, height(-44, -209) + 3, -210, [2, 7, 2], { k: 1 }); solid(-44, -207, 7); dish(G, -160, height(-160, -120) + 9, -120, 15, .9, -.6); solid(-160, -120, 10);
  for (const L of [[[34, 100], [66, 92], [98, 96], [130, 104], [162, 98]], [[-60, 62], [-84, 40], [-108, 14], [-130, -6]], [[-30, -120], [-62, -150], [-96, -176], [-130, -196]], [[104, -90], [128, -112], [150, -138]]]) { let q = null; for (const [x, z] of L) { const p = mast(G, x, z, 1.7, rnd(17, 26)); if (q) cables(G, q, p, rnd(4, 9), 3, .11); q = p; } }
  // --- dead towns on the horizon: facades, towers, broken tops ---
  for (let c = 0; c < 13; c++) { const a = c / 13 * 6.283 + .25, D = rnd(330, 420), cx = Math.sin(a) * D, cz = -Math.cos(a) * D, tops = [];
    for (let i = 0; i < 10; i++) { const x = cx + rnd(-46, 46), z = cz + rnd(-26, 26), y = height(x, z), w = rnd(4, 10), h = rnd(8, 26), tall = rnd() > .66;
      if (tall) tops.push(pillar(G, x, z, 2.7, 2.5, h + 20, { yaw: a, k: 1, slant: rnd(.3, .8) })); else { const e = rnd(-.5, .5); G.poly(planes([w, h / 2 + 3, w * .7], { bev: 3, chip: .22, rough: .02, cut: [[...nrm(e, 1, 0), (h / 2 + 3) * .92 * nrm(e, 1, 0)[1]]] }), 2, place(x, y + h / 2 - 3, z, a + rnd(-.3, .3))); solid(x, z, w); } }
    rubble(G, cx, cz, 50, 10, 4); for (let i = 0; i + 1 < tops.length; i++) cables(G, tops[i], tops[i + 1], rnd(3, 8), 2, .22); }
  for (let i = 0; i < 46; i++) { const a = rnd(0, 6.283), d = 45 + Math.sqrt(rnd()) * 330, x = Math.sin(a) * d, z = -Math.cos(a) * d; if (Math.hypot(x + 8, z + 44) < 14 || z > -130 && z < -15 && x > 5 && x < 95) continue; rubble(G, x, z, rnd(3, 9), 3 + Math.floor(rnd(0, 6)), rnd(.7, 2.8)); }
  // --- the suspended city ---
  floating(F, -56, 92, -160, 30, gold); floating(F, -28, 62, -345, 17, gold, { arms: [[1, -.1, 2.4], [-1, .1, 2.6]] }); floating(F, -190, 95, 60, 22, gold); floating(F, 190, 100, 190, 22, gold, { arms: [[-1, .5, 3], [1, .2, 2.4]] }); floating(F, -230, 80, -260, 18, gold);
  for (const [x, y, z, w] of [[8, 74, -128, 2.6], [15, 70, -134, .9], [-52, 40, -128, 2.4], [-46, 33, -140, 1.1], [-14, 49, -150, 1.4], [18, 42, -170, 1.3], [60, 60, 40, 2.6], [-80, 55, 20, 2], [20, 66, 160, 3]]) shard(F, x, y, z, w);
  // --- places to raid ---
  out.add(hall(), street(G), yard(G), shafts());
  out.add(G.mesh()); const city = F.mesh(); out.add(city);
  for (const [g, x, y, z] of gold) { const n = g.attributes.position.count; g.setAttribute('aP', new T.Float32BufferAttribute(Array.from({ length: n * 4 }, (_, i) => i % 4 ? 0 : 3), 4)); g.setAttribute('aId', new T.Float32BufferAttribute(new Array(n).fill(3), 1)); const m = new T.Mesh(g, stone); m.position.set(x, y, z); city.add(m); }
  out.city = city; return out;
}
