"""python game/test_animalbrain.py : how animals move (game/animalbrain.py, design/animals.md)."""
import math
import animalbrain as B

KINDS = {
    'deer': {'near': 22, 'speed': [0.9, 9], 'meat': 40},
    'fawn': {'near': 22, 'speed': [1, 8], 'meat': 15},
    'crow': {'near': 9, 'speed': [0.4, 9], 'air': True},
    'wild_dog': {'near': 18, 'speed': [1.2, 5.0], 'hunter': True, 'sight': 40},
    'dog': {'near': 2, 'speed': [1.6, 5]},
}
DT = 1 / 30


class Flat:
    def ground(self, x, y): return 0.0
    def path(self, a, b): return [b]


def player(x=0.0, y=0.0, speed=0.0, outside=True):
    return {'x': x, 'y': y, 'speed': speed, 'outside': outside}


def group(kind, n, x, y, **k):
    return dict({'id': kind + '@0_0@1', 'kind': kind, 'n': n, 'x': x, 'y': y, 'coat': 0}, **k)


def run(b, p, seconds, on=None):
    out = []
    for _ in range(int(seconds / DT)):
        for e in b.step(DT, p):
            out.append((round(b.t, 2),) + e)
            if on:
                on(b, e)
    return out


def dist(b, p):
    return min(math.hypot(a.x - p['x'], a.y - p['y']) for g in b.groups.values() for a in g.members)


def bold(b, e):
    if e[0] == 'meet':
        b.set_mood(e[1], 'bold', 3)


# --- few animals ---
gs = [group('deer', 3, 40 + i, 0, id='d%d' % i) for i in range(9)] + \
     [group('wild_dog', 3, 50, i, id='w%d' % i, hunter=True) for i in range(3)]
got = B.admit(gs, [], 0, 0)
assert sum(g['n'] for g in got) <= B.CAP, got
got = B.admit(gs[9:], [], 0, 0)
assert len(got) == 1, 'one hunter group at a time'
assert not B.admit([group('deer', 1, 10, 0)], [], 0, 0), 'not in front of your eyes'
assert B.admit([group('dog', 1, 10, 0, pet=True)], [], 0, 0), 'a pet you let go may be near'
assert not B.admit([group('deer', 1, 400, 0)], [], 0, 0)

# --- a doe and her fawn: calm far away, run together when you come near ---
b = B.Brain(Flat(), KINDS)
b.add(group('deer', 2, 60, 0, young='fawn'))
assert [a.kind for a in b.animals()] == ['deer', 'fawn']
p = player()
run(b, p, 30)
assert 35 < dist(b, p) < 90, dist(b, p)
g = b.groups['deer@0_0@1']
p = player(g.x - 15, g.y)
d0 = dist(b, p)
run(b, p, 4)
assert dist(b, p) > d0 + 15, 'it runs'
a, f = b.animals()
assert math.hypot(a.x - f.x, a.y - f.y) < 15, 'the fawn stays with the doe'

# --- crows fly up and are gone ---
b = B.Brain(Flat(), KINDS)
b.add(group('crow', 4, 7, 0))
run(b, player(), 1)
assert all(a.act == 'fly' for a in b.animals())
run(b, player(), 15)
assert not b.groups and b.away('crow@0_0@1'), 'they do not come back at once'

# --- a bold pack: it watches, comes closer, bites, goes back; time to react ---
b = B.Brain(Flat(), KINDS)
b.add(group('wild_dog', 3, 38, 0))
p = player()
ev = run(b, p, 60, bold)
assert ev[0][1] == 'meet' and sum(e[1] == 'meet' for e in ev) == 1, ev[:3]
bites = [e[0] for e in ev if e[1] == 'bite']
assert bites, 'it attacks'
assert bites[0] - ev[0][0] > 8, 'at least 8 seconds from the warning to the first bite: %s' % bites[0]
gaps = [y - x for x, y in zip(bites, bites[1:])]
assert min(gaps) >= B.BACK, 'time between two bites: %s' % min(gaps)

# --- shy: no attack ---
b = B.Brain(Flat(), KINDS)
b.add(group('wild_dog', 3, 38, 0))
ev = run(b, player(), 60, lambda b, e: b.set_mood(e[1], 'shy', 3))
assert not [e for e in ev if e[1] == 'bite']

# --- the door: it stops, waits, then leaves; no bite ---
b = B.Brain(Flat(), KINDS)
b.add(group('wild_dog', 3, 30, 0))
run(b, player(), 9, bold)
g = b.groups['wild_dog@0_0@1']
assert g.stage in ('stalk', 'attack'), g.stage
p = player(outside=False)
ev = run(b, p, 20)
assert not ev and g.stage == 'wait', (ev, g.stage)
ev = run(b, p, 60)
assert not ev and not b.groups, 'it is gone after the wait'

# --- come out while it waits: it warns again first ---
b = B.Brain(Flat(), KINDS)
b.add(group('wild_dog', 1, 30, 0))
run(b, player(), 10, bold)
run(b, player(outside=False), 8)
ev = run(b, player(), 30)
assert ev and ev[0][1] == 'bite' and ev[0][0] - 18 > B.WATCH, ev[:2]

# --- no nerve left: the pack runs away ---
b = B.Brain(Flat(), KINDS)
b.add(group('wild_dog', 3, 30, 0))
run(b, player(), 12, bold)
b.set_nerve('wild_dog@0_0@1', 0)
assert not run(b, player(), 60) and not b.groups

# --- one killed: a body for the caller, the other deer run ---
b = B.Brain(Flat(), KINDS)
b.add(group('deer', 2, 40, 0))
assert b.kill('deer@0_0@1#0').kind == 'deer'
assert b.groups['deer@0_0@1'].stage == 'leave'

# --- your dog stays near you ---
b = B.Brain(Flat(), KINDS)
b.follow({'name': 'Otis', 'coat': 1}, player())
for i in range(600):
    p = player(i * 3.5 * DT, 0, 3.5)
    b.step(DT, p)
    assert math.hypot(b.dog.x - p['x'], b.dog.y - p['y']) < 8, i
b.follow(None, p)
assert b.dog is None


# --- walls: no path, no walk; the animal does not go through ---
class Wall(Flat):
    def ground(self, x, y): return None if 10 < x < 12 else 0.0
    def path(self, a, b): return None if (a[0] < 11) != (b[0] < 11) else [b]


b = B.Brain(Wall(), KINDS)
b.add(group('wild_dog', 1, 25, 0))
ev = run(b, player(), 40, bold)
assert not [e for e in ev if e[1] == 'bite'] and all(a.x >= 12 for a in b.animals())
print('animal brain ok: first bite %.1f s after the warning, %.1f s between bites' % (bites[0] - 0.03, min(gaps)))
