// Things lying on the sand: scraps from the crash and what dead aliens leave behind. Walk over them to pick them up.
import * as T from 'three';
import { mat } from './ink.js';
import { RES } from './data.js';
import { CRASH } from './sites.js';

const COL = { plate: 0xe9e2df, cable: 0xe0703a, circuit: 0xf2c14b, coolant: 0x49d7dc, core: 0x7ff3ff, seed: 0xc9f26b, alloy: 0xb79bff, lens: 0xff8fd0, fruit: 0xff7a2e };
export function make(G) {
  const N = 90, items = [], keys = Object.keys(RES), mesh = new T.InstancedMesh(new T.OctahedronGeometry(1, 0), mat(`void main(){ vec3 n=normalize(vN); float l=dot(n,uSun); vec3 c=mix(vP.yzw*.55,vP.yzw,smoothstep(-.1,.1,l)); c=mix(c,vec3(1.,.97,.85),smoothstep(.55,.6,l)); put(c,(viewMatrix*vec4(n,0.)).xyz,vZ,.77,0.); }`), N);
  const g = mesh.geometry, n = g.attributes.position.count; g.setAttribute('aId', new T.Float32BufferAttribute(new Float32Array(n), 1)); const aP = new T.InstancedBufferAttribute(new Float32Array(N * 4), 4); g.setAttribute('aP', aP); mesh.frustumCulled = false; mesh.layers.enable(1); G.scene.add(mesh);
  G.loot = items;
  const O = new T.Object3D(), taken = {};
  const drop = (r, x, z, o = {}) => { if (items.length >= N) items.splice(items.findIndex(i => !i.id), 1); items.push({ r, x, z, y: o.y ?? G.height(x, z) + .5, n: o.n || 1, vy: o.pop ? 3.5 : 0, vx: o.pop ? (Math.random() - .5) * 4 : 0, vz: o.pop ? (Math.random() - .5) * 4 : 0, t: 0, id: o.id }); };
  G.drop = (r, x, z, n = 1, y) => { for (let i = 0; i < n; i++) drop(r, x, z, { pop: true, y }); };
  const scraps = () => { for (let i = 0; i < 16; i++) if (!taken[i]) { const a = i * 2.4 + .5, d = 10 + (i * 5.3) % 24; let x = CRASH.x + Math.sin(a) * d * 1.25, z = CRASH.z - 6 - Math.cos(a) * d; if (!G.craft.free(x, z)) z -= 14; if (!G.craft.free(x, z)) z -= 8; drop(i % 5 < 3 ? 'plate' : 'cable', x, z, { id: i + 1 }); } }; scraps();
  G.saves.loot = { get: () => taken, set: d => { Object.assign(taken, d); items.length = 0; scraps(); } };
  return { items, update(dt) {
    const p = G.me.p; for (let i = items.length - 1; i >= 0; i--) { const q = items[i]; q.t += dt; const gy = G.ground(q.x, q.z, q.y + 1) + .42; q.vy -= 12 * dt; q.y += q.vy * dt; q.x += q.vx * dt; q.z += q.vz * dt; if (q.y < gy) { q.y = gy; q.vy = 0; q.vx *= .8; q.vz *= .8; }
      const d = Math.hypot(q.x - p.x, q.z - p.z); if (q.t > .4 && d < 1.7 && !G.dead && Math.abs(q.y - p.y - .6) < 2.5) { items.splice(i, 1); if (q.id) { taken[q.id - 1] = 1; G.flags.scraps = (G.flags.scraps || 0) + 1; } G.add(q.r, q.n); G.snd.tone(660, .12, .06, 'triangle', 990); } }
    for (let i = 0; i < N; i++) { const q = items[i]; if (q) { const c = COL[q.r]; aP.setXYZW(i, 0, (c >> 16 & 255) / 255, (c >> 8 & 255) / 255, (c & 255) / 255); O.position.set(q.x, q.y + Math.sin(q.t * 2.5 + i) * .07, q.z); O.rotation.set(0, q.t * 1.4 + i, .3); O.scale.set(.17, .24, .17); } else O.scale.setScalar(0); O.updateMatrix(); mesh.setMatrixAt(i, O.matrix); } mesh.instanceMatrix.needsUpdate = aP.needsUpdate = true;
  } };
}
