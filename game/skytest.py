"""Sky test in the real UPBGE (design/sky.md). Needs no rules and no street files.
1. Build: blender --factory-startup --python game/skytest.py       -> game/skytest.blend
2. Play:  blenderplayer -w 960 540 0 0 game/skytest.blend
It runs SHOTS, saves a picture of each in SKYTEST_OUT (default: no pictures), prints the time of
sky.frame() and stops. With no SKYTEST_OUT it plays one day in about a minute, for frame speed."""
import math, os, sys, time
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
SHOTS = [  # name, day, hour, weather, yaw (deg from north), pitch
    ('noon', 27, 12, 'clear', 200, 14), ('sunset', 27, 16.1, 'clear', 230, 12), ('afterglow', 27, 16.85, 'clear', 235, 14),
    ('dawn', 27, 7.6, 'cloudy', 125, 14), ('cloudy', 27, 14, 'cloudy', 20, 16), ('dusk', 27, 16.4, 'cloudy', 60, 8), ('rain', 27, 12, 'rain', 180, 4),
    ('storm', 27, 13, 'windstorm', 200, 14), ('snow', 27, 12, 'snow', 180, 14), ('fullmoon', 29, 21, 'clear', 95, 35),
    ('orion', 14, 23, 'clear', 150, 38),
    ('heavyrain', 27, 12, 'heavy_rain', 180, 4), ('snowfall', 27, 12, 'snow', 180, 4),
    ('inside', 27, 12, 'clear', 200, 14), ('outside', 27, 12, 'clear', 200, 14)]  # inside: almost black; outside: as noon
if os.environ.get('SKYTEST_ONLY'):                # for example SKYTEST_ONLY=rain,snowfall
    SHOTS = [x for x in SHOTS if x[0] in os.environ['SKYTEST_ONLY'].split(',')]
_n = {'i': -1, 'wait': 0, 'cost': [], 't0': None, 'frames': 0}


def make():
    import bpy, sky
    from blendutil import add_logic, player_view_and_save
    sc = bpy.context.scene
    for o in list(sc.objects):
        bpy.data.objects.remove(o)

    def mat(name, c, metal=0, rough=.8):
        m = bpy.data.materials.new(name); m.use_nodes = True
        b = next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
        b.inputs['Base Color'].default_value = (*c, 1); b.inputs['Metallic'].default_value = metal; b.inputs['Roughness'].default_value = rough
        bpy.context.object.data.materials.append(m)
    bpy.ops.mesh.primitive_plane_add(size=4000); mat('ground', (.10, .12, .07))
    for i in range(14):
        a = i / 14 * 2 * math.pi + .1
        bpy.ops.mesh.primitive_cube_add(size=1, location=(60 * math.sin(a), 60 * math.cos(a), 3), rotation=(0, 0, -a))
        bpy.context.object.scale = (11, 9, 6); mat('house', (.45, .42, .37))
    for i in range(8):
        a = i / 8 * 2 * math.pi + .3
        bpy.ops.mesh.primitive_uv_sphere_add(radius=.5, segments=48, ring_count=24, location=(6 * math.sin(a), 6 * math.cos(a), 1.2))
        bpy.ops.object.shade_smooth(); mat('metal', (.9, .9, .9), 1, .08)
    bpy.ops.object.light_add(type='SUN', location=(0, 0, 100)); bpy.context.object.name = bpy.context.object.data.name = 'Sun'
    cam = bpy.data.objects.new('Eye', bpy.data.cameras.new('Eye')); sc.collection.objects.link(cam)
    cam.location = (0, 0, 1.65); cam.rotation_euler = (math.pi / 2, 0, 0); cam.data.lens = 24; cam.data.clip_end = 5000; sc.camera = cam
    # a pane of a room window, to see its light in the 'inside' picture
    bpy.ops.mesh.primitive_cube_add(size=1, location=(-1.7, -4, 1.8)); bpy.context.object.scale = (2, .02, 1.3)
    g = bpy.data.materials.new('wb_0.62_0.72_0.78'); bpy.context.object.data.materials.append(g)
    bpy.context.object.name = 'Pane'
    sky.build(sc)
    add_logic(sc, 'skytest.frame')
    player_view_and_save(os.path.join(HERE, 'skytest.blend'))


def frame(cont):
    import bge, sky
    from mathutils import Euler
    sc = bge.logic.getCurrentScene(); s = _n; out = os.environ.get('SKYTEST_OUT')
    s['t0'] = s['t0'] or time.perf_counter(); s['frames'] += 1
    if out:
        if s['wait'] == 0:
            s['i'] += 1
            if s['i'] >= len(SHOTS):
                return _end(bge, s)
            _name, d, h, w, yaw, pitch = SHOTS[s['i']]
            sc.objects['Eye'].worldOrientation = Euler((math.radians(90 + pitch), 0, -math.radians(yaw))).to_matrix()
            sky._s['t'] = None                      # show this moment at once
            s['view'] = {'time': d * 1440 + h * 60, 'weather': {'type': w, 'wind': 30 if w == 'windstorm' else 8}}; s['wait'] = 12
        s['wait'] -= 1
        if s['wait'] == 4:
            bge.render.makeScreenshot(os.path.join(out, SHOTS[s['i']][0] + '.png'))
    else:
        real = time.perf_counter() - s['t0']
        if real > 60:
            return _end(bge, s)
        sky.MIN_PER_S = 24
        s['view'] = {'time': 27 * 1440 + 360 + int(real * 24), 'weather': {'type': 'clear' if real < 25 else 'rain'}}
        sc.objects['Eye'].worldOrientation = Euler((math.radians(104), 0, -math.radians(120 + real * 2.2))).to_matrix()
    sc.objects['Pane'].visible = bool(out and SHOTS[s['i']][0] == 'inside')
    t = time.perf_counter(); sky.frame(sc, s['view'], 'door' if out and SHOTS[s['i']][0] == 'inside' else None); s['cost'].append(time.perf_counter() - t)


def _end(bge, s):
    if s.get('done'):
        return
    s['done'] = True
    c = sorted(s['cost']); big = [x for x in c if x > 2e-4] or [0]
    print('SKYTEST frames %d fps %.1f; sky.frame mean %.3f ms, update %.3f ms, max %.3f ms' % (
        s['frames'], s['frames'] / (time.perf_counter() - s['t0']), sum(c) / len(c) * 1e3, sum(big) / len(big) * 1e3, c[-1] * 1e3), flush=True)
    bge.logic.endGame()


if __name__ == '__main__':
    import bpy

    def start():
        win = bpy.context.window_manager.windows[0]
        area = max(win.screen.areas, key=lambda a: a.width * a.height); area.type = 'LOGIC_EDITOR'
        with bpy.context.temp_override(window=win, area=area, region=area.regions[-1]):
            make()
        bpy.ops.wm.quit_blender()
    bpy.app.timers.register(start, first_interval=1.0)
