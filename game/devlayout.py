"""Dev room layout (game/README.md "Dev room"). Pure Python, no Blender.

plan(assets) puts each asset on its own pedestal, 2 ft (0.6096 m) tall, in rows by group.
assets: (group, name, w, d) with w, d the asset footprint in metres (x and y).
Rows run along +x and step along +y. The player starts south of the first row and looks +y (yaw 0). The physics test area is behind.
"""
PEDESTAL_H = 0.6096   # 2 feet
MARGIN = 0.08         # pedestal top edge round the asset
MIN_TOP = 0.45        # smallest pedestal top
GAP = 1.2             # walk space between pedestals in a row
AISLE = 2.0           # walk space between rows
ROW_LEN = 16.0        # longest row
WALL = 2.5            # walk space between the pedestals and the walls
TEST_DEPTH = 8.0      # physics test area south of the start point (design/object-physics.md)
GROUPS = ('items', 'props', 'fixtures')


def label(group, name):
    """Text on the pedestal front: the asset name, then its group (the .glb is <group>/<name>.glb)."""
    return '%s\n%s' % (name, group)


def plan(assets):
    """Return {'pedestals': [...], 'room': (x0, y0, x1, y1), 'spawn': (x, y, yaw), 'test': (x, y)}."""
    order = {g: i for i, g in enumerate(GROUPS)}
    items = sorted(assets, key=lambda a: (order.get(a[0], len(GROUPS)), a[0], a[1]))
    ped, row, x, y, depth, cur = [], 0, 0.0, 0.0, 0.0, None
    for group, name, w, d in items:
        pw = max(MIN_TOP, w + 2 * MARGIN)
        pd = max(MIN_TOP, d + 2 * MARGIN)
        if cur is not None and (group != cur or x + pw > ROW_LEN):
            # next row: the new row starts AISLE past the deepest pedestal of this row
            for q in ped:
                if q['row'] == row:
                    q['y'] = y + depth / 2
            y += depth + AISLE
            row, x, depth = row + 1, 0.0, 0.0
        cur = group
        ped.append({'group': group, 'name': name, 'row': row, 'x': x + pw / 2, 'y': 0.0,
                    'w': pw, 'd': pd, 'h': PEDESTAL_H, 'asset_w': w, 'asset_d': d,
                    'label': label(group, name)})
        x += pw + GAP
        depth = max(depth, pd)
    for q in ped:
        if q['row'] == row:
            q['y'] = y + depth / 2
    if not ped:
        return {'pedestals': [], 'room': (-WALL, -WALL, WALL, WALL), 'spawn': (0.0, 0.0, 0), 'test': (0.0, 0.0)}
    # centre the rows on x = 0
    width = max(q['x'] + q['w'] / 2 for q in ped)
    for q in ped:
        q['x'] = round(q['x'] - width / 2, 4)
        q['y'] = round(q['y'], 4)
    x0 = min(q['x'] - q['w'] / 2 for q in ped) - WALL
    x1 = max(q['x'] + q['w'] / 2 for q in ped) + WALL
    start = -WALL + 1.2
    y0 = -WALL - TEST_DEPTH
    y1 = max(q['y'] + q['d'] / 2 for q in ped) + WALL
    room = tuple(round(v, 4) for v in (x0, y0, x1, y1))
    return {'pedestals': ped, 'room': room, 'spawn': (0.0, round(start, 4), 0),
            'test': (0.0, round(y0 + TEST_DEPTH / 2, 4))}


def box_edges(lo, hi):
    """The 12 edges of the box lo..hi (the asset hitbox), as (start, end) corner pairs."""
    c = [(x, y, z) for x in (lo[0], hi[0]) for y in (lo[1], hi[1]) for z in (lo[2], hi[2])]
    return [(a, b) for i, a in enumerate(c) for b in c[i + 1:]
            if sum(p != q for p, q in zip(a, b)) == 1]
