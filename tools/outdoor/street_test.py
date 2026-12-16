"""QA: a street of 4 test houses with Texture DNA, weathering and yards, under 4 lights.

    python tools/outdoor/street_test.py OUT_DIR [--months 0] [--size 1100] [--samples 32] [--light all]

Shells here are simple test boxes (real shells: "White-box" thread). Materials come from
game/texture_dna.py + game/build_exterior.py; yards from game/landscape.py + tools/outdoor/plants.py.
Writes street_<light>.png for light in overcast, sun, dusk, night, and street_sheet.jpg (2 x 2).
"""
import json, math, os, sys
import bpy  # noqa: F401  (bpy first: bmesh needs it)
import bmesh
from mathutils import Vector

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
sys.path.insert(0, os.path.join(HERE, '..', '..', 'game'))
import plants  # noqa: E402
import texture_dna as T  # noqa: E402
import build_exterior as X  # noqa: E402
import landscape as Y  # noqa: E402

HOUSES = [  # test DNA (the "Fill buildings" thread will give real ones)
    {'id': 'b:test_1958', 'year': 1958, 'w': 13, 'd': 9, 'garage': 'right', 'door_x': -2.0, 'condition': .2,
     'upkeep': .2, 'walls': {'primary': 'siding_lap_wood', 'accent': 'brick_veneer'}, 'roof': {'material': 'roof_comp'}, 'roof_kind': 'hip'},
    {'id': 'b:test_1976', 'year': 1976, 'w': 15, 'd': 9.5, 'garage': 'left', 'door_x': 1.5, 'condition': .5,
     'upkeep': .5, 'walls': {'primary': 'siding_t111'}, 'roof': {'material': 'roof_comp'}, 'roof_kind': 'gable'},
    {'id': 'b:test_1988', 'year': 1988, 'w': 12, 'd': 10, 'garage': None, 'door_x': 0.0, 'condition': .35,
     'upkeep': .3, 'walls': {'primary': 'siding_t111'}, 'roof': {'material': 'roof_comp'}, 'roof_kind': 'gable', 'stories': 2,
     'renovations': [{'year': 2003, 'what': 'reside', 'material': 'siding_lap_vinyl'}]},
    {'id': 'b:test_2004', 'year': 2004, 'w': 14, 'd': 11, 'garage': 'right', 'door_x': -2.5, 'condition': .1,
     'upkeep': .1, 'walls': {'primary': 'siding_lap_wood', 'accent': 'stone_veneer'}, 'roof': {'material': 'roof_comp'}, 'roof_kind': 'gable', 'stories': 2},
]


def arg(name, default):
    a = sys.argv
    return type(default)(a[a.index(name) + 1]) if name in a else default


def mesh_obj(name, bm, mat, loc=(0, 0, 0)):
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    ob = bpy.data.objects.new(name, me)
    ob.location = loc
    bpy.context.scene.collection.objects.link(ob)
    if mat:
        me.materials.append(mat)
    return ob


def block(name, x0, y0, z0, x1, y1, z1, mat, uv=True):
    """Box with its origin at the centre of its base (dirt band needs z = 0 at the bottom)."""
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    for v in bm.verts:
        v.co.x *= x1 - x0
        v.co.y *= y1 - y0
        v.co.z = (v.co.z + .5) * (z1 - z0)
    ob = mesh_obj(name, bm, mat, ((x0 + x1) / 2, (y0 + y1) / 2, z0))
    if uv:
        X.box_uv(ob)
    return ob


def quad(name, x, y, z, w, h, mat, face_y=-1):
    """Vertical quad facing -y (street side) with 0..1 UVs (doors)."""
    bm = bmesh.new()
    vs = [bm.verts.new((x - w / 2, y, z)), bm.verts.new((x + w / 2, y, z)),
          bm.verts.new((x + w / 2, y, z + h)), bm.verts.new((x - w / 2, y, z + h))]
    f = bm.faces.new(vs)
    uvl = bm.loops.layers.uv.new('UVMap')
    for loop, uv in zip(f.loops, ((0, 0), (1, 0), (1, 1), (0, 1))):
        loop[uvl].uv = uv
    return mesh_obj(name, bm, mat)


def roof(name, x0, x1, y0, y1, z, rise, over, kind, mat):
    bm = bmesh.new()
    xa, xb, ya, yb = x0 - over, x1 + over, y0 - over, y1 + over
    yc = (y0 + y1) / 2
    k = rise / ((y1 - y0) / 2)
    ze, zr = z - over * k, z + rise
    if kind == 'hip':
        inset = (y1 - y0) / 2 + over
        r0, r1 = xa + inset, xb - inset
        P = [bm.verts.new(p) for p in ((xa, ya, ze), (xb, ya, ze), (xb, yb, ze), (xa, yb, ze), (r0, yc, zr), (r1, yc, zr))]
        for f in ((0, 1, 5, 4), (2, 3, 4, 5), (1, 2, 5), (3, 0, 4)):
            bm.faces.new([P[i] for i in f])
    else:
        P = [bm.verts.new(p) for p in ((xa, ya, ze), (xb, ya, ze), (xb, yc, zr), (xa, yc, zr), (xa, yb, ze), (xb, yb, ze))]
        bm.faces.new([P[i] for i in (0, 1, 2, 3)])
        bm.faces.new([P[i] for i in (3, 2, 5, 4)])
    bmesh.ops.solidify(bm, geom=bm.faces[:], thickness=-.15)
    bm.normal_update()
    ob = mesh_obj(name, bm, mat)
    X.box_uv(ob)
    return ob


def gable_ends(name, x0, x1, y0, y1, z, rise, mat):
    bm = bmesh.new()
    yc = (y0 + y1) / 2
    for x, order in ((x0, (0, 2, 1)), (x1, (0, 1, 2))):
        vs = [bm.verts.new((x, y0, z)), bm.verts.new((x, y1, z)), bm.verts.new((x, yc, z + rise))]
        bm.faces.new([vs[i] for i in order])
    bm.normal_update()
    ob = mesh_obj(name, bm, mat)
    X.box_uv(ob)
    return ob


def flat(name, rgb, rough=.5, metal=0.0, emit=0.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*rgb, 1)
    b.inputs['Roughness'].default_value = rough
    b.inputs['Metallic'].default_value = metal
    if emit:
        b.inputs['Emission Color'].default_value = (*rgb, 1)
        b.inputs['Emission Strength'].default_value = emit
    return m


GLASS = None
GROUND_MATS = {}


def ground_mat(key):
    if key not in GROUND_MATS:
        c = T.contract()['materials'][key]
        s = T.surface(key, __import__('random').Random(key), 0, 0, 0, 'ground')
        s['set'] = c['set']
        s['uv_offset'] = [0, 0]
        GROUND_MATS[key] = X.material(s, f'ground_{key}')
    return GROUND_MATS[key]


def build_house(h, ox, months, avoid):
    h = dict(h, avoid_colors=avoid)
    dna = T.texture_dna(h, months)
    S = dna['surfaces']
    M = {k: X.material(v, f"{h['id']}_{k}") for k, v in S.items()}
    w, d = h['w'], h['d']
    stories = h.get('stories', 1)
    wall_h = 2.7 * stories
    x0, x1, y0, y1 = ox - w / 2, ox + w / 2, 0.0, d
    block(f"{h['id']}_found", x0 - .05, y0 - .05, 0, x1 + .05, y1 + .05, .35, M['foundation'])
    block(f"{h['id']}_walls", x0, y0, .35, x1, y1, .35 + wall_h, M['wall_primary'])
    if 'wall_accent' in S:
        block(f"{h['id']}_accent", x0, y0 - .1, .35, ox + (w / 2 - 6 if h.get('garage') == 'right' else w / 2) , y0, 1.35, M['wall_accent'])
    rise = (d / 2) * (5 / 12)  # 5:12 pitch, common in the wet PNW
    top = .35 + wall_h
    roof(f"{h['id']}_roof", x0, x1, y0, y1, top, rise, .5, h.get('roof_kind', 'gable'), M['roof'])
    if h.get('roof_kind', 'gable') == 'gable':
        gable_ends(f"{h['id']}_gables", x0, x1, y0, y1, top, rise, M['wall_primary'])
    # Front: garage door, front door, windows.
    g = h.get('garage')
    if g:
        gx = ox + (w / 2 - 3.25) * (1 if g == 'right' else -1)
        quad(f"{h['id']}_gdoor", gx, y0 - .12, .35, 4.9, 2.1, M['garage_door'])
        block(f"{h['id']}_gtrim", gx - 2.6, y0 - .16, .35 + 2.1, gx + 2.6, y0 - .08, .35 + 2.25, M['trim'])
    dx = ox + h['door_x']
    quad(f"{h['id']}_door", dx, y0 - .14, .35, .92, 2.04, M['door'])
    block(f"{h['id']}_dtrim", dx - .58, y0 - .16, .35 + 2.04, dx + .58, y0 - .1, .35 + 2.18, M['trim'])
    block(f"{h['id']}_step", dx - .9, y0 - 1.0, 0, dx + .9, y0, .2, M['foundation'])
    for fl in range(stories):
        zc = .35 + 1.5 + fl * 2.7
        for xw in (-w / 2 + 2.0, -w / 2 + 4.6, w / 2 - 2.2) if not g or fl else ((-w / 2 + 2.0, -w / 2 + 4.6) if g == 'right' else (w / 2 - 2.0, w / 2 - 4.6)):
            x = ox + xw
            if abs(x - dx) < 1.4 or (g and fl == 0 and abs(x - gx) < 3):
                continue
            block(f"{h['id']}_frame{fl}{xw}", x - .78, y0 - .16, zc - .62, x + .78, y0 - .12, zc + .62, M['trim'], False)
            block(f"{h['id']}_glass{fl}{xw}", x - .68, y0 - .19, zc - .52, x + .68, y0 - .16, zc + .52, GLASS, False)
    return dna


def build_yard(h, ox, months):
    y = Y.yard(h, months)
    for i, p in enumerate(y['parts']):
        name = f"{h['id']}_{p['kind']}{i}"
        if p['kind'] == 'ground':
            x, z = ox + p['x'], p['z']
            ob = block(name, x - p['w'] / 2, -z - p['d'] / 2, -.02 + p['h'], x + p['w'] / 2, -z + p['d'] / 2, p['h'],
                       ground_mat(p['material']))
            ob.rotation_euler.z = math.radians(p.get('rot', 0)) if p['material'] in ('dirt_mud', 'leaves_wet') else 0
        elif p['kind'] == 'plant':
            ob = plants.make(p['species'], p['h'], seed=i, name=name)
            ob.location = (ox + p['x'], -p['z'], 0)
            ob.rotation_euler.z = math.radians(p['rot'])
            if p['species'] in plants.EVERGREEN and p['species'] not in ('douglas_fir', 'western_red_cedar'):
                ob.scale.x = ob.scale.y = p['w'] / max(.5, p['h'])
        elif p['kind'] == 'hedge':
            ob = plants.make(p['species'] if p['species'] == 'laurel' else 'boxwood', 1.0, seed=i, name=name)
            ob.location = (ox + p['x'], -p['z'], 0)
            ob.scale = (p['w'], p['d'], p['h'] / .9)
        elif p['kind'] == 'fence':
            fm = ground_mat(p['material']) if p['material'] == 'fence_cedar' else flat('chainlink_wire', (.45, .46, .45), .4, 1)
            a, b = Vector((ox + p['x0'], -p['z0'], 0)), Vector((ox + p['x1'], -p['z1'], 0))
            ln = (b - a).length
            thick = .04 if p['material'] == 'fence_cedar' else .01
            ob = block(name, -ln / 2, -thick / 2, 0, ln / 2, thick / 2, p['h'], fm)
            ob.location = (a + b) / 2
            ob.rotation_euler.z = math.atan2(b.y - a.y, b.x - a.x)
            if p['material'] == 'chainlink':
                ob.display_type = 'WIRE'
        elif p['kind'] == 'prop' and p['model'] == 'shed':
            block(name, ox + p['x'] - 1.2, -p['z'] - 1.2, 0, ox + p['x'] + 1.2, -p['z'] + 1.2, 2.1, ground_mat('fence_cedar'))
        elif p['kind'] == 'prop' and p['model'] == 'garbage_cans':
            for j, c in enumerate(((.2, .35, .2), (.15, .2, .35))):
                bpy.ops.mesh.primitive_cylinder_add(radius=.33, depth=1.05, location=(ox + p['x'] - .4 + j * .8, -p['z'], .53))
                bpy.context.object.data.materials.append(flat(f'can{j}', c, .6))
    return y


def lights(kind):
    sc = bpy.context.scene
    for o in [o for o in bpy.data.objects if o.type == 'LIGHT' and o.name.startswith('key_')]:
        bpy.data.objects.remove(o)
    bg = sc.world.node_tree.nodes['Background']
    sky = {'overcast': ((.55, .6, .66), 1.6), 'sun': ((.45, .58, .8), .8), 'dusk': ((.30, .25, .35), .35),
           'night': ((.02, .03, .06), .5)}[kind]
    bg.inputs['Color'].default_value = (*sky[0], 1)
    bg.inputs['Strength'].default_value = sky[1]
    # No power after the collapse: no porch or street lights. Night is moonlight only.
    sun = {'sun': (45, -30, 4.5, (1, .95, .88)), 'dusk': (84, -70, 2.2, (1, .55, .3)), 'overcast': (60, 0, .6, (1, 1, 1)),
           'night': (55, 40, .08, (.6, .7, 1))}.get(kind)
    if sun:
        bpy.ops.object.light_add(type='SUN', rotation=(math.radians(sun[0]), 0, math.radians(sun[1])))
        L = bpy.context.object
        L.name = 'key_sun'
        L.data.energy, L.data.color = sun[2], sun[3]
        L.data.angle = math.radians(25 if kind == 'overcast' else 3)


def main():
    out = sys.argv[1]
    os.makedirs(out, exist_ok=True)
    months = arg('--months', 0)
    for o in list(bpy.data.objects):
        bpy.data.objects.remove(o)
    global GLASS
    GLASS = flat('glass', (.03, .04, .05), .05)
    sc = bpy.context.scene
    sc.world = sc.world or bpy.data.worlds.new('w')
    sc.world.use_nodes = True
    ox, used, report = 0.0, [], []
    for h in HOUSES:
        lot_w = h['w'] + 6
        ox += lot_w / 2
        dna = build_house(h, ox, months, used[-2:])
        used.append(dna['colors']['body'])
        y = build_yard(h, ox, months)
        report.append({'id': h['id'], 'palette': dna['palette'], 'colors': dna['colors'], 'why': dna['why'],
                       'yard': {k: v for k, v in y['dna'].items()}})
        ox += lot_w / 2 + 1
    # Street: curb and asphalt in front of the sidewalks.
    block('curb', -5, -9.6, -.12, ox + 5, -9.3, .15, ground_mat('concrete_sidewalk'))
    block('road', -5, -19, -.2, ox + 5, -9.6, -.08, ground_mat('asphalt_road'))
    block('far_lawn', -60, -19, -.23, ox + 60, 80, -.22, ground_mat('grass_winter'))
    block('far_side', -60, -60, -.23, ox + 60, -19, -.22, ground_mat('grass_winter'))
    sc.render.engine = 'CYCLES'
    sc.cycles.device = 'CPU'
    sc.cycles.samples = arg('--samples', 32)
    sc.cycles.use_denoising = True
    size = arg('--size', 1100)
    sc.render.resolution_x, sc.render.resolution_y = size, int(size * .56)
    sc.view_settings.view_transform = 'AgX'
    bpy.ops.object.camera_add(location=(ox * .35, -34, 7.5))
    cam = bpy.context.object
    cam.rotation_euler = (Vector((ox * .5, 3, 2.5)) - cam.location).to_track_quat('-Z', 'Y').to_euler()
    cam.data.lens = 22
    sc.camera = cam
    h2 = HOUSES[1]  # close shot: 1976 house front, about 9 m away, eye height
    cx = HOUSES[0]['w'] + 6 + 1 + (h2['w'] + 6) / 2
    bpy.ops.object.camera_add(location=(cx - 6, -11, 1.7))
    close = bpy.context.object
    close.rotation_euler = (Vector((cx - 1, 0, 1.8)) - close.location).to_track_quat('-Z', 'Y').to_euler()
    close.data.lens = 28
    kinds = ['overcast', 'sun', 'dusk', 'night'] if arg('--light', 'all') == 'all' else [arg('--light', 'all')]
    pics = []
    for k in kinds:
        lights(k)
        p = os.path.join(out, f'street_{k}.png')
        sc.render.filepath = p
        bpy.ops.render.render(write_still=True)
        pics.append(p)
        print('wrote', p)
        if k in ('overcast', 'sun'):
            sc.camera = close
            sc.render.filepath = os.path.join(out, f'house_close_{k}.png')
            bpy.ops.render.render(write_still=True)
            sc.camera = cam
    with open(os.path.join(out, 'street_dna.json'), 'w') as f:
        json.dump({'months': months, 'houses': report}, f, indent=1)
    if len(pics) == 4:
        from PIL import Image
        ims = [Image.open(p).convert('RGB') for p in pics]
        W, H = ims[0].size
        sheet = Image.new('RGB', (W * 2, H * 2))
        for i, im in enumerate(ims):
            sheet.paste(im, ((i % 2) * W, (i // 2) * H))
        sheet.save(os.path.join(out, 'street_sheet.jpg'), quality=88)


if __name__ == '__main__':
    main()
