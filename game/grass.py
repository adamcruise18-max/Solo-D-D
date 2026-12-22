"""Grass blades as baked chunks (design/plants-realistic.md 3). bpy only at build time, no bpy.ops.

    report = grass.build(scene, ground_objs, lots)   # build time (game/build_homeblock.py)
    grass.frame(scene, player_xy)                     # run time, each frame (UPBGE KX_Scene)

- Tufts are two crossed cards (4 triangles) with the GrassClump_LL texture. The yard lawns get
  tufts on their yard_grass_* faces. The world ground gets tufts where the ground thread's grass
  map says grass (build_ground.grass_map), outside the lots.
- Square chunks of CHUNK_M, one mesh each, one shared material. Name grass_<size dm>_<i>_<j>.
- frame() shows the chunks within RADIUS m of the player and hides the rest (visible flag).
  It never deletes objects: UPBGE 0.50 crashes on run time deletes.
Coordinates: Blender (x east, y north, z up) = game (x, -z, y).
"""
import math
import os

import numpy as np

CHUNK_M = 16.0          # m; at most about 12 chunks (draw calls) within RADIUS
RADIUS = 20.0           # m; chunks nearer than this (box distance) are shown
FADE = (11.0, 19.5)     # m; tufts thin out between these distances, none past FADE[1]
MARGIN = 40.0           # m; default area = the yard lawns plus this margin
SINK = .02              # m; tuft roots go this far into the ground (no floating on slopes)
# tufts per m2, width and height ranges (m), texture cells with weights (GrassClump_LL, 2 x 2:
# 0 kept lawn, 1 overgrown, 2 dry mix, 3 coarse clump). Three months without a mower.
# More, shorter and lighter tufts since 2026-12-22 (visual quality review: dark tufts, pale gaps).
KINDS = {
    'lawn': dict(density=14.0, width=(.35, .55), height=(.09, .18), cells=((0, .6), (3, .25), (2, .15))),
    'overgrown': dict(density=12.0, width=(.45, .7), height=(.22, .4), cells=((1, .6), (2, .3), (3, .1))),
    'world': dict(density=12.0, width=(.35, .55), height=(.12, .24), cells=((0, .45), (3, .3), (2, .25))),
}
# Card colour x this = the ground's colour, a little lighter: mean linear colour of Grass004
# (grass_winter) / mean of the GrassClump_LL blades (alpha > .3), times 1.15.
GROUND_MATCH = (.97 * 1.15, 1.05 * 1.15, .86 * 1.15)
MAT_KIND = {'yard_grass_winter': 'lawn', 'yard_grass_overgrown': 'overgrown'}
TEX = ('grass_card', 'GrassClump_LL')


# ---------- pure parts (numpy only) ----------
def chunk_name(chunk_m, i, j):
    return f'grass_{int(round(chunk_m * 10))}_{i}_{j}'


def parse_name(name):
    """grass_<size dm>_<i>_<j> -> (centre x, centre y, half size) in Blender metres, else None."""
    p = name.split('_')
    if len(p) != 4 or p[0] != 'grass':
        return None
    try:
        size, i, j = int(p[1]) / 10, int(p[2]), int(p[3])
    except ValueError:
        return None
    return (i + .5) * size, (j + .5) * size, size / 2


def in_polys(x, z, polys):
    """True where (x, z) is inside any polygon [(x, z), ...] (even-odd rule)."""
    x, z = np.asarray(x, float), np.asarray(z, float)
    out = np.zeros(x.shape, bool)
    for poly in polys:
        q = np.asarray(poly, float)
        inside = np.zeros(x.shape, bool)
        for (ax, az), (bx, bz) in zip(q, np.roll(q, -1, 0)):
            cross = (az > z) != (bz > z)
            with np.errstate(divide='ignore', invalid='ignore'):
                xi = ax + (z - az) * (bx - ax) / (bz - az)
            inside ^= cross & (x < xi)
        out |= inside
    return out


def points_on_tris(T, density, rng):
    """Random points on triangles T (n, 3, 3), about density per m2 of each. -> (points, tri index)."""
    T = np.asarray(T, float).reshape(-1, 3, 3)
    if not len(T):
        return np.zeros((0, 3)), np.zeros(0, int)
    area = .5 * np.linalg.norm(np.cross(T[:, 1] - T[:, 0], T[:, 2] - T[:, 0]), axis=1)
    n = rng.poisson(area * density)
    idx = np.repeat(np.arange(len(T)), n)
    u, v = rng.random(len(idx)), rng.random(len(idx))
    flip = u + v > 1
    u[flip], v[flip] = 1 - u[flip], 1 - v[flip]
    A = T[idx]
    return A[:, 0] + (A[:, 1] - A[:, 0]) * u[:, None] + (A[:, 2] - A[:, 0]) * v[:, None], idx


def points_on_map(m, density, rng, lots=(), area=None):
    """Random points where the grass map is 1 -> (n, 3) Blender points. m: build_ground.grass_map."""
    js, iz = np.nonzero(m['grass'])
    if not len(js):
        return np.zeros((0, 3))
    res = m['res']
    n = rng.poisson(density * res * res, len(js))
    js, iz = np.repeat(js, n), np.repeat(iz, n)
    x = m['x0'] + (iz + rng.random(len(iz))) * res
    z = m['z0'] + (js + rng.random(len(js))) * res
    y = np.asarray(m['y'], float)[js, iz]
    ok = np.isfinite(y)
    if area is not None:
        ok &= (x >= area[0]) & (x <= area[2]) & (z >= area[1]) & (z <= area[3])
    if lots:
        ok[ok] = ~in_polys(x[ok], z[ok], lots)
    return np.c_[x[ok], -z[ok], y[ok]]


def covered(P, T, res=.25):
    """Which points P (n, 3) lie under one of the triangles T (m, 3, 3) in plan (Blender x, y).
    -> bool (n). Plan grid of res m; a cell is covered when its centre is in a triangle."""
    P = np.asarray(P, float).reshape(-1, 3)
    T = np.asarray(T, float).reshape(-1, 3, 3)
    out = np.zeros(len(P), bool)
    if not len(P) or not len(T):
        return out
    x0, y0 = P[:, 0].min() - res, P[:, 1].min() - res
    W = int((P[:, 0].max() - x0) / res) + 2
    H = int((P[:, 1].max() - y0) / res) + 2
    mask = np.zeros((H, W), bool)
    lo = np.floor((T[:, :, :2].min(1) - (x0, y0)) / res).astype(int)
    hi = np.floor((T[:, :, :2].max(1) - (x0, y0)) / res).astype(int)
    for t in np.nonzero((hi[:, 0] >= 0) & (hi[:, 1] >= 0) & (lo[:, 0] < W) & (lo[:, 1] < H))[0]:
        i0, j0 = max(lo[t, 0], 0), max(lo[t, 1], 0)
        i1, j1 = min(hi[t, 0], W - 1), min(hi[t, 1], H - 1)
        (ax, ay, _), (bx, by, _), (cx, cy, _) = T[t]
        d = (by - cy) * (ax - cx) + (cx - bx) * (ay - cy)
        if abs(d) < 1e-12:
            continue  # seen edge-on from above
        X, Y = np.meshgrid(x0 + (np.arange(i0, i1 + 1) + .5) * res, y0 + (np.arange(j0, j1 + 1) + .5) * res)
        l1 = ((by - cy) * (X - cx) + (cx - bx) * (Y - cy)) / d
        l2 = ((cy - ay) * (X - cx) + (ax - cx) * (Y - cy)) / d
        mask[j0:j1 + 1, i0:i1 + 1] |= (l1 >= -1e-9) & (l2 >= -1e-9) & (l1 + l2 <= 1 + 1e-9)
    return mask[((P[:, 1] - y0) / res).astype(int), ((P[:, 0] - x0) / res).astype(int)]

def cell_uv(i, inset=.004):
    """UV box (u0, v0, u1, v1) of cell i of a 2 x 2 card atlas; v0 is the bottom (the roots)."""
    u0, v1 = (i % 2) / 2, 1 - (i // 2) / 2
    return u0 + inset, v1 - .5 + inset, u0 + .5 - inset, v1 - inset


def tufts(P, kind, rng):
    """Crossed cards at points P (n, 3). -> verts (8n, 3), quads (2n, 4), uv (8n, 2), rand (n)."""
    k = KINDS[kind]
    n = len(P)
    ang = rng.random(n) * math.pi
    w = rng.uniform(*k['width'], n)
    h = rng.uniform(*k['height'], n)
    cells, wts = zip(*k['cells'])
    cell = rng.choice(cells, n, p=np.array(wts) / sum(wts))
    lean = rng.normal(0, .12, (n, 2)) * h[:, None]
    base = np.asarray(P, float) - (0, 0, SINK)
    verts = np.empty((n, 8, 3))
    for q, a in enumerate((ang, ang + math.pi / 2)):
        d = np.c_[np.cos(a), np.sin(a), np.zeros(n)] * (w / 2)[:, None]
        top = np.c_[lean, h + SINK]
        verts[:, 4 * q + 0] = base - d
        verts[:, 4 * q + 1] = base + d
        verts[:, 4 * q + 2] = base + d + top
        verts[:, 4 * q + 3] = base - d + top
    box = np.array([cell_uv(c) for c in range(4)])[cell]  # (n, 4)
    flip = rng.random(n) < .5
    box[flip] = box[flip][:, [2, 1, 0, 3]]
    u0, v0, u1, v1 = box.T
    one = np.stack([np.c_[u0, v0], np.c_[u1, v0], np.c_[u1, v1], np.c_[u0, v1]], 1)
    uv = np.concatenate([one, one], 1)
    quads = np.arange(8 * n).reshape(n * 2, 4)
    return verts.reshape(-1, 3), quads, uv.reshape(-1, 2), rng.random(n)


def chunk_of(P, chunk_m):
    return np.floor(np.asarray(P)[:, 0] / chunk_m).astype(int), np.floor(np.asarray(P)[:, 1] / chunk_m).astype(int)


def in_view(centres, tris, chunk_m, radius=RADIUS):
    """Most and mean (triangles, chunks) in view, for a player at each chunk centre."""
    C = np.asarray(centres, float).reshape(-1, 2)
    t = np.asarray(tris, float)
    if not len(C):
        return {'max_tris': 0, 'max_chunks': 0, 'mean_tris': 0, 'mean_chunks': 0}
    d = np.maximum(np.abs(C[:, None, :] - C[None, :, :]) - chunk_m / 2, 0)
    vis = (d ** 2).sum(2) < radius * radius
    tv, cv = vis @ t, vis.sum(1)
    return {'max_tris': int(tv.max()), 'max_chunks': int(cv.max()),
            'mean_tris': int(tv.mean()), 'mean_chunks': round(float(cv.mean()), 1)}


# ---------- run time ----------
_cache = {}


def reset():
    _cache.clear()


def frame(scene, player_xy, radius=RADIUS, step=1.0):
    """Show the grass chunks within radius m (box distance) of the player at Blender (x, y);
    hide the rest. scene: UPBGE KX_Scene (or anything with .objects that have .name and
    .visible). Does nothing until the player moves step m. Returns the number shown."""
    c = _cache.get(id(scene))
    if c is None:
        chunks = [(ob, parse_name(ob.name)) for ob in scene.objects]
        c = _cache[id(scene)] = {'chunks': [(ob, p) for ob, p in chunks if p], 'at': None, 'shown': 0}
    px, py = float(player_xy[0]), float(player_xy[1])
    if c['at'] is not None and (px - c['at'][0]) ** 2 + (py - c['at'][1]) ** 2 < step * step:
        return c['shown']
    c['at'] = (px, py)
    r2, shown = radius * radius, 0
    for ob, (cx, cy, half) in c['chunks']:
        dx, dy = max(abs(px - cx) - half, 0.0), max(abs(py - cy) - half, 0.0)
        vis = dx * dx + dy * dy < r2
        if ob.visible != vis:
            ob.visible = vis
        shown += vis
    c['shown'] = shown
    return shown


# ---------- build time (bpy) ----------
def material(root=None):
    """The shared grass material: card texture, alpha clip, and tufts that thin out with distance."""
    import bpy
    import build_exterior as X
    m = bpy.data.materials.get('grass_blades')
    if m is not None:
        return m
    m = bpy.data.materials.new('grass_blades')
    m.use_nodes = True
    m.use_backface_culling = False
    if hasattr(m, 'surface_render_method'):
        m.surface_render_method = 'DITHERED'
    nt = m.node_tree
    b = nt.nodes['Principled BSDF']
    b.inputs['Roughness'].default_value = .85
    d = os.path.join(root or X.tex_root(), X.look(), *TEX)
    col = X._find(d, '_color')
    if col is None:
        b.inputs['Base Color'].default_value = (.06, .1, .03, 1)
        return m
    tex = nt.nodes.new('ShaderNodeTexImage')
    tex.image = X._img(col, True)
    match = nt.nodes.new('ShaderNodeVectorMath')  # the colour of the ground under the tufts
    match.operation = 'MULTIPLY'
    match.inputs[1].default_value = GROUND_MATCH
    nt.links.new(tex.outputs['Color'], match.inputs[0])
    nt.links.new(match.outputs['Vector'], b.inputs['Base Color'])
    up = nt.nodes.new('ShaderNodeCombineXYZ')  # light the cards as the ground (not as walls)
    up.inputs['Z'].default_value = 1.0
    nt.links.new(up.outputs['Vector'], b.inputs['Normal'])
    clip = nt.nodes.new('ShaderNodeMath')
    clip.operation = 'GREATER_THAN'  # alpha clip (low: thin blades stay at a distance)
    clip.inputs[1].default_value = .3
    nt.links.new(tex.outputs['Alpha'], clip.inputs[0])
    cam = nt.nodes.new('ShaderNodeCameraData')
    fade = nt.nodes.new('ShaderNodeMapRange')  # 1 near, 0 far
    fade.inputs['From Min'].default_value, fade.inputs['From Max'].default_value = FADE
    fade.inputs['To Min'].default_value, fade.inputs['To Max'].default_value = 1, 0
    nt.links.new(cam.outputs['View Distance'], fade.inputs['Value'])
    rid = nt.nodes.new('ShaderNodeUVMap')
    rid.uv_map = 'tuft'
    sep = nt.nodes.new('ShaderNodeSeparateXYZ')
    nt.links.new(rid.outputs['UV'], sep.inputs['Vector'])
    keep = nt.nodes.new('ShaderNodeMath')  # this tuft stays while its random number < fade
    keep.operation = 'LESS_THAN'
    nt.links.new(sep.outputs['X'], keep.inputs[0])
    nt.links.new(fade.outputs['Result'], keep.inputs[1])
    mul = nt.nodes.new('ShaderNodeMath')
    mul.operation = 'MULTIPLY'
    nt.links.new(clip.outputs[0], mul.inputs[0])
    nt.links.new(keep.outputs[0], mul.inputs[1])
    nt.links.new(mul.outputs[0], b.inputs['Alpha'])
    rough = X._find(d, '_roughness')
    if rough:
        r = nt.nodes.new('ShaderNodeTexImage')
        r.image = X._img(rough, False)
        nt.links.new(r.outputs['Color'], b.inputs['Roughness'])
    return m


def _lawn_tris(ob):
    """World-space triangles of a yard mesh by tuft kind -> {kind: (n, 3, 3)}; key None = other faces."""
    me = ob.data
    M = np.array(ob.matrix_world)
    co = np.empty(len(me.vertices) * 3)
    me.vertices.foreach_get('co', co)
    co = co.reshape(-1, 3) @ M[:3, :3].T + M[:3, 3]
    out = {}
    for p in me.polygons:
        mat = me.materials[p.material_index] if p.material_index < len(me.materials) else None
        kind = MAT_KIND.get(mat.name if mat else '')  # None: walk, drive, bed (no tufts under it)
        v = list(p.vertices)
        out.setdefault(kind, []).extend([co[v[0]], co[v[k]], co[v[k + 1]]] for k in range(1, len(v) - 1))
    return {k: np.array(t) for k, t in out.items()}


def _world_map(ob):
    try:
        import build_ground
    except ImportError:
        return None
    return build_ground.grass_map(ob) if hasattr(build_ground, 'grass_map') else None


def _mesh(name, verts, quads, uv, rand):
    import bpy
    me = bpy.data.meshes.new(name)
    me.vertices.add(len(verts))
    me.vertices.foreach_set('co', verts.astype(np.float32).ravel())
    me.loops.add(quads.size)
    me.loops.foreach_set('vertex_index', quads.astype(np.int32).ravel())
    me.polygons.add(len(quads))
    me.polygons.foreach_set('loop_start', (np.arange(len(quads)) * 4).astype(np.int32))
    me.update(calc_edges=True)
    me.uv_layers.new(name='UVMap').data.foreach_set('uv', uv.astype(np.float32).ravel())
    r = np.repeat(rand, 8)  # one random number per tuft, in UV map 'tuft'
    me.uv_layers.new(name='tuft').data.foreach_set('uv', np.c_[r, r][quads.ravel()].astype(np.float32).ravel())
    try:  # light the cards like the ground under them (no dark backs)
        me.normals_split_custom_set_from_vertices([(0.0, 0.0, 1.0)] * len(verts))
    except (AttributeError, RuntimeError, TypeError):
        pass
    return me


def build(scene, ground_objs=None, lots=(), area=None, chunk_m=CHUNK_M, seed=1, coll=None, root=None, log=print):
    """Bake grass chunks into the scene.

    ground_objs: yard ground meshes (tufts on yard_grass_* faces) and world ground objects
    (tufts where build_ground.grass_map says grass). None: every mesh with a yard_grass_* face.
    lots: world polygons [(x, z), ...] in game metres with no world grass (the yards).
    area: (x0, z0, x1, z1) game metres; default the yard lawns plus MARGIN.
    Returns {'chunks', 'tufts', 'tris', 'max_tris', 'max_chunks', 'mean_tris', 'mean_chunks'}."""
    import bpy
    rng = np.random.default_rng(seed)
    for vl in scene.view_layers:  # a child's matrix_world follows a new parent only after this
        vl.update()
    if ground_objs is None:
        ground_objs = [o for o in scene.objects if o.type == 'MESH' and any(
            m and m.name in MAT_KIND for m in o.data.materials)]
    pts = {k: [] for k in KINDS}
    maps, cover = [], []
    for ob in ground_objs:
        m = _world_map(ob)
        if m is not None:
            maps.append(m)
            continue
        for kind, T in _lawn_tris(ob).items():
            if kind is None:
                cover.append(T)
            else:
                pts[kind].append(points_on_tris(T, KINDS[kind]['density'], rng)[0])
    if cover:  # walks, drives and beds lie on the lawn: no tufts through them
        C = np.concatenate(cover)
        for k in ('lawn', 'overgrown'):
            pts[k] = [p[~covered(p, C)] for p in pts[k] if len(p)]
    yard = [p for k in ('lawn', 'overgrown') for p in pts[k] if len(p)]
    if area is None and yard:
        Y = np.concatenate(yard)
        area = (Y[:, 0].min() - MARGIN, -Y[:, 1].max() - MARGIN, Y[:, 0].max() + MARGIN, -Y[:, 1].min() + MARGIN)
    for m in maps:
        pts['world'].append(points_on_map(m, KINDS['world']['density'], rng, lots, area))
    parts = []
    for kind, ps in pts.items():
        ps = [p for p in ps if len(p)]
        if ps:
            parts.append((kind, np.concatenate(ps)))
    if coll is None:
        coll = bpy.data.collections.get('Grass') or bpy.data.collections.new('Grass')
        if coll.name not in scene.collection.children:
            scene.collection.children.link(coll)
    mat = material(root)
    by_chunk = {}
    for kind, P in parts:
        V, Q, UV, R = tufts(P, kind, rng)
        ci, cj = chunk_of(P, chunk_m)
        for key in set(zip(ci.tolist(), cj.tolist())):
            sel = np.nonzero((ci == key[0]) & (cj == key[1]))[0]
            vsel = (sel[:, None] * 8 + np.arange(8)).ravel()
            by_chunk.setdefault(key, []).append((V[vsel], UV[vsel], R[sel]))
    centres, tris, n_tufts = [], [], 0
    for (i, j), bits in sorted(by_chunk.items()):
        V = np.concatenate([b[0] for b in bits])
        UV = np.concatenate([b[1] for b in bits])
        R = np.concatenate([b[2] for b in bits])
        c = np.array([(i + .5) * chunk_m, (j + .5) * chunk_m, 0.0])
        name = chunk_name(chunk_m, i, j)
        me = _mesh(name, V - c, np.arange(len(V)).reshape(-1, 4), UV, R)
        me.materials.append(mat)
        ob = bpy.data.objects.new(name, me)
        ob.location = c
        coll.objects.link(ob)
        centres.append(c[:2])
        tris.append(len(R) * 4)
        n_tufts += len(R)
    rep = {'chunks': len(centres), 'tufts': n_tufts, 'tris': n_tufts * 4, **in_view(centres, tris, chunk_m)}
    log('grass:', rep)
    return rep
