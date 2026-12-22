# Building insides, from home outward

Plan: `design/interiors-pass-plan.md`. Stages per building: white box, basic models, detail, QA.

    node tools/interiors/dna.mjs --cell 0,-1        # game/interiors/dna/<door id>.json (house DNA) for one cell;
                                                    # doors with a DNA file are frozen (not changed)
    node tools/interiors/layout.mjs                 # home.json, houses/<door id>.json, order.json,
                                                    # cells/<cx>_<cz>.json (stream index per cell)
    python game/test_interiors.py                   # layout checks (no bpy)
    python tools/interiors/render.py OUT --stage whitebox|basic|detail   # QA pictures (bpy 5.3, CPU Cycles)
    python tools/interiors/render.py OUT --ring 1                    # a top picture of each floor of every ring 1 house
    python tools/interiors/render.py OUT --door ID [--top] [--rooms 'kitchen,bedroom']  # one house
    python tools/interiors/sync_assets.py LIBRARY   # fill git-ignored game/assets/ on a PC

- `game/interiors/home.json`: ring 0. The part list from `buildHome()` (the rules' own plan),
  plus the room props of the web game (`sets.json`). Plan frame: door at x=0, z=0, the house
  goes to -z.
- `game/interiors/houses/<door id>.json`: ring 1. A house with a DNA file is built from its own
  plan by `dnadress.mjs`: walls cut by the plan's doors and windows (glass, outside door panels),
  floors and ceilings per room, a straight stair flight, furniture by room kind. Same frame as
  the DNA plan (front wall line z = 0, house to -z). Parts on an upper floor carry `base`.
- `game/interiors/order.json`: the 413 building doors in the 3 x 3 cells round home, nearest
  first, with `ring` and `stage`. Ring 1 (the home cell) has 44.
- `game/interiors.py`: plan to Blender maths, the part list per stage, door helpers. Pure Python.
- `game/build_interior.py`: builds a part list into a collection (bpy). `load_library()` imports
  the models once (bpy.ops, build time); `build(..., origin=, library=)` uses no bpy.ops and
  writes no files, so the engine can call it inside UPBGE.
- Models are linked by name from the one library (owned by the asset library thread), never
  copied into git: `LL_ASSETS`, else `/mnt/project-files/blender`, else `game/assets/`.
- The door step (E at the street door) belongs to the engine thread (`game/rooms.py`).

## QA fixes in the layout (the rules' plan is not changed)
- Room walls that lie inside an outer wall are left out (black in Cycles, flicker in UPBGE).
- Models that reach into a room's front or back wall move inside (living room sofa, home battery).
- The garage bench is 1.75 m long so it does not overlap the rack (2.2 + 2.0 m on a 4.0 m wall).
- Wall pieces (lamp, plant, TV) stand 0.1 m from the wall line (half a wall). The web value put
  every one of them inside the wall, so none was ever placed. Wall pieces use their real box.
- Standing props keep out of each room's door gap (a box stack stood in the garage door).

## Detail stage (home, 2026-12-16)
Floor finish per room (`sets.json` finish: tile, wood, carpet, concrete), warm wall paint,
three hall lights. Props stand on the finish.

## Last QA run (2026-12-16)
`production/qa/evidence/interiors/home-whitebox.png` and `home-basic.png`: kitchen, living room,
bedroom, bathroom, second bedroom, garage, hall. Detail: `home-detail.png`. Open points: the living
room has no free wall length for the TV and bookshelf (sofa, cabinet and table fill it), the
garage has no room for the box stack, unbuilt home projects show only as thin floor marks, no
windows yet.

## Ring 1 (2026-12-16)
The 44 house doors in the home cell: `game/interiors/houses/<door id>.json`, key `b:<door id>`,
the same key and seed the rules use when you enter that house (`buildInterior('house', key, 6)`).
Stage `detail`, with the web game's lived-in mess. Bodies are rolled by the rules on the first
visit, so the engine adds them. QA: `production/qa/evidence/interiors/ring1-top.png` (all 44 from
above, ceiling off). Every house passes `game/test_interiors.py`.
Finding: the rules give every house the same six-room plan, so only the props differ.
