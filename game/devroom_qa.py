"""Cloud check of the dev room physics (design/object-physics.md). devroom.py calls step() each tick
when LL_AUTOPLAY=physics: it looks at each test, uses the player's hands, takes pictures and writes
report.json to LL_QA_OUT, then ends the game. LL_QA_ONLY=name,name takes only those pictures."""
import json
import math
import os
import time

import bge
import numpy as np

import player
from devlayout import TEST_DEPTH, WALL

OUT = os.environ.get('LL_QA_OUT') or os.path.join(os.path.dirname(os.path.abspath(__file__)), 'qa-out')
CY = -WALL - TEST_DEPTH / 2     # middle of the test area
TIC = float(os.environ.get('LL_QA_TIC') or 1 / 60)     # 0.05 = the same at 20 frames a second
_s = {'n': 0, 'gen': None, 'wait': 0, 'rep': {'pictures': [], 'step_ms': [], 'errors': []}}


def look(scene, at, to):
    """Stand at (x, y) of the test area and look at (x, y, z)."""
    dx, dy = to[0] - at[0], to[1] - at[1]
    player.set_pose(scene, at[0], CY + at[1], .95, math.atan2(-dx, dy))
    player._state['pitch'] = math.atan2(to[2] - 1.65, math.hypot(dx, dy))
    from mathutils import Euler
    scene.objects['Eye'].localOrientation = Euler((math.pi / 2 + player._state['pitch'], 0, 0)).to_matrix()


def script(scene, phys):
    """Yields the number of ticks to run, or a picture name."""
    P = lambda: phys['p']
    eye = scene.objects['Eye']
    r = _s['rep']
    look(scene, (0, 3.9), (0, 0, .8))
    yield 2
    p = P()
    yield 'start'
    for k in range(10):
        yield 24
        r['step_ms'].append([p.awake(), round(p.ms, 2)])
    r['awake_after_4s'] = [s.row['name'] for s in p.soft if not s.body.asleep]
    r['moved_stiff'] = sorted((round((s.ob.worldPosition - s.start[0]).length, 2), s.row['name']) for s in p.stiff
                              if not s.row['name'].startswith('test/') and (s.ob.worldPosition - s.start[0]).length > .05)[-12:]
    r['under_floor'] = [s.row['name'] for s in p.stiff if s.ob.worldPosition.z < 0]
    r['soft_z'] = {s.row['name']: [round(float(v), 2) for v in (s.body.x[:, 2].min(), s.body.x[:, 2].max())] for s in p.soft if s.row['name'].startswith('test/')}
    looks = os.environ.get('LL_QA_PART') != 'hands'     # LL_QA_PART=hands: only the last half
    for name, at, to in () if not looks else (('bed', (-3.7, 1.9), (-5.2, -.1, .6)), ('chair', (-1.5, 1.5), (-2.6, 0, .5)),
                         ('barrel', (.9, 1.5), (-.3, 0, .5)), ('table', (2.4, 1.7), (2.4, 0, .7)),
                         ('pillows', (5.0, 1.7), (5.0, 0, .15)), ('curtain', (0, -.9), (0, -2.6, 1.0))):
        look(scene, at, to)
        yield 2
        yield name
    # hands: lift the blanket off the chair, and drop it on the floor
    cloth = next(s for s in p.soft if s.row['name'] == 'test/blanket2').body.x
    top = cloth[cloth[:, 2].argmax()] - (0, CY, 0)
    look(scene, (-2.6, 1.5), top)
    yield 2
    r['take_blanket'] = p.take(eye) and p.held[0].row['name']
    for k in range(30):
        look(scene, (-2.6, 1.5 + k * .03), (-2.6, .2, .85 + k * .03))
        yield 2
    yield 'lift'
    for k in range(60):     # step back, it hangs free, then look down a little
        look(scene, (-2.6 + k * .01, 2.37 + k * .02), (-2.6 + k * .01, .2, 1.72 - k * .012))
        yield 1
    yield 'hold1'
    yield 60
    yield 'hold2'
    hands, p._hands = p._hands, lambda *a: None       # the hand stays: walk round the blanket and look at it
    g = p.held[0].body.x.mean(0) - (0, CY, 0)
    look(scene, (g[0] - 1.7, g[1] + .5), g)
    yield 40
    yield 'hold_side'
    look(scene, (-2.0, 3.57), (-2.0, .2, 1.0))
    yield 2
    p._hands = hands
    r['held_speed'] = p.held and round(p.held[0].body.speed, 3)
    p.throw(eye)
    yield 150
    look(scene, (-2.6, 2.3), (-2.6, -.8, .1))
    yield 'thrown'
    # walk through the curtain
    for k in range(50):
        look(scene, (.45, -1.6 - k * .02), (.45, -3.6, 1.2))
        yield 2
    look(scene, (.3, -2.6 + 1.9), (.3, -3.6, 1.0))
    yield 'walk'
    # a stiff thing thrown at the pillow
    rock = next(s for s in p.stiff if s.row['name'] == 'test/rock3').ob
    look(scene, (4.55, 1.1), (rock.worldPosition.x, rock.worldPosition.y - CY, rock.worldPosition.z + .05))
    yield 2
    r['take_rock'] = p.take(eye) and p.held[0].row['name']
    look(scene, (4.55, .95), (4.55, 0, 1.0))
    yield 40
    yield 'rock_up'
    p.drop()
    yield 60
    yield 'rock_drop'
    yield 240
    r['awake_end'] = [(s.row['name'], round(s.body.speed, 3), len(s.body.touching)) for s in p.soft if not s.body.asleep]
    p.reset()
    yield 30
    r['reset_ok'] = all((s.ob.worldPosition - s.start[0]).length < 1.5 for s in p.stiff)


def throws(scene, phys):
    """LL_QA_PART=throws: throw each stiff thing over the empty floor and measure what it does.
    The report has, for each thing: [bounce (m up again after the first touch), slide (m from the
    first touch to the end), seconds until it is still, lowest height of its middle]."""
    look(scene, (0, 3.9), (0, -4, 1.65))
    yield 2
    p, eye = phys['p'], scene.objects['Eye']
    for s in p.stiff:
        if s.row['name'].startswith('test/'):
            s.ob.worldPosition.z += 40; s.ob.suspendDynamics()
    for o in scene.objects:
        if o.name.startswith('test/') and not o.parent:
            o.worldPosition = (0, 0, -40)
    todo = [s for s in p.stiff if not s.row['name'].startswith('test/') and s.row['kg'] <= 25]
    out = _s['rep']['throws'] = {}
    for at in range(0, len(todo), 9):
        batch = todo[at:at + 9]
        log = {}
        for k, s in enumerate(batch):
            s.freeze(False)
            s.ob.worldPosition = (-8 + 2 * k, CY + 3.2, 1.6)
            p.held = (s, None)
            p.throw(eye)
            log[s] = {'t': None, 'min': 9, 'up': 0, 'at': None, 'still': 0}
        for i in range(int(5 / TIC)):
            yield 0
            for s, l in log.items():
                q, v = s.ob.worldPosition, s.ob.worldLinearVelocity
                if l['at'] is None and i > 2 and v.z > l['v'] + .3:
                    l['at'] = q.copy()
                l['v'] = v.z
                l['min'] = min(l['min'], q.z)
                if l['at'] is not None:
                    l['up'] = max(l['up'], q.z - l['min'])
                if v.length > .05 or s.ob.worldAngularVelocity.length > .2:
                    l['still'] = (i + 1) * TIC
        for s, l in log.items():
            q = s.ob.worldPosition
            out[s.row['name']] = [round(l['up'], 2), round((q - l['at']).xy.length, 2) if l['at'] else None, round(l['still'], 1), round(l['min'], 3)]
            s.ob.worldPosition, s.ob.worldOrientation = s.start
            s.ob.worldLinearVelocity = (0, 0, 0); s.ob.worldAngularVelocity = (0, 0, 0)


def holds(scene, phys):
    """LL_QA_PART=holds: a picture of each thing of LL_QA_ONLY (or all) in the player's hands."""
    look(scene, (0, 3.9), (0, 0, 1.45))
    yield 2
    p = phys['p']
    names, _s['only'] = _s['only'], []
    phys['hits'] = False
    todo = [s for s in p.stiff + p.soft if s.row['kg'] <= 25 and s.row['name'].split('/')[1] in names or not names and not s.row['name'].startswith('test')]
    for s in todo:
        if hasattr(s, 'freeze'):
            s.freeze(False)
            s.ob.worldPosition = (0, CY + 2.6, 1.3); s.at = np.array(s.ob.worldPosition)
            p.held = (s, None)
        else:
            s.body.place((0, CY + 2.8, 1.3)); s.old = None
            p.hold_soft(s, s.body.x[s.body.x[:, 2].argmax()], scene.objects['Eye'])
        yield 60
        yield s.row['name'].replace('/', '-')
        p.drop()
        if hasattr(s, 'freeze'):
            s.ob.worldPosition, s.ob.worldOrientation = s.start; s.at = np.array(s.ob.worldPosition)
            s.ob.worldLinearVelocity = (0, 0, 0); s.ob.worldAngularVelocity = (0, 0, 0)
        else:
            s.body.place(s.row['pos']); s.old = None; s.shown = False


def stack(scene, phys):
    """LL_QA_PART=stack: a blanket falls on the one that lies over the chair, then the player lifts it."""
    look(scene, (-1.2, 1.5), (-2.6, 0, .55))
    yield 150
    p, eye = phys['p'], scene.objects['Eye']
    s = next(s for s in p.soft if s.row['name'] == 'test/blanket3')
    s.body.place((-2.45, CY + .1, 1.35), [[.8, -.6, 0], [.6, .8, 0], [0, 0, 1]]); s.old = None
    yield 150
    yield 'stack'
    top = s.body.x[s.body.x[:, 2].argmax()]
    look(scene, (-2.2, 1.7), top - (0, CY, 0))
    p.hold_soft(s, top, eye)
    look(scene, (-2.2, 1.7), (-2.6, 0, 1.0))
    yield 150
    yield 'stack_up'


def speed(scene, phys):
    """LL_QA_PART=speed: real time of a frame (ms), and the part of it in the Python physics, while
    all is still, while the player holds a blanket, and after a throw."""
    bge.logic.setUseExternalClock(False)
    bge.render.setVsync(0); bge.logic.setMaxLogicFrame(1)
    from softphys import Physics
    cost, first = [0.0], []
    frame = Physics.frame

    def timed(self, *a):
        t = time.perf_counter(); frame(self, *a); t = time.perf_counter() - t
        cost[0] += t; first.append(round(t * 1e3, 1))
    Physics.frame = timed
    out = _s['rep']['speed'] = {'objects': len(scene.objects), 'meshes': sum(1 for o in scene.objects if o.visible and len(o.meshes))}

    def measure(name, n=30):
        cost[0] = 0; t = time.perf_counter()
        for _ in range(n):
            bge.logic.setRender(True)
            yield -1
        out[name] = [round((time.perf_counter() - t) / n * 1e3, 1), round(cost[0] / n * 1e3, 2)]
    p, eye = None, scene.objects['Eye']
    look(scene, (0, 3.9), (0, 0, .8))
    yield 200
    p = phys['p']
    out['start'] = {'physics ms, worst of the first 120 ticks': max(first[:120]), 'mean': round(sum(first[:120]) / 120, 1), 'soft things awake': p.awake()}
    yield from measure('still, test area')
    look(scene, (0, 3.9), (0, 30, 1.6))
    yield from measure('still, all assets')
    look(scene, (-2.2, 1.7), (-2.6, 0, 1.0))
    s = next(s for s in p.soft if s.row['name'] == 'test/blanket2')
    p.hold_soft(s, s.body.x[s.body.x[:, 2].argmax()], eye)
    yield from measure('hold a blanket')
    s = next(s for s in p.stiff if s.row['name'] == 'items/rifle')
    p.drop(); yield 200
    p.held = (s, None); s.ob.worldPosition = eye.worldPosition
    yield from measure('hold a rifle')
    p.drop()
    look(scene, (-1.6, 5.2), (-1.6, 11, .9))     # the first rows, for a picture of the pedestals
    yield 30
    yield 'rows'
    yield 5
    phys['test'] = True         # the F4 test itself
    for _ in range(7 * 110 + 125):
        bge.logic.setRender(True)
        yield -1
    out['F4'] = phys['speedline']
    yield 'speedtest'
    yield 5


def settle(scene, phys):
    """LL_QA_PART=settle: let all cloth fall, then write devroom-settled.npz next to the .blend."""
    look(scene, (0, 3.9), (0, 0, .8))
    yield 420
    p = phys['p']
    _s['rep']['awake'] = [s.row['name'] for s in p.soft if not s.body.asleep]
    p.save_settled(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'devroom-settled.npz'))


def step(scene, phys):
    if phys['failed']:
        _s['rep']['errors'].append('physics failed, see the log')
        return finish()
    if _s['gen'] is None:
        os.makedirs(OUT, exist_ok=True)
        _s['gen'] = {'throws': throws, 'holds': holds, 'stack': stack, 'speed': speed, 'settle': settle}.get(os.environ.get('LL_QA_PART'), script)(scene, phys)
        _s['only'] = [x for x in os.environ.get('LL_QA_ONLY', '').split(',') if x]
        _s['t'] = time.time()
        bge.logic.setUseExternalClock(True)     # one tick is 1/60 s here, also when a tick is slow
        _s['clock'] = bge.logic.getClockTime()
    if os.environ.get('LL_QA_PART') != 'speed':
        _s['clock'] += TIC * 1.01     # a bit more than one tick, or a frame can run no tick and stop here
        bge.logic.setClockTime(_s['clock'])
    if _s['wait'] > 0:
        _s['wait'] -= 1
        return
    try:
        g = next(_s['gen'])
    except StopIteration:
        return finish()
    except Exception as e:
        import traceback
        traceback.print_exc()
        _s['rep']['errors'].append(repr(e))
        return finish()
    if isinstance(g, str):
        if not _s['only'] or g in _s['only']:
            bge.logic.setRender(True)
            bge.render.makeScreenshot(os.path.join(OUT, g + '.png'))
            _s['rep']['pictures'].append(g)
            _s['wait'] = 4
            _s['pic'] = True
    elif g >= 0:        # -1: one tick, and draw it
        bge.logic.setRender(False)
        _s['wait'] = g


def finish():
    _s['rep']['seconds'] = round(time.time() - _s.get('t', time.time()))
    with open(os.path.join(OUT, 'report.json'), 'w', encoding='utf8') as f:
        f.write('{\n' + ',\n'.join('"%s": %s' % (k, json.dumps(v)) for k, v in _s['rep'].items()) + '\n}\n')
    print('dev room physics check:', OUT, flush=True)
    os._exit(0)
