"""Build-time part of the object physics (design/object-physics.md): runs in Blender.

Bake collects what game/softphys.py needs: for each loose object its kind, weight and rest place;
for each solid a distance grid baked from its mesh. save() writes one .npz next to the .blend."""
import json
import os

import bmesh
import bpy
import numpy as np
from mathutils import Matrix, Vector
from mathutils.bvhtree import BVHTree

KINDS = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'physics_kinds.json'), encoding='utf8'))
HULL_POINTS = 32        # most corners of a stiff object's hull
ROLL = .01              # rolling friction: a can or a rod stops after a short roll
MARGIN = .002           # m, Bullet's gap round each shape (UPBGE default 0.04 lifts and tilts small things)


def verts_of(me):
    a = np.empty(len(me.vertices) * 3, np.float32)
    me.vertices.foreach_get('co', a)
    return a.reshape(-1, 3)


def flatten(o):
    """Put the object's turn and size into its mesh and its origin in the middle of its box.
    Bullet turns a body round its origin, and the solver uses the same frame."""
    if o.data.users > 1:
        o.data = o.data.copy()
    m = o.matrix_world.copy()
    o.parent = None
    o.data.transform(m)
    v = verts_of(o.data)
    c = (v.min(0) + v.max(0)) / 2
    o.data.transform(Matrix.Translation(-Vector(c.tolist())))
    o.matrix_world = Matrix.Translation(Vector(c.tolist()))
    return v - c


def distance_grid(me):
    """(d, origin, cell): signed distance from the mesh on a grid (metres, minus = inside)."""
    bm = bmesh.new(); bm.from_mesh(me)
    tree = BVHTree.FromBMesh(bm); bm.free()
    v = verts_of(me)
    lo, hi = v.min(0), v.max(0)
    cell = float(np.clip((hi - lo).max() / 28, .012, .05))
    n = np.ceil((hi - lo) / cell).astype(int) + 5
    lo = (lo + hi) / 2 - (n - 1) * cell / 2
    d = np.empty(n, np.float32); back = np.zeros(n, bool)
    for i in range(n[0]):
        for j in range(n[1]):
            for k in range(n[2]):
                p = Vector((lo[0] + i * cell, lo[1] + j * cell, lo[2] + k * cell))
                at, nrm, _, dist = tree.find_nearest(p)
                d[i, j, k] = dist
                back[i, j, k] = (p - at).dot(nrm) < 0
    # outside: what air reaches from the edge of the grid without passing a surface
    open_ = d > .55 * cell
    air = np.zeros(n, bool)
    air[[0, -1]] = air[:, [0, -1]] = air[:, :, [0, -1]] = True
    while True:
        g = air.copy()
        g[1:] |= air[:-1]; g[:-1] |= air[1:]; g[:, 1:] |= air[:, :-1]
        g[:, :-1] |= air[:, 1:]; g[:, :, 1:] |= air[:, :, :-1]; g[:, :, :-1] |= air[:, :, 1:]
        g = air | (g & open_)
        if (g == air).all():
            break
        air = g
    inside = ~air & (open_ | back)
    return np.where(inside, -d, d).astype(np.float16), lo, cell


def hull(me, name):
    """A small convex hull mesh for Bullet."""
    bm = bmesh.new()
    for v in np.unique(verts_of(me).round(4), axis=0):
        bm.verts.new(v.tolist())
    r = bmesh.ops.convex_hull(bm, input=bm.verts)
    bmesh.ops.delete(bm, geom=[v for v in set(r['geom_interior'] + r['geom_unused']) if isinstance(v, bmesh.types.BMVert)], context='VERTS')
    step = .01 * float(np.ptp(verts_of(me), axis=0).max())
    while len(bm.verts) > HULL_POINTS:
        bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=step)
        r = bmesh.ops.convex_hull(bm, input=bm.verts)
        dead = [v for v in set(r['geom_interior'] + r['geom_unused']) if isinstance(v, bmesh.types.BMVert)]
        bmesh.ops.delete(bm, geom=dead, context='VERTS')
        step *= 1.4
    out = bpy.data.meshes.new(name)
    bm.to_mesh(out); bm.free()
    return out


class Bake:
    def __init__(self):
        self.rows, self.grids, self.boxes, self.hits = [], {}, [], []

    def box(self, lo, hi, flat=False):
        self.boxes.append({'lo': list(lo), 'hi': list(hi), 'flat': flat})

    def hitbox(self, name, lo, hi):
        """The box round an asset, for the green lines of the dev room."""
        self.hits.append({'name': name, 'lo': list(lo), 'hi': list(hi)})

    def grid(self, key, me):
        if key not in self.grids:
            self.grids[key] = distance_grid(me)
        return key

    def fixed(self, name, o):
        """A solid that never moves (o is flat: see flatten)."""
        if hasattr(o, 'game'):
            o.game.physics_type = 'STATIC'
            o.game.collision_margin = MARGIN
            o.game.friction = 1.0       # Bullet multiplies the two: 1 keeps the value of the loose thing
        self.rows.append({'name': name, 'kind': 'fixed', 'pos': list(o.location), 'grid': self.grid(name, o.data)})

    def stiff(self, name, o, row, coll):
        """A rigid body: a hidden hull for Bullet, with the picture as its child."""
        mat = KINDS['materials'][row['mat']]
        b = bpy.data.objects.new('body:' + name, hull(o.data, 'hull:' + name)); coll.objects.link(b)
        b.location = o.location
        bpy.context.view_layer.update()
        o.parent = b; o.location = (0, 0, 0); o.matrix_parent_inverse = Matrix()
        b.display_type = 'WIRE'
        if hasattr(b, 'game'):
            o.game.physics_type = 'NO_COLLISION'
            g = b.game
            g.physics_type = 'RIGID_BODY'
            g.use_collision_bounds = True; g.collision_bounds_type = 'CONVEX_HULL'; g.collision_margin = MARGIN
            g.mass = row['kg']; g.friction = mat['friction']; g.elasticity = 0
            g.rolling_friction = ROLL
            g.damping = .05; g.rotation_damping = .2
            size = float(min(b.dimensions))     # a fast thin thing must not pass a floor between two steps
            g.use_ccd_rigid_body = True
            g.ccd_motion_threshold = size * .4; g.ccd_swept_sphere_radius = size * .3
        self.rows.append({'name': name, 'kind': 'stiff', 'kg': row['kg'], 'friction': mat['friction'], 'bounce': mat['bounce'], 'hold': row.get('hold'),
                          'pos': list(b.location), 'grid': self.grid(name, o.data)})
        return b

    def soft(self, name, o, row, size, spacing=None):
        """A soft model in a grid of points."""
        o.name = 'soft:' + name
        if hasattr(o, 'game'):
            o.game.physics_type = 'NO_COLLISION'
        self.rows.append({'name': name, 'kind': row['kind'], 'kg': row['kg'], 'pos': list(o.location),
                          'size': [float(max(s, .01)) for s in size],
                          'spacing': spacing or float(np.clip(max(size) / 7, .03, .2)),
                          'shape': row.get('shape', KINDS['shape'].get(row['kind'], .3))})

    def sheet(self, name, sx, sy, kg, pos, material, coll, thick=.01, bend=.06, spacing=.075):
        """An open blanket or tarp that starts flat at pos and falls."""
        import softmath as sm
        b = sm.sheet(sx, sy, spacing, kg, bend)
        k = sm.SheetSkin(b, thick)
        me = bpy.data.meshes.new('sheet:' + name)
        f = k.faces()
        me.from_pydata(k.verts(b.rest).tolist(), [], f.tolist())
        uv = me.uv_layers.new(name='UVMap')
        uv.data.foreach_set('uv', (k.uv()[f.ravel()] * (sx, sy)).astype(np.float32).ravel())   # 1 UV = 1 m
        me.shade_smooth()
        me.materials.append(material)
        o = bpy.data.objects.new('soft:' + name, me); coll.objects.link(o); o.location = pos
        if hasattr(o, 'game'):
            o.game.physics_type = 'NO_COLLISION'
        self.rows.append({'name': name, 'kind': 'sheet', 'kg': kg, 'pos': list(pos), 'size': [sx, sy],
                          'thick': thick, 'bend': bend, 'spacing': spacing})
        return o

    def asset(self, name, asset, o, coll):
        """One model by its row in physics_kinds.json (asset = '<group>/<id>')."""
        row = KINDS['assets'].get(asset, {'kind': 'fixed'})
        v = flatten(o)
        if row['kind'] == 'fixed':
            self.fixed(name, o)
        elif row['kind'] == 'stiff':
            return self.stiff(name, o, row, coll)
        else:
            self.soft(name, o, row, np.ptp(v, axis=0))
        return o

    def save(self, path):
        arr = {'meta': np.array(json.dumps({'rows': self.rows, 'boxes': self.boxes, 'hits': self.hits}))}
        for k, (d, lo, cell) in self.grids.items():
            arr['d:' + k] = d; arr['o:' + k] = np.array([*lo, cell])
        np.savez_compressed(path, **arr)
        print('physics: %d objects, %d grids, %.1f MB' % (len(self.rows), len(self.grids), os.path.getsize(path) / 1e6), flush=True)
