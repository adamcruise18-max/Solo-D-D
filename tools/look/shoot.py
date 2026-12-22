"""Pictures of the running game from fixed cameras (tools/look/README.md). This is the logic of
the test .blend that prep.py makes: it moves the camera to each shot, waits, takes a screenshot.
Environment: LOOK_SHOTS = shots .json, LOOK_OUT = output folder, LOOK_TAG = file name start,
LOOK_GAME = game/ folder, LOOK_SKY = sky state as JSON (optional), LL_LOOK = off or a level."""
import json, math, os, sys, time
import bge, bpy
from mathutils import Euler

E = os.environ
sys.path.insert(0, E['LOOK_GAME'])
import look
SHOTS = json.load(open(E['LOOK_SHOTS']))
SKY = json.loads(E['LOOK_SKY']) if E.get('LOOK_SKY') else None
SETTLE, WRITE = 20, 8  # frames before the picture, and after it (the file is written later)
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
            look.build(bpy.context.scene)
    cam.worldPosition = s['pos']
    cam.worldOrientation = Euler((math.pi / 2 + math.radians(s.get('pitch', 0)), 0, math.radians(s['yaw']))).to_matrix()
    look.frame(sc, None, s.get('inside'), SKY)
    st['n'] += 1
    if st['n'] == 3:
        st['t'] = time.perf_counter()
    if st['n'] == SETTLE:
        ms = (time.perf_counter() - st['t']) / (SETTLE - 3) * 1000
        bge.render.makeScreenshot(os.path.join(E['LOOK_OUT'], '%s_%s.png' % (E.get('LOOK_TAG', 'look'), s['name'])))
        print('SHOT %s %.1f ms' % (s['name'], ms), flush=True)
    if st['n'] >= SETTLE + WRITE:
        st['n'], st['shot'] = 0, st['shot'] + 1
