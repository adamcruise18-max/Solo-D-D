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

- Tuft meshes: 10 to 20 curved blades. Four kinds: kept lawn (6-8 cm), overgrown (15-30 cm),
  dry, and weeds.
- Scatter: a Geometry Nodes modifier on the lawn mesh (points on faces, density from the vertex
  attribute `grass`, random turn and size). Upkeep and months set the kind and the height.
- No blades through paths, beds or patches: the lawn leaves out cells that a path, bed or patch
  covers fully.
- Game (proposal, to agree with the home block thread): full density to 25 m, none past 40 m.
  Far grass is the ground texture only.

## 4. QA

A plant sheet of all species (close), a lawn close view, the ring 1 views again, and a UPBGE
screenshot (cloud UPBGE) to check that alpha leaves show in the game.
