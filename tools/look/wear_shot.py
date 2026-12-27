"""Picture of the wear rules in the real UPBGE player (design/wear-rules.md). Cloud: see README.md.

    U=/opt/upbge
    xvfb-run -a $U/blender --factory-startup --python tools/look/wear_shot.py -- items /tmp/wear     # or: walls, rooms:cd334234ae78:garage
    xvfb-run -a -s "-screen 0 1600x1000x24" $U/blenderplayer -w 1600 1000 0 0 /tmp/wear/items.blend     # writes items.png

rooms:<door id>:<room>: one room of the game, built and joined as in the real build.
items: each column one thing, each row one story (STORIES). walls: metal walls on 4 building conditions."""
import math
import os
import sys

import bpy
from mathutils import Vector

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
sys.path.insert(0, os.path.join(ROOT, 'game'))
import interiors  # noqa: E402
import wear  # noqa: E402
import wear_look  # noqa: E402

THINGS = ('items/canned_food', 'items/pry_bar', 'items/gas_can', 'props/cardboard_box', 'props/dining_chair',
          'items/cooking_pot', 'items/broken_bike')
STORIES = (dict(shop=True, months=3), dict(months=3), dict(condition=0.9, place='damp', months=3),
           dict(condition=0.6, place='outside', months=24))
CONDITIONS = (0.1, 0.3, 0.6, 0.95)
SHOT = """
import bge
o = bge.logic.getCurrentController().owner
o['t'] = o.get('t', 0) + 1
if o['t'] == 40: bge.render.makeScreenshot(%r)
if o['t'] == 50: bge.logic.endGame()
"""


def light(sc):
    s = bpy.data.objects.new('sun', bpy.data.lights.new('sun', 'SUN'))
    s.data.energy, s.data.angle = 3.0, 0.02
    s.rotation_euler = (math.radians(50), 0, math.radians(35))
    sc.collection.objects.link(s)
    w = sc.world or bpy.data.worlds.new('w')
    sc.world = w
    w.use_nodes = True
    bg = next(n for n in w.node_tree.nodes if n.type == 'BACKGROUND')
    bg.inputs[0].default_value, bg.inputs[1].default_value = (.55, .62, .72, 1), .8


def camera(sc, x, z, wide):
    c = bpy.data.objects.new('cam', bpy.data.cameras.new('cam'))
    c.data.type, c.data.ortho_scale = 'ORTHO', wide
    c.location, c.rotation_euler = (x, -8, z + 2.9), (math.radians(70), 0, 0)
    sc.collection.objects.link(c)
    sc.camera = c
    return c


def items(sc):
    """One row for each story, one column for each thing, all fitted in the same box."""
    lib = interiors.asset_root(os.path.join(ROOT, 'game'))
    for col, name in enumerate(THINGS):
        for row, story in enumerate(STORIES):
            before = set(bpy.data.objects)
            bpy.ops.import_scene.gltf(filepath=os.path.join(lib, name + '.glb'))
            new = [o for o in bpy.data.objects if o not in before]
            bpy.context.view_layer.update()
            pts = [o.matrix_world @ v.co for o in new if o.type == 'MESH' for v in o.data.vertices]
            lo = [min(p[k] for p in pts) for k in range(3)]
            hi = [max(p[k] for p in pts) for k in range(3)]
            size = max(hi[0] - lo[0], hi[2] - lo[2], (hi[1] - lo[1]) * .8)
            top = bpy.data.objects.new('fit', None)
            sc.collection.objects.link(top)
            for o in new:
                if o.parent is None:
                    o.parent = top
            k = .78 / size
            mid = [(lo[n] + hi[n]) / 2 for n in range(3)]
            turn = math.radians(-28)
            top.scale, top.rotation_euler = (k, k, k), (0, 0, turn)
            top.location = (col - k * (mid[0] * math.cos(turn) - mid[1] * math.sin(turn)), 0, -row - k * mid[2])
            w = wear.wear(name, 'demo', **story)
            print('wear %-22s %d %.2f %s' % (name, row, w, wear.level(w)))
            for o in new:
                if o.type == 'MESH':
                    wear_look.show(o, w)
                    for s in o.material_slots:
                        wear_look.add(s.material, wear.mark(name), tile=wear_look.tile_for(size))
    return camera(sc, (len(THINGS) - 1) / 2, -(len(STORIES) - 1) / 2, len(THINGS) + .3)


def walls(sc):
    """Metal walls and roll-up doors as the game builds them, for 4 conditions after 3 months."""
    import build_exterior as X
    import texture_dna as T
    import random
    for i, cond in enumerate(CONDITIONS):
        for j, key in enumerate(('metal_panel', 'rollup_door')):
            w = min(1.0, cond * .8 + 3 / 24 * .5)
            paint = T.weather_rgb(T.hex_rgb(('#8f9a8c', '#b8bcbc')[j]), w)
            s = T.surface(key, random.Random(1), w, .1 + .5 * cond, 0, 'walls', paint)
            me = bpy.data.meshes.new('wall')
            x, z = i * 2.2, -j * 2.4
            me.from_pydata([(0, 0, 0), (2, 0, 0), (2, 0, 2.2), (0, 0, 2.2)], [], [(0, 1, 2, 3)])
            me.uv_layers.new()
            for l, uv in zip(me.uv_layers[0].data, ((0, 0), (1, 0), (1, 1), (0, 1))):
                l.uv = uv
            o = bpy.data.objects.new('wall', me)
            o.location = (x, 0, z)
            sc.collection.objects.link(o)
            me.materials.append(X.material(s, 'wall%d%d' % (i, j)))
            if s.get('tile_m'):
                X.box_uv(o)
            print(key, cond, 'wear', wear.building(s['weathering']))
    return camera(sc, 4.3, -.1, 8.9)


def rooms(sc, door_id, room):
    """One inside with game/build_interior.py and build_join.join_inside, seen from a corner of a room."""
    import build_interior
    import build_join
    import build_stream
    col, _solid, info = build_interior.build(os.path.join(ROOT, 'game'), door_id=door_id, origin=(0, 0, 0))
    build_stream.flatten(col)
    print('wear rooms: condition', build_interior._condition(os.path.join(ROOT, 'game'), door_id),
          'objects', build_join.join_inside(col))
    r = next(r for r in info['layout']['rooms'] if (r.get('label') or r.get('name')) == room)
    a, y = r['area'], r.get('y', 0)
    p = Vector(interiors.to_world((0, 0, 0), a['x1'] + .35, y + 1.75, max(a['z1'], a['z2']) - .35))
    q = Vector(interiors.to_world((0, 0, 0), a['x2'] - .6, y + .5, min(a['z1'], a['z2']) + .6))
    c = bpy.data.objects.new('cam', bpy.data.cameras.new('cam'))
    c.data.lens, c.data.clip_start = 20, .05
    c.location, c.rotation_euler = p, (q - p).to_track_quat('-Z', 'Y').to_euler()
    sc.collection.objects.link(c)
    sc.camera = c
    return c


def main(which, out):
    for o in list(bpy.data.objects):
        bpy.data.objects.remove(o)
    os.makedirs(out, exist_ok=True)
    sc = bpy.context.scene
    light(sc)
    kind, *more = which.split(':')
    cam = {'items': items, 'walls': walls, 'rooms': rooms}[kind](sc, *more)
    which = '_'.join([kind] + more).replace(' ', '_')
    t = bpy.data.texts.new('shot.py')
    t.write(SHOT % os.path.join(out, which + '.png'))
    win = bpy.context.window_manager.windows[0]  # logic operators need a Logic Editor (see game/make_blend.py)
    area = win.screen.areas[0]
    area.type = 'LOGIC_EDITOR'
    bpy.context.view_layer.objects.active = cam
    with bpy.context.temp_override(window=win, area=area, region=area.regions[-1], object=cam, active_object=cam):
        bpy.ops.logic.sensor_add(type='ALWAYS', object=cam.name)
        bpy.ops.logic.controller_add(type='PYTHON', object=cam.name)
    s, c = cam.game.sensors[0], cam.game.controllers[0]
    s.use_pulse_true_level = True
    c.text = t
    c.link(sensor=s)
    # the player crashes on a saved Logic Editor, and it looks through the saved 3D View
    area.type = 'VIEW_3D'
    for a in win.screen.areas:
        if a.type == 'VIEW_3D':
            a.spaces[0].region_3d.view_perspective = 'CAMERA'
    sc.view_settings.view_transform = 'AgX'
    sc.render.resolution_x, sc.render.resolution_y = 1600, 1000
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(out, which + '.blend'))
    os._exit(0)


if __name__ == '__main__':
    a = sys.argv[sys.argv.index('--') + 1:]
    main(*a[:2])
