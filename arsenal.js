// Every gun you can make or find, what it costs, and the extra gear from the alien bench.
// kd = how it shoots: 0 single bolts, 2 a spread of pellets, 3 one heavy shot straight through everything in line.
export const FAM = { hand: 'Handgun', shot: 'Shotgun', snipe: 'Sniper', alien: 'Alien' };
const G = (id, fam, kd, name, info, needs, o) => ({ id, fam, kd, name, info, needs, rate: .3, dmg: 20, heat: .1, range: 160, spread: [.012, .002], bloom: .004, kick: .4, back: 1, tint: [.35, .95, .98], look: {}, ...o });
export const ARMS = [
  G('pocket',  'hand', 0, 'Pocket pistol',  'Light and quick. Barely gets warm.',            { plate: 3, cable: 1 },              { rate: .20, dmg: 22, heat: .055, kick: .30, back: .9, look: { L: .23 } }),
  G('twin',    'hand', 2, 'Twin pistol',    'Two barrels, two bolts every time.',            { plate: 4, cable: 2, circuit: 1 },  { rate: .24, dmg: 19, heat: .085, pellets: 2, full: 60, range: 130, spread: [.010, .003], kick: .38, back: 1.1, tint: [.55, .85, 1], look: { L: .25, barrels: 2 } }),
  G('stutter', 'hand', 0, 'Stutter pistol', 'Three quick shots with one pull.',              { plate: 4, circuit: 2 },            { rate: .065, burst: 3, pause: .30, dmg: 17, heat: .035, kick: .20, back: .7, tint: [.65, 1, .55], look: { L: .24, mag: 1 } }),
  G('cannon',  'hand', 0, 'Hand cannon',    'Slow, loud, and knocks things over.',           { plate: 6, circuit: 2, coolant: 1 }, { rate: .52, dmg: 74, heat: .20, knock: 5, thick: .030, kick: 1.1, back: 2.4, tint: [1, .72, .28], look: { L: .33, fat: 1.45 } }),
  G('pump',    'shot', 2, 'Pump shotgun',   'Ten pellets. Good all round.',                  { plate: 6, cable: 2 },              { rate: .72, dmg: 12, heat: .17, pellets: 10, full: 13, range: 34, spread: [.058, .040], kick: .90, back: 2.1, tint: [1, .60, .26], look: { L: .60 } }),
  G('double',  'shot', 2, 'Double barrel',  'Both barrels at once. Get very close.',         { plate: 8, circuit: 1 },            { rate: 1.15, dmg: 12, heat: .34, pellets: 20, full: 10, range: 26, spread: [.085, .062], kick: 1.35, back: 2.8, tint: [1, .46, .22], look: { L: .50, barrels: 2 } }),
  G('sweeper', 'shot', 2, 'Sweeper',        'Keeps firing for as long as you hold it.',      { plate: 8, circuit: 3, coolant: 1 }, { rate: .25, dmg: 9, heat: .095, pellets: 8, full: 11, range: 28, spread: [.070, .052], kick: .55, back: 1.4, tint: [1, .84, .34], look: { L: .52, drum: 1 } }),
  G('slug',    'shot', 3, 'Slug gun',       'One huge slug that goes through a Ram.',        { plate: 8, cable: 2, coolant: 2 },  { rate: .85, dmg: 165, heat: .26, range: 95, spread: [.012, .002], kick: 1.25, back: 2.6, tint: [1, .52, .30], look: { L: .62, fat: 1.35 } }),
  G('scout',   'snipe', 3, 'Scout rifle',   'A light sniper you can fire quickly.',          { plate: 6, circuit: 2 },   { rate: .55, dmg: 105, heat: .15, range: 420, spread: [.020, 0], zoom: 3, kick: .85, back: 1.9, tint: [.60, .95, 1], look: { L: .82 } }),
  G('long',    'snipe', 3, 'Longshot',      'Hits as hard as a falling rock, very far away.', { plate: 8, circuit: 3, lens: 1 },   { rate: 1.45, dmg: 260, heat: .30, range: 700, spread: [.030, 0], zoom: 6, kick: 1.5, back: 3, tint: [1, .92, .56], look: { L: 1.02, brake: 1 } }),
  G('rail',    'snipe', 3, 'Rail sniper',   'Twin rails. The shot leaves a burning line.',   { plate: 6, coolant: 3, lens: 1, alloy: 2 }, { rate: 1.0, dmg: 190, heat: .24, range: 600, spread: [.022, 0], zoom: 4.5, blast: 3, kick: 1.2, back: 2.4, tint: [.78, .62, 1], look: { L: .92, rails: 1 } }),
  G('storm',   'snipe', 3, 'Storm sniper',  'Fires as fast as you can pull, and jumps to a second animal.', { plate: 6, circuit: 4, lens: 2 }, { rate: .32, dmg: 88, heat: .13, range: 420, spread: [.024, 0], zoom: 3.5, chain: 1, kick: .7, back: 1.6, tint: [.45, 1, .85], look: { L: .80, mag: 1 } }),
  // the alien bench
  G('arc',     'alien', 0, 'Arc thrower',  'Lightning that jumps between four animals.',    { alloy: 6, circuit: 2, coolant: 2 }, { rate: .13, dmg: 24, heat: .040, range: 60, chain: 4, spread: [.016, .006], kick: .18, back: .5, tint: [.50, 1, .95], look: { L: .50, form: 0 } }),
  G('nova',    'alien', 2, 'Nova caster',  'A wall of burning light.',                      { alloy: 8, lens: 2, coolant: 2 },   { rate: .62, dmg: 22, heat: .15, pellets: 14, full: 16, range: 44, spread: [.080, .055], kick: 1.0, back: 2.2, tint: [1, .50, .85], look: { L: .46, form: 1 } }),
  G('void',    'alien', 3, 'Void lance',   'Bends the air. Whatever it hits, bursts.',      { alloy: 10, lens: 3, circuit: 3 },  { rate: .90, dmg: 280, heat: .22, range: 500, zoom: 3, blast: 7, spread: [.014, 0], kick: 1.3, back: 2.6, tint: [.70, .50, 1], look: { L: .74, form: 2 } }),
  G('star',    'alien', 3, 'Star Caller',  'Nobody alive knows how it works. Point it away from yourself.', null,   { rate: .22, dmg: 420, heat: .030, range: 700, zoom: 2.5, blast: 11, chain: 3, spread: [.006, 0], kick: .9, back: 1.8, tint: [1, .95, .62], look: { L: .66, form: 3 } }),
];
// gear and ship parts made on the alien bench. up = a level you keep, give = something for your bag or a big part that lands beside you
export const GEAR = [
  { id: 'ward',   name: 'Energy shield',  max: 3, needs: { alloy: 4, lens: 1 },            info: n => `Soaks up ${40 * n} damage, and comes back by itself` },
  { id: 'armour', name: 'Alien armour',   max: 4, needs: { alloy: 5, plate: 4 },           info: n => `${Math.round((1 - .85 ** n) * 100)}% less damage from everything` },
  { id: 'spring', name: 'Leap boots',     max: 2, needs: { alloy: 3, coolant: 2 },         info: n => `Jump ${n === 1 ? 'half again as' : 'twice as'} high` },
];
export const SHIPGEAR = [
  { id: 'core',  name: 'Power core',      give: { core: 1 },    needs: { alloy: 6, lens: 1, coolant: 2 }, info: 'For the main engine. A big part: have the buggy ready.' },
  { id: 'coil',  name: 'Drive coil',      give: { coil: 1 },    needs: { alloy: 5, cable: 3 },            info: 'For the main engine. A big part too.' },
  { id: 'glass', name: 'Cockpit glass',   give: { lens: 2 },    needs: { alloy: 5, coolant: 1 },          info: 'Two light lenses, enough for the visor.' },
  { id: 'brain', name: 'Navigation cells', give: { circuit: 4 }, needs: { alloy: 3, cable: 2 },            info: 'Four circuits towards the navigation core.' },
];
