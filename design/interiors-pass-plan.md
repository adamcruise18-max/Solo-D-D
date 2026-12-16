# Plan: fill the buildings with assets, from home outward

Adam (2026-12-16): "Let's start from the very center starting point and work outward,
implementing these assets in the building. ... everything is white boxed, and then everything is
like basic models, and then there is a pass of adding detail to those models, and then QA checks
along the way."

## Order: rings round home

The centre is home (Aloha, street cell 0,0, door `8b81858d76bc`). We work out in rings.
A ring is done only when every building in it has passed QA.

| Ring | What | About how many |
|---|---|---|
| 0 | Home (6 rooms, home projects) | 1 |
| 1 | The other buildings in the home cell (0,0) | ~60 doors |
| 2 | The 3 x 3 cells round home (the cells in `game/world/`) | ~500 doors |
| 3+ | The next square of cells, and so on to the 6 km edge | |

`node tools/interiors/layout.mjs` writes `game/interiors/order.json`: every building door in
the 3 x 3 cells, sorted by distance from home, with its ring and its stage.

## Stages (each building goes through all four)

| Stage | What you see | Done when |
|---|---|---|
| 1. White box | Floor, walls, ceiling; every fixture and prop as a grey box of its real size | You can walk in, the rooms are the right size, nothing blocks the door |
| 2. Basic models | The game's own `.glb` models (fixtures, props, home projects) in place of the grey boxes | No grey box is left, no model sits inside a wall or another model |
| 3. Detail | Extra parts on the models (the FINE level, `--quality fine`), wall and floor colours by room, things on tables and counters | Budgets in `art/asset-budgets.json` hold |
| 4. QA | Screenshots of each room, kept in `production/qa/evidence/interiors/` | Adam or the QA check signs it off |

A QA check also runs after stages 1 and 2: a render of each room from its door, and the
automatic checks (no overlaps, door clear, all models found).

## How it works

- **Layout (JavaScript, no browser code):** `tools/interiors/layout.mjs` runs the game's own
  floor plans (`buildHome`, `buildInterior` in `src/engine/interior.js`), so the rooms in Blender
  are the same rooms as the rules. It adds the room props (rugs, lamps, frames...) with the same
  room sets as the web game, from a seed, and writes one JSON file per building in
  `game/interiors/`. No rule code changes.
- **Build (Python):** `game/interiors.py` turns a layout into a list of parts (pure Python,
  tested in `game/test_interiors.py`). `game/make_blend.py` builds them: grey boxes at stage 1,
  `.glb` models from `game/assets/` at stage 2 and up.
- **Where the rooms are:** each inside is built 50 m under its door, closed on all sides.
  E at the front door moves you inside; E at the inside door moves you back out. The same way the
  web game opened a room scene from a door.
- **Pictures:** `tools/interiors/render.py` (bpy, CPU Cycles) renders each room for QA.

## Rules
- Content stays data. The prop sets live in `tools/interiors/sets.json`.
- Same seed, same rooms: no `Math.random()`, no `random` in Python.
- Models come from the export in `/mnt/project-files/blender/`; only the ones a built ring
  uses are copied to `game/assets/` (small files).
