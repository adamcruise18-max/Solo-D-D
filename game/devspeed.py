"""The speed test of the dev room (key F4, about 20 seconds). It turns parts of the picture off, one
after the other, and measures the time of a frame. The result is on the screen and in
devroom-speed.json next to this file. step(scene, phys) runs each tick and gives a line of text."""
import json
import os
import time

import bge
import bpy

FRAMES, SKIP = 90, 20       # frames to measure, and frames to wait after a change
WARM = 120                  # more frames to wait before the first test
START = 20.0                # seconds after the start of the room that log_start() watches
_s = {'on': False}
_start = {'t0': None, 'last': 0.0, 'rows': []}


def log_start(now, physics_ms):
    """Call each tick. For each of the first seconds: frames, the longest frame and the longest
    physics part (ms). It shows if a slow start comes from the physics or from the picture."""
    a = _start
    if a['t0'] is None:
        a.update(t0=now, last=now)
        return
    k = int(now - a['t0'])
    if k >= START:
        return
    while len(a['rows']) <= k:
        a['rows'].append([0, 0.0, 0.0])
    r = a['rows'][k]
    r[0] += 1
    r[1] = max(r[1], round((now - a['last']) * 1e3, 1)); r[2] = max(r[2], round(physics_ms, 1))
    a['last'] = now


def start_line():
    """The start of the room in one line of text for the F3 display."""
    rows = _start['rows']
    if not rows:
        return ''
    slow = sum(1 for r in rows if r[0] < 30)
    return 'start: %d s below 30 fps, longest frame %.0f ms, longest physics %.0f ms   ' % (slow, max(r[1] for r in rows), max(r[2] for r in rows))


def start(scene, phys):
    sun = bpy.data.objects['Sun'].data
    e = bpy.context.scene.eevee
    assets = [o for o in scene.objects if o.visible and ('/' in o.name or o.name.startswith('soft:'))]
    text = [o for o in scene.objects if o.name.startswith(('names:', 'maps:'))]

    def show(obs, on):
        for o in obs:
            o.visible = on
    _s.update(on=True, n=-WARM, k=0, out={}, hits=phys['hits'], tests=[
        ('all', lambda: None, lambda: None),
        ('no physics', lambda: phys.update(pause=True), lambda: phys.update(pause=False)),
        ('no green lines', lambda: phys.update(hits=False), lambda: phys.update(hits=_s['hits'])),
        ('no text', lambda: show(text, False), lambda: show(text, True)),
        ('no shadows', lambda: setattr(sun, 'use_shadow', False), lambda: setattr(sun, 'use_shadow', True)),
        ('no assets', lambda: show(assets, False), lambda: show(assets, True)),
        ('no fast GI', lambda: setattr(e, 'use_fast_gi', False), lambda: setattr(e, 'use_fast_gi', True)),
    ])
    bge.render.setVsync(bge.render.VSYNC_OFF)


def step(scene, phys):
    """The text for the screen, or None when no test was made."""
    if not _s['on']:
        return _s.get('line')
    name, off, back = _s['tests'][_s['k']]
    if _s['n'] == 0:         # below 0: warm-up
        off()
    _s['n'] += 1
    if _s['n'] == SKIP:
        _s['t'] = time.perf_counter()
    if _s['n'] >= SKIP + FRAMES:
        back()
        _s['out'][name] = round((time.perf_counter() - _s['t']) / FRAMES * 1e3, 1)
        _s.update(n=0, k=_s['k'] + 1)
        if _s['k'] == len(_s['tests']):
            _s['on'] = False
            bge.render.setVsync(bge.render.VSYNC_ADAPTIVE)
            _s['out']['window'] = [bge.render.getWindowWidth(), bge.render.getWindowHeight()]
            _s['out']['start'] = _start['rows']
            _s['out']['objects'] = len(scene.objects)
            _s['line'] = 'Speed test (ms a frame): ' + '   '.join('%s %s' % (k, v) for k, v in _s['out'].items() if k not in ('window', 'objects', 'start'))
            with open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'devroom-speed.json'), 'w', encoding='utf8') as f:
                json.dump(_s['out'], f, indent=1)
            return _s['line']
    return 'Speed test %d of %d: %s. Do not move.' % (_s['k'] + 1, len(_s['tests']), name)
