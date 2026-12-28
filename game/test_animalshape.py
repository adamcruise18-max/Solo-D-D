"""python game/test_animalshape.py : shapes and pictures of the animals (game/animalshape.py)."""
import json
import os
import re

import numpy as np

import animalshape as S

src = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'src', 'data', 'animals.js'), encoding='utf8').read()
kinds = re.findall(r"^  (\w+): \{ name: '", src, re.M)
assert len(kinds) >= 14, kinds
for k in kinds:
    m = S.model(k)
    assert m in S.Q or m in S.B, 'no model for ' + k
    row = next(l for l in src.splitlines() if l.startswith('  %s: { name' % k))
    c = re.search(r'coats: (\d+)', row)
    assert int(c.group(1)) if c else 1 <= len(S.COATS[m]), k
    assert S.stride(k) > 0

for k in S.Q:
    v, f = S.join(S.body_parts(k))
    assert np.isfinite(v).all() and max(max(t) for t in f) < len(v)
    names, w = S.weights(k, v)
    assert np.allclose(w.sum(axis=1), 1)
    H = S.Q[k]['H']
    for pose, i in S.pictures(k):
        q = S.deform(k, v, names, w, pose, i)
        assert abs(q[:, 2].min()) < 1e-6, (k, pose, i)                      # on the ground
        assert q[:, 2].max() < 2.0 * H + .3, (k, pose, i, q[:, 2].max())    # nothing flies off
    head = lambda pose: S.deform(k, v, names, w, pose)[np.argmax(v[:, 1]), 2]
    assert head('graze') < head('stand') < head('look') + H * .1, k
    walk = [S.deform(k, v, names, w, 'walk', i) for i in range(S.STEPS)]
    assert max(np.abs(a - b).max() for a, b in zip(walk, walk[1:])) < H * .5, k     # smooth steps
for k in S.B:
    for pose, i in S.pictures(k):
        for v, f, key in S.bird(k, pose, i):
            assert np.isfinite(v).all() and max(max(t) for t in f) < len(v)

built = {'An_%s%d_%s_%d' % (k, c, p, i) for k in list(S.Q) + list(S.B) for c in range(len(S.COATS[k])) for p, i in S.pictures(k)}
for k in kinds:
    for pose in ('stand', 'look', 'graze', 'growl', 'sit', 'dead', 'walk', 'run', 'fly'):
        for fr in (0, .5, .999):
            for coat in range(6):
                assert S.mesh_name(k, coat, pose, fr) in built, S.mesh_name(k, coat, pose, fr)
land = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'world', 'habitat.json'), encoding='utf8'))
assert all(len(v) == 64 for v in land['cells'].values())
print('animal shapes ok: %d kinds, %d pictures' % (len(kinds), len(built)))
