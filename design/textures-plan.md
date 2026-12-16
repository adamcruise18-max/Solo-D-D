# Building and outdoor textures: plan

Adam (2026-12-16): "start work on building and outdoor textures. Gather what materials you
would use for the houses and start to find textures." Thread "Find textures for buildings and
outdoors", branch `claude/project-thread-hnuo3w`.

## Scope

- Building outsides (walls, roofs, trim, doors, windows) and outdoor ground surfaces.
- Not in scope: item, prop and fixture models (thread "Replace review board assets") and the
  building shell meshes and streets (thread "White-box unfinished game areas"). This thread
  gives them a texture library and a material list. They link to it; they do not copy it.

## Sources and licence

- CC0 only: ambientCG (ambientcg.com) first, Poly Haven second. No credit is required, but
  `art/textures/manifest.json` records source, id and URL for each set.
- Resolution: 1K JPG (1024 px) for all sets. 2K only when a 1K set looks blurred at 1 m.
- Maps kept: Color (sRGB), NormalGL, Roughness, AmbientOcclusion (data, linear).
  Displacement only for ground sets.

## Style rule (art/art-direction-brief.md)

The game look is warm soft-3D cartoon. Photo textures are a drift signal. So each photo set gets
a **stylized copy** (`*_toon`): blur fine noise, reduce color count, lift saturation and warmth,
soften the normal map by half. The photo set stays as the source. Pick the version in QA renders.

## Material list: houses (Aloha, built 1960s to 2000s)

| Key | Material | Where | Notes |
|---|---|---|---|
| siding_lap_vinyl | Vinyl lap siding | Most 1980s+ houses | Paint color from a palette |
| siding_lap_wood | Painted wood / fiber cement lap siding | 1960s-70s ranch, new houses | Paint color from a palette |
| siding_t111 | T1-11 grooved plywood | 1970s split-levels, sheds | Brown stain or paint |
| siding_shingle | Cedar shingle | Gables, older houses | Gray weathered |
| siding_batten | Board-and-batten | Newer houses, gables | Paint color |
| brick_veneer | Red brick veneer | Lower front walls, chimneys | |
| stucco | Stucco | Some 1990s houses, shops | Paint color |
| roof_comp | Asphalt composition shingle | Nearly all house roofs | Gray, brown, black |
| roof_moss | Comp shingle with moss | PNW old roofs; grows with months survived | Blend layer over roof_comp |
| roof_metal | Standing-seam / corrugated metal | Sheds, barns, some houses | |
| trim_paint | Painted wood trim | Fascia, window and door trim | White or off-white |
| door_wood | Wood door panel | Front doors | |
| garage_door | Painted metal panel garage door | Garages | |
| glass_window | Window glass (dirty) | All windows | Shader, plus a dirt map |
| concrete_found | Concrete foundation | Base of walls, porch steps | |
| gutter_metal | Painted aluminum | Gutters, downspouts | Flat color, no map |

## Material list: shops, schools, offices

| Key | Material | Notes |
|---|---|---|
| cmu_block | Painted concrete block (CMU) | Strip malls, schools |
| concrete_tiltup | Tilt-up concrete panel | Big-box stores, warehouses |
| eifs | EIFS / painted stucco panel | Store fronts |
| metal_corrugated | Corrugated metal wall | Warehouses, sheds |
| storefront_glass | Aluminum storefront + glass | Shop fronts |
| roof_membrane | Flat roof membrane / gravel | Flat roofs |

## Material list: outdoor ground

| Key | Material | Notes |
|---|---|---|
| asphalt_road | Worn asphalt with cracks | Roads, parking lots |
| road_paint | Faded road paint | Decals over asphalt |
| concrete_sidewalk | Concrete slabs with joints | Sidewalks, driveways |
| concrete_curb | Curb concrete | |
| grass_winter | Winter lawn (wet, dull green) | Lawns; gets longer with months survived |
| grass_overgrown | Long grass / weeds | Overgrowth stage |
| bark_mulch | Bark dust / mulch | Very common in PNW front beds |
| dirt_mud | Wet dirt / mud | Paths, empty lots |
| gravel | Gravel | Shoulders, lots |
| leaves_wet | Wet fallen leaves | Late November ground cover |
| moss_ground | Moss | Shade, cracks |
| pavers | Brick or concrete pavers | Patios, store plazas |
| fence_cedar | Cedar fence boards | Back yards |
| chainlink | Chain-link fence (alpha) | Schools, lots |
| ivy | English ivy (alpha) | Overgrowth on walls and fences |
| snow | Snow | Snow days |
| rust_metal | Rusty metal | Cars, signs, rails as months pass |

## Steps

1. This plan (commit).
2. Find CC0 sets for each key, download 1K JPG, sort into `/mnt/project-files/blender/textures/<key>/`.
   Big files stay out of git; `art/textures/manifest.json` (in git) lists them.
3. Make `*_toon` copies with a script (`tools/textures/toonify.py`).
4. QA: a Blender swatch sheet (one sphere or tile per key, photo vs toon) in
   `production/qa/evidence/textures/`, and one test house wall + roof + lawn render.
5. Hand the list to the white-box and interiors threads through the coordinator.

## Status (2026-12-16)

- Done: 63 ambientCG sets (1K JPG, 32 of 34 keys) and 4 made sets (`*_LL`: comp shingle roof,
  vinyl lap siding, garage door, 6-panel front door) from `tools/textures/procedural.py`.
- Library: `/mnt/project-files/blender/textures/photo/` (source) and `toon/` (stylized, use this).
  Zips stay on Adam's PC in `Claude Blender/textures/ambientcg/`. List: `art/textures/manifest.json`
  (it also names the default pick per house part).
- QA: `production/qa/evidence/textures/swatches_photo_vs_toon.png` (left photo, right toon) and
  `house_test_toon.png` (ranch house, yard, street, Douglas fir). Make again with
  `python tools/textures/house_test.py <toon root> OUT.png`.
- Stand-ins: wood lap siding for vinyl (photo set), flat roof tiles for comp shingles (photo set),
  gravel/asphalt for roof membrane, weathered planks for cedar fence, wire mesh for chain-link,
  leaf atlases for ivy (cards, not tiling).
- Next: paint palette per house, moss blend on roofs by months survived, window glass dirt map,
  hand the defaults to the white-box thread for the building shells.
