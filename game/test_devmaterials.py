# Dev room material checks (game/README.md "Dev room"). python game/test_devmaterials.py
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from devmaterials import check, plate, LIGHTS, LIGHT_KEYS

full = {'color': True, 'rough': True, 'metal': True, 'normal': True, 'ao': True, 'emit': False,
        'alpha': False, 'sizes': [(1024, 1024), (1024, 1024)]}
flat = {'color': False, 'rough': False, 'metal': False, 'normal': False, 'ao': False, 'emit': False,
        'alpha': False, 'sizes': []}
r = check([full], uv=True)
assert r['channels'] == ['C', 'R', 'M', 'N', 'AO'] and r['max_px'] == 1024 and r['flags'] == []
r = check([flat], uv=True)
assert r['channels'] == [] and 'flat colour (no textures)' in r['flags']
r = check([full, flat], uv=False)
assert 'no UVs' in r['flags'] and 'flat colour on 1 of 2 parts' in r['flags']
assert 'no normal map' not in r['flags']
r = check([dict(full, normal=False)], uv=True)
assert 'no normal map' in r['flags']
r = check([dict(full, sizes=[(4096, 4096)])], uv=True)
assert 'texture over 2048 px' in r['flags']
assert plate(check([full], uv=True)) == 'C R M N AO\n1024 px\nok'
assert plate(check([flat], uv=True)) == 'flat\nno textures\nflat'
assert plate(check([dict(full, normal=False), flat], uv=False)) == 'C R M AO\n1024 px\nflat 1/2, no N, no UV'
# light presets for checks under different light (keys 1 to 5)
assert set(LIGHTS) == {'sun', 'overcast', 'sunset', 'night', 'interior'} and len(LIGHT_KEYS) == 5
assert all(0 <= c <= 1 for p in LIGHTS.values() for c in p['sun_color'] + p['sky'])
# an asset with meshes but no usable material is a problem, not 'ok'
r = check([], uv=True)
assert r['flags'] == ['no material'] and plate(r) == 'flat\nno textures\nno mat'


# texture search: through links, and inside node groups (to the group's output only)
class N:
    def __init__(self, type, *froms, tree=None):
        self.type = type
        self.inputs = [I(f) for f in froms]
        self.node_tree = tree


class I:
    def __init__(self, f):
        self.links = [L(f)] if f else []


class L:
    def __init__(self, f):
        self.from_node = f


class T:
    def __init__(self, *nodes):
        self.nodes = list(nodes)


from devmaterials import feeds_texture
img = N('TEX_IMAGE')
assert feeds_texture([N('NORMAL_MAP', N('SEPARATE_COLOR', img))])
assert not feeds_texture([N('VERTEX_COLOR')]) and not feeds_texture([])
assert not feeds_texture([N('MIX', N('VERTEX_COLOR', img))])   # vertex colour stops the search
grp = N('GROUP', tree=T(N('GROUP_OUTPUT', N('MIX', img))))
assert feeds_texture([grp])                                     # texture inside a node group
loose = N('GROUP', tree=T(N('GROUP_OUTPUT', N('RGB')), N('TEX_IMAGE')))
assert not feeds_texture([loose])                               # a texture that feeds nothing
assert feeds_texture([N('GROUP', img, tree=T(N('GROUP_OUTPUT', N('GROUP_INPUT'))))])  # passed in
# the sun turns with the preset: low sun at sunset gives long shadows (x rotation near 90 deg)
import math
from devmaterials import sun_rotation
assert abs(sun_rotation('sunset')[0] - math.radians(82)) < 1e-9
assert sun_rotation('sun')[0] < sun_rotation('sunset')[0]
assert len({sun_rotation(n) for n in ('sun', 'overcast', 'sunset')}) == 3
# sunset light comes from another side (shadows point another way), not only lower
assert abs(sun_rotation('sunset')[2] - sun_rotation('sun')[2]) >= math.radians(60)
print('dev room material checks ok')
