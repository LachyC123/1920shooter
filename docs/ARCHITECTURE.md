# How it is put together

No dependencies and no build step: ES modules, served as they are. `npm start` serves the folder; `index.html` also works from
any static host.

```
src/core     random numbers, noise
src/art      every sprite, painted in code into small buffers. No DOM, so it runs in workers and in node
src/world    macro.js (the country) -> settlement.js, amberlow.js (places) -> chunkgen.js, underground.js (chunks) -> interiors.js
src/engine   world.js (streaming, collision, paths), worker.js, input.js, host.js (what the page we live on can do for us)
src/gfx      WebGL2 renderer and shaders
src/game     game.js (loop), player, people, beasts, rivals, acts (use), gear, fish, story, events, sky, state (saves), debug
src/data     words and numbers only: items, recipes, talk, books, loot, shops, journal
src/ui       the whole interface, drawn as pixels
src/audio    synthesis, instruments, score, ambience
tools        checks and pictures
```

## Decisions
* **Fixed pixel density.** The world is drawn at about 350 lines and scaled up by whole numbers. Sprites are never scaled or rotated.
* **Alpha is a material**, not transparency: solid, window glass, glowing, foliage, water, waterfall. The shader reads it.
* **Chunks** are 512 px. Workers generate and paint them; if workers are refused, the main thread does it.
* **One state object.** Everything remembered is in `state.js`. The world itself is never saved, only what differs from its seed,
  keyed by position (`z:x:y`).
* **Layers share x and y.** 0 surface, 1 cellars and caves, 2 buried streets, 3 the Low Dark.
* **Conditions in the writing** are short strings (`"night & !letter1 | flag:tomb"`) read by `cond.js`, so talk, journal and
  quests stay data.
* **Simulation by distance.** People in view walk; people out of view are only their timetable; rivals advance in legs.

## Looking inside the world
`?debug` or F3 shows the inspector, and F4 cycles its overlays. Useful addresses: `?at=x,y,z` (parish tiles), `?t=22` (hour),
`?day=4`, `?weather=storm`, `?seed=7`.

## Checks
```
npm run validate             data, Amberlow on all four layers, whole worlds on several seeds
npm run playtest [part]      plays the real game: doors links folk fight story matters gear hook save host sleep wild uses
npm run windows              opens every window with real keys
node tools/hands.mjs         plays by keyboard, pad and touch
node tools/drive.mjs '?at=150,206,0&t=19' name     takes a picture into .shots/
```
