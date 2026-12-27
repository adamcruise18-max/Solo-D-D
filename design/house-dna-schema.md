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

**Plan frame** (all `plan`, `exterior`, `footprint`, `windows`, `entrance`, `garage`, `yard`
coordinates): the front wall is the line z = 0, the front door is at x = 0 (`arch.entrance.x`
if a repair moved it), the house goes to -z, x is across, y is up. Rooms stop 0.15 m inside
the outer wall line. The same frame as `game/interiors/*.json`.

**Plan to world** (street cells, x east, z south). `place` = the front wall point at the door
(the doors.json point less 0.9 m along the outward normal) and the turn `yaw_deg`:

    yaw = yaw_deg * pi / 180
    world_x = place.x + x * cos(yaw) - z * sin(yaw)
    world_z = place.z + x * sin(yaw) + z * cos(yaw)

(`yaw = atan2(-nx, nz)` for the outward normal (nx, nz). Plan +z is the outward normal. Same
handedness, no mirror.) Blender (Z up): X = world_x, Y = -world_z, Z = y + ground height.
`place.ground_y` is null: sample the terrain at the door. Test: every `exterior.footprint`
corner goes back to the real street-cell polygon corner within 2 cm (test/housedna.test.js).

## Fields

```jsonc
{
  "schema": "house-dna/1",
  "id": "8b81858d76bc",              // door id (doors.json); the rules key is "b:" + id
  "building": "8b81858d76bc",        // street-cell building id (sid)
  "cell": "0,0",
  "seed": 2771633105,                // hash("house:" + id); attempt is added on regeneration
  "attempt": 0,
  "world": { "ref": "portland-metro/1", "door": [24.15, 37.041], "normal": [-1.0, -0.01], "ground_m": null },
  "place": { "x": 25.05, "z": 37.05, "yaw_deg": 90.5457, "ground_y": null },   // see Frames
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
              "material": "roof_comp", "colour": "#4a4a48",
              "dormers": 0, "chimney": [2.0, -5.0], "skylights": 0, "gutters": true, "solar": false },
    "symmetry": "asymmetric",         // symmetric | near | asymmetric
    "materials": { "primary": "siding_lap_wood", "secondary": "brick_veneer", "accent": null },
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
    "stairs": [ { "from": 0, "to": 1, "rect": [-0.55, -14.95, 0.55, -10.55], "rooms": ["r9", "r16"],
                  "rise": 2.7, "risers": 15, "up": "+z", "landing": 1.04 } ]
    // one straight flight: "up" is the way up (from the bottom end to the top end); "landing" is
    // the flat floor before the first step (a side door at the bottom opens onto it; 0 when the
    // door is in the bottom end). The lower stairs room has its doors at the bottom, the upper
    // stairs room its door at the top end, into the upper hall.
  },
  "exterior": {                       // for the building shell (white-box thread)
    "footprint": [[-15.31, 0.0], [5.25, 0.0], ...],   // plan frame, the real polygon, CCW seen from above
    "stories": 1, "floor_h": 2.7, "foundation_h": 0.45, "split_level": false,
    "roof": { "type": "cross_gable", "pitch_deg": 22, "ridge_deg": 0, "overhang_m": 0.5, "material": "roof_comp",
              "colour": "#4a4a48", "parts": [ { "rect": [x1, z1, x2, z2], "type": "gable", "ridge_deg": 0 } ] },
    "windows": [ { "wall": 3, "at": 2.4, "floor": 0, "w": 1.2, "h": 1.2, "sill": 0.85, "style": "slider" } ],
    "doors": [ { "wall": 0, "at": 4.1, "w": 0.9, "h": 2.03, "kind": "front" } ],   // front | back | patio | garage
    "garage": { "type": "attached", "bays": 2, "rect": [...], "door": { "wall": 5, "at": 3.2, "w": 4.9 } },
    "porch": { "wall": 0, "from": 2.8, "to": 5.4, "depth": 1.2, "roof": true, "steps": 3 },   // or null
    "chimney": { "x": -6.2, "z": -8.1, "w": 0.9, "d": 0.6, "above_roof": 0.9, "room": "r3" },  // or null
    "dormers": [ { "wall": 0, "at": 4.1, "w": 1.6 } ]
  },
  // wall: index of the footprint edge (corner wall -> corner wall + 1); at: metres from that corner
  "texture": { "id": "...", "year": 1994, "condition": 0.4,           // 1 - maintenance: 0 kept up .. 1 run down; for game/texture_dna.py
               "walls": { "primary": "siding_lap_wood", "accent": "siding_shingle" },
               "roof": { "material": "roof_comp", "colour": "#4a4a48" },
               "renovations": [ { "year": 2023, "what": "reroof", "material": "roof_comp" } ],
               "north_faces": [1, 3, 9], "avoid_colors": ["#8a8d8f", "#8c7b63"] },
  "yard": { "id": "...", "w": 20.57, "d": 7.9, "x1": -15.31, "x2": 5.25, "z_front": 6.85, "year": 1994,
            "garage": "left", "garage_w": 7.15, "door_x": 0, "upkeep": 0.4 },   // for game/landscape.py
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
Wall and roof material names are the keys of the textures thread's contract
`art/textures/dna-materials.json`: walls `siding_lap_vinyl, siding_lap_wood, siding_t111,
siding_shingle, siding_batten, brick_veneer, stucco, stone_veneer, concrete, metal_panel`; roofs
`roof_comp, roof_shake, roof_metal, roof_tile, roof_membrane`. Fibre-cement lap looks like painted
wood lap, so it uses `siding_lap_wood`. Roof types and colour families: `ROOFS`, `COLOUR_FAMILIES`
in `src/data/housegen.js`.
