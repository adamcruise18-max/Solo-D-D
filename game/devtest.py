"""The physics test area of the dev room (design/object-physics.md): beds, chairs and boxes with
cloth over them, and a table of stiff things. Runs in Blender from make_devroom.py."""
import math
import os

import bmesh
import bpy
import numpy as np
from mathutils import Matrix, Vector, noise


def fabric(name, image=None, rgb=(.8, .8, .8), rough=.95, bump=.15, scale=400.0, noisy=False):
    m = bpy.data.materials.new(name); m.use_nodes = True
    nt = m.node_tree
    b = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED')
    b.inputs['Base Color'].default_value = (*rgb, 1)
    b.inputs['Roughness'].default_value = rough
    if image is not None:
        t = nt.nodes.new('ShaderNodeTexImage'); t.image = image
        nt.links.new(t.outputs['Color'], b.inputs['Base Color'])
    t = nt.nodes.new('ShaderNodeTexNoise'); t.inputs['Scale'].default_value = scale
    c = nt.nodes.new('ShaderNodeTexCoord')
    nt.links.new(c.outputs['Object' if noisy else 'UV'], t.inputs['Vector'])
    u = nt.nodes.new('ShaderNodeBump'); u.inputs['Strength'].default_value = bump; u.inputs['Distance'].default_value = .01
    nt.links.new(t.outputs[0], u.inputs['Height']); nt.links.new(u.outputs['Normal'], b.inputs['Normal'])
    if noisy:
        r = nt.nodes.new('ShaderNodeValToRGB')
        r.color_ramp.elements[0].color = (*[x * .45 for x in rgb], 1); r.color_ramp.elements[1].color = (*[min(1, x * 1.5) for x in rgb], 1)
        nt.links.new(t.outputs[0], r.inputs['Fac']); nt.links.new(r.outputs['Color'], b.inputs['Base Color'])
    return m


def picture(name, rgb):
    """An image from an array (h, w, 3), values 0 to 1 in linear colour."""
    h, w, _ = rgb.shape
    im = bpy.data.images.new(name, w, h)
    im.pixels.foreach_set(np.dstack([np.clip(rgb, 0, 1) ** (1 / 2.2), np.ones((h, w))]).astype(np.float32).ravel())
    im.pack()
    return im


def plaid(name, base, dark, line, n=256):
    """A woven check: two crossing stripe sets and a fine twill."""
    t = (np.arange(n) + .5) / n
    band = ((t % .5) < .22).astype(float) * .5
    thin = (np.abs((t % .5) - .36) < .012).astype(float)
    a = np.clip(band[:, None] + band[None], 0, 1)[..., None]
    c = np.array(base) * (1 - a) + np.array(dark) * a
    l = np.clip(thin[:, None] + thin[None], 0, 1)[..., None] * .7
    c = c * (1 - l) + np.array(line) * l
    i = np.arange(n)
    return picture(name, c * (1 - .18 * (((i[:, None] + i[None]) // 2) % 2))[..., None])


def stripes(name, base, line, n=256):
    t = (np.arange(n) + .5) / n
    l = (np.abs((t % .25) - .125) < .012)[:, None, None] * .8
    return picture(name, np.broadcast_to(np.array(base) * (1 - l) + np.array(line) * l, (n, n, 3)))


def new_obj(name, me, loc, mat, coll):
    me.shade_smooth()
    me.materials.append(mat)
    o = bpy.data.objects.new(name, me); coll.objects.link(o); o.location = loc
    bpy.context.view_layer.update()
    return o


def pillow(name, size, loc, mat, coll):
    """A stuffed pillow: thick in the middle, thin at the seam, corners pulled in."""
    n, m = 25, 17
    sx, sy, sz = size
    u = np.linspace(-1, 1, n)[:, None] * np.ones((1, m)); v = np.linspace(-1, 1, m)[None] * np.ones((n, 1))
    h = (np.clip(1 - u ** 4, 0, 1) * np.clip(1 - v ** 4, 0, 1)) ** .5
    x, y = u * (1 - .07 * v ** 2) * sx / 2, v * (1 - .07 * u ** 2) * sy / 2
    wr = np.sin(u * 9 + v * 4) * np.sin(v * 7) * .03 * h * (1 - h)
    top = np.stack([x, y, (h + wr * 4) * sz / 2], -1).reshape(-1, 3); bot = top * (1, 1, -1)
    i = np.arange(n * m).reshape(n, m)
    f = np.stack([i[:-1, :-1], i[1:, :-1], i[1:, 1:], i[:-1, 1:]], -1).reshape(-1, 4)
    me = bpy.data.meshes.new(name)
    f = np.concatenate([f, f[:, ::-1] + n * m])
    P = np.concatenate([top, bot])
    me.from_pydata(P.tolist(), [], f.tolist())
    uv = me.uv_layers.new(name='UVMap')
    uv.data.foreach_set('uv', P[f.ravel(), :2].astype(np.float32).ravel())
    bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-4); bm.to_mesh(me); bm.free()
    return new_obj(name, me, loc, mat, coll)


def rock(name, r, loc, seed, mat, coll):
    bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=4, radius=1)
    for v in bm.verts:
        p = v.co.normalized()
        k = 1 + .35 * noise.noise(p * 1.1 + Vector((seed, 0, 0))) + .1 * noise.noise(p * 3 + Vector((0, seed, 0)))
        v.co = p * k * r
        v.co.z *= .7
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    return new_obj(name, me, loc, mat, coll)


def stick(name, length, r, loc, seed, mat, coll):
    n, s = 24, 9
    P, F = [], []
    for i in range(n):
        t = i / (n - 1)
        cx = noise.noise(Vector((t * 2.2, seed, 0))) * .07; cz = noise.noise(Vector((t * 2.2, 0, seed))) * .05
        rr = r * (1 - .45 * t) * (1 + .25 * noise.noise(Vector((t * 9, seed, 3))))
        for k in range(s):
            a = 2 * math.pi * k / s
            P.append(((t - .5) * length, cx + rr * math.cos(a), cz + rr * math.sin(a)))
            if i:
                q = (i - 1) * s; F.append((q + k, q + s + k, q + s + (k + 1) % s, q + (k + 1) % s))
    F += [tuple(range(s)), tuple(range((n - 1) * s, n * s))[::-1]]
    me = bpy.data.meshes.new(name); me.from_pydata(P, [], F); me.validate()
    bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(me); bm.free()
    return new_obj(name, me, loc, mat, coll)


def build(bake, models, centre, coll):
    """models: '<group>/<id>' -> mesh object of that asset (already on its pedestal)."""
    cx, cy = centre
    count = {}

    def put(asset, x, y, z=0.0, turn=0.0):
        """A copy of an asset with its lowest point at z."""
        o = models[asset].copy(); o.data = o.data.copy(); o.parent = None
        coll.objects.link(o)
        o.matrix_world = Matrix.Rotation(turn, 4, 'Z')
        bpy.context.view_layer.update()
        low = min((o.matrix_world @ v.co).z for v in o.data.vertices)
        o.matrix_world = Matrix.Translation((cx + x, cy + y, z - low)) @ o.matrix_world
        bpy.context.view_layer.update()
        count[asset] = count.get(asset, 0) + 1
        name = 'test/%s%d' % (asset.split('/')[1], count[asset])
        o.name = name
        bake.asset(name, asset, o, coll)
        return o

    red = fabric('BlanketRed', plaid('plaid_red', (.42, .03, .03), (.03, .03, .05), (.75, .6, .3)))
    blue = fabric('BlanketBlue', plaid('plaid_blue', (.08, .14, .32), (.02, .03, .07), (.7, .7, .65)))
    tick = fabric('PillowTick', stripes('ticking', (.78, .74, .66), (.12, .2, .42)), bump=.08)
    tarp = fabric('TarpBlue', rgb=(.04, .12, .3), rough=.38, bump=.1, scale=150)
    stone = fabric('Rock', rgb=(.3, .29, .27), rough=.9, bump=.6, scale=14, noisy=True)
    bark = fabric('Stick', rgb=(.2, .13, .08), rough=.95, bump=.8, scale=30, noisy=True)
    P = {'kind': 'soft', 'kg': .8, 'shape': .4}
    at = lambda x, y, z: (cx + x, cy + y, z)

    def cushion(name, x, y, z, size=(.66, .44, .17)):
        o = pillow('test/' + name, size, at(x, y, z), tick, coll)
        bake.soft('test/' + name, o, P, size, .08)

    # 1. a bed: pillow at the headboard end, open blanket over the rest
    put('fixtures/bed', -5.2, 0, turn=math.pi / 2)
    cushion('pillow1', -5.2, -.68, .95, (.62, .42, .16))
    bake.sheet('test/blanket1', 1.6, 1.5, 1.4, at(-5.2, .3, .95), red, coll)
    # 2. a dining chair with a blanket over seat and back
    put('props/dining_chair', -2.6, 0, turn=math.pi)
    bake.sheet('test/blanket2', 1.35, 1.35, 1.1, at(-2.6, 0, 1.15), blue, coll)
    # 3. a rain barrel with a tarp
    put('items/rain_barrel', -.3, 0)
    bake.sheet('test/tarp1', 1.8, 1.8, 1.3, at(-.3, 0, 1.1), tarp, coll, thick=.004, bend=.12)
    # 4. a table with stiff things that fall on it, and a rock on a pillow
    put('fixtures/table', 2.4, 0)
    for k, (x, y, r, kg) in enumerate(((2.1, .3, .09, 2.2), (2.65, .25, .07, 1.1), (4.55, 0, .1, 2.8))):
        n = 'test/rock%d' % (k + 1)
        bake.stiff(n, rock(n, r, at(x, y, 1.1 if k < 2 else .75), k * 7 + 2, stone, coll), {'kg': kg, 'mat': 'stone'}, coll)
    for k, (x, y, z) in enumerate(((2.35, -.1, 1.0), (3.3, -1.0, .3))):
        n = 'test/stick%d' % (k + 1)
        bake.stiff(n, stick(n, .95, .022, at(x, y, z), k * 5 + 1, bark, coll), {'kg': .45, 'mat': 'wood'}, coll)
    put('items/pry_bar', 2.4, -.4, 1.05)
    put('items/pipe_fittings', 2.4, .05, 1.25)
    put('items/cooking_pot', 2.75, -.15, .85)
    put('items/canned_food', 2.0, 0, .85)
    put('items/canned_food', 2.0, 0, 1.0)
    # 5. a crate with a pillow and the rock on it, and soft things on the floor
    cushion('pillow2', 4.55, 0, .12)
    cushion('pillow3', 5.6, .2, .12)
    cushion('pillow4', 5.65, .25, .4)
    put('items/sleeping_bag', 5.6, -1.0, .05)
    put('props/kids_toy', 4.5, -1.1, .05)
    # 6. a curtain to walk through
    put('props/curtain', 0, -2.6, .25)
    bake.sheet('test/blanket3', 1.5, 1.2, 1.2, at(-3.9, -2.2, .06), blue, coll)     # flat on the floor
