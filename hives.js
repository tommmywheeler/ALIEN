// The mounds the burrowers live in: a crust of baked sand full of holes, with one hole in the middle wide enough for you.
import * as T from 'three';
import { height } from './ink.js';
import { rock, Heap } from './lands.js';
import { HERDS } from './herd.js';
const { sin: S, cos: C, PI, abs } = Math;
export const HIVES = HERDS.filter(h => h.hive);
export function hives(G) {
  const g = new T.Group(); G.scene.add(g); G.hives = HIVES;
  HIVES.forEach((h, n) => { const y0 = (x, z) => height(x, z), H = new Heap(h, 400 + n); H.g = (x, z) => y0(h.x + x, h.z + z) - H.y0;
    const mound = (x, z, r, up, hole, id) => { const b = H.g(x, z), N = 18, wob = a => 1 + .10 * S(a * 3 + n + id) + .07 * S(a * 7 + id); H.k = 0; H.id = id; const ring = (q, y) => Array.from({ length: N }, (_, j) => { const a = -j / N * 2 * PI, w = q * wob(a); return [x + S(a) * w, Math.max(b + y, 0 * w) + (y < 0 ? H.g(x + S(a) * w, z + C(a) * w) - b : 0), z + C(a) * w]; });
      H.skin([ring(r * 1.5, -.35), ring(r * 1.1, up * .35), ring(r * .85, up * .8), ring(hole * 1.45, up), ring(hole * 1.1, up * .92)]); H.k = 6; H.id = id + .5; H.skin([ring(hole * 1.1, up * .92), ring(hole * .9, up * .35), ring(hole * .75, -.02)]); H.lid(ring(hole * .75, -.02)); };
    mound(0, 0, 2.6, 1.35, 1.0, 1); for (let i = 0; i < 7; i++) { const a = i * 2.4 + n, d = 4.2 + (i % 3) * 1.7; mound(S(a) * d, C(a) * d, .75 + .25 * (i % 2), .42 + .16 * (i % 3), .30, 3 + i * 2); }
    const m = new T.Mesh(H.geo(), rock); m.position.set(h.x, H.y0, h.z); m.layers.enable(1); m.updateMatrixWorld(true); g.add(m); h.y = H.y0; }); G.solidRoots.push(g);
}
