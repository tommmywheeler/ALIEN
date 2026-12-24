// Inspecting and repairing the great ship: markers, the scan, the card that says what each system needs and where to
// look for it, the repair and what it gives you, and the launch that ends the game.
import * as T from 'three';
import { mat } from './ink.js';
import { RES, SHIP } from './data.js';
import { PLACES, CRASH } from './sites.js';
import * as Great from './mothership.js';

const clamp = v => Math.min(1, Math.max(0, v)), ease = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); }, lerp = (a, b, t) => a + (b - a) * t, R = Math.random;
const WAY = ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'], UP = new T.Vector3(0, 1, 0);
const FIX = 4.6, WAKE = 11;                                  // seconds a repair takes to watch; the reactor takes longer, because the whole ship wakes up
// what you are told when each repair is done. comms, nav and engine are finished off in `done`
const GAIN = {
  hull: 'The cargo bay is sealed. Shelter in it when a storm comes. Some spare parts slid out too.',
  life: 'Clean air and cold water. Stand here any time to heal and drink.',
  reactor: 'Look up. The great ship is awake.',
};

/* ---------- small shapes ---------- */
const plain = g => { const n = g.attributes.position.count; if (!g.attributes.aP) g.setAttribute('aP', new T.Float32BufferAttribute(new Float32Array(n * 4), 4)); if (!g.attributes.aId) g.setAttribute('aId', new T.Float32BufferAttribute(new Float32Array(n), 1)); return g; };
// many copies of one shape that fly about: sparks and billowing sand
function swarm(scene, geo, n, frag) { const m = new T.InstancedMesh(plain(geo), mat(frag), n); m.frustumCulled = false; m.visible = false; scene.add(m); return { m, n, i: 0, busy: 0, q: Array.from({ length: n }, () => ({ p: new T.Vector3(0, -99, 0), v: new T.Vector3(), l: 0, L: 1, s: 0, g: 0 })) }; }
// a lumpy ball, for billowing sand
function cloud() {
  const g = new T.IcosahedronGeometry(1, 4), p = g.attributes.position, n = g.attributes.normal, v = new T.Vector3(), a = new T.Vector3(), b = new T.Vector3(), e = new T.Vector3(), f = new T.Vector3();
  const lumps = Array.from({ length: 13 }, (_, i) => { const y = 1 - (i + .5) / 6.5, t = i * 2.4, r = Math.sqrt(1 - y * y); return new T.Vector3(Math.cos(t) * r, y, Math.sin(t) * r); });
  const push = d => { let m = -1; for (const q of lumps) m = Math.max(m, d.dot(q)); const k = Math.acos(Math.min(1, m)) / .62; return d.multiplyScalar(.70 + .42 * Math.sqrt(Math.max(0, 1 - k * k * .8))); };
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i).normalize(); e.set(.3, .9, .2).cross(v).normalize(); f.copy(v).cross(e);
    push(a.copy(v).addScaledVector(e, .03).normalize()); push(b.copy(v).addScaledVector(f, .03).normalize()); push(v); p.setXYZ(i, v.x, v.y, v.z);
    a.sub(v); b.sub(v); a.cross(b); if (a.dot(v) < 0) a.negate(); a.normalize(); n.setXYZ(i, a.x, a.y, a.z);
  }
  return g;
}

export function make(G) {
  const { me, cam, scene, craft, snd, $, great } = G, V = new T.Vector3(), W = new T.Vector3(), F = new T.Vector3(), O = new T.Object3D();
  const spot = id => Great.SPOTS[id], done = id => !!G.fixed[id], count = () => SHIP.reduce((a, p) => a + done(p.id), 0), all = () => count() === SHIP.length;
  const dist = (x, z) => Math.hypot(x - me.p.x, z - me.p.z), way = (x, z, ox = me.p.x, oz = me.p.z) => WAY[Math.round(Math.atan2(x - ox, -(z - oz)) / (Math.PI / 4) + 8) % 8];

  /* ---------- the shape of the great ship: read from the real thing, so nothing here depends on its numbers ---------- */
  const mid = new T.Vector3(), fw = new T.Vector3(1, 0, 0), sd = new T.Vector3(), hull = great.main || great.g, JOIN = .46; let hl = 200, hw = 40, foot = 0, top = 60, rest0y = 0;   // JOIN: how far into its launch the two halves are one ship again
  const jetSkin = (() => { let u = null; great.g.traverse(o => { if (o.material?.uniforms?.uGo && /if\(uGo</.test(o.material.fragmentShader) && !o.layers.isEnabled(1)) u ??= o; }); return u; })();   // the ship's own engine flames
  const kicked = [];                                         // the sand the ship itself throws up when it lifts
  const risen = k => { great.lift?.(k); return hull.position.y - rest0y; };
  function measure() {                                        // fw: tail to nose. sd: from the ship towards your pod. mid: its middle as it lies
    rest0y = hull.position.y; fw.set(1, 0, 0).applyQuaternion(hull.quaternion).setY(0).normalize(); sd.set(fw.z, 0, -fw.x); if ((CRASH.x - hull.position.x) * sd.x + (CRASH.z - hull.position.z) * sd.z < 0) sd.negate();
    const off = great.g.children.filter(o => o.isInstancedMesh && !o.visible), up = risen(JOIN), box = new T.Box3(), b = new T.Box3(), M = new T.Matrix4().makeBasis(fw, UP, V.crossVectors(fw, UP)).invert(), m = new T.Matrix4(); great.g.updateMatrixWorld(true);
    for (const part of great.main ? [great.main, great.bow] : [great.g]) part?.traverse(o => { if (!o.isMesh || o.isInstancedMesh || o === jetSkin) return; o.geometry.boundingBox || o.geometry.computeBoundingBox(); box.union(b.copy(o.geometry.boundingBox).applyMatrix4(m.multiplyMatrices(M, o.matrixWorld))); });
    if (!kicked.length) kicked.push(...off.filter(o => o.visible)); great.lift?.(0); great.g.updateMatrixWorld(true); const s = box.getSize(W); hl = s.x / 2; hw = Math.min(s.z / 2, 60); box.getCenter(mid).applyMatrix4(M.invert()); mid.y = hull.position.y; foot = G.height(mid.x, mid.z); top = Math.min(box.max.y - up, foot + 75);
  }
  // the damage in front of each spot, and where its marker floats: a little nearer to you
  const aim = {}, damage = id => { const s = spot(id), a = aim[id]; if (a && a.s === s && a.x === s.x) return a.p; const y = s.y ?? G.ground(s.x, s.z), l = s.look, p = l && typeof l === 'object' ? new T.Vector3(l.x, l.y, l.z) : new T.Vector3(s.x + s.to[0] * 7, y + (l ?? 3.4), s.z + s.to[1] * 7), d = Math.hypot(p.x - s.x, p.z - s.z); aim[id] = { s, x: s.x, p, eye: p.clone().add(V.set(-s.to[0], 0, -s.to[1]).multiplyScalar(Math.min(2.5, d * .3))) }; return p; };
  const eye = id => (damage(id), aim[id].eye);

  /* ---------- markers: amber and pulsing = broken, white = you have the parts, cyan tick = fixed ---------- */
  const mg = new T.PlaneGeometry(2, 2); mg.setAttribute('aP', new T.Float32BufferAttribute([-1, 1, 0, 0, 1, 1, 0, 0, -1, -1, 0, 0, 1, -1, 0, 0], 4)); const state = new T.InstancedBufferAttribute(new Float32Array(SHIP.length), 1); mg.setAttribute('aId', state);
  const marks = new T.InstancedMesh(mg, mat(`void main(){ vec2 p=vP.xy*1.5; float s=floor(vId+.5), d=abs(p.x)+abs(p.y), r=fract(uTime*.8); vec3 ink=vec3(.10,.055,.15), a=s<.5?vec3(1.,.66,.16):s<1.5?vec3(1.):vec3(.37,.95,.95), c;
    if(d>1.){ if(s>1.5||abs(d-1.-r*.45)>.045*(1.-r)) discard; c=a; }
    else { c=d>.80?a:d>.72?ink:s<.5?mix(vec3(.30,.17,.24),a,.25+.25*sin(uTime*4.)):s<1.5?a:vec3(.10,.26,.36); float g; if(s<.5) g=max(step(abs(p.x),.075+.03*step(0.,p.y))*step(-.12,p.y)*step(p.y,.46),step(abs(p.x),.09)*step(abs(p.y+.32),.09)); else if(s<1.5) g=max(step(abs(p.x),.10)*step(abs(p.y),.40),step(abs(p.y),.10)*step(abs(p.x),.40)); else { vec2 q=p-vec2(-.10,-.24); g=max(step(abs(q.x+q.y),.12)*step(abs(q.x-q.y+.18),.30),step(abs(q.x*1.2-q.y),.13)*step(-.05,q.x)*step(q.x,.46)); }
      c=mix(c,s<1.5&&s>.5?ink:s<.5?vec3(1.,.93,.75):a,g); }
    put(c,vec3(0.),vZ,.93,0.); }`), SHIP.length); marks.frustumCulled = false; marks.renderOrder = 3; scene.add(marks);
  const pop = SHIP.map(() => 0);
  function drawMarks(dt) {
    const show = G.mode === 'play' && !G.dead; let any = false;
    SHIP.forEach((p, i) => {
      const s = spot(p.id), near = Math.hypot(s.x - cam.position.x, s.z - cam.position.z), want = show && anim?.id !== p.id && near < (done(p.id) ? 40 : 90) ? 1 : 0, tag = tags[i]; pop[i] += (want - pop[i]) * (1 - Math.exp(-dt * 9));
      if (pop[i] < .02) { O.scale.setScalar(0); O.position.set(0, -99, 0); if (!tag.hidden) tag.hidden = true; }
      else {
        any = true; const e = eye(p.id), d = e.distanceTo(cam.position); state.array[i] = (done(p.id) ? 2 : G.has(p.needs) ? 1 : 0) - i * .13; const size = pop[i] * Math.min(1.5, Math.max(.26, d * .034)) * (focus?.id === p.id ? .8 : 1);
        O.position.copy(e); O.position.y += Math.sin(G.U.uTime.value * 1.7 + i) * .1; O.quaternion.copy(cam.quaternion); O.scale.setScalar(size);
        const name = near < 34 && focus?.id !== p.id && show; if (name) { V.copy(O.position).project(cam); const on = V.z < 1 && Math.abs(V.x) < 1.1; tag.hidden = !on; if (on) tag.style.transform = `translate(${((V.x + 1) / 2 * innerWidth).toFixed(1)}px,${((1 - V.y) / 2 * innerHeight + size / d * innerHeight * .95 + 4).toFixed(1)}px) translateX(-50%)`; } else if (!tag.hidden) tag.hidden = true;
      }
      O.updateMatrix(); marks.setMatrixAt(i, O.matrix);
    });
    marks.visible = any; if (any) marks.instanceMatrix.needsUpdate = state.needsUpdate = true;
  }

  const scan = (p, r = 0) => great.scan?.value.set(p?.x || 0, p?.y || 0, p?.z || 0, r), scanAt = k => { if (great.scanK) great.scanK.value = k; };   // the hull's own shader draws the sweep

  /* ---------- where to look for something. Never names a place the player has not found ---------- */
  const found = k => PLACES.filter(p => G.finds[p.id] && k.includes(p.kind)), unfound = k => PLACES.filter(p => !G.finds[p.id] && k.includes(p.kind)), near = l => l.reduce((a, b) => !a || dist(b.x, b.z) < dist(a.x, a.z) ? b : a, null);
  const nextTown = () => near(unfound(['town'])) || near(unfound(['ruin'])), named = p => { const d = Math.round(dist(p.x, p.z) / 10) * 10; return { n: p.name, x: p.x, z: p.z, t: d < p.r ? `${p.name}, right where you are.` : `${p.name}, ${d} m ${way(p.x, p.z)}.` }; };
  const holds = (p, r) => (G.wrecks?.list || []).some((w, i) => { const o = G.wrecks.solids?.[i]; return o && Math.hypot(o.x - p.x, o.z - p.z) < p.r + 60 && w.userData.parts?.some(q => q.resource === r && !q.gone && !q.stripped); });
  function onward(first) {                                    // a nudge towards somewhere new
    const t = nextTown(), signs = Object.values(G.finds).some(f => f.kind === 'sign'); if (!t) return first; const w = way(t.x, t.z);
    return found(['town', 'ruin']).length ? `${first} Older tracks lead ${w}.` : signs ? `Old wires in the sand run ${w}. Follow them.` : `${first} Try heading ${w}.`;
  }
  function where(r) {
    const ring = RES[r].ring;
    if (ring === 'base') return { t: G.flags.built_garden ? 'Pick it from your grow bed.' : G.bag.seed ? 'Build a grow bed at your camp. You have a seed pod for it.' : 'Grow it in a grow bed. You need a seed pod first, from an old town.' };
    if ((ring === 'wreck' || r === 'cable') && (G.flags.scraps || 0) < 14) return { t: 'Scraps are still lying round the wreck.' };
    const city = near(found(['city'])); if (ring === 'city') { if (city) return named(city); const c = unfound(['city'])[0]; return { t: c && found(['town']).length ? `Not in the towns. Their old road runs ${way(c.x, c.z)}, to somewhere much bigger.` : 'Nothing close by was built this well. Find where the old wires lead first.' }; }
    const seen = found(['town', 'ruin', 'city']), best = near(seen.filter(p => holds(p, r))) || near(seen); if (best) return named(best);
    return { t: onward(ring === 'signs' ? 'There is more out in the sand.' : ring === 'wreck' ? 'Broken machines have it.' : 'Not from this ship. Somebody lived out here once.') };
  }
  // what to fix next: anything you can pay for, else whatever you are closest to finishing
  function next() { let best = null, bv = -1; for (const p of SHIP) { if (done(p.id)) continue; const n = Object.entries(p.needs), need = n.reduce((a, [, k]) => a + k, 0), have = n.reduce((a, [r, k]) => a + Math.min(k, G.bag[r]), 0), v = G.has(p.needs) ? 2 : have / need; if (v > bv + .001) { bv = v; best = { p, need, have, ok: v === 2 }; } } return best; }

  /* ---------- the card ---------- */
  $('extra').insertAdjacentHTML('beforeend', `<style>
#fixcard{position:fixed;left:0;top:0;width:min(340px,88vw);padding:12px 14px;background:#2c1f44f2;border:2px solid var(--ink);border-left:5px solid var(--c,#ffab2a);opacity:0;visibility:hidden;pointer-events:none;transition:opacity .18s;z-index:2}
#fixcard.on{opacity:1;visibility:visible}#fixcard h2{font-size:26px;margin:0 0 2px}#fixcard p{margin:0 0 8px;line-height:1.2}#fixcard ul{margin:0 0 8px}#fixcard li{padding:5px 0;border-top:2px solid var(--ink)}#fixcard li>b{float:right}#fixcard .ok{color:#a8f0c0}#fixcard .no{color:#ffb0a0}#fixcard small{display:block;font-size:16px;color:var(--text);padding-left:19px;line-height:1.18}
#fixcard svg{display:block;width:100%;margin:0 0 6px;background:#1f1230;border:2px solid var(--ink)}#fixcard .nx{margin:0;color:var(--gold)}#fixcard button{width:100%;min-height:38px;margin:0 0 8px;font-size:17px;pointer-events:auto}
#fixline{position:fixed;left:0;top:0;height:3px;background:var(--gold);transform-origin:0 50%;opacity:0;pointer-events:none;z-index:1}#fixline.on{opacity:.9}
.fixtag{position:fixed;left:0;top:0;pointer-events:none;white-space:nowrap;font-size:17px;text-shadow:0 0 3px var(--ink),0 1px 2px var(--ink),0 0 8px var(--ink)}
#fixsay{position:fixed;left:50%;bottom:17%;width:min(560px,86vw);transform:translate(-50%,8px);text-align:center;font-size:21px;line-height:1.2;opacity:0;transition:.35s;pointer-events:none;text-shadow:0 0 3px var(--ink),0 1px 2px var(--ink),0 0 8px var(--ink)}#fixsay.on{opacity:1;transform:translate(-50%,0)}#fixsay b{display:block;font-size:30px;font-weight:800;color:var(--cyan)}
#fly{position:fixed;inset:0;background:#120818;opacity:0;pointer-events:none;z-index:3}#flyskip{position:fixed;left:50%;bottom:22px;transform:translateX(-50%);padding:6px 14px;border:2px solid var(--ink);background:linear-gradient(90deg,#b8862a var(--k,0%),#3a2a55 var(--k,0%));font-size:17px;z-index:4;touch-action:none}
</style>${SHIP.map(p => `<div class="fixtag" hidden>${p.name}</div>`).join('')}<div id="fixcard" role="status"></div><div id="fixline"></div><div id="fixsay" role="status"></div><div id="fly"></div><div id="flyskip" hidden>${G.TOUCH ? 'Hold here to skip' : 'Hold Space to skip'}</div>`);
  const tags = [...document.querySelectorAll('.fixtag')], card = $('fixcard'), line = $('fixline'), said = $('fixsay'), veil = $('fly'), skip = $('flyskip'), pos = { x: 0, y: 0, fresh: true }; let html = '', target = null, cardT = 0, sayT = 0;
  const say = (a, b, t = 7) => { said.innerHTML = `<b>${a}</b>${b}`; said.classList.add('on'); sayT = t; };
  measure();
  // the great ship from the side, as you see it from your pod: nose left, tail sunk in the sand
  const HIGH = { hull: 60, comms: 22, life: 55, nav: 40, reactor: 57, engine: 52 };
  function diagram(cur) {
    const dots = SHIP.map(p => { const s = spot(p.id), f = clamp(((s.x - mid.x) * fw.x + (s.z - mid.z) * fw.z) / hl * .5 + .5), x = lerp(280, 34, f).toFixed(0), y = HIGH[p.id], c = done(p.id) ? '#5fe6ea' : G.has(p.needs) ? '#ffffff' : '#ffab2a', on = p.id === cur; return `${p.id === 'comms' ? `<path d="M${x} ${y}V46" stroke="#a58fd0" stroke-width="3"/>` : ''}${on ? `<circle cx="${x}" cy="${y}" r="11" fill="none" stroke="${c}" stroke-width="2"/>` : ''}<path d="M${x} ${y - 7}l7 7-7 7-7-7z" fill="${done(p.id) || on ? c : '#2c1f44'}" stroke="${c}" stroke-width="2.5"/>`; }).join(''), lit = done('reactor') ? '#ffd76a' : '#33234f';
    return `<svg viewBox="0 0 312 92" role="img" aria-label="${count()} of ${SHIP.length} systems fixed"><path d="M6 58 26 41 66 34 74 24H98L106 35 190 40 236 33H286L302 42V74L250 80H70L24 72Z" fill="#6a5596" stroke="#120818" stroke-width="2.5"/><path d="M6 58 26 41 66 34 74 24H98L106 35 190 40 236 33H286L302 42V48L190 50 60 48Z" fill="#8b76b8"/><path d="M150 38l-9 13 7 6-9 20h23l-5-16 7-9-5-13z" fill="#1f1230"/><path d="M62 53H128M176 55H262" stroke="${lit}" stroke-width="4" stroke-dasharray="6 4"/><path d="M0 92V74Q50 64 108 73T214 72 312 64V92Z" fill="#d0647c" stroke="#120818" stroke-width="2"/>${dots}</svg>`;
  }
  function write() {
    const p = focus, ok = G.has(p.needs), n = count(), nx = next(); card.style.setProperty('--c', done(p.id) ? '#5fe6ea' : ok ? '#ffffff' : '#ffab2a'); target = null; let h = `<h2>${p.name}</h2>`;
    if (done(p.id)) h += `<p class="ok">${{ hull: 'Sealed. The cargo bay keeps storms out.', comms: 'Working, and listening.', life: 'Working. Stand here to heal and drink.', nav: 'Working. It knows the way home.', reactor: 'Running. The whole ship has power.', engine: 'Working. The drive ring is ready.' }[p.id]}</p>`; else {
      h += `<p>${p.why}</p><ul>` + Object.entries(p.needs).map(([r, k]) => { const have = G.bag[r], w = have < k ? where(r) : null; if (w?.n && !target) target = w; return `<li class="${w ? 'no' : 'ok'}"><b>${Math.min(have, 99)} of ${k}</b><i class="r-${r}"></i>${RES[r].name}${w ? `<small>${w.t}</small>` : ''}</li>`; }).join('') + '</ul>';
      if (ok) h += `<p class="ok">You have everything. Hold E to repair it.</p>`; else if (target) h += `<button id="fixtrack">${tracking(target) ? 'Stop tracking' : 'Track'} ${target.n}${G.TOUCH ? '' : ' (T)'}</button>`;
    }
    h += diagram(p.id) + `<p>${n} of ${SHIP.length} systems fixed</p>`;
    if (!nx) h += `<p class="nx">${p.id === 'nav' ? 'Everything works. Hold E to launch.' : 'Everything works. Go to the bridge to launch.'}</p>`; else if (nx.p.id !== p.id) h += `<p class="nx">Fix next: ${nx.p.name}. ${nx.ok ? 'You have everything for it.' : nx.have ? `You have ${nx.have} of its ${nx.need} parts.` : 'Its parts are the easiest to find.'}</p>`; else if (!nx.ok) h += `<p class="nx">This is the best one to fix next.</p>`;
    if (h !== html) { html = h; card.innerHTML = h; const b = $('fixtrack'); if (b) b.onclick = track; }
  }
  const tracking = t => (G.pins || []).some(p => p.fix && p.x === t.x && p.z === t.z);
  function track() { if (!target) return; const on = tracking(target); G.pins = (G.pins || []).filter(p => !p.fix); if (!on) G.pins.push({ n: target.n, x: target.x, z: target.z, c: 'goal', fix: 1 }); snd.tone(880, .09, .05, 'triangle', on ? 660 : 1180); G.toast(on ? 'Stopped tracking' : `Tracking ${target.n}`); html = ''; write(); }
  G.on('key', c => { if (c === 'KeyT' && G.mode === 'play' && focus && target && open) track(); });

  /* ---------- walking up to a system: scan it, then open the card ---------- */
  let focus = null, stare = 0, open = false, scanT = -1, scanLen = 1; const known = {};
  function look(dt) {
    cam.getWorldDirection(F); let best = null, bv = -1;
    if (G.mode === 'play' && !G.dead && !G.mount && !anim) for (const p of SHIP) { const s = spot(p.id), d = dist(s.x, s.z); if (d > (focus === p ? 11 : 8)) continue; V.copy(eye(p.id)).sub(cam.position); const k = (V.x * F.x + V.z * F.z) / (Math.hypot(V.x, V.z) * Math.hypot(F.x, F.z) || 1); if (k < (focus === p ? .4 : .6)) continue; const v = k - d * .03; if (v > bv) { bv = v; best = p; } }
    if (best !== focus) { focus = best; stare = 0; open = false; scanT = -1; scan(); pos.fresh = true; }
    if (focus && !open && !(sayT > 0 && focus.id === last)) { stare += dt; if (scanT < 0 && stare > .15) { scan(damage(focus.id), 11); scanAt(0); scanT = 0; scanLen = known[focus.id] ? .6 : 1.5; snd.tone(420, scanLen, .035, 'sine', 1500); snd.noise(scanLen, 2400, 5200, .045, 'bandpass', 5); } }
    if (scanT >= 0) { scanT += dt; scanAt(clamp(scanT / scanLen)); if (scanT >= scanLen) { scanT = -1; scan(); open = true; cardT = sayT = 0; said.classList.remove('on'); known[focus.id] = 1; snd.tone(990, .10, .05, 'triangle'); if (!G.flags.scanned) G.flags.scanned = 1; } }
    const on = open && !!focus; card.classList.toggle('on', on); line.classList.toggle('on', on); if (!on) return;
    if ((cardT -= dt) <= 0) { cardT = .3; write(); }
    V.copy(eye(focus.id)).project(cam); const px = (V.x + 1) / 2 * innerWidth, py = (1 - V.y) / 2 * innerHeight, w = card.offsetWidth, h = card.offsetHeight, right = innerWidth < 640 || px < innerWidth * .56, gap = innerWidth < 900 ? 0 : 175, X = Math.max(10, Math.min(innerWidth - w - 12, right ? Math.max(px + 90, innerWidth / 2 + gap) : Math.min(px - 90, innerWidth / 2 - gap) - w)), Y = Math.max(70, Math.min(innerHeight - h - 12, py - h * .4)), k = pos.fresh ? 1 : 1 - Math.exp(-dt * 12); pos.fresh = false; pos.x += (X - pos.x) * k; pos.y += (Y - pos.y) * k;
    card.style.transform = `translate(${pos.x.toFixed(1)}px,${pos.y.toFixed(1)}px)`; const ex = right ? pos.x : pos.x + w, ey = Math.max(pos.y + 14, Math.min(pos.y + h - 14, py)), sx = px + (right ? 20 : -20), over = right ? ex > sx : ex < sx; line.style.width = (over ? Math.hypot(ex - sx, ey - py) : 0) + 'px'; line.style.transform = `translate(${sx}px,${py}px) rotate(${Math.atan2(ey - py, ex - sx)}rad)`;
  }

  /* ---------- the repair ---------- */
  const sparks = swarm(scene, new T.TetrahedronGeometry(1), 190, `void main(){ put(mix(vec3(1.,.55,.15),vec3(1.,.96,.72),step(.5,fract(vId*3.7))),vec3(0.),vZ,-1.,0.); }`), AX = new T.Vector3(1, 0, 0);
  function spark(p, n, v, big = 1) { sparks.busy = 1.6; while (n--) { const b = sparks.q[sparks.i = (sparks.i + 1) % sparks.n], a = R() * 6.283, u = R() * 2 - .6; b.p.copy(p); b.v.set(Math.cos(a), u, Math.sin(a)).multiplyScalar(v * (.3 + R())); b.l = b.L = .35 + R() * .8; b.s = (.006 + R() * .012) * big; } }
  function flySparks(dt) { sparks.m.visible = (sparks.busy -= dt) > 0; if (!sparks.m.visible) return; sparks.q.forEach((b, i) => { if (b.l > 0) { b.l -= dt; b.v.y -= 9 * dt; b.p.addScaledVector(b.v, dt); } const s = b.l > 0 ? b.s * Math.min(1, b.l * 5) : 0; O.position.copy(b.p); O.quaternion.setFromUnitVectors(AX, V.copy(b.v).normalize()); O.scale.set(s * 9, s, s); O.updateMatrix(); sparks.m.setMatrixAt(i, O.matrix); }); sparks.m.instanceMatrix.needsUpdate = true; }
  const HITS = [.7, 1.35, 1.9, 2.6, 3.1, 3.75], shown = {}; let anim = null, last = null;
  const show = (id, k) => { if (shown[id] === k) return; shown[id] = k; great.set?.(id, k); };
  // a point on the damage, pulled a little towards the player so sparks are never inside the hull
  const onHull = (id, w, out) => { const d = damage(id), s = spot(id); out.set(d.x + (R() - .5) * w * Math.abs(s.to[1]), Math.max(d.y + (R() - .45) * w * .7, G.height(d.x, d.z) + .4), d.z + (R() - .5) * w * Math.abs(s.to[0])); return out.addScaledVector(W.copy(cam.position).sub(out).normalize(), .8); };
  function begin(p) {
    if (done(p.id) || anim || !G.spend(p.needs)) return; G.fixed[p.id] = 1; anim = { id: p.id, p, t: 0, i: 0, tick: 0, beep: 0, len: p.id === 'reactor' ? WAKE : FIX }; scanT = -1; scan();
    snd.noise(.5, 500, 2600, .16, 'bandpass', 1.2); snd.tone(150, .5, .09, 'sawtooth', 300); G.emit('fixed', p.id); G.pins = (G.pins || []).filter(q => !q.fix); G.save();
  }
  function mend(dt) {
    if (anim) {
      const a = anim, was = a.t, wake = a.id === 'reactor'; a.t += dt; const work = clamp(a.t / FIX), P = work - .06 * Math.sin(work * 6.283 * 3) / 3; show(a.id, wake ? P * .7 + .3 * clamp((a.t - 5.2) / (WAKE - 5.8)) : ease(0, 1, P));
      while (a.i < HITS.length && a.t >= HITS[a.i]) { onHull(a.id, 5, V); spark(V.clone(), 20, 4.4, 1.6); G.fx(V.x, V.y, V.z, 6, .8, 1); const f = .7 + (a.i++ * 7 % 5) * .11; snd.noise(.2, 2600 * f, 200, .30, 'lowpass', 2); snd.tone(150 * f, .4, .15, 'triangle', 52); snd.tone(960 * f, .2, .022, 'square', 700 * f); }
      if ((a.tick -= dt) < 0 && a.t < 4) { a.tick = .1; spark(onHull(a.id, 7, V).clone(), 5, 2.4, 1.2); snd.noise(.07, 6500, 3200, .045, 'highpass'); }
      if (a.t >= FIX && was < FIX) { spark(eye(a.id), 34, 5, 1.6); [392, 523, 659, 784].forEach((f, i) => setTimeout(() => snd.tone(f, .5, .07, 'triangle'), i * 95)); if (!wake) finishFix(a.p); else { snd.tone(34, 7, .4, 'sine', 62, 2); snd.tone(68, 7, .14, 'sawtooth', 124, 3); } }
      if (wake && a.t > 5 && a.t < WAKE - 1 && (a.beep -= dt) < 0) { a.beep = .16; snd.tone(330 * 2 ** (Math.floor((a.t - 5) / 5 * 12) / 12), .3, .035, 'triangle'); G.fx(me.p.x + (R() - .5) * 26, me.p.y + 3 + R() * 5, me.p.z + (R() - .5) * 26, 5, 2, .4); }   // a note for every deck, and dust shaken loose
      if (a.t >= a.len) { anim = null; if (wake) { [196, 294, 392, 587].forEach(f => snd.tone(f, 4, .06, 'triangle', f, .4)); finishFix(a.p); } }
    }
    for (const p of SHIP) if (anim?.id !== p.id) show(p.id, done(p.id) ? 1 : 0);           // also puts everything right after loading a save
  }
  // what a repair gives you
  function finishFix(p) {
    last = p.id; let t = GAIN[p.id]; const s = spot(p.id);
    if (p.id === 'hull') { const x = me.p.x + (s.x - me.p.x) * .3 - s.to[0] * 1.5, z = me.p.z + (s.z - me.p.z) * .3 - s.to[1] * 1.5; G.drop?.('plate', x, z, 6); G.drop?.('cable', x, z, 4); }
    if (p.id === 'comms') { const n = nextTown() || unfound(['city'])[0]; if (n) { G.flags.signal = n.id; t = `It hears something. A faint signal, ${way(n.x, n.z)} of here. Follow it on your compass.`; } else t = 'It hears the wind, and every place you have already been.'; [660, 660, 880].forEach((f, i) => setTimeout(() => snd.tone(f, .22, .06, 'sine'), 700 + i * 330)); }
    if (p.id === 'nav') { const n = unfound(['town', 'ruin', 'city']).length; t = n ? `It knows the way home. ${n === 1 ? 'The last place' : 'Every place'} you have not found is on your compass now.` : 'It knows the way home.'; }
    if (p.id === 'engine') t = 'The great drive ring turns again. It can lift the whole ship.';
    say(`${p.name} repaired`, all() ? `${t} Everything works. Go to the bridge to launch.` : `${t} ${count()} of ${SHIP.length} fixed.`, all() ? 10 : 7.5); pinT = 0; G.save();
  }
  const far = { x: 1e6, z: 1e6 };
  G.use({ pos: () => focus && open && !done(focus.id) ? me.p : far, r: 1, face: false, hold: 1, label: () => focus && G.has(focus.needs) && !anim ? `repair the ${focus.name.toLowerCase()}` : '', act: () => begin(focus) });
  G.use({ pos: () => spot('nav'), r: 5, face: false, hold: 1.4, label: () => all() && !anim ? 'launch the great ship' : '', act: launch });
  G.shelters.push((x, z) => done('hull') && Math.hypot(x - Great.BAY.x, z - Great.BAY.z) < (Great.BAY.r || 17));

  // places the ship has told you about, kept on the compass until you find them
  let pinT = 0; function pins(dt) {
    if ((pinT -= dt) > 0) return; pinT = .5; const want = []; if (done('nav')) for (const p of unfound(['town', 'ruin', 'city'])) want.push(p); else if (G.flags.signal && !G.finds[G.flags.signal]) want.push(PLACES.find(p => p.id === G.flags.signal));
    const mine = want.filter(Boolean).map(p => ({ n: p.kind === 'city' ? 'Something huge' : done('nav') ? 'Old town' : 'Faint signal', x: p.x, z: p.z, c: 'goal', heard: p.id })); if (all() && !cut) mine.push({ n: 'Bridge', x: spot('nav').x, z: spot('nav').z, c: 'goal', heard: 'bridge' });
    const had = (G.pins || []).filter(p => p.heard); if (had.map(p => p.heard + p.n).join() !== mine.map(p => p.heard + p.n).join()) G.pins = [...(G.pins || []).filter(p => !p.heard), ...mine];
  }
  let hum = 0, told = false; function working(dt) {           // life support heals, the mast hums
    if (anim || G.dead || G.won || G.mode === 'cut') return; const L = spot('life'), M = spot('comms'), by = done('life') && dist(L.x, L.z) < 13;
    if (by) { if (!told && (G.hp < G.maxHp - 5 || G.water < .9)) { told = true; G.toast('Life support is healing you and filling your water'); } G.hp = Math.min(G.maxHp, G.hp + 5 * dt); G.water = Math.min(1, G.water + .03 * dt); }
    if ((hum -= dt) < 0) { hum = 2.4; if (by) { snd.tone(98, 2.6, .022, 'sine', 98); snd.tone(147, 2.6, .014, 'sine', 148); } const d = dist(M.x, M.z); if (done('comms') && d < 34) { const v = .02 * (1 - d / 34); snd.tone(220, 2.6, v, 'sine', 222); snd.tone(1320, .09, v * .7, 'sine'); } }
  }

  /* ---------- where you have been, so the ending can fly over your own tracks ---------- */
  let trail = [];                                             // x, z in turn, about every 10 m; NaN-free breaks are just long gaps
  G.saves.trail = { get: () => trail, set: d => { trail = Array.isArray(d) ? d : []; } };
  function step() { if (G.mode !== 'play' || G.dead) return; const n = trail.length, x = Math.round(me.p.x), z = Math.round(me.p.z); if (n && Math.hypot(x - trail[n - 2], z - trail[n - 1]) < 10) return; trail.push(x, z); if (trail.length > 3600) { const t = []; for (let i = 0; i < 1800; i += 4) t.push(trail[i], trail[i + 1]); trail = t.concat(trail.slice(1800)); } }
  function tracks() {                                         // a ribbon laid on the dunes
    const P = [], A = []; for (let i = 2; i < trail.length; i += 2) { const x0 = trail[i - 2], z0 = trail[i - 1], x1 = trail[i], z1 = trail[i + 1], d = Math.hypot(x1 - x0, z1 - z0); if (d > 60 || d < 1 || Math.hypot(x1 - home.x, z1 - home.z) > 900) continue; const n = Math.ceil(d / 4), wx = -(z1 - z0) / d * 3, wz = (x1 - x0) / d * 3; for (let j = 0; j < n; j++) { const q = [j / n, (j + 1) / n].flatMap(t => [-1, 1].map(s => { const x = lerp(x0, x1, t) + wx * s, z = lerp(z0, z1, t) + wz * s; return [x, G.height(x, z) + .5, z, s]; })); for (const k of [0, 1, 2, 2, 1, 3]) { P.push(q[k][0], q[k][1], q[k][2]); A.push(q[k][3], 0, 0, 0); } } }
    if (!P.length) return null; const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(P.map((_, i) => +(i % 3 === 1)), 3)); g.setAttribute('aP', new T.Float32BufferAttribute(A, 4));
    const m = new T.Mesh(plain(g), mat(`void main(){ if(abs(abs(vP.x)-.62)>.26) discard; float hz=1.-exp(-pow(vZ/900.,1.4)); put(mix(vec3(.45,.19,.36),vec3(.88,.58,.80),hz),vec3(0.),vZ,-1.,hz); }`, {}, { polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -40 })); m.frustumCulled = false; scene.add(m); return m;
  }

  /* ---------- the launch ---------- */
  // the sky learns to turn into space: stars, and the desert planet curving away below
  const uSpace = { value: 0 }, sky = scene.children.find(o => o.renderOrder === 9 && o.material?.uniforms?.uP);
  if (sky) { const m = sky.material; m.uniforms.uSpace = uSpace; m.fragmentShader = m.fragmentShader.replace('uniform vec3 uP, uR;', 'uniform vec3 uP, uR; uniform float uSpace;').replace('const float R=.198;', `if(uSpace>0.){ vec3 k=mix(vec3(.13,.07,.24),vec3(.05,.025,.12),smoothstep(-.1,.7,y)); k=mix(k,vec3(.30,.14,.40),smoothstep(.52,.80,fb2(vec2(az*2.+y*2.,y*5.-az)))*.7);
        for(int i=0;i<2;i++){ float q=i==0?38.:85.; vec3 g=v*q, id=floor(g), f=fract(g)-.5; float h=h3(id+7.); vec3 o=(vec3(h3(id+1.),h3(id+2.),h3(id+3.))-.5)*.6; float d=length(f-o), w=(i==0?.17:.12)*(.35+.65*fract(h*91.)); k=mix(k,mix(vec3(1.,.95,.85),vec3(.70,.90,1.),fract(h*37.)),step(h,i==0?.13:.11)*(1.-smoothstep(w*.6,w,d))); }
        vec3 b=normalize(vec3(.183,-.932,-.313)); float e=acos(clamp(dot(v,b),-1.,1.))-1.12; if(e<0.){ vec2 q=vec2(az*9.,e*60.); float w=n2(q*vec2(1.,.35)); k=mix(vec3(.93,.46,.46),vec3(.70,.28,.44),smoothstep(.45,.55,fract(e*26.+w*1.6+az*1.5))); k=mix(k,vec3(1.,.78,.48),smoothstep(.62,.66,n2(q*vec2(.6,.2)+5.))); k=mix(k,vec3(.99,.72,.80),smoothstep(-.09,0.,e)*.8); } else k=mix(k,vec3(1.,.66,.86),(1.-smoothstep(0.,.075,e))*.75+step(e,.007)*.25);
        c=mix(c,k,uSpace); }
      const float R=.198;`).replace('smoothstep(.05,.26,y)', 'max(smoothstep(.05,.26,y),uSpace)').replaceAll('smoothstep(.0,.26,y)', 'max(smoothstep(.0,.26,y),uSpace)'); m.needsUpdate = true; }

  const dust = swarm(scene, cloud(), 300, `void main(){ vec3 n=normalize(vN); vec3 p=vR*3.8+vId*3.; float q=n3(p+vec3(0.,-uTime*.5,0.)), q2=n3(p*3.+vec3(0.,-uTime*.8,0.)); if(abs(dot(n,normalize(cameraPosition-vW)))<.16+.28*q2) discard; float l=dot(n,uSun)*.6+n.y*.35+(q-.5)*.8+(q2-.5)*.3; vec3 c=mix(vec3(.70,.33,.48),vec3(.89,.45,.50),smoothstep(-.12,-.02,l)); c=mix(c,vec3(.98,.60,.53),smoothstep(.30,.38,l)); c=mix(c,vec3(1.,.76,.60),smoothstep(.72,.78,l)); float hz=1.-exp(-pow(vZ/700.,1.3)); put(mix(c,vec3(.88,.58,.80),hz),vec3(0.,0.,.3),vZ,-1.,hz); }`);
  // g = how hard it falls: 0 for billowing dust, more for sand pouring off the hull
  function puff(x, y, z, vx, vy, vz, s, l, g = 0) { const b = dust.q[dust.i = (dust.i + 1) % dust.n]; b.p.set(x, y, z); b.v.set(vx, vy, vz); b.l = b.L = l * (.7 + R() * .6); b.s = s * (.6 + R() * .8); b.g = g; }
  function flyDust(dt) { dust.m.visible = !!cut && cut.t < CUTS.over; if (!dust.m.visible) return; dust.q.forEach((b, i) => { let s = 0; if (b.l > 0) { b.l -= dt; b.v.multiplyScalar(1 - dt * (b.g ? .2 : .7)); b.v.y -= b.g * dt; b.p.addScaledVector(b.v, dt); const k = 1 - b.l / b.L; s = b.s * (.3 + 1.4 * Math.sqrt(Math.max(0, k))) * Math.min(1, Math.max(0, 1 - k) * 2.4); } O.position.copy(b.p); O.rotation.set(i, i * 2 + b.l * .3, 0); O.scale.set(s, b.g ? s * 1.5 : s * .85, s); O.updateMatrix(); dust.m.setMatrixAt(i, O.matrix); }); dust.m.instanceMatrix.needsUpdate = true; }

  const CUTS = { lights: 0, wake: 5.5, tear: 11.5, side: 21, over: 27.5, city: 34.5, up: 39.5, space: 42, end: 49.5 };
  let cut = null, press = 0, rig = null, jets = null, falls = null, ribbon = null, M1 = null, rest = null; const home = { x: 0, z: 0 }, uJet = { value: 0 }, uFall = { value: 0 };
  for (const [n, v] of [['pointerdown', 1], ['pointerup', 0], ['pointercancel', 0], ['pointerleave', 0]]) skip.addEventListener(n, () => press = v);
  const C = new T.Vector3(), L = new T.Vector3(), ship = new T.Vector3(), PX = new T.Vector3(), H = new T.Vector3(), Q = new T.Quaternion(), side = new T.Vector3(), M4 = new T.Matrix4();
  const PLANET = { yaw: Math.PI / 2 - .53, pit: .345 }, fwd = (yaw, pit, out) => out.set(Math.cos(yaw) * Math.cos(pit), Math.sin(pit), -Math.sin(yaw) * Math.cos(pit));
  function rigUp() {                                          // hang both halves on one pivot at the ship's middle, and give it falling sand
    measure(); rig = new T.Group(); rig.position.copy(mid); scene.add(rig); const hold = new T.Group(); hold.position.copy(mid).negate(); rig.add(hold); rig.updateMatrixWorld(true); rest = hull.matrixWorld.clone(); M1 = G.U.uM1.value.clone(); hold.add(...(great.main ? [great.main, great.bow] : [great.g]));
    if (!jetSkin) {                                           // engines: long flames from the tail, if the ship has none of its own
    const cone = new T.ConeGeometry(1, 1, 26, 14, true).toNonIndexed(); cone.translate(0, .5, 0); const n = cone.attributes.position.count, a = new Float32Array(n * 4); for (let i = 0; i < n; i++) a[i * 4] = cone.attributes.position.getY(i); cone.setAttribute('aP', new T.Float32BufferAttribute(a, 4));
    jets = new T.InstancedMesh(plain(cone), mat(`uniform float uJ; void main(){ float t=vP.x, q=n3(vec3(vR.x*3.,vR.z*3.,t*9.-0.)+vec3(vId*9.,uTime*3.,-uTime*14.)); if(t+(q-.5)*.5>.94) discard; float h=t*1.15+(q-.5)*.35-uJ*.12; vec3 c=h<.20?vec3(1.):h<.46?vec3(.72,.98,1.):h<.70?vec3(.40,.84,.98):vec3(.56,.50,.96); put(c,vec3(0.),vZ,-1.,0.); }`, { uJ: uJet }), 3); jets.frustumCulled = false; rig.add(jets); }
    // sand pouring off both flanks in sheets
    const sheet = new T.PlaneGeometry(1, 1, 60, 1).toNonIndexed(), c = sheet.attributes.position.count, b = new Float32Array(c * 4); for (let i = 0; i < c; i++) { b[i * 4] = sheet.attributes.position.getX(i) + .5; b[i * 4 + 1] = sheet.attributes.position.getY(i) + .5; } sheet.setAttribute('aP', new T.Float32BufferAttribute(b, 4)); sheet.translate(0, -.5, 0);
    falls = new T.InstancedMesh(plain(sheet), mat(`uniform float uF,uD,uL; void main(){ float x=vP.x*uL, y=(1.-vP.y)*uD, s=vId*40.; float gate=n2(vec2(x*.045+s,uTime*.12)), fine=n2(vec2(x*.9+s,y*.035-uTime*1.5)), big=n2(vec2(x*.22+s,y*.02-uTime*.9)); float thin=.25*vP.y; if(gate*.62+big*.38+(fine-.5)*.55-thin*.5<1.02-uF*.62) discard; float l=fine*.6+big*.5; vec3 c=l<.5?vec3(.80,.39,.50):l<.72?vec3(.96,.56,.53):vec3(1.,.78,.60); float hz=1.-exp(-pow(vZ/700.,1.3)); put(mix(c,vec3(.88,.58,.80),hz),vec3(0.),vZ,-1.,hz); }`, { uF: uFall, uD: { value: 1 }, uL: { value: hl * 1.8 } }), 4); falls.frustumCulled = false; scene.add(falls);
    const s = G.spawn || CRASH; home.x = s.x; home.z = s.z; ribbon = tracks(); if (ribbon) ribbon.visible = false;
  }
  function launch() {
    if (cut) return; G.save(); cut = { t: 0, still: matchMedia('(prefers-reduced-motion: reduce)').matches, hold: 0, em: 0, hid: null }; G.mode = 'cut'; G.input.fire = G.input.aim = false; G.gunOut = false; G.pins = []; scan(); focus = null; open = false; card.classList.remove('on'); line.classList.remove('on'); said.classList.remove('on'); tags.forEach(t => t.hidden = true); skip.hidden = false; rigUp(); cam.near = .6; G.cutCam = film; G.emit('launch');
  }
  // put the ship in the air: its middle, which way the nose points, nose up, roll. Lift and shadow follow
  function pose(x, y, z, h, pit = 0, roll = 0, size = 1) {
    const up = risen(cut.lift);
    rig.quaternion.setFromAxisAngle(UP, Math.atan2(h.x * fw.z - h.z * fw.x, h.x * fw.x + h.z * fw.z)).multiply(Q.setFromAxisAngle(side.copy(fw).cross(UP), pit)).multiply(Q.setFromAxisAngle(fw, roll));
    rig.scale.setScalar(size); ship.set(x, y, z); rig.position.copy(ship).addScaledVector(V.set(0, up * size, 0).applyQuaternion(rig.quaternion), -1); rig.updateMatrixWorld(true);
    G.U.uM1.value.copy(M1).multiply(rest).multiply(M4.copy(hull.matrixWorld).invert());                                   // the fixed shadow map moves with the ship
  }
  function burn(j) {                                          // j 0 .. 1.5
    if (jetSkin) { jetSkin.material.uniforms.uGo.value = Math.min(1.1, j); jetSkin.visible = j > .02; return; }
    uJet.value = j; jets.visible = j > .02; if (!jets.visible) return; const h = top - foot;
    for (let i = 0; i < 3; i++) { const w = h * .15 * (.9 + .1 * Math.sin(cut.t * 41 + i * 2)); O.position.copy(fw).multiplyScalar(-hl * .985).addScaledVector(sd, (i - 1) * hw * .55).setY(foot + h * .42 - mid.y); O.quaternion.setFromUnitVectors(UP, V.copy(fw).negate()); O.scale.set(w * Math.min(1, j * 2), hl * .55 * j * (.94 + .06 * Math.sin(cut.t * 53 + i)), w * Math.min(1, j * 2)); O.updateMatrix(); jets.setMatrixAt(i, O.matrix); } jets.instanceMatrix.needsUpdate = true;
  }
  function pour(k) { uFall.value = k; falls.visible = k > .02; if (!falls.visible) return; const low = ship.y - (mid.y - foot) + 6, d = Math.max(2, low - foot + 6), a = Math.atan2(-fw.z, fw.x); falls.material.uniforms.uD.value = d; for (let i = 0; i < 4; i++) { O.position.copy(ship).addScaledVector(sd, hw * [.93, .5, -.2, -.85][i]).setY(low + [4, 0, -1, 2][i]); O.rotation.set(0, a, 0); O.scale.set(hl * 1.8, d, 1); O.updateMatrix(); falls.setMatrixAt(i, O.matrix); } falls.instanceMatrix.needsUpdate = true; }
  function shot(c, l, fov, shake = 0, roll = 0) { const t = cut.t, s = cut.still ? shake * .15 : shake; cam.position.copy(c); cam.position.x += Math.sin(t * 61) * s; cam.position.y += Math.sin(t * 53 + 1) * s; cam.up.set(0, 1, 0); cam.lookAt(l); cam.rotateX(Math.sin(t * 71) * s * .012); cam.rotateZ(roll + Math.sin(t * 47) * s * .012); fov = cam.aspect < 1 ? Math.min(100, fov * 1.5) : fov; if (cam.fov !== fov) { cam.fov = fov; } cam.updateProjectionMatrix(); }
  // a point given along the ship (-1 tail .. 1 nose), metres out from its flank towards the pod, metres above the sand there
  const at = (f, out, y, v) => { v.copy(mid).addScaledVector(fw, f * hl).addScaledVector(sd, hw + out); v.y = G.height(v.x, v.z) + y; return v; };
  const roar = (t, v = .5) => { snd.noise(t, 160, 700, v, 'lowpass', 1, 1.2); snd.tone(42, t, v * .5, 'sawtooth', 66, 1); }, boom = v => { snd.noise(1.6, 900, 60, v, 'lowpass'); snd.tone(66, 1.6, v * .7, 'sine', 24); }, groan = f => { snd.tone(f, 2.4, .16, 'sawtooth', f * .62, .4); snd.tone(f * 1.51, 2, .06, 'square', f * .8, .5); };
  const CUES = [[.2, () => { snd.tone(50, 5, .16, 'sine', 90, 1); }], ...Array.from({ length: 14 }, (_, i) => [.7 + i * .28, () => { snd.tone(262 * 2 ** (i / 12), .3, .05, 'triangle'); snd.noise(.09, 1800, 400, .08); }]), [4.7, () => [262, 392, 523, 784].forEach(f => snd.tone(f, 1.6, .05, 'triangle'))],
    [6.1, () => { snd.noise(.7, 300, 1500, .4); snd.tone(52, .6, .3, 'sawtooth', 84); }], [7.2, () => { snd.noise(.7, 400, 1900, .5); snd.tone(56, .6, .3, 'sawtooth', 96); }], [8.2, () => roar(14, .7)], [9.6, () => snd.noise(3, 700, 200, .5, 'bandpass', .7, .8)],
    [12.4, () => groan(96)], [13.6, () => groan(74)], [14.6, () => boom(.9)], [15, () => snd.noise(8, 2600, 900, .28, 'bandpass', .6, 1)], [15.8, () => groan(110)], [17.2, () => boom(.7)], [18, () => [131, 196, 262, 392].forEach(f => snd.tone(f, 5, .05, 'triangle', f, 1.5))],
    [21, () => { roar(8, .5); [175, 262, 349, 523].forEach(f => snd.tone(f, 6, .05, 'triangle', f, 1)); }], [27.5, () => { snd.noise(7, 500, 260, .4, 'bandpass', .7, 1.2); [196, 294, 392, 587].forEach(f => snd.tone(f, 7, .05, 'triangle', f, 1)); }], [34.5, () => { roar(6, .3); [220, 330, 440, 659].forEach(f => snd.tone(f, 5, .05, 'triangle', f, 1)); }], [39.5, () => { snd.noise(3, 700, 3800, .5, 'bandpass', .7, 1); }],
    [42, () => [131, 196, 294, 392, 587].forEach(f => snd.tone(f, 7, .05, 'triangle', f, 1.5))], [46.9, () => { snd.noise(2.4, 200, 5200, .6, 'bandpass', .8, 1); snd.tone(60, 2.4, .3, 'sawtooth', 420, .8); [392, 494, 587, 784].forEach(f => snd.tone(f, 2.6, .06, 'triangle', f, .5)); }]];
  function film(dt) {
    if (!cut) return; G.storm = 0; const c = cut; if (c.over) { c.t = Math.min(c.t + dt * .3, c.stay); scene_(c.t, dt); veil.style.opacity = 0; return; }
    const was = c.t; c.t += dt; scene.userData.t = c.t; for (const [t, f] of CUES) if (was < t && c.t >= t) f();
    c.hold = G.keys.Space || press ? c.hold + dt : 0; skip.style.setProperty('--k', clamp(c.hold) * 100 + '%'); if (c.hold >= 1 || c.t >= CUTS.end) return finish(c.t >= CUTS.end); scene_(c.t, dt);
  }
  function scene_(t, dt) {
    const K = CUTS, blow = (n, f) => { cut.em += dt * n; while (cut.em > 1) { cut.em--; f(); } }, rest0 = (y = 0, sh = 0, f = 0, pit = 0, roll = 0) => pose(mid.x + fw.x * f + Math.sin(t * 57) * sh, mid.y + y + Math.sin(t * 43) * sh, mid.z + fw.z * f, fw, pit, roll);
    let flash = 0; for (const s of [K.wake, K.tear, K.side, K.over, K.city, K.up]) flash = Math.max(flash, 1 - Math.abs(t - s) / .12); const white = t > K.space - 1 && t < K.space + 1.2; if (white) flash = Math.max(0, 1 - Math.abs(t - K.space) / .8);
    veil.style.background = white ? '#ffd9ee' : '#120818'; veil.style.opacity = Math.max(1 - ease(0, .7, t), ease(K.end - 1.2, K.end - .1, t), white ? flash : flash * .9); if (ribbon) ribbon.visible = t >= K.over && t < K.city; if (falls) falls.visible = false; cut.lift = t < K.tear ? 0 : JOIN * ease(K.tear + 1.6, K.side - 1.2, t);
    if (t < K.wake) {                                         // lights run along her, nose to tail
      great.set?.('reactor', .72 + .28 * clamp((t - .8) / 3.6)); rest0(); burn(0); shot(clear(at(.34 - t * .012, 82, 7, C), at(-.34, -hw * .6, (top - foot) * .42, L), 'a'), L, 60, .02 * ease(3.5, 5.5, t));
    } else if (t < K.tear) {                                  // engines cough, catch, and blow the desert away
      const k = t - K.wake; great.set?.('reactor', 1); const j = k < .5 ? 0 : k < .8 ? .35 : k < 1.6 ? .03 : k < 1.95 ? .5 : k < 2.5 ? .07 : lerp(.2, 1.1, ease(2.5, 4, k)); rest0(0, j * .1); burn(j); shot(clear(at(-1.62 - k * .012, 92, 9 + k, C), at(-1.02, -hw, (top - foot) * .38, L), 'b'), L, 56, .03 + .5 * j * ease(2.2, 4, k));
      if (j > .1) blow(64 * j, () => { const s = (R() * 2 - 1) * hw * 1.1, b = at(-1.02 - R() * .15, 0, 2, V); puff(b.x - sd.x * (hw - s), b.y + R() * 8, b.z - sd.z * (hw - s), -fw.x * (45 + R() * 60) + sd.x * (R() - .72) * 60, 5 + R() * 12, -fw.z * (45 + R() * 60) + sd.z * (R() - .72) * 60, 6.5, 3.4); });
    } else if (t < K.side) {                                  // from the sand beside your pod: 420 metres of ship pulls free
      const k = t - K.tear, y = risen(cut.lift) + 62 * ease(4.5, 11.5, k) ** 1.4, sh = (.10 + .30 * ease(.5, 2.8, k)) * (1 - .8 * ease(5, 8, k)); rest0(y, sh, 0, .02 * Math.sin(k * 1.6) * ease(2, 3, k) + .045 * ease(4.5, 9.5, k), .02 * Math.sin(k * 1.1) * ease(2.5, 4, k)); burn(.6 + .5 * ease(3, 6, k)); pour(.84 * ease(2.6, 4, k) * (1 - .35 * ease(7, 9.5, k)));
      C.set(craft.eye[0], 0, craft.eye[1]).addScaledVector(sd, 19).addScaledVector(fw, -13 + k * .3); C.y = G.height(C.x, C.z) + 1.7; L.copy(ship).lerp(V.set(craft.eye[0], craft.floor + 6, craft.eye[1]), .30).addScaledVector(fw, 10); L.y = Math.max(L.y, C.y + 14 + y * .55); shot(C, L, 72, .05 + .16 * ease(.8, 3, k) * (1 - ease(6, 9, k)));
      if (k > 1.2) blow(k < 3 ? 40 : 58 * (1 - ease(6, 9.5, k)) + 10, () => { const f = (R() * 2 - 1) * hl, p = V.copy(mid).addScaledVector(fw, f).addScaledVector(sd, hw * (.8 + R() * .3)); if (R() < .5) puff(p.x, G.height(p.x, p.z) + 1, p.z, sd.x * (8 + R() * 16) + fw.x * (R() - .5) * 14, 2 + R() * 6, sd.z * (8 + R() * 16) + fw.z * (R() - .5) * 14, 5, 3.6); else puff(p.x, G.height(p.x, p.z) + y + R() * 14, p.z, sd.x * 2, -2, sd.z * 2, 2.6, 2.4, 11); });
    } else if (t < K.over) {                                  // from far out on the sand: the whole of her, hanging in the air
      const k = t - K.side, q = k / (K.over - K.side); cut.lift = JOIN; rest0(risen(JOIN) + 52 + 60 * q * q + 20 * q, .03, 150 * q * q * q, .05 + .10 * ease(0, 6, k), .03 * Math.sin(k * .8)); burn(1 + .25 * q); pour(.62 * (1 - ease(1, 5.6, k)));
      shot(up(at(.12 + q * .1, hl * 1.62, 16, C)), L.copy(ship).lerp(mid, .30).addScaledVector(fw, -hl * .03), 48, .03); blow(20 * (1 - q), () => { const p = V.copy(mid).addScaledVector(fw, (R() * 2 - 1) * hl).addScaledVector(sd, (R() * 2 - 1) * hw); puff(p.x, G.height(p.x, p.z) + 1, p.z, (R() - .5) * 22, 1 + R() * 4, (R() - .5) * 22, 11, 4); });
    } else if (t < K.city) {                                  // from above: over your own camp and every track you made
      const k = (t - K.over) / (K.city - K.over); cut.lift = JOIN; const city = PLACES.find(p => p.kind === 'city'); H.set(city.x - home.x, 0, city.z - home.z).normalize(); const gy = G.height(home.x, home.z), d = lerp(-150, 400, k * (.75 + .25 * k)), y = gy + lerp(75, 135, k); PX.set(-H.z, 0, H.x);
      pose(home.x + H.x * d + PX.x * 34, y, home.z + H.z * d + PX.z * 34, H, .10, -.05); burn(1.2); C.set(home.x + H.x * lerp(-150, 5, k), gy + lerp(235, 300, k), home.z + H.z * lerp(-150, 5, k)).addScaledVector(PX, -70); shot(C, L.set(home.x + H.x * lerp(20, 130, k), gy, home.z + H.z * lerp(20, 130, k)).addScaledVector(PX, 8), 56, .02, .05);
    } else if (t < K.up) {                                    // past the great city
      const k = (t - K.city) / (K.up - K.city), city = PLACES.find(p => p.kind === 'city'); cut.lift = JOIN; H.set(city.x - CRASH.x, 0, city.z - CRASH.z).normalize(); PX.set(-H.z, 0, H.x); const gy = G.height(city.x, city.z), b = V.set(city.x, 0, city.z).addScaledVector(H, -900).addScaledVector(PX, lerp(-150, 130, k)).clone(); F.copy(PX).addScaledVector(H, .55).normalize();
      pose(b.x, gy + lerp(270, 340, k), b.z, F, .13, .10); burn(1.25); C.copy(b).addScaledVector(H, -lerp(390, 420, k)).addScaledVector(PX, 40).setY(gy + lerp(300, 330, k)); shot(C, L.copy(C).addScaledVector(H, 100).addScaledVector(PX, 6).setY(C.y - 12), 58, .04); glints(city, gy, t);
    } else if (t < K.space) {                                 // up and up, until the sky runs out
      const k = (t - K.up) / (K.space - K.up), q = k * k; cut.lift = JOIN; const city = PLACES.find(p => p.kind === 'city'); H.set(city.x - CRASH.x, 0, city.z - CRASH.z).normalize(); PX.set(-H.z, 0, H.x); pose(H.x * 1100, 420 + 700 * q, H.z * 1100, H, .75, .1 * k); burn(1.45); C.copy(ship).addScaledVector(H, -hl * 1.5).addScaledVector(PX, hl * 1.05).setY(ship.y - hl * .85); shot(C, L.copy(ship), 56, .5 * (1 - k), .08); uSpace.value = ease(.15, 1, k); if (gl) gl.visible = false;
    } else {                                                  // stars, the curve of the world, the ringed planet, and home
      if (!cut.hid) { cut.hid = scene.children.filter(o => o !== sky && o !== rig && o !== cam && !o.isLight && o.visible); for (const o of cut.hid) o.visible = false; if (gl) gl.visible = false; }
      const k = t - K.space, go = Math.pow(ease(4.7, 7.6, k), 3), S = .1; cut.lift = JOIN; uSpace.value = 1; fwd(PLANET.yaw - .92, .10, H); F.copy(H); H.y = 0; H.normalize(); fwd(PLANET.yaw + .16, -.055, V); const d = 62 + k * 1.6;
      pose(V.x * d + F.x * (k * 1.5 - 9 + go * 1500), 900 + V.y * d + F.y * (k * 1.5 + go * 1500), V.z * d + F.z * (k * 1.5 - 9 + go * 1500), H, .10, .10 * Math.sin(k * .4 + .3), S); burn(.9 + 2.2 * ease(4.5, 5.6, k)); C.set(0, 900, 0); fwd(PLANET.yaw - .03, PLANET.pit - .165, V); shot(C, L.copy(C).addScaledVector(V, 50), lerp(52, 46, ease(0, 6, k)), .01 + .12 * ease(4.6, 5.4, k) * (1 - go), .03);
    }
    for (const o of kicked) if (t < K.side || t > K.over) o.visible = false;          // up close our own dust does the job
  }
  // lift a camera just enough to see over the dunes between it and its subject; worked out once per shot so it never jitters
  function clear(c, l, id) { cut.high ??= {}; if (cut.high[id] == null) { let up = 0; for (; up < 70; up += 2) { let ok = true; for (let i = 0; i < 26 && ok; i++) { const q = i / 30, x = lerp(c.x, l.x, q), z = lerp(c.z, l.z, q); ok = lerp(c.y + up, l.y, q) > G.height(x, z) + 1.5; } if (ok) break; } cut.high[id] = up; } c.y += cut.high[id]; return c; }
  const up = c => { c.y = Math.max(c.y, G.height(c.x, c.z) + 2); return c; };
  let gl = null; function glints(city, gy, t) {              // sunlight winking on the towers of the city, far away
    if (!gl) { gl = new T.InstancedMesh(plain(new T.OctahedronGeometry(1, 0)), mat(`void main(){ put(mix(vec3(1.,.86,.42),vec3(1.,.98,.86),step(.5,fract(vId*3.1))),vec3(0.),vZ,-1.,1.); }`), 46); gl.frustumCulled = false; scene.add(gl); }
    for (let i = 0; i < 46; i++) { const a = i * 2.4, r = city.r * .95 * Math.sqrt((i + .5) / 46), s = Math.max(0, Math.sin(t * (1.6 + i % 5 * .5) + i * 1.9)) ** 5; O.position.set(city.x + Math.cos(a) * r, gy + 14 + (i * 37 % 90), city.z + Math.sin(a) * r); O.rotation.set(0, 0, 0); O.scale.set(4 * s, 15 * s, 4 * s); O.updateMatrix(); gl.setMatrixAt(i, O.matrix); } gl.instanceMatrix.needsUpdate = true; gl.visible = true;
  }
  function finish(whole) { const c = cut; if (!whole) c.t = CUTS.space + 1.3; c.stay = whole ? CUTS.end : CUTS.space + 4; c.over = true; if (c.t <= CUTS.space + 1.4) scene_(c.t, .016); veil.style.opacity = 0; skip.hidden = true; G.won = true; try { document.exitPointerLock?.(); } catch { } G.emit('win'); }

  return { launch, seek(t) { if (!cut) launch(); cut.t = t; }, begin, get cut() { return cut; }, update(dt) {
    if (sayT > 0 && (sayT -= dt) <= 0) said.classList.remove('on');
    if (!cut) { mend(dt); look(dt); drawMarks(dt); working(dt); step(); pins(dt); } else if (marks.visible) marks.visible = false;
    flySparks(dt); flyDust(dt);
  } };
}
