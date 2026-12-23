# Soft or stiff: one row for each asset (design/object-physics.md). python game/test_physkinds.py
import json, os
HERE = os.path.dirname(os.path.abspath(__file__))
K = json.load(open(os.path.join(HERE, 'physics_kinds.json'), encoding='utf8'))
A = K['assets']
assert len(A) >= 160
for n, r in A.items():
    assert r['kind'] in ('stiff', 'soft', 'limp', 'hung', 'fixed'), n
    if r['kind'] == 'fixed':
        continue
    assert 0.04 <= r['kg'] <= 100, (n, r)
    if r['kind'] == 'stiff':
        assert r['mat'] in K['materials'], n
    else:
        assert 0 < r.get('shape', K['shape'][r['kind']]) <= 1, n
# Adam 2026-12-23: cloth is soft; wood and metal are stiff
assert all(A['items/' + n]['kind'] in ('soft', 'limp') for n in ('blanket', 'tarp', 'sleeping_bag', 'winter_coat', 'wool_socks'))
assert all(A['items/' + n]['kind'] == 'stiff' for n in ('pry_bar', 'firewood', 'cooking_pot', 'pipe_fittings', 'canned_food'))
# when the asset folder is here, each model has a row
d = os.environ.get('LL_ASSETS', '/mnt/project-files/blender')
if os.path.isdir(os.path.join(d, 'items')):
    have = {g + '/' + f[:-4] for g in ('items', 'props', 'fixtures') for f in os.listdir(os.path.join(d, g)) if f.endswith('.glb')}
    assert have <= set(A), sorted(have - set(A))
print('physics kinds ok: %d assets' % len(A))
