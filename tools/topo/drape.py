# Puts the exported street cells on the real ground heights (see README.md, "Drape").
#   python tools/topo/drape.py BLENDER_DIR TOPO_DIR OUT.blend [--ring N] [--center cx,cz] [--rows z0,z1] [--smooth m] [--glb dir] [--preview out.png]
import bpy, bmesh, json, math, os, sys
import numpy as np
import rasterio
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'blender'))
from assemble_util import vc_material

argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else sys.argv[1:]
IN, TOPO, OUT = argv[0], argv[1], argv[2]
opt = lambda k, d: argv[argv.index(k) + 1] if k in argv else d
RING, PREVIEW = int(opt('--ring', 99)), opt('--preview', None)
CX, CZ = map(int, opt('--center', '0,0').split(','))
Z0, Z1 = map(int, opt('--rows', '-99,99').split(','))  # keep cells with Z0 <= cz <= Z1
SPLIT, SMALL = float(opt('--split', 4)), 8.0

H = rasterio.open(os.path.join(TOPO, 'aloha-6km-1m.tif')).read(1).astype(np.float64)
SMOOTH = float(opt('--smooth', 3))  # metres: Gaussian blur of the 1 m lidar (takes out small bumps)
if SMOOTH > 0:
    from scipy.ndimage import gaussian_filter
    H = gaussian_filter(H, SMOOTH, mode='nearest')
HALF = (H.shape[0] - 1) // 2
ZERO = float(H[HALF, HALF])

def height(x, y):
    """Ground height minus ZERO at Blender (x, y); y = -game z. The surface is made of flat
    triangles on a SPLIT-metre grid (each square cut on its x - y diagonal), so every ground
    layer cut on the same lines (cut_grid) lies exactly on it and layers cannot cross."""
    x = np.asarray(x, np.float64); y = np.asarray(y, np.float64); G = SPLIT
    x0 = np.floor(x / G) * G; y0 = np.floor(y / G) * G
    fx = np.clip((x - x0) / G, 0, 1); fy = np.clip((y - y0) / G, 0, 1)
    def D(px, py):
        c = np.clip(np.rint(px + HALF).astype(int), 0, H.shape[1] - 1)
        r = np.clip(np.rint(HALF - py).astype(int), 0, H.shape[0] - 1)
        return H[r, c]
    h00, h10, h01, h11 = D(x0, y0), D(x0 + G, y0), D(x0, y0 + G), D(x0 + G, y0 + G)
    up = fx >= fy
    h = np.where(up, h00 + fx * (h10 - h00) + fy * (h11 - h10),
                 h00 + fy * (h01 - h00) + fx * (h11 - h01))
    return h - ZERO

def verts(me):
    v = np.empty(len(me.vertices) * 3); me.vertices.foreach_get('co', v); return v.reshape(-1, 3)

def set_verts(me, v):
    me.vertices.foreach_set('co', v.ravel()); me.update()

def islands(me):
    e = np.empty(len(me.edges) * 2, np.int64); me.edges.foreach_get('vertices', e); e = e.reshape(-1, 2)
    n = len(me.vertices)
    g = coo_matrix((np.ones(len(e)), (e[:, 0], e[:, 1])), shape=(n, n))
    return connected_components(g, directed=False)

def cut_grid(ob):
    """Cut the ground on the lines of the height() triangles: x = kG, y = kG, x - y = kG."""
    bm = bmesh.new(); bm.from_mesh(ob.data); G = SPLIT; L = ob.location
    xs = [v.co.x + L.x for v in bm.verts]; ys = [v.co.y + L.y for v in bm.verts]
    if not xs: bm.free(); return
    lo_x, hi_x, lo_y, hi_y = min(xs), max(xs), min(ys), max(ys)
    planes = [((k * G - L.x, 0, 0), (1, 0, 0)) for k in range(math.ceil(lo_x / G), math.floor(hi_x / G) + 1)]
    planes += [((0, k * G - L.y, 0), (0, 1, 0)) for k in range(math.ceil(lo_y / G), math.floor(hi_y / G) + 1)]
    planes += [((k * G - L.x + L.y, 0, 0), (1, -1, 0)) for k in range(math.ceil((lo_x - hi_y) / G), math.floor((hi_x - lo_y) / G) + 1)]
    for co, no in planes:
        bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], dist=1e-5, plane_co=co, plane_no=no)
    bm.to_mesh(ob.data); bm.free()

LEVELS, STEP = 10, 0.015  # paint order -> lift: up to 10 levels of 1.5 cm

def drape_ground(ob):
    v0 = verts(ob.data)
    top = max(float(v0[:, 2].max()), 1e-9)
    cut_grid(ob)
    v = verts(ob.data); L = ob.location
    # the export lifts each triangle a few micrometres by paint order; after the drape that is
    # lost in rounding, so turn it into whole levels of STEP
    lift = np.rint(np.clip(v[:, 2] / top, 0, 1) * LEVELS) * STEP
    v[:, 2] = height(v[:, 0] + L.x, v[:, 1] + L.y) + lift
    set_verts(ob.data, v)
    ob.data.shade_smooth()

def drape_props(ob):
    me = ob.data; v = verts(me); L = ob.location
    n, lab = islands(me)
    lo = np.full((n, 2), np.inf); hi = np.full((n, 2), -np.inf)
    np.minimum.at(lo, lab, v[:, :2]); np.maximum.at(hi, lab, v[:, :2])
    mid = (lo + hi) / 2; big = (hi - lo).max(1) > SMALL
    per_vertex = height(v[:, 0] + L.x, v[:, 1] + L.y)
    per_island = height(mid[:, 0] + L.x, mid[:, 1] + L.y)[lab]
    v[:, 2] += np.where(big[lab], per_vertex, per_island)
    set_verts(me, v)

def drape_buildings(obs):
    # islands of all building parts, grouped when their plan boxes overlap (walls + roof + trims)
    parts = []  # (ob, v, label offset)
    boxes = []
    for ob in obs:
        v = verts(ob.data); n, lab = islands(ob.data)
        xy = v[:, :2] + np.array([ob.location.x, ob.location.y])
        lo = np.full((n, 2), np.inf); hi = np.full((n, 2), -np.inf)
        np.minimum.at(lo, lab, xy); np.maximum.at(hi, lab, xy)
        parts.append((ob, v, xy, lab, sum(len(b) for b in boxes)))
        boxes.append(np.hstack([lo, hi]))
    if not boxes: return
    B = np.vstack(boxes); N = len(B); eps = 0.05
    ov = ((B[:, None, 0] <= B[None, :, 2] + eps) & (B[None, :, 0] <= B[:, None, 2] + eps) &
          (B[:, None, 1] <= B[None, :, 3] + eps) & (B[None, :, 1] <= B[:, None, 3] + eps))
    _, grp = connected_components(coo_matrix(ov), directed=False)
    # each group moves to the median ground height under it; wall bottoms then reach down
    # to the ground below them (a foundation), so no wall floats on the downhill side
    g = np.concatenate([grp[lab + base] for ob, v, xy, lab, base in parts])
    hg = np.concatenate([height(xy[:, 0], xy[:, 1]) for ob, v, xy, lab, base in parts])
    o = np.argsort(g, kind='stable'); g, hg = g[o], hg[o]
    starts = np.searchsorted(g, np.arange(grp.max() + 1))
    ends = np.append(starts[1:], len(g))
    gmed = np.array([np.median(hg[a:b]) if b > a else 0.0 for a, b in zip(starts, ends)])
    for ob, v, xy, lab, base in parts:
        bottom = v[:, 2] < 0.05
        lift = gmed[grp[lab + base]]
        v[:, 2] += lift
        if ob.name.startswith('walls'):
            ground = height(xy[:, 0], xy[:, 1])
            v[bottom, 2] = np.minimum(v[bottom, 2], ground[bottom] - 0.1)
        set_verts(ob.data, v)

bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene; sc.unit_settings.system = 'METRIC'; sc['terrain_zero_m'] = ZERO
streets = bpy.data.collections.new('Streets'); sc.collection.children.link(streets)
man = json.load(open(os.path.join(IN, 'manifest.json')))
# cell_<cx>_<cz>: ring N means cx, cz in [-N, N]
cells = [e for e in man['streets'] if RING >= 99 or all(abs(int(c) - c0) <= RING for c, c0 in zip(os.path.basename(e['file'])[5:-4].split('_'), (CX, CZ)))]
cells = [e for e in cells if Z0 <= int(os.path.basename(e['file'])[5:-4].split('_')[1]) <= Z1]
for i, e in enumerate(cells):
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=os.path.join(IN, e['file']))
    new = [o for o in bpy.data.objects if o not in before]
    for o in new:
        for c in list(o.users_collection): c.objects.unlink(o)
        streets.objects.link(o)
        for s in o.material_slots:
            if s.material and s.material.get('_vc') is None:
                s.material['_vc'] = 1
                if o.type == 'MESH' and o.data.color_attributes: vc_material(s.material)
    meshes = [o for o in new if o.type == 'MESH']
    for o in meshes:
        if o.name.startswith('ground'): drape_ground(o)
        elif o.name.startswith('props'): drape_props(o)
    drape_buildings([o for o in meshes if o.name.startswith(('walls', 'roofs'))])
    if i % 25 == 0: print('cell', i, '/', len(cells), e['file'], flush=True)

# wide hills round the town, with the 6 km street area cut out
W = rasterio.open(os.path.join(TOPO, 'portland-15mi-10m.tif')).read(1)[::5, ::5]  # 50 m
hw = (W.shape[0] - 1) // 2 * 50
R, C = W.shape
X, Y = np.meshgrid(-hw + np.arange(C) * 50.0, hw - np.arange(R) * 50.0)
vv = np.stack([X, Y, W - ZERO - 0.3], -1).reshape(-1, 3).astype(np.float32)
idx = np.arange(R * C).reshape(R, C)
q = np.stack([idx[1:, :-1], idx[1:, 1:], idx[:-1, 1:], idx[:-1, :-1]], -1)
inside = (np.abs(X[:-1, :-1] + 25) < 3072 - 25) & (np.abs(Y[:-1, :-1] - 25) < 3072 - 25)
q = q[~inside].reshape(-1, 4)
me = bpy.data.meshes.new('terrain_15mi')
me.vertices.add(len(vv)); me.vertices.foreach_set('co', vv.ravel())
me.loops.add(q.size); me.loops.foreach_set('vertex_index', q.ravel().astype(np.int32))
me.polygons.add(len(q)); me.polygons.foreach_set('loop_start', np.arange(0, q.size, 4, dtype=np.int32))
me.polygons.foreach_set('loop_total', np.full(len(q), 4, np.int32)); me.update(); me.validate()
mat = bpy.data.materials.new('Hills'); mat.use_nodes = True
mat.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (0.30, 0.38, 0.22, 1)
mat.node_tree.nodes['Principled BSDF'].inputs['Roughness'].default_value = 0.95
me.materials.append(mat)
tc = bpy.data.collections.new('Terrain 15 mi'); sc.collection.children.link(tc)
me.shade_smooth(); tc.objects.link(bpy.data.objects.new('terrain_15mi', me))

GLB = opt('--glb', None)  # also write each draped cell as <dir>/cell_cx_cz.glb (for the UPBGE game)
if GLB:
    os.makedirs(GLB, exist_ok=True)
    for e in cells:
        tag = os.path.basename(e['file'])[5:-4]  # cx_cz
        bpy.ops.object.select_all(action='DESELECT')
        obs = [o for o in streets.objects if o.name.endswith('_' + tag)]
        for o in obs: o.select_set(True)
        bpy.ops.export_scene.gltf(filepath=os.path.join(GLB, 'cell_%s.glb' % tag), export_format='GLB',
                                  use_selection=True, export_vertex_color='ACTIVE', export_materials='EXPORT')
    # spawn: 5 m outside the door nearest home, on the ground (Blender axes)
    doors = json.load(open(os.path.join(IN, 'streets', 'doors.json')))
    d = min(doors, key=lambda d: d['x'] ** 2 + d['z'] ** 2)
    sx, sy = d['x'] + d['nx'] * 5, -(d['z'] + d['nz'] * 5)
    json.dump({'x': sx, 'y': sy, 'z': float(height(sx, sy)),  # ground; make_blend stands the capsule on it
               'yaw_deg': math.degrees(math.atan2(d['nx'], d['nz'])),  # face the door (camera looks +Y at yaw 0)
               'door': d['id'], 'street': d.get('street'), 'zero_m': ZERO},
              open(os.path.join(GLB, 'spawn.json'), 'w'), indent=1)
    print('glb', len(cells), 'cells ->', GLB, flush=True)

sc['last_light'] = json.dumps({'source': 'Last Light: Portland export, draped on USGS 3DEP', 'cells': len(cells)})
bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath(OUT), compress=True)
print('saved', OUT, 'cells', len(cells), 'zero', round(ZERO, 2), flush=True)

if PREVIEW:
    cam = bpy.data.objects.new('Cam', bpy.data.cameras.new('Cam')); sc.collection.objects.link(cam); sc.camera = cam
    span = (RING + 1) * 256 if RING < 99 else 3072
    ox, oy = CX * 256 + 128, -CZ * 256 - 128
    cam.location = (ox + span * 1.1, oy - span * 1.1, height(ox, oy) + span * 0.55)
    cam.rotation_euler = (math.radians(68), 0, math.radians(45)); cam.data.clip_end = 60000
    sun = bpy.data.objects.new('Sun', bpy.data.lights.new('Sun', 'SUN')); sun.data.energy = 3
    sun.rotation_euler = (math.radians(50), 0, math.radians(-30)); sc.collection.objects.link(sun)
    sc.world = bpy.data.worlds.new('W'); sc.world.use_nodes = True
    sc.world.node_tree.nodes['Background'].inputs['Color'].default_value = (0.6, 0.7, 0.8, 1)
    sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.cycles.samples = 16; sc.cycles.use_denoising = False
    sc.render.resolution_x, sc.render.resolution_y = 1280, 720; sc.render.filepath = os.path.abspath(PREVIEW)
    bpy.ops.render.render(write_still=True); print('preview', PREVIEW)
