"""Tests for tools/outdoor/plants.py (bpy). Run: python3 tools/outdoor/test_plants.py"""
import os
import sys
import unittest

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy  # noqa: E402,F401
import plants  # noqa: E402

TREE_MAX, SHRUB_MAX = 15000, 3000  # home block thread budget, 2026-12-22
SHRUBS = {'arborvitae', 'laurel', 'rhododendron', 'boxwood', 'juniper'}


def tris(me):
    return sum(len(p.vertices) - 2 for p in me.polygons)


def seg_dist(p, a, b):
    ab = b - a
    t = 0 if ab.length_squared == 0 else max(0, min(1, (p - a).dot(ab) / ab.length_squared))
    return (a + ab * t - p).length


class Plants(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.built = {}
        for sp in plants.SPECIES:
            ob = plants.make(sp, plants.DEFAULT_H[sp], 1)
            cls.built[sp] = (ob, plants.make.last_limbs)

    def test_budget(self):
        for sp, (ob, _) in self.built.items():
            n = tris(ob.data)
            self.assertEqual(n, ob.data['tris'], sp)
            self.assertLessEqual(n, SHRUB_MAX if sp in SHRUBS else TREE_MAX, sp)
            self.assertGreater(n, 300, sp)

    def test_materials(self):
        leaves = {ob.data.materials[1].name for ob, _ in self.built.values()}
        self.assertEqual(leaves, {'plant_leaves'})  # one shared leaf material
        for sp, (ob, _) in self.built.items():
            self.assertEqual(len(ob.data.materials), 2, sp)
            self.assertTrue(ob.data.materials[0].name.startswith('plant_bark_'), sp)
            used = {p.material_index for p in ob.data.polygons}
            self.assertEqual(used, {0, 1}, sp)

    def test_leaf_uvs_stay_in_one_cell(self):
        for sp, (ob, _) in self.built.items():
            uv = ob.data.uv_layers.active.data
            for p in ob.data.polygons:
                if p.material_index != 1:
                    continue
                us = [uv[i].uv[0] for i in p.loop_indices]
                vs = [uv[i].uv[1] for i in p.loop_indices]
                self.assertTrue(0 <= min(us) and max(us) <= 1 and 0 <= min(vs) and max(vs) <= 1, sp)
                self.assertEqual(int(min(us) * 8 + 1e-6), int(max(us) * 8 - 1e-6), sp)  # one cell wide
                self.assertEqual(int(min(vs) * 4 + 1e-6), int(max(vs) * 4 - 1e-6), sp)

    def test_bark_uvs_not_stretched(self):
        for sp, (ob, _) in self.built.items():
            uv = ob.data.uv_layers.active.data
            for p in ob.data.polygons:
                if p.material_index != 0:
                    continue
                vs = [uv[i].uv[1] for i in p.loop_indices]
                self.assertGreater(max(vs) - min(vs), 0, sp)  # v runs along the limb
                break

    def test_limbs_connect(self):
        """Every limb starts on an earlier limb (or at the ground): no floating branches."""
        for sp, (_, limbs) in self.built.items():
            for i, (pts, radii) in enumerate(limbs):
                if pts[0].z <= .01:
                    continue
                best = min(seg_dist(pts[0], a, b) - max(ra, rb)
                           for q, rr in limbs[:i] for a, b, ra, rb in zip(q, q[1:], rr, rr[1:]))
                self.assertLessEqual(best, .02, f'{sp} limb {i} floats {best:.3f} m')

    def test_base_on_ground(self):
        for sp, (ob, _) in self.built.items():
            zs = [v.co.z for v in ob.data.vertices]
            self.assertGreaterEqual(min(zs), -.3, sp)
            self.assertLess(min(zs), .05, sp)
            self.assertLess(max(zs), plants.DEFAULT_H[sp] * 1.25, sp)

    def test_same_seed_same_plant(self):
        a = plants.make('red_maple', 9, 4)
        b = plants.make('red_maple', 9, 4)
        c = plants.make('red_maple', 9, 5)
        va = [tuple(v.co) for v in a.data.vertices]
        self.assertEqual(va, [tuple(v.co) for v in b.data.vertices])
        self.assertNotEqual(va, [tuple(v.co) for v in c.data.vertices])


    def test_low_version(self):
        for sp in plants.SPECIES:
            lo = plants.make(sp, plants.DEFAULT_H[sp], 1, lod=1)
            full = self.built[sp][0]
            self.assertLess(tris(lo.data), tris(full.data) * .6, sp)
            z = lambda o: max(v.co.z for v in o.data.vertices)  # noqa: E731
            self.assertAlmostEqual(z(lo), z(full), delta=plants.DEFAULT_H[sp] * .12, msg=sp)

    def test_street_trees(self):
        pts = [(0, 10.0, 20.0, 15.0), (1, 30.0, 20.0, 30.0), (0, 50.0, 20.0, 8.0), (1, 5.0, 5.0, 12.0)]
        lot = [(0, 0), (8, 0), (8, 8), (0, 8)]  # the last point is in this lot
        obs = plants.place_trees(pts, lambda x, z: 2.0, lots=[lot])
        self.assertEqual(len(obs), 3)
        for ob, (kind, x, z, h) in zip(obs, pts):
            sp = plants.tree_species(kind, x, z, h)
            self.assertEqual(sp in ('douglas_fir', 'western_red_cedar'), kind == 1)
            self.assertEqual(tuple(round(c, 3) for c in ob.location), (x, -z, 2.0))
            self.assertAlmostEqual(ob.scale[0] * plants.DEFAULT_H[sp], h, places=4)
            self.assertIn('_plant_', ob.name)
        self.assertEqual(plants.tree_species(0, 50.0, 20.0, 30.0) != 'flowering_cherry', True)


if __name__ == '__main__':
    unittest.main()
