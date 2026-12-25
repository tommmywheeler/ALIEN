// The gun bench you build and the alien benches you find: what they offer, and the alien benches and the Star Caller out in the world.
import * as T from 'three';
import { UPGRADES } from './data.js';
import { ARMS, GEAR, SHIPGEAR, FAM } from './arsenal.js';
import { Kit, M4, bigSkin, SHELL, DARK, GLOW, GOLD, AMBER, CYAN } from './machines.js';
import { RANGE } from './sites.js';

const { sin: S, cos: C, PI, max, min } = Math;
const TABS = { guns: [['hand', 'Handguns'], ['shot', 'Shotguns'], ['snipe', 'Snipers'], ['tune', 'Tune up']], alien: [['alien', 'Alien guns'], ['gear', 'Armour'], ['ship', 'Ship parts']] };
const tab = { guns: 'hand', alien: 'alien' };
const power = m => m.dmg * (m.pellets || 1) * (m.burst || 1), pace = m => m.burst ? m.burst / (m.rate * (m.burst - 1) + m.pause) : 1 / m.rate;
const bar = (n, v) => `<div class="stat"><span>${n}</span><i><b style="width:${Math.round(100 * min(1, max(.05, v)))}%"></b></i></div>`;

export function panel(G, desk, cost, pip) {
  const t = tab[desk], can = n => G.has(n), li = (s, k = '') => `<li class="${k}">${s}</li>`; let list = '';
  if (FAM[t]) list = ARMS.filter(m => m.fam === t && (m.needs || G.arms.has(m.id))).map(m => { const own = G.arms.has(m.id), use = G.flags['sel_' + m.fam] === m.id; return li(`<strong>${m.name}</strong><span class="eff">${m.info}</span><div>${bar('Power', Math.sqrt(power(m) / 300))}${bar('Speed', Math.sqrt(pace(m) / 9))}${bar('Reach', Math.sqrt(m.range / 700))}</div>${own ? '' : `<ul class="cost">${cost(m.needs)}</ul>`}<button data-arm="${m.id}" ${own ? use ? 'disabled' : '' : can(m.needs) ? '' : 'disabled'}>${own ? use ? 'On your belt' : 'Carry this one' : can(m.needs) ? 'Make it' : 'Not enough parts'}</button>`, own ? 'own' : ''); }).join('');
  if (t === 'tune') list = UPGRADES.filter(u => u.at === 'guns').map(u => { const n = G.up[u.id] || 0, full = n >= u.max; return li(`<strong>${u.name}</strong>${pip(n, u.max)}<span class="eff">${full ? 'Fully upgraded' : u.info + ', on every gun'}</span>${full ? '' : `<ul class="cost">${cost(u.needs)}</ul>`}<button data-u="${u.id}" ${full || !can(u.needs) ? 'disabled' : ''}>${full ? 'Done' : can(u.needs) ? 'Upgrade' : 'Not enough parts'}</button>`); }).join('');
  if (t === 'gear') list = GEAR.map(u => { const n = G.up[u.id] || 0, full = n >= u.max; return li(`<strong>${u.name}</strong>${pip(n, u.max)}${n ? `<span>Now: ${u.info(n)}</span>` : ''}<span class="eff">${full ? 'Fully upgraded' : (n ? 'Next: ' : '') + u.info(n + 1)}</span>${full ? '' : `<ul class="cost">${cost(u.needs)}</ul>`}<button data-gear="${u.id}" ${full || !can(u.needs) ? 'disabled' : ''}>${full ? 'Done' : can(u.needs) ? n ? 'Make it stronger' : 'Make it' : 'Not enough parts'}</button>`); }).join('');
  if (t === 'ship') list = SHIPGEAR.map(u => li(`<strong>${u.name}</strong><span class="eff">${u.info}</span><ul class="cost">${cost(u.needs)}</ul><button data-ship="${u.id}" ${can(u.needs) ? '' : 'disabled'}>${can(u.needs) ? 'Make it' : 'Not enough parts'}</button>`)).join('');
  const T1 = desk === 'guns' ? 'Gun bench' : 'Alien bench', T2 = desk === 'guns' ? 'Every gun you make is yours for good. Press its number again to swap between guns of the same kind.' : 'It wakes up when you touch it, and it seems to know what you need.';
  return `<div class="wide" role="dialog" aria-label="${T1}"><header><div><h2>${T1}</h2><p>${T2}</p></div><button data-close>Close (E)</button></header><div class="tabs">${TABS[desk].map(([id, n]) => `<button data-tab="${id}" aria-pressed="${id === t}">${n}</button>`).join('')}</div><ul class="up">${list}</ul></div>`;
}
// returns true when something changed and the panel needs drawing again
export function press(G, desk, d) {
  const ding = () => { G.snd.noise(.5, 900, 4200, .2, 'bandpass', 2); G.snd.tone(392, .16, .08, 'triangle'); G.snd.tone(784, .5, .06, 'triangle'); G.save(); };
  if (d.tab) { tab[desk] = d.tab; G.snd.tone(420, .05, .04, 'triangle'); return true; }
  if (d.arm) { const m = ARMS.find(m => m.id === d.arm); if (G.arms.has(m.id)) G.arms.choose(m.id); else { if (!m.needs || !G.spend(m.needs)) return true; G.arms.grant(m.id); ding(); G.emit('madegun', m.id); } return true; }
  if (d.gear) { const u = GEAR.find(u => u.id === d.gear), n = G.up[u.id] || 0; if (n >= u.max || !G.spend(u.needs)) return true; G.up[u.id] = n + 1; if (u.id === 'ward') G.ward = 40 * (n + 1); ding(); return true; }
  if (d.ship) { const u = SHIPGEAR.find(u => u.id === d.ship); if (!G.spend(u.needs)) return true; for (const [r, n] of Object.entries(u.give)) G.add(r, n); ding(); return true; }
  return false;
}

// where the alien benches stand: one in the open square the Matron keeps, one hidden far up a side valley of the White Teeth
export const BENCHES = [{ id: 'ab1', name: 'The alien bench', x: 566, z: -2662, yaw: 2.4 }, { id: 'ab2', name: 'The hidden bench', x: RANGE.x + 366, z: RANGE.z + 32, yaw: -2.2 }];
export const STAR = { x: 596, z: -2918 };

export function make(G) {
  const K = new Kit(), g = new T.Group(), Y = p => G.landY ? G.landY(p.x, p.z) : G.ground(p.x, p.z); G.scene.add(g);
  for (const b of BENCHES) { b.y = Y(b); K.base = M4(b.x, b.y, b.z, 0, b.yaw, 0);
    // a low table grown out of the ground, ribs closing over it like fingers, a light held between them
    K.grid((u, v) => { const a = u * 2 * PI, r = [1.75, 1.45, 1.1, 1.0, 1.35, 1.6, 1.5][Math.round(v * 6)], y = [-.6, 0, .25, .62, .86, .93, 1.0][Math.round(v * 6)]; return new T.Vector3(C(a) * r * (1 + .05 * S(a * 5)), y, S(a) * r * .72 * (1 + .05 * S(a * 5))); }, 30, 6, SHELL, { uv: [6, 2] });
    K.grid((u, v) => { const a = -u * 2 * PI, r = 1.5 * (1 - v); return new T.Vector3(C(a) * r, 1.0 - .10 * S(v * PI * .5), S(a) * r * .72); }, 30, 3, DARK, { uv: [6, 2] }); for (const q of [.42, .72]) K.tube(Array.from({ length: 17 }, (_, i) => [C(i / 8 * PI) * 1.5 * q, .945 - .03 * (1 - q), S(i / 8 * PI) * 1.08 * q]), .022, GLOW, { seg: 5, n: 40, w: CYAN });
    for (let i = 0; i < 7; i++) { const a = PI + (i - 3) * .40, x = S(a), z = C(a); K.tube([[x * 1.5, -.4, z * 1.25], [x * 1.95, .9, z * 1.6], [x * 1.75, 2.1, z * 1.35], [x * .85, 2.85 - .10 * Math.abs(i - 3), z * .5], [x * .25, 2.7, z * -.05]], t => .13 - .11 * t, i % 2 ? SHELL : GOLD, { seg: 7, n: 18 }); K.tube([[x * 1.42, .9, z * 1.1], [x * 1.55, 1.9, z * 1.1], [x * .8, 2.6, z * .4]], .022, GLOW, { seg: 4, n: 10, w: i % 2 ? CYAN : AMBER }); }
    K.ball([0, 2.35, .0], .20, GLOW, 14, 10, { w: CYAN }); for (let i = 0; i < 3; i++) K.tube([[-.9 + i * .9, .98, .45], [-.86 + i * .9, 1.12 + .06 * i, .42], [-.7 + i * .85, 1.06, .30]], t => .05 - .03 * t, [GOLD, SHELL, DARK][i], { seg: 6, n: 6 });
    G.use({ x: b.x, z: b.z, r: 3.2, label: () => Math.abs(G.me.p.y - b.y) < 3 ? 'touch the alien bench' : '', act() { G.found(b.id, b.name, b.x, b.z, 'sign'); G.camp.openBench('alien'); } }); G.solids.push({ x: b.x, z: b.z, r: 1.25, w: 1 }); }
  // the Star Caller floats over an old plinth in a far corner of the city, turning slowly
  { const y = STAR.y = Y(STAR); K.base = M4(STAR.x, y, STAR.z); K.grid((u, v) => { const a = u * 2 * PI, i = Math.round(v * 5); return new T.Vector3(C(a) * [1.7, 1.5, .8, .55, .8, .7][i], [-.6, .12, .30, .75, 1.02, 1.10][i], S(a) * [1.7, 1.5, .8, .55, .8, .7][i]); }, 8, 5, SHELL, { uv: [4, 2] }); K.grid((u, v) => new T.Vector3(C(-u * 2 * PI) * .7 * (1 - v), 1.10, S(-u * 2 * PI) * .7 * (1 - v)), 8, 1, DARK); for (let i = 0; i < 4; i++) { const a = i * PI / 2 + .4; K.tube([[C(a) * 1.5, -.2, S(a) * 1.5], [C(a) * 1.9, 1.2, S(a) * 1.9], [C(a) * 1.3, 2.6, S(a) * 1.3], [C(a) * .9, 3.1, S(a) * .9]], t => .11 - .09 * t, GOLD, { seg: 6, n: 14 }); } }
  const still = new T.Mesh(K.geo(), bigSkin); still.layers.enable(1); still.frustumCulled = false; g.add(still); G.solidRoots.push(g);
  const Q = new Kit(); Q.tube([[-.75, -.12, 0], [-.5, 0, 0], [.1, .05, 0], [.8, .05, 0]], t => .10 - .05 * t, DARK, { seg: 8, n: 16 }); for (let i = 0; i < 7; i++) Q.tube(Array.from({ length: 9 }, (_, j) => { const a = j / 8 * 5 + i; return [-.3 + i * .11, .04 + C(a) * .15, S(a) * .15]; }), .016, SHELL, { seg: 5, n: 14 }); for (const [r, x, w] of [[.24, .35, AMBER], [.19, .55, CYAN], [.14, .75, AMBER]]) Q.tube(Array.from({ length: 17 }, (_, j) => [x, .05 + C(j / 8 * PI) * r, S(j / 8 * PI) * r]), .014, GLOW, { seg: 5, n: 30, w }); for (let i = 0; i < 5; i++) { const a = i / 5 * 2 * PI; Q.tube([[.1, .05, 0], [.45, .05 + C(a) * .2, S(a) * .2], [.95, .05 + C(a) * .03, S(a) * .03]], t => .03 * (1 - t * .7), i % 2 ? GOLD : SHELL, { seg: 5, n: 12 }); }
  Q.ball([.1, .05, 0], [.30, .13, .13], GLOW, 14, 10, { w: AMBER }); const star = new T.Mesh(Q.geo(), bigSkin); star.scale.setScalar(1.5); star.layers.enable(1); star.position.set(STAR.x, STAR.y + 2.1, STAR.z); G.scene.add(star);
  G.use({ x: STAR.x, z: STAR.z, r: 2.8, hold: 1.2, label: () => G.arms.has('star') || Math.abs(G.me.p.y - STAR.y) > 3 ? '' : 'take the Star Caller', act() { G.gunOut = true; G.arms.grant('star'); G.found('star', 'The Star Caller', STAR.x, STAR.z, 'sign'); G.fx(STAR.x, STAR.y + 2.1, STAR.z, 30, .6, 3); G.save(); } });

  // ---- the energy shield: goes down first, comes back after six quiet seconds ----
  const css = document.createElement('style'); css.textContent = '#ward{height:7px;margin-top:3px;border:2px solid var(--ink);background:#2c1f44cc}#ward i{display:block;height:100%;background:var(--cyan)}#ward[hidden]{display:none}#bench .tabs{display:flex;flex-wrap:wrap;gap:8px;margin:12px 0 4px}#bench .tabs button[aria-pressed=true]{background:var(--gold);color:var(--ink)}#bench li.own{border-color:var(--gold)}#bench .stat{display:grid;grid-template-columns:62px 1fr;align-items:center;font-size:16px;gap:8px}#bench .stat i{height:9px;border:2px solid var(--ink);background:#1f1230}#bench .stat b{display:block;height:100%;background:var(--cyan)}#bench{display:flex}#bench>div{margin:auto}#bench>.wide{width:min(1130px,95vw);padding:16px 20px}#bench .wide ul.up{grid-template-columns:repeat(auto-fit,minmax(min(100%,200px),1fr));gap:10px}#bench .wide ul.up>li{gap:6px;padding:11px;grid-template-rows:auto auto auto 1fr auto}#bench .wide .cost{align-content:start}#bench .wide .tune>li{grid-template-rows:none}'; document.head.append(css);
  const w = document.createElement('div'); w.id = 'ward'; w.hidden = true; w.innerHTML = '<i></i>'; G.$('hp').parentElement.after(w); let quiet = 9, hum = 0; G.ward ??= 0; const top = () => 40 * (G.up.ward || 0);
  G.guard = n => { n *= .85 ** (G.up.armour || 0); quiet = 0; if (G.ward > 0) { const k = min(G.ward, n); G.ward -= k; n -= k; G.snd.tone(G.ward > 0 ? 620 : 190, .18, .09, 'triangle', G.ward > 0 ? 380 : 70); } return n; };
  return { list: BENCHES, star, update(dt) { const c = G.cam.position; still.visible = BENCHES.some(b => Math.hypot(b.x - c.x, b.z - c.z) < 700) || Math.hypot(STAR.x - c.x, STAR.z - c.z) < 700; star.visible = still.visible && !G.arms.has('star'); if (star.visible) { star.rotation.y += dt * .5; star.position.y = STAR.y + 2.1 + .10 * S(G.time * 1.3); const d = Math.hypot(STAR.x - G.me.p.x, STAR.z - G.me.p.z); if (d < 70 && (hum -= dt) < 0) { hum = 1.6; G.snd.tone(196, 1.8, .05 * (1 - d / 70), 'sine', 196, .4); G.snd.tone(294, 1.8, .04 * (1 - d / 70), 'sine', 297, .4); } }
    const m = top(); quiet += dt; if (m && quiet > 6 && G.ward < m) G.ward = min(m, G.ward + dt * m * .4); if (G.ward > m) G.ward = m; if (w.hidden === !!m) w.hidden = !m; if (m) { const v = Math.round(G.ward / m * 100) + '%'; if (w.v !== v) { w.v = v; w.firstChild.style.width = v; } } } };
}
