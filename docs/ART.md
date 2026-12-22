# Art direction and asset contract

* **Density**: 16px tile. One art pixel = one world pixel, everywhere, including UI. Never scale or rotate sprites at runtime.
* **View**: top-down three-quarter. You see the south face and the top of things. Everything stands on its anchor.
* **Scale**: adult character about 16x26 px. Door 12x20. One storey 27. Barrel about 13x16. Table 28x20. Chest 18x15.
* **Light**: key light from the upper left. Left/top edges lit, right/bottom edges dark. Shadows lean violet, lights lean yellow.
* **Outline**: finish every standing sprite with `px.outline(INK, 0.74..0.85)` (selective outline). No pure black, no soft edges, no
  gradients, no alpha blending. Alpha is a material channel (see `src/art/px.js`): 255 solid, 251 window glass (lights up at night),
  252 always glowing (flame, lamp, glow-worm).
* **Colour**: only ramps from `src/art/palettes.js` (`P.*`, dark to light). Do not invent hexes unless unavoidable.
* **Texture**: form first (3 to 5 tones by surface orientation), then a few deliberate clusters of detail. No per-pixel noise.
* **Drawn, not geometric**: break symmetry, add wear, repairs, moss, a chipped corner, a crooked nail.

## Sprite record
`{ px: Px, ax, ay, sway?: number, foot?: [w, h], lights?: [[dx, dy, radius, kind?]], frames?: Px[], fps?: number, flat?: true }`
* `(ax, ay)` is the ground-contact anchor inside the buffer: bottom centre. World position = anchor. Depth sort key = anchor y.
* `foot` is the solid footprint in px, centred on the anchor x and extending *up* from the anchor y. Omit if you can walk through it.
* `lights` offsets are relative to the anchor; radius in px; kind: 'fire' (flickers), 'lamp', 'cold', 'spore'. Default 'lamp'.
* `frames` are same-sized buffers for looping animation (px should equal frames[0]). `flat` = drawn on the ground under everything.

## Catalogue format
Each art module exports a catalogue: `export const PROPS = { barrel: { n: 3, make: (seed) => record }, ... }`.
`n` is the number of variants baked at boot; `make(1..n)` must be deterministic, must differ visibly between seeds, and takes ~1ms.

## Checking your work
Add a function to `S` in `tools/sheets.mjs` and run `node tools/sheets.mjs yourname 3` -> `.shots/sheet-yourname.png`; then LOOK at
the image with the Read tool and iterate until it matches the quality of `trees` and `houses` (also in that tool). Do not skip this.
