// The heart of the game: what you carry, your health, things you can use, missions, saving. Every other
// module gets this one object, G, and talks to the rest of the game only through it.
import * as T from 'three';
import { RES, SHIP, PLAYER } from './data.js';
import { PLACES, CRASH, placeAt, fromCrash } from './sites.js';

const KEY = 'dune-save-4';
export function makeGame(base) {
  const subs = {}, G = {
    ...base,                                  // T scene cam me keys solids height fx snd U craft wrecks $ TOUCH
    bag: Object.fromEntries(Object.keys(RES).map(k => [k, 0])),
    hp: PLAYER.hp, maxHp: PLAYER.hp, food: 1, water: 1, storm: 0, dead: false, won: false, calm: 0, kills: {}, time: 0, seen: {}, fixed: {}, up: {}, flags: { gun_scatter: 1, gun_lance: 1 }, gunOut: false,
    mode: 'play',                             // play | build | bench | menu | cut (a cutscene owns the camera)
    beasts: [], shelters: [], pins: [], uses: [], grounds: [], blocks: [], saves: {}, near: null, spawn: null, mount: null,
    on(e, f) { (subs[e] ??= []).push(f); }, emit(e, d) { for (const f of subs[e] || []) f(d); },
    // --- carrying ---
    // big parts never go in the bag. G.bag[r] for those counts the ones lying near you, in your hands or in a buggy parked near you (carry.js)
    infinite: false,                          // dev mode: everything is free
    add(r, n = 1) { if (RES[r].big) return G.big.make(r, n); G.bag[r] += n; G.emit('got', { r, n }); },
    has: c => G.infinite || Object.entries(c).every(([r, n]) => G.bag[r] >= n),
    lack: c => G.infinite ? [] : Object.entries(c).filter(([r, n]) => G.bag[r] < n).map(([r, n]) => ({ r, need: n, have: G.bag[r], name: RES[r].name, from: RES[r].from })),
    spend(c) { if (!G.has(c)) return false; if (!G.infinite) for (const [r, n] of Object.entries(c)) if (RES[r].big) G.big.spend(r, n); else G.bag[r] -= n; G.emit('bag'); return true; },
    // --- health --- from = {x,z} of whatever hit you, push = metres per second of knockback
    hurt(n, from, push = 0) { if (G.dead || G.won || G.mode === 'cut' || G.mode === 'fly' || G.god || G.time < (G.shield || 0)) return; if (G.perks?.hide) n *= .67; if (from && G.flags.left) n *= 1.3; if (G.guard) n = G.guard(n); G.hp -= n; G.calm = 0; if (from && push) { const d = Math.hypot(G.me.p.x - from.x, G.me.p.z - from.z) || 1; G.me.v.x += (G.me.p.x - from.x) / d * push; G.me.v.z += (G.me.p.z - from.z) / d * push; G.me.v.y += push * .35; G.me.g = false; } G.emit('hurt', { n, from }); if (G.hp <= 0) { G.hp = 0; G.dead = true; G.emit('die'); } },
    heal(n) { G.hp = Math.min(G.maxHp, G.hp + n); G.emit('heal'); },
    eat() { if (G.dead) return; const b = G.bag, m = b.meat && (G.food < .75 || !b.fruit) ? 1 : 0; if (!m && !b.fruit) return G.toast('Nothing to eat. Hunt an animal, or grow ember fruit in a grow bed'); if (m) { b.meat--; G.heal(PLAYER.fruitHeal * .6); G.food = Math.min(1, G.food + .35); } else { b.fruit--; G.heal(PLAYER.fruitHeal); G.food = Math.min(1, G.food + PLAYER.fruitFood); G.water = Math.min(1, G.water + PLAYER.fruitWater); } G.emit('bag'); G.emit('eat'); G.toast(m ? 'Ate some meat' : 'Ate an ember fruit'); },
    drink(n = 1) { G.water = Math.min(1, G.water + n); G.emit('drink'); },
    // out of the wind? modules push (x,z)=>bool into G.shelters
    sheltered: () => !!G.mount || G.shelters.some(f => f(G.me.p.x, G.me.p.z)),
    // things worth marking once found. kind: town city ruin sign. Shown in the menu, and on the compass if pin
    finds: {}, found(id, name, x, z, kind = 'sign') { if (G.finds[id]) return; G.finds[id] = { name, x, z, kind }; G.emit('found', { id, name, kind, x, z }); },
    respawn() { const s = G.spawn || { x: G.craft.eye[0], z: G.craft.eye[1] }; G.dead = false; G.hp = G.maxHp; G.food = Math.max(G.food, .5); G.water = Math.max(G.water, .6); G.shield = G.time + 4; G.mount = null; G.mode = 'play'; G.arrive(s.x, s.z, s.y); G.emit('respawn'); },
    // put the player somewhere, with the ground there ready to stand on. y = roughly how high
    arrive(x, z, y) { y ??= (G.landY ?? G.height)(x, z) + 1; G.me.p.set(x, y, z); G.me.v.set(0, 0, 0); G.touch.rush(); G.tops?.rush(); G.me.p.y = G.ground(x, z, (y ?? G.height(x, z) + 1) + .4); G.me.g = true; },
    // --- things you can use with E --- {x,z | pos():{x,z}, r, label():string|'' , act(), hold?:seconds, face?:bool}. Returns a remove function
    use(u) { G.uses.push(u); return () => { const i = G.uses.indexOf(u); if (i >= 0) G.uses.splice(i, 1); }; },
    // ground height the player stands on, including floors: push (x,z,y)=>height|null into G.grounds, (x,z,y)=>true if solid into G.blocks
    ground(x, z, y = 1e9) { let g = G.craft.ground(x, z, y); for (const f of G.grounds) { const v = f(x, z, y); if (v != null && v > g && v < y + .6) g = v; } return g; },
    toast(t) { if (t) G.emit('toast', t); },
    // --- shooting --- nearest alien along a ray. Returns { b, t, point, weak } or null
    ray(o, d, max = 200) { let best = null; for (const b of G.beasts) { if (b.dead || b.pos.distanceToSquared(o) > (max + 14) ** 2) continue; for (const s of b.spheres()) { const x = s.x - o.x, y = s.y - o.y, z = s.z - o.z, k = x * d.x + y * d.y + z * d.z; if (k < 0 && x * x + y * y + z * z > s.r * s.r) continue; const q = x * x + y * y + z * z - k * k; if (q > s.r * s.r) continue; const t = Math.max(0, k - Math.sqrt(s.r * s.r - q)); if (t < max && (!best || t < best.t || (s.weak && best.b === b && t < best.t + s.r))) best = { b, t, weak: !!s.weak }; } } if (best) best.point = o.clone().addScaledVector(d, best.t); return best; },
    // --- saving --- a module adds G.saves.name = { get(){return plain data}, set(data){} } before G.load()
    save() { if (G.won || G.dead || G.nosave) return; try { localStorage.setItem(KEY, JSON.stringify({ v: 1, bag: G.bag, hp: G.hp, food: G.food, water: G.water, finds: G.finds, kills: G.kills, time: G.time, seen: G.seen, fixed: G.fixed, up: G.up, flags: G.flags, spawn: G.spawn, at: G.under ? [G.under.out[0], G.under.out[1], G.under.out[2], G.under.out[3] + .6] : [G.me.p.x, G.me.p.z, G.me.yaw, G.me.p.y], mods: Object.fromEntries(Object.entries(G.saves).map(([k, s]) => [k, s.get()])) })); } catch { } },
    peek() { try { return JSON.parse(localStorage.getItem(KEY)); } catch { return null; } },
    load() { const d = G.peek(); if (!d || d.v !== 1) return false; for (const r in d.bag) if (RES[r] && !RES[r].big) G.bag[r] = d.bag[r]; for (const k of ['hp', 'food', 'water', 'finds', 'kills', 'time', 'seen', 'fixed', 'up', 'flags', 'spawn']) G[k] = d[k] ?? G[k]; G.maxHp = PLAYER.hp + 25 * (G.up.suit || 0); G.hp = Math.max(30, Math.min(G.hp, G.maxHp)); for (const [k, s] of Object.entries(G.saves)) if (d.mods?.[k] !== undefined) try { s.set(d.mods[k]); } catch (e) { console.warn('save part', k, e); } G.arrive(d.at[0], d.at[1], d.at[3]); G.me.yaw = d.at[2]; G.emit('bag'); return true; },
    // starting over keeps the old game to one side, so /restore can bring it back
    wipe(keep) { try { const s = localStorage.getItem(KEY); if (keep && s) localStorage.setItem(KEY + '-old', s); localStorage.removeItem(KEY); } catch { } }, unwipe() { try { const s = localStorage.getItem(KEY + '-old'), now = localStorage.getItem(KEY); if (!s) return false; if (now) localStorage.setItem(KEY + '-old', now); else localStorage.removeItem(KEY + '-old'); localStorage.setItem(KEY, s); G.nosave = true; return true; } catch { return false; } },
  };
  let auto = 0, hold = 0, was = false;
  G.update = dt => {
    if (G.mode === 'menu') return; G.time += dt; if (G.dead) return;
    const fed = G.food > 0 && G.water > 0; G.calm += dt; if (G.calm > PLAYER.regenDelay && fed && G.hp < G.maxHp) G.hp = Math.min(G.maxHp, G.hp + PLAYER.regen * dt);
    if (!G.won && G.mode !== 'fly' && !G.god) { const f = G.food, w = G.water, e = G.perks?.rest ? dt * .5 : dt; G.food = Math.max(0, f - e / PLAYER.foodSecs); G.water = Math.max(0, w - e / PLAYER.waterSecs / (1 + .4 * (G.up.tank || 0))); if (f > .25 && G.food <= .25) G.toast('You are getting hungry. Eat an ember fruit with C.'); if (w > .25 && G.water <= .25) G.toast('You are getting thirsty. There is water in the shuttle.'); if (!fed) { G.hp -= dt * .7; if (G.hp <= 0) { G.hp = 0; G.dead = true; G.emit('die'); return; } } }
    const s = placeAt(G.me.p.x, G.me.p.z); if (s) G.found(s.id, s.name, s.x, s.z, s.kind); if (s && !G.seen[s.id]) G.seen[s.id] = 1; G.flags.far = Math.max(G.flags.far || 0, fromCrash(G.me.p.x, G.me.p.z));
    // the nearest usable thing in reach, preferring what you look at
    let best = null, bd = 1e9; if (G.mode === 'play' && !G.mount) for (const u of G.uses) { if (!!u.under !== !!G.under) continue; const p = u.pos ? u.pos() : u, dx = p.x - G.me.p.x, dz = p.z - G.me.p.z, d = Math.hypot(dx, dz); if (d > (u.r || 2.5)) continue; const look = d < .6 ? 1 : -(dx * Math.sin(G.me.yaw) + dz * Math.cos(G.me.yaw)) / d; if (u.face !== false && look < .3) continue; const q = d - look * 1.5 + (u.last || 0); if (q < bd) { const l = u.label(); if (l) { bd = q; best = u; best.text = l; } } }
    if (best !== G.near) hold = 0; G.near = best; const down = !!G.keys.KeyE; if (best && down) { if (best.hold) { hold += dt; if (hold >= best.hold) { hold = -1e9; best.act(); } } else if (!was) best.act(); } else hold = 0; was = down; G.holding = best?.hold ? cl(hold / best.hold) : 0;
    missions(); if ((auto += dt) > 8) { auto = 0; G.save(); }
  };
  const cl = v => Math.min(1, Math.max(0, v));
  // --- missions: the first one that is not done is shown. go = where the compass points
  const fixes = () => SHIP.filter(p => G.fixed[p.id]).length, F = () => G.flags, kinds = k => Object.values(G.finds).filter(f => f.kind === k).length;
  // [id, title, note(), done(), go = {x,z} | () => {x,z}]
  const LIST = [
    ['scan', 'Look over your shuttle', () => 'She came through the crash better than anything else here. She is your way home', () => F().scanned, CRASH],
    ['scrap', 'Gather scraps from the sand', () => `${Math.min(6, F().scraps || 0)} of 6`, () => (F().scraps || 0) >= 6, null],
    ['trolley', 'Check your snack trolley', () => 'You hand out refreshments. It is still standing near the shuttle', () => F().trolley, () => G.pets?.trolley],
    ['cut', 'Cut metal from the great wreck', () => 'Walk up to her torn hull, or any heap of wreckage, and hold E', () => F().cut, { x: -6, z: 44 }],
    ['buggy', 'Fix the buggy', () => 'It fell out of the cargo bay. It needs hands, not parts', () => F().buggy, () => G.buggyAt || CRASH],
    ['teeth', 'Drive to the White Teeth', () => `The snowy mountains south of the crash. Ten animals live there and nowhere else${G.finds.range ? '' : ', ' + Math.round(Math.hypot(200 - G.me.p.x, 1720 - G.me.p.z) / 100) / 10 + ' km away'}`, () => G.finds.range, { x: 225, z: 1000 }],
    ['cave', 'Go into a mountain cave', () => 'Caves are marked on your compass. Look for a black opening between tall blue crystals', () => F().caved, () => G.nearCave?.()],
    ['haul', 'Load something big into the buggy', () => 'You can only carry one big part at a time. The buggy takes eight', () => F().hauled, null],
    ['crew', 'Look for your crew', () => { const q = G.crew?.next(); return `You did not land alone. Somebody left an orange lamp burning ${q ? Math.round(Math.hypot(q.x - G.me.p.x, q.z - G.me.p.z) / 10) * 10 + ' m away' : 'out there'}`; }, () => G.crew?.count() >= 1, () => G.crew?.next()],
    ['fix1', 'Patch up the shuttle', () => 'Bring the parts to her, or park the loaded buggy beside her', () => fixes() >= 1, CRASH],
['floor', 'Put down a floor', () => (G.pad?.used ? 'Press Y' : 'Press B') + ' and look at open sand, anywhere you like. A floor costs 1 scrap', () => F().built_floor, null],
    ['house', 'Give it walls and a roof', () => (G.pad?.used ? 'Press Y' : 'Press B') + '. Each wall, doorway and roof costs 1 scrap', () => F().built_wall && F().built_roof, () => G.base()],
    ['bed', 'Build a bed', () => 'It costs 3 scrap. You wake up there if you die', () => F().built_bed, () => G.base()],
    ['sign', 'Drive out and look for signs of life', () => `${Math.round(F().far || 0)} m from the crash so far`, () => kinds('sign') >= 1, null],
    ['signs', 'Follow the old wires', () => `${kinds('sign')} of 5 signs found`, () => kinds('sign') >= 5 || kinds('town'), null],
    ['town', 'Find where the wires lead', () => 'Somebody lived out here once', () => kinds('town') >= 1, null],
    ['bench', 'Build a workbench', () => 'Use it to upgrade your suit and tools', () => F().built_bench, () => G.base()],
    ['guns', 'Build a gun bench', () => 'Make a handgun, a shotgun or a sniper. It costs 6 scrap', () => F().built_gunbench, () => G.base()],
    ['digger', 'Build the Sand Eater', () => (F().bp_jet && fixes() < SHIP.length ? 'A jet needs a runway to land on' : 'She needs a runway to take off') + `. Make the digging machine at a workbench, under Vehicles. It costs 10 scrap, 3 cable and 1 circuit`, () => !!G.rides?.own.digger || G.run.done >= 1, () => G.base(), () => F().bp_jet || fixes() >= SHIP.length],
    ['runway', 'Clear a runway', () => { const n = Math.round([...G.run.k].reduce((a, b) => a + b, 0) / 16 * 100); return `Drive the Sand Eater to the marker poles, ${G.run.site ? "south" : "north"}-west of the shuttle. ${G.pad?.used ? 'Hold A' : 'Hold Space'} and drive from one end to the other. ${n}% clear`; }, () => G.run.done >= 1, () => ({ x: G.run.x, z: G.run.z }), () => G.rides?.own.digger],
    ['fix2', 'Repair two parts of the shuttle', () => 'Inspect a part to see what it needs', () => fixes() >= 2, CRASH],
    ['garden', 'Grow something and eat it', () => 'Build a grow bed and plant a seed pod. Two lie near the crash', () => F().ate, () => G.base()],
    ['city', 'Find the great city', () => 'The people of the towns came from somewhere bigger', () => kinds('city') >= 1, null],
    ['inside', 'Go inside a building', () => 'Every building in the city has a door with a blue light over it. Look for chests', () => F().looted, () => ({ x: 520, z: -2550 })],
    ['pet', 'Make a friend', () => (G.pad?.used ? 'Press D-pad right' : 'Press Y') + ' to throw a pet treat at an animal. Make more at your snack trolley', () => F().pets, null],
    ['pen', 'Keep some animals', () => F().built_pen ? 'Hold out an ember fruit (G) near a gentle animal, or bait a food trap' : 'Build an animal pen in your base. It costs 6 scrap', () => F().kept, () => G.base()],
    ['trace', 'Somebody else is out here', () => `Look for smoke, footprints, notes and drawings. ${(F().traces || []).length} of 3 found`, () => (F().traces || []).length >= 3, { x: 178, z: -420 }],
    ['friend', 'Find a friend in blue', () => 'Some of the people of Meridian are kind. They camp near the old towns', () => F().metfriend, { x: -700, z: -1040 }],
    ['name', 'Name a friend', () => (G.pad?.used ? 'Stand right next to a friend in blue and press D-pad left' : 'Stand right next to a friend in blue and press N') + '. You are the first person here, so you choose', () => F().named, { x: -700, z: -1040 }],
    ['guard', 'Protect your base', () => 'Raiders come now and then, at night or in a storm. Make a wall stronger, or build a base turret or a spike trap', () => F().guarded, () => G.base()],
    ['alien', 'Find the alien bench', () => 'One stands in the square at the middle of the city. Something lives there', () => G.finds.ab1 || G.finds.ab2, { x: 566, z: -2662 }],
    ['bp', 'Look for blueprints', () => 'Two blueprints lie round the great wreck. A tall gold light stands over each one. Three more are in the city', () => F().bp_bike && F().bp_jet, () => F().bp_bike ? { x: -128, z: 116 } : { x: -62, z: 14 }],
    ['worm', 'Beat the giant sandworm', () => { const f = F().worm || 0; return f < 1 ? 'It circles the great city. Shoot it when it rears up. Look for the glowing throat' : f < 2 ? 'Its shell is cracked. Fly the jet over it and drop bombs into its mouth' : 'It has given in. Walk up to its head and offer it a pet treat'; }, () => F().worm >= 3, () => G.worm?.at, () => F().metworm],
    ['garage', 'Build a garage', () => 'It makes the buggy faster', () => F().built_garage, () => G.base()],
    ['fix4', 'Repair four parts of the shuttle', () => `${fixes()} of 4`, () => fixes() >= 4, CRASH],
    ['lab', 'Get up to the lab in the sky', () => F().bp_portal ? 'Walk through the old ring at the edge of Meridian, or land the jet on the long deck' : 'It floats over Meridian. Land the jet on its long deck, or find the portal blueprint and use the old ring', () => F().lab, () => G.lab?.gate],
    ['maker', 'Beat the Maker', () => 'The last part of your ship is a star heart. He keeps it with him, in the round hall', () => F().maker, () => G.lab],
    ['fixall', 'Repair the rest of the shuttle', () => `${fixes()} of ${SHIP.length}`, () => fixes() >= SHIP.length, CRASH],
    ['go', 'Fly home', () => 'Sit in the pilot seat and leave this place', () => G.won, CRASH],
  ];
  G.on('eat', () => G.flags.ate = 1);
  let shown; const missions = () => { G.flags.done ??= {}; const m = LIST.find(m => { if (G.flags.done[m[0]] && !(m[0] === 'worm' && !(F().worm >= 3))) return false; if (m[5] && !m[5]()) return false; if (m[3]()) { G.flags.done[m[0]] = 1; if (G.time > 1) G.emit('mission', m[1]); return false; } return true; }); G.mission = m ? { title: m[1], note: m[2](), go: typeof m[4] === 'function' ? m[4]() : m[4] } : null; if (m?.[0] !== shown) { shown = m?.[0]; G.emit('newmission', G.mission); } };
  return G;
}
