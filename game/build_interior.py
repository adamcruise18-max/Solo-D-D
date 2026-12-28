"""Builds a building inside in Blender (design/interiors-pass-plan.md). Needs bpy, not bge:
used by game/make_blend.py (UPBGE) and tools/interiors/render.py (QA pictures, bpy module).
The part list comes from game/interiors.py."""
import math
import os
import bpy
from mathutils import Vector
import interiors as I
import wear
import wear_look
from look_model import lamp_power
from blendutil import vc_material



def _grey(color):
    """One plain material per colour, found by name (so it survives a new scene)."""
    key = tuple(round(c, 3) for c in color)
    name = f"wb_{key[0]}_{key[1]}_{key[2]}"
    m = bpy.data.materials.get(name)
    if m is None:
        m = bpy.data.materials.new(name)
        m.use_nodes = True
        bsdf = next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
        bsdf.inputs['Base Color'].default_value = (*key, 1)
        bsdf.inputs['Roughness'].default_value = 0.9
        m.diffuse_color = (*key, 1)
    return m


def _box(name, loc, dims, rot, color, coll):
    """A grey box, base centre at loc."""
    me = bpy.data.meshes.new(name)
    x, y, z = dims[0] / 2, dims[1] / 2, dims[2]
    v = [(-x, -y, 0), (x, -y, 0), (x, y, 0), (-x, y, 0), (-x, -y, z), (x, -y, z), (x, y, z), (-x, y, z)]
    f = [(0, 3, 2, 1), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)]
    me.from_pydata(v, [], f)
    me.materials.append(_grey(color))
    ob = bpy.data.objects.new(name, me)
    ob.location = loc
    ob.rotation_euler = (0, 0, rot)
    coll.objects.link(ob)
    return ob


def _prism(name, pts, z0, h, color, coll):
    """A flat prism: the outline pts (Blender x, y) from z0 up h (a floor of any shape)."""
    me = bpy.data.meshes.new(name)
    n = len(pts)
    area = sum(pts[i][0] * pts[(i + 1) % n][1] - pts[(i + 1) % n][0] * pts[i][1] for i in range(n))
    ring = list(range(n)) if area > 0 else list(range(n))[::-1]  # counter-clockwise from above
    v = [(x, y, 0.0) for x, y in pts] + [(x, y, h) for x, y in pts]
    f = [tuple(n + i for i in ring), tuple(reversed(ring))]
    f += [(ring[i], ring[(i + 1) % n], n + ring[(i + 1) % n], n + ring[i]) for i in range(n)]
    me.from_pydata(v, [], f)
    me.materials.append(_grey(color))
    ob = bpy.data.objects.new(name, me)
    ob.location = (0, 0, z0)
    coll.objects.link(ob)
    return ob


def load_library(here, names, coll_name='Interior models'):
    """Import each model .glb once (uses bpy.ops: call at build time, e.g. in make_blend.py, not
    at game runtime). Returns {model: [(mesh data, matrix in model space)]} and keeps the
    imported objects in a hidden collection so the .blend saves the meshes."""
    lib = I.asset_root(here)
    coll = bpy.data.collections.get(coll_name) or bpy.data.collections.new(coll_name)
    if coll.name not in bpy.context.scene.collection.children:
        bpy.context.scene.collection.children.link(coll)
    out = {}
    for m in names:
        before = set(bpy.data.objects)
        bpy.ops.import_scene.gltf(filepath=os.path.join(lib, m + '.glb'))
        new = list(set(bpy.data.objects) - before)
        bpy.context.view_layer.update()
        out[m] = []
        for o in new:
            for c in list(o.users_collection):
                c.objects.unlink(o)
            coll.objects.link(o)
            o.hide_render = True
            o.hide_set(True)
            if o.type == 'MESH':
                for slot in o.material_slots:
                    if slot.material and not slot.material.get('_vc'):
                        slot.material['_vc'] = 1
                        vc_material(slot.material)
                out[m].append((o.data, o.matrix_world.copy()))
        _add_wear(m, out[m])
    return out


def _add_wear(model, entries):
    """Rust or dirt marks on the materials of one model (design/wear-rules.md). Each placed
    object then shows its own wear."""
    if model not in wear.rules()['assets'] or not entries:
        return
    pts = [mw @ Vector(c) for me, mw in entries for c in _bbox(me)]
    size = max(max(p[i] for p in pts) - min(p[i] for p in pts) for i in range(3))
    for me, _mw in entries:
        for mat in me.materials:
            if mat:
                wear_look.add(mat, wear.mark(model), tile=wear_look.tile_for(size))


def _condition(here, door_id):
    """Condition of a building from its plan file: 0 kept up .. 1 run down. 0.3 without a file."""
    f = os.path.join(here, 'interiors', 'dna', '%s.json' % door_id)
    if not os.path.isfile(f):
        return 0.3
    return float((I.load(f).get('texture') or {}).get('condition', 0.3))


def _model(name, entries, part, coll):
    """One placed model: an empty at the part's place with a child per mesh (shared mesh data,
    no bpy.ops, so it also works inside UPBGE at runtime). Fixtures are scaled to fill their
    plan box (as the web game's makeFixture); props and projects keep their size."""
    root = bpy.data.objects.new(name, None)
    coll.objects.link(root)
    meshes = []
    for i, (me, mw) in enumerate(entries):
        ob = bpy.data.objects.new(f'{name}_{i}', me)
        ob.matrix_world = mw  # parent is at the origin with no turn yet
        ob.parent = root
        coll.objects.link(ob)
        meshes.append(ob)
    if part['group'] == 'fixture' and entries:
        pts = [mw @ Vector(c) for me, mw in entries for c in _bbox(me)]
        size = [max(p[i] for p in pts) - min(p[i] for p in pts) for i in range(3)]
        root.scale = tuple(part['dims'][i] / size[i] if size[i] > 1e-4 else 1 for i in range(3))
    root.location = part['loc']
    root.rotation_euler = (0, 0, part['rot'])
    return root, meshes


def _bbox(me):
    xs = [v.co for v in me.vertices]
    mn = [min(c[i] for c in xs) for i in range(3)]
    mx = [max(c[i] for c in xs) for i in range(3)]
    return [(x, y, z) for x in (mn[0], mx[0]) for y in (mn[1], mx[1]) for z in (mn[2], mx[2])]


def build(here, stage=None, coll_name=None, lights=True, origin=None, library=None, door_id=None):
    """Build one building inside (home by default; door_id for another). Returns (collection, solid objects, info with the door points).
    origin: Blender point of the plan's door (default: DEPTH under the street door).
    library: from load_library(); without it the models are imported here (bpy.ops, so not
    at UPBGE runtime). No file writes."""
    import inside_look  # here, not at the top: the top imports are shared with the look thread
    lay, door, spawn, st = I.building_files(here, door_id)
    coll_name = coll_name or f"Interior {lay['key']}"
    stage = stage or st
    o = tuple(origin) if origin is not None else I.origin(door, spawn)
    if library is None and stage != 'whitebox':
        library = load_library(here, I.models(lay))
    coll = bpy.data.collections.new(coll_name)
    bpy.context.scene.collection.children.link(coll)
    solid = []
    care = _condition(here, door['id'])
    for p in I.parts(lay, o, stage):
        if p['model']:
            root, meshes = _model(p['name'], library[p['model']], p, coll)
            for ob in meshes:
                wear_look.show(ob, wear.placed(p['model'], p['name'], p['room'], care))
            if p['solid']:
                solid += meshes
        elif p.get('poly'):
            ob = _prism(p['name'], p['poly'], p['loc'][2], p['dims'][2], p['color'], coll)
            if p['solid']:
                solid.append(ob)
        else:
            ob = _box(p['name'], p['loc'], p['dims'], p['rot'], p['color'], coll)
            if stage in ('detail', 'qa'):  # paint, plaster, wood, carpet, tile (game/inside_look.py)
                inside_look.dress(ob, p)
            if p['solid']:
                solid.append(ob)
    if lights:  # ceiling lights, more in big rooms (the inside is under ground): interiors.lamps()
        for i, (x, y, z, m2, _room) in enumerate(I.lamps(lay)):
            ld = bpy.data.lights.new(f'{coll_name}_light{i}', 'POINT')
            ld.energy = lamp_power(m2); ld.shadow_soft_size = 0.5; ld.color = (1.0, 0.93, 0.82)
            lo = bpy.data.objects.new(ld.name, ld)
            lo.location = I.to_world(o, x, y, z)
            coll.objects.link(lo)
    info = {'origin': o, 'start': I.inside_start(lay, o), 'exit': I.inside_exit(lay, o),
            'street_door': (door['x'], -door['z'], spawn['z']), 'stage': stage, 'layout': lay}
    return coll, solid, info
