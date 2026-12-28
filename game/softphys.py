"""Soft and stiff objects in the running game (design/object-physics.md). UPBGE only.

setup(scene, path) reads the file from game/softbake.py. frame(scene, eye) runs once per logic tick:
it moves the cloth (game/softmath.py), draws it, and passes the pushes between cloth and Bullet.
take(eye), drop(), throw(eye) and reset() are the player's hands."""
import json
import math
import os
import time
import zlib

import bge
import bpy
import numpy as np

import hands
import softmath as sm

REACH = 2.4             # m, how far the player can take a thing
LIFT = 25.0             # kg
THROW = 6.0             # m/s for light things
HOP = .15               # m/s up that a stiff thing may keep after it hits a solid (it can still tip over)
DRAG = 1.5              # 1/s, loss of sliding speed while it touches a solid, on top of friction
SPIN_DRAG = 5.0         # 1/s, the same for spin
BUSY_MS = 7.0           # a step slower than this runs only once in a tick (then cloth goes slower, not the game)
MAX_STEPS = 3           # solver steps in one tick at a low frame rate (then cloth goes slower)


class Soft:
    """One soft object: points, picture mesh, game object."""
    def __init__(self, ob, row):
        self.ob, self.row = ob, row
        self.me = ob.blenderObject.data
        if row['kind'] == 'sheet':
            self.body = sm.sheet(*row['size'], row['spacing'], row['kg'], row['bend'])
            self.skin = sm.SheetSkin(self.body, row['thick'])
        else:
            hung = row['kind'] == 'hung'
            self.body = sm.lattice(row['size'], row['spacing'], row['kg'], row['shape'], pin_top=hung, most=13 if hung else 9)
            v = np.empty(len(self.me.vertices) * 3, np.float32)
            self.me.vertices.foreach_get('co', v)
            self.skin = sm.LatticeSkin(self.body, v.reshape(-1, 3))
        self.old = None
        self.shown = False      # the picture shows the still shape

    def draw(self, t):
        b = self.body
        if b.asleep and self.shown:
            return
        x = b.x if self.old is None or b.asleep else self.old + (b.x - self.old) * t
        c = x.mean(0)
        self.me.vertices.foreach_set('co', self.skin.verts(x - c).astype(np.float32).ravel())
        self.me.update()
        self.ob.worldPosition = c.tolist()
        self.shown = b.asleep


class Stiff:
    """One rigid body of Bullet and its distance grid for the cloth."""
    def __init__(self, ob, row, grid):
        self.ob, self.row, self.c = ob, row, grid
        self.start = (ob.worldPosition.copy(), ob.worldOrientation.copy())
        self.frozen = False
        self.hard = False       # touched a solid (not cloth) since the last tick
        self.vel = np.zeros(3)  # speed at the last tick
        self.at = np.array(ob.worldPosition)    # place at the last tick
        self.quiet = 0          # ticks that it lies still
        self.pose = hands.pose(grid.hi - grid.lo, row['kg'], row.get('hold'))
        ob.collisionCallbacks.append(self._hit)
        ob.visible = False
        grid.place(ob.worldPosition, ob.worldOrientation)

    def _hit(self, *a):
        self.hard = True

    def settle(self, dt, held):
        """A thing that hits a floor or a wall does not jump back like rubber, and it comes to rest.
        Bullet pushes a thing out of the floor with speed and turns spin into hops: take that away."""
        v = np.array(self.ob.worldLinearVelocity)
        self._net(v)
        # a quick hit can start and end between two ticks: then only the jump in speed shows it
        if (self.hard or v[2] > self.vel[2] + .3) and not held:
            most = max(HOP, self.vel[2], -self.vel[2] * self.row['bounce'])
            k = math.exp(-DRAG * dt)
            v = np.array([v[0] * k, v[1] * k, min(v[2], most)])
            self.ob.worldLinearVelocity = v.tolist()
            self.ob.worldAngularVelocity = self.ob.worldAngularVelocity * math.exp(-SPIN_DRAG * dt)
        self.hard = False

    def _net(self, v):
        """The last guard: a thing that passed through a fixed solid in one tick goes back to it."""
        p = np.array(self.ob.worldPosition)
        way = p - self.at
        l = float(np.linalg.norm(way))
        if .03 < l < 2:
            hit, at, n = self.ob.rayCast(p.tolist(), self.at.tolist(), 0, '', 1, 0, 0)
            if hit and hit.mass == 0 and hit.name != 'Player' and float(np.dot(n, way)) < 0:
                n = np.array(n)
                p = np.array(at) + n * .5 * float((self.c.hi - self.c.lo).min())
                self.ob.worldPosition = p.tolist()
                v -= n * min(float(v @ n), 0)
                self.ob.worldLinearVelocity = v.tolist()
        self.at = p

    def freeze(self, on):
        """Cloth that sleeps does not push. So a still thing that lies on it must sleep too."""
        if on != self.frozen:
            self.frozen = on
            if on:
                self.ob.worldLinearVelocity = (0, 0, 0); self.ob.worldAngularVelocity = (0, 0, 0)
                self.ob.suspendDynamics()
            else:
                self.ob.restoreDynamics()


class Physics:
    def __init__(self, scene, path):
        f = np.load(path)
        meta = json.loads(str(f['meta']))
        self.world = sm.World()
        self.soft, self.stiff = [], []
        for b in meta['boxes']:
            c = sm.Box(b['lo'], b['hi']); c.flat = b['flat']
            self.world.colliders.append(c)
        for r in meta['rows']:
            if r['kind'] in ('fixed', 'stiff'):
                o = f['o:' + r['grid']]
                g = sm.Grid(f['d:' + r['grid']].astype(np.float32), o[:3], o[3], r.get('kg'))
                g.friction = r.get('friction', .6)
                if r['kind'] == 'fixed':
                    self.world.add_collider(g, r['pos'])
                else:
                    self.world.colliders.append(g)
                    self.stiff.append(Stiff(scene.objects['body:' + r['name']], r, g))
            else:
                s = Soft(scene.objects['soft:' + r['name']], r)
                self.world.add(s.body, r['pos'])
                self.soft.append(s)
        self.hits = meta.get('hits', [])
        self.by_collider = {s.c: s for s in self.stiff}
        self.by_object = {s.ob.name: s for s in self.stiff}
        self.player = self.world.add_collider(sm.Capsule(.32, .05, 1.8), (0, 0, 0))
        self.acc = 0.0
        self.tick = 0
        self.held = None        # (Stiff, None) or (Soft, softmath.Grip)
        self.key = zlib.crc32(str(f['meta']).encode())
        self.settled = self._load(os.path.join(os.path.dirname(path), 'devroom-settled.npz'))
        if self.settled:
            self.reset()
        self.ms = 0.0           # last cost of one step, for the speed line

    # -- the settled room: where all things lie after the cloth has fallen --

    def save_settled(self, path):
        """Write the place of all things now. The next start uses it, so no cloth falls at the start
        (38 soft things at the same time made the first seconds slow)."""
        name = {s.c: i for i, s in enumerate(self.stiff)}
        rows = [sorted(name[c] for c in s.body.touching if c in name) for s in self.soft]
        np.savez_compressed(path, key=self.key, x=np.concatenate([s.body.x for s in self.soft]),
                            frame=np.array([s.body.frame for s in self.soft]), touch=np.array(json.dumps(rows)),
                            pos=np.array([s.ob.worldPosition for s in self.stiff]),
                            rot=np.array([s.ob.worldOrientation for s in self.stiff]))

    def _load(self, path):
        """The settled room, or None when there is none for this build of the room."""
        if not os.path.exists(path):
            return None
        f = np.load(path)
        if int(f['key']) != self.key:
            print('dev room: devroom-settled.npz is from another build, the cloth falls at the start', flush=True)
            return None
        return {k: f[k] for k in f.files}

    # -- each tick --

    def frame(self, scene, eye, dt):
        self.tick += 1
        busy = []
        for k, s in enumerate(self.stiff):
            # a thing that lies still is looked at in each eighth tick only, or when something hits it
            if s.frozen or s.quiet > 30 and not s.hard and (self.tick + k) % 8 and not (self.held and self.held[0] is s):
                continue
            busy.append(s)
            s.settle(dt, self.held and self.held[0] is s)
        self._hands(eye, dt)
        self.acc = min(self.acc + dt, sm.STEP * (MAX_STEPS if self.ms < BUSY_MS else 1))
        while self.acc >= sm.STEP:
            self.acc -= sm.STEP
            t = time.perf_counter()
            self._step(scene)
            self.ms = (time.perf_counter() - t) * 1e3
        for s in self.soft:
            s.draw(self.acc / sm.STEP)
        for s in busy:
            s.vel = np.array(s.ob.worldLinearVelocity)
            s.quiet = s.quiet + 1 if float(s.vel @ s.vel) < 1e-4 and s.ob.worldAngularVelocity.length_squared < 1e-3 else 0

    def _step(self, scene):
        pl = scene.objects.get('Player')
        if pl:
            x, y, z = pl.worldPosition
            self.player.move((x, y, z - .9))
        for s in self.stiff:
            if s.frozen:
                continue
            p = s.ob.worldPosition
            if max(abs(p[i] - s.c.pos[i]) for i in range(3)) > 3e-4 or s.ob.worldAngularVelocity.length > .05:
                s.c.move(p, s.ob.worldOrientation)
            if pl and self.player.moved > .002:
                self._kick(s)
        for s in self.soft:
            s.old = s.body.x.copy()
        self.world.step()
        rest = set()
        for s in self.soft:
            if s.body.asleep:
                rest |= s.body.touching
        for s in self.soft:
            if not s.body.asleep:
                rest -= s.body.touching
        for s in self.stiff:
            if s.c.touch and not s.frozen:
                s.ob.worldLinearVelocity = s.c.react(s.ob.worldLinearVelocity).tolist()
                s.ob.worldAngularVelocity = s.ob.worldAngularVelocity * .7
            s.freeze(s.c in rest and not (self.held and self.held[0] is s))

    def _kick(self, s):
        """The player's feet push loose stiff things (the character of Bullet does not)."""
        d = s.c.pos - self.player.pos
        if d[2] > 1.5 or abs(d[0]) > 1.2 or abs(d[1]) > 1.2 or s.row['kg'] > 60:
            return
        q = np.array([[self.player.pos[0], self.player.pos[1], s.c.pos[2]]])
        dist, n = s.c.sample((q - s.c.pos) @ s.c.rot)
        if dist[0] < .45:
            s.freeze(False)
            away = -(s.c.rot @ n[0]); away[2] = 0
            l = np.linalg.norm(away)
            if l > .1:
                v = s.ob.worldLinearVelocity
                away /= l
                speed = 1.6 / (1 + s.row['kg'] / 12)
                more = speed - float(np.dot(away, v))
                if more > 0:
                    s.ob.worldLinearVelocity = (v[0] + away[0] * more, v[1] + away[1] * more, v[2])

    # -- the player's hands --

    def aim(self, eye):
        """(thing, hit point) that the player looks at, or None."""
        at = np.array(eye.worldPosition); fwd = -np.array(eye.worldOrientation.col[2])
        best, far = None, REACH
        ob, p, _ = eye.rayCast((at + fwd * REACH).tolist(), eye.worldPosition, REACH, '', 0, 0, 0)
        if ob and ob.name != 'Player':
            far = float(np.linalg.norm(np.array(p) - at)) + .06
            s = self.by_object.get(ob.name)
            if s:
                # the hull also covers the air under a chair back: go on to the real surface
                t = np.arange(far - .06, REACH, .015)
                d, _ = s.c.sample((at + fwd * t[:, None] - s.c.pos) @ s.c.rot)
                hit = np.nonzero(d < .015)[0]
                far = float(t[hit[0]]) + .01 if len(hit) else REACH
                if len(hit) and s.row['kg'] <= LIFT:
                    best = (s, at + fwd * far)
        for s in self.soft:
            d = s.body.x - at
            along = d @ fwd
            off = np.sqrt(np.maximum((d * d).sum(1) - along * along, 0))
            ok = (off < .6 * s.body.gap + .04) & (along > .1) & (along < far)
            if ok.any() and s.row['kind'] != 'fixed':
                i = int(np.where(ok, along, 9).argmin())
                far = float(along[i]); best = (s, s.body.x[i].copy())
        return best

    def take(self, eye):
        got = self.aim(eye)
        if not got:
            return False
        s, p = got
        if isinstance(s, Soft):
            return self.hold_soft(s, p, eye)
        s.freeze(False)
        self.held = (s, None)
        return True

    def hold_soft(self, s, p, eye):
        """Take a soft thing by the points near p."""
        b = s.body
        r = .11 if s.row['kind'] == 'sheet' else max(.35 * max(s.row['size']), .05)
        d = np.linalg.norm(b.x - p, axis=1)
        pts = [int(i) for i in np.nonzero((d < max(r, float(d.min()) + 1e-4)) & (b.w > 0))[0]]
        if not pts:
            return False
        self.held = (s, sm.Grip(b, pts, np.array(eye.worldPosition)))
        b.wake()
        return True

    def _hands(self, eye, dt):
        if not self.held:
            return
        s, grip = self.held
        at = np.array(eye.worldPosition); turn = np.array(eye.worldOrientation)
        if grip is not None:
            goal = at + turn @ (hands.SHEET if s.row['kind'] == 'sheet' else hands.SOFT)
            goal[2] = max(goal[2], .1)
            grip.move(eye.worldPosition, goal, dt)
            if s.row['kind'] == 'hung' and np.linalg.norm(s.body.x[next(iter(grip.off))] - goal) > .5:
                self.drop()
            return
        goal, face = hands.place(s.pose, at, turn)
        low = float(np.abs(face[2] * (s.c.hi - s.c.lo) / 2).sum())
        goal[2] = max(goal[2], low + .02)       # not into the floor when the player looks down
        rate = min(hands.RATE, .5 / max(dt, 1e-3))
        v = (goal - np.array(s.ob.worldPosition)) * rate
        l = np.linalg.norm(v)
        s.ob.worldLinearVelocity = (v * min(1, hands.SPEED / max(l, 1e-6))).tolist()
        s.ob.worldAngularVelocity = (hands.spin(np.array(s.ob.worldOrientation), face) * rate * .7).tolist()

    def drop(self):
        if self.held and self.held[1] is not None:
            self.held[0].body.hold = {}
        self.held = None

    def throw(self, eye):
        if not self.held:
            return
        s, grip = self.held
        self.drop()
        v = -np.array(eye.worldOrientation.col[2]) * THROW / math.sqrt(1 + s.row['kg'] / 3) + (0, 0, 1.0)
        if grip is None:
            s.ob.worldLinearVelocity = v.tolist(); s.vel = v
        elif s.row['kind'] != 'hung':
            s.body.v[:] = v

    def reset(self):
        """Put all things back: where they lay after they settled, or else where they were built."""
        self.drop()
        z = self.settled
        for i, s in enumerate(self.stiff):
            s.freeze(False)
            s.ob.worldPosition, s.ob.worldOrientation = (z['pos'][i].tolist(), z['rot'][i].tolist()) if z else s.start
            s.ob.worldLinearVelocity = (0, 0, 0); s.ob.worldAngularVelocity = (0, 0, 0)
            s.c.place(s.ob.worldPosition, s.ob.worldOrientation)
            s.at = np.array(s.ob.worldPosition); s.vel = np.zeros(3)
        at = 0
        touch = json.loads(str(z['touch'])) if z else None
        for i, s in enumerate(self.soft):
            b = s.body
            b.place(s.row['pos']); s.old = None; s.shown = False
            if z:
                b.x[:] = z['x'][at:at + len(b.x)]; at += len(b.x)
                b.frame = z['frame'][i].copy()
                b.touching = {self.stiff[k].c for k in touch[i]}
                b.asleep = True; b.speed = 0.0
        if z:
            for c in self.world.colliders:      # nothing moved: do not wake the cloth
                c.old = c.pos.copy(); c.moved = 0.0
            for s in self.stiff:
                s.freeze(any(s.c in b.touching for b in self.world.bodies))

    def draw_hitboxes(self, eye, far=3.5):
        """Green lines round the assets near the player. Lines cost much less than objects."""
        from devlayout import box_edges
        if not hasattr(self, 'lines'):
            self.lines = []
            for h in self.hits:
                s = self.by_object.get('body:' + h['name'])
                c = np.array(s.start[0] if s else (0, 0, 0))
                self.lines.append((s, np.array(box_edges(h['lo'], h['hi'])) - c, (np.array(h['lo']) + h['hi']) / 2 - c))
        at = np.array(eye.worldPosition)
        for s, e, m in self.lines:
            c = np.array(s.ob.worldPosition) if s else 0
            if np.abs(m + c - at).max() < far:
                if s:
                    e = e @ np.array(s.ob.worldOrientation).T
                for a, b in (e + c).tolist():
                    bge.render.drawLine(a, b, (.1, 1, .3))

    def awake(self):
        return sum(not s.body.asleep for s in self.soft)
