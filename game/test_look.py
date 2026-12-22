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


class Quality(unittest.TestCase):
    def run_fps(self, q, fps, seconds):
        for _ in range(int(fps * seconds)):
            q.tick(1.0 / fps)
        return q.level

    def test_starts_at_medium_and_stays_when_fast(self):
        self.assertEqual(self.run_fps(m.Quality(), 60, 30), 'medium')

    def test_slow_game_goes_down_one_level(self):
        self.assertEqual(self.run_fps(m.Quality(), 25, m.WARMUP + m.SLOW_S + 1), 'low')

    def test_short_stutter_does_nothing(self):
        q = m.Quality()
        self.run_fps(q, 60, m.WARMUP + 1)
        self.run_fps(q, 10, m.SLOW_S / 2)
        self.assertEqual(self.run_fps(q, 60, 5), 'medium')

    def test_slow_start_is_not_counted(self):
        self.assertEqual(self.run_fps(m.Quality(), 5, m.WARMUP - 1), 'medium')

    def test_fixed_level_does_not_change(self):
        self.assertEqual(self.run_fps(m.Quality('high'), 10, 60), 'high')

    def test_unknown_level_is_the_default(self):
        self.assertEqual(m.Quality('ultra').level, 'medium')

    def test_every_level_has_the_same_keys(self):
        self.assertEqual(len({tuple(sorted(v)) for v in m.LEVELS.values()}), 1)


if __name__ == '__main__':
    unittest.main()
