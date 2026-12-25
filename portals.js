// Portals. Build two and they join up: walk, ride or drive into one and you come out of the other. With more than two, press use beside a ring to choose where it goes.
import * as T from 'three';
import { mat } from './ink.js';
import { PLACES, CRASH } from './sites.js';
const { sin: S, cos: C, PI, abs, hypot, min, max } = Math, HALF = 1.95, MID = 1.72;
export function make(G) {
  const { me, snd } = G, sheets = [], at = (p, u, v) => G.camp.spotOf(p, u, v), all = () => G.camp.pieces().filter(p => p.t === 'portal');
  const veil = document.createElement('div'); veil.style.cssText = 'position:fixed;inset:0;background:#c9f6ff;opacity:0;pointer-events:none;z-index:3'; document.body.append(veil); let flash = 0, wait = 0, was = null, said = 0;
  const sheet = () => { const uOn = { value: 0 }, m = new T.Mesh(new T.CircleGeometry(2.0, 40), mat(`uniform float uOn; void main(){ vec2 p=vR.xy; float r=length(p)/2., a=atan(p.y,p.x); float q=n3(vec3(p*1.6,uTime*.5));
    float s=sin(a*3.+r*9.-uTime*(1.+2.4*uOn)+(q-.5)*3.2); float rim=smoothstep(.80,.86,r+(q-.5)*.12);
    vec3 off=mix(vec3(.13,.08,.21),vec3(.22,.15,.34),step(.35,s)); vec3 on=s>.62?vec3(.93,1.,1.):s>.05?vec3(.37,.90,.92):s>-.55?vec3(.36,.45,.93):vec3(.40,.22,.72); on=mix(on,vec3(1.),step(r,.13+.03*sin(uTime*5.))); on=mix(on,vec3(.95,1.,1.),rim); put(mix(off,on,uOn),vec3(0.),vZ,-1.,0.); }`, { uOn })); m.userData.uOn = uOn; m.geometry.deleteAttribute('uv'); return m; };
  // ---- which ring leads where ----
  const goal = p => { const L = all(); if (L.length < 2) return null; return L.find(q => q !== p && q.n === p.to) || L[(L.indexOf(p) + 1) % L.length]; };
  const name = p => { const [x, z] = at(p, 0, 0), d = q => hypot(q.x - x, q.z - z), b = G.spawn; const L = [...PLACES.map(q => [q.name, d(q) - q.r, 260]), ['the White Teeth', d({ x: 225, z: 1300 }), 620], ['the shuttle', d(CRASH), 200], ...(b ? [['your base', d(b), 60]] : [])].filter(q => q[1] < q[2]).sort((a, c) => a[1] / a[2] - c[1] / c[2]); const n = L[0]?.[0] || 'the open desert', same = all().filter(q => q !== p && q.n < p.n && hypot(at(q, 0, 0)[0] - x, at(q, 0, 0)[1] - z) < 200).length; return n + (same ? ` ${same + 1}` : ''); };
  (G.farm ??= { pieces: {}, off() { } }).pieces.portal = p => { p.n ??= max(0, ...all().filter(q => q !== p).map(q => q.n || 0)) + 1; const [x, z] = at(p, 2.7, 0); return G.use({ x, z, r: 2.4, face: false, label: () => all().length > 2 ? `goes to ${name(goal(p))}. Change it` : '', act() { const L = all().filter(q => q !== p), g = goal(p); p.to = L[(L.indexOf(g) + 1) % L.length].n; snd.tone(520, .2, .08, 'sine', 780); G.toast(`This portal now goes to ${name(goal(p))}`); G.save(); } }); };
  G.on('built', ({ id }) => { if (id !== 'portal') return; const n = all().length; G.toast(n < 2 ? 'One portal built. Now build another one somewhere far away' : n === 2 ? 'Your two portals are joined. Walk through!' : 'Another portal joins the others'); if (n > 1) { snd.tone(196, 1.4, .12, 'sine', 784, .1); snd.tone(294, 1.4, .08, 'sine', 1176, .2); } });
  // ---- going through ----
  const local = (p, x, z) => { const [a, b, yaw] = at(p, 0, 0), dx = x - a, dz = z - b; return [dx * C(yaw) - dz * S(yaw), dx * S(yaw) + dz * C(yaw), yaw]; };
  function go(p, side, u) {
    const q = goal(p); if (!q) { if (said <= 0) { said = 5; G.toast('It goes nowhere yet. Build another portal'); } return; }
    const r = G.rides.cur, car = G.buggy.riding ? G.buggy : null; if (r?.id === 'jet' || r?.id === 'walker') return;
    const y0 = at(p, 0, 0)[2], y1 = at(q, 0, 0)[2], far = r || car ? 4.6 : 1.5, shut = s => [far, far * .6].some(d => { const [x, z] = at(q, 0, s * d), y = G.landY(x, z) + .3; return G.blocks.some(f => f(x, z, y)) || G.touch.wall(x, z, y); });
    let s = side, turn = y1 - y0; G.arrive(...at(q, 0, side * far), at(q, 0, 0) && q.y + 1); if (shut(s) && !shut(-s)) { s = -s; turn += PI; }      // something stands in the way on that side, so come out of the other
    const [x, z] = at(q, (r || car ? 0 : max(-1.2, min(1.2, u))) * (s === side ? 1 : -1), s * far), v = [me.v.x, me.v.z];
    if (r) { const yaw = r.yaw + turn, V = [r.vel.x, r.vel.z], k = r.v; G.rides.ride(r.id, x, z, yaw); r.v = r.speed = k; r.vel.set(V[0] * C(turn) + V[1] * S(turn), 0, V[1] * C(turn) - V[0] * S(turn)); me.p.set(x, r.pos.y, z); }
    else if (car) { const k = car.speed, yaw = car.yaw + turn; car.recall(x, z, yaw); car.body.v.set(-S(yaw) * k, 0, -C(yaw) * k); me.p.set(x, G.landY(x, z) + 1, z); }
    else { G.arrive(x, z, G.landY(x, z) + 1); me.v.set(v[0] * C(turn) + v[1] * S(turn), 0, v[1] * C(turn) - v[0] * S(turn)); }
    me.yaw += turn; wait = .8; was = null; flash = 1; snd.noise(.9, 300, 4200, .35, 'bandpass', 1.4, .05); snd.tone(180, .8, .16, 'sine', 1080); snd.tone(1320, .7, .06, 'triangle', 440, .1); G.rumble?.(.6, 220); G.emit('portal'); G.save();
  }
  const near = () => all().map(p => { const [x, z] = at(p, 0, 0); return { n: 'Portal', x, z, c: 'site', d: hypot(x - me.p.x, z - me.p.z) }; }).filter(q => q.d > 25).sort((a, b) => a.d - b.d).slice(0, 2), older = G.marks; G.marks = () => [...(older?.() || []), ...(G.under ? [] : near())];
  G.portals = { sheet, all, goal, name, at, go };
  return { update(dt) {
    if (flash > 0) { flash = max(0, flash - dt * 2.2); veil.style.opacity = flash * .85; } wait -= dt; said -= dt; const L = all(), on = L.length > 1;
    for (let i = 0; i < max(L.length, sheets.length); i++) { const p = L[i]; if (!p) { sheets[i].visible = false; continue; } const m = sheets[i] ||= sheet(); if (!m.parent) G.scene.add(m); const [x, z, yaw] = at(p, 0, 0); m.position.set(x, p.y + MID, z); m.rotation.y = yaw; m.visible = hypot(x - G.cam.position.x, z - G.cam.position.z) < 700; m.userData.uOn.value += ((on ? 1 : 0) - m.userData.uOn.value) * min(1, dt * 2); }
    if (G.mode !== 'play' || G.under || G.dead) { was = null; return; } const P = G.rides.cur?.pos || me.p; let now = null;
    for (const p of L) { const [u, v] = local(p, P.x, P.z); if (abs(v) < 6 && abs(u) < 6 && abs(P.y - p.y) < 3.4) { now = { p, u, v }; if (was?.p === p && wait <= 0 && v * was.v < 0 && abs(u) < HALF) { go(p, v < 0 ? -1 : 1, u); return; } break; } } was = now;
  } };
}
