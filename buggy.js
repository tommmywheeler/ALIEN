// The dune buggy: the first repair by hand, how it drives, its cameras, sound, dust and tracks. Its shape is in buggymodel.js.
import * as T from 'three';
import { U, height } from './ink.js';
import { sandMesh } from './shipkit.js';
import { CRASH, WORLD_R } from './sites.js';
import { BAY } from './mothership.js'; import { RES } from './data.js';
import { model, trails, look, M4, V, RADIUS, WHEELS, EYE, COLUMN, TILT } from './buggymodel.js';

const cl = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), ease = (a, b, x) => { x = cl((x - a) / (b - a)); return x * x * (3 - 2 * x); }, mix = (a, b, t) => a + (b - a) * t, { abs, sin, cos, exp, hypot, sign, random } = Math;

/* ---------- physics. Everything is per kilogram, so forces are accelerations. ---------- */
const GRAV = 13, COM = .62, TOP = .72 - COM, TRAVEL = .46, SPRING = GRAV / 4 / .24, DAMP = 1.75, INERTIA = [1.25, 1.75, .85];     // COM = height of the balance point, TOP = where the springs start above it
const HULL = [[-.5, -.26, -1.65], [.5, -.26, -1.65], [-.5, -.26, 1.65], [.5, -.26, 1.65], [0, -.10, -1.86], [0, .0, 1.98], [-.46, 1.17, -.1], [.46, 1.17, -.1], [-.46, 1.17, .6], [.46, 1.17, .6], [-1.24, -.1, -1.42], [1.24, -.1, -1.42], [-1.24, -.1, 1.4], [1.24, -.1, 1.4], [0, -.25, -.7], [0, -.25, 0], [0, -.25, .7]];
const EDGE = [[-1.15, -1.75], [0, -1.88], [1.15, -1.75], [1.24, -.8], [1.24, .1], [1.24, 1], [1.15, 1.85], [0, 1.98], [-1.15, 1.85], [-1.24, 1], [-1.24, .1], [-1.24, -.8]];
let surf = height;                       // what the wheels roll on: sand, roads, ramps and floors
class Body {
  constructor() { this.p = V(); this.q = new T.Quaternion(); this.v = V(); this.w = V(); this.X = V(1, 0, 0); this.Y = V(0, 1, 0); this.Z = V(0, 0, 1); this.safe = V(); this.air = 0; this.down = 4; this.hit = 0; this.land = 0; this.still = 0; this.turned = 0; this.near = []; this.wheels = WHEELS.map(([x, z]) => ({ x: x * 1, sx: x * 1.02, z, c: .24, R: RADIUS, on: false, n: V(0, 1, 0), at: V(), spin: 0, rate: 0, slip: 0, off: 0, load: 0 })); this.F = V(); this.Q = V(); this.axes(); }
  axes() { this.X.set(1, 0, 0).applyQuaternion(this.q); this.Y.set(0, 1, 0).applyQuaternion(this.q); this.Z.set(0, 0, 1).applyQuaternion(this.q); }
  get yaw() { return Math.atan2(this.Z.x, this.Z.z); }
  place(x, y, z, yaw) { this.p.set(x, y + COM, z); this.q.setFromAxisAngle(V(0, 1, 0), yaw); this.v.set(0, 0, 0); this.w.set(0, 0, 0); this.axes(); this.safe.copy(this.p); this.still = 0; for (const w of this.wheels) w.c = .2; }
  push(r, x, y, z) { this.F.x += x; this.F.y += y; this.F.z += z; this.Q.x += r.y * z - r.z * y; this.Q.y += r.z * x - r.x * z; this.Q.z += r.x * y - r.y * x; }
  // a sudden knock j along (nx,ny,nz) at r from the balance point
  knock(r, nx, ny, nz, j) { this.v.x += nx * j; this.v.y += ny * j; this.v.z += nz * j; tq.set(r.y * nz - r.z * ny, r.z * nx - r.x * nz, r.x * ny - r.y * nx).multiplyScalar(j); this.spinBy(tq); }
  spinBy(t) { const a = t.dot(this.X) / INERTIA[0], b = t.dot(this.Y) / INERTIA[1], c = t.dot(this.Z) / INERTIA[2]; this.w.addScaledVector(this.X, a).addScaledVector(this.Y, b).addScaledVector(this.Z, c); }
  soft(r, nx, ny, nz) { tq.set(r.y * nz - r.z * ny, r.z * nx - r.x * nz, r.x * ny - r.y * nx); const a = tq.dot(this.X), b = tq.dot(this.Y), c = tq.dot(this.Z); return 1 / (1 + a * a / INERTIA[0] + b * b / INERTIA[1] + c * c / INERTIA[2]); }
  step(h, I) {
    const { p, v, w, X, Y, Z, F, Q } = this; F.set(0, -GRAV, 0); Q.set(0, 0, 0); let on = 0; mean.set(0, 0, 0); const flat = hypot(v.x, v.z), speed = -(v.x * Z.x + v.y * Z.y + v.z * Z.z);
    for (let i = 0; i < 4; i++) {
      const k = this.wheels[i], ax = p.x + X.x * k.sx + Y.x * TOP + Z.x * k.z, ay = p.y + X.y * k.sx + Y.y * TOP + Z.y * k.z, az = p.z + X.z * k.sx + Y.z * TOP + Z.z * k.z, hx = ax - Y.x * (TRAVEL - k.c), hz = az - Y.z * (TRAVEL - k.c);
      const g = surf(hx, hz), n = k.n.set(g - surf(hx + .3, hz), .3, g - surf(hx, hz + .3)).normalize(), co = Y.dot(n); k.on = false; k.slip *= exp(-h * 8); let N = 0;
      const t = co > .25 ? ((ax - hx) * n.x + (ay - g) * n.y + (az - hz) * n.z - k.R) / co : 9, c = TRAVEL - t;
      if (c <= 0) { k.c = Math.max(0, k.c - h * 3.2); if (I.gas && !I.hand) k.rate += (I.gas * 46 - k.rate) * h * 3; k.spin += k.rate * h; k.load = 0; continue; }
      k.on = true; on++; mean.add(n); const s = Math.min(t, TRAVEL), r = rr.set(ax - Y.x * s - n.x * k.R - p.x, ay - Y.y * s - n.y * k.R - p.y, az - Y.z * s - n.z * k.R - p.z); k.at.copy(r).add(p); k.c = Math.min(c, .47);
      const vx = v.x + w.y * r.z - w.z * r.y, vy = v.y + w.z * r.x - w.x * r.z, vz = v.z + w.x * r.y - w.y * r.x, sink = -(vx * n.x + vy * n.y + vz * n.z);
      N = SPRING * Math.min(c, .7) + DAMP * (sink > 0 ? .8 : 1.15) * sink; if (c > .39) N += 260 * (Math.min(c, .7) - .39) + Math.max(0, sink) * 9; N = cl(N, 0, 110); k.load = N;
      // which way this wheel points along the sand, and sideways
      const st = i < 2 ? I.steer : 0, cs = cos(st), sn = sin(st); f0.set(-Z.x * cs - X.x * sn, -Z.y * cs - X.y * sn, -Z.z * cs - X.z * sn); f0.addScaledVector(n, -f0.dot(n)).normalize(); s0.crossVectors(f0, n);
      const vf = vx * f0.x + vy * f0.y + vz * f0.z, vs = vx * s0.x + vy * s0.y + vz * s0.z, rear = i > 1; let mu = (rear ? 1.16 : 1.24) * (1 + .16 * I.tyres), steep = cl((.90 - n.y) * 2.6 * (1 - .42 * I.tyres), 0, .8);
      let along = 0; if (I.park || (I.hand && rear)) along = -vf * .25 / h * (I.park ? .9 : .25); else if (I.brake) along = -sign(vf) * Math.min(abs(vf) * .2 / h, I.brake * 3.6); else if (I.gas) along = I.gas * .25 * I.pull * (1 - steep * (I.gas * f0.y > 0 ? 1 : 0)) * Math.max(0, 1 - (vf / (I.gas > 0 ? I.top : 12)) ** 2 * (vf * I.gas > 0 ? 1 : 0)); 
      if (!I.park) along -= .25 * (sign(vf) * Math.min(abs(vf) * 2, 1) * (I.gas ? .5 : 1.5) + vf * .045);
      let side = -vs * .25 * Math.min(.8 / h, (I.park ? 60 : 9.5 + 40 * exp(-flat / 1.6))), cap = mu * N; if (rear) { if (I.hand) side = cl(side, -cap * .32, cap * .32); else if (I.gas > 0) cap *= 1 - .13 * I.gas * cl(flat / 9); }
      const need = hypot(along, side); if (need > cap) { const q = cap / need; k.slip = Math.max(k.slip, cl((1 - q) * 1.2)); along *= q; side *= q; }
      const lift = r.dot(Y) * .52; r2.copy(r).addScaledVector(Y, -lift); this.push(r, n.x * N, n.y * N, n.z * N); this.push(r2, f0.x * along + s0.x * side, f0.y * along + s0.y * side, f0.z * along + s0.z * side);
      const want = (I.hand && rear) || I.park ? 0 : vf / k.R + I.gas * cl(1 - flat / 11) * 26; k.rate += (want - k.rate) * Math.min(1, h * 22); k.spin += k.rate * h; k.slip = Math.max(k.slip, I.gas ? cl(1 - flat / 7) * .8 * abs(I.gas) : 0);
    }
    this.speed = speed; this.down = on;
    // help it stay the right way up: gently in the air, firmly when it leans a long way
    if (on) mean.normalize(); else mean.set(surf(p.x + v.x * .35 - .8, p.z + v.z * .35) - surf(p.x + v.x * .35 + .8, p.z + v.z * .35), 2.4, surf(p.x + v.x * .35, p.z + v.z * .35 - .8) - surf(p.x + v.x * .35, p.z + v.z * .35 + .8)).normalize();
    const lean = Y.dot(mean); if (!I.limp && lean > -.35 && (on < 3 || lean < .88)) { tq.crossVectors(Y, mean).multiplyScalar(on ? 9 : 7); Q.add(tq); const d = w.dot(Y); Q.x -= (w.x - Y.x * d) * 2.3; Q.y -= (w.y - Y.y * d) * 2.3; Q.z -= (w.z - Y.z * d) * 2.3; } if (!on && I.steer) Q.addScaledVector(Y, I.steer * 3);
    if (on > 1) { const d = w.dot(Y); Q.addScaledVector(Y, -d * (I.hand ? .9 : 1.5) + (I.hand ? I.steer * 8 * cl(flat / 8) * cl(1.45 - abs(Math.atan2(v.dot(X), Math.max(.1, speed))))  : 0)); }
    v.addScaledVector(F, h); v.multiplyScalar(1 - h * .0015 * flat); tq.copy(Q).multiplyScalar(h); this.spinBy(tq); w.multiplyScalar(exp(-h * .5)); const wl = w.length(); if (wl > 7) w.multiplyScalar(7 / wl); const vl = v.length(); if (vl > 58) v.multiplyScalar(58 / vl);
    p.addScaledVector(v, h); if (wl > 1e-5) { dq.setFromAxisAngle(tq.copy(w).normalize(), Math.min(wl, 7) * h); this.q.premultiply(dq).normalize(); } this.axes();
    // frame, cage and tyre walls against the sand
    for (const [x, y, z] of HULL) { const r = rr.set(X.x * x + Y.x * y + Z.x * z, X.y * x + Y.y * y + Z.y * z, X.z * x + Y.z * y + Z.z * z), a = p.x + r.x, b = p.z + r.z, g = surf(a, b), pen = g - p.y - r.y; if (pen <= 0) continue;
      const n = f0.set(g - surf(a + .3, b), .3, g - surf(a, b + .3)).normalize(), vx = v.x + w.y * r.z - w.z * r.y, vy = v.y + w.z * r.x - w.x * r.z, vz = v.z + w.x * r.y - w.y * r.x, vn = vx * n.x + vy * n.y + vz * n.z; p.y += Math.min(pen * .35, .12); if (vn >= 0) continue; const j = -vn * 1.05 * this.soft(r, n.x, n.y, n.z); if (vn < -4) this.land = Math.max(this.land, -vn / 12); r2.copy(r); this.knock(r2, n.x, n.y, n.z, j); const tx = vx - vn * n.x, ty = vy - vn * n.y, tz = vz - vn * n.z, tl = hypot(tx, ty, tz); if (tl > .05) this.knock(r2, -tx / tl, -ty / tl, -tz / tl, Math.min(j * (x || y > -.2 ? .4 : .06), tl * .25)); }
    this.turned = Y.y < .35 ? this.turned + h : 0; if (on) { if (this.air > .22) this.land = Math.max(this.land, cl(-this.fall / 11) + .08); this.air = 0; } else { this.air += h; } this.fall = v.y;
    if (!isFinite(p.x + p.y + p.z + v.x + w.x + this.q.x)) { const s = this.safe; this.place(s.x, surf(s.x, s.z) + .3, s.z, 0); }
  }
  bounce(nx, nz, cx, cz, hard) { const r = rr.set(cx - this.p.x, -.15, cz - this.p.z), vx = this.v.x - this.w.y * -r.z, vz = this.v.z - this.w.y * r.x, k = vx * nx + vz * nz; if (k >= 0) return; const j = -k * (k < -3 ? 1.35 : 1) * this.soft(r, nx, 0, nz); r.y = 0; this.knock(r, nx, 0, nz, j); const t = (vx * -nz + vz * nx) * .10; this.v.x += nz * t; this.v.z -= nx * t; if (k < -2.5) hard(cx, this.p.y - .1, cz, nx, nz, cl(-k / 16)); }
}
const tq = V(), dq = new T.Quaternion(), rr = V(), r2 = V(), f0 = V(), s0 = V(), mean = V();

export function make(G) {
  const { me, keys, joy, cam } = G, snd = G.snd, M = model(), g = M.g, b = new Body(), dust = trails(G.scene, height), I = { gas: 0, steer: 0, brake: 0, hand: 0, park: 1, tyres: 0, pull: 10, top: 32, limp: 0 }; G.scene.add(g); M.cable.visible = false;
  surf = (x, z) => G.ground(x, z, b.p.y + .35); g.userData.moves = true;
  let st = 0, dug = 0, step = 0, carry = false, start = -1, power = 0, riding = false, view = 'chase', off = 9, was = true, boost = 1, burn = 0, shake = 0, steer = 0, sweep = 0, flip = 0, taught = 0, horn = 0, paint = null, asleep = false, engine = 0;
  // st: 0 buried, 1 strapped down, 2 on its side, 3 needs its wheel, 4 battery out, 5 ready to start, 6 yours

  /* ---------- where it fell ---------- */
  const shut = (x, z, y) => !G.craft.free(x, z) || G.blocks.some(f => f(x, z, y)), clear = (x, z, r) => { const y = height(x, z) + .5; for (let i = 0; i < 10; i++) if (shut(x + cos(i * .628) * r, z + sin(i * .628) * r, y)) return false; return !shut(x, z, y) && !G.solids.some(o => !o.buggy && hypot(o.x - x, o.z - z) < o.r + r * .8); };
  const home = { x: BAY.x, z: BAY.z, yaw: (BAY.yaw || 0) + .3 }; for (let i = 0; i < 24 && !clear(home.x, home.z, 3); i++) { home.x -= sin(BAY.yaw || 0); home.z -= cos(BAY.yaw || 0); }
  const loose = { x: home.x - 8, z: home.z - 9, a: .4 }; for (let i = 0; i < 16; i++) { const a = -2.4 + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * .36, x = home.x + cos(a) * 12, z = home.z + sin(a) * 12; if (clear(x, z, 1.2)) { loose.x = x; loose.z = z; break; } }
  const cy = cos(home.yaw), sy = sin(home.yaw), local = (x, z) => [home.x + x * cy + z * sy, home.z - x * sy + z * cy], put = (x, z) => { const [a, c] = local(x, z); return height(a, c); };
  const spill = M.spill(put), strap = M.strap((x, z) => put(x - .85, z)); for (const o of [spill, strap]) { o.position.set(home.x, 0, home.z); o.rotation.y = home.yaw; G.scene.add(o); } { const [a, c] = local(-.85, 0); strap.position.set(a, 0, c); }
  // the sand it is buried in: a heap that shrinks as you dig
  const NM = 34, SIZE = 8, heapAt = (i, j, k) => { const x = (i / NM - .5) * SIZE - .7, z = (j / NM - .5) * SIZE, [a, c] = local(x, z), rim = ease(1, .72, hypot(x + .7, z) / (SIZE / 2)), h = (1.75 * exp(-((x + .25) ** 2) / 1.3 - ((z - .9) ** 2) / 2.2) + .95 * exp(-((x + 1.6) ** 2) / 1.9 - ((z + .9) ** 2) / 2.6)) * k ** .8 + .30 * exp(-((x + .8) ** 2 + z * z) / 5) * Math.max(k, .25) + .05 * sin(x * 3.1 + z * 1.7) * k; return [a, height(a, c) - .10 + (h + .11 * Math.min(1, k * 3)) * rim, c, 0]; };
  const mound = sandMesh(NM, NM, (i, j) => heapAt(i, j, 1)); mound.frustumCulled = false; G.scene.add(mound); let heaped = 1; const heap = k => { if (abs(k - heaped) < .004) return; heaped = k; const P = mound.geometry.attributes.position; for (let i = 0; i <= NM; i++) for (let j = 0; j <= NM; j++) { const q = heapAt(i, j, k); P.setXYZ(i * (NM + 1) + j, q[0], q[1], q[2]); } P.needsUpdate = true; mound.geometry.computeVertexNormals(); mound.visible = k > .01; };
  // the wheel rolled away and left a line in the sand
  function rolled() { const [ax, az] = local(1.2, -1.4); let p = null; for (let i = 0; i <= 60; i++) { const t = i / 60, x = mix(ax, loose.x, t) + sin(t * 3.14) * 2.2, z = mix(az, loose.z, t) - sin(t * 3.14) * 1.5, d = p ? hypot(x - p[0], z - p[1]) : 0; if (p && d > 0) dust.track.add(0, x, z, (x - p[0]) / d, (z - p[1]) / d, .9, .17, 1e6); p = [x, z]; } dust.track.lift(0); }
  const bodies = [0, 1].map(() => ({ x: 0, z: 0, r: .85, buggy: true })); G.solids.push(...bodies); const at = G.buggyAt = { x: home.x, z: home.z }, pin = { n: 'Wheel', x: loose.x, z: loose.z, c: 'goal' };

  /* ---------- the first repair ---------- */
  let lift = 0, prog = 0, tick = 0; const pivot = V(), pose = (deg, sink) => { // lying on its left side, turning about the edge of the tyres
    const a = deg * Math.PI / 180; b.q.setFromEuler(new T.Euler(-.05, home.yaw, a, 'YXZ')); b.axes(); pivot.set(home.x, height(home.x, home.z) - sink, home.z); b.p.copy(pivot).addScaledVector(b.X, 1.24).addScaledVector(b.Y, COM); b.v.set(0, 0, 0); b.w.set(0, 0, 0); };
  const HOLD = [1.7, 1.1, 2.7, 2.6, 1.5, .35], SAY = ['clear the sand', 'undo the strap', 'heave it upright', 'bolt the wheel on', 'plug the battery in', 'press start'];
  const mid = () => st < 3 ? { x: home.x - .9 * cy, z: home.z + .9 * sy } : b.p;
  const fix = { pos: mid, r: 4, get hold() { return HOLD[st] || .4; }, label: () => st > 5 || start >= 0 || (st === 3 && !carry) ? '' : st === 3 && b.w.length() > .4 ? '' : SAY[st], act() { step = 0; tick = 0;
    if (st === 0) { G.toast(['One side is clear. Keep digging', 'Nearly free', 'It is a dune buggy! A strap still holds it down'][dug]); if (++dug >= 3) st = 1; }
    else if (st === 1) { st = 2; strap.visible = false; snd.noise(.25, 3500, 300, .35); snd.tone(420, .3, .12, 'triangle', 90); G.toast('The strap is off. Push it back on its wheels'); }
    else if (st === 2) { st = 3; b.w.copy(b.Z).multiplyScalar(-1.7); b.v.crossVectors(b.w, tq.copy(b.p).sub(pivot)); b.wheels[1].R = .17; snd.noise(.9, 260, 900, .3, 'bandpass', 1.2, .2); me.kick = -.03; G.pins.push(pin); soon = 1.6; }
    else if (st === 3) { st = 4; carry = false; b.wheels[1].R = RADIUS; unpin(); clunk(.5); G.toast('Solid. The battery cable has come out'); }
    else if (st === 4) { st = 5; M.plug(1); clunk(.3, 2); snd.tone(300, .35, .10, 'sine', 900); burst(-.85, .8, .14, 10); G.toast('It has power. Press start'); }
    else if (st === 5) { start = 0; snd.tone(700, .07, .10, 'square', 600); }
    G.save(); } };
  const unpin = () => { const i = G.pins.indexOf(pin); if (i >= 0) G.pins.splice(i, 1); }; G.use(fix);
  G.use({ x: loose.x, z: loose.z, r: 2.6, hold: .45, label: () => st === 3 && !carry ? 'pick up the wheel' : '', act() { carry = true; unpin(); snd.noise(.3, 900, 200, .3); snd.tone(120, .2, .15, 'sine', 70); G.fx(loose.x, height(loose.x, loose.z), loose.z, 12, .5, 2); G.toast('Heavy, but you can carry it. Take it to the buggy'); } });
  const clunk = (v, f = 1) => { snd.noise(.22, 1500 * f, 110, .5 * v); snd.tone(110 * f, .25, .4 * v, 'sine', 45); snd.tone(523 * f, .3, .05 * v, 'sine', 515 * f); };
  const world = (x, y, z, out = V()) => out.set(x, y - COM, z).applyQuaternion(b.q).add(b.p), burst = (x, y, z, n) => { const q = world(x, y, z); dust.grain(q.x, q.y, q.z, 0, 2.5, 0, n, 5, 1); };
  let soon = 0; function repairing(dt) {
    if (soon > 0 && (soon -= dt) <= 0 && st === 3 && !carry) G.toast('It lost a wheel. Follow the line it left in the sand');
    const busy = G.near === fix && G.holding > 0 ? G.holding : 0; prog += (busy - prog) * (1 - exp(-dt * (busy ? 14 : 5))); const beat = n => { const k = Math.floor(busy * n); if (busy && k !== tick) { tick = k; return true; } if (!busy) tick = 0; return false; };
    if (st === 0) { heap(1 - (dug + prog) / 3 * .86); if (beat(4)) { snd.noise(.35, 1800, 500, .25, 'bandpass', .8, .08); const [x, z] = local(-1 + random(), random() * 2 - 1); dust.grain(x, height(x, z) + .8, z, (me.p.x - x) * .8, 3, (me.p.z - z) * .8, 14, 2.5); dust.puff(x, height(x, z) + .6, z, 0, .7, 0, .6, 1.6); } pose(86, .32); }
    else if (st === 1) { heap(.14); pose(86, .32); if (beat(5)) { snd.noise(.06, 4200, 1800, .2); snd.tone(260 + busy * 200, .06, .05, 'square'); } strap.position.y = sin(G.time * 40) * .008 * prog; }
    else if (st === 2) { const k = prog, rock = sin(G.time * 5.2) * 3.2 * k * (1 - k * .6); lift += ((busy ? ease(0, 1, k) * 42 : 0) - lift) * (1 - exp(-dt * 7)); heap(.14 - .10 * k); pose(86 - lift - rock, .32 * (1 - cl(lift / 25))); if (beat(6)) { snd.noise(.5, 180, 420, .25, 'bandpass', 3, .15); snd.tone(70 + busy * 40, .5, .07, 'sawtooth', 60 + busy * 60); G.fx(home.x, height(home.x, home.z), home.z, 8, 1.6, 1.6); } }
    else if (st === 3) { heap(.03); b.wheels[1].R = busy ? mix(.17, RADIUS, ease(.15, .95, prog)) : b.wheels[1].R; if (busy) { asleep = false; if (beat(10)) { snd.noise(.05, 3800, 1500, .22); snd.tone(180, .05, .1, 'square', 140); } } else if (b.wheels[1].R > .18) { b.wheels[1].R = Math.max(.17, b.wheels[1].R - dt); asleep = false; } }
    else if (st === 4) { M.plug(ease(.1, .95, prog)); if (beat(5) && busy > .6) burst(-.85, .8, .14, 3); }
    if (start >= 0) { const o = start; start += dt; const on = t => o < t && start >= t, cough = v => { snd.noise(.45, 300, 70, .5 * v); snd.tone(75, .45, .35 * v, 'sawtooth', 32); asleep = false; b.w.addScaledVector(b.Z, .55 * v * sign(random() - .5)); b.w.addScaledVector(b.X, .35 * v); const q = world(0, .7, 1.9); for (let i = 0; i < 4; i++) dust.puff(q.x, q.y, q.z, b.Z.x * 2 + random() - .5, .8, b.Z.z * 2 + random() - .5, .45, 1.4); };
      if (on(.35)) cough(.7); if (on(1.35)) cough(1); if (on(1.75)) cough(.6); power = start < .35 ? 0 : start < 2.4 ? .3 + .2 * sin(start * 40) : Math.min(1, (start - 2.4) / .9); if (on(2.4)) { snd.tone(60, 1.3, .3, 'sawtooth', 170); snd.noise(1.2, 200, 1600, .25, 'bandpass', 1.2, .3); b.w.addScaledVector(b.X, -.6); asleep = false; } if (start > 2.4) sweep = (start - 2.4) * .9;
      if (on(2.9)) { snd.tone(660, .16, .08, 'triangle'); } if (on(3.1)) snd.tone(990, .35, .08, 'triangle'); if (start > 3.7) { start = -1; ready(); G.toast(G.TOUCH ? 'It runs! Tap the button beside it to get in' : 'It runs! Press E beside it to get in'); G.save(); } }
  }
  function ready() { st = 6; dug = 3; power = 1; sweep = 1.4; G.flags.buggy = 1; for (const w of b.wheels) w.R = RADIUS; heap(.03); strap.visible = false; M.plug(1); carry = false; unpin(); }

  /* ---------- interface ---------- */
  G.$('extra').insertAdjacentHTML('beforeend', `<style>#bug{position:fixed;right:16px;bottom:16px;min-width:176px;padding:6px 14px 10px;background:#2c1f44d9;border:2px solid var(--ink);pointer-events:none}body:not(.playing) #bug,body:not(.playing) #bugkeys,body:not(.playing) #bugtouch{display:none}#bug.in{opacity:0}#bug b{font-size:46px;line-height:.95;font-weight:800;color:var(--gold);display:inline-block;min-width:74px;text-align:right;margin-right:8px}#bug .t{height:9px;margin-top:6px;border:2px solid var(--ink);background:#1f1230}#bug .t i{display:block;height:100%;background:#ff9a3d;transform-origin:0 0}
  #bugkeys{position:fixed;left:50%;bottom:18px;transform:translateX(-50%);display:flex;flex-wrap:wrap;justify-content:center;gap:4px 18px;max-width:min(700px,calc(100vw - 480px));padding:7px 16px;background:#2c1f44d9;border:2px solid var(--ink);pointer-events:none}#bugkeys b{color:var(--gold);font-weight:800}#bugflip{position:fixed;left:50%;top:62%;transform:translateX(-50%);padding:8px 16px;border:2px solid var(--ink);background:linear-gradient(90deg,#b8862a var(--k,0%),#3a2a55 var(--k,0%));font-size:19px;pointer-events:none}
  #bugtouch{position:fixed;right:16px;bottom:120px;display:grid;grid-template-columns:auto auto;gap:8px;z-index:2}body.buggy #touch{display:none!important}@media(max-width:900px){#bugkeys{display:none}#bug{min-width:130px;bottom:16px}}</style>
  <div id="bug" hidden><b>0</b>km/h<div class="t" hidden><i></i></div></div><div id="bugkeys" hidden></div><div id="bugflip" hidden>Hold R to flip upright</div><div id="bugtouch" hidden><button data-b="KeyE">Get out</button><button data-b="KeyQ">View</button><button data-b="Space">Slide</button><button data-b="ShiftLeft">Boost</button><button data-b="KeyR">Flip</button></div>`);
  const $ = G.$, hud = $('bug'), num = hud.querySelector('b'), bar = hud.querySelector('.t'), fill = bar.firstChild, tips = $('bugkeys'), flipper = $('bugflip'), pads = $('bugtouch');
  for (const e of pads.children) { const k = e.dataset.b; e.addEventListener('pointerdown', () => { keys[k] = 1; if (k === 'KeyQ') toggle(); }); for (const n of ['pointerup', 'pointercancel', 'pointerleave']) e.addEventListener(n, () => keys[k] = 0); }
  const teach = () => { const P = G.pad?.used; flipper.textContent = P ? 'Hold LB to flip upright' : 'Hold R to flip upright'; tips.innerHTML = (P ? [['RT', 'go'], ['LT', 'brake'], ['Left stick', 'steer'], ['A', 'slide'], ...(G.up.boost ? [['RB', 'boost']] : []), ['Y', 'driver view'], ['B', 'horn'], ['LB', 'flip upright'], ['X', 'get out']] : [['W S', 'drive and brake'], ['A D', 'steer'], ['Space', 'slide'], ...(G.up.boost ? [['Shift', 'boost']] : []), ['Q', 'driver view'], ['F', 'horn'], ['R', 'flip upright'], ['E', 'get out']]).map(([a, c]) => `<span><b>${a}</b> ${c}</span>`).join(''); };
  const show = on => { hud.hidden = !on; tips.hidden = !on || taught > 60 || G.TOUCH; pads.hidden = !on || !G.TOUCH; flipper.hidden = true; document.body.classList.toggle('buggy', on); };
  G.on('pad', () => { taught = 0; teach(); if (riding) tips.hidden = G.TOUCH; });
  const toggle = () => { view = view === 'chase' ? 'seat' : 'chase'; me.yaw = b.yaw; me.pit = view === 'seat' ? -.15 : -.13; idle = 9; fresh = true; hud.classList.toggle('in', view === 'seat'); };
  G.on('key', c => { if (!riding) return; if (c === 'KeyQ') toggle(); if (c === 'KeyF') { snd.tone(392, .42, .12, 'sawtooth', 390); snd.tone(494, .42, .10, 'sawtooth', 492); snd.tone(196, .42, .10, 'triangle', 195); } });

  /* ---------- getting in and out ---------- */
  function mount() { riding = true; was = true; asleep = false; G.mount = rider; me.v.set(0, 0, 0); me.yaw = b.yaw; me.pit = view === 'seat' ? -.15 : -.13; idle = 9; fresh = true; b.w.addScaledVector(b.Z, .5); snd.noise(.3, 900, 200, .3); snd.tone(60, .9, .2, 'sawtooth', 120); teach(); show(true); hud.classList.toggle('in', view === 'seat'); boostSeen(); if (G.spawn && !G.spawn.hub) G.spawn = null; }
  const boostSeen = () => { bar.hidden = !G.up.boost; };
  function outAt() { for (const k of [1, 1.35, 1.8, 2.5]) for (const [x, z] of [[-2.0, .1], [2.0, .1], [-2.0, 1.4], [2.0, 1.4], [0, 3.1], [0, -3.0]]) { const a = b.p.x + (cos(b.yaw) * x + sin(b.yaw) * z) * k, c = b.p.z + (cos(b.yaw) * z - sin(b.yaw) * x) * k; if (!shut(a, c, height(a, c) + .4) && !G.solids.some(o => hypot(o.x - a, o.z - c) < o.r + .45)) return [a, c]; } return [b.p.x, b.p.z]; }
  function step_out() { release(); const [x, z] = outAt(); me.p.set(x, G.ground(x, z, b.p.y + .6), z); me.v.set(0, 0, 0); me.g = true; me.yaw = b.yaw; me.pit = 0; snd.noise(.3, 700, 160, .3); G.save(); }
  function release() { riding = false; off = 0; if (G.mount === rider) G.mount = null; I.gas = I.brake = I.hand = 0; I.steer = steer = 0; show(false); cam.fov = G.baseFov?.() || 62; cam.updateProjectionMatrix(); }
  G.use({ pos: () => b.p, r: 3.6, label: () => st > 5 && !riding && off > .4 && !G.burden ? 'drive the buggy' : '', act: mount });

  /* ---------- hitting things ---------- */
  const knocked = (x, y, z, nx, nz, k) => { shake = Math.max(shake, k); if (riding) G.rumble?.(.35 + k * .65, 220); dust.grain(x, y + .3, z, nx * 5, 2.5, nz * 5, Math.ceil(6 + k * 22), 7, 1); dust.puff(x, y, z, nx * 2, 1, nz * 2, .8, 1.2); snd.noise(.35, 2200, 120, .25 + .45 * k); snd.tone(90, .35, .15 + .3 * k, 'sine', 38); snd.tone(410, .3, .05 * k + .02, 'triangle', 380); };
  let scan = 0; function walls(dt) {
    const p = b.p; if ((scan -= dt) < 0) { scan = .3; b.near.length = 0; for (const o of G.solids) if (!o.buggy && !(o.w && G.touch.on(o.x, o.z)) && (o.x - p.x) ** 2 + (o.z - p.z) ** 2 < (o.r + 26) ** 2) b.near.push(o); }
    for (const o of b.near) for (const q of [-1.15, 0, 1.15]) { const cx = p.x + b.Z.x * q, cz = p.z + b.Z.z * q, dx = cx - o.x, dz = cz - o.z, d = hypot(dx, dz), r = o.r + 1.02; if (d >= r || d < 1e-4) continue; const nx = dx / d, nz = dz / d; p.x += nx * (r - d); p.z += nz * (r - d); b.bounce(nx, nz, cx - nx * .95, cz - nz * .95, knocked); }
    if (hypot(p.x - 20, p.z - 60) > 700 && G.blocks.length < 2) return; const y0 = p.y - .25, y = y0; let bad = 0;
    for (const [ex, ez] of EDGE) { let x = p.x + b.X.x * ex + b.Z.x * ez, z = p.z + b.X.z * ex + b.Z.z * ez; const y = G.touch?.on(x, z) ? Math.max(y0, Math.min(y0 + 1.1, G.ground(x, z, y0 + .6))) : y0; if (!shut(x, z, y)) continue; let nx = 0, nz = 0; for (let i = 0; i < 12; i++) { const c = cos(i * .5236), s = sin(i * .5236); if (!shut(x + c * .8, z + s * .8, y)) { nx += c; nz += s; } } let l = hypot(nx, nz); if (l < .3) { nx = p.x - x; nz = p.z - z; l = hypot(nx, nz) || 1; } nx /= l; nz /= l; let i = 0; while (i++ < 14 && shut(x, z, y)) { x += nx * .06; z += nz * .06; p.x += nx * .06; p.z += nz * .06; } b.bounce(nx, nz, x, z, knocked); if (i > 14) bad++; }
    if (bad) { p.x = b.safe.x; p.z = b.safe.z; p.y = Math.max(p.y, height(p.x, p.z) + .4); b.v.multiplyScalar(-.15); } else if (!EDGE.some(([ex, ez]) => shut(p.x + b.X.x * ex + b.Z.x * ez, p.z + b.X.z * ex + b.Z.z * ez, y))) b.safe.copy(p);
  }
  function simulate(dt) {
    for (const k of b.wheels) { const x = b.p.x + b.X.x * k.sx + b.Z.x * k.z, z = b.p.z + b.X.z * k.sx + b.Z.z * k.z, y = b.p.y + b.X.y * k.sx + b.Z.y * k.z - COM; /* off: how far this wheel is above the sand, so roads get no tracks or dust */ k.off = Math.max(0, G.ground(x, z, y + .1) - height(x, z)); if (k.off < .02) k.off = 0; }
    I.tyres = G.up.tyres || 0; I.top = 37 * (1 + .15 * (G.up.motor || 0)) * (1 + .38 * burn); I.pull = 11 * (1 + .10 * (G.up.motor || 0)) * (1 + .9 * burn); I.limp = st < 4;
    const n = Math.min(16, Math.ceil(Math.max(dt * 120, b.v.length() * dt / .22))), h = dt / n; for (let i = 0; i < n; i++) { b.step(h, I); walls(h); } const R = hypot(b.p.x, b.p.z); if (R > WORLD_R) { b.p.x *= WORLD_R / R; b.p.z *= WORLD_R / R; b.v.multiplyScalar(.5); }
    if (b.land > .1) { const k = cl(b.land); shake = Math.max(shake, k * .9); if (riding) G.rumble?.(k, 180); snd.noise(.4, 700, 70, .25 + .5 * k); snd.tone(75, .35, .4 * k, 'sine', 32); for (const w of b.wheels) if (w.on) { dust.grain(w.at.x, w.at.y + .1, w.at.z, 0, 2 + k * 3, 0, Math.ceil(k * 14), 5 + k * 4); dust.puff(w.at.x, w.at.y + .2, w.at.z, w.n.x + (random() - .5) * 4, .8, w.n.z + (random() - .5) * 4, .7 + k, 1.2 + k); } } b.land = 0;
  }
  const upright = () => { const yaw = b.yaw; let x = b.p.x, z = b.p.z; for (let i = 0; i < 90 && !clear(x, z, 1.9); i++) { const a = i * 2.4, r = Math.sqrt(i) * .9; x = b.p.x + cos(a) * r; z = b.p.z + sin(a) * r; } b.place(x, G.ground(x, z, b.p.y + 1) + .75, z, yaw); asleep = false; scan = 0; snd.noise(.6, 300, 1200, .3, 'bandpass', 1.2, .1); G.fx(x, height(x, z), z, 24, 1.6, 3); };

  /* ---------- driving ---------- */
  const rider = { kind: 'buggy', drive(dt) {
    const down = !!keys.KeyE; if (down && !was) { was = true; return step_out(); } was = down;
    const f = cl((keys.KeyW || keys.ArrowUp ? 1 : 0) - (keys.KeyS || keys.ArrowDown ? 1 : 0) - (abs(joy[1]) > .12 ? joy[1] * 1.15 : 0) + G.pad.gas - G.pad.brake, -1, 1), s = cl((keys.KeyA || keys.ArrowLeft ? 1 : 0) - (keys.KeyD || keys.ArrowRight ? 1 : 0) - joy[0] - G.pad.x * (.45 + .55 * abs(G.pad.x)), -1, 1), v = b.speed || 0, flat = hypot(b.v.x, b.v.z);
    I.park = 0; I.hand = keys.Space ? 1 : 0; I.gas = 0; I.brake = 0; if (f > 0) { if (v < -1.5) I.brake = f; else I.gas = f; } else if (f < 0) { if (v > 1.2) I.brake = -f; else I.gas = f * .8; } else if (flat < .7) I.park = 1; if (I.hand && flat < 1.5) I.park = 1;
    const wantBoost = G.up.boost && (keys.ShiftLeft || keys.ShiftRight) && f > 0 && boost > (burn > .1 ? 0 : .15); burn += ((wantBoost ? 1 : 0) - burn) * (1 - exp(-dt * 7)); boost = cl(boost + (wantBoost ? -dt / 3.2 : dt / 8)); if (wantBoost && horn <= 0) { horn = .12; snd.noise(.3, 500, 2400, .16, 'bandpass', .9, .04); } horn -= dt;
    steer += (s - steer) * (1 - exp(-dt * (abs(s) > abs(steer) ? 5.5 : 9))); const drift = flat > 4 && v > 2 ? wrap(Math.atan2(-b.v.x, -b.v.z) - b.yaw) : 0; I.steer = cl(steer * mix(.60, .17, ease(3, 30, flat)) + drift * (.55 + .2 * abs(steer)), -.62, .62) * (b.speed < -1 && drift === 0 ? 1 : 1);
    simulate(dt); taught += dt; if (taught > 60) tips.hidden = true;
    if (keys.KeyR) { flip += dt; if (flip > .8) { flip = -9; upright(); } } else flip = 0; const need = b.turned > .6; flipper.hidden = !(need || flip > .05); flipper.style.setProperty('--k', cl(flip / .8) * 100 + '%');
    me.p.set(b.p.x, b.p.y - COM, b.p.z); me.v.copy(b.v); me.g = b.down > 0;
  }, camera(dt) { view === 'seat' ? seat(dt) : chase(dt); } };

  /* ---------- cameras ---------- */
  let idle = 9, lastYaw = 0, lastPit = 0, dist = 6, camY = 0, fresh = true, seenYaw = 0, wide = 0; const eye = V(), aim = V(), eul = new T.Euler(0, 0, 0, 'YXZ');
  function lens(dt, add) { wide += (add - wide) * (1 - exp(-dt * 3.5)); const f = (G.baseFov?.() || 62) + wide; if (abs(cam.fov - f) > .04) { cam.fov = f; cam.updateProjectionMatrix(); } }
  const jolt = k => shake * shake * k; const blocked = (x, y, z) => shut(x, z, y) || b.near.some(o => o.r > 1.2 && hypot(o.x - x, o.z - z) < o.r + .25 && y < height(o.x, o.z) + o.r * 2.2);
  function chase(dt) {
    const p = b.p, v = hypot(b.v.x, b.v.z), yaw = b.yaw; if (fresh) { me.yaw = yaw; idle = 9; camY = p.y; dist = 6; } else if (abs(wrap(me.yaw - lastYaw)) + abs(me.pit - lastPit) > .0008) idle = 0; else idle += dt;
    const slide = v > 5 && b.speed > 0 ? wrap(Math.atan2(-b.v.x, -b.v.z) - yaw) : 0, back = ease(1.1, 2.4, idle) * (v > 1.2 || idle > 9 ? 1 : 0); me.yaw += wrap(yaw + slide * .45 + steer * .13 * cl(v / 10) - me.yaw) * (1 - exp(-dt * 3.4 * back)); me.pit += (-.13 - me.pit) * (1 - exp(-dt * 1.8 * back)); me.pit = cl(me.pit, -1.2, .35); lastYaw = me.yaw; lastPit = me.pit;
    camY += (p.y - camY) * (1 - exp(-dt * 11)); camY = cl(camY, p.y - .7, p.y + .7); const tall = cam.aspect < 1 ? 1.3 : 1, far = (5.7 + v * .045 + burn * .5) * tall, cp = cos(me.pit - .12), dx = sin(me.yaw) * cp, dz = cos(me.yaw) * cp, dy = -sin(me.pit - .12), y0 = camY + 1.0;
    let free = far; for (let q = 1.4; q <= far + .3; q += .4) if (blocked(p.x + dx * q, y0 + dy * q, p.z + dz * q)) { free = Math.max(1.6, q - .5); break; } dist = fresh ? free : free < dist ? free : dist + (free - dist) * (1 - exp(-dt * 2.5)); fresh = false;
    eye.set(p.x + dx * dist, y0 + dy * dist, p.z + dz * dist); let lift = 0; for (const q of [.45, .7, .88, 1]) { const x = p.x + dx * dist * q, z = p.z + dz * dist * q, y = y0 + (eye.y - y0) * q; lift = Math.max(lift, (G.ground(x, z, y + 1) + .55 * q + .1 - y) / q); } eye.y += Math.max(0, lift);
    const j = jolt(.16); eye.y += sin(G.time * 61) * j; eye.x += sin(G.time * 47) * j * .5; aim.set(p.x - sin(me.yaw) * 3.2, y0 + .35 + Math.max(0, lift) * .55, p.z - cos(me.yaw) * 3.2); if (me.pit > -.1) aim.y += (me.pit + .1) * 9; cam.position.copy(eye); const ax = aim.x - eye.x, ay = aim.y - eye.y, az = aim.z - eye.z; cam.rotation.set(Math.atan2(ay, hypot(ax, az)), Math.atan2(-ax, -az), -steer * .012 * cl(v / 15), 'YXZ'); lens(dt, Math.min(v, 45) * .42 + burn * 7);
  }
  function seat(dt) {
    if (fresh) { seenYaw = b.yaw; fresh = false; } const moved = wrap(b.yaw - seenYaw); seenYaw = b.yaw; if (abs(wrap(me.yaw - lastYaw)) + abs(me.pit - lastPit) > .0008) idle = 0; else idle += dt; me.yaw += moved; const back = ease(1.4, 2.6, idle); let r = wrap(me.yaw - b.yaw); r += (steer * .10 - r) * (1 - exp(-dt * 2.5 * back)); r = cl(r, -2.6, 2.6); me.yaw = b.yaw + r; me.pit += (-.15 - me.pit) * (1 - exp(-dt * 1.6 * back)); lastYaw = me.yaw; lastPit = me.pit;
    eul.setFromQuaternion(b.q, 'YXZ'); world(EYE[0], EYE[1], EYE[2], cam.position); const j = jolt(.05), v = hypot(b.v.x, b.v.z); cam.position.y += sin(G.time * 67) * j + sin(G.time * 31) * .0012 * cl(v / 12) * (b.down ? 1 : 0); const c = cos(r), s = sin(r); cam.rotation.set(me.pit + eul.x * .8 * c + eul.z * .6 * s + sin(G.time * 53) * j * .4, me.yaw, eul.z * .7 * c - eul.x * .5 * s, 'YXZ'); lens(dt, 4 + Math.min(v, 45) * .34 + burn * 7);
  }

  /* ---------- engine sound: goes through the wind channel, so the mute button silences it too ---------- */
  let eng = null, rev = 0; function motor(dt) {
    const run = st > 5 && power > .5 ? 1 : 0, near = riding ? 1 : cl(1 - hypot(me.p.x - b.p.x, me.p.z - b.p.z) / 26) * .5; engine += (run * near - engine) * (1 - exp(-dt * 5)); const wind = G.craft.wind, bus = snd.bus || wind; if (!bus) return; const ac = bus.context;
    if (!eng) { if (engine < .01) return; const out = ac.createGain(), lp = ac.createBiquadFilter(), o = [['sawtooth', 1, .20], ['sawtooth', 1.507, .10], ['triangle', .5, .55], ['sine', 4.03, .06]].map(([t, m, a]) => { const o = ac.createOscillator(), q = ac.createGain(); o.type = t; q.gain.value = a; o.connect(q).connect(lp); o.start(); return [o, m]; }); lp.type = 'lowpass'; lp.Q.value = 1.4; lp.connect(out); out.gain.value = 0; out.connect(bus);
      const n = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate), d = n.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = random() * 2 - 1; const s = ac.createBufferSource(), sf = ac.createBiquadFilter(), sg = ac.createGain(); s.buffer = n; s.loop = true; sf.type = 'bandpass'; sf.Q.value = .7; sg.gain.value = 0; s.connect(sf).connect(sg).connect(bus); s.start(); eng = { out, lp, o, sf, sg }; }
    const v = abs(b.speed || 0), gear = v < 9 ? v / 9 : v < 18 ? .45 + (v - 9) / 16 : .5 + (v - 18) / 24, slip = Math.max(...b.wheels.map(w => w.slip)), want = riding ? cl(.12 + gear * .62 + I.gas * .16 + (b.down ? slip * .12 : .25 * I.gas), 0, 1.35) + burn * .2 : .1; rev += (want - rev) * (1 - exp(-dt * (want > rev ? 6 : 4))); const t = ac.currentTime, comp = bus === wind ? 1 / cl(wind.gain.value, .04, 2) : 1, set = (p, x) => p.setTargetAtTime(x, t, .04);
    for (const [o, m] of eng.o) set(o.frequency, (44 + rev * 150) * m); set(eng.lp.frequency, Math.max(60, 260 + rev * 1500 + I.gas * 500)); set(eng.out.gain, engine * (.10 + rev * .13) * comp); const roll = riding && b.down ? cl(v / 26) * .10 + slip * cl(v / 6) * .16 : 0; set(eng.sf.frequency, Math.max(60, 420 + v * 34 + slip * 700)); set(eng.sg.gain, roll * comp);
  }

  /* ---------- drawing it ---------- */
  const O = new T.Object3D(), mA = new T.Matrix4(), mB = new T.Matrix4(), inv = new T.Matrix4(), ex = V(), ey = V(), ez = V(), whip = [0, 0, 0, 0], gone = new T.Matrix4().makeScale(0, 0, 0), rodded = (m, i, x0, y0, z0, x1, y1, z1, sideways) => { // stretch a part from one point to another
    ex.set(x1 - x0, y1 - y0, z1 - z0); const l = ex.length(); if (sideways) { ez.set(0, 0, 1); ey.crossVectors(ez, ex).normalize(); if (ey.y < 0) ey.negate(); ez.crossVectors(ex, ey).normalize(); mA.makeBasis(ex, ey, ez); } else { ey.copy(ex); ez.set(0, 0, 1); ex.crossVectors(ey, ez).normalize(); ez.crossVectors(ex, ey).normalize(); mA.makeBasis(ex, ey, ez); } mA.setPosition(x0, y0, z0); m.setMatrixAt(i, mA); };
  const STACK = []; for (let i = 0; i < 11; i++) { const l = i < 6 ? 0 : i < 9 ? 1 : 2; STACK.push(l === 0 ? [(i % 3 - 1) * .345, 1.09, i < 3 ? 1.21 : 1.64, .32, .27 + (i % 2) * .03, .40] : l === 1 ? [(i - 7) * .33, 1.395, 1.43 + (i % 2) * .1, .30, .24, .42] : [i === 9 ? -.17 : .19, 1.64, 1.45, .32, .22, .36]); }
  let cargo = -1, scrT = 0, tailed = 0, puffed = 0, lastV = V(); const load = () => { const n = G.big?.load().length ? 0 : Math.min(11, Math.ceil(Object.keys(RES).reduce((a, r) => a + (RES[r].big ? 0 : G.bag[r]), 0) / 5)); if (n === cargo) return; cargo = n; STACK.slice(0, n).forEach(([x, y, z, w, h, d], i) => { O.position.set(x, y, z); O.rotation.set(0, (i * 37 % 7 - 3) * .02, 0); O.scale.set(w, h, d); O.updateMatrix(); M.crates.setMatrixAt(i, O.matrix); }); O.scale.set(1, 1, 1); M.crates.count = n; M.crates.instanceMatrix.needsUpdate = true; };
  G.on('bag', () => cargo = -1); G.on('got', () => cargo = -1);
  function drawIt(dt) {
    g.quaternion.copy(b.q); g.position.copy(b.p).addScaledVector(b.Y, -COM); g.updateMatrixWorld(true); inv.copy(g.matrixWorld).invert();
    b.wheels.forEach((k, i) => { const R = k.sx > 0, hy = .26 + cl(k.c, 0, .45), d = i < 2 ? I.steer : 0, s = sign(k.sx), missing = i === 1 && st < 4 && !(st === 3 && carry && prog > .15);
      if (missing) { if (carry) { O.position.set(.18, -.62, -1.15); O.rotation.set(.12, -1.95, sin(me.bob) * .04); O.updateMatrix(); mB.multiplyMatrices(cam.matrixWorld, O.matrix).premultiply(inv); } else { O.position.set(loose.x, height(loose.x, loose.z) + .13, loose.z); O.rotation.set(.10, loose.a, 1.42); O.updateMatrix(); mB.multiplyMatrices(inv, O.matrix); } M.wheels.setMatrixAt(i, mB); }
      else { O.position.set(k.sx + (i === 1 && st === 3 ? (1 - prog) * .3 : 0), hy, k.z); O.rotation.set(0, d + (R ? 0 : Math.PI), 0); O.updateMatrix(); mB.makeRotationX((R ? -1 : 1) * k.spin); mB.premultiply(O.matrix); M.wheels.setMatrixAt(i, mB); }
      O.position.set(k.sx, hy, k.z); O.rotation.set(0, d, 0); O.scale.set(s, 1, 1); O.updateMatrix(); M.carriers.setMatrixAt(i, O.matrix); O.scale.set(1, 1, 1);
      const ox = k.sx - s * .15; rodded(M.lower, i, s * .42, .40, k.z, ox, hy - .11, k.z, true); rodded(M.upper, i, s * .44, .66, k.z, ox, hy + .13, k.z, true); const q = .62; rodded(M.springs, i, mix(s * .42, ox, q), mix(.40, hy - .11, q) + .02, k.z, s * .50, 1.04, k.z, false); });
    for (const k of ['wheels', 'carriers', 'lower', 'upper', 'springs']) M[k].instanceMatrix.needsUpdate = true;
    const inSeat = riding && view === 'seat', turn = steer * .95 + (I.steer - steer * .3) * .35; M.driver.visible = (riding && !inSeat) || !!film; M.hands.visible = riding || !!film; M.steer.position.set(...COLUMN); M.steer.rotation.set(TILT, 0, 0); M.steer.rotateZ(cl(turn, -.8, .8)); if (riding) for (const [i, s] of [[0, 1], [1, -1]]) { const a = cl(turn, -.8, .8), x = cos(a) * .182 * s, y = sin(a) * .182 * s; mB.compose(ex.set(x, y, 0), dq.setFromAxisAngle(ez.set(0, 0, 1), a * .12), ey.set(s, 1, 1)); mB.premultiply(mA.compose(ex.set(...COLUMN), dq.setFromAxisAngle(ez.set(1, 0, 0), TILT), ey.set(1, 1, 1))); M.hands.setMatrixAt(i, mB); } M.hands.instanceMatrix.needsUpdate = true;
    M.cable.visible = st > 1 || heaped < .7; if (M.fit(G.up)) { snd.noise(.5, 2000, 300, .3); boostSeen(); } load();
    // lights, whip, flag, screen
    const storm = G.storm || 0, on = st > 5 ? (riding ? 1 : .55) : power; look.uLit.value += (on * (sweep > 0 && sweep < 1.2 ? 0 : 1) - look.uLit.value) * (1 - exp(-dt * 6)); look.uSweep.value = sweep > 0 && sweep < 1.3 ? sweep : 0; if (st > 5 && sweep < 1.4) sweep += dt; look.uBrake.value = riding && (I.brake || I.hand) ? 1 : 0; look.uHum.value = st > 4 ? Math.max(.25, power * cl(.4 + rev * .5)) : 0; look.uJet.value = burn; M.halos.visible = on > .02 || burn > .02; M.beams.visible = riding && storm > .08; M.dust.value = cl(storm * 1.3) * .8;
    const ax = (b.v.x - lastV.x) / Math.max(dt, .004), az = (b.v.z - lastV.z) / Math.max(dt, .004), ay = (b.v.y - lastV.y) / Math.max(dt, .004); lastV.copy(b.v); const vx = b.v.x * b.X.x + b.v.z * b.X.z, vz = b.v.x * b.Z.x + b.v.z * b.Z.z, lx = cl(ax * b.X.x + az * b.X.z, -30, 30) + cl(ay, -30, 30) * .15, lz = cl(ax * b.Z.x + az * b.Z.z, -30, 30); { const h = Math.min(dt, .033); whip[2] += (-whip[0] * 60 - whip[2] * 3.2 - lx * .55 - vx * .7) * h; whip[3] += (-whip[1] * 60 - whip[3] * 3.2 - lz * .55 - vz * .7) * h; whip[0] = cl(whip[0] + whip[2] * h, -.7, .7); whip[1] = cl(whip[1] + whip[3] * h, -.7, .7); } look.uWhip.value.set(whip[0], whip[1], 0, cl(Math.max(b.v.length() / 13, storm, .28)));
    if ((scrT -= dt) < 0 && (riding || start > 1 || st > 5) && hypot(cam.position.x - b.p.x, cam.position.z - b.p.z) < 12) { scrT = .11; const c = G.base?.() || CRASH, d = hypot(c.x - b.p.x, c.z - b.p.z), head = -b.yaw; M.screen(Math.round(abs(b.speed || 0) * 3.6), head, Math.atan2(c.x - b.p.x, -(c.z - b.p.z)) - head, G.base?.() ? 'Base' : 'Shuttle', Math.round(d), G.up.boost ? boost : -1, st > 5 ? 1 : cl((start - 2.4) / 1.2, 0, .99)); } else if (scrT < -5) { scrT = .5; if (st < 5) M.screen(0, 0, 0, '', 0, -1, 0); }
    if (burn > .3) { const q = world(random() > .5 ? .225 : -.225, .74, 2.25); dust.grain(q.x, q.y, q.z, b.v.x + b.Z.x * 9, b.v.y + .5, b.v.z + b.Z.z * 9, 2, 2, 1); }
  }
  // for a film: put it on the sand at x, z, pointing along yaw, as if it were doing v metres per second
  let film = null; const fn = V(), fz = V(), fx3 = V(), fm = new T.Matrix4();
  function act(dt) {
    const { x, z, yaw, v, turn } = film, s = sin(yaw), c = cos(yaw), h = (a, q) => height(x + a * c + q * s, z - a * s + q * c), y = (h(-1, -1.4) + h(1, -1.4) + h(-1, 1.4) + h(1, 1.4)) / 4;
    fz.set(s * 2.8, h(0, 1.4) - h(0, -1.4), c * 2.8).normalize(); fx3.set(c * 2, h(1, 0) - h(-1, 0), -s * 2).normalize(); fn.crossVectors(fz, fx3).normalize(); fx3.crossVectors(fn, fz).normalize(); fm.makeBasis(fx3, fn, fz); dq.setFromRotationMatrix(fm); b.q.slerp(dq, film.fresh ? 1 : 1 - exp(-dt * 9)); film.fresh = false; b.axes();
    const bob = sin(G.time * 13) * .02 * cl(v / 12); b.p.set(x, y + COM + .02 + bob, z); b.v.set(-b.Z.x * v, 0, -b.Z.z * v); b.w.set(0, 0, 0); b.speed = v; b.down = 4; I.steer = steer = turn || 0; I.gas = v > 1 ? .8 : 0; I.brake = I.hand = 0; I.park = 0;
    b.wheels.forEach((k, i) => { const X = x + b.X.x * k.sx + b.Z.x * k.z, Z = z + b.X.z * k.sx + b.Z.z * k.z; k.on = true; k.off = 0; k.c = .22 + sin(G.time * 17 + i * 1.7) * .05 * cl(v / 10); k.slip = .12; k.rate = Math.min(v, 34) / k.R; k.spin += k.rate * dt; k.at.set(X, height(X, Z), Z); });
  }
  // what the wheels do to the sand
  function wake(dt) {
    const v = hypot(b.v.x, b.v.z), now = U.uTime.value; b.wheels.forEach((k, i) => { if (!k.on || k.off || st < 6) { if (i > 1) dust.track.lift(i - 2); return; } const c = k.at, dx = v > .5 ? b.v.x / v : -b.Z.x, dz = v > .5 ? b.v.z / v : -b.Z.z; if (i > 1 && v > .3) dust.track.add(i - 2, c.x, c.z, dx, dz, .55 + k.slip * .7 + cl(v / 40), .19 + k.slip * .06 + abs(wrap(Math.atan2(-dx, -dz) - b.yaw)) * .10, now); });
    if (st < 6) return; const slip = Math.max(b.wheels[2].slip, b.wheels[3].slip), rate = (v > 4 ? v * 1.5 : 0) + slip * 70 * cl(v / 4 + abs(I.gas)) + (I.gas > 0 ? 14 : 0); tailed += rate * dt; puffed += (v > 5 ? v * .34 : 0) * dt + slip * dt * 9 * cl(v / 5 + abs(I.gas) * .5);
    while (tailed > 1) { tailed--; const i = 2 + (random() > .5 ? 1 : 0), k = b.wheels[random() < .2 ? i - 2 : i]; if (!k.on || k.off) continue; const back = 2.5 + v * .22 + k.slip * 5, side = -(b.v.x * b.X.x + b.v.z * b.X.z) * .25; dust.grain(k.at.x + b.Z.x * .3, k.at.y + .08, k.at.z + b.Z.z * .3, b.v.x * .30 + b.Z.x * back - b.X.x * side, 1.6 + v * .10 + k.slip * 3.2, b.v.z * .30 + b.Z.z * back - b.X.z * side, 1, 1.4 + k.slip * 2); }
    while (puffed > 1) { puffed--; const k = b.wheels[2 + (random() > .5 ? 1 : 0)]; if (!k.on || k.off) continue; dust.puff(k.at.x + b.Z.x * .7, k.at.y + .22, k.at.z + b.Z.z * .7, b.v.x * .22 + (random() - .5) * 1.5, .7 + random() * .8, b.v.z * .22 + (random() - .5) * 1.5, .55 + v * .018 + k.slip * .45, 1.3 + random() * .9); }
  }

  /* ---------- saving, the garage, every frame ---------- */
  const PAINTS = { orange: [.95, .42, .17], gold: [1, .74, .25], teal: [.20, .66, .68], rose: [.92, .36, .50], plum: [.48, .32, .68] };
  const setPaint = c => { const p = PAINTS[c] || (Array.isArray(c) ? c : null); if (p) { paint = c; look.uPaint.value.set(...p); } };
  G.buggy = { get state() { return st; }, get riding() { return riding; }, pos: b.p, get yaw() { return b.yaw; }, get speed() { return b.speed || 0; }, body: b, model: M, paints: PAINTS, paint: setPaint, exit: () => riding && step_out(),
    // put it at x,z facing yaw, dropped gently on its wheels
    clear, outAt, get filming() { return !!film; }, film(f) { if (!f) { film = null; I.gas = 0; I.park = 1; return; } if (!film) { film = { fresh: true }; asleep = false; } if (f.cut) { film.fresh = true; dust.track.lift(0); dust.track.lift(1); } Object.assign(film, f); },
    recall(x, z, yaw = 0) { if (st < 6) return false; b.place(x, G.ground(x, z) + .25, z, yaw); scan = 0; asleep = false; dust.track.lift(0); dust.track.lift(1); if (riding) fresh = true; G.fx(x, height(x, z), z, 20, 1.6, 2.5); return true; },
    finish() { if (st < 6) { b.wheels[1].R = RADIUS; b.place(home.x, height(home.x, home.z) + .2, home.z, home.yaw); ready(); } } };
  G.saves.buggy = { get: () => ({ st, dug, carry, x: b.p.x, y: b.p.y, z: b.p.z, yaw: b.yaw, q: b.q.toArray(), boost, taught, paint, view }), set(d) {
    if (riding) release(); start = -1; st = d.st; dug = d.dug; carry = !!d.carry; taught = d.taught || 0; boost = d.boost ?? 1; view = d.view || 'chase'; if (d.paint) setPaint(d.paint); unpin(); strap.visible = st < 2; if (st > 2) { b.place(d.x, height(d.x, d.z), d.z, d.yaw); b.p.y = Math.max(d.y, height(d.x, d.z) + .3); b.q.fromArray(d.q); if (b.p.y - height(d.x, d.z) > 40) b.p.y = height(d.x, d.z) + COM + .2; b.axes(); if (b.Y.y < .3) b.place(d.x, height(d.x, d.z) + .3, d.z, d.yaw); b.wheels[1].R = st > 3 ? RADIUS : .17; if (st === 3 && !carry) G.pins.push(pin); } if (st > 5) ready(); else if (st === 5) M.plug(1); asleep = false; scan = 0; dust.wipe(); if (st < 4) rolled(); at.x = b.p.x; at.z = b.p.z; nudge = 3; } };
  let nudge = 0; M.fit(G.up); M.plug(0); M.screen(0, 0, 0, '', 0, -1, 0); pose(86, .32); rolled();
  return { update(dt) {
    dt = Math.min(dt, .05); off += dt; if (riding && G.mount !== rider) release(); if (G.flags.buggy && st < 6 && start < 0) G.buggy.finish(); if (st < 6) repairing(dt); if (st > 5) power = 1;
    const far = hypot(b.p.x - me.p.x, b.p.z - me.p.z); if (film) act(dt); else if (!riding && st > 2 && far < 400) { I.park = 1; I.gas = I.brake = I.hand = 0; steer *= exp(-dt * 6); I.steer = steer * .4; burn *= exp(-dt * 6); if (!asleep) { simulate(dt); b.still = b.v.length() + b.w.length() * .5 < .14 ? b.still + dt : 0; if (b.still > 1.2) asleep = true; } }
    if (nudge && --nudge === 0 && !riding && far < 1.8) { const [x, z] = outAt(); me.p.set(x, G.ground(x, z), z); }         // saved while driving: wake up beside it
    at.x = b.p.x; at.z = b.p.z; const s = riding ? -9 : .85; bodies.forEach((o, i) => { const k = i ? 1.05 : -1.05; o.r = s; if (st < 3) { const m = mid(); o.x = m.x + sin(home.yaw) * k; o.z = m.z + cos(home.yaw) * k; } else { o.x = b.p.x + b.Z.x * k; o.z = b.p.z + b.Z.z * k; } });
    shake = Math.max(0, shake - dt * 1.9); if (far < 700 || riding) { g.visible = true; drawIt(dt); wake(dt); } else g.visible = false; const lone = hypot(me.p.x - home.x, me.p.z - home.z) < 500; spill.visible = lone; mound.visible = lone && heaped > .04; dust.update(dt); motor(dt);
    if (riding) { num.textContent = Math.round(abs(b.speed || 0) * 3.6); if (G.up.boost) fill.style.transform = `scaleX(${boost})`; }
  } };
}
