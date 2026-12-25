// The heavy gun you find near the crash. Bolted to the buggy it points wherever you look, and helps you aim a little.
import * as T from 'three';
import { Prop, propMat, turretBase, turretGun } from './props.js';

const AT = [0, 1.80, .12], RATE = .115, DMG = 17, RANGE = 170, TINT = [1, .72, .25];
export function make(G) {
  const { me, cam, snd, $ } = G, base = (() => { const q = new Prop(); turretBase(q); return new T.Mesh(q.done(), propMat()); })(), gun = (() => { const q = new Prop(); turretGun(q); return new T.Mesh(q.done(), propMat()); })(), root = new T.Group(); base.scale.setScalar(.8); gun.scale.setScalar(.95); gun.position.set(0, .34, 0); gun.rotation.order = 'YXZ'; root.add(base, gun); root.position.set(...AT); for (const m of [base, gun]) m.layers.enable(1); root.visible = false; let hung = false;
  $('extra').insertAdjacentHTML('beforeend', `<style>#tsight{position:fixed;left:50%;top:50%;width:34px;height:34px;margin:-17px;border:2px solid var(--gold);border-radius:50%;box-shadow:0 0 0 2px var(--ink),inset 0 0 0 2px var(--ink);opacity:.9}#tsight::before{content:"";position:absolute;left:50%;top:50%;width:4px;height:4px;margin:-2px;background:#fff;box-shadow:0 0 0 2px var(--ink)}#tsight::after{content:"";position:absolute;left:-2px;right:-2px;top:44px;height:5px;background:linear-gradient(90deg,var(--gold) var(--h,0%),#2c1f44 var(--h,0%));border:2px solid var(--ink)}#tsight.lock{border-color:var(--red)}#tsight.hot{border-color:#888}</style><div id="tsight" hidden></div>`);
  const sight = $('tsight'), F = new T.Vector3(), D = new T.Vector3(), P = new T.Vector3(), E = new T.Vector3(), M = new T.Vector3(), Q = new T.Quaternion(); let heat = 0, hot = false, wait = 0, side = 1, kick = 0, yaw = 0, pit = 0;
  return { update(dt) {
    const have = !!G.flags.turret && G.buggy; if (have && !hung) { hung = true; G.buggy.model.g.add(root); } root.visible = !!have; const on = have && G.mount?.kind === 'buggy' && G.mode === 'play' && !G.dead; sight.hidden = !on; if (!have) return;
    heat = Math.max(0, heat - dt * (hot ? .42 : .30)); if (hot && heat <= .02) hot = false; wait -= dt; kick = Math.max(0, kick - dt * 9);
    if (!on) { gun.rotation.x += (.12 - gun.rotation.x) * Math.min(1, dt * 3); return; }
    root.getWorldPosition(P); P.y += .3; cam.getWorldDirection(F); const reach = Math.max(6, cam.position.distanceTo(P));
    // the nearest animal close to where you are looking
    let best = null, bv = .9965; for (const b of G.beasts) { if (b.dead || b.pet || b.friend) continue; const s = b.spheres()[0]; if (!s) continue; E.set(s.x, s.y, s.z); const l = E.sub(cam.position).length(); if (l > RANGE) continue; const c = E.normalize().dot(F) + Math.min(.004, .10 * s.r / l); if (c > bv) { bv = c; best = s; } }
    if (best) E.set(best.x, best.y, best.z); else { E.copy(cam.position).addScaledVector(F, 90); const h = G.height(E.x, E.z); if (E.y < h) { let a = reach, b = 90; for (let i = 0; i < 12; i++) { const m = (a + b) / 2; E.copy(cam.position).addScaledVector(F, m); E.y < G.height(E.x, E.z) ? b = m : a = m; } } }
    D.copy(E).sub(P).normalize(); G.buggy.model.g.getWorldQuaternion(Q).invert(); M.copy(D).applyQuaternion(Q); const ty = Math.atan2(-M.x, -M.z), tp = Math.asin(Math.max(-1, Math.min(1, M.y))), k = 1 - Math.exp(-dt * 16); let dy = ty - yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); yaw += dy * k; pit += (Math.max(-.35, tp) - pit) * k; gun.rotation.set(pit, yaw, 0); gun.position.z = 0; gun.position.set(Math.sin(yaw) * kick * .09, .34, Math.cos(yaw) * kick * .09);
    if (G.input.fire && !hot && wait <= 0) { wait = RATE; side = -side; kick = 1; heat += .040; if (heat >= 1) { heat = 1; hot = true; snd.noise(1, 6000, 1500, .3, 'highpass'); } const { walls, air } = G.gunfx; G.emit('shot', 70);
      M.copy(P).addScaledVector(D, 1.05); M.x += Math.cos(me.yaw) * .08 * side; M.z -= Math.sin(me.yaw) * .08 * side; D.x += (Math.random() - .5) * .014; D.y += (Math.random() - .5) * .010; D.z += (Math.random() - .5) * .014; D.normalize(); const w = walls.ray(M, D, RANGE), h = G.ray(M, D, w.t); E.copy(M).addScaledVector(D, h ? h.t : w.t); air.bolt(M, E, TINT, .035);
      if (h) { const dead = h.b.hit(DMG * (h.weak ? 1 : 1) * (1 + .3 * (G.up.damage || 0)), G, h.weak); air.flesh(h.point, F.copy(D).negate(), h.weak, TINT, .6); if (dead) air.dead(h.point, 1.2); sight.style.transform = 'scale(1.25)'; } else if (w.kind) air.world(w.kind, E, w.n, TINT, .4);
      snd.noise(.09, 5200, 900, .34, 'highpass', .7, .001); snd.tone(150, .16, .45, 'sine', 42, .001); snd.tone(700, .07, .12, 'sawtooth', 110, .001); G.rumble?.(.25, 60); }
    else if (kick < .3) sight.style.transform = ''; sight.classList.toggle('lock', !!best); sight.classList.toggle('hot', hot); sight.style.setProperty('--h', heat * 100 + '%');
  } };
}
