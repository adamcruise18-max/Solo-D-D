"""Ring 1 houses with materials and yards, on the real ground (design/yards-and-exteriors.md 6.2).

    python tools/outdoor/yard_build.py SHELL_DIR DNA_DIR OUT_DIR [--months 0] [--samples 24]
        [--size 1400] [--only id,id] [--views id,id] [--no-render] [--world game/world] [--blend name]
        [--outside game/interiors/outside] [--game-look [--grass]] [--aerial]

SHELL_DIR: white-box shells (/mnt/project-files/blender/houses/ring1: <id>.glb + manifest.json).
Buildings that are not houses (manifest 'use' shop, office, school, portable, civic) read their
outside file (--outside) and get a lot (landscape.lot) instead of a yard.
DNA_DIR: house DNA (game/interiors/dna). For each house: import the shell, put it at its place,
apply the Texture DNA materials (game/build_exterior.apply), make the yard (game/landscape.py)
with the lot front at the map street edge, drop yard parts that land in another house or on a
road, and build it on the lidar ground (game/build_yard.py). Writes houses_ring1.blend,
yards_check.json and QA renders (overview + close views, overcast, CPU Cycles). --game-look: ground
library materials and new street trees as in the game (game/build_homeblock.py); --grass adds 3D grass. --aerial adds a
view from above of each close-view lot.
"""
import json
import math
import os
import sys

import bpy
import numpy as np
from mathutils import Matrix, Vector

HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.join(HERE, '..', '..')
sys.path.insert(0, HERE)
sys.path.insert(0, os.path.join(REPO, 'game'))
import plants  # noqa: E402
import landscape as Y  # noqa: E402
import build_exterior as X  # noqa: E402
import build_yard as B  # noqa: E402

TOPO = '/mnt/project-files/topo/aloha-6km-1m'
ZERO_M = 59.965774583790726  # home ground (tools/whitebox/whitebox.mjs)
STREETS = os.path.join(REPO, 'docs', 'data', 'streets')
OUTSIDE = os.path.join(REPO, 'game', 'interiors', 'outside')  # outside files of non-house buildings
PLACES = os.path.join(REPO, 'game', 'interiors', 'places')  # place-dna/1 of buildings that are not houses
PUBLIC = {0, 1, 2, 3, 4, 5, 6, 7, 20}  # streets a house faces (src/data/streets.js ROAD)
CAR = PUBLIC | {8, 10}                  # no yard part on these (service roads, parking aisles)
VARIANTS = 3                            # plant meshes per species
OLD_BUILDINGS = ('wallsHouse', 'wallsPlain', 'wallsShop', 'roofs')


def arg(name, default):
    a = sys.argv
    return type(default)(a[a.index(name) + 1]) if name in a else default


# --- ground: 1 m lidar, 3 x 3 m mean, minus zero_m (as tools/houses/shell.mjs) ---
def height_fn():
    from PIL import Image  # here, not at the top: UPBGE's Python has no PIL (game build)
    meta = json.load(open(TOPO + '.json'))
    img = np.asarray(Image.open(TOPO + '-16bit.png'), dtype=np.float32)
    k = (meta['height_m']['max'] - meta['height_m']['min']) / 65535
    base = meta['height_m']['min'] - ZERO_M
    x0, z0, s = meta['x_range_m'][0], meta['z_range_m'][0], meta['spacing_m']
    hgt, wid = img.shape

    def raw(x, z):
        fx, fz = (x - x0) / s, (z - z0) / s
        i, j = int(math.floor(fx)), int(math.floor(fz))
        u, v = fx - i, fz - j
        at = lambda a, b: img[min(hgt - 1, max(0, b)), min(wid - 1, max(0, a))]  # noqa: E731
        top = at(i, j) * (1 - u) + at(i + 1, j) * u
        bot = at(i, j + 1) * (1 - u) + at(i + 1, j + 1) * u
        return base + float(top * (1 - v) + bot * v) * k

    return lambda x, z: sum(raw(x + dx, z + dz) for dx in (-1, 0, 1) for dz in (-1, 0, 1)) / 9


# --- roads (docs/data/streets cells: [class, width dm, [x, z dm, ...], name]) ---
def load_roads(cells):
    out = []
    for cx, cz in cells:
        p = os.path.join(STREETS, f'{cx}_{cz}.json')
        if not os.path.exists(p):
            continue
        for r in json.load(open(p))['r']:
            pts = r[2]
            P = [(cx * 256 + pts[i] / 10, cz * 256 + pts[i + 1] / 10) for i in range(0, len(pts), 2)]
            out.append((r[0], r[1] / 10, P))
    return out


def seg_d(p, a, b):
    dx, dz = b[0] - a[0], b[1] - a[1]
    t = max(0.0, min(1.0, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / (dx * dx + dz * dz or 1e-9)))
    return math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dz)


def on_road(roads, p, classes, pad=0.0):
    return any(k in classes and seg_d(p, a, b) < w / 2 + pad for k, w, P in roads for a, b in zip(P, P[1:]))


def inside(poly, x, z):
    c = False
    for i in range(len(poly)):
        (xi, zi), (xj, zj) = poly[i], poly[i - 1]
        if (zi > z) != (zj > z) and x < (xj - xi) * (z - zi) / (zj - zi) + xi:
            c = not c
    return c


def to_world(place, x, z):
    y = math.radians(place['yaw_deg'])
    c, s = math.cos(y), math.sin(y)
    return place['x'] + x * c - z * s, place['z'] + x * s + z * c


def mesh_ground(objs):
    """Height (game metres) of the world ground mesh at world x, z (ray from above), else fb(x, z)."""
    if not objs:
        return None
    import bmesh
    from mathutils.bvhtree import BVHTree
    bm = bmesh.new()
    for o in objs:
        t = bmesh.new()
        t.from_mesh(o.data)
        bmesh.ops.transform(t, matrix=o.matrix_world, verts=t.verts)
        me = bpy.data.meshes.new('tmp_ground')
        t.to_mesh(me)
        t.free()
        bm.from_mesh(me)
        bpy.data.meshes.remove(me)
    tree = BVHTree.FromBMesh(bm)
    bm.free()

    def at(x, z, fb):
        hit = tree.ray_cast(Vector((x, -z, 2000.0)), Vector((0, 0, -1)))
        return hit[0].z if hit[0] is not None else fb(x, z)
    return at


def plant_lib():
    cache = {}

    def mesh(sp, i):
        key = (sp, i % VARIANTS)
        if key not in cache:
            ob = plants.make(sp, plants.DEFAULT_H[sp], seed=key[1] + 1, name=f'plant_{sp}_{key[1]}')
            cache[key] = ob.data
            bpy.data.objects.remove(ob)
        return cache[key]
    return mesh


def load_building(h, dna_dir, outside_dir=None, places_dir=None):
    """DNA of one shell. A house: its DNA file. A building that is not a house (manifest use):
    its outside file (shells thread, game/interiors/outside/<id>.json), with the texture block
    of its DNA file (dna_dir, else the place DNA in game/interiors/places/<id>.json) when there
    is one (else texture_dna uses its defaults)."""
    p = os.path.join(dna_dir, f"{h['id']}.json")
    if h.get('use', 'house') != 'house' and not os.path.exists(p):
        p = os.path.join(places_dir or PLACES, f"{h['id']}.json")
    d = json.load(open(p)) if os.path.exists(p) else None
    if h.get('use', 'house') == 'house':
        return d
    q = os.path.join(outside_dir or OUTSIDE, f"{h['id']}.json")
    if not os.path.exists(q):
        return d
    out = json.load(open(q))
    tex = dict((d or {}).get('texture') or {'id': h['id']})
    tex['use'] = out['exterior'].get('use') or h['use']
    out['texture'] = tex
    return out


def polys_of(d):
    """Footprints of a building: the main block and its annexes (plan frame)."""
    ex = d['exterior']
    return [ex['footprint']] + [a['footprint'] for a in ex.get('annexes') or []]


def lot_input(d, fm):
    """landscape.lot() input of a building that is not a house."""
    ex, tex = d['exterior'], d.get('texture') or {}
    b = dict(ex, id=d['id'], use=ex.get('use') or tex.get('use'), front_m=fm)
    if tex.get('year'):
        b['year'] = tex['year']
    if tex.get('condition') is not None:
        b['upkeep'] = tex['condition']
    return b


def check_parts(y, me, roads, near):
    """Drop yard parts in another house or on a car road. Returns (kept parts, dropped list)."""
    keep, drop = [], []
    for p in y['parts']:
        if p['kind'] == 'ground':
            keep.append(p)
            continue
        if p['kind'] in ('fence', 'wall'):
            n = max(1, math.ceil(math.hypot(p['x1'] - p['x0'], p['z1'] - p['z0'])))
            pts = [(p['x0'] + (p['x1'] - p['x0']) * k / n, p['z0'] + (p['z1'] - p['z0']) * k / n) for k in range(n + 1)]
            pad = 0.0
        else:
            pts, pad = [(p['x'], p['z'])], (min(p.get('w', 1), 3) / 2 if p['kind'] == 'plant' else .5)
        why = None
        for (x, z) in pts:
            w = to_world(me['place'], x, z)
            hit = next((o['id'] for o in near(w) if inside(o['poly'], *w)), None)
            if hit:
                why = f'in house {hit}'
                break
            if on_road(roads, w, CAR, pad):
                why = 'on a road'
                break
        if why:
            drop.append({'kind': p['kind'], 'what': p.get('species') or p.get('material') or p.get('model'), 'why': why})
        else:
            keep.append(p)
    return dict(y, parts=keep), drop


def front_m(place, roads):
    """Plan z of the first public street straight out from the front door (None past 30 m)."""
    for i in range(0, 121):
        if on_road(roads, to_world(place, 0, i * .25), PUBLIC):
            return i * .25
    return None


def lights_overcast(sc):
    w = sc.world or bpy.data.worlds.new('World')
    sc.world = w
    w.use_nodes = True
    bg = w.node_tree.nodes['Background']
    bg.inputs['Color'].default_value = (.55, .6, .66, 1)
    bg.inputs['Strength'].default_value = 1.6
    sun = bpy.data.objects.new('key_sun', bpy.data.lights.new('key_sun', 'SUN'))
    sun.data.energy, sun.data.angle = .6, math.radians(25)
    sun.rotation_euler = (math.radians(60), 0, 0)
    sc.collection.objects.link(sun)


def camera(sc, name, at, look, lens):
    cam = bpy.data.objects.new(name, bpy.data.cameras.new(name))
    sc.collection.objects.link(cam)
    cam.location = at
    cam.rotation_euler = (Vector(look) - Vector(at)).to_track_quat('-Z', 'Y').to_euler()
    cam.data.lens = lens
    cam.data.clip_end = 2000
    return cam


def import_world(world, houses):
    """Import the world cells under the buildings (game/world/cell_<cx>_<cz>.glb) without their
    old street buildings. Returns the new objects."""
    wobjs = []
    for cx, cz in sorted({(math.floor(h['place']['x'] / 256), math.floor(h['place']['z'] / 256)) for h in houses}):
        p = os.path.join(world, f'cell_{cx}_{cz}.glb')
        if os.path.exists(p):
            before = set(bpy.data.objects)
            bpy.ops.import_scene.gltf(filepath=p)
            new = [o for o in bpy.data.objects if o not in before]
            old = [o for o in new if o.name.startswith(OLD_BUILDINGS)]
            spots = [h for o in old for h in footprints(o)]
            for o in old:
                bpy.data.objects.remove(o)
            wobjs += [o for o in new if o not in old]
            if spots:
                import build_ground as G
                # The chimneys and roof units of the old buildings are props. Take them out
                # with their buildings, or they float in the air.
                G.clear(wobjs, spots, prefix='props', pad=0.6)
    return wobjs


def hull(pts):
    """Convex hull of 2D points, counter-clockwise (monotone chain)."""
    pts = sorted(set(pts))
    if len(pts) < 3:
        return pts
    def half(seq):
        out = []
        for p in seq:
            while len(out) >= 2 and ((out[-1][0] - out[-2][0]) * (p[1] - out[-2][1])
                                     - (out[-1][1] - out[-2][1]) * (p[0] - out[-2][0])) <= 0:
                out.pop()
            out.append(p)
        return out[:-1]
    return half(pts) + half(pts[::-1])


def footprints(ob):
    """Plan outline (game x, z) of each mesh island of an object: one per old building."""
    me = ob.data
    n = len(me.vertices)
    if not n:
        return []
    co = np.empty(n * 3)
    me.vertices.foreach_get('co', co)
    M = np.array(ob.matrix_world)
    co = co.reshape(-1, 3) @ M[:3, :3].T + M[:3, 3]
    ed = np.empty(len(me.edges) * 2, np.int64)
    me.edges.foreach_get('vertices', ed)
    root = list(range(n))
    def f(i):
        while root[i] != i:
            root[i] = root[root[i]]
            i = root[i]
        return i
    for a, b in ed.reshape(-1, 2):
        root[f(a)] = f(b)
    isl = {}
    for i in range(n):
        isl.setdefault(f(i), []).append((round(co[i, 0], 2), round(-co[i, 1], 2)))
    return [h for h in (hull(v) for v in isl.values()) if len(h) >= 3]


def game_ground(wobjs, sites, log=print):
    """Library ground materials, and (when build_ground has grade()) the ground cut under the
    buildings, before the yards are built so they follow the cut ground. sites: [(world polygon,
    floor_y)] from build_ground.building_sites()."""
    import build_ground as G
    grounds = [o for o in wobjs if o.type == 'MESH' and o.name.startswith('ground')]
    G.texture(grounds)
    if sites and hasattr(G, 'grade'):
        log('ground graded', G.grade(grounds, sites))


def sites_of(houses, dna_dir, outside_dir=None):
    """[(world polygon, floor_y)] of every building (build_ground.building_sites), or [] without it."""
    import build_ground as G
    if not hasattr(G, 'building_sites'):
        return []
    out = []
    for h in houses:
        d = load_building(h, dna_dir, outside_dir)
        if d and h.get('place') and h['place'].get('ground_y') is not None:
            out += G.building_sites(h['place'], d['exterior'])
    return out


def game_look(report, wobjs, gfn, grass_too=False, log=print, sites=()):
    """QA as the game shows it (game/build_homeblock.py), after the buildings: old street props in
    the lots out, new street trees on the map tree points (none in a lot or a building), and 3D
    grass if asked."""
    import build_ground as G
    hs = report['houses']
    roads = load_roads(sorted({(math.floor(h['place']['x'] / 256) + dx, math.floor(h['place']['z'] / 256) + dz)
                               for h in hs for dx in (-1, 0, 1) for dz in (-1, 0, 1)}))
    every = {r[0] for r in roads}
    lots = [G.lot_polygon(r['place'], r['lot']) for r in hs if r.get('lot')]
    props = [o for o in wobjs if o.name in bpy.data.objects]
    log('lot props cut', G.clear(props, lots, keep=lambda x, z: on_road(roads, (x, z), every, 0.5)))
    cells = sorted({(math.floor(h['place']['x'] / 256), math.floor(h['place']['z'] / 256)) for h in hs})
    pts = G.tree_points(cells)
    G.drop_trees([o for o in wobjs if o.name in bpy.data.objects], pts)
    plants.place_trees(pts, gfn, lots + [poly for poly, _y in sites], lod=1)
    log('street trees', len(pts))
    if grass_too:
        import grass
        gs = [o for o in bpy.context.scene.objects if o.type == 'MESH' and (o.name.startswith('ground') or '_ground' in o.name)]
        log('grass', grass.build(bpy.context.scene, gs, lots, log=log))


def build_houses(shell_dir, dna_dir, world, months=0, only=(), hf=None, wobjs=None, log=print, outside_dir=None):
    """Shells at their places with materials and yards, in the open scene. Used by main() and by
    game/build_homeblock.py (the game build). world: folder of the world cells to import (their
    old street buildings removed), or None with wobjs = world objects already in the scene.
    hf(x, z): ground height where the world ground mesh has none (None: 0).
    Returns (report, houses, gfn)."""
    hf = hf or (lambda x, z: 0.0)
    sc = bpy.context.scene
    man = json.load(open(os.path.join(shell_dir, 'manifest.json')))
    houses = [h for h in man['houses'] if h.get('place') and (not only or h['id'] in only)]
    dna = {h['id']: load_building(h, dna_dir, outside_dir) for h in houses}
    houses = [h for h in houses if dna[h['id']]]
    # Every building of the manifest is an obstacle for its neighbours' yards.
    allh = []
    for h in man['houses']:
        d = dna.get(h['id']) or (load_building(h, dna_dir, outside_dir) if h.get('place') else None)
        if h.get('place') and d:
            for fp in polys_of(d):
                allh.append({'id': h['id'], 'place': h['place'], 'poly': [to_world(h['place'], x, z) for x, z in fp]})
    cells = sorted({(math.floor(h['place']['x'] / 256) + dx, math.floor(h['place']['z'] / 256) + dz)
                    for h in houses for dx in (-1, 0, 1) for dz in (-1, 0, 1)})
    roads = load_roads(cells)
    # The white-box world cells (ground and props), without the old street buildings. Yards follow
    # their ground mesh (what the player walks on); the lidar is the fallback.
    if wobjs is None:
        wobjs = import_world(world, houses) if world else []
    wg = mesh_ground([o for o in wobjs if o.type == 'MESH' and o.name.startswith('ground')])
    gfn = (lambda x, z: wg(x, z, hf)) if wg else hf
    mesh = plant_lib()
    report = {'months': months, 'houses': []}

    for h in houses:
        d, pl = dna[h['id']], h['place']
        gy = pl['ground_y'] or 0.0
        others = [o for o in allh if o['id'] != h['id']]
        near = lambda w: [o for o in others if math.hypot(o['place']['x'] - w[0], o['place']['z'] - w[1]) < 60]  # noqa: E731,B023
        here = (pl['x'], pl['z'])
        hroads = [r for r in roads if any(seg_d(here, a, b) < 90 for a, b in zip(r[2], r[2][1:]))]
        fm = front_m(pl, hroads)
        if h.get('use', 'house') != 'house':
            y = Y.lot(lot_input(d, fm), months)
        else:
            y = Y.yard(dict(d['yard'], front_m=fm) if fm is not None else dict(d['yard']), months)
        y, dropped = check_parts(y, h, hroads, near)
        # Shell at its place; yard under the same empty.
        before = set(bpy.data.objects)
        bpy.ops.import_scene.gltf(filepath=os.path.join(shell_dir, h['file']))
        objs = [o for o in bpy.data.objects if o not in before]
        root = bpy.data.objects.new(f"house_{h['id']}", None)
        sc.collection.objects.link(root)
        root.matrix_world = Matrix.Translation((pl['x'], -pl['z'], gy)) @ Matrix.Rotation(-math.radians(pl['yaw_deg']), 4, 'Z')
        for o in objs:
            o.parent = root
        tdna = X.apply(objs, d, months)
        owns = polys_of(d)
        ground = lambda x, z: gfn(*to_world(pl, x, z)) - gy  # noqa: E731,B023

        def cut(x, z, owns=owns, pl=pl, near=near, hroads=hroads):
            if any(inside(own, x, z) for own in owns):
                return True
            w = to_world(pl, x, z)
            return on_road(hroads, w, CAR) or any(inside(o['poly'], *w) for o in near(w))
        B.build(y, root, mesh, ground=ground, cut=cut)
        report['houses'].append({'id': h['id'], 'year': tdna['year'], 'walls': tdna['surfaces']['wall_primary']['material'],
                                 'accent': (tdna['surfaces'].get('wall_accent') or {}).get('material'),
                                 'use': h.get('use', 'house'), 'roof': tdna['surfaces']['roof']['material'],
                                 'front_m': fm, 'front': (y['dna'].get('front') or {}).get('why'), 'parts': len(y['parts']), 'dropped': dropped,
                                 'place': pl, 'lot': y.get('lot')})
        log(h['id'], 'front', fm, 'parts', len(y['parts']), 'dropped', len(dropped), flush=True)

    return report, houses, gfn


def clear_eye(sc, eyes, target, reach=45.0):
    """The eye point (of `eyes`) that sees `target` (a point just in front of the building) best:
    fewest blocked lines of sight (to the target and to four points 1 m round it). One BVH of
    the meshes near the target, old street props too (Scene.ray_cast builds every object's
    tree on each call: far too slow with hundreds of plants)."""
    from mathutils.bvhtree import BVHTree
    verts, polys = [], []
    for o in sc.objects:
        if o.type != 'MESH' or o.name.startswith('ground'):
            continue
        M, me = o.matrix_world, o.data
        big = o.name.startswith('props')
        if not big:
            c = M @ (sum((Vector(b) for b in o.bound_box), Vector()) / 8)
            if (c.xy - target.xy).length > reach:
                continue
        co = [M @ v.co for v in me.vertices]
        for p in me.polygons:
            if big and (co[p.vertices[0]].xy - target.xy).length > reach:
                continue
            n = len(verts)
            verts += [co[i] for i in p.vertices]
            polys.append(list(range(n, n + len(p.vertices))))
    tree = BVHTree.FromPolygons(verts, polys) if polys else None
    best, eye_best = None, eyes[0]
    for eye in eyes:
        near = 1e9  # nearest thing on the lines of sight; a branch at the lens is the worst
        for off in (Vector((0, 0, 0)), Vector((1, 0, 0)), Vector((-1, 0, 0)), Vector((0, 1, 0)), Vector((0, 0, 1))):
            d = target + off - eye
            hit = tree.ray_cast(eye, d.normalized(), d.length - .3) if tree else (None,)
            if hit[0] is not None:
                near = min(near, hit[3])
        if near == 1e9:
            return eye
        if best is None or near > best:
            best, eye_best = near, eye
    return eye_best


def main():
    a = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else sys.argv[1:]
    shell_dir, dna_dir, out = a[:3]
    months = arg('--months', 0)
    only = set(arg('--only', '').split(',')) - {''}
    os.makedirs(out, exist_ok=True)
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    world = arg('--world', os.path.join(REPO, 'game', 'world'))
    look = '--game-look' in sys.argv
    outside = arg('--outside', OUTSIDE)
    if look:  # import the world here, so it gets the game ground before the yards go on it
        man = json.load(open(os.path.join(shell_dir, 'manifest.json')))
        wobjs = import_world(world, [h for h in man['houses'] if h.get('place') and (not only or h['id'] in only)])
        sites = sites_of([h for h in man['houses'] if h.get('place')], dna_dir, outside)
        game_ground(wobjs, sites)
    report, houses, gfn = build_houses(shell_dir, dna_dir, None if look else world, months, only, height_fn(),
                                       wobjs=wobjs if look else None, outside_dir=outside)
    if look:
        game_look(report, wobjs, gfn, '--grass' in sys.argv, sites=sites)
    dna = {h['id']: load_building(h, dna_dir, outside) for h in houses}
    report['dropped'] = sum(len(r['dropped']) for r in report['houses'])
    json.dump(report, open(os.path.join(out, 'yards_check.json'), 'w'), indent=1)

    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(out, arg('--blend', 'houses_ring1.blend')))
    if '--no-render' in sys.argv:
        return

    lights_overcast(sc)
    sc.render.engine = 'CYCLES'
    sc.cycles.device = 'CPU'
    sc.cycles.samples = arg('--samples', 24)
    sc.cycles.use_denoising = True
    sc.cycles.transparent_max_bounces = 64  # many leaf and twig cards in a row: else they render black
    sc.view_settings.view_transform = 'AgX'
    size = arg('--size', 1400)
    sc.render.resolution_x, sc.render.resolution_y = size, int(size * 9 / 16)
    xs = [h['place']['x'] for h in houses]
    zs = [h['place']['z'] for h in houses]
    cx, cz = (min(xs) + max(xs)) / 2, (min(zs) + max(zs)) / 2
    span = max(40.0, max(xs) - min(xs), max(zs) - min(zs))
    g0 = gfn(cx, cz)
    shots = [('overview', camera(sc, 'cam_over', (cx, -(cz + span * .75), g0 + span * .55), (cx, -cz, g0), 24))]
    pick = sorted(houses, key=lambda h: (dna[h['id']].get('texture') or {}).get('year') or 1978)
    views = [h for h in houses if h['id'] in set(arg('--views', '').split(','))]
    for h in views or ([pick[0], pick[len(pick) // 2], pick[-1]] if len(pick) > 2 else pick):
        pl = h['place']
        fz = (dna[h['id']].get('yard', {}).get('z_front') or 0) + (9 if h.get('use', 'house') == 'house' else 16)
        aim = to_world(pl, 1, -3)
        at = Vector((aim[0], -aim[1], gfn(*aim) + 2.2))
        eyes = []
        for up in (1.7, 5.0):  # eye height; 5 m sees over hedges and low branches
            for ex, ez in ((-7, fz), (7, fz), (0, fz + 3), (-11, fz + 6), (11, fz + 6), (0, fz + 10), (-16, 6), (16, 6)):
                e = to_world(pl, ex, ez)
                eyes.append(Vector((e[0], -e[1], gfn(*e) + up)))
        front = to_world(pl, 1, .8)  # just in front of the front wall: the lines of sight end here
        eye = clear_eye(sc, eyes, Vector((front[0], -front[1], gfn(*front) + 2.2)))
        shots.append((f"house_{h['id']}", camera(sc, 'cam_' + h['id'], tuple(eye), tuple(at), 26)))
        if '--aerial' in sys.argv:  # a view from above, to see the whole lot
            r = 16 if h.get('use', 'house') == 'house' else 30
            e, a2 = to_world(pl, -.5 * r, fz + r), to_world(pl, 0, -.3 * r)
            shots.append((f"aerial_{h['id']}", camera(sc, 'cama_' + h['id'], (e[0], -e[1], gfn(*e) + .8 * r),
                                                       (a2[0], -a2[1], gfn(*a2) + 1), 30)))
    for name, cam in shots:
        sc.camera = cam
        sc.render.filepath = os.path.join(out, f'{name}.png')
        bpy.ops.render.render(write_still=True)
        print('rendered', name, flush=True)


if __name__ == '__main__':
    main()
