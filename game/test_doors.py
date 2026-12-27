# Door finder test (game/README.md, "Doors and rooms"). Pure Python.
#   python game/test_doors.py
import math, os, sys, json
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from doors import door_ahead, outside_spot, prompt, REACH

# a door at the origin, facing +Y (outward normal), so the player outside stands at y > 0
D = [{'id': 'a', 'x': 0.0, 'y': 0.0, 'nx': 0.0, 'ny': 1.0, 'kind': 0},
     {'id': 'b', 'x': 6.0, 'y': 0.0, 'nx': 0.0, 'ny': 1.0, 'kind': 0}]
look_down_y = math.pi  # yaw pi looks -Y (yaw 0 looks +Y)
assert door_ahead(D, 0.2, 1.5, look_down_y)['id'] == 'a'
assert door_ahead(D, 0.2, 1.5, 0.0) is None, 'looking away'
assert door_ahead(D, 0.2, -1.0, 0.0) is None, 'inside the wall side'
assert door_ahead(D, 0.0, REACH + 0.5, look_down_y) is None, 'too far'
assert door_ahead(D, 5.5, 1.2, look_down_y)['id'] == 'b', 'nearest'
x, y, yaw = outside_spot(D[0])
assert abs(x) < 1e-9 and abs(y - 1.5) < 1e-9 and abs(math.sin(yaw)) < 1e-9 and math.cos(yaw) > 0, (x, y, yaw)
assert prompt({'kind': 0}, home=False, visited=False).startswith('E  Go into the house')
assert prompt({'kind': 0}, home=True, visited=False) == 'E  Go inside your home'
assert prompt({'kind': 0}, home=False, visited=True).startswith('E  Go back into the house')
assert prompt({'kind': 2, 'place': 'x'}, home=False, visited=False).startswith('Locked')
# the real door list: home door is there, all doors in the 9 cells
dd = json.load(open(os.path.join(HERE, 'world', 'doors.json')))
sp = json.load(open(os.path.join(HERE, 'world', 'spawn.json')))
assert any(d['id'] == sp['door'] for d in dd), 'home door in doors.json'
assert 300 < len(dd) < 1000 and all(abs(d['x']) < 520 and abs(d['y']) < 520 for d in dd)
assert door_ahead(dd, sp['x'], sp['y'], math.radians(sp['yaw_deg']), reach=6)['id'] == sp['door'], 'spawn looks at the home door'
# house DNA rooms (ENGINE.md, "House rooms from the house DNA")
import tempfile
from doors import dna_rooms
with tempfile.TemporaryDirectory() as tmp:
    with open(os.path.join(tmp, 'd1.json'), 'w') as f:
        json.dump({'id': 'd1', 'search_rooms': ['kitchen', 'bedroom', 'bathroom']}, f)
    with open(os.path.join(tmp, 'bad.json'), 'w') as f:
        f.write('{not json')
    assert dna_rooms(tmp, 'd1') == ['kitchen', 'bedroom', 'bathroom']
    assert dna_rooms(tmp, 'none') is None and dna_rooms(tmp, 'bad') is None
    assert dna_rooms(tmp, '../d1') is None, 'door ids are plain names'
    other = os.path.join(tmp, 'places'); os.makedirs(other)
    with open(os.path.join(other, 's1.json'), 'w') as f:
        json.dump({'id': 's1', 'search_rooms': ['sales floor', 'stock room', 'office']}, f)
    assert dna_rooms((tmp, other), 's1') == ['sales floor', 'stock room', 'office'], 'second folder (places)'
    assert dna_rooms((tmp, other), 'd1') == ['kitchen', 'bedroom', 'bathroom']
print('doors ok:', len(dd), 'doors')

# QA: "E Go outside" in a prebuilt inside needs the exit in view, not only near
from doors import looks_at
assert looks_at(0, 0, 0.0, 0, 2), 'yaw 0 looks +Y at a point ahead'
assert not looks_at(0, 0, math.pi, 0, 2), 'back to it'
assert not looks_at(0, 0, math.pi / 2, 0, 2), 'side on (90 degrees)'
assert looks_at(0, 0, 0.0, 0, 0.01), 'standing on it: yes'
print('looks_at ok')
