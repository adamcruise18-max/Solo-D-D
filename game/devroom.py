# Dev room logic (game/README.md "Dev room"), run by game/devroom.blend every tick.
# Walk and look like the game (game/player.py). H shows or hides the hitbox wireframes.
# E takes or drops the thing you look at, left click throws it, R puts all things back, F3 shows
# the speed (design/object-physics.md, game/softphys.py).
# F4 runs the speed test (game/devspeed.py).
# Keys 1 to 5 change the light: sun, overcast, sunset, night, interior (devmaterials.LIGHTS).
import os, sys, time
import bge

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import devspeed
import player
from devmaterials import LIGHT_KEYS, sun_rotation

NUM_KEYS = ('ONEKEY', 'TWOKEY', 'THREEKEY', 'FOURKEY', 'FIVEKEY')


def set_light(scene, name):
    """Change the light to a preset. Colour, strength, lamps and sky go through bpy (devlight.py:
    UPBGE draws the bpy light data). The sun direction also goes on the game object, because
    the running game does not read bpy object rotations (PC test 2026-12-22)."""
    from mathutils import Euler
    import devlight
    devlight.apply(name)
    so = scene.objects.get('Sun')
    if so:
        so.worldOrientation = Euler(sun_rotation(name)).to_matrix()
    print('dev room light:', name, flush=True)


_phys = {'p': None, 'failed': False, 't': None, 'speed': False, 'line': '', 'dt': 1 / 60, 'hits': True, 'test': False, 'speedline': ''}


def _draw():
    """A small aim dot, the key help and (F3) the speed."""
    import blf
    W, H = bge.render.getWindowWidth(), bge.render.getWindowHeight()
    p = _phys['p']
    blf.enable(0, blf.SHADOW); blf.shadow(0, 3, 0, 0, 0, .9)
    for size, x, y, text in ((22, W / 2 - 5, H / 2 - 7, '+'), (14, 14, 14, _phys['line']), (18, 14, 40, _phys['speedline'])):
        blf.size(0, size); blf.color(0, 1, 1, 1, .9); blf.position(0, x, y, 0); blf.draw(0, text)
    blf.disable(0, blf.SHADOW)


def physics(scene):
    """Soft and stiff things. If this fails, the room still works as a viewer."""
    if _phys['failed']:
        return
    t = time.perf_counter()
    try:
        if _phys['p'] is None:
            import softphys
            _phys['p'] = softphys.Physics(scene, os.path.join(os.path.dirname(os.path.abspath(__file__)), 'devroom-physics.npz'))
            scene.post_draw.append(_draw)
        p, eye = _phys['p'], scene.objects['Eye']
        now = bge.logic.getClockTime()
        dt = 1 / 60 if os.environ.get('LL_AUTOPLAY') == 'physics' else min(.1, now - (_phys['t'] if _phys['t'] is not None else now))
        _phys['t'] = now
        _phys['dt'] += (dt - _phys['dt']) * .05
        kb, ms = bge.logic.keyboard.inputs, bge.logic.mouse.inputs
        if kb[bge.events.EKEY].activated:
            if p.held:
                p.drop()
            else:
                p.take(eye)
        if ms[bge.events.LEFTMOUSE].activated:
            p.throw(eye)
        if kb[bge.events.RKEY].activated:
            p.reset()
        if kb[bge.events.F3KEY].activated:
            _phys['speed'] = not _phys['speed']
        if kb[bge.events.F4KEY].activated or _phys['test']:
            _phys['test'] = False
            devspeed.start(scene, _phys)
        _phys['speedline'] = devspeed.step(scene, _phys) or ''
        if not _phys.get('pause'):
            p.frame(scene, eye, dt)
        devspeed.log_start(now, (time.perf_counter() - t) * 1e3)     # getClockTime() stands still in a tick
        _phys['line'] = 'E drop   Left click throw' if p.held else 'E take   R put all back   F4 speed test   Test area: behind the start point'
        if _phys['speed']:
            from softcore import lib
            _phys['line'] = '%.0f fps   cloth step %.1f ms (%s solver)   %d soft things move   ' % (1 / max(_phys['dt'], 1e-3), p.ms if p.awake() else 0, 'fast' if lib else 'slow', p.awake()) + devspeed.start_line() + _phys['line']
    except Exception:
        import traceback
        traceback.print_exc()
        _phys['failed'] = True


def frame(cont):
    scene = bge.logic.getCurrentScene()
    if os.environ.get('LL_AUTOPLAY') == 'physics':
        import devroom_qa
        devroom_qa.step(scene, _phys)       # cloud check: moves the player and takes pictures
    else:
        player.frame(scene, False)
    physics(scene)
    kb = bge.logic.keyboard.inputs
    if kb[bge.events.HKEY].activated:
        _phys['hits'] = not _phys['hits']
    if _phys['hits'] and _phys['p']:
        _phys['p'].draw_hitboxes(scene.objects['Eye'])
    for key, name in zip(NUM_KEYS, LIGHT_KEYS):
        if kb[getattr(bge.events, key)].activated:
            try:
                set_light(scene, name)
            except Exception as e:  # keep walking if this UPBGE build refuses a bpy change
                print('dev room light failed:', e, flush=True)
