# Label every building of the 15-mile area and write one JSON file per 2048 m chunk.
#   python tools/streets/process15.py IN_DIR OUT_DIR [--poi map-data/poi-15mi-97078.csv]
# IN_DIR: Overture parquet files from overture_dl.py. Rules: tools/streets/LABELS.md.
# Output (OUT_DIR): chunks/chunk_<X>_<Z>.json.gz, buildings-labelled.parquet, labels-report.json.
# Frame: game metres, x east, z south, home 45.4826,-122.8738 (same as process.py and the white box).
import sys, os, json, gzip, math, csv, time, collections as C
import numpy as np, pyarrow as pa, pyarrow.parquet as pq, shapely
from shapely import STRtree
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from labels import label

IN, OUT = sys.argv[1], sys.argv[2]
POI = sys.argv[sys.argv.index('--poi') + 1] if '--poi' in sys.argv else '/mnt/project-files/map-data/poi-15mi-97078.csv'
RADIUS, KEEP_R, CHUNK = 24140, 24140 + 300, 2048
LAT0, LON0 = 45.4826, -122.8738
p = math.radians(LAT0)
MLAT = 111132.92 - 559.82 * math.cos(2 * p) + 1.175 * math.cos(4 * p)
MLON = 111412.84 * math.cos(p) - 93.5 * math.cos(3 * p)
TAG_USE = {'shop=convenience': 'convenience', 'amenity=fuel': 'gas', 'amenity=clinic': 'clinic', 'shop=supermarket': 'supermarket',
           'amenity=pharmacy': 'pharmacy', 'amenity=fire_station': 'fire', 'shop=hardware': 'hardware',
           'shop=doityourself': 'hardware', 'shop=outdoor': 'outdoor', 'amenity=hospital': 'hospital'}
# Road width (m) by class for the white box.
ROAD_W = {'motorway': 14, 'trunk': 12, 'primary': 12, 'secondary': 10, 'tertiary': 8, 'residential': 7, 'unclassified': 6,
          'living_street': 6, 'service': 4, 'track': 3, 'cycleway': 2, 'footway': 1.5, 'path': 1.2, 'steps': 1.5,
          'pedestrian': 4, 'bridleway': 2, 'unknown': 5}
t0 = time.time()
def log(*a): print(f'{time.time() - t0:6.1f}s', *a, flush=True)
def to_game(g):  # lon/lat geometry -> game metres (x east, z south)
    return shapely.transform(g, lambda c: np.column_stack([(c[:, 0] - LON0) * MLON, -(c[:, 1] - LAT0) * MLAT]))
def nm(names): return (names or {}).get('primary')

# ---------- buildings ----------
B = pq.read_table(f'{IN}/building.parquet', columns=['id', 'geometry', 'class', 'subtype', 'height', 'num_floors', 'names']).to_pydict()
bg = to_game(shapely.from_wkb(B['geometry']))
cen = shapely.centroid(bg)
cx, cz = shapely.get_x(cen), shapely.get_y(cen)
keep = np.hypot(cx, cz) <= KEEP_R
idx = np.nonzero(keep)[0]
bg, cen, cx, cz = bg[idx], cen[idx], cx[idx], cz[idx]
area = shapely.area(bg)
log('buildings', len(idx), 'of', len(B['id']))

# ---------- places inside footprints ----------
P = pq.read_table(f'{IN}/place.parquet', columns=['geometry', 'confidence', 'operating_status', 'basic_category', 'taxonomy', 'brand', 'names']).to_pydict()
pg = to_game(shapely.from_wkb(P['geometry']))
pairs = STRtree(pg).query(bg, predicate='contains')
inside = C.defaultdict(list)
for bi, pi in zip(*pairs):
    inside[bi].append(pi)
def pdict(i):
    br = P['brand'][i]
    return {'cat': P['basic_category'][i], 'hierarchy': ((P['taxonomy'][i] or {}).get('hierarchy') or []), 'conf': P['confidence'][i],
            'status': P['operating_status'][i], 'brand': nm((br or {}).get('names')) if br else None, 'name': nm(P['names'][i])}
log('places inside buildings', len(pairs[0]))

# ---------- land use around each building (smallest area that has a rule) ----------
from labels import LAND
L = pq.read_table(f'{IN}/land_use.parquet', columns=['geometry', 'subtype', 'class', 'names']).to_pydict()
lkeys = list(zip(L['subtype'], L['class']))
lsel = [i for i, k in enumerate(lkeys) if k in LAND]
lg = to_game(shapely.from_wkb([L['geometry'][i] for i in lsel]))
lg = np.array([g if g.geom_type in ('Polygon', 'MultiPolygon') else None for g in lg], dtype=object)
ok = np.array([g is not None for g in lg])
lsel = [s for s, o in zip(lsel, ok) if o]; lg = lg[ok]
larea = shapely.area(lg)
pairs = STRtree(lg).query(cen, predicate='within')
land = {}
for bi, li in zip(*pairs):
    if bi not in land or larea[li] < larea[land[bi]]:
        land[bi] = li
log('buildings in a land use area', len(land))

# ---------- game place list (OpenStreetMap) ----------
poi_of = {}
poi_rows = []
with open(POI, newline='') as f:
    for r in csv.DictReader(f):
        use = TAG_USE.get(r['osm_tag'])
        if not use: continue
        x = (float(r['lon']) - LON0) * MLON; z = -(float(r['lat']) - LAT0) * MLAT
        poi_rows.append({'use': use, 'name': r['name'] or r['brand'] or use, 'x': x, 'z': z, 'url': r['osm_url']})
ptree = STRtree(bg)
sheds = {'roof', 'carport', 'shelter', 'garage', 'garages', 'shed'}
for k, pr in enumerate(poi_rows):
    pt = shapely.Point(pr['x'], pr['z'])
    hit = ptree.query(pt, predicate='within')
    cand = list(hit)
    if not cand:
        near = ptree.query(pt, predicate='dwithin', distance=40)
        cand = sorted(near, key=lambda i: (B['class'][idx[i]] in sheds, shapely.distance(bg[i], pt)))
    else:
        cand = sorted(cand, key=lambda i: B['class'][idx[i]] in sheds)
    pr['building'] = int(cand[0]) if cand else None
    if cand:
        poi_of.setdefault(cand[0], []).append((pr['use'], pr['name']))
log('game places on a building', sum(1 for p_ in poi_rows if p_['building'] is not None), 'of', len(poi_rows))

# ---------- label ----------
labs = []
for i in range(len(idx)):
    j = idx[i]
    b = {'class': B['class'][j], 'subtype': B['subtype'][j], 'area': float(area[i]), 'name': nm(B['names'][j]),
         'height': B['height'][j], 'floors': B['num_floors'][j]}
    lu = lkeys[lsel[land[i]]] if i in land else None
    ln = nm(L['names'][lsel[land[i]]]) if i in land else None
    labs.append(label(b, poi=poi_of.get(i), places=[pdict(k) for k in inside.get(i, ())], land=lu, land_name=ln))
log('labelled')

# ---------- roads and rails ----------
S = pq.read_table(f'{IN}/segment.parquet', columns=['geometry', 'subtype', 'class', 'subclass', 'names']).to_pydict()
sg = to_game(shapely.from_wkb(S['geometry']))
mid = shapely.line_interpolate_point(sg, 0.5, normalized=True)
mx, mz = shapely.get_x(mid), shapely.get_y(mid)
roads = []
for i in np.nonzero(np.hypot(mx, mz) <= KEEP_R)[0]:
    st, cl, sc = S['subtype'][i], S['class'][i], S['subclass'][i]
    if st == 'water': continue
    if st == 'rail': w, c = 3, 'rail'
    else:
        c = 'sidewalk' if sc == 'sidewalk' else 'driveway' if sc == 'driveway' else (cl or 'unknown')
        w = 1.8 if c == 'sidewalk' else 3 if c == 'driveway' else ROAD_W.get(cl or 'unknown', 5)
    roads.append((i, c, w))
log('road and rail segments', len(roads))

# ---------- write ----------
os.makedirs(f'{OUT}/chunks', exist_ok=True)
def ckey(x, z): return (math.floor(x / CHUNK), math.floor(z / CHUNK))
def ring(g):
    if g.geom_type == 'MultiPolygon': g = max(g.geoms, key=lambda q: q.area)
    return [[round(x, 1), round(z, 1)] for x, z in list(g.exterior.coords)[:-1]]
chunks = C.defaultdict(lambda: {'buildings': [], 'roads': []})
for i in range(len(idx)):
    j, lb = idx[i], labs[i]
    h = B['height'][j]
    chunks[ckey(cx[i], cz[i])]['buildings'].append({'id': B['id'][j], 't': lb['type'], 'u': lb['use'], 'k': lb['kind'], 'n': lb['name'], 'also': lb['also'],
        's': lb['src'], 'q': lb['sure'], 'h': round(h, 1) if h else None, 'f': B['num_floors'][j], 'a': round(float(area[i])), 'p': ring(bg[i])})
for i, c, w in roads:
    g = sg[i]
    lines = g.geoms if g.geom_type == 'MultiLineString' else [g]
    for ln in lines:
        chunks[ckey(mx[i], mz[i])]['roads'].append({'c': c, 'w': w, 'n': nm(S['names'][i]), 'p': [[round(x, 1), round(z, 1)] for x, z in ln.coords]})
for (X, Z), d in chunks.items():
    with gzip.open(f'{OUT}/chunks/chunk_{X}_{Z}.json.gz', 'wt') as f:
        json.dump({'chunk': [X, Z], 'size_m': CHUNK, 'frame': 'game metres, x east, z south, home 0,0', **d}, f, separators=(',', ':'))
log('chunks', len(chunks))
tab = pa.table({'id': [B['id'][j] for j in idx], 'type': [l['type'] for l in labs], 'use': [l['use'] for l in labs],
                'kind': [l['kind'] for l in labs], 'src': [l['src'] for l in labs], 'sure': [l['sure'] for l in labs],
                'name': [l['name'] for l in labs], 'also': [','.join(l['also']) if l['also'] else None for l in labs], 'x': cx.round(1), 'z': cz.round(1), 'area_m2': area.round(1),
                'height': [B['height'][j] for j in idx], 'class': [B['class'][j] for j in idx]})
pq.write_table(tab, f'{OUT}/buildings-labelled.parquet', compression='zstd')

# ---------- report ----------
def cnt(key): return dict(C.Counter(l[key] for l in labs).most_common())
bad = [{'use': p_['use'], 'name': p_['name'], 'url': p_['url'], 'got': (labs[p_['building']]['type'], labs[p_['building']]['use']) if p_['building'] is not None else None}
       for p_ in poi_rows if p_['building'] is None or p_['use'] not in [labs[p_['building']]['use']] + (labs[p_['building']]['also'] or [])]
rep = {'buildings': len(labs), 'by_type': cnt('type'), 'by_src': cnt('src'), 'by_sure': cnt('sure'),
       'by_use': cnt('use'), 'type_by_src': {s: dict(C.Counter(l['type'] for l in labs if l['src'] == s).most_common()) for s in cnt('src')},
       'game_places': {'total': len(poi_rows), 'on_building_with_right_use': len(poi_rows) - len(bad), 'not_matched': bad},
       'roads': len(roads), 'chunks': len(chunks), 'overture_release': '2026-11-18.0',
       'licence': 'ODbL (OpenStreetMap) and the Overture licences in data/streets-src/LICENSE.md'}
json.dump(rep, open(f'{OUT}/labels-report.json', 'w'), indent=1)
log('done; game places right', rep['game_places']['on_building_with_right_use'], 'of', len(poi_rows))
