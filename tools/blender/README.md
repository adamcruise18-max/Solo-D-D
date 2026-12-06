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

`tools/blender/glb.mjs` is a small glTF 2.0 writer with no dependencies (node only), tested in
`test/blender-glb.test.js`.
