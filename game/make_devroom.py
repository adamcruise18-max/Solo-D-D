# Makes game/devroom.blend: the dev room (game/README.md "Dev room"). Adam 2026-12-16: walk round
# and look at every asset on a 2 ft pedestal with its name on it, with a wireframe hitbox.
#   blender.exe --factory-startup --python game/make_devroom.py      (UPBGE, NOT -b; see make_blend.py)
#   blenderplayer.exe game/devroom.blend
# In background mode (-b, plain bpy) it builds the room with no logic bricks and renders
# a preview to the path in DEVROOM_PREVIEW (CPU Cycles), for checks in the cloud.
import bpy, os, sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)


def assets_dir():
    """The item, prop and fixture .glb files are read by reference, never copied (their owner
    thread changes them). Folder: LL_ASSETS, else the first line of game/devroom-assets.txt,
    else the project files folder in a cloud session. It holds items/, props/, fixtures/."""
    d = os.environ.get('LL_ASSETS')
    f = os.path.join(HERE, 'devroom-assets.txt')
    if not d and os.path.exists(f):
        d = open(f, encoding='utf8').readline().strip()
    d = d or '/mnt/project-files/blender'
    if not os.path.isdir(os.path.join(d, 'items')):
        raise SystemExit('dev room: no items/ folder in %r. Set LL_ASSETS or game/devroom-assets.txt' % d)
    return d


def build():
    win = bpy.context.window_manager.windows[0]
    area = max(win.screen.areas, key=lambda a: a.width * a.height)
    area.type = 'LOGIC_EDITOR'
    with bpy.context.temp_override(window=win, area=area, region=area.regions[-1]):
        try:
            make(logic=True)
        except Exception:  # close Blender, or devroom.bat waits for ever
            import traceback
            traceback.print_exc()
            sys.stdout.flush(); os._exit(1)
    bpy.ops.wm.quit_blender()


def phys(o, kind):
    """UPBGE physics type; plain bpy (cloud preview) has no game settings."""
    if hasattr(o, 'game'):
        o.game.physics_type = kind
        if kind == 'STATIC':
            from softbake import flatten
            flatten(o)                   # Bullet puts a BOX round the origin: it must be in the middle
            o.game.friction = 1.0        # Bullet multiplies the two: 1 keeps the value of the loose thing
            o.game.use_collision_bounds = True      # a solid box, not a skin of triangles that a thin thing can pass
            o.game.collision_bounds_type = 'BOX'
        o.game.collision_margin = 0.002  # the default (0.04) makes small things hop at the start
    return o


def mat(name, rgb, emit=0.0):
    m = bpy.data.materials.get(name) or bpy.data.materials.new(name)
    m.use_nodes = True
    b = next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
    b.inputs['Base Color'].default_value = (*rgb, 1)
    b.inputs['Roughness'].default_value = 0.8
    if emit:
        b.inputs['Emission Color'].default_value = (*rgb, 1)
        b.inputs['Emission Strength'].default_value = emit
    return m


def box(name, lo, hi, material, coll):
    """A solid box from corner lo to corner hi."""
    import bmesh
    me = bpy.data.meshes.new(name); bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    for v in bm.verts:
        v.co = [lo[i] + (v.co[i] + 0.5) * (hi[i] - lo[i]) for i in range(3)]
    bm.to_mesh(me); bm.free()
    me.materials.append(material)
    o = bpy.data.objects.new(name, me); coll.objects.link(o)
    return o


def text(name, body, x, y, z, width, material, coll, size=0.09):
    """Name plate text on the pedestal front (faces -y), shrunk to fit the pedestal width."""
    cu = bpy.data.curves.new(name, 'FONT'); cu.body = body
    cu.align_x = 'CENTER'; cu.align_y = 'CENTER'; cu.size = size
    cu.resolution_u = 2     # the default (12) made more faces than all the assets together
    o = bpy.data.objects.new(name, cu); coll.objects.link(o)
    o.rotation_euler = (1.5708, 0, 0); o.location = (x, y, z)
    bpy.context.view_layer.update()
    w = o.dimensions.x
    if w > width:
        o.scale = (width / w,) * 3
        bpy.context.view_layer.update()  # matrix_world must hold the new scale
    # a mesh, so the game draws it like any other object
    me = bpy.data.meshes.new_from_object(o)
    mo = bpy.data.objects.new(name, me); coll.objects.link(mo)
    mo.matrix_world = o.matrix_world; mo.data.materials.clear(); mo.data.materials.append(material)
    bpy.data.objects.remove(o); bpy.data.curves.remove(cu)
    phys(mo, 'NO_COLLISION')
    return mo


def join(name, objs, coll):
    """One object from many still ones with one material. Each object costs time in every frame, so
    text and pedestals are joined row by row."""
    import numpy as np
    V, L, S, at, corner = [], [], [], 0, 0
    bpy.context.view_layer.update()
    for o in objs:
        me = o.data
        v = np.empty(len(me.vertices) * 3, np.float32); me.vertices.foreach_get('co', v)
        m = np.array(o.matrix_world)
        l = np.empty(len(me.loops), np.int32); me.loops.foreach_get('vertex_index', l)
        c = np.empty(len(me.polygons), np.int32); me.polygons.foreach_get('loop_start', c)
        V.append(v.reshape(-1, 3) @ m[:3, :3].T + m[:3, 3]); L.append(l + at); S.append(c + corner)
        at += len(me.vertices); corner += len(me.loops)
    V, L, S = np.concatenate(V), np.concatenate(L), np.concatenate(S)
    me = bpy.data.meshes.new(name)
    me.vertices.add(len(V)); me.vertices.foreach_set('co', V.astype(np.float32).ravel())
    me.loops.add(len(L)); me.loops.foreach_set('vertex_index', L)
    me.polygons.add(len(S)); me.polygons.foreach_set('loop_start', S)
    me.update(calc_edges=True); me.validate(); me.shade_flat()
    me.materials.append(objs[0].data.materials[0])
    out = bpy.data.objects.new(name, me); coll.objects.link(out)
    for o in objs:
        bpy.data.objects.remove(o)
    return phys(out, 'NO_COLLISION')


def material_parts(objs):
    """One dict per material: which PBR inputs are textures, and the texture sizes."""
    from devmaterials import feeds_texture
    out, seen = [], set()
    for o in objs:
        for slot in getattr(o, 'material_slots', []):
            m = slot.material
            if not m or m.name in seen or not m.use_nodes:
                continue
            seen.add(m.name)
            nt = m.node_tree
            b = next((n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED'), None)

            def tex(inp):
                # a texture feeds this input (through links and node groups: devmaterials)
                return feeds_texture([l.from_node for l in inp.links]) if inp else False
            g = lambda k: b.inputs.get(k) if b else None
            # the glTF importer keeps occlusion in its own output group ("glTF Material Output"),
            # which by design feeds nothing; only that group counts
            ao = any(n.type == 'GROUP' and n.node_tree and n.node_tree.name.startswith('glTF')
                     and 'Occlusion' in n.inputs and n.inputs['Occlusion'].is_linked
                     for n in nt.nodes)
            out.append({'color': tex(g('Base Color')), 'rough': tex(g('Roughness')),
                        'metal': tex(g('Metallic')), 'normal': tex(g('Normal')), 'ao': ao,
                        'emit': tex(g('Emission Color')), 'alpha': tex(g('Alpha')),
                        'sizes': [tuple(n.image.size) for n in nt.nodes
                                  if n.type == 'TEX_IMAGE' and n.image]})
    return out


def import_asset(path, coll):
    """Import one .glb under an empty; return (empty, lo, hi, report, meshes) with the
    world box of its meshes."""
    from mathutils import Vector
    from blendutil import vc_material
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=path)
    new = set(bpy.data.objects) - before
    root = bpy.data.objects.new('asset:' + os.path.basename(path)[:-4], None); coll.objects.link(root)
    for o in new:
        for c in o.users_collection:
            c.objects.unlink(o)
        coll.objects.link(o)
        if o.parent is None:
            o.parent = root
        for slot in o.material_slots:
            if slot.material and not slot.material.get('_vc'):
                slot.material['_vc'] = 1
                vc_material(slot.material)
        if o.type == 'MESH':
            phys(o, 'NO_COLLISION')
    bpy.context.view_layer.update()
    pts = [o.matrix_world @ Vector(c) for o in new if o.type == 'MESH' for c in o.bound_box]
    lo = [min(p[i] for p in pts) for i in range(3)]
    hi = [max(p[i] for p in pts) for i in range(3)]
    from devmaterials import check
    meshes = [o for o in new if o.type == 'MESH']
    report = check(material_parts(meshes), uv=all(len(o.data.uv_layers) for o in meshes))
    return root, lo, hi, report, meshes


def make(logic):
    import math
    from devlayout import plan, PEDESTAL_H
    from devmaterials import sun_rotation
    from blendutil import add_player, add_logic, player_view_and_save
    sc = bpy.context.scene
    for o in list(sc.objects):
        bpy.data.objects.remove(o)
    coll = sc.collection
    stone = mat('Pedestal', (0.82, 0.81, 0.78))
    ink = mat('NameText', (0.03, 0.03, 0.04))
    warn = mat('MapsWarn', (0.75, 0.25, 0.05))
    floor_m = mat('Floor', (0.32, 0.33, 0.35))
    wall_m = mat('Wall', (0.62, 0.63, 0.66))

    # 1. import every asset and measure it
    got = []
    models = {}
    from softbake import Bake
    bake = Bake()       # object physics (design/object-physics.md)
    ASSETS = assets_dir()
    print('dev room: assets from', ASSETS, flush=True)
    for group in ('items', 'props', 'fixtures'):
        d = os.path.join(ASSETS, group)
        for f in sorted(os.listdir(d)):
            if f.endswith('.glb'):
                root, lo, hi, rep, meshes = import_asset(os.path.join(d, f), coll)
                models[group + '/' + f[:-4]] = meshes
                got.append((group, f[:-4], root, lo, hi, rep))
    p = plan([(g, n, hi[0] - lo[0], hi[1] - lo[1]) for g, n, _, lo, hi, _r in got])
    by = {(q['group'], q['name']): q for q in p['pedestals']}

    # 2. pedestal, name plate, asset on top, hitbox wireframe
    import json
    from devmaterials import plate
    report = {}
    rows = {}           # (kind, row, material) -> objects to join
    for g, n, root, lo, hi, rep in got:
        report['%s/%s' % (g, n)] = rep
        q = by[(g, n)]
        x, y, w, d, h = q['x'], q['y'], q['w'], q['d'], q['h']
        ped = box('pedestal:%s/%s' % (g, n), (x - w / 2, y - d / 2, 0), (x + w / 2, y + d / 2, h), stone, coll)
        phys(ped, 'STATIC')
        bake.box((x - w / 2, y - d / 2, 0), (x + w / 2, y + d / 2, h))
        look = box('look', (x - w / 2, y - d / 2, 0), (x + w / 2, y + d / 2, h), stone, coll)
        ped.hide_render = True      # the joined look is drawn, this box is only for Bullet
        rows.setdefault(('pedestals', q['row'], 'stone'), []).append(look)
        nt = text('name:%s/%s' % (g, n), q['label'], x, y - d / 2 - 0.002, h * 0.62, w * 0.92, ink, coll)
        # back plate: the PBR maps (C colour, R rough, M metal, N normal, AO, E emit, A alpha)
        bk = text('maps:%s/%s' % (g, n), plate(rep), x, y + d / 2 + 0.002, h * 0.55, w * 0.92,
                  warn if rep['flags'] else ink, coll, size=0.06)
        bk.rotation_euler = (1.5708, 0, 3.14159)
        rows.setdefault(('names', q['row'], 'ink'), []).append(nt)
        rows.setdefault(('maps', q['row'], bk.data.materials[0].name), []).append(bk)
        # move the asset so its box sits centred on the pedestal top
        dx = x - (lo[0] + hi[0]) / 2; dy = y - (lo[1] + hi[1]) / 2; dz = h - lo[2]
        root.location = (dx, dy, dz)
        root['asset'] = '%s/%s' % (g, n)
        bake.hitbox('%s/%s' % (g, n), (lo[0] + dx, lo[1] + dy, h), (hi[0] + dx, hi[1] + dy, hi[2] + dz))
        # physics: soft, stiff or fixed (game/physics_kinds.json)
        bpy.context.view_layer.update()
        name = '%s/%s' % (g, n)
        if len(models[name]) == 1:
            bake.asset(name, name, models[name][0], coll)
            models[name] = models[name][0]
        else:
            print('dev room: no physics, more than one mesh:', name, flush=True)

    for (kind, row, m), objs in rows.items():
        o = join('%s:%d:%s' % (kind, row, m), objs, coll)
        o.visible_shadow = kind == 'pedestals'
    with open(os.path.join(HERE, 'devroom-report.json'), 'w', encoding='utf8') as f:
        json.dump(report, f, indent=1, sort_keys=True)
    bad = sum(1 for r in report.values() if r['flags'])
    print('dev room: %d of %d assets flagged, see game/devroom-report.json' % (bad, len(report)), flush=True)

    # 3. room: floor, four walls, light
    x0, y0, x1, y1 = p['room']
    phys(box('Floor', (x0, y0, -1), (x1, y1, 0), floor_m, coll), 'STATIC')
    bake.box((x0, y0, -1), (x1, y1, 0), flat=True)
    for nm, lo_, hi_ in (('WallS', (x0 - 0.2, y0 - 0.2, 0), (x1 + 0.2, y0, 4)),
                         ('WallN', (x0 - 0.2, y1, 0), (x1 + 0.2, y1 + 0.2, 4)),
                         ('WallW', (x0 - 0.2, y0, 0), (x0, y1, 4)),
                         ('WallE', (x1, y0, 0), (x1 + 0.2, y1, 4))):
        wall = phys(box(nm, lo_, hi_, wall_m, coll), 'STATIC')
        bake.box(lo_, hi_, flat=True)
        if hasattr(wall, 'visible_shadow'):
            wall.visible_shadow = False  # a low sun must not put the whole room in shade
    bpy.ops.object.light_add(type='SUN', location=(0, 0, 10))
    sun = bpy.context.object; sun.name = sun.data.name = 'Sun'; sun.data.energy = 4; sun.rotation_euler = sun_rotation('sun')
    # the default (1 mm for each shadow pixel) is far more than the eye sees, and it was the largest cost
    sun.data.shadow_maximum_resolution = 0.006
    # ceiling lights for the "interior" light preset (key 5), off at start
    yy = y0 + 4
    while yy < y1:
        for xx in (x0 / 2, 0, x1 / 2):
            bpy.ops.object.light_add(type='POINT', location=(xx, yy, 3.6))
            c = bpy.context.object; c.name = 'Ceiling'; c.data.name = 'Ceiling'
            c.data.energy = 0; c.data.shadow_soft_size = 0.3
        yy += 8
    if sc.world is None:
        sc.world = bpy.data.worlds.new('Sky')
    sc.world.use_nodes = True
    bg = next((n for n in sc.world.node_tree.nodes if n.type == 'BACKGROUND'), None)
    if bg:
        bg.inputs['Color'].default_value = (0.6, 0.62, 0.66, 1)
        bg.inputs['Strength'].default_value = 1.0

    import devtest
    devtest.build(bake, models, p['test'], coll)
    bake.save(os.path.join(HERE, 'devroom-physics.npz'))

    sx, sy, yaw = p['spawn']
    if logic:
        add_player(sc, sx, sy, 0.0, yaw)
    print('dev room: %d assets, room %.1f x %.1f m' % (len(got), x1 - x0, y1 - y0), flush=True)
    if logic:
        # at a low frame rate Bullet must still take small steps, or things fall through the floor
        sc.game_settings.physics_step_max = 8
        sc.game_settings.vsync = 'ADAPTIVE'      # a frame that is a bit late must not wait for the next one
        sc.game_settings.physics_step_sub = 3
        add_logic(sc, 'devroom.frame')
        player_view_and_save(os.path.join(HERE, 'devroom.blend'))
    return p


def preview(out):
    """Cloud check: build with no logic and render from above the entrance (CPU Cycles)."""
    import math
    p = make(logic=False)
    sc = bpy.context.scene
    x0, y0, x1, y1 = p['room']
    cam = bpy.data.objects.new('Preview', bpy.data.cameras.new('Preview')); sc.collection.objects.link(cam)
    cam.location = (0, y0 + 0.5, 4.5); cam.rotation_euler = (math.radians(62), 0, 0); cam.data.lens = 18
    sc.camera = cam
    light = os.environ.get('DEVROOM_LIGHT')  # sun, overcast, sunset, night or interior
    if light:
        import devlight
        devlight.apply(light)
        out = out.replace('.png', '-%s.png' % light)
    sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.cycles.samples = 24
    sc.render.resolution_x, sc.render.resolution_y = 1600, 900
    sc.render.filepath = out
    bpy.ops.render.render(write_still=True)
    print('preview', out)
    # eye height (1.65 m) close to the first row, to check the name plates and hitboxes
    q = p['pedestals'][2]
    cam.location = (q['x'] + 0.6, q['y'] - q['d'] / 2 - 1.3, 1.65)
    cam.rotation_euler = (math.radians(58), 0, math.radians(12)); cam.data.lens = 28
    sc.render.filepath = out.replace('.png', '-eye.png')
    bpy.ops.render.render(write_still=True)
    print('preview', sc.render.filepath)
    # behind the first row: the back plates with the PBR maps
    cam.location = (q['x'] - 0.4, q['y'] + q['d'] / 2 + 1.4, 1.5)
    cam.rotation_euler = (math.radians(65), 0, math.radians(180 - 10))
    sc.render.filepath = out.replace('.png', '-maps.png')
    bpy.ops.render.render(write_still=True)
    print('preview', sc.render.filepath)


if bpy.app.background:
    preview(os.environ.get('DEVROOM_PREVIEW', os.path.join(HERE, 'devroom-preview.png')))
else:
    bpy.app.timers.register(build, first_interval=1.0)
