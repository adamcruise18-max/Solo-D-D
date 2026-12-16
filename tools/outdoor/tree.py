"""Make a stylized Douglas fir (Aloha's most common big tree) and render it.

    python tools/outdoor/tree.py OUT.png [--size 900] [--samples 48] [--seed 7] [--glb OUT.glb]

Style: warm soft-3D cartoon (art/art-direction-brief.md). Tiers are soft rounded
cones, not single needles. No textures: flat colors with a little vertex-color
variation, so the tree reads well at 5 to 60 m.
"""
import math, random, sys
import bpy
from mathutils import Vector


def arg(name, default):
    a = sys.argv
    return type(default)(a[a.index(name) + 1]) if name in a else default


def mat(name, rgb, rough=0.8):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*rgb, 1)
    b.inputs['Roughness'].default_value = rough
    return m


def smooth(ob, levels=2):
    mod = ob.modifiers.new('sub', 'SUBSURF')
    mod.levels = mod.render_levels = levels
    for p in ob.data.polygons:
        p.use_smooth = True


def cone(r1, r2, h, z, verts, mat_, rnd, name):
    bpy.ops.mesh.primitive_cone_add(vertices=verts, radius1=r1, radius2=r2, depth=h,
                                    location=(rnd.uniform(-.06, .06), rnd.uniform(-.06, .06), z + h / 2))
    ob = bpy.context.object
    ob.name = name
    ob.rotation_euler.z = rnd.uniform(0, math.pi)
    # Droop the rim a little and wobble it, so each tier looks like soft branches.
    for v in ob.data.vertices:
        if v.co.z < 0 and Vector((v.co.x, v.co.y)).length > r1 * .5:
            k = rnd.uniform(.85, 1.12)
            v.co.x *= k
            v.co.y *= k
            v.co.z -= rnd.uniform(.05, .30) * r1
    ob.data.materials.append(mat_)
    smooth(ob, 1)
    return ob


def build(seed=7):
    rnd = random.Random(seed)
    for o in list(bpy.data.objects):
        bpy.data.objects.remove(o)
    bark = mat('bark', (0.22, 0.10, 0.05), .9)
    greens = [mat('fir_a', (0.03, 0.16, 0.06)), mat('fir_b', (0.05, 0.21, 0.07)),
              mat('fir_c', (0.08, 0.26, 0.09))]
    # Trunk: 0.5 m wide at the base, to 14 m.
    bpy.ops.mesh.primitive_cone_add(vertices=12, radius1=.28, radius2=.06, depth=14, location=(0, 0, 7))
    t = bpy.context.object
    t.name = 'trunk'
    t.data.materials.append(bark)
    for p_ in t.data.polygons: p_.use_smooth = True
    # Tiers from 2.2 m up; wide at the bottom, narrow at the top (fir shape).
    n, top, base = 11, 16.0, 1.6
    for i in range(n):
        f = i / (n - 1)
        z = base + f * (top - base - 2.0)
        r = 3.6 * (1 - f) ** 1.15 + .5
        h = 2.4 - 1.0 * f
        cone(r, r * .30, h, z, 14, greens[i % 3], rnd, f'tier{i}')
    cone(.55, .02, 1.8, top - 1.9, 8, greens[2], rnd, 'tip')
    tree = [o for o in bpy.data.objects if o.type == 'MESH']
    # Ground: wet winter grass disc with a dark soil ring.
    bpy.ops.mesh.primitive_circle_add(vertices=48, radius=12, fill_type='NGON')
    g = bpy.context.object
    g.data.materials.append(mat('grass', (0.10, 0.20, 0.05), .9))
    bpy.ops.mesh.primitive_circle_add(vertices=32, radius=1.6, fill_type='NGON', location=(0, 0, .01))
    bpy.context.object.data.materials.append(mat('soil', (0.18, 0.12, 0.08), .95))
    return tree


def scene(size, samples):
    sc = bpy.context.scene
    sc.render.engine = 'CYCLES'
    sc.cycles.device = 'CPU'
    sc.cycles.samples = samples
    sc.render.resolution_x = size
    sc.render.resolution_y = int(size * 1.25)
    sc.view_settings.view_transform = 'Standard'
    w = bpy.data.worlds.new('sky') if not sc.world else sc.world
    sc.world = w
    w.use_nodes = True
    bg = w.node_tree.nodes['Background']
    bg.inputs['Color'].default_value = (0.55, 0.65, 0.78, 1)  # soft overcast Portland sky
    bg.inputs['Strength'].default_value = 0.9
    bpy.ops.object.light_add(type='SUN', rotation=(math.radians(50), 0, math.radians(35)))
    sun = bpy.context.object.data
    sun.energy = 3.0
    sun.color = (1.0, 0.93, 0.82)
    sun.angle = math.radians(8)  # soft shadows
    bpy.ops.object.camera_add(location=(17, -21, 5.5))
    cam = bpy.context.object
    d = Vector((0, 0, 7.5)) - cam.location
    cam.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler()
    cam.data.lens = 40
    sc.camera = cam


if __name__ == '__main__':
    out = sys.argv[1]
    tree = build(arg('--seed', 7))
    scene(arg('--size', 900), arg('--samples', 48))
    bpy.context.scene.render.filepath = out
    bpy.ops.render.render(write_still=True)
    glb = arg('--glb', '')
    if glb:
        bpy.ops.object.select_all(action='DESELECT')
        for o in tree:
            o.select_set(True)
        bpy.ops.export_scene.gltf(filepath=glb, use_selection=True, export_apply=True)
    print('wrote', out)
