# Dev room layout (game/README.md "Dev room"). python game/test_devroom.py
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from devlayout import plan, label, PEDESTAL_H, GAP

A = [('items', 'item%02d' % i, 0.1 + i * 0.01, 0.08) for i in range(40)] + \
    [('props', 'prop%02d' % i, 0.6, 0.5) for i in range(20)] + \
    [('fixtures', 'sofa', 2.0, 0.9), ('fixtures', 'fridge', 0.8, 0.75)]
p = plan(A)
ped = p['pedestals']
assert len(ped) == len(A)
assert abs(PEDESTAL_H - 0.6096) < 1e-9                          # 2 feet
assert all(q['h'] == PEDESTAL_H for q in ped)
assert all(q['w'] >= q['asset_w'] and q['d'] >= q['asset_d'] for q in ped)  # asset fits on top
# no two pedestals touch: at least GAP between them on one axis
for i, a in enumerate(ped):
    for b in ped[i + 1:]:
        gx = abs(a['x'] - b['x']) - (a['w'] + b['w']) / 2
        gy = abs(a['y'] - b['y']) - (a['d'] + b['d']) / 2
        assert max(gx, gy) >= GAP - 1e-9, (a['name'], b['name'])
# one group per row
rows = {}
for q in ped:
    rows.setdefault(q['row'], set()).add(q['group'])
assert all(len(g) == 1 for g in rows.values())
# room holds every pedestal with a walk space round it; spawn is inside and free
x0, y0, x1, y1 = p['room']
assert all(x0 + 1.5 <= q['x'] - q['w'] / 2 and q['x'] + q['w'] / 2 <= x1 - 1.5 for q in ped)
assert all(y0 + 1.5 <= q['y'] - q['d'] / 2 and q['y'] + q['d'] / 2 <= y1 - 1.5 for q in ped)
sx, sy, yaw = p['spawn']
assert x0 < sx < x1 and y0 < sy < y1 and yaw == 0
assert all(abs(sx - q['x']) > q['w'] / 2 + 0.5 or abs(sy - q['y']) > q['d'] / 2 + 0.5 for q in ped)
# the physics test area is inside the room, behind the start point, and free of pedestals
tx, ty = p['test']
assert y0 + 3 <= ty <= sy - 3 and all(q['y'] - q['d'] / 2 > ty + 4 for q in ped)
# same input gives the same room
assert plan(A) == p and plan(list(reversed(A))) == p
assert label('items', 'canned_food') == 'canned_food\nitems'
# hitbox wireframe: the 12 edges of the asset box
from devlayout import box_edges
e = box_edges((0, 0, 0), (1, 2, 3))
assert len(e) == 12 and len(set(e)) == 12
assert all(sum(a != b for a, b in zip(p0, p1)) == 1 for p0, p1 in e)   # each edge is on one axis
print('dev room layout ok')
