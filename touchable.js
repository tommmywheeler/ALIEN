// Exact collisions for the towns and the city: what you bump into and stand on is the very shape you see.
// Triangles near the player are sorted into a grid, a slice at a time, and swapped in when ready.
const CELL = 3, R = 96, key = (i, j) => (i + 20000) * 50000 + j + 20000;
// soft(mesh) = null, or (positions, aP, three corner indices) => true for triangles you can push through: cables, cloth, holes
export function makeTouch(roots, me, skip, soft = () => null) {
  let now = null, job = null, sig = '', beat = 0;
  const list = () => { const L = []; for (const root of roots) root.traverseVisible(o => { if (!o.isMesh || !o.geometry.attributes.position || o.userData.ghost || o.material.transparent) return; const g = o.geometry; if (g.attributes.position.count < 12) return; if (!g.boundingSphere) g.computeBoundingSphere(); const s = g.boundingSphere, e = o.matrixWorld.elements;
      const add = m => { const x = m[0] * s.center.x + m[4] * s.center.y + m[8] * s.center.z + m[12], z = m[2] * s.center.x + m[6] * s.center.y + m[10] * s.center.z + m[14], k = Math.max(Math.hypot(m[0], m[1], m[2]), Math.hypot(m[4], m[5], m[6]), Math.hypot(m[8], m[9], m[10])); if (Math.hypot(x - me.p.x, z - me.p.z) < s.radius * k + R) L.push({ g, m, k: soft(o) }); };
      if (o.isInstancedMesh) { const a = o.instanceMatrix.array, M = o.matrixWorld.clone(), B = M.clone(); for (let i = 0; i < o.count; i++) { B.fromArray(a, i * 16).premultiply(M); add(B.elements.slice()); } } else add(e); }); return L; };
  const mark = L => L.length + ':' + L.reduce((a, q) => a + q.g.id + q.m[12] * .01, 0).toFixed(1);
  function start(L) { job = { L, i: 0, t: 0, x: me.p.x, z: me.p.z, P: new Float32Array(9 * 40000), n: 0, cells: new Map() }; }
  function work(budget) {
    const J = job; while (budget > 0 && J.i < J.L.length) {
      const { g, m, k: kinds } = J.L[J.i], kp = kinds && g.attributes.aP?.array, ci = [0, 0, 0], p = g.attributes.position.array, st = g.attributes.position.itemSize, ix = g.index?.array, N = (ix ? ix.length : g.attributes.position.count) / 3;
      for (; J.t < N && budget > 0; J.t++, budget--) {
        if (kp) { for (let k = 0; k < 3; k++) ci[k] = ix ? ix[J.t * 3 + k] : J.t * 3 + k; if (kinds(p, kp, ci)) continue; } const v = [0, 0, 0, 0, 0, 0, 0, 0, 0]; for (let k = 0; k < 3; k++) { const q = (ix ? ix[J.t * 3 + k] : J.t * 3 + k) * st, a = p[q], b = p[q + 1], c = p[q + 2]; v[k * 3] = m[0] * a + m[4] * b + m[8] * c + m[12]; v[k * 3 + 1] = m[1] * a + m[5] * b + m[9] * c + m[13]; v[k * 3 + 2] = m[2] * a + m[6] * b + m[10] * c + m[14]; }
        const x0 = Math.min(v[0], v[3], v[6]), x1 = Math.max(v[0], v[3], v[6]), z0 = Math.min(v[2], v[5], v[8]), z1 = Math.max(v[2], v[5], v[8]); if (x0 > J.x + R || x1 < J.x - R || z0 > J.z + R || z1 < J.z - R) continue;
        const ax = v[3] - v[0], ay = v[4] - v[1], az = v[5] - v[2], bx = v[6] - v[0], by = v[7] - v[1], bz = v[8] - v[2], ar = Math.hypot(ay * bz - az * by, az * bx - ax * bz, ax * by - ay * bx), long = Math.max(Math.hypot(ax, ay, az), Math.hypot(bx, by, bz), Math.hypot(bx - ax, by - ay, bz - az));
        if (ar < .02 || ar / long < .13) continue;                                             // wires, rails and trim never trip you up
        if ((J.n + 1) * 9 > J.P.length) { const P = new Float32Array(J.P.length * 2); P.set(J.P); J.P = P; } J.P.set(v, J.n * 9);
        for (let i = Math.floor((Math.max(x0, J.x - R) - .4) / CELL); i <= Math.floor((Math.min(x1, J.x + R) + .4) / CELL); i++) for (let j = Math.floor((Math.max(z0, J.z - R) - .4) / CELL); j <= Math.floor((Math.min(z1, J.z + R) + .4) / CELL); j++) { const k = key(i, j), c = J.cells.get(k); c ? c.push(J.n) : J.cells.set(k, [J.n]); }
        J.n++; }
      if (J.t >= N) { J.i++; J.t = 0; } }
    if (J.i >= J.L.length) { now = J; now.L = null; job = null; }
  }
  // is the exact map in force here?
  const on = (x, z, y) => !!now && Math.abs(x - now.x) < R - 8 && Math.abs(z - now.z) < R - 8 && !skip(x, z, y);
  // top of whatever you could stand on here, no more than a step above y
  function floor(x, z, y) { if (!on(x, z, y)) return null; const c = now.cells.get(key(Math.floor(x / CELL), Math.floor(z / CELL))); if (!c) return null; const P = now.P; let best = null;
    for (const t of c) { const o = t * 9, ax = P[o], az = P[o + 2], bx = P[o + 3], bz = P[o + 5], cx = P[o + 6], cz = P[o + 8], d = (bz - cz) * (ax - cx) + (cx - bx) * (az - cz); if (Math.abs(d) < 1e-7) continue; const u = ((bz - cz) * (x - cx) + (cx - bx) * (z - cz)) / d; if (u < -.001 || u > 1.001) continue; const v = ((cz - az) * (x - cx) + (ax - cx) * (z - cz)) / d, w = 1 - u - v; if (v < -.001 || w < -.001) continue;
      const h = u * P[o + 1] + v * P[o + 4] + w * P[o + 7]; if (h > y + .6 || (best !== null && h <= best)) continue; const nx = (P[o + 4] - P[o + 1]) * (cz - az) - (bz - az) * (P[o + 7] - P[o + 1]), ny = (bz - az) * (cx - ax) - (bx - ax) * (cz - az), nz = (bx - ax) * (P[o + 7] - P[o + 1]) - (P[o + 4] - P[o + 1]) * (cx - ax); if (Math.abs(ny) < .5 * Math.hypot(nx, ny, nz)) continue; best = h; } return best; }
  // anything solid between knee and head height within arm's reach
  const poly = new Float64Array(24), out = new Float64Array(24);
  function wall(x, z, y, r = .32) { if (!on(x, z, y)) return false; const P = now.P, lo = y + .68, hi = y + 1.7; const c = now.cells.get(key(Math.floor(x / CELL), Math.floor(z / CELL))); if (!c) return false;
    for (const t of c) { const o = t * 9, ya = P[o + 1], yb = P[o + 4], yc = P[o + 7]; if (Math.max(ya, yb, yc) < lo || Math.min(ya, yb, yc) > hi) continue; if (Math.max(P[o], P[o + 3], P[o + 6]) < x - r || Math.min(P[o], P[o + 3], P[o + 6]) > x + r || Math.max(P[o + 2], P[o + 5], P[o + 8]) < z - r || Math.min(P[o + 2], P[o + 5], P[o + 8]) > z + r) continue;
      { const ux = P[o + 3] - P[o], uy = yb - ya, uz = P[o + 5] - P[o + 2], vx = P[o + 6] - P[o], vy = yc - ya, vz = P[o + 8] - P[o + 2], nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; if (Math.abs(ny) > .72 * Math.hypot(nx, ny, nz)) continue; }      // level enough to walk on, so not a wall
      let n = 3, A = poly, B = out; for (let k = 0; k < 9; k++) A[k] = P[o + k];
      for (const [lim, s] of [[lo, 1], [hi, -1]]) { let q = 0; for (let i = 0; i < n; i++) { const a = i * 3, b = (i + 1) % n * 3, da = (A[a + 1] - lim) * s, db = (A[b + 1] - lim) * s; if (da >= 0) { B[q++] = A[a]; B[q++] = A[a + 1]; B[q++] = A[a + 2]; } if (da * db < 0) { const f = da / (da - db); for (let e = 0; e < 3; e++) B[q++] = A[a + e] + (A[b + e] - A[a + e]) * f; } } n = q / 3; [A, B] = [B, A]; if (!n) break; }
      if (!n) continue; let ins = n > 2, sg = 0; for (let i = 0; i < n; i++) { const a = i * 3, b = (i + 1) % n * 3, ex = A[b] - A[a], ez = A[b + 2] - A[a + 2], px = x - A[a], pz = z - A[a + 2], l = ex * ex + ez * ez, f = l > 0 ? Math.min(1, Math.max(0, (px * ex + pz * ez) / l)) : 0, dx = px - ex * f, dz = pz - ez * f; if (dx * dx + dz * dz < r * r) return true; const cr = ex * pz - ez * px; if (Math.abs(cr) > 1e-9) { if (sg && Math.sign(cr) !== sg) ins = false; sg = Math.sign(cr); } } if (ins && sg) return true; } return false; }
  // is there anything solid overhead, up to 16 m?
  function roof(x, z, y) { if (!on(x, z, y)) return false; const c = now.cells.get(key(Math.floor(x / CELL), Math.floor(z / CELL))); if (!c) return false; const P = now.P; for (const t of c) { const o = t * 9, ax = P[o], az = P[o + 2], bx = P[o + 3], bz = P[o + 5], cx = P[o + 6], cz = P[o + 8], d = (bz - cz) * (ax - cx) + (cx - bx) * (az - cz); if (Math.abs(d) < 1e-7) continue; const u = ((bz - cz) * (x - cx) + (cx - bx) * (z - cz)) / d, v = ((cz - az) * (x - cx) + (ax - cx) * (z - cz)) / d, w = 1 - u - v; if (u < 0 || v < 0 || w < 0) continue; const h = u * P[o + 1] + v * P[o + 4] + w * P[o + 7]; if (h > y + 1.9 && h < y + 16) return true; } return false; }
  function why(x, z, y) { const c = now.cells.get(key(Math.floor(x / CELL), Math.floor(z / CELL))) || [], hit = []; const all = now.cells, P = now.P; for (const t of c) { all.set(key(Math.floor(x / CELL), Math.floor(z / CELL)), [t]); if (wall(x, z, y)) hit.push([...P.slice(t * 9, t * 9 + 9)].map(v => +v.toFixed(1)).join(' ')); } all.set(key(Math.floor(x / CELL), Math.floor(z / CELL)), c); return hit; }
  // do all of it at once: after a jump to somewhere else
  function rush() { job = null; sig = mark(list()); start(list()); while (job) work(1e9); }
  // has everything round here been worked out, pits and cabins included?
  const ready = (x, z) => !!now && Math.abs(x - now.x) < R - 8 && Math.abs(z - now.z) < R - 8;
  return { ready, rush, roof, why, on, floor, wall, get busy() { return !!job; }, get n() { return now?.n || 0; }, update(dt) { if (job) return work(26000); if ((beat -= dt) > 0) return; beat = .35; const L = list(), s = mark(L), far = !now || Math.hypot(me.p.x - now.x, me.p.z - now.z) > 26;  if (far || s !== sig) { sig = s; start(L); } } };
}
