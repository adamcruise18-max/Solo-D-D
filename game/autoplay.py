"""QA run of the home block (design/home-block-plan.md): main.py calls step() every tick when
LL_AUTOPLAY is set. It plays like E presses (main.enter, main.leave, main._search_frame), takes
screenshots and writes report.json to LL_QA_OUT, then ends the game. Not used in normal play.

    LL_AUTOPLAY=block  : 3 houses with pictures, then in and out of every house, then save inside
                         (LL_WALK_N=44: ring 1 only; LL_QA_TRACE=1: print each step, report after each house)
    LL_AUTOPLAY=resume : load LL_SAVE (made inside a house) and check that the game starts inside
    LL_AUTOPLAY=menu   : pause menu, quit question, death screen, new game (pictures, QA B5-B7)
    LL_AUTOPLAY=sound  : walk, run, doors and weather, to record the sound (tools/sound/qa_sound.sh)
    LL_AUTOPLAY=sound_home : home actions and the fire, to record the sound
    LL_AUTOPLAY=animals: a doe and her fawn, cows, an attack, the door, a pet (game/animals_qa.py)
    LL_AUTOPLAY=speed  : frame times at home, on the street at 5 houses and inside 3 (PC speed test)
"""
import json
import math
import os
import time

import bge

import homeblock as H
import interiors as I
import player
from movemath import capsule_centre

OUT = os.environ.get('LL_QA_OUT') or os.path.join(os.path.dirname(os.path.abspath(__file__)), 'qa-out')
PICS = int(os.environ.get('LL_QA_PICS', '3'))
_s = {'plan': None, 'i': 0, 'wait': 0, 'rep': {'errors': [], 'houses': [], 'fps': []}, 'shot': 0}


def _door(m, did):
    return next(d for d in m._doors if d['id'] == did)


def _at_door(m, sc, d, dist=4.0):
    """Stand dist m in front of street door d, looking at it."""
    nx, ny = d['nx'], d['ny']  # doors.json: Blender frame, n points out of the door
    x, y = d['x'] + nx * dist, d['y'] + ny * dist
    gz = m._ground_z(sc, x, y)
    yaw = math.atan2(nx, -ny)
    player.set_pose(sc, x, y, capsule_centre(gz if gz is not None else m._spawn_z) + 0.05, yaw)
    return capsule_centre(gz if gz is not None else m._spawn_z)


def _room(m, sc, k):
    """Stand in the k-th searchable room of the house you are in and press E (search)."""
    p = m._inside['pre']
    lay, o = p['b']['layout'], p['o']
    rs = m._rooms
    for i, r in enumerate(lay['rooms']):
        idx = H.rules_index(r, i, rs['rooms']) if rs else None
        if idx is None:
            continue
        if k:
            k -= 1
            continue
        a = r['area']
        cx, cz = (a['x1'] + a['x2']) / 2, (a['z1'] + a['z2']) / 2
        x, y, fz = I.to_world(o, cx, r.get('y', 0.0), cz)
        player.set_pose(sc, x, y, capsule_centre(fz), 0.0)
        text = m._search_frame(p, (x, y, fz), True)
        return {'room': rs['rooms'][idx], 'prompt': text, 'msg': list(m._msg), 'done': m._rooms['done']}
    return None


def _shot(name):
    os.makedirs(OUT, exist_ok=True)
    bge.render.makeScreenshot(os.path.join(OUT, name + '.png'))


_dt = []  # frame times (s) of the measure now running
SHOTS = bool(os.environ.get('LL_SPEED_SHOTS'))  # speed mode: a picture inside each house (cloud checks)


def _profile():
    """UPBGE's own frame profile {category: ms} (Logic, Physics, Depsgraph, Rasterizer, ...)."""
    f = getattr(bge.logic, 'getProfileInfo', None)
    if f is None:
        return None
    try:
        return {k: round(v[0], 2) for k, v in f().items()}
    except Exception as e:  # noqa: BLE001
        return repr(e)


def _speed_plan(ring1):
    P = [('vsync_off', None), ('wait_s', 20), ('measure', 'home street')]
    for did in ring1[:5]:
        P += [('door', did), ('wait_s', 3), ('measure', 'street ' + did)]
    for did in ring1[:3]:
        P += [('door', did), ('enter', did), ('wait_s', 3)] + ([('shot', 'inside_' + did)] if SHOTS else []) + [('measure', 'inside ' + did),
              ('room', 0), ('wait_s', 2), ('measure', 'room ' + did), ('leave', None)]
    return P + [('end', None)]


def _sound_plan(m, sc):
    """About 55 s: steps outside and inside, doors, a locked door, the weathers, the pause menu."""
    sc.active_camera.far = 0.3  # draw nothing: steps and fades need a normal frame rate, also with no graphics card
    home = m._home_id
    locked = next(d['id'] for d in m._doors if d['id'] != home and not m.opens(d) and not m._has_inside(d['id']))
    W = lambda speed, s: [('walk', speed), ('wait_s', s), ('walk', 0)]  # noqa: E731
    return ([('weather', ('clear', 3)), ('wait_s', 5), ('door', home), ('turn', math.pi)] + W(1.4, 5) + W(3.5, 3) +
            [('door', locked), ('enter', locked), ('wait_s', 2), ('weather', ('heavy_rain', 15)), ('wait_s', 9),
             ('door', home), ('enter', home), ('wait_s', 3)] + W(1.4, 3) + [('turn', math.pi)] + W(1.4, 2) +
            [('leave', None), ('wait_s', 2), ('weather', ('windstorm', 50)), ('wait_s', 9),
             ('key', 'esc'), ('wait_s', 3), ('key', 'esc'), ('weather', ('snow', 5)), ('wait_s', 6)] + W(1.4, 3) + [('end', None)])


def _sound_home_plan(m, sc):
    """About 45 s at home: a new fire, near and far, water, a meal, a night."""
    sc.active_camera.far = 0.3
    P = [('weather', ('clear', 3)), ('home_stock', {'firewood': 3, 'dry_food': 3}), ('door', m._home_id), ('enter', m._home_id), ('wait_s', 3)]
    for room, act, s in (('living room', 'add_wood', 7), ('living room', 'add_wood', 3), ('kitchen', 'fill_jug', 5), ('kitchen', 'cook', 6),
                         ('living room', 'break_furniture', 4), ('bedroom', 'sleep', 8)):
        P += [('home_room', room), ('wait_s', 1.5), ('home_act', act), ('wait_s', s)]
    return P + [('end', None)]


def _plan(m, sc):
    ring1 = [b['id'] for b in H.buildings(m.HERE)[1:]]
    if os.environ.get('LL_WALK_N'):  # only the first N doors (ring 1 is the first 44)
        ring1 = ring1[:int(os.environ['LL_WALK_N'])]
    if os.environ.get('LL_QA_NODRAW'):  # draw nothing: a fast run for memory and crash tests
        sc.active_camera.far = 0.3
    first = [d for d in os.environ.get('LL_QA_DOORS', '').split(',') if d in ring1]  # these houses first
    ring1 = first + [d for d in ring1 if d not in first]
    if os.environ.get('LL_AUTOPLAY') == 'speed':
        # LL_SPEED_DOORS=id,id,...: the doors to stand at and go into (default: the first ring 1 doors)
        return _speed_plan([d for d in os.environ.get('LL_SPEED_DOORS', '').split(',') if d] or ring1)
    if os.environ.get('LL_AUTOPLAY') == 'sound':
        return _sound_plan(m, sc)
    if os.environ.get('LL_AUTOPLAY') == 'sound_home':
        return _sound_home_plan(m, sc)
    if os.environ.get('LL_AUTOPLAY') == 'home':  # home actions by room and the log (QA step 2)
        P = [('wait', 60), ('door', m._home_id), ('enter', m._home_id), ('wait', 10)]
        P += [('home_room', 'garage'), ('drain_tank', None), ('home_room', 'kitchen'), ('home_do', 'collect_tap'), ('wait', 10),
              ('shot', 'home_kitchen_water')]  # empty tank, collect tap water: the boil choice shows
        for room in ('kitchen', 'living room', 'garage', 'bedroom'):
            P += [('home_room', room), ('wait', 10), ('shot', 'home_' + room.replace(' ', '_')),
                  ('home_do', 1), ('wait', 10), ('shot', 'home_' + room.replace(' ', '_') + '_done')]
        return P + [('log', None), ('wait', 5), ('shot', 'home_log'), ('end', None)]
    if os.environ.get('LL_AUTOPLAY') == 'step3':  # QA step 3: locked door choices, dark room, flashlight
        P = [('wait', 60)]
        for did in ring1[:12]:
            P += [('door', did), ('wait', 3), ('try_lock', did)]
        return P + [('end', None)]
    if os.environ.get('LL_AUTOPLAY') == 'menu':
        return [('wait', 60), ('shot', 'menu_street'), ('key', 'esc'), ('wait', 5), ('shot', 'menu_pause'),
                ('key', 'q'), ('wait', 5), ('shot', 'menu_quit'), ('key', 'n'), ('key', 'esc'), ('wait', 5),
                ('die', None), ('wait', 5), ('dead_save', None), ('shot', 'menu_dead'), ('key', 'n'), ('wait', 20),
                ('shot', 'menu_new_game'), ('check_menu', None), ('end', None)]
    P = [('wait', 90), ('fps', 'start'), ('shot', 'outside_home')]
    if os.environ.get('LL_AUTOPLAY') == 'resume':
        return [('wait', 60), ('check_resume', None), ('shot', 'resume_inside'), ('end', None)]
    for did in ring1[:PICS]:
        P += [('door', did), ('wait', 40), ('fps', 'street ' + did), ('shot', 'out_' + did),
              ('enter', did), ('wait', 30), ('fps', 'inside ' + did), ('shot', 'in_' + did),
              ('room', 0), ('wait', 20), ('shot', 'room_' + did), ('leave', None), ('wait', 20),
              ('shot', 'back_' + did)]
    for did in ring1 if os.environ.get('LL_QA_BULK', '1') == '1' else []:
        P += [('door', did), ('wait', 2), ('enter', did), ('wait', 2), ('room', 0), ('leave', None), ('wait', 2)]
    P += [('door', ring1[0]), ('wait', 5), ('enter', ring1[0]), ('wait', 5),
          ('save', os.path.join(OUT, 'save_inside.json')), ('end', None)]
    return P


def _write(m, rep):
    """Write the report now (also after each house, so a crash keeps what came before)."""
    os.makedirs(OUT, exist_ok=True)
    if getattr(m, '_stream', None) is not None:
        rep['stream'] = m._stream.stats
    with open(os.path.join(OUT, 'report-%s.json' % os.environ.get('LL_AUTOPLAY')), 'w') as f:
        json.dump(rep, f, indent=1)


def step(m, sc):
    if os.environ.get('LL_AUTOPLAY') == 'animals':
        import animals_qa
        return animals_qa.step(m, sc)
    s = _s
    now = time.perf_counter()
    if s.get('last') is not None and s.get('measuring'):
        _dt.append(now - s['last'])
    s['last'] = now
    if s['plan'] is None:
        s['plan'] = _plan(m, sc)
        s['rep']['look'] = os.environ.get('LL_LOOK', 'auto')
        s['rep']['plugins'] = sorted(m._plugins.mods)
        s['rep']['size'] = [bge.render.getWindowWidth(), bge.render.getWindowHeight()]
    if s.get('walk'):  # after player.frame, which stops the player when no key is down
        yaw = player.pose(sc)[3]
        v = s['walk'] / (bge.logic.getLogicTicRate() or 60)
        bge.constraints.getCharacter(sc.objects['Player']).walkDirection = (-math.sin(yaw) * v, math.cos(yaw) * v, 0)
    if s['wait'] > 0:
        s['wait'] -= 1
        return
    if time.perf_counter() < s.get('until', 0.0):
        return  # a screenshot is taken at a later drawn frame; slow GL draws few frames
    if s['i'] >= len(s['plan']):
        return
    act, arg = s['plan'][s['i']]
    if (os.environ.get('LL_AUTOPLAY') or '').startswith('sound') or os.environ.get('LL_QA_TRACE'):
        print('qa', '%.2f' % now, s['i'], act, arg, flush=True)  # the last line before a crash names the step
    s['i'] += 1
    rep = s['rep']
    try:
        if act == 'wait':
            s['wait'] = arg
        elif act == 'wait_s':
            s['until'] = now + arg
        elif act == 'vsync_off':
            bge.render.setVsync(bge.render.VSYNC_OFF)  # one logic tick per drawn frame: tick time = frame time
            bge.logic.setMaxLogicFrame(1); bge.logic.setMaxPhysicsFrame(1)
        elif act == 'measure':  # 5 s of frame times where the player stands now
            if not s.get('measuring'):
                _dt.clear()
                s['measuring'], s['until'] = True, now + float(os.environ.get('LL_SPEED_S', '5'))
                s['i'] -= 1  # come back to this step when the 5 s are over
            else:
                s['measuring'] = False
                d = sorted(_dt) or [0.0]
                rep.setdefault('speed', []).append({
                    'at': arg, 'frames': len(_dt), 'fps': round(len(_dt) / max(sum(_dt), 1e-6), 1),
                    'avg_fps_bge': round(bge.logic.getAverageFrameRate(), 1),
                    'ms_p50': round(1000 * d[len(d) // 2], 1), 'ms_p95': round(1000 * d[int(len(d) * .95)], 1),
                    'ms_max': round(1000 * d[-1], 1), 'profile': _profile()})
        elif act == 'fps':
            rep['fps'].append({'at': arg, 'fps': round(bge.logic.getAverageFrameRate(), 1)})
        elif act == 'shot':
            _shot(arg)
            s['wait'] = 3
            s['until'] = time.perf_counter() + float(os.environ.get('LL_QA_SHOT_S', '4'))
        elif act == 'door':
            s['z'] = _at_door(m, sc, _door(m, arg))
        elif act == 'enter':
            if m._rules.view().get('dead'):  # searches take game time: a long run can die of thirst
                rep.setdefault('new_games', []).append(arg)
                m._view = m._rules.new_game(7)
            t = time.perf_counter()
            ok = m.enter(sc, _door(m, arg), s.get('z', 0.0))
            if not ok and arg in m._locked:  # a locked door asks first (QA H10): climb in
                ok = m.enter(sc, _door(m, arg), s.get('z', 0.0), how='window')
            loc = m._rules.view()['location']
            pz = sc.objects['Player'].worldPosition.z
            rep['houses'].append({'id': arg, 'inside': ok, 'prebuilt': bool(m._inside and m._inside.get('pre')),
                                  'loc': loc.get('kind'), 'enter_ms': round(1000 * (time.perf_counter() - t), 1),
                                  'player_z': round(pz, 2), 'msg': list(m._msg)})
        elif act == 'room':
            if m._inside and m._inside.get('pre'):
                rep['houses'][-1]['search'] = _room(m, sc, arg)
        elif act == 'leave':
            if m._inside:
                t = time.perf_counter()
                m.leave(sc)
                rep['houses'][-1]['leave_ms'] = round(1000 * (time.perf_counter() - t), 1)
                rep['houses'][-1]['out_z'] = round(sc.objects['Player'].worldPosition.z, 2)
                if os.environ.get('LL_QA_TRACE'):
                    _write(m, rep)  # after each house: a crash keeps the report so far
        elif act == 'walk':  # metres per second, straight on; 0 stops
            s['walk'] = arg
        elif act == 'turn':
            x, y, z, yaw = player.pose(sc)
            player.set_pose(sc, x, y, z, yaw + arg)
        elif act == 'weather':  # QA only: load the game with another weather in it
            g = json.loads(m._rules.save())
            g['game']['weather'].update(type=arg[0], wind=arg[1])
            m._view = m._rules.load(json.dumps(g))
        elif act == 'home_room':  # stand in the middle of that home room
            p = m._inside['pre']
            r = next(r for r in p['b']['layout']['rooms'] if r.get('label') == arg)
            a = r['area']
            o = p['o']
            x, y = o[0] + (a['x1'] + a['x2']) / 2, o[1] - (a['z1'] + a['z2']) / 2
            player.set_pose(sc, x, y, capsule_centre(o[2] + r.get('y', 0.0)), 0.0)
            rep.setdefault('home', []).append({'room': arg})
        elif act == 'home_stock':  # QA only: load the game with these things in the home storage
            g = json.loads(m._rules.save())
            g['game']['home']['storage'].update(arg)
            m._view = m._rules.load(json.dumps(g))
        elif act == 'home_act':  # the action with this id, as its key does; an error when the room does not offer it
            import homeacts
            p = m._inside['pre']
            x, y, z, _ = player.pose(sc)
            room = H.room_at(p['b']['layout'], p['o'], x, y, z - capsule_centre(0.0))[1].get('label')
            m.home_do(next(c for c in homeacts.choices(m._view['actions'], room, homeacts.load()) if c['id'] == arg))
            print('qa fire', m._view.get('fire'), m._msg, flush=True)
        elif act == 'home_do':
            import homeacts
            x, y, z, _ = player.pose(sc)
            p = m._inside['pre']
            hit = H.room_at(p['b']['layout'], p['o'], x, y, z - capsule_centre(0.0))
            ch = homeacts.choices(m._view['actions'], hit[1].get('label') if hit else None, homeacts.load())
            rep['home'][-1].update(room_at=hit[1].get('label') if hit else None, choices=[c['id'] for c in ch])
            c = next((c for c in ch if c['id'] == arg), None) if isinstance(arg, str) else (ch[arg - 1] if len(ch) >= arg else None)
            if c:
                m.home_do(c)
                rep['home'][-1]['did'] = c['id']
                rep['home'][-1]['msg'] = list(m._msg)
                rep['home'][-1]['after'] = [a['id'] for a in m._view['actions'] if not a.get('disabled')]
        elif act == 'drain_tank':  # QA only: an empty water heater tank
            g = json.loads(m._rules.save())
            g['game']['home']['tankGal'] = 0
            m._view = m._rules.load(json.dumps(g))
        elif act == 'log':
            m._show_log[0] = True
        elif act == 'try_lock':  # the first locked door: picture of the choices, then climb in, night, flashlight
            if rep.get('locked_done') or m._inside:
                return
            ok = m.enter(sc, _door(m, arg), s.get('z', 0.0))
            if ok:
                m.leave(sc)
                return
            if arg not in m._locked:
                return
            rep['locked_done'] = {'door': arg, 'kick': m._locked[arg]}
            s['z'] = _at_door(m, sc, _door(m, arg), 1.5)  # near enough for the door prompt
            g = s['plan']
            i = s['i']
            g[i:i] = [('wait', 5), ('shot', 'locked_door'), ('force', arg), ('wait', 5), ('shot', 'climbed_in'),
                      ('night', None), ('wait', 10), ('shot', 'night_room_dark'), ('flash', None), ('wait', 10),
                      ('shot', 'night_room_flashlight'), ('end', None)]
        elif act == 'force':
            rep['locked_done']['inside'] = m.enter(sc, _door(m, arg), s.get('z', 0.0), how='window')
        elif act == 'night':  # QA only: the same game at 10 PM, with a flashlight in the pack
            g = json.loads(m._rules.save())
            t = g['game']['time']
            g['game']['time'] = t - t % 1440 + 22 * 60
            g['game']['carried']['flashlight'] = 1
            g['game']['player']['lightOff'] = True
            m._view = m._rules.load(json.dumps(g))
        elif act == 'flash':
            m._view = m._rules.act('action', 'flashlight')
            rep['light'] = m._view.get('light')
        elif act == 'key':  # a key press in the menus (game/ui/menumodel.py)
            from ui import menu
            m._menu_action(menu.menu.key(arg))
            rep.setdefault('menu', []).append([arg, menu.menu.state])
        elif act == 'die':  # QA only: load the game with a death in it
            g = json.loads(m._rules.save())
            g['game']['dead'] = {'cause': 'hypothermia', 'time': g['game']['time'], 'days': 3}
            m._view = m._rules.load(json.dumps(g))
        elif act == 'dead_save':  # a dead player must not be saved (QA review)
            rep['dead_saved'] = m.save()
        elif act == 'check_menu':
            from ui import menu
            v = m._rules.view()
            rep['after_new'] = {'dead': v.get('dead'), 'loc': v['location'].get('kind'), 'menu': menu.menu.state}
        elif act == 'save':
            m.save(arg)
            rep['saved'] = arg
        elif act == 'check_resume':
            pz = sc.objects['Player'].worldPosition.z
            rep['resume'] = {'loc': m._rules.view()['location'], 'player_z': round(pz, 2),
                             'inside': (m._inside or {}).get('door', {}).get('id')}
        elif act == 'end':
            _write(m, rep)
            print('autoplay done:', len(rep['houses']), 'visits,', len(rep['errors']), 'errors', flush=True)
            if getattr(m, '_stream', None) is not None:
                m.stream.quit_game()  # endGame crashes after streaming (game/stream.py)
            bge.logic.endGame()
    except Exception as e:  # noqa: BLE001 (QA: write it down and go on)
        import traceback
        rep['errors'].append({'step': [act, str(arg)], 'error': repr(e), 'tb': traceback.format_exc()[-600:]})
