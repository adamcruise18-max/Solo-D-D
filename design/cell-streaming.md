# Stream the world by cell (overnight run, 2026-12-22)

Goal: the 3 x 3 cells round home (413 doors: home, 44 ring 1, 368 ring 2) play within the
PC budget. One `.blend` with everything does not fit: ring 1 alone is 1,509 outside objects,
45 insides with about 10,000 objects and a 196 MB file. Ring 2 is about 8 times more.

## What loads when

| Part | File (build time) | Loads | Unloads |
|---|---|---|---|
| Player, sun, sky, HUD, plug-ins | `game/last-light.blend` | at start | never |
| Outside of a cell: ground, shells, yards, trees, grass | `game/cells/<cx>_<cz>.blend` | player within `LOAD_M` of the cell edge | player farther than `DROP_M` (hysteresis) |
| Inside of one building | `game/insides/<door id>.blend` | player within `INSIDE_M` of its door | player farther than `INSIDE_DROP_M` and not inside |

- Cells are the game grid: 256 m, key `"cx,cz"`, `cz` south (src/core grid, `docs/data/streets`).
- An inside sits at its fixed origin from `homeblock.origins` over all 413 buildings, so two
  loaded insides never touch.
- The home cell and the home inside are in the start set: the first frame never waits.
- Loads are async (`bge.logic.LibLoad(..., asynchronous=True)` or the bpy library path; the
  spike picks one). The player never waits for a cell: a cell loads while it is still out of view.
- If the player presses E at a door whose inside is not loaded yet, the prompt says
  "Opening..." and the game enters when the load is done.

## Budget (PC targets from design/home-block-plan.md)
- 60 fps outside at 1080p, no frame over 50 ms when a cell or inside loads or unloads.
- Loaded at most: 4 cells (the cell you are in and the nearest 3) and 6 insides.
- The numbers come from the PC speed test (2026-12-22); tune `LOAD_M`, `DROP_M`, `INSIDE_M`
  and the caps from them, not from the cloud (software GL).

## Code
- `game/cells.py` (pure, tested): `cell_of(x, z)`, `wanted_cells(x, z, loaded)`,
  `wanted_insides(x, z, doors, loaded, inside)`, with hysteresis and caps. No bpy, no bge.
- `game/stream.py` (bge): asks `cells.py` each 15 ticks, starts loads, finishes them
  (doors, hide insides, physics), frees what is not wanted. One load at a time.
- `game/build_cells.py` (bpy, build time): writes each cell file and each inside file from
  the same builders as `build_homeblock.py`. `make_blend.py` with `LL_STREAM=1` writes the
  small main file and the cell and inside files.
- `LL_STREAM` unset: the build stays one file (as now), so nothing breaks until the PC test
  of the streamed build passes.

## Risk spike first
UPBGE 0.50 crashes when bpy data is removed at runtime (idtype.cc:359). Before the code,
test in cloud UPBGE: async LibLoad of two cell files, LibFree of one, 20 load/free cycles,
no crash, memory stays flat. If LibFree crashes: keep loaded cells, hide far ones, and cap
the loaded set by distance (memory grows only as far as the player walks).

### Spike result (cloud UPBGE 0.50, 2026-12-22)
- `bge.logic.LibLoad` (sync and async, 'Scene') crashes the player (segfault) at once. Do not use it.
- This works, 30 load/free cycles of 400-object cells, no crash, memory flat (1,518 MB):
  1. `bpy.data.libraries.load(path, link=False)` with `dst.collections = [name]`, then
     `scene.convertBlenderCollection(col, False)` (0.4 ms). The read takes 60 to 125 ms for
     400 objects in the cloud: it blocks the frame, so files must be small (one building or one
     piece of a cell), one file per few ticks.
  2. Free: `endObject()` on each game object, then 4 ticks later remove the bpy objects, the
     collection and the meshes with no users. (The old crash at idtype.cc:359 came from removing
     bpy data while game objects still used it.)
- If the bpy data is not removed, each new read gets slower (60 ms to 1,060 ms after 27 loads,
  because of name clashes). So freeing the bpy data is required.

## First PC numbers (RX 7600S, 1920 x 1061, full home block, 2026-12-22 07:00 UTC)
- Drawn frames: about 16 fps (`getAverageFrameRate`), target 60. Look level changes almost
  nothing. The sky plug-in adds about 20 ms to the slow frames (p95 67 to 71 ms; without sky 49 to 51 ms).
- The main file holds 14,965 objects: 11,540 of them and 603 of the 615 lights are the 45 hidden
  insides. Streaming the insides (one or a few loaded) is also the first speed fix.

## Ring 2 build and grass blocks (2026-12-23)

The first full ring 2 build (`LL_RINGS=2 LL_STREAM=1 LL_JOIN=1`, 410 outsides, 411 insides):
- main file 1,093 MB (ring 1: 232 MB), 410 inside files 344 MB, 326 images 151 MB.
- Grass is most of the main file: 2,253 chunks, 18.2 M triangles (ring 1: 498 chunks, 3.5 M),
  all in memory, though `grass.frame` shows only the chunks within 20 m.
- So grass streams next, by block:

| Part | File | Loads | Unloads |
|---|---|---|---|
| Grass of one 64 m block (up to 16 chunks of 16 m) | `game/stream/gr_<i>_<j>.blend` | within 30 m of the block edge | past 45 m, at most 12 blocks |

- `build_stream.export_grass()` runs last (after the plug-ins), so the grass material in each
  file is the same as the one in the main file. Index pieces: `kind 'grass'`, `x`, `y` = block
  centre, `r` = half its diagonal (the plan measures to the block edge).
- The main file keeps the grass materials (fake user). After a load, `stream.py` maps the
  appended copies (`name.001`) of the index's `shared` materials back to the main file ones, so
  a block load compiles no new shader. Copies and images with 0 users go with the free jobs.
- `main.py`: a grass load or free calls `grass.reset()` (the chunk list is read again). Inside a
  building, the stream measures from its door, so the grass near the door stays loaded.
- `grass.py` (plants thread) does not change.

## Tests
- `game/test_cells.py`: cell keys, hysteresis (no load/unload flip at an edge), caps, home
  in the start set, inside drop never while inside.
- Cloud autoplay `LL_AUTOPLAY=walk`: walk a loop through 4 cells; report loads, frees, the
  worst frame (frame times are not right in the cloud) and errors.
- PC: the same walk with `LL_AUTOPLAY=walk`, frame times.
