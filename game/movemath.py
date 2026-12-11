"""Move maths for the first-person walk (game/README.md). Pure Python, no UPBGE: tested by
game/test_player.py and used by game/player.py."""
import math

WALK, RUN = 1.4, 3.5          # metres per second
PITCH_MAX = math.radians(85)  # look up / down limit
SENS = 0.0025                 # radians per pixel of mouse move


def move_vector(yaw, fwd, back, left, right, run=False):
    """World (x, y) velocity in m/s from the keys and the view yaw (radians; yaw 0 looks +Y)."""
    f = (1 if fwd else 0) - (1 if back else 0)
    s = (1 if right else 0) - (1 if left else 0)
    if f == 0 and s == 0:
        return (0.0, 0.0)
    n = math.hypot(f, s)
    f, s = f / n, s / n
    speed = RUN if run else WALK
    # forward = (-sin yaw, cos yaw); right = (cos yaw, sin yaw)
    x = (-math.sin(yaw) * f + math.cos(yaw) * s) * speed
    y = (math.cos(yaw) * f + math.sin(yaw) * s) * speed
    return (x, y)


def look(yaw, pitch, dx, dy):
    """New (yaw, pitch) after a mouse move of dx, dy pixels (dy down = look down)."""
    yaw -= dx * SENS
    pitch = max(-PITCH_MAX, min(PITCH_MAX, pitch - dy * SENS))
    return yaw, pitch
