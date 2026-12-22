# Playable home block (Adam, 2026-12-22)

Goal: in the UPBGE game you walk out of home, go into each of the 44 ring 1 houses, search the
rooms and save. All the new parts are joined in one scene: house shells (PR 88), materials and
yards (PR 89), ground textures and yard clean-up (white-box thread), floor plans and furniture
(interiors thread), library models (asset thread). Engine thread owns the join.

## What the player sees
1. Outside: the 44 houses have their DNA shells, real materials and yards. The old box houses
   and the old street props in those lots are gone. Home keeps its old box for now.
2. E at a ring 0 or ring 1 door: you stand inside the furnished building (built 50 m or more
   under its door, as `game/interiors.py`). Other doors keep the grey room of PR 80.
3. Inside, the HUD shows `E  Search the <room>` in a room that is not searched yet. E searches
   it (rules `act('action', 'room', i)`). Found items go to "Items you found here" (Tab).
4. E at the inside door: back out on the street. F5 saves; a save made inside loads inside.

## Build (game/make_blend.py, at build time, never at runtime)
- `game/homeblock.py` (pure, tested): the house list, the interior origins (no two interiors
  touch), the room under the player, the lots for the clean-up.
- `game/build_homeblock.py` (bpy): shells + `build_exterior.apply` + yards (`build_yard`),
  `build_ground.texture` / `build_ground.clear` (white-box thread), interiors
  (`build_interior.build` with one shared model library). Each interior is one collection
  named `Interior <key>`; its lights are named `<collection>_light<i>`.
- Files from outside git (shells, plants, textures, models) are found by env vars or
  `/mnt/project-files/blender`: `LL_HOUSES`, `LL_PLANTS`, `LL_TEXTURES`, `LL_ASSETS`.
  A missing folder skips that part with a line in the build log (the game still runs).

## Runtime (game/main.py)
- At start every prebuilt interior is hidden (objects and lights). On E: show that interior,
  move the player to its start. On leave: hide it again. No bpy data is removed at runtime.
- `homeblock.room_at(layout, origin, x, y)` gives the room; its name (or its index when the
  layout has no names) gives the rules room index.

## Plug-in modules (sky and render look threads)
`make_blend.py` and `main.py` call optional modules `game/sky.py` and `game/look.py`:
- `build(scene)` at build time, after the world, the `Sun` light, the `Sky` world and the player
  exist, before the save.
- `frame(scene, view, inside)` every logic tick at runtime. `view` = rules view (clock, weather),
  `inside` = the door id of the building you are in, or None.
A missing module or function is skipped. An error is printed once, then that module is off.

## Interface from the interiors thread (PR 90)
`game/interiors/houses/<door id>.json` (DNA plans, one or two floors, stairs) and `home.json`:
`rooms[i].label` is a name from the house DNA `search_rooms`; rooms have `floor`, `y`, `h`,
`area`. Build with `build_interior.build(here, door_id=..., origin=..., library=...)`.
Player capsule: radius 0.3 (some inside doors are 0.7 m wide), step height 0.25 m (risers are
0.18 m, the last one up to 0.19 m).

## Tests and checks
- `game/test_homeblock.py`: house list, origins do not overlap, room_at, rules index by name.
- bpy check in the cloud (bpy 5.3): build the block without the game parts, count objects,
  render one picture outside and one inside (CPU Cycles) to `production/qa/evidence/homeblock/`.
- PC speed test (one turn on Adam's PC, grouped): build time, fps at home, on the street in
  front of 5 houses, inside 3 houses, and the time to go in and out. Target 60 fps outside at
  1080p, no frame over 50 ms on E.

## Steps
1. This plan, the plug-in hooks, `homeblock.py` + tests.
2. `build_homeblock.py` + cloud bpy check.
3. main.py: prebuilt interiors, search in rooms, save inside.
4. Files on the PC, then the PC speed test. Fix what it finds.
5. PR.
