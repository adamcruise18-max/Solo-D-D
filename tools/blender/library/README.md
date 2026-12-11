# Library assets for Blender (Kenney models and Kenney-style builds)

Adam (2026-12-09): replace each asset on the review board with a like asset from the libraries he
gave (the Kenney packs). If there is no like asset, build one in the same style.

Result: all 160 review-board assets (92 items, 53 props, 15 fixtures) have a new `.glb` with the
same name as the old one (renamed to normal names in the real-life pass, below).

- 45 use a Kenney model (CC0, see `KENNEY-LICENSE.txt`), alone or as a small group of Kenney parts.
- 115 are built in Blender from simple bevelled shapes in the Kenney style: low poly, flat warm
  colours, chunky shapes, made-up labels only.
- `manifest.json` lists each asset: source, licence, new size, old size, triangles, materials.

## Real-life pass and normal names (2026-12-11)

Adam: compare each asset to its real-life object, run a quality pass, and use normal names.

- `scripts/realref.py` gives each asset its normal name and, where the old game size was off, its
  real-life size (typical US retail product). Models fit that real size.
- Files now have normal names: `bleach-jug.glb`, `oral-rehydration-salts.glb`, `soda-bottle-2-liter.glb`.
  The Blender object has the same name with capitals and spaces ("Bleach jug"). `manifest.json` maps the
  game id to the file (`id`, `name`, `file`, `real_size_m`, `real_note`).
- `scripts/specs_real.py` rebuilds the assets that were not the real object (for example the soda was a can,
  the game item is a 2 L bottle; the water was a small bottle, the game item is a 1 gal jug).
- Smoother shapes: more sides on round parts, two-step bevels on boxes.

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
