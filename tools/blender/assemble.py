# Builds one .blend from the exported .glb files (Adam, 2026-12-06: Blender as the game engine).
#   blender -b -P tools/blender/assemble.py -- IN_DIR OUT.blend [--preview preview.png]
#   or with the bpy module: python tools/blender/assemble.py IN_DIR OUT.blend
# Collections: Streets (cells at their real places), Items, Props, Fixtures (laid out in rows
# away from the streets so each asset can be picked and edited). Vertex colours drive the
# material colour, so Material Preview looks like the game.
import bpy, json, os, sys, math

argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else sys.argv[1:]
IN, OUT = argv[0], argv[1]
PREVIEW = argv[argv.index('--preview') + 1] if '--preview' in argv else None
man = json.load(open(os.path.join(IN, 'manifest.json')))

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.unit_settings.system = 'METRIC'

def coll(name):
    c = bpy.data.collections.new(name)
    scene.collection.children.link(c)
    return c

def vc_material(mat):
    # base colour x vertex colour (COLOR_0 is called "Color" after import)
    if not mat or not mat.use_nodes:
        return
    nt = mat.node_tree
    bsdf = next((n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED'), None)
    if not bsdf or bsdf.inputs['Base Color'].is_linked:
        return
    attr = nt.nodes.new('ShaderNodeVertexColor')
    attr.layer_name = 'Color'
    mix = nt.nodes.new('ShaderNodeMix'); mix.data_type = 'RGBA'; mix.blend_type = 'MULTIPLY'
    mix.inputs['Factor'].default_value = 1.0
    mix.inputs[6].default_value = bsdf.inputs['Base Color'].default_value[:]
    nt.links.new(attr.outputs['Color'], mix.inputs[7])
    nt.links.new(mix.outputs[2], bsdf.inputs['Base Color'])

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
        for s in o.material_slots:
            if s.material and s.material.get('_vc') is None:
                s.material['_vc'] = 1
                if o.type == 'MESH' and o.data.color_attributes:
                    vc_material(s.material)
    return new

streets = coll('Streets')
for e in man['streets']:
    load(os.path.join(IN, e['file']), streets)

# assets in rows south-west of the map, 3 m apart
x0, y0 = -3400.0, 3400.0
for row, kind in enumerate(['items', 'props', 'fixtures']):
    c = coll(kind.capitalize())
    for i, e in enumerate(x for x in man[kind] if 'file' in x):
        objs = load(os.path.join(IN, e['file']), c, (x0 + (i % 40) * 3.0, y0 - row * 40 - (i // 40) * 3.0))
        if objs and len([o for o in objs if o.parent is None]) > 1:
            pass

scene['last_light'] = json.dumps({'source': 'Last Light: Portland export', 'made': man['made'], 'quality': man['quality'], 'season': man['season']})
bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath(OUT), compress=True)
print('saved', OUT, len(bpy.data.objects), 'objects')

if PREVIEW:
    cam = bpy.data.objects.new('PreviewCam', bpy.data.cameras.new('PreviewCam'))
    scene.collection.objects.link(cam)
    cam.location = (128 + 220, -128 - 220, 180)  # glTF z (south) became Blender -y
    cam.rotation_euler = (math.radians(58), 0, math.radians(45))
    cam.data.clip_end = 5000
    scene.camera = cam
    sun = bpy.data.objects.new('Sun', bpy.data.lights.new('Sun', 'SUN'))
    sun.data.energy = 3; sun.rotation_euler = (math.radians(40), 0, math.radians(30))
    scene.collection.objects.link(sun)
    scene.world = bpy.data.worlds.new('W')
    scene.render.engine = 'CYCLES'  # CPU: works with no GPU (cloud, servers)
    scene.cycles.device = 'CPU'; scene.cycles.samples = 16; scene.cycles.use_denoising = False
    scene.world.use_nodes = True
    scene.world.node_tree.nodes['Background'].inputs['Strength'].default_value = 1.2
    scene.world.node_tree.nodes['Background'].inputs['Color'].default_value = (0.6, 0.7, 0.8, 1)
    scene.render.resolution_x, scene.render.resolution_y = 1280, 720
    scene.render.filepath = os.path.abspath(PREVIEW)
    bpy.ops.render.render(write_still=True)
    print('preview', PREVIEW)
