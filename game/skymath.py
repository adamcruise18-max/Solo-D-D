"""Sun, moon, stars and weather numbers for the sky (design/sky.md). Pure Python, no Blender.

Time `t` is in game minutes: 0 = 24 Nov 2026 00:00 PST (as src/sun.js). Directions are unit vectors
to the light: x east, y north, z up. Colours are linear RGB, already right for exposure 0."""
import json, math, os
from datetime import datetime, timezone

LAT, LON = 45.4826, -122.8738                    # src/sun.js
JD0 = datetime(2026, 11, 24, 8, tzinfo=timezone.utc).timestamp() / 86400 + 2440587.5
DATA = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'sky_data')
SUN_GAIN = 0.40       # sun lamp strength / true strength (true makes too hard a contrast)
DAY_SKY = 0.25        # mean clear sky by day on the screen (linear)
ADAPT = 0.26          # eye adaptation: 0 = night looks like day, 1 = none
NIGHT = (0.0016, 0.0022, 0.0036)                 # clear sky with no moon: air glow
MOON_SKY = (0.0075, 0.0115, 0.021)               # added by a high full moon
MOON_COLOR = (0.72, 0.84, 1.0)
MOON_STR = 0.16

# How each weather of the rules looks (src/data/climate.js, src/engine/scene.js).
# fair, broken, overcast: how much of each cloud image. sun: share of the sun that gets through.
# dark: brightness of the clouds and the ground light. fog: for game/look.py. haze: how much the
# horizon colour covers the low sky, haze_h: how high (0..1). tint: colour of the air. soft: sun
# lamp angle (deg). wind: cloud speed. rain, snow: how much falls (game/precip.py).
_KEYS = ('fair', 'broken', 'overcast', 'sun', 'dark', 'fog', 'haze', 'haze_h', 'tint_r', 'tint_g', 'tint_b', 'soft', 'wind', 'rain', 'snow')
LOOKS = {k: dict(zip(_KEYS, map(float, v))) for k, v in {
    'clear':      (1.0, 0.0, 0.0, 1.00, 1.00, 0.02, 0.10, 0.05, 1.00, 1.00, 1.00, 0.6, 1.0, 0.0, 0.0),
    'cloudy':     (0.6, 1.0, 0.0, 0.50, 0.90, 0.05, 0.25, 0.06, 1.00, 1.00, 1.00, 2.0, 1.4, 0.0, 0.0),
    'fog':        (0.0, 0.3, 0.7, 0.05, 0.95, 0.85, 1.00, 0.90, 1.00, 1.00, 1.00, 20.0, 0.3, 0.0, 0.0),
    'rain':       (0.0, 0.0, 1.0, 0.03, 0.78, 0.25, 0.80, 0.11, 0.97, 1.00, 1.03, 20.0, 1.5, 0.5, 0.0),
    'heavy_rain': (0.0, 0.0, 1.0, 0.00, 0.52, 0.42, 0.92, 0.17, 0.95, 1.00, 1.05, 20.0, 2.0, 1.0, 0.0),
    'windstorm':  (0.0, 1.0, 0.82, 0.08, 0.50, 0.16, 0.60, 0.08, 0.95, 1.00, 1.04, 8.0, 5.0, 0.4, 0.0),
    'snow':       (0.0, 0.0, 1.0, 0.03, 1.05, 0.45, 0.95, 0.26, 0.99, 1.00, 1.02, 20.0, 1.0, 0.0, 0.6),
    'ice_storm':  (0.0, 0.0, 1.0, 0.01, 0.72, 0.35, 0.90, 0.17, 0.94, 1.00, 1.06, 20.0, 1.6, 0.6, 0.0),
    'heat_wave':  (0.3, 0.0, 0.0, 0.95, 1.00, 0.12, 0.55, 0.14, 1.05, 1.00, 0.88, 0.6, 0.4, 0.0, 0.0),
    'smoke':      (0.4, 0.0, 0.0, 0.16, 0.62, 0.55, 0.96, 0.60, 1.50, 0.76, 0.30, 4.0, 0.4, 0.0, 0.0),
}.items()}

with open(os.path.join(DATA, 'atmosphere.json'), encoding='utf8') as _f:
    _ATM = json.load(_f)
ROWS = _ATM['rows']


def look_of(weather):
    """Look for a weather type; an unknown type looks like 'cloudy'."""
    return dict(LOOKS.get(weather, LOOKS['cloudy']))


def blend(now, goal, k):
    """Move a look part k (0..1) of the way to another look."""
    k = min(max(k, 0.0), 1.0)
    return {n: v + (goal[n] - v) * k for n, v in now.items()}


# ---------- vectors ----------
def norm(v):
    m = math.sqrt(sum(c * c for c in v)) or 1.0
    return tuple(c / m for c in v)


def dot(a, b):
    return sum(x * y for x, y in zip(a, b))


def smooth(a, b, x):
    k = min(max((x - a) / (b - a), 0.0), 1.0)
    return k * k * (3 - 2 * k)


def _mix(a, b, k):
    return tuple(x + (y - x) * k for x, y in zip(a, b))


# ---------- sky positions ----------
def radec_dir(ra, dec):
    """Unit vector in the star frame (x to RA 0, z to the north pole), degrees in."""
    a, d = math.radians(ra), math.radians(dec)
    return (math.cos(d) * math.cos(a), math.cos(d) * math.sin(a), math.sin(d))


def axes(t):
    """East, north and up at home, as vectors in the star frame."""
    d = JD0 + t / 1440 - 2451545.0
    lst = math.radians((280.46061837 + 360.98564736629 * d + LON) % 360)
    s, c = math.sin(lst), math.cos(lst)
    sp, cp = math.sin(math.radians(LAT)), math.cos(math.radians(LAT))
    return (-s, c, 0.0), (-sp * c, -sp * s, cp), (cp * c, cp * s, sp)


def eq_to_local(v, t):
    return tuple(dot(v, a) for a in axes(t))


def _ecl(lon, lat, d):
    """Ecliptic (radians) to the star frame."""
    e = math.radians(23.439 - 4e-7 * d)
    x, y, z = math.cos(lat) * math.cos(lon), math.cos(lat) * math.sin(lon), math.sin(lat)
    return (x, y * math.cos(e) - z * math.sin(e), y * math.sin(e) + z * math.cos(e))


def _sun_eq(t):
    d = JD0 + t / 1440 - 2451545.0
    g = math.radians(357.529 + 0.98560028 * d)
    lon = math.radians(280.459 + 0.98564736 * d + 1.915 * math.sin(g) + 0.020 * math.sin(2 * g))
    return _ecl(lon, 0.0, d)


def sun_dir(t):
    return eq_to_local(_sun_eq(t), t)


def moon(t):
    """{'dir', 'lit' 0..1, 'right', 'up', 'sun'}: right and up are the axes of the disc (up = to the
    north pole of the sky), sun = direction of the sunlight in (right, up, to the viewer)."""
    d = JD0 + t / 1440 - 2451545.0
    T = d / 36525
    s = lambda a, b: math.sin(math.radians(a + b * T))
    lon = (218.32 + 481267.881 * T + 6.29 * s(135.0, 477198.87) - 1.27 * s(259.3, -413335.36)
           + 0.66 * s(235.7, 890534.22) + 0.21 * s(269.9, 954397.74) - 0.19 * s(357.5, 35999.05) - 0.11 * s(186.5, 966404.03))
    lat = 5.13 * s(93.3, 483202.02) + 0.28 * s(228.2, 960400.89) - 0.28 * s(318.3, 6003.15) - 0.17 * s(217.6, -407332.21)
    m, sun = _ecl(math.radians(lon), math.radians(lat), d), _sun_eq(t)
    lit = (1 - dot(m, sun)) / 2
    loc = eq_to_local(m, t)
    loc = norm((loc[0], loc[1], loc[2] - 1 / 60.3))     # we stand on the ground, not in the middle
    pole = eq_to_local((0, 0, 1), t)
    k = dot(pole, loc)
    up = norm(tuple(p - k * c for p, c in zip(pole, loc)))
    right = (loc[1] * up[2] - loc[2] * up[1], loc[2] * up[0] - loc[0] * up[2], loc[0] * up[1] - loc[1] * up[0])
    sl = eq_to_local(sun, t)
    return {'dir': loc, 'lit': lit, 'right': right, 'up': up, 'sun': (dot(sl, right), dot(sl, up), -dot(sl, loc))}


# ---------- colours ----------
def _row(alt):
    """(index, part) of a sun height (deg) in the table."""
    alt = min(max(alt, ROWS[0]['alt']), ROWS[-1]['alt'])
    i = 0
    while i < len(ROWS) - 2 and ROWS[i + 1]['alt'] < alt:
        i += 1
    return i, (alt - ROWS[i]['alt']) / (ROWS[i + 1]['alt'] - ROWS[i]['alt'])


def _table(key, alt):
    """A colour from the table; log scale between heights, because dusk falls very fast."""
    i, k = _row(alt)
    return tuple(math.exp(math.log(a + 1e-12) * (1 - k) + math.log(b + 1e-12) * k) for a, b in zip(ROWS[i][key], ROWS[i + 1][key]))


def lum(c):
    return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]


_REF = lum(_table('mean', 24))


def sky_state(t, look):
    """All numbers of the sky at game time t for a look (look_of, blend). For game/look.py: sun_dir,
    sun_color, sun_str, horizon, fog, night, moon. The rest is for the shader in game/sky.py."""
    sun = sun_dir(t)
    alt = math.degrees(math.asin(max(-1, min(1, sun[2]))))
    mo = moon(t)
    malt = math.degrees(math.asin(max(-1, min(1, mo['dir'][2]))))
    tint = (look['tint_r'], look['tint_g'], look['tint_b'])
    mean = lum(_table('mean', alt))
    gain = DAY_SKY * (mean / _REF) ** ADAPT / mean * smooth(-17.5, -9, alt)
    night = 1 - smooth(-12, -2, alt)
    # moonlight: strong only near the full moon
    moon_k = mo['lit'] ** 2.2 * smooth(-1, 14, malt) * (1 - smooth(-9, -5, alt))
    dark_sky = tuple((n + m * moon_k) * night for n, m in zip(NIGHT, MOON_SKY))

    # lamp: the sun, then (from 4 deg below the horizon) the moon
    if alt > -4:
        c = _table('sun', max(alt, 0.4)); top = max(c)
        ldir, color = sun, tuple(x / top for x in c)
        color = _mix(color, (1, 1, 1), 0.12)
        strength = top * gain * SUN_GAIN * smooth(-0.9, 2.5, alt) * look['sun']
    else:
        ldir, color, strength = mo['dir'], MOON_COLOR, MOON_STR * moon_k * look['sun']
    color = tuple(a * b for a, b in zip(color, tint)); top = max(color); color = tuple(x / top for x in color)

    # clouds: light from the sun (they stand high, so they see it longer) and from the sky
    high = _table('sun', max(alt + 1.6, 0.0))
    lit_k = gain * SUN_GAIN * 0.62 * smooth(-3.2, 0.5, alt)
    c_sun = tuple(h * lit_k * d for h, d in zip(high, tint))
    m_amb = _table('mean', alt); g_amb = lum(m_amb)
    amb = tuple((0.45 * a + 0.55 * g_amb) * gain * 1.55 for a in m_amb)
    c_amb = tuple((a + n * 1.25) * d for a, n, d in zip(amb, dark_sky, tint))
    c_moon = tuple(MOON_STR * 0.30 * moon_k * c for c in MOON_COLOR)
    c_sun = tuple((a + b) * look['dark'] for a, b in zip(c_sun, c_moon))
    c_amb = tuple(a * look['dark'] for a in c_amb)
    grey_k = 0.85 * min(1.0, look['overcast'] + 0.25 * look['broken'])   # thick cloud mixes all light to grey
    c_sun, c_amb = (_mix(c, (lum(c) * 0.94, lum(c), lum(c) * 1.07), grey_k) for c in (c_sun, c_amb))

    # low sun: only the sky near the sun is deep red, but the fog and the clouds have one colour for all
    # directions. So mix them to grey of the same brightness, more with broken cloud
    pale = (1 - smooth(2, 9, alt)) * min(0.62, 0.15 + 0.5 * look['broken'])
    c_sun = _mix(c_sun, (lum(c_sun),) * 3, pale)

    # horizon: clear air, or the grey under the clouds
    clear_h = tuple(h * gain + n * 1.5 for h, n in zip(_table('horizon', alt), dark_sky))
    top_l = max(sun[2], 0.0)
    grey = tuple((a * 0.55 + s * (0.10 + 0.25 * top_l)) for a, s in zip(c_amb, c_sun))
    under = min(1.0, look['overcast'] + 0.35 * look['broken'])
    hor = _mix(tuple(h * d for h, d in zip(clear_h, tint)), grey, under)
    hor = _mix(hor, (lum(hor),) * 3, pale)
    if look['sun'] < 0.5 and look['tint_b'] < 0.8:      # smoke
        hor = tuple(h * look['dark'] for h in hor)

    i, k = _row(alt)
    return {
        'sun_dir': norm(ldir), 'sun_color': color, 'sun_str': strength, 'horizon': hor, 'fog': look['fog'],
        'night': night, 'moon': moon_k,
        # shader
        'sky_gain': gain, 'row': i,
        'row_gain': (ROWS[i]['scale'] * gain * (1 - k), ROWS[i + 1]['scale'] * gain * k),
        'sun': sun, 'alt': alt, 'dark_sky': dark_sky, 'c_sun': c_sun, 'c_amb': c_amb, 'tint': tint,
        'disc': tuple(c * gain * smooth(-1.2, 0, alt) for c in _table('sun', max(alt, 0.0))),
        'stars': night ** 3 * (1 - 0.75 * moon_k), 'axes': axes(t), 'moon_data': mo,
        'moon_gain': 0.30 + 0.75 * night,
        'cloud_dir': sun if alt > -4 else mo['dir'],
    }


SUN_STEP = 0.3   # degrees: the lamp turns in steps, so Eevee can keep the shadows it has (shadow caching)


def lamp_due(old, new):
    """True when the sun or moon moved enough to draw all shadows again. old, new = unit vectors."""
    return old is None or sum(a * b for a, b in zip(old, new)) < math.cos(math.radians(SUN_STEP))


def step_due(old, new):
    """True when the sky changed enough to see. old, new = (game minute, cloud turn, look, height of the
    sun as a sine). Each change of the world costs a slow frame in the game (25 ms on Adam's PC)."""
    (t0, turn0, look0, _), (t, turn, look, up) = old, new
    low = -0.21 < up < 0.09                       # sun near the horizon: the light changes fast
    return (abs(t - t0) >= (0.15 if low else 0.6) or abs(turn - turn0) >= 0.0012
            or any(abs(look[k] - look0[k]) > 0.01 * max(1.0, abs(look0[k])) for k in look))
