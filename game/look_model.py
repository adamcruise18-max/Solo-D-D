"""Numbers of the render look (design/render-look.md). Pure Python, no UPBGE: tested by
game/test_look.py and used by game/look.py."""
import math

# Fog density per metre: clear air, and the most the sky state can add.
CLEAR, THICK = 0.0011, 0.018
DAY = {'sun_dir': (0.5, -0.6, 0.62), 'sun_color': (1.0, 0.93, 0.82), 'sun_str': 3.0,
       'horizon': (0.42, 0.50, 0.60), 'fog': 0.0, 'night': 0.0}

LEVELS = {
    'low': {'gi': False, 'gi_size': '2', 'gi_rays': 1, 'gi_steps': 4, 'shadow_rays': 1},
    'medium': {'gi': True, 'gi_size': '2', 'gi_rays': 2, 'gi_steps': 8, 'shadow_rays': 1},
    'high': {'gi': True, 'gi_size': '1', 'gi_rays': 2, 'gi_steps': 8, 'shadow_rays': 2},
}
ORDER = ('low', 'medium', 'high')
DEFAULT = 'medium'
WARMUP = 15.0    # seconds after the start that are not counted (shaders compile)
SLOW_FPS = 40.0
SLOW_S = 5.0     # the game must be slow for this long before the level goes down


def params(sky, inside):
    """Fog and light values for the filter, from the sky state (or None) and the building id."""
    s = dict(DAY, **(sky or {}))
    fog = min(1.0, max(0.0, float(s['fog'])))
    s['density'] = 0.0 if inside else CLEAR + (THICK - CLEAR) * fog * fog
    return s


def clear_part(density, metres):
    """Part (0..1) of an object's own colour that is left at this distance."""
    return math.exp(-density * metres)


LAMP_M, LAMP_FLOORS = 25.0, 7.0  # the lamps of a house: this near to the eye, sideways and up or down


LAMP_DAY, LAMP_NIGHT = 2.2, 0.6
GAIN_MAX = 20.0      # the most the eye opens in the dark
GAIN_LIGHT = 0.6     # light level (horizon + part of the sun) that needs no gain
GAIN_POWER = 0.8     # less than 1: a dark night stays darker than a bright night
GAIN_ROOM = 2.0      # rooms at night
GAIN_S = 1.5         # seconds for the eye to change


def eye_gain(sky, inside):
    """Brightness factor for the picture: the eye opens in the dark, so a night is never black."""
    s = dict(DAY, **(sky or {}))
    if inside:
        return 1.0 + (GAIN_ROOM - 1.0) * min(1.0, max(0.0, s['night']))
    r, g, b = s['horizon']
    light = 0.2126 * r + 0.7152 * g + 0.0722 * b + 0.15 * s['sun_str']
    return min(GAIN_MAX, max(1.0, (GAIN_LIGHT / max(light, 1e-5)) ** GAIN_POWER))


def saturation(sky):
    """Colour strength: a little more by day, less at night (the eye sees less colour)."""
    n = min(1.0, max(0.0, float((sky or {}).get('night', 0.0))))
    return 1.12 - 0.42 * n


def near_lamps(lamps, eye):
    """Names of the room lamps [(name, (x, y, z)), ...] of the house round the eye point. The
    insides are under the ground, one house at each place and depth."""
    return {n for n, p in lamps
            if math.hypot(p[0] - eye[0], p[1] - eye[1]) < LAMP_M and abs(p[2] - eye[2]) < LAMP_FLOORS}


def room_light(sky):
    """(strength, 1 = as built; colour) of the room lamps. There is no power: the light in a room stands
    for daylight or moonlight from the windows, so it follows the night value of the sky."""
    n = min(1.0, max(0.0, float((sky or {}).get('night', 0.0))))
    day, moon = (1.0, 0.95, 0.88), (0.62, 0.76, 1.0)
    return LAMP_DAY + (LAMP_NIGHT - LAMP_DAY) * n, tuple(a + (b - a) * n for a, b in zip(day, moon))


class Quality:
    """The look level. With no fixed level it goes down one step when the game stays slow."""

    def __init__(self, fixed=None):
        self.fixed = fixed in LEVELS
        self.level = fixed if self.fixed else DEFAULT
        self._age = self._slow = 0.0

    def tick(self, dt):
        """Give the frame time in seconds. Returns True when the level changed."""
        self._age += dt
        if self.fixed or self._age < WARMUP:
            return False
        self._slow = self._slow + dt if dt > 1.0 / SLOW_FPS else 0.0
        i = ORDER.index(self.level)
        if self._slow < SLOW_S or i == 0:
            return False
        self.level, self._slow, self._age = ORDER[i - 1], 0.0, 0.0
        return True
