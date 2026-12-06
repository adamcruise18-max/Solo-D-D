# Topographic (elevation) data for the game area (Adam, 2026-12-06: "find topographical map data
# for the game area"). Sources (public domain, U.S. Geological Survey 3D Elevation Program):
#   - 1/3 arc-second DEM (about 10 m), tiles n46w123 + n46w124: the whole 15-mile play area
#   - 1 m lidar DEM, project OR_PortlandMetro_B24 (flown 2024): the 6 km street area around home
# Heights are metres above sea level (NAVD88). Output is resampled onto the GAME grid, so it lines
# up with the streets: x = east metres, z = SOUTH metres from home (45.4826, -122.8738), the same
# equirectangular formula as src/core/cells.js (111320 m per degree of latitude).
#
#   python tools/topo/build-topo.py RAW_DIR OUT_DIR
# Needs rasterio + numpy (pip). Writes, for each area:
#   <name>.tif        float32 heights on the game grid (GeoTIFF with the game projection)
#   <name>-16bit.png  the same heights as a 16-bit greyscale heightmap (for Blender displacement)
#   <name>.json       size, spacing, min/max height, how to turn a PNG value into metres
import json, math, os, sys, glob
import numpy as np
import rasterio
from rasterio.warp import reproject, Resampling
from rasterio.transform import Affine
from rasterio.crs import CRS

RAW, OUT = sys.argv[1], sys.argv[2]
LAT0, LON0 = 45.4826, -122.8738
R = 111320 * 180 / math.pi  # sphere radius that gives 111320 m per degree, as the game does
# x = R*cos(lat0)*(lon-lon0); north = R*(lat-lat0); game z = -north
GAME = CRS.from_proj4(f'+proj=eqc +lat_ts={LAT0} +lat_0={LAT0} +lon_0={LON0} +x_0=0 +y_0=0 +R={R} +units=m +no_defs')
MILE = 1609.344

def build(name, sources, half, step, note):
    n = int(round(2 * half / step)) + 1  # samples at x = -half .. +half (cell corners included)
    tr = Affine(step, 0, -half - step / 2, 0, -step, half + step / 2)  # row 0 = north edge (z = -half)
    dst = np.full((n, n), np.nan, np.float32)
    for src_path in sources:
        with rasterio.open(src_path) as src:
            tmp = np.full((n, n), np.nan, np.float32)
            reproject(rasterio.band(src, 1), tmp, src_nodata=src.nodata, dst_transform=tr, dst_crs=GAME, dst_nodata=np.nan, resampling=Resampling.bilinear)
            dst = np.where(np.isnan(dst), tmp, dst)
    miss = int(np.isnan(dst).sum())
    if miss:  # fill small holes (water, lidar gaps) from the nearest row neighbour so meshes stay whole
        idx = np.where(~np.isnan(dst), np.arange(n)[None, :], 0); np.maximum.accumulate(idx, axis=1, out=idx)
        dst = np.where(np.isnan(dst), dst[np.arange(n)[:, None], idx], dst)
        dst = np.nan_to_num(dst, nan=float(np.nanmin(dst)))
    lo, hi = float(dst.min()), float(dst.max())
    os.makedirs(OUT, exist_ok=True)
    with rasterio.open(os.path.join(OUT, name + '.tif'), 'w', driver='GTiff', width=n, height=n, count=1, dtype='float32', crs=GAME, transform=tr, compress='deflate', predictor=3, tiled=True) as f:
        f.write(dst, 1)
    png = np.round((dst - lo) / (hi - lo) * 65535).astype(np.uint16)
    with rasterio.open(os.path.join(OUT, name + '-16bit.png'), 'w', driver='PNG', width=n, height=n, count=1, dtype='uint16') as f:
        f.write(png, 1)
    meta = {
        'name': name, 'note': note, 'samples': n, 'spacing_m': step,
        'x_range_m': [-half, half], 'z_range_m': [-half, half],
        'frame': 'game grid: x east, z south, metres from home 45.4826,-122.8738; row 0 is the north edge (z = -half), column 0 the west edge',
        'height_m': {'min': round(lo, 2), 'max': round(hi, 2), 'datum': 'NAVD88 (metres above sea level)'},
        'png_to_metres': f'h = min + value / 65535 * (max - min) = {lo:.3f} + value * {(hi - lo) / 65535:.6f}',
        'filled_samples': miss, 'sources': [os.path.basename(s) for s in sources],
        'licence': 'U.S. Geological Survey 3D Elevation Program (3DEP): public domain. Credit: "Elevation: USGS 3DEP".',
    }
    json.dump(meta, open(os.path.join(OUT, name + '.json'), 'w'), indent=1)
    print(name, n, 'x', n, 'min', round(lo, 1), 'max', round(hi, 1), 'filled', miss, flush=True)
    return dst, meta

# whole play area: 15-mile radius plus 1 km, 10 m spacing
build('portland-15mi-10m', sorted(glob.glob(os.path.join(RAW, 'USGS_13_*.tif'))), math.ceil((15 * MILE + 1000) / 10) * 10, 10,
      'USGS 3DEP 1/3 arc-second DEM, whole 15-mile play area plus 1 km')
# street area: 24 x 24 cells of 256 m = 6144 m, 1 m spacing
build('aloha-6km-1m', sorted(glob.glob(os.path.join(RAW, 'USGS_1M_*y504*.tif'))), 12 * 256, 1,
      'USGS 3DEP 1 m lidar DEM (OR_PortlandMetro_B24, 2024), the 6 km street area (cells -12..11)')
