"""World-cell ground and props: the pure parts (numpy, no bpy). Spec: design/world-ground.md.

Frame: game metres, x east, y up, z south (as in the glTF cell files). game/build_ground.py turns
Blender objects into the arrays used here: co (n, 3) corners, flat (corner numbers of all faces,
face after face) and sizes (corners per face).
"""
import json
import math
import os

import numpy as np

# Ground colours of the street builder (C in src/render/streets/geometry.js, sRGB) -> surface.
# '' = no library set: the face keeps its vertex colour.
PALETTE = {
    'ground': (0x8a8f63, 'grass'), 'lawn': (0x84955c, 'grass'), 'grass': (0x7f9a58, 'grass'),
    'pitch': (0x6f9a4c, 'grass'), 'scrub': (0x748050, 'scrub'), 'wood': (0x55703f, 'wood'),
    'wetland': (0x6f8461, 'wetland'), 'playground': (0xb7a27e, 'playground'), 'dirt': (0x9b8466, 'dirt'),
    'gravel': (0x9c968a, 'gravel'), 'asphalt': (0x5f6062, 'asphalt'), 'asphaltMinor': (0x6a6a6a, 'asphalt'),
    'parking': (0x6c6c6c, 'asphalt'), 'concrete': (0xb3aea4, 'concrete'), 'plaza': (0xb9b3a6, 'concrete'),
    'paved': (0xa7a39b, 'concrete'), 'sand': (0xd8c79c, ''), 'track': (0xa9644b, ''), 'water': (0x5d8aa0, ''),
    'pool': (0x6fb3c8, ''), 'stream': (0x56809a, ''), 'rail': (0x6b5a4a, ''), 'white': (0xe6e2d6, ''),
    'line': (0xd8c45a, ''),
}
# Surface -> texture contract key (art/textures/dna-materials.json). Grass comes from texture(grass=...).
SURFACE_KEY = {
    'grass': 'grass_winter', 'scrub': 'grass_overgrown', 'wood': 'needles', 'wetland': 'moss_ground',
    'playground': 'bark_mulch', 'dirt': 'dirt_mud', 'gravel': 'gravel', 'asphalt': 'asphalt_road',
    'concrete': 'concrete_sidewalk',
}
MAX_DIST = 0.06   # linear RGB distance to the nearest palette colour
WELD = 1e-3       # corners closer than this are one corner (m)
BASE_FRAC = 0.15  # base of an island: its lowest 15 % of height ...
BASE_MIN = 0.05   # ... and at least 5 cm


def linear(hexcol):
    """sRGB 0xRRGGBB -> linear RGB (3,)."""
    c = np.array([(hexcol >> 16) & 255, (hexcol >> 8) & 255, hexcol & 255]) / 255.0
    return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)


_NAMES = list(PALETTE)
_LIN = np.array([linear(PALETTE[n][0]) for n in _NAMES])
_SURF = np.array([PALETTE[n][1] for n in _NAMES], dtype=object)


def classify(cols):
    """Linear RGB colours (n, 3) -> surface names (n,); '' when no palette colour is near."""
    cols = np.asarray(cols, float).reshape(-1, 3)
    d2 = ((cols[:, None, :] - _LIN[None, :, :]) ** 2).sum(-1)
    k = d2.argmin(1)
    out = _SURF[k].copy()
    out[np.sqrt(d2[np.arange(len(k)), k]) > MAX_DIST] = ''
    return out


def keys_for(surfaces, grass='grass_winter'):
    """Surface names -> contract keys (None: keep the vertex colour)."""
    return [(grass if s == 'grass' else SURFACE_KEY.get(s)) if s else None for s in surfaces]


# ---------- islands and their base ----------
def _weld(co, weld=WELD):
    _, inv = np.unique(np.round(np.asarray(co, float) / weld).astype(np.int64), axis=0, return_inverse=True)
    return inv.ravel()


def islands(co, flat, sizes, weld=WELD):
    """Island number (0..k-1) of every face: faces joined by shared (welded) corners."""
    flat, sizes = np.asarray(flat), np.asarray(sizes)
    if not len(sizes):
        return np.zeros(0, int)
    w = _weld(co, weld)[flat]
    last = np.cumsum(sizes) - 1
    a = np.ones(len(flat), bool)
    a[last] = False                      # pair each corner with the next one of the same face
    i = np.nonzero(a)[0]
    e0, e1 = w[i], w[i + 1]
    lab = np.arange(w.max() + 1)
    while True:
        m = np.minimum(lab[e0], lab[e1])
        new = lab.copy()
        np.minimum.at(new, e0, m)
        np.minimum.at(new, e1, m)
        while True:                      # pointer jumping
            nxt = new[new]
            if (nxt == new).all():
                break
            new = nxt
        if (new == lab).all():
            break
        lab = new
    first = np.cumsum(sizes) - sizes
    return np.unique(lab[w[first]], return_inverse=True)[1].ravel()


def bases(co, flat, sizes, isl, frac=BASE_FRAC, low=BASE_MIN, weld=WELD):
    """Base of every island: {'pts': (k, 2) x, z of its welded corners in its lowest part, 'mean'}."""
    co, flat, sizes = np.asarray(co, float), np.asarray(flat), np.asarray(sizes)
    n = int(isl.max()) + 1 if len(isl) else 0
    w = _weld(co, weld)
    ci = np.repeat(isl, sizes)                     # island of every corner
    pair = np.unique(np.c_[ci, w[flat]], axis=0)   # one entry per island and welded corner
    rep = np.zeros(w.max() + 1, int)
    rep[w] = np.arange(len(w))                     # a vertex for every welded corner
    pi, pv = pair[:, 0], rep[pair[:, 1]]
    y = co[pv, 1]
    ymin = np.full(n, np.inf)
    ymax = np.full(n, -np.inf)
    np.minimum.at(ymin, pi, y)
    np.maximum.at(ymax, pi, y)
    tol = np.maximum(low, frac * (ymax - ymin))
    sel = y <= ymin[pi] + tol[pi] + 1e-9
    pi, pv = pi[sel], pv[sel]
    order = np.argsort(pi, kind='stable')
    pi, pv = pi[order], pv[order]
    cut = np.searchsorted(pi, np.arange(n + 1))
    out = []
    for k in range(n):
        p = co[pv[cut[k]:cut[k + 1]]][:, [0, 2]]
        out.append({'pts': p, 'mean': (float(p[:, 0].mean()), float(p[:, 1].mean()))})
    return out


# ---------- polygons (game x, z) ----------
def _inside_many(poly, x, z):
    p = np.asarray(poly, float)
    xi, zi = p[:, 0], p[:, 1]
    xj, zj = np.roll(xi, 1), np.roll(zi, 1)
    x, z = np.asarray(x, float)[:, None], np.asarray(z, float)[:, None]
    with np.errstate(divide='ignore', invalid='ignore'):
        cross = ((zi > z) != (zj > z)) & (x < (xj - xi) * (z - zi) / (zj - zi) + xi)
    return (cross.sum(1) % 2) == 1


def _dist_many(poly, x, z):
    p = np.asarray(poly, float)
    a, b = p, np.roll(p, -1, axis=0)
    d = b - a
    L2 = np.maximum((d ** 2).sum(1), 1e-18)
    P = np.c_[np.asarray(x, float), np.asarray(z, float)][:, None, :]
    t = np.clip(((P - a) * d).sum(-1) / L2, 0, 1)
    q = a + t[..., None] * d
    return np.sqrt(((P - q) ** 2).sum(-1)).min(1)


def near_many(poly, x, z, pad=0.0):
    """Points inside the polygon or within pad metres of its edge."""
    x, z = np.atleast_1d(x), np.atleast_1d(z)
    if not len(x):
        return np.zeros(0, bool)
    return _inside_many(poly, x, z) | (_dist_many(poly, x, z) <= pad + 1e-9)


def inside(poly, x, z):
    return bool(_inside_many(poly, [x], [z])[0])


def near(poly, x, z, pad=0.0):
    return bool(near_many(poly, [x], [z], pad)[0])


def plan_polygon(place, pts):
    """House plan points [(x, z)] -> world [(x, z)] with the DNA place block (x, z, yaw_deg)."""
    y = math.radians(place['yaw_deg'])
    c, s = math.cos(y), math.sin(y)
    return [(place['x'] + x * c - z * s, place['z'] + x * s + z * c) for x, z in pts]


def lot_polygon(place, lot):
    """Lot box of game/landscape.py (x0, x1, z0, z1, plan frame) -> world polygon."""
    return plan_polygon(place, [(lot['x0'], lot['z0']), (lot['x1'], lot['z0']),
                                (lot['x1'], lot['z1']), (lot['x0'], lot['z1'])])


# ---------- the cut ----------
LONG_H = 2.5  # m: a long island this tall or less is a fence, rail or low wall (cut at the lot edge)


def cut_faces(co, flat, sizes, polys, keep=None, pad=0.0, long_m=None, meet=False):
    """Faces of the islands to take out (spec: design/world-ground.md) -> (bool per face, islands).

    long_m: islands longer than this in plan and at most LONG_H tall that do not go whole lose
    only their faces with the centre in a polygon. None: islands go whole or stay.
    meet: an island goes when its base outline meets a polygon (pad, mean and corner rules not used).
    """
    sizes = np.asarray(sizes)
    if not len(sizes) or not polys:
        return np.zeros(len(sizes), bool), 0
    gone, n, isl, hit = _cut_islands(co, flat, sizes, polys, keep, pad, meet)
    if long_m is None or meet:
        return gone, n
    co, flat = np.asarray(co, float), np.asarray(flat)
    fi = np.nonzero(_long_low(co, flat, sizes, isl, hit, long_m)[isl])[0]
    if not len(fi):
        return gone, n
    c = _centres(co, flat, sizes)[fi]
    fin = np.zeros(len(fi), bool)
    for poly in polys:
        q = np.asarray(poly, float)
        lo2, hi2 = q.min(0) - pad, q.max(0) + pad
        m = (c[:, 0] >= lo2[0]) & (c[:, 0] <= hi2[0]) & (c[:, 2] >= lo2[1]) & (c[:, 2] <= hi2[1]) & ~fin
        idx = np.nonzero(m)[0]
        if len(idx):
            fin[idx] = near_many(q, c[idx, 0], c[idx, 2], pad)
    if keep is not None:
        for j in np.nonzero(fin)[0]:
            if keep(c[j, 0], c[j, 2]):
                fin[j] = False
    gone = gone.copy()
    gone[fi[fin]] = True
    return gone, n + len(np.unique(isl[fi[fin]]))


def _long_low(co, flat, sizes, isl, hit, long_m):
    """Per island: longer than long_m in plan, at most LONG_H tall, and not taken whole."""
    ci = np.repeat(isl, sizes)
    P = co[flat]
    k = int(isl.max()) + 1
    lo = np.full((k, 3), np.inf)
    hi = np.full((k, 3), -np.inf)
    np.minimum.at(lo, ci, P)
    np.maximum.at(hi, ci, P)
    ext = hi - lo
    return ~hit & (np.maximum(ext[:, 0], ext[:, 2]) > long_m) & (ext[:, 1] <= LONG_H)


def _centres(co, flat, sizes):
    """Mean corner of every face."""
    first = np.cumsum(sizes) - sizes
    return np.add.reduceat(co[flat], first, axis=0) / np.asarray(sizes)[:, None]


def long_faces(co, flat, sizes, polys, keep=None, pad=0.0, long_m=8.0, near=25.0):
    """Faces of long low islands (cut face by face) with a corner within `near` m of a polygon box."""
    sizes = np.asarray(sizes)
    if not len(sizes) or not polys:
        return np.zeros(0, int)
    co, flat = np.asarray(co, float), np.asarray(flat)
    _, _, isl, hit = _cut_islands(co, flat, sizes, polys, keep, pad)
    fi = np.nonzero(_long_low(co, flat, sizes, isl, hit, long_m)[isl])[0]
    if not len(fi):
        return fi
    first = np.cumsum(sizes) - sizes
    flo = np.minimum.reduceat(co[flat][:, [0, 2]], first, axis=0)[fi]
    fhi = np.maximum.reduceat(co[flat][:, [0, 2]], first, axis=0)[fi]
    ok = np.zeros(len(fi), bool)
    for poly in polys:
        q = np.asarray(poly, float)
        lo, hi = q.min(0) - pad - near, q.max(0) + pad + near
        ok |= (fhi >= lo).all(1) & (flo <= hi).all(1)
    return fi[ok]


def hull(pts):
    """Convex hull of plan points (k, 2), counter-clockwise, no repeat (monotone chain)."""
    p = sorted(set(map(tuple, np.round(np.asarray(pts, float), 6))))
    if len(p) < 3:
        return np.array(p, float)
    cross = lambda o, a, b: (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0])  # noqa: E731
    lo, up = [], []
    for q in p:
        while len(lo) >= 2 and cross(lo[-2], lo[-1], q) <= 0:
            lo.pop()
        lo.append(q)
    for q in reversed(p):
        while len(up) >= 2 and cross(up[-2], up[-1], q) <= 0:
            up.pop()
        up.append(q)
    return np.array(lo[:-1] + up[:-1], float)


MEET_STEP = 0.1  # m: hull edges are tested at points this far apart


def _outline(h, step=MEET_STEP):
    """Points along the closed outline of a hull (a line or a point too), every step metres."""
    if len(h) < 2:
        return h
    out = []
    for i in range(len(h) if len(h) > 2 else 1):
        a, b = h[i], h[(i + 1) % len(h)]
        k = max(1, int(math.ceil(np.hypot(*(b - a)) / step)))
        t = np.arange(k + 1)[:, None] / k
        out.append(a + (b - a) * t)
    return np.concatenate(out)


def meets(poly, h):
    """A polygon and a convex hull (or a line) meet: an outline point of the hull is inside the
    polygon, or a polygon corner is inside the hull."""
    q = np.asarray(poly, float)
    o = _outline(h)
    if len(o) and _inside_many(q, o[:, 0], o[:, 1]).any():
        return True
    return len(h) > 2 and bool(_inside_many(h, q[:, 0], q[:, 1]).any())


def door_zones(place, exterior, depth=1.5, side=0.3):
    """World rectangles [(x, z)] in front of every door of a shell (spec: design/world-ground.md)."""
    out = []
    for b in [exterior] + list(exterior.get('annexes') or []):
        fp = [tuple(map(float, p)) for p in b['footprint']]
        doors = list(b.get('doors') or [])
        g = b.get('garage')
        if g and not any(d.get('kind') == 'garage' for d in doors):
            doors.append(g.get('door') or g)
        for d in doors:
            if d.get('wall') is None:
                continue
            (xa, za), (xb, zb) = fp[d['wall']], fp[(d['wall'] + 1) % len(fp)]
            L = math.hypot(xb - xa, zb - za)
            ax, az = (xb - xa) / L, (zb - za) / L
            nx, nz = az, -ax
            mx, mz = xa + ax * d['at'], za + az * d['at']
            if inside(fp, mx + nx * 0.05, mz + nz * 0.05):
                nx, nz = -nx, -nz
            hw = d['w'] / 2 + side
            pts = [(mx + ax * u + nx * t, mz + az * u + nz * t)
                   for u, t in ((-hw, 0), (hw, 0), (hw, depth), (-hw, depth))]
            out.append(plan_polygon(place, pts))
    return out


def _cut_islands(co, flat, sizes, polys, keep, pad, meet=False):
    """Whole islands: -> (bool per face, islands taken, island of each face, taken per island)."""
    isl = islands(co, flat, sizes)
    B = bases(co, flat, sizes, isl)
    n = len(B)
    if meet:
        hit = np.zeros(n, bool)
        lo = np.array([b['pts'].min(0) for b in B]) if n else np.zeros((0, 2))
        hi = np.array([b['pts'].max(0) for b in B]) if n else np.zeros((0, 2))
        hulls = {}
        for poly in polys:
            q = np.asarray(poly, float)
            qlo, qhi = q.min(0), q.max(0)
            box = (lo[:, 0] <= qhi[0]) & (hi[:, 0] >= qlo[0]) & (lo[:, 1] <= qhi[1]) & (hi[:, 1] >= qlo[1])
            for k in np.nonzero(box & ~hit)[0]:
                if k not in hulls:
                    hulls[k] = hull(B[k]['pts'])
                hit[k] = meets(q, hulls[k])
        if keep is not None:
            for k in np.nonzero(hit)[0]:
                if keep(*B[k]['mean']):
                    hit[k] = False
        return hit[isl], int(hit.sum()), isl, hit
    npts = np.array([len(b['pts']) for b in B])
    owner = np.repeat(np.arange(n), npts)
    P = np.concatenate([b['pts'] for b in B])
    M = np.array([b['mean'] for b in B])
    hit = np.zeros(n, bool)
    for poly in polys:
        q = np.asarray(poly, float)
        lo, hi = q.min(0) - pad, q.max(0) + pad
        cand = np.nonzero((M[:, 0] >= lo[0] - 50) & (M[:, 0] <= hi[0] + 50) &
                          (M[:, 1] >= lo[1] - 50) & (M[:, 1] <= hi[1] + 50))[0]
        if not len(cand):
            continue
        hit[cand] |= near_many(q, M[cand, 0], M[cand, 1], pad)
        sel = np.isin(owner, cand) & (P[:, 0] >= lo[0]) & (P[:, 0] <= hi[0]) & (P[:, 1] >= lo[1]) & (P[:, 1] <= hi[1])
        idx = np.nonzero(sel)[0]
        if len(idx):
            ok = near_many(q, P[idx, 0], P[idx, 1], pad)
            cnt = np.bincount(owner[idx[ok]], minlength=n)
            hit |= cnt * 2 > npts
    if keep is not None:
        for k in np.nonzero(hit)[0]:
            if keep(*M[k]):
                hit[k] = False
    return hit[isl], int(hit.sum()), isl, hit


GRASS = ('grass', 'scrub')  # surfaces that get grass blades: lawns, verges, parks, rough grass
TIE = 1e-3                  # a non-grass face wins a height tie of less than this (m)


def _tris(flat, sizes):
    """Fan triangles of the faces -> (t, 3) corner numbers and (t,) face numbers."""
    flat, sizes = np.asarray(flat), np.asarray(sizes)
    first = np.cumsum(sizes) - sizes
    n = sizes - 2
    fi = np.repeat(np.arange(len(sizes)), n)
    k = np.arange(int(n.sum())) - np.repeat(np.cumsum(n) - n, n)
    s = first[fi]
    return np.c_[flat[s], flat[s + k + 1], flat[s + k + 2]], fi


def grass_map(co, flat, sizes, surfaces, res=0.5):
    """Top view of layered ground faces -> {'x0', 'z0', 'res', 'grass' (uint8), 'y' (float32)}.

    Rows go along z, columns along x; grid point (j, i) is at x0 + (i + .5) res, z0 + (j + .5) res.
    Each point takes the highest face over it; grass = 1 when that face is in GRASS.
    """
    co = np.asarray(co, float)
    tri, fi = _tris(flat, sizes)
    isg = np.isin(np.asarray(surfaces, dtype=object)[fi], GRASS)
    x0, z0 = math.floor(co[:, 0].min() / res) * res, math.floor(co[:, 2].min() / res) * res
    W = max(1, math.ceil((co[:, 0].max() - x0) / res))
    H = max(1, math.ceil((co[:, 2].max() - z0) / res))
    top = np.full((H, W), -np.inf)
    ymap = np.full((H, W), np.nan, np.float32)
    grass = np.zeros((H, W), np.uint8)
    P = co[tri]
    lo = np.floor((P[:, :, [0, 2]].min(1) - (x0, z0)) / res - .5).astype(int) + 1
    hi = np.floor((P[:, :, [0, 2]].max(1) - (x0, z0)) / res - .5).astype(int)
    lo, hi = np.maximum(lo, 0), np.minimum(hi, (W - 1, H - 1))
    for t in np.nonzero((hi >= lo).all(1))[0]:
        (ax, ay, az), (bx, by, bz), (cx, cy, cz) = P[t]
        d = (bz - cz) * (ax - cx) + (cx - bx) * (az - cz)
        if abs(d) < 1e-12:
            continue  # a wall seen from above
        X = x0 + (np.arange(lo[t, 0], hi[t, 0] + 1) + .5) * res
        Z = z0 + (np.arange(lo[t, 1], hi[t, 1] + 1) + .5) * res
        X, Z = np.meshgrid(X, Z)
        l1 = ((bz - cz) * (X - cx) + (cx - bx) * (Z - cz)) / d
        l2 = ((cz - az) * (X - cx) + (ax - cx) * (Z - cz)) / d
        l3 = 1 - l1 - l2
        y = l1 * ay + l2 * by + l3 * cy
        yb = y if isg[t] else y + TIE
        win = (l1 >= -1e-9) & (l2 >= -1e-9) & (l3 >= -1e-9)
        sj, si = slice(lo[t, 1], hi[t, 1] + 1), slice(lo[t, 0], hi[t, 0] + 1)
        win &= yb > top[sj, si]
        top[sj, si][win] = yb[win]
        ymap[sj, si][win] = y[win]
        grass[sj, si][win] = isg[t]
    return {'x0': x0, 'z0': z0, 'res': res, 'grass': grass, 'y': ymap}


def grass_at(m, x, z):
    """Grass map value at game points (x, z) -> uint8 array; 0 outside the map."""
    x, z = np.atleast_1d(np.asarray(x, float)), np.atleast_1d(np.asarray(z, float))
    i = np.floor((x - m['x0']) / m['res']).astype(int)
    j = np.floor((z - m['z0']) / m['res']).astype(int)
    H, W = m['grass'].shape
    ok = (i >= 0) & (i < W) & (j >= 0) & (j < H)
    out = np.zeros(len(x), np.uint8)
    out[ok] = m['grass'][j[ok], i[ok]]
    return out


CENTRE = 0.15          # m: centre parts of a tree (trunk, root flare, crown, fir cones)
TREE_TRIS = (16, 20)   # off-centre parts of treeGeo (src/render/streets/geometry.js): branch and twig
                       # (CylinderGeometry, 4 sides), crown lobe (IcosahedronGeometry(1, 0))
STREETS = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'docs', 'data', 'streets')


def tree_points(cells, streets=None):
    """Street tree points of the cells [(cx, cz)] -> [(kind, x, z, h)] in game world metres."""
    out = []
    for cx, cz in cells:
        p = os.path.join(streets or STREETS, f'{cx}_{cz}.json')
        if not os.path.exists(p):
            continue
        with open(p) as f:
            t = json.load(f).get('t', [])
        out += [(int(k), x / 10 + cx * 256, z / 10 + cz * 256, h / 10) for k, x, z, h in t]
    return out


def tree_faces(co, flat, sizes, trees):
    """Faces of the old tree parts at the tree points (spec: design/world-ground.md) -> (bool per face, islands)."""
    co, flat, sizes = np.asarray(co, float), np.asarray(flat), np.asarray(sizes)
    if not len(sizes) or not len(trees):
        return np.zeros(len(sizes), bool), 0
    isl = islands(co, flat, sizes)
    B = bases(co, flat, sizes, isl)
    n = len(B)
    M = np.array([b['mean'] for b in B])
    tris = np.bincount(isl, weights=sizes - 2, minlength=n).round().astype(int)
    owner = np.repeat(isl, sizes)  # island of every corner
    c = co[flat]
    ymin = np.full(n, np.inf)
    np.minimum.at(ymin, owner, c[:, 1])
    ext = np.zeros(n)
    for a in (0, 2):
        lo, hi = np.full(n, np.inf), np.full(n, -np.inf)
        np.minimum.at(lo, owner, c[:, a])
        np.maximum.at(hi, owner, c[:, a])
        ext = np.maximum(ext, hi - lo)
    # plan mean of the face corners: on the point for parts made round it, also when the drape
    # tilts the base ring of a big cone on a slope
    k = np.bincount(owner, minlength=n)
    mid = np.c_[np.bincount(owner, c[:, 0], n), np.bincount(owner, c[:, 2], n)] / k[:, None]
    small = np.isin(tris, TREE_TRIS)
    hit = np.zeros(n, bool)
    for _kind, x, z, h in trees:
        d = np.hypot(M[:, 0] - x, M[:, 1] - z)
        cen = (np.hypot(mid[:, 0] - x, mid[:, 1] - z) <= CENTRE) & (ext <= 0.7 * h + 1)
        if not cen.any():
            continue
        y0 = ymin[cen].min()
        hit |= cen | ((d <= 0.45 * h + 1) & small & (ymin >= y0 + 0.2 * h))
    return hit[isl], int(hit.sum())


GRADE_BELOW = 0.2   # m: graded ground stays this far under the floor
GRADE_SNAP = 0.01   # m: corners this close in plan are one place (the layers of the ground)


def lowest_under(pts, tris, cell=4.0):
    """Height of the lowest face over each point: pts (n, 2) game x, z; tris (m, 3, 3) game x, y, z.

    nan where no face is over the point. Faces seen edge-on from above (walls) do not count.
    """
    pts = np.asarray(pts, float).reshape(-1, 2)
    T = np.asarray(tris, float).reshape(-1, 3, 3)
    out = np.full(len(pts), np.nan)
    if not len(pts) or not len(T):
        return out
    ax, az = T[:, :, 0], T[:, :, 2]
    d = (az[:, 1] - az[:, 2]) * (ax[:, 0] - ax[:, 2]) + (ax[:, 2] - ax[:, 1]) * (az[:, 0] - az[:, 2])
    lo, hi = T[:, :, [0, 2]].min(1), T[:, :, [0, 2]].max(1)
    keep = (np.abs(d) > 1e-12) & (hi >= pts.min(0)).all(1) & (lo <= pts.max(0)).all(1)
    T, d, lo, hi = T[keep], d[keep], lo[keep], hi[keep]
    pk = np.floor(pts / cell).astype(np.int64)
    pb = {}
    for n, k in enumerate(map(tuple, pk)):
        pb.setdefault(k, []).append(n)
    tb = {}
    lo, hi = np.floor(lo / cell).astype(np.int64), np.floor(hi / cell).astype(np.int64)
    for t in range(len(T)):
        for i in range(lo[t, 0], hi[t, 0] + 1):
            for j in range(lo[t, 1], hi[t, 1] + 1):
                if (i, j) in pb:
                    tb.setdefault((i, j), []).append(t)
    for k, idx in pb.items():
        if k not in tb:
            continue
        A, dd = T[tb[k]], d[tb[k]][None, :]
        X, Z = pts[idx, 0][:, None], pts[idx, 1][:, None]
        (xa, ya, za), (xb, yb, zb), (xc, yc, zc) = [A[:, v].T[:, None, :] for v in range(3)]
        l1 = ((zb - zc) * (X - xc) + (xc - xb) * (Z - zc)) / dd
        l2 = ((zc - za) * (X - xc) + (xa - xc) * (Z - zc)) / dd
        l3 = 1 - l1 - l2
        yy = np.where((l1 >= -1e-9) & (l2 >= -1e-9) & (l3 >= -1e-9), l1 * ya + l2 * yb + l3 * yc, np.inf)
        m = yy.min(1).ravel()
        out[idx] = np.where(np.isfinite(m), m, np.nan)
    return out


def grade_heights(xz, y, buildings, apron=4.0, bank=0.5, base=None):
    """New heights of ground corners: xz (n, 2) game x, z; y (n,); buildings [(polygon, floor_y)].

    base(idx) -> height of the base ground under those corners (nan: their own); None: corners at
    the same place share the lowest one. Cuts only (spec: design/world-ground.md, Grade the ground
    under buildings).
    """
    xz = np.asarray(xz, float).reshape(-1, 2)
    y = np.asarray(y, float)
    cap = np.full(len(y), np.inf)
    for poly, floor in buildings:
        q = np.asarray(poly, float)
        lo, hi = q.min(0) - apron - 40, q.max(0) + apron + 40  # past 40 m the bank is 20 m up
        idx = np.nonzero((xz[:, 0] >= lo[0]) & (xz[:, 0] <= hi[0]) & (xz[:, 1] >= lo[1]) & (xz[:, 1] <= hi[1]))[0]
        if not len(idx):
            continue
        x, z = xz[idx, 0], xz[idx, 1]
        d = np.where(_inside_many(q, x, z), 0.0, _dist_many(q, x, z))
        cap[idx] = np.minimum(cap[idx], floor - GRADE_BELOW + bank * np.maximum(0.0, d - apron))
    idx = np.nonzero(np.isfinite(cap))[0]
    out = y.copy()
    if not len(idx):
        return out
    if base is None:
        keys = np.round(xz[idx] / GRADE_SNAP).astype(np.int64)
        _, grp = np.unique(keys, axis=0, return_inverse=True)
        grp = grp.ravel()
        low = np.full(grp.max() + 1, np.inf)
        np.minimum.at(low, grp, y[idx])
        gcap = np.full(grp.max() + 1, np.inf)
        np.minimum.at(gcap, grp, cap[idx])
        cut = np.maximum(0.0, low - gcap)[grp]
    else:
        b = np.asarray(base(idx), float)
        cut = np.maximum(0.0, np.where(np.isnan(b), y[idx], b) - cap[idx])
    out[idx] = y[idx] - cut
    return out


def building_sites(place, exterior):
    """One shell -> [(world footprint, floor_y)] for grade(): the main block and its annexes."""
    fh = exterior.get('foundation_h', 0.45)
    return [(plan_polygon(place, b['footprint']), place['ground_y'] + b.get('foundation_h', fh))
            for b in [exterior] + list(exterior.get('annexes') or [])]


# Windows of the old street houses (spec: design/world-ground.md, Windows on old street houses).
# Sizes from the old wall texture: 128 px = 3 m wide and 2.8 m tall.
WINDOW_COLOURS = {'frame': 0xfbf8f0, 'glass': 0x3c4a55}
WINDOW_PARTS = (('frame', 0.655, 0.0, 1.10, 0.005), ('glass', 0.5625, 0.09, 1.01, 0.01),
                ('frame', 0.035, 0.09, 1.01, 0.015))  # key, half width, bottom, top (over the sill), out


def sill_windows(co, flat, sizes):
    """Old sills -> (window quads [(4, 3) game x, y, z], keys 'frame' | 'glass'), one window a sill."""
    co, flat, sizes = np.asarray(co, float), np.asarray(flat), np.asarray(sizes)
    if not len(sizes):
        return [], []
    isl = islands(co, flat, sizes)
    w = _weld(co, WELD)
    n = int(isl.max()) + 1
    nt = np.bincount(isl, weights=sizes - 2, minlength=n)
    ci = np.repeat(isl, sizes)
    pairs = np.unique(np.c_[ci, w[flat]], axis=0)
    nc = np.bincount(pairs[:, 0], minlength=n)
    rep = np.zeros(w.max() + 1, int)
    rep[w] = np.arange(len(w))
    first = np.cumsum(sizes) - sizes
    order = np.argsort(isl, kind='stable')
    start = np.searchsorted(isl[order], np.arange(n + 1))
    quads, keys = [], []
    for k in np.nonzero((nc == 6) & (np.round(nt) == 4))[0]:
        use = {}
        for f in order[start[k]:start[k + 1]]:
            for v in set(w[flat[first[f]:first[f] + sizes[f]]].tolist()):
                use[v] = use.get(v, 0) + 1
        P = co[rep[list(use)]]
        if np.ptp(P[:, 1]) > 0.1:
            continue
        plan = {}
        for p in P:
            plan.setdefault((round(p[0] / 0.005), round(p[2] / 0.005)), []).append(p)
        once = [v for v in plan.values() if len(v) == 1]
        twice = [v for v in plan.values() if len(v) == 2]
        if len(once) != 2 or len(twice) != 2:
            continue
        B = np.array([v[0] for v in once])
        F = np.array([v[0] for v in twice])
        a = (B[1] - B[0])[[0, 2]]
        long_ = np.hypot(*a)
        nv = (F[:, [0, 2]].mean(0) - B[:, [0, 2]].mean(0))
        deep = np.hypot(*nv)
        if not (1.3 <= long_ <= 1.5) or not (0.02 <= deep <= 0.15):
            continue
        a, nv = a / long_, nv / deep
        if a[0] * nv[1] - a[1] * nv[0] < 0:  # turn a so that the quads face out (normal = (-a.z, 0, a.x))
            a = -a
        c = B[:, [0, 2]].mean(0)
        y = float(B[:, 1].max())
        for key, hw, y0, y1, out in WINDOW_PARTS:
            pt = lambda s, h: (c[0] + a[0] * s + nv[0] * out, y + h, c[1] + a[1] * s + nv[1] * out)  # noqa: E731,B023
            quads.append(np.array([pt(-hw, y0), pt(hw, y0), pt(hw, y1), pt(-hw, y1)]))
            keys.append(key)
    return quads, keys
