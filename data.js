// All the numbers that balance the game live here.
export const RES = {                          // what you can carry. from = where to look, shown when you are short of it. big = too large for the bag: you carry one at a time
  plate:   { name: 'Scrap metal',  from: 'wreckage from the great ship, broken machines', ring: 'wreck' },
  cable:   { name: 'Cable',        from: 'scraps round the wreck, old wires in the sand', ring: 'signs' },
  circuit: { name: 'Circuit',      from: 'broken machines in the old towns', ring: 'town' },
  coolant: { name: 'Coolant',      from: 'condensers and tanks in the old towns', ring: 'town' },
  seed:    { name: 'Seed pod',     from: 'dried planters in the old towns', ring: 'town' },
  alloy:   { name: 'City alloy',   from: 'the great city', ring: 'city' },
  lens:    { name: 'Light lens',   from: 'the great city', ring: 'city' },
  fruit:   { name: 'Ember fruit',  from: 'your grow bed', ring: 'base' },
  panel:   { name: 'Hull panel',   from: 'the sand round the great wreck', ring: 'wreck', big: 1 },
  girder:  { name: 'Steel girder', from: 'the sand round the great wreck', ring: 'wreck', big: 1 },
  coil:    { name: 'Drive coil',   from: 'coil pylons and engines in the old places', ring: 'town', big: 1 },
  turret:  { name: 'Heavy gun',    from: 'near the crash', ring: 'wreck', big: 1 },
  core:    { name: 'Power core',   from: 'big dead machines in the towns and the city', ring: 'town', big: 1 },
};
export const CARRY = { reach: 26, trunk: 8, pace: .62 };        // how near a big part must be to count as "here", how many fit in the buggy, how fast you walk with one
export const SHIP = [                         // what is broken on your shuttle, in a sensible order to fix it
  { id: 'hull',   name: 'Hull plating',     needs: { plate: 8, panel: 1 },             why: 'Torn open along the side. She will not hold air until it is patched.' },
  { id: 'wing',   name: 'Left wing',        needs: { panel: 2, girder: 1, cable: 3 },  why: 'Ripped off in the crash. The great ship has plenty of steel to build a new one.' },
  { id: 'life',   name: 'Life support',     needs: { coolant: 3, fruit: 2 },           why: 'The air scrubber is dry. It needs coolant and something living.' },
  { id: 'nav',    name: 'Navigation core',  needs: { circuit: 6, cable: 3 },           why: 'Burnt out. Without it she cannot find the way home.' },
  { id: 'visor',  name: 'Cockpit visor',    needs: { lens: 2, plate: 4 },              why: 'Cracked right through. Only glass as good as the old city made will hold.' },
  { id: 'engine', name: 'Main engine',      needs: { core: 1, coil: 1, coolant: 2 },   why: 'Torn off and lying in the sand. She needs a new drive.' },
];
export const HUB = [                          // your camp hub. Place it anywhere, then upgrade it. r = how far from it you may build
  { name: 'Shelter tent',  needs: { plate: 2 },                                 r: 22, info: 'A place to sleep. You wake here if you die. Build walls, roofs and grow beds round it.' },
  { name: 'Field camp',    needs: { plate: 8, cable: 3 },                       r: 30, info: 'Adds a water condenser. Unlocks the workbench.' },
  { name: 'Outpost',       needs: { plate: 12, girder: 1, circuit: 3 },         r: 40, info: 'Adds power and lights. Unlocks sun panels and the garage.' },
  { name: 'Station',       needs: { plate: 18, panel: 2, circuit: 5 },          r: 52, info: 'A tall habitat with a radar that shows nearby finds.' },
  { name: 'Colony',        needs: { alloy: 8, panel: 2, core: 1, lens: 2 },     r: 68, info: 'A glowing tower you can see from anywhere.' },
];
export const BUILD = [                        // base pieces, in menu order. lv = hub level needed
  { id: 'floor',  name: 'Floor',      lv: 1, needs: { plate: 1 },              info: 'Everything else sits on floors.' },
  { id: 'wall',   name: 'Wall',       lv: 1, needs: { plate: 1 },              info: 'Keeps the storms out.' },
  { id: 'door',   name: 'Doorway',    lv: 1, needs: { plate: 1 },              info: 'Slides open when you walk up.' },
  { id: 'roof',   name: 'Roof',       lv: 1, needs: { plate: 1 },              info: 'Snaps on top of walls.' },
  { id: 'garden', name: 'Grow bed',   lv: 1, needs: { plate: 2 },              info: 'Plant a seed pod in it to grow ember fruit.' },
  { id: 'lamp',   name: 'Lamp',       lv: 1, needs: { plate: 1 },              info: 'Light you can see from far away.' },
  { id: 'crate',  name: 'Crates',     lv: 1, needs: { plate: 1 },              info: 'Makes the place feel lived in.' },
  { id: 'bench',  name: 'Workbench',  lv: 2, needs: { plate: 3, cable: 1 },    info: 'Upgrade your suit and tools.' },
  { id: 'solar',  name: 'Sun panel',  lv: 3, needs: { plate: 1, circuit: 1 },  info: 'Each one makes grow beds grow faster.' },
  { id: 'garage', name: 'Garage',     lv: 3, needs: { plate: 5, circuit: 1 },  info: 'Upgrade the buggy.' },
];
export const UPGRADES = [                     // at: bench or garage
  { id: 'suit',   at: 'bench',  name: 'Suit seals',     max: 3, needs: { plate: 3, cable: 1 },     info: '+25 health' },
  { id: 'tank',   at: 'bench',  name: 'Water tank',     max: 3, needs: { coolant: 1, plate: 2 },   info: 'Water lasts longer' },
  { id: 'scan',   at: 'bench',  name: 'Long scanner',   max: 3, needs: { circuit: 2, cable: 1 },   info: 'Your scan reaches further' },
  { id: 'damage', at: 'bench',  name: 'Hotter gun',     max: 3, needs: { circuit: 2, coolant: 1 }, info: '+30% damage' },
  { id: 'cool',   at: 'bench',  name: 'Gun cooling',    max: 2, needs: { coolant: 2, cable: 1 },   info: 'The gun heats up more slowly' },
  { id: 'motor',  at: 'garage', name: 'Bigger motors',  max: 3, needs: { circuit: 2, cable: 2 },   info: 'The buggy goes faster' },
  { id: 'tyres',  at: 'garage', name: 'Dune tyres',     max: 2, needs: { plate: 4, coolant: 1 },   info: 'More grip, better climbing' },
  { id: 'boost',  at: 'garage', name: 'Booster',        max: 1, needs: { coil: 1, coolant: 1 },    info: 'Hold Shift for a burst of speed' },
];
export const PLAYER = { hp: 100, regenDelay: 5, regen: 5, foodSecs: 1500, waterSecs: 1000, fruitHeal: 40, fruitFood: .5, fruitWater: .15 };
