"""Tests for the yard QA build helpers. Run: python3 tools/outdoor/test_yard_build.py"""
import os
import sys
import unittest

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [HERE, os.path.join(HERE, '..', '..', 'game')]

import bpy  # noqa: E402
import yard_build as YB  # noqa: E402


def area(h):
    return abs(sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(h, h[1:] + h[:1]))) / 2


class Footprints(unittest.TestCase):
    def test_hull_drops_inner_and_middle_points(self):
        h = YB.hull([(0, 0), (2, 0), (1, 0), (2, 2), (0, 2), (1, 1), (0, 1)])
        self.assertEqual(sorted(h), [(0, 0), (0, 2), (2, 0), (2, 2)])
        self.assertAlmostEqual(area(h), 4)

    def test_one_outline_per_old_building(self):
        bpy.ops.wm.read_factory_settings(use_empty=True)
        bpy.ops.mesh.primitive_cube_add(size=1, location=(0, 0, 0))
        a = bpy.context.object
        bpy.ops.mesh.primitive_cube_add(size=2, location=(10, -20, 0))
        bpy.context.object.select_set(True)
        a.select_set(True)
        bpy.context.view_layer.objects.active = a
        bpy.ops.object.join()
        fps = sorted(YB.footprints(a), key=area)
        self.assertEqual(len(fps), 2)
        self.assertAlmostEqual(area(fps[0]), 1, places=3)
        self.assertAlmostEqual(area(fps[1]), 4, places=3)
        # game z is minus Blender y
        self.assertAlmostEqual(sum(p[1] for p in fps[1]) / len(fps[1]), 20, places=3)


if __name__ == '__main__':
    unittest.main()
