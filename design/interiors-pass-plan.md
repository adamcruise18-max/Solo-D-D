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

## Houses from their DNA plans (2026-12-21)
A house with a DNA file (`game/interiors/dna/<door id>.json`, design/house-dna-schema.md) gets
its inside from its own plan, not from the six-room plan. `tools/interiors/dnadress.mjs` makes
the layout; `tools/interiors/layout.mjs` writes it to `game/interiors/houses/<door id>.json`.
Seed: `dress:b:<door id>`. Models are linked by name (the asset thread can replace them).

- **Frame:** the DNA plan frame (front wall z = 0, door at `arch.entrance.x`, house to -z). The
  layout adds `footprint`, `bbox`, `floors` and, per room, `kind`, `floor` and `y`.
- **Shell:** the floor is the footprint polygon (a part with `poly`). Walls stand on the room
  sides: a side with a room across it is an inner wall, a side with no room across it is an outer
  wall, 0.15 m thick, outside the room side. Each plan window and outside door cuts a hole (the
  plan lists the same windows and doors as the DNA `exterior` block, so the holes match the
  white-box thread's house shell). Walls that meet are cut apart: no two faces in one plane. Glass in each window,
  a closed panel in each outside door. Inner walls are 0.1 m thick on the room sides, with a gap
  at each plan door (2.03 m high; 2.1 m for open-plan openings). A ceiling per room. In a
  two-storey house the walls round the stairs go up to the upper floor.
- **Stairs:** a straight flight in the stairs room, rise 0.19 m or less, tread 0.24 m or more.
  It starts at the bottom end on the lower floor and arrives in the upper hall at the top end.
  Generator rule (`src/engine/housedna.js`): the lower stairs room has its doors near the bottom
  end, the upper stairs room near the top end. `plan.stairs[].up` gives the way up.
- **Furniture by room kind**, against the walls, front to the room. Nothing within 0.9 m of a
  door gap, nothing in the 1.6 x 2 m entry inside the front door, no tall piece across a window.

| Room kind | Furniture (fixtures, then props) |
|---|---|
| living, family | sofa, TV, rug, lamp, bookshelf, plant |
| kitchen | counter run, fridge, a table and chairs if there is no dining room, counter items |
| dining | table, chairs, cabinet |
| bedroom | bed (head to a wall), dresser, lamp, rug, clothes |
| bathroom | tub (if it fits), cabinet |
| half bath, laundry, utility, storage, closet, mudroom | cabinet or rack, boxes, shoes |
| office | desk, office chair, bookshelf |
| garage | rack, bench, box stack, boxes |
| hall, entry | shoes, mail, frames |

The library has no toilet, sink, washer or dryer yet: cabinets stand in for them.

- **Checks:** `test/dnadress.test.js` (every piece in its room, no overlaps, doors and windows
  clear, the right furniture per room kind, stairs reach the upper floor) and
  `game/test_interiors.py` (the same layouts through the Python part list).

## Ring 2: the 8 cells round home (2026-12-22)

Adam: "start the other 368 buildings". The 368 doors: 354 houses (map kind 0), 5 shops
(kind 2), 7 school doors (kind 4: 5 portables and the main school, which has 2 doors with one
id) and 2 civic buildings (kind 5). No door has a place id.

**Batches by cell, nearest first** (mean door distance from home): 0,-1; -1,0; -1,-1; 1,-1;
1,0; 0,1; -1,1; 1,1. Push each batch. One batch is one run:
`node tools/interiors/dna.mjs --cell <cx,cz>`, then `node tools/interiors/layout.mjs`.

- **Frozen houses.** A door that has a DNA file keeps it. The run reads every DNA file, does
  not change it, and makes DNA only for the new houses of the cell. New houses are scored
  against all houses (look score limit 0.85) and take the neighbourhood of their street if it
  is there. So ring 1 stays byte for byte as it is, and a later batch does not change an
  earlier one. The same batches in the same order give the same files.
- **One street, one development.** A street that crosses a cell line keeps the era, template,
  base year, mix and upkeep of its first part (neighbourhood field `inherited_from`). The key
  stays `nb:<cell>:<street>`, so the mean footprint is still per cell.
- **No strip rooms** (found in the first batch: 1.7 x 6.5 m bathrooms, 3 x 10 m bedrooms). A room
  longer than its kind's limit and more than twice as long as wide is cut in two. The room keeps
  the end with its way in (and the front door); the far part becomes a closet, walk-in closet,
  linen closet, pantry, storage room, ensuite, office or dining room, entered from the hall or
  only through the room it was cut from. A living, family or dining room narrower than 2.0 to
  2.2 m is a hall (the entry if the front door opens into it). A bathroom narrower than 2 m
  cannot be a way through (no room for the toilet beside the path): if its far part has no hall or
  bedroom next to it, a short hall leads to the bathroom at the far end. A utility room,
  storage room or mudroom entered only through a bathroom trades places with it when it is big
  enough for one. Ring 1 keeps its plans
  (frozen). Inside doors sit 0.15 m from a corner when the wall is long enough, not in the
  middle, so furniture fits.
- **Bedrooms need windows** (QA of batches 1 and 2: 118 bedrooms in 101 houses had no outside
  wall and became offices, so a 260 m2 house could have 1 bedroom and 7 offices). When a long
  bedroom is cut and the end with its way in has no outside wall, the bedroom takes the far,
  windowed end: a short hall leads to it, with its walk-in closet or ensuite beside the hall. A
  bedroom with no window trades places with a windowed office that has one way in (an office
  off a hall first); only with none does it become an office. Over the 354 ring 2 houses this
  cut the dark bedrooms from 241 to 166 and the houses with 2 or more bedrooms too few from 60
  to 33. Batches 1 and 2 were made again with these rules (2026-12-22).
- **Room names.** Offices after the first are den, study, hobby room, library and craft room.
  An office of 16 m2 or more is a family room (sofa and TV); family rooms after the first are a
  bonus room and a game room. A walk-in closet of 12 m2 or more is a sitting room. Ring 1 keeps
  its plans: `node tools/interiors/dna.mjs --revise` changes only the room kinds and names of
  saved DNA (`reviseRooms`), never the outside, so the shells, textures and yards stay right.
- **Key furniture.** When a bed, fridge, counter, sofa, desk, dining table, toilet, sink, washer or dryer fits nowhere, it may come to
  0.55 m of a door gap (not 0.9 m); the path between the doors stays clear. A bed can stand
  with its long side to the wall. A narrow half bath gets a small wall sink, 0.32 m deep. No
  piece goes into a wall or a step (a footprint jog can bring an outer wall into a room corner).
- **Insides.** `layout.mjs` makes `game/interiors/houses/<id>.json` for every door with a DNA
  file (`dnadress.mjs`, the same as ring 1) and sets its stage to detail.
- **Stream index.** `game/interiors/cells/<cx>_<cz>.json`, one per cell: the doors (id, cat,
  file, bytes, parts, rooms, floors) and the totals. The engine loads the insides of a cell from
  it. The home block speed test can change the size limits; then only the index and the
  layouts change, not the DNA.
- **Not houses.** The white-box thread makes `game/interiors/outside/<id>.json` (real map
  footprint, floors, roof, windows, doors, `use`; the school main building is an annex of its
  wing, in the plan frame of the first door). Then this thread writes `place-dna/1` files
  (`use`, plan, search rooms, texture block with walls and roof left null) and insides:
  shop (sales floor, stock room, office, toilet), civic and office (lobby, offices, meeting
  room, toilets, storage), portable (classroom), school (halls, classrooms, gym, cafeteria,
  library, offices, toilets). The game opens only houses now (`game/doors.py`); the engine
  thread decides when these doors open.
- **Checks per batch.** `node --test test/housedna.test.js test/dnadress.test.js`,
  `python3 game/test_interiors.py` (every built door, and the stream index), the plan sheet
  and top renders of some houses.

## Inside textures (2026-12-22)

The visual quality thread found that walls, ceilings and floors inside had one plain colour, and
that paint, wood and carpet textures are the largest visual gain for the rooms. The coordinator
asked for them after ring 2, reusing the texture library (PR 81).

- **Data**: `game/interiors/finishes.json`. Walls: painted plaster (`stucco/PaintedPlaster017`,
  smooth normal). Ceilings: plaster (`stucco/Plaster001`). Floors by finish key (the keys of
  `sets.json` finish.floor): wood planks for the living room, hall and stairs, carpet for
  bedrooms and offices, tile for kitchens, bathrooms and laundry rooms, concrete for garages
  and utility rooms. The part colour of the layout stays the tint, so the house paint and the
  floor colours do not change; the texture adds the grain.
- **Carpet and tile** are made in the shader (noise and a tile grid), because the library has
  no carpet or floor tile set and this session cannot download one. A photo set can replace
  them later in the data file only.
- **Code**: `game/inside_look.py`. `surface_for(part)` (pure: part to surface, tested in
  `game/test_inside_look.py`) and `dress(obj, part)` (bpy: material and box UVs, from
  `game/build_exterior.py` `material()` and `box_uv()`, no bpy.ops, so it runs in UPBGE).
  `build_interior.build()` calls it for floor finishes, walls, ceilings and steps at the detail
  and qa stages. With no texture library (env `LL_TEXTURES` or the project files), the plain
  colours stay.
- **Layouts**: a floor finish part has `finish` (its key). `dnadress.mjs` and `layout.mjs`
  write it; for an older layout the key comes from the colour.
- **QA**: room renders before and after (`tools/interiors/render.py`, CPU Cycles) in
  `production/qa/evidence/interiors/`.

## Shops, the school and civic buildings (2026-12-22)

Ring 2 has 13 doors that are not houses: 5 shops, the school (one id, two doors: the main block
and the big wing), 5 school portables and 2 civic doors. The white-box thread gives each one an
outside file, `game/interiors/outside/<door id>.json` (`outside/1`, PR 99). Civic door
`ffb83588570c` is `part_of` `d31774cd9243`: it is inside that building and has no outside.

- **Files.** `src/engine/placedna.js` (pure, seeded) makes a plan from an outside file.
  `tools/interiors/placedna.mjs` writes `game/interiors/places/<door id>.json` (`place-dna/1`).
  `layout.mjs` dresses it into `game/interiors/houses/<door id>.json` (the same reader as for
  houses; `cat` is the use). Place DNA does not go in `game/interiors/dna/`: other threads read
  every file there as a house.
- **Same plan shape as a house** (`plan.floors[].rooms/doors/windows`, `plan.stairs`), so
  `dnadress.mjs` makes the walls, glass, floors and furniture. The file keeps a copy of the
  outside (`exterior`, with `annexes`) and the sha of the outside file, so a changed outside shows.
- **The outside wins.** Every outside window is a plan window of one room on its floor (1:1). No
  inner wall meets an outer wall inside a window. Every outside door is a plan door to the outside.
  The main door (map 0) has kind `front`; the others keep their outside kind.
- **Room programs.**
  - shop: sales floor at the front (glass door, storefront), a back band with the stock room (at
    the service door), an office and a toilet. Two storeys: a stair at the back and a flat above
    (living room, kitchen, bedroom, bathroom), as in old main-street shops.
  - portable: one classroom; a storage room and a toilet at the far end when they fit.
  - civic: lobby at the main door, a hall (corridor) along the long side, offices, meeting rooms,
    an assembly hall, a kitchen, restrooms, storage.
  - school: corridors in a grid (3 m wide, rooms about 8 to 9 m deep on each side), a lobby and
    the main office at each main door, classrooms, science labs, gym with locker rooms,
    cafeteria with its kitchen, library, restrooms each about 50 m, storage.
- **Corridor grid** (blocks of 300 m2 and more): spine corridors along the long side, cross
  corridors about every 45 m, an entry strip from each outside door. Room bands between two
  corridors are split back to back. A band of rooms is cut into rooms at gaps between windows.
- **Stairs**: a straight flight (as in houses) along a corridor, with a passage beside it to a
  storage room behind it. The same rooms on each floor, so walls stand on walls.
- **Texture block** (PR 103 contract): `{id, year, condition, walls: null, roof: null,
  renovations: [], use, roof_shape}`. The yards thread picks walls and roof by use and year.
- **Starts**: the layout has `place` and `entries` (one start and exit per outside door), because
  the school has two doors with one id.
- **QA**: `test/placedna.test.js`, a plan sheet of the 12 buildings, renders of a sample.
- **Result (2026-12-22).** 12 place files and insides, 0 plan problems (plan sheet:
  `production/qa/evidence/interiors/places-plans.png`). Rules found on the way:
  - An inner wall that meets a window moves off it with every room on its line (a stair keeps its
    run, and its twin on the other floor moves with it). What one side gives up and the other does
    not take becomes a closet.
  - A wall may meet the middle of a window 2 m or wider (at a window post): the plan window is two
    parts, one in each room (`part` 0 and 1, the same `ext`).
  - A window on a part of the footprint thinner than 1.3 m has no room (`validation.thin_windows`).
    A room wall may stand up to 0.6 m behind the outer wall at a step in it (a deep reveal).
  - A long store room thinner than 2.2 m along a wall merges into the rooms beside it.
  - Classrooms are numbered by floor (101, 201); a building of more than one block (or 99+ rooms
    on a floor) puts a wing letter in front (A101, B204). The biggest block is wing A.
  - `ffb83588570c` keeps stage `none` and gets `part_of: "d31774cd9243"` in `order.json`
    (`game/interiors/places/parts.json`). `game/interiors.py built()` gives each id once and can
    take `rings`.

## House fixes from the shell check (2026-12-22)

The white-box thread checked the ring 2 shells (`/mnt/project-files/blender/houses/ring2/qa/door-check.md`):
12 pairs of houses stand so close that a door or window faces the other house, and 50 houses (46
in ring 2, 4 in ring 1) have a front wall of 4 m or more with only the front door. Rules, in
`src/engine/housefix.js` (pure), applied by `tools/interiors/dnafix.mjs` to the DNA files:

- **Close buildings.** In front of a door, no other building within 1.5 m; in front of a window,
  none within 0.6 m (house DNA and place outsides, in map coordinates). Such a window goes. Such a
  back, side or patio door moves along the walls of its room to the nearest place that is clear;
  if there is none, it goes when every room can still be reached. A front door or a garage door
  stays and is listed (the street door and the drive are map data).
- **Front windows.** A front wall (the wall with the front door) of 4 m or more with no window
  gets a window in each room along it that is not a closet or stairs: in the middle of the
  longest clear part of the room's side (0.35 m from its ends, 0.3 m from doors). Size by room:
  living rooms and bedrooms 1.8 m (or what fits, at least 0.9 m), kitchens 1.2 m, halls 0.9 m,
  store rooms and garages a small high window (0.9 x 0.6 m, sill 1.4 m), bathrooms 0.6 x 0.6 m.
  The style is the house's most used window style.
- A fix changes the outside of a house: the tool prints the changed ids for the shell and yard
  threads. Room kinds, names and the rest of the plan do not change. Fixing a fixed file changes
  nothing.
- **QA**: `test/housefix.test.js` checks both rules on every DNA file, and that every outside
  window and door still has its plan window or door.
- **Result (2026-12-22)**: 57 houses changed. 9 windows out (5 houses), 7 doors moved, 2 doors
  out, 69 front windows in (50 houses). A new front window does not go where another building is
  close in front. 3 doors stay as they are and face a building close by: the front doors of
  15e35279e4a1 and cfc5b7754c15, and the garage door of 6051ce05a0cd.

## Sample renders (2026-12-22)

QA pictures of 34 rooms (CPU Cycles, `tools/interiors/render.py --door <id> --rooms ...`): 18 rooms
in 6 houses of different styles, and 16 rooms in 2 shops, a portable, the civic building and the
school. Sheet: `production/qa/evidence/interiors/sample-insides.jpg`. Found and fixed:

- **Dark ground floors.** The lamps of a place hung at the top of the building, as in the old
  one-floor plans. Now `interiors.lamps()` hangs each lamp under its own room's ceiling for house
  and place plans (`PLAN_SOURCES`).
- **Dark big rooms.** One lamp lit a 1,200 m2 gym. Now a room side longer than 12 m gets a lamp
  every 8 m or less (school 437 to 835 lamps; the game turns on only the lamps near the eye).
- **Empty far halves.** Rows of tables and benches filled the first rows of a room only. Now
  `grid()` spreads them over the whole room. Big cafeterias, auditoriums and libraries get more
  pieces; a big library has reading tables in one half and shelf rows in the other.
- **Camera in a wall.** From a side door of a long hall the QA camera stood in the wall. It now
  stands 0.5 m in, square to the door's wall.
- Tests: `game/test_interiors.py` (lamps), `test/placedna.test.js` (no empty quarter, pieces for
  each m2 in big rooms). House insides do not change, except 16 houses with a room longer than 12 m
  that get a second lamp.

## Rules
- Content stays data. The prop sets live in `tools/interiors/sets.json`.
- Same seed, same rooms: no `Math.random()`, no `random` in Python.
- Models come from the export in `/mnt/project-files/blender/`; only the ones a built ring
  uses are copied to `game/assets/` (small files).
