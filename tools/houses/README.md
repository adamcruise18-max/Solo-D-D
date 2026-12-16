# House shells from DNA

Adam (2026-12-16): procedural houses with Architectural DNA (full spec in the project thread
"Fill buildings with assets from home outward"; plan `design/house-generation.md`). That thread
writes one DNA file per house, `game/interiors/dna/<door id>.json`, with the floor plan. This tool
reads the `exterior` block of those files and makes the outside of the house: walls with real
openings, roof, windows, doors, garage door, porch, chimney, dormers. No floor plans and no
textures here (other threads).

    node tools/houses/shell.mjs DNA_DIR OUT_DIR

One `.glb` per house, `OUT_DIR/<door id>.glb`, in the house's local frame, plus `manifest.json`
with each house's `world` block (door point, outward normal, ground height; formula in
`design/house-dna-schema.md`, `planToWorld()` here) or `place`, so the game or Blender puts it on
the map.

## Frame
Metres, glTF Y-up. Local frame of the house = the interiors frame: front door at x 0, z 0, the
house toward -z. `place.yaw_deg` turns it onto the map.

## The `exterior` block (agreed with the interiors thread)

| Field | Meaning |
|---|---|
| `footprint` | Outer wall line `[[x, z], ...]`, either winding. |
| `stories`, `floor_h`, `foundation_h` | Number of floors, floor height (default 2.7 m), foundation above ground (default 0.45 m). |
| `roof` | `type` gable, hip, flat, shed, gambrel, mansard, cross_gable, cross_hip; `pitch_deg`; `ridge_deg` (0 = ridge along local x); `overhang_m`; optional `parts` (one roof per wing: `{footprint, type, pitch_deg, ridge_deg}`). Each roof part covers the box of its footprint turned to the ridge direction. Without `parts`, cross_gable and cross_hip are made as gable and hip on the whole footprint (the interiors thread sends `parts` for wings). |
| `windows` | `{wall, at, floor, w, h, sill, style}`. `wall` = edge i (footprint[i] to footprint[i+1]) of the ordered footprint; `at` = metres along the edge to the centre. Styles: double_hung, picture, slider, casement, bay, small_high. |
| `doors` | `{wall, at, w, h, kind}` (front, side, rear, patio). |
| `garage` | `{wall, at, w, h, doors}` or null. |
| `porch` | `{wall, from, to, depth, roof, steps}` or null. Roof: shed, gable or none. |
| `chimney` | `{x, z, w, d, above_roof}` or null. |
| `dormers` | `[{wall, at, w, type}]`, gable or shed, on the roof slope above that wall. |

Wall numbers count the edges of `footprint` as given: edge i runs from footprint[i] to
footprint[i+1] (the last edge closes the ring). The tool finds the outside of each edge itself.
A door with no porch in front of it gets a small landing and steps (the floor is
`foundation_h` above the ground).

## Mesh names (for the textures thread)
`foundation`, `walls`, `roof`, `trim` (window and door frames, fascia), `glass`, `door`,
`garage_door`, `porch`, `chimney`. Plain colours only.

## Checks (`test/houses-shell.test.js`)
- Openings are real holes: a ray through the centre of each window and door meets no wall.
- Walls face out, roofs face up.
- The roof covers the footprint plus the overhang; ridge height = eave + half span x tan(pitch).
- The chimney top is above the roof where it stands.
- Every roof type makes a closed top (no gaps between slopes at the ridge).
