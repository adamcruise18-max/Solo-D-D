"""Fewer objects for a faster frame (LL_JOIN=1, design/cell-streaming.md). bpy, build time only.

Every object costs the engine time each frame, seen or not. So at build time:
- each house outside (shell and yard, all under its 'house_<id>' empty) becomes one object
  for the parts you bump into and one for the parts you walk through;
- the street plants become one object per TILE_M square.
The physics type of each part (STATIC or NO_COLLISION, set by build_homeblock) decides its
group, so collisions stay as they were. Names: '<root>_solid', '<root>_soft', 'street_plants_<i>_<j>'.
"""
import math

import bpy

TILE_M = 128.0


def _phys(o):
    return getattr(getattr(o, 'game', None), 'physics_type', 'STATIC')


def join(objs, name):
    """Join meshes into one object named name. Returns it (or None for no objects)."""
    objs = [o for o in objs if o.type == 'MESH' and o.data and len(o.data.polygons)]
    if not objs:
        return None
    a = objs[0]
    a.data = a.data.copy()  # its mesh may be shared (instances): do not change the others
    if len(objs) > 1:
        with bpy.context.temp_override(active_object=a, object=a, selected_objects=objs,
                                       selected_editable_objects=objs):
            bpy.ops.object.join()
    a.name = a.data.name = name
    return a


def join_houses(sc, log=print):
    roots = [o for o in sc.objects if o.type == 'EMPTY' and o.name.startswith('house_')]
    before = sum(1 for _ in sc.objects)
    for r in roots:
        parts = [o for o in r.children_recursive if o.type == 'MESH']
        soft = [o for o in parts if _phys(o) == 'NO_COLLISION']  # both lists before a join removes objects
        groups = (('solid', 'STATIC', [o for o in parts if o not in soft]), ('soft', 'NO_COLLISION', soft))
        for kind, phys, objs in groups:
            ob = join(objs, '%s_%s' % (r.name, kind))
            if ob is not None and hasattr(ob, 'game'):
                ob.game.physics_type = phys
    log('join: %d houses, objects %d -> %d' % (len(roots), before, sum(1 for _ in sc.objects)))


def join_street_plants(sc, log=print):
    tiles = {}
    for o in sc.objects:
        if o.type == 'MESH' and o.name.startswith('street_plant_'):
            x, y = o.matrix_world.translation[:2]
            tiles.setdefault((math.floor(x / TILE_M), math.floor(y / TILE_M)), []).append(o)
    n = 0
    for (i, j), objs in tiles.items():
        ob = join(objs, 'street_plants_%d_%d' % (i, j))
        if ob is not None:
            n += 1
            if hasattr(ob, 'game'):
                ob.game.physics_type = 'NO_COLLISION'
    log('join: street plants in %d tiles' % n)


def build(sc, log=print):
    join_houses(sc, log)
    join_street_plants(sc, log)
