# 3D street data tools

1. `overture_dl.py OUTDIR S W N E type...` downloads Overture Maps layers for a box
   (buildings, transportation, base, places) from the public S3 bucket.
2. `process.py OUTDIR` turns them into GeoJSON (buildings, roads, landuse, infrastructure)
   and a stats report. Output for the pilot is in `data/streets-src/aloha-6km/` (gzipped).
3. `node tools/streets/build-streets.mjs [srcDir]` writes the game cell files to
   `docs/data/streets/` on the engine world grid (`src/engine/worldgrid.js`, 256 m cells).

Codes and palettes shared with the 3D view are in `src/data/streets.js`. The view is
`src/render/streets/` (built into `docs/inside3d.js`). Data license: `docs/data/streets/LICENSE.md` (ODbL).

## 15-mile area (Adam approved the download, 2026-12-16)

    python tools/streets/overture_dl.py /tmp/ov15 45.2563 -123.1958 45.7089 -122.5518 theme=buildings/type=building ...
    python tools/streets/process15.py /tmp/ov15 OUT_DIR

Raw Overture files (release 2026-11-18.0, the 15-mile square plus 1 km) are kept in project files
`map-data/overture-15mi/`. `process15.py` labels every building (rules: `LABELS.md`) and writes
one small JSON file per 2048 m chunk (buildings with labels, roads) for the white box
(`tools/whitebox/`) and for later street building. Heights of the ground: `tools/topo/` (10 m DEM).

Chunk file `chunks/chunk_X_Z.json.gz` (game metres, x east, z south): `buildings` and `roads`.
A building is `{id, t, u, k, n, also, s, q, h, f, a, p, ph?, px?}`: type, use, kind, name, other
game places inside, rule source, how sure, height m (null = none in the map, 0 stays 0), floors,
area m2, `p` = outer wall line of the biggest part `[[x, z], ...]`. `ph` = holes in that part
(courtyards), `px` = the other parts of a multi-part building, each `{p, ph?}`. `geom.py` makes
these fields; parts and holes under 1 m2 are left out. A road is `{c, w, n, p}`: class, width m,
name, centre line.
