# Terrain heights (topography)

Source: USGS 3D Elevation Program (3DEP), public domain. Credit: "Elevation: USGS 3DEP".
Download (reachable from cloud sessions), from `https://prd-tnm.s3.amazonaws.com/StagedProducts/Elevation/`:
- 10 m: `13/TIFF/current/n46w123/USGS_13_n46w123.tif`, `.../n46w124/USGS_13_n46w124.tif`
- 1 m lidar (OR_PortlandMetro_B24, 2024): `1m/Projects/OR_PortlandMetro_B24/TIFF/USGS_1M_10_x5{0,1}y50{3,4,5}_*.tif`

Python venv: `pip install bpy==5.3.0 rasterio pyproj pillow`.

1. `python tools/topo/build-topo.py RAW_DIR OUT_DIR` reprojects to the game grid
   (x east, z south, metres from HOME, src/core/cells.js). Per area it writes
   `<name>.tif` (float32 metres, NAVD88), `<name>-16bit.png` and `<name>.json`
   (spacing, range, `png_to_metres`). Areas: `portland-15mi-10m` (15 mi + 1 km),
   `aloha-6km-1m` (the 576 street cells).
2. `python tools/topo/terrain.py OUT_DIR OUT.blend [--home-step 2] [--wide-step 50] [--preview png]`
   builds collection "Terrain 6 km" (one mesh per 256 m cell, `terrain_cx_cz`) and the hidden
   "Terrain 15 mi" mesh. Blender z = height - home height (59.93 m, `scene['terrain_zero_m']`).

Checks done: home 59.9 m, Council Crest 327 m, Willamette ~2 m; 1 m vs 10 m median diff 0.0 m;
lidar hillshade lines up with the street roads. Not done: streets still sit at y = 0 (no drape).

## Drape streets and buildings on the terrain

`python tools/topo/drape.py BLENDER_DIR TOPO_DIR OUT.blend [--ring N] [--preview png]`
(BLENDER_DIR = the export of tools/blender/export.mjs; `--ring 1` = the 3x3 cells round home,
default all 576; `--rows -12,-1` keeps the north half, as project files take at most ~500 MB a file). Blender z stays "height minus home height" (`scene['terrain_zero_m']`).
- Ground (roads, walks, grass): the ground surface is flat triangles on a 4 m grid (`--split`).
  Every ground layer is cut on the same grid lines, so all layers lie exactly on that surface
  and grass cannot come up through a road. Paint order (grass, then roads, then crosswalks)
  becomes lifts of 1.5 cm steps (at most 15 cm). The lidar is blurred first (`--smooth`, 3 m)
  to take out small bumps, and the ground uses smooth shading.
- Buildings (walls + roofs): parts that touch in plan are one group; the group moves up by the
  median ground height under it, so it stays square. Wall bottoms then reach down to the ground
  below them (a foundation), so no wall floats on the downhill side.
- Props: a small part (< 8 m) moves by the height under its middle; a long part (fence, rail)
  follows the ground per vertex.
- Terrain 15 mi: the wide mesh with the 6 km area cut out, so the hills round the town show.
