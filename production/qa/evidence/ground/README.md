# World ground QA (design/world-ground.md)

Made with `tools/ground/qa.py` on cell 0,0 (all 44 ring 1 houses stand in it), CPU Cycles, 16 samples.

- `cmp-<view>.jpg`: top = before, bottom = after. After: library ground textures on the world
  ground, no old trees or old house parts (door frames, sills, porch lamps) in the 44 yards,
  no old houses under the 44 shells. Old buildings and props outside the lots stay.
- `grass_map_ground_0_0.png`: `grass_map()` of cell 0,0 at 0.5 m. White = grass is the top
  surface; black = roads, walks, track, car parks, or no ground.
- `cmp-trees-overview.jpg`: top = after the yard step, bottom = also `drop_trees()` (run with
  `--drop-trees`). The old cone firs and bare street trees are gone; the trees left are the
  yard plants. The plants thread puts new models on the street tree points.
- `ground_qa.json`: counts (faces per texture, islands and faces cut), from the `--drop-trees` run.
