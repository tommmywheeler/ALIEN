// The seven memory stones. Small glowing pillars along the journey: two by the old wires, one at each town, two in the
// city. Use one and it plays a hologram and tells a piece of the lost people's story. What you found is saved and listed under Finds.
import * as T from 'three';
import { mat } from './ink.js';
import { Kit, M4, bigSkin, AREAS, inArea, SHELL, DARK, GOLD, GLOW, CYAN } from './machines.js';
import { ROUTES } from './ink.js';
import { PLACES } from './sites.js';

// beside an old line (metres short of its end, metres to the side) or inside a city district (metres right, metres toward the way in).
const by = (id, back, side) => { const p = ROUTES.find(r => r.id === id).pts; let i = p.length - 1, d = 0; while (i > 1 && d < back) { d += Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]); i--; } const [x, z] = p[i], [X, Z] = p[i + 1], L = Math.hypot(X - x, Z - z); return [x - (Z - z) / L * side, z + (X - x) / L * side]; };
const name = id => PLACES.find(p => p.id === id).name;
const STONES = [                              // in story order. seen = the place you must have found before the menu gives a hint
  { at: by('wire-row', 330, 8), hint: 'By the wires to ' + name('row'), title: 'The sand was shining', text: 'When we first came here the sand glowed at night. It had been soaking up sunlight for a thousand years. We were never afraid of the dark again.' },
  { at: by('wire-dunes', 330, -8), hint: 'By the wires to ' + name('dunes'), title: 'We learned to drink it', text: 'Then we learned to pull the light out of the sand and send it down a wire. Follow any wire you find. They all go the same way.' },
  { at: by('wire-row', 42, 9), seen: 'row', title: 'A lantern for everyone', text: 'In this town we lit a lantern whenever a child was born. One night a lantern went out by itself. Nobody could light it again.' },
  { at: by('wire-dunes', 42, -9), seen: 'dunes', title: 'The city was hungry', text: 'Sand ships left this harbour every day, full of light for Meridian. The city always asked for more. Behind the ships, the desert went dark.' },
  { at: by('wire-mast', 42, 9), seen: 'mast', title: 'One voice fewer', text: 'Every evening we called the other towns on this mast. Every evening one voice fewer called back. Nobody was hurt. They had just gone quiet, like a lamp.' },
  { at: inArea(AREAS.hall, -6.5, -14.5), seen: 'city', title: 'The night Meridian stopped', text: 'We had spent a thousand years of sunlight in one lifetime. When the last of it was gone the machines stopped, and it was so quiet that we could hear the sand.' },
  { at: inArea(AREAS.yard, -31, 29), seen: 'city', title: 'How we left', text: 'So we stopped taking. We put the last cores into one ship and flew after the morning star. Some cores are still here, and still warm. One ship needs only a few. Now look at the sand tonight. It is starting to shine again.' },
];

// each hologram is one flat drawing made of soft lines, always turned to face you
const holo = () => mat(/* glsl */`
uniform float uPic, uShow;
float seg(vec2 p,vec2 a,vec2 b){ vec2 d=b-a; return length(p-a-d*clamp(dot(p-a,d)/dot(d,d),0.,1.)); }
float ln(float d){ return smoothstep(.028,.012,abs(d))+.35*smoothstep(.13,.0,abs(d)); }
float man(vec2 p,float s){ p/=s; float d=abs(length(p-vec2(0.,.62))-.13); d=min(d,seg(p,vec2(0.,.48),vec2(0.,.05))); d=min(d,seg(p,vec2(0.,.05),vec2(-.15,-.42))); d=min(d,seg(p,vec2(0.,.05),vec2(.15,-.42))); d=min(d,seg(p,vec2(-.22,.12),vec2(0.,.40))); d=min(d,seg(p,vec2(.22,.12),vec2(0.,.40))); return d*s; }
float sun(vec2 p,float r,float t){ float l=length(p), a=atan(p.y,p.x)+t; return min(abs(l-r),max(abs(fract(a*1.9099)-.5)*l*.5,abs(l-r*1.75)-r*.28)); }
float home(vec2 q,float w,float h){ return min(min(seg(q,vec2(-w,0.),vec2(-w,h)),seg(q,vec2(w,0.),vec2(w,h))),min(seg(q,vec2(-w,h),vec2(0.,h+w)),seg(q,vec2(w,h),vec2(0.,h+w)))); }
void main(){
  vec2 p=vec2(vP.y,vP.z); float t=uTime, d=9.;
  float sand=abs(p.y+.55-.07*sin(p.x*4.+.6));
  if(uPic<.5){ d=min(sand,min(man(p-vec2(-.36,-.12),.8),man(p-vec2(.02,-.22),.58))); for(int i=0;i<9;i++){ float x=float(i)*.21-.84, k=fract(float(i)*.37+t*.22); d=min(d,length(p-vec2(x,-.50+k*1.1))+k*.03-.004); } }      // people, and light rising from the sand
  else if(uPic<1.5){ d=min(sand,sun(p-vec2(-.60,-.05),.13,t*.4)); for(int i=0;i<3;i++){ float x=float(i)*.42-.12; d=min(d,min(seg(p,vec2(x,-.6),vec2(x+.03,.42)),seg(p,vec2(x-.10,.36),vec2(x+.14,.36)))); } float w=.36-.16*(1.-pow(abs(fract((p.x+.12)/.42)*2.-1.),2.)); if(p.x>-.12&&p.x<.95){ d=min(d,abs(p.y-w)); d=min(d,length(p-vec2(-.12+fract(t*.3)*1.0,.30))-.035); } }      // wires
  else if(uPic<2.5){ d=man(p-vec2(-.05,-.2),.66); d=min(d,abs(p.y+.55)); d=min(d,abs(p.y-.72+.10*cos(p.x*3.14))); for(int i=0;i<4;i++){ float x=float(i)*.46-.69, y=.62-.10*cos(x*3.14); vec2 q=p-vec2(x,y-.22); d=min(d,min(abs(length(q*vec2(1.2,1.))-.11),seg(q,vec2(0.,.11),vec2(0.,.2)))); if(i!=2) d=min(d,length(q)-.03-.01*sin(t*5.+x*9.)); } }      // lanterns, one dark
  else if(uPic<3.5){ vec2 q=p-vec2(.10*sin(t*.5),.04*sin(t)); d=min(sand,min(seg(q,vec2(-.6,-.12),vec2(.62,-.12)),min(seg(q,vec2(-.6,-.12),vec2(-.42,-.38)),min(seg(q,vec2(.62,-.12),vec2(.36,-.38)),seg(q,vec2(-.42,-.38),vec2(.36,-.38)))))); d=min(d,min(seg(q,vec2(0.,-.12),vec2(0.,.72)),min(seg(q,vec2(0.,.72),vec2(.48,.02)),seg(q,vec2(.48,.02),vec2(0.,.02))))); d=min(d,sun(q-vec2(-.30,.10),.09,t*.5)); }      // a sand ship with its load
  else if(uPic<4.5){ d=min(abs(p.y+.62),min(seg(p,vec2(-.20,-.62),vec2(0.,.45)),seg(p,vec2(.20,-.62),vec2(0.,.45)))); d=min(d,min(seg(p,vec2(-.13,-.25),vec2(.13,-.25)),seg(p,vec2(-.07,.08),vec2(.07,.08)))); float r=length(p-vec2(0.,.45)), a=abs(p.x)-abs(p.y-.45)*1.1; if(a>0.) d=min(d,max(abs(fract(r*4.-t*.6)-.5)*.25,r-.80)); }      // the mast calling
  else if(uPic<5.5){ d=abs(p.y+.55); for(int i=0;i<7;i++){ float x=float(i)*.25-.75, h=.35+.75*fract(float(i)*.62+.25)*(1.-.5*abs(x)); d=min(d,home(p-vec2(x,-.55),.09,h)); if(fract(float(i)*.41+floor(t*.5)*.29)>.72) d=min(d,length(p-vec2(x,-.55+h*.6))-.025); } }      // the city, its last windows
  else { d=min(sand,sun(p-vec2(.58,.62),.09,t*.3)); vec2 q=p-vec2(-.10,.0)-vec2(.10,.12)*sin(t*.6); q=mat2(.82,.57,-.57,.82)*q; d=min(d,min(home(q-vec2(0.,-.25),.13,.40),seg(q,vec2(-.13,-.25),vec2(.13,-.25)))); d=min(d,min(seg(q,vec2(-.13,-.10),vec2(-.27,-.30)),seg(q,vec2(.13,-.10),vec2(.27,-.30)))); d=min(d,seg(q,vec2(0.,-.32),vec2(0.,-.50-.08*sin(t*11.)))); }      // the ship and the morning star
  float edge=1.-smoothstep(.86,1.,max(abs(p.x),abs(p.y))), scan=.72+.28*step(.4,fract(p.y*26.-t*1.5)), fl=.86+.14*step(.15,h1(vec2(floor(t*13.),3.)));
  float beam=(1.-smoothstep(.0,.55,abs(p.x)-.30*(p.y+1.)))*(1.-smoothstep(-1.,.3,p.y))*.30;
  float a=(min(1.,ln(d))*edge*scan+beam)*fl*uShow; oCol=vec4(mix(vec3(.30,.92,.95),vec3(.94,1.,.96),smoothstep(.03,.0,abs(d))),a); oGeo=vec4(0.);        // no ink lines round light
}`, { uPic: { value: 0 }, uShow: { value: 0 } }, { transparent: true, depthWrite: false });

export function make(G) {
  const found = {}, K = new Kit();
  // --- the stones: one mesh for all seven ---
  STONES.forEach((s, i) => { [s.x, s.z] = s.at; s.y = G.height(s.x, s.z);
    K.base = M4(s.x, s.y, s.z, 0, i * 1.3, 0); K.lathe([[.62, -.6], [.6, .10], [.42, .2], [.3, .28]], SHELL, 8); K.lathe([[.27, .2], [.2, 1.0], [.24, 1.18], [.13, 1.36], [0, 1.4]], DARK, 6); for (const y of [.42, 1.12]) K.ring([0, y, 0], .26, .03, [Math.PI / 2, 0, 0], GOLD, 14); for (let j = 0; j < 3; j++) K.box([Math.sin(j * 2.094) * .23, .76, Math.cos(j * 2.094) * .23], .09, .46, .05, GLOW, [0, j * 2.094, 0], .01, { w: CYAN }); K.ball([0, 1.52, 0], .11, GLOW, 10, 7, { w: CYAN }); });
  const stones = new T.Mesh(K.geo(), bigSkin); stones.layers.enable(1); stones.frustumCulled = false; G.scene.add(stones);
  // --- the hologram: one quad, moved to whichever stone is speaking ---
  const g = new T.PlaneGeometry(2.6, 2.6), P = g.attributes.position; g.setAttribute('aP', new T.Float32BufferAttribute(Array.from({ length: P.count }, (_, i) => [0, P.getX(i) / 1.3, P.getY(i) / 1.3, 0]).flat(), 4)); g.setAttribute('aId', new T.Float32BufferAttribute(new Float32Array(P.count), 1));
  const pic = new T.Mesh(g, holo()); pic.renderOrder = 20; pic.visible = false; G.scene.add(pic); const u = pic.material.uniforms;
  // --- the words ---
  G.$('extra').insertAdjacentHTML('beforeend', `<style>#relic{position:fixed;left:50%;bottom:5vh;transform:translate(-50%,12px);width:min(560px,88vw);padding:14px 20px 16px;background:var(--panel);border:3px solid var(--ink);pointer-events:none;opacity:0;transition:opacity .3s,transform .3s}#relic.on{opacity:1;transform:translate(-50%,0)}#relic b{display:block;font-size:26px;font-weight:800;line-height:1.1;color:var(--gold)}#relic p{margin:6px 0 0;font-size:21px;line-height:1.3;text-wrap:pretty}#relic small{display:block;margin-top:8px;font-size:16px;color:var(--cyan)}.stones li p{margin:4px 0 0;font-weight:500}</style><div id="relic"><b></b><p></p><small></small></div>`);
  const box = G.$('relic'), [head, body, foot] = box.children, count = () => Object.keys(found).length; let on = null, t = 0;
  const read = i => { const s = STONES[i]; on = i; t = 0; const fresh = !found[i]; found[i] = 1; head.textContent = s.title; body.textContent = s.text; foot.textContent = count() === STONES.length ? 'You have found every memory stone' : `Memory stone ${count()} of ${STONES.length}`; box.classList.add('on'); u.uPic.value = i; pic.position.set(s.x, s.y + 3.1, s.z); pic.visible = true;
    G.snd.tone(330, 1.4, .06, 'sine', 495); G.snd.tone(660, 1.8, .035, 'triangle', 990); if (fresh) { G.fx(s.x, s.y + 1.4, s.z, 14, .3, 2); G.emit('relic', i); G.save(); } };
  STONES.forEach((s, i) => G.use({ x: s.x, z: s.z, r: 2.8, label: () => on === i ? '' : found[i] ? 'hear the memory stone again' : 'touch the memory stone', act: () => read(i) }));
  G.saves.relics = { get: () => ({ ...found }), set: d => { for (const k in found) delete found[k]; Object.assign(found, d); } };
  G.relicsHTML = () => `<h2>Memory stones</h2><p>${count() ? `${count()} of ${STONES.length} found.` : 'The people who lived here left seven glowing stones. Find them to hear what happened.'}</p><ul class="list stones">${STONES.map((s, i) => found[i] ? `<li><strong>${s.title}</strong><p>${s.text}</p></li>` : !s.seen || G.seen[s.seen] ? `<li><strong>Not found yet</strong><span>${s.hint || 'Somewhere in ' + name(s.seen)}</span></li>` : '').join('')}</ul>`;
  return { stones: STONES, read, update(dt) {
    if (on === null) return; const s = STONES[on]; t += dt; const p = G.cam.position, away = Math.hypot(s.x - p.x, s.z - p.z) > 11 || t > 20 || G.dead;
    if (away && t < 900) { t = 1000; box.classList.remove('on'); } if (t >= 1000) { u.uShow.value -= dt * 2.5; if (u.uShow.value <= 0 || t > 1002) { u.uShow.value = 0; pic.visible = false; on = null; } } else u.uShow.value = Math.min(1, t * 1.6);
    pic.rotation.y = Math.atan2(p.x - s.x, p.z - s.z);
  } };
}
