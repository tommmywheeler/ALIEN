# ALIEN

A first-person survival and exploration game on a dune planet, drawn like an inked comic. It runs in the browser with three.js and has no build step.

## Play it locally

```
python3 -m http.server
```

Then open http://localhost:8000. Opening `index.html` directly will not work, because browsers block modules loaded from a file.

## Files

- `index.html` is the page and `main.js` is the starting point.
- `ink.js` holds the drawing style and the dune shapes.
- `world.js` and `machines.js` build the ruins and the things you can take apart.
- `opening.js` is the scene where you wake up and open the door.
