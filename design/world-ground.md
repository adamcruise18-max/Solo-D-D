# World ground textures and clear yards

Two gaps that the yards of the 44 ring 1 houses showed (textures thread, PR 89 QA):

1. The ground of the world cells (`game/world/cell_*.glb`) has only vertex colours. The yard lawn
   is a photo texture, so the edge of each lawn shows on the plain green ground.
2. The props mesh of the world cells has trees, bins and fences in the yards, and the leftovers of
   the old street houses (door frames, steps, porch lamps, chimneys, roof copings, window sills).
   These float when a scene hides the old walls and roofs to show the new house shells. A
   scene must also hide the old houses under the 44 shells only, not the other buildings.

Both steps run when a scene is built in Blender or UPBGE (`make_blend.py`, the yard QA). They
change no file in `game/world/`. Code: `game/groundlook.py` (pure, numpy) and
`game/build_ground.py` (bpy and bmesh, no `bpy.ops`). Tests: `python game/test_ground.py`.

## Ground textures: `texture(objs, grass='grass_winter', root=None)`

For every mesh object whose name starts with `ground`:

- Each face gets a surface from its vertex colour (mean of its corners, linear RGB): the nearest
  ground colour of the street builder (`C` in `src/render/streets/geometry.js`), if the distance
  is 0.06 or less. Else the face keeps the vertex-colour material.
- A surface with a library set gets that material. The materials are the yard materials
  (`build_yard.ground_mat`, names `yard_<key>`), so the world grass and the yard lawn are the
  same material.
- UVs: top view, 1 UV = 1 m in world metres (with the object transform: the cells other than
  0,0 sit at a 256 m offset), so the cells join with no seam. The material sets the tile size.

| Street colour | Surface | Contract key (`art/textures/dna-materials.json`) |
|---|---|---|
| ground, lawn, grass, pitch | grass | `grass` argument (default `grass_winter`) |
| scrub | scrub | `grass_overgrown` |
| wood | wood | `needles` (fir forest floor) |
| wetland | wetland | `moss_ground` |
| playground | playground | `bark_mulch` |
| dirt | dirt | `dirt_mud` |
| gravel | gravel | `gravel` |
| asphalt, asphaltMinor, parking | asphalt | `asphalt_road` |
| concrete, plaza, paved | concrete | `concrete_sidewalk` |
| sand, track, water, pool, stream, rail, white, line | (none) | keeps the vertex colour |

## Cut props and old houses: `clear(objs, polys, keep=None, prefix='props', pad=0.0)`

For every mesh object whose name starts with `prefix` (a string or a tuple):

- Islands: faces joined by shared corners (corners closer than 1 mm count as one). The street
  builder makes each part (a trunk, a crown cone, a branch, a tyre, a step, the walls of a house)
  as one island.
- Base of an island: its corners in the lowest 15 % of its height (at least 5 cm; the drape moves
  the corners of a big part one by one, so a big crown on a slope is not level). A crown cone or a
  branch has its base at the trunk, a chimney at its foot, a roof at its lowest eave, walls at their lowest foot.
  So all parts of a tree get the same answer, with no joining of islands (joining would join
  trees whose crowns touch, and fences that run past many yards).
- An island goes when the mean of its base, or more than half of its base corners, is inside a
  polygon of `polys` or within `pad` metres of it, and `keep(x, z)` is not true at the mean.
- `polys`: polygons `[(x, z), ...]` in game metres (x east, z south). `keep`: for example "on a
  road or walk", so cars and street furniture stay.
- Returns `{'islands': n, 'faces': n}` (what was taken out).

Uses:
- Yards: `clear(objs, lots, keep=on_road)`, lots from `lot_polygon(place, lot)` (the lot box of
  `game/landscape.py`, `yard()['lot']`: x0, x1, z0, z1 in the house plan frame).
- Old street houses under the new shells: `clear(objs, footprints, prefix=OLD_HOUSES, pad=1.0)`
  (`OLD_HOUSES` = wallsHouse, wallsPlain, wallsShop, roofs; pad for the roof overhang), with
  footprints from `plan_polygon(place, dna['exterior']['footprint'])`. Other buildings stay.
- `plan_polygon(place, pts)`: house plan points to world (formula: `tools/houses/README.md`).

## Grass map: `grass_map(ob, res=0.5)`

For the grass blades of the plants thread (`game/grass.py`). The cells draw the ground as
layers: a grass base under the whole cell (4 m grid), with lawns, parks, roads and walks on top
of it, a few cm higher. So a flag per face or per corner would put blades through the roads.
`grass_map` gives the top view instead:

- A grid over the object (default 0.5 m), rows along z, columns along x, in game world metres.
- Each grid point takes the highest face over it. A non-grass face wins a tie of less than 1 mm.
- `grass` (uint8): 1 where that face is grass or scrub (lawns, verges, parks, rough grass),
  0 on all other surfaces and where no face is. `y` (float32): the height of that face, NaN
  where no face is.
- Returns `{'x0', 'z0', 'res', 'grass', 'y'}`. `grass_at(m, x, z)` reads the grid (0 outside).

## Not done
- Water, track, sand and road paint keep their vertex colours (no library set).
- Season: only the `grass` argument. Snow and growth of the street look stay as they are.
- Props outside the 44 lots stay. Old street houses outside ring 1 keep their walls and details.

## QA
`tools/ground/qa.py` builds the yard scene of `tools/outdoor/yard_build.py`, then runs both
steps and renders the same views. Pictures: `production/qa/evidence/ground/`.
