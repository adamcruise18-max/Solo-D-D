"""Fewer objects for a faster frame (LL_JOIN=1, design/cell-streaming.md). bpy, build time only.

Every object costs the engine time each frame, seen or not. So at build time:
- each house outside (shell and yard, all under its 'house_<id>' empty) becomes one object
  for the parts you bump into and one for the parts you walk through; parts whose mesh is
  shared (yard plants) stay apart, so their mesh is in memory once;
- the street plants become one object per TILE_M square.
The physics type of each part (STATIC or NO_COLLISION, set by build_homeblock) decides its
group, so collisions stay as they were. Names: '<root>_solid', '<root>_soft', 'street_plants_<i>_<j>'.
"""
import math

import bpy

TILE_M = 128.0


def _phys(o):
    return getattr(getattr(o, 'game', None), 'physics_type', 'STATIC')


def join(objs, name, tmp=None):
    """Join meshes into one object named name. Returns it (or None for no objects).
    tmp: a scene made by _tmp_scene(). The parts move into it for the join, so the join
    updates only that small scene, not the whole world (5 s a house with ring 2)."""
    objs = [o for o in objs if o.type == 'MESH' and o.data and len(o.data.polygons)]
    if not objs:
        return None
    a = objs[0]
    a.data = a.data.copy()  # its mesh may be shared (instances): do not change the others
    if len(objs) > 1:
        homes = list(a.users_collection)
        ctx = {}
        if tmp is not None:
            for o in objs:
                for c in list(o.users_collection):
                    c.objects.unlink(o)
                tmp.collection.objects.link(o)
            ctx = {'scene': tmp, 'view_layer': tmp.view_layers[0]}
        with bpy.context.temp_override(active_object=a, object=a, selected_objects=objs,
                                       selected_editable_objects=objs, **ctx):
            bpy.ops.object.join()
        if tmp is not None:
            tmp.collection.objects.unlink(a)
            for c in homes:
                c.objects.link(a)
    a.name = a.data.name = name
    return a


def _tmp_scene():
    return bpy.data.scenes.new('_join')


def join_houses(sc, log=print):
    roots = [o for o in sc.objects if o.type == 'EMPTY' and o.name.startswith('house_')]
    before = sum(1 for _ in sc.objects)
    tmp = _tmp_scene()
    for r in roots:
        # a mesh used by more objects (yard plants: 3 meshes per species) stays an instance:
        # a join would copy it into each house (ring 2: 4.8 M of the 5.4 M house faces)
        parts = [o for o in r.children_recursive if o.type == 'MESH' and o.data and o.data.users == 1]
        soft = [o for o in parts if _phys(o) == 'NO_COLLISION']  # both lists before a join removes objects
        groups = (('solid', 'STATIC', [o for o in parts if o not in soft]), ('soft', 'NO_COLLISION', soft))
        for kind, phys, objs in groups:
            ob = join(objs, '%s_%s' % (r.name, kind), tmp)
            if ob is not None and hasattr(ob, 'game'):
                ob.game.physics_type = phys
    bpy.data.scenes.remove(tmp)
    log('join: %d houses, objects %d -> %d' % (len(roots), before, sum(1 for _ in sc.objects)))


def join_street_plants(sc, log=print):
    tiles = {}
    for o in sc.objects:
        if o.type == 'MESH' and o.name.startswith('street_plant_'):
            x, y = o.matrix_world.translation[:2]
            tiles.setdefault((math.floor(x / TILE_M), math.floor(y / TILE_M)), []).append(o)
    n, tmp = 0, _tmp_scene()
    for (i, j), objs in tiles.items():
        ob = join(objs, 'street_plants_%d_%d' % (i, j), tmp)
        if ob is not None:
            n += 1
            if hasattr(ob, 'game'):
                ob.game.physics_type = 'NO_COLLISION'
    bpy.data.scenes.remove(tmp)
    log('join: street plants in %d tiles' % n)


def build(sc, log=print):
    join_houses(sc, log)
    join_street_plants(sc, log)
