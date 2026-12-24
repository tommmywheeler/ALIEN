// Inside of the crashed ship: cabin, door, handle and the player's arm.
// ship.js calls cabin/door/grip/arm once each and moves the results; opening.js drives the finer motion through `rig`.
import { piece, flying, uScan, uScanK, SCAN } from './hull.js';
import { T, U, mat, height, rnd, K, uOpen, uAlarm, skin, Geo, mixp, plate, sandMesh, AT } from './shipkit.js';

/* ---------- surfaces of the inside ---------- */
const DOOR = 12, HOLO = 13, STEEL = 14, TANK = 15;                     // extra surface kinds on top of the shared ones
const uFlash = { value: new T.Vector4(0, 0, 0, 0) };        // spark light: world position, strength
const uNav = { value: 0 }, uLife = { value: 0 }, uLit = { value: 0 };   // repaired systems, and how lively the cabin is (0..1)
const uCalm = { value: 0 };                                 // 1 = reduced motion: nothing strobes or flickers
const uPaint = { value: null };                             // stencils and wear on the door (red = orange paint, green = dark paint, blue = scuffs)

// the door's paintwork, drawn in door metres: x -1.15..1.15, y .4..2.7
function paint() {
  const N = 1024, cv = document.createElement('canvas'), g = cv.getContext('2d'); cv.width = cv.height = N; const k = N / 2.3; g.fillStyle = '#000'; g.fillRect(0, 0, N, N); g.globalCompositeOperation = 'lighter';
  const X = x => (x + 1.15) * k, Y = y => N - (y - .4) * k, O = '#f00', D = '#0f0', S = a => `rgba(0,0,255,${a})`;
  const poly = (c, ...p) => { g.fillStyle = c; g.beginPath(); p.forEach(([x, y], i) => g[i ? 'lineTo' : 'moveTo'](X(x), Y(y))); g.fill(); };
  const text = (c, t, x, y, h, turn = 0) => { g.save(); g.translate(X(x), Y(y)); g.rotate(turn); g.fillStyle = c; g.font = `800 ${h * k}px "Arial Narrow","Liberation Sans Narrow",Arial,sans-serif`; g.scale(.86, 1); g.fillText(t, 0, 0); g.restore(); };
  // orange: one band running off the corner, hazard slashes by the leading edge
  poly(O, [-1.1, 2.12], [-1.1, 1.94], [-.50, 2.7], [-.66, 2.7]); poly(O, [-1.1, 1.88], [-1.1, 1.84], [-.42, 2.7], [-.455, 2.7]);
  for (let i = 0; i < 4; i++) { const y = 2.03 + i * .13; poly(O, [.60, y], [.92, y + .16], [.92, y + .235], [.60, y + .075]); }
  poly(O, [.34, 1.30], [.48, 1.38], [.48, 1.22]); poly(O, [.16, 1.30], [.30, 1.38], [.30, 1.22]);   // which way it slides
  text(D, '02', -.98, 1.02, .34); text(D, 'EGRESS', -.98, 1.42, .085); text(D, 'MANUAL RELEASE', .192, 1.437, .046); text(D, 'PULL HARD', .192, 1.135, .046); text(D, 'NO STEP', -.30, .60, .05); text(D, 'CHECK PRESSURE BEFORE OPENING', -.58, 2.375, .04);
  poly(D, [-.98, 1.385], [-.58, 1.385], [-.58, 1.375], [-.98, 1.375]); for (let i = 0; i < 16; i++) poly(D, [-.98 + i * .022, .95], [-.98 + i * .022 + (i * 7 % 3 + 1) * .005, .95], [-.98 + i * .022 + (i * 7 % 3 + 1) * .005, .90], [-.98 + i * .022, .90]);
  // wear with a cause: rub lines from sliding, tool marks round the handle, a long gouge from the crash
  const line = (x, y, x1, y1, w, a) => { g.strokeStyle = S(a); g.lineWidth = w * k; g.lineCap = 'round'; g.beginPath(); g.moveTo(X(x), Y(y)); g.lineTo(X(x1), Y(y1)); g.stroke(); };
  for (let i = 0; i < 26; i++) { const y = i % 2 ? rnd(2.50, 2.62) : rnd(.5, .74), x = rnd(-1, .6); line(x, y, x + rnd(.1, .7), y + rnd(-.004, .004), rnd(.002, .007), rnd(.4, 1)); }
  for (let i = 0; i < 22; i++) { const x = rnd(.55, .66), y = rnd(1.1, 2.0); line(x, y, x - rnd(.03, .16), y + rnd(-.05, .05), rnd(.002, .006), rnd(.4, 1)); }
  for (let i = 0; i < 5; i++) line(-.62 + i * .012, 1.62 - i * .02, .30 - i * .1, 1.50 - i * .016, .008 - i * .001, 1);
  const t = new T.CanvasTexture(cv); t.generateMipmaps = true; t.minFilter = T.LinearMipmapLinearFilter; t.anisotropy = 4; return t;
}

const inner = mat(/* glsl */`
uniform float uOpen, uAlarm, uCalm, uNav, uLife, uLit, uScanK; uniform vec4 uScan; uniform vec3 uAt; uniform vec4 uFlash; uniform sampler2D uPaint;
float line2(float d){ float f=fwidth(d)+1e-5; return 1.-smoothstep(f*.5*uPx,f*1.6*uPx,abs(d)); }
float tapS(vec3 w){ vec3 c=(uM0*vec4(w,1.)).xyz; return all(lessThan(abs(c-.5),vec3(.49)))?tap(uS0,c,.00012):1.; }
void main(){
  vec3 n=normalize(gl_FrontFacing?vN:-vN), r=vR; float k=floor(vP.x+.5), u=vP.y, v=vP.z, l=dot(n,uSun);
  float nz=n3(r*2.3), nf=n3(r*9.), pulse=mix(.5+.5*sin(uTime*4.2),.6,uCalm);
  vec3 INK=vec3(.075,.045,.13), gl=mix(vec3(.25,.95,.95),vec3(1.,.16,.12),uAlarm), c=vec3(.80,.77,.80); float glow=0., ink=0., spec=0., id=vId;
  if(k==0.||k==12.){                                                      // ceramic plate; bevels (u=1) are rubbed bright
    c=mix(c,vec3(.93,.90,.90),u*.8); float chip=u*smoothstep(.60,.63,n3(r*vec3(13.,13.,13.))); c=mix(c,vec3(.34,.29,.40),chip);
    if(k==12.){ vec4 p=texture(uPaint,vec2((r.x+1.15)/2.3,(r.y-.4)/2.3)); float old=smoothstep(.70,.66,n3(r*21.)*.55+n3(r*5.)*.45);
      c=mix(c,vec3(.95,.42,.17),smoothstep(.4,.6,p.r)*old); c=mix(c,vec3(.24,.19,.31),smoothstep(.4,.6,p.g)*old); c=mix(c,vec3(.40,.35,.46),p.b*.85);
      c=mix(c,vec3(.52,.42,.47),smoothstep(1.05,.45,r.y+nz*.5)*.65); c=mix(c,vec3(.33,.25,.33),smoothstep(.62,.75,n3(vec3(r.x*1.1-r.y*.7,r.y*.5,3.))+smoothstep(1.9,2.7,r.y-r.x*.35)*.22)*.6); } spec=.5; }
  else if(k==1.){ c=mix(vec3(.235,.20,.30),vec3(.31,.265,.385),step(.6,nz)*.5); c=mix(c,vec3(.52,.46,.60),u*.75); spec=.35; }
  else if(k==2.){ glow=1.; float f=mix(step(.30,n2(vec2(uTime*8.,floor(vId))))*.7+.3,1.,uCalm); if(u>3.5){ float on=u<4.5?uLife:uNav; c=mix(vec3(1.,.20,.16)*(.45+.55*pulse),vec3(.45,1.,.72),step(.5,on)); } else c=u<.5?gl*(uAlarm>.5?.40+.75*pulse:1.):u<1.5?vec3(1.,.72,.25):u<2.5?vec3(.35,1.,.98)*f:vec3(1.,.86,.62)*uOpen+gl*(1.-uOpen)*(uAlarm>.5?.35+.65*pulse:.8); c+=.12; }
  else if(k==3.){                                                         // window: scoured glass, sand banked against the outside
    glow=1.; vec2 q=r.xy; float sand=1.79+.07*sin(q.x*4.+1.)+.035*sin(q.x*11.)-.10*uOpen; c=mix(vec3(.62,.42,.72),vec3(.98,.64,.60),smoothstep(2.25,1.75,q.y)); c=mix(c,vec3(.80,.36,.44),step(q.y,sand)); c=mix(c,vec3(.42,.17,.30),step(q.y,sand-.05)); c*=.62;
    c=mix(c,c*1.35+.06,step(.62,fract((q.x+q.y*.7)*1.7))*.55); c=mix(c,vec3(.95,.72,.72)*.75,pen(q.x*.9+q.y*4.+nz,.16,16.)*.25);
    vec2 g=vec2(q.x+.30,(q.y-2.02)*1.2); float a=atan(g.y,g.x), d=length(g); float cw=abs(fract(a*1.4324+n2(vec2(d*7.,floor(a*1.4324+.5)*3.))*.32)-.5)*d*.70, cr=(1.-smoothstep(.0012,.0026+fwidth(d)*.6,cw))*step(d,.30+.16*sin(a*5.)); cr=max(cr,(1.-smoothstep(.001,.0026+fwidth(d)*.6,abs(fract(d*8.+.25*sin(a*9.))-.5)*.125))*step(d,.15)*step(.45,fract(a*1.4324*.5))); c=mix(c,vec3(.98,.90,.98),cr); }
  else if(k==4.){ c=vec3(.325,.275,.40); vec2 q=abs(n.x)>.7?r.zy:abs(n.y)>.7?r.xz:r.xy; vec2 g=q*vec2(1.05,.72)+vec2(.3,.42), i=floor(g), f=abs(fract(g)-.5); vec2 m=(.5-f)/vec2(1.05,.72); float e=min(m.x,m.y);
    c=mix(c,vec3(.40,.335,.47),step(.5,h1(i+3.))*.75); ink=max(line2(e-.012),line2(e-.030)*.45); c=mix(c,vec3(.50,.43,.58),smoothstep(.030,.026,e)*smoothstep(.012,.016,e)*.7);
    if(h1(i)>.66) ink=max(ink,ln(q.y*16.,.35)*step(.07,m.x)*step(m.y,.34)*step(.16,m.y)); if(h1(i+9.)>.6&&m.x>.06&&m.y>.10&&m.y<.12) c=vec3(.93,.42,.18); }
  else if(k==5.){ c=u<.5?vec3(.20,.17,.26):u<1.5?vec3(.80,.38,.22):vec3(.62,.56,.68); ink=ln(v*9.,.14)*.55; spec=.3; }
  else if(k==6.){ c=vec3(.40,.17,.27); c=mix(c,vec3(.52,.24,.33),step(.5,u)); ink=ln(r.y*7.5,.05)*.5; }
  else if(k==7.){ c=u<.5?vec3(.98,.70,.16):vec3(.17,.14,.22); if(u>.5) ink=ln((r.y+r.x)*26.,.3)*.7; else c=mix(c,vec3(.42,.33,.36),smoothstep(.66,.68,n3(r*24.))); spec=.4; }
  else if(k==8.){ c=u<.5?vec3(.90,.87,.88):u<1.5?vec3(.27,.235,.35):vec3(.96,.45,.16); if(u>.5&&u<1.5) ink=ln(v*4.,.10)*.5; else if(u<.5) c=mix(c,vec3(.62,.52,.58),smoothstep(.56,.72,n3(r*vec3(30.,55.,30.)))*.7); spec=u>.5&&u<1.5?.12:.5; }
  else if(k==9.){ c=mix(vec3(.94,.42,.14),vec3(.74,.27,.14),smoothstep(.50,.56,n3(r*vec3(34.,7.,7.)))*.8); ink=ln(r.x*7.,.035)*.45; }
  else if(k==10.){ glow=1.; vec2 g=vec2(u,v); float b=step(fract(g.y*7.),.5)*step(g.x,.25+.65*h1(vec2(floor(g.y*7.),floor(uTime*1.5*(1.-uCalm))))); c=mix(vec3(.07,.07,.16),gl*.9,b*step(.06,g.x)); if(uCalm<.5&&n2(vec2(uTime*9.,3.))>.72) c*=.4; }
  else if(k==13.){                                                        // hologram: only its lines are drawn, the rest is air
    glow=1.; id=-1.; float t=uTime*(1.-uCalm), bad=step(.80,n2(vec2(t*6.,1.)))*(1.-uNav); float y=vW.y*90.+t*2.; if(fract(y)>.62||(bad>.5&&h1(vec2(floor(vW.y*38.),floor(t*14.)))>.45)) discard; float a=0.;
    if(u>2.5){ a=max(ln(u*8.,.12),ln(v*6.,.12))+step(.74,n3(r*13.)); } else if(u>1.5) a=1.; else { vec2 g=vec2(u,v); a=max(step(.965,g.x)+step(g.x,.035),step(.965,g.y)+step(g.y,.035)); a=max(a,step(abs(g.y-.5-.22*sin(g.x*19.+t*3.)*sin(g.x*5.)),.022)); a=max(a,step(fract(g.y*9.),.5)*step(.72,g.x)*step(g.x,.74+.2*h1(vec2(floor(g.y*9.),2.)))*step(.08,g.y)*step(g.y,.92)); }
    if(a<.4) discard; c=mix(vec3(.30,.95,1.),vec3(1.,.36,.22),max(uAlarm,.7*(1.-uNav))*step(.55,n3(r*3.+1.)))*(.85+.3*fract(y)); }
  else if(k==15.){                                                        // life support tank: dry and scummy, or full of bubbling coolant. v runs 0..1 up it
    float lv=mix(.10,.93,uLife)+.012*sin(r.x*30.+uTime*2.); vec2 bq=vec2((r.x+r.z)*22.,v*14.-uTime*1.6); vec2 bf=fract(bq)-.5; float bub=step(length(bf),.10+.22*h1(floor(bq)))*step(.62,h1(floor(bq)+4.)); glow=step(v,lv)*step(.2,uLife);
    c=v<lv?mix(mix(vec3(.16,.22,.26),vec3(.12,.80,.84),uLife),vec3(.85,1.,1.),bub*uLife):mix(vec3(.17,.14,.24),vec3(.30,.27,.40),step(.55,nz)); if(abs(v-lv)<.012) c=vec3(.75,1.,1.)*mix(.4,1.,uLife); float cr=ln(v*2.2+n2(vec2(r.x*16.,v*5.))*1.3,.03)*(1.-uLife); c=mix(c,vec3(.85,.80,.92),cr); ink=0.; }
  else if(k==14.){ c=vec3(.62,.58,.68); c=mix(c,vec3(.86,.83,.88),step(.5,fract(r.y*1.7+r.x*2.3+nz*.4))*.5); c=mix(c,vec3(.36,.30,.40),smoothstep(.62,.66,nf)*.6); spec=1.; }

  // light inside: dim fill, a turning red beacon, then daylight thrown through the gap onto floor and walls
  vec3 q=vW-uAt; float s=tapS(vW+n*.05), jag=(nz-.5)*.22;
  vec3 b1=vec3(-1.35,2.55,-.35)-q; float bb=length(b1); float sweep=pow(.5+.5*cos(atan(q.z+.35,q.x+1.35)-uTime*3.1),5.); sweep=mix(sweep,.45,uCalm);
  float red=max(dot(n,b1/bb)*.7+.3,0.)/(1.+bb*bb*.16)*(.60+.72*sweep);
  vec3 b2=vec3(1.75,1.3,-1.1)-q; float b2l=length(b2), cy=max(dot(n,b2/b2l)*.6+.4,0.)/(1.+b2l*b2l*.9);
  vec3 d=vec3(.95-1.0*uOpen,1.35,-2.0)-q; float dd=length(d), day=uOpen*max(dot(n,d/dd)*.8+.30,0.)/(1.+dd*dd*.22)*1.5;
  vec3 L=normalize(vec3(.26,.62,-.80)); vec2 hp=q.xy+L.xy*((-1.88-q.z)/L.z); float w=1.02-2.04*uOpen, e=min(min(hp.x-w,1.0-hp.x),min(2.6-hp.y,3.36-hp.y-abs(hp.x)*1.0+.0)), beam=step(0.,e+jag*.12)*smoothstep(.04,.12,dot(n,L))*step(.01,uOpen)*step(-1.86,q.z);
  red=floor(red*5.+jag*2.5+.5)/5.; day=floor(day*5.+jag*2.5+.5)/5.; cy=floor(cy*4.+jag*2.+.5)/4.;
  vec3 a=mix(vec3(.16,.13,.27),vec3(.105,.075,.17),uAlarm)*(1.+uOpen*.5)+vec3(1.12,.70,.60)*day*1.05+mix(vec3(.16,.42,.50)*red*.62,vec3(1.10,.15,.15)*red*.92,uAlarm)+vec3(.10,.42,.46)*cy*.7*(1.-uOpen*.6);
  a+=(vec3(.045,.08,.095)+vec3(.09,.045,.0)*max(n.y,0.))*uLit; vec3 b3=vec3(.2,1.35,1.0)-q; float b3l=length(b3); a+=vec3(.08,.40,.38)*uLife*floor(max(dot(n,b3/b3l)*.6+.4,0.)/(1.+b3l*b3l*1.1)*4.+jag*2.+.5)/4.;
  vec3 f=uFlash.xyz-vW; float fl=length(f); a+=vec3(.75,.95,1.25)*uFlash.w*floor(max(dot(n,f/fl)*.7+.3,0.)/(1.+fl*fl*1.3)*4.+.6)/4.;
  vec3 o=c*a*1.55; o=mix(o,c*vec3(1.22,1.03,.88)+vec3(.12,.07,.03),beam); o=mix(o,c*vec3(1.22,1.02,.88)+vec3(.10,.055,.03),s*smoothstep(.05,.12,l)*step(.02,uOpen)*(1.-beam));
  vec3 V=normalize(cameraPosition-vW); float hi=smoothstep(.55,.62,dot(n,normalize(V+b1/bb)))*uAlarm*red; o+=spec*vec3(1.,.35,.30)*hi*.22; hi=smoothstep(.62,.68,dot(n,normalize(V+d/dd)))*uOpen; o+=spec*vec3(.95,.62,.62)*hi*.30;
  float dk=clamp(1.-dot(a,vec3(.45,.35,.2))*1.6-beam,0.,1.);
  float h=pen((r.x+r.y*1.3+r.z*.8)*3.+nz*.5,.26,7.)*smoothstep(.40,.6,n3(r*3.7+2.)); if(k!=8.&&k!=14.) o=mix(o,INK,h*dk*.55);
  o=mix(o,INK,ink*.8); if(glow>.5) o=c;
  ${SCAN}
  put(o,(viewMatrix*vec4(n,0.)).xyz*(glow>.5?.4:1.),vZ,id<0.?-1.:fract(id*.618)+.1,0.);
}`, { uOpen, uAlarm, uCalm, uNav, uLife, uLit, uScan, uScanK, uFlash, uPaint, uAt: skin.uniforms.uAt });

/* ---------- building helpers ---------- */
const wear = m => { m.material = inner; return m; }, group = (...a) => { const g = new T.Group(); g.add(...a); return g; };
const addon = f => { const G = new Geo(); f(G); const m = wear(G.mesh()); m.pieces = G.f; m.land = G.land; m.visible = false; return flying(inner, m); };
const build = f => { const G = new Geo(); f(G); return wear(G.mesh()); };
// f fills a loose piece, which is then turned and placed into G
function part(G, pos, rot, f, sc = 1) { const s = new Geo(), v = new T.Vector3(), e = new T.Euler(...rot); f(s); for (let i = 0; i < s.p.length; i += 3) { v.fromArray(s.p, i).multiplyScalar(sc).applyEuler(e); G.p.push(v.x + pos[0], v.y + pos[1], v.z + pos[2]); } for (const q of s.a) G.a.push(q); for (const q of s.i) G.i.push(q); }
// flat convex plate standing on z0 with a bevelled rim at z1; pts run anticlockwise in x,y
function slab(G, pts, z0, z1, k, o = {}) {
  const { bev = .018, w = 1, u = 0, id = rnd(0, 60), ax = 'xy' } = o, n = pts.length, at = ([x, y], z) => ax === 'xy' ? [x, y, z] : [z, x, y];
  const I = pts.map((p, i) => { const a = pts[(i + n - 1) % n], b = pts[(i + 1) % n], A = [p[0] - a[0], p[1] - a[1]], B = [b[0] - p[0], b[1] - p[1]], la = Math.hypot(...A), lb = Math.hypot(...B), N = [-A[1] / la - B[1] / lb, A[0] / la + B[0] / lb], q = 2 / Math.max(.6, N[0] * N[0] + N[1] * N[1]); return [p[0] + N[0] * q * bev, p[1] + N[1] * q * bev]; });
  const r0 = pts.map(p => at(p, z0)), r1 = pts.map(p => at(p, z1 - Math.sign(z1 - z0) * bev)), r2 = I.map(p => at(p, z1)); G.loft([r0, r1], k, { w, u, id, cap: 0 }); G.loft([r1, r2], k, { w, u: k === K.WHITE || k === DOOR || k === K.DARK ? 1 : u, id, cap: 0 }); for (let i = 1; i + 1 < n; i++) G.tri(r2[0], r2[i], r2[i + 1], k, id, u, w);
}
const rect = (x0, y0, x1, y1, c = 0) => c ? [[x0 + c, y0], [x1 - c, y0], [x1, y0 + c], [x1, y1 - c], [x1 - c, y1], [x0 + c, y1], [x0, y1 - c], [x0, y0 + c]] : [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
const disc = (x, y, r, n = 14, a0 = 0) => Array.from({ length: n }, (_, i) => [x + Math.cos(a0 + i / n * 6.2832) * r, y + Math.sin(a0 + i / n * 6.2832) * r]);

/* ---------- cabin ---------- */
const FL = .42, DW = 1.02, DB = .46, DT = 2.62;             // floor height, half door width, door bottom and top
const oct = (g, z) => [[-DW - g + .26, DB - g], [DW + g - .26, DB - g], [DW + g, DB - g + .26], [DW + g, DT + g - .30], [DW + g - .30, DT + g], [-DW - g + .30, DT + g], [-DW - g, DT + g - .30], [-DW - g, DB - g + .26]].map(([x, y]) => [x, y, z]);
const live = [];                                            // things that move on their own: f(time)

// the ship's rifle, muzzle up, side on. Origin at the middle; about a metre long.
export function rifle(G) {
  const w = 1, S = (p, z, k, o) => { slab(G, p, 0, z, k, { bev: .008, ...o }); slab(G, p.map(([x, y]) => [x, y]).reverse(), 0, -z, k, { bev: .008, ...o }); };
  S([[-.050, -.14], [.045, -.14], [.055, .10], [.030, .20], [-.050, .20], [-.066, .08], [-.066, -.06]], .034, K.WHITE); S([[-.030, .20], [.026, .20], [.018, .40], [-.024, .40]], .026, K.DARK); S([[-.052, .20], [-.034, .20], [-.030, .44], [-.044, .46]], .018, K.WHITE);
  S([[-.044, -.30], [.010, -.27], [.036, -.14], [-.044, -.14]], .024, K.DARK); S([[-.054, -.47], [.076, -.50], [.080, -.40], [.018, -.27], [-.054, -.29]], .030, K.WHITE); S([[-.058, -.485], [.082, -.515], [.078, -.49], [-.056, -.462]], .032, K.DARK);
  S([[.045, -.10], [.150, -.17], [.158, -.125], [.052, -.045]], .020, K.GRIP, { u: 1 }); S([[.050, .02], [.135, .0], [.142, .065], [.054, .095]], .023, K.DARK);             // hand grip, power cell
  G.tube([[-.004, .38, 0], [-.004, .52, 0]], .015, STEEL, { w, seg: 8, n: 2 }); G.tube([[-.004, .47, 0], [-.004, .515, 0]], .024, K.DARK, { w, seg: 8, n: 1 });
  for (const z of [-1, 1]) { for (let i = 0; i < 5; i++) G.box([-.004, .225 + i * .034, z * .026], [.015, .010, .004], K.GLOW, { u: 2, w }); G.box([-.028, .02, z * .035], [.007, .085, .003], K.GLOW, { u: 2, w }); G.box([.022, .06, z * .035], [.010, .05, .003], K.SUIT, { w }); }
  S([[-.088, -.03], [-.070, -.03], [-.070, .10], [-.088, .10]], .016, K.DARK); G.tube([[-.108, -.06, 0], [-.108, .13, 0]], t => .019 + .004 * Math.cos(t * 6.28), K.DARK, { w, seg: 9, n: 4 });
}

function cabin(G) {
  const w = 1, W = (c, s, o = {}) => G.box(c, s, K.WALL, { w, ch: .05, ...o }), D = (c, s, o = {}) => G.box(c, s, K.DARK, { w, ...o }), lamp = (c, s, u = 0, rot) => G.box(c, s, K.GLOW, { u, w, ...(rot ? { rot } : {}) });
  W([-.2, FL - .06, 0], [3.4, .06, 1.85]); W([-.2, 2.82, 0], [3.4, .08, 1.85]); W([-.2, 1.6, 1.62], [3.4, 1.35, .08]); W([-3.45, 1.6, 0], [.08, 1.35, 1.85]); W([-2.25, 1.6, -1.90], [1.22, 1.35, .05]); W([2.35, 1.6, -1.72], [1.10, 1.35, .10]);
  W([2.95, 1.6, 1.15], [.1, 1.35, .6]); W([2.93, 2.5, 0], [.1, .35, 1.8]);
  // walls lean into the ceiling: long bevelled coves with a light line under each
  for (const [z, s] of [[1.54, -1]]) { G.quad([-3.4, 2.30, z], [2.9, 2.30, z], [2.9, 2.75, z + s * .42], [-3.4, 2.75, z + s * .42], K.WHITE, 8, 0, w); lamp([-.4, 2.28, z - .02], [2.4, .014, .02], 0); }
  // floor: raised tread tiles, one torn up
  for (let i = 0; i < 6; i++) for (let j = 0; j < 3; j++) { const x = -2.7 + i * .98, z = -1.12 + j * .92, off = i === 3 && j === 1; slabFloor(G, x, z, off); }
  // cockpit beyond the bulkhead
  D([3.7, 1.05, .1], [.3, .5, 1.1], { rot: [0, 0, .3] }); for (let i = 0; i < 3; i++) { const z = -.75 + i * .75; G.quad([3.42, 1.35, z - .32], [3.42, 1.35, z + .32], [3.62, 1.9, z + .32], [3.62, 1.9, z - .32], K.SCREEN, 40 + i, 0, w, [[0, 0], [1, 0], [1, 1], [0, 1]]); }
  // door frame. The left jamb lies flat to the wall so the door can slide across in front of it.
  const flat = q => q.map(([x, y, z]) => [x, y, x < 0 ? Math.min(z, -1.885) : z]), S = [[.02, -2.12], [.02, -1.76], [.07, -1.69], [.12, -1.69], [.14, -1.64], [.24, -1.64], [.27, -1.70], [.27, -2.12]].map(([g, z]) => flat(oct(g, z)));
  for (let j = 0; j + 1 < S.length; j++) for (let i = 0; i < 8; i++) { const a = (i + 1) % 8; G.quad(S[j][i], S[j][a], S[j + 1][a], S[j + 1][i], j === 4 ? K.WHITE : K.DARK, 21 + j * .4, j === 1 || j === 3 ? 1 : 0, j < 5 ? 1 : 0); }
  { const L0 = oct(.078, -1.684), L1 = oct(.108, -1.684); for (const i of [2, 3]) { const a = i + 1; G.quad(L0[i], L0[a], L1[a], L1[i], K.GLOW, 25, 3, w); } }
  { const A = oct(.24, -2.16), B = oct(.42, -2.10), C = oct(.02, -2.16); for (let i = 0; i < 8; i++) { const a = (i + 1) % 8; G.quad(A[i], A[a], B[a], B[i], K.WHITE, 27 + i * .21); G.quad(C[i], C[a], A[a], A[i], K.DARK, 29); } }
  // rails the door hangs from, with the rack its motor should have driven
  D([-1.0, 2.715, -1.66], [2.35, .045, .12], { ch: .3 }); G.box([-1.0, 2.672, -1.60], [2.3, .012, .03], STEEL, { w }); for (let i = 0; i < 44; i++) G.box([-3.2 + i * .1, 2.655, -1.565], [.026, .018, .022], STEEL, { w }); D([-1.0, .435, -1.60], [2.3, .02, .03]);
  for (let i = 0; i < 9; i++) G.box([-.80 + i * .20, DB - .015, -1.93], [.075, .03, .15], i % 4 === 1 ? K.WHITE : K.DARK, { w });
  for (const y of [2.06, 1.12]) { D([1.215, y, -1.60], [.065, .115, .07], { ch: .3 }); G.box([1.146, y, -1.60], [.012, .065, .055], STEEL, { w }); lamp([1.23, y + .15, -1.625], [.035, .014, .012]); }   // sockets the bolts drive into
  // ribs
  for (const x of [-2.9, -1.55, 1.42, 2.6]) { G.box([x, 1.45, 1.44], [.10, 1.02, .12], K.WHITE, { w, ch: .4 }); D([x, 1.45, 1.40], [.045, .9, .12]); D([x, 2.68, 0], [.10, .07, 1.5], { ch: .4 }); lamp([x, 2.605, .2], [.02, .008, .9]); }
  // pipes beside the door, through a junction box, as in the picture
  for (let i = 0; i < 4; i++) { const x = 1.345 + i * .052, z = -1.55 + (i % 2) * .035; G.tube([[x + .10, 2.75, z], [x + .02, 2.35, z], [x + rnd(-.02, .02), 2.0, z + .01], [x, 1.62, z]], .021 + (i % 2) * .007, K.CABLE, { u: [1, 0, 2, 0][i], w, seg: 7, n: 16 }); G.tube([[x, 1.32, z], [x + .01, 1.0, z + .02], [x + .05 + i * .03, .7, z], [x + .16 + i * .05, FL, z + .05]], .021 + (i % 2) * .007, K.CABLE, { u: [1, 0, 2, 0][i], w, seg: 7, n: 16 }); }
  slab(G, rect(1.29, 1.31, 1.56, 1.64, .04), -1.62, -1.475, K.DARK, { bev: .02 }); lamp([1.42, 1.56, -1.472], [.07, .014, .006]); G.quad([1.34, 1.36, -1.473], [1.50, 1.36, -1.473], [1.50, 1.50, -1.473], [1.34, 1.50, -1.473], K.SCREEN, 45, 0, w, [[0, 0], [1, 0], [1, 1], [0, 1]]);
  // weapon rack: rifle in the left cradle, the right one empty and still charging
  { const cx = [1.80, 2.14], y = 1.58; slab(G, rect(1.62, .86, 2.32, 2.28, .10), -1.62, -1.58, K.WHITE); slab(G, rect(1.655, .92, 1.955, 2.22, .07), -1.58, -1.565, K.DARK, { bev: .008 }); slab(G, rect(1.985, .92, 2.285, 2.22, .07), -1.58, -1.565, K.DARK, { bev: .008 });
    for (const x of cx) for (const s of [-1, 1]) lamp([x + s * .125, y, -1.560], [.007, .52, .006], x < 2 ? 2 : 0); for (let i = 0; i < 6; i++) lamp([cx[1], 1.24 + i * .115, -1.560], [.05 - i * .003, .008, .006], i < 4 ? 1 : 0);
    for (const x of cx) for (const [dy, s] of [[-.50, .10], [.24, .055]]) { D([x, y + dy, -1.53], [s, .032, .05], { ch: .3 }); for (const e of [-1, 1]) G.box([x + e * s, y + dy + .012, -1.475], [.016, .040, .042], K.GRIP, { w, ch: .3, u: 0 }); }
    part(G, [cx[0] - .01, y + .04, -1.475], [0, 0, .015], rifle); lamp([1.97, 2.32, -1.60], [.20, .012, .012]); }
  // lamps left of the door, on a drop arm clear of its path, and a dead vent
  slab(G, rect(-1.99, 2.06, -1.71, 2.54, .05), -1.38, -1.32, K.DARK); D([-1.85, 2.64, -1.38], [.04, .12, .04]); for (let i = 0; i < 3; i++) lamp([-1.85, 2.41 - i * .11, -1.312], [.085, .036, .014]);
  // crash seat: a floating shell on one arm, knocked off square
  part(G, [1.78, FL, -.52], [.06, .62, -.10], g => { const b = (p, s, k, rx = 0, u = 0) => g.box([p[0], p[1] - .42, p[2]], s, k, { w, ch: .5, rot: [0, 0, rx], u });
    b([0, .92, 0], [.30, .08, .27], K.CLOTH, .08); b([.02, .97, .22], [.27, .07, .06], K.CLOTH, .08, 1); b([.02, .97, -.22], [.27, .07, .06], K.CLOTH, .08, 1); b([-.34, 1.12, 0], [.08, .17, .25], K.CLOTH, .22); b([-.41, 1.47, 0], [.08, .16, .25], K.CLOTH, .22); b([-.36, 1.32, .25], [.09, .36, .05], K.CLOTH, .22, 1); b([-.36, 1.32, -.25], [.09, .36, .05], K.CLOTH, .22, 1); b([-.49, 1.84, 0], [.08, .14, .17], K.CLOTH, .2, 1); b([-.46, 1.34, 0], [.055, .50, .33], K.WHITE, .22); b([-.57, 1.86, 0], [.05, .17, .21], K.WHITE, .2); b([-.515, 1.34, 0], [.03, .40, .07], K.DARK, .22); for (const z of [-.2, .2]) { b([-.515, 1.50, z], [.012, .16, .045], K.DARK, .22); b([-.512, 1.12, z], [.008, .012, .07], K.GLOW, .22, 0); } b([-.62, 1.87, 0], [.012, .05, .10], K.SUIT, .2); b([-.05, .81, 0], [.38, .055, .33], K.WHITE, .08); b([-.02, .60, 0], [.09, .18, .10], K.DARK);
    for (const z of [-.12, .12]) { b([-.255, 1.33, z], [.018, .38, .034], K.DARK, .22); b([-.235, 1.25, z], [.02, .05, .052], K.GRIP, .22); } for (const z of [-.37, .37]) { b([-.02, 1.12, z], [.27, .03, .05], K.WHITE); b([.14, 1.155, z], [.08, .012, .03], K.GLOW, 0, 2); }
    for (const z of [-.12, .12]) g.tube([[.16, .57, z], [.28, .55, z * 1.6], [.36, .34, z * 2.1], [.37, .16, z * 2.3]], .020, K.CABLE, { w, u: 0, seg: 4, n: 10 }); });
  // supply crates at the back, one burst open
  G.box([-2.3, FL + .28, 1.05], [.45, .28, .32], K.WHITE, { w, rot: [0, .15, 0] }); D([-2.2, FL + .70, 1.1], [.32, .17, .26], { rot: [.1, -.35, .12] }); lamp([-2.25, FL + .30, .715], [.10, .03, .02]);
  // hologram table
  part(G, [2.42, FL, .42], [0, 0, 0], g => { g.loft([.30, .24, .13, .13, .28, .34].map((r, i) => disc(0, 0, r, 10).map(([x, z]) => [x, [0, .05, .16, .62, .74, .80][i], z])), K.DARK, { w }); g.loft([.335, .27].map((r, i) => disc(0, 0, r, 10).map(([x, z]) => [x, .80 + i * .025, z])), K.WHITE, { w, u: 1 }); g.loft([.20, .17].map((r, i) => disc(0, 0, r, 10).map(([x, z]) => [x, .83 + i * .008, z])), K.GLOW, { w, u: 2 }); });
  // debris: a ceiling panel hanging by one corner, a strut across the cabin, plates on the floor
  part(G, [-1.0, 2.46, 1.12], [-.75, .2, .30], g => { slab(g, rect(-.55, -.34, .55, .34, .08), -.02, .02, K.WHITE); g.box([0, 0, -.05], [.45, .05, .03], K.DARK, { w }); g.box([0, 0, -.05], [.05, .28, .03], K.DARK, { w }); });
  part(G, [-2.45, 1.45, -.35], [.3, .2, .62], g => { g.box([0, 0, 0], [.06, 1.15, .06], K.DARK, { w, ch: .3 }); g.box([.0, .3, .065], [.03, .5, .01], K.SUIT, { w }); });
  for (let i = 0; i < 9; i++) { const s = rnd(.06, .17); G.box([rnd(-2.0, .9), FL + .03, rnd(-1.2, .9)], [s, .012, s * rnd(.5, .9)], i % 3 ? K.WHITE : K.DARK, { w, ch: .5, rot: [rnd(-.16, .16), rnd(0, 3), rnd(-.16, .16)] }); }
  for (let i = 0; i < 4; i++) G.tube([[-3.3, 2.2 - i * .09, 1.40], [-1, 2.2 - i * .09, 1.40], [2.8, 2.15 - i * .09, 1.40]], .03, K.CABLE, { u: i % 3, w, seg: 6 });

  // life support: a cabinet with two tanks and a planter. The tanks fill when it is repaired
  { const x = .22, z = 1.44; G.box([x, 1.18, z + .06], [.66, .76, .10], K.WHITE, { w, ch: .5 }); D([x, 1.24, z - .035], [.58, .58, .02]); D([x, .60, z - .09], [.62, .17, .14], { ch: .3 }); D([x, 1.80, z - .08], [.62, .07, .12], { ch: .4 });
    for (const t of [-.36, .02]) { const X = x + t, N = 12; for (let i = 0; i < N; i++) { const a = i / N * 6.2832, b = (i + 1) / N * 6.2832, p = (g, y) => [X + Math.cos(g) * .145, y, z - .13 + Math.sin(g) * .115]; G.quad(p(a, .80), p(b, .80), p(b, 1.70), p(a, 1.70), TANK, 60 + t, 0, w, [[0, 0], [0, 0], [0, 1], [0, 1]]); } for (const y of [.80, 1.25, 1.70]) G.box([X, y, z - .13], [.165, y === 1.25 ? .012 : .035, .135], y === 1.25 ? STEEL : K.WHITE, { w, ch: .5 }); }
    G.box([x + .42, .92, z - .11], [.15, .12, .11], K.WHITE, { w, ch: .4 }); D([x + .42, 1.035, z - .11], [.12, .012, .085]); lamp([x + .42, .92, z - .225], [.07, .03, .008], 4); for (let i = 0; i < 5; i++) lamp([x - .44 + i * .09, .62, z - .235], [.028, .028, .006], 4); G.box([x + .30, .55, z - .235], [.16, .05, .006], K.SUIT, { w }); }
  // navigation rack: a cabinet of circuit boards, burnt out
  { const x = 2.02, z = 1.42; G.box([x, 1.0, z + .06], [.46, .58, .12], K.WHITE, { w, ch: .4 }); D([x, 1.08, z - .07], [.38, .42, .015]); for (let i = 0; i < 6; i++) G.box([x, .74 + i * .135, z - .09], [.37, .012, .03], STEEL, { w }); lamp([x - .30, 1.53, z - .075], [.06, .018, .01], 5); lamp([x + .30, 1.53, z - .075], [.06, .018, .01], 5); G.box([x, .50, z - .075], [.30, .04, .01], K.SUIT, { w }); }

  // --- moving things, each its own mesh ---
  const drip = (x, z, L, bend, k, f) => { const m = build(g => { const P = [[0, .02, 0], [bend * .3, -L * .35, .02], [bend, -L * .75, -.02], [bend * .7, -L, .02]]; g.tube(P, .017, K.CABLE, { u: k, w, seg: 6, n: 16 }); for (let i = 0; i < 3; i++) g.tube([P[3], [P[3][0] + (i - 1) * .03, -L - .05, .02 + (i % 2) * .02]], .004, STEEL, { w, seg: 4, n: 2 }); }); m.position.set(x, 2.74, z); live.push(t => { const a = uCalm.value ? 0 : rig.kick * Math.exp(-(t - rig.kickT) * .8); m.rotation.set(Math.sin(t * f + x) * (.05 + a * .5), 0, Math.sin(t * f * .83 + z * 3) * (.07 + a)); }); return m; };
  const spark = drip(-.92, -.95, .62, -.12, 1, 1.9), cables = [spark, drip(1.10, -1.22, .46, .10, 0, 2.2), drip(1.02, -1.10, .30, -.06, 2, 2.6), drip(-1.30, -.60, .75, .16, 0, 1.6), drip(2.05, -.9, .5, .14, 1, 2.0), drip(-2.1, .1, .9, .2, 2, 1.5)];
  // a loop still fixed at both ends, slack across the cockpit side
  cables.push(build(g => g.tube([[1.30, 2.76, -.55], [1.75, 2.18, -.35], [2.3, 2.12, -.1], [2.75, 2.75, .1]], .022, K.CABLE, { u: 0, w, seg: 6, n: 24 })));
  const holo = build(g => { const R = .23, N = 18, M = 10, P = (i, j) => { const a = i / N * 6.2832, b = j / M * 3.1416; return [Math.cos(a) * Math.sin(b) * R, Math.cos(b) * R, Math.sin(a) * Math.sin(b) * R]; }; for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) { const u = q => 3 + q / 2, v = q => q / 2; g.quad(P(i, j), P(i + 1, j), P(i + 1, j + 1), P(i, j + 1), HOLO, 50, 0, w, [[u(i), v(j)], [u(i + 1), v(j)], [u(i + 1), v(j + 1)], [u(i), v(j + 1)]]); }
    for (let i = 0; i < 32; i++) { const a = i / 32 * 6.2832, b = (i + 1) / 32 * 6.2832, q = (t, r) => [Math.cos(t) * r, Math.sin(t) * r * .28, Math.sin(t) * r]; g.quad(q(a, .33), q(b, .33), q(b, .36), q(a, .36), HOLO, 51, 2, w); g.quad(q(a, .39), q(b, .39), q(b, .40), q(a, .40), HOLO, 51, 2, w); } });
  holo.position.set(2.42, FL + 1.18, .42); live.push(t => holo.rotation.y = t * .5);
  const panel = build(g => { const Q = (x, y, z, a, s, h) => { const c = Math.cos(a) * s, d = Math.sin(a) * s; g.quad([x - c, y - h, z - d], [x + c, y - h, z + d], [x + c, y + h, z + d], [x - c, y + h, z - d], HOLO, 52, 0, w, [[0, 0], [1, 0], [1, 1], [0, 1]]); }; Q(2.36, 1.62, -.18, 1.35, .24, .16); Q(2.26, 2.0, .16, 1.75, .17, .10); });
  // --- broken bits that go, and new parts that arrive ---
  const tornNav = build(g => { part(g, [1.62, .92, 1.28], [.1, -1.0, .32], q => { slab(q, rect(-.02, -.42, .62, .42, .06), -.015, .015, K.WHITE); q.box([.3, 0, -.02], [.2, .28, .012], K.DARK, { w }); }); for (let i = 0; i < 6; i++) g.tube([[1.8 + i * .09, 1.35 - i * .05, 1.34], [1.78 + i * .10, 1.0, 1.20 - (i % 2) * .06], [1.76 + i * .11, .72 + (i % 3) * .08, 1.22], [1.74 + i * .12, .56 + (i % 3) * .10, 1.14]], .014, K.CABLE, { u: i % 3, w, seg: 5, n: 12 }); g.box([2.2, .88, 1.33], [.16, .018, .05], K.DARK, { w, rot: [.2, .1, .35] }); });
  const tornLife = build(g => { for (let i = 0; i < 3; i++) g.tube([[-.42 + i * .1, 1.80, 1.30], [-.40 + i * .13, 1.60, 1.14], [-.34 + i * .16, 1.25 - i * .1, 1.12], [-.42 + i * .18, 1.02 - i * .1, 1.13]], .022, K.CABLE, { u: [2, 0, 1][i], w, seg: 6, n: 14 }); part(g, [.70, 1.32, 1.18], [.3, .1, -.5], q => q.box([0, 0, 0], [.14, .22, .015], K.WHITE, { w })); });
  const fixNav = addon(g => { const x = 2.02, z = 1.42; for (let i = 0; i < 6; i++) piece(g, .3 + i * .3, () => { const y = .80 + i * .135; g.box([x, y, z - .10], [.35, .046, .035], i % 3 === 1 ? K.SUIT : i % 3 ? K.WHITE : K.DARK, { w }); for (let k = 0; k < 5; k++) g.box([x - .26 + k * .12, y, z - .138], [k % 3 ? .018 : .04, .014, .004], K.GLOW, { w, u: k === (i + 2) % 5 ? 1 : 2 }); });
    piece(g, 2.2, () => { for (let i = 0; i < 4; i++) g.tube([[x - .30 + i * .04, .70, z - .13], [x - .42 - i * .015, .95, z - .18], [x - .40 - i * .015, 1.35, z - .16], [x - .28 + i * .05, 1.54, z - .09]], .016, K.CABLE, { u: 1 + i % 2, w, seg: 6, n: 14 }); }); piece(g, 2.6, () => { slab(g, rect(1.70, 1.60, 2.34, 1.96, .05).map(([a, b]) => [a, b]).reverse(), 1.36, 1.32, K.DARK, { bev: .01 }); g.quad([2.31, 1.63, 1.312], [1.73, 1.63, 1.312], [1.73, 1.93, 1.312], [2.31, 1.93, 1.312], K.SCREEN, 61, 0, w, [[0, 0], [1, 0], [1, 1], [0, 1]]); }); });
  const fixLife = addon(g => { piece(g, .4, () => { for (let i = 0; i < 2; i++) g.tube([[-.14 + i * .38, 1.76, 1.30], [-.06 + i * .38, 1.92, 1.20], [.10 + i * .30, 1.93, 1.20], [.24 + i * .24, 1.76, 1.30]], .030, K.CABLE, { u: 1 + i, w, seg: 7, n: 14 }); }); piece(g, .9, () => { g.tube([[.55, .72, 1.20], [.40, .66, 1.12], [.05, .66, 1.12], [-.14, .76, 1.20]], .028, K.CABLE, { u: 2, w, seg: 7, n: 14 }); });
    for (let i = 0; i < 5; i++) piece(g, 1.4 + i * .28, () => { const a = i * 2.5, r = .03 + i * .012, h = .20 + (i * 7 % 4) * .06, X = .64 + Math.cos(a) * r, Z = 1.33 + Math.sin(a) * r, ex = X + Math.cos(a) * .10, ez = Z + Math.sin(a) * .06; g.tube([[X, 1.03, Z], [X, 1.03 + h * .6, Z], [ex, 1.05 + h, ez]], .012, K.CABLE, { u: 0, w, seg: 5, n: 8 }); g.box([ex, 1.07 + h, ez], [.036, .042, .036], K.GLOW, { w, u: 1, ch: 1 }); for (const s of [-1, 1]) { const y = 1.03 + h * .55; g.quad([X, y, Z], [X + s * .07, y + .05, Z - .03], [X + s * .15, y + .02, Z - .02], [X + s * .07, y - .02, Z + .02], K.GLOW, 62, 4, w); } }); });
  // the way home: an orbit, a course and a star on the hologram
  const course = build(g => { const q = (t, r, k) => [Math.cos(t) * r, Math.sin(t) * r * k, Math.sin(t) * r], arc = (a0, a1, n, r, k, d) => { for (let i = 0; i < n; i++) { if (d && i % 2) continue; const a = a0 + (a1 - a0) * i / n, b = a0 + (a1 - a0) * (i + 1) / n; g.quad(q(a, r(i / n), k), q(b, r((i + 1) / n), k), q(b, r((i + 1) / n) + .012, k), q(a, r(i / n) + .012, k), HOLO, 53, 2, w); } }; arc(0, 6.2832, 40, () => .30, -.5); arc(0, 4.4, 34, t => .30 + .26 * t, .35, 1); const e = q(4.4, .57, .35); for (let i = 0; i < 4; i++) g.box(e, [.05, .010, .010], K.GLOW, { w, u: 1, rot: [i * .8, i * .8, i * .8] }); g.box(q(1.6, .36, .35), [.03, .012, .018], K.GLOW, { w, u: 1 }); }); course.visible = false; holo.add(course);
  rig.torn = { nav: tornNav, life: tornLife }; rig.fix = { nav: fixNav, life: fixLife }; rig.course = course; rig.holo = holo;
  G.mesh = () => { const m = wear(Geo.prototype.mesh.call(G)); m.add(...cables, holo, panel, bits.mesh, tornNav, tornLife, fixNav, fixLife); course.layers.disable(1); for (const o of [holo, panel, bits.mesh]) o.layers.disable(1);
    m.onBeforeRender = () => { const t = U.uTime.value; if (t === rig.time) return; const dt = Math.min(.1, Math.abs(t - rig.time)); rig.time = t; for (const f of live) f(t); sparks(spark, t, dt); bits.step(dt); }; return m; };
}
function slabFloor(G, x, z, off) { const p = rect(-.46, -.43, .46, .43, .05), y = FL + (off ? .10 : 0); part(G, [x, y, z], [-Math.PI / 2 + (off ? .22 : 0), 0, off ? .12 : 0], g => { slab(g, p, -.02, .018, off ? K.WHITE : K.DARK, { bev: .010, id: 3 + (x * 7 + z * 3) % 5 }); for (let i = -1; i < 2; i++) g.box([i * .26, 0, .019], [.05, .30, .006], K.DARK, { w: 1, u: 1 }); }); }

/* ---------- loose bits: dust off the door, sparks off the cable, motes in the light ---------- */
const bits = (() => {
  const N = 260, MOTE = 60, m = new T.InstancedMesh(new T.TetrahedronGeometry(1), mat(`uniform float uOpen; uniform vec3 uAt; void main(){ vec3 n=normalize(vN); vec3 c=vec3(.55,.33,.42)*(.55+uOpen*1.1)*(.8+.4*n.y); if(aK>1.5) c=mix(vec3(1.,.75,.35),vec3(.85,.97,1.),step(.5,fract(vId*3.3))); else if(aK>.5) c=mix(c,vec3(1.,.82,.66),uOpen); put(c,vec3(0.,0.,.3),vZ,-1.,0.); }`.replace('void main', 'in float aK_; \n#define aK aK_\nvoid main'), { uOpen, uAt: skin.uniforms.uAt }), N);
  m.material.vertexShader = m.material.vertexShader.replace('void main(){', 'attribute float aKind; varying float aK_;\nvoid main(){ aK_=aKind;');
  const kind = new T.InstancedBufferAttribute(new Float32Array(N), 1); m.geometry.setAttribute('aKind', kind); const nv = m.geometry.attributes.position.count; m.geometry.setAttribute('aP', new T.Float32BufferAttribute(new Float32Array(nv * 4), 4)); m.geometry.setAttribute('aId', new T.Float32BufferAttribute(new Float32Array(nv), 1)); m.frustumCulled = false;
  const L = Array.from({ length: N }, (_, i) => ({ p: new T.Vector3(rnd(-1.4, 1.2), rnd(.6, 2.6), rnd(-1.6, .4)), v: new T.Vector3(), s: rnd(.002, .0055), l: 0, k: 0, r: rnd(0, 6) })), O = new T.Object3D(), X = new T.Vector3(1, 0, 0), D = new T.Vector3(); let at = MOTE; for (let i = 0; i < MOTE; i++) kind.array[i] = 1;
  const add = (x, y, z, vx, vy, vz, s, l, k) => { const b = L[at]; kind.array[at] = k; kind.needsUpdate = true; at = at + 1 < N ? at + 1 : MOTE; b.p.set(x, y, z); b.v.set(vx, vy, vz); b.s = s; b.l = b.l0 = l; b.k = k; };
  const step = dt => { for (let i = 0; i < N; i++) { const b = L[i]; O.quaternion.identity(); if (i < MOTE) { const t = rig.time; O.position.set(b.p.x + Math.sin(t * .23 + b.r) * .22, .6 + (b.p.y + t * .025) % 2, b.p.z + Math.cos(t * .19 + b.r * 2) * .2); O.scale.setScalar(b.s); }
      else { if (b.l > 0) { b.l -= dt; b.v.y -= (b.k > 1 ? 7 : 3.2) * dt; if (b.k < 1) b.v.multiplyScalar(1 - dt * 1.1); b.p.addScaledVector(b.v, dt); if (b.p.y < FL + .03) { b.p.y = FL + .03; b.v.y *= -.3; b.v.x *= .5; b.v.z *= .5; } } O.position.copy(b.p); const s = b.l > 0 ? b.s * Math.min(1, b.l * 4) : 0; if (b.k > 1) { O.quaternion.setFromUnitVectors(X, D.copy(b.v).normalize()); O.scale.set(s * 5, s, s); } else { O.rotation.set(b.r + b.l * 4, b.l * 3, i); O.scale.setScalar(s); } } O.updateMatrix(); m.setMatrixAt(i, O.matrix); } m.instanceMatrix.needsUpdate = true; };
  return { mesh: m, add, step };
})();
const tip = new T.Vector3(); let nextSpark = 1.2, flash = 0;
function sparks(cable, t, dt) {
  tip.set(-.084, -.68, .02).applyEuler(cable.rotation).add(cable.position); nextSpark -= dt; flash *= Math.exp(-dt * 14);
  if (nextSpark < 0) { nextSpark = Math.random() < .55 ? .09 : 1 + Math.random() * 2.2; if (uNav.value > .5) { nextSpark = 9; return; } if (!uCalm.value) { flash = .5 + Math.random() * .6; rig.onSpark?.(flash); } for (let i = 0; i < (uCalm.value ? 3 : 12); i++) { const a = Math.random() * 6.28, q = Math.random() * 1.3; bits.add(tip.x, tip.y, tip.z, Math.cos(a) * q, .6 - Math.random() * 1.6, Math.sin(a) * q, .003 + Math.random() * .003, .35 + Math.random() * .5, 2); } }
  uFlash.value.set(tip.x, tip.y, tip.z, flash); uFlash.value.x += skin.uniforms.uAt.value.x; uFlash.value.y += skin.uniforms.uAt.value.y; uFlash.value.z += skin.uniforms.uAt.value.z;
}

/* ---------- door ---------- */
const HX = .80, HY = 1.56, HZ = -1.46;                       // where the handle sits on the closed door
const CAM = [-.36, 1.30];                                    // hub that draws the bolts in
function door(G) {
  const w = 1, D = (c, s, o = {}) => G.box(c, s, K.DARK, { w, ch: .3, ...o }), P = (p, z0, z1, k = DOOR, o) => slab(G, p, z0, z1, k, o);
  G.loft([oct(.05, -1.86), oct(.05, -1.765), oct(.02, -1.745)], K.DARK, { w, id: 12 });                                     // pressure slab
  for (const g of [.028]) { const A = oct(g, -1.752), B = oct(g - .03, -1.742); for (let i = 0; i < 8; i++) { const a = (i + 1) % 8; G.quad(A[i], A[a], B[a], B[i], K.GRIP, 13, 1, w); } }     // seal
  // three armour plates with deep gaps between them
  P([[-.985, 1.62], [.54, 1.62], [.54, 2.585], [-.70, 2.585], [-.985, 2.30]], -1.75, -1.675); P([[-.985, .73], [-.75, .50], [.54, .50], [.54, 1.02], [.12, 1.46], [.12, 1.585], [-.985, 1.585]], -1.75, -1.69); P([[.155, 1.475], [.54, 1.07], [.54, 1.585], [.155, 1.585]], -1.75, -1.70);
  P([[.575, .50], [.76, .50], [.985, .74], [.985, 2.30], [.70, 2.585], [.575, 2.585]], -1.75, -1.665);
  for (const [x, y] of [[-.90, 1.70], [.47, 1.70], [.47, 2.50], [-.66, 2.50], [-.90, .80], [.47, .58], [-.90, 1.52], [.64, .58], [.64, 2.50]]) { P(disc(x, y, .024, 6), -1.70, y > 1.6 && x < .5 ? -1.664 : -1.652, STEEL, { bev: .006 }); }
  // window: deep armoured surround, steps down to cracked glass
  { const Rr = (g, z) => [[-.62 + g, 1.78 + g * .6], [-.52 + g, 1.70 + g], [.22 - g, 1.70 + g], [.36 - g, 1.80 + g * .6], [.36 - g, 2.20 - g * .6], [.24 - g, 2.30 - g], [-.50 + g, 2.30 - g], [-.62 + g, 2.20 - g * .6]].map(([x, y]) => [x, y, z]), R = [Rr(-.02, -1.68), Rr(0, -1.60), Rr(.03, -1.585), Rr(.065, -1.59), Rr(.085, -1.64)]; for (let j = 0; j + 1 < R.length; j++) G.loft([R[j], R[j + 1]], K.DARK, { w, cap: 0, id: 15 + (j > 1 ? 1 : 0), u: j === 1 ? 1 : 0 }); const g = Rr(.085, -1.642); for (let i = 1; i < 7; i++) G.tri(g[0], g[i], g[i + 1], K.GLASS, 17, 0, w);
    for (const [x, y] of [[-.56, 2.0], [.30, 2.0], [-.13, 1.735], [-.13, 2.265]]) P(disc(x, y, .017, 6), -1.60, -1.575, STEEL, { bev: .004 }); for (const y of [1.88, 2.12]) { D([-.66, y, -1.64], [.035, .05, .035]); D([.40, y, -1.64], [.035, .05, .035]); } }
  // bolt drive: recessed well, hub, rods out to the bolts, a dead motor and its hoses
  P(disc(...CAM, .235, 16), -1.70, -1.672, K.DARK, { bev: .012 }); P(disc(...CAM, .205, 16), -1.672, -1.668, K.GRIP, { u: 1, bev: .004 });
  P(rect(-.08, 1.10, .06, 1.27, .025), -1.70, -1.60, K.DARK); for (let i = 0; i < 4; i++) D([-.01, 1.13 + i * .036, -1.598], [.052, .009, .012], { u: 1 }); for (let i = 0; i < 3; i++) G.tube([[-.05 + i * .03, 1.10, -1.64], [-.05 + i * .04, .95, -1.60], [-.18 + i * .05, .80, -1.62], [-.25 + i * .06, .52, -1.68]], .014, K.CABLE, { u: [1, 0, 2][i], w, seg: 6, n: 14 });
  // edge housings the bolts run in
  for (const y of [2.06, 1.12]) { P(rect(.80, y - .085, 1.02, y + .085, .02), -1.69, -1.535, K.DARK, { bev: .02 }); G.box([.90, y, -1.532], [.05, .035, .008], K.GRIP, { w, u: 0 }); }
  for (const x of [-.40, .20]) P(rect(x - .07, 2.40, x + .07, 2.60, .02), -1.68, -1.56, K.DARK, { bev: .02 });
  // handle column: recessed channel, status bar, printed arrow lives in the paint
  P(rect(.68, 1.215, .93, 1.955, .05), -1.67, -1.648, K.DARK, { bev: .012 }); P(rect(.715, 1.25, .895, 1.92, .04), -1.648, -1.645, K.GRIP, { u: 1, bev: .004 }); G.box([.655, 1.585, -1.655], [.010, .30, .010], K.GLOW, { u: 0, w });
  const hub = build(g => { slab(g, disc(0, 0, .15, 14), 0, .045, K.WHITE, { bev: .02 }); slab(g, disc(0, 0, .075, 8), .045, .075, STEEL, { bev: .012 }); for (let i = 0; i < 3; i++) { const a = i / 3 * 6.283 + .5; g.box([Math.cos(a) * .112, Math.sin(a) * .112, .052], [.032, .016, .012], K.SUIT, { w, rot: [0, 0, a] }); g.box([Math.cos(a + 1) * .115, Math.sin(a + 1) * .115, .05], [.012, .012, .012], K.GLOW, { w, u: 0, rot: [0, 0, a] }); } }); hub.position.set(...CAM, -1.668);
  const rodR = build(g => { for (const y of [2.06, 1.12]) { g.tube([[.99, y, -1.60], [1.175, y, -1.60]], .046, STEEL, { w, seg: 12, n: 1 }); g.tube([[1.035, y, -1.60], [1.05, y, -1.60]], .052, K.GRIP, { w, u: 0, seg: 12, n: 1 }); } g.box([.36, 1.12, -1.655], [.44, .016, .016], STEEL, { w }); });
  const rodT = build(g => { for (const x of [-.40, .20]) g.tube([[x, 2.57, -1.62], [x, 2.70, -1.62]], .040, STEEL, { w, seg: 12, n: 1 }); });
  rig.bolts = v => { hub.rotation.z = -v * 2.1; rodR.position.x = -.13 * v; rodT.position.y = -.09 * v; };
  G.mesh = () => group(wear(Geo.prototype.mesh.call(G)), hub, rodR, rodT);
}
const grip = G => {
  const w = 1; for (const s of [1, -1]) { G.box([0, s * .285, -.10], [.046, .050, .135], K.GRIP, { w, ch: .3 }); G.box([0, s * .285, -.205], [.066, .072, .022], K.DARK, { w, ch: .3 }); G.box([0, s * .235, 0], [.042, .055, .042], K.GRIP, { w, ch: .4 }); G.tube([[0, s * .186, 0], [0, s * .176, 0]], .053, K.GLOW, { w, u: 1, seg: 10, n: 1 }); }
  G.tube([[0, -.19, 0], [0, .19, 0]], .043, K.GRIP, { w, u: 1, seg: 10, n: 2 }); G.mesh = () => wear(Geo.prototype.mesh.call(G));
};

/* ---------- left arm: armoured glove on jointed fingers, sealed to an orange suit ---------- */
// Hand space: +x along the fingers, +y towards the little finger, +z out of the back of the hand. The bar passes through the origin.
const TILT = .50, SIZE = 1.42;
function arm(G) {
  const w = 1, WH = 0, DK = 1, OR = 2, gl = (g, P, r, u, o = {}) => g.tube(P, r, K.GLOVE, { w, u, seg: 9, ...o }), armour = (g, p, z0, z1, u = WH, bev = .006) => slab(g, p, z0, z1, K.GLOVE, { u, bev });
  // one finger segment along +x: soft core, plate over the back, hinge at its root
  const seg = (L, r, end) => build(g => { gl(g, [[-r * .3, 0, 0], [L * .5, 0, 0], [L, 0, 0], ...(end ? [[L + r * .75, 0, -r * .15]] : [])], t => r * (end ? Math.sqrt(Math.max(.08, 1 - Math.pow(Math.max(0, t - .45) / .58, 2.4))) : .98 - .10 * Math.sin(t * 3.14)), DK, { n: end ? 9 : 5 });
    armour(g, end ? [[L * .16, -r * .82], [L * .80, -r * .72], [L + r * .45, -r * .34], [L + r * .45, r * .34], [L * .80, r * .72], [L * .16, r * .82]] : [[L * .18, -r * .74], [L * .30, -r * .90], [L * .78, -r * .84], [L * .90, -r * .55], [L * .90, r * .55], [L * .78, r * .84], [L * .30, r * .90], [L * .18, r * .74]], r * .45, r * 1.30);
    if (!end) armour(g, [[L * .40, -r * .34], [L * .72, -r * .28], [L * .72, r * .28], [L * .40, r * .34]], r * 1.28, r * 1.44, DK, .003);
    g.tube([[0, -r * 1.02, 0], [0, r * 1.02, 0]], r * .52, STEEL, { w, seg: 8, n: 1 }); });
  const chain = (Ls, r) => { const J = []; let up = null; Ls.forEach((L, i) => { const j = group(seg(L, r * (1 - i * .06), i === Ls.length - 1)); if (up) { j.position.x = Ls[i - 1]; up.add(j); } J.push(j); up = j; }); return J; };
  const F = [0, 1, 2, 3].map(i => { const y = -.060 + i * .0405, J = chain([[.064, .050, .034], [.070, .054, .036], [.066, .051, .035], [.054, .041, .031]][i], [.0205, .021, .0205, .0185][i]); J[0].position.set(y * .40 + [-.002, .006, .004, -.006][i], y, [.076, .079, .077, .072][i]); return J; });
  const Th = chain([.076, .054, .038], .0245); Th[0].position.set(-.080, -.058, .078);
  const palm = build(g => { const R = (x, y, z, hy, hz) => [[-1, -.55], [-.72, -1], [.72, -1], [1, -.55], [1, .5], [.7, 1], [-.7, 1], [-1, .5]].map(([a, b]) => [x + (a * hy) * .28 * (x > -.05 ? 1 : 0), y + a * hy, z + b * hz]);
    g.loft([R(-.178, .0, .074, .040, .030), R(-.150, .0, .075, .044, .032), R(-.095, -.004, .076, .070, .034), R(-.035, -.001, .077, .080, .031), R(-.006, .001, .076, .078, .024)], K.GLOVE, { w, u: DK });
    // back plate in two layers with a lit slot, a rail and a plate for each knuckle
    armour(g, [[-.150, -.036], [-.105, -.064], [-.052, -.066], [-.030, .000], [-.030, .062], [-.095, .062], [-.150, .034]], .100, .122); armour(g, [[-.132, -.024], [-.098, -.044], [-.066, -.044], [-.054, .004], [-.056, .042], [-.096, .042], [-.132, .022]], .121, .131, DK, .004); armour(g, [[-.122, -.006], [-.074, -.010], [-.070, .010], [-.122, .008]], .130, .1335, OR, .002);
    g.box([-.094, -.030, .1315], [.018, .004, .002], K.GLOW, { w, u: 2 }); g.box([-.094, .030, .1315], [.018, .004, .002], K.GLOW, { w, u: 2 });
    for (let i = 0; i < 4; i++) { const y = -.060 + i * .0405, x = y * .40 + [-.002, .006, .004, -.006][i]; armour(g, [[x - .028, y - .013], [x - .010, y - .0185], [x + .014, y - .015], [x + .020, y], [x + .014, y + .015], [x - .010, y + .0185], [x - .028, y + .013]], .094, .118 + (i === 1 || i === 2 ? .004 : 0), i % 3 ? WH : WH, .007); }
    gl(g, [[-.135, -.030, .070], [-.108, -.050, .066], [-.090, -.058, .064]], .030, DK, { n: 5 }); });
  // forearm, built along -x from the wrist joint
  const fore = build(g => { const ring = (x0, x1, r, k, u, o = {}) => g.tube([[x0, 0, 0], [x1, 0, 0]], r, k, { w, u, seg: 14, n: 1, ...o });
    g.tube([[.03, 0, 0], [-.01, 0, 0], [-.05, 0, 0]], t => .040 + .016 * t, K.GLOVE, { w, u: DK, seg: 12, n: 6 });                      // bellows
    g.tube([[-.035, 0, 0], [-.060, 0, 0], [-.115, 0, 0]], t => .058 + .010 * Math.sin(t * 2.6), K.GLOVE, { w, u: WH, seg: 14, n: 4 });
    ring(-.112, -.130, .078, STEEL, 0); ring(-.130, -.150, .072, K.GLOW, 2); ring(-.150, -.176, .084, K.DARK, 0); ring(-.176, -.186, .078, STEEL, 0); for (let i = 0; i < 4; i++) { const a = i / 4 * 6.283 + .4; g.box([-.148, Math.cos(a) * .080, Math.sin(a) * .080], [.032, .012, .012], K.GRIP, { w, u: 0, rot: [a, 0, 0] }); }
    // readout on the back of the wrist
    slab(g, rect(-.108, -.034, -.040, .034, .008), .060, .082, K.DARK, { bev: .005 }); g.quad([-.102, -.028, .083], [-.046, -.028, .083], [-.046, .028, .083], [-.102, .028, .083], K.SCREEN, 47, 0, w, [[0, 1], [0, 0], [1, 0], [1, 1]]);
    // sleeve with folds bunched at the cuff, strap, and an armour plate riding on top
    g.tube([[-.184, 0, 0], [-.30, 0, 0], [-.50, .0, 0], [-.80, 0, -.01], [-1.25, 0, -.02]], t => .080 + .040 * Math.min(1, t * 2.4) + (.0065 * Math.sin(t * 78) * Math.exp(-t * 4) + .004 * Math.sin(t * 31)), K.SUIT, { w, seg: 14, n: 46 });
    ring(-.392, -.430, .124, K.DARK, 0); g.box([-.411, -.05, .112], [.030, .034, .014], STEEL, { w, ch: .3, rot: [.4, 0, 0] }); ring(-.70, -.735, .130, K.DARK, 0);
    armour(g, [[-.660, -.030], [-.600, -.055], [-.275, -.048], [-.225, -.026], [-.225, .030], [-.275, .052], [-.600, .062], [-.660, .036]], .085, .134, WH, .012); armour(g, [[-.560, -.018], [-.320, -.018], [-.300, .0], [-.320, .022], [-.560, .022]], .133, .139, DK, .004); for (let i = 0; i < 3; i++) armour(g, [[-.54 + i * .05, -.012], [-.52 + i * .05, -.012], [-.505 + i * .05, .016], [-.525 + i * .05, .016]], .138, .141, OR, .001);
    for (const s of [-1, 1]) g.tube([[-.19, s * .07, .035], [-.30, s * .105, .045], [-.55, s * .118, .04], [-1.2, s * .12, .02]], .011, K.CABLE, { w, u: s > 0 ? 0 : 2, seg: 5, n: 14 }); });
  const wrist = group(fore); wrist.position.set(-.170, 0, .074);
  const hand = group(palm, wrist, Th[0], ...F.map(J => J[0])); hand.scale.setScalar(SIZE); const root = group(hand); root.traverse(o => o.layers.disable(1));
  const dir = new T.Vector3(), q = new T.Quaternion(), BACK = new T.Vector3(-1, 0, 0), mixn = (a, b, t) => a + (b - a) * t;
  // reach 0..1 brings the hand up from below; close 0..1 wraps the fingers; pull adds strain; swing turns the elbow as the door travels
  rig.pose = ({ reach = 0, close = 0, strain = 0, swing = 0, shake = 0, let: off = 0 }) => {
    root.visible = reach > .005; const e = 1 - reach, near = Math.sin(Math.min(1, reach) * 3.1416);
    root.position.set(-.62 * e - .05 * near - .05 * off + shake * .004, -.92 * e * e - .10 * e + .05 * near, .50 * e + .10 * near + .10 * off); hand.rotation.set(.30 * e - .10 * strain + .15 * off, -.55 * e - .10 * near + .06 * strain - .25 * off, TILT - .5 * e + .10 * off - .05 * strain + shake * .01, 'ZYX');
    hand.updateMatrix(); dir.set(mixn(-.62, -.30, swing) - .05 * strain, -.70 + .10 * strain, mixn(.62, .74, swing)).normalize(); q.copy(hand.quaternion).invert(); wrist.quaternion.setFromUnitVectors(BACK, dir.applyQuaternion(q));
    F.forEach((J, i) => { const c = Math.min(1, Math.max(0, close * 1.35 - (3 - i) * .11)), a = c * c * (3 - 2 * c), idle = .05 * Math.sin(rig.time * 2.3 + i * 1.3) * (1 - a); J[0].rotation.set(0, mixn(.02 + i * .05, .50 + .04 * strain, a) + idle, (i - 1.4) * .085 * (1 - a)); J[1].rotation.y = mixn(.34 + i * .04, 1.16 + .04 * strain, a) + idle; J[2].rotation.y = mixn(.24, 1.0, a); });
    const c = Math.min(1, Math.max(0, close * 1.6 - .6)); Th[0].rotation.set(mixn(.5, .15, c), mixn(-.10, -.12, c), mixn(-1.02, -.66, c), 'ZYX'); Th[1].rotation.set(0, mixn(.10, .20, c), mixn(.22, .62, c)); Th[2].rotation.set(0, mixn(.10, .42, c), mixn(.10, .16, c)); };
  rig.pose({}); G.mesh = () => { const g = group(root); root.visible = true; return g; };
}

/* ---------- controls used by opening.js ---------- */
export const rig = {
  uNav, uLife, uLit, time: 0, kick: 0, kickT: 0, onSpark: null, pose() { }, bolts() { },
  calm(on) { uCalm.value = on ? 1 : 0; },
  jolt(a = .25) { rig.kick = a; rig.kickT = U.uTime.value; },                                   // sets the loose cables swinging
  // dust shaken off the door and header; x0..x1 across the door, n grains
  dust(n, x0 = -1, x1 = 1.1, y = 2.62, z = -1.50, f = .35) { for (let i = 0; i < n; i++) bits.add(x0 + Math.random() * (x1 - x0), y - Math.random() * .06, z + Math.random() * .14, (Math.random() - .5) * f, -Math.random() * .5, Math.random() * f, .0025 + Math.random() ** 4 * .008, .7 + Math.random() * .8, 0); },
};
uPaint.value = paint();

export { cabin, door, grip, arm, FL, DW, DB, DT, HX, HY, HZ };
