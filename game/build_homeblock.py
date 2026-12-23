"""Build the playable home block into the open scene (design/home-block-plan.md). bpy, build
time only (game/make_blend.py): uses bpy.ops (glTF import). Nothing here runs in the game.

1. Ground: library materials on the world-cell ground (game/build_ground.py, white-box thread).
2. Houses: the old street houses in the DNA footprints go, then the DNA shells with their
   materials and yards (tools/outdoor/yard_build.build_houses, textures thread).
3. Insides: home and ring 1, furnished (game/build_interior.py, interiors thread), each at its
   origin from homeblock.origins(), with one shared model library.
A part whose files are missing is skipped with a line in the log; the game still builds."""
import json
import math
import os
import sys

import bpy

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
sys.path.insert(0, os.path.join(HERE, '..', 'tools', 'outdoor'))
import homeblock as H  # noqa: E402
import interiors as I  # noqa: E402

LIBRARY = '/mnt/project-files/blender'
NO_HIT = ('_ground', '_plant', 'grass_')  # walked through: yard patches, trees, shrubs, street trees, grass


def houses_dir():
    """Shell folder (<id>.glb + manifest.json): LL_HOUSES, else the cloud library, else None."""
    for p in (os.environ.get('LL_HOUSES'), os.path.join(LIBRARY, 'houses', 'ring1'),
              os.path.join(HERE, '..', '..', 'houses', 'ring1')):
        if p and os.path.isfile(os.path.join(p, 'manifest.json')):
            return p
    return None


def _physics(objs, solid):
    for o in objs:
        if o.type != 'MESH' or not hasattr(o, 'game'):
            continue  # stock Blender (cloud checks) has no game settings
        o.game.physics_type = 'STATIC' if solid(o) else 'NO_COLLISION'


def _world_objs(sc):
    return [o for o in sc.objects if o.name.startswith(('ground', 'props', 'walls', 'roofs'))]


def ground(sc, log=print):
    try:
        import build_ground as G
    except ImportError:
        log('home block: no game/build_ground.py yet, ground keeps its vertex colours')
        return None
    G.texture([o for o in _world_objs(sc) if o.name.startswith('ground')])
    return G


def shell_dirs():
    """Shell folders of the rings in the game: ring 1, and with LL_RINGS >= 2 the ring 2 folders
    (one per cell, and nonhouse/; listed in ring2/index.json, white-box thread)."""
    out = [d for d in [houses_dir()] if d]
    if H.MAX_RING >= 2:
        r2 = os.environ.get('LL_HOUSES2') or os.path.join(LIBRARY, 'houses', 'ring2')
        idx = os.path.join(r2, 'index.json')
        if os.path.isfile(idx):
            out += [os.path.join(r2, f) for f in json.load(open(idx, encoding='utf8'))['folders']]
            if os.path.isfile(os.path.join(r2, 'nonhouse', 'manifest.json')) and os.path.join(r2, 'nonhouse') not in out:
                out.append(os.path.join(r2, 'nonhouse'))
    return [d for d in out if os.path.isfile(os.path.join(d, 'manifest.json'))]


def _load(YB, h, dna_dir):
    if hasattr(YB, 'load_building'):  # houses: DNA; other buildings: their outside file (PR 103)
        return YB.load_building(h, dna_dir)
    p = os.path.join(dna_dir, h['id'] + '.json')
    return json.load(open(p, encoding='utf8')) if os.path.exists(p) else None


def houses(sc, G=None, log=print):
    """DNA shells, materials and yards of the rings in the game. Returns the yard_build report or None."""
    dirs = shell_dirs()
    if not dirs:
        log('home block: no house shells (set LL_HOUSES), old box houses stay')
        return None
    import yard_build as YB
    dna_dir = os.path.join(HERE, 'interiors', 'dna')
    groups = []  # (folder, [shells], {id: dna})
    for d in dirs:
        man = json.load(open(os.path.join(d, 'manifest.json'), encoding='utf8'))
        hs = [h for h in man['houses'] if h.get('place')]
        dna = {h['id']: _load(YB, h, dna_dir) for h in hs}
        hs = [h for h in hs if dna[h['id']] and dna[h['id']].get('exterior')]
        groups.append((d, hs, dna))
    wobjs = _world_objs(sc)
    shells = [(h['place'], dna[h['id']]['exterior']) for _d, hs, dna in groups for h in hs]
    if G is not None and hasattr(G, 'shell_ground'):  # PR 99: old buildings, doors, props, grade
        if hasattr(G, 'old_windows'):
            G.old_windows(wobjs)
        log('home block: ground under %d shells' % len(shells), G.shell_ground(wobjs, shells))
    elif G is not None:  # old street houses under the shells go (other buildings stay)
        feet = [G.plan_polygon(p, ex['footprint']) for p, ex in shells]
        log('home block: old houses cut', G.clear(wobjs, feet, prefix=G.OLD_HOUSES, pad=1.0))
    else:
        log('home block: old street houses are not cut out (needs game/build_ground.py)')
    before = set(bpy.data.objects)
    report, gfn = {'houses': []}, None
    for d, hs, _dna in groups:
        r, _hs, gfn = YB.build_houses(d, dna_dir, None, 0, {h['id'] for h in hs},
                                      wobjs=[o for o in wobjs if o.name in bpy.data.objects], log=log)
        report['houses'] += r['houses']
    new = [o for o in bpy.data.objects if o not in before]
    _physics(new, lambda o: not any(k in o.name for k in NO_HIT))
    if G is not None:  # old street props in the lots go, but not the ones on a road or walk
        places = [h['place'] for _d, hs, _dna in groups for h in hs]
        roads = YB.load_roads(sorted({(math.floor(p['x'] / 256) + dx, math.floor(p['z'] / 256) + dz)
                                      for p in places for dx in (-1, 0, 1) for dz in (-1, 0, 1)}))
        every = {r[0] for r in roads}
        lots = [G.lot_polygon(r['place'], r['lot']) for r in report['houses'] if r.get('lot')]
        log('home block: lot props cut', G.clear(_world_objs(sc), lots, keep=lambda x, z: YB.on_road(roads, (x, z), every, 0.5)))
        plants_and_grass(sc, G, lots, gfn, log)
    log('home block:', len(report['houses']), 'buildings in', len(dirs), 'folders,', len(new), 'objects')
    return report


def _cells(sc):
    out = []
    for o in sc.objects:
        if o.name.startswith('ground_'):
            try:
                out.append(tuple(int(v) for v in o.name.split('.')[0].split('_')[1:3]))
            except ValueError:
                pass
    return sorted(set(out))


def plants_and_grass(sc, G, lots, gfn, log=print):
    """Street trees and 3D grass (plants thread, PR 94): the old street trees go and new models
    stand on the same map points; grass chunks over the yards and the near ground."""
    import plants
    if hasattr(plants, 'place_trees') and hasattr(G, 'drop_trees'):
        pts = G.tree_points(_cells(sc))
        G.drop_trees(_world_objs(sc), pts)
        before = set(bpy.data.objects)
        plants.place_trees(pts, lambda x, z: gfn(x, z), lots, lod=1)
        _physics([o for o in bpy.data.objects if o not in before], lambda o: False)
        log('home block: street trees', len(pts))
    try:
        import grass
    except ImportError:
        log('home block: no game/grass.py yet, no 3D grass')
        return
    grounds = [o for o in sc.objects if o.type == 'MESH' and (o.name.startswith('ground_') or '_ground' in o.name)]
    before = set(bpy.data.objects)
    log('home block: grass', grass.build(sc, grounds, lots, log=log))
    _physics([o for o in bpy.data.objects if o not in before], lambda o: False)


def insides(sc, spawn_z, log=print, stream=None):
    """Insides of the rings in the game at homeblock.origins(). Returns {door id: origin}.
    stream(origins): a build_stream.Exporter; each inside then goes to its file when it is built."""
    import build_interior as BI
    blds = H.buildings(HERE)
    O = H.origins(blds, spawn_z)
    names = sorted({m for b in H.in_game(blds) for m in I.models(b['layout'])})
    lib_ok = os.path.isdir(os.path.join(I.asset_root(HERE), 'fixtures'))
    lib = BI.load_library(HERE, names) if lib_ok else None
    if not lib_ok:
        log('home block: no model library (set LL_ASSETS), insides are grey boxes')
    ex = stream(O) if stream else None
    if ex:
        ex.begin()
    for b in H.in_game(blds):  # origins over all buildings, insides only of the rings in the game
        if ex and ex.reused(b):
            continue
        coll, solid, _info = BI.build(HERE, stage=None if lib_ok else 'whitebox', origin=O[b['id']],
                                      library=lib, door_id=b['id'], coll_name='Interior ' + b['layout']['key'])
        ids = {o.name for o in solid}
        _physics(coll.objects, lambda o: o.name in ids)
        if ex:
            ex.add(b)
    if ex:
        ex.end()
    log('home block:', len(H.in_game(blds)), 'insides at', len({o[2] for o in O.values()}), 'depths')
    return O


def build(sc, spawn_z, log=print, stream=None):
    G = ground(sc, log)
    houses(sc, G, log)
    return insides(sc, spawn_z, log, stream)
