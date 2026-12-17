# Lighting check for the PBR pass: one row of exported GLBs under five lights
# (noon sun, overcast, sunset, night with one lamp, room light).
#   blender -b --factory-startup -P lighting.py -- out.png a.glb b.glb ...
import sys, os, math
import bpy
from mathutils import Vector

args = sys.argv[sys.argv.index("--") + 1:]
out, files = args[0], args[1:]

SETUPS = {
    "noon_sun":  dict(sun=(4.0, 55, (1.0, 0.97, 0.92)), world=((0.55, 0.65, 0.8), 0.8)),
    "overcast":  dict(sun=None, world=((0.75, 0.77, 0.8), 1.4)),
    "sunset":    dict(sun=(3.0, 6, (1.0, 0.6, 0.35)), world=((0.6, 0.45, 0.4), 0.35)),
    "night":     dict(sun=None, world=((0.08, 0.1, 0.18), 0.15), lamp=(60, (1.0, 0.8, 0.55))),
    "room":      dict(sun=None, world=((0.5, 0.45, 0.4), 0.25), area=(250, (1.0, 0.88, 0.72))),
}


def load_row():
    x = 0.0
    objs = []
    for f in files:
        before = set(bpy.context.scene.objects)
        bpy.ops.import_scene.gltf(filepath=f)
        new = [o for o in bpy.context.scene.objects if o not in before and o.type == "MESH"]
        mn = Vector((min(min((o.matrix_world @ Vector(c)).x for c in o.bound_box) for o in new), 0, 0))
        mx = max(max((o.matrix_world @ Vector(c)).x for c in o.bound_box) for o in new)
        h = max(max((o.matrix_world @ Vector(c)).z for c in o.bound_box) for o in new)
        k = 0.5 / max(h, mx - mn.x, 0.05)  # show every asset at a similar size
        for o in [o for o in bpy.context.scene.objects if o not in before and o.parent is None]:
            o.scale = [s * k for s in o.scale]
            o.location.x += x - mn.x * k
        x += (mx - mn.x) * k + 0.15
        objs += new
    return x


def main():
    sc = bpy.context.scene
    for o in list(sc.objects):
        bpy.data.objects.remove(o, do_unlink=True)
    width = load_row()
    sc.render.engine = "BLENDER_EEVEE"
    sc.render.resolution_x, sc.render.resolution_y = 1600, 420
    sc.view_settings.view_transform = "AgX"
    bpy.ops.mesh.primitive_plane_add(size=50, location=(width / 2, 0, 0))
    fl = bpy.context.active_object
    m = bpy.data.materials.new("floor"); m.use_nodes = True
    m.node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value = (0.35, 0.33, 0.3, 1)
    fl.data.materials.append(m)
    cam = bpy.data.objects.new("cam", bpy.data.cameras.new("cam")); sc.collection.objects.link(cam); sc.camera = cam
    cam.data.type = "ORTHO"; cam.data.ortho_scale = width + 0.2
    cam.location = (width / 2, -6, 0.3 + 6 * math.tan(math.radians(15))); cam.rotation_euler = (math.radians(75), 0, 0)
    w = bpy.data.worlds.new("w"); sc.world = w; w.use_nodes = True
    bg = w.node_tree.nodes["Background"]
    rows = []
    for name, s in SETUPS.items():
        bg.inputs[0].default_value = (*s["world"][0], 1); bg.inputs[1].default_value = s["world"][1]
        lights = []
        if s.get("sun"):
            e, el, col = s["sun"]
            l = bpy.data.objects.new("sun", bpy.data.lights.new("sun", "SUN")); sc.collection.objects.link(l)
            l.data.energy = e; l.data.color = col; l.rotation_euler = (math.radians(90 - el), 0, math.radians(-35))
            lights.append(l)
        if s.get("lamp"):
            e, col = s["lamp"]
            l = bpy.data.objects.new("lamp", bpy.data.lights.new("lamp", "POINT")); sc.collection.objects.link(l)
            l.data.energy = e; l.data.color = col; l.location = (width * 0.3, -0.8, 1.0)
            lights.append(l)
        if s.get("area"):
            e, col = s["area"]
            l = bpy.data.objects.new("area", bpy.data.lights.new("area", "AREA")); sc.collection.objects.link(l)
            l.data.energy = e; l.data.color = col; l.data.size = width; l.location = (width / 2, -1.0, 2.2)
            l.rotation_euler = (math.radians(30), 0, 0)
            lights.append(l)
        p = out.replace(".png", f"_{name}.png")
        sc.render.filepath = p
        bpy.ops.render.render(write_still=True)
        rows.append(p)
        for l in lights:
            bpy.data.objects.remove(l, do_unlink=True)
    print("ROWS", rows)


main()
