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
print('dev room material checks ok')
