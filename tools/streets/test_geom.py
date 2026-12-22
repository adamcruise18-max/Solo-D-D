"""Tests for geom.py (chunk footprint and height fields). Run: python tools/streets/test_geom.py"""
import os, sys, unittest
sys.path.insert(0, os.path.dirname(__file__))
from shapely.geometry import Polygon, MultiPolygon
from geom import footprint, height


def sq(x, z, s):
    return [(x, z), (x + s, z), (x + s, z + s), (x, z + s)]


class Geom(unittest.TestCase):
    def test_simple_polygon(self):
        f = footprint(Polygon(sq(0, 0, 10)))
        self.assertEqual(f, {'p': [[0, 0], [10, 0], [10, 10], [0, 10]]})

    def test_courtyard_is_kept(self):
        f = footprint(Polygon(sq(0, 0, 40), [sq(10, 10, 20)]))
        self.assertEqual(len(f['p']), 4)
        self.assertEqual(len(f['ph']), 1)
        self.assertEqual(sorted(map(tuple, f['ph'][0])), [(10, 10), (10, 30), (30, 10), (30, 30)])

    def test_tiny_hole_is_dropped(self):
        f = footprint(Polygon(sq(0, 0, 40), [sq(5, 5, 0.5)]))
        self.assertNotIn('ph', f)

    def test_all_parts_of_a_multipolygon(self):
        g = MultiPolygon([Polygon(sq(100, 0, 5)), Polygon(sq(0, 0, 20), [sq(5, 5, 5)]), Polygon(sq(50, 0, 0.5))])
        f = footprint(g)
        self.assertEqual(f['p'][0], [0, 0])  # the biggest part is p
        self.assertEqual(len(f['ph']), 1)
        self.assertEqual(len(f['px']), 1)  # the 0.25 m2 part is dropped
        self.assertEqual(f['px'][0]['p'][0], [100, 0])

    def test_height(self):
        self.assertIsNone(height(None))
        self.assertIsNone(height(float('nan')))
        self.assertEqual(height(0), 0)
        self.assertEqual(height(12.345), 12.3)


if __name__ == '__main__':
    unittest.main()
