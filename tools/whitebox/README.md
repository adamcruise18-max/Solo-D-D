# White-box (grey blockout) of the areas that are not built

Adam (2026-12-11): "Could we white box the areas that aren't done yet?"

A white box is plain grey shapes that show size and place. It lets you walk and test an area
before the real art exists. Replace a white-box part when the real part is made.

    node tools/whitebox/whitebox.mjs [--out DIR]

Default output: `/mnt/project-files/blender/whitebox/` (too big for git). All files are `.glb`
(glTF 2.0), the same rules as `tools/blender/README.md`: metres, Y-up, x east, z south,
home (Aloha) at 0,0.

## What is not built, and what the white box gives

| Gap | White box | Files |
|---|---|---|
| Map from the 6 km square to the 15-mile (24.14 km) circle | Grey ground on the real hills, one square per 256 m cell, two grey tones like a checker board. Cells on the 15-mile edge are darker. The 576 built cells (cx, cz from -12 to 11) are left out. | `outer/chunk_<X>_<Z>.glb`, one per 2048 m chunk (8 x 8 cells), at its real place |
| Stores, clinics, fire stations and hospitals outside the 6 km square | One grey box per place in the 15-mile place list (`map-data/poi-15mi-97078.csv`, OpenStreetMap), at its real place. Box size = the room plan of its type (`buildInterior`) plus walls. Node name `poi_<type>_<name>`. | in the chunk file of the place |
| Room insides (`shell3d`, not exported) | One grey shell per place type from the game's own floor plan (`src/engine/interior.js`): floor, walls with the door gap, ceiling (own node, so you can hide it), fixtures as grey boxes. Door at x = 0, z = 0; the room goes to -z. | `rooms/<type>.glb` |
| | List of every file | `manifest.json` |

## Rules
- The ground follows the real hills, the same as the UPBGE world (`game/world/`): height =
  ground height (USGS 10 m DEM, `topo/portland-15mi-10m-16bit.png`) minus the home ground
  (`zero_m` in `game/world/spawn.json`, 59.97 m). One vertex every 64 m. Each place box stands
  on the lowest ground under it. Without the DEM file the ground is flat at height 0.
- The built cells use 1 m lidar, so at the edge of the 6 km square the two grounds can differ
  by a little.
- No roads or homes outside the 6 km square: that needs a street data download for the full
  15-mile area, which Adam must agree to first.
- No game rules change. The tool only reads `src/engine/interior.js` and `src/data/places.js`.
- The UPBGE files in `game/` belong to the "Plan the game rules in Blender" thread. This tool
  does not change them.
- Place data licence: ODbL (© OpenStreetMap contributors).

## One .blend file and pictures

    python tools/whitebox/assemble.py /mnt/project-files/blender/whitebox OUT.blend [--preview DIR]

(`bpy` 5.3 module, about 4 minutes.) Collections **Whitebox Outer** (chunks at their real places)
and **Whitebox Rooms** (one shell per type, in a row 300 m south of the 15-mile edge, 40 m apart).
`--preview` renders four CPU Cycles pictures: the whole map, one place box at eye height, the room
row and the supermarket from its door. Last run: `production/qa/evidence/whitebox/`.

## First run (2026-12-11)
480 chunks, 27,740 cells, 1,399 place boxes, 10 room shells; 6 MB of .glb; `whitebox.blend` 3.6 MB.
