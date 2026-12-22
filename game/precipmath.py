"""Numbers of the rain and snow (design/sky.md). Pure Python, tested by game/test_sky.py."""
import math

MAX_TILT = math.radians(40)
MPH = 0.44704


def fall(wind_mph, speed):
    """Speed vector (m/s) of drops that fall at `speed` in a wind to the north-east. Drops near the
    ground get about half of the wind."""
    side = min(max(wind_mph, 0) * MPH * 0.5, speed * math.tan(MAX_TILT))
    if side == 0:
        return (0, 0, -speed)
    return (side * math.sqrt(0.5), side * math.sqrt(0.5), -speed)


def block(eye, fell, size):
    """Middle of the drop mesh (in the frame that is turned to the fall, z against it): the place on
    the grid of blocks nearest to the eye, when the drops fell `fell` metres. The mesh repeats
    each `size` metres, so a step of one block does not show."""
    x, y, z = eye
    down = -(fell % size)
    return (round(x / size) * size, round(y / size) * size, round((z - down) / size) * size + down)
