# Building insides (design/interiors-pass-plan.md). python game/test_interiors.py
# Checks the home layout from tools/interiors/layout.mjs and the part list for each stage:
# no part in a wall or in another part, the door is clear, every model file is there.
import math, os, sys
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import interiors as I

lay, door, spawn, stage = I.home_files(HERE)
o = I.origin(door, spawn)
assert stage in I.STAGES, stage
assert lay['key'] == 'home' and lay['door'] == spawn['door']

# 1. the frame: plan 0,0 is under the street door; into the building (-z) is +Y in Blender
assert I.to_world(o, 0, 0, 0) == (door['x'], -door['z'], spawn['z'] - I.DEPTH)
assert I.to_world(o, 0, 0, -1)[1] == o[1] + 1

# 2. white box: every part is a grey box; basic: models for furniture, props, built projects
wb = I.parts(lay, o, 'whitebox')
assert all(p['model'] is None for p in wb)
basic = I.parts(lay, o, 'basic')
assert {p['group'] for p in basic if p['model']} >= {'fixture', 'prop'}
assert all(p['model'] is None for p in basic if p['group'] == 'shell' or p['ghost'])
assert len(basic) == len(lay['parts'])
assert len(wb) == len([p for p in lay['parts'] if p['group'] != 'finish'])  # no finishes in white box

# 2b. detail: a floor finish in every room and the hall, painted walls; same models as basic
det = I.parts(lay, o, 'detail')
fl = {p['room'] for p in det if p['group'] == 'finish'}
assert fl == {r['label'] for r in lay['rooms']} | {'hall'}, fl
assert all(p['color'] != I.GREY['wall'] for p in det if p['kind'] == 'wall')
assert [p['model'] for p in det] == [p['model'] for p in basic]
assert not any(p['solid'] for p in det if p['group'] == 'finish')
# a finish with no colour in the layout falls back to the floor grey, not the default
bare = dict(lay, parts=[dict(p, color=None) for p in lay['parts'] if p['group'] == 'finish'][:1])
assert I.parts(bare, o, 'detail')[0]['color'] == I.GREY['finish']

ROOMS = ['kitchen', 'living room', 'bedroom', 'bathroom', 'second bedroom', 'garage']
assert [r['label'] for r in lay['rooms']] == ROOMS


def check_models(lay):
    """Every model the layout uses is a file in the model library. The library is not in git, so
    a machine without it (GitHub checks) can not do this one check; the last line then says so."""
    root = I.asset_root(HERE)
    if not os.path.isdir(root):
        return
    missing = [m for m in I.models(lay) if not os.path.exists(os.path.join(root, m + '.glb'))]
    assert not missing, (root, missing)


def check(lay):
    """Checks 3 to 5b for one building layout (home and every ring 1 house)."""
    tag = lay['key']
    # 3. every model is linked by name and found in the library (not copied into git)
    check_models(lay)

    # 4. the six home rooms, the rooms are inside the house, solid parts do not overlap
    W, D = lay['size']['w'], lay['size']['d']
    def foot(p):  # plan footprint (x1, x2, z1, z2): the box round the piece at its real turn
        c, s = abs(math.cos(p['rot'])), abs(math.sin(p['rot']))
        hw = p['w'] / 2 * c + p['d'] / 2 * s
        hd = p['w'] / 2 * s + p['d'] / 2 * c
        return (p['x'] - hw, p['x'] + hw, p['z'] - hd, p['z'] + hd)
    def overlap(a, b, m=0.02):
        return a[0] < b[1] - m and b[0] < a[1] - m and a[2] < b[3] - m and b[2] < a[3] - m
    furn = [p for p in lay['parts'] if p['group'] == 'fixture' or (p['group'] == 'proj' and not p.get('ghost') and p['y'] < 0.5)]
    walls = [p for p in lay['parts'] if p.get('kind') == 'wall']
    for p in furn:
        f = foot(p)
        assert -W / 2 <= f[0] and f[1] <= W / 2 and -D <= f[2] and f[3] <= 0, ('outside', p['kind'])
        for w in walls:
            assert not overlap(f, foot(w)), ('in a wall', p['kind'], p['x'], p['z'])
    for i, a in enumerate(furn):
        for b in furn[i + 1:]:
            assert not overlap(foot(a), foot(b)), ('overlap', a['kind'], b['kind'])
    # standing props (not flat ones, not on tables or walls) keep clear of furniture too
    stand = [p for p in lay['parts'] if p['group'] == 'prop' and p['y'] == 0 and p['kind'] not in ('rug', 'clothes_pile', 'magazine', 'old_phone', 'paper_scatter')]
    for p in stand:
        r = max(p['w'], p['d']) / 2
        turned = abs(abs(math.sin(p['rot'])) - 1) < 0.05  # a wall piece, turned to its wall: check its box
        for f in furn + walls:
            b = foot(f)
            if turned:
                assert not overlap(foot(p), b, 0.03), ('prop in', p['kind'], f['kind'])
                continue
            assert not (b[0] - r + 0.05 < p['x'] < b[1] + r - 0.05 and b[2] - r + 0.05 < p['z'] < b[3] + r - 0.05), ('prop in', p['kind'], f['kind'])

    # 5. the front door is clear: no part of any furniture or standing prop in the 1.6 m wide,
    # 2 m deep space inside the front door (the start point is in it)
    entry = (-0.8, 0.8, -2.0, 0.0)
    for p in furn + [q for q in lay['parts'] if q['group'] == 'prop' and q['y'] == 0 and q['kind'] not in ('rug',)]:
        assert not overlap(foot(p), entry, 0.0), ('blocks the door', p['kind'])

    # 5b. every room's door gap is clear: no furniture or standing prop within 0.5 m of the gap in the wall to the hall
    for r in lay['rooms']:
        gx = r['area']['x1'] if r['door']['x'] > 0 else r['area']['x2']
        for p in furn + stand:
            b = foot(p)
            dx = max(b[0] - gx, 0, gx - b[1]); dz = max(b[2] - r['door']['z'], 0, r['door']['z'] - b[3])
            assert (dx * dx + dz * dz) ** 0.5 > 0.5, ('blocks a room door', r['label'], p['kind'])



check(lay)
# the checks see a piece's whole box at its real turn, not only its centre (review on PR 79):
# a 2 m sofa with its centre 1.2 m from the door still blocks it, and so does a turned TV
for bad in ({'group': 'fixture', 'kind': 'sofa', 'x': 1.2, 'y': 0, 'z': -1.0, 'rot': 0.0, 'w': 2.0, 'h': 0.8, 'd': 0.9},
            {'group': 'fixture', 'kind': 'tv', 'x': 0.95, 'y': 0, 'z': -1.0, 'rot': 4.712, 'w': 0.3, 'h': 0.8, 'd': 0.6}):
    try:
        check(dict(lay, parts=lay['parts'] + [bad]))
    except AssertionError as e:
        assert 'door' in str(e) or 'in' in str(e), e
    else:
        raise AssertionError(('not caught', bad['kind']))


def check_dna(lay, did, o):
    """A house built from its DNA plan (tools/interiors/dnadress.mjs; test/dnadress.test.js checks
    the layout itself). Here: the same layout through the Python part list."""
    dna = I.load(os.path.join(HERE, 'interiors', 'dna', did + '.json'))
    check_lamps(lay, did)
    names = sorted(r['name'] for f in dna['plan']['floors'] for r in f['rooms'])
    assert sorted(r['label'] for r in lay['rooms']) == names
    check_models(lay)
    def foot(p):
        c, s = abs(math.cos(p['rot'])), abs(math.sin(p['rot']))
        hw, hd = p['w'] / 2 * c + p['d'] / 2 * s, p['w'] / 2 * s + p['d'] / 2 * c
        return (p['x'] - hw, p['x'] + hw, p['z'] - hd, p['z'] + hd)
    def overlap(a, b, m=0.02):
        return a[0] < b[1] - m and b[0] < a[1] - m and a[2] < b[3] - m and b[2] < a[3] - m
    furn = [p for p in lay['parts'] if p['group'] == 'fixture']
    walls = [p for p in lay['parts'] if p['kind'] in ('wall', 'step')]
    for f in furn:  # no piece in a wall (a wall at the height of the piece) or in a step
        for w in walls:
            if w['y'] < f['base'] + f['h'] and w['y'] + w['h'] > f['base'] + 0.01:
                assert not overlap(foot(f), foot(w)), ('in a wall', f['kind'], f['room'])
    for i, a in enumerate(furn):
        for b in furn[i + 1:]:
            stacked = abs(b['y'] - (a['y'] + a['h'])) < 1e-6 or abs(a['y'] - (b['y'] + b['h'])) < 1e-6  # a dryer on the washer
            assert a['base'] != b['base'] or stacked or not overlap(foot(a), foot(b)), ('overlap', a['kind'], b['kind'])
    ex = lay['start']['x']  # the 1.6 x 2 m inside the front door is clear
    for p in [f for f in furn if f['base'] == 0] + [q for q in lay['parts'] if q['group'] == 'prop' and q['y'] == q['base'] == 0 and q['kind'] not in ('rug', 'clothes_pile', 'magazine', 'old_phone', 'paper_scatter', 'mail_pile')]:  # flat things may lie there
        assert not overlap(foot(p), (ex - 0.8, ex + 0.8, -2.0, 0.0), 0.0), ('blocks the door', p['kind'])
    det = I.parts(lay, o, 'detail')
    assert len(det) == len(lay['parts'])
    floor = [p for p in det if p.get('poly')]  # the ground floor: the footprint in Blender x, y
    assert len(floor) == 1 and len(floor[0]['poly']) == len(dna['exterior']['footprint'])
    up = [(p, q) for p, q in zip(lay['parts'], det) if p['group'] == 'fixture' and p['base'] > 0 and p['y'] == p['base']]  # not a dryer on a washer
    assert all(abs(q['loc'][2] - (o[2] + p['base'] + I.FINISH_TOP)) < 1e-6 for p, q in up)  # on the upper floor
    assert len(I.parts(lay, o, 'whitebox')) == len([p for p in lay['parts'] if p['group'] != 'finish'])
    st = lay['start']  # E at the start point goes back out
    pos = I.to_world(o, st['x'], 0, st['z'])
    assert I.door_action(pos, True, None, I.inside_exit(lay, o)) == 'leave'


LAMP_REACH = 8.5  # m from a room corner to its nearest lamp (half the diagonal of 12 x 12 m)


def check_lamps(lay, did):
    """Ceiling lamps: each under its own room's ceiling and over its floor (a lamp over the top
    floor lights no room below it: the 2-floor places were black inside). A big room gets more
    lamps: no corner of a room is more than LAMP_REACH from one of its lamps (one lamp in the
    middle of a 1,200 m2 school gym left it dark)."""
    lamps = I.lamps(lay)
    assert {k for *_, k in lamps} == set(range(len(lay['rooms']))), did  # every room has a lamp
    for x, y, z, m2, k in lamps:
        r, a = lay['rooms'][k], lay['rooms'][k]['area']
        assert r['y'] < y < r['y'] + r['h'], (did, r['label'], y)
        assert min(a['x1'], a['x2']) <= x <= max(a['x1'], a['x2']) and min(a['z1'], a['z2']) <= z <= max(a['z1'], a['z2']), (did, r['label'])
        assert m2 > 0, (did, r['label'])
    for k, r in enumerate(lay['rooms']):
        a = r['area']
        mine = [(x, z) for x, _, z, _, j in lamps if j == k]
        for cx in (a['x1'], a['x2']):
            for cz in (a['z1'], a['z2']):
                near = min(math.hypot(cx - x, cz - z) for x, z in mine)
                assert near <= LAMP_REACH, (did, r['label'], round(near, 1))


def check_place(lay, did, o):
    """A shop, the school, a portable or a civic building from its place DNA plan
    (tools/interiors/placedna.mjs, dnadress.mjs; test/placedna.test.js checks the layout itself).
    Here: the same layout through the Python part list."""
    dna = I.load(os.path.join(HERE, 'interiors', 'places', did + '.json'))
    assert lay['cat'] == dna['use'] and lay['source'] == 'place-dna'
    names = sorted(r['name'] for f in dna['plan']['floors'] for r in f['rooms'])
    assert sorted(r['label'] for r in lay['rooms']) == names
    check_models(lay)
    blocks = [dna['exterior']] + dna['exterior'].get('annexes', [])
    assert len(lay['entries']) == sum(len(b['doors']) for b in blocks) and lay['entries'][0]['kind'] == 'front'
    det = I.parts(lay, o, 'detail')
    assert len(det) == len(lay['parts'])
    floor = [p for p in det if p.get('poly')]  # a ground floor for every block
    assert len(floor) == len(blocks)
    st = lay['start']  # E at the start point goes back out (the front door)
    pos = I.to_world(o, st['x'], 0, st['z'])
    assert I.door_action(pos, True, None, I.inside_exit(lay, o)) == 'leave'
    check_lamps(lay, did)


ids = I.built(HERE)
assert ids[0] == spawn['door'] and len(ids) >= 45, len(ids)  # home + ring 1 (44 houses) + ring 2 batches
n_dna = n_place = 0
for did in ids[1:]:
    hl, hd, _, hst = I.building_files(HERE, did)
    assert hl['key'] == 'b:' + did and hl['door'] == did and hst in I.STAGES
    try:
        if hl.get('source') == 'place-dna':
            n_place += 1
            check_place(hl, did, I.origin(hd, spawn))
            continue
        if hl.get('source') == 'dna':
            n_dna += 1
            check_dna(hl, did, I.origin(hd, spawn))
            continue
        assert [r['label'] for r in hl['rooms']] == ROOMS
        check(hl)
    except AssertionError as e:
        raise AssertionError((did, e.args))
    assert len(I.parts(hl, I.origin(hd, spawn), 'detail')) == len(hl['parts'])

# 6. doors: E at the street door goes in, E at the inside door goes out
street = (door['x'], -door['z'], spawn['z'])
pos, yaw = I.inside_start(lay, o)
ex = I.inside_exit(lay, o)
assert I.door_action((spawn['x'], spawn['y'], spawn['z']), False, street, ex) is None  # 5 m out: too far
assert I.door_action((street[0] - 1.5, street[1], street[2]), False, street, ex) == 'enter'
assert I.door_action(pos, True, street, ex) == 'leave'  # the start point is next to the inside door
assert I.door_action((pos[0], pos[1] + 6, pos[2]), True, street, ex) is None
assert yaw == 0.0
# 7. stream index (design/interiors-pass-plan.md, "Ring 2"): one file per cell lists every built
# door of the cell, nearest first, with the size of its layout file
order = I.load(os.path.join(HERE, 'interiors', 'order.json'))
cell_of = {}
for d in order:
    cell_of.setdefault(d['id'], d['cell'])
cdir = os.path.join(HERE, 'interiors', 'cells')
listed = []
for name in sorted(os.listdir(cdir)):
    idx = I.load(os.path.join(cdir, name))
    assert name == idx['cell'].replace(',', '_') + '.json', name
    want = [i for i in ids if cell_of[i] == idx['cell']]
    assert [e['id'] for e in idx['doors']] == want, (name, 'doors')
    t = {'doors': 0, 'bytes': 0, 'parts': 0}
    for e in idx['doors']:
        f = os.path.join(HERE, 'interiors', e['file'])
        assert os.path.getsize(f) == e['bytes'], (name, e['id'], 'bytes')
        assert len(I.load(f)['parts']) == e['parts'], (name, e['id'], 'parts')
        t['doors'] += 1
        t['bytes'] += e['bytes']
        t['parts'] += e['parts']
    assert all(idx['totals'][k] == v for k, v in t.items()), (name, 'totals')
    listed += want
assert sorted(listed) == sorted(ids), 'a built door is in no cell index'
rings = {}
for d in order:
    if d['id'] in ids and d['id'] not in rings:
        rings[d['id']] = d['ring']
n1 = sum(1 for r in rings.values() if r == 1)
n2 = sum(1 for r in rings.values() if r == 2)
print('interiors ok:', len(lay['parts']), 'home parts, stage', stage, '|', n1, 'ring 1 and', n2, 'ring 2 buildings,',
      n_dna, 'houses from their DNA plans,', n_place, 'shops, school and civic buildings |', len(os.listdir(cdir)), 'cell indexes')
if not os.path.isdir(I.asset_root(HERE)):
    print('NOT CHECKED: model files (no model library at %s)' % I.asset_root(HERE))
