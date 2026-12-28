"""Pictures of the running game from fixed cameras (tools/look/README.md). This is the logic of
the test .blend that prep.py makes: it moves the camera to each shot, waits, takes a screenshot.
Environment: LOOK_SHOTS = shots .json, LOOK_OUT = output folder, LOOK_TAG = file name start,
LOOK_GAME = game/ folder, LL_LOOK = off or a level. A shot has a day, an hour and a weather for the sky; flash = flashlight on."""
import json, math, os, sys, time
import bge, bpy
from mathutils import Euler

E = os.environ
sys.path.insert(0, E['LOOK_GAME'])
import grass, look, sky, weathered
SHOTS = json.load(open(E['LOOK_SHOTS']))
SETTLE, WRITE = 9, 6  # frames before the picture, and after it (the file is written later)
_st = {'shot': 0, 'n': 0, 't': 0.0}


def frame(cont):
    sc, st = bge.logic.getCurrentScene(), _st
    if st['shot'] >= len(SHOTS):
        bge.logic.endGame()
        return
    s, cam = SHOTS[st['shot']], sc.active_camera
    if st['shot'] == 0 and st['n'] == 0:
        sc.objects['Player'].visible = False
        cam.removeParent()
        if look.OFF:  # the picture before the look module: UPBGE defaults
            b = bpy.context.scene
            b.view_settings.look, b.eevee.use_raytracing = 'None', False
        else:
            look.build(bpy.context.scene)  # also for an old .blend
    if s['pos'][2] is None:  # stand on the ground here
        x, y = s['pos'][:2]
        s['pos'][2] = cam.rayCast((x, y, -20), (x, y, 40))[1].z + 1.65
    cam.worldPosition = s['pos']
    cam.worldOrientation = Euler((math.pi / 2 + math.radians(s.get('pitch', 0)), 0, math.radians(s['yaw']))).to_matrix()
    grass.frame(sc, tuple(s['pos'][:2]))  # only the near grass, as in main.py
    if st['n'] == 0:
        sky._s['t'] = look._st['gain'] = weathered._st['ground'] = None  # show this moment at once
    view = {'time': s.get('day', 27) * 1440 + s.get('hour', 12) * 60, 'weather': {'type': s.get('weather', 'clear')}}
    if st['n'] < 2:  # the sky stands still after that: a new sky light each tick is slow with no GPU
        sky.frame(sc, view, s.get('inside'))
    look.frame(sc, view, s.get('inside'), sky.STATE)
    bpy.data.lights['LL_flashlight'].energy = 60.0 if s.get('flash') else 0.0
    st['n'] += 1
    if st['n'] == 3:
        st['t'] = time.perf_counter()
    if st['n'] == SETTLE:
        ms = (time.perf_counter() - st['t']) / (SETTLE - 3) * 1000
        bge.render.makeScreenshot(os.path.join(E['LOOK_OUT'], '%s_%s.png' % (E.get('LOOK_TAG', 'look'), s['name'])))
        print('SHOT %s %.1f ms' % (s['name'], ms), flush=True)
    if st['n'] >= SETTLE + WRITE:
        st['n'], st['shot'] = 0, st['shot'] + 1
