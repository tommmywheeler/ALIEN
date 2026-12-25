// Puts the crashed ship together: hull + cabin + door + ramp + smoke, and what the player can walk on.
import { T, U, mat, height, rnd, K, uOpen, uAlarm, skin, Geo, mixp, plate, sandMesh, AT } from './shipkit.js';

import { hull, mend, jets, hatch, wreck, drifts, sandLay, heaped, blocks, fixedNow, ENG, MOUNT, uSeam, uVisor, uPower, uScan, uScanK, uJet, uLift } from './hull.js';
import { cabin, door, grip, arm, rig, FL, HX, HY, HZ } from './cabin.js';
export { AT };

const RAMP = 3.4, clamp = v => Math.min(1, Math.max(0, v));
export const FIX = 3.6;                                      // seconds a repair takes to watch
export function ship(scene) {
  const g = new T.Group(), base = (() => { let m = height(AT.x, AT.z - 2.1) - .22; for (let i = -3.6; i <= 5; i += .4) for (let j = -2; j <= 2; j += .4) m = Math.max(m, height(AT.x + i, AT.z + j) - FL + .16); return m; })(),   // cabin floor clears the sand under it
     C = new Geo(), Dr = new Geo(), Gr = new Geo(), A = new Geo();
  cabin(C); door(Dr); grip(Gr); arm(A);
  const body = new T.Group(); body.position.set(AT.x, base, AT.z); skin.uniforms.uAt.value.set(AT.x, base, AT.z);
  const dm = Dr.mesh(), gm = Gr.mesh(), am = A.mesh(), slide = new T.Group(); gm.position.set(HX, HY, HZ); am.position.copy(gm.position); am.layers.disable(1); slide.add(dm, gm, am); const H = hull(); body.add(H.mesh, ...Object.values(H.torn), C.mesh(), slide); g.add(body); const lost = wreck(g); drifts(g); const N = mend(), fire = jets(), shut = hatch(); body.add(N.hull, N.visor, N.wing, N.engine, N.rotor, fire, shut);
  const torn = { ...H.torn, ...rig.torn }, neu = { hull: N.hull, visor: N.visor, wing: N.wing, engine: N.engine, ...rig.fix }, ids = Object.keys(neu), age = {}; let spin = 0, last = 0;
  // ramp of sand from the sill down to the ground, plus the tongue that slides in when the door opens
  const floor = base + FL; { const N = 16, M = 20, f = (i, j) => { const t = i / N, X = AT.x + (j / M * 2 - 1) * (1.0 + t * 1.6), Z = AT.z - 1.95 - t * RAMP, e = Math.pow(Math.abs(j / M * 2 - 1), 3); const gy = height(X, Z) - .05, q = 1 - t * t * (3 - 2 * t); return [X, gy + (floor + .03 - gy) * q * (1 - e * .85) + .03 * Math.sin(j * 1.7 + i), Z]; }; g.add(sandLay(N, M, (i, j) => { const q = f(i, j), a = Math.abs(j / M * 2 - 1), k = Math.min(1, (1 - a) * 4, (1 - i / N) * 3); q[1] -= .08 * (1 - k); return [...q, 0, k]; })); }
  const tN = 10, tM = 22, tf = (i, j) => { const t = i / tN, a = j / tM * 2 - 1; return [a * (.98 - t * t * .45) + .10 * Math.sin(t * 5) * t, .10 * (1 - t) * (1 - a * a * .7) + .012 * Math.sin(j * 2 + i * 1.3) - .02 * t - (Math.abs(a) > .99 || t === 1 ? .03 : 0), t * 1.05]; }, tm = sandLay(tN, tM, tf); tm.position.set(AT.x, floor + .01, AT.z - 2.0); g.add(tm);
  // smoke: solid ink puffs that swell and thin out
  const NS = 26, sm = new T.InstancedMesh(new T.IcosahedronGeometry(1, 2), mat(`void main(){ vec3 n=normalize(vN); float q=n3(vW*1.1+vec3(0.,-uTime*.6,0.)), l=dot(n,uSun)+(q-.5)*.7; vec3 c=mix(vec3(.34,.25,.42),vec3(.52,.40,.58),smoothstep(-.1,0.,l)); c=mix(c,vec3(.78,.58,.68),smoothstep(.38,.44,l)); c=mix(c,vec3(.2,.13,.28),pen(vW.y*2.+vW.x+q,.2,8.)*.4*smoothstep(.1,-.3,l)); float hz=1.-exp(-pow(vZ/300.,1.3)); put(mix(c,vec3(.80,.56,.84),hz),(viewMatrix*vec4(n,0.)).xyz*.35,vZ,.31,hz); }`), NS), O = new T.Object3D();
  { const n = sm.geometry.attributes.position.count; sm.geometry.setAttribute('aP', new T.Float32BufferAttribute(new Float32Array(n * 4), 4)); sm.geometry.setAttribute('aId', new T.Float32BufferAttribute(new Float32Array(n), 1)); } sm.frustumCulled = false; g.add(sm);
  const ey = height(...ENG); scene.add(g);
  const S = { g, floor, body, base, power: 0, jet: 0, lift: 0, scan: uScan, scanK: uScanK, mount: MOUNT,
    // repairs: t = seconds since this part was started on. 0 = still broken, FIX or more = done. from = where the parts fly in from (world)
    look(id, t, from) {
      if (age[id] === t) return; age[id] = t; const m = neu[id], done = t >= FIX, k = clamp(t / FIX); m.visible = t > 0; m.material.uniforms.uB.value = done ? 99 : t; if (from) m.material.uniforms.uFrom.value.set(from.x - AT.x, from.y - base, from.z - AT.z);
      if (done || !t) m.layers.enable(1); else m.layers.disable(1); if (torn[id]) torn[id].visible = t < .55;
      if (id === 'visor') uVisor.value = clamp((k - .15) / .7); if (id === 'nav') { rig.uNav.value = clamp((k - .6) / .4); rig.course.visible = k > .8; rig.holo.scale.setScalar(1 + .3 * clamp((k - .8) / .2)); } if (id === 'life') rig.uLife.value = clamp((k - .2) / .8);
      if (id === 'wing') fixedNow.wing = t > 0; if (id === 'engine') { fixedNow.engine = t > 0; lost.visible = !t; sm.visible = !t; N.rotor.visible = t > 1.9; N.rotor.scale.setScalar(clamp((t - 1.9) / .5)); S.power = clamp((k - .72) / .28); }
      uSeam.value = rig.uLit.value = ids.reduce((a, i) => a + clamp((age[i] || 0) / FIX), 0) / ids.length;
    }, seal: v => { shut.visible = v; }, land: id => neu[id].land, lit: v => { rig.uLit.value = v; }, open: 0, uAlarm, eye: [AT.x + .02, AT.z - .58],
    // o: 0 shut .. 1 open; reach: 0 hand out of sight .. 1 on the handle; pull shakes the arm
    set(o, reach, shake = 0) { S.open = o; uOpen.value = Math.min(1, o * 1.25); slide.position.x = -2.12 * o; const r = 1 - reach, e = r * r; am.visible = reach > .01; am.position.set(HX - .34 * e + Math.sin(shake * 61) * .004 * (shake ? 1 : 0), HY - 1.0 * e, HZ + .30 * e); am.rotation.set(-.3 * e, 0, .5 * e); gm.rotation.x = 0; tm.position.z = AT.z - 2.95 + 1.0 * Math.min(1, Math.max(0, o * 1.5 - .1)); tm.visible = o > .05; },
    // move the whole ship: dx,dy,dz from where it lies, then turned. Everything in the sand stays behind
    fly(dx, dy, dz, yaw = 0, pitch = 0, roll = 0) { body.position.set(AT.x + dx, base + dy, AT.z + dz); body.rotation.set(roll, yaw, pitch, 'YZX'); skin.uniforms.uAt.value.copy(body.position); },
    update(t) { const dt = Math.min(.1, Math.max(0, t - last)); last = t; spin += dt * (.5 * S.power + 16 * Math.max(S.jet, S.lift)); N.rotor.rotation.x = spin; uPower.value = S.power * (.72 + .10 * Math.sin(t * 2.4) + .28 * S.jet); uJet.value = S.jet; uLift.value = S.lift; fire.visible = S.jet > .02 || S.lift > .02; if (!sm.visible) return; for (let i = 0; i < NS; i++) { const k = (t * .055 + i / NS) % 1, w = i * 2.4; O.position.set(ENG[0] - .3 + k * 15 + Math.sin(w + k * 5) * (.2 + k * 1.3), ey + 1.1 + k * 12 + Math.sin(k * 9 + w) * .4, ENG[1] - k * 9 + Math.cos(w * 1.7) * (.2 + k * 1.4)); const s = (.28 + 2.3 * Math.pow(k, .75)) * Math.min(1, (1 - k) * 2.6); O.scale.set(s * 1.15, s * .9, s); O.rotation.set(w, w * 2 + t * .1, 0); O.updateMatrix(); sm.setMatrixAt(i, O.matrix); } sm.instanceMatrix.needsUpdate = true; },
    // walking: ground height including the cabin floor and ramp, and what the hull blocks
    ground(x, z) { const X = x - AT.x, Z = z - AT.z, h = height(x, z) + heaped(x, z); if (Z > -2.1 && Z < 1.6 && X > -3.4 && X < 2.95) return floor; if (Z <= -2.1 && Z > -1.95 - RAMP && Math.abs(X) < 1.0 + (-1.95 - Z) / RAMP * 1.5) { const t = (-1.95 - Z) / RAMP; return Math.max(h, h + (floor - h) * (1 - t * t * (3 - 2 * t))); } return h; },
    // the cabin and its doorway are worked out by hand; everywhere else the hull's real shape decides
    lost, near: (x, z) => Math.hypot(x - AT.x, z - AT.z) < 13, cabin(x, z, y = floor) { const X = x - AT.x, Z = z - AT.z; return y < floor + 1.4 && y > floor - 1.6 && (X > -3.4 && X < 2.95 && Z > -2.1 && Z < 1.6 || S.open > .9 && Math.abs(X) < .95 && Z <= -1.9 && Z > -3.1); },
    free(x, z, y) { const X = x - AT.x, Z = z - AT.z; if (S.exact?.(x, z, y) && !S.cabin(x, z, y)) return true; if (X > -3.05 && X < 1.15 && Z > -1.4 && Z < 1.15) return !(X < -1.6 && Z > .45) && !(X > -.62 && X < 1.05 && Z > .88); if (S.open > .9 && Math.abs(X) < .74 && Z <= -1.4 && Z > -2.95) return true; return !blocks(x, z); } };
  S.set(0, 0); for (const id of ids) S.look(id, 0); return S;
}
