# Playable home block (design/home-block-plan.md). python game/test_homeblock.py
# The prebuilt buildings (home + ring 1), their interior origins (no two touch), the room under
# the player and the rules room index.
import os, sys
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import homeblock as H
import interiors as I

spawn = I.load(os.path.join(HERE, 'world', 'spawn.json'))
B = H.buildings(HERE)

# 1. home first, then the 44 ring 1 houses; each has a layout and a door
assert B[0]['id'] == spawn['door'] and B[0]['layout']['key'] == 'home', B[0]['id']
assert len({b['id'] for b in B}) == len(B) >= 45, len(B)
G = H.in_game(B)  # home and ring 1 (LL_RINGS unset): more rings may have layouts (ring 2 from PR 98)
assert len(G) == 45 and all(b['ring'] <= 1 for b in G) and H.in_game(B, 9) == B, len(G)
assert all(b['layout']['parts'] and 'x' in b['door'] for b in B)

# 2. box of a layout in the plan frame (x1, z1, x2, z2), from its parts
lay = {'parts': [{'x': 0, 'z': -2, 'w': 4, 'd': 4, 'y': 0, 'h': 2.6}, {'x': 3, 'z': -1, 'w': 2, 'd': 2, 'y': 0, 'h': 1}]}
assert H.box(lay) == (-2, -4, 4, 0), H.box(lay)
assert H.height(lay) == 2.6

# 3. origins: under the door, DEPTH or deeper; two interiors that would touch get other depths
O = H.origins(B, spawn['z'])
for b in B:
    o = O[b['id']]
    assert o[:2] == (b['door']['x'], -b['door']['z']) and o[2] <= spawn['z'] - I.DEPTH, (b['id'], o)


def space(b):
    x1, z1, x2, z2 = H.box(b['layout'])
    o = O[b['id']]
    return (o[0] + x1, o[0] + x2, o[1] - z2, o[1] - z1, o[2], o[2] + H.height(b['layout']))


S = [space(b) for b in B]
for i in range(len(S)):
    for j in range(i + 1, len(S)):
        a, c = S[i], S[j]
        touch = all(a[2 * k] < c[2 * k + 1] + H.GAP and c[2 * k] < a[2 * k + 1] + H.GAP for k in range(3))
        assert not touch, (B[i]['id'], B[j]['id'])
two = [{'id': 'a', 'door': {'x': 0, 'z': 0}, 'layout': lay}, {'id': 'b', 'door': {'x': 1, 'z': 0}, 'layout': lay}]
o2 = H.origins(two, 0.0)
assert o2['a'][2] == -I.DEPTH and o2['b'][2] < o2['a'][2] - 2.6, o2
far = [two[0], dict(two[1], door={'x': 50, 'z': 0})]
assert H.origins(far, 0.0)['b'][2] == -I.DEPTH, 'apart: same depth'

# 4. the room under the player (Blender x, y and feet z), floors apart
rooms = {'rooms': [
    {'label': 'kitchen', 'floor': 0, 'y': 0, 'h': 2.4, 'area': {'x1': -4, 'x2': 0, 'z1': -4, 'z2': 0}},
    {'label': 'bedroom', 'floor': 1, 'y': 2.7, 'h': 2.4, 'area': {'x1': -4, 'x2': 0, 'z1': -4, 'z2': 0}},
    {'area': {'x1': 0, 'x2': 4, 'z1': -4, 'z2': 0}}]}
o = (10.0, 20.0, -50.0)
assert H.room_at(rooms, o, 8.0, 22.0, -50.0)[1]['label'] == 'kitchen'
assert H.room_at(rooms, o, 8.0, 22.0, -47.3)[1]['label'] == 'bedroom'
assert H.room_at(rooms, o, 12.0, 22.0, -50.0)[0] == 2, 'a room with no y or h: the ground floor'
assert H.room_at(rooms, o, 8.0, 19.0, -50.0) is None, 'in front of the door: no room'

# 5. rules room index: by label in the house's rules list, else by place when there are no labels
R = ['kitchen', 'living room', 'bedroom']
assert H.rules_index(rooms['rooms'][1], 1, R) == 2
assert H.rules_index(rooms['rooms'][2], 2, R) == 2
assert H.rules_index({'label': 'attic'}, 0, R) is None
assert H.rules_index({}, 5, R) is None

# 6. every rules room (house DNA search_rooms) has a layout room; halls and stairs need none
for b in B[1:]:
    p = os.path.join(HERE, 'interiors', 'dna', b['id'] + '.json')  # houses; places/: shops, school, civic
    dna = I.load(p if os.path.exists(p) else os.path.join(HERE, 'interiors', 'places', b['id'] + '.json'))
    got = {H.rules_index(r, i, dna['search_rooms']) for i, r in enumerate(b['layout']['rooms'])}
    assert got - {None} == set(range(len(dna['search_rooms']))), b['id']

# 7. plug-ins: a missing module is skipped; a module that fails is turned off after one error
calls = []
P = H.Plugins(('no_such_module_xyz',))
P.call('frame', 1)
assert P.mods == {}
class Bad:
    def frame(self, *a):
        calls.append(a); raise RuntimeError('x')
P.mods['bad'] = Bad()
P.call('frame', 1); P.call('frame', 2)
assert calls == [(1,)] and 'bad' not in P.mods
class Sky:
    def frame(self, *a): return {'sun': a}
class Look:
    def frame(self, *a): calls.append(a)
P.mods = {'sky': Sky(), 'look': Look()}
P.frame('sc', 'v', None)
assert calls[-1] == ('sc', 'v', None, {'sun': ('sc', 'v', None)}), calls[-1]
del P.mods['sky']; P.frame('sc', 'v', 'd1')
assert calls[-1] == ('sc', 'v', 'd1', None)
# 8. objects of each inside, by name (build_interior: '<key>_<i>_<kind>[_<j>]', lights
#    'Interior <key>_light<i>'); other objects belong to no inside
keys = {'home', 'b:01d9d57fc1db'}
assert H.group_of('b:01d9d57fc1db_012_sofa_0', keys) == 'b:01d9d57fc1db'
assert H.group_of('home_003_wall', keys) == 'home'
assert H.group_of('Interior home_light4', keys) == 'home'
assert H.group_of('Interior b:01d9d57fc1db_light0', keys) == 'b:01d9d57fc1db'
assert H.group_of('ground_0_0', keys) is None and H.group_of('Player', keys) is None
assert H.group_of('b:ffff_001_wall', keys) is None

# 9. the search prompt for the room under the player: (text, rules index or None)
rs = {'rooms': ['kitchen', 'living room', 'bedroom'], 'done': [0]}
assert H.search_prompt(rooms, o, (8.0, 22.0, -47.3), rs) == ('E  Search the bedroom', 2)
assert H.search_prompt(rooms, o, (8.0, 22.0, -50.0), rs) == ('The kitchen is searched', None)
assert H.search_prompt(rooms, o, (8.0, 19.0, -50.0), rs) == (None, None)
assert H.search_prompt(rooms, o, (8.0, 22.0, -50.0), None) == (None, None), 'home: no search'
# 10. LL_PLUGINS picks the plug-ins (speed tests): 'none' loads none
os.environ['LL_PLUGINS'] = 'none'
assert H.Plugins().mods == {}
os.environ['LL_PLUGINS'] = 'no_such_module_xyz'
assert H.Plugins().mods == {}
del os.environ['LL_PLUGINS']
print('home block ok:', len(B), 'buildings,', len({o[2] for o in O.values()}), 'depths')
