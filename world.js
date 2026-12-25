// The planet: dunes, sky with the ringed giant, and what is left of the old civilisation.
import * as T from 'three';
import { U, COMMON, OUT, VERT, SUN, mat, height, hex } from './ink.js';
import { Kit, M4, bigSkin, jag, onSand, rackFrame, AREAS, inArea, SHELL, DARK, CABLE, BOARD, GLOW, LENS, VENT, SAND, GOLD, TANK, FLOOR, PANE, BONE, CLOTH, CYAN, AMBER, DUNSH, AIR, INST, townSkin, citySkin, seedIO, MACHINES } from './machines.js';
import { SITES, PLACES, PIT, pitDepth } from './sites.js';

export const solids = [];                      // {x,z,r} circles the player bumps into
let seed = 7;
const rnd = (a = 0, b = 1) => { seed = (seed * 16807) % 2147483647; return a + (b - a) * (seed / 2147483647); };
const pick = a => a[Math.floor(rnd(0, a.length))];

/* ---------- sand ---------- */
const sandFrag = /* glsl */`
in vec3 vW; in float vZ;
${DUNSH}void main(){
  vec2 p=vW.xz; if(length(p-vec2(${PIT.x}.,${PIT.z}.))<${PIT.R}.-.3) discard;      // the pit has its own ground
  vec4 du=duneG(p,clamp(vZ*.0022,.04,2.)); vec3 n=normalize(vec3(-du.y,1.,-du.z));
  float a=dot(p,WD), b=dot(p,PD), l=dot(n,uSun), h=du.x, f=1.-smoothstep(50.,380.,vZ);
  float streak=n2(vec2(b*1.3+a*.10+h*.5,a*.06))*.6+n2(vec2(b*3.7+h,a*.13+9.))*.4-.5, big=n2(p*.021)-.5;
  float dz=dunSh(p), lit=min(smoothstep(.40,.46,dz+streak*.10),shadow(vW+n*.12));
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
  // the cleared runway: packed dirt with tyre lines along it
  if(gRun>.02){ vec2 q=p-uRun.xy; float U0=dot(q,uRun.zw), V0=q.x*uRun.w-q.y*uRun.z, k=smoothstep(.72,.92,gRun+(w1-.5)*.12); vec3 e=mix(vec3(.47,.27,.33),vec3(.60,.36,.36),smoothstep(.35,.65,n2(vec2(U0*.12,V0*.7))));
    e=mix(e,vec3(.30,.17,.27),(1.-smoothstep(.0,.35,abs(abs(V0)-2.4+(w0-.5)*.5)))*.5*smoothstep(.3,.6,n2(vec2(U0*.3,V0*4.)))); e=mix(e,vec3(.98,.80,.55),step(abs(V0),.22)*step(.5,fract(U0/9.))*.85*smoothstep(.25,.4,n2(p*2.1))); e=mix(e,vec3(.36,.2,.29),pen(V0*1.1+w1*.6,.12,15.)*.5*f); c=mix(c,e,k); }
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
      const o = new T.Mesh(i ? g1 : g0, m); o.frustumCulled = false; o.isSand = i + 1; this.add(o); this.L.push(o);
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
    fragmentShader: COMMON + OUT + /* glsl */`in vec3 d; uniform vec3 uP, uR; uniform float uNight;
    void main(){ vec3 v=normalize(d); float y=v.y, az=abs(atan(v.x*cos(.8)-v.z*sin(.8),-v.z*cos(.8)-v.x*sin(.8)));   // mirrored, so the clouds have no seam
      vec3 c=mix(vec3(.94,.65,.90),vec3(.80,.58,.94),smoothstep(0.,.17,y)); c=mix(c,vec3(.61,.48,.92),smoothstep(.12,.40,y)); c=mix(c,vec3(.46,.37,.82),smoothstep(.4,1.,y));
      // long flat brushed clouds, broken into strokes
      float low=1.-smoothstep(.10,.42,y); vec2 q=vec2(az*2.6+y*3.,y*30.+sin(az*2.)*1.1+uTime*.003); float cl=fb2(q), st=n2(vec2(az*9.+y*20.,y*150.));
      c=mix(c,vec3(.98,.70,.88),smoothstep(.50,.54,cl+(st-.5)*.20)*low*.50); c=mix(c,vec3(.70,.53,.90),smoothstep(.56,.60,fb2(q*vec2(1.2,1.5)+31.)+(st-.5)*.16)*low*.40);
      float lit=0.; if(uNight>0.){ vec2 q=vec2(atan(v.x,v.z)*38.,asin(clamp(y,-1.,1.))*44.), i=floor(q), g=fract(q)-.5; float a=h1(i), b=h1(i+31.); vec2 o=(vec2(h1(i+7.),h1(i+19.))-.5)*.7; float r=(.035+.10*b*b*b)*step(.62,a)*step(.03,y);
        lit=(1.-smoothstep(r*.6,r,length((g-o)*vec2(cos(asin(clamp(y,-1.,1.))),1.))))*step(.001,r)*(.75+.25*sin(uTime*(1.+3.*b)+a*40.)); lit=max(lit,(1.-smoothstep(.0,.42,abs(dot(v,normalize(vec3(.5,.35,-.8)))+.12*(fb2(q*.12)-.5))))*smoothstep(.50,.62,fb2(q*.22))*.16*smoothstep(.02,.3,y));
        float T=uTime/7., id=floor(T), f=fract(T)*5.; if(f<1.){ vec2 s=vec2(h1(vec2(id,2.))*6.28-3.14,.35+.5*h1(vec2(id,5.))), e=vec2(.5*(h1(vec2(id,8.))-.5),-.16)*f*1.6, p=vec2(atan(v.x,v.z),y)-s-e; float m=dot(p,normalize(e+1e-4)), n=length(p-normalize(e+1e-4)*m); lit=max(lit,(1.-smoothstep(.0012,.0028,n))*smoothstep(-.16,0.,m)*step(m,0.)*(1.-f)); }      // a falling star now and then
        c=mix(c,c*mix(vec3(1.),vec3(.45,.45,.62),smoothstep(0.,.45,y)),uNight); lit*=uNight; }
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
      c+=lit*vec3(2.6,2.7,1.9)*step(D,0.); oCol=vec4(c,0.); oGeo=vec4(0.,0.,0.,0.); }` });
  const o = new T.Mesh(new T.IcosahedronGeometry(1, 3), m); o.frustumCulled = false; o.renderOrder = 9; return o;
}

/* ---------- stone ---------- */
// aP = (kind, metres across the face from its middle, metres up it, random offset)
// kinds: 0 plain, 1 machine skin (seams, lost panels, vents, screens, gold traces), 2 dead windows, 3 bright gold, 4 red bedrock,
//        5 dark inside of a doorway, 6 cable, 7 failing light
const stoneSrc = /* glsl */`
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
  if(k>4.1&&k<4.4){ float b=fract(vW.y*.19+n2(vW.xz*.03)*1.3), q=fract(vW.y*.71+n2(vW.xz*.08)); mid=mix(mid,vec3(.52,.29,.50),step(.55,b)); mid=mix(mid,vec3(.90,.58,.46),step(.86,q)*.7); }      // bands of old sea bed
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
  float cf=f*step(k,4.5); if(cf>0.){ float ca=u+(h1(vec2(sd,3.))-.5)*2.6+(z1(v*.8,sd)-.5)*1.5+(z1(v*2.9,sd+3.)-.5)*.34, cb=v-2.+(z1(u*.9,sd+5.)-.5)*1.7+(z1(u*3.3,sd+8.)-.5)*.3-3.7*floor((v)/3.7);
  float cw=.028*smoothstep(.36,.62,dirt)+.002; c=mix(c,vec3(.08,.05,.15),max(th(ca,cw)*step(.38,dirt),th(cb,cw)*step(.47,dirt)*step(u*sign(sd-.5),.4))*.9*cf);
  if(k<.5||k>.5&&k<2.5){ float H=k<.5?3.1:2.3, row=floor((v+vP.w)/H), j=th(fract((v+vP.w)/H)*H-.03,.02)*step(.3,h1(vec2(row,sd)))*step(.35,gate); c=mix(c,vec3(.12,.08,.2),j*.7*cf); } }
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
  put(c,(viewMatrix*vec4(n,0.)).xyz,vZ,fract(vId*.618)+.1,hz); }`;
// hz = how thick the air is, and the distances over which it melts into the sky
const airStone = (hz, a, b) => AIR + stoneSrc.replace(/1\.-exp\(-pow\(vZ\/\d+\.,1\.4\)\)/g, hz).replace('  float k=vP.x', `  melt(vZ,${a}.,${b}.); float k=vP.x`).replace('mix(vec3(1.,.86,.42),vec3(.90,.70,.80),hz*.6)', 'mix(vec3(1.,.86,.42),skyAt(vW),hz*.75)').replace('mix(c,mix(vec3(.83,.60,.90),vec3(.64,.51,.92),smoothstep(0.,70.,vW.y)),hz*.92)', 'mix(c,skyAt(vW),hz*.95)');
const townStone = mat(airStone('1.-exp(-pow(vZ/470.,1.4))', 640, 720)), digStone = townStone, cityStone = mat(airStone('cityAir(vZ,vW.y)', 1650, 1950)), cityStoneI = mat(airStone('cityAir(vZ,vW.y)', 1650, 1950), {}, { vertexShader: INST(VERT) });
// what towns and the city are painted with, so main.js can have the graphics card get ready for them before you arrive: [material, drawn as many copies?]
export const paints = () => [[townStone, 0], [townSkin, 0], [cityStone, 0], [citySkin, 0], [cityStoneI, 1], [citySkin, 1]];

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
  // any three.js shape, moved by x,y,z, all of one kind
  take(g, k, x, y, z) { const q = g.toNonIndexed().attributes.position; for (let i = 0; i < q.count; i++) { this.p.push(q.getX(i) + x, q.getY(i) + y, q.getZ(i) + z); this.a.push(k, 0, 0, 0); this.i.push(3); } }
}
const eu = new T.Euler(), place = (x, y, z, yaw = 0, pit = 0, rol = 0) => new T.Matrix4().makeRotationFromEuler(eu.set(pit, -yaw, rol, 'YXZ')).setPosition(x, y, z);
const nrm = (x, y, z) => { const l = Math.hypot(x, y, z); return [x / l, y / l, z / l]; };
const solid = (x, z, r) => solids.push({ x, z, r, w: 1 });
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
function* floating(G, cx, cy, cz, S, gold, o = {}) {     // hanging mass: one great cluster of fangs, two long arms of broken slabs
  const { arms = [[1, -.45, 3.1], [-1, -.30, 2.6], [.35, -1, 1.6]] } = o, at = (x, y, z) => [cx + x * S, cy + y * S, cz + z * S];
  fang(G, ...at(.02, .5, .1), S * .50, S * 2.9, { k: 1, n: 5 });
  yield; for (const [x, z, w, L] of [[-.55, .15, .34, 1.85], [.48, .05, .32, 1.75], [-.95, -.1, .27, 1.25], [.95, -.05, .27, 1.2], [.2, -.5, .4, 1.7], [-.35, -.55, .36, 1.5], [-.25, .5, .24, 1.45], [.38, .48, .20, 1.15], [1.28, -.2, .18, .75], [-1.3, .05, .19, .85], [-.75, .4, .17, .8]]) fang(G, ...at(x, rnd(.3, .65), z), S * w, S * L * rnd(.92, 1.1), { n: 3, k: rnd() > .6 ? 1 : 0 });
  yield; for (let i = 0; i < 22; i++) { const x = rnd(-1.25, 1.25), z = rnd(-.55, .55), m = 1 - Math.abs(x) / 1.7, w = rnd(.12, .27), h = rnd(.15, .75) * m + .08; block(G, ...at(x, .35 + h * .5, z), [w * S, h * S * .8, w * S * rnd(.6, 1)], { yaw: rnd(-.12, .12), bev: 3, chip: .2, k: i % 3 ? 0 : 1 }); }
  yield; for (let i = 0; i < 7; i++) block(G, ...at(rnd(-.8, .8), rnd(-.55, .1), rnd(.25, .6)), [S * rnd(.10, .2), S * rnd(.08, .2), S * rnd(.10, .18)], { yaw: rnd(-.2, .2), bev: 2, chip: .2, k: 1 });   // ledges
  yield; for (const [ax, az, len] of arms) { const l = Math.hypot(ax, az), dx = ax / l, dz = az / l, yaw = Math.atan2(dz, dx), n = Math.round(len / .24);
    yield; for (let i = 0; i < n; i++) { if (i % 5 === 4) yield; const t = i / n, d = .75 + i * .24, q = 1 - t * .55, x = dx * d, z = dz * d, y = -.02 - t * .06 * len;
      block(G, ...at(x, y, z), [S * .15 * rnd(.9, 1.2), S * .050 * q * rnd(.7, 1.2), S * .19 * q * rnd(.7, 1.1)], { yaw: yaw + rnd(-.05, .05), bev: 3, chip: .25 });
      block(G, ...at(x + rnd(-.05, .05), y - .085 * q, z), [S * .12 * rnd(.7, 1.1), S * .035 * q, S * .15 * q * rnd(.5, 1)], { yaw: yaw + rnd(-.08, .08), bev: 3 });
      if (rnd() > .35) block(G, ...at(x, y + .07 * q, z + rnd(-.05, .05)), [S * rnd(.03, .10), S * rnd(.02, .08) * q, S * rnd(.03, .09)], { yaw, bev: 2, k: 1 });
      if (i % 3 === 1 || i === n - 1) { const L = rnd(.30, .8) * (i === n - 1 ? 1 : q); fang(G, ...at(x, y - .06, z), S * L * .24, S * L * 1.15, { n: 3 }); if (rnd() > .5) block(G, ...at(x, y + .1, z), [S * .08, S * rnd(.08, .16), S * .08], { yaw, k: 1 }); } } }
  yield; for (let i = 0; i < 16; i++) { const a = rnd(0, 6.28), d = S * rnd(1.5, 3.6); shard(G, cx + Math.cos(a) * d, cy + S * rnd(-1.5, .7), cz + Math.sin(a) * d * .7, S * Math.pow(rnd(.3, 1), 2) * .13); }
  yield; for (let i = 0; i < 15; i++) torn(G, ...at(rnd(-1.3, 1.3), rnd(-.5, .1), rnd(-.4, .6)), S * rnd(.5, 1.7), S * .0065, 2, i % 3 === 0);       // torn ends under the core
  yield; for (const [ax, az, len] of arms) { const l = Math.hypot(ax, az), p = d => at(ax / l * d, -.08, az / l * d + .12); for (let d = .5; d < len + .3; d += .55) { cables(G, p(d), p(d + .55), S * rnd(.08, .22), 2, S * .0055); if (rnd() > .5) torn(G, ...p(d), S * rnd(.3, .9), S * .005, 2); } cables(G, at(ax / l * .2, 1, az / l * .2), at(ax / l * len * .7, .06, az / l * len * .7), S * .12, 2, S * .005); }
  yield; for (let i = 0; i < 8; i++) block(G, ...at(rnd(-1.1, 1.1), rnd(-.2, .7), .62 + rnd(-.1, .1)), [S * .012, S * .012, S * .012], { k: 7, bev: 0 });
  mastTop(G, ...at(-.3, .9, 0), S * .05, S * .8); mastTop(G, ...at(.5, .7, -.2), S * .04, S * .55);
  yield; for (const [x, y, z, r, tl] of [[.35, -.25, .2, 1.0, .05], [-.55, -.42, .1, 1.25, -.03], [.1, -.75, 0, .8, .06], [0, -.12, -.2, 2.1, -.03]]) { const g = new T.TorusGeometry(S * r, S * .0095, 4, 120, r > 2 ? 5.1 : 6.284); g.rotateX(Math.PI / 2); g.rotateZ(tl); g.translate(x * S, y * S, z * S); gold.push([g, cx, cy, cz]); }
  yield; for (let i = 0; i < 9; i++) { const a = rnd(0, 6.28), L = S * rnd(.8, 2.6), g = new T.CylinderGeometry(S * .0032, S * .0032, L, 3); g.translate(Math.cos(a) * S * rnd(.9, 1.5), -L * .4, Math.sin(a) * S * .7); gold.push([g, cx, cy, cz]); }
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

/* ---------- the places to raid: built from the machines' smooth shells, with stone towers behind ---------- */
// Everything is laid out in the area's own metres: r = across, f = toward the way in, y = up from the sand in the middle.
const { sin: S, cos: C, PI } = Math, lerp = (a, b, t) => a + (b - a) * t;
const brk = (t, s, a) => jag(t * .42, s, a) + .25 * jag(t, s + 3, a);       // long broken edge
class Site {
  constructor(name) { this.A = AREAS[name]; this.R = SITES.find(s => s.id === name).r; this.G = new Geo(); this.K = new Kit(); this.K.thin = 3; this.mats = [cityStone, citySkin]; this.range = 0; this.y0 = height(this.A[0], this.A[1]); this.big = new T.Matrix4().makeRotationY(this.A[2]).setPosition(this.A[0], this.y0, this.A[1]); this.whole(); }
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
  /* --- stone pieces and whole buildings; r, f and yaw are the place's own --- */
  loc(r, f, yaw, x, z) { return [r + x * C(yaw) + z * S(yaw), f - x * S(yaw) + z * C(yaw)]; }
  turn(yaw = 0) { return -(this.A[2] + yaw); }
  stone(r, f, w, h, o = {}) { const [x, z] = this.xz(r, f); pillar(this.G, x, z, w, w * .86, h, { ...o, yaw: this.turn(o.yaw) }); return [r, this.g(r, f) + h, f]; }
  b(r, y, f, h, o = {}) { block(this.G, ...this.world(r, y, f), h, { ...o, yaw: this.turn(o.yaw) }); }                                  // y = the place's own height, not above the sand
  wire(a, b, sag, n = 3, q = .09) { cables(this.G, this.world(...a), this.world(...b), sag, n, q); }
  torn(r, y, f, len, q = .09, n = 3, on) { torn(this.G, ...this.world(r, y, f), len, q, n, on); }
  arch(r, f, R, a0, a1, yaw, h, d, o = {}) { const [x, z] = this.xz(r, f), a = this.turn(yaw); run(this.G, arc(x, height(x, z) + (o.up ?? 0), z, R, a0, a1, a, o.n ?? 14, o.ry ?? R), h, d, { k: 1, wall: 1, ...o, face: a }); }
  rubble(r, f, q, n, big) { rubble(this.G, ...this.xz(r, f), q, n, big); }
  pave(pts, wide, keep) { paving(this.G, pts.map(p => this.xz(...p)), wide, keep); }
  cover(r, f, yaw = 0) { this.b(r, this.g(r, f) + .45, f, [1.7, 1.0, .5], { yaw, k: 1, bev: 3, chip: .2 }); for (const x of [-.95, .95]) this.solid(...this.loc(r, f, yaw, x, 0), .8); }       // a waist-high block to crouch behind
  crate(r, f, yaw = 0, s = 1.3) { const K = this.at(r, f, yaw, s * .42); K.box([0, 0, 0], s, s * .9, s, SHELL, [0, 0, 0], .1); K.box([0, .02, 0], s * 1.02, .1, s * 1.02, GOLD, [0, 0, 0], .02); this.whole(); this.solid(r, f, s * .62); }
  // a ruin you can walk into: walls of thick panels that crumble toward one corner, door gaps, what is left of a roof. doors: [side 0 front 1 right 2 back 3 left, how far along]
  house(r, f, w, d, h, yaw = 0, { doors = [[0, .5]], k = 1, roof = .8, hurt = Math.floor(rnd(0, 4)), fit = true } = {}) {
    const W = w / 2, D = d / 2, cs = [[-W, D], [W, D], [W, -D], [-W, -D]], at = (u, v) => this.loc(r, f, yaw, u, v), low = Math.min(...cs.map(q => this.g(...at(...q)))) - 2, Y = this.g(r, f), bad = cs[hurt], span = Math.hypot(w, d), id = rnd(0, 50), left = (u, v) => Math.hypot(u - bad[0], v - bad[1]) / span;
    const put = (u, v, y0, y1, half, t, o = {}) => { const [a, b] = at(u, v); this.b(a, (y0 + y1) / 2, b, [half, (y1 - y0) / 2, t], { k, id, bev: 1, chip: .1, rough: .015, ...o, yaw: yaw + (o.turn ?? 0) }); };
    cs.forEach((a, i) => { const b = cs[(i + 1) % 4], L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.round(L / 2.7), p = L / n, turn = Math.atan2(-(b[1] - a[1]), b[0] - a[0]);
      for (let j = 0; j < n; j++) { const t = (j + .5) / n, u = lerp(a[0], b[0], t), v = lerp(a[1], b[1], t), q = Math.min(1, .10 + 1.7 * left(u, v) + rnd(-.1, .1)), top = Y + h * q, full = q > .93, o = { turn, ...(full ? {} : { bev: 4, chip: .35, rough: .06 }) }, door = doors.some(([s, m]) => { const c = Math.round(m * n); return s === i && (j === c || j === c - 1); });
        if (door) { if (full) put(u, v, Y + 3.7, Y + h, p / 2, .42, o); continue; }
        if (full && rnd() < .34) { put(u, v, low, Y + 1.2, p / 2, .42, { turn }); put(u, v, Y + 2.7, Y + h, p / 2, .42, { turn }); } else put(u, v, low, top, p / 2, .42, o);
        if (full) put(u, v, Y + h - .1, Y + h + .4, p / 2 + .04, .66, { turn, k: 0 });
        for (const e of [-.25, .25]) { const x = lerp(a[0], b[0], t + e / n), z = lerp(a[1], b[1], t + e / n); this.solid(...at(x, z), p / 4 + .12); } } });
    cs.forEach(([u, v], i) => { const t = i === hurt ? h * .22 : h + rnd(.5, 1.6); put(u, v, low, Y + t, .72, .72, { bev: 3, chip: .2 }); this.solid(...at(u, v), .85); });
    const nu = Math.max(2, Math.round(w / 4)), nv = Math.max(2, Math.round(d / 4)); for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const u = (i + .5) / nu * w - W, v = (j + .5) / nv * d - D; if (left(u, v) < .42 || rnd() > roof) continue; const [a, b] = at(u, v); this.b(a, Y + h - .25, b, [w / nu / 2 + .02, .2, d / nv / 2 + .02], { yaw, k: 0, bev: 2, chip: .15, rough: .02, id: id + 3 }); }
    { const [a, b] = at(bad[0] * .45, bad[1] * .45); this.b(a, Y + 1.0, b, [2.1, .22, 1.7], { yaw: yaw + rnd(-.4, .4), rol: .5, bev: 4, chip: .3 }); this.solid(a, b, 1.1); const [x, z] = at(bad[0] * 1.15, bad[1] * 1.15); this.rubble(x, z, 3.5, 7, 1.0); }
    if (!fit) return; const back = [-bad[0] * .72, -bad[1] * .72], K = this.at(...at(...back), yaw + (bad[1] > 0 ? 0 : PI)); rackFrame(K, 1 + Math.floor(rnd(0, 7))); K.loom([.3, 3.3, .2], [2.6, h - .4, 1.4], .8, 4, .15, .045); K.torn([-1.4, h - .5, 1], [.2, 0, .4], h * .5, .045); K.torn([-1.1, h - .5, 1.3], [-.2, 0, .3], h * .35, .04); K.box([1.6, 2.5, -.2], .16, .9, .1, GLOW, [0, 0, 0], .03, { w: rnd() > .5 ? AMBER : CYAN }); this.whole(); this.solid(...at(...back), 1); this.scrap(r, f, Math.min(w, d) * .3, 6);
  }
  flats(r, f, w, d, h, yaw = 0) { { const [x, z] = this.xz(r, f), [a, b] = this.xz(...this.loc(r, f, yaw, 0, 1)); HOMES.push({ x, z, yaw: Math.atan2(a - x, b - z), w: w / 2, d: d / 2, tall: h > 15, id: 'flats', name: 'A block of flats' }); } const e = rnd(-.5, .5); this.b(r, this.g(r, f) + h / 2 - 2, f, [w / 2, h / 2 + 2, d / 2], { k: 2, yaw, bev: 3, chip: .2, rough: .02, cut: [[...nrm(e, 1, rnd(-.2, .2)), (h / 2 + 2) * .9 * nrm(e, 1, 0)[1]]] }); for (let i = 0; i < 9; i++) this.solid(...this.loc(r, f, yaw, (i % 3 - 1) * w * .33, (Math.floor(i / 3) - 1) * d * .33), Math.max(w, d) * .21); }      // a solid block. under.js puts a door on it
  // half-round store shed; holes: one string per bay, 0 = roof plate gone
  shed(r, f, yaw, R, bays) { const K = this.at(r, f, yaw), Z = 4.2, len = bays.length * Z, arch = (a, z, o = 0) => { const t = a * PI; return V3(C(t) * (R + o), -1 + S(t) * (R + 1 + o), z); };
    bays.forEach((row, i) => { const z = len / 2 - i * Z; for (let j = 0; j < 4; j++) if (row[j] === '1') K.plate((u, v) => arch(lerp(j / 4 + .003, (j + 1) / 4 - .003, v), z - .1 - u * (Z - .2) + (u > .99 ? brk(v, i + j, .3) : 0)), 2, 3, .14, { uv: [2.6, 2.4] }); K.tube([.0, .2, .4, .6, .8, 1].map(a => arch(a, z, .1)), .2, i % 2 ? DARK : GOLD, { seg: 5, n: 9 }); });
    K.tube([.0, .2, .4, .6, .8, 1].map(a => arch(a, -len / 2, .1)), .24, SHELL, { seg: 5, n: 9 }); K.grid((u, v) => { const p = arch(u, -len / 2 + .1); return V3(p.x * v, -1 + (p.y + 1) * v, p.z); }, 10, 2, SHELL, { uv: [R * 2, R] }); K.box([0, R * .55, len / 2 + .15], 1.4, .12, .1, GLOW, [0, 0, 0], .03, { w: AMBER });
    for (let i = 0; i < 3; i++) K.torn([rnd(-.5, .5) * R, R * .8, rnd(-.4, .4) * len], [rnd(-.4, .4), 0, rnd(-.4, .4)], rnd(1.5, 3), .05); this.whole(); for (const s of [-1, 1]) this.wall(...this.loc(r, f, yaw, s * R, len / 2), ...this.loc(r, f, yaw, s * R, -len / 2), .9); this.wall(...this.loc(r, f, yaw, -R, -len / 2), ...this.loc(r, f, yaw, R, -len / 2), .9); this.bank(...this.loc(r, f, yaw, R * .6, -len * .3), 2, 3, 1.1); }
  tank(r, f, R) { const K = this.at(r, f, rnd(0, 6)); K.ball([0, R + 1.1, 0], R, TANK, 18, 11); K.ring([0, R + 1.1, 0], R + .06, .16, [PI / 2, 0, 0], DARK, 30); K.ring([0, R + 1.1, 0], R + .06, .1, [0, .4, 0], GOLD, 30); for (let i = 0; i < 5; i++) { const a = i * 1.257; K.tube([[C(a) * R * .9, R + 1, S(a) * R * .9], [C(a) * R, -1, S(a) * R]], .2, SHELL, { seg: 5, n: 2 }); } K.cyl([0, R * 2 + 1.3, 0], .5, .8, .7, DARK, [0, 0, 0], 10); K.torn([R * .7, R * 1.8, 0], [1, 0, .2], R, .08); this.whole(); this.solid(r, f, R * 1.05); }
  // big pipe on trestles; points [r, metres above the sand, f]
  pipe(pts, q, legs = 9) { const P = pts.map(([r, y, f]) => [r, this.g(r, f) + y, f]); this.K.tube(P, q, SHELL, { seg: 8, n: P.length * 4 }); for (let i = 0; i + 1 < P.length; i++) { const a = P[i], b = P[i + 1], L = Math.hypot(b[0] - a[0], b[2] - a[2]), yaw = Math.atan2(b[0] - a[0], b[2] - a[2]); if (pts[i][1] < 1 || pts[i + 1][1] < 1) continue; for (let d = legs * .4; d < L; d += legs) { const t = d / L, r = lerp(a[0], b[0], t), f = lerp(a[2], b[2], t), y = lerp(a[1], b[1], t), g = this.g(r, f); this.K.base = this.big.clone().multiply(M4(r, y, f, 0, yaw, 0)); this.K.ring([0, 0, 0], q + .08, .14, [0, 0, 0], GOLD, 16); for (const s of [-1, 1]) this.K.box([s * q * 1.3, (g - y) / 2 - .5, 0], .22, y - g + 1.6, .3, DARK, [0, 0, s * .06], .03); this.K.box([0, -q - .1, 0], q * 3, .2, .4, DARK, [0, 0, 0], .03); this.whole(); this.solid(r, f, q * 1.2); } } const e = P.at(-1); for (let i = 0; i < 4; i++) this.K.torn([e[0] + rnd(-.3, .3), e[1], e[2]], [rnd(-1, 1), .2, rnd(-1, 1)], rnd(1, 3), .06); }
  // cooling stack, its crown ring slipped down one side; s = how many times the 25 m one
  stack(r, f, s = 1, lean = -.06, turn = .3) { const L = this.at(r, f, turn, 0, .02, lean); L.base = L.base.clone().multiply(M4(0, 0, 0, 0, 0, 0, s)); const R = y => 2.0 + 1.5 * ((y - 15) / 16) ** 2, seg = (a0, a1, y0, y1, o) => L.plate((u, v) => { const a = lerp(a0, a1, u), y = lerp(y0, y1, v) + (v > .99 ? brk(u, 3, o) : 0); return V3(C(a) * R(y), y, -S(a) * R(y)); }, 18, 5, .22, { uv: [10 * s, (y1 - y0) * s] });
    seg(0, 6.283, -2, 8, 0); seg(0, 6.283, 8.25, 16, 0); seg(-.6, 3.4, 16.25, 25.5, 3.4); seg(3.6, 5.5, 16.25, 18.5, 1.6); for (const y of [2.2, 8.12, 16.1]) L.ring([0, y, 0], R(y) + .12, .16, [PI / 2, 0, 0], y > 3 ? DARK : GOLD, 34); L.ring([.7, 19.4, 0], 4.3, .20, [PI / 2 + .1, .42, 0], GOLD, 54, 5.6); L.ring([.7, 19.4, 0], 3.8, .08, [PI / 2 + .1, .42, 0], DARK, 44, 5.0); for (let i = 0; i < 6; i++) L.tube([[C(i) * 2.6, 15.6, S(i) * 2.6], [C(i) * 2.3, 20 + i % 3, S(i) * 2.3]], .09 * s, DARK, { seg: 4, n: 2 }); for (let i = 0; i < 5; i++) L.torn([C(i * 1.3) * 2.4, 16.5, S(i * 1.3) * 2.4], [C(i * 1.3), .2, S(i * 1.3)], rnd(3, 7), .08 * s); for (let i = 0; i < 3; i++) L.box([C(.2 + i * 2) * (R(12) + .1), 12, -S(.2 + i * 2) * (R(12) + .1)], .3, .5, .3, GLOW, [0, .2 + i * 2, 0], .05, { w: AMBER });
    this.whole(); this.solid(r, f, 3.9 * s); }
  // shell tower: bands of smooth wall with a dark window slot between, each storey a little more broken; s = scale
  tower(r, f, R, floors, turn, keep, s = 1, lean = 0) { const L = this.at(r, f, turn, 0, rnd(-.03, .03), rnd(-.03, .03) + lean), H = 4.1, rad = y => R * (1 - .010 * y) + (y < 1 ? .5 * (1 - Math.max(0, y)) : 0); L.base = L.base.clone().multiply(M4(0, 0, 0, 0, 0, 0, s));
    for (let i = 0; i < floors; i++) { const y0 = i ? i * H + .05 : -2, y1 = (i + 1) * H - 1.15, n = i < floors - keep ? 1 : 0; const arcs = n ? [[0, 6.283]] : i === floors - 1 ? [[.4, 2.3]] : [[0, 2.9], [3.9, 5.6]];
      for (const [a0, a1] of arcs) { L.plate((u, v) => { const a = lerp(a0, a1, u), y = lerp(y0, y1, v) + (v > .99 && !n ? brk(u, i, 1.5) : 0), q = rad(y); return V3(C(a) * q, y, -S(a) * q); }, Math.ceil((a1 - a0) * 2.8), 2, .18, { uv: [(a1 - a0) * R * .55 * s, (y1 - y0) * .6 * s] });
        if (n || i < floors - 1) { L.plate((u, v) => { const a = lerp(a0, a1, u), q = rad(y1) - .34; return V3(C(a) * q, lerp(y1 - .1, y1 + 1.3, v), -S(a) * q); }, Math.ceil((a1 - a0) * 2.5), 1, .08, { k: PANE, uv: [(a1 - a0) * R * s, s] }); for (let j = 0; j < 9; j++) { const a = j / 9 * 6.283 + .1; if (a < a0 || a > a1) continue; L.box([C(a) * (rad(y1) - .12), y1 + .6, -S(a) * (rad(y1) - .12)], .28, 1.35, .16, SHELL, [0, a, 0], .04); } } }
      L.cyl([0, y1 + .1, 0], rad(y1) - .3, rad(y1) - .3, .24, DARK, [0, 0, 0], 20); L.ring([0, y0 + .35, 0], rad(y0) + .02, .055, [PI / 2, 0, 0], GOLD, 34, n ? 6.283 : arcs[0][1]); if (i === 1 || i === 3) L.box([rad(y0 + 1) + .05, y0 + 1.2, 0], .1, 1.1, .16, GLOW, [0, 0, 0], .04, { w: i > 1 ? CYAN : AMBER });
      if (!n) for (let j = 0; j < 5; j++) { const a = rnd(0, 6.28), q = rad(y0) * .8; L.tube([[C(a) * q, y0 - .5, -S(a) * q], [C(a) * q + rnd(-.3, .3), y0 + rnd(2, 5), -S(a) * q + rnd(-.3, .3)]], .09 * s, DARK, { seg: 4, n: 2 }); L.torn([C(a) * rad(y0), y0 - .1, -S(a) * rad(y0)], [C(a), .1, -S(a)], rnd(2, 5), .06 * s); } }
    this.whole(); this.solid(r, f, R * s + .25); return [r, this.g(r, f) + floors * H * s * .8, f]; }
  // everything drawn so far becomes pieces the camera can skip, plus one rough outline for when you are far away
  *finish(out) { const near = new T.Group(), far = new T.Group(), [m, k] = this.mats; yield* outline(far, this.G, m); yield* outline(far, this.K, k); near.visible = false; out.box.add(near, far); FARS.push({ x: this.A[0], z: this.A[1], range: this.range || this.R + 120, near, far }); yield* pieces(near, this.G, m, this.plot); yield* pieces(near, this.K, k, this.plot); this.G = this.K = null; }
}

/* ---------- speed: pieces and outlines ---------- */
const PIECE = 46;
const part = (P, A, N, D, material) => { const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array(P), 3)); g.setAttribute('aP', new T.BufferAttribute(new Float32Array(A), 4)); g.setAttribute('aId', new T.BufferAttribute(new Float32Array(D), 1)); if (N) g.setAttribute('normal', new T.BufferAttribute(new Float32Array(N), 3)); else g.computeVertexNormals(); return new T.Mesh(g, material); };
// cut a Geo (loose triangles) or a Kit (shared corners) into square plots of the map, so that what is behind you is never drawn
function* pieces(out, o, material, size = PIECE, cast = true) {
  const { p, a, n } = o, d = o.d ?? o.i, f = o.f, plots = new Map(), T3 = f ? f.length : p.length / 3;
  for (let i = 0; i < T3; i += 3) { if (i % 15000 === 0) yield; const v = f ? f[i] * 3 : i * 3, k = Math.floor(p[v] / size) * 4096 + Math.floor(p[v + 2] / size); let l = plots.get(k); if (!l) plots.set(k, l = []); l.push(i); }
  const seen = f && new Int32Array(p.length / 3); let stamp = 0;
  for (const l of plots.values()) { const P = [], A = [], N = n && [], D = [], F = []; const base = stamp + 1; let c = 0;
    const copy = v => { for (let j = 0; j < 3; j++) { P.push(p[v * 3 + j]); if (n) N.push(n[v * 3 + j]); } for (let j = 0; j < 4; j++) A.push(a[v * 4 + j]); D.push(d[v]); return c++; };
    let q = 0; for (const i of l) { if (++q % 9000 === 0) yield; for (let j = 0; j < 3; j++) { if (!f) { copy(i + j); continue; } const v = f[i + j]; if (seen[v] < base) seen[v] = base + copy(v); F.push(seen[v] - base); } } stamp = base + c;
    const m = part(P, A, N, D, material); if (f) m.geometry.setIndex(F); if (cast) m.layers.enable(1); out.add(m); yield; }
}
// the same shape with every corner pulled to a coarse grid: thin wires vanish, big shapes stay, about a tenth of the triangles
function* outline(out, o, material, cell = 1.3) {
  const { p, a } = o, d = o.d ?? o.i, f = o.f, ids = new Map(), at = [], P = [], A = [], D = [], made = new Set(), n = f ? f.length : p.length / 3, c = new Int32Array(p.length / 3), kit = !!f;
  for (let v = 0; v < c.length; v++) { if (v % 9000 === 0) yield; const k = (Math.floor(p[v * 3] / cell) + 1024) * 4194304 + (Math.floor(p[v * 3 + 1] / cell) + 1024) * 2048 + Math.floor(p[v * 3 + 2] / cell) + 1024; let i = ids.get(k); if (i === undefined) { ids.set(k, i = at.length); at.push(v); } c[v] = i; }
  for (let i = 0; i < n; i += 3) { if (i % 9000 === 0) yield; const t = [0, 1, 2].map(j => f ? f[i + j] : i + j), [x, y, z] = t.map(v => c[v]), k = a[t[0] * 4]; if (x === y || y === z || x === z || (kit && (k === FLOOR || k === SAND || k === CABLE || k === BOARD))) continue;
    const q = [x, y, z].sort((m, n) => m - n), key = (q[0] * 65536 + q[1]) * 65536 + q[2]; if (made.has(key)) continue; made.add(key); for (const v of t) { const w = at[c[v]] * 3; P.push(p[w], p[w + 1], p[w + 2]); A.push(a[v * 4], a[v * 4 + 1], a[v * 4 + 2], a[v * 4 + 3]); D.push(d[v]); } }
  if (P.length) out.add(part(P, A, null, D, material));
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
function* hall() {
  yield; const Q = new Site('hall'), K = Q.K, HW = 10, pow = (x, e) => Math.sign(x) * Math.abs(x) ** e;
  yield; const vault = (a, z, o = 0) => { const t = a * PI; return V3(pow(C(t), .72) * (HW + o), -1.6 + (13.4 + o) * pow(S(t), .74), z); };         // a: 0 sunny foot, .5 crown, 1 far foot
  yield; const ribs = 9, bay = 4.25, zOf = i => 17 - i * bay;
  // roof plates, 1 = still there
  yield; const roof = ['1111111', '1011111', '1001111', '1000011', '1101011', '1000111', '0010010', '1000011'];
  yield; roof.forEach((row, i) => { for (let j = 0; j < 7; j++) { const z0 = zOf(i) - .12, z1 = zOf(i + 1) + .12, a0 = j / 7 + .004, a1 = (j + 1) / 7 - .004;
    if (row[j] === '1') { const lo = row[j - 1] === '0' ? .8 : 0, hi = row[j + 1] === '0' ? .8 : 0, bk = roof[i + 1]?.[j] === '0' ? .9 : 0, s = i * 1.3 + j; K.plate((u, v) => vault(lerp(a0, a1, v) + (v < .01 ? -brk(u, s, lo / 18) : v > .99 ? brk(u, s, hi / 18) : 0), lerp(z0, z1, u) - (u > .99 ? brk(v, s, bk) : 0), .12), 4, 4, .16, { uv: [2.6, 2.6] }); }
    else if (j < 4 && (i === 2 || i === 3 || i === 5)) RAY.push([vault(a0, z0), vault(a0, z1), vault(a1, z1), vault(a1, z0)].map(p => p.applyMatrix4(Q.big))); } });
  yield; for (let i = 0; i < ribs; i++) { const z = zOf(i), cut = i === 3 ? [[0, .22], [.55, 1]] : i === 6 ? [[0, .40], [.50, 1]] : i === 8 ? [[0, .30], [.72, 1]] : [[0, 1]];
    for (const [a, b] of cut) { const n = Math.round(14 * (b - a)) + 2, P = o => Array.from({ length: n }, (_, k) => vault(lerp(a, b, k / (n - 1)), z, o)); K.tube(P(-.18), t => .30, i % 2 ? DARK : SHELL, { seg: 6, n: n * 2 }); K.tube(P(-.52), .05, GOLD, { seg: 4, n: n * 2 });
      for (const [e, d] of [[a, 1], [b, -1]]) if (e > .05 && e < .95) { const p = vault(e, z, -.2); for (let k = 0; k < 3; k++) K.torn([p.x + rnd(-.2, .2), p.y, p.z + rnd(-.2, .2)], [rnd(-.5, .5), .1, rnd(-.6, .6)], rnd(1.6, 4), .05); } }
    for (const s of [-1, 1]) { K.tube([[s * 7.6, 9.3, z], [s * 11.4, 6.6, z], [s * 13.3, 1.2, z], [s * 13.6, -1.8, z]], t => .20 + .34 * t, SHELL, { seg: 7, n: 9 }); K.box([s * 13.4, Q.g(s * 13.4, z) + .1, z], 1.7, 1.1, 1.5, DARK, [0, 0, 0], .15); K.ring([s * 13.2, 2.2, z], .56, .05, [PI / 2, 0, 0], GOLD, 14); Q.solid(s * 13.4, z, .95); } }
  yield; for (const s of [-1, 1]) Q.wall(s * 10.1, 16, s * 10.1, -17, .95);
  // front: a fascia with a round-shouldered doorway, 8 m clear; the sunny half has cracked away at the top
  yield; const door = a => { const t = a * PI; return V3(pow(C(t), .5) * 4.4, -1.6 + 8.6 * pow(S(t), .5), 17.5); }, face = (a0, a1, j0, j1) => K.plate((u, v) => { const a = lerp(a0, a1, u) + (u < .01 ? -brk(v, 1, j0) : u > .99 ? brk(v, 4, j1) : 0), p = door(a), q = vault(a, 17, .3); p.lerp(q, v); p.z += .9 * S(v * PI); return p; }, 12, 5, .28, { uv: [9, 5] });
  yield; face(0, .30, 0, .10); face(.44, 1, .12, 0); K.tube(Array.from({ length: 12 }, (_, i) => { const p = door(.44 + .56 * i / 11); p.z += .15; return p; }), .16, GOLD, { seg: 6, n: 22 }); K.tube(Array.from({ length: 7 }, (_, i) => { const p = door(.27 * i / 6); p.z += .15; return p; }), .16, GOLD, { seg: 6, n: 10 });
  yield; for (const s of [-1, 1]) { Q.wall(s * 5.6, 17.6, s * 9.4, 17.4, .95); for (let i = 0; i < 3; i++) K.box([s * 5.5, 2.0 + i * 1.1, 18.45], .16, .75, .1, GLOW, [0, 0, 0], .03, { w: i === 1 && s > 0 ? CYAN : AMBER }); }
  yield; Q.at(5.2, 20.4, .35, -.25, -1.32, .1).plate((u, v) => V3((u - .5) * 3.4, .3 * C((u - .5) * 2.4), lerp(0, 5.2, v) + (v > .99 ? brk(u, 2, .8) : 0)), 6, 3, .2, { uv: [3, 5] });                                      // the door leaf, flat on its face outside
  yield; Q.at(-3.75, 16.6, 0, 0, 0, .06).plate((u, v) => V3((u - .5) * 2.6, lerp(-.6, 6.1, v) + (v > .99 ? brk(u, 5, 1) : 0), .25 * C((u - .5) * 2.4)), 5, 4, .2, { uv: [2.6, 6] }); Q.solid(-4.1, 16.6, 1.0); Q.whole();       // the other, jammed half shut
  yield; { const p = vault(.31, 17); for (let i = 0; i < 6; i++) K.torn([4.4 + i * .5, 7.6 - i * .3, 17.7], [rnd(-.3, .3), .2, .5], rnd(1.4, 4.2), .05); }
  yield; K.cable([-6.4, 8.8, 18], [3.6, 7.5, 18], 1.5, .07); K.cable([-6.4, 8.8, 18], [3.6, 7.5, 18], 2.3, .05);
  // floor, blown sand
  yield; Q.deck(-3.5, 3.5, -4, 18.5, .84); Q.deck(-9, -5.6, -14, 14, .5); Q.deck(5.6, 9, -14, 14, .4); Q.deck(-9, 9, -16.5, -4, .55);
  yield; Q.bank(-1.6, 18.2, 3.6, 4.6, .42, .2); Q.bank(8.2, 3.5, 2.2, 6, 1.7); Q.bank(8.5, -12, 2, 4, 1.2); Q.bank(-8.8, 13, 1.5, 4, .9); Q.bank(-8.8, -6, 1.4, 5, .7); Q.bank(12, 6, 2.4, 9, 1.5); Q.bank(-12.2, 0, 2.6, 12, 1.1); Q.bank(-1, -17, 5, 3, .4);
  // racks: two rows down the nave, some down like dominoes
  yield; const rack = (r, f, yaw, v, rx = 0, rz = 0, y = 0) => { rackFrame(Q.at(r, f, yaw, y, rx, rz), v); Q.whole(); };
  yield; for (const [f, v] of [[12, 1], [9.9, 2], [7.8, 3], [5.7, 5], [3.6, 7], [1.5, 4]]) { rack(-4.6, f, PI / 2 + rnd(-.04, .04), v); Q.solid(-4.6, f, 1.0); }
  yield; for (const [f, v, rz, y] of [[12, 6, 0, 0], [6.4, 1, .1, 0], [4.1, 2, .62, .1], [1.7, 3, .80, .05], [-1.0, 5, .95, 0]]) { rack(4.7, f, -PI / 2, v, 0, -rz, y); Q.solid(4.7, f, 1.05); }
  yield; for (const [r, f, yaw, v] of [[-8.7, 9.2, PI / 2, 2], [-8.7, 6.9, PI / 2, 5], [-8.7, 0.4, PI / 2, 7], [-8.8, -12, PI / 2, 3]]) { rack(r, f, yaw, v); Q.solid(r, f, 1.0); }
  // looms: from the crown down to the racks, along the walls, and torn
  yield; for (const [f, v] of [[12, 1], [7.8, 1], [3.6, 0]]) { const p = vault(.62, f + rnd(-.4, .4), -.4); K.loom([p.x, p.y, p.z], [-4.6, 3.4, f], rnd(-.4, .6), 5, .22, .045); } K.loom([4.5, 10.2, 12.75], [4.7, 3.5, 12], .5, 5, .2, .045);
  yield; for (const [a, sag] of [[.60, 1.3], [.70, 1.0], [.80, .8]]) for (let i = 0; i < 7; i++) { if (rnd() < .22) { const p = vault(a, zOf(i), -.5); K.torn([p.x, p.y, p.z], [.2, 0, -.7], rnd(2, 4), .06); continue; } const p = vault(a, zOf(i), -.5), q = vault(a, zOf(i + 1), -.5); K.loom([p.x, p.y, p.z], [q.x, q.y, q.z], sag * rnd(.5, 1.2), 3, .16, .055); }
  yield; for (const [a, f, L] of [[.45, 8.5, 5], [.52, 4.4, 6.5], [.42, 12.7, 4.5], [.56, 0, 5]]) { const p = vault(a, f, -.4); for (let i = 0; i < 4; i++) K.torn([p.x + rnd(-.3, .3), p.y, p.z + rnd(-.3, .3)], [rnd(-.4, .4), 0, rnd(-.4, .4)], L * rnd(.5, 1), .055); }
  yield; for (const s of [-1]) for (const [y, r] of [[1.6, .16], [2.1, .11], [5.2, .2]]) K.tube([[s * 9.6, y, 16], [s * 9.6, y, 8], [s * 9.5, y + .5, 6.5], [s * 9.5, y + .5, -3], [s * 9.4, y, -5], [s * 9.4, y, -15]], r, SHELL, { seg: 6, n: 14 });
  // roof panels hanging by a wire
  yield; for (const [r, f, y, yaw, rx, rz, L] of [[1.6, 6.4, 5.6, .5, .25, .35, 5.8], [5.4, -4.6, 4.4, -.8, -.2, -.5, 6], [-2.6, 1.0, 6.6, 1.2, .3, .2, 4.8]]) { Q.K.base = Q.big.clone().multiply(M4(r, y, f, rx, yaw, rz)); K.plate((u, v) => V3((u - .5) * 2.2, (v - .5) * 2.6 + brk(u, 3, .5), .25 * C((u - .5) * 2.5)), 5, 4, .1, { uv: [2, 2.6] }); K.torn([.6, -1.1, .2], [.2, 0, .3], 1, .03); Q.whole(); K.cable([r, y + 1.1, f], [r * .95, y + L, f + .3], -.0, .035, { wild: .2 }); K.cable([r + .3, y + 1.0, f], [r * .9, y + L, f - .3], -.0, .025, { wild: .3 }); }
  // the reactor: a cracked well, rods standing in it and its core still hung from the crown
  yield; const RF = -10, B = (o = 0, y = 0, rx = 0, rz = 0) => Q.at(0, RF, o, y, rx, rz), bowl = [[4.75, -1], [4.6, .75], [4.2, 1.15], [3.75, 1.12], [3.45, .75], [3.2, .22], [1.2, .10], [0, .10]].map(q => new T.Vector2(...q));
  yield; for (const [a, w, y, rx, rz] of [[.2, 2.5, 0, 0, 0], [2.85, 1.75, -.12, .05, .03], [4.75, 1.45, .06, -.03, .06]]) B(0, y, rx, rz).add(new T.LatheGeometry(bowl, 14, a, w), SHELL, { uv: [w * 4, 6] });
  yield; B().cyl([0, .16, 0], 3.3, 3.3, .1, DARK, [0, 0, 0], 28); for (const R of [3.05, 2.2, 1.35]) K.ring([0, .25, 0], R, .05, [PI / 2, 0, 0], GOLD, 40, R === 2.2 ? 4.4 : 6.28);
  yield; for (let i = 0; i < 6; i++) { let a = i * 1.05 + .3, P = []; for (let k = 0; k < 5; k++) { P.push([C(a) * (.5 + k * .68), .24, S(a) * (.5 + k * .68)]); a += rnd(-.22, .22); } K.tube(P, t => .085 * (1.1 - t), GLOW, { seg: 4, n: 8, w: CYAN }); }                                          // cracks in the floor of it, still leaking light
  yield; for (let i = 0; i < 7; i++) { const a = i / 7 * 6.283, h = [2.6, 1.2, 3.3, .8, 2.9, 1.9, 1.1][i], t = [0, .1, 0, .3, 0, -.2, 0][i]; K.tube([[C(a) * 1.75, .1, S(a) * 1.75], [C(a) * 1.75 + t * h, h, S(a) * 1.75]], .15, i % 2 ? DARK : SHELL, { seg: 7, n: 2 }); K.ring([C(a) * 1.75 + t * h, h, S(a) * 1.75], .17, .04, [PI / 2, 0, 0], GOLD, 10); }
  yield; K.base = Q.big.clone().multiply(M4(.3, 6.1, RF + .2, .14, 0, -.2)); K.cyl([0, 0, 0], .5, .5, 2.6, GLOW, [0, 0, 0], 16, { w: CYAN }); for (const y of [-1.4, -.5, .5, 1.4]) K.ring([0, y, 0], y * y > 1 ? .72 : .6, .09, [PI / 2, 0, 0], y * y > 1 ? DARK : GOLD, 22); for (let i = 0; i < 5; i++) { const a = i * 1.257; K.tube([[C(a) * .68, -1.5, S(a) * .68], [C(a) * .72, 1.5, S(a) * .72]], .05, DARK, { seg: 5, n: 2 }); } K.lathe([[.0, -2.9], [.25, -2.5], [.62, -1.6], [.72, -1.4]], SHELL, 14); K.lathe([[.75, 1.4], [.9, 1.8], [.6, 2.3], [.3, 2.5], [.25, 3.4]], SHELL, 14); for (let i = 0; i < 5; i++) K.torn([C(i) * .5, 1.7, S(i) * .5], [C(i), 0, S(i)], rnd(1, 2.4), .04);
  yield; Q.whole(); K.ring([0, 10.7, RF], 2.6, .22, [PI / 2, 0, 0], SHELL, 34, 6.283, 6); K.ring([0, 10.45, RF], 2.6, .06, [PI / 2, 0, 0], GOLD, 34); for (const a of [.4, 1.9, 3.3, 5.1]) K.loom([C(a) * 2.5, 10.6, RF + S(a) * 2.5], [.6 + C(a) * .4, 8.6, RF + S(a) * .4], .5, 3, .12, .05); K.loom([-3.4, 1.0, RF + 2.6], [-8.7, 3.2, -12], .9, 4, .15, .06); K.loom([-3.2, 1.0, RF + 3], [-4.6, 3.3, 1.5], 1.2, 4, .15, .05);
  yield; Q.solid(0, RF, 4.6); for (const [r, f, a, L] of [[3.2, -4.4, -.4, 7], [-2.2, 10, .3, 8], [1.8, 13, 3.4, 9], [-3, -4, 1, 6], [2, 16, .4, 9], [-6.6, -9, .2, 8]]) Q.snake(r, f, a, L, rnd(.04, .08));
  yield; Q.scrap(2, 3, 5, 12); Q.scrap(6.5, -2, 3, 7); Q.scrap(1.5, 20, 5, 7);
  // cooling stack beside it, its crown ring slipped down one side: the thing you steer by
  yield; Q.stack(-17.5, -5); { for (const [y, f] of [[5.4, -4], [6.6, -6]]) K.tube([[-15.4, y, f], [-13, y + .7, f], [-10.4, y + .2, f], [-9, y - .3, f]], .42, SHELL, { seg: 9, n: 8 }); Q.bank(-19.5, -4, 4, 6, 1.4); }
  yield; yield* works(Q); return Q;
}

// 2. broken street: towers either side, conduits overhead, a fallen gantry, dead screens and cars
function* street() {
  yield; const Q = new Site('street'), K = Q.K;
  yield; const stone = (...a) => Q.stone(...a), tower = (...a) => Q.tower(...a);
  yield; stone(-10.2, 6.5, 2.7, 27, { slant: .5, n: 3 }); stone(-10.6, -18.5, 3.1, 35, { slant: -.4, n: 4 }); stone(9.8, 20.5, 2.1, 13, { slant: .6, n: 1 }); stone(10, -5, 2.4, 19, { slant: -.6, n: 2 }); stone(-15.5, -4, 2.2, 22, { slant: .3, n: 2 }); stone(16.5, 9, 2.4, 24, { slant: -.5, n: 2 });
  yield; tower(-9.8, 17, 3.9, 5, 2.2, 2); tower(10.4, 10.5, 4.3, 7, 3.4, 2); tower(-10.2, -6.5, 3.7, 4, .4, 2); tower(10.6, -15.5, 4.0, 5, 2.8, 2);
  yield; Q.wall(-11, 23, -15, 24, 1); Q.wall(-10.6, 12, -11.5, 11, 1); Q.wall(11.5, 1.5, 11.5, 3.5, 1.1);
  yield; for (const [r, f, h] of [[-9.4, 11.8, 3.4], [10.6, 3, 4.6], [-9.6, .4, 4.4], [9.6, 16, 2.6], [-10, -12.6, 5], [10.2, -9.9, 3]]) { const s = Math.sign(r); K.base = Q.big.clone().multiply(M4(r, Q.g(r, f), f, 0, s < 0 ? PI / 2 : -PI / 2, 0)); K.plate((u, v) => V3((u - .5) * 5.4, lerp(-1, h - u * f * .06, v) + (v > .99 ? brk(u, f, 1.0) : 0), .5 * C((u - .5) * 2.2)), 8, 3, .2, { uv: [5.4, h] }); K.box([-1, 1.2, .55], 1.3, 2.0, .16, VENT, [0, 0, 0], .05); K.box([1.2, 1.7, .5], .5, .3, .1, GLOW, [0, 0, 0], .04, { w: f > 0 ? AMBER : CYAN }); Q.whole(); Q.wall(r, f - 2, r, f + 2, 1); }     // low broken walls joining them up
  // conduits across the street, one bundle snapped
  yield; const over = (a, b, r, n = 3) => { for (let i = 0; i < n; i++) { const o = i * r * 2.6; K.tube([[a[0], a[1], a[2] + o], [a[0] * .55, a[1] - .5, a[2] + o], [b[0] * .55, b[1] - .5, b[2] + o], [b[0], b[1], b[2] + o]], r, i % 2 ? DARK : SHELL, { seg: 7, n: 10 }); } for (const t of [.3, .5, .7]) K.box([lerp(a[0], b[0], t), lerp(a[1], b[1], t) - .45, lerp(a[2], b[2], t) + r * 2.6], .24, r * 3, r * 9, GOLD, [0, 0, 0], .05); K.loom([a[0], a[1] - .3, a[2]], [b[0], b[1] - .3, b[2]], rnd(1.2, 2.6), 4, .2, .06); };
  yield; over([-7, 8.6, 16], [7, 9.8, 11.4], .24); over([-8, 13.4, 6], [7, 15.6, 9], .30); over([-7.5, 9.4, -5.5], [8.6, 11.2, -5.4], .22); over([-8.6, 17, -17], [7.6, 13.4, -14.6], .28);
  yield; for (const s of [-1, 1]) { K.tube([[s * 8, 6.4, 2.4], [s * 4.6, 6.2, 2.1], [s * 2.2, 5.7, 1.8]], .26, SHELL, { seg: 7, n: 7 }); for (let i = 0; i < 5; i++) K.torn([s * 2.3, 5.7 + rnd(-.1, .1), 1.8 + rnd(-.1, .1)], [-s * .8, .1, rnd(-.3, .3)], rnd(1.4, 3.6), .05); }
  // footbridge between the first two towers: a third of it is missing
  yield; const span = (r0, r1, y, f, j) => { K.plate((u, v) => { const r = lerp(r0, r1, u) + (u > .99 ? brk(v, 2, j) : 0), a = lerp(PI * 1.08, PI * 1.92, v); return V3(r, y + S(a) * 1.0 + .7 + (u * u) * -.35, f + C(a) * 1.5 + r * -.2); }, 7, 6, .16, { uv: [6, 3.4] }); for (const s of [-1, 1]) K.tube([0, .5, .92].map(u => { const r = lerp(r0, r1, u); return [r, y + 1.35 - u * u * .35, f + s * 1.45 + r * -.2]; }), .07, GOLD, { seg: 4, n: 6 }); for (let i = 0; i < 6; i++) K.torn([r1, y + .1, f + rnd(-1, 1) + r1 * -.2], [Math.sign(r1 - r0) * .8, .1, 0], rnd(1.2, 4), .055); };
  yield; span(-7, .6, 12.4, 13.6, 1.4); span(7.4, 4.4, 12.4, 13.6, 1);
  // gantry crane, one leg gone: its beam lies from the right-hand tower down into the sand on the left
  yield; { const a = V3(7.2, 8.2, -9), b = V3(-6.6, -.7, -11.6), n = 9, d = b.clone().sub(a), s = V3(0, .0, .62), u = V3(.35, .62, 0), c = (i, k) => a.clone().addScaledVector(d, i / n).addScaledVector(s, k & 1 ? 1 : -1).addScaledVector(u, k & 2 ? 1 : -1);
    for (let k = 0; k < 4; k++) K.tube([c(0, k), c(n / 2, k), c(n, k)], .12, k < 2 ? SHELL : DARK, { seg: 5, n: 4 }); for (let i = 0; i < n; i++) for (const [p, q] of [[0, 1], [1, 3], [3, 2], [2, 0]]) K.tube([c(i, p), c(i + 1, q)], .06, i % 3 ? DARK : GOLD, { seg: 4, n: 1 }); for (const t of [.25, .5]) { const p = a.clone().addScaledVector(d, t); K.loom([p.x, p.y - .5, p.z], [p.x + .5, p.y - 2.4, p.z + .4], .2, 4, .15, .045); } { const p = a.clone().addScaledVector(d, .34); K.box([p.x, p.y - 1.0, p.z], 1.2, .7, 1.3, SHELL, [0, 0, .5], .12); K.ring([p.x + .2, p.y - 2.5, p.z], .32, .08, [0, .4, 0], GOLD, 16, 4.6); K.cable([p.x, p.y - 1.2, p.z], [p.x + .2, p.y - 2.2, p.z], 0, .04); }
    Q.solid(-6.2, -11.4, 1.3); Q.solid(-4.4, -11.1, 1.0); Q.solid(-3.0, -10.9, .7); Q.bank(-6.2, -11.2, 3, 2.4, .9); }
  // a street tram, sunk to its windows
  yield; { const L = Q.at(3.6, 7.2, .22, -.95, -.05, .10), tr = (a0, a1, v0, v1) => (u, v) => { const q = lerp(v0, v1, v), a = lerp(a0, a1, u), w = Math.pow(S(PI * lerp(.045, .955, q)), .28); return V3(pw(C(a), .55) * 1.35 * w, 1.55 + pw(S(a), .6) * 1.55 * w, lerp(-4.2, 4.2, q)); }, pw = (x, e) => Math.sign(x) * Math.abs(x) ** e;
    L.plate(tr(PI * 1.0, PI * 2.0, 0, 1), 10, 10, .07, { uv: [4, 8] }); L.plate(tr(.62, PI - .62, 0, .62), 8, 8, .07, { uv: [3, 5] }); L.plate(tr(.75, PI - .62, .80, 1), 8, 4, .07, { uv: [3, 1.7] }); L.plate(tr(0, .25, .0, 1), 2, 10, .07, { uv: [.6, 8] }); L.plate(tr(PI - .25, PI, 0, 1), 2, 10, .07, { uv: [.6, 8] }); for (const s of [0, 1]) for (let i = 0; i < 7; i++) if ((i + s * 2) % 5) L.plate(tr(s ? PI - .60 : .27, s ? PI - .27 : .60, i / 7 + .012, (i + 1) / 7 - .012), 2, 2, .04, { k: PANE, uv: [.6, 1] });
    for (let i = 1; i < 7; i++) L.tube([.02, .25, .5, .75, .98].map(u => tr(0, PI, 0, 1)(u, i / 7)), .05, GOLD, { seg: 4, n: 9 }); L.box([0, 2.5, 4.05], .8, .10, .12, GLOW, [-.2, 0, 0], .03, { w: AMBER }); L.loom([.2, 2.9, .9], [.9, 1.2, 1.8], .2, 4, .15, .04); Q.whole(); for (let i = -1; i < 2; i++) Q.solid(3.6 + i * 2.6 * S(.22), 7.2 + i * 2.6, 1.5); Q.bank(5.2, 8.6, 1.9, 5, .9); Q.bank(3, 11.8, 2, 1.6, .45); }
  // dead screens up on the walls and one still ticking
  yield; const sign = (r, y, f, yaw, w, h, rx, rz, live) => { K.base = Q.big.clone().multiply(M4(r, y, f, rx, yaw, rz)); const c = (x0, x1, y0, y1, z) => (u, v) => { const x = lerp(x0, x1, u); return V3(x, lerp(y0, y1, v), z - x * x * .10); }; K.plate(c(-w, w, -h, h, 0), 6, 2, .16, { uv: [w * 2, h * 2] }); K.plate(c(-w * .92, w * .92, -h * .93, h * .93, .10), 6, 2, .04, { k: PANE, uv: [w * 1.2, h * 1.2] }); K.box([0, h + .08, -.05], w * 1.7, .12, .3, GOLD, [0, 0, 0], .04); if (live) for (let i = 0; i < 5; i++) K.box([-w * .3 + (i % 2) * .3, h * (.6 - i * .3), .13], w * (.9 - (i * 3 % 4) * .15), .07, .04, GLOW, [0, 0, 0], .015, { w: CYAN }); K.torn([-w * .8, -h, .1], [0, 0, .5], 1.6, .04); K.torn([w * .5, -h, .1], [.2, 0, .4], 2.4, .05); K.tube([[0, h * .5, -.1], [0, h * .8, -1.2], [0, h, -2.2]], .1, DARK, { seg: 5, n: 4 }); Q.whole(); };
  yield; sign(-5.6, 5.4, 19.4, 1.1, 1.1, 2.0, .02, .05, true); sign(5.5, 6.2, 13.6, -1.0, 1.3, 2.3, .1, -.22, false); sign(-6.0, 6.2, -2.8, 1.0, 1.0, 1.9, .0, .34, false); sign(6.4, 6.6, -18.4, -1.0, 1.2, 2.2, 0, .06, true); K.cable([-5.7, 8.2, -2.6], [-7.4, 9.4, -3.6], .2, .05);
  yield; Q.lamp(-5.4, 21.5, .1, .10); Q.lamp(5.6, 3.2, PI, .16, CYAN); Q.lamp(-5.3, 3.4, 0, -.12); Q.lamp(-5.2, -16.4, .2, .06, CYAN); Q.lamp(5.9, 20.4, 3.0, -.22);
  yield; Q.deck(-5.75, 5.75, -21, 23, .66); Q.bank(-6.4, 7, 2, 5, .9); Q.bank(6.4, -3.5, 1.9, 5, .8); Q.bank(-6.6, -17, 2, 4, 1); Q.bank(6.4, 18, 2, 4, .8); Q.bank(-1, 23, 4.4, 2.4, .35); Q.bank(1, -7, 3.6, 2, .30);
  yield; for (const [r, f, a, L] of [[-3, 20, 3.4, 12], [2, 2, 2.9, 12], [-4.6, 4, 3, 9], [4.8, -8, 3.4, 9], [-1, -13, 3.1, 7]]) Q.snake(r, f, a, L, rnd(.05, .1)); Q.scrap(0, 14, 5, 9); Q.scrap(0, -4, 5, 9); Q.scrap(-2, -16, 4, 6);
  yield; yield* blocks(Q); return Q;
}

// 3. relay yard: a ring of leaning tusk pylons round a piece of the floating city that came down on them
function* yard() {
  yield; const Q = new Site('yard'), K = Q.K, G = Q.G, tops = [];
  // tusk: rooted off the ring, bowed inward, coil stack and split tip
  yield; const tusk = (a, R, H, bow, side, cut) => { const r = S(a) * R, f = C(a) * R, y = Q.g(r, f), p = t => V3(r - S(a) * bow * t * t * R * .55 + C(a) * side * t * t * 5, y - 2 + (H + 2) * t * (1 - .10 * t * bow), f - C(a) * bow * t * t * R * .55 - S(a) * side * t * t * 5), P = Array.from({ length: 9 }, (_, i) => p(i / 8 * cut)), w = t => (1.05 - .88 * t * cut) * (H / 20) ** .5;
    K.tube(P, w, SHELL, { seg: 10, n: 18 }); K.tube(P.map((q, i) => { const t = w(i / 8) + .05; return [q.x - S(a) * t, q.y, q.z - C(a) * t]; }), .07, GOLD, { seg: 4, n: 14 }); for (const k of [.18, .34]) if (k < cut) { const q = p(k); K.ring([q.x, q.y, q.z], w(k / cut) + .10, .13, [PI / 2, 0, 0], DARK, 22); }
    Q.at(r, f, a).lathe([[2.1, -.8], [2.0, .15], [1.5, .6], [1.25, 1.5]], SHELL, 20); K.ring([0, .55, 0], 1.62, .07, [PI / 2, 0, 0], GOLD, 28); for (const s of [-1, 1]) K.box([s * .5, 1.0, -1.35], .22, .5, .12, GLOW, [-.3, 0, 0], .04, { w: s > 0 ? AMBER : CYAN }); Q.whole(); Q.solid(r, f, 1.75); Q.bank(r + S(a) * 1.6, f + C(a) * 1.6, 2.8, 3.6, .9, a);
    const e = p(cut), d = p(cut).sub(p(cut - .06)).normalize(), qn = new T.Quaternion().setFromUnitVectors(V3(0, 1, 0), d);
    if (cut === 1) { const m = Q.big.clone().multiply(new T.Matrix4().makeRotationFromQuaternion(qn).setPosition(p(.80))); K.base = m; for (let i = 0; i < 5; i++) K.ring([0, i * .62 - 1.2, 0], 1.15 - i * .10, .17, [PI / 2 + (i === 3 ? .2 : 0), 0, 0], i % 2 ? DARK : GOLD, 26); for (const g of [0, 2.1, 4.2]) K.tube([[C(g) * 1.1, -1.4, S(g) * 1.1], [C(g) * .72, 1.5, S(g) * .72]], .06, DARK, { seg: 4, n: 2 });
      K.base = Q.big.clone().multiply(new T.Matrix4().makeRotationFromQuaternion(qn).setPosition(e)); for (const s of [-1, 1]) K.tube([[0, -.4, 0], [s * .8, .3, 0], [s * 1.0, 1.4, 0], [s * .75, 2.6, 0]], t => .20 - .14 * t, SHELL, { seg: 6, n: 8 }); K.ball([0, 1.1, 0], .3, GLOW, 12, 8, { w: AMBER }); K.ring([0, 1.1, 0], .46, .05, [0, 0, 0], GOLD, 20); Q.whole(); }
    else for (let i = 0; i < 6; i++) K.torn([e.x + rnd(-.2, .2), e.y, e.z + rnd(-.2, .2)], [rnd(-.6, .6), .3, rnd(-.6, .6)], rnd(2, 5), .07);
    tops.push(cut === 1 ? p(.88) : e); return p; };
  yield; tusk(.42, 18, 17, .5, .2, 1); tusk(1.30, 18.5, 23, .75, -.5, 1); tusk(2.45, 19, 26, .55, .3, 1); tusk(-2.55, 19, 20, .8, .5, .55); tusk(-1.62, 18.5, 25, .60, -.7, 1); tusk(-.62, 18, 15, .6, .4, 1);
  // the top of the snapped one, lying where it fell
  yield; { const L = Q.at(-9.2, -5.4, -.9, 0, 0, 0); L.tube([[0, .45, -4.4], [.3, .75, -1.6], [.2, .7, 1.4], [-.8, .35, 4.2]], t => .62 - .45 * t, SHELL, { seg: 10, n: 14 }); for (let i = 0; i < 4; i++) L.ring([.15 - i * .12, .72 - i * .04, 1.0 + i * .6], .92 - i * .1, .15, [0, -.2, 0], i % 2 ? DARK : GOLD, 24); for (let i = 0; i < 6; i++) L.torn([rnd(-.3, .3), .5, -4.4], [rnd(-.4, .4), .5, -.8], rnd(1, 2.6), .06); Q.whole(); for (let i = -2; i < 3; i++) Q.solid(-9.2 + S(-.9) * i * 1.9, -5.4 + C(-.9) * i * 1.9, 1.0); Q.bank(-10.4, -4.4, 2, 4, .6, -.9); }
  // lines from tusk to tusk; two have come down
  yield; for (const [i, j, s] of [[0, 1, 3.5], [1, 2, 4.5], [4, 5, 4], [5, 0, 2.6]]) { const a = tops[i], b = tops[j]; K.loom([a.x, a.y, a.z], [b.x, b.y, b.z], s, 4, .3, .08); }
  yield; for (const [i, r, f] of [[2, 5, -5], [4, -8, 1.5]]) { const t = tops[i], e = V3(r, Q.g(r, f) + .08, f); K.loom([t.x, t.y, t.z], [e.x, e.y, e.z], 3.2, 3, .3, .08); Q.snake(r, f, i, 8, .08); }
  // big induction coils: three on their sides half under, one upright and split
  yield; const coil = (r, f, yaw, R, n, y, rz = 0) => { const L = Q.at(r, f, yaw, y, 0, rz); for (let i = 0; i < n; i++) L.ring([0, 0, (i - (n - 1) / 2) * .62], R * (i === 2 ? 1.05 : 1), .25, [i === n - 1 ? .12 : 0, 0, 0], i % 3 === 1 ? DARK : GOLD, 34, i === 1 ? 5.2 : 6.283, 6); L.cyl([0, 0, 0], R * .42, R * .42, n * .62 + 1.6, SHELL, [PI / 2, 0, 0], 18); for (const s of [-1, 1]) { L.cyl([0, 0, s * (n * .31 + .5)], R * .8, R * .7, .2, DARK, [s * PI / 2, 0, 0], 20); L.ring([0, 0, s * (n * .31 + .62)], R * .5, .06, [0, 0, 0], GOLD, 22); L.ball([0, 0, s * (n * .31 + .75)], R * .16, GLOW, 10, 7, { w: s > 0 ? AMBER : CYAN }); } for (let i = 0; i < 4; i++) L.torn([R * .8 * C(i), R * .8 * S(i), n * .31 + .5], [C(i), .2, .8], rnd(1.2, 2.8), .06); Q.whole(); for (const s of [-1, 0, 1]) Q.solid(r + S(yaw) * s * n * .24, f + C(yaw) * s * n * .24, R * .92); Q.bank(r + R * .7, f, R, n * .5, .8, yaw); };
  yield; coil(8.6, 12.4, .5, 1.9, 6, .9); coil(-11.6, 10.4, -.7, 1.7, 5, .8, .1); coil(13.2, -1.6, 1.4, 2.2, 6, 1.0);
  // insulator stacks and a control desk
  yield; for (const [r, f, h, t] of [[-4.2, -14, 4.6, .05], [-6.4, -13.2, 3.6, -.12], [-13.5, 2.6, 4.2, .14], [6.6, 5.0, 3.2, -.2]]) { const L = Q.at(r, f, 0, 0, t, t * .6); L.cyl([0, h / 2 - .4, 0], .24, .24, h + .8, DARK, [0, 0, 0], 10); for (let i = 0; i < h / .42; i++) L.lathe([[.24, .3 + i * .42], [.62 - (i % 2) * .14, .36 + i * .42], [.24, .52 + i * .42]], i % 4 === 3 ? GOLD : SHELL, 14); L.ball([0, h + .3, 0], .26, GOLD, 10, 7); L.torn([0, h + .3, 0], [.6, .2, .4], 2.2, .05); Q.whole(); Q.solid(r, f, .65); }
  yield; { const L = Q.at(3.8, 2.2, -.5, 0, .04, -.05); L.lathe([[1.5, -.4], [1.48, .1], [1.2, .25]], SHELL, 22); L.plate((u, v) => { const a = lerp(.35, PI - .35, u); return V3(C(a) * (1.35 - v * .3), .2 + v * .95, -S(a) * (1.1 - v * .35)); }, 10, 3, .1, { uv: [3, 1] }); L.plate((u, v) => { const a = lerp(.35, PI - .35, u), q = lerp(1.18, .55, v); return V3(C(a) * q, 1.22 - v * .28, -S(a) * q * .85); }, 10, 2, .07, { k: BOARD, uv: [2.6, .7] }); for (let i = 0; i < 4; i++) { const a = .7 + i * .55; L.box([C(a) * .9, 1.18, -S(a) * .76], .26, .05, .16, i === 2 ? GLOW : LENS, [.35, 0, 0], .015, { w: CYAN }); } L.loom([.4, .9, -.6], [1.3, .05, .9], .1, 4, .1, .035); Q.whole(); Q.solid(3.8, 2.2, 1.2); }
  // the way in: two short horns with lamps, 6 m apart
  yield; for (const s of [-1, 1]) { const L = Q.at(s * 4.4, 17.4, 0, 0, 0, s * .06); L.lathe([[1.0, -.6], [.95, .15], [.6, .5]], SHELL, 14); L.tube([[0, 0, 0], [s * .5, 2.4, 0], [s * .1, 4.9, 0], [-s * 1.5, 6.7, 0]], t => .5 - .4 * t, SHELL, { seg: 9, n: 12 }); L.tube([[-s * .4, .5, .2], [s * .12, 2.4, .2], [-s * .2, 4.8, .2], [-s * 1.4, 6.5, .1]], .05, GOLD, { seg: 4, n: 10 }); L.ball([-s * 1.6, 6.5, 0], .26, GLOW, 10, 7, { w: AMBER }); L.torn([-s * 1.2, 6.3, 0], [0, 0, .4], s > 0 ? 3.4 : 2, .05); Q.whole(); Q.solid(s * 4.4, 17.4, .85); }
  yield; K.cable([-3, 6.6, 17.4], [1.2, 3.2, 17.7], .6, .06);
  yield; Q.deck(-2.4, 2.4, 4, 19, .74); Q.deck(-7, 4.8, -4, 5, .42);
  // the piece of the floating city, tip down in the sand, its gold halo snapped round it
  yield; const piece = (m, sc = 1) => { const t = new Geo(); fang(t, 0, 0, 0, 2.7, 15, { k: 1, n: 5 }); for (const [x, z, w, L] of [[-2.9, .5, 1.5, 8], [2.7, .2, 1.5, 7.4], [.8, -2.4, 1.7, 7], [-1, 2.3, 1.2, 6]]) fang(t, x, 1.2, z, w, L, { n: 2, k: 1 }); for (let i = 0; i < 15; i++) { const x = rnd(-4.4, 4.4), z = rnd(-2.4, 2.4), h = rnd(.6, 3.2) * (1.2 - Math.abs(x) / 5.5); block(t, x, 1 + h * .6, z, [rnd(.6, 1.4), h, rnd(.6, 1.2)], { yaw: rnd(-.12, .12), bev: 3, chip: .2, k: i % 3 ? 1 : 0 }); } for (let i = 0; i < 9; i++) block(t, 4.4 + i * 1.15, .6 - i * .06, rnd(-.2, .2), [.75, .28 + rnd(0, .15), 1.1 - i * .07], { yaw: rnd(-.06, .06), bev: 3, chip: .25, k: i % 2 }); for (const [x, y] of [[6.4, .2], [9.5, 0], [13.2, -.1]]) fang(t, x, y, 0, .6, rnd(2.4, 4), { n: 2 }); for (let i = 0; i < 6; i++) block(t, rnd(-3.5, 3.5), rnd(.2, 1.6), 2.6, [.09, .09, .09], { k: 7, bev: 0 }); mastTop(t, -1.5, 3.6, 0, .32, 4);
    const M = Q.big.clone().multiply(m), v = V3(0, 0, 0); for (let i = 0; i < t.p.length; i += 3) { v.fromArray(t.p, i).applyMatrix4(M); G.p.push(v.x, v.y, v.z); } for (const q of t.a) G.a.push(q); for (const q of t.i) G.i.push(q);
    K.base = M; K.ring([0, -3.2, 0], 6.6, .17, [PI / 2 + .12, 0, .5], GOLD, 80, 4.9, 6); K.ring([0, -5.4, 0], 4.6, .11, [PI / 2 - .08, 0, 2], GOLD, 60, 5.2, 5); for (let i = 0; i < 12; i++) K.torn([rnd(-3.6, 3.6), rnd(-1.4, .6), rnd(-2, 2)], [rnd(-.5, .5), .2, rnd(-.5, .5)], rnd(2, 6), .08 * sc); Q.whole(); };
  yield; { piece(M4(3.4, 8.8, -10.2, .30, .5, -.50)); for (const [r, f, h] of [[-1.7, -14.4, 2.4], [-.6, -13, 2.3], [.4, -12, 2]]) Q.solid(r, f, h); Q.bank(-1, -13.4, 7, 6.4, 1.7); Q.bank(-4, -17, 6, 4, 1.4);
    for (const [r, f, q] of [[4.6, -8.4, 1.1], [-5.6, -9.6, .9], [2.6, -6.6, .6], [6.4, -13, 1.4], [-3.4, -7.4, .5], [6.8, -7.4, .45]]) rock(G, ...Q.xz(r, f), q, { k: 1 }); }
  yield; for (const [r, f, a, L] of [[7, 11, 3.6, 12], [-10, 9, 2.2, 11], [3.6, 1, 3.4, 9], [11.5, -2, -1.9, 9], [-5, -12, .2, 8]]) Q.snake(r, f, a, L, rnd(.06, .12)); Q.scrap(0, 0, 9, 16); Q.scrap(1, -8, 6, 8);
  yield; yield* field(Q, piece); return Q;
}

// the works round the hall: gate, sheds, tanks, and two great stacks you can steer by from the crash
function* works(Q) {
  yield; const K = Q.K;
  yield; Q.stack(35, -30, 2.3, -.05, .9); Q.stack(17, -52, 1.75, .07, 2.4);
  // the gate and the yard in front
  yield; Q.arch(0, 55, 9.5, -.25, 2.25, 0, 1.7, 2.0, { taper: t => 1.2 - t * .35, n: 15 }); Q.stone(-15, 56, 2.6, 25, { slant: .6, n: 2 }); Q.stone(16, 57, 2.2, 13, { slant: -.5, n: 1 }); Q.wire([-15, Q.g(-15, 56) + 20, 56], [6, Q.g(0, 55) + 8, 55], 3, 3); Q.pave([[0, 66], [0, 24]], 9, .62);
  yield; for (const [r, f, l, c] of [[-6.5, 48, .08, AMBER], [6.5, 41, -.14, CYAN], [-6.5, 34, .2, AMBER], [6.5, 27, .05, AMBER]]) Q.lamp(r, f, r > 0 ? PI : 0, l, c);
  // travelling crane, its hook still loaded
  yield; { const y = Q.g(0, 37) + 13; for (const s of [-1, 1]) { for (const d of [-2.6, 2.6]) K.tube([[s * 17, y, 37 + d * .4], [s * 18.5, Q.g(s * 18, 37) - 1, 37 + d]], .42, SHELL, { seg: 6, n: 2 }); K.box([s * 18.4, Q.g(s * 18, 37) + .5, 37], 1.6, 1.4, 7, DARK, [0, 0, 0], .15); for (let j = 1; j < 5; j++) K.tube([[s * 18.2, y - j * 2.6, 36], [s * 18.2, y - j * 2.6 - 1.6, 38.2]], .1, GOLD, { seg: 4, n: 1 }); Q.wall(s * 18.4, 34, s * 18.4, 40, .9); }
    for (const d of [-1, 1]) K.box([0, y + .4, 37 + d], 36, 1.5, .4, SHELL, [0, 0, .015], .05); for (let i = 0; i < 12; i++) K.tube([[-17 + i * 3, y, 36], [-14 + i * 3, y, 38]], .12, DARK, { seg: 4, n: 1 }); K.box([5, y + 1.6, 37], 3.4, 1.7, 3, SHELL, [0, 0, 0], .2); K.box([5, y + 1.6, 38.55], 2.2, .8, .1, PANE, [0, 0, 0], .02); for (const d of [-.3, .3]) K.cable([5 + d, y, 37], [6 + d, y - 6.2, 37.4], 0, .06); K.box([6, y - 7.4, 37.4], 3.4, 2.2, 2.6, SHELL, [.05, .3, .16], .2); K.ring([6, y - 6, 37.4], .5, .12, [0, 0, 0], GOLD, 14); for (const r of [-12, -4, 11]) K.torn([r, y - .3, 37], [.2, 0, .3], rnd(2, 5), .06); }
  // store sheds on the sunny side, pump house, control room and store on the other
  yield; Q.shed(38, 2, -PI / 2, 4.6, ['1111', '1011', '1101', '0111']); Q.shed(40, 16, -PI / 2, 4.6, ['1001', '1111', '1110', '1111', '0111']); Q.shed(37, 30, -PI / 2, 4.6, ['1111', '1101', '1001']);
  yield; Q.house(-37, 25, 17, 13, 6.2, 0, { doors: [[1, .5], [0, .3]], hurt: 0 }); Q.house(-42, 0, 15, 15, 8.4, 0, { doors: [[1, .5], [2, .5]], hurt: 3 }); Q.house(-36, -30, 19, 13, 5.6, 0, { doors: [[0, .6], [1, .5]], hurt: 2 }); Q.flats(-56, -14, 10, 14, 20); Q.flats(-55, 15, 9, 12, 13); Q.flats(57, -14, 10, 12, 16);
  yield; Q.stone(-24, 44, 2.4, 19, { slant: -.6, n: 2 }); Q.stone(-55, 38, 2.8, 27, { slant: .5, n: 3 }); Q.stone(56, 40, 2.6, 21, { slant: .4, n: 2 });
  // coolant tanks behind the hall, pipes over everything
  yield; Q.tank(-20, -42, 4.2); Q.tank(-9, -47, 3.6); Q.tank(-30, -52, 3.2); Q.tank(1, -40, 3); K.ring([-14, Q.g(-14, -45) + .6, -45], 13, .22, [PI / 2, .03, 0], GOLD, 60, 4.8);
  yield; Q.pipe([[28, 7, -24], [17, 7.5, -20], [12, 8, -12]], .7); Q.pipe([[31, 6, -20], [29, 6, 4], [28, 5.5, 34]], .55); Q.pipe([[-20, 5.5, -36], [-24, 5.5, -10], [-25, 5.5, 12], [-28, 5, 22]], .6); Q.pipe([[-24.5, 5.5, 12], [-25, 5, 30], [-22, 1.2, 40]], .45); Q.pipe([[4, 5, -38], [14, 6, -44]], .5);
  yield; for (const [r, f, y] of [[-3.5, 30, .3], [4, 45, -.4], [21, 8, 1.4], [22, 24, 1.7], [-21, 15, 1.5], [-20, -20, .2], [12, -28, .8], [-28, 10, .1], [-2, -30, .5]]) Q.cover(r, f, y); for (const [r, f, y] of [[12, 30, .3], [13.6, 30.6, .9], [22, 1, .2], [-30, 17, .5], [-29, -20, .3], [23, 15, .7], [9, 48, .2]]) Q.crate(r, f, y, rnd(1.2, 1.9));
  yield; for (const [r, f, q, n] of [[24, 40, 6, 7], [-45, -44, 8, 8], [45, -48, 9, 9], [6, -30, 4, 5]]) Q.rubble(r, f, q, n, 1.8); for (const [r, f, a, L] of [[10, 26, 1.2, 14], [-16, 24, 4.4, 14], [20, -12, .3, 14], [-24, -28, 2.6, 12]]) Q.snake(r, f, a, L, .1); Q.scrap(-14, 28, 7, 8); Q.scrap(22, 12, 7, 8);
}
// the streets round the first one: cross streets, back lanes, a square, and one tower that never quite fell
function* blocks(Q) {
  yield; const K = Q.K, needle = Q.tower(-33, -45, 3.7, 9, .9, 3, 2.35, -.07), T1 = Q.tower(15, 38, 4.2, 9, 1.2, 3, 1.35, .04), T2 = Q.tower(-15, 47, 3.6, 6, 2.9, 2, 1.1), T3 = Q.tower(15, -39, 3.9, 6, .2, 3, 1.2), T4 = Q.tower(44, -18, 4, 7, 2, 2, 1.25);
  // houses you can go into
  yield; Q.house(14, 55, 14, 12, 6, 0, { doors: [[3, .5], [2, .3]], hurt: 1 }); Q.house(38, 11, 18, 15, 6.4, 0, { doors: [[3, .5], [0, .7]], hurt: 2 }); Q.house(33, -5.5, 13, 10, 9.5, 0, { doors: [[3, .5]], hurt: 1 }); Q.house(39, 44, 17, 14, 8.6, 0, { doors: [[3, .4], [2, .6]], hurt: 0 });
  yield; Q.house(-16, -44, 12, 14, 6.2, 0, { doors: [[1, .5], [0, .5]], hurt: 2 }); Q.house(15, -54, 14, 12, 7.2, 0, { doors: [[3, .5]], hurt: 2 }); Q.house(39, -46, 18, 15, 6, 0, { doors: [[0, .4], [3, .5]], hurt: 1 }); Q.house(-41, 46, 17, 13, 6.4, 0, { doors: [[1, .5], [2, .4]], hurt: 3 }); Q.house(-24, 14, 9, 13, 5.6, 0, { doors: [[3, .5]], hurt: 1 });
  yield; Q.flats(58, 8, 9, 16, 24); Q.flats(57, -36, 10, 13, 17); Q.flats(-61, 18, 9, 15, 22); Q.flats(-60, -22, 10, 13, 15); Q.flats(-22, 60, 13, 8, 18); Q.flats(58, 47, 10, 13, 13);
  yield; Q.stone(25.5, 30, 3.9, 47, { slant: .5, n: 5, taper: .1 }); Q.stone(-27, 36.5, 2.4, 25, { slant: -.5, n: 2 }); Q.stone(-57, -2, 2.6, 30, { slant: .4, n: 3 }); Q.stone(28, -36, 2.2, 21, { slant: -.6, n: 2 });
  // the square: a dry basin with a broken colonnade, where the condensers stand
  yield; { const c = Q.xz(-41, 5); colonnade(Q.G, ...c, Q.turn(PI / 2), 6, 7.2, .95); const L = Q.at(-41, -14, 0); L.lathe([[4.6, -1], [4.5, .6], [4.1, .75], [3.9, .2], [.8, .1], [.7, 2.4], [1.5, 2.8], [1.3, 3]], SHELL, 26); L.ring([0, .72, 0], 4.3, .08, [PI / 2, 0, 0], GOLD, 40, 5.2); L.torn([0, 3, 0], [.5, .4, .2], 2, .06); Q.whole(); Q.solid(-41, -14, 4.5); }
  // paving and lines overhead
  yield; Q.pave([[-54, 30], [-8, 30]], 7.5, .6); Q.pave([[8, 28], [56, 27]], 7.5, .6); Q.pave([[-26, -29], [54, -29]], 7.5, .55); Q.deck(-5, 5, 24, 62, .5); Q.deck(-5, 5, -60, -23, .45); Q.pave([[-27, 24], [-27, -24]], 4.5, .5); Q.pave([[26, 22], [26, -24]], 4.5, .5);
  yield; Q.wire([needle[0], needle[1] * .82, needle[2]], [-10.6, Q.g(-10, -18) + 32, -18.5], 9, 4, .13); Q.wire([needle[0] + 6, needle[1] * .5, needle[2]], [12, T3[1] * .8, T3[2]], 5, 3, .11); Q.wire([T1[0], T1[1] * .8, T1[2]], [T2[0], T2[1] * .9, T2[2]], 4, 4, .1); Q.wire([25, Q.g(25, 30) + 38, 30], [T4[0], T4[1] * .8, T4[2]], 9, 3, .11); Q.wire([25, Q.g(25, 30) + 26, 30], [39, Q.g(39, 44) + 9, 40], 2, 3, .08); Q.wire([-57, Q.g(-57, -2) + 22, -2], [-26, Q.g(-24, 14) + 6, 14], 5, 3, .08);
  yield; Q.pipe([[27, 6.5, 24], [27, 6.5, 2], [26, 6.5, -22], [20, 6, -30]], .5, 10); Q.pipe([[-22, 5.6, 24], [-21.5, 5.6, -4], [-24, 5, -22]], .5, 10);
  // sky bridge from the needle, broken half way
  yield; { const y = needle[1] * .36; K.plate((u, v) => { const r = -26 + u * 17 + (u > .99 ? brk(v, 2, 2.4) : 0), a = lerp(PI * 1.05, PI * 1.95, v); return V3(r, y + S(a) * 1.7 + 1 - u * u * 1.4, -44 + C(a) * 2.4); }, 8, 6, .24, { uv: [17, 5] }); for (const s of [-1, 1]) K.tube([[-26, y + 2, -44 + s * 2.3], [-18, y + 1.6, -44 + s * 2.3], [-10, y + .7, -44 + s * 2.3]], .12, GOLD, { seg: 4, n: 6 }); for (let i = 0; i < 7; i++) K.torn([-9.5, y, -44 + rnd(-1.8, 1.8)], [.8, .1, 0], rnd(2, 7), .08); }
  yield; for (const [r, f, l, c] of [[-6, 38, .1, AMBER], [6, 50, -.1, CYAN], [-20, 25.5, .2, AMBER], [36, 32, .1, CYAN], [6, -25, .12, AMBER], [30, -24.5, -.2, AMBER], [-6, -38, .1, CYAN], [-31, -23, .15, AMBER], [-50, 25.5, .1, CYAN]]) Q.lamp(r, f, r > 0 ? PI : 0, l, c);
  yield; for (const [r, f, y] of [[-2, 33, .3], [3, 44, -.2], [20, 27, 1.4], [44, 29, 1.7], [-16, 32, 1.4], [-38, 29, 1.7], [2, -28, .1], [22, -29, 1.5], [46, -31, 1.6], [-2, -44, .3], [-27, -8, .1], [27, 8, .2], [-47, -5, .5], [27, -14, -.2]]) Q.cover(r, f, y); for (const [r, f, y] of [[31, 23, .3], [32.6, 23.4, .8], [-12, 36, .2], [-29, 6, .5], [23, -20, .4], [-5, -57, .2], [6, 60, .8], [47, 38, .3]]) Q.crate(r, f, y, rnd(1.2, 1.9));
  yield; for (const [r, f, a, L] of [[-10, 29, 4.4, 16], [18, 28, 1.7, 18], [10, -28, 1.4, 16], [0, 40, .2, 14], [0, -36, 3, 14]]) Q.snake(r, f, a, L, .09); for (const [r, f] of [[0, 38], [30, 28], [-34, 30], [28, -29], [0, -48], [-27, 0]]) Q.scrap(r, f, 6, 6); for (const [r, f, q, n] of [[-48, 32, 5, 6], [50, 27, 5, 6], [50, -28, 6, 6], [-50, -52, 8, 8]]) Q.rubble(r, f, q, n, 1.8);
}
// the wider yard: the great dish, a second and far bigger piece of the city in its own furrow, and rows of dead transformers
function* field(Q, piece) {
  yield; const K = Q.K, big = (r, f, R, yaw, pit, up) => { const [x, z] = Q.xz(r, f); dish(Q.G, x, height(x, z) + up, z, R, Q.turn(yaw), pit); };
  yield; piece(M4(33, 21, -36, .24, -.4, .42, 2.5), 2.5); for (const [r, f, q] of [[24, -38, 5.5], [29, -33, 5], [20, -44, 4.5], [27, -43, 4.5]]) Q.solid(r, f, q); Q.bank(24, -40, 15, 11, 3.4); Q.bank(38, -46, 11, 8, 2.4); for (let i = 0; i < 6; i++) { Q.bank(44 + i * 3, -26 + i * 7, 4, 6, 1.7 - i * .2, .4); Q.rubble(38 + i * 3.4, -26 + i * 8, 5, 4, 2.4 - i * .25); }
  yield; { const y = Q.g(33, -36); K.ring([31, y + 13, -37], 21, .55, [.16, .5, 0], GOLD, 120, 5.3, 6); K.ring([31, y + 13, -37], 19.2, .22, [.16, .5, .4], DARK, 90, 4.6, 5); }      // its halo, standing on edge
  // the great dish on its broken neck
  yield; big(-35, -22, 17, 2.5, -.62, 19); { const g = Q.g(-35, -22); for (const [x, z] of [[-6, -4], [6, -4], [0, 7]]) K.tube([[-35 + x, g - 1, -22 + z], [-35 + x * .5, g + 8, -22 + z * .5], [-35, g + 16, -22]], t => 1.1 - .5 * t, SHELL, { seg: 8, n: 6 }); K.lathe([[0, 0], [0, 0]], DARK, 3); Q.at(-35, -22).lathe([[7.5, -1], [7.4, .5], [6.6, .9], [3, 1.1], [2.4, 4]], SHELL, 26); K.ring([0, .8, 0], 6.9, .14, [PI / 2, 0, 0], GOLD, 44); Q.whole(); Q.solid(-35, -22, 7.2); K.box([-35, g + 14, -22], 5, 3, 5, DARK, [.2, .3, .1], .3); }
  yield; big(-20, 47, 8, -.5, -.5, 6); Q.solid(-20, 47, 4.6); big(49, 22, 9.5, -1.4, -.75, 7); Q.solid(49, 22, 5.4); Q.bank(50, 24, 7, 6, 1.6);
  // the relay spire: three stacked rings on a leaning needle, the mark you steer by
  yield; { const g = Q.g(-6, -50), at = t => V3(-6 + t * t * 7, g - 2 + t * 80, -50 + t * 2); K.tube(Array.from({ length: 9 }, (_, i) => at(i / 8)), t => 3.4 * (1 - t) ** 1.3 + .45, SHELL, { seg: 7, n: 16 }); Q.at(-6, -50).lathe([[6.4, -1], [6.2, .5], [5, 1], [3.6, 3.4]], SHELL, 24); K.ring([0, .8, 0], 5.6, .14, [PI / 2, 0, 0], GOLD, 40); Q.whole(); Q.solid(-6, -50, 5.8);
    for (const [t, R, w, tip, open] of [[.56, 9, .8, .10, 6.283], [.74, 12.5, 1.0, -.12, 4.9], [.89, 7, .7, .24, 5.7]]) { const p = at(t); K.ring([p.x, p.y, p.z], R, w, [PI / 2 + tip, tip, 0], GOLD, 50, open, 6); for (let i = 0; i < 4; i++) { const a = i * 1.571 + t * 9; K.tube([[p.x, p.y + 1.5, p.z], [p.x + C(a) * R, p.y + S(a) * R * -tip, p.z + S(a) * R]], .3, DARK, { seg: 4, n: 1 }); K.torn([p.x + C(a) * R, p.y, p.z + S(a) * R], [C(a), .1, S(a)], rnd(5, 11), .14); } } const e = at(1); K.ball([e.x, e.y, e.z], 1.5, GLOW, 12, 8, { w: AMBER }); }
  // transformers in rows, with walks between them
  yield; for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) { if (i === 1 && j === 2) continue; const r = 27 + i * 8.6, f = 1 + j * 8.4, L = Q.at(r, f, 0, 0, rnd(-.05, .05), i === 2 && j === 1 ? .3 : rnd(-.04, .04)); L.box([0, 1.3, 0], 2.7, 3.4, 2, SHELL, [0, 0, 0], .16); for (const s of [-1, 1]) for (let q = 0; q < 5; q++) L.box([s * 1.65, 1.3, -.8 + q * .4], .55, 2.5, .12, VENT, [0, 0, 0], .02); for (const x of [-.8, 0, .8]) { L.cyl([x, 3.9, 0], .1, .12, 1.8, DARK, [0, 0, 0], 7); for (let q = 0; q < 3; q++) L.lathe([[.1, 3.4 + q * .4], [.36, 3.46 + q * .4], [.1, 3.6 + q * .4]], q === 1 ? GOLD : SHELL, 9); } L.box([.5, 1.9, 1.03], .5, .5, .08, GLOW, [0, 0, 0], .02, { w: (i + j) % 2 ? AMBER : CYAN }); L.torn([.8, 4.7, 0], [.4, .2, .4], rnd(2, 4), .05); Q.whole(); Q.solid(r, f, 1.75); if (j) { const a = Q.g(r, f - 8.4); K.loom([r, a + 4.8, f - 8.4], [r, Q.g(r, f) + 4.8, f], 1.1, 3, .7, .05); } }
  // control bunker, relay hut, fence of masts
  yield; Q.house(-33, 27, 17, 13, 5.6, 0, { doors: [[1, .4], [2, .5]], hurt: 0 }); Q.house(24, 38, 14, 12, 6, 0, { doors: [[3, .5], [2, .5]], hurt: 1 }); Q.house(-49, 6, 11, 14, 7.5, 0, { doors: [[1, .5]], hurt: 2 }); Q.flats(-56, 32, 9, 12, 14); Q.stone(8, 58, 2.3, 17, { slant: .5, n: 2 }); Q.stone(-9, 59, 2.6, 24, { slant: -.5, n: 2 }); Q.wire([8, Q.g(8, 58) + 14, 58], [-9, Q.g(-9, 59) + 18, 59], 4, 4);
  yield; { let q = null; for (const [r, f, h] of [[-14, 33, 17], [14, 26, 20], [40, 34, 24], [55, 6, 21]]) { const p = mast(Q.G, ...Q.xz(r, f), 1.4, h); if (q) cables(Q.G, q, p, 4, 3, .09); q = p; } }
  yield; for (const [r, f, a, y] of [[-24, -52, 14, .5], [-52, -44, 11, 2]]) Q.arch(r, f, a, -.2, 2.5, y, 1.6, 2, { n: 13 });
  yield; Q.pave([[0, 60], [0, 22]], 7, .6); Q.deck(20, 48, 21, 26, .5); for (const [r, f, y] of [[-3, 29, .2], [5, 38, -.4], [-19, 20, .9], [22, 12, 0], [22, -6, .1], [-24, 8, 1.4], [-15, -28, .5], [6, -32, 1.2], [47, -6, .4], [-24, -4, .3]]) Q.cover(r, f, y); for (const [r, f, y] of [[16, 32, .2], [15, 40, .8], [-22, 31, .4], [-41, 16, .3], [45, 28, .7]]) Q.crate(r, f, y, rnd(1.2, 1.9));
  yield; for (const [r, f, a, L] of [[-22, -10, 1.2, 16], [20, 4, 4.6, 14], [10, -28, 3.6, 14], [-18, 20, 2.4, 14], [36, 28, 3.4, 14]]) Q.snake(r, f, a, L, .11); Q.scrap(14, 24, 8, 8); Q.scrap(-24, -40, 8, 8); Q.scrap(10, -30, 8, 10); Q.rubble(-46, -46, 9, 9, 2.2); Q.rubble(8, -46, 8, 8, 2.4);
}

/* ---------- flat rocks and drowned roofs you can stand on ---------- */
export const ISLANDS = [];                      // { x, z, r: where it meets the sand, flat: radius of the level top, top: its height, sides }
function island(Q, r, f, flat, rise, n, k, slope = .5) {
  { let best = 1e9, at = [r, f]; for (const [a, b] of [[0, 0], [5, 0], [-5, 0], [0, 5], [0, -5], [5, 5], [-5, 5], [5, -5], [-5, -5]]) { let lo = 1e9, hi = -1e9; for (let i = 0; i < 16; i++) { const h = height(...Q.xz(r + a + C(i * .393) * flat, f + b + S(i * .393) * flat)); lo = Math.min(lo, h); hi = Math.max(hi, h); } const d = hi - lo + Math.hypot(a, b) * .06; if (d < best) { best = d; at = [r + a, f + b]; } } [r, f] = at; }      // settle on the flattest spot nearby
  const [x, z] = Q.xz(r, f), sides = [], P = [[0, 1, 0, 0], [0, -1, 0, 16]], t0 = rnd(0, 6.283); let top = height(x, z);
  for (let i = 0; i < 24; i++) for (const q of [.5, 1]) top = Math.max(top, height(x + C(i / 24 * 6.283) * flat * q, z + S(i / 24 * 6.283) * flat * q)); top += rise;
  for (let i = 0; i < n; i++) { const a = t0 + (i + (n > 4 ? rnd(-.2, .2) : 0)) / n * 6.283, s = n > 4 ? slope * rnd(.75, 1.15) : slope, R = flat * (n > 4 ? rnd(.9, 1.12) : .84), l = Math.hypot(s, 1); sides.push([C(a), S(a), R, s]); P.push([C(a) * s / l, 1 / l, S(a) * s / l, s * R / l]); }
  Q.G.poly(P, k, place(x, top, z)); let r0 = 0; for (let i = 0; i < 16; i++) { const a = i / 16 * 6.283; let d = flat; while (d < 40 && standOn({ x, z, top, sides }, x + C(a) * d, z + S(a) * d) > height(x + C(a) * d, z + S(a) * d)) d += .5; r0 += d / 16; }
  const o = { x, z, r: r0, flat, top, sides, y: top - Q.y0, at: [r, f] }; ISLANDS.push(o); return o;
}
const standOn = (o, x, z) => { let y = o.top; for (const [a, b, R, s] of o.sides) y = Math.min(y, o.top - ((x - o.x) * a + (z - o.z) * b - R) * s); return y; };      // the same planes as the drawn block, so feet meet stone
export const islandGround = (x, z) => { let y = null; for (const o of ISLANDS) if (Math.abs(x - o.x) < 40 && Math.abs(z - o.z) < 40) { const h = standOn(o, x, z); if (y === null || h > y) y = h; } return y; };
/* ---------- walking on and bumping into things: floors, walls, and a quick way to find what is near ---------- */
// floors: level or sloping rectangles, or discs. walls: turned boxes with a bottom and a top, so you can walk on the roof of one
const CELL = 14, cells = new Map(), ckey = (x, z) => Math.floor(x / CELL) * 8192 + Math.floor(z / CELL), NONE = { floor: [], wall: [], room: [] };
function lay(kind, o, R) { for (let i = Math.floor((o.x - R) / CELL); i <= Math.floor((o.x + R) / CELL); i++) for (let j = Math.floor((o.z - R) / CELL); j <= Math.floor((o.z + R) / CELL); j++) { const k = i * 8192 + j; let c = cells.get(k); if (!c) cells.set(k, c = { floor: [], wall: [], room: [] }); c[kind].push(o); } }
// yaw turns local +z toward (sin, cos). ya = height at the -z end, yb at the +z end. full = nothing can get underneath
const floor = (x, z, yaw, hw, hd, ya, yb = ya, full = false) => lay('floor', { x, z, s: Math.sin(yaw), c: Math.cos(yaw), hw, hd, ya, yb, full }, Math.hypot(hw, hd));
const disc = (x, z, R, y, full = true) => lay('floor', { x, z, s: 0, c: 1, hw: R, hd: R, ya: y, yb: y, full, R }, R);
export const HOMES = [];      // every building in the city: where, which way, half its width and depth
const wallBox = (x, z, yaw, hw, hd, y0, y1) => lay('wall', { x, z, s: Math.sin(yaw), c: Math.cos(yaw), hw, hd, y0, y1 }, Math.hypot(hw, hd) + .5);
const room = (x, z, yaw, hw, hd) => lay('room', { x, z, s: Math.sin(yaw), c: Math.cos(yaw), hw, hd }, Math.hypot(hw, hd));
const local2 = (o, x, z, e) => { const dx = x - o.x, dz = z - o.z, p = dx * o.c - dz * o.s, q = dx * o.s + dz * o.c; if (o.R) return dx * dx + dz * dz < (o.R + e) ** 2 ? 0 : null; return Math.abs(p) <= o.hw + e && Math.abs(q) <= o.hd + e ? q : null; };
const topOf = (o, q) => o.ya === o.yb ? o.ya : o.ya + (o.yb - o.ya) * Math.min(1, Math.max(0, (q + o.hd) / (2 * o.hd)));
export function floorAt(x, z, y = 1e9) { let g = null; for (const o of (cells.get(ckey(x, z)) ?? NONE).floor) { const q = local2(o, x, z, 0); if (q === null) continue; const v = topOf(o, q); if (v < y + .6 && (g === null || v > g)) g = v; } return g; }
export function blockedAt(x, z, y = 0) {
  const c = cells.get(ckey(x, z)); if (c) { for (const o of c.wall) if (y + 1.6 > o.y0 && y + .45 < o.y1 && local2(o, x, z, .38) !== null) return true; for (const o of c.floor) if (o.full) { const q = local2(o, x, z, 0); if (q !== null && topOf(o, q) > y + .62) return true; } }
  const d = pitDepth(x, z); return d !== null && pitGround(x, z) > y + .75;
}
export const softKinds = o => { const m = o.material; return m === townStone || m === cityStone || m === cityStoneI ? (P, A, i) => A[i[0] * 4] > 5.5 && A[i[0] * 4] < 6.5 : (P, A, i) => { const k = Math.floor(A[i[0] * 4] + .5); return k === CABLE || k === CLOTH; }; };      // hanging cables and cloth never stop you
export const insideAt = (x, z) => (cells.get(ckey(x, z)) ?? NONE).room.some(o => local2(o, x, z, 0) !== null);
// the circles in `solids` that could touch someone at x,z. Use it in place of looping over all of them
const near9 = new Map(); let counted = 0; const empty = [], movers = [], hits = [];
export function solidsNear(x, z) {
  if (solids.length < counted) { near9.clear(); movers.length = counted = 0; }
  for (; counted < solids.length; counted++) { const o = solids[counted], R = o.r + 3; if (o.buggy || o.moves) { movers.push(o); continue; } for (let i = Math.floor((o.x - R) / CELL); i <= Math.floor((o.x + R) / CELL); i++) for (let j = Math.floor((o.z - R) / CELL); j <= Math.floor((o.z + R) / CELL); j++) { const k = i * 8192 + j, l = near9.get(k); l ? l.push(o) : near9.set(k, [o]); } }
  const l = near9.get(ckey(x, z)) ?? empty; if (!movers.length) return l; hits.length = 0; for (const o of l) hits.push(o); for (const o of movers) hits.push(o); return hits;      // the buggy moves, so it is always in the list
}
const pitFlat = height(PIT.x, PIT.z) + 1;
export function pitGround(x, z) { const d = pitDepth(x, z); if (d === null) return null; const r = Math.hypot(x - PIT.x, z - PIT.z), t = Math.min(1, Math.max(0, (r - PIT.R + 9) / 9)); return pitFlat + (height(x, z) - pitFlat) * t * t * (3 - 2 * t) - d; }

/* ---------- town pieces: smooth plum shells, round doorways, awnings, lamps, pots and pans ---------- */
const PW = (x, e) => Math.sign(x) * Math.abs(x) ** e, mod1 = u => ((u % 1) + 1) % 1;
class Town extends Site {
  constructor(name) { super(name); this.mats = [townStone, townSkin]; }
  put(r, f, yaw = 0, y = this.g(r, f), rx = 0, rz = 0) { this.K.base = this.big.clone().multiply(M4(r, y, f, rx, yaw, rz)); return this.K; }
  // a home. hole = [from, to] part of the roof that has fallen in (0 is over the door, going round to the right). Returns where its floor is
  home(r, f, yaw, w, d, { h = 3.5, rise = 1.5, hole = null, lit = false, vent = 0, door = 1.15, back = false } = {}) {
    const W = w / 2, D = d / 2, rad = Math.min(W, D) * .55, P = [[door, D]]; for (const [x, z, a0] of [[W - rad, D - rad, PI / 2], [W - rad, rad - D, 0], [rad - W, rad - D, -PI / 2], [rad - W, D - rad, -PI]]) for (let i = 0; i < 5; i++) { const a = a0 - i / 4 * PI / 2; P.push([x + C(a) * rad, z + S(a) * rad]); } P.push([-door, D]);
    let y = this.g(r, f); for (const [a, b] of [[0, D], [0, D + 1]]) y = Math.max(y, this.g(...this.loc(r, f, yaw, a, b)) - .15); y += .08; const K = this.put(r, f, yaw, y), n = P.length, ring = [...P, P[0]], at = (L, u) => { const t = u * (L.length - 1), i = Math.min(L.length - 2, Math.floor(t)), k = t - i; return [lerp(L[i][0], L[i + 1][0], k), lerp(L[i][1], L[i + 1][1], k)]; }, id = rnd(0, 50), leg = 2 * (w + d);
    const wall = (L, y0, y1, nv, q0 = 1, q1 = 1) => K.plate((u, v) => { const [a, b] = at(L, u), q = lerp(q0, q1, v); return V3(a * q, lerp(y0, y1, v), b * q); }, L.length - 1, nv, .2, { uv: [leg, y1 - y0], id });
    wall(P, -3, 2.5, 1, 1.03, 1); wall(ring, 2.5, h, 1, 1, .985); K.tube(ring.map(([a, b]) => [a * 1.0, h, b * 1.0]), .1, GOLD, { seg: 4, n: n });
    const roof = (u0, u1, tear) => K.plate((u, v) => { const [a, b] = at(ring, mod1(lerp(u0, u1, u) + (tear && (u < .01 || u > .99) ? brk(v * 5, u0 * 9 + u, .10) : 0))), t = v * PI * .47, q = C(t) ** .75; return V3(a * q * .985, h + rise * S(t), b * q * .985); }, Math.max(4, Math.round((u1 - u0) * (n))), 4, .16, { uv: [leg * (u1 - u0), 3], id: id + 2 }); if (hole) roof(hole[1], hole[0] + 1, true); else { roof(0, .999); K.lathe([[.55, rise + h - .1], [.6, rise + h + .25], [.35, rise + h + .45], [0, rise + h + .5]], DARK, 10); }
    if (hole) for (let i = 0; i < 5; i++) { const [a, b] = at(ring, mod1(lerp(hole[0], hole[1], i / 4))); K.tube([[a, h, b], [a * .8, h + rise * .6, b * .8], [a * .45, h + rise * .95, b * .45]], .055, DARK, { seg: 4, n: 3 }); }
    K.tube([[-door, -.4, D + .06], [-door, 1.7, D + .06], [-door * .75, 2.35, D + .06], [0, 2.6, D + .06], [door * .75, 2.35, D + .06], [door, 1.7, D + .06], [door, -.4, D + .06]], .15, GOLD, { seg: 5, n: 14 }); K.grid((u, v) => V3(lerp(-W, W, u) * .93, 0, lerp(-D, D, v) * .93), 3, 3, FLOOR, { uv: [w, d] });
    for (const [a, b, t] of [[W, 0, PI / 2], [-W, 0, -PI / 2], [0, -D, PI], ...(w > 7 ? [[W * .62, D, 0], [-W * .62, D, 0]] : [])]) { const o = lit && a > 0; for (const e of [.05, -.26]) K.cyl([a + (a && !b ? Math.sign(a) * e : 0), 1.75, b + (b ? Math.sign(b) * e : 0)], .5, .5, .06, o ? GLOW : PANE, [PI / 2, 0, t % PI ? PI / 2 : 0], 14, { w: AMBER }); K.ring([a * 1.01, 1.75, b * 1.01], .55, .07, [0, t, 0], GOLD, 18); }
    if (vent) { const x = -W * .45, z = -D * .4; K.box([x, h + vent / 2 - .5, z], 1.5, vent + 2, 1.5, SHELL, [0, 0, 0], .14); for (const s of [-1, 1]) { K.box([x + s * .76, h + vent * .75, z], .08, vent * .35, 1.0, VENT, [0, 0, 0], .01); K.box([x, h + vent * .75, z + s * .76], 1.0, vent * .35, .08, VENT, [0, 0, 0], .01); } K.box([x, h + vent + .55, z], 2.0, .22, 2.0, DARK, [0, 0, 0], .05); K.box([x, h + vent + .75, z], 1.5, .1, 1.5, GOLD, [0, 0, 0], .02); K.tube([[x, h + vent + .6, z], [x + .1, h + vent + 2.4, z]], .05, DARK, { seg: 4, n: 1 }); }
    for (let i = 0; i + 1 < n; i++) { const [a, b] = P[i], [e, g] = P[i + 1], L = Math.hypot(e - a, g - b), m = Math.max(1, Math.round(L / .7)); for (let j = 0; j < m; j++) this.solid(...this.loc(r, f, yaw, lerp(a, e, j / m), lerp(b, g, j / m)), .36); } this.solid(...this.loc(r, f, yaw, -door, D), .3);
    const [x, z] = this.xz(r, f), Y = y + this.y0; floor(x, z, this.A[2] + yaw, W * .94, D * .94, Y); room(x, z, this.A[2] + yaw, W, D); this.K.torn([W * .6, h, D], [.2, 0, .6], rnd(1, 2.4), .04); this.whole(); this.scrap(...this.loc(r, f, yaw, 0, D + 2), 2, 3); if (back) this.bank(...this.loc(r, f, yaw, W * .8, -D * .6), 3.4, 3.6, 2.3, yaw); return y;
  }
  // things in rooms; x and z are the home's own
  inside(r, f, yaw, y, list) { for (const [kind, x, z, t = 0] of list) { const [a, b] = this.loc(r, f, yaw, x, z), K = this.put(a, b, yaw + t, y);
    if (kind === 'table') { K.box([0, .82, 0], 2.4, .1, 1.0, SHELL, [0, 0, 0], .03); for (const s of [-1, 1]) K.box([s * .95, .4, 0], .12, .8, .7, DARK, [0, 0, 0], .02); for (let i = 0; i < 4; i++) K.lathe([[.0, .88], [.09, .88], [.15, .99], [.14, .99]], i % 2 ? GOLD : TANK, 8, { m: M4(-.9 + i * .55, 0, (i % 2) * .4 - .2) }); this.solid(a, b, .7); }
    if (kind === 'stool') { K.cyl([0, .24, 0], .22, .18, .46, SHELL, [0, 0, 0], 9); K.cyl([0, .49, 0], .24, .24, .05, CLOTH, [0, 0, 0], 9); }
    if (kind === 'bed') { K.box([0, .3, 0], 1.0, .4, 2.1, SHELL, [0, 0, 0], .08); K.grid((u, v) => V3((u - .5) * 1.05, .53 + .05 * S(v * 9), (v - .5) * 2.0), 3, 6, CLOTH, { uv: [1, 2] }); K.ball([0, .6, -.8], [.32, .12, .2], BONE, 8, 6); this.solid(a, b, .7); }
    if (kind === 'shelf') { for (let i = 0; i < 4; i++) K.box([0, .4 + i * .55, 0], 1.7, .06, .4, DARK, [0, 0, i === 2 ? .06 : 0], .02); for (const s of [-1, 1]) K.box([s * .85, 1.1, 0], .06, 2.2, .4, SHELL, [0, 0, 0], .02); for (let i = 0; i < 9; i++) K.lathe([[0, 0], [.09, 0], [.12, .12], [.06, .22]], i % 3 ? TANK : GOLD, 7, { m: M4(-.65 + i % 3 * .6 + rnd(-.1, .1), .43 + Math.floor(i / 3) * .55, rnd(-.08, .08)) }); this.solid(a, b, .55); }
    if (kind === 'pots') { K.tube([[-1.1, 2.3, 0], [1.1, 2.3, 0]], .035, DARK, { n: 1, seg: 4 }); for (let i = 0; i < 5; i++) { K.tube([[-.9 + i * .45, 2.3, 0], [-.9 + i * .45, 2.0 - i % 2 * .1, 0]], .02, DARK, { n: 1, seg: 3 }); K.lathe([[0, -.18], [.14, -.16], [.19, .04]], i % 2 ? GOLD : SHELL, 9, { m: M4(-.9 + i * .45, 1.92 - i % 2 * .1, 0) }); } }
    if (kind === 'board') { K.plate((u, v) => V3((u - .5) * 3.2, .9 + v * 1.4, .1 * C((u - .5) * 3)), 6, 1, .08, { k: BOARD, uv: [3.2, 1.4] }); K.box([0, 2.38, .05], 3.3, .1, .16, GOLD, [0, 0, 0], .02); K.box([-.7, 1.7, .16], .9, .05, .03, GLOW, [0, 0, .1], .01, { w: CYAN }); }
    if (kind === 'orrery') { K.tube([[0, 4.4, 0], [0, 2.7, 0]], .03, DARK, { n: 1, seg: 4 }); K.ball([0, 2.55, 0], .2, GLOW, 12, 8, { w: AMBER }); for (const [q, t2, b2] of [[.55, .3, .07], [.9, -.2, .12], [1.3, .15, .09]]) { K.ring([0, 2.55, 0], q, .02, [PI / 2 + t2, 0, 0], GOLD, 26); K.ball([q * C(q * 5), 2.55 + S(t2) * q * -S(q * 5), q * S(q * 5) * C(t2)], b2, q > 1 ? TANK : SHELL, 8, 6); } }
    if (kind === 'toy') { K.cyl([0, .12, 0], .1, .1, .06, GOLD, [PI / 2, 0, 0], 8); K.cyl([.3, .12, 0], .1, .1, .06, GOLD, [PI / 2, 0, 0], 8); K.ball([.15, .24, 0], [.26, .12, .12], CLOTH, 8, 6); }
    if (kind === 'bench') { K.box([0, .9, 0], 3, .12, .9, DARK, [0, 0, 0], .03); for (const s of [-1, 1]) K.box([s * 1.3, .45, 0], .14, .9, .8, SHELL, [0, 0, 0], .03); K.box([-.8, 1.1, 0], .5, .3, .4, BOARD, [0, .3, 0], .03); K.ring([.2, 1.0, .1], .2, .05, [PI / 2, 0, 0], GOLD, 12); K.tube([[.8, .98, -.2], [1.2, .98, .2]], .04, GOLD, { n: 1, seg: 4 }); this.solid(a, b, .75); }
    if (kind === 'tools') { K.box([0, 1.7, 0], 2.6, 1.4, .06, SHELL, [0, 0, 0], .02); for (let i = 0; i < 6; i++) { K.tube([[-1 + i * .4, 2.1, .08], [-1 + i * .4, 1.5 - i % 3 * .12, .08]], .035, DARK, { n: 1, seg: 4 }); i % 2 ? K.ring([-1 + i * .4, 1.42 - i % 3 * .12, .08], .09, .03, [0, 0, 0], GOLD, 9, 4.8) : K.box([-1 + i * .4, 2.12, .08], .2, .1, .08, GOLD, [0, 0, 0], .01); } }
    if (kind === 'hoist') { K.tube([[0, 4.3, 0], [0, 2.5, 0]], .04, CABLE, { n: 1, seg: 4 }); K.box([0, 2.4, 0], .5, .35, .35, SHELL, [0, .3, 0], .05); K.ring([0, 2.05, 0], .16, .045, [0, .3, 0], GOLD, 12, 4.8); }
    if (kind === 'vat') { K.cyl([0, 1.0, 0], .95, 1.0, 2.2, TANK, [0, 0, 0], 18); for (const q of [.3, 1.7]) K.ring([0, q, 0], 1.02, .07, [PI / 2, 0, 0], DARK, 22); K.tube([[0, 2.1, 0], [0, 2.7, 0], [.8, 2.9, 0], [2.0, 2.9, 0]], .12, SHELL, { seg: 6, n: 7 }); K.ring([.4, 2.8, .2], .22, .04, [0, 0, 0], GOLD, 14); this.solid(a, b, 1.1); }
    if (kind === 'lamp') { K.tube([[0, 4.2, 0], [0, 2.9, 0]], .02, DARK, { n: 1, seg: 3 }); K.ball([0, 2.75, 0], [.2, .26, .2], GLOW, 10, 7, { w: AMBER }); K.ring([0, 3.0, 0], .14, .03, [PI / 2, 0, 0], GOLD, 10); } } this.whole(); }
  awning(r, f, yaw, w, d, h, torn2 = false) { const y = this.g(r, f), K = this.put(r, f, yaw, y), c = [[-1, -1, 1], [1, -1, 1.08], [1, 1, .84], [-1, 1, .8]]; for (const [a, b, q] of c) { K.tube([[a * w / 2, -.8, b * d / 2], [a * w / 2 * .98, h * q, b * d / 2 * .98]], .065, DARK, { seg: 4, n: 1 }); this.solid(...this.loc(r, f, yaw, a * w / 2, b * d / 2), .16); }
    K.grid((u, v) => { const x = u * 2 - 1, z = v * 2 - 1, top = h * lerp(lerp(1, 1.08, u), lerp(.8, .84, u), v), e = torn2 && u > .99 ? brk(v * 3, r, .9) : 0; return V3(x * w / 2 * (1 - .07 * (1 - z * z)) - e, top - .42 * (1 - x * x) * (1 - .3 * z * z) + (v > .99 ? -.16 * Math.abs(S(u * 14)) : 0), z * d / 2 * (1 - .07 * (1 - x * x))); }, 10, 7, CLOTH, { uv: [w, d], w: .05 }); this.whole(); }
  // lanterns on a wire between two points [r, height above the middle, f]; live = how many still work
  lights(a, b, n, live = 0, sag = 1.1, q = .17) { const K = this.K, bad = Math.floor(rnd(0, n)); K.cable(a, b, sag, .03, { wild: 0 }); for (let i = 1; i <= n; i++) { const t = i / (n + 1), p = [0, 1, 2].map(j => lerp(a[j], b[j], t)); p[1] -= sag * 4 * t * (1 - t) + q * 1.6; if (i === bad) { K.torn([p[0], p[1] + q, p[2]], [.1, 0, .1], .8, .02); continue; } K.ball(p, [q, q * 1.25, q], (i * 7 + bad) % n < live ? GLOW : LENS, 9, 7, { w: AMBER }); K.cyl([p[0], p[1] + q * 1.2, p[2]], q * .5, q * .7, q * .5, GOLD, [0, 0, 0], 7); } }
  post(r, f, h, lit) { const y = this.g(r, f), K = this.put(r, f, rnd(0, 6), y, rnd(-.05, .05), rnd(-.05, .05)); K.lathe([[.36, -.6], [.34, .1], [.16, .4], [.1, .8]], SHELL, 9); K.tube([[0, .3, 0], [0, h - .8, 0], [.25, h - .1, 0], [.8, h, 0]], .08, SHELL, { seg: 5, n: 7 }); K.cable([.75, h, 0], [.75, h - .5, 0], 0, .025); K.ball([.75, h - .85, 0], [.3, .38, .3], lit ? GLOW : LENS, 12, 8, { w: AMBER }); for (const q of [-.4, .36]) K.cyl([.75, h - .85 + q, 0], .16, .2, .1, GOLD, [0, 0, 0], 9); this.whole(); this.solid(r, f, .28); return [r, y + h - .2, f]; }
  barrel(r, f, R = 1.3, H = 2.6) { const K = this.put(r, f, rnd(0, 6)); K.cyl([0, H / 2, 0], R, R, H, TANK, [0, 0, 0], 18); for (const q of [.12, .5, .9]) K.ring([0, H * q, 0], R + .03, .07, [PI / 2, 0, 0], q === .5 ? GOLD : DARK, 22); K.ball([0, H, 0], [R, R * .35, R], SHELL, 16, 5); K.tube([[R * .8, H * .9, 0], [R * 1.5, H * .7, 0], [R * 1.5, -.3, 0]], .09, SHELL, { seg: 5, n: 6 }); this.whole(); this.solid(r, f, R * 1.1); }
  planter(r, f, yaw) { const K = this.put(r, f, yaw); K.plate((u, v) => { const a = u * 2 * PI; return V3(PW(C(a), .5) * 1.3 * (1 + v * .1), lerp(-.4, .6, v), PW(S(a), .5) * .5 * (1 + v * .1)); }, 18, 2, .08, { uv: [5, 1] }); K.grid((u, v) => V3((u - .5) * 2.4, .45, (v - .5) * .9), 2, 2, SAND, {}); for (let i = 0; i < 6; i++) K.tube([[-1 + i * .4, .4, 0], [-1 + i * .4 + .1, .9, .05], [-1 + i * .4 + .35 * S(i * 2), 1.2 + .1 * (i % 3), .1]], .03, CABLE, { seg: 3, n: 3 }); this.whole(); this.solid(r, f, .8); }
}

// Lantern Row: one long street. It climbs a little to the lantern tree, where one light still burns
function* row() {
  const Q = new Town('row'), K = Q.K, L = [], homes = [];
  for (let i = 0; i < 9; i++) for (const s of [-1, 1]) { const f = 62 - i * 14.6 + s * 2, w = [9, 8, 10, 8.4, 9.5, 8, 9, 10, 8][i], d = [7.5, 8, 7][i % 3], far = i % 3 === 1 ? 1.6 : 0; if ((i === 4 && s > 0) || (i === 7 && s < 0)) continue;
    const r = s * (8.6 + d / 2 + far), yaw = -s * PI / 2, n = homes.length, y = Q.home(r, f, yaw, w, d, { h: 3.3 + i % 3 * .35, hole: n % 4 === 1 ? [.35, .62] : n % 5 === 3 ? [.1, .3] : null, lit: n === 6 || n === 13, vent: n % 3 === 0 ? 5 + n % 4 * 1.3 : 0, back: n % 2 === 0 }); homes.push([r, f, yaw, y, w, d]); yield;
    if (n % 2) Q.awning(s * 6.2, f, -s * PI / 2, w * .75, 3.4, 2.9, n % 4 === 3); if (n % 3 === 1) Q.barrel(s * (8.8 + far), f + 7.2, .8, 2); if (n % 4 === 2) Q.planter(s * 6.6, f + 4, PI / 2); yield; }
  // what they left behind: a kitchen, a school, bedrooms, a lamp maker's shop
  Q.inside(...homes[0].slice(0, 4), [['table', 0, 0], ['stool', -1, .9], ['stool', .6, .9], ['stool', 1.1, -.9], ['shelf', 2.6, -2.2, 0], ['pots', -1.6, -2.4], ['lamp', 0, 0]]);
  Q.inside(...homes[4].slice(0, 4), [['board', 0, -2.4], ['orrery', 0, .3], ...[-2, -.7, .7, 2].flatMap(x => [['stool', x, -.4], ['stool', x, .9]]), ['toy', 2.9, 1.8, .6], ['shelf', -3.6, 0, PI / 2]]); yield;
  Q.inside(...homes[5].slice(0, 4), [['bed', -2, -1.6], ['bed', 2, -1.6], ['toy', .2, -.4, .4], ['shelf', 0, -2.8]]); Q.inside(...homes[9].slice(0, 4), [['bench', 0, -1.9], ['tools', 0, -2.6], ['lamp', -1.6, 0], ['lamp', 1.6, .3], ['stool', .6, -.8]]); Q.inside(...homes[12].slice(0, 4), [['bed', 2.4, -1], ['table', -1.4, -.6, .2], ['stool', -1.4, .5]]); yield;
  for (let i = 0; i < 9; i++) for (const s of [-1, 1]) L.push(Q.post(s * 4.4, 69 - i * 14.6, 4.6 + (i * 3 + s) % 3 * .3, (i * 2 + (s > 0)) % 7 === 3)); yield;
  for (let i = 0; i < 18; i += 2) { const a = L[i], b = L[i + 1]; Q.lights(a, b, 6, i % 6 === 2 ? 1 : 0); if (i < 16) { Q.lights(L[i + 1], L[i + 2], 9, i % 8 === 4 ? 1 : 0, 1.6); K.loom(L[i], L[i + 2], 1.0, 3, .1, .035); } } yield;
  // the lantern tree
  { const f = -70, y = Q.g(0, f), P = K; Q.put(0, f, 0, y); P.lathe([[4.2, -1.5], [4.1, .5], [3.6, .7], [1.6, .9], [1, 2]], SHELL, 24); P.ring([0, .75, 0], 3.7, .09, [PI / 2, 0, 0], GOLD, 36); P.tube([[0, 0, 0], [.2, 9, 0], [-.3, 18, .2], [.1, 28, 0]], t => 1.0 - .72 * t, SHELL, { seg: 9, n: 14 });
    for (let j = 0; j < 4; j++) for (let i = 0; i < 7; i++) { const a = i / 7 * 6.283 + j * .5, h = 11 + j * 4.4 + (i % 2) * .8, q = 3.4 + j * 1.35; if ((i + j * 2) % 9 === 4) { P.torn([0, h, 0], [C(a), .2, S(a)], 3, .06); continue; } P.tube([[0, h - 1.4, 0], [C(a) * q * .6, h, S(a) * q * .6], [C(a) * q, h - .2, S(a) * q]], t => .16 - .1 * t, SHELL, { seg: 5, n: 6 }); P.cable([C(a) * q, h - .2, S(a) * q], [C(a) * q, h - 1.0, S(a) * q], 0, .025); P.ball([C(a) * q, h - 1.35, S(a) * q], [.34, .44, .34], j === 2 && i === 2 || j === 1 && i === 5 || j === 0 && i === 0 ? GLOW : LENS, 10, 7, { w: AMBER }); P.cyl([C(a) * q, h - .92, S(a) * q], .16, .22, .12, GOLD, [0, 0, 0], 8); } P.ball([.1, 28.8, 0], 1.1, GLOW, 14, 10, { w: AMBER }); P.ring([.1, 28.8, 0], 1.55, .08, [.4, 0, 0], GOLD, 26); Q.whole(); Q.solid(0, f, 3.9); K.loom([0, y + 9, f], L[17], 2, 4, .2, .05); K.loom([0, y + 9, f], L[16], 2, 4, .2, .05); } yield;
  Q.tank(20, 6, 2.6); Q.tank(-22, -34, 2.2); Q.deck(-4, 4, -64, 74, .6); yield; Q.snake(-3, 60, 3, 22, .07); Q.snake(2, 20, 3.3, 24, .06); Q.snake(-2, -20, 3, 20, .08); for (let i = 0; i < 6; i++) Q.bank(rnd(-1, 1) * 3, 60 - i * 24, 3, 5, .5, rnd(0, 3)); for (const f of [64, 34, -6, -40]) { Q.bank(-7, f, 2, 5, .9); Q.bank(7.2, f - 9, 2, 4, .8); } yield;
  for (const f of [40, 4, -30]) { const n = homes.length; for (let i = 0; i + 2 < n; i += 5) { const a = homes[i], b = homes[i + 2]; K.loom([a[0], a[3] + 4.4, a[1]], [b[0], b[3] + 4.4, b[1]], 1, 3, .2, .04); } break; } return Q;
}

// a sand ship: hull on runners, mast, torn sail. list = how far it leans, up = how high it sits
function sandShip(Q, r, f, yaw, L, { list = 0, up = 0, dip = 0, sail = 1, board = false } = {}) {
  const y = Q.g(r, f) + up, K = Q.put(r, f, yaw, y, dip, list), W = L * .14, H = L * .15, wide = q => W * Math.max(.02, S(PI * Math.min(1, .16 + q * .86)) ** .6) * (q > .97 ? .45 : 1), shear = q => H * (1 + .9 * (q * 2 - 1) ** 4 + (q > .5 ? .5 * (q - .5) : 0));
  K.plate((u, v) => { const a = lerp(-1.38, 1.38, u), w = wide(v), z = lerp(-L / 2, L / 2, v); return V3(S(a) * w * 1.02, shear(v) * (1 - C(a) * 1.02) + .5, z); }, 12, 16, .12, { uv: [W * 3, L] }); K.grid((u, v) => V3((u * 2 - 1) * wide(v) * .96, H * .78 + .5, lerp(-L / 2, L / 2, v) * .985), 4, 14, FLOOR, { uv: [W * 2, L] });
  for (const s of [-1, 1]) { K.tube([0, .25, .5, .75, .97].map(v => [s * wide(v) * 1.0, shear(v) * .82 + .55, lerp(-L / 2, L / 2, v)]), .11, GOLD, { seg: 5, n: 12 }); K.tube([[s * W * .8, -.1, -L * .42], [s * W * .85, -.3, 0], [s * W * .8, -.2, L * .36], [s * W * .7, .9, L * .5]], .2, DARK, { seg: 6, n: 9 }); for (const v of [.3, .55, .75]) { const z = lerp(-L / 2, L / 2, v); K.tube([[s * W * .5, 1.0, z], [s * W * .84, -.2, z]], .11, SHELL, { seg: 5, n: 1 }); } }
  const d = H * .78 + .5; K.box([0, d + 1.15, -L * .28], W * 1.15, 2.3, L * .2, SHELL, [0, 0, 0], .18); K.box([0, d + 1.5, -L * .28 + L * .1 + .02], W * .9, .7, .06, PANE, [0, 0, 0], .01); K.box([0, d + 2.4, -L * .28], W * 1.3, .16, L * .23, DARK, [0, 0, 0], .04); K.ball([0, d + 2.9, -L * .22], .22, GLOW, 9, 7, { w: AMBER });
  const mh = L * .72; K.tube([[0, d - .5, L * .06], [0, d + mh * .6, L * .05], [.1, d + mh, L * .02]], t => .3 - .16 * t, SHELL, { seg: 7, n: 8 }); K.tube([[-L * .02, d + mh * .86, -L * .2], [0, d + mh * .9, L * .05], [0, d + mh * .84, L * .3]], .1, DARK, { seg: 5, n: 4 }); for (const e of [[0, L * .47], [W * .8, -L * .1], [-W * .8, -L * .1]]) K.cable([.1, d + mh * .97, L * .02], [e[0], d + .3, e[1]], .15, .035);
  if (sail) K.grid((u, v) => { const t = lerp(-.2, .3, u) * L, e = v < .01 ? .25 + .3 * Math.abs(S(u * 17)) + .3 * Math.abs(S(u * 41)) : v; return V3(.9 * S(e * PI) + .25 * S(u * 9), d + mh * (.87 - .55 * (1 - e) * sail), t * (1 - .15 * (1 - e))); }, 16, 6, CLOTH, { uv: [L * .5, mh * .5], w: .12 }); K.torn([0, d + mh * .84, L * .3], [0, .1, .4], 3, .04); Q.whole();
  if (board) { const [x, z] = Q.xz(r, f), a = Q.A[2] + yaw, Y = y + Q.y0 + d; floor(x, z, a, W * .82, L * .44, Y, Y); for (const s of [-1, 1]) { const [p, q] = Q.xz(...Q.loc(r, f, yaw, s * W * .95, s > 0 ? 0 : 0)); if (s < 0) wallBox(p, q, a, .25, L * .44, Y - 6, Y + 1.0); else for (const e of [-1, 1]) { const [p2, q2] = Q.xz(...Q.loc(r, f, yaw, W * .95, e * L * .27)); wallBox(p2, q2, a, .25, L * .17, Y - 6, Y + 1.0); } } { const [p, q] = Q.xz(...Q.loc(r, f, yaw, 0, -L * .28)); wallBox(p, q, a, W * .58, L * .1, Y - 6, Y + 2.4); } for (const s of [-1, 1]) { const [p, q] = Q.xz(...Q.loc(r, f, yaw, 0, s * L * .46)); wallBox(p, q, a, W, .3, Y - 6, Y + 1.1); } return { y: y + d, W }; }
  for (let i = -3; i <= 3; i++) Q.solid(...Q.loc(r, f, yaw, 0, i * L * .14), Math.max(1.2, wide(.5 + i * .14) * .98)); return { y: y + d, W };
}
// Dry Harbour: a quay of homes facing three piers, and the sand ships that never left
let haven;                                       // its rocks are placed at the very start, because a memory stone stands on the first one
function berth() { const Q = new Town('dunes'); return { Q, I: [island(Q, 26, -52, 7.5, 1.5, 8, 4), island(Q, -34, 50, 6, 1.4, 4, 1, .62), island(Q, 40, 34, 6, 1.4, 4, 1, .62), island(Q, 44, -8, 5, 1.2, 7, 4)] }; }
function* harbour() {
  const { Q, I } = haven, K = Q.K, homes = [];
  // drowned rooftops from an older town, and the horn that called the ships in
  yield;
  { const o = I[0], y = o.y; [7, 12, 20, 31, 43, 36, 25, 15, 9].forEach((h, i) => { const a = lerp(-1.2, 1.2, i / 8), r = o.at[0] + S(a) * 5.6, f = o.at[1] - C(a) * 5.6 + 1, q = .62 + h * .012; Q.put(r, f, -a, y - 1, 0, i === 6 ? .13 : (i % 3 - 1) * .02); K.cyl([0, h / 2, 0], q * .92, q, h, i % 4 === 2 ? TANK : SHELL, [0, 0, 0], 12, { uv: [q * 6.28, h] }); for (const t of [.12, .55, .97]) K.ring([0, h * t, 0], q + .05, .1, [PI / 2, 0, 0], t > .9 ? GOLD : DARK, 16); K.box([0, 2.6, q * .82], q * 1.1, .8, .4, DARK, [0, 0, 0], .04); Q.whole(); Q.solid(r, f, q * 1.05); }); K.ring([o.at[0], y + 27, o.at[1] - 4], 4.6, .16, [PI / 2 + .12, .1, 0], GOLD, 44, 5.4); } yield;
  for (const [i, h] of [[1, 3], [2, 2.4]]) { const o = I[i]; Q.put(o.at[0] - 1, o.at[1], 0, o.y); K.lathe([[1.5, -.2], [1.4, .4], [1.2, .5]], SHELL, 16); K.ball([0, .4, 0], [1.2, .8, 1.2], LENS, 14, 7); Q.whole(); Q.solid(o.at[0] - 1, o.at[1], 1.5); Q.barrel(o.at[0] + 3, o.at[1] + 2, .7, h); } yield;
  // the quay: homes along the left, doors to the piers
  for (let i = 0; i < 8; i++) { const f = 50 - i * 14.5, back = i % 2 * 4, r = -27 - back, w = [10, 8.5, 9, 8, 11, 8.5, 9.5, 8][i], d = [8, 7, 7.5][i % 3]; const y = Q.home(r, f, PI / 2, w, d, { h: 3.4 + i % 2 * .5, hole: i === 1 ? [.4, .7] : i === 6 ? [.1, .34] : null, vent: i % 3 === 0 ? 6 + i * .4 : 0, lit: i === 4, back: i % 2 === 1 }); homes.push([r, f, PI / 2, y]); yield; }
  for (const [r, f, yaw, w, d, o] of [[-46, 28, PI / 2, 9, 7, { hole: [.5, .8] }], [-48, 2, PI / 2, 8, 8, { vent: 7 }], [-45, -26, PI / 2, 9, 7, {}], [-12, -62, 0, 10, 8, { vent: 5 }], [2, -66, 0, 8.5, 7, { hole: [.3, .55] }], [-10, 62, PI, 10, 7.5, { vent: 8 }], [6, 64, PI, 8, 7, {}]]) { homes.push([r, f, yaw, Q.home(r, f, yaw, w, d, o)]); yield; }
  Q.inside(...homes[0], [['vat', -3, -1.6], ['vat', 2.8, -1.6], ['bench', 0, 1.4], ['lamp', 0, 0]]); Q.inside(...homes[4], [['table', 0, -.6], ['stool', -1, .4], ['stool', .8, .4], ['pots', 2.2, -2.4], ['shelf', -3.2, -2.4], ['lamp', 0, 0]]); yield; Q.inside(...homes[3], [['bed', -2, -1.2], ['shelf', 1.6, -2.6], ['toy', .8, .6]]); Q.inside(...homes[11], [['bench', -2, -2], ['tools', -2, -3.2], ['hoist', 1.5, 0], ['bench', 2.6, -2.2]]); Q.inside(...homes[13], [['board', 0, -2.8], ['stool', -1, 0], ['stool', 1, 0], ['stool', 0, 1], ['shelf', 3.4, -1.6, -PI / 2]]); yield;
  // piers run out to the right over the sand
  const pier = (f, r0, r1, up) => { const y0 = Q.g(r0, f), y = y0 + up, n = Math.round((r1 - r0) / 1.5); for (let i = 0; i < n; i++) if (rnd() > .07) K.box([r0 + (i + .5) * 1.5, y - .08 + rnd(-.02, .02), f], 1.38, .16, 5 + rnd(-.3, .3), i % 5 ? SHELL : DARK, [rnd(-.012, .012), 0, 0], .03); for (const s of [-1, 1]) { K.box([(r0 + r1) / 2, y - .35, f + s * 2], r1 - r0, .34, .3, DARK, [0, 0, 0], .04); for (let r = r0 + 2; r < r1; r += 7) { K.cyl([r, y - 1.6, f + s * 2.2], .2, .26, 5, SHELL, [0, 0, rnd(-.03, .03)], 8); K.cyl([r, y + .95, f + s * 2.2], .13, .2, .3, GOLD, [0, 0, 0], 8); } }
    const [x, z] = Q.xz((r0 + r1) / 2, f); floor(x, z, Q.A[2], (r1 - r0) / 2, 2.5, y + Q.y0); const [a, b] = Q.xz(r0 - 3.2, f), g = Q.g(r0 - 6.4, f) + Q.y0; floor(a, b, Q.A[2] + PI / 2, 2.3, 3.3, g - .1, y + Q.y0); K.grid((u, v) => V3(lerp(r0 - 6.5, r0, u), lerp(g - Q.y0 - .1, y, u), f + lerp(-2.3, 2.3, v)), 4, 2, FLOOR, { uv: [6.5, 4.6] }); const p = Q.post(r0 - .6, f + 3.1, 5, f === 0), q = [r1 - 1, y + 4.4, f - 2.2]; K.tube([[r1 - 1, y, f - 2.2], q], .08, SHELL, { seg: 5, n: 1 }); Q.lights(p, q, 12, f === 0 ? 2 : 0, 1.3); return y; };
  const y1 = pier(26, -10, 24, 1.5), y2 = pier(0, -10, 30, 1.7), y3 = pier(-28, -10, 16, 1.4); yield;
  sandShip(Q, 12, 14.5, PI / 2 + .06, 27, { list: .16, up: -.4, sail: 1 }); yield; sandShip(Q, 10, 37, PI / 2 - .1, 22, { list: -.34, up: -1, dip: .05, sail: .7 }); yield; const S0 = sandShip(Q, 14, -8.2, PI / 2, 30, { up: y2 - Q.g(14, -8.2) - 4, sail: .8, board: true }); yield; sandShip(Q, 4, -39, PI / 2 + .2, 20, { list: .5, up: -1.2, dip: -.1, sail: 0 }); yield; sandShip(Q, 52, 14, 2.4, 25, { list: -.2, up: -1.8, dip: .16, sail: .5 }); yield;
  { const [x, z] = Q.xz(14, -3.1), Y = Q.y0; floor(x, z, Q.A[2], 1.1, 1.6, S0.y + Y, y2 + Y); K.box([14, (S0.y + y2) / 2 - .06, -3.1], 2.2, .12, 3.4, DARK, [Math.atan2(S0.y - y2, 3.2), 0, 0], .02); }      // gangplank: this one you can board
  // two cranes and what they were loading
  for (const [r, f, yaw, h] of [[-9, 13, .5, 13], [-8, -15, -.4, 11]]) { const y = Q.g(r, f); Q.put(r, f, yaw, y); K.box([0, .6, 0], 2.6, 2.2, 2.6, SHELL, [0, 0, 0], .15); K.tube([[0, 1, 0], [0, h * .6, 0], [0, h, 0]], t => .5 - .2 * t, SHELL, { seg: 7, n: 4 }); K.tube([[0, h, 0], [4, h + 1.6, 0], [9.5, h + .6, 0]], t => .3 - .15 * t, DARK, { seg: 5, n: 6 }); K.cable([0, h + 2, 0], [9.3, h + .6, 0], .1, .05); K.tube([[0, h, 0], [0, h + 2, 0]], .14, GOLD, { seg: 5, n: 1 }); K.cable([9.3, h + .6, 0], [9.4, 4.4, .2], 0, .05); K.box([9.4, 3.6, .2], 1.6, 1.3, 1.6, SHELL, [.1, .4, .1], .1); K.ring([9.4, 4.5, .2], .22, .06, [0, 0, 0], GOLD, 12); Q.whole(); Q.solid(r, f, 1.7); } yield;
  for (const [r, f] of [[-15, 32], [-14, 31], [-16.4, -6], [-13, -24], [-17, 44]]) Q.crate(r, f, rnd(0, 2), rnd(1, 1.5)); for (const [r, f] of [[-19, 42], [-20, 8], [-18, -36]]) Q.barrel(r, f, 1, 2.2); for (const [r, f, a] of [[-19, 20, PI / 2], [-19.5, -12, PI / 2]]) Q.awning(r, f, a, 7, 4, 3, true); Q.planter(-20, 34, 0); Q.planter(-21, -21, 0); Q.tank(-38, 14, 2.4); yield;
  for (let i = 0; i + 1 < 8; i++) { const a = homes[i], b = homes[i + 1]; K.loom([a[0], a[3] + 5, a[1]], [b[0], b[3] + 5, b[1]], 1.2, 3, .2, .04); } Q.deck(-20, -11, -42, 52, .5); for (const [r, f, a, l] of [[-14, 40, 3, 26], [-15, -4, 3.3, 26], [6, 6, 1.4, 14]]) Q.snake(r, f, a, l, .08); for (const [r, f] of [[-20, 48], [-21, 28], [-20, -20], [-19, -44]]) Q.bank(r, f, 2.6, 5, 1); return Q;
}

// Low Mast: the signal mast came down across the town, and they went on living underneath it
function* lowmast() {
  const Q = new Town('mast'), K = Q.K, homes = [], WD = 3.4, f0 = -60, f1 = 66;
  const line = f => { const t = Math.max(0, (f - f0) / (f1 - f0)), g = Q.g(0, f); return Math.max(lerp(Q.g(0, f0) + 27, Q.g(0, f1) + 2.5, t ** .8), g + 2.4) - (t > .45 && t < .62 ? 1.2 * S((t - .45) / .17 * PI) : 0); }, pt = (i, f) => { const a = i * 2.094 + .5; return V3(C(a) * WD, line(f) + S(a) * WD, f); };
  const N = 34; for (let j = 0; j < N; j++) { const a = lerp(f0 - 6, f1, j / N), b = lerp(f0 - 6, f1, (j + 1) / N); for (let i = 0; i < 3; i++) { K.tube([pt(i, a), pt(i, b)], .3, i === 1 ? DARK : SHELL, { seg: 6, n: 1 }); if ((j * 3 + i) % 11 !== 5) K.tube([pt(i, a), pt((i + 1) % 3, b)], .13, DARK, { seg: 4, n: 1 }); if (j % 2) K.tube([pt(i, a), pt((i + 1) % 3, a)], .15, j % 6 === 1 ? GOLD : SHELL, { seg: 4, n: 1 }); } if (j % 8 === 0) yield; }
  for (const f of [-30, 2, 30]) { K.ring([0, line(f), f], WD + 1.2, .22, [0, 0, 0], GOLD, 40); for (let i = 0; i < 6; i++) { const a = i * 1.047; K.tube([[C(a) * WD * .7, line(f) + S(a) * WD * .7, f], [C(a) * (WD + 1.2), line(f) + S(a) * (WD + 1.2), f]], .08, DARK, { seg: 4, n: 1 }); } } yield;
  // the stump it broke from, and the dish that was on top
  { const g = Q.g(0, f0 - 8); for (let i = 0; i < 3; i++) { const a = i * 2.094 + .5, p = t => V3(C(a) * lerp(7.5, WD, t), lerp(g - 2, g + 30 + i * 3, t), f0 - 9 + S(a) * lerp(7.5, WD, t)), q = t => { const b = a + 2.094; return V3(C(b) * lerp(7.5, WD, t), lerp(g - 2, g + 30 + i * 3, t), f0 - 9 + S(b) * lerp(7.5, WD, t)); }; K.tube([p(0), p(.5), p(1)], .42, SHELL, { seg: 7, n: 4 }); for (let j = 0; j < 7; j++) K.tube([p(j / 7), q((j + 1) / 7)], .16, j % 3 ? DARK : GOLD, { seg: 4, n: 1 }); const e = p(0); Q.solid(e.x, e.z, 1.2); K.box([e.x, Q.g(e.x, e.z) + .3, e.z], 2.6, 1.8, 2.6, DARK, [0, a, 0], .15); for (let j = 0; j < 3; j++) { const u = p(1); K.torn([u.x, u.y, u.z], [rnd(-1, 1), .3, rnd(-1, 1)], rnd(3, 8), .09); } } K.box([0, g + 33, f0 - 9], 1.0, .7, 1.0, GLOW, [0, 0, 0], .1, { w: AMBER });
    const [x, z] = Q.xz(4, f1 + 9); dish(Q.G, x, height(x, z) + 4.5, z, 11, Q.turn(.4), -.5); Q.solid(4, f1 + 9, 6.5); Q.bank(8, f1 + 10, 8, 6, 2); } yield;
  for (const f of [40, 50, 60]) Q.solid(0, f, 1.4);
  // homes on both sides, some hung right off the mast
  for (let i = 0; i < 9; i++) for (const s of [-1, 1]) { const f = 56 - i * 12.6 + s * 2.5; if ((i === 2 && s > 0) || (i === 8 && s < 0)) continue; const n = homes.length, r = s * (10.5 + [0, 3, 1][(i + (s > 0)) % 3]), yaw = -s * PI / 2, w = [8, 9, 7.6][n % 3], d = [7, 7.6, 8][n % 3]; if (Q.g(r + s * 5, f) - Q.g(r, f) > 3.2) continue; const y = Q.home(r, f, yaw, w, d, { h: 3.2 + n % 3 * .4, hole: n % 5 === 2 ? [.3, .6] : null, vent: n % 4 === 1 ? 5 + n * .2 : 0, lit: n === 7, back: n % 3 === 0 }); homes.push([r, f, yaw, y]); K.loom([r, y + 4.8, f], [s * 2.5, line(f) - 1, f + rnd(-3, 3)], .8, 4, .25, .05); if (n % 3 === 1) Q.awning(s * 4.6, f, -s * PI / 2, 6, 4, 2.9, n % 2 === 0); yield; }
  for (const [r, f, yaw, w, d, o] of [[26, 30, -PI / 2, 9, 8, { vent: 9 }], [27, 6, -PI / 2, 8, 7, {}], [25, -22, -PI / 2, 10, 8, { hole: [.55, .8], vent: 6 }], [-22, 48, PI / 2, 8, 7, {}], [30, -44, -PI / 2, 9, 7, {}]]) { homes.push([r, f, yaw, Q.home(r, f, yaw, w, d, o)]); yield; }
  Q.inside(...homes[1], [['bench', -1.6, -2], ['tools', -1.6, -2.9], ['hoist', 1.4, 0], ['lamp', 0, 0], ['toy', 2.4, -1.8]]); Q.inside(...homes[4], [['table', 0, -.4], ['stool', -.8, .6], ['stool', .8, .6], ['pots', 0, -2.6], ['shelf', 2.6, -2.2]]); yield; Q.inside(...homes[7], [['bed', -2, -1.4], ['bed', 0, -1.8], ['bed', 2, -1.4], ['lamp', 0, .6], ['toy', 1.2, .8]]); Q.inside(...homes[homes.length - 5], [['vat', -2.6, -1.8], ['vat', 0, -2], ['vat', 2.6, -1.8], ['bench', 0, 1.2]]); yield;
  // lanterns, washing lines and awnings strung from the mast
  for (let i = 0; i < 8; i++) { const f = 34 - i * 11, y = line(f) - WD, s = i % 2 ? 1 : -1; if (y - Q.g(0, f) < 5) continue; const e = [s * 7, Q.g(s * 7, f + 4) + 4, f + 4]; Q.lights([0, y, f], e, 6, i === 3 || i === 5 ? 1 : 0, .8); if (i % 2) K.grid((u, v) => V3(lerp(-3.4, 3.4, u), y - .5 - v * (2.6 + .4 * Math.abs(S(u * 13))) - .5 * S(u * PI), f + 1 + .3 * S(u * 8 + v * 2)), 14, 3, CLOTH, { uv: [6.8, 3], w: .12 }); for (let j = 0; j < 3; j++) K.torn([rnd(-2, 2), y, f + rnd(-4, 4)], [rnd(-.4, .4), 0, rnd(-.4, .4)], rnd(2, 5), .06); } yield;
  Q.barrel(-6, 18, 1.1, 2.4); Q.barrel(6.4, -12, 1.2, 2.6); Q.tank(-24, 10, 2.8); Q.planter(5.6, 26, PI / 2); Q.planter(-5.6, -26, PI / 2); Q.planter(17, 18, 0); for (const [r, f] of [[4, 8], [-4.6, 40], [5, -34]]) Q.crate(r, f, rnd(0, 2), 1.3); Q.deck(-4, 4, -50, 36, .45); yield; for (const [r, f, a, l] of [[1, 34, 3, 24], [-2, 6, 3.2, 26], [2, -28, 3, 18]]) Q.snake(r, f, a, l, .08); for (const [r, f] of [[-6, 50], [6, 38], [-7, -8], [7, -44]]) Q.bank(r, f, 2.5, 4.5, .9); return Q;
}

/* ---------- The Dig: an open pit where they mined light ---------- */
function* dig() {
  const Q = new Town('maw'), K = Q.K, G = Q.G, cx = PIT.x, cz = PIT.z, N = 132, M = 74, P = [], R0 = PIT.R; Q.mats = [digStone, townSkin]; const top = pitFlat, bottom = top - PIT.turns * PIT.drop, Y = y => y - Q.y0;
  for (let j = 0; j <= M; j++) { const t = j / M, r = R0 * t; for (let i = 0; i <= N; i++) { const a = i / N * 6.28318 + PIT.a, x = cx + S(a) * r, z = cz + C(a) * r, y = (t > .9999 ? height(x, z) - .05 : pitGround(x, z)); P.push([x, y + (r > 10 && r < R0 - .5 ? .0 : 0), z, a * r, r]); } if (j % 12 === 0) yield; }
  const tri = (a, b, c) => { for (const q of [a, b, c]) { G.p.push(q[0], q[1], q[2]); G.a.push(4.25, q[3], q[4] + q[1], 0); G.i.push(7); } }; for (let j = 0; j < M; j++) for (let i = 0; i < N; i++) { const a = P[j * (N + 1) + i], b = P[j * (N + 1) + i + 1], c = P[(j + 1) * (N + 1) + i], d = P[(j + 1) * (N + 1) + i + 1]; tri(a, c, b); tri(b, c, d); } yield;
  const at = (a, q) => [S(a) * q, C(a) * q], pg = (r, f) => { const [x, z] = Q.xz(r, f); return (pitGround(x, z) ?? height(x, z)) - Q.y0; };
  // the lip: cut stone, broken where the road goes in
  for (let i = 0; i < 40; i++) { const a = i / 40 * 6.283 + .02, d = Math.atan2(S(a), C(a)); if (d > -.05 && d < .62) continue; const [r, f] = at(a, R0 + .8), h = i % 9 === 4 ? .3 : 1; Q.b(r, Q.g(r, f) + .25 * h, f, [3.4, .75 * h, 1.1], { yaw: a, k: i % 4 ? 0 : 1, bev: 3, chip: .2 }); if (h === 1) for (const s of [-1, 1]) Q.solid(...Q.loc(r, f, a, s * 1.7, 0), 1.3); } yield;
  // veins of light still in the rock, and the pool at the bottom they never finished drawing
  for (let i = 0; i < 26; i++) { const a = rnd(0, 6.283), u = rnd(.12, .9), pts = []; for (let j = 0; j < 6; j++) { const q = R0 * (1 - u) + 6 - j * 1.6, [r, f] = at(a + j * .035 * (i % 2 ? 1 : -1), Math.max(8, q)); pts.push([r, pg(r, f) + .05, f]); } K.tube(pts, t => .16 * S(t * PI) + .05, GLOW, { seg: 4, n: 9, w: i % 3 ? CYAN : AMBER }); } yield;
  { const y = Y(bottom); K.cyl([0, y + .12, 0], 4.6, 4.6, .1, GLOW, [0, 0, 0], 30, { w: CYAN }); K.lathe([[4.5, y + .1], [4.7, y + .55], [5.4, y + .6], [5.8, y - .3]], SHELL, 30); K.ring([0, y + .62, 0], 5.0, .1, [PI / 2, 0, 0], GOLD, 40); for (let i = 0; i < 24; i++) Q.solid(...at(i * .2618, 5.1), .7); for (let i = 0; i < 6; i++) { const [r, f] = at(i * 1.047, 6.6); K.tube([[r, y, f], [r * .92, y + 2.6, f * .92], [r * .7, y + 3.4, f * .7]], .14, DARK, { seg: 5, n: 5 }); K.ball([r * .7, y + 3.3, f * .7], .22, GLOW, 8, 6, { w: CYAN }); } BEAMS.push([cx, bottom, cz, 3.6, 4.6, 46, 60, 700]); }
  // the gantry over the hole, with the great drill hanging from it. You can walk out along it
  { const y = Y(top) + 3.4, L = 54, yaw = .9; for (const s of [-1, 1]) { K.box([...((a, b) => [a, y - .6, b])(...Q.loc(0, 0, yaw, s * 2.3, 0))], .5, 1.3, L * 2, SHELL, [0, yaw, 0], .1); for (let i = 0; i < 26; i++) { const z = -L + i * 4.15, [a, b] = Q.loc(0, 0, yaw, s * 2.3, z), [c, d] = Q.loc(0, 0, yaw, s * 2.3, z + 4.15); K.tube([[a, y, b], [a, y + 3, b]], .1, DARK, { seg: 4, n: 1 }); K.tube([i % 2 ? [a, y, b] : [a, y + 3, b], i % 2 ? [c, y + 3, d] : [c, y, d]], .1, i % 5 ? DARK : GOLD, { seg: 4, n: 1 }); } const [a, b] = Q.loc(0, 0, yaw, s * 2.3, -L), [c, d] = Q.loc(0, 0, yaw, s * 2.3, L); K.tube([[a, y + 3, b], [c, y + 3, d]], .2, SHELL, { seg: 5, n: 1 }); K.tube([[a, y + 1.1, b], [c, y + 1.1, d]], .06, GOLD, { seg: 4, n: 1 }); } K.box([0, y - .06, 0], 4.4, .12, L * 2, FLOOR, [0, yaw, 0], .02); floor(cx, cz, Q.A[2] + yaw, 2.2, L, y + Q.y0); yield;
    for (const s of [-1, 1]) { const [x, z] = Q.xz(...Q.loc(0, 0, yaw, s * 2.5, 0)); wallBox(x, z, Q.A[2] + yaw, .15, L, y + Q.y0 - .4, y + Q.y0 + 3); const e = Q.loc(0, 0, yaw, 0, s * (L + 6)), g = Q.g(...Q.loc(0, 0, yaw, 0, s * (L + 12))); const [p, q] = Q.xz(...e); floor(p, q, Q.A[2] + yaw, 2.2, 6.1, (s > 0 ? y : g) + Q.y0 - (s > 0 ? 0 : .15), (s > 0 ? g - .15 : y) + Q.y0); K.grid((u, v) => { const [a, b] = Q.loc(0, 0, yaw, lerp(-2.2, 2.2, v), s * (L + u * 12.2)); return V3(a, lerp(y, g - .15, u), b); }, 6, 2, FLOOR, { uv: [12, 4.4] }); for (const o of [-3, 3]) { const [a, b] = Q.loc(0, 0, yaw, o, s * (L - 5)); K.box([a, Q.g(a, b) + 1, b], 1.8, 6, 3, SHELL, [0, yaw, 0], .2); Q.solid(a, b, 1.2); } }
    // drill
    const H = 27, tip = Y(bottom) + 3; Q.put(0, 0, 0, tip, .05, -.04); K.cyl([0, H / 2, 0], 1.1, .4, H, DARK, [0, 0, 0], 10); const Rr = t => lerp(.4, 3.6, Math.min(1, t * 1.6)); K.grid((u, v) => { const a = u * 6.283 * 6, q = lerp(.6, Rr(u), v); return V3(C(a) * q, u * H * .82 + (1 - v) * .5, S(a) * q); }, 110, 1, SHELL, { uv: [70, 3] }); K.tube(Array.from({ length: 100 }, (_, i) => { const u = i / 99, a = u * 6.283 * 6; return [C(a) * Rr(u), u * H * .82, S(a) * Rr(u)]; }), .13, GOLD, { seg: 4, n: 110 }); K.lathe([[1.2, H - 4], [2.4, H - 2.6], [2.4, H - 1], [1, H]], SHELL, 16); Q.whole(); K.box([0, y - 2, 0], 6.4, 2.6, 6.4, SHELL, [0, yaw, 0], .3); for (const s of [-1, 1]) K.ring([s * 2, y + 4.4, 0], 1.5, .3, [0, yaw, 0], GOLD, 24); K.cable([-2, y + 4, 0], [-1, y - 3, 0], 0, .14); K.cable([2, y + 4, 0], [1, y - 3, 0], 0, .14); } yield;
  // two more drills on their derricks, one tipped over the edge
  for (const [a, tall, lean] of [[2.5, 40, .16], [4.35, 31, .3]]) { const [r, f] = at(a, R0 + 12), g = Q.g(r, f), leg = (i, t) => { const s = [[-1, -1], [1, -1], [1, 1], [-1, 1]][i % 4], w = lerp(7, 1.8, t); return V3(r + s[0] * w - S(a) * tall * lean * t * 1.4, lerp(g - 2, g + tall, t), f + s[1] * w - C(a) * tall * lean * t * 1.4); }; for (let i = 0; i < 4; i++) { K.tube([leg(i, 0), leg(i, 1)], .5, i % 2 ? SHELL : DARK, { seg: 6, n: 2 }); for (let j = 0; j < 6; j++) { K.tube([leg(i, j / 6), leg(i + 1, (j + 1) / 6)], .2, j % 3 ? DARK : GOLD, { seg: 4, n: 1 }); K.tube([leg(i, (j + 1) / 6), leg(i + 1, (j + 1) / 6)], .22, SHELL, { seg: 4, n: 1 }); } const e = leg(i, 0); Q.solid(e.x, e.z, 1.2); } const T0 = leg(0, 1).add(leg(2, 1)).multiplyScalar(.5); K.box([T0.x, T0.y + .6, T0.z], 5, 2.2, 5, SHELL, [.1, a, .08], .25); K.ring([T0.x, T0.y + 2.6, T0.z], 1.8, .35, [0, a, 0], GOLD, 24); K.cable([T0.x, T0.y, T0.z], [T0.x, g + 14, T0.z], 0, .15); Q.put(T0.x, T0.z, 0, g - 4, .06, .05); K.cyl([0, 9, 0], .8, .1, 18, DARK, [0, 0, 0], 8); K.grid((u, v) => { const b = u * 6.283 * 4, q = lerp(.3, .3 + 2 * u, v); return V3(C(b) * q, u * 17, S(b) * q); }, 60, 1, SHELL, { uv: [40, 2] }); Q.whole(); for (let i = 0; i < 4; i++) K.torn([T0.x, T0.y, T0.z], [rnd(-1, 1), 0, rnd(-1, 1)], rnd(4, 10), .1); yield; }
  { const L = Q.at(-62, -18, .9, 0, .05, .1), n = 10; for (const z of [0, 1.4]) L.ring([0, 6, z], 6.5, .45, [0, 0, 0], SHELL, 44, z ? 5.6 : 6.283, 6); for (let i = 0; i < n; i++) { const a = i / n * 6.283; L.tube([[0, 6, .7], [C(a) * 6.5, 6 + S(a) * 6.5, .7]], .22, DARK, { seg: 4, n: 1 }); if (i % 4 !== 2) L.box([C(a) * 7.5, 6 + S(a) * 7.5, .7], 2.2, 1.6, 2.6, i % 3 ? SHELL : GOLD, [0, 0, a], .2); } L.cyl([0, 6, .7], 1.4, 1.4, 3.4, DARK, [PI / 2, 0, 0], 14); Q.whole(); for (const s of [-1, 0, 1]) Q.solid(...Q.loc(-62, -18, .9, s * 3.4, .7), 2.2); Q.bank(-63, -18, 7, 5, 2, .9); } yield;
  // spoil heaps, the crew's huts, lamps down the road
  for (let i = 0; i < 9; i++) { const a = i * .68 + 1.0, [r, f] = at(a, 66 + i % 3 * 6); if (Math.abs(r) + Math.abs(f) > 40) { Q.bank(r, f, 9, 7, 3 + i % 3, a); Q.rubble(r, f, 8, 3, 2); } } const h1_ = Q.home(20, 62, PI, 9, 7, { vent: 5 }), h2_ = Q.home(34, 56, PI + .4, 8, 7, { hole: [.4, .7] }), h3_ = Q.home(-18, 64, PI, 10, 8, {}); Q.inside(20, 62, PI, h1_, [['bed', -2.6, -1.2], ['bed', -.9, -1.6], ['bed', 1.0, -1.6], ['lamp', 1, .6]]); Q.inside(-18, 64, PI, h3_, [['table', 0, -.6], ['stool', -1, .4], ['stool', 1, .4], ['shelf', 3.2, -2.4], ['board', -1.4, -3.1]]); yield;
  for (let i = 0; i < 16; i++) { const v = .1 + i * .19, a = v * 6.28318, q = R0 - (v + .28) / PIT.turns * (R0 - PIT.floor) + (v < 1 ? .2 : 0), [r, f] = at(a, q); if (q < 10) break; const K2 = Q.put(r, f, a, pg(r, f)); K2.tube([[0, -.4, 0], [0, 2.4, 0], [0, 2.7, -.4]], .06, DARK, { seg: 4, n: 3 }); K2.ball([0, 2.5, -.45], [.2, .26, .2], i % 4 === 1 ? GLOW : LENS, 9, 6, { w: CYAN }); Q.whole(); Q.solid(r, f, .14); } return Q;
}

/* ---------- many copies of a few shapes ---------- */
// near and far versions of each kind; every frame only the copies in view are handed to the card
class Flock {
  constructor() { this.g = new T.Group(); this.kinds = {}; this.items = []; this.fr = new T.Frustum(); this.pm = new T.Matrix4(); }
  kind(id, cut, end) { return this.kinds[id] ??= { cut, end, n: 0, near: [], far: [], a: 0, b: 0 }; }
  shape(id, which, geo, material, shade = true) { const m = new T.InstancedMesh(geo, material, Math.max(1, this.kinds[id].n)); m.frustumCulled = false; m.count = 0; if (shade) m.layers.enable(1); this.kinds[id][which].push(m); this.g.add(m); }
  add(id, x, y, z, yaw, s = 1, sy = s, r = 12, rx = 0, rz = 0) { this.kinds[id].n++; this.items.push({ k: this.kinds[id], m: M4(x, y, z, rx, yaw, rz, [s, sy, s]), at: new T.Vector3(x, y + r * .8, z), r: r * 1.15 }); }
  update(cam) {
    this.fr.setFromProjectionMatrix(this.pm.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); const s = this.s ??= new T.Sphere(); for (const i in this.kinds) this.kinds[i].a = this.kinds[i].b = 0;
    for (const o of this.items) { const k = o.k, d = Math.hypot(o.at.x - cam.position.x, o.at.z - cam.position.z); if (d > k.end) continue; if (d > 75) { s.center.copy(o.at); s.radius = o.r * 1.25 + 4; if (!this.fr.intersectsSphere(s)) continue; } if (d < k.cut && k.near.length) { for (const m of k.near) if (k.a < m.instanceMatrix.count) m.setMatrixAt(k.a, o.m); k.a++; } else { for (const m of k.far) if (k.b < m.instanceMatrix.count) m.setMatrixAt(k.b, o.m); k.b++; } }
    for (const i in this.kinds) { const k = this.kinds[i]; for (const [l, n] of [[k.near, k.a], [k.far, k.b]]) for (const m of l) { m.count = Math.min(n, m.instanceMatrix.count); m.visible = n > 0; m.instanceMatrix.needsUpdate = n > 0; } }
  }
}
// a workbench at the origin of nowhere: the same tools, but the ground is flat and nothing collides
class Bench extends Site {
  constructor() { super('city'); this.A = [0, 0, 0]; this.y0 = 0; this.big = new T.Matrix4(); this.whole(); this.mats = [cityStone, citySkin]; }
  g() { return 0; } xz(r, f) { return [r, f]; } solid() { }
  box(x, y, z, hx, hy, hz, o = {}) { this.G.poly(planes([hx, hy, hz], { bev: 1, chip: .1, rough: .004, ...o }), o.k ?? 1, place(x, y, z, o.yaw, o.pit, o.rol), o.id ?? 3 + Math.floor(rnd(0, 40)), o.off ?? 0); }
  tor(x, y, z, R, r, rx = 0, ry = 0, arc = 6.283, n = 40) { const g = new T.TorusGeometry(R, r, 4, n, arc); g.rotateX(rx); g.rotateY(ry); this.G.take(g, 3, x, y, z); }
}
// slanted break for the top of a block: hy = its half height
const snap = (hy, a, b = 0) => [[...nrm(a, 1, b), hy * .93 * nrm(a, 1, b)[1]]];
// the towers. each draws itself coarse (hi = false) or with everything on. [draw, half width, half depth, height]
const TOWERS = {
  twin: [(B, hi) => { B.box(-7.6, 62, 0, 5.6, 78, 10.5, { cut: snap(78, .5), id: 5 }); B.box(6.6, 48, 1.5, 6.4, 64, 9, { cut: snap(64, -.7, .2), id: 9 }); B.box(-.4, 34, 0, 2.6, 50, 7, { k: 2, id: 12 }); for (const y of [38, 74]) B.box(0, y, 0, 14.6, 1.6, 11.4, { k: 0, id: 20 }); B.tor(.2, 92, 10.6, 5.6, .5); B.box(0, 5, 0, 15.5, 7, 12.5, { k: 2, id: 14 });
    if (hi) { for (let i = 0; i < 9; i++) B.box(-7.6, 14 + i * 13, 0, 6.1, .45, 11, { k: 0, id: 21 }); for (let i = 0; i < 7; i++) B.box(6.6, 18 + i * 12, 1.5, 6.9, .45, 9.5, { k: 0, id: 22 }); for (const x of [-12, -9.4, -5, -2.9]) B.box(x, 60, 10.6, .4, 70, .5, { k: 1, id: 24 }); for (const [x, y] of [[-13.4, 22], [13.2, 44], [13.2, 27], [-13.4, 66]]) { B.box(x, y, 2, 1.8, 3, 3, { k: 1, bev: 3, chip: .25 }); B.box(x, y + 3.4, 2, 2.1, .3, 3.4, { k: 0 }); } for (const s of [-1, 1]) tube(B.G, [V3(s * 13.6, 2, 6), V3(s * 13.6, 40, 6), V3(s * 13.2, 41, 3), V3(s * 13.2, 88, 3)], .5); torn(B.G, -3, 128, 6, 26, .32, 4, true); torn(B.G, 12, 104, 5, 22, .3, 4); tube(B.G, [V3(-8, 138, 0), V3(-8, 158, 0)], .3, 0); } }, 15.5, 12.5, 142],
  steps: [(B, hi) => { [[17, 24], [14, 47], [11, 68], [8, 88], [4.6, 110]].forEach(([w, y], i) => { const lo = i ? [24, 47, 68, 88][i - 1] - 2 : -14, h = (y - lo) / 2; B.box(0, lo + h, 0, w, h, w * .86, { k: i % 2 ? 1 : 2, id: 6 + i * 3, ...(i === 4 ? { cut: snap(h, .6, .3) } : {}) }); B.box(0, y, 0, w + .8, .7, w * .86 + .8, { k: 0, id: 30 }); }); B.tor(0, 80, 0, 13, .55, PI / 2); B.tor(0, 57, 9.9, 3.4, .4);
    if (hi) { for (const [w, y, l] of [[17, 24, 26], [14, 47, 22], [11, 68, 20]]) for (const a of [-1, 1]) for (const b of [-1, 1]) { B.box(a * w * .92, y - l / 2, b * w * .8, 1.5, l / 2 + 3, 1.5, { k: 1, bev: 3, chip: .2 }); B.box(a * w * .4, y + 1.4, b * w * .8, 1.6, 1.4, 1.2, { k: 0, bev: 3, chip: .3 }); } for (let i = 0; i < 5; i++) B.box(0, 5 + i * 4.4, 0, 17.4, .25, 15, { k: 0, id: 31 }); for (const [x, z, y] of [[16.4, 4, 24], [-13.4, 3, 47], [10.4, -3, 68]]) torn(B.G, x, y, z, 20, .3, 4, true); for (let i = 0; i < 6; i++) { const a = i * 1.05; tube(B.G, [V3(C(a) * 7, 81, S(a) * 6), V3(C(a) * 13, 80, S(a) * 13)], .22, 0); } } }, 17, 14.6, 110],
  needle: [(B, hi) => { const seg = (y0, y1, r0, r1, id, k = 1, cut = []) => { const h = (y1 - y0) / 2, t = (r0 - r1) / (2 * h), P = [[0, 1, 0, h], [0, -1, 0, h], ...cut]; for (let i = 0; i < 8; i++) { const a = (i + .5) / 8 * 6.283, n = nrm(C(a), t, S(a)); P.push([...n, (r0 + r1) / 2 * n[1] / (t || 1) * (t ? t : 0) + (r0 + r1) / 2 * Math.hypot(n[0], n[2])]); } B.G.poly(P, k, place(0, y0 + h, 0), id, 0); }; seg(-14, 26, 13, 11.6, 4, 2); seg(26, 84, 9.6, 7.6, 8); seg(84, 150, 7, 4.6, 11); seg(150, 214, 3.8, 1.2, 15, 1, snap(32, .5)); for (const [y, r] of [[26, 13], [84, 9], [150, 6]]) seg(y - 1.5, y + 1.5, r, r, 33, 0); B.tor(0, 100, 0, 14, .6, PI / 2 + .1); B.tor(0, 128, 0, 10.5, .5, PI / 2 - .12, 0, 5); B.tor(0, 166, 0, 8, .4, PI / 2);
    if (hi) { for (let i = 0; i < 8; i++) { const a = i / 8 * 6.283; tube(B.G, [V3(C(a) * 13.2, -4, S(a) * 13.2), V3(C(a) * 11, 27, S(a) * 11), V3(C(a) * 8.4, 84, S(a) * 8.4), V3(C(a) * 5, 150, S(a) * 5)], .55, 0); if (i % 2) { tube(B.G, [V3(C(a) * 6.6, 101, S(a) * 6.6), V3(C(a) * 14, 100, S(a) * 14)], .28, 0); torn(B.G, C(a) * 14, 100, S(a) * 14, 18, .22, 3, i === 3); } B.box(C(a) * 10.6, 44 + i * 5, S(a) * 10.6, 1.4, 2.6, 1.4, { yaw: a, k: 1, bev: 2 }); } for (let i = 0; i < 5; i++) seg(3 + i * 4.6, 3.5 + i * 4.6, 13.2 - i * .2, 13.2 - i * .2, 34, 0); } }, 12.4, 12.4, 212],
  gate: [(B, hi) => { for (const s of [-1, 1]) { B.box(s * 15, 28, 0, 5.4, 42, 7, { id: 5 + s, bev: 0 }); B.box(s * 15, 3, 0, 6.6, 9, 8.4, { k: 0, id: 14 }); B.box(s * 14, 104, 0, 6.4, 10, 6.4, { cut: snap(10, s * .5), id: 9 + s }); } for (let i = 0; i < 16; i++) { const a = i / 16 * 6.283 + .196; if (i === 2 || i === 3) continue; B.box(C(a) * 17.6, 82 + S(a) * 17.6, 0, 3.4, 4.0, 6.2, { rol: a, k: i % 2 ? 1 : 0, id: 17 + i % 3, bev: 0, off: i * 3 }); } B.tor(0, 82, 6.3, 14.6, .5); B.tor(0, 82, -6.3, 14.6, .5); B.box(0, 58, 0, 14, 2.2, 5.4, { k: 0, id: 26 });
    if (hi) { B.tor(0, 82, 0, 11, .3, 0, .5, 5.2); for (const s of [-1, 1]) { for (let i = 0; i < 6; i++) B.box(s * 15, 10 + i * 10, 0, 5.8, .4, 7.4, { k: 0, id: 28 }); tube(B.G, [V3(s * 20.8, 0, 3), V3(s * 20.8, 50, 3), V3(s * 19.6, 62, 3)], .5); torn(B.G, s * 9, 56, 3, 24, .3, 4, s > 0); } cables(B.G, [-12, 66, 5], [12, 66, 5], 9, 4, .3); fang(B.G, 0, 56, 0, 2.2, 13, { n: 3 }); } }, 21, 8.4, 112],
  crystal: [(B, hi) => { [[0, 0, 7.6, 130, .5, 5], [-9.5, 3, 5.6, 96, -.8, 8], [8.6, 4.6, 5.2, 82, .9, 11], [4, -8.6, 6, 104, .6, 14], [-6.6, -7.6, 5, 66, -.6, 17], [12.8, -3.6, 4, 50, 1, 20], [-1.6, 10, 4.4, 58, -.5, 23]].forEach(([x, z, r, h, sl, id], i) => { const hh = (h + 14) / 2, P = [[...nrm(sl, 1, .3), hh * .92 * nrm(sl, 1, .3)[1]], [0, -1, 0, hh]]; for (let j = 0; j < 6; j++) { const a = j / 6 * 6.283 + i, n = nrm(C(a), .012, S(a)); P.push([...n, r]); } B.G.poly(P, i % 3 === 2 ? 2 : 1, place(x, hh - 14, z), id, i * 4); if (hi) { for (let j = 1; j < h / 15; j++) { const Q = P.map((p, q) => q < 2 ? [0, q ? -1 : 1, 0, .4] : [p[0], p[1], p[2], r + .35]); B.G.poly(Q, 0, place(x, j * 14 + i, z), id + 20); } if (i % 2) torn(B.G, x + r * .8, h * .7, z, 18, .28, 4, i === 3); } }); B.tor(0, 70, 0, 17, .5, PI / 2 + .16, 0, 5.4); }, 15, 14, 130],
  slab: [(B, hi) => { B.box(0, 40, 0, 10, 54, 13, { k: 2, id: 6, cut: snap(54, .9, .35) }); B.box(8.4, 26, 0, 5, 40, 11, { k: 1, id: 9, cut: snap(40, -.4) }); B.box(-3, 100, -4, 3.4, 9, 5, { k: 1, id: 12, cut: snap(9, .8), rol: .1 }); B.box(0, 2, 0, 14.4, 8, 15, { k: 0, id: 16 });
    for (let i = 0; i < (hi ? 6 : 2); i++) B.box(5.4 - i * 1.1, 78 + i * 4.4 - (hi ? 0 : -6), 0, 6, .4, 11 - i * .7, { k: 0, bev: 3, chip: .4, id: 18 }); if (hi) { for (let i = 0; i < 16; i++) B.box(0, 12 + i * 4.4, 0, 10.5, .28, 13.5, { k: 0, id: 19 }); for (let i = 0; i < 8; i++) torn(B.G, rnd(4, 11), 74 + rnd(0, 12), rnd(-10, 10), rnd(8, 26), .28, 3, i === 2); for (const z of [-8, 0, 8]) B.box(13.6, 26, z, .6, 38, .9, { k: 1, id: 22 }); for (let i = 0; i < 7; i++) tube(B.G, [V3(rnd(-4, 6), 72, rnd(-9, 9)), V3(rnd(-4, 6), 96 + rnd(0, 10), rnd(-9, 9))], .2, 0); } }, 14.4, 15, 98],
  stack: [(B, hi) => { [[0, 0, 11, 16, 13], [2.6, 14, 10, 15, 12], [-2.2, 28, 10.6, 14, 11.4], [1.4, 41, 8.4, 13, 10], [-1, 53, 6, 12, 7.4]].forEach(([x, y, w, h, d], i) => { B.box(x, y + h / 2 - (i ? 0 : 5), i % 2 ? 1.6 : -1, w, h / 2 + (i ? 0 : 6), d, { k: 2, id: 5 + i * 4, ...(i === 4 ? { cut: snap(6, .8) } : {}) }); B.box(x, y + h, i % 2 ? 1.6 : -1, w + 1.2, .5, d + 1.2, { k: 0, id: 30 }); if (hi) for (const s of [-1, 1]) { B.box(x + s * (w + .9), y + h + 1, 0, .2, .9, d, { k: 0, id: 31 }); B.box(x + s * w * .5, y + h + 1.6, d * .5, 1.2, 1.6, 1, { k: 1, bev: 2 }); torn(B.G, x + s * w, y + h, d * s * .7, 9, .18, 3, i === 1); } }); B.tor(2.6, 22, 13.4, 3, .35); }, 13, 14, 65],
};
const LOW = {
  block: [(B, hi) => { B.box(0, 5, 0, 9.4, 11, 7.6, { k: 2, id: 5, cut: snap(11, .35, .1) }); B.box(6, 3, 2, 5, 7, 7.4, { k: 1, id: 8, cut: snap(7, -.4) }); if (hi) { for (const y of [4.6, 9]) B.box(0, y, 0, 9.8, .25, 8, { k: 0, id: 12 }); for (let i = 0; i < 4; i++) B.box(rnd(-7, 7), rnd(3, 11), 7.8, 1.0, .7, .6, { k: 1 }); torn(B.G, 5, 13, 7.5, 7, .1, 3); } }, 10, 8, 16],
  row: [(B, hi) => { for (let i = 0; i < 4; i++) B.box(-12 + i * 8, 1.5 + i % 2, 0, 3.9, 7.5 + i % 2 * 1.4 - (i === 2 ? 2 : 0), 6, { k: i % 2 ? 1 : 2, id: 5 + i * 3, cut: snap(7.5, [.2, -.3, .9, -.2][i]) }); B.box(0, .4, 5, 16.4, 4, 2.4, { k: 0, id: 20 }); if (hi) for (let i = 0; i < 8; i++) B.box(-14 + i * 4, 3, 7.6, .4, 5, .4, { k: 1, id: 22, bev: 0 }); }, 16.2, 7.4, 10],
  vault: [(B, hi) => { const n = hi ? 9 : 5; for (let i = 0; i < n; i++) { const a = (i + .5) / n * PI; B.box(C(a) * 7, -1 + S(a) * 9, 0, .6, 12.6 * PI / 2 / n * 1.06, 12, { rol: a, k: i % 3 ? 1 : 0, id: 5 + i % 2 * 3, bev: 0 }); } B.box(0, 2, -11, 6.6, 6, .6, { k: 2, id: 14 }); for (const z of [-11.6, 0, 11.6]) { const g = new T.TorusGeometry(8, .4, 4, 14, PI); g.scale(.95, 1.16, 1); B.G.take(g, 3, 0, -1, z); } }, 8, 12.4, 9],
  huts: [(B, hi) => { for (const [x, z, w, h, sl] of [[-6, 2, 4.6, 7, .4], [3.4, -3, 5, 10, -.5], [8, 5, 3.4, 5.4, .7], [-2, 8, 3, 4, -.3]]) { B.box(x, h / 2 - 2, z, w, h / 2 + 2, w * .9, { k: h > 8 ? 2 : 1, bev: hi ? 3 : 1, cut: snap(h / 2 + 2, sl) }); if (hi) { B.box(x, h * .7, z, w + .3, .2, w * .9 + .3, { k: 0 }); tube(B.G, [V3(x, h * .6, z), V3(x, h + 4, z)], .09, 0); } } }, 12, 11, 10],
};
const PROPS = {      // small things that fill the streets. [draw, circle to bump into, how tall]
  lamp: [B => { B.lamp(0, 0, 0, .04, AMBER); }, .35, 6], tall: [B => { const K = B.K; K.lathe([[1.0, -1], [.95, .4], [.5, .9], [.34, 1.6]], SHELL, 9); K.tube([[0, 1, 0], [0, 7, 0], [0, 11.5, 0]], t => .3 - .14 * t, SHELL, { seg: 6, n: 3 }); for (const s of [-1, 1]) { K.tube([[0, 9.4, 0], [s * 1.6, 10.6, 0], [s * 2.6, 10.0, 0]], .12, SHELL, { seg: 5, n: 5 }); K.ball([s * 2.6, 9.5, 0], [.42, .56, .42], GLOW, 9, 6, { w: AMBER }); K.cyl([s * 2.6, 10, 0], .2, .3, .2, GOLD, [0, 0, 0], 7); } K.ring([0, 11.9, 0], .8, .09, [0, 0, 0], GOLD, 20); }, .8, 12],
  slabs: [B => { for (const [x, z, a, l] of [[0, 0, .2, 2.4], [1.8, 1.4, 1.1, 1.5], [-1.6, 1, 2.2, 1.7], [.4, -1.8, .6, 1.2]]) B.box(x, .3, z, l, .55, .9, { yaw: a, rol: rnd(-.25, .25), pit: rnd(-.2, .2), k: x ? 0 : 1, bev: 4, chip: .3, rough: .05 }); }, 1.9, 2], rocks: [B => { for (let i = 0; i < 9; i++) { const a = i * 2.4, d = .5 + i * .38, s = 1.15 - i * .1; B.box(C(a) * d, s * .15, S(a) * d, s, s * .6, s * .8, { yaw: a, rol: rnd(-.4, .4), k: 0, bev: 5, chip: .4, rough: .14 }); } }, 1.6, 2],
  drum: [B => { for (let i = 0; i < 4; i++) drum(B.G, i * 2.5 - 3.6, .5 + i % 2 * .08, S(i * 2) * .5, 1.15, 1.15, rnd(-.12, .12), 0, 1.571); }, 1.3, 3], seat: [B => { const K = B.K; K.box([0, .5, 0], 3.2, .22, .9, SHELL, [0, 0, 0], .07); for (const s of [-1, 1]) K.box([s * 1.2, .1, 0], .4, 1, .7, DARK, [0, 0, 0], .05); K.plate((u, v) => V3((u - .5) * 3.2, .65 + v * .7, -.4 - v * .15), 4, 1, .08); }, .9, 2],
  car: [B => { const K = B.K, h = (a0, a1, v0, v1) => (u, v) => { const q = lerp(v0, v1, v), z = lerp(-2.6, 2.6, q), w = S(PI * (.05 + .9 * q)) ** .5, a = lerp(a0, a1, u); return V3(PW(C(a), .7) * 1.25 * w, .75 + PW(S(a), .7) * (S(a) > 0 ? .95 : .6) * w, z); }; K.plate(h(PI, 2 * PI, 0, 1), 8, 9, .05, { uv: [3, 5] }); K.plate(h(0, PI, 0, .3), 8, 3, .05, { uv: [3, 2] }); K.plate(h(0, PI, .8, 1), 8, 2, .05, { uv: [3, 1] }); K.plate(h(.5, PI - .5, .32, .66), 6, 3, .05, { k: PANE, uv: [2, 2] }); for (const s of [.31, .67, .8]) K.tube([0, .25, .5, .75, 1].map(u => h(0, PI, 0, 1)(u, s)), .05, GOLD, { seg: 4, n: 6 }); K.ball([0, .8, 2.5], [.5, .1, .1], GLOW, 8, 5, { w: AMBER }); }, 1.6, 2.4],
  halo: [B => { B.K.ring([0, 2.0, 0], 3.4, .3, [.2, 0, .4], GOLD, 34, 4.6, 5); B.K.ring([0, 2.0, 0], 2.7, .12, [.2, 0, 1.2], DARK, 28, 4.2); for (let i = 0; i < 4; i++) B.K.torn([C(i) * 3.2, 2 + S(i) * 3, 0], [C(i), 0, .5], 2, .05); }, 1.4, 5],
};

/* ---------- Meridian, the great city ---------- */
// local metres: X to the right and Z back toward the crash, from the Light Well in the middle
const CX = 520, CZ = -2750, W2 = (X, Z) => [CX + X, CZ + Z], WELL = 12.4;
const ROADS = {      // [points, half width, height at the first end, at the last]. No height = it runs out into the sand
  ave: [[[0, 470], [0, 70]], 13, null, WELL], hall: [[[10, 190], [-62, 190]], 6.5, 'ave', null], market: [[[-10, 190], [205, 190]], 7, 'ave', null], street: [[[70, 28], [118, 30]], 6.5, WELL, null], yard: [[[-48, -52], [-86, -122]], 6.5, WELL, null],
  north: [[[0, -70], [0, -345]], 9, WELL, null], west: [[[-70, 8], [-330, 34]], 7.5, WELL, null], east: [[[54, -48], [262, -222]], 7, WELL, null], ring: [[[-12, 352], [-150, 330], [-262, 220], [-318, 60]], 6, null, null], ring2: [[[12, 366], [104, 348], [196, 290], [285, 180], [330, 20], [292, -160]], 6, null, null],
};
const roads = {};
for (const [id, [pts, hw, a, b]] of Object.entries(ROADS)) {      // a smooth deck laid over the highest sand under it
  const S0 = []; for (let i = 0; i + 1 < pts.length; i++) { const [x0, z0] = pts[i], [x1, z1] = pts[i + 1], L = Math.hypot(x1 - x0, z1 - z0), n = Math.round(L / 10); for (let j = i ? 1 : 0; j <= n; j++) S0.push([lerp(x0, x1, j / n), lerp(z0, z1, j / n)]); }
  const hi = S0.map(([x, z]) => { let h = -99; for (let u = -hw; u <= hw; u += hw / 2) for (let v = -hw; v <= hw; v += hw) h = Math.max(h, height(CX + x + u, CZ + z + v)); return h + .45; }); let y = hi.map((_, i) => Math.max(...hi.slice(Math.max(0, i - 1), i + 2))); for (let k = 0; k < 5; k++) y = y.map((v, i) => (y[Math.max(0, i - 1)] + v * 2 + y[Math.min(y.length - 1, i + 1)]) / 4);
  const end = (h, i) => { const [x, z] = S0[i]; if (h === 'ave') return roads.ave.at(z); return h ?? height(CX + x, CZ + z) - .35; }, y0 = end(a, 0), y1 = end(b, S0.length - 1), n = S0.length - 1; y = y.map((v, i) => { const s = Math.min(1, i / 4), t = Math.min(1, (n - i) / 4); return lerp(y1, lerp(y0, v, s * s * (3 - 2 * s)), t * t * (3 - 2 * t)); });
  roads[id] = { hw, P: S0.map(([x, z], i) => [x, z, y[i]]), at: z => { const l = roads[id].P; let i = 0; while (i < l.length - 2 && l[i + 1][1] > z) i++; const t = Math.min(1, Math.max(0, (l[i][1] - z) / (l[i][1] - l[i + 1][1]))); return lerp(l[i][2], l[i + 1][2], t); } };
}
const onRoad = (x, z, e, not) => { for (const [id, r] of Object.entries(roads)) if (id !== not) for (let i = 0; i + 1 < r.P.length; i++) { const [a, b] = r.P[i], [c, d] = r.P[i + 1], L = (c - a) ** 2 + (d - b) ** 2, t = Math.min(1, Math.max(0, ((x - a) * (c - a) + (z - b) * (d - b)) / L)); if (Math.hypot(a + (c - a) * t - x, b + (d - b) * t - z) < r.hw + e) return true; } return false; };
// halls you can walk into: X, Z, wide, deep, tall, yaw, doors, which corner fell
const HALLS = [[-44, 120, 26, 20, 9, 0, [[1, .5], [2, .4]], 3], [47, 122, 24, 22, 10, 0, [[3, .5], [0, .5]], 1], [-46, 262, 22, 18, 8, 0, [[1, .5]], 0], [58, 232, 24, 18, 9, 0, [[3, .5], [2, .5]], 1], [122, 228, 24, 18, 8, 0, [[2, .4]], 0], [172, 158, 28, 20, 10, 0, [[0, .5], [3, .5]], 2], [-34, -170, 24, 22, 11, 0, [[1, .5], [0, .4]], 3], [36, -190, 22, 24, 9, 0, [[3, .5]], 1], [36, -290, 26, 20, 9, 0, [[3, .5], [0, .5]], 2], [-150, 48, 26, 18, 9, 0, [[2, .5], [1, .5]], 0], [-218, -6, 24, 20, 10, 0, [[0, .5]], 2], [148, -98, 24, 20, 9, .7, [[3, .5], [1, .5]], 1], [236, -168, 34, 24, 14, .7, [[0, .3], [3, .5]], 2], [-262, 66, 22, 18, 8, 0, [[0, .5], [1, .4]], 3]];
const KEEP = [[-120, 190, 74], [180, 30, 78], [-120, -180, 74], [0, 0, 84], [52, 300, 34], [92, 292, 20], [-52, 393, 15], [-78, 390, 18], [-104, 388, 19], [-134, 381, 19], [-168, 372, 26], [-214, 352, 24], [-268, 330, 22], [-205, -72, 22], [160, 192, 26], [0, -322, 30], [-318, 40, 18], [262, -222, 20], ...HALLS.map(h => [h[0], h[1], Math.hypot(h[2], h[3]) / 2 + 3])];
const spots = () => KEEP.concat(MACHINES.city.map(m => [m[1], m[2], 5]));      // and round every machine
const BEAMS = [];    // columns of light: x, y, z, width at the foot, at the top, height, seen from here on, until here

// sand banked up against both sides of every road and round the square, so you can walk or drive on and off anywhere
function shoulders() {
  const p = [], n = [], a = [], d = []; const tri = (A, B, D) => { const ux = B[0] - A[0], uy = B[1] - A[1], uz = B[2] - A[2], vx = D[0] - A[0], vy = D[1] - A[1], vz = D[2] - A[2]; let x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx; const l = Math.hypot(x, y, z); if (l < 1e-6) return; if (y < 0) { [B, D] = [D, B]; x = -x; y = -y; z = -z; } for (const q of [A, B, D]) { p.push(...q); n.push(x / l, y / l, z / l); a.push(0, 0, 0, 0); d.push(2); } };
  const out = (x, z, nx, nz, y) => { let L = 4, g = 0; for (let k = 0; k < 5; k++) { g = height(CX + x + nx * L, CZ + z + nz * L) - .3; L = Math.min(34, Math.max(3.5, (y - g) * 3.1)); } return [[CX + x - nx * .5, y - .03, CZ + z - nz * .5], [CX + x + nx * .1, y - .04, CZ + z + nz * .1], [CX + x + nx * L * .5, lerp(y, g, .5) + .05, CZ + z + nz * L * .5], [CX + x + nx * L, g, CZ + z + nz * L]]; };
  const strip = R => { for (let i = 0; i + 1 < R.length; i++) { const A = R[i], B = R[i + 1]; if (!A || !B) continue; for (let j = 0; j < 3; j++) { tri(A[j], B[j], A[j + 1]); tri(B[j], B[j + 1], A[j + 1]); } } };
  for (const [id, r] of Object.entries(roads)) for (const s of [-1, 1]) strip(r.P.map(([x, z, y], i) => { const A = r.P[Math.max(0, i - 1)], B = r.P[Math.min(r.P.length - 1, i + 1)], L = Math.hypot(B[0] - A[0], B[1] - A[1]), nx = (B[1] - A[1]) / L * s, nz = -(B[0] - A[0]) / L * s, X = x + nx * r.hw, Z = z + nz * r.hw; return onRoad(X, Z, 1, id) || Math.hypot(X, Z) < 75 ? null : out(X, Z, nx, nz, y); }));
  strip(Array.from({ length: 73 }, (_, i) => { const t = i / 72 * 6.28318, x = S(t), z = C(t); return onRoad(x * 78, z * 78, 1) ? null : out(x * 76, z * 76, x, z, WELL); }));
  const g = new T.BufferGeometry(), f = (k, v, s) => g.setAttribute(k, new T.Float32BufferAttribute(v, s)); f('position', p, 3); f('normal', n, 3); f('aP', a, 4); f('aId', d, 1); const m = new T.Mesh(g, bankMat); return m;
}
const bankMat = mat(AIR + `void main(){ vec3 n=normalize(gl_FrontFacing?vN:-vN); float l=dot(n,uSun), s=shadow(vW+n*.2), nz=n3(vW*.35), hz=1.-exp(-pow(vZ/620.,1.3)); vec3 lo=vec3(.40,.21,.40), c=mix(vec3(.80,.35,.47),vec3(.95,.50,.48),smoothstep(.20,.36,l+(nz-.5)*.2)); vec3 o=mix(lo,c,smoothstep(.10,.17,l*s)); o=mix(o,vec3(.42,.17,.36),pen(vW.x*.7+vW.z*1.1+nz*2.2,.13*smoothstep(.35,.6,nz),9.)*.55*(1.-smoothstep(30.,160.,vZ))); put(mix(o,skyAt(vW),hz*.94),(viewMatrix*vec4(n,0.)).xyz,vZ,.001,hz); }`);
function layout(F, out) {      // where every tower stands. Decided once, before anything is drawn
  const KEEP = spots(), put = [], fits = (x, z, r) => !onRoad(x, z, r * .8 + 4) && !KEEP.some(k => Math.hypot(k[0] - x, k[1] - z) < k[2] + r * .75) && !put.some(p => Math.hypot(p[0] - x, p[1] - z) < (p[2] + r) * .84 + 3);
  const add = (id, x, z, yaw, s, sy) => { const [, w, d, h] = TOWERS[id] ?? LOW[id], r = Math.max(w, d) * s; put.push([x, z, r]); const [X, Z] = W2(x, z), y = height(X, Z) - 1, q = Math.round(yaw / (PI / 2)) % 2 ? [d, w] : [w, d], a = TOWERS[id] ? 0 : yaw; F.add(id, X, y, Z, yaw, s, sy, h * sy * .55 + r * .5); wallBox(X, Z, TOWERS[id] ? 0 : yaw, (TOWERS[id] ? q[0] : w) * s, (TOWERS[id] ? q[1] : d) * s, y - 20, y + h * sy); if (id !== 'gate') HOMES.push({ x: X, z: Z, yaw: TOWERS[id] ? 0 : yaw, w: (TOWERS[id] ? q[0] : w) * s, d: (TOWERS[id] ? q[1] : d) * s, tall: !!TOWERS[id], id }); solid(X, Z, Math.min(w, d) * s * .96); if (id === 'gate') return; };
  for (const id in TOWERS) F.kind(id, 190, 2200); for (const id in LOW) F.kind(id, 130, 1500); const T1 = Object.keys(TOWERS), L1 = Object.keys(LOW);
  // the canyon: the avenue's two walls, growing toward the well
  const wall = ['stack', 'slab', 'steps', 'twin', 'crystal', 'needle']; for (const s of [-1, 1]) for (let i = 0; i < 12; i++) { const z = 428 - i * 31 + (s > 0 ? 12 : 0), id = wall[Math.min(5, Math.floor(i / 2) + (i * 3 + (s > 0 ? 1 : 0)) % 3 - (i < 3 ? 1 : 0) + (i < 1 ? 1 : 0))] ?? 'slab', k = .72 + i * .035, r = Math.max(TOWERS[id][1], TOWERS[id][2]) * k, x = s * (15 + 5 + r); if (z < 92 || KEEP.some(q => Math.hypot(q[0] - x, q[1] - z) < q[2] + r * .7)) continue; add(id, x, z, s > 0 ? -PI / 2 : PI / 2, k, k * rnd(.85, 1.15)); }
  for (const [id, a, R, s] of [['needle', .62, 118, 1], ['gate', -.45, 122, 1.05], ['needle', -1.95, 124, .95], ['twin', 2.75, 122, 1.15], ['crystal', -2.75, 118, 1.2], ['needle', 2.1, 150, 1.02]]) { const x = S(a) * R, z = C(a) * R; if (fits(x, z, 13 * s)) add(id, x, z, 0, s, s); }      // giants round the well
  for (let i = 0; i < 2600 && put.length < 235; i++) { const a = rnd(0, 6.283), R = 95 + 335 * rnd() ** .72, x = S(a) * R, z = C(a) * R, tall = R < 235 ? .9 : R < 320 ? .42 : .07, isT = rnd() < tall, id = isT ? pick(T1) : pick(L1), s = isT ? rnd(.7, 1.08) * (R > 235 ? .8 : 1) : rnd(.75, 1.25), [, w, d] = TOWERS[id] ?? LOW[id]; if (!fits(x, z, Math.max(w, d) * s)) continue; add(id, x, z, isT ? Math.floor(rnd(0, 4)) * PI / 2 : rnd(0, 6.283), s, s * rnd(.85, 1.25)); }
  // street things
  for (const [id, [, , h]] of Object.entries(PROPS)) F.kind(id, 1e9, id === 'tall' ? 320 : 170); const prop = (id, X, Z, y, yaw = rnd(0, 6.28), s = 1, rx = 0, rz = 0) => { const [x, z] = W2(X, Z); F.add(id, x, y ?? height(x, z), z, yaw, s, s, PROPS[id][2], rx, rz); solid(x, z, PROPS[id][1] * s); };
  for (const [id, r] of Object.entries(roads)) for (let i = 1; i + 1 < r.P.length; i++) { const [x, z, y] = r.P[i], [a, b] = r.P[i + 1], L = Math.hypot(a - x, b - z), nx = -(b - z) / L, nz = (a - x) / L, yaw = Math.atan2(nx, nz) + PI / 2; const at = o => [x + nx * o, z + nz * o]; if (id !== 'ave' && (Math.abs(x) < 20 && z > 60 || Math.hypot(x, z) < 80)) continue; if (id === 'ave') { if (i % 3 === 1) for (const s of [-1, 1]) prop('tall', ...at(s * 11), y, 0, 1, 0, i % 4 === 0 ? s * .07 : 0); if (i % 5 === 2) prop('car', ...at((i % 2 ? 1 : -1) * 6.5), y - .15, rnd(-.4, .4), 1, 0, rnd(-.1, .1)); if (i % 4 === 3) prop('seat', ...at((i % 8 === 3 ? 1 : -1) * 9.4), y, i % 8 === 3 ? -PI / 2 : PI / 2); if (i % 7 === 5) prop('slabs', ...at(i % 3 ? 8.6 : -8.6), y); } else { if (i % 3 === 1) prop('lamp', ...at((i % 2 ? 1 : -1) * (r.hw - .9)), y, yaw + (i % 2 ? PI : 0)); if (i % 9 === 4) prop('car', ...at(r.hw * .80), y - .1, yaw + PI / 2, 1, 0, .08); } }
  for (let i = 0, n = 0; i < 900 && n < 170; i++) { const a = rnd(0, 6.283), R = 80 + 340 * rnd() ** .7, x = S(a) * R, z = C(a) * R, id = pick(['rocks', 'rocks', 'slabs', 'slabs', 'drum', 'car', 'halo', 'lamp']); if (!fits(x, z, 1.5) || Math.abs(x) < 20 && z > 0) continue; prop(id, x, z, undefined, undefined, id === 'lamp' || id === 'car' ? 1 : rnd(.8, 1.7), rnd(-.08, .08), rnd(-.08, .08)); n++; }
  for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283 + .26; if (Math.abs(S(a)) < .3 || i % 3 === 0) continue; prop('tall', S(a) * 66, C(a) * 66, WELL, a); }
  return put;
}
function* city(P) {
  const F = P.flock = new Flock(), Q = new Site('city'), K = Q.K, G = Q.G; Q.mats = [cityStone, citySkin]; Q.range = 330; Q.plot = 95; P.box.add(F.g);
  const put = layout(F, P); yield;
  const mesh = (B, id, which) => { if (B.G.p.length) { const g = part(B.G.p, B.G.a, null, B.G.i, cityStoneI).geometry; F.shape(id, which, g, cityStoneI); } if (B.K.p.length) F.shape(id, which, B.K.geo(), citySkin); };
  for (const [id, d] of [...Object.entries(TOWERS), ...Object.entries(LOW)]) { const B = new Bench(); d[0](B, false); mesh(B, id, 'far'); yield; }
  // the floating city, its chains of cable, and the light that still climbs up to it
  const sky = P.city = new T.Group(); P.box.add(sky); { const hang = function* (x, y, z, S0, o) { const L = new Geo(), gold = []; yield* floating(L, x, y, z, S0, gold, o); yield; for (const [g, X, Y, Z] of gold) L.take(g, 3, X, Y, Z); yield; yield* pieces(sky, L, cityStone, 240, false); }; yield* hang(CX, 342, CZ - 6, 78, { arms: [[1, -.45, 3.1], [-1, -.30, 2.8], [.35, -1, 1.8], [-.4, 1, 2.1]] }); yield* hang(CX - 260, 236, CZ + 190, 27, { arms: [[1, .3, 2.4], [-1, .1, 2.2]] }); yield* hang(CX + 285, 262, CZ - 150, 33, { arms: [[-1, .3, 2.8], [1, -.2, 2]] }); }
  { const L = new Geo(); for (let i = 0; i < 30; i++) { const a = i * 2.4, R = 26 + i % 6 * 24, [x, z] = W2(S(a) * R, C(a) * R * .8), g = height(x, z), y0 = 296 - i % 5 * 9; if (onRoad(x - CX, z - CZ, 1)) continue; const whole = i % 3 !== 1, y1 = whole ? g - 1 : g + rnd(60, 150); for (let j = 0; j < 3; j++) { const b = rnd(0, 6), o = rnd(.4, 2.6), w = rnd(1, 5); tube(L, Array.from({ length: 9 }, (_, k) => { const t = k / 8; return V3(x + C(b) * o * (1 + t) + S(t * 4 + j) * w * t, lerp(y0, y1, t), z + S(b) * o * (1 + t) + C(t * 3 + j) * w * t); }), rnd(.22, .5)); } } yield* pieces(P.box, L, cityStone, 240); }
  BEAMS.push([CX, WELL, CZ, 9, 5, 140, 0, 1900]); P.box.add(beams(BEAMS.filter(b => b[0] === CX)), cityShafts()); yield;
  // the Light Well: eight ribs closing over a round hall, held by gold
  const wy = y => y - Q.y0; for (let i = 0; i < 8; i++) { const a = (i + .5) / 8 * 6.283, R = t => 40 - 10 * S(t * PI * .9) * (1 - t) - 24 * t ** 2.2, n = 13; run(G, Array.from({ length: n + 1 }, (_, j) => { const t = j / n; return [CX + C(a) * R(t), WELL - 6 + t * 162, CZ + S(a) * R(t)]; }), 3.4, 2.5, { face: a, k: 1, taper: t => 1.15 - .62 * t }); run(G, Array.from({ length: 8 }, (_, j) => { const t = j / 7; return [CX + C(a) * (60 - 22 * t ** 1.5), WELL - 6 + t * 66, CZ + S(a) * (60 - 22 * t ** 1.5)]; }), 1.7, 1.5, { face: a, k: 0 }); solid(CX + C(a) * 39, CZ + S(a) * 39, 4.3); solid(CX + C(a) * 59, CZ + S(a) * 59, 2.6); if (i % 4 === 3) yield; }
  for (const [y, R, r, tip] of [[34, 40, .9, 0], [66, 37, .8, .04], [98, 30, .8, -.05], [128, 22, .7, 0], [152, 15.5, .9, 0]]) K.ring([0, wy(WELL + y), 0], R, r, [PI / 2 + tip, 0, 0], GOLD, 90, y === 98 ? 5.4 : 6.283, 6); yield;
  for (let i = 0; i < 48; i++) { const a = (i + .5) / 48 * 6.283, q = ((a / (PI / 2) + .5) % 1 + 1) % 1; const gate = Math.abs(q - .5) < .17, x = C(a) * 36.5, z = S(a) * 36.5, top = i % 7 === 3 ? 9 : 14; if (!gate) { Q.b(x, wy(WELL + top / 2 - 1), z, [2.5, top / 2 + 1, 1.3], { yaw: PI / 2 - a, k: i % 3 ? 1 : 2, bev: 1, chip: .1, rough: .01 }); for (const s of [-1, 1]) solid(CX + C(a + s * .035) * 36.5, CZ + S(a + s * .035) * 36.5, 1.5); } else Q.b(x, wy(WELL + 12), z, [2.5, 2, 1.5], { yaw: PI / 2 - a, k: 0, bev: 1 }); } yield;
  { const [x, y, z] = [0, wy(WELL), 0]; K.lathe([[13.5, y - 1], [13.3, y + 1.1], [12.4, y + 1.5], [11.2, y + 1.3], [10.8, y - .5]], SHELL, 44); K.ring([0, y + 1.5, 0], 12.4, .16, [PI / 2, 0, 0], GOLD, 64); K.cyl([0, y + .35, 0], 10.8, 10.8, .1, GLOW, [0, 0, 0], 44, { w: AMBER }); for (const r of [4, 7.4]) K.ring([0, y + .46, 0], r, .16, [PI / 2, 0, 0], GOLD, 50); for (let i = 0; i < 30; i++) solid(CX + C(i * .2094) * 12.2, CZ + S(i * .2094) * 12.2, 1.35); for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283 + .26; K.tube([[C(a) * 15.5, y, S(a) * 15.5], [C(a) * 14.6, y + 5, S(a) * 14.6], [C(a) * 11, y + 8, S(a) * 11]], t => .42 - .26 * t, SHELL, { seg: 6, n: 7 }); K.ball([C(a) * 10.8, y + 8, S(a) * 10.8], .4, i % 3 ? LENS : GLOW, 10, 7, { w: AMBER }); solid(CX + C(a) * 15.4, CZ + S(a) * 15.4, .6); } } yield;
  // the round square it stands in
  disc(CX, CZ, 76, WELL); const lid = (r0, r1, n, k, y, keep) => { for (let i = 0; i < n; i++) { if (rnd() > keep) continue; const a0 = (i + .02) / n * 6.283, a1 = (i + .98) / n * 6.283, p = [[r0, a0], [r1, a0], [r1, a1], [r0, a1]].map(([r, a]) => [CX + C(a) * r, WELL + y, CZ + S(a) * r]); const v = [[0, 1, 2], [0, 2, 3]]; for (const t of v) for (const j of [t[0], t[2], t[1]]) { G.p.push(...p[j]); G.a.push(k, (j === 1 || j === 2 ? 1 : -1) * (r1 - r0) / 2, (j > 1 ? 1 : 0) * 8, 0); G.i.push(Math.floor(i * 7 % 40)); } } }; for (const [a, b, n] of [[14, 24, 20], [24.1, 34, 28], [34.1, 44, 36], [44.1, 54, 44], [54.1, 64, 52], [64.1, 76, 56]]) lid(a, b, n, 0, rnd(-.02, .0), 1.1); for (const r of [24, 44, 64]) lid(r - .18, r + .18, 60, 3, .03, .72); for (let i = 0; i < 8; i++) lid(24 + i * 0, 24.01, 1, 0, 0, 0); G.strip(...[0, -16].map(y => Array.from({ length: 64 }, (_, i) => [CX + C(i / 64 * 6.283) * 76, WELL + y, CZ + S(i / 64 * 6.283) * 76])), 1, 5, 0, 16, 478); yield;
  // the roads: thick decks with kerbs and a broken gold line down the middle
  for (const [id, r] of Object.entries(roads)) { for (let i = 0; i + 1 < r.P.length; i++) { const [a, b, y] = r.P[i], [c, d, e] = r.P[i + 1], L = Math.hypot(c - a, d - b), yaw = Math.atan2(c - a, d - b), pit = Math.atan2(y - e, L), [x, z] = W2((a + c) / 2, (b + d) / 2), m = (y + e) / 2, M = place(x, m - 3, z, 0).multiply(M4(0, 0, 0, 0, yaw, 0)).multiply(M4(0, 0, 0, pit, 0, 0)), w = r.hw, id2 = 4 + i % 5; floor(x, z, yaw, w, L / 2 + .3, y, e, true);
      const slab = (X, Y, Z, h, k, id3) => G.poly(planes(h, { bev: 0, rough: 0 }), k, M.clone().multiply(M4(X, Y, Z)), id3, i * 10); for (const s of id === 'ave' ? [-1, 0, 1] : [-.5, .5]) { const q = id === 'ave' ? w / 3 : w / 2; slab(s * q * 2, 0, 0, [q - .05, 3, L / 2 + .12], 0, id2 + s * 6 + 8); } for (const s of [-1, 1]) { rnd(-2, 2); const ex = (a + c) / 2 + C(yaw) * (w - .45) * s, ez = (b + d) / 2 - S(yaw) * (w - .45) * s; if (!onRoad(ex, ez, 3, id)) slab(s * (w - .45), 2.86, 0, [.45, .20, L / 2 - .1], 0, 30); } if (id === 'ave') { for (const s of [-4.35, 4.35]) if ((i + (s > 0)) % 4) slab(s, 3.02, 0, [.12, .03, L / 2 - .6], 3, 2); if (i % 6 === 3) { const g = new T.TorusGeometry(2.6, .13, 4, 36); g.rotateX(PI / 2); g.applyMatrix4(M4(0, 3.03, 0)).applyMatrix4(M); G.take(g, 3, 0, 0, 0); } } if (i % 6 === 5) yield; } } yield;
  P.box.add(shoulders()); yield;
  // gates across the avenue
  for (const [z, R, open] of [[452, 21, 2.45], [250, 24, 3.4]]) { const y = roads.ave.at(z); run(G, arc(CX, y + 2, CZ + z, R, -.12, open, 0, 16), 2.3, 3, { face: 0, k: 1, taper: t => 1.25 - .3 * t }); solid(CX + R, CZ + z, 3.8); if (open < 3) { G.poly(planes([2.6, 8, 3.2], { bev: 3, cut: snap(8, .6) }), 1, place(CX - R, y + 4, CZ + z), 4); } solid(CX - R, CZ + z, 3.8); if (open > 3) K.ring([0, wy(y + R * .62 + 5), z], R * .52, .3, [0, 0, 0], GOLD, 60, 5.2); for (let i = 0; i < 5; i++) torn(G, CX + rnd(-9, 9), y + R + .5, CZ + z, rnd(3, 9), .16, 3, i === 2); } yield;
  yield* climbs(Q); yield* flyovers(G);
  for (const [X, Z, w, d, h, yaw, doors, hurt] of HALLS) { Q.house(X, Z, w, d, h, yaw, { doors, hurt, roof: .74 }); const [x, z] = W2(X, Z); room(x, z, yaw, w / 2, d / 2); Q.lamp(...Q.loc(X, Z, yaw, w * .28, -d * .2), 0, .1, X > 0 ? AMBER : CYAN); Q.scrap(X, Z, 5, 5); yield; }
  // wires between towers, high up
  for (let i = 0, n = 0; i < put.length && n < 34; i += 3) { const a = put[i], b = put.find((p, j) => j > i && Math.hypot(p[0] - a[0], p[1] - a[1]) < 58 && p[2] > 9); if (!b || a[2] < 9) continue; const g = height(...W2(a[0], a[1])), y = g + rnd(20, 48); cables(G, [CX + a[0], y, CZ + a[1]], [CX + b[0], y + rnd(-10, 10), CZ + b[1]], rnd(3, 9), 3, .2); n++; if (n % 8 === 0) yield; }
  // market square, garden and quiet corners
  { const c = W2(160, 206); colonnade(G, ...c, 0, 7, 7, 1.0); colonnade(G, ...W2(0, -322), PI / 2, 6, 8, 1.1); yield; for (const [X, Z, l, c2] of [[140, 178, .1, AMBER], [186, 176, -.1, CYAN], [-24, -310, .1, AMBER], [24, -330, .1, CYAN]]) Q.lamp(X, Z, 0, l, c2); Q.rubble(196, 214, 8, 6, 2); Q.rubble(-30, -345, 9, 7, 2.2); Q.tank(98, 262, 3.4); Q.tank(-196, 40, 3.6); Q.shed(-236, 108, .4, 5, ['1111', '1011', '1101']); Q.shed(118, -152, 2.3, 5, ['1101', '1111', '0111']); } yield;
  // now the fine versions of everything that has been standing there as an outline
  for (const [id, d] of [...Object.entries(TOWERS), ...Object.entries(LOW)]) { const B = new Bench(); d[0](B, true); yield; mesh(B, id, 'near'); yield; } for (const [id, d] of Object.entries(PROPS)) { const B = new Bench(); d[0](B); mesh(B, id, 'near'); yield; }
  yield* Q.finish(P); for (const D of [hall, street, yard]) { const q = yield* D(); q.range = 150; q.plot = 80; yield* q.finish(P); } return null;
}
// places to climb: stepped terraces with ramps, a bridge to a roof garden, and a round tower with a road up the outside
function* climbs(Q) {
  const K = Q.K, G = Q.G, box = (X, Z, hw, hd, y0, y1, k, id, o = {}) => { const [x, z] = W2(X, Z); G.poly(planes([hw, (y1 - y0) / 2, hd], { bev: 0, rough: 0, ...o }), k, place(x, (y0 + y1) / 2, z), id, 0); }, solidBox = (X, Z, hw, hd, y0, y1) => { const [x, z] = W2(X, Z); wallBox(x, z, 0, hw, hd, y0, y1); floor(x, z, 0, hw, hd, y1, y1); };
  const ramp = (X0, Z0, X1, Z1, w, y0, y1) => { const L = Math.hypot(X1 - X0, Z1 - Z0), yaw = Math.atan2(X1 - X0, Z1 - Z0), [x, z] = W2((X0 + X1) / 2, (Z0 + Z1) / 2); floor(x, z, yaw, w, L / 2 + .2, y0, y1, false); G.poly(planes([w, .35, L / 2 + .3], { bev: 0, rough: 0 }), 0, place(x, (y0 + y1) / 2 - .35, z).multiply(M4(0, 0, 0, 0, yaw, 0)).multiply(M4(0, 0, 0, Math.atan2(y0 - y1, L), 0, 0)), 12, 0); for (const s of [-1, 1]) K.tube([[X0 + s * w * C(yaw), y0 + 1 - Q.y0, Z0 - s * w * S(yaw)], [X1 + s * w * C(yaw), y1 + 1 - Q.y0, Z1 - s * w * S(yaw)]], .07, GOLD, { seg: 4, n: 1 }); };
  // the Steps: each floor is set back, and a ramp runs along the ledge in front of it
  const X = 52, Z = 300, g = Math.max(...[[-22, 18], [22, 18], [0, 0], [-22, -18], [22, -18]].map(([a, b]) => height(...W2(X + a, Z + b)))) + .3, H = 6; let y = g; yield;
  for (let i = 0; i < 4; i++) { const hw = 24 - i * 2.4, back = Z - 18, front = Z + 16 - i * 7.6, hd = (front - back) / 2, y1 = y + H; box(X, back + hd, hw, hd, i ? y - .5 : y - 16, y1, i % 2 ? 1 : 2, 5 + i * 4); box(X, back + hd, hw + .4, hd + .4, y1 - .5, y1 - .02, 0, 30); solidBox(X, back + hd, hw, hd, i ? y - 1 : y - 16, y1); const s = i % 2 ? -1 : 1, rz = front + 2.4, a = i ? y : height(...W2(X - s * 21, rz)) - .1; ramp(X - s * (hw - 2), rz, X + s * (hw - 7), rz, 1.9, a, y1); { const px = X + s * (hw - 4.6), [x, z] = W2(px, rz); box(px, rz, 2.6, 2.4, y - (i ? 0 : 14), y1, 0, 22); floor(x, z, 0, 2.6, 2.4, y1, y1); wallBox(x, z, 0, 2.6, 2.3, y - 14, y1); }
    for (let j = 0; j < 5; j++) { const px = X - hw + 3 + j * (hw * 2 - 6) / 4; if (j % 2) box(px, front - .6, 1.6, .4, y1, y1 + .9, 1, 18); } if (i < 3) for (const e of [-1, 1]) Q.K.lathe([[0, 0], [.8, 0], [1.0, .9], [.9, 1.0], [.8, .8], [0, .8]], SHELL, 12, { m: M4(X + e * (hw - 1.6), y1 - Q.y0, front - 5) }); y = y1; yield; }
  const top = y; { const c = [X, Z - 10]; Q.K.ring([c[0], top - Q.y0 + 5, c[1] - 5], 5, .4, [0, 0, 0], GOLD, 50); for (const s of [-1, 1]) { box(c[0] + s * 5.4, c[1] - 5, .9, .9, top, top + 5.6, 1, 14); wallBox(...W2(c[0] + s * 5.4, c[1] - 5), 0, .9, .9, top, top + 6); } }
  // over the bridge to the roof garden
  { const gx = 92, gz = 287, y0 = height(...W2(gx, gz)) - 14; ramp(X + 16.4, 287, gx - 11.8, 287, 1.8, top, top + 1); box(gx, gz, 12, 12, y0, top + 1, 2, 9); box(gx, gz, 12.6, 12.6, top + .3, top + .98, 0, 30); solidBox(gx, gz, 12, 12, y0, top + 1); for (const [a, b, w, d] of [[0, 12, 12, .3], [0, -12, 12, .3], [12, 0, .3, 12]]) { box(gx + a, gz + b, w, d, top + 1, top + 1.9, 1, 16); wallBox(...W2(gx + a, gz + b), 0, w, d, top, top + 2.2); } for (const [a, b] of [[-6, 7], [2, 8], [7, -7]]) { box(gx + a, gz + b, 2.4, 1.1, top + 1, top + 1.8, 0, 17); wallBox(...W2(gx + a, gz + b), 0, 2.4, 1.1, top + 1, top + 1.8); for (let i = 0; i < 6; i++) K.tube([[gx + a - 2 + i * .8, top + 1.6 - Q.y0, gz + b], [gx + a - 1.9 + i * .8, top + 2.6 - Q.y0, gz + b], [gx + a - 1.6 + i * .8, top + 3.0 + i % 3 * .3 - Q.y0, gz + b + .3]], .05, CABLE, { seg: 3, n: 3 }); } Q.K.ring([gx, top + 5.4 - Q.y0, gz], 9, .3, [PI / 2 + .1, 0, 0], GOLD, 50, 5.4); for (const a of [.6, 2.2, 3.8, 5.4]) K.tube([[gx + C(a) * 9.4, top + 1 - Q.y0, gz + S(a) * 9.4], [gx + C(a) * 9, top + 5.6 - Q.y0, gz + S(a) * 9]], .16, SHELL, { seg: 5, n: 1 }); } yield;
  // the lookout: a drum with a road wound round it
  { const lx = -205, lz = -72, gy = height(...W2(lx, lz)), R = 8, T2 = 42, n = 46; for (let i = 0; i < 5; i++) drum(G, CX + lx, gy + i * 10 + 1, CZ + lz, R - .2 * (i % 2), 5.02, i * .3, 0, 0, i % 2 ? 1 : 2); for (let i = 0; i < 9; i++) for (let j = 0; j < 1; j++) { const a = i / 9 * 6.283; wallBox(CX + lx, CZ + lz, a / 4, R * .72, R * .72, gy - 9, gy + T2 - .2); } let q = null; for (let i = 0; i <= n; i++) { const a = i / n * 6.283 * 2.55 + .4, r = R + 1.7, p = [lx + S(a) * r, lz + C(a) * r, lerp(height(...W2(lx + S(.4) * r, lz + C(.4) * r)) - .3, gy + T2, i / n)]; if (q) ramp(q[0], q[1], p[0], p[1], 1.75, q[2], p[2]); q = p; if (i % 14 === 13) yield; }
    disc(CX + lx, CZ + lz, R + 1.2, gy + T2, false); K.cyl([lx, gy + T2 - .26 - Q.y0, lz], R + 1.2, R + .6, .5, SHELL, [0, 0, 0], 32); K.ring([lx, gy + T2 + 8 - Q.y0, lz], 6.4, .35, [.2, .5, 0], GOLD, 54, 5.6); for (const s of [-1, 1]) K.tube([[lx + s * 5.6, gy + T2 - Q.y0, lz - s * 3], [lx + s * 5.4, gy + T2 + 6 - Q.y0, lz - s * 2.8]], .22, SHELL, { seg: 5, n: 1 }); } yield;
  // the high road you can drive: up from the outer streets, west over the roofs, and out into nothing
  { const P2 = [[-58, 392], [-104, 388], [-150, 376], [-196, 358], [-240, 340], [-276, 322]], base = height(...W2(-58, 392)) - .3, ys = [base, base + 9, base + 17, base + 21, base + 22, base + 21.4]; for (let i = 0; i + 1 < P2.length; i++) { const [a, b] = P2[i], [c, d] = P2[i + 1], L = Math.hypot(c - a, d - b), yaw = Math.atan2(c - a, d - b), [x, z] = W2((a + c) / 2, (b + d) / 2), M = place(x, (ys[i] + ys[i + 1]) / 2, z).multiply(M4(0, 0, 0, 0, yaw, 0)).multiply(M4(0, 0, 0, Math.atan2(ys[i] - ys[i + 1], L), 0, 0)), sl = (X2, Y2, Z2, h, k, id) => G.poly(planes(h, { bev: 0, rough: 0 }), k, M.clone().multiply(M4(X2, Y2, Z2)), id, i * 20); floor(x, z, yaw, 5.2, L / 2 + .8, ys[i], ys[i + 1], i === 0); sl(0, -1.1, 0, [5.2, 1.1, L / 2 + .7], 1, 6 + i); sl(0, -2.8, 0, [3.4, .8, L / 2], 0, 9); for (const s of [-1, 1]) { sl(s * 5, .55, 0, [.22, .6, L / 2 - .4], 0, 12); const [wx, wz] = [x + C(yaw) * 5.1 * s, z - S(yaw) * 5.1 * s]; if (i) wallBox(wx, wz, yaw, .15, L / 2, Math.min(ys[i], ys[i + 1]) - 1.5, Math.max(ys[i], ys[i + 1]) + .9); }
      if (i) { const [px, pz] = W2(a, b), g2 = height(px, pz); for (const s of [-1, 1]) G.poly(planes([1.4, (ys[i] - g2) / 2 + 2, 1.6], { bev: 1, chip: .1, rough: .01 }), 1, place(px + C(yaw) * 3 * s, (ys[i] + g2) / 2 - 4, pz - S(yaw) * 3 * s, 0), 15); solid(px, pz, .1); wallBox(px, pz, yaw, 4.6, 1.8, g2 - 5, ys[i] - 2.5); } } const e = W2(...P2.at(-1)); for (let i = 0; i < 7; i++) torn(G, e[0] + rnd(-4, 4), ys.at(-1) - 1.4, e[1] + rnd(-3, 3), rnd(5, 14), .22, 3, i === 2); wallBox(...e, Math.atan2(-36, -18), 5.4, .3, ys.at(-1) - 2, ys.at(-1) + 1); G.poly(planes([5, .7, .5], { bev: 3 }), 0, place(e[0] + .6, ys.at(-1) + .3, e[1] - .4, 1.1), 4); } yield;
}
// broken elevated roads striding through the outer city
function* flyovers(G) { const h = (X, Z, y) => [CX + X, CZ + Z, height(CX + X, CZ + Z) + y]; for (const [A, B, gap, gw, ar] of [[h(-300, 306, 30), h(-392, 60, 34), .3, .05, [[.14, 13], [.5, 14], [.68, 14], [.88, 13]]], [h(215, 352, 36), h(392, 130, 40), .55, .06, [[.12, 14], [.32, 15], [.72, 13, 0, 2], [.9, 13]]], [h(330, -120, 34), h(196, -330, 38), .42, .05, [[.14, 14], [.62, 15], [.84, 14]]], [h(-190, -296, 32), h(-372, -110, 36), .62, .05, [[.16, 14], [.38, 13], [.86, 14]]]]) { bridge(G, [A[0], A[1], Math.max(A[2], B[2])], [B[0], B[1], Math.max(A[2], B[2]) + 3], gap, gw, ar, 26); yield; } }

/* ---------- light in the air ---------- */
const lightMat = (body, o = {}) => mat(AIR + `void main(){ ${body} }`, {}, { transparent: true, depthWrite: false, ...o });
const air = (p, a, m) => { const n = p.length / 3, g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('aP', new T.Float32BufferAttribute(a, 4)); g.setAttribute('aId', new T.Float32BufferAttribute(new Float32Array(n), 1)); const o = new T.Mesh(g, m); o.renderOrder = 12; return o; };
function beams(L) {          // each is three crossed sheets, bright down the middle
  const p = [], a = []; for (const [x, y, z, r0, r1, h, n0, far] of L) for (let i = 0; i < 3; i++) { const c = C(i * 1.047), s = S(i * 1.047), q = [[-1, 0], [1, 0], [1, 1], [-1, 0], [1, 1], [-1, 1]]; for (const [u, v] of q) { const r = lerp(r0, r1, v); p.push(x + c * u * r, y + v * h, z + s * u * r); a.push(far > 1000 ? 1 : 0, u, v, v * h); } }
  return air(p, a, lightMat(`float d=abs(vP.y), w=n2(vec2(vP.y*3.+vP.x*7.,vP.w*.05-uTime*.35)); float a=(smoothstep(1.,.0,d)*.16+smoothstep(.34,.1,d)*.26+smoothstep(.12,.05,d)*.2)*(.65+.5*w)*(1.-.45*vP.z); a*=.86+.14*step(.25,h1(vec2(floor(uTime*5.),3.))); a*=mix(1.-smoothstep(420.,640.,vZ),1.-.55*smoothstep(700.,1700.,vZ)-.45*smoothstep(1650.,1900.,vZ),vP.x); oCol=vec4(mix(vec3(.62,.98,1.),vec3(1.,.90,.62),vP.x),a); oGeo=vec4(0.);`));
}
function cityShafts() {      // slabs of low sun falling between the pieces of the floating city
  const p = [], a = []; for (let i = 0; i < 11; i++) { const t = i * 2.4, R = 60 + i % 4 * 42, x = CX + S(t) * R, z = CZ + C(t) * R, w = rnd(5, 15), dx = C(t * 1.7) * w, dz = S(t * 1.7) * w, y = 322, L = 330; for (const [u, v] of [[-1, 0], [1, 0], [1, 1], [-1, 0], [1, 1], [-1, 1]]) { p.push(x + dx * u - SUN.x * v * L * 1.0, y - SUN.y * v * L * 2.2, z + dz * u - SUN.z * v * L); a.push(i, u, v, 0); } }
  return air(p, a, lightMat('float s=n2(vec2(vP.y*2.6+vP.x*5.,uTime*.04+vP.x)); float a=(.05+.16*smoothstep(.45,.62,s))*(1.-vP.z*.75)*smoothstep(1.,.7,abs(vP.y))*smoothstep(8.,60.,vZ)*(1.-smoothstep(500.,1100.,vZ)); oCol=vec4(1.,.83,.60,a); oGeo=vec4(0.);'));
}
function* shaftsSoon(P) { if (RAY.length) P.box.add(shafts()); yield; }

/* ---------- everything arrives as you travel ---------- */
const FARS = [];
export function ruins() {
  haven = berth(); const out = new T.Group(), PL = []; out.places = PL; out.city = null;
  const add = (id, start, show, gen) => { const p = PLACES.find(q => q.id === id), box = new T.Group(); PL.push({ id, x: p.x, z: p.z, start, show, make: gen, box, gen: null, done: false, seeds: [7 + id.length * 131, 41 + id.length * 57], add: (...m) => box.add(...m) }); };
  const town = make => function* (P) { const Q = yield* make(); yield* Q.finish(P); const b = BEAMS.filter(q => Math.hypot(q[0] - P.x, q[2] - P.z) < 90); if (b.length) P.box.add(beams(b)); };
  add('row', 860, 720, town(row)); add('dunes', 860, 720, town(harbour)); add('mast', 860, 720, town(lowmast)); add('maw', 900, 720, town(dig)); add('city', 2150, 1960, function* (P) { yield* city(P); yield* shaftsSoon(P); });
  // one slice of building; the two random streams belong to the place, so it always comes out the same
  const slice = (P, ms) => { const t = performance.now(), keep = [seed, seedIO()]; [seed] = P.seeds; seedIO(P.seeds[1]); P.gen ??= P.make(P); do { if (P.gen.next().done) { P.done = true; P.gen = null; break; } } while (performance.now() - t < ms); P.seeds = [seed, seedIO()]; seed = keep[0]; seedIO(keep[1]); };
  out.rush = id => { const P = PL.find(p => p.id === id); while (!P.done) slice(P, 50); };        // build a place at once
  let first = true; const light = makeLight(out); out.add(light);
  out.update = (dt, G) => {
    const p = G.cam.position; if (first) { first = false; G.grounds.push((x, z, y) => G.touch?.on(x, z, y) ? null : floorAt(x, z, y)); G.grounds.push((x, z) => islandGround(x, z)); G.blocks.push((x, z, y) => G.touch?.on(x, z, y) ? false : blockedAt(x, z, y)); G.shelters.push(insideAt); const base = G.craft.ground; G.craft.ground = (x, z, ...r) => pitGround(x, z) ?? base.call(G.craft, x, z, ...r); light.game = G; }
    let next = null, nd = 1e9; for (const P of PL) { const d = Math.hypot(P.x - p.x, P.z - p.z), on = d < P.show; if (on !== (P.box.parent === out)) if (on) out.add(P.box); else { out.remove(P.box); P.box.traverse(o => o.geometry?.dispose()); } if (!P.done && d < P.start && d < nd) { nd = d; next = P; } P.d = d; if (on) P.flock?.update(G.cam); }
    if (next) { slice(next, nd < 460 ? 9 : 3.5); out.city = PL.at(-1).city ?? null; }
    for (const s of FARS) { const d = Math.hypot(s.x - p.x, s.z - p.z), near = d < s.range; s.near.visible = near; s.far.visible = !near; }
    light.want = PL.find(P => P.done && P.d < (P.id === 'city' ? 1100 : 420)) ?? null; G.wrecks.near?.(p);
  };
  return out;
}
// Shadows that follow you. The map main.js makes at the start only covers the crash, so near a place a second one is drawn once for it,
// and the shade that dunes throw on each other is redrawn round you a strip at a time as you travel.
function makeLight(out) {
  const o = new T.Mesh(new T.BufferGeometry().setAttribute('position', new T.Float32BufferAttribute([0, 0, 0, 0, 0, 0, 0, 0, 0], 3)), new T.MeshBasicMaterial({ colorWrite: false, depthWrite: false })); o.frustumCulled = false;
  const home = {}, m = new T.ShaderMaterial({ side: T.DoubleSide, vertexShader: VERT, fragmentShader: 'void main(){gl_FragColor=vec4(1.);}' }), cam = new T.OrthographicCamera(); cam.layers.set(1); let map = null, shown = null;
  const mk = () => new T.WebGLRenderTarget(1024, 1024, { generateMipmaps: false }), tri = new T.Mesh(new T.BufferGeometry().setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)), new T.ShaderMaterial({ glslVersion: T.GLSL3, depthTest: false, uniforms: { ...U, at: { value: new T.Vector2() } }, vertexShader: 'varying vec2 vU; void main(){ vU=position.xy*.5+.5; gl_Position=vec4(position.xy,0.,1.); }', fragmentShader: COMMON + `in vec2 vU; uniform vec2 at; out vec4 o;
    void main(){ vec2 p=at+(vU-.5)*1600.; float y=dune(p)+.25, m=1.; for(int i=1;i<34;i++){ float t=float(i*i)*.075+float(i)*1.1; vec3 q=vec3(p.x,y,p.y)+uSun*t; m=min(m,.5+(q.y-dune(q.xz))*.25); } o=vec4(clamp(m,0.,1.)); }` })); tri.frustumCulled = false; const flat = new T.Scene(), eye = new T.Camera(); flat.add(tri); let A = null, B = null, strip = -1, busy = false; const STRIPS = 12;
  o.onBeforeRender = (r, scene) => {
    if (busy) return; busy = true; const old = r.getRenderTarget(), G = o.game;
    if (!U.uDunB.value) U.uDunB.value = U.uDune.value; if (!home.t) { home.t = U.uS1.value; home.m = U.uM1.value.clone(); }
    if (G) { const p = G.cam.position, c = U.uDunC.value; if (strip < 0 && Math.hypot(p.x - c.x, p.z - c.y) > 260) { A ??= mk(); B ??= mk(); strip = 0; tri.material.uniforms.at.value.set(Math.round(p.x / 50) * 50, Math.round(p.z / 50) * 50); if (Math.hypot(p.x - c.x, p.z - c.y) > 700) strip = -2; }
      if (strip !== -1) { const n = strip === -2 ? STRIPS : 1; for (let i = 0; i < n; i++) { const k = strip === -2 ? i : strip; A.scissorTest = true; A.scissor.set(0, Math.floor(k * 1024 / STRIPS), 1024, Math.ceil(1024 / STRIPS)); r.setRenderTarget(A); r.render(flat, eye); } if (strip === -2 || ++strip === STRIPS) { strip = -1; U.uDunB.value = A.texture; c.copy(tri.material.uniforms.at.value); [A, B] = [B, A]; } }
      const P = o.want; if (P !== shown) { shown = P; if (!P) { U.uS1.value = home.t; U.uM1.value.copy(home.m); } else { const big = P.id === 'city', half = big ? 470 : 125, tall = big ? 330 : 90; if (!map) { map = new T.WebGLRenderTarget(4096, 3072, { depthTexture: new T.DepthTexture(4096, 3072, T.UnsignedIntType) }); }
          Object.assign(cam, { left: -half, right: half, top: tall, bottom: -tall, near: 1, far: big ? 1500 : 500 }); cam.updateProjectionMatrix(); const c2 = new T.Vector3(P.x, height(P.x, P.z) + (big ? 60 : 8), P.z); cam.position.copy(c2).addScaledVector(SUN, big ? 800 : 250); cam.lookAt(c2); cam.updateMatrixWorld(); U.uM1.value.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(cam.projectionMatrix).multiply(cam.matrixWorldInverse);
          const hid = scene.children.filter(q => q !== out && q.visible), was = scene.overrideMaterial, swap = FARS.filter(s => Math.hypot(s.x - P.x, s.z - P.z) < 460).map(s => [s, s.near.visible]); for (const q of hid) q.visible = false; for (const [s] of swap) { s.near.visible = true; s.far.visible = false; } P.flock?.update(cam); P.flock?.all?.(); scene.overrideMaterial = m; r.setRenderTarget(map); r.clear(); r.render(scene, cam); scene.overrideMaterial = was; for (const q of hid) q.visible = true; for (const [s, v] of swap) { s.near.visible = v; s.far.visible = !v; } P.flock?.update(G.cam); U.uS1.value = map.depthTexture; } } }
    r.setRenderTarget(old); busy = false;
  };
  return o;
}
