// All the numbers that balance the game live here.
export const RES = {                          // what you can carry. from = where to look, shown when you are short of it
  plate:   { name: 'Hull plate',   from: 'scraps round the wreck, broken machines', ring: 'wreck' },
  cable:   { name: 'Cable',        from: 'scraps round the wreck, old wires in the sand', ring: 'signs' },
  circuit: { name: 'Circuit',      from: 'broken machines in the old towns', ring: 'town' },
  coolant: { name: 'Coolant',      from: 'condensers and tanks in the old towns', ring: 'town' },
  seed:    { name: 'Seed pod',     from: 'dried planters in the old towns', ring: 'town' },
  core:    { name: 'Power core',   from: 'the great city', ring: 'city' },
  alloy:   { name: 'City alloy',   from: 'the great city', ring: 'city' },
  lens:    { name: 'Light lens',   from: 'the great city', ring: 'city' },
  fruit:   { name: 'Ember fruit',  from: 'your grow bed', ring: 'base' },
};
export const SHIP = [                         // what is broken on the great ship, in a sensible order to fix it
  { id: 'hull',    name: 'Hull breach',      needs: { plate: 14, cable: 4 },            why: 'The side is torn open. It will not hold air until it is patched.' },
  { id: 'comms',   name: 'Signal mast',      needs: { cable: 8, circuit: 4 },           why: 'Snapped at the base. Fix it and it can listen for signals from far away.' },
  { id: 'life',    name: 'Life support',     needs: { coolant: 6, fruit: 3 },           why: 'The air scrubbers are dry. They need coolant and something living.' },
  { id: 'nav',     name: 'Navigation core',  needs: { circuit: 10, cable: 6 },           why: 'Burnt out. Without it the ship cannot find the way home.' },
  { id: 'reactor', name: 'Reactor',          needs: { core: 5, coolant: 6 },            why: 'Cold and empty. It needs new power cores.' },
  { id: 'engine',  name: 'Main engine',      needs: { alloy: 14, core: 3, lens: 2 },    why: 'The great drive ring cracked when we hit the ground.' },
];
export const HUB = [                          // your camp hub. Place it anywhere, then upgrade it. r = how far from it you may build
  { name: 'Shelter tent',  needs: { plate: 2, cable: 1 },                       r: 20, info: 'A place to sleep. You wake here if you die.' },
  { name: 'Field camp',    needs: { plate: 8, cable: 6 },                       r: 28, info: 'Adds a water condenser. Unlocks walls, doors, roofs and grow beds.' },
  { name: 'Outpost',       needs: { plate: 14, circuit: 6, coolant: 3 },        r: 38, info: 'Adds power and lights. Unlocks the workbench and garage.' },
  { name: 'Station',       needs: { plate: 20, circuit: 10, core: 2 },          r: 50, info: 'A tall habitat with a radar that shows nearby finds.' },
  { name: 'Colony',        needs: { alloy: 16, core: 4, lens: 3 },              r: 66, info: 'A glowing tower you can see from anywhere.' },
];
export const BUILD = [                        // base pieces, in menu order. lv = hub level needed
  { id: 'floor',  name: 'Floor',      lv: 1, needs: { plate: 1 },                        info: 'Everything else sits on floors.' },
  { id: 'lamp',   name: 'Lamp',       lv: 1, needs: { cable: 1 },                        info: 'Light you can see from far away.' },
  { id: 'crate',  name: 'Crates',     lv: 1, needs: { plate: 1, cable: 1 },              info: 'Makes the place feel lived in.' },
  { id: 'wall',   name: 'Wall',       lv: 2, needs: { plate: 1 },                        info: 'Keeps the storms out.' },
  { id: 'door',   name: 'Doorway',    lv: 2, needs: { plate: 1, cable: 1 },              info: 'Slides open when you walk up.' },
  { id: 'roof',   name: 'Roof',       lv: 2, needs: { plate: 1 },                        info: 'Snaps on top of walls.' },
  { id: 'garden', name: 'Grow bed',   lv: 2, needs: { plate: 2, seed: 1 },               info: 'Grows ember fruit to eat.' },
  { id: 'solar',  name: 'Sun panel',  lv: 3, needs: { plate: 2, circuit: 1 },            info: 'Each one makes grow beds grow faster.' },
  { id: 'bench',  name: 'Workbench',  lv: 3, needs: { plate: 3, circuit: 2 },            info: 'Upgrade your suit and tools.' },
  { id: 'garage', name: 'Garage',     lv: 3, needs: { plate: 6, cable: 4, circuit: 2 },  info: 'Repair and upgrade the buggy.' },
];
export const UPGRADES = [                     // at: bench or garage
  { id: 'suit',   at: 'bench',  name: 'Suit seals',     max: 3, needs: { plate: 3, cable: 3 },     info: '+25 health' },
  { id: 'tank',   at: 'bench',  name: 'Water tank',     max: 3, needs: { coolant: 2, plate: 2 },   info: 'Water lasts longer' },
  { id: 'scan',   at: 'bench',  name: 'Long scanner',   max: 3, needs: { circuit: 4, cable: 2 },   info: 'Your scan reaches further' },
  { id: 'motor',  at: 'garage', name: 'Bigger motors',  max: 3, needs: { circuit: 3, cable: 4 },   info: 'The buggy goes faster' },
  { id: 'tyres',  at: 'garage', name: 'Dune tyres',     max: 2, needs: { plate: 4, coolant: 1 },   info: 'More grip, better climbing' },
  { id: 'boost',  at: 'garage', name: 'Booster',        max: 1, needs: { core: 1, coolant: 2 },    info: 'Hold Shift for a burst of speed' },
];
export const PLAYER = { hp: 100, regenDelay: 5, regen: 5, foodSecs: 1500, waterSecs: 1000, fruitHeal: 40, fruitFood: .5, fruitWater: .15 };
