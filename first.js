// The first animals ever made for this planet, back again: the Hopper, the Flyer and the Sand Swimmer. They live all over the open desert,
// but not on the salt, not in the city or the towns, and not in the mountains.
import { REGIONS } from './ink.js';
import { PLACES, WORLD_R } from './sites.js';
import { inRange } from './mountains.js';
import { Hopper } from './hopper.js';
import { Flyer } from './flyer.js';
import { Swimmer } from './swimmer.js';
export const FIRST = { Hopper, Flyer, Swimmer };
const hash = (i, j, k) => { const q = Math.sin(i * 127.1 + j * 311.7 + k * 74.7) * 43758.5453; return q - Math.floor(q); }, CELL = 190;
// may they live here? e = how far to keep from the edges
export const wildHere = (x, z, e = 0) => Math.hypot(x, z) < WORLD_R - 60 && !inRange(x, z, 40 + e) && !REGIONS.some(g => g[0] === 'salt' && Math.hypot(x - g[1], z - g[2]) < g[3] + 10 + e) && !PLACES.some(p => Math.hypot(x - p.x, z - p.z) < p.r + (p.id === 'city' ? 90 : 30) + e);
export const ROAM = (() => {
  const out = [{ id: 'f_a', x: 74, z: -78, r: 12, pack: { Hopper: 2 } }, { id: 'f_b', x: 0, z: -72, r: 10, pack: { Flyer: 1 } }, { id: 'f_c', x: 142, z: 66, r: 14, pack: { Swimmer: 1 } }], n = Math.ceil(WORLD_R / CELL);
  for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) {
    const x = Math.round((i + .15 + .7 * hash(i, j, 1)) * CELL), z = Math.round((j + .15 + .7 * hash(i, j, 2)) * CELL), q = hash(i, j, 3), many = hash(i, j, 4); if (Math.hypot(x, z) < 230 || !wildHere(x, z, 30)) continue;
    out.push({ id: 'f' + i + '_' + j, x, z, r: 24, pack: q < .40 ? { Hopper: many < .5 ? 2 : 3 } : q < .66 ? { Flyer: many < .6 ? 1 : 2 } : q < .92 ? { Swimmer: many < .75 ? 1 : 2 } : { Hopper: 1, Flyer: 1 } });
  } return out.map(n => ({ ...n, open: 1 }));
})();
