# Plan: materials and lots for ring 2 and non-house buildings

Adam (2026-12-22): "start the other 368 buildings". Coordinator: "Fill buildings with assets
from home outward" leads and sends the DNA in batches. "Build the other 368 building shells"
makes the shells. This thread: the building materials and the yards (lots). Until the first
batch comes, make the materials for shops and other non-house buildings.

## What ring 2 has (`game/interiors/order.json`)

368 doors in the 8 home cells around cell 0,0:

| Kind (`KIND`, `src/data/streets.js`) | Doors |
|---|---|
| house (0) | 354 |
| commercial (2) | 5 |
| school (4) | 7 (one school, several doors) |
| civic (5) | 2 |

No ring 2 door has a game place (`placeId`). The houses use the ring 1 steps with no change:
`texture_dna.py`, `build_exterior.apply()`, `landscape.yard()`, `build_yard.build()`.

## 1. Materials for non-house buildings

### Walls and roofs by kind and era

A new contract block `era_rules_kind[use]` in `art/textures/dna-materials.json` gives the
shares, in the same shape as `era_rules`. The interiors thread picks `texture.walls` and
`texture.roof` from it; if they are null, `texture_dna.py` picks them with the DNA seed.
Suburban Washington County buildings, 1960-2020:

| Kind | Walls | Roof |
|---|---|---|
| shop, office | split-face block, brick, stucco (EIFS), tilt-up concrete | flat behind a parapet: gravel (before 1985) or TPO membrane; a mansard band (cedar shake or standing seam) on some 1975-1995 shops |
| school | brick, split-face block | flat (gravel or TPO), standing seam on newer wings |
| civic (church, hall) | brick, stucco, lap siding | composition shingle, standing seam |
| portable (school classroom) | T1-11, metal panel | standing seam or corrugated metal |

### Parts (agreed with the shells thread, 2026-12-22)

The shells thread gives each non-house shell `exterior.use`: shop, office, civic, school or
portable. Ring 2 has 13: 5 small shops, 2 civic buildings, the school main building (19,361 m2,
flat roof) and 5 portables. The mesh names are the house names plus `sign` and `awning`:

| Part | What | Material |
|---|---|---|
| `walls` | walls, parapets too | by use and year (`era_rules_kind`) |
| `roof` | flat roof (shops, school) | gravel built-up roof (before 1985) or TPO membrane |
| `trim` | mullions, parapet caps, frames | anodised aluminium (dark bronze or clear); houses keep paint |
| `glass` | storefront glass | glass, as houses |
| `garage_door` | loading doors | rolling steel door |
| `sign` | blank sign band over a shop front | paint (commercial palette) |
| `awning` | canopy over a shop front | standing seam metal or fabric |

Portables: T1-11 or metal panel walls and a metal roof.

### New texture sets (made in code, `tools/textures/procedural.py`)

| Set | Key | Use |
|---|---|---|
| `CMUSplit_LL` | `cmu_split` | split-face concrete block, 203 x 406 mm, rough face |
| `RoofTPO_LL` | `roof_tpo` | single-ply roof membrane with welded seams, dirt and ponding marks |
| `StandingSeam_LL` | `roof_standing_seam` | metal pans with a raised seam every 45 cm |
| `RollupDoor_LL` | `rollup_door` | rolling steel door, 75 mm slats |

`roof_membrane` (gravel, built-up roof) stays as it is: 8 ring 1 houses use it.

### Paint

A `commercial` palette: muted tans, greys, warm whites and dark accents (no brand colours).

## 2. Lots for non-house buildings

`landscape.lot(dna, months)` gives parts in the same shape as `landscape.yard()`, so
`build_yard.build()` draws them:

- commercial: planting strips (bark mulch, laurel, juniper, arborvitae), one tree island, a
  block dumpster enclosure, bollards at the doors. The parking asphalt and the aisles are map
  roads (ground thread); this thread adds no paving.
- school: lawn fields, chain-link fence along the field, a flag pole, bike racks, trees.
- civic: lawn, shrub beds, a sign, trees.
- Months: weeds in cracks and taller grass, as for houses.

## 3. Order

1. Textures and contract keys (now, before the first batch).
2. `texture_dna` for non-house kinds, with tests.
3. `landscape.lot()` for non-house kinds, with tests.
4. Each DNA batch: materials and lots, QA renders, PR.

## 4. QA

For each batch: a top view and three street views. A sheet of every non-house building.
