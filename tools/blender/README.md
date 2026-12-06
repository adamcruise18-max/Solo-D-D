# Export to Blender

Adam (2026-12-06): "the game engine we are moving to will be blender. if we can start gathering and
consolidating files to be exported to Blender that would be helpful."

All 3D in the game is made by code (no model files). These tools write that code-made 3D as
**glTF binary (.glb)** files, which Blender opens with File > Import > glTF 2.0 (built in, no add-on).

    node tools/blender/export.mjs [--out DIR] [--cells all|N] [--quality low|fine]

Output (default `/mnt/project-files/blender/`, too big for git):

| Folder | What | One file per |
|---|---|---|
| `streets/` | ground, roads, walls, roofs, street props (cars, trash, barricades) from OpenStreetMap/Overture data | 256 m cell (`cell_<cx>_<cz>.glb`), placed at its real offset so cells line up |
| `items/` | every item model (`makeItemModel`) | item id |
| `props/` | furniture and room props (`makeProp`) | prop kind |
| `fixtures/` | shelves, counters, fridges (`makeFixture`) | fixture type |
| `manifest.json` | every file, source, triangle count, licence | |

## Rules for the files
- Units are metres. glTF is Y-up; Blender's importer turns it to Z-up by itself.
- Street cell `cx,cz` sits at x = cx*256, z = cz*256 (z points south). Home (Aloha) is cell 0,0.
- Colours are vertex colours (sRGB, `COLOR_0`) plus one base-colour material per part, so models
  look right in Blender's Material Preview. Canvas textures (signs, labels) are not exported yet.
- Street data licence: ODbL (© OpenStreetMap contributors, Overture). Keep `LICENSE.md` with the files.
- Props and items are the game's own code-made art: no outside licence.

## One .blend file

    blender -b -P tools/blender/assemble.py -- /mnt/project-files/blender out.blend [--preview out.png]

(or `python tools/blender/assemble.py IN OUT.blend` with the `bpy` 5.3 module). It imports every
.glb into collections **Streets** (cells at their real places), **Items**, **Props** and
**Fixtures** (in rows south-west of the map, 3 m apart). Material colour = base colour x vertex
colour, so Material Preview and Cycles show the game's colours. `--preview` renders one CPU
Cycles image of the home area (works with no GPU).

## Changes made for Blender (the game itself is unchanged)
- Street colours are written linear (glTF rule); the game arrays carry sRGB for Babylon.
- Colours are RGB only, so Blender keeps the materials opaque.
- Street parts have no custom normals (Blender makes flat normals and lights both sides).
- The game paints ground layers on one plane and hides the overlap with a depth offset; in the
  export each ground triangle is lifted by paint order (at most 3 cm a cell), or Blender shades
  the overlap black.
- Shared corners are merged (about 2.6x smaller files).

## Pictures of every asset

    python tools/blender/shots.py /mnt/project-files/blender OUT_DIR [--size 640] [--samples 32] [--only items/knife]

One CPU Cycles picture per item, prop and fixture, framed to its size, plus `shots.json` with
sizes. Review board (2026-12-06): https://claude.ai/artifact/M6My7eZnhdpLY5XC9YME82

## Not exported yet
Street wall and roof patterns, room shells (`shell3d`), rain and snow,
season changes (export uses `--season winter`), collision walls (doors are in `streets/doors.json`).

`tools/blender/glb.mjs` is a small glTF 2.0 writer with no dependencies (node only), tested in
`test/blender-glb.test.js`.
