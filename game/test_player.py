# First-person move maths (game/README.md). python game/test_player.py
import math, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from movemath import move_vector, look, mouse_delta, WALK, RUN, PITCH_MAX

close = lambda a, b: all(abs(p - q) < 1e-9 for p, q in zip(a, b))
assert close(move_vector(0, True, False, False, False), (0, WALK))           # yaw 0: W goes +Y
assert close(move_vector(0, False, False, False, True), (WALK, 0))           # D goes +X
assert close(move_vector(math.pi / 2, True, False, False, False), (-WALK, 0))  # turned left 90: W goes -X
assert close(move_vector(0, True, False, False, False, run=True), (0, RUN))
x, y = move_vector(0, True, False, False, True)
assert abs(math.hypot(x, y) - WALK) < 1e-9                                   # diagonal is not faster
assert move_vector(0, True, True, True, True) == (0.0, 0.0)
yaw, pitch = look(0, 0, 100, 0); assert yaw < 0 and pitch == 0               # mouse right turns right
yaw, pitch = look(0, 0, 0, 1e6); assert pitch == -PITCH_MAX                  # pitch is limited
assert mouse_delta(0.5, 0.5, 1280, 720) == (0, 0)
assert mouse_delta(0.6, 0.5, 1000, 720) == (100, 0)
assert mouse_delta(0.95, 0.5, 1280, 720) is None   # cursor far away: window not focused, no spin
# odd window sizes: the cursor rests at pixel W//2, H//2, read as (W//2)/W. No drift.
for w, h in ((1296, 759), (1281, 721), (1919, 1079)):
    assert mouse_delta((w // 2) / w, (h // 2) / h, w, h) == (0, 0), (w, h)
    assert mouse_delta((w // 2 + 3) / w, (h // 2 - 2) / h, w, h) == (3, -2), (w, h)
print('player move maths ok')

# spawn: the capsule stands on the ground (game/README.md, "Small fixes before doors")
import json
from movemath import capsule_centre, CAPSULE_HALF
sp = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'world', 'spawn.json')))
assert abs(sp['z'] - 0.41) < 0.1, 'spawn z is the ground height under the spawn point (0.39-0.42 m)'
assert 0 < capsule_centre(sp['z']) - CAPSULE_HALF - sp['z'] <= 0.05
print('spawn on the ground')


# QA B4: the clock gets what the player did (rest, walk, run) from the metres moved
from movemath import activity
assert activity(0.0, 5.0) == 'rest' and activity(1.0, 0.0) == 'rest'
assert activity(1.0, 5.0) == 'rest', 'a small step is still rest'
assert activity(7.0, 5.0) == 'walk', '1.4 m/s'
assert activity(17.5, 5.0) == 'heavy', '3.5 m/s run'
assert activity(7.0, 5.0, inside=True) == 'work', 'inside: effort, but no street weather'
assert activity(17.5, 5.0, inside=True) == 'heavy'
print('activity ok')
