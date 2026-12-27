"""The speed test of the dev room (key F4, about 15 seconds). It turns parts of the picture off, one
after the other, and measures the time of a frame. The result is on the screen and in
devroom-speed.json next to this file. step(scene, phys) runs each tick and gives a line of text."""
import json
import os
import time

import bge
import bpy

FRAMES, SKIP = 90, 20       # frames to measure, and frames to wait after a change
_s = {'on': False}


def start(scene, phys):
    sun = bpy.data.objects['Sun'].data
    e = bpy.context.scene.eevee
    assets = [o for o in scene.objects if o.visible and ('/' in o.name or o.name.startswith('soft:'))]
    text = [o for o in scene.objects if o.name.startswith(('names:', 'maps:'))]

    def show(obs, on):
        for o in obs:
            o.visible = on
    _s.update(on=True, n=0, k=0, out={}, hits=phys['hits'], tests=[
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
    if _s['n'] == 0:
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
            _s['out']['objects'] = len(scene.objects)
            _s['line'] = 'Speed test (ms a frame): ' + '   '.join('%s %s' % (k, v) for k, v in _s['out'].items() if k not in ('window', 'objects'))
            with open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'devroom-speed.json'), 'w', encoding='utf8') as f:
                json.dump(_s['out'], f, indent=1)
            return _s['line']
    return 'Speed test %d of %d: %s. Do not move.' % (_s['k'] + 1, len(_s['tests']), name)
