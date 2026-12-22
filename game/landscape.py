"""Yards for houses (design/yards-and-exteriors.md section 3). Pure Python, no bpy or bge.
Tested by game/test_landscape.py; built in Blender by game/build_yard.py (all ring 1 houses:
tools/outdoor/yard_build.py).

Frame: the house plan frame of game/interiors (metres): x across the front, the front wall is on
z = 0, the house goes to z = -d, the street is toward +z. Blender: (x, z) -> (x, -z).

    yard({'id': 'b:..', 'w': 14, 'd': 9, 'year': 1976, 'garage': 'right', 'garage_w': 5.5,
          'door_x': -1.0, 'upkeep': 0.3}, months=0)
    -> {'seed', 'dna': {field: {'value', 'why'}}, 'lot': {...}, 'parts': [...]}

House DNA "yard" block (game/interiors/dna/<id>.json, design/house-dna-schema.md) also gives
x1, x2 (real footprint extent; door at x = 0) and z_front (a wing in front of the door wall).
front_m (optional, tools/outdoor/yard_build.py): plan z of the street edge from the map.

Parts: {'kind': 'ground'|'plant'|'hedge'|'fence'|'prop', 'material' or 'species', 'x', 'z',
'w', 'd', 'h', 'rot'} (box centre on the ground), fences {'kind': 'fence', 'x0','z0','x1','z1','h'}.
"""
import math
import random

from texture_dna import palette_kind, seed_of, weighted

GAME_YEAR = 2026
SIDEWALK = 1.5
FRONT_MIN = 3.0  # least front yard (m) when the map street edge is used
TREE_GAP = {'douglas_fir': 5.0, 'western_red_cedar': 4.5, 'bigleaf_maple': 5.0}  # from walls
TREE_GAP_DEFAULT = 3.0
DRIVE_GAP = 2.0
DOOR_GAP = 0.8
NEEDLE_TREES = {'douglas_fir', 'western_red_cedar'}  # drop needle litter (ground key 'needles')
SPECIES_BY_ERA = [  # (to year, weights): older lots keep native trees
    (1959, {'douglas_fir': 30, 'bigleaf_maple': 20, 'flowering_cherry': 15, 'japanese_maple': 10,
            'paper_birch': 10, 'western_red_cedar': 15}),
    (1989, {'douglas_fir': 25, 'flowering_cherry': 20, 'japanese_maple': 15, 'red_maple': 15,
            'paper_birch': 15, 'western_red_cedar': 10}),
    (3000, {'red_maple': 30, 'flowering_cherry': 25, 'japanese_maple': 25, 'paper_birch': 10,
            'douglas_fir': 10}),
]
GROWN_H = {'douglas_fir': (16, 32), 'western_red_cedar': (12, 22), 'bigleaf_maple': (12, 20),
           'red_maple': (8, 14), 'flowering_cherry': (5, 8), 'japanese_maple': (3, 6), 'paper_birch': (9, 15)}
SHRUBS = {'rhododendron': 45, 'boxwood': 30, 'juniper': 25}
DECIDUOUS = {'bigleaf_maple', 'red_maple', 'flowering_cherry', 'japanese_maple', 'paper_birch'}


def _why(v, why):
    return {'value': v, 'why': why}


def lot_of(h, rnd):
    """Lot box around the house. No parcel data yet: setbacks typical of Aloha subdivisions."""
    if h.get('lot'):
        return dict(h['lot'])
    x1, x2 = _xs(h)
    zf = max(0.0, float(h.get('z_front', 0) or 0))
    front = rnd.uniform(6, 8) + zf
    side = rnd.uniform(1.5, 3)
    back = rnd.uniform(6, 10)
    if street_front(h) is not None:  # street edge from the map: the sidewalk ends at it
        front = street_front(h) - SIDEWALK
    return {'x0': x1 - side, 'x1': x2 + side, 'z0': -h['d'] - back, 'z1': front}


def street_front(h):
    """Plan z of the street edge in front of the door (h['front_m'], from the map), or None when
    it is not given or too close to the house for a front yard."""
    f = h.get('front_m')
    zf = max(0.0, float(h.get('z_front', 0) or 0))
    return float(f) if f is not None and float(f) >= zf + FRONT_MIN + SIDEWALK else None


def _xs(h):
    """House x extent: x1/x2 from the house DNA (real footprint), else centred on w."""
    if h.get('x1') is not None and h.get('x2') is not None:
        return float(h['x1']), float(h['x2'])
    return -h['w'] / 2, h['w'] / 2


def _inside(lot, x, z, r=0.0):
    return lot['x0'] + r <= x <= lot['x1'] - r and lot['z0'] + r <= z <= lot['z1'] - r


def _box_gap(x, z, box):
    """Distance from a point to an axis box (x0, z0, x1, z1); 0 inside."""
    dx = max(box[0] - x, 0, x - box[2])
    dz = max(box[1] - z, 0, z - box[3])
    return math.hypot(dx, dz)


def yard(h, months=0):
    rnd = random.Random(seed_of('yard', h['id']))
    year = int(h.get('year', 1978))
    age = max(1, GAME_YEAR - year)
    upkeep = float(h.get('upkeep', .3))      # 0 kept .. 1 run down (before the collapse)
    w, d = h['w'], h['d']
    hx1, hx2 = _xs(h)
    zf = max(0.0, float(h.get('z_front', 0) or 0))  # a wing (garage) in front of the door wall
    lot = lot_of(h, rnd)
    house_box = (hx1, -d, hx2, zf)
    dna, parts = {}, []
    dna['front'] = (_why(f"{lot['z1']:.1f} m", 'street edge from the map, less the sidewalk')
                    if street_front(h) is not None else _why(f"{lot['z1']:.1f} m", 'typical Aloha setback (no street edge)'))

    # Driveway: to the garage door, else a strip beside the house.
    g = h.get('garage')
    gw = float(h.get('garage_w', 5.5 if g else 3.0))
    if g in ('left', 'right'):
        gx = hx2 - gw / 2 - .5 if g == 'right' else hx1 + gw / 2 + .5
        dna['driveway'] = _why(f'{gw:.1f} m to the garage', 'garage door on the front')
    else:
        gx = hx2 + 1.6 if rnd.random() < .5 else hx1 - 1.6
        gw = 3.0
        lot['x0'] = min(lot['x0'], gx - 2.0)
        lot['x1'] = max(lot['x1'], gx + 2.0)
        dna['driveway'] = _why('3 m beside the house', 'no garage: parking strip')
    dz0 = zf if g in ('left', 'right') else 0.0
    drive = (gx - gw / 2, dz0, gx + gw / 2, lot['z1'])
    parts.append({'kind': 'ground', 'material': 'concrete_drive', 'x': gx, 'z': (dz0 + lot['z1']) / 2,
                  'w': gw, 'd': lot['z1'] - dz0, 'h': .02, 'rot': 0})
    # Sidewalk along the front edge of the lot (public strip, outside the lot).
    parts.append({'kind': 'ground', 'material': 'concrete_sidewalk', 'x': (lot['x0'] + lot['x1']) / 2,
                  'z': lot['z1'] + SIDEWALK / 2, 'w': lot['x1'] - lot['x0'], 'd': SIDEWALK, 'h': .03, 'rot': 0})
    # Walkway: front door straight to the sidewalk, or to the driveway when it is close.
    dx = float(h.get('door_x', 0.0))
    to_drive = abs(dx - gx) < w / 2 and rnd.random() < .5 and zf < .5
    if to_drive:
        x0, x1 = sorted((dx, gx - gw / 2 * (1 if gx > dx else -1)))
        parts.append({'kind': 'ground', 'material': 'concrete_sidewalk', 'x': (x0 + x1) / 2, 'z': 1.6,
                      'w': x1 - x0, 'd': 1.1, 'h': .021, 'rot': 0})
        parts.append({'kind': 'ground', 'material': 'concrete_sidewalk', 'x': dx, 'z': .8,
                      'w': 1.1, 'd': 1.6, 'h': .021, 'rot': 0})
        dna['walkway'] = _why('door to driveway', 'door near the driveway')
        walk = (min(x0, dx - .55), 0, max(x1, dx + .55), 2.2)
    else:
        parts.append({'kind': 'ground', 'material': 'concrete_sidewalk', 'x': dx, 'z': lot['z1'] / 2,
                      'w': 1.1, 'd': lot['z1'], 'h': .021, 'rot': 0})
        dna['walkway'] = _why('door to sidewalk', 'straight path')
        walk = (dx - .55, 0, dx + .55, lot['z1'])

    # Lawn: whole lot under the rest; condition from upkeep and months with no care.
    wild = upkeep + months / 6.0
    lawn = 'grass_overgrown' if wild > .8 else 'grass_winter'
    dna['lawn'] = _why(lawn, f'upkeep {upkeep:.1f}, {months} months with no care')
    parts.append({'kind': 'ground', 'material': lawn, 'x': (lot['x0'] + lot['x1']) / 2,
                  'z': (lot['z0'] + lot['z1']) / 2, 'w': lot['x1'] - lot['x0'],
                  'd': lot['z1'] - lot['z0'], 'h': 0.0, 'rot': 0})
    if .4 < wild:  # bare patches where the grass died back
        for _ in range(1 + int(wild * 3)):
            x, z = rnd.uniform(lot['x0'] + 1, lot['x1'] - 1), rnd.uniform(1.5, lot['z1'] - 1)
            if _box_gap(x, z, drive) > 1 and _box_gap(x, z, walk) > 1:
                parts.append({'kind': 'ground', 'material': 'dirt_mud', 'x': x, 'z': z,
                              'w': rnd.uniform(.8, 2), 'd': rnd.uniform(.6, 1.5), 'h': .008, 'rot': rnd.uniform(0, 180)})

    # Front beds with bark mulch and shrubs; keep doors and the driveway clear.
    if rnd.random() < .8:
        bx0, bx1 = hx1, hx2
        if g == 'right':
            bx1 = gx - gw / 2 - .2
        elif g == 'left':
            bx0 = gx + gw / 2 + .2
        depth = rnd.uniform(1.0, 1.6)
        parts.append({'kind': 'ground', 'material': 'bark_mulch', 'x': (bx0 + bx1) / 2, 'z': depth / 2,
                      'w': max(0.0, bx1 - bx0), 'd': depth, 'h': .015, 'rot': 0})
        dna['beds'] = _why(f'front bed {bx1 - bx0:.1f} x {depth:.1f} m, bark mulch', 'common PNW front bed')
        x = bx0 + .6
        grow = 1 + min(months, 24) * .02
        while x < bx1 - .5:
            if abs(x - dx) > DOOR_GAP + .5:
                sp = weighted(rnd, SHRUBS)
                s = rnd.uniform(.7, 1.3) * grow
                parts.append({'kind': 'plant', 'species': sp, 'x': x, 'z': depth / 2,
                              'w': s, 'd': s, 'h': s * (1.2 if sp == 'rhododendron' else .8), 'rot': rnd.uniform(0, 360)})
            x += rnd.uniform(1.4, 2.4)
    else:
        dna['beds'] = _why('none', 'lawn to the wall (20 % of houses)')

    # Trees: front 0-2, back 1-4, sized by the age of the lot.
    weights = next(wt for to, wt in SPECIES_BY_ERA if year <= to)
    trees = []
    for zone, n in (('front', rnd.choice((0, 1, 1, 2))), ('back', rnd.choice((1, 2, 2, 3, 4)))):
        for _ in range(n):
            sp = weighted(rnd, weights)
            gap = TREE_GAP.get(sp, TREE_GAP_DEFAULT)
            lo, hi = GROWN_H[sp]
            ht = lo + (hi - lo) * min(1, age / 50) * rnd.uniform(.7, 1.0)
            r = max(1.0, ht * .15)
            for _try in range(40):
                x = rnd.uniform(lot['x0'] + r * .5, lot['x1'] - r * .5)
                z = rnd.uniform(1.0, lot['z1'] - .5) if zone == 'front' else rnd.uniform(lot['z0'] + 1.0, -d - 1.0)
                if (_box_gap(x, z, house_box) >= gap and _box_gap(x, z, drive) >= DRIVE_GAP
                        and _box_gap(x, z, walk) >= 1.0 and all(math.hypot(x - t['x'], z - t['z']) > 3 for t in trees)):
                    t = {'kind': 'plant', 'species': sp, 'x': x, 'z': z, 'w': r * 2, 'd': r * 2, 'h': ht,
                         'rot': rnd.uniform(0, 360), 'zone': zone, 'bare': sp in DECIDUOUS}
                    trees.append(t)
                    break
    parts += trees
    dna['trees'] = _why([t['species'] for t in trees], f'built {year}: era weights, sized by lot age {age} years')
    for t in trees:  # wet leaves under bare trees in late autumn and winter
        if t['bare']:
            parts.append({'kind': 'ground', 'material': 'leaves_wet', 'x': t['x'], 'z': t['z'],
                          'w': t['w'] * 1.2, 'd': t['d'] * 1.2, 'h': .01, 'rot': rnd.uniform(0, 180)})
        elif t['species'] in NEEDLE_TREES:  # needle litter to the drip line; no random draw
            parts.append({'kind': 'ground', 'material': 'needles', 'x': t['x'], 'z': t['z'],
                          'w': t['w'] * .9, 'd': t['d'] * .9, 'h': .012, 'rot': (t['x'] * 37 + t['z'] * 11) % 180})

    # Back fence, gate side, hedges.
    if year >= 1970 and rnd.random() < .75 or year < 1970 and rnd.random() < .5:
        mat = 'fence_cedar'
    elif rnd.random() < .4:
        mat = 'chainlink'
    else:
        mat = None
    if mat:
        fh = 1.8 if mat == 'fence_cedar' else 1.2
        z_front = -d + .5 if h.get('fence_from') is None else h['fence_from']
        segs = [(lot['x0'], lot['z0'], lot['x1'], lot['z0']),
                (lot['x0'], lot['z0'], lot['x0'], z_front), (lot['x1'], lot['z0'], lot['x1'], z_front)]
        gate = 1 if g != 'left' else 2  # gate on the side away from the garage
        for i, (x0, z0, x1, z1) in enumerate(segs):
            parts.append({'kind': 'fence', 'material': mat, 'x0': x0, 'z0': z0, 'x1': x1, 'z1': z1, 'h': fh,
                          'gate_end': i == gate})
        dna['fence'] = _why(f'{mat}, {fh} m, back yard', 'cedar fences are the Aloha standard after 1970' if mat == 'fence_cedar' else 'older lot')
    else:
        dna['fence'] = _why('none', 'open back yard')
    if rnd.random() < .45:
        sp = 'arborvitae' if rnd.random() < .67 else 'laurel'
        side = rnd.choice(('x0', 'x1'))
        grow = min(months, 24) * .06
        hw = (.9 if sp == 'arborvitae' else 1.4) + grow * .5
        hh = (2.4 if sp == 'arborvitae' else 2.0) + grow
        x = lot[side] + (hw / 2 + .3) * (1 if side == 'x0' else -1)
        z0, z1 = lot['z0'] + .5, -d * .2
        parts.append({'kind': 'hedge', 'species': sp, 'x': x, 'z': (z0 + z1) / 2, 'w': hw, 'd': z1 - z0,
                      'h': hh, 'rot': 0})
        dna['hedge'] = _why(f'{sp} on the {"left" if side == "x0" else "right"} line', 'privacy screen')

    # Extras in the back: patio at the back door, shed.
    if rnd.random() < .6:
        parts.append({'kind': 'ground', 'material': 'pavers' if year > 1985 else 'concrete_drive',
                      'x': rnd.uniform(hx1 + w / 4, hx2 - w / 4), 'z': -d - 1.6, 'w': rnd.uniform(3, 5), 'd': 3.0, 'h': .03, 'rot': 0})
    if rnd.random() < .3:
        sx = lot['x0'] + 1.6 if rnd.random() < .5 else lot['x1'] - 1.6
        parts.append({'kind': 'prop', 'model': 'shed', 'material': 'siding_t111', 'x': sx, 'z': lot['z0'] + 1.6,
                      'w': 2.4, 'd': 2.4, 'h': 2.3, 'rot': 0})
    parts.append({'kind': 'prop', 'model': 'garbage_cans', 'x': gx + (gw / 2 + .5) * (1 if gx > (hx1 + hx2) / 2 else -1),
                  'z': -.6 if g else -1.0, 'w': 1.5, 'd': .7, 'h': 1.1, 'rot': 0})

    return {'id': h['id'], 'seed': seed_of('yard', h['id']), 'lot': lot, 'house_box': house_box,
            'drive': drive, 'walk': walk, 'dna': dna, 'parts': parts}


# ---------- Lots of buildings that are not houses (design/nonhouse-exteriors.md 2) ----------
LOT_USES = ('shop', 'office', 'school', 'portable', 'civic')
APRON = 2.4           # shop front walk, out from the front walls (m)
BOLLARD_GAP = 2.0     # steel bollards along the apron edge
BOLLARD_DOOR = 1.2    # no bollard this close to a door (along the wall)
BED = 1.5             # shrub bed depth along a wall
PLAZA = (10.0, 6.0)   # school entry plaza, along x out
FLAG_H = 9.0
LOT_TREE_GAP = 4.0    # trees from the walls of a big building
LOT_SHRUBS = {'juniper': 40, 'laurel': 30, 'boxwood': 30}       # shop beds: tough, low care
CIVIC_SHRUBS = {'rhododendron': 45, 'boxwood': 35, 'juniper': 20}
LOT_TREES = {'red_maple': 40, 'douglas_fir': 25, 'flowering_cherry': 20, 'bigleaf_maple': 15}
DUMPSTER_RGB = ('#2f4a3a', '#2c3e5a', '#4a4a46')                 # green, blue, grey steel
SMALL_CIVIC_M2 = 150  # civic buildings smaller than this get no monument sign or flag pole


def _area(poly):
    return abs(sum(poly[i - 1][0] * poly[i][1] - poly[i][0] * poly[i - 1][1] for i in range(len(poly)))) / 2


def _in_poly(poly, x, z):
    """Point in polygon (even-odd rule)."""
    inside, n = False, len(poly)
    for i in range(n):
        (x0, z0), (x1, z1) = poly[i], poly[(i + 1) % n]
        if (z0 > z) != (z1 > z) and x < x0 + (x1 - x0) * (z - z0) / (z1 - z0):
            inside = not inside
    return inside


def _poly_gap(poly, x, z):
    """Distance from a point to a polygon (0 inside)."""
    if _in_poly(poly, x, z):
        return 0.0
    best = 1e9
    for i in range(len(poly)):
        (ax, az), (bx, bz) = poly[i], poly[(i + 1) % len(poly)]
        dx, dz = bx - ax, bz - az
        t = max(0.0, min(1.0, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz or 1e-9)))
        best = min(best, math.hypot(x - ax - t * dx, z - az - t * dz))
    return best


def walls_of(fp):
    """Walls of a footprint (plan frame): a, b, len, t (unit along), n (unit out), i (wall number
    as in the shell's door records)."""
    out = []
    for i in range(len(fp)):
        (ax, az), (bx, bz) = fp[i], fp[(i + 1) % len(fp)]
        ln = math.hypot(bx - ax, bz - az)
        if ln < 1e-6:
            continue
        tx, tz = (bx - ax) / ln, (bz - az) / ln
        nx, nz = tz, -tx
        if _in_poly(fp, (ax + bx) / 2 + nx * .05, (az + bz) / 2 + nz * .05):
            nx, nz = -nx, -nz
        out.append({'i': i, 'a': (ax, az), 'b': (bx, bz), 'len': ln, 't': (tx, tz), 'n': (nx, nz)})
    return out


def on_wall(w, s, out=0.0):
    """Plan point s metres along wall w and `out` metres out from it."""
    return (w['a'][0] + w['t'][0] * s + w['n'][0] * out, w['a'][1] + w['t'][1] * s + w['n'][1] * out)


def wall_turn(w):
    """'rot' (degrees) of a part whose width runs along wall w (build_yard: Blender z turn)."""
    return math.degrees(math.atan2(-w['t'][1], w['t'][0]))


def _strip(material, w, s0, s1, d0, d1, h=.021):
    """Ground box along wall w: s0..s1 along it, d0..d1 out from it."""
    x, z = on_wall(w, (s0 + s1) / 2, (d0 + d1) / 2)
    return {'kind': 'ground', 'material': material, 'x': x, 'z': z, 'w': s1 - s0, 'd': d1 - d0, 'h': h,
            'rot': wall_turn(w)}


def lot(b, months=0):
    """Lot parts of a building that is not a house. b: the shell's outside block (id, use,
    footprint, doors, annexes) plus year, upkeep (0 kept .. 1 run down) and front_m (plan z of the
    street edge out from the main door, from the map). Same result shape as yard()."""
    use = b.get('use')
    if use not in LOT_USES:
        raise ValueError(f'lot() is for {LOT_USES}, not {use!r}')
    rnd = random.Random(seed_of('lot', b['id']))
    year = int(b.get('year', 1985))
    upkeep = float(b.get('upkeep', .4))
    grow = 1 + min(months, 24) * .02
    blocks = [b] + list(b.get('annexes') or [])
    polys = [blk['footprint'] for blk in blocks]
    bwalls = [walls_of(p) for p in polys]
    walls = bwalls[0]
    by_i = {w['i']: w for w in walls}
    doors = []  # (wall, door) for every door of every block that opens to the outside
    for blk, bw in zip(blocks, bwalls):
        bw = {w['i']: w for w in bw}
        for d in blk.get('doors', []):
            w = bw.get(d['wall'])
            if w and not any(_in_poly(p, *on_wall(w, d['at'], .5)) for p in polys):
                doors.append((w, d))
    main_w, main_d = (by_i[b['doors'][0]['wall']], b['doors'][0]) if b.get('doors') else (max(walls, key=lambda w: w['n'][1]), {'at': 0, 'w': 1})
    xs = [x for p in polys for x, _ in p]
    zs = [z for p in polys for _, z in p]
    house_box = (min(xs), min(zs), max(xs), max(zs))
    dna = {'use': _why(use, 'shell outside block')}
    parts = []

    def clear(x, z, gap):
        return all(_poly_gap(p, x, z) >= gap for p in polys)

    def shrubs(w, s0, s1, out, weights):
        s = s0 + .6
        while s < s1 - .5:
            if all(ww is not w or abs(s - d['at']) > d['w'] / 2 + DOOR_GAP for ww, d in doors):
                sp = weighted(rnd, weights)
                k = rnd.uniform(.7, 1.2) * grow
                x, z = on_wall(w, s, out)
                parts.append({'kind': 'plant', 'species': sp, 'x': x, 'z': z, 'w': k, 'd': k,
                              'h': k * (1.2 if sp in ('rhododendron', 'laurel') else .8), 'rot': rnd.uniform(0, 360)})
            s += rnd.uniform(1.4, 2.2)

    def trees(n, x0, x1, z0, z1, avoid):
        out = []
        for _ in range(n):
            sp = weighted(rnd, LOT_TREES)
            lo, hi = GROWN_H[sp]
            ht = lo + (hi - lo) * min(1, (GAME_YEAR - year) / 50) * rnd.uniform(.7, 1.0)
            r = max(1.0, ht * .15)
            for _try in range(40):
                x, z = rnd.uniform(x0, x1), rnd.uniform(z0, z1)
                if (clear(x, z, max(LOT_TREE_GAP, TREE_GAP.get(sp, 0))) and all(_box_gap(x, z, a) > 1.0 for a in avoid)
                        and all(math.hypot(x - t['x'], z - t['z']) > 5 for t in out)):
                    out.append({'kind': 'plant', 'species': sp, 'x': x, 'z': z, 'w': r * 2, 'd': r * 2, 'h': ht,
                                'rot': rnd.uniform(0, 360), 'zone': 'front', 'bare': sp in DECIDUOUS})
                    break
        for t in out:
            if t['bare']:
                parts.append({'kind': 'ground', 'material': 'leaves_wet', 'x': t['x'], 'z': t['z'],
                              'w': t['w'] * 1.2, 'd': t['d'] * 1.2, 'h': .01, 'rot': rnd.uniform(0, 180)})
            elif t['species'] in NEEDLE_TREES:
                parts.append({'kind': 'ground', 'material': 'needles', 'x': t['x'], 'z': t['z'],
                              'w': t['w'] * .9, 'd': t['d'] * .9, 'h': .012, 'rot': (t['x'] * 37 + t['z'] * 11) % 180})
        parts.extend(out)
        return out

    walk = None
    if use in ('shop', 'office'):
        front = [w for w in walls if w['n'][1] > .85 and w['len'] >= 2.0]
        line = max(on_wall(w, w['len'] / 2)[1] for w in front) + APRON
        for w in front:  # apron: every front wall out to one line
            depth = line - on_wall(w, w['len'] / 2)[1]
            parts.append(_strip('concrete_sidewalk', w, 0, w['len'], 0, depth))
            s = 1.0
            while s <= w['len'] - .5:  # bollards at the apron edge, not in front of a door
                if all(ww is not w or abs(s - d['at']) > d['w'] / 2 + BOLLARD_DOOR for ww, d in doors):
                    x, z = on_wall(w, s, depth - .3)
                    parts.append({'kind': 'prop', 'model': 'bollard', 'x': x, 'z': z, 'w': .15, 'd': .15, 'h': 1.0, 'rot': 0})
                s += BOLLARD_GAP
        dna['apron'] = _why(f'{APRON} m concrete walk along {len(front)} front walls', 'strip shop front')
        ends = [x for w in front for x in (w['a'][0], w['b'][0])]
        for x in (min(ends) - 1.1, max(ends) + 1.1):  # planting beds at the ends of the apron
            parts.append({'kind': 'ground', 'material': 'bark_mulch', 'x': x, 'z': line - APRON / 2,
                          'w': 2.0, 'd': APRON, 'h': .015, 'rot': 0})
            for dz in (-.6, .6):
                sp = weighted(rnd, LOT_SHRUBS)
                k = rnd.uniform(.8, 1.2) * grow
                parts.append({'kind': 'plant', 'species': sp, 'x': x + rnd.uniform(-.3, .3), 'z': line - APRON / 2 + dz,
                              'w': k, 'd': k, 'h': k * (1.2 if sp == 'laurel' else .8), 'rot': rnd.uniform(0, 360)})
        # Dumpster enclosure beside the service door (else the middle of the longest back wall).
        svc = [(w, d) for w, d in doors if d.get('kind') == 'service']
        back = [w for w in walls if w['n'][1] < -.7]
        if svc or back:
            w, s = (svc[0][0], svc[0][1]['at']) if svc else (max(back, key=lambda w: w['len']), None)
            s = w['len'] / 2 if s is None else (s + 3.5 if s + 5.5 <= w['len'] else s - 3.5)
            s = min(max(s, 1.9), max(1.9, w['len'] - 1.9))
            parts.append(_strip('concrete_drive', w, s - 2.4, s + 2.4, .2, 7.0, .02))
            corners = [on_wall(w, s - 1.8, 1.0), on_wall(w, s + 1.8, 1.0), on_wall(w, s + 1.8, 4.0), on_wall(w, s - 1.8, 4.0)]
            for (x0, z0), (x1, z1) in zip(corners, corners[1:]):  # three block walls; open away from the building
                parts.append({'kind': 'wall', 'material': 'cmu_split', 'x0': x0, 'z0': z0, 'x1': x1, 'z1': z1, 'h': 1.8, 't': .2})
            x0, z0 = on_wall(w, s - 1.8, 4.0)
            x1, z1 = on_wall(w, s - 1.8 + 1.7, 4.0 + 1.0)  # one gate leaf, left open
            parts.append({'kind': 'fence', 'material': 'chainlink', 'x0': x0, 'z0': z0, 'x1': x1, 'z1': z1, 'h': 1.7, 'gate_end': False})
            x, z = on_wall(w, s, 1.8)
            parts.append({'kind': 'prop', 'model': 'dumpster', 'x': x, 'z': z, 'w': 1.9, 'd': 1.1, 'h': 1.25,
                          'rot': wall_turn(w), 'color': rnd.choice(DUMPSTER_RGB)})
            dna['dumpster'] = _why('block enclosure, 3.6 x 3 m', 'beside the service door' if svc else 'middle of the back wall')
        walk = (min(ends), 0, max(ends), line)

    elif use == 'school':
        w, s = main_w, main_d['at']
        pw, pd = PLAZA
        parts.append(_strip('concrete_sidewalk', w, s - pw / 2, s + pw / 2, 0, pd))
        x, z = on_wall(w, s + pw / 2 - .6, pd - .6)
        parts.append({'kind': 'prop', 'model': 'flag_pole', 'x': x, 'z': z, 'w': .4, 'd': .4, 'h': FLAG_H, 'rot': 0})
        x, z = on_wall(w, s - pw / 2 + 1.8, pd - 1.0)
        parts.append({'kind': 'prop', 'model': 'bike_rack', 'x': x, 'z': z, 'w': 3.0, 'd': .6, 'h': .8, 'rot': wall_turn(w)})
        dna['plaza'] = _why(f'{pw:.0f} x {pd:.0f} m with a flag pole and a bike rack', 'school entry')
        for ww in walls:  # shrub beds along the front walls, outside the plaza
            if ww['n'][1] > .85 and ww['len'] >= 3:
                spans = [(0, ww['len'])] if ww is not w else [(0, s - pw / 2 - .2), (s + pw / 2 + .2, ww['len'])]
                for a, c in spans:
                    a, c = max(0, a), min(ww['len'], c)
                    if c - a >= 2.5:
                        parts.append(_strip('bark_mulch', ww, a, c, 0, BED, .015))
                        shrubs(ww, a, c, BED / 2, CIVIC_SHRUBS)
        plaza = (min(on_wall(w, s - pw / 2)[0], on_wall(w, s + pw / 2)[0]), 0, max(on_wall(w, s - pw / 2)[0], on_wall(w, s + pw / 2)[0]), pd)
        t = trees(rnd.randint(3, 5), house_box[0] - 10, house_box[2] + 10, 8, 14, [plaza])
        dna['trees'] = _why([x['species'] for x in t], 'school front')
        for ww, d in doors:
            if d is not main_d:
                parts.append(_strip('concrete_sidewalk', ww, d['at'] - d['w'] / 2 - .3, d['at'] + d['w'] / 2 + .3, 0, 3.0))
        walk = plaza

    elif use == 'portable':
        for ww, d in doors:
            parts.append(_strip('concrete_sidewalk', ww, d['at'] - .75, d['at'] + .75, .9, 4.0))
        dna['walk'] = _why('concrete walk from each door', 'portable classroom')

    else:  # civic
        w, s = main_w, main_d['at']
        fm = b.get('front_m')
        ln = float(fm) if fm is not None and float(fm) > 4 else 8.0
        gx, gz = on_wall(w, s)
        parts.append({'kind': 'ground', 'material': 'concrete_sidewalk', 'x': gx, 'z': ln / 2, 'w': 2.0, 'd': ln, 'h': .021, 'rot': 0})
        parts.append(_strip('concrete_sidewalk', w, s - 3, s + 3, 0, 3, .022))
        dna['walk'] = _why(f'{ln:.1f} m to the street' if fm is not None else '8 m (no street edge)', 'civic front walk')
        for a, c in ((0, s - 3.2), (s + 3.2, w['len'])):
            a, c = max(0, a), min(w['len'], c)
            if c - a >= 2.5:
                parts.append(_strip('bark_mulch', w, a, c, 0, BED, .015))
                shrubs(w, a, c, BED / 2, CIVIC_SHRUBS)
        wild = upkeep + months / 6.0
        lawn = 'grass_overgrown' if wild > .8 else 'grass_winter'
        x0, x1 = house_box[0] - 2, house_box[2] + 2
        for a, c in ((x0, gx - 1.0), (gx + 1.0, x1)):
            if c - a > 1:
                parts.append({'kind': 'ground', 'material': lawn, 'x': (a + c) / 2, 'z': ln / 2, 'w': c - a, 'd': ln, 'h': 0.0, 'rot': 0})
        dna['lawn'] = _why(lawn, f'upkeep {upkeep:.1f}, {months} months with no care')
        sx = gx + (2.6 if rnd.random() < .5 else -2.6)
        sign_col = rnd.choice(palette_kind(use)[1]['sign'])
        flag = rnd.random() < .5
        if _area(polys[0]) >= SMALL_CIVIC_M2:  # a small hall or office beside a main building: no sign or flag
            parts.append({'kind': 'prop', 'model': 'monument_sign', 'x': sx, 'z': ln - 1.2, 'w': 2.4, 'd': .4, 'h': 1.5,
                          'rot': 0, 'material': 'brick_veneer', 'color': sign_col})
            if flag:
                parts.append({'kind': 'prop', 'model': 'flag_pole', 'x': 2 * gx - sx, 'z': ln - 1.5, 'w': .4, 'd': .4,
                              'h': FLAG_H, 'rot': 0})
        walk = (gx - 1.0, 0, gx + 1.0, ln)
        t = trees(2, x0, x1, 3, max(4, ln - 1.5), [walk])
        dna['trees'] = _why([x['species'] for x in t], 'civic lawn')

    pts = [(p['x'], p['z']) for p in parts if 'x' in p] + [(p[k], p[k.replace('x', 'z')]) for p in parts for k in ('x0', 'x1') if k in p]
    lot_box = {'x0': min([house_box[0]] + [x for x, _ in pts]) - 1, 'x1': max([house_box[2]] + [x for x, _ in pts]) + 1,
               'z0': min([house_box[1]] + [z for _, z in pts]) - 1, 'z1': max([house_box[3]] + [z for _, z in pts]) + 1}
    return {'id': b['id'], 'seed': seed_of('lot', b['id']), 'use': use, 'lot': lot_box, 'house_box': house_box,
            'drive': None, 'walk': walk, 'dna': dna, 'parts': parts}
