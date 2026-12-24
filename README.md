# ALIEN

A first-person survival and exploration game on a dune planet, drawn like an inked comic. It runs in the browser with three.js and has no build step.

## Play it locally

```
python3 -m http.server
```

Then open http://localhost:8000. Opening `index.html` directly will not work, because browsers block modules loaded from a file.

## How it goes

You wake in an escape pod beside a huge crashed starship. Fix the buggy, pick a place to live, and drive out over empty dunes until you find old wires, then small towns, then a great dead city. Bring back parts, grow your camp and repair the ship to leave.

Press `/` in the game for commands: `/dev` flies a free camera, `/here` lands you there, `/go city` jumps to a place, `/give`, `/god`, `/storm`.

## Files

- `main.js` starts everything and runs each frame. `game.js` holds health, bag, missions and saving.
- `data.js` has all the costs and balance numbers. `sites.js` says where places are.
- `ink.js` is the drawing style and the dune shapes.
- `mothership.js`, `hull.js`, `ship.js`, `cabin.js` and `shipkit.js` are the great ship and the escape pod. `repair.js` is inspecting, repairing and the ending.
- `wild.js` and `relics.js` fill the desert. `world.js` and `machines.js` are the towns, the city and the salvage.
- `buggy.js`, `base.js` and `gun.js` are the buggy, the camp and the rifle, each with a file for its models.
- `opening.js` is the wake-up scene and the sounds. `hud.js` is the interface.
