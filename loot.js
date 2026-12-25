// Things lying on the sand: scraps from the crash and whatever breaks off machines. Each looks like what it is, with a white
// line round it. Walk over one to pick it up.
import { RES } from './data.js';
import { CRASH } from './sites.js';
import { props } from './props.js';

const SMALL = Object.keys(RES).filter(r => !RES[r].big);
export function make(G) {
  const N = 90, items = [], show = Object.fromEntries(SMALL.map(r => [r, props(G.scene, r, N, 45)])); G.loot = items;
  const taken = {};
  const drop = (r, x, z, o = {}) => { if (items.length >= N) items.splice(Math.max(0, items.findIndex(i => !i.id)), 1); items.push({ r, x, z, y: o.y ?? G.height(x, z) + .5, n: o.n || 1, vy: o.pop ? 3.5 : 0, vx: o.pop ? (Math.random() - .5) * 4 : 0, vz: o.pop ? (Math.random() - .5) * 4 : 0, t: 0, a: x * 3.7 + z * 1.3, id: o.id }); };
  G.drop = (r, x, z, n = 1, y) => { if (RES[r].big) return G.big.drop(r, x, z, n); for (let i = 0; i < n; i++) drop(r, x, z, { pop: true, y }); };
  const scraps = () => { for (let i = 0; i < 16; i++) if (!taken[i]) { const a = i * 2.4 + .5, d = 10 + (i * 5.3) % 24; let x = CRASH.x + Math.sin(a) * d * 1.25, z = CRASH.z - 6 - Math.cos(a) * d; for (let k = 0; k < 12 && (!G.craft.free(x, z) || Math.hypot(x - CRASH.x, z - CRASH.z + 4) < 9); k++) z -= 3; drop(i % 8 === 5 ? 'seed' : i % 5 < 3 ? 'plate' : 'cable', x, z, { id: i + 1 }); } }; scraps();
  G.saves.loot = { get: () => taken, set: d => { Object.assign(taken, d); items.length = 0; scraps(); } };
  return { items, update(dt) {
    const p = G.me.p; for (let i = items.length - 1; i >= 0; i--) { const q = items[i]; q.t += dt; const gy = G.ground(q.x, q.z, q.y + 1); q.vy -= 12 * dt; if (G.perks.magnet && q.t > .4 && !G.dead) { const a = p.x - q.x, b = p.z - q.z, m = Math.hypot(a, b); if (m < 10 && m > .1 && Math.abs(q.y - p.y) < 6) { q.vx = a / m * 9; q.vz = b / m * 9; q.vy = Math.max(q.vy, (p.y + .6 - q.y) * 4); } } q.y += q.vy * dt; q.x += q.vx * dt; q.z += q.vz * dt; if (q.y < gy) { q.y = gy; q.vy = 0; q.vx *= .8; q.vz *= .8; } else q.a += dt * 5;
      const d = Math.hypot(q.x - p.x, q.z - p.z); if (q.t > .4 && d < 1.7 && !G.dead && Math.abs(q.y - p.y - .2) < 2.5) { items.splice(i, 1); if (q.id) { taken[q.id - 1] = 1; G.flags.scraps = (G.flags.scraps || 0) + 1; } G.add(q.r, q.n); G.snd.tone(660, .12, .06, 'triangle', 990); } }
    const k = {}; for (const q of items) { const i = k[q.r] = (k[q.r] ?? -1) + 1, near = Math.hypot(q.x - G.cam.position.x, q.z - G.cam.position.z) > 200; if (near) show[q.r].set(i); else { const e = .3, h = G.height, s = q.y - h(q.x, q.z) < .3; show[q.r].set(i, q.x, q.y - .02, q.z, s ? Math.atan((h(q.x, q.z + e) - h(q.x, q.z - e)) / (2 * e)) : 0, q.a, 0, 1.35); } }
    for (const r of SMALL) show[r].flush((k[r] ?? -1) + 1);
  } };
}
