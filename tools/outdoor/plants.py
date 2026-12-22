"""Tree and shrub models for yards and streets (design/plants-realistic.md 2). bpy + bmesh, no bpy.ops.

    import plants
    ob = plants.make('bigleaf_maple', height=14, seed=3)   # one object, origin at the base

Species: douglas_fir, western_red_cedar, bigleaf_maple, red_maple, flowering_cherry,
japanese_maple, paper_birch (leaf trees are bare: late November to March), arborvitae,
laurel, rhododendron, boxwood, juniper.

- Limbs are connected tubes (each child starts inside its parent) with real UVs: u goes around
  in whole repeats, v goes along in metres, so photo bark is not stretched.
- Leaves, needles and twigs are alpha cards from one atlas (PlantAtlas_LL, made by
  tools/textures/foliage.py), so all plants share one leaf material. Dense shrubs have a dark
  inner core, so there are no see-through holes.
- Material slots: 0 = bark (one material for each bark kind), 1 = leaves (shared).
- Budgets (home block thread, 2026-12-22): tree <= 15k triangles, shrub <= 3k.
Export all to .glb: python tools/outdoor/plants.py OUT_DIR
"""
import math
import os
import random
import sys

import bpy  # noqa: F401  (bpy first: bmesh needs it)
import bmesh
from mathutils import Matrix, Vector

EVERGREEN = {'douglas_fir', 'western_red_cedar', 'arborvitae', 'laurel', 'rhododendron', 'boxwood', 'juniper'}
BARE = {  # winter: no leaves. trunk share of height, tube levels (twig cards after), spread angle, forks, bark kind
    'bigleaf_maple': dict(trunk=.3, levels=4, angle=32, forks=3, bark='smooth', radius=.024, crown=.95),
    'red_maple': dict(trunk=.32, levels=4, angle=26, forks=3, bark='smooth', radius=.021, crown=.75),
    'flowering_cherry': dict(trunk=.26, levels=3, angle=40, forks=3, bark='furrowed', radius=.026, crown=1.1),
    'japanese_maple': dict(trunk=.14, levels=3, angle=48, forks=3, bark='smooth', radius=.03, crown=1.3),
    'paper_birch': dict(trunk=.42, levels=4, angle=24, forks=2, bark='birch', radius=.017, crown=.55, cards=3),
}
BARK = {'furrowed': ('bark', 'Bark014'), 'smooth': ('bark', 'Bark013'), 'birch': ('bark', 'BirchBark_LL')}
BARK_TILE = .6  # metres of bark per texture tile
CLIP = .3  # alpha clip of leaf cards (lower than 0.5: thin needles and twigs fade less with mipmaps)
# PlantAtlas_LL layout (tools/textures/foliage.py ATLAS): 4 x 2 sets, each 2 x 2 cells.
ATLAS = [['fir', 'cedar', 'juniper', 'rhodo'], ['laurel', 'boxwood', 'twigs', 'core']]
SPECIES = sorted(list(BARE) + ['douglas_fir', 'western_red_cedar', 'arborvitae', 'laurel',
                               'rhododendron', 'boxwood', 'juniper'])
DEFAULT_H = {'douglas_fir': 22, 'western_red_cedar': 16, 'bigleaf_maple': 15, 'red_maple': 11,
             'flowering_cherry': 6.5, 'japanese_maple': 4.5, 'paper_birch': 12, 'arborvitae': 3,
             'laurel': 2, 'rhododendron': 1.6, 'boxwood': .9, 'juniper': .8}


# --- textures and materials ---
def _tex_root():
    for root in (os.environ.get('LL_TEXTURES'), '/mnt/project-files/blender/textures'):
        if root and os.path.isdir(root):
            return root
    return None


def _maps(key, aid):
    """Color, NormalGL, Roughness paths of a texture set (None where missing)."""
    root = _tex_root()
    d = os.path.join(root, 'photo', key, aid) if root else ''
    out = {}
    for tag in ('color', 'normalgl', 'roughness'):
        out[tag] = None
        if os.path.isdir(d):
            for f in sorted(os.listdir(d)):
                if f'_{tag}.' in f.lower():
                    out[tag] = os.path.join(d, f)
    return out


def _image(nt, path, color):
    n = nt.nodes.new('ShaderNodeTexImage')
    n.image = bpy.data.images.load(path, check_existing=True)
    n.image.colorspace_settings.name = 'sRGB' if color else 'Non-Color'
    return n


def _pbr(m, maps, rgb, alpha=False):
    """Principled BSDF from image maps (glTF-safe), with a plain colour if a map is missing."""
    m.use_nodes = True
    nt = m.node_tree
    b = nt.nodes['Principled BSDF']
    if maps['color']:
        c = _image(nt, maps['color'], True)
        col = c.outputs['Color']
        if alpha:
            rnd = nt.nodes.new('ShaderNodeMath')  # alpha clip at CLIP: thin needles and twigs stay at a distance (mipmaps)
            rnd.operation = 'GREATER_THAN'
            rnd.inputs[1].default_value = CLIP
            nt.links.new(c.outputs['Alpha'], rnd.inputs[0])
            nt.links.new(rnd.outputs[0], b.inputs['Alpha'])
            # Each plant a little different: value and hue from the object's random number.
            info = nt.nodes.new('ShaderNodeObjectInfo')
            hsv = nt.nodes.new('ShaderNodeHueSaturation')
            nt.links.new(col, hsv.inputs['Color'])
            mh = nt.nodes.new('ShaderNodeMath')
            mh.operation = 'MULTIPLY_ADD'
            nt.links.new(info.outputs['Random'], mh.inputs[0])
            mh.inputs[1].default_value, mh.inputs[2].default_value = .04, .48
            nt.links.new(mh.outputs[0], hsv.inputs['Hue'])
            mv = nt.nodes.new('ShaderNodeMath')
            mv.operation = 'MULTIPLY_ADD'
            nt.links.new(info.outputs['Random'], mv.inputs[0])
            mv.inputs[1].default_value, mv.inputs[2].default_value = .3, .85
            nt.links.new(mv.outputs[0], hsv.inputs['Value'])
            col = hsv.outputs['Color']
        nt.links.new(col, b.inputs['Base Color'])
    else:
        b.inputs['Base Color'].default_value = (*rgb, 1)
    if maps['roughness']:
        nt.links.new(_image(nt, maps['roughness'], False).outputs['Color'], b.inputs['Roughness'])
    if maps['normalgl']:
        nm = nt.nodes.new('ShaderNodeNormalMap')
        nt.links.new(_image(nt, maps['normalgl'], False).outputs['Color'], nm.inputs['Color'])
        nt.links.new(nm.outputs['Normal'], b.inputs['Normal'])
    if alpha and maps['color']:
        m.use_backface_culling = False
        if hasattr(m, 'surface_render_method'):
            m.surface_render_method = 'DITHERED'  # EEVEE / UPBGE: cut-out leaves
        # A little light through the leaves (thin leaf look in Cycles and EEVEE).
        out = nt.nodes['Material Output']
        tr = nt.nodes.new('ShaderNodeBsdfTranslucent')
        nt.links.new(col, tr.inputs['Color'])
        mix = nt.nodes.new('ShaderNodeMixShader')
        mix.inputs['Fac'].default_value = .18
        nt.links.new(b.outputs['BSDF'], mix.inputs[1])
        nt.links.new(tr.outputs['BSDF'], mix.inputs[2])
        cut = nt.nodes.new('ShaderNodeMixShader')  # keep the cut-out for the translucent part too
        nt.links.new(rnd.outputs[0], cut.inputs['Fac'])
        nt.links.new(nt.nodes.new('ShaderNodeBsdfTransparent').outputs['BSDF'], cut.inputs[1])
        nt.links.new(mix.outputs['Shader'], cut.inputs[2])
        nt.links.new(cut.outputs['Shader'], out.inputs['Surface'])
    return m


BARK_TINT = {'furrowed': (.78, .74, .7), 'smooth': (.52, .54, .5), 'birch': (1, 1, 1)}


def bark_material(kind):
    name = f'plant_bark_{kind}'
    m = bpy.data.materials.get(name)
    if m is None:
        m = _pbr(bpy.data.materials.new(name), _maps(*BARK[kind]), (.3, .25, .2))
        m.use_backface_culling = True  # closed tubes: no back faces to draw
        nt = m.node_tree
        b = nt.nodes['Principled BSDF']
        link = b.inputs['Base Color'].links
        if link and BARK_TINT[kind] != (1, 1, 1):
            mul = nt.nodes.new('ShaderNodeMix')
            mul.data_type, mul.blend_type = 'RGBA', 'MULTIPLY'
            mul.inputs['Factor'].default_value = 1
            nt.links.new(link[0].from_socket, mul.inputs[6])
            mul.inputs[7].default_value = (*BARK_TINT[kind], 1)
            nt.links.new(mul.outputs[2], b.inputs['Base Color'])
    return m


def leaf_material():
    m = bpy.data.materials.get('plant_leaves')
    if m is None:
        m = _pbr(bpy.data.materials.new('plant_leaves'), _maps('foliage', 'PlantAtlas_LL'), (.08, .16, .05), alpha=True)
    return m


def cell_uv(kind, i):
    """UV box (u0, v0, u1, v1) of atlas cell i (0..3) of a card kind; v0 is the bottom."""
    for r, row in enumerate(ATLAS):
        if kind in row:
            c = row.index(kind)
            x0, y0 = (c * 2 + i % 2) / 8, (r * 2 + i // 2) / 4
            return x0, 1 - y0 - 1 / 4, x0 + 1 / 8, 1 - y0
    raise KeyError(kind)


# --- geometry ---
class Plant:
    """bmesh being built, with a UV layer; records limbs for tests (start, end, radius)."""

    def __init__(self, rnd):
        self.bm = bmesh.new()
        self.uv = self.bm.loops.layers.uv.verify()
        self.rnd = rnd
        self.limbs = []
        self.tris = 0

    def tube(self, pts, radii, sides, mi=0):
        """Connected tube through pts. Rings use parallel-transport frames (no twist)."""
        if len(pts) < 2:
            return
        t0 = (pts[1] - pts[0]).normalized()
        n = t0.orthogonal().normalized()
        rings = []
        for k, p in enumerate(pts):
            t = ((pts[min(k + 1, len(pts) - 1)] - pts[max(k - 1, 0)])).normalized()
            n = (n - t * n.dot(t)).normalized()
            b = t.cross(n)
            rings.append([self.bm.verts.new(p + (n * math.cos(2 * math.pi * j / sides) + b * math.sin(2 * math.pi * j / sides)) * radii[k])
                          for j in range(sides)])
        circ = 2 * math.pi * radii[0]
        rep = max(1, round(circ / BARK_TILE))
        along = 0.0
        vs = [0.0]
        for k in range(1, len(pts)):
            along += (pts[k] - pts[k - 1]).length
            vs.append(along * rep / max(circ, 1e-4))
        for k in range(len(pts) - 1):
            for j in range(sides):
                j1 = (j + 1) % sides
                f = self.bm.faces.new((rings[k][j], rings[k][j1], rings[k + 1][j1], rings[k + 1][j]))
                f.material_index = mi
                f.smooth = True
                u0, u1 = rep * j / sides, rep * (j + 1) / sides
                for loop, uv in zip(f.loops, ((u0, vs[k]), (u1, vs[k]), (u1, vs[k + 1]), (u0, vs[k + 1]))):
                    loop[self.uv].uv = uv
        self.tris += 2 * sides * (len(pts) - 1)
        self.limbs.append(([q.copy() for q in pts], list(radii)))

    def card(self, base, d, side, length, width, kind, cell, mi=1):
        """Leaf card: bottom middle at base, grows along d; side = across the card."""
        u0, v0, u1, v1 = cell_uv(kind, cell)
        s = side.normalized() * width / 2
        top = d.normalized() * length
        corners = [base - s, base + s, base + s + top, base - s + top]
        vs = [self.bm.verts.new(c) for c in corners]
        f = self.bm.faces.new(vs)
        f.material_index = mi
        for loop, uv in zip(f.loops, ((u0, v0), (u1, v0), (u1, v1), (u0, v1))):
            loop[self.uv].uv = uv
        self.tris += 2

    def core(self, center, radii, jitter=.12):
        """Opaque dark foliage inside a dense shrub (atlas core cell)."""
        u0, v0, u1, v1 = cell_uv('core', 0)
        res = bmesh.ops.create_icosphere(self.bm, subdivisions=2, radius=1.0)
        for v in res['verts']:
            k = self.rnd.uniform(1 - jitter, 1 + jitter)
            v.co = Vector((center.x + v.co.x * radii[0] * k, center.y + v.co.y * radii[1] * k, center.z + v.co.z * radii[2] * k))
        faces = {f for v in res['verts'] for f in v.link_faces}
        for f in faces:
            f.material_index = 1
            f.smooth = True
            nrm = f.normal
            ax = max(range(3), key=lambda i: abs(nrm[i]))
            i, j = [k for k in range(3) if k != ax]
            for loop in f.loops:
                p = loop.vert.co - center
                a = .5 + .45 * p[i] / max(radii[i], 1e-3)
                z = .5 + .45 * p[j] / max(radii[j], 1e-3)
                loop[self.uv].uv = (u0 + (u1 - u0) * a, v0 + (v1 - v0) * z)
        self.tris += len(faces)

    def done(self, name, mats):
        me = bpy.data.meshes.new(name)
        self.bm.normal_update()
        self.bm.to_mesh(me)
        self.bm.free()
        for m in mats:
            me.materials.append(m)
        return me


def _curve(p, d, length, nodes, rnd, wobble=.12, up=.0, droop=.0, floor=None):
    """Points of a limb: starts at p along d, bends a little each node (up > 0 lifts, droop sinks).
    With floor, the limb turns up before it goes below that height."""
    pts = [p.copy()]
    d = d.normalized()
    step = length / nodes
    for _ in range(nodes):
        d = (d + Vector((rnd.uniform(-wobble, wobble), rnd.uniform(-wobble, wobble), rnd.uniform(-wobble, wobble) + up - droop))).normalized()
        if floor is not None and pts[-1].z + d.z * step < floor:
            d = Vector((d.x, d.y, max(d.z, .35))).normalized()
        pts.append(pts[-1] + d * step)
    return pts


def _at_height(pts, z):
    """Point of a rising polyline at height z (clamped to its ends)."""
    for a, b in zip(pts, pts[1:]):
        if b.z >= z:
            t = 0 if b.z == a.z else max(0, min(1, (z - a.z) / (b.z - a.z)))
            return a + (b - a) * t
    return pts[-1].copy()


def _turn(d, angle, az):
    """d turned away by angle (radians), at azimuth az around d."""
    side = d.orthogonal().normalized()
    side.rotate(Matrix.Rotation(az, 3, d))
    return (d * math.cos(angle) + side * math.sin(angle)).normalized()


def _bare(P, h, p, lod=0):
    """Leafless tree: trunk, scaffold limbs and forks down to twig cards at the tips."""
    rnd = P.rnd
    r0 = h * p['radius']
    lean = Vector((rnd.uniform(-.06, .06), rnd.uniform(-.06, .06), 1)).normalized()
    t_len = h * p['trunk']
    trunk = _curve(Vector((0, 0, -.2)), lean, t_len + .2, 5, rnd, .03)
    P.tube(trunk, [r0 * (1 - .35 * k / 5) for k in range(6)], 6 if lod else 10)
    sides = {1: 8, 2: 6, 3: 5, 4: 4, 5: 3}

    def grow(start, d, length, r, level):
        if level > p['levels'] - lod:  # the finest twigs: cards only (a tube here is too thin to see)
            if lod:
                length *= 1.6
            for _ in range(p.get('cards', 2)):
                dd = _turn(d, rnd.uniform(0, .45), rnd.uniform(0, 6.28))
                side = _turn(dd, math.pi / 2, rnd.uniform(0, 6.28))
                s = length * rnd.uniform(1.1, 1.5)
                P.card(_lift(start - dd * s * .08, dd, s), dd, side, s, s, 'twigs', rnd.randrange(4))
            return
        n = (5 if level <= 2 else 3) if not lod else (3 if level <= 2 else 2)
        pts = _curve(start, d, length, n, rnd, .1 + .03 * level, up=.04, droop=.02 * level, floor=h * .12)
        P.tube(pts, [r * (1 - .45 * k / n) for k in range(n + 1)], max(3, sides.get(level, 3) - 2 * lod))
        forks = p['forks'] + (1 if level == 1 else 0)
        for i in range(forks):
            k = n - rnd.choice((0, 0, 1, 2)) if i else n  # most forks near the end, some along
            k = max(2, min(n, k))
            dd = (pts[k] - pts[k - 1]).normalized()
            az = 2 * math.pi * i / forks + rnd.uniform(-.4, .4)
            nd = _turn(dd, math.radians(p['angle']) * rnd.uniform(.7, 1.25), az)
            grow(pts[k] - nd * r * .5, nd, length * rnd.uniform(.58, .72), r * .62 * (1 - .45 * k / n) / .9, level + 1)

    top = trunk[-1]
    td = (trunk[-1] - trunk[-2]).normalized()
    scaffolds = p['forks'] + 1
    reach = h * (1 - p['trunk']) / 1.55
    for i in range(scaffolds):
        az = 2 * math.pi * i / scaffolds + rnd.uniform(-.3, .3)
        nd = _turn(td, math.radians(p['angle']) * (.5 if i == 0 else rnd.uniform(.8, 1.2)) * p['crown'], az)
        grow(top - nd * r0 * .3, nd, reach * rnd.uniform(.85, 1.05), r0 * .62, 1)


def _conifer(P, h, cedar=False, lod=0):
    """Douglas fir or western red cedar: trunk, uneven whorls of branches that droop and turn up
    at the tip, sprays along each branch with random roll (so the crown has depth, not flat tiers)."""
    rnd = P.rnd
    up = Vector((0, 0, 1))
    r0 = h * (.022 if cedar else .018)
    trunk = _curve(Vector((0, 0, -.2)), up, h * .97 + .2, max(6, int(h / 2.5)), rnd, .012)
    n = len(trunk) - 1
    P.tube(trunk, [r0 * (1 - .85 * k / n) + .01 for k in range(n + 1)], 6 if lod else (10 if h > 6 else 7))
    zb = h * (.05 if cedar else .1)
    spread = h * (.25 if cedar else .21)
    dz = max(.28, .5 * h / 22) * (1.6 if lod else 1)
    kind = 'cedar' if cedar else 'fir'
    z = zb
    az = rnd.uniform(0, 6.28)
    while z < h * .93:
        f = (z - zb) / (h - zb)
        for i in range(rnd.randint(3, 5)):
            az += 2.39996 + rnd.uniform(-.4, .4)  # golden angle: no stacked rows
            out = Vector((math.cos(az), math.sin(az), 0))
            L = spread * (1 - f) ** .85 * rnd.uniform(.6, 1.15) + .3
            pitch = -math.radians((4 + 26 * (1 - f)) * (1.5 if cedar else 1) * rnd.uniform(.6, 1.3))
            d = (out * math.cos(pitch) + up * math.sin(pitch)).normalized()
            k_rad = r0 * (1 - .85 * z / h) + .01
            nodes = 4
            pts = _curve(_at_height(trunk, z) + out * k_rad * .3, d, L, nodes, rnd, .06, up=.1 if cedar else .08, floor=.25)
            if not lod:  # far trees: the sprays hide the branch
                P.tube(pts, [max(.008, k_rad * .2) * (1 - .7 * k / nodes) for k in range(nodes + 1)], 3)
            spray = max(.45, min(1.6, .5 + L * .3)) * (1.7 if lod else 1)
            t = L * rnd.uniform(.1, .25)
            while t < L * 1.02:
                kf = min(t / L, 1) * nodes
                k = min(nodes - 1, int(kf))
                p0 = pts[k] + (pts[k + 1] - pts[k]) * (kf - k)
                bd = (pts[k + 1] - pts[k]).normalized()
                flat = bd.cross(up)
                flat = flat.normalized() if flat.length > 1e-3 else Vector((1, 0, 0))
                for sgn in (-1, 1):
                    if cedar:  # hanging sprays: down and out, facing out
                        dd = (bd * .45 + flat * sgn * .45 + up * rnd.uniform(-.9, -.5)).normalized()
                    else:  # sprays out to the side, a little down
                        dd = (bd * .6 + flat * sgn * .75 + up * rnd.uniform(-.45, .1)).normalized()
                    side = dd.cross(up)
                    side = side.normalized() if side.length > 1e-3 else flat
                    side.rotate(Matrix.Rotation(rnd.uniform(-1.0, 1.0), 3, dd))  # roll: depth
                    L1 = spray * rnd.uniform(.85, 1.2)
                    P.card(_lift(p0, dd, L1), dd, side, L1, spray * rnd.uniform(.85, 1.15), kind, rnd.randrange(4))
                if not cedar and not lod:  # branchlets that hang under the branch
                    dd = (bd * .5 + up * -.85).normalized()
                    L1 = spray * rnd.uniform(.6, .85)
                    P.card(_lift(p0, dd, L1), dd, flat, L1, spray * rnd.uniform(.8, 1.0), kind, rnd.randrange(4))
                t += spray * rnd.uniform(.38, .55)
            td = (pts[-1] - pts[-2]).normalized()
            side = td.cross(up)
            side = side.normalized() if side.length > 1e-3 else Vector((1, 0, 0))
            P.card(pts[-1] - td * spray * .3, td, side, spray, spray, kind, rnd.randrange(4))
        z += dz * rnd.uniform(.6, 1.4)
    # leader: a few sprays that point up from the top (cedar: the leader bends over)
    top = trunk[-1]
    for i in range(3):
        a = i * 2.09 + rnd.uniform(-.3, .3)
        lean = Vector((math.cos(a), math.sin(a), 0))
        d = (up + lean * (.25 if not cedar else .6)).normalized()
        L = h * .05 + .35
        P.card(top - d * L * .55, d, lean.cross(up), L, L * .8, kind, rnd.randrange(4))


def _shell(P, center, radii, n, kind, size, up=.35, inset=.82, bark_stems=4, stem_r=.02):
    """Dense shrub: stems from the ground, a dark inner core, and leaf cards in two layers on an
    ellipsoid. Most cards lie on the surface and face out (a leafy skin, not spikes); a few point
    out to make a rough edge. up > 0 points the cards more up (arborvitae)."""
    rnd = P.rnd
    for i in range(bark_stems):
        a = 2 * math.pi * i / bark_stems + rnd.uniform(-.4, .4)
        out = Vector((math.cos(a) * radii[0] * .5, math.sin(a) * radii[1] * .5, center.z + radii[2] * .3))
        pts = _curve(Vector((0, 0, -.05)), out.normalized(), out.length, 3, rnd, .1)
        P.tube(pts, [stem_r * (1 - .5 * k / 3) for k in range(4)], 4)
    P.core(center, [r * inset for r in radii])
    zup = Vector((0, 0, 1))
    ph = [rnd.uniform(0, 6.28) for _ in range(3)]

    def lump(q):  # a few slow bumps, so the shrub is not a perfect ball
        return 1 + .1 * math.sin(3 * math.atan2(q.y, q.x) + ph[0]) * math.cos(2.5 * q.z + ph[1]) + .06 * math.sin(5 * q.x + ph[2])
    for layer, (scale, count) in enumerate(((.86, n * 2 // 5), (1.0, n - n * 2 // 5))):
        for i in range(count):
            y = 1 - 2 * (i + rnd.uniform(.2, .8)) / count
            r = math.sqrt(max(0, 1 - y * y))
            a = 2.39996 * i + layer
            q = Vector((r * math.cos(a), r * math.sin(a), y))
            pos = center + Vector((q.x * radii[0], q.y * radii[1], q.z * radii[2])) * scale * lump(q)
            if pos.z < .04:
                continue
            nrm = Vector((q.x / radii[0], q.y / radii[1], q.z / radii[2])).normalized()
            L = size * rnd.uniform(.8, 1.2)
            if rnd.random() < .18 and layer:  # rough edge: shoots that point out
                d = (nrm + zup * up + Vector((rnd.uniform(-.3, .3), rnd.uniform(-.3, .3), 0))).normalized()
                P.card(_lift(pos - d * L * .45, d, L), d, _turn(d, math.pi / 2, rnd.uniform(0, 6.28)), L, L, kind, rnd.randrange(4))
                continue
            t = zup - nrm * zup.dot(nrm)  # up along the surface
            t = t.normalized() if t.length > .05 else nrm.orthogonal().normalized()
            t.rotate(Matrix.Rotation(rnd.uniform(-.7, .7) * (1 - min(up, 1) * .6), 3, nrm))
            d = (t + nrm * rnd.uniform(.15, .6)).normalized()
            side = nrm.cross(d).normalized()
            P.card(_lift(pos - d * L * .5 - nrm * L * .08, d, L), d, side, L, L * rnd.uniform(.85, 1.05), kind, rnd.randrange(4))


def _lift(base, d, L):
    """Move a card up so that no corner goes more than 5 cm into the ground."""
    low = min(base.z, base.z + d.z * L) - L * .5 * math.sqrt(max(0, 1 - d.z * d.z))
    return base + Vector((0, 0, max(0, -.05 - low)))


def _rhodo(P, h, lod=0):
    """Rhododendron: open stems that fork, leaf whorls at the tips, a small core."""
    rnd = P.rnd
    P.core(Vector((0, 0, h * .5)), [h * .36, h * .36, h * .3])
    for i in range(4 if lod else 7):
        a = 2 * math.pi * i / (4 if lod else 7) + rnd.uniform(-.3, .3)
        d = Vector((math.cos(a) * .45, math.sin(a) * .45, 1)).normalized()
        pts = _curve(Vector((0, 0, -.05)), d, h * .45, 3, rnd, .12)
        P.tube(pts, [.025, .021, .017, .013], 5)
        for j in range(3):
            nd = _turn((pts[-1] - pts[-2]).normalized(), rnd.uniform(.3, .8), rnd.uniform(0, 6.28))
            tw = _curve(pts[-1], nd, h * rnd.uniform(.2, .35), 2, rnd, .15)
            P.tube(tw, [.012, .01, .008], 4)
            for k in range(3):  # whorl cards around the tip, facing out and up
                td = (tw[-1] - tw[-2]).normalized()
                face = _turn(td, rnd.uniform(.2, .6), rnd.uniform(0, 6.28))
                side = _turn(face, math.pi / 2, rnd.uniform(0, 6.28))
                up = face.cross(side).normalized()
                L = h * rnd.uniform(.26, .34)
                P.card(tw[-1] - up * L * .62, up, side, L, L, 'rhodo', rnd.randrange(4))
    # fill: more whorls on the shell between the stems
    _shell_cards(P, Vector((0, 0, h * .52)), [h * .5, h * .5, h * .44], 60 if lod else 150, 'rhodo', h * (.4 if lod else .3), whorl=True)


def _shell_cards(P, center, radii, n, kind, size, whorl=False):
    rnd = P.rnd
    for i in range(n):
        y = 1 - 2 * (i + .5) / n
        r = math.sqrt(max(0, 1 - y * y))
        a = 2.39996 * i
        nrm = Vector((r * math.cos(a), r * math.sin(a), y))
        pos = Vector((center.x + nrm.x * radii[0], center.y + nrm.y * radii[1], center.z + nrm.z * radii[2]))
        if pos.z < .1:
            continue
        out = Vector((nrm.x / radii[0], nrm.y / radii[1], nrm.z / radii[2])).normalized()
        face = (out + Vector((0, 0, .5)) + Vector((rnd.uniform(-.3, .3), rnd.uniform(-.3, .3), 0))).normalized()
        side = _turn(face, math.pi / 2, rnd.uniform(0, 6.28))
        up = face.cross(side).normalized()
        L = size * rnd.uniform(.85, 1.15)
        c = center + (pos - center) * rnd.uniform(.85, 1.0)
        P.card(c - up * L * (.62 if whorl else .3), up, side, L, L, kind, rnd.randrange(4))


def make(species, height=10.0, seed=1, name=None, lod=0):
    """Build one plant as a mesh object at the origin (base on z = 0). lod=1: a low version for
    far plants (about a third of the triangles, same size and look from afar)."""
    rnd = random.Random(f'{species}:{seed}')
    P = Plant(rnd)
    h = float(height)
    k = .35 if lod else 1  # shrub cards
    g = 1.45 if lod else 1  # shrub card size
    if species in BARE:
        _bare(P, h, BARE[species], lod)
        bark = BARE[species]['bark']
    elif species == 'douglas_fir':
        _conifer(P, h, lod=lod)
        bark = 'furrowed'
    elif species == 'western_red_cedar':
        _conifer(P, h, cedar=True, lod=lod)
        bark = 'furrowed'
    elif species == 'arborvitae':
        _shell(P, Vector((0, 0, h * .5)), [h * .2, h * .2, h * .5], int(520 * k), 'cedar', h * .2 * g, up=1.2, bark_stems=3, stem_r=.03)
        bark = 'furrowed'
    elif species == 'laurel':
        _shell(P, Vector((0, 0, h * .5)), [h * .5, h * .5, h * .5], int(620 * k), 'laurel', h * .3 * g, up=.25, bark_stems=5)
        bark = 'smooth'
    elif species == 'boxwood':
        _shell(P, Vector((0, 0, h * .5)), [h * .55, h * .55, h * .48], int(460 * k), 'boxwood', h * .32 * g, up=.2, bark_stems=3, stem_r=.012)
        bark = 'smooth'
    elif species == 'juniper':
        _shell(P, Vector((0, 0, h * .3)), [h * 1.2, h * 1.2, h * .55], int(560 * k), 'juniper', h * .45 * g, up=.1, bark_stems=5, stem_r=.015)
        bark = 'furrowed'
    elif species == 'rhododendron':
        _rhodo(P, h, lod)
        bark = 'smooth'
    else:
        raise ValueError(f'unknown species {species}')
    top = max(v.co.z for v in P.bm.verts)
    if abs(top - h) > .06 * h:  # crowns grow past the asked height: scale the whole plant to fit
        k = h / top
        for v in P.bm.verts:
            v.co *= k
        P.limbs = [([q * k for q in pts], [r * k for r in radii]) for pts, radii in P.limbs]
    tris, limbs = P.tris, P.limbs
    me = P.done(name or species, [bark_material(bark), leaf_material()])
    me['tris'] = tris
    ob = bpy.data.objects.new(name or species, me)
    bpy.context.scene.collection.objects.link(ob)
    ob['limbs'] = len(limbs)
    make.last_limbs = limbs  # for tests: (points, radii) of every tube, in build order
    return ob


# --- street trees (map tree points, docs/data/streets/<cx>_<cz>.json key t) ---
def tree_species(kind, x, z, h):
    """Species for a map tree point: kind 0 broadleaf (bare in winter), 1 fir. Chosen from the
    point, not at random, so every build gives the same street."""
    n = (int(round(x * 10)) * 73856093 ^ int(round(z * 10)) * 19349663) & 0x7fffffff
    if kind == 1:
        return 'western_red_cedar' if n % 4 == 0 else 'douglas_fir'
    pick = ['bigleaf_maple', 'red_maple', 'red_maple']
    if h <= 20:
        pick.append('paper_birch')
    if h <= 10:
        pick += ['flowering_cherry', 'flowering_cherry']
    return pick[n % len(pick)]


def _inside(poly, x, z):
    hit = False
    for (ax, az), (bx, bz) in zip(poly, poly[1:] + poly[:1]):
        if (az > z) != (bz > z) and x < ax + (z - az) * (bx - ax) / (bz - az):
            hit = not hit
    return hit


def place_trees(points, ground, lots=(), coll=None, variants=3, lod=0):
    """Plant models on map tree points [(kind, x, z, h)] in game metres (build_ground.tree_points).
    ground(x, z) -> height (Blender z). Points inside a lot polygon [(x, z), ...] are left out: the
    yards have their own trees. One shared mesh per species and variant; each object is scaled to
    its height. Objects are named street_plant_<i> (yard plants: *_plant_*; no collision)."""
    coll = coll or bpy.context.scene.collection
    cache, out = {}, []
    for i, (kind, x, z, h) in enumerate(points):
        if any(_inside(list(p), x, z) for p in lots):
            continue
        sp = tree_species(kind, x, z, h)
        v = (int(x * 7 + z * 3) & 0x7fffffff) % variants
        key = (sp, v)
        if key not in cache:
            ob = make(sp, DEFAULT_H[sp], seed=v + 1, name=f'street_{sp}_{v}_lod{lod}', lod=lod)
            cache[key] = ob.data
            bpy.data.objects.remove(ob)
        ob = bpy.data.objects.new(f'street_plant_{i}', cache[key])
        ob.location = (x, -z, ground(x, z))
        ob.rotation_euler = (0, 0, (x * 1.7 + z * .9) % 6.283)
        ob.scale = (h / DEFAULT_H[sp],) * 3
        coll.objects.link(ob)
        out.append(ob)
    return out


if __name__ == '__main__':
    args = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else sys.argv[1:]
    out = args[0]
    os.makedirs(out, exist_ok=True)
    for sp in SPECIES:
        for o in list(bpy.data.objects):
            bpy.data.objects.remove(o)
        ob = make(sp, DEFAULT_H[sp], 1)
        bpy.ops.object.select_all(action='DESELECT')
        ob.select_set(True)
        bpy.ops.export_scene.gltf(filepath=os.path.join(out, f'{sp}.glb'), use_selection=True,
                                  export_image_format='WEBP', export_image_quality=88)  # small files, keeps alpha
        print('wrote', sp, ob.data['tris'], 'triangles')
