"""QA run of the animals in the real game (design/animals.md): LL_AUTOPLAY=animals. It loads a game with
a set seed, puts animals in front of the player, runs an attack up to the door, visits a house with a
dog, takes pictures and writes animals.json to LL_QA_OUT. Not used in normal play.

LL_QA_PARTS picks the parts to run: 1 kinds, 2 attack and door, 3 rifle, 4 pet (default 1234).
It steps the animals itself in small steps, so the test also works at 1 frame a second (cloud)."""
import json
import math
import os
import time

import bge

import animals
import animalshape as S
import player
from movemath import capsule_centre

OUT = os.environ.get('LL_QA_OUT') or 'qa-out'
SEED, PET_DOOR = int(os.environ.get('LL_QA_SEED', '1')), os.environ.get('LL_QA_DOOR')
PARTS = os.environ.get('LL_QA_PARTS') or '1234'
HUNT = 'wild_dog@0_0@99'
rep = {'errors': [], 'timeline': []}
_g = None
_until = 0.0


def step(m, sc):
    global _g, _until
    if time.perf_counter() < _until:
        return
    if _g is None:
        os.makedirs(OUT, exist_ok=True)
        _g = plan(m, sc)
    try:
        _until = time.perf_counter() + (next(_g) or 0)
    except StopIteration:
        rep['failed'] = animals.failed
        with open(os.path.join(OUT, 'animals.json'), 'w') as f:
            json.dump(rep, f, indent=1)
        print('animals qa: done', json.dumps(rep), flush=True)
        os._exit(0)
    except Exception as e:  # noqa: BLE001
        import traceback
        traceback.print_exc()
        rep['errors'].append(repr(e))
        _g = iter(())


def shot(name):
    bge.render.makeScreenshot(os.path.join(OUT, name + '.png'))
    print('qa shot', name, flush=True)
    return float(os.environ.get('LL_QA_SHOT_S', '9'))   # software GL draws slowly


def stand(m, sc, x, y, tx, ty, tz=None):
    """Player at x, y looking at tx, ty (and at the height tz)."""
    z = m._ground_z(sc, x, y)
    player.set_pose(sc, x, y, capsule_centre(z if z is not None else m._spawn_z), math.atan2(-(tx - x), ty - y))
    if tz is not None:
        player._state['pitch'] = math.atan2(tz - sc.objects['Eye'].worldPosition.z, math.hypot(tx - x, ty - y))


def plan(m, sc):
    yield 5
    A = animals._a
    d = next(e for e in m._doors if e['id'] == m._home_id)
    m._rules.new_game(SEED)
    g = json.loads(m._rules.save())
    st = g['game']
    st['time'] = 5 * 1440 + 11 * 60
    st['location'] = {'kind': 'street'}
    st['weather'] = dict(st['weather'], type='clear')
    st['player'].update(health=100, energy=90, food=90, water=90)
    st['animals']['met'] = {HUNT: {'mood': 'bold', 'nerve': 3, 'hurt': 0, 't': st['time']}}
    st['carried'] = {'rifle': 1, 'rifle_rounds': 1, 'canned_food': 2, 'knife': 1}
    m._rules.load(json.dumps(g))
    m._view = m._rules.view()
    A.reset()
    A.next = 1e9            # only the animals of this test
    rep['path_map'] = bool(A.world.nav)
    # paths from the home door to points round it
    hx, hy = d['x'] + d['nx'] * 6, d['y'] + d['ny'] * 6
    hz = A.world.ground(hx, hy)
    t, ok, n = time.perf_counter(), 0, 0
    for r in (15, 40, 90, 160):
        for k in range(16):
            q = k * math.pi / 8
            n += 1
            ok += bool(A.world.path((hx, hy, hz), (hx + r * math.cos(q), hy + r * math.sin(q))))
    rep['paths'] = {'found': ok, 'asked': n, 'ms': round(1000 * (time.perf_counter() - t) / n, 2)}
    print('qa paths', rep['paths'], flush=True)

    # 1: doe and fawn, cows, crows and geese in front of the player on the street
    def place(kind, n, dist, side, **k):
        q = player.pose(sc)[3]
        x = px - dist * math.sin(q) + side * math.cos(q)
        y = py + dist * math.cos(q) + side * math.sin(q)
        return A.brain.add(dict({'id': '%s@0_0@98' % kind, 'kind': kind, 'n': n, 'x': x, 'y': y, 'coat': 0}, **k))
    px, py = hx, hy
    best = max(range(16), key=lambda k: min(20, sum(bool(A.world.path((hx, hy, hz), (hx + r * math.cos(k * math.pi / 8), hy + r * math.sin(k * math.pi / 8)))) for r in (4, 8, 12, 16))))
    q = best * math.pi / 8
    stand(m, sc, px, py, px + math.cos(q), py + math.sin(q))
    for kinds in ((('deer', 2, 6, -1.5, {'young': 'fawn'}), ('rabbit', 2, 4, 1.8, {})),
                  (('cow', 3, 8, 0, {}),), (('goose', 5, 5, 0, {}), ('crow', 3, 4, 2, {})),
                  (('coyote', 1, 4, -1.6, {}), ('wolf', 1, 4.5, 0.2, {}), ('raccoon', 1, 3, 1.6, {})),
                  (('cougar', 1, 5, -1.5, {}), ('bear', 1, 6, 1.5, {}))) if '1' in PARTS else ():
        A.brain.groups.clear()
        for k, n, dist, side, kw in kinds:
            place(k, n, dist, side, **kw)
        for i, a in enumerate(A.brain.animals()):
            a.act, a.yaw = ('graze', 'look', 'walk', 'idle')[i % 4], player.pose(sc)[3] + 1.1 + i
            a.until = 1e9
            a.phase = .3
        rep['objects'] = len(A.used)
        A.brain.step = lambda dt, p: []         # hold still for the picture
        yield 2
        yield shot('kinds_' + kinds[0][0])
        del A.brain.step

    t0 = A.brain.t

    def tick(inside=None, n=5):
        for _ in range(n):
            r = A.frame(0.1, inside, False, False)
            for line in r['say']:
                rep['timeline'].append([round(A.brain.t - t0, 1), line])
            if r['say']:
                m._say(r['say'])
            m._view = m._rules.view() if r['dirty'] else m._view

    def attack():
        nonlocal px, py
        # 2: an attack; the player stands near the home door
        A.brain.groups.clear()
        px, py = d['x'] + d['nx'] * 3.5, d['y'] + d['ny'] * 3.5
        stand(m, sc, px, py, px + math.cos(q), py + math.sin(q))
        spot = next(((px + r * math.cos(a), py + r * math.sin(a)) for r in (32, 28, 24, 20) for a in (q, q + .4, q - .4, q + .8, q - .8, q + 1.4, q - 1.4)
                     if A.world.path((px, py, A.world.ground(px, py)), (px + r * math.cos(a), py + r * math.sin(a)))), None)
        rep['spot'] = spot
        A.brain.add({'id': HUNT, 'kind': 'wild_dog', 'n': 3, 'x': spot[0], 'y': spot[1], 'coat': 0})
        G = A.brain.groups[HUNT]
        hp0, stage, pics = m._rules.view()['needs']['health'], None, set()

        bitten = 0
        for i in range(200):
            tick()
            if G.stage != stage:
                stage = G.stage
                rep['timeline'].append([round(A.brain.t - t0, 1), '-> ' + stage])
                if stage in ('stalk', 'attack') and stage not in pics:
                    pics.add(stage)
                    near = lambda: min(G.members, key=lambda a: math.hypot(a.x - px, a.y - py))  # noqa: E731
                    c = near()
                    while stage == 'attack' and math.hypot(c.x - px, c.y - py) > 4.5 and G.stage == stage:
                        tick(n=1)
                        c = near()
                    stand(m, sc, px, py, c.x, c.y, c.z + .5)
                    yield shot('hunt_' + stage)
            if any('Injury' in x[1] or 'push it off' in x[1] or 'unhurt' in x[1] for x in rep['timeline']):
                bitten += 1
                if bitten == 1:
                    c = min(G.members, key=lambda a: math.hypot(a.x - px, a.y - py))
                    stand(m, sc, px, py, c.x, c.y, c.z + .5)
                    yield shot('hunt_bite')
                    break
        rep['health'] = [round(hp0), round(m._rules.view()['needs']['health'])]
        # the door
        m.enter(sc, d, player.pose(sc)[2])
        yield 1
        n0 = len(rep['timeline'])
        tick(m._inside, 100)
        rep['in_house_stage'] = G.stage
        yield shot('door_shut')
        tick(m._inside, 900)
        rep['after_wait'] = [HUNT in A.brain.groups, [x[1] for x in rep['timeline'][n0:]]]
        rep['health'].append(round(m._rules.view()['needs']['health']))
        m.leave(sc)
        yield 1

    def rifle():
        nonlocal px, py
        # 3: a rifle and a deer
        A.brain.groups.clear()
        px, py = hx, hy
        stand(m, sc, px, py, px + math.cos(q), py + math.sin(q))
        place('deer', 1, 5, 0)
        A.aim = m._rules.animals({})['aim']
        A.brain.step = lambda dt, p: []         # a deer runs from you at 5 m: hold it still
        shots = []
        for i in range(12):
            if not A.brain.groups:
                break
            a = A.brain.animals()[0]
            stand(m, sc, px, py, a.x, a.y, a.z + .6 * S.Q['deer']['H'])
            yield 1.5
            i or (yield shot('aim'))
            A.cool = 0
            out = {'prompt': None, 'say': [], 'dirty': False, 'events': []}
            shots.append(A.strike(sc.objects['Eye'], out))
            A.brain.groups and A.brain._stage(next(iter(A.brain.groups.values())), 'calm')
            m._say(out['say'])
            if shots[-1] and shots[-1]['kill']:
                break
            if shots[-1] and shots[-1]['nerve'] == 0:   # it ran: a new one
                A.brain.groups.clear()
                A.brain.add({'id': 'deer@0_0@%d' % (100 + i), 'kind': 'deer', 'n': 1, 'x': a.x, 'y': a.y, 'coat': 0})
        del A.brain.step
        rep['shots'] = [[s and s['weapon'], s and s['hit'], s and s['kill']] for s in shots]
        A.bodies = m._rules.animals({k: A.land[k] for k in A.land if k in ('0_0', '-1_0', '0_-1', '-1_-1')})['bodies']
        rep['bodies'] = len(A.bodies)
        if A.bodies:
            b = A.bodies[0]
            stand(m, sc, b['x'] - 1.6, b['y'] - 1.0, b['x'], b['y'])
            player._state['pitch'] = -.6
            yield 2
            yield shot('deer_down')
            rep['meat'] = m._rules.clean(b['id'])

    def pet():
        # 4: a house with a dog
        e = next((e for e in m._doors if e['id'] == PET_DOOR), None)
        if e:
            A.brain.groups.clear()
            stand(m, sc, e['x'] + e['nx'] * 2, e['y'] + e['ny'] * 2, e['x'], e['y'])
            m.enter(sc, e, player.pose(sc)[2])
            for _ in range(30):                     # a locked door: kick it until it opens
                m._inside or m.enter(sc, e, player.pose(sc)[2], how='kick')
            yield 2
            rep['pet'] = A.pet
            a = next(a for a in A.indoor if a['id'] == 'pet#in')
            for dx, dy in ((0, -2), (2, 0), (-2, 0), (0, 2)):       # a free side of it
                hit = sc.objects['Player'].rayCastTo((a['x'] + dx, a['y'] + dy, a['z'] + .6), 0)
                player.set_pose(sc, a['x'] + dx * .9, a['y'] + dy * .9, capsule_centre(a['z']), math.atan2(dx, -dy))
                yield 1
                h = sc.objects['Eye'].rayCastTo((a['x'], a['y'], a['z'] + .4), 0)
                if h is None or h.name == 'Player':
                    break
            player._state['pitch'] = -.45
            yield 1
            yield shot('pet_found')
            out = {'prompt': None, 'say': [], 'dirty': False, 'events': []}
            A.pet_do(A.pet, 'feed', out, (e['x'], e['y'])); m._say(out['say'])
            yield shot('pet_fed')
            A.pet_do(A.pet, 'come', out, (e['x'], e['y'])); m._say(out['say'])
            rep['dog'] = m._rules.animals({})['dog']
            m.leave(sc)
            yield 1
            A.next = 0
            for _ in range(10):
                tick(n=3)
            A.next = 1e9
            x, y, _z, _w = player.pose(sc)
            if A.brain.dog:
                stand(m, sc, x, y, A.brain.dog.x, A.brain.dog.y)
                player._state['pitch'] = -.35
                yield 1
                yield shot('dog_with_you')

    for key, part in (('2', attack), ('3', rifle), ('4', pet)):
        if key in PARTS:
            yield from part()
