# Library assets for Blender (Kenney models and Kenney-style builds)

Adam (2026-12-09): replace each asset on the review board with a like asset from the libraries he
gave (the Kenney packs). If there is no like asset, build one in the same style.

Result: all 160 review-board assets (92 items, 53 props, 15 fixtures) have a new `.glb` with the
same name as the old one.

- 45 use a Kenney model (CC0, see `KENNEY-LICENSE.txt`), alone or as a small group of Kenney parts.
- 115 are built in Blender from simple bevelled shapes in the Kenney style: low poly, flat warm
  colours, chunky shapes, made-up labels only.
- `manifest.json` lists each asset: source, licence, new size, old size, triangles, materials.

## Rules the scripts keep

- Units are metres. Origin at the bottom centre. Items and props face -Y in Blender (glTF +z);
  fixtures face +X (shelf stock faces +x), as the old exported assets do.
- Each asset is scaled to the old asset's size (`shots.json`). Fixtures fit the old size exactly
  (the quarter turn that stretches the model least); other assets match the largest dimension.
- No dirt or wear: the weathering pass adds that by location.

## Run (Blender 5.3, on Adam's PC)

    blender -b --factory-startup -P scripts/unpack.py              # Kenney zips -> asset_library/kenney
    blender -b --factory-startup -P scripts/build.py -- all        # or: kenney | built | <ids...>
    blender -b --factory-startup -P scripts/sheet.py -- OUT.png 8 LIST.txt   # picture grid

`lib.ROOT` is `C:\Users\adamc\OneDrive\Documents\Claude Blender\asset_library` (input `kenney/`,
`ref/shots.json`; output `out/<group>/<id>.glb`, `out/pictures/`, `out/manifest.json`).
The `.glb` files are in the project files (`blender/library/`), not in git.
