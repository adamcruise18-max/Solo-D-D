"""Tests for game/look_model.py (design/render-look.md). Run: python game/test_look.py"""
import os, sys, unittest
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import look_model as m


class Fog(unittest.TestCase):
    def test_no_sky_state_gives_day_values(self):
        p = m.params(None, None)
        self.assertGreater(p['density'], 0)
        self.assertEqual(len(p['horizon']), 3)

    def test_more_fog_state_means_more_fog(self):
        d = [m.params({'fog': f}, None)['density'] for f in (0, 0.5, 1)]
        self.assertTrue(d[0] < d[1] < d[2])

    def test_no_fog_inside(self):
        self.assertEqual(m.params({'fog': 1}, 'b:123')['density'], 0)

    def test_house_at_15_m_stays_readable(self):
        for night in (0, 1):
            d = m.params({'fog': 1, 'night': night}, None)['density']
            self.assertGreater(m.clear_part(d, 15), 0.6)

    def test_clear_day_shows_the_far_street(self):
        self.assertGreater(m.clear_part(m.params({'fog': 0}, None)['density'], 200), 0.6)

    def test_bad_values_are_limited(self):
        self.assertEqual(m.params({'fog': 9}, None)['density'], m.params({'fog': 1}, None)['density'])


class Rooms(unittest.TestCase):
    LAMPS = [('a', (0, 0, -50)), ('b', (12, 5, -50)), ('far', (80, 0, -50)), ('deep', (0, 0, -75))]

    def test_only_the_lamps_of_this_house_are_on(self):
        self.assertEqual(m.near_lamps(self.LAMPS, (1, 1, -51)), {'a', 'b'})

    def test_no_room_lamp_is_on_outside(self):
        self.assertEqual(m.near_lamps(self.LAMPS, (1, 1, 2)), set())

    def test_rooms_are_dark_at_night_but_not_black(self):
        # QA H9: no power, so a room at night is dark; the flashlight is the light. A little moonlight stays.
        day, night = m.room_light({'night': 0})[0], m.room_light({'night': 1})[0]
        self.assertTrue(0.005 * day < night < 0.05 * day)

    def test_night_light_is_cooler(self):
        day, night = m.room_light(None)[1], m.room_light({'night': 1})[1]
        self.assertGreater(night[2] / night[0], day[2] / day[0])


class Eye(unittest.TestCase):
    NOON = {'horizon': (0.6, 0.7, 0.8), 'sun_str': 3.5, 'night': 0}
    MOON = {'horizon': (0.015, 0.02, 0.03), 'sun_str': 0.16, 'night': 1}
    BLACK = {'horizon': (0.002, 0.003, 0.005), 'sun_str': 0.0, 'night': 1}

    def test_day_is_not_changed(self):
        self.assertEqual(m.eye_gain(self.NOON, None), 1.0)

    def test_less_light_opens_the_eye(self):
        self.assertTrue(1 < m.eye_gain(self.MOON, None) < m.eye_gain(self.BLACK, None) <= m.GAIN_MAX)

    def test_a_dark_night_stays_darker_than_moonlight(self):
        light = lambda s: sum(s['horizon']) * m.eye_gain(s, None)
        self.assertTrue(light(self.BLACK) < light(self.MOON) < light(self.NOON))

    def test_inside_does_not_use_the_sky_light(self):
        self.assertEqual(m.eye_gain(dict(self.NOON, horizon=(0, 0, 0)), 'x'), 1.0)
        self.assertGreater(m.eye_gain(self.MOON, 'x'), 1.0)

    def test_night_has_less_colour(self):
        self.assertLess(m.saturation(self.MOON), m.saturation(self.NOON))


class LampPower(unittest.TestCase):
    def test_a_large_room_gets_more_and_there_are_limits(self):
        self.assertGreater(m.lamp_power(20), m.lamp_power(8))
        self.assertAlmostEqual(m.lamp_power(20) / 20, m.lamp_power(10) / 10)
        self.assertEqual((m.lamp_power(0.5), m.lamp_power(500)), m.LAMP_W)


class Ground(unittest.TestCase):
    def view(self, t, kind):
        return {'time': t, 'weather': {'type': kind}}

    def test_starts_with_the_weather_of_now(self):
        g = m.Ground()
        g.tick(self.view(100, 'rain'))
        self.assertEqual((g.wet, g.snow), (1.0, 0.0))

    def test_rain_wets_fast_and_dries_slowly(self):
        g = m.Ground()
        g.tick(self.view(0, 'clear'))
        g.tick(self.view(m.WET_MIN, 'heavy_rain'))
        self.assertEqual(g.wet, 1.0)
        g.tick(self.view(2 * m.WET_MIN, 'clear'))
        self.assertTrue(0.8 < g.wet < 1.0)
        g.tick(self.view(m.WET_MIN + 2 * m.DRY_MIN, 'clear'))
        self.assertEqual(g.wet, 0.0)

    def test_snow_melts_to_wet_ground(self):
        g = m.Ground()
        g.tick(self.view(0, 'snow'))
        self.assertEqual(g.snow, 1.0)
        g.tick(self.view(m.MELT_MIN / 2, 'clear'))
        self.assertTrue(0 < g.snow < 1)
        self.assertEqual(g.wet, 1.0)

    def test_no_weather_and_a_load_of_an_older_save(self):
        g = m.Ground()
        self.assertTrue(g.tick({'time': 500, 'weather': None}))  # the first tick always writes
        self.assertEqual((g.wet, g.snow), (0.0, 0.0))
        g.tick(self.view(100, 'rain'))
        self.assertEqual(g.wet, 1.0)


class Quality(unittest.TestCase):
    def run_fps(self, q, fps, seconds):
        for _ in range(int(fps * seconds)):
            q.tick(1.0 / fps)
        return q.level

    def test_starts_high_and_stays_when_fast(self):
        self.assertEqual(self.run_fps(m.Quality(start='high'), 60, 30), 'high')

    def test_starts_at_medium(self):
        # PC test 4 (RX 7600S, 2026-12-28): high was 8-12 fps on the street, medium 2-4 times faster;
        # a level change recompiles shaders (a freeze), so the game starts at the level that fits
        self.assertEqual(m.Quality().level, 'medium')
        self.assertEqual(m.Levels()._q[False].level, 'medium')

    def play(self, fps_of, seconds=120):
        """Play with a frame rate that depends on the level."""
        q, t = m.Quality(start='high'), 0.0
        while t < seconds:
            dt = 1.0 / fps_of[q.level]
            q.tick(dt)
            t += dt
        return q.level

    def test_goes_down_until_it_is_fast(self):
        self.assertEqual(self.play({'high': 20, 'medium': 50, 'low': 60}), 'medium')
        self.assertEqual(self.play({'high': 15, 'medium': 25, 'low': 60}), 'low')

    def test_slow_scene_keeps_the_good_look(self):
        # RX 7600S, 2026-12-22: 80 ms a frame at every level, so a lower level does not help
        self.assertEqual(self.play({'high': 12, 'medium': 12.4, 'low': 12.8}), 'high')

    def test_short_stutter_does_nothing(self):
        q = m.Quality(start='high')
        self.run_fps(q, 60, m.WARMUP + 1)
        self.run_fps(q, 10, m.SLOW_S / 2)
        self.assertEqual(self.run_fps(q, 60, 5), 'high')

    def test_slow_start_is_not_counted(self):
        self.assertEqual(self.run_fps(m.Quality(start='high'), 5, m.WARMUP - 1), 'high')

    def test_fixed_level_does_not_change(self):
        self.assertEqual(self.run_fps(m.Quality('high'), 10, 60), 'high')

    def test_unknown_level_is_the_default(self):
        self.assertEqual(m.Quality('ultra').level, m.DEFAULT)

    def test_every_level_has_the_same_keys(self):
        self.assertEqual(len({tuple(sorted(v)) for v in m.LEVELS.values()}), 1)

    def test_automatic_change_compiles_no_shader(self):
        for k in ('shadow_rays', 'shadow_steps'):
            self.assertEqual(len({v[k] for v in m.LEVELS.values()}), 1)


class Levels(unittest.TestCase):
    def go(self, q, fps, inside, seconds=40):
        for _ in range(int(fps * seconds)):
            q.tick(1.0 / fps, inside)
        return q.level

    def test_a_slow_street_does_not_set_the_rooms(self):
        q = m.Levels()
        self.assertEqual(self.go(q, 60, False), m.DEFAULT)
        self.assertEqual(self.go(q, 60, True), m.DEFAULT_ROOM)
        self.assertEqual(self.go(q, 60, False), m.DEFAULT)
        self.go(q, 20, False)  # slow at every level: the street keeps its good look for ever
        self.assertEqual(self.go(q, 60, True), m.DEFAULT_ROOM)

    def test_the_first_tick_and_a_door_tell_the_level(self):
        q = m.Levels()
        self.assertTrue(q.tick(0.0, None))
        self.assertFalse(q.tick(0.02, None))
        self.assertEqual(q.tick(0.5, 'house'), m.DEFAULT != m.DEFAULT_ROOM)  # a door: the level of rooms

    def test_a_fixed_level_is_for_all_places(self):
        q = m.Levels('low')
        self.assertEqual((self.go(q, 10, False), self.go(q, 10, 'house')), ('low', 'low'))


class Effects(unittest.TestCase):
    def test_the_grade_keeps_the_brightness(self):
        for sky, inside in ((None, None), (None, 'house'), ({'night': 1.0}, None), ({'sun_str': 0.1}, None)):
            for c in m.grade(sky, inside):
                self.assertAlmostEqual(0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2], 1.0)

    def test_a_low_sun_is_warm_and_the_night_is_blue(self):
        day = m.grade(None, None)
        low = m.grade({'sun_dir': (1.0, 0.0, 0.05), 'sun_str': 2.0}, None)
        self.assertGreater(low[1][0] / low[1][2], day[1][0] / day[1][2])
        self.assertGreater(m.grade({'night': 1.0}, None)[0][2], day[0][2])

    def test_lit_air_only_where_there_is_light_to_see(self):
        mid = (0.5, 0.5)
        self.assertGreater(m.air({'sun_str': 3.0}, None, mid, 0)[0], 0.0)
        for sky, inside, at in (({'sun_str': 0.1}, None, mid), ({}, 'house', mid), ({'night': 1.0}, None, mid), ({}, None, (9, 9))):
            self.assertEqual(m.air(sky, inside, at, 0), (0.0, 0.0))

    def test_flashlight_beam_in_rooms_and_at_night(self):
        self.assertGreater(m.air({}, 'house', (9, 9), 60)[1], 0.0)
        self.assertGreater(m.air({'night': 1.0}, None, (9, 9), 60)[1], 0.0)
        self.assertEqual(m.air({}, None, (9, 9), 60)[1], 0.0)

    def test_reflection_draws_only_big_things_outside(self):
        self.assertTrue(m.reflects('tree', 'plant_bark_smooth plant_leaves', 12, 3))
        for a in (('can', 'steel', 1, 3), ('road', 'yard_asphalt_road', 60, 3), ('LL_rain_far', 'rain', 90, 3), ('walls', 'paint', 9, -57)):
            self.assertFalse(m.reflects(*a))

    def test_plane_of_a_sloping_street(self):
        at, n = m.plane_through([(x, y, 2 + 0.1 * x) for x, y in ((0, 0), (4, 2), (4, -2), (9, 0))])
        self.assertAlmostEqual(at[2], 2 + 0.1 * at[0])
        self.assertAlmostEqual(-n[0] / n[2], 0.1)
        self.assertGreater(n[2], 0)

    def test_points_in_a_line_give_a_flat_plane(self):
        self.assertEqual(m.plane_through([(0, 0, 1), (1, 0, 1), (2, 0, 1)])[1], (0.0, 0.0, 1.0))


if __name__ == '__main__':
    unittest.main()
