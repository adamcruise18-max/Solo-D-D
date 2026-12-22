"""Inside textures (design/interiors-pass-plan.md, "Inside textures"): the pure part of
game/inside_look.py. Run: python game/test_inside_look.py"""
import json
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import inside_look as L  # noqa: E402

SETS = json.load(open(os.path.join(HERE, '..', 'tools', 'interiors', 'sets.json')))
FIN = L.finishes()
MANIFEST = json.load(open(os.path.join(HERE, '..', 'art', 'textures', 'manifest.json')))
KNOWN = {f"{s['key']}/{s['assetId']}" for s in MANIFEST['sets']}


def part(group, kind, color, **kw):
    return dict(group=group, kind=kind, color=color, room='x', **kw)


# every floor finish key of the layouts has a texture, and every set is in the library list
for key, color in SETS['finish']['floor'].items():
    if key.startswith('_'):
        continue
    s = L.surface_for(part('finish', 'floor', color, finish=key))
    assert s and (s.get('set') in KNOWN or s.get('proc') in L.PROCS), (key, s)
    assert s['tint'] == L.to_srgb(color), key  # the layout colour stays the tint
    # an older layout without the key: the colour finds it
    assert L.surface_for(part('finish', 'floor', color)) == s, key
for k in ('wall', 'ceiling', 'step'):
    s = L.surface_for(part('shell', k, SETS['finish'].get(k, [0.5, 0.5, 0.5])))
    assert s and (s.get('set') in KNOWN or s.get('proc') in L.PROCS), (k, s)
# what is not a surface keeps its plain colour
for p in (part('shell', 'glass', [0.6, 0.7, 0.8]), part('shell', 'door', [0.4, 0.3, 0.2]),
          part('fixture', 'bed', [0.5, 0.5, 0.5]), part('finish', 'floor', [0.123, 0.456, 0.789])):
    assert L.surface_for(p) is None, p
# kinds of floor: wood in the living room, carpet in bedrooms, tile in bathrooms, concrete in garages
F = SETS['finish']['floor']
assert 'Planks' in L.surface_for(part('finish', 'floor', F['living room'], finish='living room'))['set']
assert L.surface_for(part('finish', 'floor', F['bedroom'], finish='bedroom'))['proc'] == 'carpet'
assert L.surface_for(part('finish', 'floor', F['bathroom'], finish='bathroom'))['proc'] == 'tile'
assert 'Concrete' in L.surface_for(part('finish', 'floor', F['garage'], finish='garage'))['set']
# sRGB round trip of the tint (layout colours are linear)
assert all(abs(a - b) < 1e-3 for a, b in zip(L.to_lin(L.to_srgb((0.2, 0.5, 0.9))), (0.2, 0.5, 0.9)))
# the layouts carry the finish key on their floor parts
for name in ('home.json',):
    lay = json.load(open(os.path.join(HERE, 'interiors', name)))
    floors = [p for p in lay['parts'] if p['group'] == 'finish' and p['kind'] == 'floor']
    assert floors and all(p.get('finish') in SETS['finish']['floor'] for p in floors), name
hs = os.path.join(HERE, 'interiors', 'houses')
some = sorted(os.listdir(hs))[:20]
for name in some:
    lay = json.load(open(os.path.join(hs, name)))
    floors = [p for p in lay['parts'] if p['group'] == 'finish' and p['kind'] == 'floor']
    assert all(p.get('finish') in SETS['finish']['floor'] for p in floors), name
print('inside look ok:', len(F), 'floor finishes,', len(some), 'house files checked')
