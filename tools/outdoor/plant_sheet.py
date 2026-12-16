"""QA picture: every plant species in a row, with a 1.8 m person-height post for scale.

    python tools/outdoor/plant_sheet.py OUT.png [--size 1800] [--samples 32]
"""
import math, os, sys
import bpy
from mathutils import Vector

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import plants  # noqa: E402


def arg(name, default):
    a = sys.argv
    return type(default)(a[a.index(name) + 1]) if name in a else default


def main():
    out = sys.argv[1]
    for o in list(bpy.data.objects):
        bpy.data.objects.remove(o)
    x = 0.0
    order = ['douglas_fir', 'western_red_cedar', 'bigleaf_maple', 'red_maple', 'paper_birch',
             'flowering_cherry', 'japanese_maple', 'arborvitae', 'laurel', 'rhododendron', 'boxwood', 'juniper']
    for sp in order:
        h = plants.DEFAULT_H[sp]
        w = max(1.6, h * (.5 if sp in ('douglas_fir', 'western_red_cedar') else .6 if sp in plants.BARE else .5))
        x += w / 2
        ob = plants.make(sp, h, 1)
        ob.location.x = x
        x += w / 2 + 1.0
    bpy.ops.mesh.primitive_cylinder_add(radius=.08, depth=1.8, location=(-1.5, 0, .9))
    g = bpy.data.materials.new('ground')
    g.use_nodes = True
    g.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (.06, .09, .03, 1)
    bpy.ops.mesh.primitive_plane_add(size=1, location=(x / 2, 0, 0))
    pl = bpy.context.object
    pl.scale = (x + 20, 40, 1)
    pl.data.materials.append(g)
    sc = bpy.context.scene
    sc.render.engine = 'CYCLES'
    sc.cycles.device = 'CPU'
    sc.cycles.samples = arg('--samples', 32)
    size = arg('--size', 1800)
    sc.render.resolution_x, sc.render.resolution_y = size, int(size * .42)
    sc.view_settings.view_transform = 'AgX'
    sc.world = sc.world or bpy.data.worlds.new('w')
    sc.world.use_nodes = True
    bg = sc.world.node_tree.nodes['Background']
    bg.inputs['Color'].default_value = (.55, .62, .72, 1)
    bg.inputs['Strength'].default_value = 1.2
    bpy.ops.object.light_add(type='SUN', rotation=(math.radians(50), 0, math.radians(-30)))
    bpy.context.object.data.energy = 2.5
    bpy.ops.object.camera_add(location=(x / 2, -x * .95, 6))
    cam = bpy.context.object
    cam.rotation_euler = (Vector((x / 2, 0, 8)) - cam.location).to_track_quat('-Z', 'Y').to_euler()
    cam.data.lens = 35
    sc.camera = cam
    sc.render.filepath = out
    bpy.ops.render.render(write_still=True)
    print('wrote', out)


if __name__ == '__main__':
    main()
