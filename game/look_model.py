"""Numbers of the render look (design/render-look.md). Pure Python, no UPBGE: tested by
game/test_look.py and used by game/look.py."""
import math

# Fog density per metre: clear air, and the most the sky state can add.
CLEAR, THICK = 0.0011, 0.018
DAY = {'sun_dir': (0.5, -0.6, 0.62), 'sun_color': (1.0, 0.93, 0.82), 'sun_str': 3.0,
       'horizon': (0.42, 0.50, 0.60), 'fog': 0.0, 'night': 0.0}

# gi: 'light' = occlusion and bounce light, 'shade' = occlusion only. gi_size: 1 pixel of the
# effect for this many screen pixels (2 = half resolution). air: light shafts and flashlight beam.
# mirror: plane reflection in puddles. A change of shadow_rays or shadow_steps compiles the shaders again
# (a freeze of seconds): all levels have the same values there.
LEVELS = {
    'low': {'gi': 'shade', 'gi_size': '4', 'gi_rays': 1, 'gi_steps': 4, 'shadow_rays': 1, 'shadow_steps': 6,
            'air': False, 'mirror': False},
    'medium': {'gi': 'light', 'gi_size': '2', 'gi_rays': 2, 'gi_steps': 8, 'shadow_rays': 1, 'shadow_steps': 6,
            'air': True, 'mirror': False},
    'high': {'gi': 'light', 'gi_size': '2', 'gi_rays': 2, 'gi_steps': 8, 'shadow_rays': 1, 'shadow_steps': 6,
            'air': True, 'mirror': True},
}
ORDER = ('low', 'medium', 'high')
DEFAULT = 'medium'  # PC test 4 (2026-12-28): high was 8-12 fps on the street; LL_LOOK=high to choose it
DEFAULT_ROOM = 'medium'  # rooms look the same at 'high', but it costs a third more
WARMUP = 15.0    # seconds after the start that are not counted (shaders compile)
SLOW_FPS = 40.0
SLOW_S = 5.0     # the game must be slow for this long before the level goes down
WORTH = 0.92     # a lower level stays only if the frame time falls to this part or less


MIRROR_M = 70.0  # the plane reflection shows things up to this far away
FLAT = ('asphalt', 'lawn', 'concrete', 'grass', 'ground', 'mulch', 'leaves_wet')


def reflects(name, mats, size, z):
    """True if the plane reflection draws the object: big, not the ground, not rain, not a room (below z = -40)."""
    return size > 4.0 and z > -40.0 and not name.startswith('LL_') and not any(f in mats.lower() for f in FLAT)


def params(sky, inside):
    """Fog and light values for the filter, from the sky state (or None) and the building id."""
    s = dict(DAY, **(sky or {}))
    fog = min(1.0, max(0.0, float(s['fog'])))
    s['density'] = 0.0 if inside else CLEAR + (THICK - CLEAR) * fog * fog
    return s


SHAFT, BEAM_W = 0.55, 0.0006        # light in the air: sun shafts, and the flashlight beam for each watt
BEAM_COLOR = (1.0, 0.92, 0.78)


def air(sky, inside, at, flash_w):
    """(sun shafts, flashlight beam): strength of the lit air. at = the sun in the picture (0..1).
    No shafts in a building, on a grey day, at night or far from the sun: then the effect costs nothing."""
    s = dict(DAY, **(sky or {}))
    dark = 1.0 if inside else min(1.0, max(0.0, float(s['night'])))
    beam = BEAM_W * flash_w * dark
    out = max(abs(at[0] - 0.5), abs(at[1] - 0.5)) - 0.5          # how far the sun is out of the picture
    near = min(1.0, max(0.0, 1.0 - out / 0.6))
    sun = 0.0 if inside else min(1.0, max(0.0, float(s['sun_str']) - 0.25)) * (1.0 - dark)
    return SHAFT * sun * near * near, beam


def _blend(a, b, k):
    return tuple(x + (y - x) * k for x, y in zip(a, b))


# Colour grade: factors for dark and for bright parts of the picture.
GRADE = {'day': ((0.99, 1.00, 1.01), (1.03, 1.00, 0.96)), 'low_sun': ((0.93, 0.98, 1.10), (1.09, 1.00, 0.88)),
         'grey': ((0.97, 1.01, 1.04), (0.99, 1.00, 1.01)), 'night': ((0.88, 0.97, 1.16), (0.96, 1.00, 1.06)),
         'room': ((0.98, 1.00, 1.02), (1.03, 1.00, 0.96))}


def grade(sky, inside):
    """(dark parts, bright parts): colour factors for this light. The brightness stays the same."""
    s = dict(DAY, **(sky or {}))
    night = min(1.0, max(0.0, float(s['night'])))
    lo, hi = GRADE['room' if inside else 'day']
    if not inside:
        low = max(0.0, 1.0 - abs(float(s['sun_dir'][2])) / 0.25) * min(1.0, s['sun_str'] / 0.8)
        grey = 1.0 - min(1.0, s['sun_str'] / 1.2)
        for k, name in ((grey, 'grey'), (low, 'low_sun')):
            lo, hi = _blend(lo, GRADE[name][0], k), _blend(hi, GRADE[name][1], k)
    lo, hi = _blend(lo, GRADE['night'][0], night), _blend(hi, GRADE['night'][1], night)
    even = lambda c: tuple(v / (0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]) for v in c)  # noqa: E731
    return even(lo), even(hi)


def plane_through(points):
    """(centre, unit normal that points up) of the plane that fits three or more ground points best."""
    n = len(points)
    cx, cy, cz = (sum(p[i] for p in points) / n for i in range(3))
    xx = sum((p[0] - cx) ** 2 for p in points); yy = sum((p[1] - cy) ** 2 for p in points)
    xy = sum((p[0] - cx) * (p[1] - cy) for p in points)
    xz = sum((p[0] - cx) * (p[2] - cz) for p in points); yz = sum((p[1] - cy) * (p[2] - cz) for p in points)
    d = xx * yy - xy * xy
    if abs(d) < 1e-9:
        return (cx, cy, cz), (0.0, 0.0, 1.0)
    a, b = (xz * yy - yz * xy) / d, (yz * xx - xz * xy) / d
    k = math.sqrt(a * a + b * b + 1)
    return (cx, cy, cz), (-a / k, -b / k, 1 / k)


def clear_part(density, metres):
    """Part (0..1) of an object's own colour that is left at this distance."""
    return math.exp(-density * metres)


LAMP_M, LAMP_FLOORS = 25.0, 7.0  # the lamps of a house: this near to the eye, sideways and up or down


LAMP_DAY, LAMP_NIGHT = 2.2, 0.04  # no power: at night only a little moonlight gets in (QA H9)
LAMP_W_M2, LAMP_W = 3.6, (14.0, 130.0)  # watts for each square metre of floor; least and most


def lamp_power(area):
    """Watts of the lamp of a room with this floor area: small and large rooms get the same light."""
    return min(LAMP_W[1], max(LAMP_W[0], LAMP_W_M2 * area))


GAIN_MAX = 20.0      # the most the eye opens in the dark
GAIN_LIGHT = 0.75    # light level (horizon + part of the sun) that needs no gain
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


WET_MIN, DRY_MIN = 10.0, 240.0      # game minutes for dry ground to get wet, and to dry
SNOW_MIN, MELT_MIN = 120.0, 360.0   # game minutes for the snow cover to come and to go
RAIN = ('rain', 'heavy_rain', 'windstorm', 'ice_storm')


class Ground:
    """How wet the streets and roofs are, and how much snow lies on them (0..1)."""

    def __init__(self):
        self.wet = self.snow = 0.0
        self._t = None

    def tick(self, view):
        """Give the rules view. Returns True when a value changed."""
        t, kind = float(view['time']), (view.get('weather') or {}).get('type', 'clear')
        old, falls = self._t is not None and (self.wet, self.snow), kind == 'snow'
        if self._t is None or t < self._t:  # new game or a load: as if this weather was here before
            self.wet, self.snow = float(kind in RAIN or falls), float(falls)
        else:
            d = t - self._t
            self.snow = min(1.0, self.snow + d / SNOW_MIN) if falls else max(0.0, self.snow - d / MELT_MIN)
            rain = kind in RAIN or falls or self.snow > 0
            self.wet = min(1.0, self.wet + d / WET_MIN) if rain else max(0.0, self.wet - d / DRY_MIN)
        self._t = t
        return old != (self.wet, self.snow)


class Quality:
    """The look level. With no fixed level it goes down one step when the game stays slow. If the
    lower level is not faster, the look is not the reason: the level goes back up and stays."""

    def __init__(self, fixed=None, start=DEFAULT):
        self.fixed = fixed in LEVELS
        self.level = fixed if self.fixed else start
        self._age, self._slow, self._frames = 0.0, 0.0, 0
        self._wait, self._before = WARMUP, None

    def _go(self, step, wait):
        self.level = ORDER[ORDER.index(self.level) + step]
        self._age, self._slow, self._frames, self._wait = 0.0, 0.0, 0, wait
        return True

    def tick(self, dt):
        """Give the frame time in seconds. Returns True when the level changed."""
        self._age += dt
        if self.fixed or self._age < self._wait:
            return False
        if dt <= 1.0 / SLOW_FPS:
            self._slow, self._frames = 0.0, 0
            if self._before and self._age > self._wait + SLOW_S:
                self._before = None  # the lower level is fast enough
            return False
        self._slow, self._frames = self._slow + dt, self._frames + 1
        if self._slow < SLOW_S:
            return False
        mean = self._slow / self._frames
        if self._before and mean > self._before * WORTH:
            self.fixed = True
            return self._go(1, 0.0)
        if self.level == ORDER[0]:
            self.fixed = True
            return False
        self._before = mean
        return self._go(-1, 2.0)


class Levels:
    """One Quality for the streets and one for the rooms. Their costs differ, so a slow street must
    not set the level of the rooms, and the other way round."""

    def __init__(self, fixed=None):
        self._q = {False: Quality(fixed), True: Quality(fixed, DEFAULT_ROOM)}
        self._in = None
        self.level = None

    def tick(self, dt, inside):
        """Give the frame time in seconds and the place. Returns True when the level changed."""
        q = self._q[bool(inside)]
        if self._in == bool(inside):  # the frame of a door is slow: it does not count
            q.tick(dt)
        self._in = bool(inside)
        old, self.level = self.level, q.level
        return self.level != old
