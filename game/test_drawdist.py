"""Tests for game/drawdist.py (draw distance by kind of object). Run: python3 game/test_drawdist.py"""
import os
import sys
import unittest

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import drawdist as D  # noqa: E402


class Ob:
    def __init__(self, name, x, y):
        self.name, self.visible, self.worldPosition = name, True, (x, y, 0.0)


class Scene:
    def __init__(self, obs):
        self.objects = obs


class DrawDistance(unittest.TestCase):
    def setUp(self):
        D.reset()

    def test_limit_by_name(self):
        self.assertEqual(D.limit('house_b:abc_soft'), D.SMALL_M)
        self.assertEqual(D.limit('street_plants_3_-2'), D.TREES_M)
        self.assertEqual(D.limit('street_plant_17'), D.TREES_M)
        self.assertIsNone(D.limit('house_b:abc_solid'), 'house walls: only the camera far distance')
        self.assertIsNone(D.limit('Player'))

    def test_far_small_parts_hide_and_come_back(self):
        near, far, wall = Ob('house_a_soft', 10, 0), Ob('house_b_soft', D.SMALL_M + 20, 0), Ob('house_b_solid', D.SMALL_M + 20, 0)
        sc = Scene([near, far, wall])
        D.frame(sc, (0, 0))
        self.assertTrue(near.visible)
        self.assertFalse(far.visible)
        self.assertTrue(wall.visible)
        D.frame(sc, (D.SMALL_M, 0))
        self.assertTrue(far.visible)

    def test_hysteresis_no_flicker_at_the_edge(self):
        ob = Ob('house_a_soft', D.SMALL_M + 1, 0)
        sc = Scene([ob])
        D.frame(sc, (0, 0))
        self.assertFalse(ob.visible)
        D.frame(sc, (D.STEP_M + D.HYST_M / 2, 0))  # just inside the limit, but inside the margin
        self.assertFalse(ob.visible)
        D.frame(sc, (D.STEP_M * 2 + D.HYST_M, 0))
        self.assertTrue(ob.visible)

    def test_does_nothing_until_the_player_moves(self):
        ob = Ob('house_a_soft', D.SMALL_M + 50, 0)
        sc = Scene([ob])
        D.frame(sc, (0, 0))
        ob.visible = True
        D.frame(sc, (D.STEP_M / 2, 0))
        self.assertTrue(ob.visible, 'no new check under STEP_M')

    def test_far_is_more_than_every_limit(self):
        self.assertGreater(D.FAR_M, max(D.SMALL_M, D.TREES_M))


if __name__ == '__main__':
    unittest.main()
