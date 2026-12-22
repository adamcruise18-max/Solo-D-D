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


class LoadBuilding(unittest.TestCase):
    def test_place_dna_gives_the_texture_block(self):
        import json
        import tempfile
        with tempfile.TemporaryDirectory() as root:
            dna, places, outside = (os.path.join(root, k) for k in ('dna', 'places', 'outside'))
            for d in (dna, places, outside):
                os.makedirs(d)
            ex = {'use': 'shop', 'footprint': [[-5, -10], [5, -10], [5, 0], [-5, 0]], 'roof': {'type': 'flat'}}
            json.dump({'id': 's1', 'exterior': ex}, open(os.path.join(outside, 's1.json'), 'w'))
            tex = {'id': 's1', 'year': 1989, 'condition': .39, 'walls': None, 'roof': None,
                   'renovations': [], 'use': 'shop', 'roof_shape': 'flat'}
            json.dump({'schema': 'place-dna/1', 'id': 's1', 'texture': tex}, open(os.path.join(places, 's1.json'), 'w'))
            b = YB.load_building({'id': 's1', 'use': 'shop'}, dna, outside, places)
            self.assertEqual(b['exterior'], ex)
            self.assertEqual((b['texture']['year'], b['texture']['condition'], b['texture']['use']), (1989, .39, 'shop'))
            b = YB.load_building({'id': 's1', 'use': 'shop'}, dna, outside, os.path.join(root, 'none'))
            self.assertEqual(b['texture'], {'id': 's1', 'use': 'shop'})


if __name__ == '__main__':
    unittest.main()
