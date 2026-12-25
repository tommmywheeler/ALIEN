// The jet's warnings, like the ones in a real cockpit. The most urgent one flashes in the middle and is spoken; a row of lamps shows all of them.
import { WORLD_R } from './sites.js';
const { hypot, abs, max, min, round } = Math;
// id, lamp, what flashes, what the voice says, red or amber, seconds between calls
const W = [
  ['pull', 'TERRAIN', 'PULL UP', 'Pull up! Pull up!', 1, 1.7], ['engine', 'ENGINE', 'ENGINE FAILURE', 'Engine failure', 1, 5], ['stall', 'STALL', 'STALL', 'Stall! Stall!', 1, 1.9], ['ahead', 'TERRAIN', 'TERRAIN AHEAD', 'Terrain! Terrain!', 0, 2.6],
  ['sink', 'SINK RATE', 'SINK RATE', 'Sink rate', 0, 2.6], ['bank', 'BANK', 'BANK ANGLE', 'Bank angle', 0, 3], ['fast', 'SPEED', 'OVERSPEED', 'Overspeed', 0, 3.6], ['edge', 'MAP EDGE', 'TURN BACK', 'Leaving the area. Turn back', 0, 6], ['hurt', 'DAMAGE', '', 'Caution. Damage', 0, 14],
];
export function make(G) {
  const { snd, me, $ } = G, css = document.createElement('style'); css.textContent = '#jwarn{position:fixed;inset:0;pointer-events:none;z-index:2}#jwarn[hidden],body:not(.playing) #jwarn{display:none}#jbig{position:absolute;left:50%;top:27%;transform:translateX(-50%);padding:4px 22px;border:3px solid currentColor;background:#1f1230d9;color:var(--gold);font-size:40px;font-weight:800;line-height:1.1;white-space:nowrap}#jbig.red{color:#ff5a62}#jbig[hidden]{display:none}#jlamps{position:absolute;right:16px;bottom:176px;display:grid;grid-template-columns:1fr 1fr;gap:4px;width:190px}#jlamps i{padding:3px 4px;border:2px solid var(--ink);background:#1f1230cc;color:#7a6a92;font-style:normal;font-size:15px;font-weight:800;text-align:center;line-height:1.1}#jlamps i.a{background:var(--gold);color:var(--ink)}#jlamps i.r{background:#e8323f;color:#fff}'; document.head.append(css);
  const lamps = [...new Set(W.map(w => w[1]))], box = document.createElement('div'); box.id = 'jwarn'; box.hidden = true; box.innerHTML = `<div id="jbig" role="alert" hidden></div><div id="jlamps">${lamps.map(l => `<i>${l}</i>`).join('')}</div>`; $('extra').append(box); const big = box.firstChild, L = [...box.lastChild.children];
  const loud = () => $('mute').getAttribute('aria-pressed') === 'true'; let next = {}, tick = 0, top = null, shown = '', low = 1e9, hold = {}, talked = 0;
  // the computer's own voice where there is one. It keeps quiet whenever the game's sound is off
  function say(t, urgent) { if (!loud()) return; try { const s = window.speechSynthesis; if (!s) return; if (urgent) s.cancel(); else if (s.speaking) return; const u = new SpeechSynthesisUtterance(t); u.lang = 'en-GB'; u.rate = urgent ? 1.25 : 1.1; u.pitch = .8; u.volume = 1; s.speak(u); talked++; } catch { } }
  const tone = { pull() { for (const d of [0, .32]) snd.tone(420, .26, .22, 'square', 1150, d); }, stall() { for (let i = 0; i < 6; i++) snd.tone(190, .07, .20, 'square', 180, i * .11); }, engine() { for (let i = 0; i < 3; i++) snd.tone(i % 2 ? 520 : 780, .16, .16, 'square', i % 2 ? 520 : 780, i * .18); }, fast() { for (let i = 0; i < 4; i++) snd.tone(1500, .05, .12, 'square', 1500, i * .1); }, other() { snd.tone(880, .16, .13, 'triangle', 880); snd.tone(660, .22, .13, 'triangle', 660, .18); } };
  function look(r) { // what is wrong right now?
    const p = r.pos, on = {}, g = (x, z, y) => max(G.landY(x, z), G.ground(x, z, y + 1)), up = p.y - g(p.x, p.z, p.y), v = r.vel, home = G.rides.lined(p); if (r.hp < 50) on.hurt = 1; if (r.hp <= 0 || hypot(p.x, p.z) > WORLD_R) on.engine = 1; if (r.ground) return [on, up, home];
    // fly the next few seconds in our heads, and see whether the ground gets in the way
    let hit = 9; for (let t = .3; t <= 4.6; t += .3) { const x = p.x + v.x * t, z = p.z + v.z * t, y = p.y + v.y * t; if (y < g(x, z, y) + 2.5 || t < 1.3 && G.touch.wall(x, z, y)) { hit = t; break; } } const gentle = v.y > -12 && (home || up < 60 && G.rides.short(p) && r.v < 75); if (!gentle) { if (hit < 2.2) on.pull = 1; else if (hit < 4.7) on.ahead = 1; if (v.y < -24 && up < 160 && !on.pull) on.sink = 1; }
    if (r.v < 31 && !(home && up < 6)) on.stall = 1; if (abs(r.roll) > .95 && up < 240) on.bank = 1; if (r.v > 121) on.fast = 1; if (hypot(p.x, p.z) > WORLD_R - 330 && !on.engine) on.edge = 1; return [on, up, home];
  }
  G.jetwarn = { look, get top() { return top?.[0] || null; }, get lit() { return Object.keys(hold); }, get talked() { return talked; } };
  return { update(dt) {
    const r = G.rides?.cur, fly = r?.id === 'jet' && G.mode === 'play' && !G.dead; if (!fly) { if (!box.hidden) { box.hidden = true; hold = {}; next = {}; top = null; low = 1e9; try { window.speechSynthesis?.cancel(); } catch { } } return; } box.hidden = false; for (const k in next) next[k] -= dt; for (const k in hold) if ((hold[k] -= dt) <= 0) delete hold[k];
    if ((tick -= dt) < 0) { tick = .1; const [on, up, home] = look(r); for (const k in on) hold[k] = .45; top = W.find(w => hold[w[0]]) || null;
      // height called out on the way down to a runway
      if (!r.ground && r.vel.y < -.5 && (home || G.rides.short(r.pos))) { const c = [100, 50, 30, 20, 10].find(h => up <= h && low > h); if (c && !(top && top[4])) { say(String([100, 50, 30, 20, 10].filter(h => up <= h && low > h).pop()), true); snd.tone(1000, .05, .06, 'sine', 1000); } low = min(low, up); } else if (up > 130) low = 1e9;
      L.forEach((e, i) => { const w = W.find(w => w[1] === lamps[i] && hold[w[0]]); e.className = w ? w[4] ? 'r' : 'a' : ''; }); }
    if (top && !(next[top[0]] > 0)) { next[top[0]] = top[5]; (tone[top[0]] || tone.other)(); say(top[3], top[4]); if (top[0] === 'stall' || top[0] === 'pull') G.rumble?.(.7, 260); }
    const t = top && top[2] && (G.time * (top[4] ? 5 : 2.5)) % 1 < .68 ? top[2] : ''; if (t !== shown) { shown = t; big.hidden = !t; if (t) { big.textContent = t; big.className = top[4] ? 'red' : ''; } }
  } };
}
