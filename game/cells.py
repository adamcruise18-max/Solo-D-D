"""Which stream pieces to have loaded (design/cell-streaming.md). Pure: no bpy, no bge.

A piece is one file that the game loads and frees at runtime: the inside of one building, or
the outside of one building or one part of a cell. Each piece is a dict
{'id', 'kind', 'x', 'y', 'r'} in the Blender frame (x east, y north; game z = -y), where
(x, y) is its centre (an inside: its street door) and r its radius.

Plan.step() gives one action at a time, so the game spreads the work over ticks:
('free', id) first (memory first), then ('load', id), nearest first, or None when done.
"""
import math

CELL_M = 256.0          # the game grid (src/core/cells.js, WORLD_CELL_METERS)
NEAR_M = 30.0           # load a piece when its edge is this near
FAR_M = 45.0            # free it when its edge is farther than this (hysteresis)
MAX_LOADED = 3          # loaded pieces of one kind at most (the one you are in not counted)
GRASS_BLOCK_M = 64.0    # grass streams in blocks of 4 x 4 chunks (design/cell-streaming.md)
GRASS_PLAN = {'near_m': 40.0, 'far_m': 55.0, 'max_loaded': 9}  # to the block edge; 3 x 3 blocks at most (test_cells); was 16


def cell_of(x, z, size=CELL_M):
    """Game x (east), z (south) metres from home -> (cx, cz), as cellAt() in src/core/cells.js."""
    return math.floor(x / size), math.floor(z / size)


def cell_key(cx, cz):
    return '%d,%d' % (cx, cz)


class Plan:
    """The load and free plan for a list of pieces.
    kinds: per kind overrides {'outside': {'near_m': .., 'far_m': .., 'max_loaded': ..}}.
    keep: ids that are never freed and not counted to a cap (home)."""

    def __init__(self, pieces, near_m=NEAR_M, far_m=FAR_M, max_loaded=MAX_LOADED, kinds=None, keep=()):
        self.pieces = {p['id']: p for p in pieces}
        self.base = {'near_m': near_m, 'far_m': far_m, 'max_loaded': max_loaded}
        self.kinds = kinds or {}
        self.keep = set(keep)

    def _cfg(self, kind):
        c = dict(self.base)
        c.update(self.kinds.get(kind, {}))
        return c

    def _dist(self, p, x, y):
        return max(0.0, math.hypot(p['x'] - x, p['y'] - y) - p.get('r', 0.0))

    def wanted(self, x, y, loaded, inside=None):
        """The set of ids that should be loaded now."""
        want = set(self.keep & set(self.pieces))
        if inside in self.pieces:
            want.add(inside)
        by_kind = {}
        for p in self.pieces.values():
            by_kind.setdefault(p.get('kind', 'inside'), []).append(p)
        for kind, ps in by_kind.items():
            c = self._cfg(kind)
            cand = []
            for p in ps:
                if p['id'] in want:
                    continue
                d = self._dist(p, x, y)
                if d <= c['near_m'] or (p['id'] in loaded and d <= c['far_m']):
                    cand.append((d, p['id']))
            cap = c['max_loaded'] - (1 if inside in self.pieces and self.pieces[inside].get('kind', 'inside') == kind else 0)
            want.update(i for _, i in sorted(cand)[:max(0, cap)])
        return want

    def step(self, x, y, loaded, inside=None):
        want = self.wanted(x, y, loaded, inside)
        drop = [i for i in loaded if i not in want and i not in self.keep and i != inside]
        if drop:  # the farthest first; ids not in the plan (old pieces) before all
            return 'free', max(drop, key=lambda i: self._dist(self.pieces[i], x, y) if i in self.pieces else math.inf)
        todo = [i for i in want if i not in loaded]
        if todo:
            if inside in todo:
                return 'load', inside
            return 'load', min(todo, key=lambda i: self._dist(self.pieces[i], x, y))
        return None
