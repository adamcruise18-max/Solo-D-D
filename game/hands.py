"""How the player holds a thing (design/object-physics.md). Pure Python and numpy, no bge.

Places are in the frame of the eye: x right, y up, z back. A small thing sits in the right hand.
A long thing points forward from the right hand. A big thing is in both hands, low, so that the
player can see over it."""
import numpy as np

HAND = (.25, -.17)      # m right and up: the right hand
NEAR = .48              # m in front of the eye: the near end of a thing in the hand
BODY = .45              # m, the near side of a big thing (the player's body needs .32)
BIG = .5                # m, a thing wider than this needs both hands ...
HEAVY = 6.0             # kg, ... and a heavier one too
LONG = 2.2              # a thing this many times longer than wide points forward
SHEET = np.array([.28, -.12, -.9])     # the grip on a blanket
SOFT = np.array([.28, -.24, -.95])       # the grip on a pillow or a toy
RATE = 22.0             # 1/s, how fast the thing follows the hand
SPEED = 9.0             # m/s, most speed of the hand


def axis(name):
    """'-x' -> (-1, 0, 0)"""
    return np.eye(3)['xyz'.index(name[-1])] * (-1 if name[0] == '-' else 1)


def pose(size, kg, hold=None):
    """(kind, place in the eye frame, turn) of a thing with this size (m). kind: 'hand' follows the
    whole look, 'both' stays upright. turn: columns are the thing's axes in that frame.
    hold: the axis that points forward and the one that points up, for example '-x z' or 'x'
    (physics_kinds.json), for a thing where the size does not show it."""
    size = np.array(size, float)
    order = np.argsort(size)
    a = int(order[2])
    long_ = a != 2 and size[a] > LONG * size[order[1]] and size[a] > .14     # a tall bottle stays upright
    flat_wide = size[order[1]] > BIG or (size[a] > BIG and not long_)
    if (flat_wide or kg > HEAVY or (a == 2 and size[2] > .7)) and not hold:
        # upright, in front, its top a bit under the eye
        depth = size[1] / 2
        return 'both', np.array([.0, -.22 - size[2] / 2 if size[2] < .7 else -.6, -BODY - .12 - depth]), np.eye(3)
    if not (long_ or hold):
        depth = size[1] / 2
        return 'hand', np.array([HAND[0] + max(size[0] / 2 - .08, 0), HAND[1], -NEAR - .08 - depth]), stand()
    f, up = np.zeros(3), np.array([0, 0, 1.0])
    f[a] = 1
    if hold:
        f, *u = [axis(h) for h in hold.split()]
        up = u[0] if u else up
    side = np.cross(f, up)
    turn = np.array([side, up, -f])     # rows: eye axes in the thing's frame
    return 'hand', np.array([HAND[0], HAND[1], -NEAR - float(np.abs(f) @ size) / 2]), turn


def stand():
    """A thing that stands upright and turns its back to the player: x right, z up, y forward."""
    return np.array([[1.0, 0, 0], [0, 0, 1], [0, -1, 0]])


def place(p, at, turn):
    """(centre, orientation) in the world, for the eye at `at` with orientation `turn` (3x3)."""
    kind, off, r = p
    if kind == 'hand':
        return at + turn @ off, turn @ r
    fwd = -turn[:, 2] * (1, 1, 0)
    if np.linalg.norm(fwd) < .2:        # the player looks straight up or down
        fwd = turn[:, 1] * (1, 1, 0) * (1 if turn[2, 2] > 0 else -1)
    fwd = fwd / np.linalg.norm(fwd)
    right = np.array([fwd[1], -fwd[0], 0])
    up = np.array([0, 0, 1.0])
    # it goes a bit up and down with the look
    c = at + right * off[0] + up * (off[1] + .5 * -turn[2, 2]) - fwd * off[2]
    return c, np.stack([right, fwd, up], 1)


def spin(now, goal):
    """The rotation (axis times angle, world) that brings orientation now to goal."""
    d = goal @ now.T
    a = np.arccos(np.clip((np.trace(d) - 1) / 2, -1, 1))
    v = np.array([d[2, 1] - d[1, 2], d[0, 2] - d[2, 0], d[1, 0] - d[0, 1]])
    l = np.linalg.norm(v)
    if l < 1e-6:
        if a < 1:
            return np.zeros(3)
        w, e = np.linalg.eigh((d + d.T) / 2)    # half a turn: any axis of it
        return e[:, int(w.argmax())] * a
    return v / l * a
