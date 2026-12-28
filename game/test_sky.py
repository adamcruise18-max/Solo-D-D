# Sky checks (design/sky.md). python game/test_sky.py
import math, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import skymath as sm

deg = math.degrees
alt = lambda d: deg(math.asin(d[2]))
az = lambda d: deg(math.atan2(d[0], d[1])) % 360  # from north, to the east
at = lambda day, h, m=0: day * 1440 + h * 60 + m

# sunrise and sunset, minutes after midnight, from src/sun.js sunTimes(day)
SUN_JS = {0: (442.75, 994.07), 27: (468.52, 990.70), 117: (373.12, 1104.31), 209: (262.75, 1203.67)}
for day, (rise, sset) in SUN_JS.items():
    for want, sign in ((rise, 1), (sset, -1)):
        near = min(range(int(want) - 30, int(want) + 30), key=lambda m: abs(alt(sm.sun_dir(day * 1440 + m)) + 0.833))
        assert abs(near - want) <= 3, (day, want, near)
noon = max((sm.sun_dir(m) for m in range(600, 840)), key=lambda d: d[2])
assert abs(alt(noon) - 23.9) < 0.4 and abs(az(noon) - 180) < 1.5   # 24 Nov, south
assert 90 < az(sm.sun_dir(at(0, 8))) < 140 and 220 < az(sm.sun_dir(at(0, 16))) < 270

# moon: full 24 Nov 2026 14:53 UTC, new 9 Dec 00:52 UTC, full 24 Dec 01:28 UTC
lit = lambda t: sm.moon(t)['lit']
assert lit(at(0, 6, 53)) > 0.99 and lit(at(14, 16, 52)) < 0.01 and lit(at(29, 17, 28)) > 0.99
assert 0.35 < lit(at(7, 22)) < 0.65
# a full moon stands opposite the sun
m, s = sm.moon(at(0, 6, 53))['dir'], sm.sun_dir(at(0, 6, 53))
assert sum(a * b for a, b in zip(m, s)) < -0.98

# stars: Polaris (RA 2.53 h, dec 89.26) stands at the latitude, north, all night
pol = sm.radec_dir(2.53 * 15, 89.26)
for h in (0, 6, 12, 20):
    p = sm.eq_to_local(pol, at(3, h))
    assert abs(alt(p) - 45.48) < 1 and min(az(p), 360 - az(p)) < 1.5
# Orion's belt (RA 5.6 h, dec -1.2) is near the south at midnight in the middle of December
o = sm.eq_to_local(sm.radec_dir(5.6 * 15, -1.2), at(20, 0))
assert 160 < az(o) < 200 and 40 < alt(o) < 46

# every weather of the rules has a look, and the state is complete, in range and smooth
RULES = ['clear', 'cloudy', 'fog', 'rain', 'heavy_rain', 'windstorm', 'snow', 'ice_storm', 'heat_wave', 'smoke']
assert set(RULES) <= set(sm.LOOKS)
KEYS = ('sun_str', 'fog', 'night', 'moon', 'sky_gain')
for w in RULES + ['not a weather']:
    prev = None
    for t in range(at(27, 0), at(28, 0)):
        st = sm.sky_state(t, sm.look_of(w))
        assert abs(sum(c * c for c in st['sun_dir']) - 1) < 1e-6 and st['sun_str'] >= 0
        assert all(0 <= st[k] <= 1 for k in ('fog', 'night', 'moon'))
        assert max(st['sun_color']) <= 1.0001 and min(st['horizon']) >= 0
        if prev:
            assert abs(st['sun_str'] - prev['sun_str']) < 0.35, (w, t)
            assert abs(st['night'] - prev['night']) < 0.08, (w, t)
            assert max(abs(a - b) for a, b in zip(st['horizon'], prev['horizon'])) < 0.08, (w, t)
            if sum(a * b for a, b in zip(st['sun_dir'], prev['sun_dir'])) < 0.99:  # sun <-> moon
                assert st['sun_str'] < 0.02 and prev['sun_str'] < 0.02, (w, t)
        prev = st
clear, over = (sm.sky_state(at(27, 12), sm.look_of(w)) for w in ('clear', 'heavy_rain'))
assert clear['sun_str'] > 10 * over['sun_str']                     # overcast has no hard shadows
assert sm.sky_state(at(27, 0), sm.look_of('clear'))['night'] == 1

# weather blend: goes to the new look, does not pass it
b = sm.look_of('clear')
for _ in range(600):
    b = sm.blend(b, sm.look_of('rain'), 0.1)
assert all(abs(b[k] - v) < 0.05 for k, v in sm.look_of('rain').items() if isinstance(v, float))

# rain and snow: only in the weathers of src/engine/scene.js that have them
for w in RULES:
    l = sm.LOOKS[w]
    assert (l['rain'] > 0) == (w in ('rain', 'heavy_rain', 'windstorm', 'ice_storm')) and (l['snow'] > 0) == (w == 'snow'), w
assert sm.LOOKS['heavy_rain']['rain'] > sm.LOOKS['rain']['rain'] > sm.LOOKS['windstorm']['rain']

# the fall direction: down, with the wind to the north-east, 40 degrees at most
import precipmath as pm
assert pm.fall(0, 8) == (0, 0, -8)
for mph in (5, 20, 60):
    v = pm.fall(mph, 8)
    assert v[0] == v[1] > 0 and v[2] < 0 and deg(math.atan2(math.hypot(v[0], v[1]), -v[2])) <= 40.01
# the block of drops: always round the eye, and a drop moves only with the fall, not with the eye
L = 6.0
for eye in ((0, 0, 0), (412.3, -77.7, 5.1), (-3.01, 2.99, 1.65)):
    for fell in (0.0, 2.5, 1234.5):
        p = pm.block(eye, fell, L)
        assert all(abs(a - b) <= L / 2 + 1e-6 for a, b in zip(p, eye))
        q = pm.block((eye[0] + 4, eye[1] - 1, eye[2]), fell, L)
        for i, (a, b) in enumerate(zip(p, q)):
            k = (a - b) / L
            assert abs(k - round(k)) < 1e-6
        r = pm.block(eye, fell + 0.1, L)
        k = (p[2] - 0.1 - r[2]) / L
        assert abs(k - round(k)) < 1e-6 and abs((p[0] - r[0]) / L - round((p[0] - r[0]) / L)) < 1e-6
# the sky changes only when you can see it: about each 3 s by day, faster at sunset and in a weather change
clear, snow = sm.look_of('clear'), sm.look_of('snow')
assert not sm.step_due((600, 0.0, clear, .5), (600.4, 0.0005, clear, .5))
assert sm.step_due((600, 0.0, clear, .5), (600.6, 0.0, clear, .5))
assert sm.step_due((600, 0.0, clear, 0.0), (600.2, 0.0, clear, 0.0))
assert sm.step_due((600, 0.0, clear, .5), (600, 0.002, clear, .5))
assert sm.step_due((600, 0.0, clear, .5), (600, 0.0, sm.blend(clear, snow, 0.05), .5))
# the lamp turns in steps of 0.3 degrees (shadow caching)
turn = lambda d: (math.cos(math.radians(d)), 0.0, math.sin(math.radians(d)))
assert sm.lamp_due(None, turn(30))
assert not sm.lamp_due(turn(30), turn(30.25))
assert sm.lamp_due(turn(30), turn(30.35))
# a cloudy dawn is warm, not deep red, and as bright as before (game/look.py uses the brightness)
for h in (7.6, 8.0, 16.4):
    st = sm.sky_state(27 * 1440 + h * 60, sm.look_of('cloudy'))
    for k in ('horizon', 'c_sun'):
        r, _g, b = st[k]
        assert r / sm.lum(st[k]) < 2.0, (h, k, st[k])
print('sky: ok')
