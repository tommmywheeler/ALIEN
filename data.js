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
  meat:    { name: 'Meat',         from: 'animals out in the open, and your own pen', ring: 'wild' },
  snack:   { name: 'Snack',        from: 'your snack trolley, or a workbench', ring: 'base' },
  treat:   { name: 'Pet treat',    from: 'your snack trolley, or a workbench', ring: 'base' },
  crystal: { name: 'Mountain crystal', from: 'the tall blue crystals in the White Teeth', ring: 'wild' },
  cell:    { name: 'Life cell',    from: 'glowing jars in the lab in the sky', ring: 'city' },
  reviver: { name: 'Revive gun',   from: 'your workbench, once you have the blueprint', ring: 'base' },
  spark:   { name: 'Star heart',   from: 'the Maker, in the lab in the sky', ring: 'city' },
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
  { id: 'engine', name: 'Main engine',      needs: { core: 1, coil: 1, coolant: 2, spark: 1 }, why: 'Torn off and lying in the sand. She needs a new drive, and a star heart to light it. Only the Maker has one, in the lab in the sky.' },
];
export const BUILD = [                        // everything you can build, in menu order. Floors go on the sand anywhere, the rest goes on or round them
  { id: 'floor',  name: 'Floor',      needs: { plate: 1 },             info: 'Start here. Put it on open sand, anywhere you like.' },
  { id: 'wall',   name: 'Wall',       needs: { plate: 1 },             info: 'Goes on the edge of a floor.' },
  { id: 'door',   name: 'Doorway',    needs: { plate: 1 },             info: 'Slides open when you walk up.' },
  { id: 'roof',   name: 'Roof',       needs: { plate: 1 },             info: 'Rests on walls. Keeps storms out.' },
  { id: 'bed',    name: 'Bed',        needs: { plate: 3 },             info: 'Sleep to heal. You wake up here if you die.' },
  { id: 'garden', name: 'Grow bed',   needs: { plate: 2 },             info: 'Plant a seed pod in it to grow ember fruit.' },
  { id: 'water',  name: 'Water tap',  needs: { plate: 3 },             info: 'Clean water, straight out of the air.' },
  { id: 'table',  name: 'Table',      needs: { plate: 2 },             info: 'Somewhere to sit down.' },
  { id: 'bench',  name: 'Workbench',  needs: { plate: 4 },             info: 'Make vehicles and tools, and a better suit.' },
  { id: 'lamp',   name: 'Lamp',       needs: { plate: 1 },             info: 'Light you can see from far away.' },
  { id: 'crate',  name: 'Crates',     needs: { plate: 1 },             info: 'Makes the place feel lived in.' },
  { id: 'solar',  name: 'Sun panel',  needs: { plate: 2 },             info: 'Each one makes grow beds grow faster.' },
  { id: 'gunbench', name: 'Gun bench', needs: { plate: 6 },            info: 'Make handguns, shotguns and snipers.' },
  { id: 'pen',    name: 'Animal pen', needs: { plate: 6 },             info: 'Keep animals in it. Feed them and they get fat.' },
  { id: 'trap',   name: 'Food trap',  needs: { plate: 3, cable: 1 },   info: 'Put food in it and wait. Works anywhere.' },
  { id: 'portal', name: 'Portal',     needs: { alloy: 3, lens: 1, circuit: 2, plate: 4 }, info: 'Build two, anywhere. Walk into one and you come out of the other.' },
  { id: 'strong', name: 'Make stronger', needs: { plate: 2 },          info: 'Look at a wall or a door. Scrap first, then mountain crystal. It mends broken ones too.' },
  { id: 'gunpost', name: 'Base turret', needs: { plate: 6, circuit: 2 }, info: 'Shoots raiders by itself. Put it on the sand, a floor or the roof.' },
  { id: 'spikes', name: 'Spike trap', needs: { plate: 3 },             info: 'Snaps shut on raiders. Safe for you and your animals.' },
  { id: 'petbed', name: 'Pet bed',    needs: { plate: 2, cable: 1 },   info: 'One pet sleeps in each. A rested pet hits harder and runs for longer.' },
  { id: 'garage', name: 'Garage',     needs: { plate: 8 },             info: 'Upgrade the buggy, and call it home.' },
];
export const SNACKS = [                       // what a refreshment giver can make
  { id: 'crisps', name: 'Ember crisps',      needs: { fruit: 1 }, give: { snack: 2 }, info: '2 snacks. They fill you up and heal you, but they make you thirsty.' },
  { id: 'skewer', name: 'Meat skewers',      needs: { meat: 1 },  give: { snack: 2 }, info: '2 snacks. Salty.' },
  { id: 'chews',  name: 'Meaty pet treats',  needs: { meat: 1 },  give: { treat: 2 }, info: '2 treats. Throw them to an animal and it may become your pet.' },
  { id: 'cookie', name: 'Fruity pet treats', needs: { fruit: 1 }, give: { treat: 2 }, info: '2 treats. Animals like these just as much.' },
  { id: 'seedy',  name: 'Seedy pet treats',  needs: { seed: 1 },  give: { treat: 1 }, info: '1 treat.' },
];
export const TOOLS = [                        // handy things from the workbench
  { id: 'reviver', name: 'Revive gun', needs: { alloy: 3, lens: 1, cell: 1, circuit: 1, plate: 4 }, give: { reviver: 1 }, lock: 'bp_reviver', where: 'Find the blueprint. It is somewhere in the great city', info: 'One shot brings a dead pet back to life. Then it falls to bits.' },
];
export const UPGRADES = [                     // at: bench, guns or garage
  { id: 'suit',   at: 'bench',  name: 'Suit seals',     max: 3, needs: { plate: 3, cable: 1 },     info: '+25 health' },
  { id: 'tank',   at: 'bench',  name: 'Water tank',     max: 3, needs: { coolant: 1, plate: 2 },   info: 'Water lasts longer' },
  { id: 'scan',   at: 'bench',  name: 'Long scanner',   max: 3, needs: { circuit: 2, cable: 1 },   info: 'Your scan reaches further' },
  { id: 'damage', at: 'guns',   name: 'Hotter gun',     max: 3, needs: { circuit: 2, coolant: 1 }, info: '+30% damage' },
  { id: 'cool',   at: 'guns',   name: 'Gun cooling',    max: 2, needs: { coolant: 2, cable: 1 },   info: 'The gun heats up more slowly' },
  { id: 'motor',  at: 'garage', name: 'Bigger motors',  max: 3, needs: { circuit: 2, cable: 2 },   info: 'The buggy goes faster' },
  { id: 'tyres',  at: 'garage', name: 'Dune tyres',     max: 2, needs: { plate: 4, coolant: 1 },   info: 'More grip, better climbing' },
  { id: 'boost',  at: 'garage', name: 'Booster',        max: 1, needs: { coil: 1, coolant: 1 },    info: 'Hold Shift for a burst of speed' },
];
export const PLAYER = { hp: 100, regenDelay: 5, regen: 5, foodSecs: 1500, waterSecs: 1000, fruitHeal: 40, fruitFood: .5, fruitWater: .15 };
