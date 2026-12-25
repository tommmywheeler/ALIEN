// Day and night. A day lasts twenty minutes: fourteen of light, then dusk, about four of dark, and dawn. The dark is painted over the
// finished picture in ink.js; this module keeps the clock, the helmet torch and the list of lamps that push the dark back.
import * as T from 'three';
import { U } from './ink.js';
import { CRASH } from './sites.js';

export const DAY = 1200, DUSK = 840, DARK = 930, DAWN = 1125;
const cl = v => Math.min(1, Math.max(0, v)), ez = t => (t = cl(t), t * t * (3 - 2 * t));
export function make(G) {
  const { me } = G, clock = () => ((G.time + (G.flags.clock || 0)) % DAY + DAY) % DAY; let torch = true, glow = 1, slow = 0, near = [], was = 0, told = false;
  G.clock = clock; G.isNight = () => U.uNight.value > .5; G.torchOn = () => torch;
  // jump to a time of day, in seconds after sunrise
  G.setClock = t => { G.flags.clock = (G.flags.clock || 0) + ((t - clock()) % DAY + DAY) % DAY; };
  // sleeping when it is late takes you through to morning
  G.toMorning = () => { const c = clock(); if (c < DUSK) return false; G.setClock(0); return true; };
  G.on('key', c => { if (c === 'KeyL' && G.mode === 'play') { torch = !torch; G.snd.tone(torch ? 900 : 600, .06, .05, 'square'); G.toast(torch ? 'Torch on' : 'Torch off. Animals see you less well in the dark'); } });
  let in0 = false;
  const lamps = () => { if (G.under) { const p = G.cam.position; return G.under.lamps.map(q => [Math.hypot(q.x - p.x, q.z - p.z) + Math.abs(q.y - p.y) * 2.5 - q.r * .3, q]).sort((a, b) => a[0] - b[0]).slice(0, 6).map(q => q[1]); } const L = [{ x: G.craft.eye[0], y: G.craft.floor + 1.6, z: G.craft.eye[1], r: 7 }], p = G.cam.position; for (const q of G.crew?.list || []) L.push({ x: q.x, y: q.y + 2.6, z: q.z, r: 11 }); for (const q of G.lights?.() || []) L.push(q); return L.map(q => [Math.hypot(q.x - p.x, q.z - p.z) - q.r, q]).filter(q => q[0] < 160).sort((a, b) => a[0] - b[0]).slice(0, 6).map(q => q[1]); };
  return { update(dt) {
    const c = clock(), n = G.under ? G.under.dark : G.won || G.S.opening || (G.mode === 'cut' && !G.travelling) ? 0 : ez((c - DUSK) / (DARK - DUSK)) * (1 - ez((c - DAWN) / (DAY - DAWN)));
    const u = U.uNight; u.value += (n - u.value) * (G.under || !G.under !== !in0 ? 1 : Math.min(1, dt * 2.5)); in0 = !!G.under; if (u.value < .002) u.value = 0; U.uDusk.value = G.under ? 0 : ez((c - DUSK + 90) / 100) * (1 - ez((c - DUSK - 30) / 60)) + ez((c - DAWN + 10) / 40) * (1 - ez((c - DAWN - 30) / 45));
    if (!G.under && n > .25 && was <= .25 && G.mode === 'play' && c < DAWN) { G.toast(told ? 'Night is falling' : G.TOUCH ? 'Night is falling. Look at the sand' : 'Night is falling. L turns your torch on and off'); told = true; } was = n; if (!u.value) return;
    const want = torch && !G.dead ? 1 : 0; glow += (want - glow) * Math.min(1, dt * 9); U.uTorch.value.set(glow, G.mount ? 80 : 40, G.mount ? .62 : .46, 0);
    if ((slow -= dt) < 0) { slow = G.under ? .12 : .3; near = lamps(); } U.uLamp.value.forEach((v, i) => { const q = near[i]; q ? v.set(q.x, q.y, q.z, q.r) : v.set(0, 0, 0, 0); });
  } };
}
