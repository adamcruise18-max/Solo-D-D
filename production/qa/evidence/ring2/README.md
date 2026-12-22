# Ring 2 QA pictures

Made with `tools/houses/preview.py SHELLS game/world OUT --grade DNA_DIR --each` (top view and eye
view of each shell, old street buildings and props under it cut, ground graded) and
`tools/ground/qa.py SHELLS DNA_DIR OUT --grade --drop-trees` (yards, lot clean-up, before/after).

| File | What | Numbers |
|---|---|---|
| nonhouse-top.jpg, nonhouse-eye.jpg | 13 non-house buildings (school, 5 shops, 5 portables, 2 civic; made before ffb83588570c became part of d31774cd9243) | school ground +2.79 m over its floor before, -0.05 m after; max cut 3.06 m |
| batch1-0_-1-top.jpg, -eye.jpg | 50 houses of cell 0,-1 (interiors batch 1) | 4 houses had ground over the floor (up to +0.90 m), all under it after; max cut 1.29 m |
| batch1-0_-1-ground-before-after.jpg | cell 0,-1 yards: overview and two houses, before (left) and after (right) the ground steps | props cut in 50 lots: 1298 islands; old houses under shells: 150; old street trees: 396 |
| batch2--1_0-top.jpg, -eye.jpg | 51 houses of cell -1,0 (interiors batch 2) | no house had ground over the floor; max cut 0.29 m |
| batch3--1_-1-top.jpg, -eye.jpg | 52 houses of cell -1,-1 (interiors batch 3) | 12 houses had ground over the floor (up to +0.63 m), all under it after; max cut 1.17 m |
| batch4-1_-1-top.jpg, -eye.jpg | 9 houses of cell 1,-1 (interiors batch 4) | 2 houses had ground over the floor (up to +0.26 m), all under it after; max cut 0.52 m |
| batch5-1_0-top.jpg, -eye.jpg | 25 houses of cell 1,0 (interiors batch 5) | no house had ground over the floor; max cut 0.21 m |
| batch6-0_1-top.jpg, -eye.jpg | 58 houses of cell 0,1 (interiors batch 6) | 2 houses had ground over the floor (up to +0.08 m), all under it after; max cut 0.36 m; door zones: 2 |
| batch7--1_1-top.jpg, -eye.jpg | 48 houses of cell -1,1 (interiors batch 7) | no house had ground over the floor; max cut 0.58 m; door zones: 0, old parts: 0, sink: 7 |
| batch8-1_1-top.jpg, -eye.jpg | 61 houses of cell 1,1 (interiors batch 8) | 2 houses had ground over the floor (up to +0.50 m), all under it after; max cut 0.81 m; door zones: 4, old parts: 8, sink: 13 |
| old-parts-before-after.jpg | six houses: first QA views (left) and `shell_ground()` now (right) | 6 old sheds stood in front of shell doors (door zones clear them); all shells: 57 parts of removed old buildings floated (copings, chimneys, awnings; the parts step clears them, parts of old buildings that stay are kept); 11 props floated over cut ground near the school (now 0) |
| old-windows-before-after.jpg | old street houses: the home front (top) and the houses across the street from door fd70adaf2e25 (bottom), before (left) and after (right) `old_windows()` | 1,713 windows in cells 0,0 and -1,0 |

Batch sheets 2 to 8: the eye views hide all old street buildings (so the copings and chimneys of
old sheds that stay seem to float), and batches 2 to 6 were made before the door-zone, parts and
sink steps. `preview.py --grade` now shows the old buildings that stay (see
old-parts-before-after.jpg). Dark eye views: 15e35279e4a1 and 18ad1955e4bc (the camera spot is
in the neighbour or the shed that the door faces, see door-check.md) and 23b1c6fd677f. House DNA
of the pictures: PR 98 b793aa2; 57 houses changed later (f301cb7: windows and doors only), their
shells are rebuilt.

Shells: `/mnt/project-files/blender/houses/ring2/<CX_CZ>/` and `ring2/nonhouse/`.
