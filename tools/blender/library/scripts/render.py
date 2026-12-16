# One review picture per asset: 3/4 view from the front-left, soft light, light grey floor.
import bpy, math, os
from mathutils import Vector
from lib import bbox, OUT


def setup_scene(size=512):
    sc = bpy.context.scene
    for eng in ("BLENDER_EEVEE", "BLENDER_EEVEE_NEXT"):
        try:
            sc.render.engine = eng; break
        except TypeError:
            continue
    sc.render.resolution_x = sc.render.resolution_y = size
    sc.render.film_transparent = False
    sc.view_settings.view_transform = "AgX"
    sc.view_settings.look = "AgX - Medium High Contrast"
    w = bpy.data.worlds.new("w"); sc.world = w; w.use_nodes = True
    bg = w.node_tree.nodes["Background"]; bg.inputs[0].default_value = (0.78, 0.79, 0.82, 1); bg.inputs[1].default_value = 0.45
    try:
        sc.eevee.use_shadows = True
    except AttributeError:
        pass


def shoot(o, path, front=(0, -1, 0), az=35, el=28):
    sc = bpy.context.scene
    mn, mx = bbox([o]); c = (mn + mx) / 2; d = mx - mn; r = max(d.length / 2, 0.02)
    # floor
    bpy.ops.mesh.primitive_plane_add(size=max(r * 30, 2), location=(c.x, c.y, mn.z))
    fl = bpy.context.active_object
    m = bpy.data.materials.new("floor"); m.use_nodes = True
    m.node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value = (0.7, 0.7, 0.71, 1)
    m.node_tree.nodes["Principled BSDF"].inputs["Roughness"].default_value = 0.9
    fl.data.materials.append(m)
    # camera: front direction rotated 35 deg toward the left, 28 deg up
    f = Vector(front).normalized()
    side = Vector((-f.y, f.x, 0))
    dirv = (f * math.cos(math.radians(az)) - side * math.sin(math.radians(az)))
    dirv = Vector((dirv.x * math.cos(math.radians(el)), dirv.y * math.cos(math.radians(el)), math.sin(math.radians(el))))
    cam_d = bpy.data.cameras.new("cam"); cam_d.lens = 50
    cam = bpy.data.objects.new("cam", cam_d); sc.collection.objects.link(cam); sc.camera = cam
    dist = r / math.tan(math.radians(36) / 2) * 1.12
    cam.location = c + dirv * dist
    cam.rotation_euler = (c - cam.location).to_track_quat("-Z", "Y").to_euler()
    cam_d.clip_start = dist / 100; cam_d.clip_end = dist * 10
    # lights: key sun + fill area
    sun = bpy.data.lights.new("sun", "SUN"); sun.energy = 2.2; sun.angle = math.radians(8)
    so = bpy.data.objects.new("sun", sun); sc.collection.objects.link(so)
    so.rotation_euler = (math.radians(40), 0, math.radians(-30) + math.atan2(f.x, -f.y))
    fill = bpy.data.lights.new("fill", "AREA"); fill.energy = 40 * r * r * 4 + 2; fill.size = r * 4
    fo = bpy.data.objects.new("fill", fill); sc.collection.objects.link(fo)
    fo.location = c + Vector((-dirv.y, dirv.x, 0.6)).normalized() * dist
    fo.rotation_euler = (c - fo.location).to_track_quat("-Z", "Y").to_euler()
    sc.render.filepath = path
    bpy.ops.render.render(write_still=True)
    for x in (fl, cam, so, fo):
        bpy.data.objects.remove(x, do_unlink=True)


# Game-style views (survival-game conventions): inspect = 3/4 front, label toward you;
# icon = high top-down view like an inventory slot; side = low profile view of the silhouette.
VIEWS = {"inspect": (35, 28), "icon": (20, 70), "side": (90, 6)}


def shoot_views(o, base, front):
    mn, mx = bbox([o]); d = mx - mn
    f = Vector(front).normalized()
    # width seen from the front vs from the side; long items (rifle, rod, knife) show their profile from the front
    w_front = abs(d.x * f.y) + abs(d.y * f.x)
    w_side = abs(d.x * f.x) + abs(d.y * f.y)
    for k, (az, el) in VIEWS.items():
        if k == "side" and w_front > w_side * 1.3:
            az = 0
        shoot(o, base + "_" + k + ".png", front, az, el)
