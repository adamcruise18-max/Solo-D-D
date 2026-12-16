# House DNA file: schema `house-dna/1`

Plan: `design/house-generation.md`. One file per house: `game/interiors/dna/<door id>.json`.
Made by `tools/interiors/dna.mjs` (this thread). Read by: interiors (this thread), building
shells (white-box thread), materials and colours (textures thread), landscaping (outdoor thread),
rules room list (engine thread, Phase 2). Neighbourhoods: `game/interiors/dna/neighbourhoods.json`.

Rules for readers
- Units: metres, degrees for angles, colours as `#rrggbb` (sRGB).
- Do not change a file by hand: run the tool. The same input gives the same file (seeded).
- Unknown fields: ignore them. A new field does not raise the version; a changed meaning does.
- Every `arch` choice has a line in `reasons` that says why.

## Frames

**Plan frame** (all `plan`, `footprint`, `windows`, `entrance`, `garage` coordinates): the front
door is at x = 0, z = 0, the house goes to -z, x is across, y is up. The same frame as
`game/interiors/*.json`.

**Plan to world** (street cells, x east, z south): with the door point `world.door` = (dx, dz)
and the outward wall normal `world.normal` = (nx, nz):

    world_x = dx + x * nz + z * nx
    world_z = dz - x * nx + z * nz

(Plan +z is the outward normal; plan +x is (nz, -nx). Same handedness, no mirror.)
Blender (Z up): X = world_x, Y = -world_z, Z = y + ground height.

## Fields

```jsonc
{
  "schema": "house-dna/1",
  "id": "8b81858d76bc",              // door id (doors.json); the rules key is "b:" + id
  "building": "8b81858d76bc",        // street-cell building id (sid)
  "cell": "0,0",
  "seed": 2771633105,                // hash("house:" + id); attempt is added on regeneration
  "attempt": 0,
  "world": { "ref": "portland-metro/1", "door": [17.15, 1.338], "normal": [-1.0, -0.013], "ground_m": 0.0 },
  "neighbourhood": "nb:0,0:sw-191st-court",   // key in neighbourhoods.json
  "property": {
    "lot": { "w": 18.0, "d": 30.0 },          // plan frame, estimated from neighbours
    "slope_pct": 2.1, "street_side": "front", "driveway_side": "left"
  },
  "arch": {
    "style": "ranch",                 // one of the styles in src/data/housegen.js
    "era": { "built": 1974, "period": "1965-1980", "source": "inferred" },   // "taxlot" when real
    "size_class": "medium",           // small | medium | large | luxury
    "floor_area_m2": 142.0, "stories": 1, "split_level": false,
    "footprint": {
      "shape": "L",                   // rect | L | T | U | irregular
      "poly": [[-6.1, 0], [6.4, 0], [6.4, -9.8], [-6.1, -9.8]],   // plan frame, outer wall line
      "main": [-6.1, -9.8, 6.4, 0],   // [x1, z1, x2, z2] largest rectangle
      "wings": [[6.4, -6.5, 12.5, 0]]
    },
    "roof": { "type": "gable", "pitch_deg": 24, "ridge": "x", "overhang_m": 0.45,
              "material": "asphalt_shingle", "colour": "#4a4a48",
              "dormers": 0, "chimney": [2.0, -5.0], "skylights": 0, "gutters": true, "solar": false },
    "symmetry": "asymmetric",         // symmetric | near | asymmetric
    "materials": { "primary": "wood_lap_siding", "secondary": "brick_veneer", "accent": null },
    "colours": { "family": "earth", "wall": "#8c7b63", "trim": "#e8e2d4", "door": "#5a2e24", "secondary": "#7a4a3a" },
    "windows": { "style": "slider", "frame": "aluminium", "shutters": false },
    "entrance": { "x": 0, "z": 0, "w": 0.9, "door_style": "six_panel", "covered": true,
                  "steps": 1, "porch": [-1.2, 0, 1.2, 1.4] },          // porch rect or null
    "garage": { "type": "attached", "bays": 2, "rect": [6.4, -6.5, 12.5, 0], "door_wall": "front" },  // type: attached | detached | carport | none
    "decoration": 0.3,                // 0 plain .. 1 ornate
    "renovations": [ { "year": 1998, "what": "windows", "to": "vinyl" } ],
    "condition": { "maintenance": 0.6, "weathering": 0.4 },   // independent of value
    "value": "middle",                // economical | working | middle | upper_middle | luxury
    "landscape": { "lawn": "front_back", "trees": 2, "shrubs": 5, "beds": 1,
                   "fence": "back", "driveway": "concrete", "path": "front" },
    "reasons": { "style": "1965-1980 subdivision: ranch 45 %", "garage": "...", "roof": "..." }
  },
  "plan": {
    "floors": [ {
      "level": 0, "y": 0.0, "h": 2.44,
      "rooms": [ { "id": "r0", "name": "living room", "kind": "living", "rect": [-6.1, -4.5, 0.2, 0] } ],
      "doors": [ { "a": "out", "b": "r0", "x": 0, "z": 0, "w": 0.9, "wall": "z" } ],  // wall: the wall runs along x ("z" const) or z
      "windows": [ { "room": "r0", "x": -3.0, "z": 0, "w": 1.8, "h": 1.2, "sill": 0.8, "kind": "picture", "wall": "z" } ]
    } ],
    "stairs": [ { "from": 0, "to": 1, "rect": [-1, -6, 0, -2.5] } ]
  },
  "search_rooms": ["kitchen", "living room", "bedroom", "bathroom", "bedroom 2", "garage"],
  "scores": { "max_similarity": 0.62, "nearest": [ { "id": "...", "score": 0.62 } ],
              "by_part": { "silhouette": 0.7, "roof": 0.5, "openings": 0.6, "details": 0.4,
                           "materials": 0.8, "proportions": 0.7, "colours": 0.3 } },
  "validation": { "ok": true, "errors": [], "repairs": ["moved door r3-r4 off a wall corner"] }
}
```

## Room kinds
`living, kitchen, dining, family, bedroom, bathroom, half_bath, laundry, hall, entry, closet,
garage, office, utility, storage, mudroom, stairs`. `name` is the player-facing name
("bedroom 2"); `kind` is what the code checks.

## Materials, roof and colours
Names are keys in `src/data/housegen.js` (`MATERIALS`, `ROOFS`, `COLOUR_FAMILIES`). The textures
thread maps each material key to a texture set; a key with no texture uses a plain colour.
