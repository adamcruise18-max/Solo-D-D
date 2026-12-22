# Plan: realistic plants and grass

Adam (2026-12-21): "Grass needs to be more realistic. There's some thinner trees that the
branches don't even touch. The trunk, the bushes sort of look like green clouds instead of actual
bushes, and the tree textures need to be better."

## Findings

- The thin trees with loose branches, and the cone firs, are the old street props in the world
  cells (`game/world/*.glb`). They are not the yard plants.
- The yard plants (`tools/outdoor/plants.py`) have connected limbs. But the conifers are stacks of
  plain cones, the shrubs are smooth blobs, and the bark has no real UVs.
- The lawn is a flat photo texture with no blades.

## Who does what (coordinator, 2026-12-22)

- This thread: plant models, their textures, and 3D grass, in yards and in the whole world.
  Plant file names stay the same (`/mnt/project-files/blender/outdoor/plants/<species>.glb`).
- "Texture the ground and clear yard trees": flat ground textures; removes world trees from
  yards. Agree with it on the grass colour and the grass edges.
- "Build the playable home block": scene wiring and the frame budget. Agree with it on grass
  density and draw distance.

## 1. Textures (made in code, `tools/textures/foliage.py`)

RGBA cards (1024 px) with NormalGL and Roughness, seamless where they tile. The same files go in
`photo/` and `toon/`.

| Set | Use |
|---|---|
| `FirSpray_LL` | Douglas fir branchlets with needles |
| `CedarSpray_LL` | Flat scale sprays: western red cedar, arborvitae |
| `JuniperSpray_LL` | Blue-green juniper sprays |
| `RhodoLeaves_LL` | Rhododendron leaf whorls |
| `LaurelLeaves_LL` | Laurel leaves on twigs |
| `BoxwoodLeaves_LL` | Small boxwood leaves on twigs |
| `Twigs_LL` | Fine bare twigs for the tips of leafless trees |
| `GrassBlade_LL` | Blade colours, root to tip (green, some dry tips) |
| `BirchBark_LL` | White birch bark with dark marks |

Photo bark (ambientCG, CC0): `Bark014` for fir and cedar, `Bark013` for maples and cherry. Limbs
get real UVs: u goes around the limb, v goes along it (in metres).

## 2. Models (`tools/outdoor/plants.py`, same species and file names)

- Leafless trees (winter): the limbs bend in segments, have more fork levels, and get twig cards
  at the tips.
- Conifers: a trunk with whorls of drooping branches. Needle spray cards go along each branch.
- Shrubs: stems and branches, leaf cards on the outer shell, and a dark inner core, so there are
  no see-through holes and no "cloud" look.
- Materials: image textures only, so the glTF export keeps them. Alpha clip (Math Round, glTF
  MASK), NormalGL, Roughness. Leaf cards are two-sided.

## 3. Grass (`game/grass.py`, bpy, no `bpy.ops`)

Changed 2026-12-22: baked chunks, not Geometry Nodes (home block thread: GN is slow to evaluate
in UPBGE, and chunks give a fixed cost that the frame budget can count).

- Tufts: two crossed cards (4 triangles) with the `GrassClump_LL` texture (kept lawn,
  overgrown, dry, coarse). Normals point up, so the backs are not dark.
- Where:
  - Yard lawns: the faces with a `yard_grass_*` material of the yard ground meshes.
  - World ground: `build_ground.grass_map(ob)` and `grass_at()` from the ground thread
    (1 where grass or scrub is the top face; height `y`). Points inside the lots are left out,
    because the yards have their own lawns. No blades through roads or walks.
  - Only inside an area (default: the yards plus 40 m). Grass for all 9 cells is too much memory.
- Chunks: square chunks (`CHUNK_M`), one mesh and one shared material (`grass_blades`) for
  each. Name `grass_<size dm>_<i>_<j>`, so the run time code needs no other data.
- Run time: `grass.frame(scene, player_xy)` shows the chunks within `RADIUS` m and hides the
  rest (`visible`; never delete). Each tuft has a random number; tufts thin out from `FADE[0]`
  to `FADE[1]` m (shader), so the edge does not show.
- Budget (home block thread, 2026-12-22): grass at most 120k triangles and 16 draw calls in view.
  `build()` reports the most triangles and chunks in view, for a player at each chunk.
- Physics: none. The home block build must not give the grass chunks collision.

## 4. QA

A plant sheet of all species (close), a lawn close view, the ring 1 views again, and a UPBGE
screenshot (cloud UPBGE) to check that alpha leaves show in the game.

## Status (2026-12-22)

- Done: textures (`foliage.py`: 9 sets, `PlantAtlas_LL`, `GrassClump_LL`), models
  (`plants.py`, with `lod=1` and `place_trees()`), grass (`game/grass.py`).
- Triangles (full / `lod=1`): Douglas fir 7.7k / 1.1k, cedar 6.5k / 1.3k, bigleaf and red maple
  8.0k / 1.7k, birch 2.7k / 0.8k, cherry and Japanese maple 3.4k / 0.8k, shrubs 1.0-1.4k / 0.5k.
- Grass on ring 1 (cell 0,0, 471k tufts, 262 chunks of 16 m): in view (20 m) at most 88k
  triangles and 9 chunks, mean 61k and 8.
- Leaf and grass alpha clip is 0.3, not 0.5: at 0.5 thin needles and twigs went away at a
  distance in UPBGE (mipmaps). glTF keeps it (MASK, cutoff 0.3).
- UPBGE check (cloud UPBGE 0.50, software GL): leaves, grass and `grass.frame()` work
  (12 of 16 chunks shown near, 0 far). Frame time must be checked on Adam's PC.
- Evidence: `production/qa/evidence/plants/`.
- Open: the home block build calls `grass.build()`, `place_trees()` (`lod=1` past about 40 m)
  and `grass.frame()`; the street tree drop is in PR 93 (ground thread).
