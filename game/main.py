# UPBGE entry (game/README.md). In the .blend: one object with an Always sensor (True level
# triggering) and a Python controller in Module mode: main.frame. Add the game/ folder to
# the Python path (the .blend sits in game/).
import json, os, sys, time
import bge

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from ll_rules import Rules
from ui import inventory, hud
import player
import rooms
from homeblock import Plugins
from doors import door_ahead, outside_spot, prompt as door_prompt, opens, dna_rooms
from movemath import capsule_centre

TIME_SCALE = 12  # game seconds per real second (src/core/realtime.js)
_rules = None
_last = None
_carry = 0.0
_view = None
_doors, _home_id, _spawn_z = [], None, 0.0
_inside = None          # {'door': street door, 'inner': inside door, 'z': capsule z outside}
_msg, _msg_until = [], 0.0
_visited = {}
_plugins = None         # game/sky.py, game/look.py: frame(scene, view, inside)
MSG_SECONDS = 5.0
DNA = os.path.join(HERE, 'interiors', 'dna')  # house DNA files (interiors thread)


def frame(cont):
    global _rules, _last, _carry, _view, _doors, _home_id, _spawn_z, _plugins
    if _rules is None:
        _plugins = Plugins()
        _rules = Rules(os.path.join(HERE, 'rules.js'), os.path.join(HERE, 'places.js'))
        save = os.path.join(HERE, 'save.json')
        if os.path.exists(save):
            with open(save, encoding='utf8') as f:
                _rules.load(f.read())
        else:
            _rules.new_game(int(time.time()) % (2 ** 31))
        _last = time.perf_counter()
        v = _view = _rules.view()
        print('Last Light: rules ready', v['clock'], 'pack', v['pack']['cols'], 'x', v['pack']['rows'], flush=True)
        world = os.path.join(HERE, 'world')
        with open(os.path.join(world, 'doors.json'), encoding='utf8') as f:
            _doors = json.load(f)
        with open(os.path.join(world, 'spawn.json'), encoding='utf8') as f:
            sp = json.load(f)
        _home_id, _spawn_z = sp['door'], sp['z']
        _resume_inside(v)
    now = time.perf_counter()
    dt = min(now - _last, 0.25); _last = now
    # real-time clock: game minutes from real seconds, given to the rules in whole minutes
    _carry += dt * TIME_SCALE / 60.0
    if _carry >= 1.0:
        whole = int(_carry); _carry -= whole
        _view = _rules.advance(whole)
    was_open = inventory.is_open()
    ui_open = inventory.frame(_rules)
    if was_open and not ui_open:
        _view = _rules.view()  # items used in the inventory change the needs
    sc = bge.logic.getCurrentScene()
    player.frame(sc, ui_open)
    text = None if ui_open else _doors_frame(sc)
    _plugins.call('frame', sc, _view, _inside['door']['id'] if _inside else None)
    hud.frame(_view, hidden=ui_open, prompt=text, message=_msg if time.perf_counter() < _msg_until else None)
    if bge.logic.keyboard.inputs[bge.events.F5KEY].activated:
        with open(os.path.join(HERE, 'save.json'), 'w', encoding='utf8') as f:
            f.write(_rules.save())


def _say(lines):
    global _msg, _msg_until
    _msg, _msg_until = [l for l in lines if l][-3:], time.perf_counter() + MSG_SECONDS


def _visited_door(d):
    if d['id'] not in _visited:
        _visited[d['id']] = bool(_rules.visited(d['id']))
    return _visited[d['id']]


def _view_key():
    loc = _rules.view()['location']
    return loc.get('id') or loc.get('kind', 'home')


def _go_in(sc, d, z_out):
    """Build the room of the current place and put the player 1 m inside, looking in."""
    global _inside
    inner = rooms.build(_rules.room(), _view_key())
    player.set_pose(sc, inner['x'], inner['y'] + 1.0, capsule_centre(rooms.ORIGIN[2]), 0.0)
    _inside = {'door': d, 'inner': inner, 'z': z_out}


def _ground_z(sc, x, y, top=500.0):
    """Height of the street ground (objects named ground_*) below (x, y, top), or None.
    Roofs, trees and props on the way down are passed (the ray goes on below them)."""
    p = sc.objects['Player']
    for _ in range(8):
        hit, pos, _n = p.rayCast((x, y, top - 600.0), (x, y, top), 0)
        if not hit:
            return None
        if hit.name.startswith('ground'):
            return pos.z
        top = pos.z - 0.01
    return None


def _resume_inside(v):
    """A save made inside a house: go back into that room."""
    loc = v['location']
    if loc.get('kind') != 'house':
        return
    d = next((e for e in _doors if 'b:' + e['id'] == loc.get('id')), None)
    sc = bge.logic.getCurrentScene()
    if d:
        _go_in(sc, d, None)
    else:
        _rules.leave()  # a house of the old web map: walk back out


def _doors_frame(sc):
    """Door prompt and E (game/README.md, "Doors and rooms"). Returns the prompt text or None."""
    global _inside, _view
    x, y, z, yaw = player.pose(sc)
    e = bge.logic.keyboard.inputs[bge.events.EKEY].activated
    if _inside:
        d = door_ahead([_inside['inner']], x, y, yaw)
        if not d:
            return None
        if e:
            res = _rules.leave()
            rooms.clear()
            ox, oy, oyaw = outside_spot(_inside['door'])
            gz = _ground_z(sc, ox, oy, _inside['z'] + 1.5 if _inside['z'] is not None else 500.0)
            if gz is not None:
                z_out = capsule_centre(gz)
            elif _inside['z'] is not None:
                z_out = _inside['z'] + 0.1
            else:
                z_out = capsule_centre(_spawn_z)  # no ground found after a reload: home ground height
            player.set_pose(sc, ox, oy, z_out, oyaw)
            _inside = None
            _say(res.get('text', []))
            _view = _rules.view()
        return 'E  Go outside'
    d = door_ahead(_doors, x, y, yaw)
    if not d:
        return None
    home = d['id'] == _home_id
    text = door_prompt(d, home, _visited_door(d) if opens(d) else False)
    if e:
        if not (home or opens(d)):
            _say(['The door is locked.'])
        else:
            res = _rules.door({'id': d['id'], 'kind': d['kind'], 'street': d.get('street'),
                               'place': d.get('place'), 'name': d.get('name'), 'home': home,
                               'rooms': None if home else dna_rooms(DNA, d['id'])})
            _visited[d['id']] = True
            _say(res.get('text', []))
            if res.get('inside'):
                _go_in(sc, d, z)
            _view = _rules.view()
    return text
