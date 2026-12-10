# Contact sheet: grid of PNGs with captions.  blender -b -P sheet.py -- out.png cols img1 img2 ...
import bpy, sys, os, math
a = sys.argv[sys.argv.index("--") + 1:]
out, cols, imgs = a[0], int(a[1]), a[2:]
if len(imgs) == 1 and imgs[0].endswith(".txt"):
    imgs = [l.strip() for l in open(imgs[0]) if l.strip()]
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
rows = math.ceil(len(imgs) / cols)
cell = 1.0
for i, p in enumerate(imgs):
    r, c = divmod(i, cols)
    x, y = c * cell, -r * (cell + 0.12)
    bpy.ops.mesh.primitive_plane_add(size=cell * 0.98, location=(x, y, 0))
    pl = bpy.context.active_object
    m = bpy.data.materials.new("m"); m.use_nodes = True
    nt = m.node_tree; nt.nodes.clear()
    tex = nt.nodes.new("ShaderNodeTexImage"); tex.image = bpy.data.images.load(p)
    em = nt.nodes.new("ShaderNodeEmission"); o = nt.nodes.new("ShaderNodeOutputMaterial")
    nt.links.new(tex.outputs[0], em.inputs[0]); nt.links.new(em.outputs[0], o.inputs[0])
    pl.data.materials.append(m)
    bpy.ops.object.text_add(location=(x, y - cell * 0.55, 0.01))
    t = bpy.context.active_object
    t.data.body = os.path.basename(os.path.dirname(p))[:1] + ":" + os.path.splitext(os.path.basename(p))[0]
    t.data.size = 0.08; t.data.align_x = "CENTER"
    tm = bpy.data.materials.new("t"); tm.use_nodes = True
    tm.node_tree.nodes["Principled BSDF"].inputs["Emission Color"].default_value = (1, 1, 1, 1)
    tm.node_tree.nodes["Principled BSDF"].inputs["Emission Strength"].default_value = 1
    t.data.materials.append(tm)
cam_d = bpy.data.cameras.new("c"); cam_d.type = "ORTHO"
W, H = cols * cell, rows * (cell + 0.12)
cam_d.ortho_scale = max(W, H)
cam = bpy.data.objects.new("c", cam_d); sc.collection.objects.link(cam); sc.camera = cam
cam.location = ((cols - 1) * cell / 2, -(rows - 1) * (cell + 0.12) / 2 - 0.05, 5)
sc.render.engine = "BLENDER_EEVEE"
sc.view_settings.view_transform = "Standard"
px = 220
sc.render.resolution_x = int(cols * px); sc.render.resolution_y = int(rows * px * 1.12)
cam_d.sensor_fit = "AUTO"
w = bpy.data.worlds.new("w"); sc.world = w; w.use_nodes = True
w.node_tree.nodes["Background"].inputs[0].default_value = (0.05, 0.05, 0.06, 1)
sc.render.filepath = out
bpy.ops.render.render(write_still=True)
