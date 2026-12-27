"""How animals move and hunt (design/animals.md). Pure Python, no UPBGE: tested by
game/test_animalbrain.py, used by game/animals.py.

The rules (src/engine/animals.js) say which groups are here, whether a hunter is shy or bold, and what
a bite does. This module moves them: Brain.step(dt, player) returns events for the rules:
('meet', group id, n) and ('bite', group id). A door stops every animal: while the player is not
outside no group attacks, a hunter waits WAIT seconds near the door and then leaves."""
import math
import random

CAP = 14            # animals near the player, at most
SPAWN = (35.0, 150.0)   # metres from the player where a new group may appear
GONE = 170.0        # farther than this an animal is taken out
WATCH = 3.5         # seconds a bold hunter only watches
STALK = 12.0        # then it comes closer, at most this long
CLOSE = 9.0         # metres: from here it attacks
REACH = 1.4         # metres: a bite
BACK = 2.8          # seconds back after a bite: the player can act
WAIT = (25.0, 40.0)     # seconds a hunter waits outside a door
AWAY = 300.0        # seconds until a group that ran away may show again
LOSE = 75.0         # metres: it lost you
REPATH = 0.6        # seconds between two path searches of one animal
TURN = 5.0          # radians per second

# picture (game/build_animals.py) for each thing an animal does
STILL = {'graze': 'graze', 'look': 'look', 'idle': 'stand', 'growl': 'growl', 'sit': 'sit', 'dead': 'dead'}


def admit(groups, live, px, py, cap=CAP, first=False):
    """Which new groups may appear: the nearest first, not in the player's face, at most `cap`
    animals with the `live` count, and one hunter group at a time. Pets always may."""
    near = 12.0 if first else SPAWN[0]
    n = sum(g['n'] for g in live)
    hunters = sum(1 for g in live if g.get('hunter'))
    have = {g['id'] for g in live}
    out = []
    for g in sorted(groups, key=lambda g: math.hypot(g['x'] - px, g['y'] - py)):
        d = math.hypot(g['x'] - px, g['y'] - py)
        if g['id'] in have or d > SPAWN[1] or (not g.get('pet') and d < (SPAWN[0] if g.get('hunter') else near)):
            continue
        if n + g['n'] > cap or (g.get('hunter') and hunters):
            continue
        n += g['n']
        hunters += 1 if g.get('hunter') else 0
        out.append(g)
    return out


class Animal:
    def __init__(self, gid, i, kind, spec, x, y, yaw, coat=0):
        self.id, self.gid, self.kind, self.spec, self.coat = '%s#%d' % (gid, i), gid, kind, spec, coat
        self.x, self.y, self.z, self.yaw = x, y, 0.0, yaw
        self.v = 0.0            # speed now
        self.act = 'idle'       # what it does (STILL), or 'walk' / 'run' / 'fly'
        self.until = 0.0        # time when it picks something new
        self.goal = None        # (x, y) it goes to
        self.path, self.path_t = [], -9.0
        self.phase = 0.0        # metres walked: picks the step picture
        self.up = 0.0           # height above the ground (birds)
        self.gone = False

    def picture(self):
        """(name, frame 0..1) of the mesh to show."""
        if self.act in ('walk', 'run'):
            stride = self.spec['stride'] * (2.2 if self.act == 'run' else 1.0)
            return self.act, (self.phase / stride) % 1.0
        if self.act == 'fly':
            return 'fly', (self.phase / 4.0) % 1.0
        return STILL.get(self.act, 'stand'), 0.0


class Group:
    def __init__(self, g, spec):
        self.id, self.kind, self.spec, self.pet = g['id'], g['kind'], spec, bool(g.get('pet'))
        self.x, self.y = g['x'], g['y']
        self.hunter = bool(spec.get('hunter'))
        self.mood, self.nerve = None, 0
        self.stage, self.since = 'calm', 0.0    # calm, flee, watch, stalk, attack, wait, leave
        self.lead = 0                           # the one that attacks now
        self.wait = 0.0
        self.members = []


class Brain:
    """world: ground(x, y) -> height or None (cannot stand there); path(a, b) -> [(x, y)] or None."""

    def __init__(self, world, kinds, seed=1):
        self.world, self.kinds, self.rng = world, kinds, random.Random(seed)
        self.groups, self.t = {}, 0.0
        self.left = {}          # group id -> time it ran away: it does not come back for AWAY seconds
        self.dog = None         # the dog that walks with the player

    # ---------- who is here ----------
    def live(self):
        return [{'id': g.id, 'n': len(g.members), 'hunter': g.hunter} for g in self.groups.values()]

    def away(self, gid):
        return self.t - self.left.get(gid, -AWAY) < AWAY

    def add(self, g):
        spec = self._spec(g['kind'])
        G = Group(g, spec)
        n = g['n']
        for i in range(n):
            young = g.get('young') if i == n - 1 else None
            kind = young or g['kind']
            for _ in range(8):
                a, r = self.rng.uniform(0, 2 * math.pi), (0 if i == 0 else self.rng.uniform(1.5, 2 + 1.2 * n))
                x, y = g['x'] + r * math.cos(a), g['y'] + r * math.sin(a)
                z = self.world.ground(x, y)
                if z is not None:
                    an = Animal(g['id'], i, kind, self._spec(kind), x, y, self.rng.uniform(-math.pi, math.pi), g.get('coat', 0) + (i if G.hunter else 0))
                    an.z = z
                    G.members.append(an)
                    break
        if G.members:
            self.groups[G.id] = G
        return G.members

    def _spec(self, kind):
        s = dict(self.kinds[kind])
        s.setdefault('stride', 0.9)
        return s

    def animals(self):
        out = [a for g in self.groups.values() for a in g.members]
        return out + ([self.dog] if self.dog else [])

    def follow(self, dog, player):
        """dog: {'name', 'coat', 'weak'} that walks with the player, or None."""
        if not dog:
            self.dog = None
        elif self.dog is None:
            x, y = player['x'] - 1.5, player['y'] - 1.0
            self.dog = Animal('dog', 0, 'dog', self._spec('dog'), x, y, 0.0, dog.get('coat', 0))
            self.dog.z = self.world.ground(x, y) or 0.0

    def set_mood(self, gid, mood, nerve):
        g = self.groups.get(gid)
        if not g:
            return
        g.mood, g.nerve = mood, nerve
        if mood == 'bold' and g.stage in ('calm', 'flee'):
            self._stage(g, 'watch')

    def set_nerve(self, gid, nerve):
        g = self.groups.get(gid)
        if g:
            g.nerve = nerve
            if nerve <= 0 and g.stage != 'leave':
                self._stage(g, 'leave')

    def scare(self, x, y, metres):
        """A loud noise: every calm group nearer than this runs. A bold group keeps its nerve count."""
        for g in self.groups.values():
            if not g.pet and g.stage in ('calm', 'flee') and math.hypot(g.x - x, g.y - y) < metres:
                self._stage(g, 'leave')

    def kill(self, aid):
        """Take one animal out (its body is the caller's). The others of a calm group run."""
        for g in self.groups.values():
            for a in g.members:
                if a.id == aid:
                    g.members.remove(a)
                    if not g.members:
                        del self.groups[g.id]
                    elif not (g.hunter and g.mood == 'bold' and g.nerve > 0):
                        self._stage(g, 'leave')
                    return a
        return None

    def _stage(self, g, stage):
        g.stage, g.since = stage, self.t
        if stage == 'wait':
            g.wait = self.rng.uniform(*WAIT)
        for a in g.members:
            a.until, a.goal, a.path = 0.0, None, []

    # ---------- one tick ----------
    def step(self, dt, p):
        """p: {'x', 'y', 'speed', 'outside'}; when not outside, x, y is the street door."""
        self.t += dt
        ev = []
        for g in list(self.groups.values()):
            m = g.members
            g.x, g.y = sum(a.x for a in m) / len(m), sum(a.y for a in m) / len(m)
            d = min(math.hypot(a.x - p['x'], a.y - p['y']) for a in m)
            ev += self._think(g, d, p, dt)
            g.members = [a for a in m if not a.gone and math.hypot(a.x - p['x'], a.y - p['y']) < GONE]
            if not g.members:
                del self.groups[g.id]
                if g.stage == 'leave':
                    self.left[g.id] = self.t
        if self.dog:
            self._heel(self.dog, p, dt)
        return ev

    def _think(self, g, d, p, dt):
        ev, s, since = [], g.spec, self.t - g.since
        if g.hunter and g.mood is None and p['outside'] and d < s['sight']:
            ev.append(('meet', g.id, len(g.members)))
        bold = g.hunter and g.mood == 'bold' and g.nerve > 0
        if bold and g.stage in ('watch', 'stalk', 'attack'):
            if not p['outside']:
                self._stage(g, 'wait')
            elif d > LOSE:
                self._stage(g, 'leave')
            elif g.stage == 'watch' and since > WATCH:
                self._stage(g, 'stalk')
            elif g.stage == 'stalk' and (d < CLOSE or since > STALK):
                self._stage(g, 'attack')
        elif g.stage == 'wait' and since > g.wait:
            self._stage(g, 'leave')
        elif g.stage == 'wait' and p['outside'] and d < CLOSE * 2:
            self._stage(g, 'watch')     # you came out again: it warns again first
        elif g.stage == 'calm' and p['outside'] and not g.pet:
            near = s['near'] * (1.5 if p['speed'] > 2.4 else 1.0)
            if d < near:
                self._stage(g, 'leave' if s.get('air') else 'flee')
        elif g.stage == 'flee' and since > 6 and d > s['near'] * 1.5:
            self._stage(g, 'calm')
        f = getattr(self, '_do_' + g.stage)
        for i, a in enumerate(g.members):
            r = f(g, a, i, p, dt)
            if r:
                ev.append(r)
        return ev

    def _do_calm(self, g, a, i, p, dt):
        d = math.hypot(a.x - p['x'], a.y - p['y'])
        if p['outside'] and (d < g.spec['near'] * 1.7 or (g.pet and d < 12)):
            self._stop(a, 'sit' if g.pet and d < 4 else 'look', p, dt)
            return
        if a.goal is None and self.t >= a.until:
            if self.rng.random() < 0.45:
                lead = g.members[0]
                cx, cy = (lead.x, lead.y) if i else (g.x, g.y)
                r = self.rng.uniform(2, 5 if i else 14)
                self._go(a, cx + r * math.cos(q := self.rng.uniform(0, 6.283)), cy + r * math.sin(q))
            else:
                a.act = 'graze' if g.spec.get('meat') or g.spec.get('air') else self.rng.choice(('idle', 'look', 'graze'))
                a.until = self.t + self.rng.uniform(3, 9)
        if a.goal:
            if self._walk(a, g.spec['speed'][0], dt):
                a.until = self.t + self.rng.uniform(1, 4)
                a.act = 'idle'
        else:
            a.v = 0.0

    def _do_flee(self, g, a, i, p, dt, far=45.0):
        if g.spec.get('air'):
            return self._fly(a, p, dt, i)
        if a.goal is None:
            away = math.atan2(a.y - p['y'], a.x - p['x'])
            lead = g.members[0]
            if i and lead.goal and self._go(a, lead.goal[0] + self.rng.uniform(-3, 3), lead.goal[1] + self.rng.uniform(-3, 3)):
                pass
            else:
                for turn in (0, 0.5, -0.5, 1.0, -1.0, 1.5, -1.5):
                    if self._go(a, a.x + far * math.cos(away + turn), a.y + far * math.sin(away + turn)):
                        break
                else:       # a corner: any short way out
                    self._go(a, a.x + 8 * math.cos(away), a.y + 8 * math.sin(away))
        if a.goal is None:
            self._stop(a, 'look', p, dt)
        elif self._walk(a, a.spec['speed'][1], dt, run=True):
            a.goal = None

    def _do_leave(self, g, a, i, p, dt):
        self._do_flee(g, a, i, p, dt, far=70.0)

    def _do_watch(self, g, a, i, p, dt):
        self._stop(a, 'growl', p, dt)

    def _do_stalk(self, g, a, i, p, dt):
        side = (i - (len(g.members) - 1) / 2) * 3.0     # a pack comes side by side
        q = math.atan2(a.y - p['y'], a.x - p['x'])
        self._chase(a, p['x'] - side * math.sin(q), p['y'] + side * math.cos(q), g.spec['speed'][0] * 1.4, dt)

    def _do_attack(self, g, a, i, p, dt):
        n = len(g.members)
        if i != g.lead % n:         # the others go round you
            q = math.atan2(a.y - p['y'], a.x - p['x']) + 0.5 * dt
            r = 6.0 + (i % 3)
            if abs(math.hypot(a.x - p['x'], a.y - p['y']) - r) < 1.5:
                q += 0.6
            self._chase(a, p['x'] + r * math.cos(q), p['y'] + r * math.sin(q), g.spec['speed'][0] * 1.5, dt, stop=0.6, face=p)
            return None
        if self.t < a.until:        # after a bite it goes back
            q = math.atan2(a.y - p['y'], a.x - p['x'])
            self._chase(a, p['x'] + CLOSE * math.cos(q), p['y'] + CLOSE * math.sin(q), g.spec['speed'][1] * 0.6, dt, stop=0.8, face=p)
            return None
        if math.hypot(a.x - p['x'], a.y - p['y']) < REACH:
            self._face(a, p['x'], p['y'], 9)
            g.lead += 1
            for b in g.members:
                b.until, b.path = self.t + BACK, []
            return ('bite', g.id)
        self._chase(a, p['x'], p['y'], g.spec['speed'][1], dt, stop=REACH * 0.7, run=True)
        return None

    def _do_wait(self, g, a, i, p, dt):
        if a.goal is None and self.t >= a.until:
            q = self.rng.uniform(0, 6.283)
            r = self.rng.uniform(5, 9)
            if self.rng.random() < 0.6:
                self._go(a, p['x'] + r * math.cos(q), p['y'] + r * math.sin(q))
            a.until = self.t + self.rng.uniform(2, 5)
        if a.goal:
            if self._walk(a, g.spec['speed'][0], dt):
                a.goal = None
        else:
            self._stop(a, 'growl', p, dt)

    def _heel(self, a, p, dt):
        """The dog that walks with you."""
        d = math.hypot(a.x - p['x'], a.y - p['y'])
        if d > 35 or (not p['outside'] and d > 6):
            a.x, a.y, a.path = p['x'] - 1.6, p['y'] - 1.2, []
            a.z = self.world.ground(a.x, a.y) or a.z
            return
        foe = next((g for g in self.groups.values() if g.mood == 'bold' and g.stage in ('watch', 'stalk', 'attack')), None)
        if foe and d < 6:
            self._stop(a, 'growl', {'x': foe.x, 'y': foe.y}, dt)
        elif d > 2.6 or (a.act in ('walk', 'run') and d > 1.8):
            self._chase(a, p['x'], p['y'], 4.6 if d > 6 else max(1.5, p['speed'] * 1.05), dt, stop=1.7, run=d > 6 or p['speed'] > 2.4)
        else:
            if a.act in ('walk', 'run'):
                a.until = self.t + 5
            self._stop(a, 'sit' if self.t > a.until else 'idle', p, dt)

    # ---------- moving ----------
    def _go(self, a, x, y):
        """Set a goal if there is a way to it."""
        if self.world.ground(x, y) is None:
            return False
        path = self.world.path((a.x, a.y, a.z), (x, y))
        if not path:
            return False
        a.goal, a.path, a.path_t = (x, y), list(path), self.t
        return True

    def _walk(self, a, speed, dt, run=False):
        """Along the path. True at the end."""
        while a.path and math.hypot(a.path[0][0] - a.x, a.path[0][1] - a.y) < max(0.35, speed * dt):
            a.path.pop(0)
        if not a.path:
            a.goal, a.v = None, 0.0
            return True
        tx, ty = a.path[0][0], a.path[0][1]
        off = self._face(a, tx, ty, dt)
        a.v = speed * max(0.25, math.cos(min(off, 1.4)))
        step = min(a.v * dt, math.hypot(tx - a.x, ty - a.y))
        q = math.atan2(ty - a.y, tx - a.x)
        x, y = a.x + step * math.cos(q), a.y + step * math.sin(q)
        z = self.world.ground(x, y)
        if z is None:
            a.path, a.goal, a.v = [], None, 0.0
            return True
        a.x, a.y, a.z = x, y, z
        a.phase += step
        a.act = 'run' if run else 'walk'
        return False

    def _chase(self, a, x, y, speed, dt, stop=0.5, run=False, face=None):
        """Toward a moving point: a new path search each REPATH seconds."""
        if math.hypot(x - a.x, y - a.y) < stop:
            return self._stop(a, 'growl' if a.spec.get('hunter') else 'idle', face or {'x': x, 'y': y}, dt)
        if self.t - a.path_t > REPATH or not a.path:
            path = self.world.path((a.x, a.y, a.z), (x, y))
            a.path, a.path_t = list(path or []), self.t
            if not path:
                return self._stop(a, 'growl' if a.spec.get('hunter') else 'idle', face or {'x': x, 'y': y}, dt)
        self._walk(a, speed, dt, run=run)

    def _stop(self, a, act, p, dt):
        a.act, a.v, a.goal, a.path = act, 0.0, None, []
        self._face(a, p['x'], p['y'], dt)

    def _face(self, a, x, y, dt):
        """Turn toward a point (yaw 0 looks +Y). Returns the angle that is left."""
        want = math.atan2(-(x - a.x), y - a.y)
        off = (want - a.yaw + math.pi) % (2 * math.pi) - math.pi
        a.yaw += max(-TURN * dt, min(TURN * dt, off))
        return abs(off)

    def _fly(self, a, p, dt, i):
        """Birds go up and away, then are gone."""
        if a.act != 'fly':
            a.act = 'fly'
            q = math.atan2(a.y - p['y'], a.x - p['x']) + self.rng.uniform(-0.5, 0.5)
            a.yaw = q - math.pi / 2
        a.v = min(a.spec['speed'][1], a.v + 8 * dt)
        a.x += -math.sin(a.yaw) * a.v * dt
        a.y += math.cos(a.yaw) * a.v * dt
        a.up += (3.2 if a.up < 14 else 1.2) * dt
        a.phase += max(a.v, 5) * dt
        if a.up > 24:
            a.gone = True
