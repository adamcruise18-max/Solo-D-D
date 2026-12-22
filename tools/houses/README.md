# House shells from DNA

Adam (2026-12-16): procedural houses with Architectural DNA (full spec in the project thread
"Fill buildings with assets from home outward"; plan `design/house-generation.md`). That thread
writes one DNA file per house, `game/interiors/dna/<door id>.json` (schema `house-dna/1`,
`design/house-dna-schema.md`), with the floor plan. This tool reads the `exterior` and `place`
blocks of those files and makes the outside of the house: walls with real openings, roof,
windows, doors, garage door, porch, chimney, dormers. No floor plans and no textures here (other
threads).

    node tools/houses/shell.mjs game/interiors/dna OUT_DIR [--cell CX_CZ | --ids id,id]
    python tools/houses/preview.py OUT_DIR game/world OUT_DIR/qa    (bpy 5.3, CPU Cycles)

One `.glb` per house, `OUT_DIR/<door id>.glb`, in the plan frame of the house, plus
`manifest.json`. Last full run: 44 houses of ring 1, 1.2 MB, in
`/mnt/project-files/blender/houses/ring1/` (with the QA pictures). `--cell` takes the door ids of
`game/interiors/cells/<CX_CZ>.json` (one ring 2 batch of the interiors thread). Ring 2 shells:
`/mnt/project-files/blender/houses/ring2/<CX_CZ>/` per batch and `ring2/nonhouse/`.

## Frame
Metres, glTF Y-up. Plan frame = the interiors frame: front door at x 0, z 0, the house toward -z.
The `place` block puts it on the map (x east, z south):

    world_x = place.x + x cos(yaw) - z sin(yaw)
    world_z = place.z + x sin(yaw) + z cos(yaw)        (yaw = place.yaw_deg, `planToWorld()`)
    world_y = place.ground_y + local y

In Blender (Z up, Y north) the same is `Translation(x, -z, ground_y) @ Rotation(-yaw, Z)`
(see `preview.py`).

## Ground
The DNA files send `place.ground_y: null`. The tool reads the ground from the USGS 1 m lidar of
the 6 km area (3 x 3 m mean, minus `zero_m`, as `game/world`), else the 10 m DEM of the 15 miles.
- `ground_y` = ground 0.9 m in front of the front door. The manifest writes it into `place`.
- `low` = lowest ground under a footprint corner minus `ground_y` (0 or less). The foundation,
  porch, steps and chimney go down to `low - 0.3`, so no gap shows on a slope.

## The `exterior` block (house-dna/1)

| Field | Meaning |
|---|---|
| `footprint` | Outer wall line `[[x, z], ...]` (CCW in the plan frame; either winding works). |
| `stories`, `floor_h`, `foundation_h`, `split_level` | Floors, floor height (default 2.7 m), floor above ground (default 0.45 m). `split_level` is read by the interiors thread only. |
| `roof` | `type` gable, hip, flat, shed, gambrel, mansard, cross_gable, cross_hip; `pitch_deg`; `ridge_deg` (0 = ridge along local x); `overhang_m`; `parts` (one roof per wing: `{rect: [x1, z1, x2, z2]` or `footprint, type, ridge_deg}`). Each part covers the box of its rect turned to its ridge. A wing ridge that meets a bigger roof runs on into it (no gap). `material`, `colour`: textures thread. |
| `windows` | `{wall, at, floor, w, h, sill, style}`. `wall` = edge i of the footprint; `at` = metres along the edge to the centre. Bars (windows wider than 0.5 m): single_hung, double_hung = level bar at mid height; slider, casement = upright bar in the middle; picture, clerestory = no bar. |
| `doors` | `{wall, at, w, h, kind}`: front, back, patio = door holes at floor level; garage = garage door at ground level. |
| `garage` | `{type, bays, rect, door}` or null. The tool uses the doors of kind garage; `garage.door` only when there is none. |
| `porch` | `{wall, from, to, depth, roof, steps}` or null. `roof: true` = shed roof on posts, `false` = open deck. |
| `chimney` | `{x, z, w, d, above_roof, room}` or null. Top = highest roof point over the chimney + `above_roof`. |
| `dormers` | `[{wall, at, w}]` on the roof slope above that wall. Skipped if the roof is too low (< 0.8 m). |

Wall numbers count the edges of `footprint` as given: edge i runs from footprint[i] to
footprint[i+1] (the last edge closes the ring). The tool finds the outside of each edge itself.
A door with no porch in front of it gets a small landing and steps. Garage doors get none.

## Non-house buildings (ring 2)

Ring 2 has shops, civic buildings and a school (map kinds). Their `exterior` block has the same
shape as a house, with these optional fields (agreed with the textures thread 2026-12-22):

| Field | Meaning |
|---|---|
| `use` | shop, office, civic, school or portable. No change to the shape; the manifest writes it, and the textures thread picks materials from it. |
| `roof.parapet_m` | Set (0 or more) = the flat roof follows the real footprint, not the box of it: one slab, top at the wall top. The walls go up `parapet_m` more, with an inner face and a cap (`trim`). |
| window `style: "storefront"` | Glass in the whole hole (sill usually 0.3 m), upright mullions (`trim`) at most 1.6 m apart, and a level bar at 2.2 m above the sill when the hole is higher than 2.8 m. No sill ledge. |
| door `kind` | `double`: two leaves (`door`) with a bar between them. `glass`: a glass leaf (`glass`) in a frame (`trim`). `service`: a plain leaf (`door`). `rollup`: like a garage door (`garage_door`, from the ground up, slats every 0.3 m). |
| `sign` | `{wall, from, to, y, h}` or a list: a blank band (`sign`), 0.12 m out from the wall. No names or logos here. |
| `awning` | `{wall, from, to, y, depth}` or a list: a slope (`awning`) from the wall at height `y` down 0.4 m to `depth` out, with a 0.25 m front drop. |
| `annexes` | A list of more blocks of the same shape (`footprint`, `stories`, `floor_h`, `foundation_h`, `roof`, `windows`, `doors`, `sign`, `awning`) in the same plan frame, built into the same file. Only the school (two map parts, one id) has one. |

The outside blocks of the 13 non-house buildings of ring 2 come from the map, not from the
interiors thread: `tools/houses/outside.mjs` writes `game/interiors/outside/<door id>.json`
(this thread owns those files; the interiors thread fits its floor plans to them). The main door
is the first door record of the id in `game/interiors/order.json`; it is the plan origin.

## Outside files from the map: `tools/houses/outside.mjs`

    node tools/houses/outside.mjs [--ring 2] [OUT_DIR]     (default OUT_DIR game/interiors/outside)

For every building id of the ring whose map kind is not a house (or shed), one file
`<door id>.json`: `{schema: "outside/1", id, place, exterior, source}`. No random numbers.

- Map data: the building records of `docs/data/streets/<cx>_<cz>.json` with that id
  (`[kind, roofType, h dm, rise dm, wall colour, roof colour, footprint dm, box, placeId, name, id]`,
  cell-local; box = `[cx, cz, half long, half short, angle x 1000]`) and the door records of
  `game/interiors/order.json` (world metres, outward normal).
- `use`: commercial -> shop (under 600 m2) or office; school -> school, or portable under 150 m2;
  civic -> civic; industrial -> office.
- Plan frame: the main door (first door record of the id) moves onto the nearest wall of the
  nearest record; that point is `place` and the plan origin, and the outward normal of that wall
  is plan +z. That record is the main block; the other records of the id are `annexes`.
- Heights (as the street builder): flat roof (roofType 0 or no rise): the parapet top is the map
  height h; parapet 0.6 m. Gable (1) or hip (2): eave = h - rise, pitch = atan(rise / half short
  side of the box), ridge along the long side of the box, overhang 0.3 m. `foundation_h` 0.15
  (portable 0.6). Stories: the wall height / 3.6 m (flat) or / 3.0 m (pitched), rounded, at least 1;
  `floor_h` = wall height / stories.
- Doors: every door record goes onto its nearest wall (`map`: its number among the door records
  of the id). Main door: shop `glass` 1.0 m; office, civic, school `double` 1.8 m; portable
  `service` 0.9 m. Other map doors: `double` 1.8 m. A shop also gets a `service` door 0.9 m in
  the middle of its longest back wall (outward normal against the front, at least 2 m long).
- Windows (every storey; 0.6 m from wall ends and 0.4 m from doors; none on walls shorter than
  the size below; none where the point 0.5 m out from the wall is inside another block of the
  building, so no window looks into the wing next to it; none where the building is thinner than
  1.3 m behind the window (the point 1.3 m in from the wall is in no block), so no window looks
  into a part too thin for a room, for example the 0.8 m tail of civic `d31774cd9243`):
  - shop: the ground floor of the front wall is storefront between the doors (sill 0.3 m, height
    up to 3 m); upper floors of the front 1.2 x 1.4 m every 3 m; no windows on other walls.
  - office: picture 1.8 x 1.5 m, sill 0.9 m, every 3.5 m, walls 4 m or longer.
  - civic: picture 1.0 m wide, up to 2.4 m high, sill 0.9 m, every 3.5 m, walls 4 m or longer.
  - school: slider 2.4 x 1.5 m, sill 0.9 m, every 4.5 m, walls 6 m or longer.
  - portable: slider 1.2 x 1.0 m, sill 1.0 m, two on each wall 6 m or longer.
- Sign (blank): shop and office over the front, 0.5 m from the ends, 0.6 m high, above the
  storefront or the door; civic and school 4 m wide over the main door. Awning: shop, over the
  main door, 2.4 m wide, 1.2 m deep, 0.7 m above the door.
- `source`: cell, record numbers, map kind, h, rise, roof type (for checks).
- A building inside another one: when every corner of a building's footprint is inside the
  footprint of another non-house building of the ring (or within 0.1 m of its edge), the map has
  a part of the bigger building (ring 2: civic `ffb83588570c`, 59 m2, inside civic
  `d31774cd9243`; its door is inside the big building). It gets no shell: its file is
  `{"schema": "outside/1", "id", "part_of": <id of the bigger building>, "source"}` with no
  `exterior`, and the bigger building does not change. `partOf(list)` finds these.

## Mesh names (for the textures thread)
`foundation`, `walls`, `roof`, `trim` (window and door frames, bars, fascia, mullions, parapet
caps), `glass`, `door`, `garage_door`, `porch`, `chimney`, and for non-house buildings `sign` and
`awning`. Plain colours only.

## Checks
`node --test test/houses-shell.test.js` (fixtures in `test/fixtures/houses/`, one is a copy of a
real DNA file, so the test does not change when the interiors thread makes new files):
- Openings are real holes: a ray through the centre of each window and door meets no wall.
- Walls face out, roofs face up.
- The roof covers the footprint plus the overhang; ridge height = eave + half span x tan(pitch).
- The chimney top is above the roof where it stands.
- Every roof type makes a closed top (no gaps between slopes at the ridge).
- Plan to world: yaw 90 turns plan -z to world +x. Real file: rect parts, garage door at y 0,
  foundation down to `low - 0.3`.

`preview.py` QA pictures: `-top.png` (street buildings of `game/world` in red under the shells:
red that shows = a shell does not cover the real footprint, or the old street roof is higher)
and `-street1.png`, `-street2.png` (eye views without the street buildings; with `--grade` the
street buildings that stay show in their own colours, so their copings and chimneys do not seem
to float).
`--each` gives a top view and an eye view of every shell. `--grade DNA_DIR` first runs all ground
steps for the shells (`shell_ground()` in `game/build_ground.py`, spec `design/world-ground.md`: old
street buildings under them and in front of their doors, props in them, parts of the old buildings
that went, the grade, props down with the cut), and prints the highest ground under each
block, from the floor, before and after. `--only id,id` limits the views (all shells are placed and graded). An eye view takes the first of six spots with nothing in the way to the door.
