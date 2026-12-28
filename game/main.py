# UPBGE entry (game/README.md). In the .blend: one object with an Always sensor (True level
# triggering) and a Python controller in Module mode: main.frame. Add the game/ folder to
# the Python path (the .blend sits in game/).
import json, math, os, sys, time
import bge

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from ll_rules import Rules
import savefile
import homeacts
import animals
from ui import inventory, hud, menu
import player
import rooms
import homeblock as H
import interiors as I
from homeblock import Plugins
from doors import looks_at, door_ahead, outside_spot, prompt as door_prompt, opens, dna_rooms
from movemath import capsule_centre, activity
import drawdist  # draw distance by kind of object (design/speed-techniques.md)

TIME_SCALE = 12  # game seconds per real second (src/core/realtime.js)
_rules = None
_last = None
_carry = 0.0
_moved = {'m': 0.0, 's': 0.0, 'at': None}  # metres walked since the last clock step (QA B4)
STEP_MAX_M = 5.0  # more in one frame is a door or a load, not a walk
_view = None
_doors, _home_id, _spawn_z = [], None, 0.0
_inside = None          # {'door': street door, 'inner': inside door, 'z': capsule z outside}
_msg, _msg_until = [], 0.0
_visited = {}
_plugins = None         # game/sky.py, game/look.py: frame(scene, view, inside)
_pre = {}               # door id -> prebuilt inside {'b', 'o', 'objs'} (home block, game/homeblock.py)
_home_table = None      # home actions by room (game/interiors/home_actions.json)
_fade = {'t': None, 'do': None}  # sleep and rest: fade to black, act, fade back (QA H4)
_flash = {'on': None}   # flashlight lamp state last set (QA H9)
FLASH_W = 60.0          # watts of the spot lamp when the flashlight is on
_locked = {}            # door id: kick odds in %, for locked doors that ask first (QA H10)
_show_log = [False]     # J: the last lines of the message log
_start_pose = []        # player pose at the start: new game and load from the death screen
_grass_wait = [0]       # ticks until grass.reset() after a grass block came or went (stream)
_rooms = None           # rules rooms() of the house you are in (cache)
_bld = {}               # door id -> (building, inside origin), for insides that load later
_stream = None          # game/stream.py: insides from game/stream/ (LL_STREAM builds)
STREAM_INDEX = os.path.join(HERE, 'stream', 'index.json')
try:
    import grass        # 3D grass chunks near the player (plants thread)
except ImportError:
    grass = None
MSG_SECONDS = 5.0
AUTOPLAY = os.environ.get('LL_AUTOPLAY')
WEATHER = os.environ.get('LL_WEATHER')  # speed tests: the sky and look plug-ins see this weather type
SAVE = os.environ.get('LL_SAVE') or os.path.join(HERE, 'save.json')  # F5 and load at start
DNA = (os.path.join(HERE, 'interiors', 'dna'),     # house DNA files (interiors thread)
       os.path.join(HERE, 'interiors', 'places'))  # shops, school, civic: place DNA, same search_rooms


def frame(cont):
    global _rules, _last, _carry, _view, _doors, _home_id, _spawn_z, _plugins
    if _rules is None:
        _plugins = Plugins()
        _rules = Rules(os.path.join(HERE, 'rules.js'), os.path.join(HERE, 'places.js'))
        if savefile.read(SAVE, _load_alive) is None:  # no save, or all damaged (QA B8)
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
        drawdist.start(bge.logic.getCurrentScene())  # camera far distance; autoplay QA modes can set less
        if os.environ.get('LL_CUT'):
            _cut(bge.logic.getCurrentScene(), os.environ['LL_CUT'])
        _prebuilt(bge.logic.getCurrentScene())
        _start_stream(bge.logic.getCurrentScene())
        bge.logic.setExitKey(bge.events.PAUSEKEY)  # Esc opens the pause menu (QA B7)
        _start_pose[:] = player.pose(bge.logic.getCurrentScene())
        _resume_inside(v)
    now = time.perf_counter()
    dt = min(now - _last, 0.25); _last = now
    _menu_action(menu.frame(_view.get('dead'), inventory.is_open()))
    paused = menu.is_open()
    if paused:
        dt = 0.0  # time stops in the menus and on the death screen
    # real-time clock: game minutes from real seconds, given to the rules in whole minutes
    _carry += dt * TIME_SCALE / 60.0
    _moved['s'] += dt
    if _carry >= 1.0:
        whole = int(_carry); _carry -= whole
        _view = _rules.advance(whole, activity(_moved['m'], _moved['s'], inside=bool(_inside)), _moved['m'])
        _moved['m'] = _moved['s'] = 0.0
    was_open = inventory.is_open()
    ui_open = paused or inventory.frame(_rules)
    if was_open and not ui_open:
        _view = _rules.view()  # items used in the inventory change the needs
    sc = bge.logic.getCurrentScene()
    player.frame(sc, ui_open)
    p = sc.objects['Player'].worldPosition
    if _moved['at'] is not None:
        step = math.hypot(p.x - _moved['at'][0], p.y - _moved['at'][1])
        if step < STEP_MAX_M:
            _moved['m'] += step
    _moved['at'] = (p.x, p.y)
    if _stream is not None:
        p = sc.objects['Player'].worldPosition
        x, y = (_inside['door']['x'], _inside['door']['y']) if _inside else (p.x, p.y)  # inside: from its door
        _stream.tick(x, y, _inside['door']['id'] if _inside else None)
    if _grass_wait[0]:
        _grass_wait[0] -= 1
        if not _grass_wait[0] and grass is not None:
            grass.reset()
    elif grass is not None and not _inside:
        p = sc.objects['Player'].worldPosition
        grass.frame(sc, (p.x, p.y))
    if not _inside:
        p = sc.objects['Player'].worldPosition
        drawdist.frame(sc, (p.x, p.y))
    text = None if ui_open else _doors_frame(sc)
    an = animals.frame(sc, _rules, dt, _inside, ui_open, text is None, _ground_z,
                       next((d for d in _doors if d['id'] == _home_id), None))
    if an:
        text = text or (None if ui_open else an['prompt'])
        if an['say']:
            _say(an['say'])
        if an['dirty']:
            _view = _rules.view()
        for name in an['events']:
            _plugins.call('event', name)
    pv = _view if not WEATHER else dict(_view, weather=dict(_view.get('weather') or {}, type=WEATHER))
    _plugins.frame(sc, pv, _inside['door']['id'] if _inside else None)
    _plugins.call('tick', sc, pv, _inside, paused, only='sound')
    if bge.logic.keyboard.inputs[bge.events.LKEY].activated and not ui_open:
        before = _view['log'][-1] if _view['log'] else None
        _view = _rules.act('action', 'flashlight')  # L: flashlight on or off (QA H9)
        log = _view['log']
        _say([e['text'] for e in (log[log.index(before) + 1:] if before in log else log[-1:])])
    _flash_frame(sc)
    if bge.logic.keyboard.inputs[bge.events.JKEY].activated and not ui_open:
        _show_log[0] = not _show_log[0]  # J: message log (QA step 2)
    msg = _msg if time.perf_counter() < _msg_until else None
    if _show_log[0]:
        msg = ['Log (J to close):'] + [e['text'] for e in _view['log'][-6:]]
    hud.frame(_view, hidden=ui_open and not paused, prompt=text, message=msg, fade=_fade_frame(),
              dot=bool(an and an['aim']))
    if bge.logic.keyboard.inputs[bge.events.F5KEY].activated and not paused:
        save()
    if AUTOPLAY:
        import autoplay  # QA run (game/autoplay.py), only with LL_AUTOPLAY set
        autoplay.step(sys.modules[__name__], sc)


def _flash_frame(sc):
    """The flashlight lamp on the eye (make_blend.py) shines when view()['light']['on']."""
    on = bool((_view.get('light') or {}).get('on'))
    if on == _flash['on']:
        return
    fl = sc.objects.get('LL_flashlight')
    if fl is None:
        return  # an older .blend: no lamp
    fl.blenderObject.data.energy = FLASH_W if on else 0.0
    _flash['on'] = on


def _menu_action(act):
    """Do what the pause menu or the death screen asks (game/ui/menumodel.py)."""
    if act == 'save' and save():
        _say(['Game saved.'])
    elif act == 'save_quit':
        save()
        _quit()
    elif act == 'quit':
        _quit()
    elif act in ('new', 'load'):
        _restart(act == 'new')


def _quit():
    if _stream is not None:
        stream.quit_game()  # the engine's own exit crashes after streaming (game/stream.py)
    bge.logic.endGame()


def _restart(new):
    """Death screen: a new game, or the last save, from the start spot (or that save's house)."""
    global _view, _carry
    sc = bge.logic.getCurrentScene()
    if not new and savefile.read(SAVE, _load_alive) is None:
        _say(['There is no save to load.'])
        return
    if _inside:
        leave(sc, autosave=False)
    if new:
        _rules.new_game(int(time.time()) % (2 ** 31))
        _rules.outside()
    player.set_pose(sc, *_start_pose)
    animals.reset()
    _carry = 0.0
    _resume_inside(_rules.view())
    _view = _rules.view()


def _load_alive(text):
    """Load a save; a save with a dead player counts as damaged, so an older one loads."""
    v = _rules.load(text)
    if v.get('dead'):
        raise ValueError('the player is dead in this save')
    return v


def save(path=None):
    """Save the game (game/savefile.py: new file, then swap; the last 3 are kept).
    A dead player is not saved: "Load the last save" must give a living one."""
    if _rules.view().get('dead'):
        return False
    try:
        savefile.write(path or SAVE, _rules.save())
        return True
    except OSError as e:
        print('Last Light: save failed:', e, flush=True)
        _say(['The game could not be saved.'])
        return False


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


def _prebuilt(sc):
    """Find the prebuilt insides (make_blend.py, build_homeblock.py) and hide them all."""
    blds = H.buildings(HERE)
    O = H.origins(blds, _spawn_z)
    by_key = {}
    for b in blds:
        _bld[b['id']] = (b, O[b['id']])
        _pre[b['id']] = by_key[b['layout']['key']] = {'b': b, 'o': O[b['id']], 'objs': []}
    keys = set(by_key)
    for ob in sc.objects:
        k = H.group_of(ob.name, keys)
        if k:
            by_key[k]['objs'].append(ob)
    for p in list(_pre.values()):
        if not p['objs']:  # not in this .blend (old build): use the grey room
            del _pre[p['b']['id']]
        _show(p, False)
    print('Last Light: %d prebuilt insides, %d objects' % (len(_pre), sum(len(p['objs']) for p in _pre.values())), flush=True)


def _start_stream(sc):
    """Streamed build (game/stream/index.json): insides load near their doors and go again."""
    global _stream
    if not os.path.exists(STREAM_INDEX):
        return
    import stream as S
    globals()['stream'] = S
    _stream = S.Stream(sc, STREAM_INDEX, on_load=_on_load, on_free=_on_free,
                       log=lambda *a: print(*a, flush=True))  # flushed: a crash keeps the last lines
    bge.logic.setExitKey(bge.events.PAUSEKEY)  # ESC is handled in frame()
    kinds = [p.get('kind', 'inside') for p in _stream.pieces.values()]
    print('Last Light: streaming %d insides, %d grass blocks' % (kinds.count('inside'), kinds.count('grass')), flush=True)


def _on_load(pid, objs):
    if pid not in _bld:  # a grass block: grass.frame reads the chunk list again
        _grass_wait[0] = 2
        return
    b, o = _bld[pid]
    p = _pre[pid] = {'b': b, 'o': o, 'objs': objs, 'stream': True}
    _show(p, False)
    _plugins.call('refresh', bge.logic.getCurrentScene())  # look.refresh: read the lamps again (PR 97)


def _on_free(pid):
    if pid not in _bld:  # its chunks end this tick: no grass.frame until they are gone
        _grass_wait[0] = 2
        return
    _pre.pop(pid, None)
    _plugins.call('refresh', bge.logic.getCurrentScene())


def _has_inside(pid):
    return pid in _pre or (_stream is not None and _stream.has(pid))


def _cut(sc, spec):
    """Speed tests only (LL_CUT="Interior ,Grass"): end every object whose collection name
    starts with one of the comma-separated prefixes, to measure what each part costs."""
    pre = tuple(x for x in spec.split(',') if x)
    n = 0
    for ob in list(sc.objects):
        bo = ob.blenderObject
        if bo is not None and any(c.name.startswith(pre) for c in bo.users_collection):
            ob.endObject(); n += 1
    print('Last Light: LL_CUT %r ended %d objects' % (spec, n), flush=True)


def _show(p, on):
    """Show or hide one prebuilt inside. A hidden object is not drawn, but a hidden light may
    still shine in EEVEE, so lights also go to energy 0 (and back), unless game/look.py is on:
    it switches the room lamps itself (only the ones near the eye)."""
    look = _plugins.mods.get('look')
    # look.py switches the lamps (it reads streamed ones again in refresh(), PR 97); an older
    # look.py knows only the lamps of the first frame, so main.py switches streamed ones
    lamps = look is None or (p.get('stream') and not hasattr(look, 'refresh'))
    for ob in p['objs']:
        ob.visible = on
        if lamps and hasattr(ob, 'energy'):
            if '_ll_energy' not in ob:
                ob['_ll_energy'] = ob.energy
            ob.energy = ob['_ll_energy'] if on else 0.0


def _go_in(sc, d, z_out):
    """Show the prebuilt inside of door d (else build the grey room of the current place) and
    put the player at its start, looking in."""
    global _inside, _rooms
    _rooms = _rules.rooms()
    if d['id'] not in _pre and _stream is not None and _stream.has(d['id']):
        _stream.load(d['id'])  # not near enough yet: load it now (this frame waits)
    p = _pre.get(d['id'])
    if p:
        _show(p, True)
        lay = p['b']['layout']
        (fx, fy, fz), yaw = I.inside_start(lay, p['o'])
        player.set_pose(sc, fx, fy, capsule_centre(fz), yaw)
        _inside = {'door': d, 'pre': p, 'exit': I.inside_exit(lay, p['o']), 'z': z_out}
        return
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


def _search_frame(p, pos, e):
    """Inside a prebuilt house: the search prompt for the room you stand in, and E searches it."""
    global _rooms, _view
    text, idx = H.search_prompt(p['b']['layout'], p['o'], pos, _rooms)
    if e and idx is not None:
        res = _rules.search(idx)
        _rooms = _rules.rooms()
        _view = _rules.view()
        _say(res.get('text', []) or ['You find nothing more here.'])
    return text


_NUM_KEYS = ('ONEKEY', 'TWOKEY', 'THREEKEY', 'FOURKEY', 'FIVEKEY', 'SIXKEY', 'SEVENKEY', 'EIGHTKEY', 'NINEKEY')


def _home_frame(p, pos):
    """At home: the rules actions of the room you stand in (game/homeacts.py); key N does number N."""
    global _view, _home_table
    if _home_table is None:
        _home_table = homeacts.load()
    hit = H.room_at(p['b']['layout'], p['o'], *pos)
    ch = homeacts.choices(_view['actions'], hit[1].get('label') if hit else None, _home_table)
    kb = bge.logic.keyboard.inputs
    for c in ch:
        if kb[getattr(bge.events, _NUM_KEYS[c['key'] - 1])].activated:
            home_do(c)
            break
    return homeacts.prompt(ch)


FADE_IDS = ('sleep', 'rest')


def home_do(c):
    """Do home choice c (homeacts.choices) and show what the rules wrote in the log.
    Sleep and rest first fade to black (hud fade); the rules act when the screen is black."""
    if c['id'] in FADE_IDS and _fade['t'] is None:
        _fade['t'], _fade['do'] = time.perf_counter(), c
        return
    _home_act(c)


def _fade_frame():
    """Black over the screen (0..1) for hud.frame; does the waiting action at full black."""
    from ui.hudmodel import fade_alpha, FADE_S
    if _fade['t'] is None:
        return 0.0
    t = time.perf_counter() - _fade['t']
    if _fade['do'] is not None and t >= FADE_S[0]:
        c, _fade['do'] = _fade['do'], None
        _home_act(c)
    if t > sum(FADE_S):
        _fade['t'] = None
    return fade_alpha(t)


def _home_act(c):
    global _view
    before = _view['log'][-1] if _view['log'] else None
    _view = _rules.act('action', c['id'], homeacts.arg(c['id']))
    log = _view['log']
    new = log[log.index(before) + 1:] if before in log else log[-2:]
    _say([e['text'] for e in new] or [c['label'] + '.'])
    _plugins.call('event', c['id'])  # sounds (game/sound.py), when there is one


def _resume_inside(v):
    """A save made inside a house: go back into that room."""
    loc = v['location']
    if loc.get('kind') != 'house':
        _rules.outside()  # the game starts on the street in front of home (QA B2)
        return
    d = next((e for e in _doors if 'b:' + e['id'] == loc.get('id')), None)
    sc = bge.logic.getCurrentScene()
    if d:
        _go_in(sc, d, None)
    else:
        _rules.leave()  # a house of the old web map: walk back out


def _doors_frame(sc):
    """Door prompt and E (game/README.md, "Doors and rooms"). Returns the prompt text or None."""
    x, y, z, yaw = player.pose(sc)
    e = bge.logic.keyboard.inputs[bge.events.EKEY].activated
    if _inside:
        p = _inside.get('pre')
        if p:
            feet = z - capsule_centre(0.0)
            ex = _inside['exit']
            if not (I.near((x, y, feet), ex) and looks_at(x, y, yaw, ex[0], ex[1])):
                if _view['location'].get('kind') == 'home':
                    return _home_frame(p, (x, y, feet))
                return _search_frame(p, (x, y, feet), e)
        elif not door_ahead([_inside['inner']], x, y, yaw):
            return None
        if e:
            leave(sc)
        return 'E  Go outside'
    d = door_ahead(_doors, x, y, yaw)
    if not d:
        return None
    home = d['id'] == _home_id
    d = _as_house(d)
    if d['id'] in _locked:  # QA H10: the choices at a locked door
        kb = bge.logic.keyboard.inputs
        if kb[bge.events.ONEKEY].activated:
            enter(sc, d, z, how='kick')
        elif kb[bge.events.TWOKEY].activated:
            enter(sc, d, z, how='window')
        if d['id'] in _locked:
            return locked_prompt(_locked[d['id']])
        return None
    text = door_prompt(d, home, _visited_door(d) if opens(d) else False)
    if e:
        enter(sc, d, z)
    return text


def _as_house(d):
    """A door with a prebuilt house inside (home block) opens as a house, also when the map
    calls it a shop door (some ring 1 houses have kind 2 doors and no place)."""
    if _has_inside(d['id']) and d['id'] != _home_id and not opens(d) and not d.get('place') and not d.get('name'):
        return dict(d, kind=0)
    return d


def locked_prompt(kick):
    """The choices at a locked house door (QA H10). kick: the odds in %."""
    return ('The door is locked.\n1  Kick the door (%s%% to open it)\n2  Break a window and climb in '
            '(10 min, you can cut yourself)\nWalk away to leave it' % kick)


def enter(sc, d, z, how=None):
    """E at street door d (the player's capsule centre at z); how: 'kick' or 'window' at a locked
    door (QA H10). Returns True when you are inside."""
    global _view
    home = d['id'] == _home_id
    d = _as_house(d)
    if not (home or opens(d)):
        _say(['The door is locked.'])
        _plugins.call('event', 'locked')  # game/sound.py
        return False
    res = _rules.door({'id': d['id'], 'kind': d['kind'], 'street': d.get('street'),
                       'place': d.get('place'), 'name': d.get('name'), 'home': home,
                       'rooms': None if home else dna_rooms(DNA, d['id']), 'how': how})
    if res.get('locked'):
        _locked[d['id']] = res.get('kick')
    else:
        _locked.pop(d['id'], None)
        _visited[d['id']] = True
    _say(res.get('text', []))
    if res.get('inside'):
        _go_in(sc, d, z)
        save()  # autosave at each door (QA B7)
    else:
        _plugins.call('event', 'locked')
    _view = _rules.view()
    return bool(res.get('inside'))


def leave(sc, autosave=True):
    """E at the inside door: back out on the street in front of the door."""
    global _inside, _view
    p = _inside.get('pre')
    res = _rules.leave()
    if p:
        _show(p, False)
    else:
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
    if autosave:
        save()  # autosave at each door (QA B7)
