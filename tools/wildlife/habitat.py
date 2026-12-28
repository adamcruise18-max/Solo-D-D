"""Land letters for the animals (design/animals.md): game/world/habitat.json from the OpenStreetMap
land use, buildings and roads of a region (data/streets-src/). Pure Python.

    python tools/wildlife/habitat.py data/streets-src/aloha-6km game/world/habitat.json

Each 256 m cell "i_j" (x = i * 256 .. east, z = j * 256 .. south) has 64 letters, row by row from its
north-west corner, one for each 32 m square: h homes, g lawn or park, f field, w wood or scrub,
t wetland, a water, b building, r road, . other. The letter is the land at the middle of the square."""
import gzip
import json
import math
import os
import sys

LAT0, LON0 = 45.4826, -122.8738   # the game's zero point (src/sun.js)
M = 111320.0                      # metres per degree, as the game does
CELL, STEP = 256, 32
N = CELL // STEP
CLASS = {
    'h': ('residential', 'garden', 'garages'),
    'g': ('grass', 'park', 'pitch', 'playground', 'village_green', 'recreation_ground', 'dog_park', 'schoolyard', 'school'),
    'f': ('farmland', 'meadow', 'grassland', 'orchard', 'farmyard', 'greenfield', 'plant_nursery', 'allotments'),
    'w': ('wood', 'forest', 'scrub', 'nature_reserve', 'shrubbery'),
    't': ('wetland',),
    'a': ('water', 'pond', 'basin'),
}
ORDER = 'hgfwta'                  # a later letter wins where areas overlap
ROAD_HALF = 5.0


def xy(p):
    return (p[0] - LON0) * M * math.cos(math.radians(LAT0)), -(p[1] - LAT0) * M


def load(folder, name):
    with gzip.open(os.path.join(folder, name + '.geojson.gz')) as f:
        return json.load(f)['features']


def polygons(geom):
    if geom['type'] == 'Polygon':
        return [geom['coordinates']]
    return geom['coordinates'] if geom['type'] == 'MultiPolygon' else []


def inside(x, z, rings):
    """Even-odd test over the outline and the holes."""
    c = False
    for r in rings:
        j = len(r) - 1
        for i in range(len(r)):
            (x1, z1), (x2, z2) = r[i], r[j]
            if (z1 > z) != (z2 > z) and x < (x2 - x1) * (z - z1) / (z2 - z1) + x1:
                c = not c
            j = i
    return c


def fill(grid, half, rings, letter, over=None):
    xs = [p[0] for p in rings[0]]
    zs = [p[1] for p in rings[0]]
    lo = lambda v: max(-half, math.floor(v / STEP))
    hi = lambda v: min(half - 1, math.floor(v / STEP))
    for b in range(lo(min(zs)), hi(max(zs)) + 1):
        for a in range(lo(min(xs)), hi(max(xs)) + 1):
            if (over is None or grid.get((a, b)) in over) and inside((a + .5) * STEP, (b + .5) * STEP, rings):
                grid[(a, b)] = letter


def road(grid, half, line):
    for (x1, z1), (x2, z2) in zip(line, line[1:]):
        n = max(1, int(math.hypot(x2 - x1, z2 - z1) / 4))
        for i in range(n + 1):
            x, z = x1 + (x2 - x1) * i / n, z1 + (z2 - z1) * i / n
            a, b = math.floor(x / STEP), math.floor(z / STEP)
            if -half <= a < half and -half <= b < half and \
                    math.hypot(x - (a + .5) * STEP, z - (b + .5) * STEP) <= ROAD_HALF:
                grid[(a, b)] = 'r'


def build(folder, size_km=6.0):
    half = int(size_km * 1000 / 2 // CELL) * N   # whole cells only
    by = {c: k for k, cs in CLASS.items() for c in cs}
    grid = {}
    land = [(by[f['properties'].get('class')], f['geometry']) for f in load(folder, 'landuse')
            if f['properties'].get('class') in by]
    for letter in ORDER:
        for k, g in land:
            if k == letter:
                for poly in polygons(g):
                    fill(grid, half, [[xy(p) for p in r] for r in poly], letter)
    for f in load(folder, 'roads'):
        g = f['geometry']
        if g['type'] == 'LineString' and f['properties'].get('class') not in ('footway', 'path', 'steps', 'cycleway'):
            road(grid, half, [xy(p) for p in g['coordinates']])
    for f in load(folder, 'buildings'):
        for poly in polygons(f['geometry']):
            fill(grid, half, [[xy(p) for p in r] for r in poly], 'b')
    cells = {}
    n = half // N
    for i in range(-n, n):
        for j in range(-n, n):
            cells['%d_%d' % (i, j)] = ''.join(grid.get((i * N + a, j * N + b), '.') for b in range(N) for a in range(N))
    return cells


if __name__ == '__main__':
    cells = build(sys.argv[1])
    with open(sys.argv[2], 'w', encoding='utf8') as f:
        json.dump({'_about': 'Land letters for the animals (tools/wildlife/habitat.py). (c) OpenStreetMap contributors, ODbL',
                   'region': 'pnw', 'cell': CELL, 'step': STEP, 'cells': cells}, f, indent=0)
    from collections import Counter
    print(len(cells), 'cells', Counter(''.join(cells.values())))
