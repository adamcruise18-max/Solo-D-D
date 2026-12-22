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

## Cut props and old houses: `clear(objs, polys, keep=None, prefix='props', pad=0.0, long_m='auto', meet=False)`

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
- Long low props (fences, rails, low walls): an island that does not go whole, is longer than
  `long_m` in plan (x or z extent) and at most 2.5 m tall loses only its faces whose centre (mean of
  its corners) is in a polygon or within `pad`, and not where `keep` is true at that centre. So an
  old fence that runs past many yards ends at the lot edge. A tall wide crown over a lot is not cut.
  Some old rails are one face 12 to 20 m long, so first `clear()` splits the edges longer than 1 m
  of these islands (only faces near a polygon) into pieces of at most 1 m: the rail ends within
  0.5 m of the lot edge.
  `long_m='auto'` (default) is 8 m for the prefix `props` and off for other prefixes (old house
  walls go whole or stay).
- `polys`: polygons `[(x, z), ...]` in game metres (x east, z south). `keep`: for example "on a
  road or walk", so cars and street furniture stay.
- Returns `{'islands': n, 'faces': n}` (what was taken out; a long island cut in part counts as one).

Uses:
- Yards: `clear(objs, lots, keep=on_road)`, lots from `lot_polygon(place, lot)` (the lot box of
  `game/landscape.py`, `yard()['lot']`: x0, x1, z0, z1 in the house plan frame).
- Old street houses under the new shells: `clear(objs, footprints, prefix=OLD_HOUSES, pad=1.0)`
  (`OLD_HOUSES` = wallsHouse, wallsPlain, wallsShop, roofs; pad for the roof overhang), with
  footprints from `plan_polygon(place, dna['exterior']['footprint'])`. Other buildings stay.
- `plan_polygon(place, pts)`: house plan points to world (formula: `tools/houses/README.md`).
- Old buildings in front of a door: `clear(objs, zones, prefix=OLD_HOUSES, meet=True)` with
  `zones` from `door_zones(place, exterior)` (below).

### Old buildings in front of doors: `door_zones(place, exterior, depth=1.5, side=0.3)`

The map has sheds and garages that stand close to a house. Some stand in front of a door of the
new shell (ring 2: 4 doors, a shed 0.9 to 1.4 m in front; the porch landing is 1.0 m deep), so
the player cannot walk out and the landing goes into the shed.

- `door_zones()` gives one rectangle in world x, z for every door of the shell (main block and
  annexes, doors of all kinds, and the `garage` door when there is no door of kind `garage`): the
  door width plus `side` on each end, from the wall out to `depth` metres (outward = away from
  the footprint).
- `meet=True` in `clear()`: an island goes when its base (the convex hull of its base corners in
  plan) overlaps a polygon of `polys` by more than 1 cm; `pad` and the mean and corner rules are
  not used. So a shed goes when any part of it is in a zone, also when its corners are outside.
- Only for `OLD_HOUSES`. Other shells are not cut: a shell door that faces another shell is a
  fault of the house plan (interiors thread), not of the ground.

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

## Drop the old street trees: `drop_trees(objs, trees, prefix='props')`

The plants thread puts new tree models on the street tree points (all trees, not only in the
yards). This step takes the old tree parts out of the cell props, so no new cell export is
necessary.

- `tree_points(cells, streets=None)` -> `[(kind, x, z, h)]` in game world metres, from key `t`
  of `docs/data/streets/<cx>_<cz>.json`: `[kind, x, z, h]` in decimetres, local to the cell
  (cell origin at cx * 256, cz * 256 m). Kind 0 = broadleaf (bare in winter), 1 = fir. A cell
  with no file gives no points.
- For each tree point (h = tree height), an island of a `props` object is a tree part when:
  - centre part: the plan mean of its face corners is 0.15 m or less from the point, and its
    plan size is 0.7 h + 1 m or less (trunk, root flare, crown, fir cones: all are made round
    the point, so the mean is on the point). Not the base: the drape moves big parts (over 8 m)
    per corner, so the base ring of a big fir cone on a slope is not level. y0 = the lowest
    corner of the centre parts;
  - off-centre part: its base mean is 0.45 h + 1 m or less from the point, it has 16 triangles
    (branch or twig: three.js CylinderGeometry with 4 sides) or 20 triangles (crown lobe:
    IcosahedronGeometry(1, 0)), and its lowest corner is 0.2 h or more above y0.
- A point with no centre part (for example a tree that the yard step cut) is left out.
- Other props near trees stay: lamp heads, cars, fences, bins, posts at ground level. On cell
  1,-1, four small props (posts and boxes) stand 0.2 to 0.6 m from tree points; they stay.
- Cell 0,0 (winter look): 70 tree points, 602 islands go (70 trunks, 112 fir cones, 420
  branches and twigs), and no island of another colour goes. The 9 home cells: 603 points,
  5,073 islands (11 per broadleaf, 5 per fir), no tree colour left.
- Returns `{'islands', 'faces'}`. The new trees at the points inside the 44 lots are not
  necessary: the yards have their own trees.

## Grade the ground under buildings: `grade(objs, buildings, apron=4.0, bank=0.5)`

The shells stand at the ground of their main door (`place.ground_y`). On a slope the ground can
be higher than the floor: two ring 1 houses by up to 0.12 m, the ring 2 school by up to 3 m. Then
the ground shows through the floor. This step cuts the ground down; it never fills.

- `buildings`: `[(polygon, floor_y)]` in game world metres: the plan footprint of each block
  (`plan_polygon(place, footprint)`, annexes too) and `place.ground_y + foundation_h`.
- For every corner of the `ground` objects, d = plan distance to the polygon (0 inside).
  cap = floor_y - 0.2 for d up to `apron` (4 m = one step of the drape grid, so no ground
  triangle that crosses a wall rises over the floor), then + `bank` x (d - apron) (a 1:2 bank).
  The lowest cap of all buildings counts.
- Every corner moves down by the cut of the base under it: the height of the lowest ground face
  at its x, z (the grass base) minus the cap, if that is more than 0. So the layers of roads,
  walks and lawns keep their small lift over the base (no z-fight), also where their corners are
  not over base corners. `lowest_under(points, triangles)` finds that height. Without faces
  (`grade_heights(..., base=None)`), corners at the same x, z (within 1 cm) share the lowest one.
- Returns `{'corners': n moved, 'max_cut': m}`. Run it before the yards: the yards follow the
  ground mesh.
- `building_sites(place, exterior)` gives the list for one shell: the main block and each annex
  (an annex with no `foundation_h` takes the one of the main block; default 0.45 m).

## Windows on old street houses: `old_windows(objs, prefix='props')`

The old street houses (the home, and houses that no shell has replaced yet) had their windows
painted on the wall texture of the web game (`src/render/streets/textures.js`, one window per
3 m tile). The Blender cells do not carry that texture, so only the sills (props islands from
`buildingFine`, 1.4 m by 0.1 m by 0.06 m) show: a sill with no window. This step puts the
window of the old texture back over every sill, as faces of the same props object:

- Sill: an island of 6 corners in 4 triangles (or 2 quads), 1.3 to 1.5 m long, at most 0.15 m
  deep and 0.1 m tall. Its back edge (the 2 corners of the top face that the front face does not
  share) is on the wall; the front edge gives the outward normal.
- Window over the sill top (y): frame 1.31 m wide, y to y + 1.10, 5 mm out from the wall, colour
  `#fbf8f0`; glass 1.125 m wide, y + 0.09 to y + 1.01, 10 mm out, colour `#3c4a55`; a centre
  bar 0.07 m wide over the glass, 15 mm out, frame colour. Sizes from the old texture (128 px =
  3 m wide, 2.8 m tall).
- The new faces join the sill's object, so `clear()` takes them with the sill (lots, footprints).
- Run it once, before the clear steps. Returns `{'windows': n}`.

The DNA shells are not affected: every shell window has its hole, glass, frame and sill
(checked on 4,278 windows of ring 1, ring 2 and the non-house buildings: none above the wall
top, off the wall or over another opening).

## All ground steps for a list of shells: `shell_ground(objs, shells)`

One call for a build that places shells (ring 1, ring 2, non-house), in this order:

1. `clear(objs, footprints, prefix=OLD_HOUSES, pad=1.0)`: old street buildings under the shells.
2. `clear(objs, door_zones, prefix=OLD_HOUSES, meet=True)`: old buildings in front of their doors.
3. `clear(objs, footprints, pad=0.5)`: props in the footprints (long low props cut at the edge).
4. `clear(objs, outlines, pad=0.7, long_m=None)`: the parts of the old buildings that went in steps
   1 and 2 (`outlines` = the plan convex hull of each island taken there): roof copings, chimneys,
   awnings, door frames, steps and lamps of the street builder are props, so without this step
   they stay in the air where the old building stood (all shells: 57 such parts). A prop whose
   base mean is within 0.5 m of an old building that stays (the coping of a shed next door) stays.
5. `grade(ground objects, building_sites)`: ground under the floors.
6. `sink(objs, before, after, prefix=('props',) + OLD_HOUSES)`: every island that stays goes down by
   the cut of the ground under the mean of its base (lowest face over that point, before minus
   after; `before` and `after` are the ground triangles). So benches, racks, cars, trunks with
   their crowns and old sheds on cut ground stay on the ground (before this step: 11 props near
   the school floated up to 1.15 m). Islands longer than 10 m in plan do not move (wires, long
   fences).

- `objs`: the world cell objects (`ground*`, `props*`, `walls*`, `roofs*`). `shells`: a list of
  `(place, exterior)` (DNA or outside file `exterior`; files with `part_of` have no shell).
- Returns `{'old': .., 'doors': .., 'props': .., 'parts': .., 'grade': .., 'sink': ..}` (the results of the steps;
  `sink`: `{'islands': n, 'max': m}`).
- `clear(..., taken=list)` adds the plan convex hull of every island it takes to the list.
- Call `old_windows(objs)` once before it (one time only: it adds windows each time), and yards
  (lot props with `keep=on_road`, plants) after it.

## Not done
- Water, track, sand and road paint keep their vertex colours (no library set).
- Season: only the `grass` argument. Snow and growth of the street look stay as they are.
- Props outside the 44 lots stay. Old street houses outside ring 1 keep their walls and details.
- Ring 2: the same steps work for any shell list (`preview.py --grade` runs clear and grade for a
  shell folder). The home block build calls them for ring 1 only; the plants thread puts new trees
  on the old tree points, so it must skip points in building footprints too.
- The grade cuts the hill. A house on a steep lot does not get a raised floor with steps (real
  houses often do). Largest cut in ring 2 so far: the school, 3.06 m.

## QA
`tools/ground/qa.py` builds the yard scene of `tools/outdoor/yard_build.py`, then runs both
steps and renders the same views. Pictures: `production/qa/evidence/ground/`.
`tools/houses/preview.py SHELLS game/world OUT --grade DNA_DIR --each` shows the grade on any
shell list. Pictures of ring 2: `production/qa/evidence/ring2/`.
