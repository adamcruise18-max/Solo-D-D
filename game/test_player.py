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
assert mouse_delta(0.6, 0.5, 1000, 720) == (100.00000000000001, 0) or abs(mouse_delta(0.6, 0.5, 1000, 720)[0] - 100) < 1e-6
assert mouse_delta(0.95, 0.5, 1280, 720) is None   # cursor far away: window not focused, no spin
print('player move maths ok')
