"""Animals in the running game (design/animals.md). bge only; game/main.py calls frame() each tick.

The rules (LL.animals, meet, bite, strike, pet) say what is here and what happens. animalbrain.py moves
it. This file gives each animal one of the 'Animal_<i>' objects, changes its mesh with its step, finds
ground and paths, and reads the mouse button and the keys 1 and 2."""
import json
import math
import os
import random

import bge
import bpy

import animalbrain as B
import animalshape as S
import homeblock as H
import interiors as I

HERE = os.path.dirname(os.path.abspath(__file__))
CELL = 256.0
REFRESH = 2.0       # seconds between two questions to the rules: who is here?
COOL = 1.1          # seconds between two uses of a weapon or shouts
TOUCH = 2.4         # metres: near enough for a pet or a dead animal
PATH_END = 2.0      # metres: a path that ends farther from the goal does not count
HIDE = (0.0, 0.0, -3000.0)
OFF = os.environ.get('LL_ANIMALS') == 'off'


class World:
    """Ground and paths for the brain."""

    def __init__(self, sc, ground_z):
        self.sc, self._ground = sc, ground_z
        self.nav = sc.objects.get(S.PATHS)
        if self.nav:
            self.nav.visible = False

    def ground(self, x, y):
        return self._ground(self.sc, x, y)

    def path(self, a, b):
        if not self.nav:
            return [b]
        z = self.ground(*b)
        if z is None:
            return None
        ps = self.nav.findPath(a, (b[0], b[1], z))
        if not ps or math.hypot(ps[-1].x - b[0], ps[-1].y - b[1]) > PATH_END:
            return None
        ps = [(p.x, p.y) for p in ps]
        return ps[1:] if len(ps) > 1 and math.hypot(ps[0][0] - a[0], ps[0][1] - a[1]) < 0.5 else ps


class Animals:
    def __init__(self, sc, rules, ground_z, home_door=None):
        self.sc, self.rules, self.home = sc, rules, home_door
        self.kinds = rules.kinds()
        for k, s in self.kinds.items():
            s['stride'] = S.stride(k)
        with open(os.path.join(HERE, 'world', 'habitat.json'), encoding='utf8') as f:
            self.land = json.load(f)['cells']
        self.world = World(sc, ground_z)
        self.free = [o for o in sc.objects if o.name.startswith('Animal_')]
        self.used, self.shown = {}, {}      # animal id -> object, -> mesh name
        self.reset()

    def reset(self):
        """A new game or a load: nothing is here yet."""
        for aid in list(self.used):
            self._drop(aid)
        self.brain = B.Brain(self.world, self.kinds, seed=random.randrange(1 << 30))
        self.next, self.cool, self.first = 0.0, 0.0, True
        self.t, self.last, self.speed = 0.0, None, 0.0
        self.bodies, self.indoor = [], []
        self.dog, self.aim = None, False
        self.inside, self.pet = None, None
        self.stage, self.dog = {}, None

    # ---------- objects ----------
    def _show(self, aid, kind, coat, pic, frame, x, y, z, yaw):
        ob = self.used.get(aid)
        if ob is None:
            if not self.free:
                return
            ob = self.used[aid] = self.free.pop()
            ob.visible = True
        name = S.mesh_name(kind, coat, pic, frame)
        if self.shown.get(aid) != name:
            me = bpy.data.meshes.get(name)
            if me:
                ob.blenderObject.data = me
            self.shown[aid] = name
        ob.worldPosition = (x, y, z)
        ob.worldOrientation = (0.0, 0.0, yaw)

    def _drop(self, aid):
        ob = self.used.pop(aid, None)
        self.shown.pop(aid, None)
        if ob is not None:
            ob.visible = False
            ob.worldPosition = HIDE
            self.free.append(ob)

    def _draw(self):
        live = set()
        for a in self.brain.animals() if not self.inside else []:
            live.add(a.id)
            pic, fr = a.picture()
            self._show(a.id, a.kind, a.coat, pic, fr, a.x, a.y, a.z + a.up, a.yaw)
        for b in self.bodies if not self.inside else []:
            live.add(b['id'])
            if b['id'] not in self.used:
                z = self.world.ground(b['x'], b['y'])
                if z is not None:
                    self._show(b['id'], b['kind'], 0, 'dead', 0, b['x'], b['y'], z, b.get('yaw', hash(b['id']) % 6))
        for a in self.indoor:
            live.add(a['id'])
            self._show(a['id'], a['kind'], a['coat'], a['pic'], 0, a['x'], a['y'], a['z'], a['yaw'])
        for aid in [k for k in self.used if k not in live]:
            self._drop(aid)

    # ---------- who is here ----------
    def refresh(self, x, y):
        ci, cj = math.floor(x / CELL), math.floor(-y / CELL)
        keys = ['%d_%d' % (ci + i, cj + j) for i in (-1, 0, 1) for j in (-1, 0, 1)]
        res = self.rules.animals({k: self.land[k] for k in keys if k in self.land})
        self.bodies = res['bodies']
        gs = [dict(g, hunter=bool(self.kinds[g['kind']].get('hunter'))) for g in res['groups'] if not self.brain.away(g['id'])]
        if res['stray'] and self.home:
            d = self.home
            gs.append({'id': 'stray', 'kind': 'dog', 'n': 1, 'pet': True, 'coat': 2,
                       'x': d['x'] + d['nx'] * 11 + d['ny'] * 4, 'y': d['y'] + d['ny'] * 11 - d['nx'] * 4})
        pets = {g['id'] for g in gs if g.get('pet')}
        for gid in [g.id for g in self.brain.groups.values() if g.pet and g.id not in pets]:
            del self.brain.groups[gid]      # it came with you
        for g in B.admit(gs, self.brain.live(), x, y, first=self.first):
            self.brain.add(g)
        self.first = False
        self.brain.follow(res['dog'], {'x': x, 'y': y})
        self.dog = res['dog']
        self.aim = res['aim']

    # ---------- in a house ----------
    def _enter(self, inside, p):
        """You went through a door: show the pet of the house, and your dog at the door."""
        self.indoor, self.pet = [], None
        pre = inside.get('pre')
        if self.dog and pre:
            ex, b = inside['exit'], pre['b']['layout']
            x, y, z = next(((ex[0] + dx, ex[1] + .5, ex[2]) for dx in (1.2, -1.2, .8, -.8)
                            if H.room_at(b, pre['o'], ex[0] + dx * 1.3, ex[1] + .5, ex[2])), ex)
            self.indoor.append({'id': 'dog#in', 'kind': 'dog', 'coat': self.dog['coat'], 'pic': 'sit', 'x': x, 'y': y, 'z': z, 'yaw': 0.0})
        pet = self.rules.pet()
        if not pet:
            return []
        if pre:
            lay, o = pre['b']['layout'], pre['o']
            rooms = [r for r in lay.get('rooms', []) if (r['area']['x2'] - r['area']['x1']) > 1.6 and (r['area']['z2'] - r['area']['z1']) > 1.6]
            r = random.Random(pet['id']).choice(rooms)
            a = r['area']
            x, y, z = I.to_world(o, (a['x1'] + a['x2']) / 2, r.get('y', 0.0), (a['z1'] + a['z2']) / 2)
        else:
            x, y, z = p.x, p.y + 2.5, p.z - 0.95
        self.pet = pet
        self.indoor.append({'id': 'pet#in', 'kind': pet['kind'], 'coat': pet['coat'], 'pic': 'look', 'x': x, 'y': y, 'z': z, 'yaw': 0.0})
        return [pet['text']]

    def _indoors(self, p):
        for a in self.indoor:
            a['yaw'] = math.atan2(-(p.x - a['x']), p.y - a['y'])
        a = next((a for a in self.indoor if a['id'] == 'pet#in'), None)
        if a and self.pet:
            near = math.hypot(p.x - a['x'], p.y - a['y']) < TOUCH and abs(p.z - 0.95 - a['z']) < 1.5
            a['pic'] = 'sit' if self.pet['fed'] else 'look'
            if near:
                return self.pet
        return None

    # ---------- pets, weapons ----------
    def _choose(self, pet, out, door):
        """Prompt with keys 1 and 2 for a pet, and do the choice."""
        kb, lines = bge.logic.keyboard.inputs, []
        for i, o in enumerate(pet['options'][:2]):
            lines.append('%d  %s%s' % (i + 1, o['label'], ' (%s)' % o['disabled'].lower() if o['disabled'] else ''))
            if kb[(bge.events.ONEKEY, bge.events.TWOKEY)[i]].activated:
                self.pet_do(pet, o['what'], out, door)
                return
        out['prompt'] = '\n'.join(lines) or None

    def pet_do(self, pet, what, out, door):
        r = self.rules.pet_do(what, {'id': pet['id'], 'x': door[0], 'y': door[1]})
        out['say'] += r['text']
        out['dirty'] = True
        if r['ok']:
            out['events'].append('pet_' + what)
            if not pet['free']:
                self.pet = self.rules.pet()
                if self.pet is None:
                    self.indoor = [a for a in self.indoor if a['id'] != 'pet#in']
            self.next = 0.0

    def target(self, eye):
        """(animal, metres, aimed) for the weapon: the animal in the middle of the view, else the
        nearest hunter for a shout."""
        o = eye.worldPosition
        f = -eye.worldOrientation.col[2]
        best, near = None, None
        for g in self.brain.groups.values():
            if g.pet:
                continue
            for a in g.members:
                h = 0.6 * S.Q.get(S.model(a.kind), {'H': .3})['H']
                v = (a.x - o.x, a.y - o.y, a.z + a.up + h - o.z)
                d = math.sqrt(sum(c * c for c in v))
                if d > 120 or d < 1e-3:
                    continue
                off = math.acos(max(-1.0, min(1.0, (v[0] * f.x + v[1] * f.y + v[2] * f.z) / d)))
                if off < max(math.radians(1.2), math.atan2(h * 1.3, d)) and (best is None or d < best[1]):
                    # from the Player object, because a ray does not hit its own object
                    end = [o[i] + v[i] * (1 - .3 / d) for i in range(3)] if d > 1 else None
                    if end is None or self.sc.objects['Player'].rayCast(end, o)[0] is None:
                        best = (a, d, True)
                if g.hunter and (near is None or d < near[1]):
                    near = (a, d, False)
        return best or near

    def strike(self, eye, out):
        hit = self.target(eye)
        if not hit:
            return None
        a, d, aimed = hit
        r = self.rules.strike({'id': a.gid, 'metres': round(d, 1), 'aimed': aimed, 'x': round(a.x, 2), 'y': round(a.y, 2)})
        if not r['weapon']:
            return r
        self.cool = self.t + COOL
        out['say'] += r['text']
        out['dirty'] = True
        out['events'].append({'rifle': 'shot', 'shout': 'shout'}.get(r['weapon'], 'swing'))
        if r['kill']:
            self.brain.kill(a.id)
            self.next = 0.0
        g = self.brain.groups.get(a.gid)
        if g:
            if g.mood == 'bold':
                self.brain.set_nerve(a.gid, r['nerve'])
            elif r['weapon'] != 'shout' or r['hit']:
                self.brain._stage(g, 'leave')
        if r['loud']:
            self.brain.scare(a.x, a.y, 200.0)
        return r

    # ---------- one tick ----------
    def frame(self, dt, inside, ui_open, e_free):
        """{'prompt', 'say': lines, 'dirty': read the view again, 'events': sounds, 'aim': show the
        aim dot}. e_free: E is not used by a door now."""
        out = {'prompt': None, 'say': [], 'dirty': False, 'events': [], 'aim': False}
        p = self.sc.objects['Player'].worldPosition
        self.t += dt
        if dt > 0:
            if self.last and not inside:
                v = math.hypot(p.x - self.last[0], p.y - self.last[1]) / dt
                self.speed += (min(v, 6.0) - self.speed) * min(1.0, 5 * dt)
            self.last = (p.x, p.y)
        door = (inside['door']['x'], inside['door']['y']) if inside else (p.x, p.y)
        if self.t >= self.next:
            self.next = self.t + REFRESH
            self.refresh(*door)
        if bool(inside) != bool(self.inside):
            self.inside = inside
            if inside:
                out['say'] += self._enter(inside, p)
            else:
                self.indoor, self.pet, self.last, self.speed = [], None, None, 0.0
        if dt > 0:
            player = {'x': door[0], 'y': door[1], 'speed': self.speed, 'outside': not inside}
            n = max(1, math.ceil(dt / 0.1))     # slow frames: small steps, so nothing jumps over the player
            for _ in range(n):
                for ev in self.brain.step(dt / n, player):
                    self._event(ev, out)
            out['say'] += self._news()
        if not ui_open:
            self._hands(p, inside, door, e_free, out)
        self._draw()
        out['aim'] = self.aim and not inside
        return out

    def _event(self, ev, out):
        if ev[0] == 'meet':
            r = self.rules.meet(ev[1], ev[2])
            self.brain.set_mood(ev[1], r['mood'], r['nerve'])
            if r['text']:
                out['say'] += r['text']; out['events'].append('growl'); out['dirty'] = True
        elif ev[0] == 'bite':
            r = self.rules.bite(ev[1])
            self.brain.set_nerve(ev[1], r['nerve'])
            out['say'] += r['text']; out['events'].append('bite'); out['dirty'] = True

    def _news(self):
        """What you notice from behind a door."""
        new = {g.id: g.stage for g in self.brain.groups.values() if g.hunter}
        say = []
        for gid, s in new.items():
            old = self.stage.get(gid)
            if s == 'wait' and old not in (None, 'wait'):
                say.append('The door is shut. It cannot get in. You hear it walk outside.')
            elif s == 'leave' and old == 'wait':
                say.append('It is quiet outside. It gave up.')
        self.stage = new
        return say

    def _hands(self, p, inside, door, e_free, out):
        if inside:
            pet = self._indoors(p)
            if pet:
                self._choose(pet, out, door)
            return
        for g in self.brain.groups.values():
            if e_free and g.pet and g.id != 'stray' and any(math.hypot(a.x - p.x, a.y - p.y) < TOUCH + .8 for a in g.members):
                pet = self.rules.pet(g.id)
                if pet:
                    self._choose(pet, out, (g.x, g.y))
                return
        for b in self.bodies:
            if e_free and math.hypot(b['x'] - p.x, b['y'] - p.y) < TOUCH:
                k = self.kinds[b['kind']]
                if k.get('meat'):
                    out['prompt'] = 'E  Take the meat of the %s (%d min with a knife)' % (k['name'], k['clean'])
                    if bge.logic.keyboard.inputs[bge.events.EKEY].activated:
                        r = self.rules.clean(b['id'])
                        out['say'] += r['text']; out['dirty'] = True
                        self.next = 0.0
                    return
        if bge.logic.mouse.inputs[bge.events.LEFTMOUSE].activated and self.t >= self.cool:
            self.strike(self.sc.objects['Eye'], out)

    def danger(self):
        """True while a group hunts you (for the sound thread)."""
        return any(g.mood == 'bold' and g.stage in ('watch', 'stalk', 'attack') for g in self.brain.groups.values())


_a = None
failed = False


def frame(sc, rules, dt, inside, ui_open, e_free, ground_z, home_door=None):
    """game/main.py: once each tick. An error turns the animals off, not the game."""
    global _a, failed
    if OFF or failed:
        return None
    try:
        if _a is None:
            _a = Animals(sc, rules, ground_z, home_door)
            print('Last Light: animals ready, %d objects, path map %s' % (len(_a.free), 'yes' if _a.world.nav else 'no'), flush=True)
        return _a.frame(dt, inside, ui_open, e_free)
    except Exception:  # noqa: BLE001
        import traceback
        traceback.print_exc()
        failed = True
        return None


def reset():
    if _a is not None:
        _a.reset()
