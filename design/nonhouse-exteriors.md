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
| `door` | service and double doors (a shop's glass door is `glass` + `trim`) | painted hollow metal |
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
| `BrushedAlu_LL` | `alu_anodized`, `door_metal`, `sign_panel` | aluminium frames and caps; painted metal doors and sign bands |
| `Canvas_LL` | `awning_canvas` | fabric awnings |

Status (2026-12-22): done on the branch. `texture_dna()` reads `use` and `roof_shape`; the
contract has `era_rules_kind` and `palettes_kind`. A flat roof uses the rule of its last new roof.
Fix: one-piece parts (doors, garage doors) get UV 0..1 per piece (`build_exterior.fit_uv`); before,
the door picture repeated every metre.

`roof_membrane` (gravel, built-up roof) stays as it is: 8 ring 1 houses use it.

### Paint

A `commercial` palette: muted tans, greys, warm whites and dark accents (no brand colours).

## 2. Lots for non-house buildings

The shells thread writes the outside of the 13 buildings from the map:
`game/interiors/outside/<door id>.json` (`outside/1`: `place`, `exterior` with `use`, `footprint`,
`doors` with `kind` glass, double, service or rollup, `sign`, `awning`, `annexes`). Ring 2 has 5
shops (149-254 m2), 2 civic buildings side by side (734 m2 flat roof, 59 m2 gable), the school (809
m2 plus a wing) and 5 portables beside it.

`landscape.lot(b, months)` gives parts in the same shape as `landscape.yard()`, so
`build_yard.build()` draws them and `yard_build.check_parts()` drops parts in a building or on a
road. `b` = the outside block (`id`, `use`, `footprint`, `annexes`, `doors`) plus `year` and
`upkeep` (from the DNA texture block when it exists) and `front_m` (map street edge). Plan frame:
main door at 0, 0; out from the door = +z.

- **shop, office**: a concrete apron 2.4 m deep along every wall that faces the front (2 m or
  longer), all ending on one line; steel bollards 1 m high every 2 m at the apron edge in front of
  the storefront (not in front of a door); a planting bed (bark mulch, juniper, laurel, boxwood)
  at each end of the apron; a dumpster enclosure (split-face block, 1.8 m, three sides, open away
  from the building) beside the service door, with a steel dumpster and a concrete pad.
  Parking asphalt and aisles are map roads (ground thread): no paving here.
- **school**: a concrete entry plaza 10 x 6 m, a 9 m flag pole and a bike rack at its corners,
  shrub beds along the main wall, 3 to 5 trees 8-14 m out, a short walk from each other door.
  No field fences (no parcel data; the map draws the grounds).
- **portable**: a concrete walk from the door.
- **civic**: a walk from the main door to the street (or 8 m), an entry apron, shrub beds along
  the main wall, lawn both sides of the walk, a monument sign (brick base, blank panel) by the
  street end of the walk, 2 trees; a flag pole on half of them.
- **months**: as house yards (longer grass, dirt patches, leaves).
- New props made in code in `build_yard.py`: bollard, flag pole, bike rack, dumpster, enclosure,
  monument sign.

## 3. Order

1. Textures and contract keys (now, before the first batch).
2. `texture_dna` for non-house kinds, with tests.
3. `landscape.lot()` for non-house kinds, with tests.
4. Each DNA batch: materials and lots, QA renders, PR.

## 4. QA

For each batch: a top view and three street views. A sheet of every non-house building.
