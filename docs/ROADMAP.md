# LOWBELL: roadmap and state of the work

This is the living record: what is in the game, what is only partly in it, what is not there at all, and what comes next.
It is kept honest on purpose. If something is listed as finished, there is a test or a picture behind it.

## The idea in a paragraph
The land settles. Ground sinks where no bell is rung, so **every cellar is somebody's attic**. You carry seven undeliverable
letters for the Dead Letter Office. The world is one persistent map with four layers that share the same x and y, so walking
underground really does carry you across the country above. See `LORE.md`.

## Finished
| Area | What is there | How it was checked |
|---|---|---|
| World shape | 512 x 512 chunks of 32 x 32 tiles; elevation, erosion, drainage, rivers, lakes, coasts, climate, 24 named regions, 190 settlements (23 capitals), roads costed by slope with real bridges and fords | `validate world 1920 7 4242`: terrain, doors, bridges, overlaps |
| Amberlow | Authored parish of 448 x 384 tiles: Much Tolling, sunken Little Tolling, farms, Hushwood, Stillmere, Hallow Castle, Old Patience mine, a ship on a hill, a priory, a toll camp | every usable thing flood-filled for reachability (`validate amber0..3`) |
| Underneath | Cellars and the Underlull river; Nether Tolling (an inhabited town) and the Carillon gate; the Last Stair into the Low Dark; the Under Post and King's Street, which leave the parish without seeing daylight | `playtest links`: 25 ways up and down, both directions |
| Interiors | 34 kinds of room in Amberlow; every door in the parish opens on one | `playtest doors`: 58 doors, 8 inner rooms, every object reachable |
| People | 52 speaking characters, 289 topics, daily timetables, homes, weather habits, memory of what you have said | `playtest folk`, `playtest story` |
| The great bells | One in each of the twelve old regions, each with its own centrepiece, puzzle and note. People nearby point the way and pencil it on your map. Woken bells are a way to travel; all twelve have an ending | `bells` (wakes each in the running game), `twelve` (asking, ending, saving, loading), `validate bells 1920 7 4242`: 33 of 33 reachable on foot from the nearest town |
| Matters (quests) | 26, all of which can be settled, with their objects fetched from where they lie | `playtest matters` |
| Errands | 46 written stories, given to real residents of generated towns: about 450 at any seed. Letters between towns, things lost in caves and wild places, quarrels next door, shortages. Boards and gossip point to who is asking; people tell you where somebody is. Some change who lives where. Neighbouring towns almost never share a story | `errands all` settles every one in the running game; `errands walk` plays three on foot; `validate errands`: 48 lost things walked to and back in three seeds |
| Rival explorers | Ten, with nerve, luck, haunts, injuries, finds, grudges and news. They empty chests before you do and leave a card | simulated on the same clock; heard about in talk |
| Creatures | Grazers, flocks, hunters, sleepers and guards, with fear, hunger, day and night habits | `playtest fight`: 12 hostile kinds |
| Doing things | Combat, gathering, mining, felling, digging, farming, fishing, cooking, smithing, crafting, alchemy, netting, climbing by grapple, diving, boats, camping, busking | `playtest gear hook uses uses1`, `hands fish` |
| Things | 623 items, all with a source; 191 recipes; 68 readable books and letters; the museum | `validate data` |
| Time | Day and night, weather, four seven-day seasons which change ground, trees, crops and light | `playtest sleep`, pictures |
| Events | Raising Day, the Night Market, the Rent Walk, a caravan, falling stars | pictures of each |
| Interface | Illustrated map with fog and pins, journal, satchel, trade, crafting, talk, settings, three save slots; keys, pad and touch | `windows`, `ui-check`, `hands` |
| Sound | All synthesised: regional music, dusk bells, weather, creatures, footsteps by surface | `audio-check` |
| Saving | Autosave, slots, export to a file, versioned migration; backed up to the reader's own store when the page offers one | `playtest save host`, `hands slots` |

## Partly there
* **The other 23 regions.** Each has its own ground, plants, trees, houses, creatures, light, goods and wild places. They are generated,
  not authored: townsfolk have errands (above), but otherwise talk in shared lines, and apart from the great bells no region there has a story of its own.
* **Ecology.** Creatures eat, flee and hunt in view. Populations do not rise and fall over the years.
* **World events** happen in Amberlow. Elsewhere there is weather, wildlife and trade only.
* **Housing.** You can rent, camp and rest. You cannot own or furnish a house.

## Not there
* **Playing together.** There is no multiplayer of any kind. The simulation is deterministic from a seed, state is one plain object
  and object changes are small keyed deltas, which is the right shape for it, but no networking has been written or tested.
* Voice acting, mod support, and translations.

## Against the long-term targets
| Target | Asked for | Now |
|---|---|---|
| Continents | 4 | 3 landmasses |
| Regions | 40 | 24 |
| Settlements | 100+ | 190 (1,034 buildings, 1,543 residents) |
| Islands | 100+ | 50 |
| Underground places | 200+ | about 11,000 ways down; most lead to generated chambers |
| Points of interest | 1,000+ | generated well past that; 49 are authored |
| Capitals and undercities | several | 23 capitals, 1 authored undercity |

## Next, in order
1. A second authored region to Amberlow's standard. The Drowned Kingdom is the best candidate: tides, bells under water, boats.
2. Events outside Amberlow.
3. Population-level ecology.
4. Co-operative play, once it can be tested with separate clients.

## Known issues
* The map takes 4 to 7 ms a frame while open, and labels crowd around Much Tolling at the closest zoom.
* Frame rate has only been measured on a software renderer. Script time is about 2 to 4 ms a frame; graphics cost on real
  hardware is unmeasured.
* On very small screens (480 x 270) one skill description is cut short.

## Rules the generator keeps
1. Height first, then water, then climate, then people. Nothing is placed that the land does not explain.
2. Rivers run downhill to a lake or the sea. Roads pay for slope, and bridge only what they must.
3. Every door opens on something, every stair arrives somewhere, and every arrival has room to stand.
4. Every chamber underground connects north or west, so all of it is one place.
5. Object identities come from their position. Changing generation raises `GEN_VERSION`, and old saves then keep story, satchel
   and map while forgetting only positions.
