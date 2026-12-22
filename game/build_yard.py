"""Yards in Blender from landscape.yard() parts (design/yards-and-exteriors.md 6.2). Needs bpy;
no bpy.ops, so it can run inside UPBGE as well as in tools.

    y = landscape.yard(house_dna['yard'], months)
    objs = build_yard.build(y, parent, plant_mesh, ground=hf, cut=blocked)

Frame: the house plan frame (metres; x across the front, the street toward +z). Objects are
children of `parent` (an empty at the house place) at Blender (x, -z, height).
- plant_mesh(species, i): a shared bpy mesh of that species, origin at the base. Objects are
  scaled to the part size, so one mesh serves many plants.
- ground(x, z): ground height relative to the door ground (default: flat 0).
- cut(x, z): True where no ground goes (the house itself, roads, other houses).
"""
import math
import random

import bpy
import bmesh  # after bpy

import build_exterior as X
import texture_dna as T

LIFT = .03      # ground parts sit this far above the ground surface
CELL = 1.0      # ground grid step (m)
POST_GAP = 2.4  # fence post spacing (m)
TREES = {'douglas_fir', 'western_red_cedar', 'bigleaf_maple', 'red_maple', 'flowering_cherry',
         'japanese_maple', 'paper_birch'}
CAN_RGB = ((.2, .35, .2), (.15, .2, .35))  # green yard debris, blue recycling
ROUND = {'dirt_mud', 'leaves_wet', 'needles'}  # patches drawn as blobs, not boxes
_FLAT = lambda x, z: 0.0  # noqa: E731


def flat(name, rgb, rough=.5, metal=0.0):
    """Plain material (made once per name)."""
    m = bpy.data.materials.get(name)
    if m is None:
        m = bpy.data.materials.new(name)
        m.use_nodes = True
        b = m.node_tree.nodes['Principled BSDF']
        b.inputs['Base Color'].default_value = (*rgb, 1)
        b.inputs['Roughness'].default_value = rough
        b.inputs['Metallic'].default_value = metal
    return m


def ground_mat(key, root=None):
    """One shared material per contract key (yard ground, fences, sheds)."""
    name = f'yard_{key}'
    m = bpy.data.materials.get(name)
    if m is None:
        s = T.surface(key, random.Random(key), 0, 0, 0, 'ground')
        s['set'] = T.contract()['materials'][key]['set']
        s['uv_offset'] = [0, 0]
        m = X.material(s, name, root)
    return m


def _obj(name, me, parent, coll, mat=None):
    if mat is not None:
        me.materials.append(mat)
    ob = bpy.data.objects.new(name, me)
    coll.objects.link(ob)
    ob.parent = parent
    return ob


def _dims(me):
    xs = [v.co.x for v in me.vertices]
    ys = [v.co.y for v in me.vertices]
    zs = [v.co.z for v in me.vertices]
    return max(xs) - min(xs), max(ys) - min(ys), max(zs) - min(zs)


def _ground(p, name, ground, cut, mat, parent, coll):
    """A grid that follows the ground; faces where cut() is True are left out."""
    w, d = p['w'], p['d']
    round_ = p['material'] in ROUND
    step = min(CELL, max(.15, min(w, d) / 8)) if round_ else CELL
    nx, nz = max(1, math.ceil(w / step)), max(1, math.ceil(d / step))
    a = math.radians(p.get('rot', 0))
    c, s = math.cos(a), math.sin(a)
    phase = (p['x'] * 13 + p['z'] * 7) % (2 * math.pi)

    def outside(i, j):  # round patches: a blob inside the box, edge radius 85-100 %
        u, v = (i + .5) / nx * 2 - 1, (j + .5) / nz * 2 - 1
        r = 1 - .15 * (.5 + .5 * math.sin(3 * math.atan2(v, u) + phase))
        return u * u + v * v > r * r

    def plan(i, j):  # same turn as a Blender z rotation of the part
        u, v = -w / 2 + w * i / nx, -d / 2 + d * j / nz
        return p['x'] + u * c + v * s, p['z'] - u * s + v * c

    verts, faces, used = [], [], {}
    for j in range(nz):
        for i in range(nx):
            if round_ and outside(i, j):
                continue
            cx, cz = plan(i + .5, j + .5)
            if cut and cut(cx, cz):
                continue
            f = []
            for (ii, jj) in ((i, j), (i + 1, j), (i + 1, j + 1), (i, j + 1)):
                if (ii, jj) not in used:
                    x, z = plan(ii, jj)
                    used[ii, jj] = len(verts)
                    verts.append((x, -z, ground(x, z) + p['h'] + LIFT))
                f.append(used[ii, jj])
            faces.append(f[::-1])  # counter-clockwise seen from above (Blender -z flips it)
    if not faces:
        return None
    me = bpy.data.meshes.new(name)
    me.from_pydata(verts, [], faces)
    ob = _obj(name, me, parent, coll, mat)
    X.box_uv(ob)
    return ob


def _box(bm, cx, cy, z0, sx, sy, sz, turn=0.0):
    """Box into bmesh: centre (cx, cy) in Blender xy, base z0, size, turned about z."""
    r = bmesh.ops.create_cube(bm, size=1.0)['verts']
    c, s = math.cos(turn), math.sin(turn)
    for v in r:
        x, y, z = v.co.x * sx, v.co.y * sy, (v.co.z + .5) * sz
        v.co = (cx + x * c - y * s, cy + x * s + y * c, z0 + z)


def _fence(p, name, ground, root, parent, coll):
    """Boards (cedar) or mesh (chain link) that follow the ground, with posts."""
    x0, z0, x1, z1, h = p['x0'], p['z0'], p['x1'], p['z1'], p['h']
    ln = math.hypot(x1 - x0, z1 - z0)
    if ln < .2:
        return []
    n = max(1, math.ceil(ln / CELL))
    cedar = p['material'] == 'fence_cedar'
    t = .025 if cedar else 0.0
    ux, uz = (x1 - x0) / ln, (z1 - z0) / ln
    ox, oz = -uz * t / 2, ux * t / 2  # half thickness, across the fence
    verts, faces = [], []
    for k in range(n + 1):
        x, z = x0 + (x1 - x0) * k / n, z0 + (z1 - z0) * k / n
        g = ground(x, z)
        for sgn in ((-1, 1) if cedar else (0,)):
            verts += [(x + sgn * ox, -(z + sgn * oz), g), (x + sgn * ox, -(z + sgn * oz), g + h)]
    per = 4 if cedar else 2
    for k in range(n):
        a, b = k * per, (k + 1) * per
        faces.append([a, b, b + 1, a + 1])
        if cedar:
            faces.append([a + 3, b + 3, b + 2, a + 2])
            faces.append([a + 1, b + 1, b + 3, a + 3])  # top
    me = bpy.data.meshes.new(name)
    me.from_pydata(verts, [], faces)
    mat = ground_mat(p['material'], root)
    out = [_obj(name, me, parent, coll, mat)]
    X.box_uv(out[0])
    # Posts: 9 cm cedar or 5 cm galvanized pipe (as a box), one every POST_GAP.
    bm = bmesh.new()
    m = max(1, math.ceil(ln / POST_GAP))
    sz = .09 if cedar else .05
    turn = math.atan2(-(z1 - z0), x1 - x0)
    for k in range(m + 1):
        x, z = x0 + (x1 - x0) * k / m, z0 + (z1 - z0) * k / m
        _box(bm, x, -z, ground(x, z) - .1, sz, sz, h + .15, turn)
    if not cedar:  # top rail
        g0, g1 = ground(x0, z0), ground(x1, z1)
        _box(bm, (x0 + x1) / 2, -(z0 + z1) / 2, (g0 + g1) / 2 + h - .03, ln, .04, .04, turn)
    pm = bpy.data.meshes.new(name + '_posts')
    bm.to_mesh(pm)
    bm.free()
    post = ground_mat('fence_cedar', root) if cedar else flat('yard_galvanized', (.42, .43, .42), .45, 1.0)
    out.append(_obj(name + '_posts', pm, parent, coll, post))
    X.box_uv(out[-1])
    return out


def _shed(p, name, ground, root, parent, coll):
    w, d, h = p['w'], p['d'], p['h']
    g = ground(p['x'], p['z'])
    bm = bmesh.new()
    _box(bm, p['x'], -p['z'], g - .1, w, d, h - .25 + .1)
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    out = [_obj(name, me, parent, coll, ground_mat(p.get('material') or 'siding_t111', root))]
    bm = bmesh.new()  # low roof slab with a small overhang
    _box(bm, p['x'], -p['z'], g + h - .25, w + .3, d + .3, .12)
    rm = bpy.data.meshes.new(name + '_roof')
    bm.to_mesh(rm)
    bm.free()
    out.append(_obj(name + '_roof', rm, parent, coll, ground_mat('roof_comp', root)))
    for o in out:
        X.box_uv(o)
    return out


def _cans(p, name, ground, parent, coll):
    out = []
    for j, rgb in enumerate(CAN_RGB):
        x = p['x'] - .4 + j * .8
        bm = bmesh.new()
        bmesh.ops.create_cone(bm, cap_ends=True, segments=16, radius1=.3, radius2=.34, depth=1.05)
        for v in bm.verts:
            v.co.z += .525 + ground(x, p['z'])
            v.co.x += x
            v.co.y -= p['z']
        me = bpy.data.meshes.new(f'{name}_{j}')
        bm.to_mesh(me)
        bm.free()
        out.append(_obj(f'{name}_{j}', me, parent, coll, flat(f'yard_can{j}', rgb, .6)))
    return out


def build(y, parent, plant_mesh, ground=None, cut=None, coll=None, root=None):
    """Make the parts of one yard (landscape.yard) under `parent`. Returns the new objects."""
    ground = ground or _FLAT
    coll = coll or bpy.context.scene.collection
    hid = str(y.get('id', 'yard')).replace(':', '_')
    out = []
    for i, p in enumerate(y['parts']):
        name = f"{hid}_{p['kind']}{i}"
        k = p['kind']
        if k == 'ground':
            ob = _ground(p, name, ground, cut, ground_mat(p['material'], root), parent, coll)
            if ob:
                out.append(ob)
        elif k in ('plant', 'hedge'):
            sp = p['species'] if k == 'plant' or p['species'] == 'laurel' else 'boxwood'
            me = plant_mesh(sp, i)
            ob = _obj(name, me, parent, coll)
            dx, dy, dz = _dims(me)
            if k == 'hedge':  # fill the hedge box
                ob.scale = (p['w'] / max(dx, .1), p['d'] / max(dy, .1), p['h'] / max(dz, .1))
            else:
                s = p['h'] / max(dz, .1)
                ob.scale = (s, s, s)
                if sp not in TREES:  # shrubs: width from the part
                    ob.scale.x = ob.scale.y = s * p['w'] / max(.5, p['h'])
                ob.rotation_euler.z = math.radians(p.get('rot', 0))
            ob.location = (p['x'], -p['z'], ground(p['x'], p['z']) - .05)
            out.append(ob)
        elif k == 'fence':
            out += _fence(p, name, ground, root, parent, coll)
        elif k == 'prop' and p.get('model') == 'shed':
            out += _shed(p, name, ground, root, parent, coll)
        elif k == 'prop' and p.get('model') == 'garbage_cans':
            out += _cans(p, name, ground, parent, coll)
    return out
