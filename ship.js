// Puts the escape pod together: hull + cabin + door + ramp, and what the player can walk on.
import { T, U, mat, height, rnd, K, uOpen, uAlarm, skin, Geo, mixp, plate, sandMesh, AT } from './shipkit.js';

import { hull, jets, hatch, wreck, drifts, sandLay, heaped, blocks, uSeam, uPower, uJet, uLift } from './hull.js';
import { cabin, door, grip, arm, rig, FL, HX, HY, HZ } from './cabin.js';
export { AT };

const RAMP = 3.4;
export function ship(scene) {
  const g = new T.Group(), base = (() => { let m = height(AT.x, AT.z - 2.1) - .22; for (let i = -3.6; i <= 5; i += .4) for (let j = -2; j <= 2; j += .4) m = Math.max(m, height(AT.x + i, AT.z + j) - FL + .16); return m; })(),   // cabin floor clears the sand under it
     C = new Geo(), Dr = new Geo(), Gr = new Geo(), A = new Geo();
  cabin(C); door(Dr); grip(Gr); arm(A);
  const body = new T.Group(); body.position.set(AT.x, base, AT.z); skin.uniforms.uAt.value.set(AT.x, base, AT.z);
  const dm = Dr.mesh(), gm = Gr.mesh(), am = A.mesh(), slide = new T.Group(); gm.position.set(HX, HY, HZ); am.position.copy(gm.position); am.layers.disable(1); slide.add(dm, gm, am); const fire = jets(), shut = hatch(); body.add(hull().mesh, C.mesh(), slide, fire, shut); for (const m of Object.values(rig.fix)) m.visible = false; g.add(body); wreck(g); drifts(g); scene.add(g);
  // ramp of sand from the sill down to the ground, plus the tongue that slides in when the door opens
  const floor = base + FL; { const N = 16, M = 20, f = (i, j) => { const t = i / N, X = AT.x + (j / M * 2 - 1) * (1.0 + t * 1.6), Z = AT.z - 1.95 - t * RAMP, e = Math.pow(Math.abs(j / M * 2 - 1), 3); const gy = height(X, Z) - .05, q = 1 - t * t * (3 - 2 * t); return [X, gy + (floor + .03 - gy) * q * (1 - e * .85) + .03 * Math.sin(j * 1.7 + i), Z]; }; g.add(sandLay(N, M, (i, j) => { const q = f(i, j), a = Math.abs(j / M * 2 - 1), k = Math.min(1, (1 - a) * 4, (1 - i / N) * 3); q[1] -= .08 * (1 - k); return [...q, 0, k]; })); }
  const tN = 10, tM = 22, tf = (i, j) => { const t = i / tN, a = j / tM * 2 - 1; return [a * (.98 - t * t * .45) + .10 * Math.sin(t * 5) * t, .10 * (1 - t) * (1 - a * a * .7) + .012 * Math.sin(j * 2 + i * 1.3) - .02 * t - (Math.abs(a) > .99 || t === 1 ? .03 : 0), t * 1.05]; }, tm = sandLay(tN, tM, tf); tm.position.set(AT.x, floor + .01, AT.z - 2.0); g.add(tm);
  const S = { g, floor, body, base, power: 0, jet: 0, lift: 0,
    seal: v => { shut.visible = v; }, lit: v => { rig.uLit.value = uSeam.value = v; }, open: 0, uAlarm, eye: [AT.x + .02, AT.z - .58],
    // o: 0 shut .. 1 open; reach: 0 hand out of sight .. 1 on the handle; pull shakes the arm
    set(o, reach, shake = 0) { S.open = o; uOpen.value = Math.min(1, o * 1.25); slide.position.x = -2.12 * o; const r = 1 - reach, e = r * r; am.visible = reach > .01; am.position.set(HX - .34 * e + Math.sin(shake * 61) * .004 * (shake ? 1 : 0), HY - 1.0 * e, HZ + .30 * e); am.rotation.set(-.3 * e, 0, .5 * e); gm.rotation.x = 0; tm.position.z = AT.z - 2.95 + 1.0 * Math.min(1, Math.max(0, o * 1.5 - .1)); tm.visible = o > .05; },
    // move the whole ship: dx,dy,dz from where it lies, then turned. Everything in the sand stays behind
    fly(dx, dy, dz, yaw = 0, pitch = 0, roll = 0) { body.position.set(AT.x + dx, base + dy, AT.z + dz); body.rotation.set(roll, yaw, pitch, 'YZX'); skin.uniforms.uAt.value.copy(body.position); },
    update(t) { uPower.value = S.power * (.72 + .10 * Math.sin(t * 2.4) + .28 * S.jet); uJet.value = S.jet; uLift.value = S.lift; fire.visible = S.jet > .02 || S.lift > .02; },
    // walking: ground height including the cabin floor and ramp, and what the hull blocks
    ground(x, z) { const X = x - AT.x, Z = z - AT.z, h = height(x, z) + heaped(x, z); if (Z > -2.1 && Z < 1.6 && X > -3.4 && X < 2.95) return floor; if (Z <= -2.1 && Z > -1.95 - RAMP && Math.abs(X) < 1.0 + (-1.95 - Z) / RAMP * 1.5) { const t = (-1.95 - Z) / RAMP; return Math.max(h, h + (floor - h) * (1 - t * t * (3 - 2 * t))); } return h; },
    free(x, z) { const X = x - AT.x, Z = z - AT.z; if (X > -3.05 && X < 1.15 && Z > -1.4 && Z < 1.15) return !(X < -1.6 && Z > .45) && !(X > -.62 && X < 1.05 && Z > .88); if (S.open > .9 && Math.abs(X) < .74 && Z <= -1.4 && Z > -2.95) return true; return !blocks(x, z); } };
  S.set(0, 0); return S;
}
