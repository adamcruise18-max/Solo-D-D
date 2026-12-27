"""Sound of the game (design/sound.md): steps, doors, rain, wind, room tone. A plug-in of
game/homeblock.py, so an error here turns only the sound off.

tick(scene, view, place, paused)   main.py, every tick; place = main._inside (None outside)
event(name)                        main.py, for what the player does: 'locked' or a home action id
                                   (soundmath.EVENTS)
set_volume(v)                      0..1 for all sound (start value: LL_VOLUME)

The device is the one of UPBGE (aud). All sounds are relative to the listener: no 3D places yet."""
import os
import random
import time

import aud

import homeblock
import look_model
import soundmath as S
from movemath import capsule_centre

FOLDER = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'sounds')
PAUSED = 0.35                        # loops in the pause menu and on the death screen
CLOSE_S = 0.45                       # the door closes this long after it opens
FAST_S = 1.0                         # quick fade after a door; a slow frame (a house loads) counts as 0.1 s
CREAK_S = (30.0, 90.0)               # seconds between two creaks of a house
FOOT_SIDE = 0.25                     # left and right foot
LOG = os.environ.get('LL_SOUND_LOG')   # QA: print each sound
_s = {'dev': None, 'files': {}, 'loops': {}, 'level': {}, 'steps': S.Steps(), 'pick': S.Pick(), 'ground': look_model.Ground(),
      'last': None, 'at': None, 'place': None, 'paused': True, 'fast': 0.0, 'queue': [], 'creak': 0.0, 'foot': 1, 'fire': False, 'sleep': None}


def _start():
    """Open the device and read all files into memory. Raises when there is no device."""
    d = aud.Device()
    for n in S.files():
        _s['files'][n] = aud.Sound.file(os.path.join(FOLDER, n + '.ogg')).cache()
    for n in S.LOOPS:
        _s['loops'][n] = _play(d, n, 0.0, loop=True)
        _s['level'][n] = 0.0
    _s['dev'] = d
    try:
        set_volume(float(os.environ.get('LL_VOLUME') or 1.0))
    except ValueError:
        set_volume(1.0)
    print('Last Light: sound ready,', len(_s['files']), 'files', flush=True)


def _play(dev, name, volume, pitch=1.0, side=0.0, loop=False):
    dev.lock()     # the first samples must have the right loudness
    try:
        h = dev.play(_s['files'][name])
        h.relative = True
        h.location = (side, 0.0, -1.0 if side else 0.0)
        h.volume, h.pitch = volume, pitch
        if loop:
            h.loop_count = -1
        return h
    finally:
        dev.unlock()


def _shot(kind, gain=1.0, side=0.0):
    """One of the recordings of a kind, a bit different each time."""
    name = '%s_%d' % (kind, _s['pick'](kind, S.SHOTS[kind]))
    _play(_s['dev'], name, S.GAIN[kind] * gain * random.uniform(.85, 1.1), random.uniform(.94, 1.06), side)
    if LOG:
        print('sound', '%.2f' % time.perf_counter(), name, flush=True)


def set_volume(v):
    if _s['dev'] is not None:
        _s['dev'].volume = min(max(v, 0.0), 1.0)


def event(name):
    """Sound for something that the player does. An unknown name is silent."""
    if _s['dev'] is None:
        return
    now = time.perf_counter()
    if name == 'sleep':
        _s['sleep'] = now
    for later, kind in S.sounds_for(name, _s['fire']):
        _s['queue'].append((now + later, kind))


def _under(player):
    """Material name of the ground under the player, or None."""
    p = player.worldPosition
    hit = player.rayCast((p.x, p.y, p.z - 1.4), (p.x, p.y, p.z), 0, '', 1, 0, 1)
    poly = hit[3] if len(hit) > 3 else None
    return poly.material_name if poly is not None else None


def _step(player, how, place):
    p = player.worldPosition
    if place is None:
        kind = S.ground_surface(_under(player), _s['ground'].snow)
    else:
        pre = place.get('pre')
        kind = S.floor_surface(pre['b']['layout'], pre['o'], (p.x, p.y, p.z - capsule_centre(0.0))) if pre else 'wood'
    _s['foot'] = -_s['foot']
    _shot('step_' + kind, S.STEP_GAIN[how], _s['foot'] * FOOT_SIDE)


def _room(place, view, p):
    """Label of the room under the player, only when a fire burns at home (no other sound needs it)."""
    pre = place.get('pre') if place and view.get('fire') else None
    hit = homeblock.room_at(pre['b']['layout'], pre['o'], p.x, p.y, p.z - capsule_centre(0.0)) if pre else None
    return hit[1].get('label') if hit else None


def tick(scene, view, place, paused):
    if _s['dev'] is None:
        _start()
    now = time.perf_counter()
    dt = now - _s['last'] if _s['last'] is not None else 0.0
    first, _s['last'] = _s['last'] is None, now
    _s['ground'].tick(view)
    key = place['door']['id'] if place else None
    player = scene.objects['Player']
    p = player.worldPosition
    at, was = (p.x, p.y), _s['at']
    _s['at'] = at

    if first or key != _s['place']:
        # a door; no door sound at the start and for a load or a new game from a menu
        if not (first or paused or _s['paused']):
            _shot('door_open')
            _s['queue'].append((now + CLOSE_S, 'door_close'))
        _s['place'], _s['fast'], _s['steps'], was = key, FAST_S, S.Steps(), None
        _s['creak'] = now + random.uniform(*CREAK_S)
    _s['paused'] = paused

    for q in [q for q in _s['queue'] if q[0] <= now]:
        _s['queue'].remove(q)
        _shot(q[1])
    if not paused and was is not None:
        moved = ((at[0] - was[0]) ** 2 + (at[1] - was[1]) ** 2) ** .5
        import bge  # only in the game player: make_blend.py also loads this module
        how = _s['steps'].move(moved, dt, bge.constraints.getCharacter(player).onGround)
        if how:
            _step(player, how, place)
    if key is not None and not paused and now > _s['creak']:
        _s['creak'] = now + random.uniform(*CREAK_S)
        _shot('creak', random.uniform(.5, 1.0), random.choice((-1.0, 1.0)))

    k = PAUSED if paused else 1.0
    fast = paused or _s['fast'] > 0
    _s['fast'] = max(0.0, _s['fast'] - min(dt, 0.1))
    _s['fire'] = view.get('fire', 0) > 0       # event() asks: did it burn before this action?
    if _s['sleep'] is not None:
        k *= S.dip(now - _s['sleep'])
        fast = True
        if now - _s['sleep'] > S.SLEEP_S:
            _s['sleep'] = None
    for n, goal in S.levels(view, key is not None, _room(place, view, p)).items():
        new = goal * k if first else S.fade(_s['level'][n], goal * k, dt, fast)
        if new != _s['level'][n]:
            _s['level'][n] = _s['loops'][n].volume = new
