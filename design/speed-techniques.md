# Speed techniques (Adam, 2026-12-28)

Adam asked for these speed techniques: GPU instancing, shadow caching, level of detail for draw
distance, half resolution fog, frustum culling, vertex indexing, material variants, mesh
quantization, mesh compression and seeded generation.

The engine thread owns all of them except shadow caching and half resolution fog. The visual
quality thread owns those two, because it owns `game/look.py` and the fog.

Each step is measured in the next PC speed test (test 4), together with the wear material (PR 128).

| Technique | What the game has now | Step |
|---|---|---|
| Seeded generation | Yes. Rules use the seed. House DNA, yards (`seed_of`), grass (`default_rng(seed)`) and locked doors (seed hash) use the seed too. | 1. Nothing to add: `test/housedna.test.js`, `game/test_landscape.py` and `game/test_texture_dna.py` already check "same seed, same result". |
| Material variants | Done. Before: one material per house part (about 3,400 in ring 2). | 2. `build_exterior.apply` uses one material per texture set (`LLX_<set>_t|n[m]`, 27 sets in 400 houses). The house values are in face attributes `ll_tint` (paint, colour variation) and `ll_look` (dirt, streaks, moss, normal strength); rust in `ll_wear`. `LL_SHARED_MATS=0` gives the old way. Picture: `production/qa/evidence/speed/`. |
| Level of detail | Street trees use the low tree mesh (`lod=1`). House outsides are a small part of the triangles; trees, streets and grass are the most. | 3. Done: `game/drawdist.py`. Camera far 900 m (the fog hides the edge from 75%), yard parts stop at 150 m, street trees at 600 m. UPBGE `lod_levels` did not switch by distance in a cloud test (always level 1), so the module shows and hides objects itself. |
| Frustum culling | UPBGE culls each object by its bounding box. The join (`build_join.py`) makes one or two objects per house and one per 128 m tree tile, so the boxes are small. | 4. Nothing to change. UPBGE 0.50 has no occluder objects (no `OCCLUDER` physics type), so occlusion culling is not available. |
| GPU instancing | Yard plants share meshes and stay instances in the join. The join copies street trees into 128 m tiles. | 5. `LL_TREE_INSTANCES=1` keeps street trees as instances of shared meshes. The PC test compares both builds. |
| Vertex indexing | Yes. Blender meshes are indexed; the GPU gets index buffers. | Nothing to do. |
| Mesh compression | Stream files are saved with `compress=True`. | 6. Done: the main `.blend` is saved compressed too (`LL_COMPRESS=0` for the old way). The PC test checks the load time. |
| Mesh quantization | No. | 7. Export library `.glb` files with Draco quantization (smaller downloads). It does not change the frame rate: Blender expands the mesh on import. |

Steps 2 to 5 can change the frame rate. Steps 6 and 7 change file size only.
