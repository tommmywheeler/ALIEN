// Where everything is, in metres. Bare desert round the crash, then small signs, then towns, then one huge city.
export const CRASH = { x: 3, z: 8 }, WORLD_R = 3800;
export const QUIET = 420;       // nothing at all from the old people closer than this
export const SIGNS = 1300;      // out to here only small signs: wires, machine parts, a lone post
// what you discover, as shown on the compass and in the menu. r = how close counts as finding it. see = distance its outline starts to show
export const PLACES = [
  { id: 'row',   name: 'Lantern Row',  kind: 'town', x: -650,  z: -1130, r: 95,  see: 520 },
  { id: 'dunes', name: 'Dry Harbour',  kind: 'town', x: 1290,  z: -560,  r: 95,  see: 520 },
  { id: 'mast',  name: 'Low Mast',     kind: 'town', x: -1010, z: 900,   r: 95,  see: 520 },
  { id: 'maw',   name: 'The Dig',      kind: 'ruin', x: 1150,  z: 1450,  r: 110, see: 600 },
  { id: 'city',  name: 'Meridian',     kind: 'city', x: 520,   z: -2750, r: 430, see: 1500 },
];
export const SITES = [          // built districts. a = the way it faces. The first three stand inside the city
  { id: 'hall',   name: 'Machine Hall',  x: 400,  z: -2560, a: .24,    r: 62 },
  { id: 'street', name: 'Broken Street', x: 700,  z: -2720, a: -1.126, r: 70 },
  { id: 'yard',   name: 'Relay Yard',    x: 400,  z: -2930, a: 2.356,  r: 66 },
  { id: 'row',    name: 'Lantern Row',   x: -650, z: -1130, a: .8,     r: 85 },
  { id: 'dunes',  name: 'Dry Harbour',   x: 1290, z: -560,  a: 3.9,    r: 85 },
  { id: 'mast',   name: 'Low Mast',      x: -1010, z: 900,  a: 3.5,    r: 85 },
  { id: 'maw',    name: 'The Dig',       x: 1150, z: 1450,  a: 3.0,    r: 80 },
  { id: 'city',   name: 'Meridian',      x: 520,  z: -2750, a: 0,      r: 430 },     // last, so its districts are matched first
];
export const placeAt = (x, z) => PLACES.find(s => Math.hypot(s.x - x, s.z - z) < s.r);
export const siteAt = (x, z) => SITES.find(s => Math.hypot(s.x - x, s.z - z) < s.r + 15);
export const fromCrash = (x, z) => Math.hypot(x - CRASH.x, z - CRASH.z);
// the open pit at The Dig: a road winds down three turns to the bottom. One formula for drawing it and for walking in it
export const PIT = { x: 1150, z: 1450, R: 42, floor: 9, turns: 3, drop: 9.5, a: 3.0 };
export function pitDepth(x, z) {              // metres below the natural ground, or null outside the pit
  const dx = x - PIT.x, dz = z - PIT.z, r = Math.hypot(dx, dz); if (r > PIT.R) return null;
  let a = (Math.atan2(dx, dz) - PIT.a) / 6.28318; a -= Math.floor(a); const u = Math.min(PIT.turns, (PIT.R - r) / (PIT.R - PIT.floor) * PIT.turns), t = u - a, n = Math.floor(t), k = Math.max(0, (t - n - .7) / .3), at = m => Math.min(PIT.turns, Math.max(0, m + a)) * PIT.drop;
  return at(n) + (at(n + 1) - at(n)) * k;
}
// the great landmarks (lands.js). r = how much ground they cover
export const LANDS = [
  { id: 'gate',    name: 'The Old Gate',      x: -36,   z: -407,  r: 45 },
  { id: 'ribs',    name: 'The Long Sleeper',  x: -659,  z: -190,  r: 52 },
  { id: 'stair',   name: 'Giant\'s Stairs',   x: 592,   z: -218,  r: 64 },
  { id: 'split',   name: 'Whistling Gap',     x: 600,   z: 731,   r: 74 },
  { id: 'needles', name: 'The Aunts',         x: -1156, z: 89,    r: 45 },
  { id: 'table',   name: 'Table Rock',        x: 1,     z: -1484, r: 80 },
  { id: 'crater',  name: 'Fallen Star',       x: 1737,  z: 248,   r: 122 },
  { id: 'sleeper', name: 'The Dreamer',       x: -636,  z: 1753,  r: 46 },
];
// the mountain region (mountains.js)
export const RANGE = { name: 'The White Teeth', x: 200, z: 1720, r: 700 };
