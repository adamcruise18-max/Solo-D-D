"""QA of design/world-ground.md on the ring 1 yard scene of tools/outdoor/yard_build.py.

    python tools/ground/qa.py SHELL_DIR DNA_DIR OUT_DIR [--samples 16] [--size 1200] [--views id,id]
        [--no-before] [--drop-trees] [--grade]
    (bpy 5.3 module; SHELL_DIR /mnt/project-files/blender/houses/ring1, DNA_DIR game/interiors/dna)

Builds the yard scene with yard_build.main (no render), but keeps the old street buildings. Renders
the 'before' views (old buildings hidden, as yard_build does), then runs build_ground: texture() on the world ground, clear() of the props in
the 44 lots (not on roads or walks), clear() of the old houses under the 44 shells only. Renders the
same views 'after'. Writes ground_qa.blend, ground_qa.json (counts), before-/after-<view>.png and
grass_map_<ground object>.png (grass_map(): white = grass is the top surface).
--grade: grade() cuts the ground under the shells first, before the yards read the ground mesh.
"""
import json
import math
import os
import re
import sys

import bpy
from PIL import Image
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.join(HERE, '..', '..')
sys.path.insert(0, os.path.join(REPO, 'tools', 'outdoor'))
sys.path.insert(0, os.path.join(REPO, 'game'))
import yard_build as YB  # noqa: E402
import build_ground as G  # noqa: E402

CELL_OBJ = re.compile(r'^(ground|props|wallsHouse|wallsPlain|wallsShop|roofs)_-?\d+_-?\d+')


def road_keep(roads, pad=0.5):
    """keep(x, z): True on any road or walk of the street cells (half width + pad)."""
    A, B, W = [], [], []
    for _cls, w, P in roads:
        for a, b in zip(P, P[1:]):
            A.append(a)
            B.append(b)
            W.append(w / 2 + pad)
    A, B, W = np.array(A), np.array(B), np.array(W)
    D = B - A
    L2 = np.maximum((D ** 2).sum(1), 1e-9)

    def keep(x, z):
        p = np.array([x, z])
        t = np.clip(((p - A) * D).sum(1) / L2, 0, 1)
        return bool((np.hypot(*(p - A - t[:, None] * D).T) < W).any())
    return keep


def main():
    a = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else sys.argv[1:]
    shell_dir, dna_dir, out = a[:3]
    opt = lambda k, d: type(d)(a[a.index(k) + 1]) if k in a else d  # noqa: E731
    os.makedirs(out, exist_ok=True)
    with open(os.path.join(shell_dir, 'manifest.json')) as f:
        man = json.load(f)
    houses = [h for h in man['houses'] if h.get('place')]
    place = {h['id']: h['place'] for h in houses}
    lots = {}
    build = YB.B.build

    def capture(y, parent, *args, **kw):  # the lot of every yard, as yard_build makes it
        hid = parent.name[len('house_'):]
        lots[hid] = G.lot_polygon(place[hid], y['lot'])
        return build(y, parent, *args, **kw)
    YB.B.build = capture
    graded = {}
    mesh_ground = YB.mesh_ground
    if '--grade' in a:  # the yards follow the ground mesh, so the cut comes first
        def grade_first(objs):
            sites = [s for h in houses for s in G.building_sites(
                h['place'], json.load(open(os.path.join(dna_dir, f"{h['id']}.json")))['exterior'])]
            graded.update(G.grade(objs, sites))
            return mesh_ground(objs)
        YB.mesh_ground = grade_first
    YB.OLD_BUILDINGS = ('\0',)  # keep the old street buildings: the cut below takes only those under shells
    sys.argv = [sys.argv[0], shell_dir, dna_dir, out, '--no-render']
    YB.main()
    YB.mesh_ground = mesh_ground

    sc = bpy.context.scene
    world = [o for o in sc.objects if o.type == 'MESH' and CELL_OBJ.match(o.name)]
    ground = [o for o in world if o.name.startswith('ground')]
    hf = YB.height_fn()
    wg = YB.mesh_ground(ground)
    gfn = (lambda x, z: wg(x, z, hf)) if wg else hf
    dna = {h['id']: json.load(open(os.path.join(dna_dir, f"{h['id']}.json"))) for h in houses}
    foots = [G.plan_polygon(place[i], dna[i]['exterior']['footprint']) for i in place]
    cells = sorted({(math.floor(p['x'] / 256) + dx, math.floor(p['z'] / 256) + dz)
                    for p in place.values() for dx in (-1, 0, 1) for dz in (-1, 0, 1)})
    keep = road_keep(YB.load_roads(cells))

    # views: the overview and three houses (oldest, middle, newest), as yard_build picks them
    YB.lights_overcast(sc)
    sc.render.engine = 'CYCLES'
    sc.cycles.device = 'CPU'
    sc.cycles.samples = opt('--samples', 16)
    sc.cycles.use_denoising = True
    sc.view_settings.view_transform = 'AgX'
    size = opt('--size', 1200)
    sc.render.resolution_x, sc.render.resolution_y = size, int(size * 9 / 16)
    xs = [p['x'] for p in place.values()]
    zs = [p['z'] for p in place.values()]
    cx, cz = (min(xs) + max(xs)) / 2, (min(zs) + max(zs)) / 2
    span = max(40.0, max(xs) - min(xs), max(zs) - min(zs))
    g0 = gfn(cx, cz)
    shots = [('overview', YB.camera(sc, 'cam_over', (cx, -(cz + span * .75), g0 + span * .55), (cx, -cz, g0), 24))]
    pick = sorted(houses, key=lambda h: dna[h['id']]['texture']['year'])
    want = set(opt('--views', '').split(',')) - {''}
    for h in [h for h in houses if h['id'] in want] or [pick[0], pick[len(pick) // 2], pick[-1]]:
        pl = h['place']
        fz = (dna[h['id']]['yard'].get('z_front') or 0) + 9
        eye, aim = YB.to_world(pl, -7, fz), YB.to_world(pl, 1, -3)
        shots.append((f"house_{h['id']}", YB.camera(sc, 'cam_' + h['id'], (eye[0], -eye[1], gfn(*eye) + 1.7),
                                                     (aim[0], -aim[1], gfn(*aim) + 2.2), 26)))

    def render(tag):
        for name, cam in shots:
            sc.camera = cam
            sc.render.filepath = os.path.join(out, f'{tag}-{name}.png')
            bpy.ops.render.render(write_still=True)
            print('rendered', tag, name, flush=True)

    old = [o for o in world if o.name.startswith(G.OLD_HOUSES)]
    if '--no-before' not in a:  # before = the yard QA as it was: all old buildings of the cells hidden
        for o in old:
            o.hide_render = True
        render('before')
        for o in old:
            o.hide_render = False
    report = {'lots': len(lots), 'footprints': len(foots), 'grade': graded or None}
    report['texture'] = {str(k): v for k, v in G.texture(ground, grass='grass_winter').items()}
    report['props_in_lots'] = G.clear(world, list(lots.values()), keep=keep)
    report['old_houses_under_shells'] = G.clear(world, foots, prefix=G.OLD_HOUSES, pad=1.0)
    if '--drop-trees' in a:  # all old street trees of the cells go (the plants thread puts new ones on the points)
        cells = sorted({tuple(int(v) for v in re.findall(r'-?\d+', o.name)[:2]) for o in world if o.name.startswith('props')})
        report['old_street_trees'] = G.drop_trees(world, G.tree_points(cells))
    report['grass_maps'] = {}
    for ob in ground:  # top view for the grass blades: white = grass on top, black = no grass
        m = G.grass_map(ob, res=0.5)
        if m is not None:
            Image.fromarray(m['grass'] * 255).save(os.path.join(out, 'grass_map_%s.png' % ob.name))
            report['grass_maps'][ob.name] = {'x0': m['x0'], 'z0': m['z0'], 'res': m['res'],
                                             'grass_share': round(float(m['grass'].mean()), 3)}
    print(json.dumps(report), flush=True)
    with open(os.path.join(out, 'ground_qa.json'), 'w') as f:
        json.dump(report, f, indent=1)
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(out, 'ground_qa.blend'))
    render('after')


if __name__ == '__main__':
    main()
