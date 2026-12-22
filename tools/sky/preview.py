"""Pictures of the sky in Eevee (design/sky.md), to look at and to keep as evidence.
  xvfb-run -a python tools/sky/preview.py OUT.png name:day:hour:weather[:yaw[:pitch[:fov]]] ...
Needs bpy 5.0 (same Blender as UPBGE 0.50) and software OpenGL. One sheet, 2 columns. CELLS=1 adds
the street cells round home. The metal ball and the grey ball show the environment light."""
import math, os, sys, time
HERE = os.path.dirname(os.path.abspath(__file__))
GAME = os.path.join(HERE, '..', '..', 'game')
sys.path.insert(0, GAME)
import bpy
import sky
from blendutil import vc_material

W, H = int(os.environ.get('W', 800)), int(os.environ.get('H', 450))
out, shots = sys.argv[1], [a.split(':') for a in sys.argv[2:]]
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
sc.render.engine = 'BLENDER_EEVEE'
sc.render.resolution_x, sc.render.resolution_y = W, H
sc.eevee.taa_render_samples = int(os.environ.get('SPP', 4))


def mat(name, color, metal, rough):
    m = bpy.data.materials.new(name); m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*color, 1); b.inputs['Metallic'].default_value = metal; b.inputs['Roughness'].default_value = rough
    return m


z = 0.0
if os.environ.get('CELLS'):
    for f in sorted(os.listdir(os.path.join(GAME, 'world'))):
        if f.endswith('.glb'):
            bpy.ops.import_scene.gltf(filepath=os.path.join(GAME, 'world', f))
    for m in bpy.data.materials:
        vc_material(m)
    z = 0.4
else:
    bpy.ops.mesh.primitive_plane_add(size=6000); bpy.context.object.data.materials.append(mat('ground', (.10, .12, .07), 0, .9))
    for i in range(14):
        a = i / 14 * 2 * math.pi + .1
        bpy.ops.mesh.primitive_cube_add(size=1, location=(60 * math.sin(a), 60 * math.cos(a), 3), rotation=(0, 0, -a))
        bpy.context.object.scale = (11, 9, 6); bpy.context.object.data.materials.append(mat('house', (.45, .42, .37), 0, .8))
cam = bpy.data.objects.new('Eye', bpy.data.cameras.new('Eye')); sc.collection.objects.link(cam); sc.camera = cam
X, Y = 12.15, -1.27
cam.location = (X, Y, z + 1.65); cam.data.clip_end = 5000
balls = []
for dx, m in ((-.55, mat('metal', (.9, .9, .9), 1, .08)), (.55, mat('grey', (.5, .5, .5), 0, .7))):
    bpy.ops.mesh.primitive_uv_sphere_add(radius=.35, segments=48, ring_count=24); bpy.ops.object.shade_smooth()
    o = bpy.context.object; o.data.materials.append(m); balls.append((o, dx))
bpy.ops.object.light_add(type='SUN'); bpy.context.object.name = bpy.context.object.data.name = 'Sun'
sky.build(sc)

files = []
for s in shots:
    name, day, hour, weather = s[:4]
    yaw, pitch, fov = (float(s[i]) if len(s) > i else d for i, d in ((4, 180), (5, 14), (6, 75)))
    st = sky.set_time(sc, int(day) * 1440 + float(hour) * 60, weather)
    a = math.radians(yaw)
    cam.rotation_euler = (math.radians(90 + pitch), 0, -a); cam.data.angle = math.radians(fov)
    for o, dx in balls:
        o.location = (X + 3.4 * math.sin(a) + dx * math.cos(a), Y + 3.4 * math.cos(a) - dx * math.sin(a), z + .9)
        o.hide_render = pitch > 25 or fov < 40
    f = '/tmp/_sky_%s.png' % name; files.append(f)
    sc.render.filepath = f; t = time.time(); bpy.ops.render.render(write_still=True)
    print(name, 'sun_str %.2f' % st['sun_str'], 'horizon', [round(c, 3) for c in st['horizon']], '%.1f s' % (time.time() - t), flush=True)
from PIL import Image, ImageDraw
cols = min(2, len(files)); rows = -(-len(files) // cols)
sheet = Image.new('RGB', (W * cols, H * rows))
for i, f in enumerate(files):
    im = Image.open(f).convert('RGB'); ImageDraw.Draw(im).text((8, 6), ' '.join(shots[i][:4]), fill=(255, 255, 255), stroke_width=2, stroke_fill=(0, 0, 0))
    sheet.paste(im, (W * (i % cols), H * (i // cols)))
sheet.save(out)
