"""Tests of the sound maths and files (design/sound.md). Run: python game/test_sound.py"""
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import random
import interiors as I
import soundmath as S


def walk(st, metres, seconds, ground=True, tick=1 / 60):
    """Steps heard while the player moves in a straight line."""
    n = max(1, round(seconds / tick))
    return [k for k in (st.move(metres / n, tick, ground) for _ in range(n)) if k]


# 1. steps: about one for each 0.75 m of walk, fewer for each metre of run, none when you stand
st = S.Steps()
w = walk(st, 14.0, 10.0)
assert 17 <= len(w) <= 20 and set(w) == {'walk'}, w
r = walk(S.Steps(), 35.0, 10.0)
assert 26 <= len(r) <= 30 and set(r) == {'run'}, len(r)
assert walk(S.Steps(), 0.0, 5.0) == []
# the first step comes soon after you start
assert walk(S.Steps(), 0.4, 0.3) == ['walk']
# tiny taps on the key: no burst of steps
st = S.Steps()
assert sum(len(walk(st, 0.05, 0.05)) + len(walk(st, 0, 0.5)) for _ in range(5)) <= 1

# 2. in the air: no step; one 'land' when the ground comes back after a real fall
st = S.Steps()
assert walk(st, 1.0, 0.5, ground=False) == []
assert st.move(0.0, 1 / 60, True) == 'land'
st = S.Steps()
st.move(0.02, 1 / 60, True); st.move(0.02, 1 / 60, False)
assert st.move(0.0, 1 / 60, True) != 'land'   # one tick in the air (a stair) is not a jump

# 3. a jump of the position (door, load) is not a walk
assert S.Steps().move(40.0, 1 / 60, True) is None

# 4. ground materials (game/build_yard.py ground_mat: 'yard_<key>') and snow
for mat, want in (('yard_grass_winter', 'grass'), ('yard_asphalt_road', 'concrete'), ('yard_concrete_sidewalk', 'concrete'),
                  ('yard_bark_mulch', 'grass'), ('yard_dirt_mud', 'grass'), ('yard_gravel', 'concrete'), ('yard_deck_wood', 'wood'),
                  (None, 'concrete'), ('strange', 'concrete')):
    assert S.ground_surface(mat, 0.0) == want, (mat, S.ground_surface(mat, 0.0))
assert S.ground_surface('yard_asphalt_road', 0.8) == 'snow'

# 5. floor of a real house: the finish under the player; no layout = wood
lay = I.load(os.path.join(HERE, 'interiors', 'home.json'))
o = (100.0, 200.0, -50.0)
seen = set()
for p in lay['parts']:
    if p['kind'] == 'floor' and p.get('group') == 'finish':
        pos = I.to_world(o, p['x'], p['y'], p['z'])
        assert S.floor_surface(lay, o, pos) == S.FLOOR[p['finish']], p
        seen.add(p['finish'])
assert {'kitchen', 'bedroom', 'hall'} <= seen
assert S.floor_surface(None, None, (0, 0, 0)) == 'wood'

# 6. loops: silence of rain on a clear day, more for heavy rain; inside only the roof and low wind
view = lambda t, wind=5: {'weather': {'type': t, 'wind': wind}}
clear, rain, heavy = (S.levels(view(t), False) for t in ('clear', 'rain', 'heavy_rain'))
assert set(clear) == set(S.LOOPS)
assert clear['rain'] == clear['rain_heavy'] == clear['rain_roof'] == clear['room'] == 0
assert rain['rain'] > 0 and heavy['rain_heavy'] > rain['rain_heavy']
inn = S.levels(view('heavy_rain'), True)
assert inn['rain'] == inn['rain_heavy'] == 0 and inn['rain_roof'] > 0 and inn['room'] > 0
assert S.levels(view('snow'), False)['rain'] == 0
# wind grows with the speed, and is never fully silent outside
a, b = S.levels(view('clear', 2), False), S.levels(view('windstorm', 50), False)
assert 0 < a['wind'] < b['wind'] <= 1 and b['wind_strong'] > a['wind_strong'] == 0
assert S.levels(view('windstorm', 50), True)['wind_strong'] == 0
# every weather, also an unknown one or none
for t in list(S.sm.LOOKS) + ['new_weather']:
    for i in (False, True):
        assert all(0 <= v <= 1 for v in S.levels(view(t, 60), i).values())
S.levels({'weather': None}, False)

# 6b. a fire: only at home, loud in the living room, soft in the other rooms, silent when it is out
fire = lambda h, kind='home': {**view('clear'), 'fire': h, 'location': {'kind': kind}}
near, far = S.levels(fire(2), True, 'living room')['fire'], S.levels(fire(2), True, 'kitchen')['fire']
assert near > far > 0
assert S.levels(fire(2), True, None)['fire'] > 0
for v, i in ((fire(0), True), (fire(2, 'house'), True), (fire(2, 'street'), False), (view('clear'), True)):
    assert S.levels(v, i, 'living room')['fire'] == 0

# 6c. home actions: each id of interiors/home_actions.json has a sound that exists,
# or is in the list of actions with no sound yet
import homeacts
ids = {a for v in homeacts.load().values() for a in v}
assert not S.SILENT & set(S.EVENTS)
for a in sorted(ids - S.SILENT):
    kinds = S.sounds_for(a, False)
    assert kinds and all(k in S.SHOTS and k in S.GAIN and t >= 0 for t, k in kinds), a
kinds = lambda *a: [k for _t, k in S.sounds_for(*a)]
assert 'match' in kinds('add_wood', False) and 'match' not in kinds('add_wood', True)   # a fire that burns needs no match
assert kinds('locked', False) == ['door_locked'] and S.sounds_for('no_such_action', False) == []

# 6d. sleep: the loops go down and come back
assert S.dip(0.0) == S.dip(99.0) == 1.0 and S.dip(S.SLEEP_S / 2) < 0.2
assert all(0 < S.dip(t / 10) <= 1 for t in range(60))

# 7. fades: weather slow, door fast, no jump past the goal
assert S.fade(0.0, 1.0, 1 / 60, False) < 0.02
assert S.fade(0.0, 1.0, 0.5, True) > 0.8
assert S.fade(0.2, 1.0, 100.0, False) == 1.0 and S.fade(0.5, 0.5, 0.1, False) == 0.5

# 8. variations: never the same one twice in a row
pick = S.Pick(random.Random(1))
last = None
for _ in range(200):
    n = pick('step_wood', 5)
    assert 0 <= n < 5 and n != last
    last = n
assert pick('one', 1) == 0 and pick('one', 1) == 0

# 9. every file that the code can play is there, small, and has its source in LICENSE.md
with open(os.path.join(HERE, 'sounds', 'LICENSE.md'), encoding='utf8') as f:
    lic = f.read()
names = S.files()
assert len(names) == len(set(names)) > 30
total = 0
for n in names:
    p = os.path.join(HERE, 'sounds', n + '.ogg')
    assert os.path.exists(p), p
    with open(p, 'rb') as f:
        assert f.read(4) == b'OggS', p
    total += os.path.getsize(p)
    assert '`%s`' % n in lic, n + ' is not in LICENSE.md'
assert set(os.listdir(os.path.join(HERE, 'sounds'))) == {n + '.ogg' for n in names} | {'LICENSE.md'}
assert total < 3_000_000, total
print('sound: ok (%d files, %d kB)' % (len(names), total // 1000))
