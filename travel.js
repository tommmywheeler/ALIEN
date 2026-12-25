// Going home the quick way: look at the buggy (or sit in it) and hold T. The drive back is shown as a short time-lapse.
import { CRASH, PLACES } from './sites.js';

const { sin, cos, hypot, atan2, min, max } = Math, cl = v => min(1, max(0, v)), ease = (a, b, x) => { x = cl((x - a) / (b - a)); return x * x * (3 - 2 * x); }, lerp = (a, b, t) => a + (b - a) * t;
const HOLD = .9, OFF = 1.3, IN = 2.3, NEAR = 60;              // seconds to hold the key, to leave, and to arrive. NEAR: closer than this you may as well drive
export function make(G) {
  const { me, cam, snd, $ } = G, land = (x, z) => (G.landY ?? G.height)(x, z); $('extra').insertAdjacentHTML('beforeend', `<style>#tohome{position:fixed;left:50%;top:67%;transform:translateX(-50%);padding:7px 16px;min-height:0;border:2px solid var(--ink);background:linear-gradient(90deg,#1c7f86 var(--k,0%),#3a2a55 var(--k,0%));font-size:18px;touch-action:none;white-space:nowrap;z-index:2}#tohome.up{top:auto;bottom:128px}#lapse{position:fixed;inset:0;background:#120818;opacity:0;pointer-events:none;z-index:3}#lapsesay{position:fixed;left:0;right:0;bottom:9%;text-align:center;font-size:22px;pointer-events:none;z-index:3;text-shadow:0 0 3px var(--ink),0 1px 2px var(--ink),0 0 8px var(--ink)}#lapsesay b{display:block;font-size:34px;font-weight:800;color:var(--gold)}</style><button id="tohome" hidden></button><div id="lapse"></div><div id="lapsesay" hidden></div>`);
  const tip = $('tohome'), veil = $('lapse'), says = $('lapsesay'); let held = 0, press = 0, trip = null, was = '';
  tip.addEventListener('pointerdown', () => press = 1); for (const n of ['pointerup', 'pointercancel', 'pointerleave']) tip.addEventListener(n, () => press = 0);
  const home = () => { const b = G.base?.(); return b ? { x: b.x, z: b.z, name: 'base' } : { x: CRASH.x, z: CRASH.z, name: 'the shuttle' }; };
  // can we go? '' = no prompt at all
  function offer() {
    const b = G.buggy; if (!b || b.state < 6 || G.mode !== 'play' || G.dead || G.won || G.burden || G.S.opening) return null; const h = home(), far = hypot(h.x - b.pos.x, h.z - b.pos.z); if (far < NEAR) return null;
    if (!G.mount) { const dx = b.pos.x - me.p.x, dz = b.pos.z - me.p.z, d = hypot(dx, dz); if (d > 5.5 || Math.abs(b.pos.y - me.p.y) > 3 || (d > 1.4 && -(dx * sin(me.yaw) + dz * cos(me.yaw)) / d < .75)) return null; } else if (G.mount.kind !== 'buggy' || Math.abs(b.speed) > 6) return null;
    return { ...h, far, hunted: G.beasts.some(q => !q.dead && q.awake && !q.constructor.meek && q.far(me.p) < 45) };
  }
  // the route: straight for home with an easy bend, starting once clear of any town and stopping short of the house
  function route(h) {
    const b = G.buggy, dx = h.x - b.pos.x, dz = h.z - b.pos.z, D = hypot(dx, dz), ux = dx / D, uz = dz / D; let s0 = 14; for (const p of PLACES) for (let s = s0; s < D - 40; s += 10) if (hypot(b.pos.x + ux * s - p.x, b.pos.z + uz * s - p.z) < p.r + 50) s0 = max(s0, s + 10); const s1 = max(s0 + 10, D - 46), L = s1 - s0, bend = min(90, L * .07) * (Math.random() < .5 ? -1 : 1);
    const at = k => { const s = s0 + L * k, o = sin(k * 6.283) * bend * .55 + sin(k * 3.1416) * bend; return [b0.x + ux * s - uz * o, b0.z + uz * s + ux * o]; }, b0 = { x: b.pos.x, z: b.pos.z }; return { at, L, ux, uz };
  }
  // somewhere clear to stop, near home and on the side we come from
  function parking(h, r) { const a0 = atan2(-r.ux, -r.uz); let any = null; for (let d = h.name === 'base' ? 9 : 17; d < 38; d += 2) for (const q of [0, .4, -.4, .8, -.8, 1.3, -1.3, 1.9, -1.9, 2.6]) { const x = h.x + sin(a0 + q) * d, z = h.z + cos(a0 + q) * d; if (!G.buggy.clear(x, z, 2.2)) continue; any ??= [x, z]; if ([4, 8, 12, 16].every(k => G.buggy.clear(x - r.ux * k, z - r.uz * k, 1.6))) return [x, z]; } return any || [h.x - r.ux * 18, h.z - r.uz * 18]; }
  // a camera angle on the parked buggy with nothing in between
  function angle([px, pz], yaw) { const y = land(px, pz); for (const D of [10, 8, 6]) for (const q of [2.5, -2.5, 2, -2, 2.9, -2.9, 1.3, -1.3, .8, -.8]) { const a = yaw + q; let ok = true; for (let d = 2.5; d <= D + 1 && ok; d += .6) { const x = px + sin(a) * d, z = pz + cos(a) * d, l = lerp(y + 1.1, y + 2.8, d / D); ok = land(x, z) < l - .5 && !G.blocks.some(f => f(x, z, l - 1.2)) && G.craft.free(x, z, l) && !G.touch.roof(x, z, y - .5); } if (ok) return [a, D]; } return [yaw + 2.5, 7]; }
  function leave(h) {
    const b = G.buggy, r = route(h); if (G.mount) b.exit(); G.gunOut = false; G.emit('leave'); const span = r.L > 0 ? min(7.5, 3.4 + r.L / 520) : 3.4;
    trip = { h, r, t: 0, span, end: OFF + span + IN, x: b.pos.x, z: b.pos.z, yaw: b.yaw, still: matchMedia('(prefers-reduced-motion: reduce)').matches, puff: 0, shot: -1, secs: h.far / 17 }; G.mode = 'cut'; G.travelling = true; G.cutCam = film; G.pins ??= []; says.hidden = false; says.innerHTML = `<b>Driving home</b>${Math.round(h.far)} m to ${h.name}`; snd.noise(.6, 500, 2200, .2, 'bandpass', 1.4); snd.tone(60, 2, .22, 'sawtooth', 130);
  }
  const look = (x, y, z, X, Y, Z, fov) => { cam.position.set(x, max(y, land(x, z) + .9), z); cam.up.set(0, 1, 0); cam.lookAt(X, Y, Z); if (cam.fov !== fov) { cam.fov = fov; cam.updateProjectionMatrix(); } };
  function film(dt) {
    if (!trip) return; const c = trip, b = G.buggy, tall = cam.aspect < 1 ? 1.35 : 1; c.t += dt; if (c.t > .5 && (G.keys.Space || G.keys.Escape || G.keys.KeyE)) c.t = max(c.t, c.end);
    let dark = 0; G.lapse = 1;
    if (c.t < OFF) {                                          // pulls away from where it stood
      const k = c.t / OFF, s = 5 * k * k, x = c.x - sin(c.yaw) * s, z = c.z - cos(c.yaw) * s; b.film({ x, z, yaw: c.yaw, v: 9 * k, turn: 0 }); me.p.set(x, land(x, z), z); const a = c.yaw + .75; look(c.x + sin(a) * 6.5, land(c.x, c.z) + 2.4, c.z + cos(a) * 6.5, x, land(x, z) + 1, z, 58 * tall); dark = ease(OFF - .35, OFF, c.t);
    } else if (c.t < OFF + c.span) {                          // the desert goes by, the clouds race, the camera cuts from place to place
      const q = (c.t - OFF) / c.span, k = q * .85 + .15 * q * q, [x, z] = c.r.at(k), [x1, z1] = c.r.at(min(1.02, k + .004)), yaw = atan2(x - x1, z - z1), fx = -sin(yaw), fz = -cos(yaw), y = land(x, z), shot = min(3, Math.floor(q * 4)), cut = shot !== c.shot; c.shot = shot; const turn = c.yaw0 === undefined || cut ? 0 : cl(.5 + atan2(sin(yaw - c.yaw0), cos(yaw - c.yaw0)) * 6) - .5; c.yaw0 = yaw; G.lapse = c.still ? 4 : 26;
      b.film({ x, z, yaw, v: 30, turn, cut: cut && shot === 0 }); me.p.set(x, y, z); const w = q * 4 - shot;
      if (shot === 0) look(x - fx * 9 + fz * 2, y + 3.4, z - fz * 9 - fx * 2, x + fx * 9, y + 1.2, z + fz * 9, 72 * tall);
      else if (shot === 1) { const o = 11 - w * 3; look(x + fz * o + fx * (4 - w * 6), y + 1.5, z - fx * o + fz * (4 - w * 6), x, y + 1.1, z, 56 * tall); }
      else if (shot === 2) look(x - fx * 26, y + 34, z - fz * 26, x + fx * 16, y, z + fz * 16, 60 * tall);
      else look(x + fx * 12 - fz * 3.5, y + 1.3, z + fz * 12 + fx * 3.5, x, y + 1.3, z, 60 * tall);
      if ((c.puff -= dt) < 0) { c.puff = .16; snd.noise(.3, 220, 900, .16, 'bandpass', .8, .05); snd.tone(92 + shot * 8, .26, .10, 'sawtooth', 96 + shot * 8); } if (!c.still) { const j = shot === 2 ? .02 : .045; cam.position.x += (Math.random() - .5) * j; cam.position.y += (Math.random() - .5) * j; }
      dark = max(1 - ease(0, .3, c.t - OFF), ease(c.span - .35, c.span, c.t - OFF)); for (const e of [1, 2, 3]) dark = max(dark, .55 * (1 - min(1, Math.abs(q * 4 - e) * c.span / 4 / .09)));
    } else {                                                  // and rolls in at home
      const q = c.t - OFF - c.span; if (!c.park) { me.p.set(c.h.x, land(c.h.x, c.h.z), c.h.z); G.touch.rush(); G.tops?.rush(); c.park = parking(c.h, c.r); c.ground = land(...c.park); c.view = angle(c.park, atan2(-c.r.ux, -c.r.uz)); }
      const k = 1 - (1 - cl(q / 1.7)) ** 2, s = 15 * (1 - k), [px, pz] = c.park, yaw = atan2(-c.r.ux, -c.r.uz), x = px - c.r.ux * s, z = pz - c.r.uz * s; b.film({ x, z, yaw, v: 16 * (1 - cl(q / 1.7)), turn: 0, cut: !c.in }); c.in = 1; me.p.set(x, land(x, z), z); if (q > .9 && !c.brake) { c.brake = 1; snd.noise(.8, 900, 200, .3, 'bandpass', 1); }
      const [a, D] = c.view; look(px + sin(a) * D, c.ground + 2.8, pz + cos(a) * D, lerp(x, px, .5), c.ground + 1.1, lerp(z, pz, .5), 58 * tall); dark = 1 - ease(0, .4, q); if (q > .2) says.innerHTML = `<b>Home</b>`;
      if (c.t >= c.end) return arrive(yaw);
    }
    veil.style.opacity = dark;
  }
  function arrive(yaw) {
    const c = trip, b = G.buggy; b.film(null); b.recall(...c.park, yaw); trip = null; G.travelling = false; G.lapse = 1; G.mode = 'play'; veil.style.opacity = 0; says.hidden = true; const [x, z] = b.outAt(); G.arrive(x, z, land(x, z) + 1); me.yaw = atan2(x - c.h.x, z - c.h.z); me.pit = 0; const f = G.baseFov(); cam.fov = f; cam.updateProjectionMatrix();
    G.time += c.secs; G.food = max(.2, G.food - c.secs / 1500); G.water = max(.2, G.water - c.secs / 1000); G.emit('pass', c.secs); G.keys.KeyT = G.keys.Space = G.keys.KeyE = 0; held = 0; snd.tone(392, .3, .05, 'triangle', 523); G.save();
  }
  return { go: () => { const h = home(), b = G.buggy; leave({ ...h, far: hypot(h.x - b.pos.x, h.z - b.pos.z) }); }, get trip() { return trip; }, update(dt) {
    if (trip) { if (!tip.hidden) tip.hidden = true; return; } const o = offer(); tip.hidden = !o; if (!o) { held = 0; press = 0; return; } tip.classList.toggle('up', !!G.mount);
    const text = o.hunted ? 'Too dangerous to travel home. Something is hunting you' : `${G.TOUCH ? 'Hold here' : G.pad.used ? 'Hold D-pad up' : 'Hold T'}: drive home to ${o.name} (${Math.round(o.far / 10) * 10} m)`; if (text !== was) tip.textContent = was = text;
    held = !o.hunted && (G.keys.KeyT || press) ? held + dt : 0; tip.style.setProperty('--k', cl(held / HOLD) * 100 + '%'); if (held >= HOLD) { held = 0; press = 0; leave(o); }
  } };
}
