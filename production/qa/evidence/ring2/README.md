# Ring 2 QA pictures

Made with `tools/houses/preview.py SHELLS game/world OUT --grade DNA_DIR --each` (top view and eye
view of each shell, old street buildings and props under it cut, ground graded) and
`tools/ground/qa.py SHELLS DNA_DIR OUT --grade --drop-trees` (yards, lot clean-up, before/after).

| File | What | Numbers |
|---|---|---|
| nonhouse-top.jpg, nonhouse-eye.jpg | 13 non-house buildings (school, 5 shops, 5 portables, 2 civic) | school ground +2.79 m over its floor before, -0.05 m after; max cut 3.06 m |
| batch1-0_-1-top.jpg, -eye.jpg | 50 houses of cell 0,-1 (interiors batch 1) | 4 houses had ground over the floor (up to +0.90 m), all under it after; max cut 1.29 m |
| batch1-0_-1-ground-before-after.jpg | cell 0,-1 yards: overview and two houses, before (left) and after (right) the ground steps | props cut in 50 lots: 1298 islands; old houses under shells: 150; old street trees: 396 |
| old-windows-before-after.jpg | old street houses: the home front (top) and the houses across the street from door fd70adaf2e25 (bottom), before (left) and after (right) `old_windows()` | 1,713 windows in cells 0,0 and -1,0 |

Shells: `/mnt/project-files/blender/houses/ring2/<CX_CZ>/` and `ring2/nonhouse/`.
