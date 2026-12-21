# Build one .blend of the white box, with optional preview pictures. Spec: tools/whitebox/README.md
#   python tools/whitebox/assemble.py IN_DIR OUT.blend [--preview DIR]   (bpy 5.3 module)
# Collections: Whitebox Outer (2048 m chunks at their real places) and Whitebox Rooms
# (one shell per place type, in a row south of the 15-mile circle, 40 m apart).
import bpy, json, os, sys, math

args = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else sys.argv[1:]
IN, OUT = args[0], args[1]
PREV = args[args.index('--preview') + 1] if '--preview' in args else None
ROOM_ROW_Z = 24140 + 300  # metres south of home (glTF z), Blender -y

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene

def coll(name):
    c = bpy.data.collections.new(name)
    scene.collection.children.link(c)
    return c

def load(path, into, offset=None):
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=path)
    new = [o for o in bpy.data.objects if o not in before]
    for o in new:
        for c in list(o.users_collection):
            c.objects.unlink(o)
        into.objects.link(o)
        if offset and o.parent is None:
            o.location.x += offset[0]; o.location.y += offset[1]
    return new

m = json.load(open(os.path.join(IN, 'manifest.json')))
outer, rooms = coll('Whitebox Outer'), coll('Whitebox Rooms')
for o in m['outer']:
    load(os.path.join(IN, o['file']), outer)
for i, r in enumerate(m['rooms']):
    load(os.path.join(IN, r['file']), rooms, (i * 40.0, -ROOM_ROW_Z))
bpy.ops.wm.save_as_mainfile(filepath=OUT, compress=True)
print('saved', OUT, len(bpy.data.objects), 'objects')

if PREV:
    os.makedirs(PREV, exist_ok=True)
    # CPU Cycles (Workbench and Eevee need a GPU, which cloud sessions do not have).
    scene.render.engine = 'CYCLES'
    scene.cycles.device = 'CPU'; scene.cycles.samples = 16; scene.cycles.use_denoising = False
    scene.world = bpy.data.worlds.new('sky'); scene.world.color = (0.6, 0.65, 0.7)
    scene.render.resolution_x, scene.render.resolution_y = 1600, 1600
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam'))
    scene.collection.objects.link(cam); scene.camera = cam
    sun = bpy.data.objects.new('sun', bpy.data.lights.new('sun', 'SUN'))
    scene.collection.objects.link(sun); sun.rotation_euler = (0.8, 0.2, 0.6); sun.data.energy = 3

    def shot(name, loc, rot, ortho=None, lens=24, hide_ceiling=False, w=1600, h=1600):
        cam.location, cam.rotation_euler = loc, rot
        cam.data.type = 'ORTHO' if ortho else 'PERSP'
        if ortho: cam.data.ortho_scale = ortho
        cam.data.lens = lens; cam.data.clip_end = 100000
        for o in rooms.objects:
            o.hide_render = hide_ceiling and o.name.startswith('ceiling')
        scene.render.resolution_x, scene.render.resolution_y = w, h
        scene.render.filepath = os.path.join(PREV, name)
        bpy.ops.render.render(write_still=True)

    # Whole 15-mile map from above (the hole in the middle is the built 6 km square).
    shot('whitebox-map.png', (0, 0, 20000), (0, 0, 0), ortho=50000)
    # Street view in Beaverton (outside the built square), 1.7 m above a road found by rays down.
    def road_at(x, y):
        for k in range(400):
            hit = scene.ray_cast(bpy.context.evaluated_depsgraph_get(), (x + k * 3, y, 3000), (0, 0, -1))
            if hit[0] and hit[4].name.startswith('road_'):
                return hit[1]
        return None
    p = road_at(5300, 450)
    if p:
        shot('whitebox-ground.png', (p.x, p.y, p.z + 1.7), (math.radians(88), 0, math.radians(-60)), lens=24, w=1600, h=900)
    else:
        print('No road found near x 5300 for the street view: whitebox-ground.png not made.')
    # The hills: from far south-west, looking north-east across the whole ring.
    shot('whitebox-hills.png', (-16000, -16000, 2500), (math.radians(82), 0, math.radians(-45)), lens=30, w=1600, h=900)
    # Labelled buildings and roads: downtown Portland from the south-west, and Beaverton from above.
    shot('whitebox-portland.png', (14700, 3000, 450), (math.radians(62), 0, math.radians(-45)), lens=35, w=1600, h=900)
    shot('whitebox-beaverton-top.png', (5400, 300, 3000), (0, 0, 0), ortho=2000, w=1400, h=1400)
    # Room row from above with ceilings hidden.
    n = len(m['rooms'])
    shot('whitebox-rooms.png', ((n - 1) * 20.0, -ROOM_ROW_Z - 120, 160), (math.radians(45), 0, 0), lens=30, hide_ceiling=True, w=1800, h=900)
    # Inside the supermarket at eye height (1.7 m), looking in from the door.
    i = next(k for k, r in enumerate(m['rooms']) if r['type'] == 'supermarket')
    shot('whitebox-inside.png', (i * 40.0, -ROOM_ROW_Z - 1.0, 1.7), (math.radians(90), 0, 0), lens=18, hide_ceiling=True, w=1600, h=900)
