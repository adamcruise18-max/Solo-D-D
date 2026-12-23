"""Tests for game/cells.py (design/cell-streaming.md). Run: python game/test_cells.py"""
import os
import sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import cells as C  # noqa: E402


def piece(i, x, y=0.0, kind='inside'):
    return {'id': i, 'kind': kind, 'x': x, 'y': y, 'r': 0.0}


def run(plan, x, y, loaded, inside=None, n=50):
    """Apply steps until the plan has nothing to do; return the loaded set and the steps."""
    loaded, steps = set(loaded), []
    for _ in range(n):
        s = plan.step(x, y, loaded, inside)
        if s is None:
            return loaded, steps
        steps.append(s)
        (loaded.add if s[0] == 'load' else loaded.discard)(s[1])
    raise AssertionError('plan does not settle: %r' % steps[-6:])


# 1. cells: 256 m, floor (negative side too), z south as in src/core/cells.js
assert C.cell_of(0, 0) == (0, 0) and C.cell_of(255.9, 10) == (0, 0)
assert C.cell_of(-0.1, 256) == (-1, 1) and C.cell_of(-256, -256.1) == (-1, -2)
assert C.cell_key(-1, 1) == '-1,1'

# 2. near pieces load, nearest first; far ones do not
P = C.Plan([piece('a', 10), piece('b', 5), piece('c', 100)], near_m=30, far_m=45, max_loaded=6)
got, steps = run(P, 0, 0, set())
assert got == {'a', 'b'} and steps[0] == ('load', 'b'), steps

# 3. hysteresis: a piece between near and far stays as it is
P = C.Plan([piece('a', 35)], near_m=30, far_m=45)
assert run(P, 0, 0, set())[0] == set()
assert run(P, 0, 0, {'a'})[0] == {'a'}
assert run(P, -20, 0, {'a'})[0] == set()          # 55 m: freed

# 4. frees come before loads (memory first)
P = C.Plan([piece('a', 0), piece('b', 200)], near_m=30, far_m=45)
assert P.step(200, 0, {'a'}) == ('free', 'a')

# 5. cap: only the nearest max_loaded; a far loaded one is freed to make room
P = C.Plan([piece(str(i), i) for i in range(10)], near_m=30, far_m=45, max_loaded=3)
assert run(P, 0, 0, set())[0] == {'0', '1', '2'}
assert run(P, 0, 0, {'7', '8', '9'})[0] == {'0', '1', '2'}

# 6. the inside you are in is never freed and comes first, even far away and over the cap
P = C.Plan([piece('in', 500), piece('a', 1), piece('b', 2)], near_m=30, far_m=45, max_loaded=2)
got, steps = run(P, 0, 0, set(), inside='in')
assert 'in' in got and steps[0] == ('load', 'in') and len(got) == 2, (got, steps)

# 7. keep: ids that are never freed and do not count to the cap (home)
P = C.Plan([piece('home', 900), piece('a', 1)], near_m=30, far_m=45, max_loaded=1, keep={'home'})
assert run(P, 0, 0, {'home'})[0] == {'home', 'a'}

# 8. a piece's radius counts: distance is to its edge
P = C.Plan([{'id': 'big', 'kind': 'outside', 'x': 50, 'y': 0, 'r': 25}], near_m=30, far_m=45)
assert run(P, 0, 0, set())[0] == {'big'}

# 9. kinds have their own distances and caps
P = C.Plan([piece('i', 20), piece('o', 120, kind='outside')], near_m=30, far_m=45, max_loaded=4,
           kinds={'outside': {'near_m': 150, 'far_m': 200, 'max_loaded': 80}})
assert run(P, 0, 0, set())[0] == {'i', 'o'}

# 10. unknown ids in loaded (old pieces) are freed
P = C.Plan([piece('a', 1)])
assert P.step(0, 0, {'a', 'zz'}) == ('free', 'zz')

# 11. grass blocks: every 16 m chunk that grass.frame can show (20 m from its edge) is in a
# wanted block, wherever the player stands on a 7 m grid (walk speed: one step a tick)
B, half = C.GRASS_BLOCK_M, C.GRASS_BLOCK_M / 2
blocks = [{'id': (i, j), 'kind': 'grass', 'x': (i + .5) * B, 'y': (j + .5) * B, 'r': half * 2 ** .5}
          for i in range(-4, 4) for j in range(-4, 4)]
P = C.Plan(blocks, kinds={'grass': C.GRASS_PLAN})
for px in range(-150, 151, 7):
    for py in range(-150, 151, 7):
        want = P.wanted(px, py, set())
        assert len(want) <= C.GRASS_PLAN['max_loaded'], (px, py, len(want))
        for ci in range(int((px - 40) // 16), int((px + 40) // 16) + 1):
            for cj in range(int((py - 40) // 16), int((py + 40) // 16) + 1):
                dx = max(abs(px - (ci + .5) * 16) - 8, 0)
                dy = max(abs(py - (cj + .5) * 16) - 8, 0)
                if dx * dx + dy * dy < 400:
                    assert (int(ci * 16 // B), int(cj * 16 // B)) in want, (px, py, ci, cj)
print('cells ok')
