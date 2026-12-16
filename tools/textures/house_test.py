"""Test render: one Aloha ranch house, yard and street with the texture library.

    python tools/textures/house_test.py TEX_ROOT OUT.png [--size 1200] [--samples 64] [--paint sage]

TEX_ROOT/<key>/<AssetId>/ as in /mnt/project-files/blender/textures/toon/.
Textures use box projection in object space, so 1 texture tile = 1 m (scale per material).
The picks below are the defaults for houses; change PICKS to try others.
"""
import math, os, sys
import bpy

sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..', 'outdoor'))
import tree  # noqa: E402  (Douglas fir from tools/outdoor/tree.py)

PICKS = {  # key: (asset id, tile size in m, tint RGB or None)
    'siding': ('siding_lap_vinyl/VinylLap_LL', 1.0, None),
    'brick': ('brick_veneer/Bricks101', 1.2, None),
    'roof': ('roof_comp/CompShingle_LL', 1.0, None),
    'garage': ('garage_door/GarageDoor_LL', None, (0.92, 0.90, 0.85)),
    'door': ('door_wood/DoorPanel_LL', None, (0.45, 0.10, 0.08)),
    'found': ('concrete_found/Concrete046', 1.5, None),
    'drive': ('concrete_sidewalk/Concrete047A', 2.0, None),
    'walk': ('concrete_sidewalk/Concrete047A', 1.5, None),
    'road': ('asphalt_road/Road012B', 3.0, None),
    'lawn': ('grass_winter/Grass004', 1.5, None),
    'mulch': ('bark_mulch/WoodChips003', 1.0, None),
    'curb': ('concrete_found/Concrete030', 1.0, None),
}
GROUND = {'lawn', 'mulch', 'drive', 'walk', 'road', 'curb'}  # flat ground only
PAINT = {'sage': (0.42, 0.52, 0.40), 'blue': (0.40, 0.50, 0.62), 'tan': (0.72, 0.62, 0.46),
         'white': (0.90, 0.89, 0.85)}


def arg(name, default):
    a = sys.argv
    return type(default)(a[a.index(name) + 1]) if name in a else default


def find(d, tag):
    for f in os.listdir(d):
        if tag in f.lower():
            return os.path.join(d, f)
    return None


def tex_mat(name, d, tile, tint=None, rough_min=0.0):
    """Material from one set folder. tile=None uses the mesh UVs (one door = one tile)."""
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    b = nt.nodes['Principled BSDF']
    vec = None
    if tile:
        tc = nt.nodes.new('ShaderNodeTexCoord')
        mp = nt.nodes.new('ShaderNodeMapping')
        mp.inputs['Scale'].default_value = (1 / tile,) * 3
        nt.links.new(tc.outputs['Object'], mp.inputs['Vector'])
        vec = mp.outputs['Vector']

    def tex(tag, color):
        p = find(d, tag)
        if not p:
            return None
        n = nt.nodes.new('ShaderNodeTexImage')
        n.image = bpy.data.images.load(p, check_existing=True)
        n.image.colorspace_settings.name = 'sRGB' if color else 'Non-Color'
        if tile:
            n.projection = 'BOX'
            n.projection_blend = 0.2
            nt.links.new(vec, n.inputs['Vector'])
        return n

    c = tex('_color', True)
    if c:
        out = c.outputs['Color']
        if tint:
            mix = nt.nodes.new('ShaderNodeMix')
            mix.data_type = 'RGBA'
            mix.blend_type = 'MULTIPLY'
            mix.inputs['Factor'].default_value = 1
            nt.links.new(out, mix.inputs['A'])
            mix.inputs['B'].default_value = (*tint, 1)
            out = mix.outputs['Result']
        nt.links.new(out, b.inputs['Base Color'])
    r = tex('_roughness', False)
    if r:
        mx = nt.nodes.new('ShaderNodeMath')
        mx.operation = 'MAXIMUM'
        mx.inputs[1].default_value = rough_min
        nt.links.new(r.outputs['Color'], mx.inputs[0])
        nt.links.new(mx.outputs['Value'], b.inputs['Roughness'])
    n = tex('_normalgl', False)
    if n:
        nm = nt.nodes.new('ShaderNodeNormalMap')
        nt.links.new(n.outputs['Color'], nm.inputs['Color'])
        nt.links.new(nm.outputs['Normal'], b.inputs['Normal'])
    return m


def flat(name, rgb, rough=.6, metal=0.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*rgb, 1)
    b.inputs['Roughness'].default_value = rough
    b.inputs['Metallic'].default_value = metal
    return m


def box(name, loc, dim, mat):
    bpy.ops.mesh.primitive_cube_add(location=loc)
    o = bpy.context.object
    o.name = name
    o.scale = (dim[0] / 2, dim[1] / 2, dim[2] / 2)
    bpy.ops.object.transform_apply(scale=True)  # object coords in meters for box mapping
    o.data.materials.append(mat)
    return o


def plane_xy(name, x0, y0, x1, y1, z, mat):
    bpy.ops.mesh.primitive_plane_add(location=((x0 + x1) / 2, (y0 + y1) / 2, z))
    o = bpy.context.object
    o.name = name
    o.scale = ((x1 - x0) / 2, (y1 - y0) / 2, 1)
    bpy.ops.object.transform_apply(scale=True, location=False)
    o.data.materials.append(mat)
    return o


def facade(name, loc, w, h, mat, rot_z=0.0):
    """Vertical quad with 0..1 UVs (door or garage face)."""
    bpy.ops.mesh.primitive_plane_add(location=loc, rotation=(math.pi / 2, 0, rot_z))
    o = bpy.context.object
    o.name = name
    o.scale = (w / 2, h / 2, 1)
    o.data.materials.append(mat)
    return o


def gable_roof(name, x0, x1, y0, y1, z, rise, over, mat):
    """Ridge along x. Two slabs, 0.15 m thick, with overhang."""
    mesh = bpy.data.meshes.new(name)
    xa, xb = x0 - over, x1 + over
    ya, yb = y0 - over, y1 + over
    yc = (y0 + y1) / 2
    zr = z + rise
    k = rise / ((y1 - y0) / 2)
    ze = z - over * k
    t = .15
    v = [(xa, ya, ze), (xb, ya, ze), (xb, yc, zr), (xa, yc, zr),
         (xa, yb, ze), (xb, yb, ze),
         (xa, ya, ze - t), (xb, ya, ze - t), (xb, yc, zr - t), (xa, yc, zr - t),
         (xa, yb, ze - t), (xb, yb, ze - t)]
    f = [(0, 1, 2, 3), (3, 2, 5, 4), (9, 8, 7, 6), (10, 11, 8, 9),
         (0, 6, 7, 1), (4, 5, 11, 10), (0, 3, 9, 6), (3, 4, 10, 9), (1, 7, 8, 2), (2, 8, 11, 5)]
    mesh.from_pydata(v, [], f)
    o = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(o)
    o.data.materials.append(mat)
    # Gable end walls (triangles) in siding.
    return o


def gable_ends(name, x0, x1, y0, y1, z, rise, mat):
    mesh = bpy.data.meshes.new(name)
    yc = (y0 + y1) / 2
    v = [(x0, y0, z), (x0, y1, z), (x0, yc, z + rise), (x1, y0, z), (x1, y1, z), (x1, yc, z + rise)]
    mesh.from_pydata(v, [], [(0, 1, 2), (3, 5, 4)])
    o = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(o)
    o.data.materials.append(mat)
    return o


def build_house(root, paint):
    M = {}
    for k, (aid, tile, tint) in PICKS.items():
        M[k] = tex_mat(k, os.path.join(root, aid), tile, tint, .8 if k in GROUND else .0)
    siding = tex_mat('siding_paint', os.path.join(root, PICKS['siding'][0]), 1.0, PAINT[paint])
    trim = flat('trim', (.88, .87, .83), .5)
    glass = flat('glass', (.05, .07, .09), .08)
    gutter = flat('gutter', (.85, .84, .80), .4, .3)
    # House: 14 m wide (x), 9 m deep (y), walls 2.7 m, front faces -y.
    x0, x1, y0, y1, h = -7, 7, 0, 9, 2.7
    box('found', (0, 4.5, .15), (14.1, 9.1, .3), M['found'])
    box('walls', (0, 4.5, .3 + h / 2), (14, 9, h), siding)
    box('brick', (-1.5, -.06, .3 + .5), (8.0, .12, 1.0), M['brick'])  # brick wainscot on the front
    gable_ends('gables', x0, x1, y0, y1, .3 + h, 1.9, siding)
    gable_roof('roof', x0, x1, y0, y1, .3 + h, 1.9, .45, M['roof'])
    box('gutter_f', (0, -.5, .3 + h - .12), (14.9, .12, .12), gutter)
    box('gutter_b', (0, 9.5, .3 + h - .12), (14.9, .12, .12), gutter)
    # Garage (right side): door 4.9 x 2.1 m.
    facade('garage_door', (4.0, -.02, .3 + 1.05), 4.9, 2.1, M['garage'])
    box('garage_trim', (4.0, -.04, .3 + 2.17), (5.2, .08, .14), trim)
    # Front door with trim and porch step.
    facade('front_door', (-1.0, -.13, .3 + 1.02), .92, 2.04, M['door'])
    box('door_trim', (-1.0, -.15, .3 + 2.1), (1.15, .06, .12), trim)
    box('step', (-1.0, -.7, .1), (1.8, 1.0, .2), M['found'])
    # Windows: dark glass with white frames.
    for x in (-5.4, -3.2, 1.0):  # in front of the brick (y -0.12)
        zc = .3 + 1.65
        box(f'frame_{x}', (x, -.13, zc), (1.55, .04, 1.25), trim)
        box(f'win_{x}', (x, -.16, zc), (1.35, .02, 1.05), glass)
        box(f'sill_{x}', (x, -.19, zc - .62), (1.7, .12, .06), trim)
    for x in (-3.2, 3.0):
        box(f'bwin_{x}', (x, 9.03, .3 + 1.55), (1.4, .04, 1.1), glass)
    # Corner boards.
    for x in (x0, x1):
        box(f'corner_{x}', (x, -.02, .3 + h / 2), (.14, .06, h), trim)
    # Yard and street (front is -y).
    plane_xy('lawn', -16, -9.5, 16, 16, 0.0, M['lawn'])
    plane_xy('bed', -7, -1.4, 1.8, 0, .015, M['mulch'])
    plane_xy('drive', 1.4, -9.5, 6.6, 0, .02, M['drive'])
    plane_xy('walk', -1.6, -9.5, -.4, -1.2, .02, M['walk'])
    plane_xy('sidewalk', -16, -9.6, 16, -8.1, .03, M['walk'])
    box('curb', (0, -9.75, .03), (32, .3, .26), M['curb'])
    plane_xy('road', -16, -18, 16, -9.9, -.08, M['road'])
    # Bushes in the bed (soft cartoon balls).
    bush = flat('bush', (.08, .22, .08), .85)
    for i, x in enumerate((-6.3, -4.3, -2.6, .6)):
        bpy.ops.mesh.primitive_uv_sphere_add(radius=.55 + .1 * (i % 2), location=(x, -.7, .35))
        o = bpy.context.object
        o.scale.z = .8
        o.data.materials.append(bush)
        bpy.ops.object.shade_smooth()


def main():
    root, out = sys.argv[1], sys.argv[2]
    parts = tree.build(5)
    for o in list(bpy.data.objects):  # keep the fir, drop its ground disc
        if o not in parts:
            bpy.data.objects.remove(o)
    for o in parts:
        o.location.x += -11.5
        o.location.y += 4.0
    build_house(root, arg('--paint', 'sage'))
    sc = bpy.context.scene
    sc.render.engine = 'CYCLES'
    sc.cycles.device = 'CPU'
    sc.cycles.samples = arg('--samples', 64)
    size = arg('--size', 1200)
    sc.render.resolution_x, sc.render.resolution_y = size, int(size * .62)
    sc.view_settings.view_transform = 'Standard'
    sc.world = sc.world or bpy.data.worlds.new('sky')
    sc.world.use_nodes = True
    bg = sc.world.node_tree.nodes['Background']
    bg.inputs['Color'].default_value = (0.55, 0.64, 0.76, 1)
    bg.inputs['Strength'].default_value = 1.0
    bpy.ops.object.light_add(type='SUN', rotation=(math.radians(55), 0, math.radians(-35)))
    s = bpy.context.object.data
    s.energy, s.color, s.angle = 3.2, (1.0, .93, .82), math.radians(8)
    bpy.ops.object.camera_add(location=(-9.5, -21.5, 4.2))
    cam = bpy.context.object
    from mathutils import Vector
    cam.rotation_euler = (Vector((-.5, 3.0, 2.2)) - cam.location).to_track_quat('-Z', 'Y').to_euler()
    cam.data.lens = 28
    sc.camera = cam
    sc.render.filepath = out
    bpy.ops.render.render(write_still=True)
    print('wrote', out)


if __name__ == '__main__':
    main()
