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
import os

import bpy
import numpy as np

TILE_M = 128.0
WEAR = 'll_wear'  # face attribute: the wear of each part (its object color alpha, game/wear_look.py)


def _phys(o):
    return getattr(getattr(o, 'game', None), 'physics_type', 'STATIC')


_SIZE = {'FLOAT': 1, 'INT': 1, 'BOOLEAN': 1, 'INT8': 1, 'FLOAT2': 2, 'INT32_2D': 2,
         'FLOAT_VECTOR': 3, 'FLOAT_COLOR': 4, 'BYTE_COLOR': 4, 'QUATERNION': 4}
_KEY = {'FLOAT_VECTOR': 'vector', 'FLOAT2': 'vector', 'INT32_2D': 'value',
        'FLOAT_COLOR': 'color', 'BYTE_COLOR': 'color', 'QUATERNION': 'value'}
_NP = {'INT': np.int32, 'BOOLEAN': bool, 'INT8': np.int8, 'INT32_2D': np.int32}
_DOM = {'POINT': 'v', 'FACE': 'p', 'CORNER': 'l'}
_OWN = {'position', 'material_index', '.edge_verts', '.corner_vert', '.corner_edge'}


def _get(coll, key, n, size, dt=np.float32):
    a = np.empty(n * size, dt)
    coll.foreach_get(key, a)
    return a


def join(objs, name, tmp=None, gone=None):
    """Join meshes into one object named name, without bpy.ops (an op join removes each part
    with a scan of the whole file: 5 to 10 s a house with ring 2). Returns it (or None).
    Keeps positions, faces, materials, UVs and point, face and corner attributes; edges are
    made again. gone: a list that gets the other parts (remove them in one batch_remove);
    None removes them now. tmp: not used (kept for old callers)."""
    objs = [o for o in objs if o.type == 'MESH' and o.data and len(o.data.polygons)]
    if not objs:
        return None
    a = objs[0]
    if len(objs) == 1:
        a.data = a.data.copy()  # its mesh may be shared (instances): do not change the others
        a.name = a.data.name = name
        return a
    inv = a.matrix_world.inverted()
    mats, slot_of = [], {}
    V, L, LS, LT, MI, N, attrs = [], [], [], [], [], [], {}
    spec = {}
    for o in objs:
        for at in o.data.attributes:
            if at.name not in _OWN and not at.name.startswith('.') and at.domain in _DOM and at.data_type in _SIZE:
                spec.setdefault(at.name, (at.domain, at.data_type))
    nv = nl = 0
    for o in objs:
        me = o.data
        n_v, n_l, n_p = len(me.vertices), len(me.loops), len(me.polygons)
        co = _get(me.vertices, 'co', n_v, 3).reshape(-1, 3)
        M = np.array(inv @ o.matrix_world, np.float32)
        V.append(co @ M[:3, :3].T + M[:3, 3])
        # corner normals as the part shows them (custom normals, sharp edges, smooth faces):
        # the joined mesh gets them as custom normals, so its shading does not change
        cn = _get(me.corner_normals, 'vector', n_l, 3).reshape(-1, 3) @ np.linalg.inv(M[:3, :3])
        N.append(cn / np.maximum(np.linalg.norm(cn, axis=1, keepdims=True), 1e-12))
        L.append(_get(me.loops, 'vertex_index', n_l, 1, np.int32) + nv)
        LS.append(_get(me.polygons, 'loop_start', n_p, 1, np.int32) + nl)
        LT.append(_get(me.polygons, 'loop_total', n_p, 1, np.int32))
        remap = []
        for sl in o.material_slots or [None]:
            m = sl.material if sl else None
            if m not in slot_of:
                slot_of[m] = len(mats)
                mats.append(m)
            remap.append(slot_of[m])
        mi = _get(me.polygons, 'material_index', n_p, 1, np.int32)
        MI.append(np.array(remap, np.int32)[np.clip(mi, 0, len(remap) - 1)])
        for k, (dom, dt) in spec.items():
            n = {'v': n_v, 'p': n_p, 'l': n_l}[_DOM[dom]]
            at = me.attributes.get(k)
            if at is not None and at.domain == dom and at.data_type == dt:
                arr = _get(at.data, _KEY.get(dt, 'value'), n, _SIZE[dt], _NP.get(dt, np.float32))
            else:
                arr = np.zeros(n * _SIZE[dt], _NP.get(dt, np.float32))
            attrs.setdefault(k, []).append(arr)
        nv += n_v
        nl += n_l
    out = bpy.data.meshes.new(name)
    v, lp, ls, lt = np.concatenate(V), np.concatenate(L), np.concatenate(LS), np.concatenate(LT)
    out.vertices.add(len(v))
    out.vertices.foreach_set('co', v.ravel())
    out.loops.add(len(lp))
    out.loops.foreach_set('vertex_index', lp)
    out.polygons.add(len(ls))
    out.polygons.foreach_set('loop_start', ls)
    out.polygons.foreach_set('loop_total', lt)
    for m in mats:
        out.materials.append(m)
    out.polygons.foreach_set('material_index', np.concatenate(MI))
    for k, (dom, dt) in spec.items():
        at = out.attributes.get(k) or out.attributes.new(k, dt, dom)
        at.data.foreach_set(_KEY.get(dt, 'value'), np.concatenate(attrs[k]))
    worn = np.array([1.0 - o.color[3] for o in objs], np.float32)
    if worn.max() > 0:  # an object color is for the whole object, so each part's wear goes to its faces
        at = out.attributes.get(WEAR) or out.attributes.new(WEAR, 'FLOAT', 'FACE')
        each = np.repeat(worn, [len(o.data.polygons) for o in objs])
        if WEAR in attrs:  # a part that was joined before has it on its faces now
            each = np.maximum(each, np.concatenate(attrs[WEAR]))
        at.data.foreach_set('value', each)
    out.update(calc_edges=True)
    out.normals_split_custom_set(np.concatenate(N))
    # a new object, not the first part with a new mesh: the game kept that part's old bounds
    # (a floor), so most of the joined mesh was culled
    ob = bpy.data.objects.new(name, out)
    for c in a.users_collection:
        c.objects.link(ob)
    ob.parent = a.parent
    ob.matrix_parent_inverse = a.matrix_parent_inverse.copy()
    ob.matrix_world = a.matrix_world.copy()
    if hasattr(a, 'game'):
        ob.game.physics_type = a.game.physics_type
    if gone is None:
        bpy.data.batch_remove(objs)
    else:
        gone.extend(objs)
    return ob


def join_houses(sc, log=print):
    roots = [o for o in sc.objects if o.type == 'EMPTY' and o.name.startswith('house_')]
    before = sum(1 for _ in sc.objects)
    gone = []
    for r in roots:
        # a mesh used by more objects (yard plants: 3 meshes per species) stays an instance:
        # a join would copy it into each house (ring 2: 4.8 M of the 5.4 M house faces)
        parts = [o for o in r.children_recursive if o.type == 'MESH' and o.data and o.data.users == 1]
        soft = [o for o in parts if _phys(o) == 'NO_COLLISION']  # both lists before a join removes objects
        groups = (('solid', 'STATIC', [o for o in parts if o not in soft]), ('soft', 'NO_COLLISION', soft))
        for kind, phys, objs in groups:
            ob = join(objs, '%s_%s' % (r.name, kind), gone=gone)
            if ob is not None and hasattr(ob, 'game'):
                ob.game.physics_type = phys
    bpy.data.batch_remove(gone)
    log('join: %d houses, objects %d -> %d' % (len(roots), before, sum(1 for _ in sc.objects)))


def join_inside(col):
    """All meshes of one inside collection (build_stream export, LL_JOIN) into one object per
    physics type: '<col>_solid' and '<col>_soft'. Shared meshes are copied in too: a stream file
    then loads a few objects, not thousands (the school has about 10,700 parts).
    Lights and other objects stay. Returns (objects before, objects after)."""
    before = len(col.all_objects)
    bpy.context.view_layer.update()  # matrix_world of new or just appended objects is not set before this
    meshes = [o for o in col.all_objects if o.type == 'MESH']
    groups = {}
    for o in meshes:
        groups.setdefault(_phys(o), []).append(o)
    gone = []
    for phys, objs in groups.items():
        ob = join(objs, '%s_%s' % (col.name, phys.lower()), gone=gone)
        if ob is not None and hasattr(ob, 'game'):
            ob.game.physics_type = phys
    bpy.data.batch_remove(gone)
    return before, len(col.all_objects)


def join_street_plants(sc, log=print):
    tiles = {}
    for o in sc.objects:
        if o.type == 'MESH' and o.name.startswith('street_plant_'):
            x, y = o.matrix_world.translation[:2]
            tiles.setdefault((math.floor(x / TILE_M), math.floor(y / TILE_M)), []).append(o)
    n, gone = 0, []
    for (i, j), objs in tiles.items():
        ob = join(objs, 'street_plants_%d_%d' % (i, j), gone=gone)
        if ob is not None:
            n += 1
            if hasattr(ob, 'game'):
                ob.game.physics_type = 'NO_COLLISION'
    bpy.data.batch_remove(gone)
    log('join: street plants in %d tiles' % n)


def build(sc, log=print):
    join_houses(sc, log)
    if os.environ.get('LL_TREE_INSTANCES'):  # GPU instancing test: trees keep their shared meshes
        log('join: street plants stay instances (LL_TREE_INSTANCES)')
    else:
        join_street_plants(sc, log)
