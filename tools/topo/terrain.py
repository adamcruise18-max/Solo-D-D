# Terrain meshes for Blender from the game-grid elevation files (tools/topo/build-topo.py).
#   python tools/topo/terrain.py TOPO_DIR OUT.blend [--home-step 2] [--wide-step 50] [--preview out.png]
# Collections:
#   Terrain 6 km  - one mesh per 256 m street cell (cell_<cx>_<cz>), 2 m grid, from the 1 m lidar
#   Terrain 15 mi - one mesh of the whole play area, 50 m grid, from the 10 m DEM
# Blender is Z-up: Blender x = game x (east), Blender y = -game z (north), Blender z = height
# MINUS the home ground height, so home is at z 0 like the flat streets (the shift is stored
# on the scene as terrain_zero_m). Material colours the ground by height.
import bpy, bmesh, json, math, os, sys
import numpy as np
import rasterio

argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else sys.argv[1:]
TOPO, OUT = argv[0], argv[1]
opt = lambda k, d: argv[argv.index(k) + 1] if k in argv else d
HSTEP, WSTEP, PREVIEW = int(opt('--home-step', 2)), int(opt('--wide-step', 50)), opt('--preview', None)

home = rasterio.open(os.path.join(TOPO, 'aloha-6km-1m.tif')).read(1)
wide = rasterio.open(os.path.join(TOPO, 'portland-15mi-10m.tif')).read(1)
HALF_H = (home.shape[0] - 1) // 2  # metres (1 m spacing)
ZERO = float(home[HALF_H, HALF_H])

bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
sc['terrain_zero_m'] = ZERO

def material():
    m = bpy.data.materials.new('Terrain'); m.use_nodes = True; nt = m.node_tree
    bsdf = nt.nodes['Principled BSDF']; bsdf.inputs['Roughness'].default_value = 0.95
    geo = nt.nodes.new('ShaderNodeNewGeometry'); sep = nt.nodes.new('ShaderNodeSeparateXYZ')
    mr = nt.nodes.new('ShaderNodeMapRange'); mr.inputs['From Min'].default_value = -60; mr.inputs['From Max'].default_value = 400
    ramp = nt.nodes.new('ShaderNodeValToRGB'); el = ramp.color_ramp.elements
    el[0].position, el[0].color = 0.0, (0.20, 0.30, 0.42, 1)    # river level
    el[1].position, el[1].color = 1.0, (0.90, 0.90, 0.88, 1)    # high hills
    for p, c in ((0.14, (0.33, 0.45, 0.25, 1)), (0.35, (0.42, 0.50, 0.28, 1)), (0.65, (0.45, 0.40, 0.28, 1))):
        e = el.new(p); e.color = c
    nt.links.new(geo.outputs['Position'], sep.inputs[0]); nt.links.new(sep.outputs['Z'], mr.inputs['Value'])
    nt.links.new(mr.outputs['Result'], ramp.inputs['Fac']); nt.links.new(ramp.outputs['Color'], bsdf.inputs['Base Color'])
    return m
MAT = material()

def grid_mesh(name, heights, x0, ynorth0, step, coll):
    # heights[r, c]: row r goes south. Vertex (r, c) at x = x0 + c*step, y = ynorth0 - r*step
    R, C = heights.shape
    xs = x0 + np.arange(C) * step; ys = ynorth0 - np.arange(R) * step
    X, Y = np.meshgrid(xs, ys)
    verts = np.stack([X, Y, heights - ZERO], -1).reshape(-1, 3).astype(np.float32)
    idx = np.arange(R * C).reshape(R, C)
    a, b, c, d = idx[:-1, :-1], idx[:-1, 1:], idx[1:, 1:], idx[1:, :-1]
    quads = np.stack([d, c, b, a], -1).reshape(-1, 4)  # counter-clockwise seen from above
    me = bpy.data.meshes.new(name)
    me.vertices.add(len(verts)); me.vertices.foreach_set('co', verts.ravel())
    me.loops.add(quads.size); me.loops.foreach_set('vertex_index', quads.ravel().astype(np.int32))
    me.polygons.add(len(quads)); me.polygons.foreach_set('loop_start', np.arange(0, quads.size, 4, dtype=np.int32))
    me.polygons.foreach_set('loop_total', np.full(len(quads), 4, np.int32))
    me.update(); me.validate()
    me.polygons.foreach_set('use_smooth', np.ones(len(quads), bool))
    me.materials.append(MAT)
    ob = bpy.data.objects.new(name, me); coll.objects.link(ob)
    return ob

ch = bpy.data.collections.new('Terrain 6 km'); sc.collection.children.link(ch)
for cz in range(-12, 12):
    for cx in range(-12, 12):
        r0, c0 = cz * 256 + HALF_H, cx * 256 + HALF_H
        h = home[r0:r0 + 257:HSTEP, c0:c0 + 257:HSTEP]
        grid_mesh(f'terrain_{cx}_{cz}', h, cx * 256, -cz * 256, HSTEP, ch)
cw = bpy.data.collections.new('Terrain 15 mi'); sc.collection.children.link(cw)
k = WSTEP // 10; hw = (wide.shape[0] - 1) // 2 * 10
w = wide[::k, ::k]
ow = grid_mesh('terrain_15mi', w, -hw, hw, WSTEP, cw)
cw.hide_render = True; bpy.context.view_layer.layer_collection.children['Terrain 15 mi'].hide_viewport = True
bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath(OUT), compress=True)
print('saved', OUT, 'zero', round(ZERO, 2), 'cells', len(ch.objects), 'wide verts', w.size, flush=True)

if PREVIEW:
    cw.hide_render = False; ch.hide_render = True
    cam = bpy.data.objects.new('Cam', bpy.data.cameras.new('Cam')); sc.collection.objects.link(cam); sc.camera = cam
    cam.location = (14000, -30000, 16000); cam.rotation_euler = (math.radians(58), 0, math.radians(22)); cam.data.clip_end = 200000; cam.data.lens = 30
    sun = bpy.data.objects.new('Sun', bpy.data.lights.new('Sun', 'SUN')); sun.data.energy = 3.5
    sun.rotation_euler = (math.radians(55), 0, math.radians(-40)); sc.collection.objects.link(sun)
    ow.scale.z = 3  # 3x height so hills read in a picture of 50 km
    sc.world = bpy.data.worlds.new('W'); sc.world.use_nodes = True
    sc.world.node_tree.nodes['Background'].inputs['Color'].default_value = (0.65, 0.75, 0.85, 1)
    sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.cycles.samples = 16
    sc.render.resolution_x, sc.render.resolution_y = 1280, 720; sc.render.filepath = os.path.abspath(PREVIEW)
    bpy.ops.render.render(write_still=True); print('preview', PREVIEW)
