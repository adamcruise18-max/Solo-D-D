# QA pictures of house shells on the game world cells. Spec: tools/houses/README.md
#   python tools/houses/preview.py SHELL_DIR WORLD_DIR OUT_PREFIX [--each] [--sink M]   (bpy 5.3, CPU Cycles)
#   [--grade DNA_DIR] [--only id,id]
# --grade: all ground steps of build_ground.shell_ground() for the shells: old street buildings under them and
# in front of their doors, props in them, parts of the old buildings that went, grade, props down with the cut
# (game/build_ground.py clear() and grade(); DNA_DIR holds <id>.json with the exterior); prints the
# highest ground under each block, from the floor. --only: views of these shells only (all are placed and graded).
# --each: a top view and an eye view of every shell (OUT_PREFIX-<id>-top.png, -<id>-eye.png), for
# shells outside cell 0,0. --sink M: the red street buildings go M metres down (flat roofs with a
# parapet: the old roof is at the parapet top, so only a footprint the shell does not cover shows).
# Puts every shell at its place (manifest.json) on the draped street cells (game/world), and renders
# a top view (street buildings red under the shells: red that shows = the shell does not cover the
# real footprint, or the old street roof is higher) and two eye views without the street buildings.
import bpy, json, math, os, sys
from mathutils import Matrix, Vector
args = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else sys.argv[1:]
SH, WD, OUT = args[:3]
EACH = '--each' in args
SINK = float(args[args.index('--sink') + 1]) if '--sink' in args else 0.0
GRADE = args[args.index('--grade') + 1] if '--grade' in args else None
ONLY = set(args[args.index('--only') + 1].split(',')) if '--only' in args else None
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
def imp(path):
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=path)
    return [o for o in bpy.data.objects if o not in before]
red = bpy.data.materials.new('street_bld'); red.diffuse_color = (0.8, 0.05, 0.05, 1)
red.use_nodes = True; red.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (0.8, 0.05, 0.05, 1)
street_blds = []
orig = {}  # street building materials, back on for the eye views after --grade
for f in sorted(os.listdir(WD)):
    if not f.endswith('.glb'): continue
    for o in imp(os.path.join(WD, f)):
        if o.type == 'MESH' and any(k in o.name.lower() for k in ('wall', 'roof', 'build')):
            orig[o.name] = list(o.data.materials)
            o.data.materials.clear(); o.data.materials.append(red); street_blds.append(o)
            o.location.z -= SINK
m = json.load(open(os.path.join(SH, 'manifest.json')))
for h in m['houses']:
    p = h['place']
    if not p: continue
    objs = imp(os.path.join(SH, h['file']))
    # glTF import: game (x, y, z south) -> Blender (x, -z, y). Turn yaw about the up axis.
    M = Matrix.Translation((p['x'], -p['z'], p['ground_y'] or 0)) @ Matrix.Rotation(-math.radians(p['yaw_deg']), 4, 'Z')
    for o in objs:
        if o.parent is None: o.matrix_world = M @ o.matrix_world
    h['objs'] = objs
if GRADE:
    sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'game'))
    import numpy as np
    import build_ground as G
    from groundlook import _inside_many
    bpy.context.view_layer.update()
    ext = {h['id']: json.load(open(os.path.join(GRADE, h['id'] + '.json')))['exterior'] for h in m['houses'] if h.get('place')}
    places = {h['id']: h['place'] for h in m['houses'] if h.get('place')}
    sites = {i: G.building_sites(places[i], e) for i, e in ext.items()}
    world = [o for o in sc.objects if o.type == 'MESH' and o.name.startswith(('ground', 'props', 'walls', 'roofs'))]
    gobjs = [o for o in world if o.name.startswith('ground')]
    def top_ground():
        co = np.concatenate([np.array([o.matrix_world @ v.co for v in o.data.vertices]) for o in gobjs])
        return {i: [round(float(max([z for z in co[_inside_many(np.array(q), co[:, 0], -co[:, 1]), 2]] or [-99])) - f, 2)
                    for q, f in v] for i, v in sites.items()}
    print('highest ground under each block, from the floor, before:', json.dumps(top_ground()))
    out = G.shell_ground(world, [(places[i], e) for i, e in ext.items()])  # all ground steps (design/world-ground.md)
    for k, label in (('old', 'old buildings cut'), ('doors', 'old buildings in front of doors cut'),
                     ('props', 'props in the buildings cut'), ('parts', 'old building parts cut'),
                     ('grade', 'ground graded'), ('sink', 'props moved down with the cut')):
        print(label, out[k])
    print('highest ground under each block, from the floor, after:', json.dumps(top_ground()))
sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.cycles.samples = 16; sc.cycles.use_denoising = False
sc.world = bpy.data.worlds.new('w'); sc.world.color = (0.55, 0.6, 0.68)
sun = bpy.data.objects.new('s', bpy.data.lights.new('s', 'SUN')); sun.data.energy = 3; sun.rotation_euler = (0.7, 0.2, 0.9); sc.collection.objects.link(sun)
cam = bpy.data.objects.new('c', bpy.data.cameras.new('c')); sc.collection.objects.link(cam); sc.camera = cam
cam.data.clip_end = 5000
def shot(name, loc, rot, ortho=None, lens=28, w=1600, h=1000):
    cam.location, cam.rotation_euler = loc, rot
    cam.data.type = 'ORTHO' if ortho else 'PERSP'
    if ortho: cam.data.ortho_scale = ortho
    cam.data.lens = lens
    sc.render.resolution_x, sc.render.resolution_y = w, h
    sc.render.filepath = OUT + name; bpy.ops.render.render(write_still=True)
def ground_at(x, y):
    """Height of the world ground (objects ground*) at Blender x, y; None where there is none."""
    dg, z = bpy.context.evaluated_depsgraph_get(), 2000.0
    for _ in range(40):
        hit, loc, _n, _i, ob, _m = sc.ray_cast(dg, (x, y, z), (0, 0, -1))
        if not hit: return None
        if ob.name.startswith('ground'): return loc.z
        z = loc.z - 0.01
    return None
def eye(name, p, back=22, side=8):
    y = math.radians(p['yaw_deg'])
    dx, dz = -math.sin(y), math.cos(y)  # plan +z (out of the door) in game x, z
    door = Vector((p['x'], -p['z'], (p['ground_y'] or 0) + 1.5))
    dg, spots = bpy.context.evaluated_depsgraph_get(), []
    # The first spot with nothing in the way to the door (a house across the street can stand on
    # the first spot); else the first spot.
    for b, sd in ((back, side), (back, -side), (back * .7, side), (back * .7, -side), (back * .5, 0), (back * 1.4, side)):
        cx, cz = p['x'] + dx * b + dz * sd, p['z'] + dz * b - dx * sd
        g = ground_at(cx, -cz)  # the eye stays over the ground where the street climbs
        e = Vector((cx, -cz, max((p['ground_y'] or 0) + 2.5, -1e9 if g is None else g + 1.7)))
        spots.append(e)
        d = door - e
        if not sc.ray_cast(dg, e, d.normalized(), distance=max(0.0, d.length - 2.0))[0]:
            break
    else:
        e = spots[0]
    vx, vy = door.x - e.x, door.y - e.y  # Blender x, y of the view direction
    # A camera turned by t about Z (and 90 degrees about X) looks along (-sin t, cos t).
    shot(name, tuple(e), (math.radians(85), 0, math.atan2(-vx, vy)), lens=24)
def show_old():
    """Eye views: with --grade the old buildings under the shells are gone, so the ones that stay show
    with their own colours (hiding them all made their copings and chimneys float in the pictures);
    without --grade they are hidden (old and new buildings in one place z-fight)."""
    for o in street_blds:
        if GRADE:
            o.data.materials.clear()
            for mt in orig[o.name]:
                o.data.materials.append(mt)
        else:
            o.hide_render = True
if EACH:
    bpy.context.view_layer.update()
    for h in m['houses']:
        if not h.get('objs') or (ONLY and h['id'] not in ONLY): continue
        pts = [o.matrix_world @ v.co for o in h['objs'] if o.type == 'MESH' for v in o.data.vertices]
        x0, x1 = min(q.x for q in pts), max(q.x for q in pts); y0, y1 = min(q.y for q in pts), max(q.y for q in pts)
        size = h['size'] = max(x1 - x0, y1 - y0) * 1.25 + 10
        shot(f"-{h['id']}-top.png", ((x0 + x1) / 2, (y0 + y1) / 2, 300), (0, 0, 0), ortho=size, w=1000, h=1000)
    show_old()
    for h in m['houses']:
        if h.get('objs') and h.get('size'): eye(f"-{h['id']}-eye.png", h['place'], back=min(80, max(22, 0.4 * h['size'])))
    sys.exit(0)
shot('-top.png', (128, -128, 300), (0, 0, 0), ortho=270, w=1400, h=1400)
# Eye views: the street buildings hidden, or with --grade only the ones that stay, in their colours.
show_old()
# Eye views: 22 m out from the first two houses' doors and 8 m to the side, looking at the door.
for k, h in enumerate(m['houses'][:2]):
    p = h['place']; y = math.radians(p['yaw_deg'])
    dx, dz = -math.sin(y), math.cos(y)  # plan +z (out of the door) in game x, z
    cx, cz = p['x'] + dx * 22 + dz * 8, p['z'] + dz * 22 - dx * 8
    vx, vy = p['x'] - cx, -(p['z'] - cz)  # Blender x, y of the view direction
    # A camera turned by t about Z (and 90 degrees about X) looks along (-sin t, cos t).
    shot(f'-street{k + 1}.png', (cx, -cz, (p['ground_y'] or 0) + 2.5), (math.radians(85), 0, math.atan2(-vx, vy)), lens=24)
