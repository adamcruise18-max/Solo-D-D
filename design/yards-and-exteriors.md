# Plan: exterior materials from house DNA, and yards

Adam (2026-12-16): procedural house spec (22 sections, full text in thread "Fill buildings with
assets from home outward"; plan `design/house-generation.md` on that thread's branch).
Coordinator split: this thread does (1) DNA materials and colours mapped to the CC0 texture sets,
and (2) landscaping: yards, trees, hedges, fences. Building shells: "White-box" thread.
DNA files and floor plans: "Fill buildings" thread.

## 1. Material contract (`art/textures/dna-materials.json`)

The DNA names a material by a **material key**, never by a file. This file maps each key to a
texture set in `/mnt/project-files/blender/textures/toon/<key>/<id>/`, a tile size and rules.

| DNA field (spec section 7, 6, 9) | Keys |
|---|---|
| `walls.primary`, `walls.secondary`, `walls.accent` | siding_lap_vinyl, siding_lap_wood (wood and fibre cement), siding_t111, siding_shingle, siding_batten, brick_veneer, stucco, stone_veneer, concrete, metal_panel |
| `roof.material` | roof_comp, roof_shake, roof_metal, roof_tile, roof_membrane |
| `trim`, `door`, `garage_door`, `foundation` | trim_paint, door_wood, garage_door, concrete_found |
| ground (yards) | grass_winter, grass_overgrown, bark_mulch, concrete_sidewalk, asphalt_road, gravel, pavers, dirt_mud, leaves_wet, moss_ground |
| fences | fence_cedar, chainlink |

Each key has `set` (default), `alts` (other sets the DNA may pick for variety, by seed),
`tile_m`, `tint` (true: the shader multiplies the paint colour), `rough_min`.
Missing in the library (made later or by `procedural.py`): stone_veneer, roof_shake (uses
siding_shingle until made), metal_panel (uses metal_corrugated).

### Era rules for materials (Portland metro)

Weights by the decade the house was built. The DNA thread reads them; reasons are written as text.

| Era | Walls (most to least) | Roof |
|---|---|---|
| before 1950 | siding_lap_wood, siding_shingle, stucco, brick_veneer | roof_comp (replaced), roof_shake |
| 1950-1969 | siding_lap_wood, brick_veneer (front wainscot), siding_batten | roof_comp |
| 1970-1979 | siding_t111, siding_lap_wood, brick_veneer, siding_shingle (gables) | roof_comp, roof_shake |
| 1980-1994 | siding_lap_vinyl, siding_t111, siding_lap_wood, brick_veneer | roof_comp |
| 1995-2009 | siding_lap_vinyl, siding_lap_wood (fibre cement), stone_veneer (accent), stucco | roof_comp |
| 2010+ | siding_lap_wood (fibre cement), siding_batten, metal_panel (accent) | roof_comp, roof_metal |

Renovation: re-siding with vinyl (1985+) or fibre cement (2000+), and a newer roof, keep the
era's shape. Materials never replace a shape change (spec 7.5).

## 2. Paint colours (`palettes` in the same file)

Families by era. A house takes one body colour, one trim colour and one door colour from its
family. Neighbours on a street take different body colours where they can (variation score,
colour weight 5 %). No neon, no pure white, no pure black (art direction brief).

| Family | Era | Body | Trim | Door |
|---|---|---|---|---|
| earth70 | 1965-1984 | harvest gold, avocado, brown, rust, olive | cream, brown | brown, orange-red |
| pastel80 | 1980-1994 | light blue, light gray, cream, buff, dusty rose | white, slate | navy, burgundy |
| natural90 | 1990-2009 | tan, sage, taupe, khaki, light olive, clay | off-white, cream | hunter green, burgundy, black-brown |
| modern | 2008+ | warm gray, greige, charcoal, navy, white | white, black | black, red, teal, natural wood |
| classic | before 1965 | white, pale yellow, pale green, light blue | white | red, black, green |
| stain | any (T1-11, shingle, batten) | cedar stain, brown stain, gray weathered | dark brown, cream | natural wood |

Condition darkens and desaturates paint (`weathering`: 0 new to 1 bad): colour x (1 - 0.25 w),
saturation x (1 - 0.4 w). Months survived after the collapse add moss on roofs (roof_moss blend)
and dirt at the base of walls.

## 3. Yards (`game/landscape.py`, pure Python, no bpy)

`yard(house, hood, months=0) -> dict` gives a **Landscape DNA** (each field with its reason) and
a list of parts. Same input and seed (`hash("yard" + house id)`) always gives the same yard.

Inputs: house box (width, depth, front side), garage side, lot box if known (else from setbacks),
neighbourhood (era, upkeep level, tree cover), months survived.

Rules (Aloha suburban, wet west-coast climate):
- **Lot** (no parcel data yet): front setback 6 to 8 m to the sidewalk, side 1.5 to 3 m,
  back 6 to 10 m. Front edge: 1.5 m sidewalk and curb.
- **Driveway:** concrete from the street to the garage door, 3 m (single) or 5.5 m (double).
  No garage: 3 m to the side of the house. **Walkway** from the front door to the driveway or sidewalk.
- **Lawn:** front and back. Upkeep: kept, patchy (dirt patches), or overgrown. Each month survived
  moves it toward overgrown (grass_overgrown, weeds, moss in shade).
- **Beds:** bark mulch along the front wall (80 %), with shrubs: rhododendron and azalea (most
  common in the PNW), boxwood, juniper, heather. Shrubs keep 0.8 m from doors and windows.
- **Trees:** front 0 to 2, back 1 to 4. Species weights by era: older lots keep native Douglas
  fir and bigleaf maple; 1970s+ plant flowering cherry, Japanese maple, red maple, birch.
  Trees keep 3 m from walls (fir 5 m) and 2 m from the driveway. In winter, leaf trees are bare.
- **Hedges:** arborvitae (emerald green) rows on side or back lines (30 %), laurel hedge (15 %).
- **Fences:** back yard cedar fence 1.8 m (75 % from 1970 on), chain-link (older lots, 10 %),
  none. Front yards have no fence, or a low picket (5 %, classic family only). A gate on one side.
- **Extras:** shed in back (30 %), patio or deck at the back door (60 %), raised garden beds
  (15 %), garbage cans by the garage.
- **No randomness without a reason:** each choice keeps a `why` string.

Parts are `{kind, species|material, x, z, w, d, h, rot}` in house space (m, front = -z,
same axes as `game/interiors/houses/*.json`).

## 4. Plant models (`tools/outdoor/tree.py`)

Stylized species, made from code, exported as `.glb` to `/mnt/project-files/blender/outdoor/plants/`:
douglas_fir, western_red_cedar, bigleaf_maple (bare), red_maple (bare), flowering_cherry (bare),
japanese_maple (bare), paper_birch (bare), arborvitae, rhododendron, boxwood, juniper.
Bare trees use recursive limbs. Leafed versions come with the seasons work.

## 5. QA

- `game/test_landscape.py`: same seed gives the same yard; parts stay inside the lot; trees keep
  their gaps from walls and the driveway; shrubs keep door gaps; every material key exists in
  `dna-materials.json`; every set in `dna-materials.json` exists in `art/textures/manifest.json`.
- Render: a street of 4 test houses with 4 different DNAs and yards, in
  `production/qa/evidence/yards/`.

## Status (2026-12-16, evening)

Adam chose realistic photo PBR as the default look (decision card, 14:47 UTC); toon copies stay as
a switch (`LL_TEXTURE_LOOK=toon`).

- Done: `art/textures/dna-materials.json` (36 material keys, 6 paint families, era rules),
  `game/texture_dna.py` + test, `game/build_exterior.py` (tint keeps photo detail, colour and
  roughness variation, dirt band, rain streaks, moss on the shaded roof side, box UVs that follow
  roof slopes), `game/landscape.py` + test, `tools/outdoor/plants.py` (12 species, `.glb` in
  `/mnt/project-files/blender/outdoor/plants/`), `tools/outdoor/street_test.py`.
- QA: `production/qa/evidence/yards/` street under overcast, sun, dusk, moonlight (no power after
  the collapse, so no porch or street lights), close shots, plant sheet, the DNA with reasons.
- Gaps: no stone veneer, cedar shake or pine-needle ground set yet (stand-ins in the contract);
  test shells are boxes (real shells: White-box thread); window places must come from the floor
  plan (Fill buildings thread); hedges use a scaled shrub model.
