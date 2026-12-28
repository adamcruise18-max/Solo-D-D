# Speed techniques (Adam, 2026-12-28)

Adam asked for these speed techniques: GPU instancing, shadow caching, level of detail for draw
distance, half resolution fog, frustum culling, vertex indexing, material variants, mesh
quantization, mesh compression and seeded generation.

The engine thread owns all of them except shadow caching and half resolution fog. The visual
quality thread owns those two, because it owns `game/look.py` and the fog.

Each step is measured in the next PC speed test (test 4), together with the wear material (PR 128).

| Technique | What the game has now | Step |
|---|---|---|
| Seeded generation | Yes. Rules use the seed. House DNA, yards (`seed_of`), grass (`default_rng(seed)`) and locked doors (seed hash) use the seed too. | 1. Add a test: two builds from one seed give the same house and yard data. |
| Material variants | No. Each house part gets its own material (about 3,400 in ring 2). | 2. One shared material per surface kind. The colour of each house comes from a face attribute (`ll_tint`), the same way as `ll_wear`. Agree with the textures thread first (`build_exterior.py`). |
| Level of detail | Street trees have `lod=1`. Houses do not. | 3. UPBGE `lod_levels` on joined house outsides: full mesh near, a simple mesh past 60 m, a box past 150 m. Camera far distance with the fog at the edge. |
| Frustum culling | UPBGE culls each object by its bounding box. Large joined meshes make the boxes too big. | 4. Join outsides by 64 m block, not by ring, so culling can skip blocks out of view. Test UPBGE occlusion culling with house walls as occluders. |
| GPU instancing | Yard plants and street trees share meshes. Grass is one mesh per chunk. | 5. Keep shared meshes in joins (done). Test UPBGE collection instances (`use_upbge_dupli_base`) for repeated props (fences, cars, debris). |
| Vertex indexing | Yes. Blender meshes are indexed; the GPU gets index buffers. | Nothing to do. |
| Mesh compression | Stream files are saved with `compress=True`. The main `.blend` is not. | 6. Save the main `.blend` compressed. Check the load time on the PC. |
| Mesh quantization | No. | 7. Export library `.glb` files with Draco quantization (smaller downloads). It does not change the frame rate: Blender expands the mesh on import. |

Steps 2 to 5 can change the frame rate. Steps 6 and 7 change file size only.
