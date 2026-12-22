# Shared helpers for the library asset swap (Kenney models + Kenney-style builds).
# Blender 5.3. Units metres, Z up. Game convention after glTF import: origin bottom-centre,
# items/props front -Y (glTF +z), fixtures front +X (glTF +x, shelf stock faces +x).
import bpy, bmesh, json, math, os
from mathutils import Vector, Matrix

ROOT = r"C:\Users\adamc\OneDrive\Documents\Claude Blender\asset_library"
KEN = os.path.join(ROOT, "kenney")
OUT = os.path.join(ROOT, "out")
SHOTS = json.load(open(os.path.join(ROOT, "ref", "shots.json")))
SIZE = {}
GROUP = {}
for g in ("items", "props", "fixtures"):
    for a in SHOTS[g]:
        x, y, z = a["size_m"]            # glTF x, y(up), z
        SIZE[a["id"]] = Vector((x, z, y))  # Blender x, y, z(up)
        GROUP[a["id"]] = g
OLD = dict(SIZE)
from realref import REF, filename, NEW_GROUP  # real-life size wins where the old game size was off
GROUP.update(NEW_GROUP)
for _k, (_n, _real, _note) in REF.items():
    if _real is not None:
        SIZE[_k] = Vector(_real)


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def meshes(objs=None):
    objs = objs if objs is not None else bpy.context.scene.objects
    return [o for o in objs if o.type == "MESH"]


def bbox(objs):
    for o in objs:
        if o.type == "MESH":
            o.data.update()
    bpy.context.view_layer.update()
    mn = Vector((1e9,) * 3); mx = Vector((-1e9,) * 3)
    for o in objs:
        for c in o.bound_box:
            w = o.matrix_world @ Vector(c)
            mn = Vector(map(min, mn, w)); mx = Vector(map(max, mx, w))
    return mn, mx


def join(objs, name="asset"):
    objs = meshes(objs)
    bpy.ops.object.select_all(action="DESELECT")
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    # bake parent transforms before join
    bpy.ops.object.parent_clear(type="CLEAR_KEEP_TRANSFORM")
    if len(objs) > 1:
        bpy.ops.object.join()
    o = bpy.context.view_layer.objects.active
    o.name = name; o.data.name = name
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    return o


def kenney(pack, model, loc=(0, 0, 0), rot=0.0, scale=1.0):
    """Import one Kenney GLB, return a single joined mesh object (bottom-centre at loc)."""
    before = set(bpy.context.scene.objects)
    bpy.ops.import_scene.gltf(filepath=os.path.join(KEN, pack, model + ".glb"))
    new = [o for o in bpy.context.scene.objects if o not in before]
    names = [x.name for x in new]
    o = join(new, model)
    keep = o.name
    for n in names:
        e = bpy.data.objects.get(n)
        if e is not None and n != keep and e.type != "MESH":
            bpy.data.objects.remove(e, do_unlink=True)
    mn, mx = bbox([o])
    o.data.transform(Matrix.Translation(Vector(((mn.x + mx.x) / -2, (mn.y + mx.y) / -2, -mn.z))))
    o.scale = (scale,) * 3
    o.rotation_mode = "XYZ"  # the glTF importer leaves quaternion mode, which ignores rotation_euler
    o.rotation_euler = (0, 0, math.radians(rot))
    o.location = loc
    bpy.context.view_layer.update()
    return o


def recolor(o, matname, hexcol):
    """Swap one named Kenney material on o for a flat colour (e.g. dead plant leaves)."""
    for i, m in enumerate(o.data.materials):
        if m and m.name.split(".")[0] == matname:
            o.data.materials[i] = mat(matname + "_re", hexcol, 0.8)


# ---------- Kenney-style builder kit ----------
_MATS = {}


def mat(name, hexcol, rough=0.6, metal=0.0, emit=0.0):
    key = (name, hexcol)
    if key in _MATS and _MATS[key].name in bpy.data.materials:
        return _MATS[key]
    m = bpy.data.materials.new(name)
    h = hexcol.lstrip("#")
    srgb = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    lin = [c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4 for c in srgb]
    m.use_nodes = True
    b = m.node_tree.nodes.get("Principled BSDF")
    b.inputs["Base Color"].default_value = (*lin, 1)
    b.inputs["Roughness"].default_value = rough
    b.inputs["Metallic"].default_value = metal
    if emit:
        b.inputs["Emission Color"].default_value = (*lin, 1)
        b.inputs["Emission Strength"].default_value = emit
    m.diffuse_color = (*lin, 1)
    _MATS[key] = m
    return m


# Kenney-like palette (soft, warm, mid-tone)
PAL = dict(
    white="#e9e4da", cream="#f1e3c4", grey="#9a9ea3", dark="#4a4f57", black="#2f3238",
    metal="#b7bcc2", steel="#8d949c", rust="#a8643a", wood="#b9875a", woodDark="#7f5638",
    red="#c8524a", orange="#e08a3c", yellow="#e8c255", green="#6da35a", olive="#7d8a4a",
    blue="#4f86c6", navy="#3c5379", teal="#4fa3a0", purple="#8a6bb0", pink="#e39aa8",
    brown="#8a5d3b", tan="#cfae7e", paper="#efe8d6", cardboard="#c49a62", rubber="#3d3f44",
)


def M(key, rough=0.6, metal=0.0):
    return mat(key, PAL.get(key, key), rough, metal)


def _finish(o, m, bevel=0.0, segs=1, smooth=False, loc=(0, 0, 0), rot=(0, 0, 0)):
    o.data.materials.clear(); o.data.materials.append(m)
    if bevel > 0:
        md = o.modifiers.new("bev", "BEVEL"); md.width = bevel; md.segments = segs
        md.limit_method = "ANGLE"
    if smooth:
        for p in o.data.polygons:
            p.use_smooth = True
    o.location = loc
    o.rotation_euler = [math.radians(a) for a in rot]
    return o


def box(sx, sy, sz, m, loc=(0, 0, 0), rot=(0, 0, 0), bevel=0.004, segs=2, base=True):
    """Box sized sx,sy,sz. base=True: loc is the bottom centre."""
    bpy.ops.mesh.primitive_cube_add(size=1)
    o = bpy.context.active_object
    o.data.transform(Matrix.Diagonal((sx, sy, sz, 1)) @ Matrix.Translation((0, 0, 0.5 if base else 0)))
    return _finish(o, m, min(bevel, min(sx, sy, sz) * 0.3), segs, False, loc, rot)


def cyl(r, h, m, loc=(0, 0, 0), rot=(0, 0, 0), verts=24, bevel=0.003, r2=None, base=True, smooth=True):
    """Cylinder (or cone when r2 given) along Z, loc = bottom centre."""
    if r2 is None:
        bpy.ops.mesh.primitive_cylinder_add(vertices=verts, radius=r, depth=h)
    else:
        bpy.ops.mesh.primitive_cone_add(vertices=verts, radius1=r, radius2=r2, depth=h)
    o = bpy.context.active_object
    if base:
        o.data.transform(Matrix.Translation((0, 0, h / 2)))
    o = _finish(o, m, min(bevel, h * 0.3, r * 0.3), 2, smooth, loc, rot)
    _sharp_caps(o)
    return o


def _sharp_caps(o):
    # keep flat caps flat-shaded while sides stay smooth (Kenney look)
    for p in o.data.polygons:
        if abs(p.normal.z) > 0.9:
            p.use_smooth = False


def sphere(r, m, loc=(0, 0, 0), scale=(1, 1, 1), segs=24, rings=14):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=segs, ring_count=rings, radius=r)
    o = bpy.context.active_object
    o.scale = scale
    return _finish(o, m, 0, 1, True, loc)


def torus(R, r, m, loc=(0, 0, 0), rot=(0, 0, 0), major=24, minor=8):
    bpy.ops.mesh.primitive_torus_add(major_radius=R, minor_radius=r, major_segments=major, minor_segments=minor)
    o = bpy.context.active_object
    return _finish(o, m, 0, 1, True, loc, rot)


def text(s, size, m, loc=(0, 0, 0), rot=(90, 0, 0), depth=0.0015, align="CENTER"):
    """Flat extruded label text, converted to mesh. Default faces -Y (front)."""
    bpy.ops.object.text_add()
    t = bpy.context.active_object
    t.data.body = s; t.data.size = size; t.data.extrude = depth
    t.data.align_x = align; t.data.align_y = "CENTER"
    t.location = loc; t.rotation_euler = [math.radians(a) for a in rot]
    bpy.ops.object.convert(target="MESH")
    t = bpy.context.active_object
    t.data.materials.clear(); t.data.materials.append(m)
    return t


def text_wrap(s, size, m, r, z, depth=0.0012):
    """Label text wrapped around a Z-axis cylinder of radius r, centred on the -Y side at height z."""
    t = text(s, size, m, loc=(0, 0, 0), rot=(0, 0, 0), depth=depth)
    bpy.context.view_layer.update()
    for v in t.data.vertices:
        x, y, zz = v.co  # text lies in XY, extrude along Z
        a = x / r; rr = r + 0.0008 + zz
        v.co = (rr * math.sin(a), -rr * math.cos(a), y + z)
    return t


def lathe(profile, m, verts=32, loc=(0, 0, 0), smooth=True):
    """Revolve a list of (radius, z) points around Z."""
    bm = bmesh.new()
    vs = [bm.verts.new((r, 0, z)) for r, z in profile]
    for a, b in zip(vs, vs[1:]):
        bm.edges.new((a, b))
    bmesh.ops.spin(bm, geom=bm.verts[:] + bm.edges[:], cent=(0, 0, 0), axis=(0, 0, 1),
                   angle=math.tau, steps=verts, use_duplicate=False)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
    me = bpy.data.meshes.new("lathe"); bm.to_mesh(me); bm.free()
    o = bpy.data.objects.new("lathe", me); bpy.context.collection.objects.link(o)
    o.location = loc
    o.data.materials.append(m)
    for p in o.data.polygons:
        p.use_smooth = smooth
    return o


def tube(points, r, m, verts=8):
    """A bent pipe/cable through 3D points (poly curve with bevel), converted to mesh."""
    cu = bpy.data.curves.new("tube", "CURVE"); cu.dimensions = "3D"
    sp = cu.splines.new("POLY"); sp.points.add(len(points) - 1)
    for p, c in zip(sp.points, points):
        p.co = (*c, 1)
    cu.bevel_depth = r; cu.bevel_resolution = max(1, verts // 4 - 1); cu.use_fill_caps = True
    o = bpy.data.objects.new("tube", cu); bpy.context.collection.objects.link(o)
    bpy.context.view_layer.objects.active = o; o.select_set(True)
    bpy.ops.object.convert(target="MESH")
    o = bpy.context.active_object
    o.data.materials.clear(); o.data.materials.append(m)
    for p in o.data.polygons:
        p.use_smooth = True
    return o


def bend_curve(points, smooth_n=6):
    """Catmull-Rom style resample for smoother tubes."""
    out = []
    P = [Vector(p) for p in points]
    for i in range(len(P) - 1):
        p0 = P[i - 1] if i > 0 else P[i]; p1 = P[i]; p2 = P[i + 1]; p3 = P[i + 2] if i + 2 < len(P) else P[i + 1]
        for k in range(smooth_n):
            t = k / smooth_n; t2 = t * t; t3 = t2 * t
            out.append(tuple(0.5 * ((2 * p1) + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (-p0 + 3 * p1 - 3 * p2 + p3) * t3)))
    out.append(tuple(P[-1]))
    return out


# ---------- finish, fit, export ----------
def finalize(aid, fit="uniform", rot=None, objs=None):
    """Join everything, rotate to game facing, fit to the old asset's size, origin bottom-centre."""
    objs = meshes(objs)
    for o in objs:
        bpy.context.view_layer.objects.active = o
        for md in list(o.modifiers):
            bpy.ops.object.modifier_apply(modifier=md.name)
    o = join(objs, aid)
    if rot is None:
        rot = 90 if GROUP.get(aid) == "fixtures" else 0
    t = SIZE.get(aid)
    if isinstance(rot, (tuple, list)):  # lay the model down: (x, y, z) degrees
        from mathutils import Euler
        o.data.transform(Euler([math.radians(a) for a in rot]).to_matrix().to_4x4())
        rot = 0
    if fit == "exact" and t is not None:
        # pick the quarter turn that stretches the model least (keeps proportions)
        mn, mx = bbox([o]); d0 = mx - mn
        def cost(r):
            dx, dy = (d0.x, d0.y) if r % 180 == 0 else (d0.y, d0.x)
            return sum(abs(math.log(a / b)) for a, b in ((t.x, dx), (t.y, dy), (t.z, d0.z)))
        rot = min((rot, rot + 90), key=cost)
    if rot:
        o.data.transform(Matrix.Rotation(math.radians(rot), 4, "Z"))
    mn, mx = bbox([o]); d = mx - mn
    if t is not None and fit:
        if fit == "exact":
            s = Vector((t.x / d.x, t.y / d.y, t.z / d.z))
        elif fit == "height":
            s = Vector((t.z / d.z,) * 3)
        elif fit == "none":
            s = Vector((1, 1, 1))
        else:  # uniform: match the largest dimension
            k = max(t) / max(d); s = Vector((k, k, k))
        o.data.transform(Matrix.Diagonal((*s, 1)))
    mn, mx = bbox([o])
    o.data.transform(Matrix.Translation(Vector(((mn.x + mx.x) / -2, (mn.y + mx.y) / -2, -mn.z))))
    o.location = (0, 0, 0)
    # merge duplicate materials (same name stem) to keep draw calls low
    return o


def export(o, aid):
    g = GROUP.get(aid, "items")
    d = os.path.join(OUT, g); os.makedirs(d, exist_ok=True)
    name, real, note = REF[aid]
    o.name = name; o.data.name = name
    bpy.ops.object.select_all(action="DESELECT"); o.select_set(True)
    fn = filename(aid)
    p = os.path.join(d, fn + ".glb")
    bpy.ops.export_scene.gltf(filepath=p, export_format="GLB", use_selection=True, export_apply=True,
                              export_yup=True, export_materials="EXPORT",
                              export_image_format="JPEG", export_image_quality=90, export_extras=True)
    mn, mx = bbox([o])
    tris = sum(len(pl.vertices) - 2 for pl in o.data.polygons)
    return dict(id=aid, name=name, group=g, file=f"{g}/{fn}.glb", size_m=[round(v, 3) for v in (mx - mn)],
                old_size_m=[round(v, 3) for v in OLD.get(aid, Vector((0, 0, 0)))],
                real_size_m=[round(v, 3) for v in real] if real else None, real_note=note, tris=tris,
                mats=len(o.data.materials))
