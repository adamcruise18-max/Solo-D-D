# One picture per asset (Adam, 2026-12-06: "a picture of all the assets individually").
#   python tools/blender/shots.py IN_DIR OUT_DIR [--size 512] [--samples 24] [--only items/foo]
# Renders every items/props/fixtures .glb from the export with CPU Cycles: 3/4 view from the
# front, framed to the object's size, neutral studio light, name and size burned in by caller.
import bpy, json, os, sys, math
from mathutils import Vector

argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else sys.argv[1:]
IN, OUT = argv[0], argv[1]
opt = lambda k, d: argv[argv.index(k) + 1] if k in argv else d
SIZE, SAMPLES, ONLY = int(opt('--size', 512)), int(opt('--samples', 24)), opt('--only', None)
man = json.load(open(os.path.join(IN, 'manifest.json')))
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from assemble_util import vc_material  # shared with assemble.py

def setup():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.cycles.samples = SAMPLES; sc.cycles.use_denoising = True
    sc.render.resolution_x = sc.render.resolution_y = SIZE
    sc.render.film_transparent = False
    w = bpy.data.worlds.new('W'); sc.world = w; w.use_nodes = True
    bg = w.node_tree.nodes['Background']; bg.inputs['Color'].default_value = (0.82, 0.82, 0.84, 1); bg.inputs['Strength'].default_value = 0.9
    for name, rot, e in (('Key', (50, 0, -35), 3.0), ('Fill', (60, 0, 140), 1.0)):
        l = bpy.data.objects.new(name, bpy.data.lights.new(name, 'SUN')); l.data.energy = e; l.data.angle = math.radians(8)
        l.rotation_euler = [math.radians(a) for a in rot]; sc.collection.objects.link(l)
    cam = bpy.data.objects.new('Cam', bpy.data.cameras.new('Cam')); sc.collection.objects.link(cam); sc.camera = cam
    cam.data.lens = 60
    # floor
    bpy.ops.mesh.primitive_plane_add(size=200)
    fl = bpy.context.object; m = bpy.data.materials.new('Floor'); m.use_nodes = True
    m.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (0.7, 0.7, 0.72, 1)
    fl.data.materials.append(m)
    return sc, cam, fl

sc, cam, floor = setup()
done = 0
for kind in ('items', 'props', 'fixtures'):
    os.makedirs(os.path.join(OUT, kind), exist_ok=True)
    for e in man[kind]:
        if 'file' not in e or (ONLY and ONLY != f"{kind}/{e['id']}"):
            continue
        before = set(bpy.data.objects)
        bpy.ops.import_scene.gltf(filepath=os.path.join(IN, e['file']))
        new = [o for o in bpy.data.objects if o not in before]
        for o in new:
            for s in o.material_slots:
                if o.type == 'MESH' and o.data.color_attributes: vc_material(s.material)
        bpy.context.view_layer.update()
        pts = [o.matrix_world @ Vector(c) for o in new if o.type == 'MESH' for c in o.bound_box]
        lo = Vector((min(p.x for p in pts), min(p.y for p in pts), min(p.z for p in pts)))
        hi = Vector((max(p.x for p in pts), max(p.y for p in pts), max(p.z for p in pts)))
        floor.location.z = lo.z - 0.0005
        ctr = (lo + hi) / 2; dim = hi - lo; r = max(dim.length / 2, 0.02)
        d = r / math.tan(cam.data.angle / 2) * 1.15
        # glTF front (+Z) becomes Blender -Y: look from front-right, a bit above
        dirv = Vector((0.55, -0.85, 0.5)).normalized()
        cam.location = ctr + dirv * d
        cam.rotation_euler = (-dirv).to_track_quat('-Z', 'Y').to_euler()
        cam.data.clip_start = d / 100; cam.data.clip_end = d * 10
        sc.render.filepath = os.path.join(OUT, kind, e['id'] + '.png')
        bpy.ops.render.render(write_still=True)
        e['size_m'] = [round(dim.x, 3), round(dim.z, 3), round(dim.y, 3)]  # width, height, depth
        for o in new: bpy.data.objects.remove(o, do_unlink=True)
        for b in (bpy.data.meshes, bpy.data.materials, bpy.data.images):
            for x in list(b):
                if x.users == 0: b.remove(x)
        done += 1
        print('shot', kind, e['id'], flush=True)
json.dump({k: [{'id': e['id'], 'size_m': e.get('size_m'), 'tris': e.get('tris')} for e in man[k] if 'file' in e] for k in ('items', 'props', 'fixtures')}, open(os.path.join(OUT, 'shots.json'), 'w'), indent=1)
print('done', done)
