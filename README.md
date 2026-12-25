# ALIEN

A first-person survival and exploration game on a dune planet, drawn like an inked comic. It runs in the browser with three.js and has no build step.

## Play it locally

```
python3 -m http.server
```

Then open http://localhost:8000. Opening `index.html` directly will not work, because browsers block modules loaded from a file.

## How it goes

You wake in a crashed shuttle beside the wreck of a huge starship. The shuttle is your way home. Cut scrap from the wreck, fix the buggy, build a base anywhere (floors first, then walls, a bed and so on) and grow food, then drive out over empty dunes to old towns and a great dead city. Aggressive animals live there: a few in each town, many in the city, round the parts you need. Big parts are carried one at a time or stacked in the back of the buggy. Repair all six systems and fly home.

Press `/` in the game for commands: `/dev` flies a free camera and makes everything free (`/dev off` ends that), `/here` lands you there, `/go city` jumps to a place, `/give`, `/god`, `/storm`, `/night`, `/day`.

## Files

- `main.js` starts everything and runs each frame. `game.js` holds health, bag, missions and saving.
- `data.js` has all the costs and balance numbers. `sites.js` says where places are.
- `ink.js` is the drawing style and the dune shapes.
- `mothership.js`, `hull.js`, `ship.js`, `cabin.js` and `shipkit.js` are the great wreck and the shuttle. `repair.js` is inspecting, repairing and the ending.
- `wild.js` and `relics.js` fill the desert. `world.js` and `machines.js` are the towns, the city and the salvage.
- `species.js` has the seven kinds of animal, `anatomy.js` the tools they are built with, and `fauna.js` where they live and what they throw.
- `props.js` has the models of things you pick up, `loot.js` small pickups, `carry.js` big parts and the buggy's load bed, `salvage.js` cutting up the wreck, `watertank.js` the tank.
- `touchable.js` makes collisions from the visible shapes of everything solid, so you can climb on it.
- `travel.js` is the quick drive home, shown as a time-lapse.
- `night.js` keeps the clock: twenty minutes a day, four of them dark, with the torch and lamps. The dark itself is painted in `ink.js`.
- `mountains.js` is the White Teeth, the mountain region; `peaks.js` the animals that live only there; `herd.js` the animals of the open sand and where every herd and hive is; `hives.js` the mounds.
- `arsenal.js` lists every gun you can make or find and the alien gear; `workshop.js` is the gun bench menu, the alien benches, the shield and the Star Caller.
- `ranch.js` is the farm: holding out food, traps, pens, feeding, babies, and animals that ride in the buggy.
- `under.js` is everywhere you can go inside: a door and rooms for every closed building, tunnels under the hives, caves in the mountains.
- `rides.js`, `ridemodels.js` the runway digger, hover bike, jet, spider walker and unicycle
- `dancer.js`, `lion.js` the suited dancer and rider, and the roaring lion in the city
- `portals.js` joins up the portals you build, for walking, riding and driving through
- `pets.js` is the snack trolley, pet treats, and the animals that follow, fight, carry, dig and can be ridden
- `tools.js` is the naming scanner, name tags, the revive gun, mountain crystals and life cells
- `raid.js` is the raids on your base, base turrets and spike traps
- `first.js` brings back the first animals (`hopper.js`, `flyer.js`, `swimmer.js`, built with `kit.js`) and decides where in the desert they live
- `worm.js` is the giant sandworm that circles the city: the fight, feeding it bombs, taming and riding it
- `lab.js` is the lab in the sky, the old ring that leads to it, and the fight with the Maker. `made.js` is the Made creatures and both shapes of the Maker
- `warn.js` is the cockpit warnings in the jet: pull up, stall, engine failure and the rest, with lamps, alarms and a voice
- `folk.js` is what the people of Meridian look like and how they fight, `people.js` is everything they do: traces, ambushes, friends, trades, jobs and the race to finish their ship
- `lands.js` is the eight great landmarks, the crew recordings and the suit upgrades they give you.
- `ink.js` draws the picture. The scene is painted at up to about 2 million dots and the ink goes on top at a higher sharpness; `tune()` at the end of `main.js` adjusts this to keep the game smooth.
- `turret.js` is the gun for the buggy. `pad.js` is the Xbox controller.
- `buggy.js`, `base.js` and `gun.js` are the buggy, the camp and the rifle, each with a file for its models.
- `opening.js` is the wake-up scene and the sounds. `hud.js` is the interface.
