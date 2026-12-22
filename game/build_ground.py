"""World-cell ground textures, and the cut of props or old houses inside polygons.
Spec: design/world-ground.md. bpy and bmesh only (no bpy.ops), so it runs where make_blend.py
or another scene build runs. Pure parts: game/groundlook.py.

    texture(objs, grass='grass_winter', root=None) -> {contract key or None: faces}
    clear(objs, polys, keep=None, prefix='props', pad=0.0) -> {'islands': n, 'faces': n}
    grass_map(ob, res=0.5) -> {'x0', 'z0', 'res', 'grass', 'y'}; grass_at(m, x, z)
    drop_trees(objs, trees, prefix='props') -> {'islands': n, 'faces': n}; tree_points(cells)
    grade(objs, buildings, apron=4.0, bank=0.5) -> {'corners': n, 'max_cut': m}
    old_windows(objs, prefix='props') -> {'windows': n}
    plan_polygon(place, pts), lot_polygon(place, lot)   (from groundlook)
"""
import math

import bmesh
import bpy
import numpy as np

import build_yard
from groundlook import (WINDOW_COLOURS, building_sites, classify, cut_faces, door_zones,  # noqa: F401
                        bases, grade_heights, grass_at, hull, islands, keys_for, linear, long_faces, lot_polygon,
                        lowest_under, near_many, plan_polygon, sill_windows, tree_faces, tree_points)
from groundlook import grass_map as _grass_map

OLD_HOUSES = ('wallsHouse', 'wallsPlain', 'wallsShop', 'roofs')  # old street buildings of a cell


def _loops(me):
    """Loop numbers of all faces, face after face, and corners per face."""
    n = len(me.polygons)
    starts = np.empty(n, np.int64)
    sizes = np.empty(n, np.int64)
    me.polygons.foreach_get('loop_start', starts)
    me.polygons.foreach_get('loop_total', sizes)
    first = np.cumsum(sizes) - sizes
    order = np.repeat(starts, sizes) + (np.arange(int(sizes.sum())) - np.repeat(first, sizes))
    return order, sizes


def _verts(me):
    co = np.empty(len(me.vertices) * 3)
    me.vertices.foreach_get('co', co)
    return co.reshape(-1, 3)


def _game_arrays(ob):
    """Object -> (co in game metres: x east, y up, z south; corners face after face; sizes)."""
    me = ob.data
    order, sizes = _loops(me)
    vi = np.empty(len(me.loops), np.int64)
    me.loops.foreach_get('vertex_index', vi)
    M = np.array(ob.matrix_world)
    co = _verts(me) @ M[:3, :3].T + M[:3, 3]
    return np.c_[co[:, 0], co[:, 2], -co[:, 1]], vi[order], sizes


def _surfaces(me):
    """Surface name per face from the mean vertex colour; None when the mesh has no colours."""
    ca = me.color_attributes.get('Color') or (me.color_attributes[0] if len(me.color_attributes) else None)
    if ca is None or not len(me.polygons):
        return None
    order, sizes = _loops(me)
    vi = np.empty(len(me.loops), np.int64)
    me.loops.foreach_get('vertex_index', vi)
    cols = np.empty(len(ca.data) * 4)
    ca.data.foreach_get('color', cols)  # linear for byte and float colours
    cols = cols.reshape(-1, 4)[:, :3]
    corner = cols[order] if ca.domain == 'CORNER' else cols[vi[order]]
    first = np.cumsum(sizes) - sizes
    return classify(np.add.reduceat(corner, first, axis=0) / sizes[:, None])


def grass_map(ob, res=0.5):
    """Top-view grass map of one ground object, in game world metres (see groundlook.grass_map)."""
    surf = _surfaces(ob.data)
    if surf is None:
        return None
    co, flat, sizes = _game_arrays(ob)
    return _grass_map(co, flat, sizes, surf, res)


def texture(objs, grass='grass_winter', root=None):
    """Library ground materials by vertex colour, and top-view UVs in world metres."""
    out = {}
    for ob in objs:
        if ob.type != 'MESH' or not ob.name.startswith('ground'):
            continue
        me = ob.data
        surf = _surfaces(me)
        if surf is None:
            continue
        vi = np.empty(len(me.loops), np.int64)
        me.loops.foreach_get('vertex_index', vi)
        keys = keys_for(surf, grass)
        if not len(me.materials):
            me.materials.append(None)
        cur = np.empty(len(me.polygons), np.int64)
        me.polygons.foreach_get('material_index', cur)
        slot = {}
        for key in sorted({k for k in keys if k}):
            mat = build_yard.ground_mat(key, root)
            names = [m.name if m else None for m in me.materials]
            if mat.name not in names:
                me.materials.append(mat)
                names.append(mat.name)
            slot[key] = names.index(mat.name)
        new = np.array([slot[k] if k else c for k, c in zip(keys, cur)], np.int64)
        me.polygons.foreach_set('material_index', new)
        uv = me.uv_layers.get('UVMap') or me.uv_layers.new(name='UVMap')
        me.uv_layers.active = uv
        uv.active_render = True
        M = np.array(ob.matrix_world)  # world metres: cells other than 0,0 sit at a 256 m offset
        uv.data.foreach_set('uv', (_verts(me) @ M[:3, :3].T + M[:3, 3])[vi][:, :2].ravel())
        me.update()
        for k in keys:
            out[k] = out.get(k, 0) + 1
    return out


LONG_M = 8.0  # m: long low props (fences) longer than this end at the lot edge (prefix props only)


def old_windows(objs, prefix='props'):
    """A window over every old street house sill, in the sill's object (design/world-ground.md)."""
    tot = {'windows': 0}
    for ob in objs:
        if ob.type != 'MESH' or not ob.name.startswith(prefix) or not len(ob.data.polygons):
            continue
        quads, keys = sill_windows(*_game_arrays(ob))
        if quads:
            _add_quads(ob, quads, [linear(WINDOW_COLOURS[k]) for k in keys])
            tot['windows'] += keys.count('glass')
    return tot


def _add_quads(ob, quads, cols):
    """Add quads (game world x, y, z corners) with one linear colour each to the object's mesh."""
    M = np.array(ob.matrix_world)
    g = np.asarray(quads, float).reshape(-1, 3)
    w = np.c_[g[:, 0], -g[:, 2], g[:, 1]]  # game -> Blender world
    loc = (w - M[:3, 3]) @ np.linalg.inv(M[:3, :3]).T
    me = ob.data
    new = bpy.data.meshes.new('tmp_windows')
    new.from_pydata([tuple(v) for v in loc], [], [tuple(range(4 * i, 4 * i + 4)) for i in range(len(quads))])
    old = me.color_attributes.get('Color') or (me.color_attributes[0] if len(me.color_attributes) else None)
    if old is not None:
        ca = new.color_attributes.new(old.name, old.data_type, old.domain)
        per = 4  # 4 loops (CORNER) or 4 corners (POINT) per quad, in order
        rgba = np.repeat(np.c_[np.asarray(cols, float), np.ones(len(cols))], per, axis=0)
        ca.data.foreach_set('color', rgba.ravel())
    bm = bmesh.new()
    bm.from_mesh(me)
    bm.from_mesh(new)
    bm.to_mesh(me)
    bm.free()
    bpy.data.meshes.remove(new)
    me.update()


SPLIT_M = 1.0  # m: long props are cut face by face; their edges are split into pieces this long first


def _split_long(ob, faces, step=SPLIT_M):
    """Split the edges longer than step of these faces (polygon numbers) into pieces of at most step."""
    if not len(faces):
        return 0
    bm = bmesh.new()
    bm.from_mesh(ob.data)
    bm.faces.ensure_lookup_table()
    by = {}
    for i in faces:
        for e in bm.faces[int(i)].edges:
            n = math.ceil(e.calc_length() / step) - 1
            if n > 0:
                by.setdefault(n, set()).add(e)
    done = 0
    for n, es in sorted(by.items()):
        es = [e for e in es if e.is_valid]
        if es:
            bmesh.ops.subdivide_edges(bm, edges=es, cuts=n, use_grid_fill=True)
            done += len(es)
    if done:
        bm.to_mesh(ob.data)
        ob.data.update()
    bm.free()
    return done


def clear(objs, polys, keep=None, prefix='props', pad=0.0, long_m='auto', meet=False, taken=None):
    """Take out the islands of the named objects that stand in the polygons (game x, z).
    meet=True: the islands whose base outline meets a polygon (door zones, spec: design/world-ground.md).
    taken: a list; the plan convex hull of every island taken is added to it."""
    pre = (prefix,) if isinstance(prefix, str) else tuple(prefix)
    if long_m == 'auto':
        long_m = LONG_M if pre == ('props',) and not meet else None
    tot = {'islands': 0, 'faces': 0}
    for ob in objs:
        if ob.type != 'MESH' or not ob.name.startswith(pre) or not len(ob.data.polygons):
            continue
        co, flat, sizes = _game_arrays(ob)
        if long_m and _split_long(ob, long_faces(co, flat, sizes, polys, keep=keep, pad=pad, long_m=long_m)):
            co, flat, sizes = _game_arrays(ob)
        gone, n = cut_faces(co, flat, sizes, polys, keep=keep, pad=pad, long_m=long_m, meet=meet)
        if taken is not None and n:
            isl = islands(co, flat, sizes)
            ci = np.repeat(isl, sizes)
            for k in np.unique(isl[gone]):
                taken.append([tuple(p) for p in hull(co[flat[ci == k]][:, [0, 2]])])
        _cut(ob, gone, n, tot)
    return tot


def _ground_tris(objs):
    """Game-frame triangles (m, 3, 3) of the ground objects."""
    out = []
    for ob in objs:
        if ob.type != 'MESH' or not ob.name.startswith('ground') or not len(ob.data.vertices):
            continue
        me = ob.data
        M = np.array(ob.matrix_world)
        co = _verts(me) @ M[:3, :3].T + M[:3, 3]
        me.calc_loop_triangles()
        lt = np.empty(len(me.loop_triangles) * 3, np.int64)
        me.loop_triangles.foreach_get('vertices', lt)
        out.append(np.c_[co[:, 0], co[:, 2], -co[:, 1]][lt.reshape(-1, 3)])
    return np.concatenate(out) if out else np.zeros((0, 3, 3))


SINK_LONG = 10.0  # m: islands longer than this in plan do not move in sink()


def sink(objs, before, after, prefix=('props',) + OLD_HOUSES, long_m=SINK_LONG):
    """Move every island of the named objects down by the ground cut under the mean of its base
    (before, after: ground triangles, spec: design/world-ground.md)."""
    pre = (prefix,) if isinstance(prefix, str) else tuple(prefix)
    tot = {'islands': 0, 'max': 0.0}
    for ob in objs:
        if ob.type != 'MESH' or not ob.name.startswith(pre) or not len(ob.data.polygons):
            continue
        co, flat, sizes = _game_arrays(ob)
        isl = islands(co, flat, sizes)
        B = bases(co, flat, sizes, isl)
        means = np.array([b['mean'] for b in B], float)
        d = np.nan_to_num(lowest_under(means, before) - lowest_under(means, after))
        ci = np.repeat(isl, sizes)
        lo = np.full((len(B), 2), np.inf)
        hi = np.full((len(B), 2), -np.inf)
        np.minimum.at(lo, ci, co[flat][:, [0, 2]])
        np.maximum.at(hi, ci, co[flat][:, [0, 2]])
        d[(d < 0.005) | ((hi - lo).max(1) > long_m)] = 0.0
        if not d.any():
            continue
        vis = np.full(len(co), -1)
        vis[flat] = ci
        dz = np.where(vis >= 0, d[np.maximum(vis, 0)], 0.0)
        me = ob.data
        M = np.array(ob.matrix_world)
        w = _verts(me) @ M[:3, :3].T + M[:3, 3]
        w[:, 2] -= dz
        loc = (w - M[:3, 3]) @ np.linalg.inv(M[:3, :3]).T
        me.vertices.foreach_set('co', loc.astype(np.float32).ravel())
        me.update()
        tot['islands'] += int((d > 0).sum())
        tot['max'] = max(tot['max'], float(d.max()))
    return tot


def _on_standing(objs, near, pad=0.5, reach=10.0):
    """keep(x, z) for the parts step: True within pad of an old building island that stays
    (only islands within reach metres of the polygons in near are looked at)."""
    if not near:
        return None
    box = np.array([[*np.min(q, 0), *np.max(q, 0)] for q in map(np.asarray, near)])
    lo, hi = box[:, :2].min(0) - reach, box[:, 2:].max(0) + reach
    hulls = []
    for ob in objs:
        if ob.type != 'MESH' or not ob.name.startswith(OLD_HOUSES) or not len(ob.data.polygons):
            continue
        co, flat, sizes = _game_arrays(ob)
        isl = islands(co, flat, sizes)
        ci = np.repeat(isl, sizes)
        for k in np.unique(isl):
            p = co[flat[ci == k]][:, [0, 2]]
            a, b = p.min(0), p.max(0)
            if (b < lo).any() or (a > hi).any():
                continue
            if not ((box[:, 0] <= b[0] + reach) & (box[:, 2] >= a[0] - reach) &
                    (box[:, 1] <= b[1] + reach) & (box[:, 3] >= a[1] - reach)).any():
                continue
            h = hull(p)
            if len(h) > 2:
                hulls.append((a - pad, b + pad, h))
    if not hulls:
        return None
    return lambda x, z: any(a[0] <= x <= b[0] and a[1] <= z <= b[1] and near_many(h, [x], [z], pad)[0]
                            for a, b, h in hulls)


def shell_ground(objs, shells):
    """All ground steps for a list of shells [(place, exterior)], in order (spec: design/world-ground.md):
    old buildings under them and in front of their doors, props in the footprints, parts of the old
    buildings that went, the grade, then sink() for what stands on cut ground."""
    sites = [s for place, ex in shells for s in building_sites(place, ex)]
    feet = [q for q, _ in sites]
    zones = [z for place, ex in shells for z in door_zones(place, ex)]
    taken = []
    out = {'old': clear(objs, feet, prefix=OLD_HOUSES, pad=1.0, taken=taken),
           'doors': clear(objs, zones, prefix=OLD_HOUSES, meet=True, taken=taken),
           'props': clear(objs, feet, pad=0.5)}
    out['parts'] = clear(objs, [t for t in taken if len(t) > 2], pad=0.7, long_m=None,
                         keep=_on_standing(objs, [t for t in taken if len(t) > 2]))
    gobjs = [o for o in objs if o.type == 'MESH' and o.name.startswith('ground')]
    before = _ground_tris(gobjs)
    out['grade'] = grade(gobjs, sites)
    out['sink'] = sink(objs, before, _ground_tris(gobjs)) if out['grade']['corners'] else {'islands': 0, 'max': 0.0}
    return out


def drop_trees(objs, trees, prefix='props'):
    """Take out the old street tree parts at the tree points [(kind, x, z, h)] (see tree_points)."""
    tot = {'islands': 0, 'faces': 0}
    for ob in objs:
        if ob.type != 'MESH' or not ob.name.startswith(prefix) or not len(ob.data.polygons):
            continue
        co, flat, sizes = _game_arrays(ob)
        lo, hi = co[:, [0, 2]].min(0) - 20, co[:, [0, 2]].max(0) + 20
        near = [t for t in trees if lo[0] <= t[1] <= hi[0] and lo[1] <= t[2] <= hi[1]]
        _cut(ob, *tree_faces(co, flat, sizes, near), tot)
    return tot


def grade(objs, buildings, apron=4.0, bank=0.5):
    """Cut the ground objects down under and around buildings [(polygon, floor_y)] (game world metres)."""
    tot = {'corners': 0, 'max_cut': 0.0}
    for ob in objs:
        if ob.type != 'MESH' or not ob.name.startswith('ground') or not len(ob.data.vertices):
            continue
        me = ob.data
        M = np.array(ob.matrix_world)
        co = _verts(me) @ M[:3, :3].T + M[:3, 3]  # Blender world: x, y (= -z game), z (= y game)
        me.calc_loop_triangles()
        lt = np.empty(len(me.loop_triangles) * 3, np.int64)
        me.loop_triangles.foreach_get('vertices', lt)
        g = np.c_[co[:, 0], co[:, 2], -co[:, 1]]  # game x, y, z
        tris = g[lt.reshape(-1, 3)]
        new = grade_heights(g[:, [0, 2]], co[:, 2], buildings, apron, bank,
                            base=lambda i: lowest_under(g[i][:, [0, 2]], tris))
        moved = new < co[:, 2] - 1e-9
        if not moved.any():
            continue
        tot['corners'] += int(moved.sum())
        tot['max_cut'] = max(tot['max_cut'], float((co[:, 2] - new).max()))
        co[:, 2] = new
        loc = (co - M[:3, 3]) @ np.linalg.inv(M[:3, :3]).T
        me.vertices.foreach_set('co', loc.astype(np.float32).ravel())
        me.update()
    return tot


def _cut(ob, gone, n, tot):
    """Delete the faces marked in gone (bmesh, no bpy.ops) and add to the totals."""
    if not n:
        return
    bm = bmesh.new()
    bm.from_mesh(ob.data)
    bm.faces.ensure_lookup_table()
    bmesh.ops.delete(bm, geom=[bm.faces[i] for i in np.nonzero(gone)[0]], context='FACES')
    bm.to_mesh(ob.data)
    bm.free()
    ob.data.update()
    tot['islands'] += n
    tot['faces'] += int(gone.sum())
