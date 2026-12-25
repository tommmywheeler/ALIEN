// Shared look: palette, GLSL helpers, shadow maps and the ink-line pass.
import * as T from 'three';
import { CRASH, WORLD_R, PLACES, fromCrash } from './sites.js';
T.ColorManagement.enabled = false;           // colours below are written exactly as they appear on screen

export const hex = h => new T.Vector3((h >> 16 & 255) / 255, (h >> 8 & 255) / 255, (h & 255) / 255);
export const SUN = new T.Vector3(.80, .40, -.42).normalize();

export const U = {                            // uniforms every material shares
  uTime: { value: 0 }, uSun: { value: SUN }, uPx: { value: 1 }, uHi: { value: 0 },      // uHi: white outline on this object when it is nearer than this many metres
  uS0: { value: null }, uS1: { value: null }, uM0: { value: new T.Matrix4() }, uM1: { value: new T.Matrix4() },
  uDune: { value: null }, uField: { value: null }, uAny: { value: 0 }, uNight: { value: 0 }, uDusk: { value: 0 }, uTorch: { value: new T.Vector4(1, 24, .46, 0) }, uLamp: { value: Array.from({ length: 6 }, () => new T.Vector4()) },      // uAny: 1 when something with a white outline was drawn this frame
  uNz: { value: (() => { const N = 256, v = new Uint8Array(N * N), d = new Uint8Array(N * N * 4); let q = 0x2f6b1d5; for (let i = 0; i < N * N; i++) { q ^= q << 13; q ^= q >>> 17; q ^= q << 5; v[i] = q >>> 11; }
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const a = (i + 1) & 255, b = ((j + 1) & 255) * N; d.set([v[j * N + i], v[j * N + a], v[b + i], v[b + a]], (j * N + i) * 4); }
    const t = new T.DataTexture(d, N, N); t.minFilter = t.magFilter = T.NearestFilter; t.needsUpdate = true; return t; })() },
  uRun: { value: new T.Vector4(1e6, 1e6, 0, 1) }, uRun2: { value: new T.Vector4(85, 9, 0, 0) }, uRunK: { value: new Float32Array(16) },      // the runway: middle and direction, then half length, half width, its height, and whether any is dug; how clear each stretch is
  uStorm: { value: 0 }, uGrit: { value: 0 },                                  // dust in the air 0 to 1, and how much of it blows past your visor
  uWall: { value: new T.Vector4(1, 0, 0, 0) },                               // a dust wall on its way: direction to it (x, z), metres to it, how solid
  uScan: { value: new T.Vector4(0, 0, 0, 0) },                               // the scanner's ring: middle x, z, radius, strength
};

// ---- the lie of the land: a coarse map of what each region is like, read by both height() and dune() ----
// One node every 32 m, blended with a soft 3 x 3 brush so nothing has a corner. Four numbers a node, all 0 near the crash:
//   0 big dunes: -1 none, 0 as usual, .4 huge (below 0 their steep side also gets gentler)   1 the same for small dunes
//   2 metres added to the ground   3 what it is made of: 1 cracked salt, 0 sand, -1 bare rock
const FN = 256, FS = 32, FD = new Float32Array(FN * FN * 4), TAU = Math.PI * 2;
const cl = t => Math.min(1, Math.max(0, t)), sm = t => (t = cl(t), t * t * (3 - 2 * t)), mixn = (a, b, t) => a + (b - a) * t;
export const REGIONS = [   // kind, x, z, radius, turn. star: one giant dune with arms. ridge: long rolling walls. salt: dead flat pan. rock: a low plateau. gentle: easy rolls
  ['salt', -190, -860, 240, 0], ['rock', 780, -40, 200, 1], ['star', -840, -260, 330, .4], ['gentle', 560, 640, 330, 0], ['ridge', -330, 700, 300, 0], ['rock', 330, -1290, 240, 2],
  ['star', 80, 1420, 420, 1.1], ['salt', 1960, 330, 380, 0], ['ridge', -1720, 260, 420, 0], ['star', -1950, -640, 430, 2], ['rock', -1420, -1700, 330, 0], ['gentle', 760, -1500, 300, 0],
  ['salt', -760, -2280, 340, 0], ['star', 2260, -1450, 470, .8], ['ridge', 1790, -2480, 430, 0], ['rock', 2560, -620, 300, 3], ['salt', -2050, 1560, 400, 0], ['rock', -640, 1720, 270, 1.4], ['star', -1500, 2450, 480, 0],
  ['ridge', 640, 2350, 420, 0], ['salt', 1720, 2350, 330, 0], ['rock', 2250, 1500, 360, .6], ['star', 2980, 640, 440, 1.7], ['ridge', -2850, 380, 430, 0], ['rock', -2760, -1250, 340, 2.2], ['star', -2100, -2550, 460, .5],
  ['ridge', -560, -3250, 380, 0], ['star', 1500, -3280, 380, 1.3], ['gentle', 2950, -1950, 380, 0], ['rock', -2950, 1900, 330, .9], ['star', 280, 3250, 460, 2.4], ['salt', 3080, -780, 300, 0], ['gentle', -900, 3200, 380, 0],
].map(g => Math.hypot(g[1], g[2]) > 1000 ? [g[0], g[1], g[2], g[3] * 1.22, g[4]] : g);
// old lines across the desert. wires run from the empty sand to a town, roads from the towns to the city. Points about 40 m apart
export const ROUTES = (() => {
  const P = Object.fromEntries(PLACES.map(p => [p.id, p])), out = [];
  const line = (id, kind, a, b, ra, rb, bend, ph) => { const dx = b.x - a.x, dz = b.z - a.z, L = Math.hypot(dx, dz), t0 = ra / L, t1 = 1 - rb / L, n = Math.round(L * (t1 - t0) / 40), pts = [];
    for (let i = 0; i <= n; i++) { const t = mixn(t0, t1, i / n), e = Math.sin(t * Math.PI), o = bend * e * (Math.sin(t * 5.1 + ph) + .45 * Math.sin(t * 11.7 + ph * 2)); pts.push([a.x + dx * t - dz / L * o, a.z + dz * t + dx / L * o]); }
    out.push({ id, kind, from: a.id || 'crash', to: b.id, pts }); };
  for (const [id, ph] of [['row', .4], ['dunes', 2.1], ['mast', 4]]) { const p = P[id], L = fromCrash(p.x, p.z); line('wire-' + id, 'wire', CRASH, p, 690, p.r * .55, 46, ph); }
  line('road-row', 'road', P.row, P.city, P.row.r * .7, P.city.r * .82, 95, 1.2); line('road-dunes', 'road', P.dunes, P.city, P.dunes.r * .7, P.city.r * .82, 120, 3.3);
  line('road-mast', 'road', P.mast, P.row, P.mast.r * .7, P.row.r * .7, 110, 5.2); line('wire-maw', 'wire', P.dunes, P.maw, P.dunes.r * .8, P.maw.r * .8, 90, .9);
  return out;
})();
export function toRoute(x, z, kind) {         // metres to the nearest old line, and where along which one
  let best = { d: 1e9 }; for (const r of ROUTES) if (!kind || r.kind === kind) for (let i = 1; i < r.pts.length; i++) { const [ax, az] = r.pts[i - 1], bx = r.pts[i][0] - ax, bz = r.pts[i][1] - az, t = cl(((x - ax) * bx + (z - az) * bz) / (bx * bx + bz * bz)), d = Math.hypot(x - ax - bx * t, z - az - bz * t); if (d < best.d) best = { d, r, i: i - 1 + t }; }
  return best;
}
export function regionAt(x, z) { let b = null, bw = .12; for (const g of REGIONS) { const w = 1 - Math.hypot(x - g[1], z - g[2]) / g[3]; if (w > bw) { bw = w; b = g; } } return b?.[0] || 'dunes'; }
(() => {                                      // fill the map
  const S = Math.sin, near = new Float32Array(FN * FN).fill(1e9);
  for (const r of ROUTES) for (let i = 0; i < r.pts.length * 2 - 1; i++) { const a = r.pts[i >> 1], b = r.pts[Math.min(r.pts.length - 1, (i + 1) >> 1)], x = (a[0] + b[0]) / 2, z = (a[1] + b[1]) / 2, I = Math.round(x / FS) + FN / 2, J = Math.round(z / FS) + FN / 2;
    for (let j = J - 5; j <= J + 5; j++) for (let k = I - 5; k <= I + 5; k++) if (j >= 0 && k >= 0 && j < FN && k < FN) near[j * FN + k] = Math.min(near[j * FN + k], Math.hypot((k - FN / 2) * FS - x, (j - FN / 2) * FS - z)); }
  for (let j = 0; j < FN; j++) for (let i = 0; i < FN; i++) {
    const x = (i - FN / 2) * FS, z = (j - FN / 2) * FS, F = sm((fromCrash(x, z) - 330) / 190); if (!F) continue;
    const hill = 9 * S(x * .008 + .1) * S(z * .006 + 2.71), slow = S(x * .0031 + 1.7 * S(z * .0019)) * S(z * .0027 + 1.3 * S(x * .0023 + 2)); let big = .28 * slow - .04, small = -.22 * slow, up = 0, made = 0;
    for (const [kind, X, Z, R, turn] of REGIONS) {
      const dx = x - X, dz = z - Z, a = Math.atan2(dz, dx), q = Math.hypot(dx, dz) / (R * (1 + .10 * S(a * 2 + X) + .07 * S(a * 5 + Z))); if (q >= 1.15) continue; const w = sm((1.15 - q) / .45);
      if (kind === 'salt') { big = mixn(big, -1, w); small = mixn(small, -1, w); up = mixn(up, -hill - 5, sm((1.15 - q) / .6)); made = mixn(made, 1, sm((1.0 - q) / .18)); }
      else if (kind === 'rock') { const e = sm((1.1 - q) / .42), t = sm((.62 - q) / .3); big = mixn(big, -.9, w); small = mixn(small, -.8, w); up += e * (12 + 2.5 * S(x * .019 + turn) * S(z * .023)) + t * 8; made = mixn(made, -1, sm((1.02 - q) / .25)); }
      else if (kind === 'star') { const k = cl(1 - q / 1.15), arm = 1 - Math.abs(S(a * 1.5 + turn + q * 1.1)); up += 62 * (R / 450) * (.30 * k * k * (3 - 2 * k) + .70 * k * sm(k * 1.6) * arm ** 1.3 + .12 * k ** 3); big = mixn(big, -.45, w); small = mixn(small, .15, w); }
      else if (kind === 'ridge') { const u = (x * -.95 + z * .3122 + 30 * S((x * .3122 + z * .95) * .006 + X)) / 190, f = u - Math.floor(u), s = f < .72 ? sm(f / .72) : 1 - sm((f - .72) / .28); big = mixn(big, -.35, w); small = mixn(small, .1, w); up += w * 21 * s; }
      else { big = mixn(big, -.7, w); small = mixn(small, -.55, w); up += w * 5 * S(x * .021 + 1) * S(z * .017); }
    }
    for (const p of PLACES) { const d = Math.hypot(x - p.x, z - p.z), w = 1 - sm((d - p.r * .9) / (p.kind === 'city' ? 260 : 110)); if (w) { const y = 9 * S(p.x * .008 + .1) * S(p.z * .006 + 2.71); big = mixn(big, -.86, w); small = mixn(small, -.75, w); up = mixn(up, (y - hill) * .85, w); made *= 1 - w; } }
    const c = 1 - sm((near[j * FN + i] - 34) / 80); big = mixn(big, Math.min(big, -.74), c); small = mixn(small, Math.min(small, -.88), c);
    FD.set([big * F, small * F, up * F, made * F], (j * FN + i) * 4);
  }
  const t = new T.DataTexture(FD, FN, FN, T.RGBAFormat, T.FloatType); t.minFilter = t.magFilter = T.NearestFilter; t.needsUpdate = true; U.uField.value = t;
})();
const fo = [0, 0, 0, 0];
export function field(x, z) {                 // the four numbers above at any point; the array is reused
  fo[0] = fo[1] = fo[2] = fo[3] = 0; if (x * x + z * z < 62000) return fo;
  const qx = Math.min(FN - 2.5, Math.max(1.5, x / FS + FN / 2)), qz = Math.min(FN - 2.5, Math.max(1.5, z / FS + FN / 2)), ix = Math.floor(qx + .5), iz = Math.floor(qz + .5), a = qx - ix, b = qz - iz;
  for (let j = -1; j < 2; j++) { const wj = j < 0 ? .5 * (.5 - b) ** 2 : j ? .5 * (.5 + b) ** 2 : .75 - b * b; for (let i = -1; i < 2; i++) { const w = wj * (i < 0 ? .5 * (.5 - a) ** 2 : i ? .5 * (.5 + a) ** 2 : .75 - a * a), k = ((iz + j) * FN + ix + i) * 4; fo[0] += w * FD[k]; fo[1] += w * FD[k + 1]; fo[2] += w * FD[k + 2]; fo[3] += w * FD[k + 3]; } }
  return fo;
}

// ---- dune height: the same formula runs in JS (walking) and GLSL (drawing); change both or neither ----
// duneG in the GLSL is the same thing with its slope worked out by hand, so the sand shader needs one call, not four.
const W = [-.95, .3122], P = [.3122, .95], S = Math.sin;
const REPOSE = 1.7;                           // a slip face is this many times wider than it is tall
const prof = (f, w) => { if (f <= 1 - w) { const x = f / (1 - w); return x * x * (1.5 - .5 * x); } const x = (1 - f) / w; return 1.15 * x * x / (x + .15); };
const ease = t => { t = Math.min(1, Math.max(0, t)); return t * t * (3 - 2 * t); };
function local(x, z) {                        // hand-placed ground round the crash site
  let h = 0;
  let k = Math.max(0, 1 - ((x - 3) / 42) ** 2);          // the rise the player starts on
  if (z > -4 && z < 52) h += 3.8 * k * k * ease((z + 4) / 10) * (1 - ease((z - 14) / 38));
  const t = (z + 135) / 118;                              // the big S-shaped dune
  if (t > 0 && t < 1) {
    const B = 4 * t * (1 - t), H = 8.4 * B * (.4 + .6 * B), u = x - (38 - 20 * Math.cos((z + 36) * .0628)), q = u < 0 ? 1 + u / (.3 + 1.85 * H) : 1 - u / (7 + 3.6 * H);
    if (q > 0) h += H * (u < 0 ? 1.15 * q * q / (q + .15) : q * q * (1.5 - .5 * q));
  }
  return h;
}
// ---- the runway: a strip that the Sand Eater digs level, stretch by stretch. runK here and in the GLSL must match ----
export const RUN = { sites: [{ x: -110, z: -150, a: .39 }, { x: -90, z: 150, a: .65 }], site: 0, x: 0, z: 0, s: 0, c: 1, half: 85, w: 9, y: 0, k: U.uRunK.value, any: 0, get done() { return this.k.filter(k => k > .97).length / 16; } };
const sstep = t => { t = Math.min(1, Math.max(0, t)); return t * t * (3 - 2 * t); };
export function runK(x, z) {
  if (!RUN.any) return 0; const dx = x - RUN.x, dz = z - RUN.z; if (dx * dx + dz * dz > 11000) return 0; const u = dx * RUN.s + dz * RUN.c, v = Math.abs(dx * RUN.c - dz * RUN.s);
  const e = (1 - sstep((v - RUN.w) / 6)) * (1 - sstep((Math.abs(u) - RUN.half) / 8)); if (e <= 0) return 0; const q = Math.min(14.999, Math.max(0, (u + RUN.half) / (2 * RUN.half) * 16 - .5)), i = Math.floor(q), f = q - i; return e * (RUN.k[i] * (1 - f) + RUN.k[i + 1] * f);
}
export function placeRunway(site) {
  RUN.any = 0; const q = RUN.sites[RUN.site = site || 0]; RUN.x = q.x; RUN.z = q.z; RUN.s = Math.sin(q.a); RUN.c = Math.cos(q.a); let lo = 1e9; for (let u = -RUN.half; u <= RUN.half; u += 4) for (const v of [-8, -4, 0, 4, 8]) lo = Math.min(lo, height(q.x + RUN.s * u + RUN.c * v, q.z + RUN.c * u - RUN.s * v)); RUN.y = lo - .1;
  U.uRun.value.set(RUN.x, RUN.z, RUN.s, RUN.c); U.uRun2.value.set(RUN.half, RUN.w, RUN.y, 0); runwayDug(false);
}
export function runwayDug(shade = true) { RUN.any = RUN.k.some(k => k > 0) ? 1 : 0; U.uRun2.value.w = RUN.any; if (shade) { for (let k = 0; k < 256; k++) { const X = (tiles[k * 2] * 16 + (k & 15)) * 100, Z = (tiles[k * 2 + 1] * 16 + (k >> 4)) * 100; if (Math.hypot(X - RUN.x, Z - RUN.z) < 280) tiles[k * 2] = 1 << 20; } bx = 1e9; } }
export function height(x, z) { const h = dunes(x, z), k = runK(x, z); return k ? h + (RUN.y - h) * k : h; }
function dunes(x, z) {
  const a = x * W[0] + z * W[1], b = x * P[0] + z * P[1];
  const R = S(x * .008 + .1) * S(z * .006 + 2.71);                                          // hills and basins
  const vx = (x - 15) / 90, vz = (z + 95) / 100, e = vx * vx + vz * vz, v = 1 / (1 + e * e);          // calm valley ahead of the start
  const sx = (x - 4) / 20, sz = (z + 7) / 20, g = sx * sx + sz * sz, m = 1 / (1 + g * g);             // level ground where animals are inspected
  const tx = (x - 42) / 60, tz = (z + 78) / 62, k = tx * tx + tz * tz, M = (1 - m) * (1 - .92 / (1 + k * k));         // smooth flanks for the big dune
  const [f0, f1, f2] = field(x, z), e0 = REPOSE * (1 - 1.5 * Math.min(f0, 0)), e1 = REPOSE * (1 - 1.5 * Math.min(f1, 0));    // what this region does to the dunes
  let q = (a + 26 * S(b * .0125 + 1.3) + 17 * S(b * .031 + a * .006) + 4 * S(b * .067 + 2)) / 112 + .12, i = Math.floor(q);
  let s = .5 + .5 * S(b * .016 + i * 2.4 + .6), A = Math.max(0, (1.5 + 15 * s * s) * (1 - .93 * v) * M * (1 + f0) - .4);
  let h = A * prof(q - i, A * e0 / 112);
  const c = a * .9 + b * .43, d = b * .9 - a * .43;
  q = (c + 9 * S(d * .037 + .4) + 4 * S(d * .09)) / 41; i = Math.floor(q); s = .5 + .5 * S(d * .043 + i * 1.9); A = Math.max(0, (.25 + 3.2 * s * s) * M * (1 + f1) - .4);
  h += A * prof(q - i, A * e1 / 41);
  return h + 9 * R - 10 * v + local(x, z) + f2;
}
export function normalAt(x, z, e = .6, out = new T.Vector3()) {
  return out.set(height(x - e, z) - height(x + e, z), 2 * e, height(x, z - e) - height(x, z + e)).normalize();
}

export const COMMON = /* glsl */`
precision highp float; precision highp sampler2D;
uniform float uTime, uPx, uHi; uniform vec3 uSun; uniform sampler2D uS0, uS1, uDune, uField, uNz; uniform mat4 uM0, uM1;
float h1(vec2 p){ p-=1024.*floor(p/1024.+.5); p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float h3(vec3 p){ p=fract(p*vec3(.1031,.1030,.0973)); p+=dot(p,p.yxz+33.33); return fract((p.x+p.y)*p.z); }
// noise out of a small picture: each texel holds the four corners of its cell, so one look does the work of four hashes
float n2(vec2 p){ vec2 i=floor(p),f=p-i; f=f*f*(3.-2.*f); vec4 c=texelFetch(uNz,ivec2(i)&255,0); c.xy=mix(c.xz,c.yw,f.x); return mix(c.x,c.y,f.y); }
float n3(vec3 p){ vec3 i=floor(p),f=p-i; f=f*f*(3.-2.*f); ivec2 k=ivec2(i.xy)+ivec2(37,113)*int(i.z);
  vec4 c=mix(texelFetch(uNz,k&255,0),texelFetch(uNz,(k+ivec2(37,113))&255,0),f.z); c.xy=mix(c.xz,c.yw,f.x); return mix(c.x,c.y,f.y); }
float fb2(vec2 p){ return n2(p)*.55+n2(p*2.1+7.)*.3+n2(p*4.3+3.)*.15; }
const float REPOSE=1.7;
float prof(float f,float w){ if(f<=1.-w){ float x=f/(1.-w); return x*x*(1.5-.5*x); } float x=(1.-f)/w; return 1.15*x*x/(x+.15); }
float ease(float t){ t=clamp(t,0.,1.); return t*t*(3.-2.*t); }
const vec2 WD=vec2(-.95,.3122), PD=vec2(.3122,.95);
float gMade=0.;                               // set by duneG: 1 salt, 0 sand, -1 rock
vec4 field(vec2 p,out vec4 dx,out vec4 dz){   // same as field() in the JS above, plus its slopes
  vec4 f=dx=dz=vec4(0.); if(dot(p,p)<62000.) return f;
  vec2 q=clamp(p/32.+128.,1.5,253.5); ivec2 i=ivec2(floor(q+.5)); vec2 t=q-vec2(i), a=.5-t, b=.5+t;
  mat3x2 w=mat3x2(.5*a*a,.75-t*t,.5*b*b), d=mat3x2(-a,-2.*t,b);
  for(int j=0;j<3;j++) for(int k=0;k<3;k++){ vec4 s=texelFetch(uField,i+ivec2(k-1,j-1),0); f+=s*w[k].x*w[j].y; dx+=s*d[k].x*w[j].y; dz+=s*w[k].x*d[j].y; }
  dx/=32.; dz/=32.; return f; }
float local(vec2 p){
  float h=0., k=(p.x-3.)/42.; k=max(0.,1.-k*k);
  if(p.y>-4.&&p.y<52.) h+=3.8*k*k*ease((p.y+4.)/10.)*(1.-ease((p.y-14.)/38.));
  float t=(p.y+135.)/118.;
  if(t>0.&&t<1.){
    float B=4.*t*(1.-t), H=8.4*B*(.4+.6*B), u=p.x-(38.-20.*cos((p.y+36.)*.0628)), q=u<0.?1.+u/(.3+1.85*H):1.-u/(7.+3.6*H);
    if(q>0.) h+=H*(u<0.?1.15*q*q/(q+.15):q*q*(1.5-.5*q));
  }
  return h;
}
uniform vec4 uRun, uRun2; uniform float uRunK[16];
float gRun=0.;                                // how much of this spot is cleared runway
float runK(vec2 p){ if(uRun2.w<.5) return 0.; vec2 d=p-uRun.xy; if(dot(d,d)>11000.) return 0.; float u=dot(d,uRun.zw), v=abs(d.x*uRun.w-d.y*uRun.z);
  float e=(1.-ease((v-uRun2.y)/6.))*(1.-ease((abs(u)-uRun2.x)/8.)); if(e<=0.) return 0.; float q=clamp((u+uRun2.x)/(2.*uRun2.x)*16.-.5,0.,14.999); int i=int(q); return e*mix(uRunK[i],uRunK[i+1],q-float(i)); }
float dune0(vec2 p){
  float a=dot(p,WD), b=dot(p,PD);
  float R=sin(p.x*.008+.1)*sin(p.y*.006+2.71);
  float vx=(p.x-15.)/90., vz=(p.y+95.)/100., e=vx*vx+vz*vz, v=1./(1.+e*e);
  float sx=(p.x-4.)/20., sz=(p.y+7.)/20., g=sx*sx+sz*sz, m=1./(1.+g*g);
  float tx=(p.x-42.)/60., tz=(p.y+78.)/62., k=tx*tx+tz*tz, M=(1.-m)*(1.-.92/(1.+k*k));
  vec4 _x,_z,F=field(p,_x,_z); vec2 E=REPOSE*(1.-1.5*min(F.xy,0.));
  float q=(a+26.*sin(b*.0125+1.3)+17.*sin(b*.031+a*.006)+4.*sin(b*.067+2.))/112.+.12, i=floor(q);
  float s=.5+.5*sin(b*.016+i*2.4+.6), A=max(0.,(1.5+15.*s*s)*(1.-.93*v)*M*(1.+F.x)-.4);
  float h=A*prof(q-i,A*E.x/112.);
  float c=a*.9+b*.43, d=b*.9-a*.43;
  q=(c+9.*sin(d*.037+.4)+4.*sin(d*.09))/41.; i=floor(q); s=.5+.5*sin(d*.043+i*1.9); A=max(0.,(.25+3.2*s*s)*M*(1.+F.y)-.4);
  h+=A*prof(q-i,A*E.y/41.);
  return h+9.*R-10.*v+local(p)+F.z;
}
float dune(vec2 p){ float k=runK(p); if(k>.999) return uRun2.z; return mix(dune0(p),uRun2.z,k); }
#ifdef VS
// slide a grid point onto a crest when one passes within half a cell, so the mesh keeps the edge sharp; must use dune()'s numbers
vec2 snap(vec2 p,float s){
  float a=dot(p,WD), b=dot(p,PD), r=s*.56;
  float t=(p.y+135.)/118.; if(t>.02&&t<.98){ float u=p.x-(38.-20.*cos((p.y+36.)*.0628)); if(abs(u)<r) return p-vec2(u,0.); }
  float vx=(p.x-15.)/90., vz=(p.y+95.)/100., e=vx*vx+vz*vz, v=1./(1.+e*e), sx=(p.x-4.)/20., sz=(p.y+7.)/20., g=sx*sx+sz*sz;
  float tx=(p.x-42.)/60., tz=(p.y+78.)/62., k=tx*tx+tz*tz, M=(1.-1./(1.+g*g))*(1.-.92/(1.+k*k));
  vec4 _x,_z,F=field(p,_x,_z); vec2 E=REPOSE*(1.-1.5*min(F.xy,0.));
  float q=(a+26.*sin(b*.0125+1.3)+17.*sin(b*.031+a*.006)+4.*sin(b*.067+2.))/112.+.12, i=floor(q);
  float n=.5+.5*sin(b*.016+i*2.4+.6), A=max(0.,(1.5+15.*n*n)*(1.-.93*v)*M*(1.+F.x)-.4), d=(1.-A*E.x/112.-q+i)*112./(1.+.102*cos(b*.031+a*.006));
  if(A>.7&&abs(d)<r) return p+WD*d;
  float c=a*.9+b*.43, h=b*.9-a*.43; q=(c+9.*sin(h*.037+.4)+4.*sin(h*.09))/41.; i=floor(q); n=.5+.5*sin(h*.043+i*1.9); A=max(0.,(.25+3.2*n*n)*M*(1.+F.y)-.4); d=(1.-A*E.y/41.-q+i)*41.;
  if(A>.4&&abs(d)<r) return p+(.9*WD+.43*PD)*d;
  return p; }
#endif
#ifndef VS
// prof with its slopes: value, d/df, d/dw, and how close to the crest on the sunny side; o softens the crest at a distance
vec4 profG(float f,float w,float o){
  w=max(w,1e-5);
  float x=f/(1.-w), y=clamp((1.-f)/w,0.,1.), d=y+.15, k=smoothstep(-o,o,f-1.+w); x=min(x,1.);
  float gx=x*(3.-1.5*x), gy=1.15*y*(y+.3)/(d*d);
  return mix(vec4(x*x*(1.5-.5*x),gx/(1.-w),gx*x/(1.-w),x),vec4(1.15*y*y/d,-gy/w,-gy*y/w,0.),k);
}
// height, slope in x, slope in z, crest light; o = size of a pixel on the ground
vec4 duneG(vec2 p,float o){
  float a=dot(p,WD), b=dot(p,PD);
  float r1=p.x*.008+.1, r2=p.y*.006+2.71, R1=sin(r1), R2=sin(r2);
  vec2 dR=vec2(.008*cos(r1)*R2,.006*R1*cos(r2));
  vec2 V=(p-vec2(15.,-95.))/vec2(90.,100.); float e=dot(V,V), v=1./(1.+e*e); vec2 dv=-4.*e*v*v*V/vec2(90.,100.);
  vec2 G=(p-vec2(4.,-7.))/20.; float g=dot(G,G), m=1./(1.+g*g);
  vec2 Q=(p-vec2(42.,-78.))/vec2(60.,62.); float k=dot(Q,Q), z=1./(1.+k*k), M=(1.-m)*(1.-.92*z); vec2 dM=(1.-.92*z)*4.*g*m*m*G/20.+(1.-m)*3.68*k*z*z*Q/vec2(60.,62.);
  vec4 Fx,Fz,F=field(p,Fx,Fz); gMade=F.w; vec2 E=REPOSE*(1.-1.5*min(F.xy,0.)), dE0=F.x<0.?-1.5*REPOSE*vec2(Fx.x,Fz.x):vec2(0.), dE1=F.y<0.?-1.5*REPOSE*vec2(Fx.y,Fz.y):vec2(0.);
  float s2=b*.031+a*.006, c2=17.*cos(s2);
  float q=(a+26.*sin(b*.0125+1.3)+17.*sin(s2)+4.*sin(b*.067+2.))/112.+.12, i=floor(q);
  vec2 dq=((1.+.006*c2)*WD+(.325*cos(b*.0125+1.3)+.031*c2+.268*cos(b*.067+2.))*PD)/112.;
  float t=b*.016+i*2.4+.6, s=.5+.5*sin(t), B=1.5+15.*s*s, K=1.-.93*v, A=B*K*M*(1.+F.x)-.4;
  vec2 dA=(30.*s*.008*cos(t)*K*M*PD+B*(K*dM-.93*M*dv))*(1.+F.x)+B*K*M*vec2(Fx.x,Fz.x); if(A<0.){ A=0.; dA=vec2(0.); }
  vec4 r=profG(q-i,A*E.x/112.,o/112.);
  float h=A*r.x, cr=clamp(1.-(1.-r.w)*112./(1.5*A+1.),0.,1.)*smoothstep(.6,3.,A); vec2 D=r.x*dA+A*(r.y*dq+r.z/112.*(E.x*dA+A*dE0));
  float c=a*.9+b*.43, d=b*.9-a*.43; const vec2 CD=.9*WD+.43*PD, DD=.9*PD-.43*WD;
  q=(c+9.*sin(d*.037+.4)+4.*sin(d*.09))/41.; i=floor(q); dq=(CD+(.333*cos(d*.037+.4)+.36*cos(d*.09))*DD)/41.;
  t=d*.043+i*1.9; s=.5+.5*sin(t); B=.25+3.2*s*s; A=B*M*(1.+F.y)-.4; dA=(6.4*s*.0215*cos(t)*M*DD+B*dM)*(1.+F.y)+B*M*vec2(Fx.y,Fz.y); if(A<0.){ A=0.; dA=vec2(0.); }
  r=profG(q-i,A*E.y/41.,o/41.);
  h+=A*r.x; D+=r.x*dA+A*(r.y*dq+r.z/41.*(E.y*dA+A*dE1)); cr=max(cr,(1.-(1.-r.w)*41./(1.5*A+.6))*smoothstep(.5,2.,A));
  h+=9.*R1*R2-10.*v+F.z; D+=9.*dR-10.*dv+vec2(Fx.z,Fz.z);
  if(p.y>-137.&&p.y<54.&&p.x>-46.&&p.x<110.){ float u=max(o,.05), l0=local(p); h+=l0; D+=vec2(local(p+vec2(u,0))-l0,local(p+vec2(0,u))-l0)/u;
    float tt=(p.y+135.)/118., H=tt<0.||tt>1.?0.:33.6*tt*(1.-tt)*(.4+2.4*tt*(1.-tt)); u=p.x-(38.-20.*cos((p.y+36.)*.0628)); if(H>0.&&u>0.) cr=max(cr,(1.-u/(3.+2.4*H))*smoothstep(0.,1.2,H)); }
  gRun=runK(p); if(gRun>0.){ float u=.12; vec2 dk=vec2(runK(p+vec2(u,0.))-gRun,runK(p+vec2(0.,u))-gRun)/u; D=D*(1.-gRun)+(uRun2.z-h)*dk; h=mix(h,uRun2.z,gRun); cr*=1.-gRun; }
  return vec4(h,D,cr);
}
#endif
#ifndef VS
// pen strokes that keep the same spacing on screen at any distance
float ln(float c,float w){ float d=abs(fract(c+.5)-.5), f=fwidth(c)+1e-5; return 1.-smoothstep(w*.5-f,w*.5+f,d); }
float penF(float c,float w,float px,float f){ f=max(f,1e-6); float l=log2(1./(f*px*uPx)), i=floor(l);
  float s=exp2(i); return max(ln(c*s,w),ln(c*s*2.,w)*(l-i)); }
float pen(float c,float w,float px){ return penF(c,w,px,fwidth(c)); }
// salt and bare rock, laid over the sand colour where the region map says so. call it after duneG()
vec2 plates(vec2 q){ vec2 i=floor(q), f=q-i; float a=9.,b=9.,id=0.;                // distance to the nearest crack, and a number for each plate
  for(int y=-1;y<2;y++) for(int x=-1;x<2;x++){ vec2 o=vec2(x,y), r=o+.5+(vec2(h1(i+o),h1(i+o+57.))-.5)*.8-f; float d=dot(r,r); if(d<a){ b=a; a=d; id=h1(i+o+9.); } else b=min(b,d); }
  return vec2(sqrt(b)-sqrt(a),id); }
vec3 ground(vec3 c,vec2 p,float z,float dark,vec3 n){
  float w=fwidth(p.x)+fwidth(p.y), g=gMade; if(abs(g)<.05) return c; g+=(n2(p*.045)-.5)*.5+(n2(p*.31)-.5)*.16; float near=1.-smoothstep(45.,240.,z);
  if(g>.45){ vec2 e=plates(p*.21+(vec2(n2(p*.5),n2(p*.5+31.))-.5)*.5+(vec2(n2(p*3.),n2(p*3.+31.))-.5)*.05); w*=.21; vec3 s=mix(vec3(.93,.74,.86),vec3(1.,.88,.90),step(.5,fract(e.y*7.))*.7+(n2(p*1.7)-.5)*.5); s=mix(s,vec3(1.,.95,.86),smoothstep(.62,.66,n2(p*vec2(.09,.16)+3.)));
    s=mix(s,vec3(.80,.60,.78),pen(p.x*.7+n2(p*.6)*2.,.10*smoothstep(.5,.75,n2(p*.9+6.)),11.)*near*.6);
    s=mix(s,vec3(1.,.98,.95),(1.-smoothstep(.10,.11+w,e.x))*.75); s=mix(s,vec3(.44,.28,.54),(1.-smoothstep(.034,.040+w,e.x))*mix(.35,.95,near)); s=mix(s,s*vec3(.52,.44,.68),dark); return mix(c,s,smoothstep(.45,.47,g)); }
  if(g<-.42){ vec2 e=plates(p*vec2(.11,.17)+(vec2(n2(p*.35),n2(p*.35+31.))-.5)*.7+(vec2(n2(p*1.9),n2(p*1.9+31.))-.5)*.10); float b=n2(p*.8)*.6+n2(p*2.7)*.4; vec3 s=mix(vec3(.66,.31,.42),vec3(.76,.38,.44),step(.5,fract(e.y*5.))); s=mix(s,vec3(.90,.52,.46),smoothstep(.60,.63,b)*.55);
    s=mix(s,vec3(.36,.16,.32),pen(p.x*.8+p.y*.5+e.y*9.+n2(p*.5),.16*smoothstep(.45,.75,n2(p*.7+2.)),9.)*(.25+.45*near)); s=mix(s,vec3(.95,.62,.50),(1.-smoothstep(.09,.10+w*.15,e.x))*.45*near); s=mix(s,vec3(.22,.10,.24),(1.-smoothstep(.035,.045+w*.15,e.x))*(.25+.65*near)); s=mix(s,mix(vec3(.25,.14,.33),vec3(.42,.21,.40),b),dark); return mix(c,s,smoothstep(.42,.45,-g)); }
  return c; }
float tap(sampler2D s,vec3 c,float b){ float r=0.; vec2 t=1./vec2(textureSize(s,0));
  for(int i=0;i<4;i++){ vec2 o=vec2(i&1,i>>1)-.5; r+=step(c.z-b,texture(s,c.xy+o*t).r); } return r*.25; }
float shadow(vec3 w){
  vec3 c=(uM0*vec4(w,1.)).xyz; if(all(lessThan(abs(c-.5),vec3(.49)))) return tap(uS0,c,.0012);
  c=(uM1*vec4(w,1.)).xyz; vec3 e=abs(c-.5); float m=max(e.x,max(e.y,e.z)); if(m<.495) return mix(tap(uS1,c,.00043),1.,smoothstep(.43,.49,m)); return 1.; }
#endif
`;
export const OUT = /* glsl */`
layout(location=0) out vec4 oCol; layout(location=1) out vec4 oGeo;
void put(vec3 c,vec3 vn,float vz,float id,float haze){ oCol=vec4(c,1.-haze); oGeo=vec4(vn.xy,8./max(vz,.05),uHi>.5&&vz<uHi?900.:id); }
`;
export const VERT = /* glsl */`
#include <common>
#include <skinning_pars_vertex>
attribute vec4 aP; attribute float aId;
varying vec4 vP; varying float vId, vZ; varying vec3 vR, vW, vN;
void main(){
  #include <beginnormal_vertex>
  #include <skinbase_vertex>
  #include <skinnormal_vertex>
  #include <begin_vertex>
  #include <skinning_vertex>
  vec4 q=vec4(transformed,1.); vec3 n=objectNormal; vP=aP; vId=aId; vR=position;
  #ifdef USE_INSTANCING
    q=instanceMatrix*q; n=mat3(instanceMatrix)*n; vId+=float(gl_InstanceID)*.13;
  #endif
  vec4 w=modelMatrix*q, w0=w; vW=w.xyz; vN=mat3(modelMatrix)*n;
  vec4 v=viewMatrix*w; v=modelViewMatrix*q+viewMatrix*vec4(w.xyz-w0.xyz,0.); vZ=-v.z; gl_Position=projectionMatrix*v;      // two steps, so nothing trembles 4 km from the middle
}`;
const marksHi = function (r, s, c, g, o) { if (this.uniforms.uHi.value > 0 && o.count !== 0) U.uAny.value = 1; };
export const mat = (frag, extra = {}, o = {}) => { const m = new T.ShaderMaterial({
  glslVersion: T.GLSL3, side: T.DoubleSide, uniforms: { ...U, ...extra }, vertexShader: VERT,
  fragmentShader: COMMON + OUT + `in vec4 vP; in float vId, vZ; in vec3 vR, vW, vN;\n` + frag, ...o }); if (extra.uHi) m.onBeforeRender = marksHi; return m; };

// ---- shadow maps: a sharp one round the player, and a wide one that is redrawn now and then as the player travels ----
let stale = true; export const shadowsDirty = () => { stale = true; };      // call after adding or removing something big that stands still
export class Shadows {
  constructor(r) {
    this.r = r; this.drawn = -9; this.tick = 0; this.last = new T.Vector3(0, 1e9, 0);
    this.m = new T.ShaderMaterial({ side: T.DoubleSide, vertexShader: VERT, fragmentShader: 'void main(){gl_FragColor=vec4(1.);}' });
    this.near = this.make(3072, 36);
    this.far = this.make(4096, 600, 2048, 330, 900, 1800); this.far.c = new T.Vector3(1e9, 0, 0);        // 1200 m across the light, 1600 m along it
    U.uS0.value = this.near.rt.depthTexture; U.uS1.value = this.far.rt.depthTexture;
  }
  make(n, half, m = n, tall = half, back = 450, deep = 900) {   // n x m texels over half x tall metres, seen from `back` metres up the sunbeam
    const rt = new T.WebGLRenderTarget(n, m, { depthTexture: new T.DepthTexture(n, m, T.UnsignedIntType) });
    const cam = new T.OrthographicCamera(-half, half, tall, -tall, 1, deep); cam.layers.set(1);
    return { rt, cam, half, n, back };
  }
  draw(scene, s, at, M) {
    // the sharp map covers 72 m, so it can lag a step behind: every other frame is plenty, and it never shows
    if (s === this.near) { this.follow(scene, at); if (++this.tick & 1 && this.last.distanceToSquared(at) < 9) return; this.last.copy(at); } else { s.c.copy(at); this.drawn = U.uTime.value; stale = false; }
    const st = 2 * s.half / s.n, far = s === this.far, c = new T.Vector3(Math.round(at.x / st / 8) * st * 8, far ? height(at.x, at.z) : at.y, Math.round(at.z / st / 8) * st * 8), hid = [];
    if (far) for (const o of scene.children) if (o.visible && o.userData.moves) { o.visible = false; hid.push(o); }      // things that drive about would leave their shadow behind
    s.cam.position.copy(c).addScaledVector(SUN, s.back); s.cam.lookAt(c); s.cam.updateMatrixWorld();
    M.value.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(s.cam.projectionMatrix).multiply(s.cam.matrixWorldInverse);
    scene.overrideMaterial = this.m; this.r.setRenderTarget(s.rt); this.r.clear(); this.r.render(scene, s.cam);
    scene.overrideMaterial = null; this.r.setRenderTarget(null); for (const o of hid) o.visible = true;
  }
  follow(scene, at) {                          // the slow layers trail along: at most one of them does work in a frame
    if (duneFollow(this.r, at)) return; const c = this.far.c, d = Math.hypot(at.x - c.x, at.z - c.z), wait = U.uTime.value - this.drawn;
    if (d > 110 || (stale && wait > 2.5)) this.draw(scene, this.far, at, U.uM1);
  }
}

// ---- full-screen passes ----
const tri = new T.BufferGeometry().setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
const cam0 = new T.Camera();
const passes = new Map();
export function pass(r, m, rt) { let s = passes.get(m); if (!s) { s = new T.Scene(); const q = new T.Mesh(tri, m); q.frustumCulled = false; s.add(q); s.matrixWorldAutoUpdate = false; passes.set(m, s); } r.setRenderTarget(rt); r.render(s, cam0); r.setRenderTarget(null); }
const FV = 'varying vec2 vU; void main(){ vU=position.xy*.5+.5; gl_Position=vec4(position.xy,0.,1.); }';

// Where one dune throws a shadow over the next. The picture covers 1600 m and wraps round like wallpaper, so shaders read it
// with p/1600+.5 anywhere in the world. It is cut in 16 x 16 tiles of 100 m, and tiles that fall behind you are redrawn ahead of you.
const tiles = new Int32Array(512).fill(1 << 20), todo = []; let bake = null, bx = 1e9, bz = 1e9;
export function bakeDuneShadow(r) {
  const rt = new T.WebGLRenderTarget(1024, 1024, { generateMipmaps: false, wrapS: T.RepeatWrapping, wrapT: T.RepeatWrapping }), uAt = { value: new T.Vector2() };
  bake = { rt, uAt, m: new T.ShaderMaterial({ glslVersion: T.GLSL3, depthTest: false, depthWrite: false, uniforms: { ...U, uAt }, vertexShader: FV, fragmentShader: COMMON + `uniform vec2 uAt; out vec4 o;
    void main(){ vec2 p=(gl_FragCoord.xy/1024.-.5)*1600.; p+=1600.*floor((uAt-p)/1600.+.5); float y=dune(p)+.25, m=1.; for(int i=1;i<34;i++){ float t=float(i*i)*.075+float(i)*1.1; vec3 q=vec3(p.x,y,p.y)+uSun*t; m=min(m,.5+(q.y-dune(q.xz))*.25); } o=vec4(clamp(m,0.,1.)); }` }) };
  const s = new T.Scene(), q = new T.Mesh(tri, bake.m); q.frustumCulled = false; s.add(q); bake.s = s; rt.scissorTest = true; U.uDune.value = rt.texture; bx = 1e9; duneFollow(r, { x: 0, z: 0 });
}
function duneFollow(r, at) {                   // returns true if it drew anything
  if (!bake) return false; const x = Math.round(at.x / 100), z = Math.round(at.z / 100);
  if (Math.abs(at.x / 100 - bx) > .75 || Math.abs(at.z / 100 - bz) > .75) { bx = x; bz = z; todo.length = 0;
    for (let k = 0; k < 256; k++) { const w = Math.floor((bx - (k & 15) + 15) / 16), h = Math.floor((bz - (k >> 4) + 15) / 16); if (tiles[k * 2] !== w || tiles[k * 2 + 1] !== h) todo.push(k); } }
  if (!todo.length) return false; const rt = bake.rt, u = bake.uAt.value.set(bx * 100, bz * 100), all = todo.length > 100;      // far jump: do the lot at once
  const one = (a, b, n) => { rt.viewport.set(0, 0, 1024, 1024); rt.scissor.set(a, b, n, n); r.setRenderTarget(rt); r.render(bake.s, cam0); };
  const n = all ? todo.length : Math.min(6, todo.length); for (let i = 0; i < n; i++) { const k = todo.pop(); tiles[k * 2] = Math.floor((bx - (k & 15) + 15) / 16); tiles[k * 2 + 1] = Math.floor((bz - (k >> 4) + 15) / 16); if (!all) one((k & 15) * 64, (k >> 4) * 64, 64); }
  if (all) one(0, 0, 1024); r.setRenderTarget(null); return true;
}
// The sand shader lives in world.js. This lays ground() over it, and far from the middle of the world measures the ripples from
// the camera instead of from the map, where the numbers have grown too big to be exact and the lines would turn to grain.
export function patchSand(group) { group.traverse(o => { const m = o.material; let f = m?.fragmentShader; if (!f?.includes('duneG(p') || f.includes('c=ground(')) return;
  f = f.replace(/float hz=1\.-exp/, 'c=ground(c,p,vZ,dark,n); float hz=1.-exp'); const end = 'gl_Position=projectionMatrix*v;';
  if (f.includes('float rip=pen(r,wd,17.)') && m.vertexShader.includes(end) && f.includes('in vec3 vW;')) { m.vertexShader = m.vertexShader.replace('out vec3 vW;', 'out vec3 vW, vRel;').replace(end, end + ' vRel=vW-cameraPosition;');
    f = f.replace('in vec3 vW;', 'in vec3 vW, vRel;').replace('float rip=pen(r,wd,17.)', 'vec2 gr=vec2(-.45,1.125)+du.yz*.9; float rf=mix(fwidth(r),abs(dot(dFdx(vRel.xz),gr))+abs(dot(dFdy(vRel.xz),gr)),smoothstep(500.,1000.,length(p))), rip=penF(r,wd,17.,rf)').replace('pen(r-.27,.07,19.)', 'penF(r-.27,.07,19.,rf)'); }
  m.fragmentShader = f; }); }

export class Ink {
  constructor(r) {
    this.r = r;
    this.rt = new T.WebGLRenderTarget(4, 4, { count: 2, samples: 4, type: T.HalfFloatType, minFilter: T.LinearFilter });
    this.rt.textures[0].type = T.UnsignedByteType; this.rt.textures[1].minFilter = this.rt.textures[1].magFilter = T.LinearFilter;
    this.m = new T.ShaderMaterial({ glslVersion: T.GLSL3, depthTest: false, vertexShader: FV,
      uniforms: { a: { value: this.rt.textures[0] }, g: { value: this.rt.textures[1] }, uPx: { value: 1 }, uNz: U.uNz, uAny: U.uAny, res: { value: new T.Vector2() }, uTime: U.uTime, uSun: U.uSun, uStorm: U.uStorm, uGrit: U.uGrit, uWall: U.uWall, uScan: U.uScan, uNight: U.uNight, uDusk: U.uDusk, uTorch: U.uTorch, uLamp: U.uLamp, uTan: { value: new T.Vector2() }, uRay: { value: new T.Matrix3() }, uEye: { value: new T.Vector3() } },
      fragmentShader: `precision highp float; in vec2 vU; out vec4 o; uniform sampler2D a,g,uNz; uniform vec2 res; uniform float uPx, uTime, uStorm, uGrit, uAny, uNight, uDusk; uniform vec4 uTorch, uLamp[6]; uniform vec2 uTan; uniform vec4 uWall, uScan; uniform vec3 uSun, uEye; uniform mat3 uRay;
      float h1(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
      float n2(vec2 p){ vec2 i=floor(p),f=p-i; f=f*f*(3.-2.*f); vec4 c=texelFetch(uNz,ivec2(i)&255,0); c.xy=mix(c.xz,c.yw,f.x); return mix(c.x,c.y,f.y); }
      float edge(vec2 u,vec2 d,vec4 c){ vec4 p=texture(g,u+d),q=texture(g,u-d); if(min(c.w,min(p.w,q.w))<-.2) return .10;   // loose sand gets no outline
        float z=abs(p.z+q.z-2.*c.z)/max(max(c.z,max(p.z,q.z)),1e-5);
        float n=length(p.xy-c.xy)+length(q.xy-c.xy);
        float i=step(.02,abs(p.w-c.w))+step(.02,abs(q.w-c.w));
        return max(smoothstep(.06,.16,z),max(smoothstep(.55,1.1,n)*.85,min(i,1.)*.9)*mix(.22,1.,smoothstep(.14,.55,c.z))); }
      float dot3(vec2 c){ vec3 a=fract(vec3(c.xyx)*.1031); a+=dot(a,a.yzx+33.33); return fract((a.x+a.y)*a.z); }
      float fb(vec2 p){ return n2(p)*.55+n2(p*2.1+7.)*.3+n2(p*4.3+3.)*.15; }
      // the scanner's ring running out over the sand, with a thin line left behind every 20 m
      vec3 scan(vec3 k,vec3 w,float z){ float d=length(w.xz-uScan.xy), R=uScan.z, f=fwidth(d)+.02, s=uScan.w; if(d>R+1.) return k; vec3 cy=vec3(.37,.95,.95);
        float ring=1.-smoothstep(.5,.5+f,abs(d-R)), tail=exp((d-R)*.12)*.45, q=abs(fract(d/20.+.5)-.5)*20., a=atan(w.x-uScan.x,w.z-uScan.y), t=(1.-smoothstep(.07,.07+f,q))*step(6.,d)*(1.-smoothstep(1.5,3.,f));
        t=max(t*.65,(1.-smoothstep(.7,.7+f,q))*step(6.,d)*(1.-smoothstep(.05,.05+f,abs(fract(a*5.7296+.5)-.5)*d*.1745))); k=mix(k,cy,tail*s*.8); k=mix(k,cy,t*s*.75); return mix(k,vec3(.86,1.,.97),ring*min(1.,s*1.5)); }
      // a wall of dust coming over the desert: billows in three flat tones with an inked rim
      vec3 wall(vec3 k,vec3 r,float z){ float c=dot(r.xz,uWall.xy); if(c<.02) return k; float t=uWall.z/c; if(t<0.||t>z) return k; vec3 h=uEye+r*t; float s=dot(h.xz,vec2(-uWall.y,uWall.x)), T=uTime;
        float H=uEye.y+230.*(.60+.45*n2(vec2(s*.0027,T*.03)))+80.*(fb(vec2(s*.011+T*.04,h.y*.008-T*.08))-.5), d=H-h.y, f=fwidth(h.y)*1.6+.01; if(d<0.) return k;
        float b=fb(vec2(s*.0085+T*.05,h.y*.013-T*.13)), b2=fb(vec2(s*.032-T*.04,h.y*.045-T*.20)), m=b*.78+b2*.24+(h.y-uEye.y)*.0011-.04; vec3 o=mix(vec3(.50,.25,.43),vec3(.76,.40,.45),smoothstep(.46,.47,m)); o=mix(o,vec3(.93,.58,.45),smoothstep(.58,.59,m)); o=mix(o,vec3(1.,.78,.50),smoothstep(.69,.70,m));
        o=mix(o,vec3(.30,.14,.32),(1.-smoothstep(.004,.012,abs(m-.52)))*.55); o=mix(o,vec3(.22,.11,.28),1.-smoothstep(f,f*1.8,d)); o=mix(o,vec3(.86,.60,.78),(1.-exp(-t/1500.))*.75); return mix(k,o,uWall.w); }
      // inside the storm
      vec3 storm(vec3 k,vec3 r,float z,vec2 q){ float s=uStorm, T=uTime, f=1.-exp(-z*s*.055), sd=sign(uWall.x*uRay[0].x+uWall.y*uRay[0].z+.001); vec2 e=normalize(r.xz+1e-4); vec3 v=normalize(r);
        float b=fb(vec2(dot(e,vec2(uWall.y,-uWall.x))*1.6+T*.5*sd,v.y*11.-T*.10)); vec3 o=mix(vec3(.66,.36,.38),vec3(.84,.50,.40),smoothstep(.34,.46,b)); o=mix(o,vec3(.95,.66,.42),smoothstep(.50,.62,b+.22*max(dot(v,uSun),0.))*.8); o=mix(o,vec3(1.,.80,.50),pow(max(dot(v,uSun),0.),6.)*.55);
        if(z<90.){ vec3 w=uEye+r*z; float al=dot(w.xz,uWall.xy), ac=dot(w.xz,vec2(-uWall.y,uWall.x)); k=mix(k,vec3(1.,.72,.50),smoothstep(.60,.68,n2(vec2(al*.16+T*3.6,ac*1.5+n2(vec2(al*.1,ac*.3))*2.)))*min(1.,s*2.)*.45*smoothstep(1.,4.,z)); }      // sand running along the ground
        k=mix(k,k*vec3(.90,.76,.70),s*.8); k=mix(k,o,f*.95); float g=uGrit;
        if(g>0.){ float a=q.y+q.x*.10*sd+9.*sin(q.x*.006+T*2.), l=n2(vec2(q.x*.010*sd+T*13.,a*.22)), l2=n2(vec2(q.x*.022*sd+T*21.,a*.5+90.)); k=mix(k,vec3(1.,.80,.54),smoothstep(.70,.80,l)*g*.40); k=mix(k,vec3(.48,.24,.36),smoothstep(.76,.84,l2)*g*.42);
          vec2 c=floor(q/2.6)+vec2(mod(floor(T*15.),53.)*7.,mod(floor(T*15.),31.)*11.); k=mix(k,vec3(.30,.14,.26),step(.9978,dot3(c))*g*.8); }
        return k; }
      // night: everything sinks into blue, except things that shine, whatever the torch and the lamps reach, and the sand itself
      vec3 night(vec3 k,vec4 c,vec3 ray,float z){ vec3 d=k*vec3(.27,.27,.50)+vec3(.012,.008,.045); float shine=c.x==0.&&c.y==0.?1.:smoothstep(.05,.22,min(k.g,k.b)-k.r);
        if(c.z<=0.) return mix(k,k*mix(vec3(.27,.27,.50),vec3(.62,.60,.80),smoothstep(.72,.90,k.g))+vec3(.012,.008,.045),uNight);        // the sky has painted its own stars
        vec2 q=(vU*2.-1.)*uTan; q.y+=.03; float a=length(q), t=(1.-smoothstep(uTorch.z*.86,uTorch.z,a))*.62+(1.-smoothstep(uTorch.z*.50,uTorch.z*.56,a))*.38; t*=uTorch.x/(1.+pow(z/uTorch.y,2.)*1.6);
        vec3 w=uEye+ray*z; float l=0.; for(int i=0;i<6;i++){ if(uLamp[i].w<=0.) continue; float e=length((w-uLamp[i].xyz)*vec3(1.,.7,1.))/uLamp[i].w; l=max(l,(1.-smoothstep(.45,.52,e))*.45+(1.-smoothstep(.9,1.,e))*.45); }
        vec3 o=mix(d,k*mix(vec3(1.),vec3(1.12,1.04,.90),t),clamp(max(t*1.15,shine),0.,1.)); o=mix(o,k*vec3(1.05,.92,.74),l*(1.-shine));
        if(abs(c.w)<.004){ float f=exp(-z/150.), v=n2(w.xz*.055)*.62+n2(w.xz*.17+9.)*.38, r=1.-smoothstep(0.,.022+z*.0004,abs(v-.5)), sp=step(.955,h1(floor(w.xz*4.)))*(1.-smoothstep(.10,.16+z*.01,length(fract(w.xz*4.)-.5)))*(1.-smoothstep(12.,45.,z)), m=.55+.45*sin(uTime*.6+v*30.), feet=exp(-length(w.xz-uEye.xz)*.42)*(.5+.5*n2(w.xz*3.+uTime*.4));
          o+=vec3(.08,.62,.66)*(r*(.30+.5*m)+sp*m*.8+feet*.75)*f*(1.-.75*t); }      // light stored in the sand, running in veins, brighter round your feet
        return mix(k,o,uNight); }
      void main(){
        vec2 px=1./res; vec2 wob=(vec2(n2(vU*res/uPx*.09),n2(vU*res/uPx*.09+40.))-.5)*1.6*uPx*px;   // hand-drawn wobble
        vec2 u=vU+wob*.6; vec4 c=texture(g,u); vec4 col=texture(a,vU);
        float w=mix(.55,1.25,smoothstep(.12,1.1,c.z))*uPx;
        w=max(w*(.75+.5*n2(vU*res/uPx*.03)),1.);
        float e=max(max(edge(u,vec2(w,0.)*px,c),edge(u,vec2(0.,w)*px,c)),max(edge(u,vec2(w,w)*.7*px,c),edge(u,vec2(w,-w)*.7*px,c)));
        float keep=max(col.a,max(texture(a,u+vec2(w,0)*px).a,texture(a,u-vec2(w,0)*px).a));
        vec3 ink=vec3(.10,.055,.15);
        vec3 k=mix(col.rgb,mix(col.rgb*vec3(.72,.66,.86),ink,keep),e*(.25+.75*keep));
        if(uAny>.5){ float hi=0.; for(int i=0;i<8;i++){ float a=float(i)*.7854; hi=max(hi,texture(g,vU+vec2(cos(a),sin(a))*px*2.6*uPx).w); } if(hi>300.&&texture(g,vU).w<300.) k=mix(k,vec3(1.),.96); }      // a white line round anything you can pick up or use
        vec3 ray=uRay*vec3(vU*2.-1.,1.); float vz=c.z<=0.?1e5:8./c.z;
        if(uDusk>0.) k=mix(k,k*vec3(1.06,.84,.80)+vec3(.03,.0,.01),uDusk*.8); if(uNight>0.) k=night(k,c,ray,vz);
        if(uScan.w>0.&&c.z>0.) k=scan(k,uEye+ray*vz,vz); if(uWall.w>0.) k=wall(k,ray,vz); if(uStorm>0.) k=storm(k,ray,vz,vU*res/uPx);
        vec2 s=vU*res/uPx; float gr=h1(floor(s))*.6+n2(s*.45)*.4-.5;         // paper grain
        k+=gr*.05; k=mix(k,k*k*(3.-2.*k),.10);
        vec2 v=vU-.5; k*=1.-dot(v,v)*.22;
        o=vec4(k,1.); }` });
  }
  // w x h is the picture you see, where the ink is drawn; k says how much smaller the painted scene under it may be
  size(w, h, k = 1) { const a = Math.max(2, Math.round(w * k)), b = Math.max(2, Math.round(h * k)); this.rt.setSize(a, b); this.m.uniforms.res.value.set(w, h); this.m.uniforms.uPx.value = Math.max(.6, h / 860); U.uPx.value = Math.max(.6, b / 860); }
  smooth(n) { if (this.rt.samples !== n) { this.rt.dispose(); this.rt.samples = n; } }
  render(scene, cam) { const u = this.m.uniforms, e = cam.matrixWorld.elements, t = Math.tan(cam.fov * Math.PI / 360) / cam.zoom, a = t * cam.aspect; u.uTan.value.set(a, t); u.uEye.value.set(e[12], e[13], e[14]); u.uRay.value.set(e[0] * a, e[4] * t, -e[8], e[1] * a, e[5] * t, -e[9], e[2] * a, e[6] * t, -e[10]);
    U.uAny.value = 0; this.r.setRenderTarget(this.rt); this.r.clear(); this.r.render(scene, cam); pass(this.r, this.m, null); }
}
