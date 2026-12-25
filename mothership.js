// The great ship you crashed in: a colossal starship, snapped in two. Main hull behind the pod, bow thrown clear to the east,
// the drive ring cracked at the stern, and a scar ploughed for kilometres behind it.
// Everything is modelled once in ship space (+X the bow, +Y up, -Z the side facing the pod) and then posed: MAIN lies where it
// stopped, BOW where it was thrown. For the launch both share one pose, so the two halves meet again by themselves.
import * as T from 'three';
import { mat, height, U } from './ink.js';
import { sandLay, uScan, uScanK, SCAN } from './hull.js';

/* ---------- where it lies ---------- */
const pose = (x, y, z, yaw, pitch, roll) => new T.Matrix4().makeRotationFromEuler(new T.Euler(roll, yaw, pitch, 'YZX')).setPosition(x, y, z);
const SIZE = .5, CX = 8, CZ = 62, small = m => m.multiply(new T.Matrix4().makeScale(SIZE, SIZE, SIZE));      // SIZE: metres per metre of the plans below
const MAIN = small(pose(CX, 6.4, CZ, .122, -.008, -.075)), BREAK = 98, BREAKS = [98, 22, -54, -130], bin = x => Math.min(3, Math.max(0, Math.floor((x + 206) / 76)));
// the hull lies in pieces: stern (0), midships (2) and the forward hold (3), each thrown its own way. Piece 1 is gone
const wob3 = (c, t, yaw, pitch, roll) => new T.Matrix4().makeTranslation(c + t[0], t[1] - 8, t[2]).multiply(new T.Matrix4().makeRotationFromEuler(new T.Euler(roll, yaw, pitch, 'YZX'))).multiply(new T.Matrix4().makeTranslation(-c, 8, 0));
const GONE = 66, W3 = [wob3(-168, [GONE - 4, 3, 16], .38, .20, -.24), null, wob3(-16, [0, -6, -4], -.16, -.10, .40), wob3(60, [20, -2, 6], .34, .08, -.38)], PIECE = W3.map(w => w && MAIN.clone().multiply(w));                                   // BREAK: ship x where it snapped
const BOWAT = (() => { const m = small(pose(0, 0, 0, 1.68, .19, -.22)), p = new T.Vector3(102, -9, 0).applyMatrix4(m); return m.setPosition(98 - p.x, 7 - p.y, -16 - p.z); })();   // hangs from the edge of its bridge deck
const INV = MAIN.clone().invert(), BINV = BOWAT.clone().invert(), FLOOR = -10.5, BRIDGE = -9;
const ap = (m, x, y, z) => { const e = m.elements; return [e[0] * x + e[4] * y + e[8] * z + e[12], e[1] * x + e[5] * y + e[9] * z + e[13], e[2] * x + e[6] * y + e[10] * z + e[14]]; };
// where you stand to inspect each broken system (world metres), and which way the damage is from there. y = height of the ground or floor there
const spot = (m, a, b) => { const p = ap(m, ...a), q = ap(m, ...b), d = [q[0] - p[0], q[2] - p[2]], l = Math.hypot(...d); return { x: +p[0].toFixed(1), z: +p[2].toFixed(1), to: d.map(v => +(v / l).toFixed(2)), look: { x: q[0], y: q[1], z: q[2] } }; };
export const SPOTS = {
  hull:    spot(MAIN, [-44, -12, -39], [-44, -6, -28]),
  comms:   spot(MAIN, [66, -12, -44], [66, -8, -36]),
  life:    spot(MAIN, [83, FLOOR, -1], [78, -7, -1]),
  nav:     spot(BOWAT, [108, BRIDGE, 0], [112, -7, 0]),
  reactor: spot(MAIN, [-113, FLOOR, -22], [-113, -8, -14]),
  engine:  spot(MAIN, [-190, -14, -69], [-190, -10, -57]),
};
const bayAt = ap(PIECE[3], 41, FLOOR, -56);
export const BAY = { x: +bayAt[0].toFixed(1), z: +bayAt[2].toFixed(1), yaw: 0 };                 // the torn cargo bay: the broken buggy lies in front of it
const ORDER = ['hull', 'comms', 'life', 'nav', 'reactor', 'engine'], HULL = 0, COMMS = 1, LIFE = 2, NAV = 3, REACTOR = 4, ENGINE = 5;

const { sin, cos, abs, min, max, floor, hypot, PI } = Math, cl = v => min(1, max(0, v)), ease = (a, b, x) => { x = cl((x - a) / (b - a)); return x * x * (3 - 2 * x); }, lerp = (a, b, t) => a + (b - a) * t, fr = x => x - floor(x);
let sd = 77; const rnd = (a = 0, b = 1) => { sd = (sd * 16807) % 2147483647; return a + (b - a) * (sd / 2147483647); };

/* ---------- surface ---------- */
// aP = kind, u, v, w. SKIN: u metres to the plate's edge, v tone (0 bone 1 graphite 2 orange 3 monolith 4 brass), w metres round the hull
const SKIN = 0, DARK = 1, GLOW = 2, WIN = 3, METAL = 4, CABLE = 5, WALL = 6, HAZ = 7, DECK = 8, LEAF = 9, TANK = 10, ARM = 11, CORE = 12, SIGN = 13;
const HOLES = [[-44, -3, 12.5, 11, -1], [41, -5.4, 14, 7, -1], [-113, -5, 11, 7.6, -1], [59, 17, 9, 4, -1], [18, 6, 17, 9, 1]];     // x, y, half length, half height, side
// torn off armour only: the dark ribs underneath still show
const TEARS = [[-84, 9, 13, 8, -1], [-8, 13, 11, 6, -1], [82, 6, 9, 13, -1], [-158, 4, 13, 10, -1], [22, -13, 13, 4.5, -1], [118, 3, 11, 8, -1], [150, -2, 8, 7, -1], [-70, 2, 20, 11, 1], [70, 4, 16, 12, 1], [120, 5, 13, 8, 1]], ALL = [...HOLES, ...TEARS];
const jag = (x, y) => 1.5 * abs(fr(x * .23 + y * .11) - .5) + 1.1 * abs(fr(x * .61 - y * .37) - .5) - .6;
const cut = (x, y, z, w, n = HOLES) => { let m = Math.min(...BREAKS.map(b => abs(x - b))) - 2.6 - 3.4 * abs(fr(w * .083) - .5) - 3 * abs(fr(w * .213 + .3) - .5) * 1.6; for (const h of n) { if (z * h[4] < 0) continue; const a = abs(x - h[0]) / h[2], b = abs(y - h[1]) / h[3]; m = min(m, (Math.pow(a ** 4 + b ** 4, .25) - 1) * min(h[2], h[3]) + jag(x, y)); } return m; };   // metres outside the nearest tear; the shader has the same formula
const words = (() => { const c = document.createElement('canvas'); c.width = 1024; c.height = 512; const g = c.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, 1024, 512); g.fillStyle = '#fff'; g.textBaseline = 'middle';
  g.font = '900 232px "Arial Narrow",Arial,sans-serif'; g.fillText('VESPER', 8, 112, 1008); g.font = '900 120px "Arial Narrow",Arial,sans-serif'; ['05', '06', '07', '08', '09', '2', '3', '4'].forEach((s, i) => g.fillText(s, i * 128 + 6, 272, 116));
  g.font = '800 58px "Arial Narrow",Arial,sans-serif'; [['ESCAPE PODS', 'CARGO BAY 2', 'LIFE SUPPORT'], ['REACTOR', 'BRIDGE', 'DRIVE RING']].forEach((r, j) => r.forEach((s, i) => g.fillText(s, i * 341 + 8, 372 + j * 76, 326))); g.fillRect(0, 446 + 40, 1024, 4);
  const t = new T.CanvasTexture(c); t.anisotropy = 4; return t; })();
const uF = { value: [0, 0, 0, 0, 0, 0] }, uGo = { value: 0 }, uB = () => ({ value: 0 });       // how far each system is repaired; engines running for the launch
const src = /* glsl */`
uniform sampler2D uWd; uniform float uF[6]; uniform float uGo,uScanK; uniform vec4 uScan; uniform vec4 uH[${ALL.length}]; uniform float uHs[${ALL.length}];
#ifdef FIX
in float vHot;
#endif
float jag(vec2 p){ return 1.5*abs(fract(p.x*.23+p.y*.11)-.5)+1.1*abs(fract(p.x*.61-p.y*.37)-.5)-.6; }
float cut(vec3 r,float w,int n){ float m=${BREAKS.reduce((a, b) => `min(${a},abs(r.x-(${b.toFixed(1)})))`, '1e5')}-2.6-3.4*abs(fract(w*.083)-.5)-4.8*abs(fract(w*.213+.3)-.5);
  for(int i=0;i<n;i++){ if(r.z*uHs[i]<0.||abs(r.x-uH[i].x)>uH[i].z+20.) continue; vec2 q=abs(r.xy-uH[i].xy)/uH[i].zw; q*=q; q*=q; m=min(m,(sqrt(sqrt(q.x+q.y))-1.)*min(uH[i].z,uH[i].w)+jag(r.xy)); } return m; }
// drawn line, d metres away and w metres wide; never thinner than a pen stroke, and gone once its pattern (size g) is too small to read
float rule(float d,float w,float g){ float f=fwidth(d)+1e-5; return (1.-smoothstep(max(w,f*uPx*.6),max(w,f*uPx*.6)+f,abs(d)))*(1.-smoothstep(.07,.22,f/g)); }
// large armour panels: uneven rows, uneven widths, and many joints left out so it never looks like brickwork
float panels(vec2 c,out vec2 id){ float w1=c.y+1.3*sin(floor(c.x/31.)*4.1), row=floor(w1/6.4), a=h1(vec2(row,3.)), len=mix(11.,25.,h1(vec2(row,8.))), x=c.x+a*40., col=floor(x/len); id=vec2(col,row); float cut2=len*(.3+.4*h1(id+5.)), fx=x-col*len, fy=w1-row*6.4;
  float g=rule(min(fx,len-fx),.055,9.); if(h1(vec2(col,row)+9.)>.42) g=max(g,rule(min(fy,9.),.055,6.)); if(h1(vec2(col,row+1.)+9.)>.42) g=max(g,rule(6.4-fy,.055,6.)); if(h1(id+2.)>.5){ g=max(g,rule(fx-cut2,.04,7.)*step(2.1,fy)); g=max(g,rule(fy-2.1,.04,5.)*step(cut2*.4,fx)); } return g; }
void main(){
  vec3 n=normalize(vN), r=vR, gg=cross(dFdx(vR),dFdy(vR)); if(dot(n,cameraPosition-vW)<0.) n=-n; gg=abs(gg)/max(length(gg),1e-9);
  float k=floor(vP.x+.5), u=vP.y, v=vP.z, l=dot(n,uSun), ink=0., glow=0., tear=9.; vec3 c; vec2 q=gg.x>.7?r.zy:gg.y>.7?r.xz:r.xy; bool skin=k==0.||k==12.;
  if(skin){ tear=cut(r,vP.w,k==0.?${ALL.length}:${HOLES.length}); if(tear<(k==0.?.7:-.3)) discard; q=vec2(r.x,vP.w); }
  float s=shadow(vW+n*.22), nz=n2(q*.21), nf=n2(q*2.3+7.), near=1.-smoothstep(40.,150.,vZ), close=1.-smoothstep(12.,40.,vZ);
  if(k==0.||k==11.){
    vec2 i1,i2; i2=vec2(0.); float g1=panels(q+floor(vId)*3.7,i1), h=h1(i1+floor(vId)), g2=h>.78?panels(q*3.4+h*90.,i2)*near:0.;
    c=v<.5?vec3(.905,.865,.865):v<1.5?vec3(.40,.345,.485):v<2.5?vec3(.95,.42,.17):v<3.5?vec3(.46,.33,.62):vec3(.86,.64,.40);
    c*=.95+.07*h; if(v<.5&&h>.955) c=mix(c,vec3(.50,.44,.58),.75);
    if(h>.78) c*=.97+.05*h1(i2+3.);
    if(v>2.5&&v<3.5) c=mix(c,vec3(1.,.78,.34),max(rule(u-.5,.07,2.),ln((r.x+r.y*.4)*.5,.06)*step(.8,u)*near));
    if(k==0.&&v<.5){ float b=r.x+(vP.w-30.)*.35; b=max(max(step(abs(b+146.),4.6),step(abs(b+138.5),1.)),max(step(abs(b-152.),3.6),step(abs(b-146.),.8))); c=mix(c,vec3(.95,.42,.17),b*step(.2,nf*.4+nz*.6));      // the orange bands
      if(r.z<0.){ vec2 t=vec2((-66.-r.x)/62.,1.-(vP.w-28.4)/11.6); if(t.x>0.&&t.x<1.&&t.y>0.&&t.y<1.){ float w=textureLod(uWd,vec2(t.x,1.-(1.-t.y)*.4375),max(0.,log2(fwidth(r.x)/62.*1024.))).r; c=mix(c,vec3(.29,.22,.37),smoothstep(.4,.6,w)*step(.16,nf*.5+nz*.5)); } } }
    ink=max(g1*.9,g2*.55); vec2 rv=abs(fract(q*1.6)-.5); ink=max(ink,step(length(rv),.075)*step(.18,u)*step(u,.62)*close);                                // seams, small panels, rivets
    // soot run down by the air, burnt belly, torn ends black, chipped edges, sand settled on top
    float run=n2(vec2(q.x*.42+4.,q.y*.045))*.62+n2(vec2(q.x*1.7,q.y*.12+9.))*.38, hot=k==0.?.30*smoothstep(-60.,-190.,r.x)+.32*smoothstep(4.,-16.,r.y)+.62*smoothstep(15.,.5,tear)+.10:.06; hot+=.22*smoothstep(1.6,0.,u);
    c=mix(c,c*vec3(.76,.69,.78),smoothstep(.74,.76,run+hot)); c=mix(c,vec3(.27,.21,.31),smoothstep(1.02,1.045,run+hot+(nf-.5)*.12)*.85);
    c=mix(c,v<.5?vec3(.45,.38,.50):vec3(.74,.66,.78),step(u,.10+.55*smoothstep(.55,.85,n2(q*.9+3.))*nf)*near*.9);
    float up=n.y; c=mix(c,vec3(.86,.46,.48),smoothstep(.62,.75,up*.55+nz*.45)*.85*smoothstep(.4,.6,up));
    if(tear<1.05) c=vec3(.98,.80,.62); }
  else if(k==1.||k==12.){ vec2 i1; float g1=panels(q*(k==12.?1.9:3.2)+floor(vId)*5.,i1)*(1.-smoothstep(90.,260.,vZ)), h=h1(i1); c=mix(vec3(.225,.185,.295),vec3(.33,.275,.40),step(.55,h)*.8+.2*step(.5,nz)); if(h>.8) ink=ln(q.y*2.6,.22)*near; ink=max(ink,g1*.8); if(k==12.&&tear<.05) c=vec3(.80,.55,.50); }
  else if(k==2.){ glow=1.; float fl=step(.66,n2(vec2(uTime*7.,floor(vId*7.)))), f=u>4.5?1.:uF[int(clamp(v,0.,5.)+.5)], pu=.82+.18*sin(uTime*2.2+vId);
    if(u<.5) c=mix(vec3(.10,.17,.25)+vec3(.05,.35,.4)*fl*step(.8,fract(vId*3.7)),vec3(.55,1.,1.)*pu,f);                                        // strip lights: dead, a few flicker
    else if(u<1.5) c=mix(mix(vec3(.28,.08,.10),vec3(1.,.50,.14),.35+.65*step(.4,sin(uTime*3.+vId))),vec3(.62,1.,.92),f);                        // emergency lamps
    else if(u<2.5){ float w=fract(vP.w*.5-uTime*(.25+1.5*uGo)); c=mix(vec3(.09,.13,.23),mix(vec3(.18,.48,1.),vec3(.88,.98,1.),smoothstep(.35,.6,abs(w-.5)*2.)),max(f,uGo)); }   // drive ring
    else if(u<3.5){ float e=n3(r*vec3(.5,.35,.5)+vec3(0.,-uTime*1.6,0.)); c=mix(vec3(.09,.08,.16),e>.6?vec3(.95,1.,1.):e>.42?vec3(.40,.94,1.):vec3(.16,.55,.92),f); }      // reactor
    else if(u<4.5){ vec2 g=vec2(vP.w,0.)+q; float row=floor(q.y*7.), on=step(fract(q.y*7.),.55)*step(fract(q.x*.7+h1(vec2(row,floor(vId*9.)))),.25+.6*h1(vec2(row,floor(uTime*1.2+vId)))); c=mix(mix(vec3(.07,.06,.13),vec3(.55,.18,.12),on*fl),mix(vec3(.05,.13,.22),vec3(.45,1.,1.),on),f); }      // screens
    else { if(vP.w>uF[3]) discard; c=mix(vec3(.20,.55,.95),vec3(.85,1.,1.),smoothstep(.3,.5,abs(fract(vP.w*14.-uTime*.8)-.5)*2.)); } }                                                 // tow beams to the bow
  else if(k==3.){ vec2 g=q/vec2(2.1,2.9), i=floor(g), f=abs(fract(g)-.5), fw=fwidth(g); float av=smoothstep(.25,.7,max(fw.x,fw.y)), on=step(f.x,.33)*step(f.y,.21), h=h1(i+floor(vId*5.)), pw=uF[4], lit=step(h,.05+.62*pw)*step(.3,pw+step(.985,h)); c=vec3(.31,.26,.39); ink=(1.-av)*rule(max((f.x-.38)*2.1,(f.y-.26)*2.9),.03,1.2)*.8;
    vec3 gl=mix(vec3(.10,.08,.17),vec3(.30,.24,.46),step(.62,fract((q.x+q.y)*.31))*.6); gl=mix(gl,h>.3?vec3(1.,.82,.48):vec3(.62,.98,1.),lit); c=mix(c,gl,mix(on,.45,av)); if(on*lit>.5&&av<.5) glow=1.; }
  else if(k==4.){ c=mix(vec3(.60,.53,.66),vec3(.74,.66,.75),step(.5,nz)); c=mix(c,vec3(.42,.29,.38),smoothstep(.55,.62,nf*.5+nz*.5)); ink=ln(q.x*.8,.03)*close; }
  else if(k==5.){ c=u<.5?vec3(.23,.19,.29):u<1.5?vec3(.86,.42,.22):vec3(.84,.65,.38); ink=ln(v*2.,.12)*.5*near; }
  else if(k==6.){ vec2 i1; float g1=panels(q*2.7+floor(vId)*5.,i1), h=h1(i1+floor(vId)); c=mix(vec3(.42,.36,.50),vec3(.54,.47,.60),h); if(h>.72) ink=ln(q.y*4.,.2)*near*.8; if(h<.12) c=mix(c,vec3(.95,.45,.20),step(abs(fract(q.y/2.)-.5),.06)); ink=max(ink,g1); c*=1.-.35*v; }
  else if(k==7.){ c=mix(vec3(.24,.19,.28),vec3(1.,.72,.20),step(.5,fract((q.x+q.y)*.62))); c=mix(c,vec3(.35,.28,.38),step(.66,nf)); }
  else if(k==8.){ vec2 i1; float g1=panels(q*2.4+3.,i1), h=h1(i1); c=mix(vec3(.36,.30,.43),vec3(.46,.39,.52),h); if(h>.5) ink=max(ln(q.x*5.,.16),ln(q.y*5.,.16))*close*.5; ink=max(ink,g1); if(gg.y>.7) c=mix(c,vec3(.84,.42,.47),smoothstep(.56,.64,n2(q*.16+3.)*.75+nf*.25+.16*(1.-v))); }     // sand blown in
  else if(k==9.){ c=mix(vec3(.45,.31,.30),mix(vec3(.16,.50,.38),vec3(.45,.86,.45),step(.5,nf)),uF[2]); }
  else if(k==10.){ float lv=smoothstep(.02,-.02,fract(r.y*.19)-.12-.8*uF[2]); c=mix(vec3(.30,.26,.42),vec3(.30,.92,.86),lv*uF[2]); c=mix(c,vec3(.78,.74,.92),step(.80,fract(q.x*.5+q.y*.12))*.6); if(uF[2]>.5) glow=.6; }
  else { float w=textureLod(uWd,vec2(u,vP.w),max(0.,log2(max(fwidth(u),1e-6)*1024.))).r; if(w<.45||nf<.14) discard; c=v<.5?vec3(.27,.21,.34):vec3(.98,.95,.92); }
  // light: warm sun, cool plum shade, some pink thrown back up off the sand, pen hatching in the dark
  float room=k==6.||k==8.?uF[int(clamp(u,0.,5.)+.5)]:0., t=l+(nz-.5)*.08; bool pale=k==0.||k==11.||k==4.;
  vec3 lo=c*(pale?vec3(.66,.57,.83):vec3(.52,.43,.70))+vec3(.055,.012,.025)*smoothstep(.35,-.6,n.y); lo=mix(lo,c*vec3(.72,.98,1.02)+vec3(.02,.05,.06),room*.75);
  vec3 o=mix(lo,c,smoothstep(.02,.08,t)*s); o=mix(o,c*1.07+vec3(.07,.05,0.),smoothstep(.62,.66,t)*s);
  float dk=(1.-smoothstep(.02,.28,t)*s)*(1.-room); o=mix(o,vec3(.10,.06,.16),pen((q.x+q.y*1.2)*1.1+nz*.6,.20,9.)*smoothstep(.36,.62,n2(q*.13+2.))*dk*.42);
  o=mix(o,vec3(.09,.05,.14),min(1.,ink)*.82*(1.-smoothstep(150.,520.,vZ)*.55)); o=mix(o,c,glow);
#ifdef FIX
  o=mix(o,mix(vec3(1.,.34,.10),vec3(1.,.93,.60),vHot),clamp(vHot*1.5,0.,1.)*(k==11.?smoothstep(1.3,.2,u):.35));                                 // fresh welds glow
#endif
  ${SCAN}
  float hz=.80*(1.-exp(-pow(vZ/950.,1.25))); o=mix(o,vec3(.70,.53,.86),hz);
  put(o,(viewMatrix*vec4(n,0.)).xyz*(1.-.5*glow),vZ,fract(vId*.618)*.8+.1,hz);
}`;
const extra = { uWd: { value: words }, uF, uGo, uScan, uScanK, uH: { value: ALL.map(h => new T.Vector4(...h.slice(0, 4))) }, uHs: { value: ALL.map(h => h[4]) } };
const M = mat(src, extra);
// the same surface for repair pieces: each flies in from beside the hull, turning, and lands as uB passes its moment
const LAND = .17;
const flyMat = b => { const m = mat('#define FIXED\n' + src, { ...extra, uB: b }); m.defines = { FIX: '' }; m.vertexShader = m.vertexShader.replace('void main(){', 'attribute vec4 aF; uniform float uB; varying float vHot;\nvoid main(){').replace('vec4 w=modelMatrix*q;', `
  float kk=clamp((uB-aF.w)/${LAND},0.,1.), e=(1.-kk)*(1.-kk), sd=fract(aF.x*7.31+aF.y*3.7)-.5, a=e*(2.5+3.*sd), ca=cos(a), sa=sin(a); vec3 ax=normalize(vec3(.6,.5+sd,.62)), d=(q.xyz-aF.xyz)*step(.001,kk)*mix(.35,1.,min(1.,kk*2.));
  d=d*ca+cross(ax,d)*sa+ax*dot(ax,d)*(1.-ca); n=n*ca+cross(ax,n)*sa+ax*dot(ax,n)*(1.-ca); q.xyz=aF.xyz+d+e*vec3(sd*30.,sin(kk*3.14)*9.+4.,sign(aF.z)*(18.+16.*abs(sd))); vHot=kk<1.?.25:exp(-(uB-aF.w-${LAND})*7.)*step(uB,.999);
  vec4 w=modelMatrix*q;`); return m; };

// torn-open skin is only cut away in the shader, so collisions ask here whether a triangle is really there
export const isTorn = (P, A, i) => { const k = Math.floor(A[i[0] * 4] + .5); if (k !== SKIN && k !== CORE) return k === CABLE || k === LEAF || k === SIGN; let x = 0, y = 0, z = 0, w = 0; for (const v of i) { x += P[v * 3] / 3; y += P[v * 3 + 1] / 3; z += P[v * 3 + 2] / 3; w += A[v * 4 + 3] / 3; } return cut(x, y, z, w, k === SKIN ? ALL : HOLES) < (k === SKIN ? .7 : -.3); };

/* ---------- building ---------- */
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], add = (a, b, s = 1) => [a[0] + b[0] * s, a[1] + b[1] * s, a[2] + b[2] * s], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], norm = a => { const l = hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }, mix = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
const V = new T.Vector3(), E = new T.Euler();
class Kit {                                                     // several meshes built side by side: use(name) picks which one grows
  constructor() { this.c = {}; this.m = null; }
  use(n) { this.t = this.c[n] ??= { p: [], n: [], a: [], i: [], f: [] }; return this; }
  v(P, N, a, id) { const t = this.t; if (this.m) { V.set(P[0], P[1], P[2]).applyMatrix4(this.m); P = [V.x, V.y, V.z]; V.set(N[0], N[1], N[2]).transformDirection(this.m); N = [V.x, V.y, V.z]; } t.p.push(P[0], P[1], P[2]); t.n.push(N[0], N[1], N[2]); t.a.push(a[0], a[1], a[2], a[3]); t.i.push(id); }
  quad(P, a, id = rnd(0, 60), N) { const n = N || norm(cross(sub(P[2], P[0]), sub(P[3], P[1]))), A = typeof a[0] === 'number' ? null : a, S = N && typeof N[0] !== 'number' ? N : null; for (const i of [0, 1, 2, 0, 2, 3]) this.v(P[i], S ? S[i] : n, A ? A[i] : a, id); }
  // box: c middle, h half sizes. o.rot turns it; o.top [sx, sz, dx, dz] tapers and shifts the top face; o.no skips the bottom
  box(c, h, a, o = {}) { const { rot, top = [1, 1, 0, 0], id = rnd(0, 60) } = o, R = rot && new T.Matrix4().makeRotationFromEuler(E.set(...rot, 'YXZ')), f = (x, y, z) => { const k = y > 0 ? top : [1, 1, 0, 0], p = [x * h[0] * k[0] + k[2], y * h[1], z * h[2] * k[1] + k[3]]; if (R) { V.set(...p).applyMatrix4(R); return [c[0] + V.x, c[1] + V.y, c[2] + V.z]; } return add(c, p); };
    for (const F of [[[-1, 1, -1], [1, 1, -1], [1, 1, 1], [-1, 1, 1]], [[-1, -1, -1], [1, -1, -1], [1, 1, -1], [-1, 1, -1]], [[-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1]], [[-1, -1, -1], [-1, -1, 1], [-1, 1, 1], [-1, 1, -1]], [[1, -1, -1], [1, -1, 1], [1, 1, 1], [1, 1, -1]], ...(o.no ? [] : [[[-1, -1, -1], [1, -1, -1], [1, -1, 1], [-1, -1, 1]]])]) this.quad(F.map(q => f(...q)), a, id); }
  bar(A, B, r, a, o) { const d = sub(B, A), l = hypot(...d); this.box(mix(A, B, .5), [r, r, l / 2], a, { rot: [-Math.asin(d[1] / l), Math.atan2(d[0], d[2]), 0], ...o }); }                           // square girder from A to B
  loft(R, a, id = rnd(0, 60), caps = 1) { const m = R[0].length; for (let j = 0; j + 1 < R.length; j++) for (let i = 0; i < m; i++) { const k = (i + 1) % m; this.quad([R[j][i], R[j][k], R[j + 1][k], R[j + 1][i]], a, id); } if (caps) for (const r of [R[0], R.at(-1)]) for (let i = 1; i + 1 < m; i += 2) this.quad([r[0], r[i], r[i + 1], r[(i + 2) % m]], a, id); }
  // round things: P points, r radius or list of radii
  tube(P, r, a, seg = 6, n = 0, caps = 0) { const C = n ? (() => { const c = new T.CatmullRomCurve3(P.map(p => new T.Vector3(...p)), false, 'centripetal'); return Array.from({ length: n + 1 }, (_, i) => c.getPoint(i / n).toArray()); })() : P, id = rnd(0, 60), R = [], N = []; let up = norm([.31, .9, .17]);
    C.forEach((c, i) => { const d = norm(sub(C[min(C.length - 1, i + 1)], C[max(0, i - 1)])), k = up[0] * d[0] + up[1] * d[1] + up[2] * d[2], x = norm(add(up, d, -k)), y = cross(d, x), q = typeof r === 'number' ? r : r[min(r.length - 1, i)]; up = x; N.push(Array.from({ length: seg }, (_, j) => add(x.map(v => v * cos(j / seg * 2 * PI)), y, sin(j / seg * 2 * PI)))); R.push(N[i].map(m => add(c, m, q))); });
    for (let i = 0; i + 1 < C.length; i++) for (let j = 0; j < seg; j++) { const k = (j + 1) % seg, A = f => a[0] === CABLE ? [CABLE, a[1], (i + f) * 1.3, 0] : a[0] === GLOW && a[1] === 5 ? [GLOW, 5, 0, (i + f) / (C.length - 1)] : a; this.quad([R[i][j], R[i][k], R[i + 1][k], R[i + 1][j]], [A(0), A(0), A(1), A(1)], id, [N[i][j], N[i][k], N[i + 1][k], N[i + 1][j]]); }
    if (caps) for (const r of [R[0], R.at(-1)]) for (let i = 1; i + 1 < seg; i += 2) this.quad([r[0], r[i], r[i + 1], r[(i + 2) % seg]], a, id); }
  piece(when, f) { const p = this.t.p, a = p.length; f(); const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (let i = a; i < p.length; i++) { lo[i % 3] = min(lo[i % 3], p[i]); hi[i % 3] = max(hi[i % 3], p[i]); } for (let i = a; i < p.length; i += 3) this.t.f.push((lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2, (lo[2] + hi[2]) / 2, when); }
  mesh(n, material = M) { const t = this.c[n], g = new T.BufferGeometry(); for (const [k, a, s] of [['position', t.p, 3], ['normal', t.n, 3], ['aP', t.a, 4], ['aId', t.i, 1], ...(t.f.length ? [['aF', t.f, 4]] : [])]) g.setAttribute(k, new T.Float32BufferAttribute(a, s)); g.computeBoundingSphere(); if (t.f.length) g.boundingSphere.radius += 45; const m = new T.Mesh(g, material); m.name = n; m.layers.enable(1); m.matrixAutoUpdate = true; return m; }
  static tris = (k, n) => k.c[n].p.length / 9;
}

/* ---------- the hull's shape ---------- */
//           x  half w   up   down
const ST = [[-200, 17, 15, 15], [-178, 21, 19, 18], [-150, 28, 25, 23], [-110, 32, 30, 26], [-50, 33.5, 32, 27], [10, 33, 31, 27], [60, 30, 27, 25], [98, 27, 23, 23], [130, 23, 19, 20], [165, 16, 13, 15], [192, 8.5, 7, 9.5], [212, 1.6, 1, 3]];
const at = x => { let i = 0; while (i < ST.length - 2 && x > ST[i + 1][0]) i++; const a = ST[max(0, i - 1)], b = ST[i], c = ST[i + 1], d = ST[min(ST.length - 1, i + 2)], h = c[0] - b[0], t = (x - b[0]) / h, t2 = t * t, t3 = t2 * t; return [1, 2, 3].map(k => (2 * t3 - 3 * t2 + 1) * b[k] + (t3 - 2 * t2 + t) * (c[k] - a[k]) / (c[0] - a[0] || 1) * h + (3 * t2 - 2 * t3) * c[k] + (t3 - t2) * (d[k] - b[k]) / (d[0] - b[0] || 1) * h); };
const EX = .70, GIRTH = 90;                                     // squareness; metres from top to keel, used as a drawing coordinate
const pt = (x, g, s) => { const [w, a, b] = at(x), f = g * PI, c = cos(f); return [x, c > 0 ? a * Math.pow(c, EX) : -b * Math.pow(-c, EX), s * w * Math.pow(max(0, sin(f)), EX)]; };
const nrm = (x, g, s) => { g = min(.985, max(.015, g)); const n = norm(cross(sub(pt(x + .5, g, s), pt(x - .5, g, s)), sub(pt(x, g + .01, s), pt(x, g - .01, s)))); return n[1] * cos(g * PI) + n[2] * s * sin(g * PI) < 0 ? n.map(v => -v) : n; };
const on = (x, g, s, h) => add(pt(x, g, s), nrm(x, g, s), h);
const widthAt = (x, y) => { if (x < -200 || x > 212) return 0; const [w, a, b] = at(x), q = y > 0 ? y / a : -y / b; return q >= 1 ? 0 : w * Math.pow(1 - Math.pow(q, 2 / EX), EX / 2); };
const gAt = (x, y) => { const [, a, b] = at(x), q = min(1, abs(y) / (y > 0 ? a : b)), c = Math.pow(q, 1 / EX); return Math.acos(y > 0 ? c : -c) / PI; };
// one curved armour plate, g0..g1 round the hull and x0..x1 along it, its ends slanted by skew
function plate(K, s, g0, g1, x0, x1, { kind = SKIN, tone = 0, lift = 1.2, base = -.6, gap = .28, skew = 0, lod = 0, fine = 1, id = rnd(0, 60) } = {}) {
  const gm = (g0 + g1) / 2, X = (t, g) => lerp(x0, x1, t) + skew * (g - gm) * GIRTH, L = x1 - x0, W = (g1 - g0) * GIRTH, nu = lod ? max(1, Math.round(L / 14)) : max(2, Math.ceil(L / 5.5 * fine)), nv = lod ? max(1, Math.round(W / 8)) : max(2, Math.ceil(W / 3.4 * fine)), U0 = gap / L, V0 = gap / W, ch = lod ? 0 : .42;
  const P = (a, b, h) => { const g = lerp(g0, g1, b), x = X(a, g); return [on(x, g, s, h), nrm(x, g, s), x, g]; }, u = i => U0 + ch / L + (1 - 2 * (U0 + ch / L)) * i / nu, v = j => V0 + ch / W + (1 - 2 * (V0 + ch / W)) * j / nv;
  const gone = q => kind === SKIN && !lod && q.every(p => cut(p[2], p[0][1], p[0][2], p[3] * GIRTH, ALL) < -1.2);
  for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const C = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]], q = C.map(([a, b]) => P(u(a), v(b), lift)); if (gone(q)) continue; K.quad(q.map(p => p[0]), C.map(([a, b], n) => [kind, lod ? 3 : min(min(a, nu - a) / nu * L, min(b, nv - b) / nv * W) + .42, tone, q[n][3] * GIRTH]), id, q.map(p => p[1])); }
  if (lod) return;
  const S = []; for (let i = 0; i < nu; i++) S.push([[u(i), v(0)], [u(i + 1), v(0)], 0, -1], [[u(i), v(nv)], [u(i + 1), v(nv)], 0, 1]); for (let j = 0; j < nv; j++) S.push([[u(0), v(j)], [u(0), v(j + 1)], -1, 0], [[u(nu), v(j)], [u(nu), v(j + 1)], 1, 0]);
  for (const [a, b, dx, dy] of S) { const o = p => [p[0] + dx * ch / L, p[1] + dy * ch / W], A = P(...a, lift), B = P(...b, lift); if (gone([A, B])) continue; const A1 = P(...o(a), lift - .4), B1 = P(...o(b), lift - .4), A2 = P(...o(a), base), B2 = P(...o(b), base), e = [kind, .2, tone, A[3] * GIRTH], f = [kind, 1.2, tone ? tone : 0, A[3] * GIRTH]; K.quad([A[0], B[0], B1[0], A1[0]], e, id); K.quad([A1[0], B1[0], B2[0], A2[0]], f, id); }
}

// rows of armour from the spine to the keel. Between .455 and .555 runs the open trench with windows, ribs and docking bays
const TR = [.455, .555], ROWS = [[.012, .10, 1.0, 26], [.10, .19, 1.5, 21], [.19, .305, 1.1, 24], [.305, .455, 2.9, 19], [.555, .67, 2.3, 22], [.67, .80, 1.2, 18], [.80, .985, 1.0, 30]];
// how likely a plate is to have been ripped off: worst either side of the break, over the old burn at the stern and along the middle
const ruin = x => .14 + .30 * Math.exp(-(((x - BREAK) / 34) ** 2)) + .22 * Math.exp(-(((x + 60) / 42) ** 2)) + .20 * Math.exp(-(((x + 175) / 24) ** 2));
function armour(K, a, b, chunk, lod) {
  sd = 4242 + a; for (const s of [-1, 1]) ROWS.forEach(([g0, g1, lift, len], r) => { let x = a; while (x < b - 3) { let L = len * rnd(.65, 1.35), e = x + L; if (b - e < 9) e = b; const t = rnd(), tone = t < .80 ? 0 : t < .975 ? 1 : 2, l = lift + (t > .5 ? .35 : 0), missing = !lod && r < 6 && rnd() < ruin((x + e) / 2), sk = e === b || x === a ? 0 : .3; chunk((x + e) / 2);
    if (missing && g1 < .9) { chunk((x + e) / 2); for (let X = x + 1.5; X < e - 1; X += 4.2) { const q = [0, .33, .67, 1].map(t => lerp(g0, g1, t)); K.loft(q.map(g => [on(X, g, s, -.2), on(X + .6, g, s, -.2), on(X + .6, g, s, 1.1), on(X, g, s, 1.1)]), [METAL, 0, 0, 0]); } if (rnd() < .5) { const X = lerp(x, e, rnd(.3, .7)), g = lerp(g0, g1, rnd(.2, .8)), p = on(X, g, s, .4); K.tube([p, add(p, [rnd(-2, 2), -2, s * 2.6]), add(p, [rnd(-3, 3), -rnd(5, 9), s * 2.2])], .12, [CABLE, rnd() < .5 ? 1 : 0, 0, 0], 4, 8); } }
    if (!missing || (r === 3 && s < 0 && x < -60 && x > -140)) { plate(K, s, g0, g1, x, e, { lift: !lod && t > .72 && t < .86 && r < 6 ? l + 1.7 : l, tone: r === 3 && x < -60 && x > -140 && s < 0 ? 0 : tone, skew: sk, lod });
      if (!lod) for (let i = rnd(0, 3.2) | 0; i > 0; i--) { const w = rnd(.2, .5), c = rnd(.08, .9 - w), h = rnd(.3, .6), d = rnd(.1, .9 - h); plate(K, s, lerp(g0, g1, d), lerp(g0, g1, d + h), lerp(x, e, c), lerp(x, e, c + w), { lift: l + .38, base: l - .1, gap: .05, tone: rnd() < .7 ? tone : 1, skew: sk, fine: .7 }); } }
    x = e; } });
}
// dark core under the armour, with the trench sunk into it
function core(K, a, b, chunk, lod) {
  const sink = g => (g > TR[0] && g < TR[1] ? -2.6 : -.5), G = [0, .1, .2, .3, .40, TR[0] - .001, TR[0] + .001, .5, TR[1] - .001, TR[1] + .001, .65, .74, .84, 1], st = lod ? 24 : 6;
  for (const s of [-1, 1]) for (let x = a; x < b - .1; x += st) { const e = min(b, x + st); chunk((x + e) / 2); for (let j = 0; j + 1 < G.length; j++) { const q = [[x, G[j]], [e, G[j]], [e, G[j + 1]], [x, G[j + 1]]].map(([X, g]) => [on(X, g, s, sink(g)), X, g]); if (!lod && q.every(p => cut(p[1], p[0][1], p[0][2], p[2] * GIRTH) < -1.5)) continue; const win = j === 6 || j === 7; K.quad(q.map(p => p[0]), q.map(p => [lod ? win ? WIN : DARK : CORE, 0, 0, p[2] * GIRTH]), 2 + j * .1); } }
}
const free = (x, y, s) => cut(x, y, s, 45) > 1.6;                 // not in a torn part
function trench(K, a, b, chunk) {
  for (const s of [-1, 1]) for (let x = a + 3; x < b - 3; x += 5.6) { chunk(x); const p = pt(x, .5, s), z = p[2] - s * 2.4, bay = s < 0 && [-78, -18, 72].some(d => abs(x - d) < 9); if (!free(x, 0, s) || bay) continue; const big = Math.round((x - a) / 5.6) % 4 === 0;
    K.box([x, .4, z + s * (big ? 1.4 : .8)], [big ? 1.1 : .5, 5.2, big ? 2 : 1.3], [big ? ARM : DARK, 2, big ? 1 : 0, 0], { rot: [0, 0, 0] });
    for (const y of [-2.9, 1.1]) K.quad([[x + .7, y, z + s * .5], [x + 5, y, pt(x + 5, .5, s)[2] - s * 1.9], [x + 5, y + 2.5, pt(x + 5, .5, s)[2] - s * 1.9], [x + .7, y + 2.5, z + s * .5]], [WIN, 0, 0, 0]);
    if (rnd() < .45) K.box([x + 2.8, -4.2, z + s * .9], [rnd(.8, 1.9), .7, 1.1], [METAL, 0, 0, 0]); if (rnd() < .3) K.box([x + 2.8, 4.3, z + s * .9], [rnd(.5, 1.2), .5, .9], [ARM, 2, 2, 0]); }
  for (const s of [-1, 1]) for (const [y, r, c] of [[-1, .32, 1], [-1.7, .22, 0], [4.9, .28, 2]]) for (let x = a + 2; x < b - 12; x += 11.2) { if (!free(x, 0, s) || !free(x + 11.2, 0, s)) continue; chunk(x + 5); K.tube([x, x + 5.6, x + 11.2].map(X => [X, y, pt(X, .5, s)[2] - s * 1.2]), r, [CABLE, c, 0, 0], 5); }
}
// a docking bay in the trench: deep frame, striped lip, shut door, number
function dock(K, x, n) { const z = pt(x, .5, -1)[2]; K.box([x, .6, z - .6], [8.6, 6.2, 1.6], [ARM, 2, 1, 0]); K.box([x, .4, z - 1.6], [6.8, 4.6, 1.0], [HAZ, 0, 0, 0]); K.box([x, .4, z - 1.75], [6.3, 4.1, 1.0], [DARK, 0, 0, 0]); for (let i = 0; i < 5; i++) K.box([x, -2.8 + i * 1.6, z - 2.8], [6, .55, .18], [ARM, .5, 0, 0]); sign(K, x + 1.6, 5.6, z - 2.32, 3.2, 2.6, [n * .125, .42], [n * .125 + .12, .5], 1); for (const d of [-7.6, 7.6]) K.box([x + d, 3.4, z - 2.3], [.22, 1.6, .15], [GLOW, 0, REACTOR, 0]); }
// words on a wall that faces -Z (they read from +X to -X), t0 and t1 corners in the canvas from its top left
function sign(K, x, y, z, w, h, t0, t1, tone = 0) { K.quad([[x, y - h, z], [x - w, y - h, z], [x - w, y, z], [x, y, z]], [[SIGN, t0[0], tone, 1 - t1[1]], [SIGN, t1[0], tone, 1 - t1[1]], [SIGN, t1[0], tone, 1 - t0[1]], [SIGN, t0[0], tone, 1 - t0[1]]]); }

/* ---------- things on top: stepped decks, command tower, fins, masts ---------- */
function topside(K, chunk, lod) {
  const T1 = (x0, x1, y0, y1, w, o = {}) => { const b = BREAKS.find(b => b > x0 + 6 && b < x1 - 6); if (b !== undefined) { T1(x0, b - 5, y0, y1, w, o); T1(b + 5, x1, y0, y1 - 3, w * .96, o); return; } chunk((x0 + x1) / 2); K.box([(x0 + x1) / 2, (y0 + y1) / 2, o.z || 0], [(x1 - x0) / 2, (y1 - y0) / 2, w], [ARM, 2, o.t || 0, 0], { top: [o.sx ?? .93, o.sz ?? .82, o.dx || 0, 0], no: 1 }); };
  const wins = (x0, x1, y, h, w, lean) => { const b = BREAKS.find(b => b > x0 + 6 && b < x1 - 6); if (b !== undefined) { wins(x0, b - 7, y, h, w, lean); wins(b + 7, x1, y, h, w, lean); return; } chunk((x0 + x1) / 2); for (const s of [-1, 1]) K.quad([[x0, y, s * w], [x1, y, s * w], [x1, y + h, s * (w - lean)], [x0, y + h, s * (w - lean)]], [WIN, 0, 0, 0]); };
  T1(-158, 6, 22, 37, 17); if (!lod) for (let x = -152; x < 0; x += 13) for (const s of [-1, 1]) { chunk(x); K.box([x, 30.5, s * 16.2], [1, 6.5, 1.8], [ARM, 2, rnd() < .25 ? 2 : 1, 0], { rot: [s * -.2, 0, 0] }); }
  chunk(-76); wins(-140, -14, 30.5, 3, 15.75, .62); T1(-138, -38, 36, 45, 12.5, { t: 1, dx: -3 }); wins(-128, -48, 39, 3, 11.9, .75);
  T1(-124, -66, 44, 52, 9, { sx: .86, dx: -5 }); wins(-116, -76, 46.4, 2.9, 8.7, .6);
  // command tower: leans back, with a wide bridge head and a long cracked window
  chunk(-104); K.m = new T.Matrix4().makeTranslation(-100, 50, 0).multiply(new T.Matrix4().makeRotationFromEuler(new T.Euler(-.42, .25, -.72))).multiply(new T.Matrix4().makeTranslation(100, -51, 0));
  T1(-112, -88, 51, 65, 5.2, { sx: .62, sz: .8, dx: -4 }); chunk(-104); K.box([-103, 67.5, 0], [9, 3.2, 13], [ARM, 2, 0, 0], { top: [.8, .86, -1.5, 0] }); K.box([-93.6, 67.4, 0], [.7, 1.4, 11], [WIN, 0, 0, 0]); K.box([-103, 71.4, 0], [5, 1, 7], [ARM, 2, 1, 0]); if (!lod) K.box([-112.4, 67, 9], [1.4, 2, 3], [ARM, 2, 2, 0]);
  K.m = null;
  // fins: both snapped off
  for (const [s, h] of [[1, 17], [-1, 6]]) { chunk(-140); K.loft([0, 1].map(t => { const y = 30 + h * t, x = -128 - h * t * .95, l = 30 - t * h * .72, z = s * (15 + h * t * .34); return [[x, y, z - .9], [x - l, y - (t ? 0 : 4), z - .9], [x - l, y - (t ? 0 : 4), z + .9], [x, y, z + .9]]; }), [ARM, 2, 0, 0]); if (!lod) K.loft([0, .9].map(t => { const y = 32 + h * t, x = -126 - h * t * .95, z = s * (15 + h * t * .34); return [[x, y, z - 1.3], [x - 3, y, z - 1.3], [x - 3, y, z + 1.3], [x, y, z + 1.3]]; }), [ARM, 2, 2, 0]); if (s < 0 && !lod) for (let i = 0; i < 7; i++) K.bar([-140 - i * 3.4, 37, -17.6], [-142 - i * 3.6, 39.5 + rnd(0, 6), -18.6 - rnd(0, 1.5)], .22, [METAL, 0, 0, 0]); }
  // broken masts and radiators
  const lat = (x, y, z, h, w, dx, dz) => { chunk(x); const q = (t, i) => { const a = i * PI / 2 + .78, r = w * (1 - t * .5); return [x + dx * t + cos(a) * r, y + h * t, z + dz * t + sin(a) * r]; }; for (let i = 0; i < 4; i++) K.bar(q(0, i), q(1, i), .2, [METAL, 0, 0, 0]); if (!lod) for (let j = 0; j < h / 3.2; j++) for (let i = 0; i < 4; i++) K.bar(q(j * 3.2 / h, i), q(min(1, (j + 1) * 3.2 / h), (i + 1) % 4), .11, [METAL, 0, 0, 0]); };
  lat(-112, 52, -3, 12, 1.1, -7, 4); lat(-56, 44, 3, 12, 1.2, 5, -3); lat(-24, 37, -2, 21, 1.4, 2, 1); chunk(-24); K.tube([[-22, 58, -1], [-14, 53, -5], [-9, 44, -8]], .3, [METAL, 0, 0, 0], 5); K.tube([[-24, 52, -2], [-30, 50, -10], [-34, 37, -14]], .12, [CABLE, 0, 0, 0], 4, 10);
  if (!lod) for (let i = 0; i < 60; i++) { const x = rnd(-150, 0), z = rnd(-12, 12); if (abs(z) < 13 && x > -138 && x < -38) continue; chunk(x); K.box([x, 37.4, z], [rnd(.6, 3.4), rnd(.4, 1.6), rnd(.6, 2)], [[ARM, 2, i % 3 ? 1 : 0, 0], [DARK, 0, 0, 0], [METAL, 0, 0, 0]][i % 3]); }
  for (let i = 0; i < 9; i++) { const x = 12 + i * 8.5; chunk(x); const y = at(x)[1]; K.box([x, y + 1.6, 0], [3.4, 2.4, 6 - i * .3], [ARM, 2, i % 4 === 2 ? 1 : 0, 0], { top: [.8, .7, 0, 0] }); }          // the spine running forward to the break
}

/* ---------- drive ring ---------- */
const RX = -190, RY = 7, R0 = 60, GAPS = [[-2.75, -1.62], [-.80, -.12], [1.35, 2.45]];     // cracks, as angles round the ring: 0 the top, negative the pod's side
const rp = (x, r, a) => [RX + x, RY + cos(a) * r, sin(a) * r];
function hoopSeg(K, a0, a1, { tone = 0, off = 0, lod = 0, tw = 0 } = {}) {        // one armoured segment of the hoop
  const n = max(1, Math.ceil((a1 - a0) * (lod ? 3 : 9))), pr = [[-10, -6.6], [-11.6, -2.4], [-9.4, 1.4], [3, 2.6], [8.8, .6], [10.4, -3], [9, -6.6]].map(([x, r]) => [x + tw, R0 + r + off]), id = rnd(0, 60), g = .008;
  for (let i = 0; i < n; i++) { const s = lerp(a0 + g, a1 - g, i / n), e = lerp(a0 + g, a1 - g, (i + 1) / n); for (let j = 0; j + 1 < pr.length; j++) { const [x, r] = pr[j], [x1, r1] = pr[j + 1]; K.quad([rp(x, r, s), rp(x, r, e), rp(x1, r1, e), rp(x1, r1, s)], [ARM, j === 2 ? 2 : 1, tone, 0], id + (j === 2 ? .3 : 0)); } K.quad([rp(pr[0][0], pr[0][1], s), rp(pr[0][0], pr[0][1], e), rp(pr[6][0], pr[6][1], e), rp(pr[6][0], pr[6][1], s)], [DARK, 0, 0, 0], id); }
  for (const a of [a0 + g, a1 - g]) for (let j = 0; j + 1 < pr.length; j++) K.quad([rp(...pr[j], a), rp(...pr[j + 1], a), rp(pr[j + 1][0] * .85, R0 - 6.6 + off, a), rp(pr[j][0] * .85, R0 - 6.6 + off, a)], [DARK, 0, 0, 0], id);
}
const SEG = 2 * PI / 22, inGap = a => GAPS.some(g => a > g[0] && a < g[1]);
function ring(K, lod) {
  for (let i = 0; i < 22; i++) { const a = -PI + i * SEG; if (GAPS.some(g => a + SEG > g[0] + .03 && a < g[1] - .03)) continue; hoopSeg(K, a, a + SEG, { tone: i % 7 === 2 ? 2 : i % 3 === 1 ? 1 : 0, lod }); }
  if (lod) return;
  for (let i = 0; i < 88; i++) { const a = -PI + i * PI / 44, b = a + PI / 44; if (inGap(a) && inGap(b)) continue; K.quad([rp(-7, R0 - 4.4, a), rp(-7, R0 - 4.4, b), rp(7, R0 - 4.4, b), rp(7, R0 - 4.4, a)], [DARK, 0, 0, 0], 5); for (const [x, w] of [[-4.4, .5], [4, .5]]) K.quad([rp(x - w, R0 - 6.75, a), rp(x - w, R0 - 6.75, b), rp(x + w, R0 - 6.75, b), rp(x + w, R0 - 6.75, a)], [[GLOW, 2, ENGINE, i / 4], [GLOW, 2, ENGINE, (i + 1) / 4], [GLOW, 2, ENGINE, (i + 1) / 4], [GLOW, 2, ENGINE, i / 4]], 6); }
  // inside the cracks: bent hoop girders, coils and torn cable
  for (const [a0, a1] of GAPS) { for (const a of [a0, a1]) for (let j = 0; j < 7; j++) { const d = a === a0 ? 1 : -1, x = -8 + j * 2.7, r = R0 - 5.6 + (j % 3) * 2.6, l = rnd(.035, .11); K.bar(rp(x, r, a - d * .03), rp(x + rnd(-.6, .6), r + rnd(-1.2, .8), a + d * l), rnd(.25, .5), [METAL, 0, 0, 0]); K.tube([rp(x + 1, r - 1, a - d * .02), rp(x + 1.4, r - .8, a + d * .05), rp(x + 1.2, r - 2.5 - rnd(0, 2), a + d * rnd(.07, .13))], rnd(.09, .2), [CABLE, j % 3, 0, 0], 5, 8); }
    for (let i = 0; i < 5; i++) { const a = lerp(a0, a1, (i + .5) / 5); if (i === 2) continue; K.loft(Array.from({ length: 9 }, (_, j) => { const g = j / 8 * 2 * PI, x = cos(g) * 5.5, r = R0 - 2.6 + sin(g) * 2.6; return [rp(x, r, a - .012), rp(x, r, a + .012), rp(x * .82, R0 - 2.6 + sin(g) * 1.9, a + .012), rp(x * .82, R0 - 2.6 + sin(g) * 1.9, a - .012)]; }), [i % 2 ? CABLE : METAL, 1, 0, 0], 12, 0); } }
  // pylons from the tail to the hoop
  for (const a of [-1.15, .85, 2.75]) { K.loft([.30, .6, .9].map((t, i) => { const r = R0 * t, w = [.2, .08, .06][i], x0 = 22 - i * 7, x1 = -2 + i; return [rp(x0, r, a - w), rp(x0, r, a + w), rp(x1, r, a + w), rp(x1, r, a - w)]; }), [ARM, 2, 0, 0]); K.box(rp(16, R0 * .56, a), [1.2, 1.2, 1.2], [ARM, 2, 2, 0]); }
  for (const [y, z, r] of [[6, -8, 6.4], [6, 8, 6.4], [-7, 0, 7]]) { const N = 18, c = (x, q, i) => [-199 - x, y + cos(i / N * 2 * PI) * q, z + sin(i / N * 2 * PI) * q]; K.loft([[0, .8], [2, 1], [9, 1.12], [9.4, 1.0], [3, .72], [2.8, .01]].map(([x, q]) => Array.from({ length: N }, (_, i) => c(x, r * q, i))), [DARK, 0, 0, 0], rnd(0, 60), 0); K.loft([[3.2, .70], [3.6, .1]].map(([x, q]) => Array.from({ length: N }, (_, i) => c(x, r * q, i))), [GLOW, 2, ENGINE, 0], 3, 0); }          // dead main nozzles
  K.loft([1, .02].map((q, j) => Array.from({ length: 28 }, (_, i) => { const p = pt(-199.8, min(1, (i < 14 ? i : 28 - i) / 14), i < 14 ? 1 : -1); return [-199.6 - j * 2, p[1] * q, p[2] * q]; })), [DARK, 0, 0, 0], 3, 0);
}
function rotor(K) { for (let i = 0; i < 44; i++) { const a = i / 44 * 2 * PI, c = (x, r, d) => [x, cos(a + d) * r, sin(a + d) * r]; K.loft([[33, -.030, 3.6], [43, .0, 2.8], [51.8, .03, 1.8]].map(([r, d, x]) => [c(-x, r, d - .012), c(-x, r, d + .012), c(x, r, d + .05), c(x, r, d + .026)]), [i % 11 ? METAL : ARM, 2, i % 11 ? 0 : 2, 0]); }
  for (const [r, x] of [[32.6, 3.8], [52, 2]]) for (let i = 0; i < 44; i++) { const a = i / 22 * PI, b = a + PI / 22, c = (x, q, g) => [x, cos(g) * q, sin(g) * q]; K.quad([c(-x, r, a), c(-x, r, b), c(x, r, b), c(x, r, a)], [ARM, 2, 1, 0], 9); K.quad([c(-x, r, a), c(-x, r, b), c(-x, r - 1.2, b), c(-x, r - 1.2, a)], [GLOW, 2, ENGINE, i / 3], 9.4); K.quad([c(x, r, a), c(x, r, b), c(x, r - 1.2, b), c(x, r - 1.2, a)], [DARK, 0, 0, 0], 9.4); } }

/* ---------- escape pod launch gallery, high in the flank straight behind your own pod ---------- */
const GAL = [-5, 13];                                             // ship x and y of its middle
export const LAUNCHED = ap(MAIN, GAL[0], GAL[1], -44);           // the empty tube your pod left by
function gallery(K) {
  const [X, Y] = GAL, z = -39, oct = (x, y, r, zz) => Array.from({ length: 8 }, (_, i) => { const a = (i + .5) / 8 * 2 * PI; return [x + cos(a) * r, y + sin(a) * r, zz]; });
  // faceplate with five real holes in it
  for (let i = -2; i <= 2; i++) { const x = X + i * 10, O = oct(x, Y, 3.6, z), sq = [[5, 2], [2, 5.4], [-2, 5.4], [-5, 2], [-5, -2], [-2, -5.4], [2, -5.4], [5, -2]].map(([a, b]) => [x + a, Y + b, z]); for (let j = 0; j < 8; j++) K.quad([O[j], O[(j + 1) % 8], sq[(j + 1) % 8], sq[j]], [ARM, 2, 0, 0], 20 + i); for (const [a, b] of [[1, 1], [-1, 1], [-1, -1], [1, -1]]) K.quad([[x + a * 5, Y + b * 2, z], [x + a * 5, Y + b * 5.4, z], [x + a * 2, Y + b * 5.4, z], [x + a * 2, Y + b * 5.4, z]], [ARM, 2, 0, 0], 20 + i);
    K.loft([oct(x, Y, 3.6, z - .9), oct(x, Y, 4.2, z - .9), oct(x, Y, 4.4, z)], [HAZ, 0, 0, 0], 31 + i, 0); K.loft([oct(x, Y, 3.6, z - .9), oct(x, Y, 3.4, z + 9)], [WALL, 0, .4, 0], 41 + i, 0); K.quad([[x - 3.6, Y - 3.6, z + 9], [x + 3.6, Y - 3.6, z + 9], [x + 3.6, Y + 3.6, z + 9], [x - 3.6, Y + 3.6, z + 9]], [DARK, 0, 0, 0]); K.box([x, Y + 6.2, z - .4], [.7, .28, .3], [GLOW, 1, HULL, 0]); sign(K, x + 4.75, Y + 5.2, z - .12, 1.9, 1.5, [(4 - (i + 2)) * .125, .42], [(4 - (i + 2)) * .125 + .12, .64], 0);
    if (i === 0) continue; if (i === -2) { K.loft([oct(x, Y, 3.5, z + .2), oct(x, Y, 2.4, z - .7)], [ARM, .5, 2, 0]); continue; }      // one never opened; the rest still hold their pods
    const sunk = i === 1 ? -2.6 : .8; K.loft([[.9, 1.4], [2.4, .5], [2.9, 1.2], [2.9, 4.6], [2.3, 7]].map(([r, d]) => oct(x, Y, r, z + d + sunk)), [ARM, 1, 0, 0], 51 + i); K.loft([oct(x, Y, 2.96, z + 2.1 + sunk), oct(x, Y, 2.96, z + 2.9 + sunk)], [ARM, 1, 2, 0], 52.5 + i, 0); K.loft([oct(x, Y, 2.44, z + .46 + sunk), oct(x, Y, 1, z + 1.3 + sunk), oct(x, Y, .1, z + 1.2 + sunk)], [DARK, 0, 0, 0], 53 + i, 0); }
  // box around it, a long hood, a catwalk and ladders
  K.box([X, Y + 6.5, -34], [27, 1.1, 6.6], [ARM, 2, 1, 0], { top: [.96, .8, 0, 1] }); K.box([X, Y - 6.3, -34], [27, .9, 5.4], [ARM, 2, 1, 0]); for (const s of [-1, 1]) K.box([X + s * 26, Y, -34], [1, 6.2, 5.4], [ARM, 2, 2, 0]);
  K.box([X, Y - 7.4, -40.6], [25, .15, 1.2], [DARK, 0, 0, 0]); for (let i = 0; i < 26; i++) { const x = X - 25 + i * 2; if (abs(x - X) < 4) continue; K.bar([x, Y - 7.2, -41.7], [x, Y - 6.1, -41.7], .05, [METAL, 0, 0, 0]); } for (const s of [-1, 1]) K.bar([X + s * 4.4, Y - 6.1, -41.7], [X + s * 25, Y - 6.1, -41.7], .06, [METAL, 0, 0, 0]);
  sign(K, X + 25, Y - 5.5 - 1.4 + 1.2, -35.1, 13, 1.6, [0, .66], [.33, .79], 1);
  // the empty tube: petals blown open, cradle rails run out into the air, one bent, umbilicals swinging
  for (const a of [.3, 2.2, 3.9, 5.2]) K.loft([[3.7, 0, .9], [5.2, -2.6, 1.3], [5.6, -4.8, .7]].map(([r, d, w]) => [[-w, r], [w, r], [w, r + .25], [-w, r + .25]].map(([t, q]) => [X + cos(a) * q - sin(a) * t, Y + sin(a) * q + cos(a) * t, z - .9 + d])), [ARM, .5, a > 5 ? 2 : 0, 0]);
  for (const [dx, dy, l] of [[-2, -2.4, 9], [2, -2.4, 6]]) { K.bar([X + dx, Y + dy, z + 8], [X + dx, Y + dy, z - 3], .22, [METAL, 0, 0, 0]); K.bar([X + dx, Y + dy, z - 3], [X + dx * 1.2, Y + dy - (l > 8 ? 2.6 : .4), z - l], .2, [HAZ, 0, 0, 0]); }
  for (let i = 0; i < 9; i++) { const x = X + rnd(-2.6, 2.6), l = rnd(5, 17); K.tube([[x, Y - 2, z + 2], [x + rnd(-.4, .4), Y - 2.6, z - 1.8], [x + rnd(-.8, .8), Y - 3 - l * .5, z - 2.6], [x + rnd(-1, 1), Y - 3 - l, z - 2.2]], i ? .1 : .28, [CABLE, i % 3, 0, 0], 5, 12); }
}

/* ---------- torn places and the rooms inside ---------- */
const hang = (K, x, y, z, n, l, sx = 3, sz = 3) => { for (let i = 0; i < n; i++) { const a = x + rnd(-sx, sx), c = z + rnd(-sz, sz), h = l * rnd(.35, 1); K.tube([[a, y, c], [a + rnd(-.5, .5), y - h * .5, c + rnd(-.5, .5)], [a + rnd(-1, 1), y - h, c + rnd(-.6, .6)]], rnd(.05, .14), [CABLE, i % 3, 0, 0], 4, 6); } };
// a room: walls with their backs to the hull. open = side left out: 'z' the pod side, 'x' +X, 'X' -X
function room(K, x0, x1, y0, y1, z0, z1, sys, open) {
  const q = (a, k = WALL, v = 0) => K.quad(a, [k, sys, v, 0]); q([[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]], DECK, open === 'z' ? 0 : .3); q([[x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]], WALL, 1); q([[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]]); if (open !== 'z') q([[x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0]]); if (open !== 'x') q([[x1, y0, z0], [x1, y0, z1], [x1, y1, z1], [x1, y1, z0]]); if (open !== 'X') q([[x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]]);
  // frames and strip lights
  const along = open === 'z', n = Math.round((x1 - x0) / 5); for (let i = 0; i <= n; i++) { const x = lerp(x0 + .3, x1 - .3, i / n); K.box([x, (y0 + y1) / 2, z1 - .3], [.35, (y1 - y0) / 2, .35], [DARK, 0, 0, 0]); K.box([x, y1 - .4, (z0 + z1) / 2], [.3, .4, (z1 - z0) / 2], [DARK, 0, 0, 0]); if (!along) K.box([x, (y0 + y1) / 2, z0 + .3], [.35, (y1 - y0) / 2, .35], [DARK, 0, 0, 0]); if (i % 2) K.box([x, y1 - .9, (z0 + z1) / 2], [.12, .1, (z1 - z0) * .36], [GLOW, 0, sys, 0]); }
}
// decks seen from a torn edge. dir +1: open towards +X
function decks(K, xe, dir, ys, depth, inner) {
  for (const y of ys) { const w = widthAt(xe, y) - 1.4; if (w < 3) continue; const N = max(6, Math.round(w / 2.2)), id = rnd(0, 60), ex = j => xe - dir * (1.2 + 5.5 * abs(fr(j * .37 + y * .13) - .5) + 2 * abs(fr(j * .71 + y) - .5)), xb = xe - dir * depth;
    for (let j = 0; j < N; j++) { const z0 = lerp(-w, w, j / N), z1 = lerp(-w, w, (j + 1) / N), a = ex(j), b = ex(j + 1); for (const h of [0, -.5]) K.quad([[xb, y + h, z0], [xb, y + h, z1], [b, y + h, z1], [a, y + h, z0]], [DECK, 9, .6, 0], id); K.quad([[a, y, z0], [b, y, z1], [b, y - .5, z1], [a, y - .5, z0]], [METAL, 0, 0, 0], id + .4); if (j % 3 === 1) K.bar([xb, y - .8, z0], [a + dir * rnd(0, 2.4), y - .8 - rnd(0, .6), z0], .28, [METAL, 0, 0, 0]); }
    const top = y + 4, ww = widthAt(xe, top) - 1; K.quad([[xb, y, -w], [xb, y, w], [xb, top, max(2, ww)], [xb, top, -max(2, ww)]], [WALL, 9, .2, 0]);
    for (let z = -w + rnd(3, 7); z < w - 3; z += rnd(5, 11)) { const e = xe - dir * rnd(5, 9); K.quad([[xb, y, z], [e, y, z], [e + dir * rnd(-3, 1), top - .5, z], [xb, top - .5, z]], [WALL, 9, 0, 0]); if (rnd() < .5) K.box([xe - dir * (depth - 1.4), y + 1, z + 1.6], [.8, 1, .7], [ARM, .6, rnd() < .4 ? 2 : 1, 0]); }
    K.box([xb + dir * .15, y + 3.1, 0], [.1, .12, w * .7], [GLOW, rnd() < .4 ? 1 : 0, REACTOR, 0]); if (inner) hang(K, xe - dir * 5, y - .4, rnd(-w * .6, w * .6), 4, 6, 1, 4); }
}
// a hole that shows broken decks behind it
function cavity(K, x0, x1, y0, y1, z, s) { const zi = z - s * 9; K.quad([[x0, y0, zi], [x1, y0, zi], [x1, y1, zi], [x0, y1, zi]], [WALL, 9, .5, 0]); for (const x of [x0, x1]) K.quad([[x, y0, zi], [x, y0, z], [x, y1, z], [x, y1, zi]], [DARK, 0, 0, 0]);
  for (let y = y0; y <= y1 + .1; y += 4) { const N = 8, w = i => z - s * (1.6 + 4 * abs(fr(i * .37 + y * .3) - .5)); for (let i = 0; i < N; i++) { const a = lerp(x0, x1, i / N), b = lerp(x0, x1, (i + 1) / N); for (const h of [0, -.45]) K.quad([[a, y + h, zi], [b, y + h, zi], [b, y + h, w(i + 1)], [a, y + h, w(i)]], [DECK, 9, .5, 0], y); K.quad([[a, y, w(i)], [b, y, w(i + 1)], [b, y - .45, w(i + 1)], [a, y - .45, w(i)]], [METAL, 0, 0, 0], y + .3); } if (y < y1 - 1) { K.box([rnd(x0 + 3, x1 - 3), y + 1, zi + s * 1.6], [1, 1, .8], [ARM, .6, 1, 0]); K.box([(x0 + x1) / 2, y + 3, zi + s * .15], [(x1 - x0) * .3, .1, .1], [GLOW, rnd() < .5 ? 1 : 0, HULL, 0]); } } }
// skin peeled back round a tear, and the ship's ribs across it
function torn(K, [hx, hy, w, h, s], ribs, n = 16) {
  for (let i = 0; i < n; i++) { const a = i / n * 2 * PI + rnd(-.1, .1), e = Math.pow(cos(a) ** 4 + sin(a) ** 4, -.25), f = k => { const x = hx + cos(a + k) * w * e, y = hy + sin(a + k) * h * e; return [x, gAt(x, y)]; }, d = rnd(.06, .13), [x0, g0] = f(-d), [x1, g1] = f(d), m = f(0), out = rnd(.4, 2.6), l = rnd(1.2, 3.6), tip = add(on(m[0] - cos(a) * l, m[1], s, 1 + out), [0, -sin(a) * l, 0]), A = on(x0, g0, s, 1.1), B = on(x1, g1, s, 1.1); if (hypot(...sub(A, B)) > 7) continue; for (const o of [0, .22]) K.quad([A, B, tip, tip].map((p, j) => j > 1 ? add(p, [0, 0, s * o]) : add(p, [0, 0, s * o])), [ARM, .3, i % 5 === 2 ? 2 : i % 3 === 1 ? 1 : 0, 0]); }
  for (const x of ribs) { const g0 = gAt(x, min(at(x)[1] - 2, hy + h + 1)), g1 = gAt(x, max(-at(x)[2] + 2, hy - h - 3)), n = 9; K.loft(Array.from({ length: n + 1 }, (_, i) => { const g = lerp(g0, g1, i / n); return [on(x - .35, g, s, -.7), on(x + .35, g, s, -.7), on(x + .35, g, s, -2.1), on(x - .35, g, s, -2.1)]; }), [METAL, 0, 0, 0]); }
}
const rail = (K, P, a = [METAL, 0, 0, 0]) => { for (let i = 0; i + 1 < P.length; i++) { const A = P[i], B = P[i + 1], n = max(1, Math.round(hypot(...sub(B, A)) / 1.8)); for (const h of [.55, 1.05]) K.bar(add(A, [0, h, 0]), add(B, [0, h, 0]), .035, a); for (let j = 0; j <= n; j++) { const p = mix(A, B, j / n); K.bar(p, add(p, [0, 1.05, 0]), .04, a); } } };
const crate = (K, x, y, z, w, h, d, tone, yaw = 0) => { const a = [ARM, 1, tone, 0]; K.box([x, y + h / 2, z], [w / 2, h / 2, d / 2], a, { rot: [0, yaw, 0] }); for (const s of [-1, 1]) for (const t of [-1, 1]) K.box([x + (cos(yaw) * s * w + sin(yaw) * t * d) / 2, y + h / 2, z + (-sin(yaw) * s * w + cos(yaw) * t * d) / 2], [.14, h / 2 + .06, .14], [DARK, 0, 0, 0], { rot: [0, yaw, 0] }); K.box([x, y + h * .55, z], [w / 2 + .03, .12, d / 2 + .03], tone === 1 ? [HAZ, 0, 0, 0] : [DARK, 0, 0, 0], { rot: [0, yaw, 0] }); };

// what stops you inside or just outside: circles [x, z, r] in ship space. pads: the floors, as x0 x1 z0 z1 with a height at each end
const PADS = [], BUMPS = [], BPADS = [], BBUMPS = [];
const sandAt = (m, inv, x, z) => { let y = -14; for (let i = 0; i < 6; i++) { const w = ap(m, x, y, z), h = height(w[0], w[2]); y += h - w[1]; } return y; };          // ship y of the bare sand under a ship point
const ramp = (m, x0, x1, z0, z1, along, y0, far) => { const mx = along === 'x' ? far : (x0 + x1) / 2, mz = along === 'z' ? far : (z0 + z1) / 2; return { x0: min(x0, along === 'x' ? far : x0), x1: max(x1, along === 'x' ? far : x1), z0: min(z0, along === 'z' ? far : z0), z1: max(z1, along === 'z' ? far : z1), y0, along, from: along === 'x' ? (far > x1 ? x0 : x1) : (far > z1 ? z0 : z1), far, y1: min(y0, sandAt(m, 0, mx, mz) - .25) }; };
const padY = (p, x, z) => p.along ? lerp(p.y0, p.y1, cl(((p.along === 'x' ? x : z) - p.from) / (p.far - p.from))) : p.y0;
PADS.push({ x0: 27.5, x1: 55, z0: -30, z1: -5, y0: FLOOR }, ramp(PIECE[3], 31, 46, -30, -30, 'z', FLOOR, -45), { x0: 71.5, x1: 95, z0: -18.5, z1: 18.5, y0: FLOOR }, ramp(PIECE[3], 95, 95, -8, 4, 'x', FLOOR, 110), { x0: -127.5, x1: -98.5, z0: -29, z1: 1, y0: FLOOR }, ramp(MAIN, -120, -106, -29, -29, 'z', FLOOR, -43));
BPADS.push({ x0: 102.5, x1: 123, z0: -13, z1: 13, y0: BRIDGE }, ramp(BOWAT, 102.5, 102.5, -6, 6, 'x', BRIDGE, 90));

function cargo(K) {
  room(K, 26, 57, FLOOR, 3, -30, -3.5, HULL, 'z'); torn(K, HOLES[1], [25.5, 56.5], 20);
  const p = PADS[1]; K.quad([[p.x0, FLOOR + .02, -29], [p.x1, FLOOR + .02, -29], [p.x1 - 1, p.y1, p.far], [p.x0 + 2, p.y1, p.far]], [DECK, HULL, 0, 0]); K.quad([[p.x0, FLOOR - .5, -29], [p.x1, FLOOR - .5, -29], [p.x1 - 1, p.y1 - .5, p.far], [p.x0 + 2, p.y1 - .5, p.far]], [DARK, 0, 0, 0]); for (const [a, b] of [[p.x0, p.x0 + 2], [p.x1, p.x1 - 1]]) K.bar([a, FLOOR, -29], [b, p.y1, p.far], .34, [HAZ, 0, 0, 0]);          // the bay door, fallen out as a ramp
  for (const [x, z, w, h, d, t, y] of [[30, -9, 6, 3, 3, 0, .06], [30.4, -9.2, 6, 3, 3, 2, -.2, 1], [38.5, -7, 6, 3, 3, 1, 0], [52, -8, 3, 3, 6, 0, .1], [52.4, -16, 3, 3, 6, 2, -.12], [52, -8.4, 3, 3, 6, 1, .3, 1], [30, -17, 2.4, 2, 2.4, 1, .5], [46, -6.6, 2.4, 2.4, 2.4, 0, .3], [51.6, -24, 2, 1.6, 2, 0, .8], [31, -24.6, 2.4, 1.4, 1.6, 2, 1.1]].map(a => [...a])) { const up = [30.4, 52].includes(x) && (z === -9.2 || z === -8.4) ? 3 : 0; crate(K, x, FLOOR + up, z, w, h, d, t, y); if (!up) { if (w > d) BUMPS.push([x - 1.7, z, 1.9], [x + 1.7, z, 1.9]); else if (d > w) BUMPS.push([x, z - 1.7, 1.9], [x, z + 1.7, 1.9]); else BUMPS.push([x, z, w * .62]); } }
  // travelling crane, jammed; tie-down marks and straps where the buggy stood
  for (const z of [-24, -10]) K.box([41.5, 1.6, z], [15, .35, .4], [METAL, 0, 0, 0]); K.box([44, 1.0, -17], [.9, .7, 8], [HAZ, 0, 0, 0]); K.box([44, -.2, -18], [1.4, .8, 1.4], [ARM, .6, 2, 0]); K.tube([[44, -.8, -18], [44.1, -3, -18.2], [44.6, -5.4, -18.6]], .09, [CABLE, 0, 0, 0], 4); K.box([44.7, -5.8, -18.7], [.5, .4, .3], [METAL, 0, 0, 0], { rot: [.3, 0, .4] }); hang(K, 38, 2.6, -22, 12, 7, 10, 6); hang(K, 41, 2, -29, 8, 6, 12, .5);
  for (const s of [-1, 1]) K.box([41 + s * 2.4, FLOOR + .05, -18], [.3, .05, 3], [HAZ, 0, 0, 0]); for (let i = 0; i < 14; i++) K.box([rnd(28, 55), FLOOR + .12, rnd(-28, -5)], [rnd(.2, .7), .1, rnd(.1, .4)], [i % 2 ? METAL : ARM, .5, i % 3, 0], { rot: [0, rnd(0, 3), rnd(-.2, .2)] });
  sign(K, 52, .9 - 1.2, -3.95, 14, 2.6, [.333, .66], [.666, .79], 1);
}
const TANKS = [[75, -14], [75, -8.6], [75, 6.4], [75, 11.8]];
function life(K) {
  room(K, 70, 95.5, FLOOR, -1.5, -20, 20, LIFE, 'x'); decks(K, 95.5, 1, [-1.5, 2.5, 6.5, 10.5, 14.5, 18.5], 14, 1);
  const p = PADS[3]; for (const h of [0, -.5]) K.quad([[95.2, FLOOR + .02 + h, p.z0], [95.2, FLOOR + .02 + h, p.z1], [p.far, p.y1 + h, p.z1 - 2], [p.far, p.y1 + h, p.z0 + 1]], h ? [DARK, 0, 0, 0] : [DECK, LIFE, 0, 0]);
  // the plant: tall glass scrubber tanks in dark collars, joined by pipes to one round purifier
  for (const [x, z] of TANKS) { BUMPS.push([x, z, 2.1]); K.tube([[x, FLOOR, z], [x, FLOOR + 1.1, z]], 1.9, [DARK, 0, 0, 0], 12, 0, 1); K.tube([[x, FLOOR + 1.1, z], [x, FLOOR + 6.2, z]], 1.45, [TANK, 0, 0, 0], 14); K.tube([[x, FLOOR + 6.2, z], [x, FLOOR + 7.2, z], [x, FLOOR + 8.6, z]], [1.9, 1.7, .6], [ARM, 1, 0, 0], 12); K.tube([[x, FLOOR + .5, z], [x + .01, FLOOR + .75, z]], 1.96, [GLOW, 0, LIFE, 0], 12); }
  BUMPS.push([77, -1, 2.6]); K.tube([[77, FLOOR, -1], [77, FLOOR + 1.6, -1], [77, FLOOR + 1.7, -1]], [2.6, 2.4, 1.6], [ARM, 1, 1, 0], 16, 0, 1); K.tube([[77, FLOOR + 1.7, -1], [77, FLOOR + 4.6, -1]], 1.3, [TANK, 0, 0, 0], 14); K.tube([[77, FLOOR + 4.6, -1], [77, FLOOR + 5.4, -1], [77, -1.6, -1]], [1.8, 1.6, .7], [ARM, 1, 2, 0], 14); K.box([79.4, FLOOR + 1.1, -1], [.12, .5, .9], [GLOW, 4, LIFE, 0]); K.box([79.9, FLOOR + .5, -1], [.5, .5, 1.1], [DARK, 0, 0, 0]);
  for (const z of [-14, -8.6, 6.4, 11.8]) K.tube([[75, FLOOR + 8, z], [76, FLOOR + 8.3, lerp(z, -1, .5)], [77, FLOOR + 7.6, -1]], .28, [CABLE, 1, 0, 0], 6, 8); K.tube([[79, FLOOR + .3, -1], [84, FLOOR + .2, -3], [88, FLOOR + .15, -12], [90, FLOOR + .2, -19]], .22, [CABLE, 2, 0, 0], 6, 12); hang(K, 88, -2, 0, 14, 5, 5, 17);
  // planting racks: dry soil and dead stalks; living leaves arrive with the repair
  for (const z of [-13.5, 11]) for (const x of [84, 90]) { BUMPS.push([x, z - 1.4, 1.5], [x, z + 1.4, 1.5]); for (const y of [.8, 2.6]) { K.box([x, FLOOR + y, z], [1.1, .25, 3], [ARM, .6, y > 1 ? 0 : 1, 0]); K.box([x, FLOOR + y + .26, z], [.95, .04, 2.8], [CABLE, 0, 0, 0]); K.box([x, FLOOR + y + 1.3, z], [.1, .06, 2.7], [GLOW, 0, LIFE, 0]); for (let i = 0; i < 7; i++) { const b = [x + rnd(-.6, .6), FLOOR + y + .3, z - 2.4 + i * .8]; K.bar(b, add(b, [rnd(-.4, .4), rnd(.3, .8), rnd(-.4, .4)]), .025, [LEAF, 0, 0, 0]); } } for (const s of [-1, 1]) K.box([x, FLOOR + 1.9, z + s * 2.95], [1.05, 1.9, .06], [DARK, 0, 0, 0]); }
  K.quad([[70.2, -3, 9], [70.2, -3, -9], [70.2, -5, -9], [70.2, -5, 9]].map(p => p).reverse(), [[SIGN, .667, 1, .34 - .125], [SIGN, 1, 1, .34 - .125], [SIGN, 1, 1, .34], [SIGN, .667, 1, .34]]);
}
const WELL = [-113, -13, 6.2];
function reactor(K) {
  const [wx, wz, r] = WELL; room(K, -129, -97, FLOOR, 4, -30, 3, REACTOR, 'z'); torn(K, HOLES[2], [-129.5, -96.5], 18); BUMPS.push([wx, wz, r + .9]);
  const p = PADS[5]; for (const h of [0, -.5]) K.quad([[p.x0, FLOOR + .02 + h, -28.5], [p.x1, FLOOR + .02 + h, -28.5], [p.x1 - 1.5, p.y1 + h, p.far], [p.x0 + 1, p.y1 + h, p.far]], h ? [DARK, 0, 0, 0] : [DECK, REACTOR, 0, 0]);
  const N = 20, c = (q, y) => Array.from({ length: N }, (_, i) => [wx + cos(i / N * 2 * PI) * q, y, wz + sin(i / N * 2 * PI) * q]);
  K.loft([c(r + .7, FLOOR), c(r + .7, FLOOR + .7), c(r, FLOOR + .7), c(r, FLOOR + .08)], [ARM, 1, 1, 0], 8, 0); K.loft([c(r - .02, FLOOR + .45), c(r - .02, FLOOR + .1)], [GLOW, 0, REACTOR, 0], 9, 0); K.loft([c(r, FLOOR + .09), c(r * .7, FLOOR + .06), c(.1, FLOOR + .05)], [GLOW, 3, REACTOR, 0], 10, 0);      // the well: black when cold, a pool of light when it runs
  // core column hangs over the well: collar, six dead rod sockets, ribs up to the roof
  K.loft([c(3.4, 4), c(3.4, .5), c(2.4, -1.2), c(2.4, -2.4), c(1.2, -3)], [ARM, 1, 0, 0], 11); K.loft([c(3.55, 2.2), c(3.55, 1.5)], [ARM, 1, 2, 0], 12, 0); for (let i = 0; i < 6; i++) { const a = i / 6 * 2 * PI + .3, q = [wx + cos(a) * 4.9, wz + sin(a) * 4.9]; K.tube([[q[0], FLOOR, q[1]], [q[0], FLOOR + 1.5, q[1]]], .75, [DARK, 0, 0, 0], 8, 0, 1); K.tube([[q[0], 3.8, q[1]], [q[0], .6, q[1]]], .75, [METAL, 0, 0, 0], 8, 0, 1); K.tube([[q[0], 1, q[1]], [wx + cos(a) * 3, 2.6, wz + sin(a) * 3]], .3, [CABLE, 1, 0, 0], 5, 4); }
  for (let i = 0; i < 16; i++) { if (i === 11 || i === 12) continue; const a = i / 16 * 2 * PI, b = (i + 1) / 16 * 2 * PI, q = r + .75; rail(K, [[wx + cos(a) * q, FLOOR + .7, wz + sin(a) * q], [wx + cos(b) * q, FLOOR + .7, wz + sin(b) * q]]); }
  for (const x of [-125.5, -100.5]) { K.box([x, FLOOR + 1.4, -8], [1.6, 1.4, 4], [ARM, 1, 1, 0]); K.box([x + (x < -110 ? 1.65 : -1.65), FLOOR + 1.8, -8], [.05, .6, 3.2], [GLOW, 4, REACTOR, 0]); BUMPS.push([x, -10.5, 2], [x, -7.5, 2], [x, -5, 2]); for (let i = 0; i < 4; i++) K.tube([[x, FLOOR + 2.8, -10.5 + i * 1.7], [x, FLOOR + 7, -10 + i * 1.7], [lerp(x, wx, .5), 2.6, -11 + i], [wx + (x < -110 ? -3 : 3), 2, wz + 1 - i * .7]], .24, [CABLE, i % 3, 0, 0], 6, 12); }
  hang(K, -113, 3.6, -27, 14, 8, 10, 2); K.box([-104, FLOOR + .35, -24], [2.2, .2, .5], [METAL, 0, 0, 0], { rot: [.1, .7, .12] }); K.bar([-122, FLOOR + .2, -26], [-119, FLOOR + 3.6, -18], .3, [METAL, 0, 0, 0]);
  sign(K, -106, -.6, 2.45, 14, 2.4, [0, .81], [.333, .94], 1);
}
function breach(K) { cavity(K, -58, -30, -15, 9, -29, -1); torn(K, HOLES[0], [-55, -50.5, -46, -41.5, -37, -32.5], 24);
  for (let i = 0; i < 5; i++) K.tube([[-57, -12 + i * 3.2, -27.5], [-46, -12.6 + i * 3.2, -28.4], [-31, -12 + i * 3.2, -27.5]], .38 - i * .04, [CABLE, [0, 1, 0, 2, 0][i], 0, 0], 7, 12); hang(K, -44, 8, -31, 22, 14, 11, 1.2); hang(K, -44, -3, -31.5, 12, 8, 10, .8); }
function bridge(K) {
  room(K, 101, 125, BRIDGE, -1, -14.5, 14.5, NAV, 'X'); decks(K, 101.5, -1, [-1, 3, 7, 11], 13, 1);
  const p = BPADS[1]; for (const h of [0, -.5]) K.quad([[102, BRIDGE + .02 + h, p.z0], [102, BRIDGE + .02 + h, p.z1], [p.far, p.y1 + h, p.z1 - 1], [p.far, p.y1 + h, p.z0 + 2]], h ? [DARK, 0, 0, 0] : [DECK, NAV, 0, 0]);
  // the navigation core: a round console with a cracked map well, under a ring of dead projectors
  const N = 16, c = (q, y, x = 112.4) => Array.from({ length: N }, (_, i) => [x + cos(i / N * 2 * PI) * q, BRIDGE + y, sin(i / N * 2 * PI) * q]); BBUMPS.push([112.4, 0, 2.5]);
  K.loft([c(1.5, 0), c(1.3, .7), c(2.4, 1.05), c(2.4, 1.25), c(1.8, 1.3), c(1.7, 1.1), c(.1, 1.05)], [ARM, .6, 1, 0], 5, 0); K.loft([c(2.42, 1.2), c(2.42, 1.1)], [GLOW, 0, NAV, 0], 6, 0); K.loft([c(1.68, 1.14), c(.1, 1.12)], [GLOW, 3, NAV, 0], 7, 0); K.loft([c(3.4, 7.3), c(3.2, 6.7), c(2.2, 6.7), c(2, 7.3)], [ARM, .6, 2, 0], 8, 0);
  for (let i = 0; i < 7; i++) { const a = -1.05 + i * .35, x = 112.4 + cos(a) * 7.2, z = sin(a) * 9; K.box([x, BRIDGE + .55, z], [.6, .55, 1.2], [ARM, .6, i % 3 ? 0 : 1, 0], { rot: [0, -a, 0] }); K.box([x + cos(a) * .3, BRIDGE + 1.5, z + sin(a) * .3], [.07, .5, 1.1], [GLOW, 4, NAV, 0], { rot: [0, -a, .25] }); if (i % 2) { K.box([x - cos(a) * 1.6, BRIDGE + .5, z - sin(a) * 1.6], [.4, .1, .4], [ARM, .5, 2, 0], { rot: [0, -a, 0] }); K.box([x - cos(a) * 2, BRIDGE + 1.1, z - sin(a) * 2], [.1, .7, .4], [ARM, .5, 0, 0], { rot: [0, -a, .2] }); } BBUMPS.push([x, z, 1.3]); }
  K.box([124.6, BRIDGE + 4.6, 0], [.1, 2, 10], [GLOW, 4, NAV, 0]); hang(K, 108, -1.6, 0, 16, 4.4, 5, 12); K.bar([104, BRIDGE + .2, -9], [110, BRIDGE + 5.4, -11], .28, [METAL, 0, 0, 0]);
}
// mast: a foot platform on the sand beside the hull. It snapped four metres up; the top half lies across the dunes
const MAST = [66, -35.5], MY = -7;                                // foot, and ship y of the break
function mastFoot(K) { const [x, z] = MAST; K.box([x, -15, z], [4.4, 5, 4.4], [ARM, 2, 1, 0], { top: [.72, .72, 0, 0] }); K.box([x, -9.8, z], [2.6, .4, 2.6], [HAZ, 0, 0, 0]); K.box([x, 1, -31], [3, 1.4, 5], [ARM, 2, 0, 0]); for (let i = 0; i < 4; i++) { const a = i * PI / 2 + .78, p = [x + cos(a) * 1.5, -9.6, z + sin(a) * 1.5]; K.bar(p, [x + cos(a) * 1.35, MY + [0, .9, -.8, .4][i], z + sin(a) * 1.35], .3, [METAL, 0, 0, 0]); } K.tube([[x, -9.6, z], [x, MY - .6, z]], .8, [DARK, 0, 0, 0], 8, 0, 1); for (let i = 0; i < 9; i++) K.tube([[x + rnd(-.5, .5), MY - .8, z + rnd(-.5, .5)], [x + rnd(-1, 1), MY + rnd(0, .8), z + rnd(-1, 1)], [x + rnd(-2, 2), MY - rnd(.5, 2), z - rnd(1, 2)]], .08, [CABLE, i % 3, 0, 0], 4, 6); K.box([x, -11.4, z - 4], [1, 1, .3], [DARK, 0, 0, 0]); K.box([x, -11.2, z - 4.35], [.7, .5, .06], [GLOW, 4, COMMS, 0]); BUMPS.push([x, z, 5]); }
function mastTop(K) {                                             // local: foot at 0, up +Y, 56 m
  const H = 56, q = (t, i, g = 1) => { const a = i * PI / 2 + .78, r = 1.35 * (1 - t * .72) * g; return [cos(a) * r, H * t, sin(a) * r]; }; for (let i = 0; i < 4; i++) K.bar(q(0, i), q(1, i), .26, [METAL, 0, 0, 0]); for (let j = 0; j < 22; j++) for (let i = 0; i < 4; i++) { K.bar(q(j / 22, i), q((j + 1) / 22, (i + 1) % 4), .11, [METAL, 0, 0, 0]); if (j % 2) K.bar(q(j / 22, i), q(j / 22, (i + 1) % 4), .1, [METAL, 0, 0, 0]); }
  K.tube([[0, 0, 0], [0, H, 0]], .4, [DARK, 0, 0, 0], 6); for (const [y, R, a] of [[30, 4.6, .4], [42, 3.4, 3.6]]) { const D = Array.from({ length: 5 }, (_, j) => Array.from({ length: 16 }, (_, i) => { const g = i / 16 * 2 * PI, r = max(.05, R * j / 4), d = 1.2 + (j / 4) ** 2 * R * .34, x = cos(g) * r, w = sin(g) * r; return [cos(a) * d - sin(a) * x, y + w, sin(a) * d + cos(a) * x]; })); K.loft(D, [ARM, 1, 0, 0], rnd(0, 60), 0); K.bar([cos(a), y, sin(a)], [cos(a) * R * .95, y, sin(a) * R * .95], .1, [METAL, 0, 0, 0]); K.box([cos(a) * R, y, sin(a) * R], [.3, .3, .3], [GLOW, 0, COMMS, 0]); }
  for (const y of [20, 36, 49]) { K.box([0, y, 0], [y > 40 ? 3.4 : 2.2, .22, .22], [METAL, 0, 0, 0]); for (const s of [-1, 1]) K.box([s * (y > 40 ? 3.4 : 2.2), y + .5, 0], [.2, .6, .2], [GLOW, 0, COMMS, 0]); } K.tube([[0, H, 0], [0, H + 7, 0]], .16, [METAL, 0, 0, 0], 5); K.box([0, H + 7, 0], [.45, .45, .45], [GLOW, 0, COMMS, 0]); for (const y of [8, 26]) K.box([0, y, 0], [1.3, .7, 1.3], [ARM, .6, 2, 0]);
}

/* ---------- human-size things where you can walk up: rubble, ladders, hatches ---------- */
function shard(K, m, R, tone, ribs = 0) { K.m = m; const n = 4, id = rnd(0, 60), P = (i, j, h) => { const a = (i / n * 2 - 1) * (.85 + .3 * fr(j * .37 + id)), b = (j / n * 2 - 1) * (.8 + .35 * fr(i * .61 + id)); return [a * R, h - a * a * R * .22, b * R * .72]; }; for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { if ((i === 0 && j === 0) || (i === n - 1 && j === 1)) continue; for (const h of [0, -.05 * R]) K.quad([P(i, j, h), P(i + 1, j, h), P(i + 1, j + 1, h), P(i, j + 1, h)], [ARM, h ? 2 : min(i, j) ? 1.5 : .3, h ? 1 : tone, 0], id + (h ? .3 : 0)); }
  for (let i = 0; i < ribs; i++) { const a = -.6 + i * 1.2 / max(1, ribs - 1); K.bar([a * R, -.12 * R - a * a * R * .22, -R * .8], [a * R, -.12 * R - a * a * R * .22, R * (.8 + rnd(0, .3))], .04 * R, [METAL, 0, 0, 0]); } K.m = null; }
function debris(K, solids) {
  const put = (x, z, R, tilt, tone, ribs) => { x = CX + (x - 8) * SIZE; z = CZ + (z - 99) * SIZE; R *= SIZE * 1.15; const s = rnd(0, 6.28); shard(K, new T.Matrix4().makeRotationFromEuler(E.set(tilt, s, rnd(-.25, .25), 'YXZ')).setPosition(x, height(x, z) + R * (.72 * sin(min(1.57, abs(tilt))) * .55 - .02), z), R, tone, ribs); if (R > 1.2) solids.push({ x, z, w: 1, r: R * (abs(tilt) > .9 ? .45 : .7) }); };
  for (const [x, z, R, t, c, r] of [[128, 62, 11, 1.25, 0, 5], [143, 30, 8, .9, 1, 4], [118, 22, 5, .5, 0, 3], [150, 8, 6, 1.2, 2, 3], [-70, 48, 7, 1.15, 0, 4], [-24, 47, 4, .7, 2, 3], [-98, 52, 5.5, 1.3, 1, 3], [-150, 48, 9, 1.1, 0, 4], [-214, 60, 10, 1.35, 0, 5], [-245, 150, 12, 1.2, 1, 5], [-300, 90, 8, 1.0, 0, 3], [-360, 175, 9, 1.3, 0, 4], [190, 30, 5, .8, 0, 3], [205, -10, 7, 1.2, 1, 3], [130, -40, 4.5, .9, 0, 2], [18, 58, 3, .8, 1, 2], [-128, 58, 6, 1.25, 1, 4], [-6, 62, 4.6, 1.1, 0, 4], [84, 52, 7.5, 1.2, 0, 5], [102, 66, 5, 1.0, 1, 3], [162, 56, 9, 1.3, 0, 6], [176, 12, 6, 1.15, 1, 4], [120, -78, 7, 1.2, 0, 4], [-180, 66, 7, 1.0, 1, 4], [60, 60, 3.4, 1.0, 2, 3], [218, -60, 8, 1.25, 0, 4], [-262, 128, 7, 1.2, 2, 4]]) put(x, z, R, t, c, r);
  for (let i = 0; i < 330; i++) { const k = i % 5, [cx, cz, s] = [[-44, 55, 22], [128, 30, 34], [66, 48, 22], [-112, 62, 20], [-186, 58, 26]][k], x = cx + (rnd() + rnd() - 1) * s, z = cz + (rnd() + rnd() - 1) * s * .7; if (hypot(CX + (x - 8) * SIZE - BAY.x, CZ + (z - 99) * SIZE - BAY.z) < 8) continue; put(x, z, .5 + rnd() ** 3 * 4.6, rnd(-.5, .5), [0, 0, 1, 2, 0][i % 5], 0); }
}
function ladders(K, chunk) { for (const [x, y0, y1] of [[-20, -10, 9], [10, -10, 7], [-68, -10, 20], [62, -9, 14], [-92, -9, 8]]) { chunk(x); for (let y = y0; y < y1; y += .8) { const g = gAt(x, y), h = g > TR[0] && g < TR[1] ? .6 : 3.6, p = on(x, g, -1, h); K.box(p, [.45, .04, .04], [METAL, 0, 0, 0]); if (y + .8 < y1) { const g2 = gAt(x, y + .8), q = on(x, g2, -1, g2 > TR[0] && g2 < TR[1] ? .6 : 3.6); for (const s of [-.45, .45]) K.bar(add(p, [s, 0, 0]), add(q, [s, 0, 0]), .05, [HAZ, 0, 0, 0]); } } }
  for (const x of [-75, -24, 14, 24, -95, -140]) { chunk(x); const y = -9.2, p = on(x, gAt(x, y), -1, 3.1); K.box(p, [1.3, 1.7, .5], [ARM, .5, 1, 0]); K.box(add(p, [0, 0, -.3]), [1, 1.4, .4], [ARM, .3, 2, 0]); K.box(add(p, [-.5, 0, -.75]), [.08, .4, .08], [METAL, 0, 0, 0]); K.box(add(p, [0, 2.1, -.3]), [.6, .12, .2], [GLOW, 1, HULL, 0]); }
}

/* ---------- repairs: pieces that fly in ---------- */
const patch = (K, w, s, g0, g1, x0, x1, tone, lift) => K.piece(w, () => plate(K, s, g0, g1, x0, x1, { kind: ARM, tone, lift, base: lift - 1.1, gap: .05, fine: .8 }));
function mends(K) {
  sd = 991; K.use('hull'); { const X = [-58.5, -51, -44.5, -37, -29.5], G = [.33, .43, .53, .63, .74]; let i = 0; for (let j = 0; j < 4; j++) for (let k = 0; k < 4; k++, i++) patch(K, .04 + ((i * 7) % 16) * .042, -1, G[j] - .004, G[j + 1] + .008, X[k] - .4, X[k + 1] + .6, [0, 3, 1, 0, 0, 4, 0, 2, 1, 0, 0, 3, 0, 1, 4, 0][i], 1.5 + (i % 3) * .45); for (let n = 0; n < 6; n++) K.piece(.7 + n * .02, () => { const x = -56 + n * 4.8; K.loft(Array.from({ length: 6 }, (_, j) => { const g = lerp(.36, .70, j / 5); return [on(x, g, -1, 2.2), on(x + .7, g, -1, 2.2), on(x + .7, g, -1, 3), on(x, g, -1, 3)]; }), [METAL, 0, 0, 0]); }); }
  K.use('comms'); { const [x, z] = MAST; for (let i = 0; i < 4; i++) K.piece(.5 + i * .07, () => { const a = i * PI / 2 + .78; K.bar([x + cos(a) * 1.7, MY - 2, z + sin(a) * 1.7], [x + cos(a) * 1.6, MY + 2.6, z + sin(a) * 1.6], .3, [ARM, .5, [2, 0, 3, 0][i], 0]); }); K.piece(.8, () => { for (const y of [-1, 1.4]) K.box([x, MY + y, z], [1.75, .35, 1.75], [ARM, .5, 1, 0]); }); for (const [dx, dz] of [[-9, 0], [9, 0]]) K.piece(.82, () => K.tube([[x + dx, -9, z + dz + 6], [x + dx * .4, 6, z + 1], [x, 26, z]], .1, [CABLE, 0, 0, 0], 4, 8)); }
  K.use('life'); { let i = 0; for (const z of [-13.5, 11]) for (const x of [84, 90]) for (const y of [.8, 2.6]) K.piece(.1 + (i++ % 8) * .08, () => { for (let k = 0; k < 11; k++) { const b = [x + rnd(-.7, .7), FLOOR + y + .28, z - 2.6 + k * .5]; for (let f = 0; f < 5; f++) { const a = f * 1.26 + k, l = rnd(.5, .9); K.quad([b, add(b, [cos(a) * l * .5 - sin(a) * .13, l * .6, sin(a) * l * .5 + cos(a) * .13]), add(b, [cos(a) * l, l * .55, sin(a) * l]), add(b, [cos(a) * l * .5 + sin(a) * .13, l * .6, sin(a) * l * .5 - cos(a) * .13])], [LEAF, 0, 0, 0]); } } }); TANKS.forEach(([x, z], j) => K.piece(.3 + j * .1, () => K.tube([[x, FLOOR + 3.2, z], [x, FLOOR + 3.7, z]], 1.62, [ARM, .5, [4, 0, 2, 3][j], 0], 12))); }
  K.use('nav'); { for (let i = 0; i < 6; i++) K.piece(.1 + i * .09, () => { const a = i / 6 * 2 * PI; K.bar([112.4 + cos(a) * 2.5, BRIDGE + 1.1, sin(a) * 2.5], [112.4 + cos(a) * 3.1, BRIDGE + 6.7, sin(a) * 3.1], .09, [ARM, .5, i % 3 ? 4 : 3, 0]); }); K.piece(.72, () => { K.tube(Array.from({ length: 11 }, (_, i) => [112.4, BRIDGE + 3.5 - 1.3 * cos(i / 10 * PI), 0]), Array.from({ length: 11 }, (_, i) => .02 + 1.3 * sin(i / 10 * PI)), [GLOW, 3, NAV, 0], 18); K.tube(Array.from({ length: 25 }, (_, i) => [112.4 + cos(i / 12 * PI) * 2, BRIDGE + 3.4 + sin(i / 12 * PI) * .6, sin(i / 12 * PI) * 2]), .06, [GLOW, 0, NAV, 0], 5); }); }
  K.use('reactor'); for (let i = 0; i < 6; i++) { const a = i / 6 * 2 * PI + .3, x = WELL[0] + cos(a) * 4.9, z = WELL[1] + sin(a) * 4.9; K.piece(.08 + i * .1, () => { K.tube([[x, FLOOR + 1.5, z], [x, .6, z]], .5, [GLOW, 3, REACTOR, 0], 10); for (const y of [1.6, 5, 8.6]) K.tube([[x, FLOOR + y, z], [x, FLOOR + y + .5, z]], .68, [ARM, .5, y === 5 ? 2 : 0, 0], 10); }); } K.piece(.75, () => K.tube([[WELL[0], FLOOR + .2, WELL[1]], [WELL[0], FLOOR + 3.5, WELL[1]], [WELL[0], -3, WELL[1]]], [2.2, 1.1, 1.5], [GLOW, 3, REACTOR, 0], 14, 8));
  K.use('engine'); GAPS.forEach(([a0, a1], g) => { const n = Math.ceil((a1 - a0 + .1) / .16); for (let i = 0; i < n; i++) K.piece(.06 + ((i * 3 + g * 2) % 7) * .1, () => hoopSeg(K, lerp(a0 - .06, a1 + .06, i / n), lerp(a0 - .06, a1 + .06, (i + 1) / n), { tone: [3, 0, 4, 1][(i + g) % 4], off: .25 + (i % 2) * .3 })); });
}

/* ---------- sand: drifts against the hull, the scar behind it, the furrow the bow cut ---------- */
const plan = (x, z) => { const dx = (x - CX) / SIZE, dz = (z - CZ) / SIZE, c = cos(.122), s = sin(.122); return [dx * c - dz * s, dx * s + dz * c]; }, unplan = (a, b) => { const c = cos(.122), s = sin(.122); return [CX + (a * c + b * s) * SIZE, CZ + (b * c - a * s) * SIZE]; }, ship = a => a < -59 ? a - GONE : a;
const wob = x => .5 + .28 * sin(x * .071 + 1) + .22 * sin(x * .173 + 4), clear = (a, c, w) => 1 - ease(w + 7, w, abs(a - c));
const SCAR = 2300, scarZ = a => { const d = max(0, -a - 190); return d * d * .000055 + 14 * sin(d * .0042) * min(1, d / 200); };
// how much sand is piled at ship-plan a, b (metres along and across), and how burnt it is
function pile(a, b) {
  a = ship(a);
  if (a > -205 && a < 112) { const s = b < 0 ? -1 : 1, w = a > 96 ? 27 * (1 - (a - 96) / 16) : max(widthAt(max(-198, a), -14), a < -168 ? 20 : 0), d = abs(b) - w; if (d < 24 && d > -12) { let A = 1.4 + 5.6 * wob(a + s * 31) * (s < 0 ? .8 : 1.25); if (s < 0) A *= clear(a, 41, 13) * clear(a, -44, 13) * clear(a, -113, 12) * clear(a, 66, 6); if (a > 88) A *= 1 - ease(88, 96, a) * (abs(b + 2) < 12 ? 1 : .3); const t = d < 0 ? 1 : cl(1 - d / (8 + 2.2 * A)); return [A * t * t * (3 - 2 * t) * ease(-205, -185, a) * ease(112, 100, a), 0]; } }
  if (a < -178 && a > -SCAR) { const d = -a - 178, wd = 58 + 9 * sin(d * .019) + 5 * sin(d * .053), u = abs(b - scarZ(a)) / wd, end = ease(0, 40, d) * (1 - ease(SCAR * .6, SCAR - 200, d + 178)); if (u < 1.75) { const hi = (5.2 + 2.6 * sin(d * .031 + (b > 0 ? 2 : 0)) * sin(d * .013)) * Math.exp(-(((u - 1.12) / .20) ** 2)), rid = .7 * Math.exp(-((((u * wd) % 13 - 6.5) / 2.4) ** 2)) * (u < .85 ? 1 : 0); return [(hi + rid + .12) * end * ease(1.75, 1.45, u), ease(1.0, .72, u) * end * (.62 + .2 * sin(b * .21 + sin(d * .02) * 3))]; } }
  return null;
}
// the bow: a mound where it dug in, given in its own plan
const bp = ap(BOWAT, 104, -9, 0), bq = ap(BOWAT, 160, -9, 0), bd = norm([bq[0] - bp[0], 0, bq[2] - bp[2]]);
function bowPile(x, z) { const dx = x - bp[0], dz = z - bp[2], a = (dx * bd[0] + dz * bd[2]) / SIZE, b = (dx * bd[2] - dz * bd[0]) / SIZE; if (a < -6 || a > 62 || abs(b) > 46) return 0; const w = 21 - a * .12, d = abs(b) - w, t = d < 0 ? 1 : cl(1 - d / 13); return SIZE * (2.4 + 3.4 * wob(a * 1.7 + b * .1)) * t * t * (3 - 2 * t) * ease(-6, 8, a) * ease(62, 40, a) * (a < 30 ? 1 - ease(18, 14, abs(b)) * ease(30, 22, a) : 1); }
const sandAdd = (x, z) => { const [a, b] = plan(x, z), p = a < 112 && abs(b) < 420 ? pile(a, b) : null; return max(p ? p[0] * SIZE : 0, bowPile(x, z)); };
function sands(g) {
  const put = (m, far) => { const q = m.material.clone(); q.uniforms = m.material.uniforms; q.vertexShader = q.vertexShader.replace('vec4 v=viewMatrix*w;', 'vec4 v=viewMatrix*w; v.xyz*=1.-min(.03,.0012+.000012*length(v.xyz));'); m.material = q; if (far) m.layers.disable(1); m.geometry.computeBoundingSphere(); g.add(m); };      // pulled a hair towards the eye, so the coarse far dunes never cut through
  const lay = (ni, nj, f) => sandLay(ni, nj, (i, j) => { const [x, z, a, dark, k] = f(i, j); return [x, height(x, z) - .06 + a * 1 + .06 * k, z, dark, k]; });
  g.userData.sand = 1; for (const s of [-1, 1]) put(lay(110, 11, (i, j) => { const a = lerp(-140, 113, i / 110), e = ship(a), w = a > 96 ? 27 * (1 - (a - 96) / 16) : max(widthAt(max(-198, e), -14), e < -168 ? 20 : 0), b = s * (w - 9 + 33 * j / 11), [x, z] = unplan(a, b), h = (pile(a, b)?.[0] || 0) * SIZE; return [x, z, h, 0, min(1, h * 1.2)]; }));
  put(lay(58, 30, (i, j) => { const a = -6 + 68 * i / 58, b = lerp(-40, 40, j / 30), x = bp[0] + (bd[0] * a + bd[2] * b) * SIZE, z = bp[2] + (bd[2] * a - bd[0] * b) * SIZE, h = bowPile(x, z); return [x, z, h, 0, min(1, h * 1.2)]; }));
  for (const [d0, d1, n] of [[178, 700, 104], [700, SCAR, 130]]) put(lay(n, 40, (i, j) => { const e = -lerp(d0, d1, i / n), a = e + GONE, b = scarZ(e) + (j / 40 * 2 - 1) * 122, [x, z] = unplan(a, b), h = pile(a, b) || [0, 0]; return [x, z, h[0] * SIZE, h[1], min(1, h[0] * 1.6)]; }), d0 > 600);
}

/* ---------- walking ---------- */
const solve = (P, m, inv, x, z) => { for (const p of P) { let y = 6; let q; for (let i = 0; i < 5; i++) { q = ap(inv, x, y, z); y = ap(m, q[0], padY(p, q[0], q[2]), q[2])[1]; } if (q[0] >= p.x0 - .4 && q[0] <= p.x1 + .4 && q[2] >= p.z0 - .4 && q[2] <= p.z1 + .4) return y; } return null; };
const nearMain = (x, z) => { const [a, b] = plan(x, z); return a > -150 && a < 115 && abs(b) < 60; }, nearBow = (x, z) => abs(x - 97) < 32 && z < 8 && z > -86;
const inPad = (P, q, m) => P.some(p => q[0] > p.x0 + m && q[0] < p.x1 - (p.along ? 0 : m) && q[2] > p.z0 && q[2] < p.z1 - m && abs(q[1] - 1 - padY(p, q[0], q[2])) < 5);
let up = 0;                                                      // 1 once it has left the ground: nothing to bump into any more
function solidAt(x, z, y) {
  if (up) return false; const main = nearMain(x, z), bow = !main && nearBow(x, z); if (!main && !bow) return false; if (y === undefined) y = height(x, z) + sandAdd(x, z);
  const q = ap(main ? INV : BINV, x, y + 1, z), B = main ? BUMPS : BBUMPS; for (const [a, b, r] of B) if ((q[0] - a) ** 2 + (q[2] - b) ** 2 < (r + .35) ** 2 && q[1] > -17 && q[1] < 1) return true;
  for (const p of main ? PADS : BPADS) if (q[0] > p.x0 && q[0] < p.x1 && q[2] > p.z0 && q[2] < p.z1) { const d = q[1] - 1 - padY(p, q[0], q[2]); if (d < -.75 && d > -6) return true; }          // under a floor, not on it
  if (inPad(main ? PADS : BPADS, q, .1)) return false;
  if (main) { if (q[0] < 96.5 && abs(q[2]) < widthAt(q[0], q[1]) + (abs(q[1]) < 5 ? 1.2 : 3.2)) return true; const r = hypot(q[1] - RY, q[2]); return abs(q[0] - RX) < 12.5 && r > R0 - 8 && r < R0 + 3.6; }
  return q[0] > 101 && q[0] < 212 && abs(q[2]) < widthAt(q[0], q[1]) + 2;
}
const groundAt = (x, z) => { if (up) return null; const a = sandAdd(x, z); return a > .03 ? height(x, z) + a : null; };

/* ---------- put together ---------- */
// returns { g, update(dt), ground(x,z,y)->y|null, blocks(x,z,y)->bool, lift(k), set(id,k), scan, scanK }
export function mothership(G) {
  const g = new T.Group(), main = new T.Group(), bow = new T.Group(), K = new Kit(), chunk = x => K.use('m' + bin(x)), bch = () => K.use('bow'); g.add(main, bow); G.scene.add(g);
  const setPose = (o, m) => m.decompose(o.position, o.quaternion, o.scale); setPose(main, MAIN); setPose(bow, BOWAT);
  sd = 77; core(K, -199, 97, chunk); armour(K, -199, 97, chunk); trench(K, -190, 94, chunk); topside(K, chunk); ladders(K, chunk); chunk(2); gallery(K); for (const [x, n] of [[-78, 5], [-18, 6], [72, 7]]) { chunk(x); dock(K, x, n); }
  chunk(59); cavity(K, 48, 70, 13, 21, -23, -1); torn(K, HOLES[3], [54, 59, 64], 12); chunk(18); cavity(K, 0, 37, -3, 17, 30, 1); torn(K, HOLES[4], [4, 11, 18, 25, 32], 16);
  for (const [b, d] of [[22, -1], [22, 1], [-54, 1], [-130, 1]]) { const e = b - d * 5; chunk(e - d * 8); decks(K, e, d, [-14, -10, -6, -2, 2, 6, 10, 14, 18], 12, 1); for (let i = 0; i < 16; i++) { const a = rnd(0, 1), s = rnd() < .5 ? -1 : 1, p = on(e, a, s, -1.5); K.bar(p, add(p, [d * rnd(3, 13), rnd(-3, 2), rnd(-2, 2)]), rnd(.2, .5), [METAL, 0, 0, 0]); } }
  chunk(-44); breach(K); chunk(66); mastFoot(K); chunk(41); cargo(K); K.use('life'); life(K); K.use('ring'); ring(K); K.use('rotor'); rotor(K);
  bch(); core(K, 99, 211, bch); armour(K, 99, 211, bch); trench(K, 104, 196, bch); for (let i = 0; i < 7; i++) { const x = 108 + i * 11; K.box([x, at(x)[1] + 1.4, 0], [4.6, 2.2, 6.4 - i * .7], [ARM, 2, i % 3 === 1 ? 1 : 0, 0], { top: [.82, .7, -1, 0] }); } K.box([136, 27, 0], [9, 4.4, 4.4], [ARM, 2, 0, 0], { top: [.6, .7, -3, 0] }); K.box([139, 28, 0], [5, 1, 4.5], [WIN, 0, 0, 0]); K.box([204, -2, 0], [9, 1.6, 2.6], [ARM, 1, 2, 0], { top: [.5, .5, 2, 0] }); for (const s of [-1, 1]) K.bar([128, 29, s * 3], [122, 41, s * 4.5], .22, [METAL, 0, 0, 0]); K.use('bridge'); bridge(K);
  K.use('debris'); debris(K, G.solids); K.use('mast'); mastTop(K);
  // torn-off ring segments: one in the sand, two hanging out of line
  K.use('loose'); hoopSeg(K, -1.02, -.80, { tone: 0, off: 2.6, tw: 2 }); 
  const meshes = {}, near = [], NEAR = { life: 300, bridge: 260, debris: 700 };
  const part = W3.map(w => { if (!w) return null; const o = new T.Group(); w.decompose(o.position, o.quaternion, o.scale); main.add(o); return o; }); for (const [n, i] of [['m0', 0], ['m2', 2], ['m3', 3], ['life', 3], ['ring', 0], ['loose', 0]]) { part[i].add(meshes[n] = K.mesh(n)); near.push(meshes[n]); } for (const n of ['bow', 'bridge']) { bow.add(meshes[n] = K.mesh(n)); near.push(meshes[n]); } g.add(meshes.debris = K.mesh('debris'));
  const spin = meshes.rotor = K.mesh('rotor'); spin.position.set(RX - 4.5, RY, 0); part[0].add(spin); near.push(spin);
  // the fallen mast, hinged at its break
  const mast = meshes.mast = K.mesh('mast'); mast.position.set(MAST[0], MY, MAST[1]).applyMatrix4(W3[3]); main.add(mast); near.push(mast); const stand = new T.Quaternion(), fallen = (() => { const w = ap(PIECE[3], MAST[0], MY, MAST[1]), a = .95, L = 60 * SIZE, tx = w[0] + sin(a) * L * .97, tz = w[2] - cos(a) * L * .97, d = new T.Vector3(tx - w[0], height(tx, tz) + .7 - w[1], tz - w[2]).normalize(); d.applyQuaternion(main.quaternion.clone().invert()); return new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), d); })(); mast.quaternion.copy(fallen);
  
  // far version: the same shapes, roughly
  const F = new Kit(), fc = (x = -190) => F.use('f' + bin(x)); fc(); core(F, -199, 95, fc, 1); armour(F, -199, 95, fc, 1); topside(F, fc, 1); fc(-190); ring(F, 1); const fb = () => F.use('farbow'); fb(); core(F, 101, 211, fb, 1); armour(F, 101, 211, fb, 1); F.box([136, 27, 0], [9, 4.4, 4.4], [ARM, 2, 0, 0], { top: [.6, .7, -3, 0] }); F.quad([[101, -20, -20], [101, 20, -18], [101, 20, 18], [101, -20, 20]], [DARK, 0, 0, 0]);
  const farM = [0, 2, 3].map(i => { const m = F.mesh('f' + i); part[i].add(m); return m; }), farB = F.mesh('farbow'); bow.add(farB); for (const m of [...farM, farB]) { m.layers.disable(1); m.visible = false; }
  // repairs
  const R = new Kit(), fix = {}, B = {}; for (const id of []) { B[id] = uB(); const m = fix[id] = R.mesh(id, flyMat(B[id])); m.visible = false; m.layers.disable(1); (id === 'nav' ? bow : main).add(m); }
  // tow beams from the hull to the bow, once it can navigate
  const W = new Kit().use('tow'); for (const [y, z, y1, z1] of [[16, -9, 12, -7], [16, 9, 12, 7], [2, -20, -2, -17], [2, 20, -2, 17]]) { const a = ap(MAIN, 94, y, z), b = ap(BOWAT, 103, y1, z1); W.tube([a, mix(a, b, .5).map((v, i) => v + (i === 1 ? 9 : 0)), b], .5, [GLOW, 5, 0, 0], 5, 40); } const tow = W.mesh('tow'); tow.layers.disable(1); tow.visible = false;
  sands(g);

  /* ---- smoke, sparks, blown sand, engine light ---- */
  const inst = (geo, frag, n) => { const c = geo.attributes.position.count; geo.setAttribute('aP', new T.Float32BufferAttribute(new Float32Array(c * 4), 4)); geo.setAttribute('aId', new T.Float32BufferAttribute(new Float32Array(c), 1)); const m = new T.InstancedMesh(geo, mat(frag), n); m.frustumCulled = false; m.userData.ghost = true; g.add(m); return m; }, O = new T.Object3D();
  const puff = (a, b, c, d) => `void main(){ vec3 n=normalize(vN); float q=n3(vW*.16+vec3(0.,-uTime*.25,0.)), l=dot(n,uSun)+(q-.5)*.8; vec3 c=mix(vec3(${a}),vec3(${b}),smoothstep(-.1,0.,l)); c=mix(c,vec3(${c}),smoothstep(.38,.44,l)); c=mix(c,vec3(.2,.13,.28),pen(vW.y*.5+vW.x*.3+q,.2,8.)*.3*smoothstep(.1,-.3,l)); float hz=.8*(1.-exp(-pow(vZ/800.,1.25))); put(mix(c,vec3(.74,.55,.86),hz),(viewMatrix*vec4(n,0.)).xyz*.35,vZ,${d},hz); }`;
  const NS = 26, PL = [[ap(PIECE[2], -30, 20, -10), .55, 'hull'], [ap(PIECE[0], -160, 24, -6), .75, 'engine'], [ap(BOWAT, 106, 12, 4), .45, 'nav']], smoke = inst(new T.IcosahedronGeometry(1, 2), puff('.34,.25,.42', '.50,.39,.57', '.76,.57,.68', '.31'), NS * PL.length);
  const DN = 190, blow = inst(new T.IcosahedronGeometry(1, 2), puff('.52,.24,.42', '.84,.42,.48', '1.,.70,.50', '-1.'), DN); blow.visible = false;
  const SP = [[ap(PIECE[2], -47, -1, -32), HULL], [ap(PIECE[2], -39, 3, -32), HULL], [ap(PIECE[3], 84, -2.4, 7), LIFE], [ap(PIECE[3], 30, 2, -9), LIFE], [ap(PIECE[2], 14, 2.4, -14), REACTOR], [ap(PIECE[3], 66, MY, -36), COMMS], [ap(BOWAT, 106, -2, -6), NAV], [ap(PIECE[0], -190, -9, -55), ENGINE]], NP = 84, sparks = inst(new T.TetrahedronGeometry(1), `void main(){ put(mix(vec3(1.,.5,.14),vec3(1.,.96,.72),step(.5,fract(vId*3.7))),vec3(0.),vZ,-1.,0.); }`, NP), sq = Array.from({ length: NP }, () => ({ p: new T.Vector3(), v: new T.Vector3(), l: 0 })); let si = 0, nextSpark = 0;
  const jets = (() => { const p = [], a = [], id = [], cone = (c, d, r, L) => { const D = norm(d), e = norm(cross(D, [.3, .2, 1])), f = cross(D, e), N = 14, H = 6; for (let i = 0; i < H; i++) for (let j = 0; j < N; j++) for (const [x, y] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) { const t = (i + x) / H, q = (j + y) / N * 2 * PI, w = r * (1 - .75 * t * t); p.push(...add(add(add(c, e, cos(q) * w), f, sin(q) * w), D, L * t)); a.push(0, L, 0, 0); id.push(t); } }; for (const [y, z, r] of [[6, -8, 6.4], [6, 8, 6.4], [-7, 0, 7]]) cone([-207, y, z], [-1, 0, 0], r, 95); for (let i = 0; i < 26; i++) { const q = i / 26 * 2 * PI; cone(rp(-10, R0 - 3, q), [-1, 0, 0], 3.2, 42); } for (const x of [-120, -40, 40]) for (const s of [-1, 1]) cone([x, -at(x)[2] + 2, s * 11], [0, -1, 0], 5, 46); for (const s of [-1, 1]) cone([140, -17, s * 6], [0, -1, 0], 3.4, 36);
    const G3 = new T.BufferGeometry(); for (const [n, q, s] of [['position', p, 3], ['normal', p.map(() => .5), 3], ['aP', a, 4], ['aId', id, 1]]) G3.setAttribute(n, new T.Float32BufferAttribute(q, s)); const m = new T.Mesh(G3, mat(`uniform float uGo; void main(){ float e=n3(vec3(vR.yz*.22,vId*4.-uTime*9.))+n2(vec2(vId*4.-uTime*8.,vR.y+vR.z))*.4, t=vId/max(uGo,.01); if(uGo<.02||t+e*.42>1.02) discard; float b=t+e*.35; put(b<.40?vec3(1.):b<.62?vec3(.72,.97,1.):b<.86?vec3(.30,.78,1.):vec3(.24,.42,.95),vec3(0.),vZ,-1.,0.); }`, { uGo })); m.visible = false; main.add(m); return m; })();

  const S = { g, main, bow, mast, spots: SPOTS, k: Object.fromEntries(ORDER.map(i => [i, 0])), scan: uScan, scanK: uScanK, meshes, count: () => Object.entries(K.c).concat(Object.entries(F.c), Object.entries(R.c)).map(([n, t]) => [n, t.p.length / 9]),
    // how far a system is repaired: 0 broken .. 1 working. Calling it with values in between plays the repair
    set(id, k) { return; S.k[id] = k; const i = ORDER.indexOf(id), m = fix[id]; uF.value[i] = ease(.72, 1, k); B[id].value = k; m.visible = k > 0; if (k >= 1) m.layers.enable(1); else m.layers.disable(1);
      if (id === 'comms') { mast.quaternion.slerpQuaternions(fallen, stand, ease(.08, .72, k)); if (k > .05) for (let j = G.solids.length; j--;) if (G.solids[j].mast) G.solids.splice(j, 1); }
      if (id === 'engine') meshes.loose.visible = k < .1; if (id === 'nav') tow.visible = k > 0 && !up; },
    // the launch, 0 to 1: it shakes loose and levels out, the bow swings back into place, then the whole ship climbs away. The sand stays
    lift(k) { k = cl(k); up = k > .004 ? 1 : 0; S.up = k; const t = U.uTime.value, r = ease(0, .30, k), j = ease(.06, .46, k), c = ease(.42, 1, k), sh = (1 - ease(.3, .6, k)) * ease(0, .03, k) * .25; A.copy(MAIN).decompose(p0, q0, s0); Q.setFromEuler(E.set(0, .122, .02 + .10 * c, 'YZX')); p0.y += 34 * r + 300 * c * c; p0.x += 420 * c * c * c; p0.y += sin(t * 41) * sh; p0.z += sin(t * 37) * sh; q0.slerp(Q, r); main.position.copy(p0); main.quaternion.copy(q0); A.compose(p0, q0, s0);
      BOWAT.decompose(p1, q1, s0); const w = sin(j * PI); p1.lerp(p0, j); p1.y += w * 26; q1.slerp(q0, j); bow.position.copy(p1); bow.quaternion.copy(q1); uGo.value = ease(0, .12, k) * (.55 + .45 * ease(.4, .7, k)); jets.visible = k > .01; blow.visible = k > .005 && k < .97; tow.visible = S.k.nav > 0 && !up; if (up) meshes.loose.visible = false; },
    update(dt) {
      const t = U.uTime.value, C = G.cam.position; let q = plan(C.x, C.z); const dm = hypot(max(0, abs(q[0] + 50) - 150), max(0, abs(q[1]) - 30), max(0, C.y - 60)), db = hypot(C.x - 97, C.z + 44) / SIZE, far = dm > 820 && !up, farb = db > 860 && !up; for (const m of near) m.visible = m.parent === bow ? !farb : !far; for (const m of farM) m.visible = far; farB.visible = farb; for (const n in NEAR) { const d = n === 'bridge' ? db : dm; if (d > NEAR[n]) meshes[n].visible = false; else if (n === 'debris') meshes[n].visible = true; } if (S.k.engine >= .1 || up) meshes.loose.visible = false; 
      smoke.visible = !up && !PL.every(p => S.k[p[2]] >= .95); sparks.visible = !up && !SP.every(s => S.k[ORDER[s[1]]]);
      spin.rotation.x += dt * (.5 * uF.value[ENGINE] + 2.4 * uGo.value);
      if (smoke.visible) { let i = 0; for (const [p, s, id] of PL) { const th = 1 - ease(.3, .9, S.k[id]); for (let n = 0; n < NS; n++, i++) { const k = (t * .011 + n / NS) % 1, w = n * 2.4; O.position.set(p[0] - k * k * 70 * s + sin(w + k * 6) * (1 + k * 7), p[1] + k * 135 * s, p[2] + k * 34 * s + cos(w * 1.7 + k * 4) * (1 + k * 6)); const z = (1.6 + 9.5 * Math.pow(k, .8)) * s * min(1, (1 - k) * 2.2, k * 14) * th; O.scale.set(z, z * .9, z); O.rotation.set(w, w * 2 + t * .04, 0); O.updateMatrix(); smoke.setMatrixAt(i, O.matrix); } } smoke.instanceMatrix.needsUpdate = true; }
      if (sparks.visible) { if ((nextSpark -= dt) < 0) { nextSpark = .25 + Math.random() * .9; const L = SP.filter(s => !S.k[ORDER[s[1]]] && hypot(s[0][0] - C.x, s[0][2] - C.z) < 160); if (L.length) { const p = L[floor(Math.random() * L.length)][0]; for (let i = 0; i < 16; i++) { const s = sq[si = (si + 1) % NP], a = Math.random() * 6.28, v = Math.random() * 3.4; s.p.set(...p); s.v.set(cos(a) * v, Math.random() * 3, sin(a) * v); s.l = .5 + Math.random() * .8; } } }
        sq.forEach((s, i) => { let z = 0; if (s.l > 0) { s.l -= dt; s.v.y -= 9 * dt; s.p.addScaledVector(s.v, dt); z = .045 * min(1, s.l * 4); } O.position.copy(s.p); O.rotation.set(0, 0, 0); if (z) O.lookAt(V.copy(s.p).add(s.v)); O.scale.set(z, z, z * 6); O.updateMatrix(); sparks.setMatrixAt(i, O.matrix); }); sparks.instanceMatrix.needsUpdate = true; }
      if (blow.visible) { const pw = ease(0, .08, S.up) * (1 - ease(.55, .95, S.up)); for (let i = 0; i < DN; i++) { const k = (t * .16 + fr(i * .7549)) % 1, a = i * 2.4, along = fr(i * .5698) * 330 - 215, sd = i % 2 ? 1 : -1, [x, z] = unplan(along + cos(a) * 14, sd * (8 + 34 * fr(i * .37) + k * (sd > 0 ? 80 : 34))), s = (1.6 + 6.5 * k) * (.5 + .9 * fr(i * .291)) * min(1, (1 - k) * 2.5) * pw; O.position.set(x, height(x, z) + 2 + k * 10 + s * .3, z); O.scale.set(s * 1.3, s * .8, s * 1.3); O.rotation.set(a, a * 2, 0); O.updateMatrix(); blow.setMatrixAt(i, O.matrix); } blow.instanceMatrix.needsUpdate = true; }
    },
    ground: groundAt, blocks: solidAt };
  const near3 = (x, z) => nearMain(x, z) || nearBow(x, z) || hypot(x - 20, z - 40) < 130;
  const A = new T.Matrix4(), Q = new T.Quaternion(), p0 = new T.Vector3(), q0 = new T.Quaternion(), s0 = new T.Vector3(), p1 = new T.Vector3(), q1 = new T.Quaternion();
  const roofedOld = (x, z) => !up && ((nearMain(x, z) && inPad(PADS.filter(p => !p.along), ap(INV, x, groundAt(x, z) + 1, z), 0)) || (nearBow(x, z) && inPad(BPADS.filter(p => !p.along), ap(BINV, x, (groundAt(x, z) ?? 0) + 1, z), 0))); G.shelters.push((x, z) => near3(x, z) && !!G.touch?.roof(x, z, G.me.p.y)); S.near = near3; S.solid = [main, bow, meshes.debris];
  tow.visible = false; return S;
}
