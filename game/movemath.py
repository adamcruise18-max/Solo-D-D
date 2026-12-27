"""Move maths for the first-person walk (game/README.md). Pure Python, no UPBGE: tested by
game/test_player.py and used by game/player.py."""
import math

WALK, RUN = 1.4, 3.5          # metres per second
PITCH_MAX = math.radians(85)  # look up / down limit
CAPSULE_HALF = 0.9            # the player capsule is 1.8 m high
SPAWN_CLEAR = 0.05            # start this far above the ground (the mesh can be a few cm above the DEM)


def capsule_centre(ground_z):
    """Height of the capsule centre for a player who stands on ground_z."""
    return ground_z + CAPSULE_HALF + SPAWN_CLEAR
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


FAR = 0.2  # a cursor further than this from the centre (part of the window) is not a mouse move


def mouse_delta(px, py, width, height):
    """Whole pixels moved since the cursor was put at pixel (width // 2, height // 2), or None
    when the cursor is far from the centre (window not focused, or the re-centre has not taken
    effect yet). UPBGE reads the position as pixel / size, so in an odd-sized window the centre
    is not 0.5: subtract the real centre pixel, or the view drifts (half a pixel each frame)."""
    if abs(px - 0.5) > FAR or abs(py - 0.5) > FAR:
        return None
    return round(px * width - width // 2), round(py * height - height // 2)


REST_BELOW = 0.3   # m/s: slower than this on average is standing (rest)


def activity(metres, seconds, inside=False):
    """Clock mode for the rules (src/engine/tick.js) from the metres walked in `seconds`:
    'rest', 'walk' ('work' inside: the same effort, but no street weather) or 'heavy' (run)."""
    if seconds <= 0:
        return 'rest'
    v = metres / seconds
    if v < REST_BELOW:
        return 'rest'
    if v > (WALK + RUN) / 2:
        return 'heavy'
    return 'work' if inside else 'walk'
