// Inspecting and repairing the shuttle: floating markers, the scan, the card that says what each part needs and where to
// find it, the repair itself, the healing cabin, and the launch that ends the game.
import * as T from 'three';
import { dancer } from './dancer.js';
import { mat } from './ink.js';
import { RES, SHIP } from './data.js';
import { PLACES, CRASH } from './sites.js';
import { AT, FIX } from './ship.js';

// where each part is, in the ship's own axes (+X nose, -Z door side). at = marker, scan = [middle x,y,z, radius], inn = inside the cabin
const SPOT = {
  hull:   { at: [4.95, .95, -2.9], scan: [4.95, 1.1, -1.9, 2.2] },
  nav:    { at: [2.02, 1.72, 1.05], scan: [2.05, 1.2, 1.1, 1.05], inn: 1 },
  visor:  { at: [6.5, 2.55, -1.75], scan: [5.9, 2.5, -.6, 2.7] },
  life:   { at: [.22, 1.98, 1.02], scan: [.22, 1.25, 1.3, 1.0], inn: 1 },
  wing:   { at: [-3.7, 1.2, -4.7], scan: [-5.2, 1.1, -3.8, 2.7] },
  engine: { at: [-8.3, 2.3, -3.3], scan: [-7.2, 2.4, -2.4, 2.5] },
};
const SEAT = [1.78, -.52], DANCE = 7.4, LAUNCH = 32.5 + DANCE, clamp = v => Math.min(1, Math.max(0, v)), ease = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); }, lerp = (a, b, t) => a + (b - a) * t;
const WAY = ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'];

// many small copies of one shape, cheap to throw about
function swarm(scene, geo, n, frag) { const c = geo.attributes.position.count, m = new T.InstancedMesh(geo, mat(frag), n); geo.setAttribute('aP', new T.Float32BufferAttribute(new Float32Array(c * 4), 4)); geo.setAttribute('aId', new T.Float32BufferAttribute(new Float32Array(c), 1)); m.frustumCulled = false; m.visible = false; scene.add(m); return { m, n, i: 0, busy: 0, q: Array.from({ length: n }, () => ({ p: new T.Vector3(0, -99, 0), v: new T.Vector3(), l: 0, L: 1, s: 0 })) }; }

// a lumpy ball, for billowing sand
function cloud() { const g = new T.IcosahedronGeometry(1, 4), p = g.attributes.position, n = g.attributes.normal, B = Array.from({ length: 13 }, (_, i) => { const y = 1 - (i + .5) / 6.5, a = i * 2.4; return new T.Vector3(Math.cos(a) * Math.sqrt(1 - y * y), y, Math.sin(a) * Math.sqrt(1 - y * y)); }), v = new T.Vector3(), a = new T.Vector3(), b = new T.Vector3(), e = new T.Vector3(), f = new T.Vector3();
  const push = d => { let m = -1; for (const q of B) m = Math.max(m, d.dot(q)); const k = Math.acos(Math.min(1, m)) / .62; return d.multiplyScalar(.70 + .42 * Math.sqrt(Math.max(0, 1 - k * k * .8))); }; for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).normalize(); e.set(.3, .9, .2).cross(v).normalize(); f.copy(v).cross(e); push(a.copy(v).addScaledVector(e, .03).normalize()); push(b.copy(v).addScaledVector(f, .03).normalize()); push(v); p.setXYZ(i, v.x, v.y, v.z); a.sub(v); b.sub(v); a.cross(b); if (a.dot(v) < 0) a.negate(); a.normalize(); n.setXYZ(i, a.x, a.y, a.z); } return g; }

export function make(G) {
  const { me, cam, scene, craft, snd, $ } = G, V = new T.Vector3(), O = new T.Object3D(), world = (l, out = new T.Vector3()) => out.set(AT.x + l[0], craft.base + l[1], AT.z + l[2]), done = id => !!G.fixed[id], count = () => SHIP.reduce((a, p) => a + done(p.id), 0);
  for (const s of Object.values(SPOT)) s.w = world(s.at);
  const inside = () => { const X = me.p.x - AT.x, Z = me.p.z - AT.z; return X > -3.2 && X < 1.4 && Z > -1.9 && Z < 1.3; };

  /* ---------- markers: amber and pulsing = broken, white = you have the parts, cyan tick = fixed ---------- */
  const mg = new T.PlaneGeometry(2, 2); mg.setAttribute('aP', new T.Float32BufferAttribute([-1, 1, 0, 0, 1, 1, 0, 0, -1, -1, 0, 0, 1, -1, 0, 0], 4)); const state = new T.InstancedBufferAttribute(new Float32Array(SHIP.length), 1); mg.setAttribute('aId', state);
  const marks = new T.InstancedMesh(mg, mat(`void main(){ vec2 p=vP.xy*1.5; float s=floor(vId+.5), d=abs(p.x)+abs(p.y), r=fract(uTime*.8); vec3 ink=vec3(.10,.055,.15), a=s<.5?vec3(1.,.66,.16):s<1.5?vec3(1.):vec3(.37,.95,.95), c;
    if(d>1.){ if(s>1.5||abs(d-1.-r*.45)>.045*(1.-r)) discard; c=a; }
    else { c=d>.80?a:d>.72?ink:s<.5?mix(vec3(.30,.17,.24),a,.25+.25*sin(uTime*4.)):s<1.5?a:vec3(.10,.26,.36); float g; if(s<.5) g=max(step(abs(p.x),.075+.03*step(0.,p.y))*step(-.12,p.y)*step(p.y,.46),step(abs(p.x),.09)*step(abs(p.y+.32),.09)); else if(s<1.5) g=max(step(abs(p.x),.10)*step(abs(p.y),.40),step(abs(p.y),.10)*step(abs(p.x),.40)); else { vec2 q=p-vec2(-.10,-.24); g=max(step(abs(q.x+q.y),.12)*step(abs(q.x-q.y+.18),.30),step(abs(q.x*1.2-q.y),.13)*step(-.05,q.x)*step(q.x,.46)); }
      c=mix(c,s<1.5&&s>.5?ink:s<.5?vec3(1.,.93,.75):a,g); }
    put(c,vec3(0.),vZ,.93,0.); }`), SHIP.length); marks.frustumCulled = false; marks.renderOrder = 3; scene.add(marks);
  const pop = SHIP.map(() => 0);
  function drawMarks(dt) { const inn = inside(), all = count() === SHIP.length; SHIP.forEach((p, i) => { const s = SPOT[p.id], d = s.w.distanceTo(cam.position), busy = anim?.id === p.id; const want = G.mode !== 'cut' && !busy && d < (all ? 7 : done(p.id) ? 14 : 25) && (inn || !s.inn || d < 14) ? 1 : 0; pop[i] += (want - pop[i]) * (1 - Math.exp(-dt * 9)); state.array[i] = (done(p.id) ? 2 : G.has(p.needs) ? 1 : 0) - i * .13; O.position.copy(s.w); O.position.y += Math.sin(G.U.uTime.value * 1.7 + i) * .05; O.quaternion.copy(cam.quaternion); O.scale.setScalar(pop[i] < .02 ? 0 : pop[i] * Math.min(.40, Math.max(.085, d * .030)) * (focus?.id === p.id ? .85 : 1)); O.updateMatrix(); marks.setMatrixAt(i, O.matrix); }); marks.instanceMatrix.needsUpdate = state.needsUpdate = true; }

  /* ---------- where to look for something ---------- */
  const dist = (x, z) => Math.hypot(x - me.p.x, z - me.p.z), way = (x, z) => WAY[Math.round(Math.atan2(x - me.p.x, -(z - me.p.z)) / (Math.PI / 4) + 8) % 8], near = l => l.reduce((a, b) => !a || dist(b.x, b.z) < dist(a.x, a.z) ? b : a, null);
  // never names a place the player has not found
  const found = k => PLACES.filter(p => G.finds[p.id] && k.includes(p.kind)), unfound = k => PLACES.filter(p => !G.finds[p.id] && k.includes(p.kind)), named = p => { const d = Math.round(dist(p.x, p.z) / 10) * 10; return { n: p.name, x: p.x, z: p.z, t: d < p.r ? `${p.name}, right where you are.` : `${p.name}, ${d} m ${way(p.x, p.z)}.` }; };
  const holds = (p, r) => (G.wrecks?.list || []).some((w, i) => { const o = G.wrecks.solids?.[i]; return o && Math.hypot(o.x - p.x, o.z - p.z) < p.r + 60 && w.userData.parts?.some(q => q.resource === r && !q.gone && !q.stripped); });
  function onward(first) { const t = near(unfound(['town'])) || near(unfound(['ruin'])), signs = Object.values(G.finds).some(f => f.kind === 'sign'); if (!t) return first; const w = way(t.x, t.z); return found(['town', 'ruin']).length ? `${first} Older tracks lead ${w}.` : signs ? `Old wires in the sand run ${w}. Follow them.` : `${first} Try heading ${w}.`; }
  function where(r) {
    const ring = RES[r].ring;
    if (RES[r].big) {                                         // one you could go and fetch: lying round the wreck, or somewhere you have been
      const o = G.big.nearest(r, q => Math.hypot(q.x, q.z - 60) < 330 || found(['town', 'ruin', 'city']).some(p => Math.hypot(p.x - q.x, p.z - q.z) < p.r + 60)); if (o) { const d = Math.round(dist(o.x, o.z)); return { n: RES[r].name.toLowerCase(), x: o.x, z: o.z, t: d < 26 ? 'Right here.' : `Nearest one: ${d} m ${way(o.x, o.z)}. Bring it here, or load it into the buggy.` }; }
      const h = near(found(['town', 'ruin', 'city']).filter(p => holds(p, r))); if (h) return named(h); return { t: onward('Big old machines have these.') };
    }
    if (ring === 'base') return { t: G.flags.built_garden ? 'Pick it from your grow bed.' : G.bag.seed ? 'Build a grow bed at your base. You have a seed pod for it.' : 'Grow it in a grow bed. You need a seed pod first, from an old town.' };
    if (r === 'plate') return { t: 'Cut it out of the great wreck, or any heap of wreckage.' };
    if (r === 'cable' && (G.flags.scraps || 0) < 14) return { t: 'Scraps are still lying round the wreck. Heaps of wreckage have some too.' };
    const city = near(found(['city'])); if (ring === 'city') { if (city) return named(city); const c = unfound(['city'])[0]; return { t: c && found(['town']).length ? `Not in the towns. Their old road runs ${way(c.x, c.z)}, to somewhere much bigger.` : 'Nothing close by was built this well. Find where the old wires lead first.' }; }
    const seen = found(['town', 'ruin', 'city']), best = near(seen.filter(p => holds(p, r))) || near(seen); if (best) return named(best);
    return { t: onward(ring === 'signs' ? 'There is more out in the sand.' : 'Not from this ship. Somebody lived out here once.') };
  }
  // what to fix next: anything you can pay for, else whatever you are closest to finishing
  function next() { const left = SHIP.filter(p => !done(p.id)); let best = null, bv = -1; for (const p of left) { const n = Object.entries(p.needs), need = n.reduce((a, [, k]) => a + k, 0), have = n.reduce((a, [r, k]) => a + (G.infinite ? k : Math.min(k, G.bag[r])), 0), v = G.has(p.needs) ? 2 : have / need; if (v > bv + .001) { bv = v; best = { p, need, have, ok: v === 2 }; } } return best; }

  /* ---------- the card ---------- */
  $('extra').insertAdjacentHTML('beforeend', `<style>
#fixcard{position:fixed;left:0;top:0;width:min(330px,86vw);padding:12px 14px;background:#2c1f44f2;border:2px solid var(--ink);border-left:5px solid var(--c,#ffab2a);opacity:0;pointer-events:none;transition:opacity .18s;z-index:2}
#fixcard.on{opacity:1}#fixcard h2{font-size:25px;margin:0 0 3px}#fixcard p{margin:0 0 8px;line-height:1.22}#fixcard ul{margin:0 0 8px}#fixcard li{padding:5px 0;border-top:2px solid var(--ink)}#fixcard li>b{float:right}#fixcard .ok{color:#a8f0c0}#fixcard .no{color:#ffb0a0}#fixcard small{display:block;font-size:15px;color:var(--text);padding-left:19px;line-height:1.2}
#fixcard .foot{display:flex;align-items:center;gap:4px;font-size:16px}#fixcard .foot span{margin-left:6px}#fixcard .pip{width:18px;height:8px;border:2px solid var(--ink);background:#51407a}#fixcard .pip.f{background:var(--cyan)}#fixcard .nx{margin:6px 0 0;color:var(--gold)}
#fixcard button{width:100%;min-height:38px;margin:0 0 10px;font-size:17px;pointer-events:auto}#fixline{position:fixed;left:0;top:0;height:3px;background:var(--gold);transform-origin:0 50%;opacity:0;pointer-events:none;z-index:1}#fixline.on{opacity:.9}
#fly{position:fixed;inset:0;background:#120818;opacity:0;pointer-events:none;z-index:3}#flyskip{position:fixed;left:50%;bottom:22px;transform:translateX(-50%);padding:6px 14px;border:2px solid var(--ink);background:linear-gradient(90deg,#b8862a var(--k,0%),#3a2a55 var(--k,0%));font-size:17px;z-index:4;touch-action:none}
</style><div id="fixcard" role="status"></div><div id="fixline"></div><div id="fly"></div><div id="flyskip" hidden>${G.TOUCH ? 'Hold here to skip' : 'Hold Space to skip'}</div>`);
  const card = $('fixcard'), line = $('fixline'), veil = $('fly'), skip = $('flyskip'), pos = { x: 0, y: 0, fresh: true }; let html = '', target = null, cardT = 0;
  function write() {
    const p = focus, ok = G.has(p.needs), n = count(), nx = next(); card.style.setProperty('--c', done(p.id) ? '#5fe6ea' : ok ? '#ffffff' : '#ffab2a'); target = null; let h = `<h2>${p.name}</h2>`;
    if (done(p.id)) h += `<p>Repaired and working.</p>`; else {
      h += `<p>${p.why}</p><ul>` + Object.entries(p.needs).map(([r, k]) => { const have = G.bag[r], w = have < k && !G.infinite ? where(r) : null; if (w?.n && !target) target = w; return `<li class="${w ? 'no' : 'ok'}"><b>${G.infinite ? '∞' : `${Math.min(have, 99)} of ${k}`}</b><i class="r-${r}"></i>${RES[r].name}${w ? `<small>${w.t}</small>` : ''}</li>`; }).join('') + '</ul>';
      if (ok) h += `<p class="ok">You have everything. Hold ${G.pad?.used ? 'X' : 'E'} to repair it.</p>`; else if (target) h += `<button id="fixtrack">${tracking(target) ? 'Stop tracking' : 'Track'} ${target.n}${G.TOUCH ? '' : G.pad?.used ? ' (D-pad up)' : ' (T)'}</button>`;
    }
    h += `<div class="foot">${SHIP.map((_, i) => `<div class="pip${i < n ? ' f' : ''}"></div>`).join('')}<span>Shuttle ${n} of ${SHIP.length} fixed</span></div>`;
    if (!nx) h += `<p class="nx">Everything works. Sit in the pilot seat to launch.</p>`; else if (nx.p.id !== p.id) h += `<p class="nx">Fix next: ${nx.p.name}. ${nx.ok ? 'You have everything for it.' : nx.have ? `You have ${nx.have} of its ${nx.need} parts.` : 'It needs the easiest parts to find.'}</p>`; else if (!nx.ok && n < 6) h += `<p class="nx">This is the best one to fix next.</p>`;
    if (h !== html) { html = h; card.innerHTML = h; const b = $('fixtrack'); if (b) b.onclick = track; }
  }
  const tracking = t => (G.pins || []).some(p => p.fix && p.x === t.x && p.z === t.z);
  function track() { if (!target) return; if (tracking(target)) { G.pins = G.pins.filter(p => !p.fix); } else { G.pins = [...(G.pins || []).filter(p => !p.fix), { n: target.n, x: target.x, z: target.z, c: 'goal', fix: 1 }]; } snd.tone(880, .09, .05, 'triangle', 1180); html = ''; write(); }
  G.on('key', c => { if (c === 'KeyT' && G.mode === 'play' && focus && target && open) track(); });

  /* ---------- looking at a part: scan it, then open the card ---------- */
  let focus = null, stare = 0, open = false, scanT = -1, scanLen = 1; const known = {}, F = new T.Vector3();
  function look(dt) {
    const inn = inside(); cam.getWorldDirection(F); let best = null, bv = -1; if (G.mode === 'play' && !G.dead && !G.mount && !anim) for (const p of SHIP) { const s = SPOT[p.id]; if (!!s.inn !== inn) continue; V.copy(s.w).sub(cam.position); const d = V.length(), near = Math.min(d, Math.hypot(s.scan[0] + AT.x - me.p.x, s.scan[2] + AT.z - me.p.z)), k = V.dot(F) / d, flat = (V.x * F.x + V.z * F.z) / (Math.hypot(V.x, V.z) * Math.hypot(F.x, F.z) || 1); if (near > (inn ? 3.6 : 8.5) || (inn ? k < (focus === p ? .55 : .7) : flat < (focus === p ? .3 : .5))) continue; const v = (inn ? k : flat) - near * .05 + (focus === p ? .12 : 0); if (v > bv) { bv = v; best = p; } }
    if (best !== focus) { focus = best; stare = 0; open = false; scanT = -1; pos.fresh = true; craft.scan.value.w = 0; }
    if (focus && !open) { stare += dt; if (scanT < 0 && stare > .18) { const s = SPOT[focus.id].scan; world(s, V); craft.scan.value.set(V.x, V.y, V.z, s[3]); scanT = 0; scanLen = known[focus.id] ? .55 : 1.25; snd.tone(420, scanLen, .035, 'sine', 1500); snd.noise(scanLen, 2400, 5200, .045, 'bandpass', 5); } }
    if (!focus) scanT = -1; if (scanT >= 0) { scanT += dt; craft.scanK.value = clamp(scanT / scanLen); if (scanT >= scanLen) { scanT = -1; craft.scan.value.w = 0; open = true; cardT = 0; known[focus.id] = 1; snd.tone(990, .10, .05, 'triangle'); if (!G.flags.scanned) G.flags.scanned = 1; } }
    const on = open && !!focus; card.classList.toggle('on', on); line.classList.toggle('on', on); if (!on) return;
    if ((cardT -= dt) <= 0) { cardT = .3; write(); }
    V.copy(SPOT[focus.id].w).project(cam); const px = (V.x + 1) / 2 * innerWidth, py = (1 - V.y) / 2 * innerHeight, w = card.offsetWidth, h = card.offsetHeight, right = innerWidth < 640 || px + 70 + w < innerWidth - 12 || px < innerWidth * .5, X = Math.max(10, Math.min(innerWidth - w - 12, right ? px + 70 : px - 70 - w)), Y = Math.max(78, Math.min(innerHeight - h - 20, py - h * .4)), k = pos.fresh ? 1 : 1 - Math.exp(-dt * 12); pos.fresh = false; pos.x += (X - pos.x) * k; pos.y += (Y - pos.y) * k;
    card.style.transform = `translate(${pos.x.toFixed(1)}px,${pos.y.toFixed(1)}px)`; const ex = right ? pos.x : pos.x + w, ey = Math.max(pos.y + 14, Math.min(pos.y + h - 14, py)), sx = px + (right ? 16 : -16), over = right ? ex > sx : ex < sx; line.style.width = (over ? Math.hypot(ex - sx, ey - py) : 0) + 'px'; line.style.transform = `translate(${sx}px,${py}px) rotate(${Math.atan2(ey - py, ex - sx)}rad)`;
  }

  /* ---------- the repair ---------- */
  const sparks = swarm(scene, new T.TetrahedronGeometry(1), 170, `void main(){ put(mix(vec3(1.,.55,.15),vec3(1.,.96,.72),step(.5,fract(vId*3.7))),vec3(0.),vZ,-1.,0.); }`), AX = new T.Vector3(1, 0, 0);
  function spark(x, y, z, n, v, big = 1) { sparks.busy = 1.6; while (n--) { const b = sparks.q[sparks.i = (sparks.i + 1) % sparks.n], a = Math.random() * 6.283, u = Math.random() * 2 - .6; b.p.set(x, y, z); b.v.set(Math.cos(a), u, Math.sin(a)).multiplyScalar(v * (.3 + Math.random())); b.l = b.L = .35 + Math.random() * .7; b.s = (.004 + Math.random() * .009) * big; } }
  function flySparks(dt) { sparks.m.visible = (sparks.busy -= dt) > 0; if (!sparks.m.visible) return; sparks.q.forEach((b, i) => { if (b.l > 0) { b.l -= dt; b.v.y -= 9 * dt; b.p.addScaledVector(b.v, dt); } const s = b.l > 0 ? b.s * Math.min(1, b.l * 5) : 0; O.position.copy(b.p); O.quaternion.setFromUnitVectors(AX, V.copy(b.v).normalize()); O.scale.set(s * 9, s, s); O.updateMatrix(); sparks.m.setMatrixAt(i, O.matrix); }); sparks.m.instanceMatrix.needsUpdate = true; }
  let anim = null, step = null;
  function begin(p) {
    if (done(p.id) || anim || !G.spend(p.needs)) return; G.fixed[p.id] = 1; anim = { id: p.id, p, t: 0, i: 0, land: [...craft.land(p.id)].sort((a, b) => a[0] - b[0]), from: new T.Vector3(me.p.x + Math.cos(me.yaw) * .9, me.p.y + .6, me.p.z - Math.sin(me.yaw) * .9), tick: 0 }; craft.scan.value.w = 0; scanT = -1; G.save();
    if (!SPOT[p.id].inn) { craft.look(p.id, .01, anim.from); if (false) { out: for (let r = .4; r < 9; r += .4) for (let a = 0; a < 6.28; a += .39) { const x = me.p.x + Math.cos(a) * r, z = me.p.z + Math.sin(a) * r; if (craft.free(x, z)) { step = { x, z, x0: me.p.x, z0: me.p.z, t: 0 }; break out; } } } }   // step back out of the way of a new wing
    snd.noise(.5, 500, 2600, .16, 'bandpass', 1.2); snd.tone(150, .5, .09, 'sawtooth', 300); G.emit('fixed', p.id); if ((G.pins || []).some(q => q.fix)) G.pins = G.pins.filter(q => !q.fix);
  }
  function mend(dt) {
    if (step) { step.t = Math.min(1, step.t + dt / .7); const k = ease(0, 1, step.t); me.p.x = lerp(step.x0, step.x, k); me.p.z = lerp(step.z0, step.z, k); me.v.x = me.v.z = 0; if (step.t >= 1) step = null; }
    if (anim) { const a = anim, s = SPOT[a.id]; a.t += dt; craft.look(a.id, Math.min(a.t, FIX), a.from);
      while (a.i < a.land.length && a.t >= a.land[a.i][0]) { const c = a.land[a.i++][1]; world(c, V); V.addScaledVector(F.copy(cam.position).sub(V).normalize(), s.inn ? .12 : .35); spark(V.x, V.y, V.z, 16, s.inn ? 1.6 : 3.2, s.inn ? .3 : 1); const f = .8 + (a.i * 7 % 5) * .13; snd.noise(.16, 3000 * f, 260, .26, 'lowpass', 2); snd.tone(210 * f, .22, .12, 'triangle', 70); snd.tone(1250 * f, .14, .025, 'square', 900 * f); }
      if ((a.tick -= dt) < 0 && a.t < 3) { a.tick = .11; world(s.scan, V); V.x += (Math.random() - .5) * s.scan[3]; V.y += (Math.random() - .3) * s.scan[3] * .6; V.addScaledVector(F.copy(cam.position).sub(V).normalize(), s.scan[3] * .6); spark(V.x, V.y, V.z, 4, 2, s.inn ? .3 : 1); snd.noise(.07, 6500, 3200, .05, 'highpass'); }
      if (a.t >= FIX) { anim = null; world(s.scan, V); spark(s.w.x, s.w.y, s.w.z, 26, s.inn ? 2 : 3.4, s.inn ? .3 : 1); [392, 523, 659, 784].forEach((f, i) => setTimeout(() => snd.tone(f, .5, .07, 'triangle'), i * 95)); G.toast(count() === SHIP.length ? 'She is ready to fly. Sit in the pilot seat.' : `${a.p.name} repaired. ${count()} of ${SHIP.length}`); G.save(); } }
    for (const p of SHIP) if (anim?.id !== p.id) craft.look(p.id, done(p.id) ? FIX : 0);          // also puts everything right after loading a save
  }
  const far = { x: 1e6, z: 1e6 };
  G.use({ pos: () => focus && open && !done(focus.id) ? me.p : far, r: 1, face: false, hold: 1, label: () => focus && G.has(focus.needs) && !anim ? `repair the ${focus.name.toLowerCase()}` : '', act: () => begin(focus) });
  G.use({ x: AT.x + SEAT[0], z: AT.z + SEAT[1], r: 2.3, hold: 1, label: () => count() === SHIP.length && !anim && inside() ? G.run.done >= 1 || G.infinite ? 'fly home' : 'start the engines' : '', act: () => G.run.done >= 1 || G.infinite ? launch() : (snd.tone(70, .8, .2, 'sawtooth', 40), G.flags.needrun = 1, G.toast('She needs a runway to take off. Build the Sand Eater at a workbench and clear one')) });
  let hum = 0, told = false; const heals = dt => { if (!done('life') || anim || G.dead || G.won || G.mode === 'cut' || !inside()) { hum = 0; return; } if (G.hp < G.maxHp) { if (!told) { told = true; G.toast('Life support is healing you'); } G.hp = Math.min(G.maxHp, G.hp + 7 * dt); } if ((hum -= dt) < 0) { hum = 2.4; snd.tone(98, 2.6, .022, 'sine', 98); snd.tone(147, 2.6, .014, 'sine', 148); } };

  /* ---------- the launch ---------- */
  // the sky learns to turn into space: stars, and the desert planet curving away below
  const uSpace = { value: 0 }, sky = scene.children.find(o => o.renderOrder === 9 && o.material?.uniforms?.uP);
  if (sky) { const m = sky.material; m.uniforms.uSpace = uSpace; m.fragmentShader = m.fragmentShader.replace('uniform vec3 uP, uR;', 'uniform vec3 uP, uR; uniform float uSpace;').replace('const float R=.198;', `if(uSpace>0.){ vec3 k=mix(vec3(.13,.07,.24),vec3(.05,.025,.12),smoothstep(-.1,.7,y)); k=mix(k,vec3(.30,.14,.40),smoothstep(.52,.80,fb2(vec2(az*2.+y*2.,y*5.-az)))*.7);
        for(int i=0;i<2;i++){ float q=i==0?38.:85.; vec3 g=v*q, id=floor(g), f=fract(g)-.5; float h=h3(id+7.); vec3 o=(vec3(h3(id+1.),h3(id+2.),h3(id+3.))-.5)*.6; float d=length(f-o), w=(i==0?.17:.12)*(.35+.65*fract(h*91.)); k=mix(k,mix(vec3(1.,.95,.85),vec3(.70,.90,1.),fract(h*37.)),step(h,i==0?.13:.11)*(1.-smoothstep(w*.6,w,d))); }
        vec3 b=normalize(vec3(.183,-.932,-.313)); float e=acos(clamp(dot(v,b),-1.,1.))-1.12; if(e<0.){ vec2 q=vec2(az*9.,e*60.); float w=n2(q*vec2(1.,.35)); k=mix(vec3(.93,.46,.46),vec3(.70,.28,.44),smoothstep(.45,.55,fract(e*26.+w*1.6+az*1.5))); k=mix(k,vec3(1.,.78,.48),smoothstep(.62,.66,n2(q*vec2(.6,.2)+5.))); k=mix(k,vec3(.99,.72,.80),smoothstep(-.09,0.,e)*.8); } else k=mix(k,vec3(1.,.66,.86),(1.-smoothstep(0.,.075,e))*.75+step(e,.007)*.25);
        c=mix(c,k,uSpace); }
      const float R=.198;`).replace('smoothstep(.05,.26,y)', 'max(smoothstep(.05,.26,y),uSpace)').replaceAll('smoothstep(.0,.26,y)', 'max(smoothstep(.0,.26,y),uSpace)'); }
  const dust = swarm(scene, cloud(), 170, `void main(){ vec3 n=normalize(vN); float q=n3(vW*.9+vec3(0.,-uTime*1.4,0.)), q2=n3(vW*2.6+vec3(0.,-uTime*2.,0.)); if(abs(dot(n,normalize(cameraPosition-vW)))<.20+.30*q2) discard; float l=dot(n,uSun)*.6+n.y*.35+(q-.5)*.8+(q2-.5)*.3; vec3 c=mix(vec3(.70,.33,.48),vec3(.89,.45,.50),smoothstep(-.12,-.02,l)); c=mix(c,vec3(.98,.60,.53),smoothstep(.30,.38,l)); c=mix(c,vec3(1.,.76,.60),smoothstep(.72,.78,l)); float hz=1.-exp(-pow(vZ/300.,1.3)); put(mix(c,vec3(.88,.58,.80),hz),vec3(0.,0.,.3),vZ,-1.,hz); }`);
  function puff(x, z, vx, vz, s, l = 2.2, y = null) { const b = dust.q[dust.i = (dust.i + 1) % dust.n]; b.p.set(x, (y ?? G.height(x, z)) + .2, z); b.v.set(vx, 1 + Math.random() * 1.6, vz); b.l = b.L = l * (.7 + Math.random() * .6); b.s = s * (.6 + Math.random() * .7); }
  function flyDust(dt) { dust.m.visible = !!cut && cut.t < 26; if (!dust.m.visible) return; dust.q.forEach((b, i) => { let s = 0; if (b.l > 0) { b.l -= dt; b.v.multiplyScalar(1 - dt * .9); b.p.addScaledVector(b.v, dt); const k = 1 - b.l / b.L; s = b.s * (.25 + 1.5 * Math.sqrt(Math.max(0, k))) * Math.min(1, Math.max(0, 1 - k) * 2.4); } O.position.copy(b.p); O.rotation.set(i, i * 2 + b.l * .4, 0); O.scale.set(s, s * .85, s); O.updateMatrix(); dust.m.setMatrixAt(i, O.matrix); }); dust.m.instanceMatrix.needsUpdate = true; }

  let cut = null, press = 0; for (const [n, v] of [['pointerdown', 1], ['pointerup', 0], ['pointercancel', 0], ['pointerleave', 0]]) skip.addEventListener(n, () => press = v);
  const C = new T.Vector3(), L = new T.Vector3(), PL = { yaw: Math.PI / 2 - .53, pit: .345 }, ship = new T.Vector3();
  const fwd = (yaw, pit, out) => out.set(Math.cos(yaw) * Math.cos(pit), Math.sin(pit), -Math.sin(yaw) * Math.cos(pit));
  // put the ship and camera for one moment. Local numbers are ship axes at rest; `shake` rattles the camera
  function shot(c, l, fov, shake = 0, roll = 0) { const t = cut.t, s = cut.still ? shake * .2 : shake; cam.position.copy(c); cam.position.x += Math.sin(t * 61) * s; cam.position.y += Math.sin(t * 53 + 1) * s; cam.lookAt(l); cam.rotateZ(roll + Math.sin(t * 47) * s * .08); if (cam.fov !== fov) { cam.fov = fov; cam.updateProjectionMatrix(); } }
  const wide = f => cam.aspect < 1 ? Math.min(95, f * 1.45) : f, up = c => { c.y = Math.max(c.y, G.height(c.x, c.z) + .7); return c; };
  function put(dx, dy, dz, yaw, pit, roll = 0) { craft.fly(dx, dy, dz, yaw, pit, roll); ship.set(AT.x + dx, craft.base + dy, AT.z + dz); }
  let dance = null; const FLOOR = [.05, .52, -.15], CAMD = [-2.1, .75];
  // a tune of our own for the dance: kick, clap, and a cheeky bass line
  const beat = Array.from({ length: 28 }, (_, i) => [26.0 + i * .25, () => { if (i % 2 === 0) snd.tone(120, .16, .5, 'sine', 42, .001); if (i % 4 === 2) { snd.noise(.12, 2600, 1200, .35, 'bandpass', 1.2, .001); } snd.noise(.03, 9000, 7000, .07, 'highpass', 1, .001); const n = [98, 0, 98, 117, 0, 131, 117, 98][i % 8]; if (n) snd.tone(n, .20, .16, 'square', n); const m = [392, 0, 466, 0, 523, 466, 0, 392][i % 8]; if (m && i > 7) snd.tone(m, .14, .05, 'triangle', m); }]);
  const cues = [...beat, [.15, () => { snd.noise(1.6, 260, 700, .35, 'bandpass', 1.6); snd.tone(70, 1.6, .16, 'sawtooth', 95); }], [1.75, () => { snd.noise(.4, 1500, 80, .7); snd.tone(88, .5, .5, 'sine', 32); }], [2.0, () => snd.noise(.9, 6500, 1500, .2, 'highpass')],
    [2.7, () => snd.tone(520, .12, .06, 'triangle')], [3.1, () => snd.tone(660, .12, .06, 'triangle')], [3.5, () => snd.tone(780, .12, .06, 'triangle')], [3.9, () => { snd.tone(1040, .5, .07, 'triangle'); snd.tone(60, 6, .14, 'sine', 120); }],
    [5.7, () => { snd.noise(.5, 400, 1800, .4); snd.tone(60, .4, .3, 'sawtooth', 90); }], [6.4, () => { snd.noise(.5, 500, 2200, .4); }], [6.9, () => { snd.noise(8, 180, 900, .7, 'lowpass', 1, 1.2); snd.tone(48, 8, .3, 'sawtooth', 92, 1); snd.tone(190, 8, .05, 'sawtooth', 620, 1); }],
    [10.4, () => { snd.noise(1.2, 1600, 90, .8); snd.tone(75, 1.2, .5, 'sine', 30); }], [14.2, () => { snd.noise(4.5, 1600, 300, .8, 'bandpass', .8, .8); snd.tone(120, 4, .2, 'sawtooth', 60, .5); }], [18.2, () => { snd.noise(5, 700, 260, .5, 'bandpass', .8, 1); }], [22, () => { snd.noise(4.4, 900, 3800, .55, 'bandpass', .7, 1); }],
    [26 + DANCE, () => { [196, 294, 392, 587].forEach(f => snd.tone(f, 6, .055, 'triangle', f, 1.5)); }], [29.9 + DANCE, () => { snd.noise(2.6, 200, 5200, .7, 'bandpass', .8, 1.0); snd.tone(80, 2.4, .3, 'sawtooth', 420, .8); [392, 494, 587, 784].forEach(f => snd.tone(f, 3.2, .06, 'triangle', f, .6)); }]];
  function launch() {
    G.rides?.sweep(); G.save(); cut = { t: 0, still: matchMedia('(prefers-reduced-motion: reduce)').matches, hold: 0, em: 0, hid: null }; G.mode = 'cut'; G.input.fire = G.input.aim = false; G.pins = []; craft.scan.value.w = 0; focus = null; open = false; card.classList.remove('on'); line.classList.remove('on'); skip.hidden = false; G.cutCam = film; G.emit('launch');
  }
  function film(dt) {
    if (!cut || cut.over) return; const c = cut, was = c.t; c.t += dt; for (const [at, f] of cues) if (was < at && c.t >= at) f();
    c.hold = G.keys.Space || press ? c.hold + dt : 0; skip.style.setProperty('--k', clamp(c.hold) * 100 + '%'); if (c.hold >= 1 || c.t >= LAUNCH) return finish(); scene_(c.t, dt);
  }
  const hideAll = () => { if (!cut.hid) { cut.hid = scene.children.filter(o => o !== sky && o !== craft.g && o !== cam && !o.isLight && o.visible); for (const o of cut.hid) o.visible = false; for (const o of craft.g.children) if (o !== craft.body) o.visible = false; } };
  function scene_(t, dt) {
    const h = G.height, blow = (n, f) => { cut.em += dt * n; while (cut.em > 1) { cut.em--; f(); } }, R = Math.random, dark = Math.max(1 - ease(0, .35, t), ease(LAUNCH - 1.1, LAUNCH - .1, t)); let flash = 0;
    for (const s of [2.7, 5.4, 8.7, 13.2, 17.4, 21.9]) flash = Math.max(flash, 1 - Math.abs(t - s) / .10); flash = Math.max(flash, 1 - Math.abs(t - 25.9) / .55, 1 - Math.abs(t - 25.9 - DANCE) / .25);
    veil.style.background = t > 25 && t < 27 ? '#ffd9ee' : '#120818'; veil.style.opacity = Math.max(dark, t > 25 && t < 27 ? flash : flash * .8);
    if (t < 2.7) {                                                        // the door grinds shut and the daylight goes
      put(0, 0, 0, 0, 0); craft.set(1 - ease(.3, 1.75, t), 0); const j = t > 1.75 ? .03 * Math.exp(-(t - 1.75) * 6) : .002; shot(world([-.30 + t * .05, 2.0, .80 - t * .05], C), world([.10, 1.5, -1.8], L), wide(74), j);
    } else if (t < 5.4) {                                                 // lights come up across the cockpit
      const k = t - 2.7; craft.set(0, 0); craft.lit((k < .4 ? .25 : k < .8 ? .55 : k < 1.2 ? .85 : 1.25) * (k > 1.2 || Math.sin(t * 60) > -.4 ? 1 : .6)); shot(world([.70 + k * .12, 1.98, .62 - k * .08], C), world([2.7, 1.50, .28], L), wide(66), .002 + .004 * ease(1.5, 2.7, k));
    } else if (t < 8.7) {                                                 // engines catch: a cough, another, then a roar
      craft.seal(true); const k = t - 5.4, j = k < .3 ? 0 : k < .55 ? .35 : k < 1.0 ? .03 : k < 1.25 ? .5 : k < 1.5 ? .08 : lerp(.25, 1, ease(1.5, 2.7, k)); craft.jet = j; put(0, 0, 0, 0, 0, j * .006 * Math.sin(t * 50)); shot(up(world([-20.5 - k * .5, 2.2, -8.2 + k * .5], C)), world([-8, 2.5, -.6], L), wide(48), .012 + .05 * j);
      if (j > .1) blow(55 * j, () => puff(AT.x - 12 - R() * 8, AT.z + (R() - .4) * 9, -9 - R() * 14, (R() - .5) * 9, .8));
    } else if (t < 13.2) {                                                // on the runway, and she starts to roll
      const k = t - 8.7, u = 78 - 8.2 * k * k * .5, R0 = G.run, yaw = Math.atan2(R0.c, -R0.s), rat = .010 + .010 * k / 4.5, x = R0.x + R0.s * u, z = R0.z + R0.c * u; craft.jet = .8 + .3 * ease(0, 2, k); craft.lift = .30; put(x - AT.x, R0.y + .55 - craft.base + Math.sin(t * 43) * rat, z - AT.z, yaw, .012 + Math.sin(t * 37) * .003, Math.sin(t * 31) * rat * .3); const at = (a, b, h) => C.set(R0.x + R0.s * a + R0.c * b, R0.y + h, R0.z + R0.c * a - R0.s * b);
      if (k < 2.3) shot(up(at(u - 17 + k * 2, 12.5, 2.3)), L.copy(ship).setY(ship.y + 1.7), wide(52), .012 + .03 * ease(0, 1, k)); else shot(up(at(4, -13, 1.5)), L.copy(ship).setY(ship.y + 1.8), wide(50), .02 + .06 * ease(3, 4.4, k)); blow(70, () => puff(x + R0.s * (7 + R() * 9) + (R() - .5) * 8, z + R0.c * (7 + R() * 9) + (R() - .5) * 8, R0.s * (9 + R() * 14), R0.c * (9 + R() * 14), .85));
    } else if (t < 17.4) {                                                // from the far end, as she lifts off over your head
      const k = (t - 13.2) / 4.2, R0 = G.run, yaw = Math.atan2(R0.c, -R0.s), q = t - 13.2, u = -5 - 37 * q - 2.6 * q * q, air = ease(.16, .95, k), y = .55 + 58 * air * air; craft.jet = 1.15 + .2 * k; craft.lift = .3 * (1 - ease(.2, .5, k)); put(R0.x + R0.s * u - AT.x, R0.y + y - craft.base, R0.z + R0.c * u - AT.z, yaw, .34 * ease(.14, .5, k), .10 * Math.sin(k * 5)); shot(up(C.set(R0.x + R0.s * -98 + R0.c * 7, R0.y + 1.6, R0.z + R0.c * -98 - R0.s * 7)), L.copy(ship).setY(ship.y + 1.8), wide(lerp(38, 62, ease(.2, .6, k))), .02 + .12 * Math.sin(Math.min(1, k * 1.5) * 3.14)); if (k < .3) blow(50, () => puff(ship.x + R0.s * (7 + R() * 8) + (R() - .5) * 8, ship.z + R0.c * (7 + R() * 8) + (R() - .5) * 8, R0.s * 14, R0.c * 14, 1));
    } else if (t < 21.9) {                                                // past the floating city
      const k = (t - 17.4) / 4.5; craft.jet = 1.2; craft.lift = 0; put(lerp(-10, 8, k), lerp(74, 112, k), lerp(-75, -205, k), PL.yaw + .22 - .1 * k, .30, -.18 + .3 * k); shot(C.set(ship.x + lerp(17, 23, k), ship.y + lerp(-2, 4, k), ship.z - lerp(14, -4, k)), L.set(ship.x - 3, ship.y + 2.5, ship.z - 1), wide(58), .02);
    } else if (t < 25.9) {                                                // the desert falls away
      const k = (t - 21.9) / 4, q = k * k * .6 + k * .4; craft.jet = 1.35; put(lerp(40, 110, k), lerp(150, 620, q), lerp(-120, -250, k), PL.yaw, .80 - .1 * k, .10 * Math.sin(t * 1.3)); fwd(PL.yaw, .8, F); shot(C.copy(ship).addScaledVector(F, 13).add(V.set(7.5, 9, 3)), L.copy(ship).addScaledVector(F, -5), wide(62), .035 * (1 - k), .12);
    } else if (t < 25.9 + DANCE) {                                        // out of the pilot seat for one hard nae nae
      const k = t - 25.9; dance ??= dancer(); if (!dance.on) { dance.on = 1; craft.body.add(dance.g); dance.g.position.set(...FLOOR); } dance.g.visible = true; dance.pose(k); uSpace.value = 1; craft.jet = .6; craft.lift = 0; craft.set(0, 0); craft.lit(1.25); put(0, 900, 0, 0, 0, .02 * Math.sin(k * 1.4)); const z0 = ease(4.6, 5.0, k) * (1 - ease(6.6, 7, k)); hideAll(); world([FLOOR[0] + CAMD[0], FLOOR[1] + 1.45 - .1 * z0, FLOOR[2] + CAMD[1]], C); world([FLOOR[0], FLOOR[1] + 1.0 + .2 * z0, FLOOR[2]], L); C.y += 900; L.y += 900; shot(C, L, wide(lerp(62, 44, z0)), 0);
    } else {                                                              // stars, the ringed world, and home
      if (dance) dance.g.visible = false;
      hideAll();
      const k = t - 25.9 - DANCE, go = Math.pow(ease(3.6, 6.8, k), 3); uSpace.value = 1; craft.jet = .75 + .1 * Math.sin(t * 9) + 1.6 * ease(3.6, 4.6, k); craft.lift = 0; const yaw = PL.yaw + .02, pit = PL.pit - .13; fwd(yaw, pit, F); const d = 17 + k * 2.6 + go * 900; put(F.x * d, 900 + F.y * d, F.z * d, yaw, pit + .02, .16 * Math.sin(k * .55 + .4));
      C.set(AT.x, craft.base + 900, AT.z); C.x += 5.2 - k * .2; C.y += 6.0; C.z += 3.0; fwd(PL.yaw - .05, PL.pit - .115, F); shot(C, L.copy(C).addScaledVector(F, 50), wide(lerp(50, 44, ease(0, 5, k))), .012 + .05 * ease(3.6, 4.2, k) * (1 - go), .03);
    }
  }
  function finish() { if (cut.t < 26 + DANCE) { cut.t = 28 + DANCE; scene_(28 + DANCE, .016); } cut.over = true; veil.style.opacity = 0; skip.hidden = true; craft.jet = .8; G.won = true; try { document.exitPointerLock?.(); } catch { } G.emit('win'); }

  G.shelters.push(() => inside());
  return { launch, film: (t, dt = .033) => { if (!cut) launch(); cut.t = t; }, begin, update(dt) { mend(dt); look(dt); drawMarks(dt); flySparks(dt); flyDust(dt); heals(dt); } };
}
