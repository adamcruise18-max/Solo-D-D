# How much wear each thing gets (design/wear-rules.md). python game/test_wear.py
import json, os
import wear as W
HERE = os.path.dirname(os.path.abspath(__file__))
R = json.load(open(os.path.join(HERE, 'wear_rules.json'), encoding='utf8'))
KINDS = json.load(open(os.path.join(HERE, 'physics_kinds.json'), encoding='utf8'))['assets']
IDS = ['a%d' % i for i in range(60)]

# every asset has a row with a known material and use
assert set(R['assets']) == set(KINDS), set(R['assets']) ^ set(KINDS)
for n, (mat, use) in R['assets'].items():
    assert mat in R['materials'] and use in R['uses'], n

for n in R['assets']:
    for place in R['places']:
        last = 0
        for months in (0, 3, 12, 60):
            w = W.wear(n, 'x', place=place, months=months)
            assert 0 <= w <= 1 and w >= last, (n, place, months)     # time only adds wear
            last = w
    assert W.wear(n, 'x', condition=0.1) <= W.wear(n, 'x', condition=0.9), n   # care helps
    assert W.wear(n, 'x') == W.wear(n, 'x')

# three months alone never make a new thing worse than light
for n, (mat, use) in R['assets'].items():
    if use != 'junk':
        for i in IDS:
            assert W.level(W.wear(n, i, place='outside', months=3, shop=True)) in ('clean', 'light') or mat == 'paper', (n, i)
for i in IDS:
    assert W.wear('items/canned_food', i, condition=1, place='outside', months=600) <= 0.45          # labels stay readable
    assert W.level(W.wear('items/canned_food', i, months=3)) == 'clean'
    assert W.level(W.wear('items/broken_bike', i, months=3)) in ('medium', 'heavy')
    assert W.level(W.wear('items/pry_bar', i, shop=True, months=3)) == 'clean'   # new in the shop
    assert W.level(W.wear('items/broken_bike', i, shop=True)) != 'clean'         # junk stays junk
assert len({W.wear('items/pry_bar', i) for i in IDS}) > 40                       # not all the same

# only steel rusts
assert W.mark('items/pry_bar') == 'rust' and W.mark('items/knife') == 'dirt' and W.mark('items/blanket') == 'dirt'
assert [m for m, v in R['materials'].items() if v['mark'] == 'rust'] == ['metal']

# white goods in a kept-up home are not rusty (seen in the game: rust on a washer looked wrong)
assert all(W.mark('fixtures/' + n) == 'dirt' for n in ('fridge', 'washer', 'dryer', 'rack'))

# places
assert W.place_of('room', 0.3) == 'dry' and W.place_of('room', 0.9) == 'damp'
assert W.place_of('garage', 0.1) == 'damp' and W.place_of('yard', 0.1) == 'outside' and W.place_of('box', 0.9) == 'closed'

# a piece placed in a building: the room gives the place, the time is the start of the game
a = W.placed('props/chair', 'k', 'bedroom', 0.3)
assert a == W.wear('props/chair', 'k', 0.3, 'dry', R['start_months'])
assert W.placed('props/chair', 'k', 'garage', 0.3) == W.wear('props/chair', 'k', 0.3, 'damp', R['start_months']) > a
assert W.placed('props/no_such_model', 'k', None) == 0      # a new model with no row looks new, the build goes on

# how much of the surface the marks cover, and the levels of the doc
cover = [W.cover(x / 100) for x in range(101)]
assert cover[0] == 0 and cover == sorted(cover) and cover[-1] == R['cover']['most']
assert [round(W.cover(x) * 100) for x in (0.12, 0.35, 0.65)] == [2, 13, 38]
assert [W.level(x) for x in (0, 0.12, 0.35, 0.65, 1)] == ['clean', 'light', 'medium', 'heavy', 'heavy']
# buildings: painted metal follows the weathering of the Texture DNA
assert W.building(0) == 0 and W.building(1) == R['building_metal']
print('wear rules ok: %d assets' % len(R['assets']))
