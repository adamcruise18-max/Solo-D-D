# Soft body solver (design/object-physics.md). python game/test_softmath.py
import os, sys, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
import softmath as sm

def FLOOR():
    f = sm.Box((-5, -5, -1), (5, 5, 0)); f.flat = True
    return f


def run(w, seconds, each=None):
    for i in range(int(round(seconds / sm.STEP))):
        w.step()
        if each:
            each(i)


def sheet_over_box():
    w = sm.World([FLOOR(), sm.Box((-.3, -.3, 0), (.3, .3, .5))])
    b = w.add(sm.sheet(1.5, 1.5, 0.075, mass=1.2), (0, 0, .8))
    run(w, 6)
    return w, b


# a sheet drapes over a box: held in the middle, hanging at the edges, never inside the box
w, b = sheet_over_box()
P = b.x.reshape(b.dims[0], b.dims[1], 3)
mid = P[b.dims[0] // 2, b.dims[1] // 2]
assert .49 < mid[2] < .56, mid
assert P[0, b.dims[1] // 2, 2] < .25 and P[b.dims[0] // 2, 0, 2] < .25
inside = (np.abs(b.x[:, :2]) < .285).all(1) & (b.x[:, 2] < .485)
assert not inside.any(), b.x[inside]
assert b.x[:, 2].min() > -.01
# cloth does not stretch like rubber
e = np.linalg.norm(np.diff(P, axis=0), axis=2)
assert e.mean() < b.spacing[0] * 1.03 and e.max() < b.spacing[0] * 1.25, (e.mean(), e.max())
# still things sleep, and a sleeping world does no work
run(w, 6)
assert b.asleep
n = w.solved
run(w, 1)
assert w.solved == n
# the same input gives the same result
w2, b2 = sheet_over_box(); w3, b3 = sheet_over_box()
assert np.array_equal(b2.x, b3.x)

# folded cloth keeps layers apart: a sheet pushed together does not fall into itself
w = sm.World([FLOOR()])
b = w.add(sm.sheet(1.2, .8, 0.075, mass=.8), (0, 0, .03))
hold = [b.nearest((.6, y, 0)) for y in (-.35, 0, .35)]


def fold(i):
    t = min(1.0, i * sm.STEP / 1.5)
    a = np.pi * t
    for h, y in zip(hold, (-.35, 0, .35)):
        b.hold[h] = (.6 * np.cos(a), y, .04 + .6 * np.sin(a) * .8)


run(w, 2, fold); b.hold.clear(); run(w, 3)
assert np.ptp(b.x[:, 0]) < .95, 'the sheet stays folded'
assert b.x[:, 2].max() > .03, 'two layers are thicker than one'

# a hand lifts a sheet off a box: the sheet does not whip into a ball, and it hangs below the hand
w, b = sheet_over_box()
top = b.x[b.x[:, 2].argmax()].copy()
eye = np.array([0, 1.0, 1.7])
g = sm.Grip(b, np.nonzero(np.linalg.norm(b.x - top, axis=1) < .11)[0], eye)
fast = [0]


def lift(i):
    g.move(eye, (0, .1, 1.7), sm.STEP)
    fast[0] = max(fast[0], b.speed)


run(w, 1.5, lift)
assert fast[0] < sm.HAND_SPEED * 1.25, fast      # the cloth follows the hand, it does not whip
assert g.at[2] - b.x[:, 2].mean() > .4, 'it hangs from the hand'
run(w, 3, lift)
assert b.speed < .25 and np.ptp(b.x[:, 0]) < 1.0 and np.ptp(b.x[:, 2]) > .8, (b.speed, np.ptp(b.x, axis=0))
assert np.ptp(b.x[list(g.off)], axis=0).max() < .09, 'the hand closes on the cloth'

# two blankets on a box do not clip: no edge of one passes through a face of the other or its own
def clips(a, b):
    """How many edges of sheet a pass through faces of sheet b."""
    g = np.arange(len(a.x)).reshape(a.dims[:2])
    E = np.concatenate([np.stack([g[:-1].ravel(), g[1:].ravel()], 1), np.stack([g[:, :-1].ravel(), g[:, 1:].ravel()], 1)])
    T = np.concatenate([b.quads[:, [0, 1, 2]], b.quads[:, [0, 2, 3]]])
    P = a.x[E[:, 0]].astype(float); D = a.x[E[:, 1]] - P
    A = b.x[T[:, 0]].astype(float); U = b.x[T[:, 1]] - A; V = b.x[T[:, 2]] - A
    h = np.cross(D[:, None], V[None]); det = (h * U).sum(-1)
    f = 1 / np.where(np.abs(det) > 1e-12, det, np.inf)
    s = P[:, None] - A[None]; u = f * (s * h).sum(-1)
    q = np.cross(s, U[None]); v = f * (D[:, None] * q).sum(-1); t = f * (V * q).sum(-1)
    hit = (f != 0) & (u > 0) & (v > 0) & (u + v < 1) & (t > 0) & (t < 1)
    if a is b:
        hit &= ~(E[:, None, :, None] == T[None, :, None, :]).any((2, 3))
    return int(hit.sum())


if sm.lib:
    w = sm.World([FLOOR(), sm.Box((-.25, -.25, 0), (.25, .25, .5))])
    a = w.add(sm.sheet(1.35, 1.35, .075, 1.1), (0, 0, .6))
    run(w, 2)
    b = w.add(sm.sheet(1.35, 1.35, .075, 1.1), (.2, .15, .8), [[.8, -.6, 0], [.6, .8, 0], [0, 0, 1]])
    run(w, 3)
    all_ = lambda: sum(clips(p, q) for p in (a, b) for q in (a, b))
    log = [all_()]
    top = b.x[b.x[:, 2].argmax()].copy(); eye = np.array([.2, -1.2, 1.65])
    g = sm.Grip(b, np.nonzero(np.linalg.norm(b.x - top, axis=1) < .11)[0], eye)
    run(w, 3, lambda i: g.move(eye, (.2 + .4 * np.sin(i / 20), -.3, 1.45), sm.STEP))
    log.append(all_())
    b.hold = {}; b.v[:] = (0, 2, 1)     # thrown on the other one
    run(w, 4)
    log.append(all_())
    assert max(log) <= 12, log          # it was more than 900 with points alone

# a pillow falls, squashes and gets its shape back
w = sm.World([FLOOR()])
b = w.add(sm.lattice((.6, .4, .14), 0.09, mass=.8, shape=.5), (0, 0, .7))
low = []
run(w, 4, lambda i: low.append(np.ptp(b.x[:, 2])))
s = np.ptp(b.x, axis=0)
assert np.allclose(s, (.6, .4, .14), atol=.03), s

# a limp thing hangs over an edge, a stiffer one hangs less
drop = []
for shape in (.02, .9):
    w = sm.World([FLOOR(), sm.Box((-1, -.5, 0), (0, .5, .6))])
    b = w.add(sm.lattice((.8, .3, .05), 0.08, mass=.5, shape=shape), (-.1, 0, .66))
    run(w, 3)
    drop.append(b.x[:, 2].min())
assert drop[0] < drop[1] - .08, drop

# a pillow holds a rock: the rock makes a dent and does not reach the floor
w = sm.World([FLOOR()])
b = w.add(sm.lattice((.6, .4, .14), 0.07, mass=.8, shape=.4), (0, 0, .08))
run(w, 2)
rock = w.add_collider(sm.Ball(.09, mass=2.0), (0, 0, .5))


def fall(i):  # a simple rigid body in place of Bullet
    rock.vel = rock.react(rock.vel + np.array([0, 0, -9.81 * sm.STEP]))
    rock.move(rock.pos + rock.vel * sm.STEP)


log = []
run(w, 4, lambda i: (fall(i), log.append(rock.pos[2])))
assert .10 < rock.pos[2] < .23, np.round(log, 2)
assert abs(rock.vel[2]) < .15, rock.vel

# the same with a small heavy rock and the order of UPBGE: gravity comes in two ticks, then the push
w = sm.World([FLOOR()])
b = w.add(sm.lattice((.66, .44, .17), .08, mass=.8, shape=.4), (0, 0, .12))
rock = w.add_collider(sm.box_grid((.09, .08, .07), .02, mass=2.8), (0, 0, .5))


def ticks(i):
    p = rock.pos.copy()
    for _ in range(2):
        rock.vel = rock.vel + np.array([0, 0, -9.81 * sm.STEP / 2]); p = p + rock.vel * sm.STEP / 2
        if p[2] < .07:
            p[2] = .07; rock.vel[2] = max(rock.vel[2], 0)
    rock.move(p)


run(w, 5, lambda i: (setattr(rock, 'vel', rock.react(rock.vel)), ticks(i)))
assert .11 < rock.pos[2] < .24, rock.pos

# a pillow lies on a pillow, not in it
w = sm.World([FLOOR()])
a = w.add(sm.lattice((.66, .44, .17), .08, mass=.8, shape=.4), (0, 0, .1))
b = w.add(sm.lattice((.66, .44, .17), .08, mass=.8, shape=.4), (.05, .05, .5))
run(w, 5)
assert b.x[:, 2].mean() > a.x[:, 2].mean() + .1, (a.x[:, 2].mean(), b.x[:, 2].mean())
assert min(a.x[:, 2].min(), b.x[:, 2].min()) > -.01
assert a.asleep and b.asleep

# the pins of a curtain stay
w = sm.World([FLOOR()])
b = w.add(sm.lattice((1.6, .15, 1.5), .15, mass=1.5, shape=.02, pin_top=True), (0, 0, 1.2))
top = b.x[b.w == 0].copy()
walker = w.add_collider(sm.Capsule(.35, .1, 1.8), (.4, -1, 0))
moved = [0]


def walk(i):
    walker.move(walker.pos + np.array([0, .04, 0])); moved[0] = max(moved[0], b.x[:, 1].max())


run(w, 1.5, walk)
assert len(top) and np.allclose(top, b.x[b.w == 0])
assert moved[0] > .3, 'the player pushes the curtain'

# a distance grid gives the same answer as the box it was made from
G = sm.box_grid((.2, .3, .1), .03)
q = np.array([[.25, 0, 0], [0, .35, 0], [0, 0, .05], [0, 0, .13]])
d, n = G.sample(q)
assert np.allclose(d, (.05, .05, -.05, .03), atol=.012), d
assert n[0][0] > .9 and n[1][1] > .9 and n[2][2] > .9

# the picture mesh follows the points
b = sm.lattice((.6, .4, .2), .1, mass=1, shape=.3)
q = np.random.default_rng(1).uniform(-1, 1, (50, 3)) * (.3, .2, .1)
assert np.allclose(sm.LatticeSkin(b, q).verts(b.rest + (1, 2, 3)), q + (1, 2, 3), atol=1e-4)
b = sm.sheet(1.0, .5, .1, mass=1)
k = sm.SheetSkin(b, thick=.02)
v = k.verts(b.rest)
assert np.allclose(np.ptp(v, axis=0), (1.0, .5, .02), atol=1e-4)
f = k.faces()
e = np.sort(np.concatenate([f[:, [i, (i + 1) % 4]] for i in range(4)]), axis=1)
assert (np.unique(e, axis=0, return_counts=True)[1] == 2).all(), 'the sheet mesh is closed'
tri = v[f]
assert (np.cross(tri[:, 1] - tri[:, 0], tri[:, 2] - tri[:, 0]) * (tri.mean(1) - v.mean(0))).sum() > 0, 'faces look out'
assert len(k.uv()) == len(v)

# speed (report only: it depends on the machine)
w = sm.World([FLOOR(), sm.Box((-.3, -.3, 0), (.3, .3, .5))])
for i in range(3):
    w.add(sm.sheet(1.8, 1.5, .075, mass=1.2), (i * 3 - 3, 0, .8))
for i in range(4):
    w.add(sm.lattice((.6, .4, .14), 0.09, mass=.8, shape=.5), (0, i - 2, 1.5))
t = time.perf_counter(); run(w, 2)
print('soft solver ok: %d points, %.2f ms a step' % (sum(len(b.x) for b in w.bodies), 500 * sm.STEP * (time.perf_counter() - t)))
