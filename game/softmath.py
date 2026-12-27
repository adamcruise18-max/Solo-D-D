"""Cloth and soft objects (design/object-physics.md). numpy only: no bge, no bpy.

A Body is a grid of points: sheet() makes one flat layer (open blanket, tarp), lattice() makes a
small box of points round a soft model (pillow, coat, rope). World.step() moves all awake bodies
by STEP seconds. Method: position-based dynamics with small substeps. Links keep the point
distances. Shape matching pulls a body back to its rest shape (weak for cloth, strong for a pillow).
Colliders are boxes, balls, capsules and distance grids. A collider with a mass gets the
push back: see react().

The links of one group never share a point, so numpy can solve each group in one go.
"""
import itertools
import numpy as np

from softcore import lib

STEP = 1 / 30           # seconds for each solver step
SUBSTEPS = 5            # with numpy
SUBSTEPS_C = 12         # with the C part: small steps make cloth firm and keep its layers apart
NONE = np.zeros((1, 4), np.int32)
NO_GRID = np.zeros((1, 4), np.float32)
EPS = np.float32(1e-9)
NEAR = 1.6              # look for close points this much farther than they may touch
GRAVITY = 9.81
DRAG = 0.8              # speed lost per second (air and cloth friction inside)
AIR = 0.9               # air drag on the flat side of a sheet, 1/m (a blanket falls at about 3 m/s)
CALM = 0.15             # part of a sheet point's speed that comes from its neighbours (no crumpling)
HAND_SPEED = 1.8        # m/s, how fast the hand lifts cloth
ARM_LAG = 0.8           # m, a hand that is farther behind than this goes faster
PINCH = 0.3             # the hand closes the held cloth to this part of its width
MAX_SPEED = 8.0         # m/s, for each point
SLEEP_SPEED = 0.045     # m/s, mean speed of a still body
SLEEP_TIME = 0.6        # seconds still before sleep
SKIN = 0.012            # cloth stays this far from a solid surface
LAYER = 0.02            # m between the middles of two layers of cloth
LAYER_RUB = 0.3         # friction of cloth on cloth
LAYER_OPEN = 0.002      # m for each substep: how fast an old overlap opens
PUSH_KEEP = 0.002       # a push out of a solid deeper than this (m) adds no speed
PUSH_KEEP_SHEET = 0.006 # the same for a sheet (a small value stretches it at sharp edges)
HEFT = 6.0              # cloth points push a solid as if they were this much heavier (firmness)
FIRM = 75.0            # N/m for each dented point: how strongly a pillow (shape 1) carries a solid
SINK_SPEED = 0.6         # m/s, how fast a light solid may sink into a pillow
BOUNCE_OUT = 0.05      # m/s, most speed that a soft thing gives back to a solid
CARRY = GRAVITY * STEP * 0.75   # m/s up that Bullet takes away again in its two ticks before the next push
SINK_DRAG = 0.85        # part of its speed that a solid keeps each step while it is in soft things
CORE = 0.75             # size of the firm middle of a pillow, part of its full size
GRIP = 0.6              # the same for its speed along the soft surface (friction)
MAX_PUSH = 0.03         # most push for each substep, m


# ---------- colliders ----------

class Collider:
    """A solid. pos and rot (3x3, columns are the local axes) place it; mass None = it does not react."""
    friction = 0.6
    flat = False            # True: a big flat solid (floor, wall); test the points only

    def __init__(self, lo, hi, mass=None):
        self.lo, self.hi = np.array(lo, float), np.array(hi, float)   # local bounds
        self.mass = mass
        self.pos = np.zeros(3); self.old = np.zeros(3); self.rot = np.eye(3); self.vel = np.zeros(3)
        self.moved = 0.0        # distance of the last move()
        self.impulse = np.zeros(3)
        self.lift = 0.0         # upward push of a dented pillow (N s)
        self.soft = 0.0         # weight of the pillows (not sheets) that it touched in the last step
        self.touch = False      # a body touched it in the last step
        self._bounds()

    def move(self, pos, rot=None):
        pos = np.array(pos, float)
        self.moved = float(np.abs(pos - self.pos).max())
        if rot is not None:
            rot = np.array(rot, float)
            self.moved += float(np.abs(rot - self.rot).max()) * float(np.abs(self.hi).max())
            self.rot = rot
        self.pos = pos
        self._bounds()

    def place(self, pos, rot=None):
        """Move with no sweep (a jump: reset, first placement)."""
        self.move(pos, rot)
        self.old = self.pos.copy()

    def _bounds(self):
        c = np.array(list(itertools.product(*zip(self.lo, self.hi)))) @ self.rot.T
        self.wlo, self.whi = c.min(0) + self.pos, c.max(0) + self.pos

    def react(self, vel):
        """The new speed of this solid after the push of cloth since the last call. A soft thing
        stops a solid and holds it, but does not throw it back (BOUNCE_OUT)."""
        vel = np.array(vel, float)
        push = self.impulse
        self.impulse = np.zeros(3)
        # up: cloth and pillows carry the solid (HEFT). Sideways and down: only the real weight of
        # the cloth, or a blanket would throw a chair over.
        j = np.array([push[0] / HEFT, push[1] / HEFT, push[2] if push[2] > 0 else push[2] / HEFT])
        if j[2] > 0:
            j[2] = min(j[2] / self.mass, max(BOUNCE_OUT - vel[2], 0)) * self.mass     # slow it down
            vel[2] = max(vel[2], -SINK_SPEED * (1 + self.mass / (4 * self.soft + 1e-3))) if self.soft else vel[2]
        side = j[:2] / self.mass
        l = float(np.hypot(*side))
        if l > .3:
            j[:2] *= .3 / l
        j[2] = max(j[2], -.1 * self.mass)
        vel += j / self.mass
        if push[2] > 0:
            vel *= (GRIP, GRIP, SINK_DRAG)
        if self.lift:                   # the spring of the dent holds the weight
            vel[2] = max(vel[2], min(vel[2] + self.lift / self.mass, CARRY + BOUNCE_OUT))
            self.lift = 0.0
        return vel


class Box(Collider):
    def __init__(self, lo, hi, mass=None):
        super().__init__(lo, hi, mass)
        self.c = (self.lo + self.hi) / 2; self.h = (self.hi - self.lo) / 2

    def sample(self, q):
        """Signed distance and outward normal at the local points q."""
        p = q - self.c
        a = np.abs(p) - self.h
        out = np.maximum(a, 0)
        l = np.sqrt((out * out).sum(1))
        far = l > 1e-9
        k = a.argmax(1)
        n = np.zeros_like(q)
        n[np.arange(len(q)), k] = 1
        n[far] = out[far] / l[far, None]
        d = np.where(far, l, a.max(1))
        return d, n * np.where(p < 0, -1.0, 1.0)

    def raw(self):
        return 0, np.array([*self.c, *self.h], np.float32), NONE[0], NO_GRID


class Ball(Collider):
    def __init__(self, r, mass=None):
        super().__init__((-r,) * 3, (r,) * 3, mass)
        self.r = r

    def sample(self, q):
        l = np.sqrt((q * q).sum(1)) + 1e-9
        return l - self.r, q / l[:, None]

    def raw(self):
        return 1, np.array([self.r, 0, 0], np.float32), NONE[0], NO_GRID


class Capsule(Collider):
    """Upright capsule, r wide, from z0 to z1 (the player; pos is at the feet)."""
    def __init__(self, r, z0, z1, mass=None):
        super().__init__((-r, -r, z0), (r, r, z1), mass)
        self.r, self.a, self.b = r, z0 + r, z1 - r

    def sample(self, q):
        p = q.copy()
        p[:, 2] -= np.clip(q[:, 2], self.a, self.b)
        l = np.sqrt((p * p).sum(1)) + 1e-9
        return l - self.r, p / l[:, None]

    def raw(self):
        return 1, np.array([self.r, self.a, self.b], np.float32), NONE[0], NO_GRID


class Grid(Collider):
    """Distance grid of a model: d[i, j, k] is the signed distance at origin + (i, j, k) * cell."""
    def __init__(self, d, origin, cell, mass=None):
        self.cell, self.origin = float(cell), np.array(origin, float)
        n = np.array(d.shape)
        g = np.stack(np.gradient(d.astype(np.float32), self.cell), -1)
        self.data = np.concatenate([d[..., None], g], -1).reshape(-1, 4).astype(np.float32)
        self.n = n
        self.stride = np.array([n[1] * n[2], n[2], 1])
        self.corner = np.array(list(itertools.product((0, 1), repeat=3)))
        super().__init__(self.origin, self.origin + (n - 1) * self.cell, mass)

    def sample(self, q):
        g = (q - self.origin) / self.cell
        ok = ((g >= 0) & (g < self.n - 1)).all(1)
        d = np.full(len(q), 1.0); nrm = np.zeros_like(q); nrm[:, 2] = 1
        if ok.any():
            g = g[ok]
            i = g.astype(int); f = g - i
            base = i @ self.stride
            v = np.zeros((len(g), 4))
            for c in self.corner:
                w = np.where(c, f, 1 - f).prod(1)
                v += self.data[base + c @ self.stride] * w[:, None]
            l = np.sqrt((v[:, 1:] ** 2).sum(1)) + 1e-6
            d[ok] = v[:, 0]; nrm[ok] = v[:, 1:] / l[:, None]
        return d, nrm

    def raw(self):
        return 2, np.array([*self.origin, self.cell], np.float32), np.array(self.n, np.int32), self.data


def box_grid(half, cell, mass=None):
    """Distance grid of a box (tests)."""
    half = np.array(half, float)
    lo = -half - 2 * cell
    n = np.ceil((half * 2 + 4 * cell) / cell).astype(int) + 1
    ax = [lo[i] + np.arange(n[i]) * cell for i in range(3)]
    q = np.stack(np.meshgrid(*ax, indexing='ij'), -1).reshape(-1, 3)
    return Grid(Box(-half, half).sample(q)[0].reshape(n), lo, cell, mass)


# ---------- bodies ----------

def finer(k):
    """A stiffness k (0 to 1) for SUBSTEPS, changed for SUBSTEPS_C: the cloth feels the same."""
    r = (SUBSTEPS / SUBSTEPS_C) ** 2
    return r * k / (1 - (1 - r) * k)


class Body:
    """Points in rows of dims[0] x dims[1] x dims[2]; rest is the shape at rest, centre at 0."""
    def __init__(self, rest, dims, spacing, mass, links, shape, radius, gap, self_hit, pinned):
        rest = rest.astype(np.float32)
        self.rest, self.dims, self.spacing = rest, dims, spacing
        self.links = links              # list of groups: (i, j, length, k stretch, k squeeze)
        self.shape = shape * shape * 0.5
        self.pull = finer(self.shape)
        self.firm = shape * FIRM
        self.radius = radius            # distance to solids
        self.gap = gap                  # half distance to points of cloth
        self.self_hit = self_hit
        self.mass = mass
        n = len(rest)
        self.w = np.full(n, n / mass, np.float32); self.w[pinned] = 0
        self.x = rest.copy(); self.v = np.zeros_like(rest)
        self.quads = surface_quads(dims)
        self.core = None                # Box inside a firm body: other cloth cannot sink through it
        self.hold = {}                  # point index -> world target (the player holds it)
        self.asleep = False; self.still = 0.0; self.speed = 0.0
        self.touching = set()           # colliders with a mass that it touched in the last step
        self.frame = np.eye(3)          # turn of the body from rest

    def place(self, pos, rot=None):
        self.x[:] = self.rest @ (np.eye(3) if rot is None else np.array(rot, float)).T + np.array(pos, float)
        self.v[:] = 0
        self.hold.clear()
        self.wake()

    def wake(self):
        self.asleep = False; self.still = 0.0

    def nearest(self, p):
        return int(((self.x - np.array(p, float)) ** 2).sum(1).argmin())


def surface_quads(dims):
    """Corner indices of the outside faces of the point grid (one face when it is a sheet)."""
    idx = np.arange(int(np.prod(dims))).reshape(dims)
    faces = [idx[:, :, 0]] if dims[2] == 1 else [idx[0], idx[-1], idx[:, 0], idx[:, -1], idx[:, :, 0], idx[:, :, -1]]
    out = [np.stack([f[:-1, :-1], f[1:, :-1], f[1:, 1:], f[:-1, 1:]], -1).reshape(-1, 4) for f in faces]
    return np.concatenate(out)


def make_links(rest, dims, kinds):
    """Link groups for offsets (di, dj, dk) with (k stretch, k squeeze). No group shares a point."""
    idx = np.arange(len(rest)).reshape(dims)
    ijk = np.stack(np.meshgrid(*[np.arange(n) for n in dims], indexing='ij'), -1).reshape(-1, 3)
    out = []
    for off, (ks, kc) in kinds:
        off = np.array(off)
        to = ijk + off
        ok = ((to >= 0) & (to < dims)).all(1)
        if not ok.any():
            continue
        a, b = ijk[ok], to[ok]
        ax = int(np.nonzero(off)[0][0])
        even = (a[:, ax] // abs(off[ax])) % 2 == 0
        for m in (even, ~even):
            if m.any():
                i, j = idx[tuple(a[m].T)], idx[tuple(b[m].T)]
                L = np.linalg.norm(rest[j] - rest[i], axis=1)
                out.append((i, j, L.astype(np.float32), np.full(len(i), ks, np.float32), np.full(len(i), kc, np.float32)))
    return out


def grid_points(size, dims):
    ax = [np.linspace(-s / 2, s / 2, n) if n > 1 else np.zeros(1) for s, n in zip(size, dims)]
    return np.stack(np.meshgrid(*ax, indexing='ij'), -1).reshape(-1, 3)


def sheet(sx, sy, spacing, mass, bend=0.06):
    """One flat layer of cloth, sx by sy metres. bend: 0 = silk, 0.06 = blanket, 0.12 = tarp."""
    dims = (int(round(sx / spacing)) + 1, int(round(sy / spacing)) + 1, 1)
    rest = grid_points((sx, sy, 0), dims)
    kinds = [((1, 1, 0), (.25, .05)), ((1, -1, 0), (.25, .05)),
             ((2, 0, 0), (.3, bend)), ((0, 2, 0), (.3, bend)),
             ((1, 0, 0), (1, .8)), ((0, 1, 0), (1, .8))]
    sp = (sx / (dims[0] - 1), sy / (dims[1] - 1), 0)
    return Body(rest, dims, sp, mass, make_links(rest, dims, kinds), 0.0, SKIN, SKIN, True, [])


def lattice(size, spacing, mass, shape, pin_top=False, most=9):
    """A box of points round a soft model. shape: 0.02 = hangs like cloth, 0.5 = firm pillow."""
    dims = tuple(int(min(most, max(2, round(s / spacing) + 1))) for s in size)
    rest = grid_points(size, dims)
    k = min(.8, .15 + shape)
    thin = int(np.argmin(size))         # across the thin side it keeps its thickness
    kinds = []
    for off in ((1, 1, 0), (1, -1, 0), (1, 0, 1), (1, 0, -1), (0, 1, 1), (0, 1, -1)):
        kinds.append((off, (.5 * k, .5 * k) if off[thin] == 0 else (.12 * k, .12 * k)))
    for a in range(3):
        off = tuple(int(a == b) for b in range(3))
        kinds.append((off, (.8, .8) if a == thin else (.8, .25 * k)))
    sp = tuple(s / (n - 1) for s, n in zip(size, dims))
    pinned = np.nonzero(rest[:, 2] > size[2] / 2 - 1e-6)[0] if pin_top else []
    flat = sorted(sp)[1]                # spacing along the wide sides
    b = Body(rest, dims, sp, mass, make_links(rest, dims, kinds), shape, SKIN / 3, .4 * flat, False, pinned)
    if shape >= .2 and not len(pinned):
        half = np.array(size) * CORE / 2
        b.core = Box(-half, half)
    return b


# ---------- world ----------

class Grip:
    """A hand that holds points of a body. It closes on the cloth and lifts it calmly: a hand that
    pulls at full speed whips the cloth into a ball. It walks with the player."""
    def __init__(self, body, points, eye):
        c = body.x[points].mean(0)
        self.body = body
        self.off = {int(i): (body.x[i] - c) for i in points}
        self.at = c.astype(float)                   # the hand
        self.eye = np.array(eye, float)
        self.size = 1.0
        self.close = PINCH if body.self_hit else 1.0

    def move(self, eye, goal, dt):
        """Bring the hand nearer to goal and give the body its targets. All places are in the world."""
        eye = np.array(eye, float)
        self.at += eye - self.eye                   # the player walks: the hand goes with them
        self.eye = eye
        d = np.asarray(goal, float) - self.at
        l = float(np.sqrt((d * d).sum()))
        speed = min(l * 5, HAND_SPEED) + max(l - ARM_LAG, 0) * 8
        self.at += d * min(1.0, speed * dt / max(l, 1e-9))
        self.at[2] = max(self.at[2], .1)
        self.size += (self.close - self.size) * min(1.0, dt * 5)
        self.body.hold = {i: self.at + o * self.size for i, o in self.off.items()}


class World:
    def __init__(self, colliders=()):
        self.colliders = list(colliders)
        self.bodies = []
        self.solved = 0         # steps that did work
        self._key = None
        self._lo = self._hi = None

    def add(self, body, pos, rot=None):
        body.place(pos, rot)
        self.bodies.append(body)
        return body

    def add_collider(self, c, pos, rot=None):
        c.place(pos, rot)
        self.colliders.append(c)
        return c

    # -- setup of one step --

    def _wake(self):
        """Wake a body when a moving solid, a hold or a moving body is near it."""
        lo = {b: b.x.min(0) - .03 for b in self.bodies}
        hi = {b: b.x.max(0) + .03 for b in self.bodies}
        near = lambda b, l, h: bool((lo[b] < h).all() and (hi[b] > l).all())
        busy = [b for b in self.bodies if not b.asleep and b.speed > .06]
        solid = [c for c in self.colliders if c.moved > .001]
        todo = busy + [b for b in self.bodies if b.asleep and (b.hold or any(near(b, c.wlo, c.whi) for c in solid))]
        while todo:     # a thing that wakes also wakes what lies on it or under it, in the same step
            a = todo.pop()
            if a.asleep:
                a.wake()
            todo += [b for b in self.bodies if b.asleep and b not in todo and near(b, lo[a], hi[a])]
        return lo, hi, near

    def _gather(self, awake):
        """One big array for all awake bodies, and their links merged group by group."""
        key = tuple(map(id, awake))
        if key == self._key:
            return
        self._key = key
        self._near = None
        X = np.concatenate([b.x for b in awake]); V = np.concatenate([b.v for b in awake])
        for b in self.bodies:           # a sleeping body keeps its own arrays
            if b.asleep:
                b.x, b.v = b.x.copy(), b.v.copy()
        a = 0
        parts = []
        for b in awake:
            b.at = a
            b.x, b.v = X[a:a + len(b.x)], V[a:a + len(b.x)]
            parts.append([(i + a, j + a, L, s, q) for i, j, L, s, q in b.links])
            a += len(b.x)
        self.X, self.V = X, V
        self.W0 = np.concatenate([b.w for b in awake])
        cat = lambda f: np.concatenate([np.full(len(b.x), f(b)) for b in awake])
        self.own = cat(lambda b: b.at)
        self.gap = cat(lambda b: b.gap).astype(np.float32)
        self.self_hit = cat(lambda b: b.self_hit)
        self.self_gap = cat(lambda b: .42 * min(b.spacing[:2])).astype(np.float32)
        self.rest = np.concatenate([b.rest for b in awake])
        self.radius = cat(lambda b: b.radius).astype(np.float32)
        self.keep = cat(lambda b: PUSH_KEEP_SHEET if b.self_hit else PUSH_KEEP).astype(np.float32)
        self.M = np.where(self.W0 > 0, 1 / np.maximum(self.W0, 1e-9), 0).astype(np.float32)
        self._flat(awake)
        self.groups = [tuple(np.concatenate(c) for c in zip(*[g for g in row if g is not None]))
                       for row in itertools.zip_longest(*parts)]

    def _flat(self, awake):
        """The same links in one row, and the points, faces and edges of all sheets, for the C part."""
        self.sheet = None
        if not lib:
            return
        rows = [(i + b.at, j + b.at, L, finer(s), finer(q)) for b in awake for i, j, L, s, q in b.links]
        self.row = [np.ascontiguousarray(np.concatenate(c), t) for c, t in zip(zip(*rows), (np.int32, np.int32, np.float32, np.float32, np.float32))]
        P, T, E = [], [], []
        for b in awake:
            if b.self_hit:
                g = np.arange(len(b.x)).reshape(b.dims[:2]) + b.at
                q = b.quads + b.at
                P.append(g.ravel()); T += [q[:, [0, 1, 2]], q[:, [0, 2, 3]]]
                E += [np.stack([g[:-1].ravel(), g[1:].ravel()], 1), np.stack([g[:, :-1].ravel(), g[:, 1:].ravel()], 1)]
        if P:
            self.sheet = [np.ascontiguousarray(np.concatenate(a), np.int32) for a in (P, T, E)]
            self.room = 60 * len(self.sheet[0])
            self.near_p, self.near_e = np.empty((self.room, 4), np.int32), np.empty((self.room, 4), np.int32)

    def _layers(self):
        """Pairs of cloth parts that can touch in this step: (point, face) and (edge, edge)."""
        P, T, E = self.sheet
        n = np.zeros(2, np.int32)
        lib.ll_near(self.X, self.V, P, len(P), T, len(T), E, len(E), LAYER, STEP, self.near_p, self.near_e, self.room, n)
        return int(n[0]), int(n[1])

    def _pairs(self, awake):
        """Points of cloth that are close to other cloth: (i, j, least distance, share). One
        sorted grid of cells for all points, so the cost grows with the points, not their square."""
        X, own, gap = self.X, self.own, self.gap
        size = float(gap.max()) * 2 * NEAR
        c = np.floor((X - X.min(0)) / size).astype(np.int64) + 1
        ny, nz = int(c[:, 1].max()) + 2, int(c[:, 2].max()) + 2
        key = (c[:, 0] * ny + c[:, 1]) * nz + c[:, 2]
        order = np.argsort(key)
        ks = key[order]
        I, J = [], []
        for dx, dy in ((0, 0), (0, 1), (1, -1), (1, 0), (1, 1)):    # half of the cells round a point
            k = ks + (dx * ny + dy) * nz
            a = np.searchsorted(ks, k - 1, 'left'); n = np.searchsorted(ks, k + 1, 'right') - a
            i = np.repeat(np.arange(len(ks)), n)
            j = np.arange(len(i)) - np.repeat(np.cumsum(n) - n, n) + np.repeat(a, n)
            if dx == dy == 0:
                m = i < j
                i, j = i[m], j[m]
            I.append(order[i]); J.append(order[j])
        i, j = np.concatenate(I), np.concatenate(J)
        same = own[i] == own[j]
        m = ~same | self.self_hit[i]
        if lib:
            m &= ~(self.self_hit[i] & self.self_hit[j])     # sheets: _layers
        i, j, same = i[m], j[m], same[m]
        d = X[i] - X[j]
        least = np.where(same, self.self_gap[i], gap[i] + gap[j])
        m = np.einsum('ij,ij->i', d, d) < (least * NEAR) ** 2
        i, j, same, least = i[m], j[m], same[m], least[m]
        r = self.rest[i] - self.rest[j]
        m = ~same | (np.einsum('ij,ij->i', r, r) > (least * 2.6) ** 2)      # not its own neighbours
        i, j, least = i[m], j[m], least[m]
        if not len(i):
            return None
        cnt = np.bincount(i, minlength=len(X)) + np.bincount(j, minlength=len(X))
        return i, j, least, (1 / np.maximum(cnt, 1)).astype(np.float32)

    def _reach(self, awake, r):
        """The colliders near any awake body. Bounds of all colliders sit in one array, so a room
        with hundreds of solids costs almost nothing."""
        hit = np.zeros(len(self.colliders), bool)
        for b in awake:
            hit |= ((self._lo < b.x.max(0) + r) & (self._hi > b.x.min(0) - r)).all(1)
        return [self.colliders[k] for k in np.nonzero(hit)[0]]

    # -- one step --

    def _bounds(self):
        n = len(self.colliders)
        if self._lo is None or len(self._lo) != n:
            self._lo = np.array([c.wlo for c in self.colliders]).reshape(n, 3)
            self._hi = np.array([c.whi for c in self.colliders]).reshape(n, 3)
        for k, c in enumerate(self.colliders):
            if c.moved:
                self._lo[k] = np.minimum(c.wlo, c.wlo - c.pos + c.old)
                self._hi[k] = np.maximum(c.whi, c.whi - c.pos + c.old)

    def step(self):
        self._bounds()
        lo, hi, near = self._wake()
        awake = [b for b in self.bodies if not b.asleep]
        for c in self.colliders:
            c.touch = False; c.soft = 0.0
        if not awake:
            self._settle()
            return
        self.solved += 1
        self._gather(awake)
        X, V = self.X, self.V
        self.sub = SUBSTEPS_C if lib else SUBSTEPS
        h = STEP / self.sub
        W = self.W0
        held = [(b.at + i, p) for b in awake for i, p in b.hold.items()]
        if held:
            W = W.copy()
            hx = np.array([i for i, _ in held]); goal = np.array([p for _, p in held], np.float32)
            W[hx] = 0
            start = X[hx].copy()
            far = goal - start
            l = np.linalg.norm(far, axis=1, keepdims=True)
            goal = start + far * np.minimum(1, MAX_SPEED * .6 * STEP / np.maximum(l, 1e-9))
        for b in awake:
            if b.self_hit:
                self._cloth_air(b)
        links = [(i, j, L, s, q, W[i][:, None], W[j][:, None], W[i] + W[j] + EPS) for i, j, L, s, q in self.groups]
        for b in awake:
            b.touching.clear()
        reach = .03 + STEP * float(np.sqrt((V * V).sum(1).max())) + GRAVITY * STEP * STEP
        solids = []
        for c in self._reach(awake, reach):
            lo_, hi_ = np.minimum(c.wlo, c.wlo - c.pos + c.old), np.maximum(c.whi, c.whi - c.pos + c.old)
            bs = [b for b in awake if near(b, lo_ - reach, hi_ + reach)]
            if not bs:
                continue
            pts = np.concatenate([np.arange(b.at, b.at + len(b.x)) for b in bs])
            pts = pts[((X[pts] > lo_ - reach) & (X[pts] < hi_ + reach)).all(1)]
            if not len(pts):
                continue
            quads = None
            if not c.flat:
                quads = np.concatenate([b.quads + b.at for b in bs])
                hit = np.zeros(len(X), bool); hit[pts] = True
                quads = quads[hit[quads].any(1)]
            solids.append((c, bs, pts.astype(np.int32), None if quads is None else np.ascontiguousarray(quads, np.int32)))
        if self._near is None or self.solved % 2 == 0:      # new neighbours at 15 Hz
            self._near = (self._pairs(awake),)
        pairs = self._near[0]
        solids.sort(key=lambda s: s[0].flat)        # the floor comes last: nothing pushes cloth through it
        cores = [(b, np.concatenate([np.arange(a.at, a.at + len(a.x)) for a in o]))
                 for b in awake if b.core for o in [[a for a in awake if a is not b and near(a, lo[b], hi[b])]] if o]
        touch = self._layers() if self.sheet else (0, 0)
        W = W.astype(np.float32)
        begin = X.copy()
        free = (W > 0)[:, None]
        drag = max(0.0, 1 - DRAG * h)
        for s in range(self.sub):
            V *= drag
            V[:, 2] -= GRAVITY * h
            V *= free
            old = X.copy()
            X += V * h
            if held:
                X[hx] = start + (goal - start) * ((s + 1) / self.sub)
            for b in awake:
                if b.shape:
                    self._match(b)
            if lib:
                lib.ll_links(X, W, len(self.row[0]), *self.row)
            else:
                for i, j, L, ks, kc, wi, wj, ww in links:
                    a, b = X.take(i, 0), X.take(j, 0)
                    d = b - a
                    l = np.sqrt(np.einsum('ij,ij->i', d, d)) + EPS
                    e = l - L
                    d *= (e * np.where(e > 0, ks, kc) / (l * ww))[:, None]
                    X[i] = a + d * wi
                    X[j] = b - d * wj
            if pairs:
                self._push_pairs(pairs, W, old)
            for b, pts in cores:
                self._push_core(b, pts, W, old)
            t = (s + 1) / self.sub
            for c, bs, pts, quads in solids:
                self._collide(c, bs, pts, quads if s % 2 == 0 or lib else None, W, old, h, t)
            if touch != (0, 0):
                lib.ll_layers(X, old, W, self.near_p, touch[0], self.near_e, touch[1], LAYER, LAYER_RUB, LAYER_OPEN)
            V[:] = (X - old) / h
            sp = np.sqrt((V * V).sum(1))
            fast = sp > MAX_SPEED
            if fast.any():
                V[fast] *= (MAX_SPEED / sp[fast])[:, None]
        for c, bs, _, _ in solids:
            if c.mass is not None:
                for b in bs:
                    if b.core and c in b.touching:
                        self._carry(b, c)
        self._settle()
        # the speed that the eye sees: links and contacts can shake a point inside one step
        net = np.sqrt(((X - begin) ** 2).sum(1)) / STEP
        for b in awake:
            b.speed = float(net[b.at:b.at + len(b.x)].mean())
            quiet = b.speed < SLEEP_SPEED and not b.hold and all(c.moved < .002 for c in b.touching)
            b.still = b.still + STEP if quiet else 0.0
        # things that lie on each other go to sleep together: a sleeping one does not hold the other
        ready = {b for b in awake if b.still > SLEEP_TIME}
        more = True
        while more:
            stay = {b for b in ready if any(a is not b and a not in ready and near(a, lo[b], hi[b]) for a in awake)}
            ready -= stay
            more = bool(stay)
        for b in ready:
            b.asleep = True; b.v[:] = 0; b.speed = 0.0

    def _settle(self):
        for c in self.colliders:
            c.old = c.pos.copy()
            c.moved = 0.0

    def _cloth_air(self, b):
        """Air holds back the flat side of a sheet, and neighbours calm each other."""
        n = b.dims[:2]
        x, v = b.x.reshape(*n, 3), b.v.reshape(*n, 3)
        s = np.zeros_like(v); k = np.zeros((*n, 1), np.float32)
        s[1:] += v[:-1]; s[:-1] += v[1:]; s[:, 1:] += v[:, :-1]; s[:, :-1] += v[:, 1:]
        k[1:] += 1; k[:-1] += 1; k[:, 1:] += 1; k[:, :-1] += 1
        v += (s / k - v) * CALM
        a = np.empty_like(x); c = np.empty_like(x)
        a[1:-1] = x[2:] - x[:-2]; a[0] = x[1] - x[0]; a[-1] = x[-1] - x[-2]
        c[:, 1:-1] = x[:, 2:] - x[:, :-2]; c[:, 0] = x[:, 1] - x[:, 0]; c[:, -1] = x[:, -1] - x[:, -2]
        m = np.cross(a, c)
        m /= np.sqrt((m * m).sum(-1))[..., None] + EPS
        f = (v * m).sum(-1)[..., None]
        v -= m * f * np.minimum(AIR * np.abs(f) * STEP, .8)

    def _match(self, b):
        """Pull a body to its rest shape, turned and moved to fit (shape matching)."""
        if lib:
            F = np.ascontiguousarray(b.frame, np.float32)
            lib.ll_match(b.x, b.rest, b.w, len(b.x), b.pull, F)
            b.frame = F.astype(float)
            return
        c = b.x.mean(0)
        A = (b.x - c).T @ b.rest
        U, _, Vt = np.linalg.svd(A)
        if np.linalg.det(U @ Vt) < 0:
            U[:, 2] *= -1
        b.frame = U @ Vt
        b.x += (b.rest @ b.frame.T.astype(np.float32) + c - b.x) * (b.shape * (b.w > 0)).astype(np.float32)[:, None]

    def _push_pairs(self, pairs, W, old):
        X = self.X
        i, j, dmin, share = pairs
        d = X[j] - X[i]
        l = np.sqrt(np.einsum('ij,ij->i', d, d)) + 1e-9
        m = l < dmin
        if not m.any():
            return
        i, j = i[m], j[m]
        d = d[m] * ((dmin[m] - l[m]) / (l[m] * (W[i] + W[j] + 1e-9)))[:, None]
        rel = ((X[j] - old[j]) - (X[i] - old[i])) * (.3 / (W[i] + W[j] + 1e-9))[:, None]   # cloth on cloth friction
        n = len(X)
        for k in range(3):
            f = d[:, k] - rel[:, k]
            X[:, k] += (np.bincount(j, f * W[j], n) - np.bincount(i, f * W[i], n)) * share

    def _carry(self, b, c):
        """The deeper the dent, the stronger a pillow carries the solid in it (a spring). The point
        pushes alone only slow the solid down, and it would sink to the floor."""
        m = ((b.x[:, :2] > c.wlo[:2] - .04) & (b.x[:, :2] < c.whi[:2] + .04)).all(1)
        dent = (b.rest[m] @ b.frame.T)[:, 2] + b.x[:, 2].mean() - b.x[m, 2]
        c.lift += b.firm * float(np.maximum(dent, 0).sum()) * STEP

    def _push_core(self, b, pts, W, old):
        """Keep the points of other cloth out of the firm middle of b, and push b back."""
        X = self.X
        c = b.x.mean(0)
        R = b.frame.astype(np.float32)
        d, n = b.core.sample((X[pts] - c) @ R)
        m = d < 0
        if not m.any():
            return
        i = pts[m]
        push = (n[m] @ R.T * np.minimum(-d[m], MAX_PUSH)[:, None] * (W[i] > 0)[:, None]).astype(np.float32)
        ma = float(self.M[i].sum()); share = b.mass / (ma + b.mass)
        X[i] += push * share
        back = (push * self.M[i][:, None]).sum(0) * share / b.mass * (b.w > 0)[:, None]
        b.x -= back
        old[i] += push * share * .8         # most of this push adds no speed, or the two would hop
        old[b.at:b.at + len(b.x)] -= back * .8

    def _solid(self, c, bs, pts, quads, W, old, h, t):
        """_collide in C."""
        f = lambda a: np.ascontiguousarray(a, np.float32)
        at = c.old + (c.pos - c.old) * t
        kind, s, n, data = c.raw()
        imp = np.zeros(3, np.float32); hit = np.zeros(len(self.X), np.uint8)
        lib.ll_solid(kind, s, n, data, f(at), f(c.rot), f((c.pos - c.old) / self.sub), f(c.wlo - c.pos + at - .03),
                     f(c.whi - c.pos + at + .03), c.friction, c.flat, c.mass is not None, self.X, old, W, self.M, self.radius,
                     self.keep, pts, len(pts), quads if quads is not None else NONE, 0 if quads is None else len(quads), MAX_PUSH, imp, hit)
        if c.mass is not None and hit.any():
            c.impulse += imp * (HEFT / h)
            c.touch = True
            for b in bs:
                if c not in b.touching and hit[b.at:b.at + len(b.x)].any():
                    b.touching.add(c)
                    c.soft += b.mass if b.shape > 1e-3 else 0

    def _collide(self, c, bs, pts, quads, W, old, h, t):
        if lib:
            return self._solid(c, bs, pts, quads, W, old, h, t)
        X, R = self.X, self.radius
        at = c.old + (c.pos - c.old) * t
        go = ((c.pos - c.old) / self.sub).astype(np.float32)
        lo, hi = c.wlo - c.pos + at - .03, c.whi - c.pos + at + .03
        for four in (False, True):      # the points, then the middle of each face
            if four:
                if quads is None:
                    continue
                P = (X[quads[:, 0]] + X[quads[:, 1]] + X[quads[:, 2]] + X[quads[:, 3]]) / 4
            else:
                P = X[pts]
            m = np.nonzero(((P > lo) & (P < hi)).all(1))[0]
            if not len(m):
                continue
            d, n = c.sample((P[m] - at) @ c.rot)
            who = quads[m] if four else pts[m][:, None]
            pen = R[who[:, 0]] - d
            k = pen > 0
            if not k.any():
                continue
            who = who[k]
            pen = (pen[k] if c.flat else np.minimum(pen[k], MAX_PUSH))[:, None]
            n = (n[k] @ c.rot.T).astype(np.float32)
            pen = pen.astype(np.float32)
            for col in who.T:
                w = (W[col] > 0)[:, None]
                push = n * pen * w
                X[col] += push
                # a deep push puts the point back with no speed
                deep = n * np.maximum(pen - self.keep[col][:, None], 0) * w
                if c.mass is None:
                    old[col] += deep
                slide = X[col] - old[col] - go
                slide -= n * (slide * n).sum(1)[:, None]
                l = np.sqrt((slide * slide).sum(1))[:, None] + 1e-9
                X[col] -= slide * np.minimum(1, c.friction * pen / l) * w
                if c.mass is not None:
                    c.impulse -= (push * self.M[col][:, None]).sum(0) * (HEFT / h)
            if c.mass is not None:
                c.touch = True
                for b in bs:
                    if ((who[:, 0] >= b.at) & (who[:, 0] < b.at + len(b.x))).any():
                        if c not in b.touching:
                            b.touching.add(c)
                            c.soft += b.mass if b.shape > 1e-3 else 0


# ---------- pictures: the mesh that follows the points ----------

class LatticeSkin:
    """Moves the vertices of a model with the point grid round it (verts: model at rest, centre at 0)."""
    def __init__(self, body, verts):
        dims = np.array(body.dims)
        lo = body.rest.min(0); size = np.maximum(np.ptp(body.rest, axis=0), 1e-6)
        g = np.clip((np.asarray(verts, float) - lo) / size, 0, 1) * (dims - 1)
        i = np.minimum(g.astype(int), dims - 2); f = g - i
        idx = np.arange(int(dims.prod())).reshape(dims)
        W = np.zeros((len(g), int(dims.prod())), np.float32)
        for c in itertools.product((0, 1), repeat=3):
            W[np.arange(len(g)), idx[tuple((i + c).T)]] += np.where(c, f, 1 - f).prod(1)
        self.W = W

    def verts(self, x):
        return self.W @ x


def spline(n, fine):
    """Weights (m, n): a smooth line through n points with `fine` steps between two points."""
    t = np.arange((n - 1) * fine + 1) / fine
    i = np.minimum(t.astype(int), n - 2); f = t - i
    cr = [(-f + 2 * f**2 - f**3) / 2, (2 - 5 * f**2 + 3 * f**3) / 2, (f + 4 * f**2 - 3 * f**3) / 2, (f**3 - f**2) / 2]
    W = np.zeros((len(t), n))
    r = np.arange(len(t))
    for k, w in zip(range(-1, 3), cr):
        j = i + k
        # past the edge: the line goes on straight (p[-1] = 2 p[0] - p[1])
        lo, hi, ok = j < 0, j > n - 1, (j >= 0) & (j < n)
        np.add.at(W, (r[ok], j[ok]), w[ok])
        np.add.at(W, (r[lo], 0), 2 * w[lo]); np.add.at(W, (r[lo], 1), -w[lo])
        np.add.at(W, (r[hi], n - 1), 2 * w[hi]); np.add.at(W, (r[hi], n - 2), -w[hi])
    return W.astype(np.float32)


class SheetSkin:
    """A smooth closed mesh (two sides and a rim) for a sheet: faces() and uv() once, verts() each frame."""
    def __init__(self, body, thick=0.01, fine=3):
        nx, ny, _ = self.dims = body.dims
        self.A, self.B = spline(nx, fine), spline(ny, fine).T
        self.n = (len(self.A), self.B.shape[1])
        self.thick = thick

    def verts(self, x):
        P = x.reshape(self.dims[0], self.dims[1], 3)
        Q = np.empty((*self.n, 3), np.float32)
        for k in range(3):
            Q[..., k] = self.A @ P[..., k] @ self.B
        a, b = np.empty_like(Q), np.empty_like(Q)
        a[1:-1] = Q[2:] - Q[:-2]; a[0] = Q[1] - Q[0]; a[-1] = Q[-1] - Q[-2]
        b[:, 1:-1] = Q[:, 2:] - Q[:, :-2]; b[:, 0] = Q[:, 1] - Q[:, 0]; b[:, -1] = Q[:, -1] - Q[:, -2]
        n = np.stack([a[..., 1] * b[..., 2] - a[..., 2] * b[..., 1], a[..., 2] * b[..., 0] - a[..., 0] * b[..., 2],
                      a[..., 0] * b[..., 1] - a[..., 1] * b[..., 0]], -1)
        n *= (self.thick / 2) / (np.sqrt((n * n).sum(-1)) + 1e-9)[..., None]
        return np.concatenate([(Q + n).reshape(-1, 3), (Q - n).reshape(-1, 3)])

    def faces(self):
        U, V = self.n
        i = np.arange(U * V).reshape(U, V)
        top = np.stack([i[:-1, :-1], i[1:, :-1], i[1:, 1:], i[:-1, 1:]], -1).reshape(-1, 4)
        rim = np.concatenate([i[:-1, 0], i[-1, :-1], i[:0:-1, -1], i[0, :0:-1]])
        nxt = np.roll(rim, -1)
        side = np.stack([rim, rim + U * V, nxt + U * V, nxt], -1)
        return np.concatenate([top, top[:, ::-1] + U * V, side])

    def uv(self):
        """(u, v) of each vertex, 0 to 1 over the sheet."""
        U, V = self.n
        g = np.stack(np.meshgrid(np.linspace(0, 1, U), np.linspace(0, 1, V), indexing='ij'), -1).reshape(-1, 2)
        return np.concatenate([g, g])
