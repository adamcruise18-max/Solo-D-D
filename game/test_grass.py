"""Tests for game/grass.py. Run: python3 game/test_grass.py (the last test needs bpy)."""
import os
import sys
import unittest

import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import grass as G  # noqa: E402


class Ob:
    def __init__(self, name):
        self.name, self.visible = name, True


class Scene:
    def __init__(self, names):
        self.objects = [Ob(n) for n in names]


class Pure(unittest.TestCase):
    def test_names(self):
        self.assertEqual(G.chunk_name(12.0, -3, 5), 'grass_120_-3_5')
        self.assertEqual(G.parse_name('grass_120_-3_5'), (-30.0, 66.0, 6.0))
        for n in ('grass_blades', 'yard_grass_winter', 'grass_1_2', 'grass_x_1_2'):
            self.assertIsNone(G.parse_name(n))

    def test_in_polys(self):
        sq = [(0, 0), (10, 0), (10, 10), (0, 10)]
        got = G.in_polys([5, 15, -1, 9.9], [5, 5, 5, 0.1], [sq])
        self.assertEqual(got.tolist(), [True, False, False, True])

    def test_points_on_tris(self):
        T = [[(0, 0, 0), (10, 0, 0), (10, 10, 0)], [(0, 0, 0), (10, 10, 0), (0, 10, 0)]]
        P, idx = G.points_on_tris(T, 11, np.random.default_rng(1))
        self.assertLess(abs(len(P) - 1100), 3 * 1100 ** .5)
        self.assertTrue((P[:, :2] >= 0).all() and (P[:, :2] <= 10).all() and (P[:, 2] == 0).all())

    def test_points_on_map(self):
        g = np.zeros((20, 20), np.uint8)
        g[:, :10] = 1  # grass in the west half (x < 5 m)
        m = {'x0': 0.0, 'z0': 0.0, 'res': .5, 'grass': g, 'y': np.full((20, 20), 3.0, np.float32)}
        lot = [(0, 0), (2, 0), (2, 2), (0, 2)]
        P = G.points_on_map(m, 9, np.random.default_rng(2), lots=[lot], area=(0, 0, 10, 8))
        x, z = P[:, 0], -P[:, 1]
        self.assertGreater(len(P), 100)
        self.assertTrue((x < 5).all())                      # only on grass
        self.assertFalse(((x < 2) & (z < 2)).any())         # not in the lot
        self.assertTrue((z <= 8).all())                     # inside the area
        self.assertTrue((P[:, 2] == 3).all())               # at the map height

    def test_covered(self):
        T = [[(0, 0, 0), (2, 0, 0), (2, 1, 0)], [(0, 0, 0), (2, 1, 0), (0, 1, 0)]]  # a 2 x 1 m walk
        P = np.array([(1, .5, 0), (.3, .2, 0), (1, 1.6, 0), (-1, .5, 0), (5, 5, 0)])
        self.assertEqual(G.covered(P, T).tolist(), [True, True, False, False, False])
        self.assertEqual(G.covered(P, np.zeros((0, 3, 3))).tolist(), [False] * 5)

    def test_tufts(self):
        P = np.zeros((50, 3))
        V, Q, UV, R = G.tufts(P, 'lawn', np.random.default_rng(3))
        self.assertEqual(V.shape, (400, 3))
        self.assertEqual(Q.shape, (100, 4))                 # 2 quads = 4 triangles a tuft
        self.assertEqual(R.shape, (50,))
        self.assertTrue(np.allclose(V.reshape(50, 8, 3)[:, [0, 1, 4, 5], 2], -G.SINK))
        top = V.reshape(50, 8, 3)[:, 2, 2]
        lo, hi = G.KINDS['lawn']['height']
        self.assertTrue(((top >= lo - 1e-9) & (top <= hi + 1e-9)).all())
        cell = UV.reshape(50, 8, 2)
        for t in cell:  # every tuft stays in one atlas cell
            self.assertEqual(len({int(u * 2) for u in t[:, 0]}), 1)
            self.assertEqual(len({int(v * 2) for v in t[:, 1]}), 1)

    def test_frame(self):
        names = [G.chunk_name(12, i, j) for i in range(-5, 5) for j in range(-5, 5)] + ['house', 'grass_blades']
        sc = Scene(names)
        G.reset()
        n = G.frame(sc, (0, 0), radius=20)
        for ob in sc.objects:
            p = G.parse_name(ob.name)
            if p:
                d = np.hypot(max(abs(p[0]) - p[2], 0), max(abs(p[1]) - p[2], 0))
                self.assertEqual(ob.visible, bool(d < 20), ob.name)
            else:
                self.assertTrue(ob.visible)                 # other objects are not touched
        self.assertEqual(n, sum(o.visible for o in sc.objects if G.parse_name(o.name)))
        self.assertEqual(len(sc.objects), len(names))       # nothing deleted
        far = [o for o in sc.objects if o.name == G.chunk_name(12, 4, 4)][0]
        self.assertFalse(far.visible)
        G.frame(sc, (.5, .5), radius=20)                    # moved less than 1 m: no work
        G.frame(sc, (60, 60), radius=20)
        self.assertTrue(far.visible)

    def test_in_view(self):
        C = [((i + .5) * 12, (j + .5) * 12) for i in range(10) for j in range(10)]
        r = G.in_view(C, [100] * len(C), 12, 22)
        self.assertLessEqual(r['max_chunks'], 25)
        self.assertEqual(r['max_tris'], r['max_chunks'] * 100)


class Build(unittest.TestCase):
    def test_build_yard_lawn(self):
        try:
            import bpy
        except ImportError:
            self.skipTest('no bpy')
        me = bpy.data.meshes.new('lawn')
        me.from_pydata([(0, 0, 1), (30, 0, 1), (30, 20, 1), (0, 20, 1)], [], [(0, 1, 2, 3)])
        me.materials.append(bpy.data.materials.new('yard_grass_winter'))
        ob = bpy.data.objects.new('yard_ground', me)
        bpy.context.scene.collection.objects.link(ob)
        rep = G.build(bpy.context.scene, [ob], log=lambda *a: None)
        chunks = [o for o in bpy.data.objects if G.parse_name(o.name)]
        self.assertEqual(rep['chunks'], len(chunks))
        n = 600 * G.KINDS['lawn']['density']
        self.assertLess(abs(rep['tufts'] - n), 4 * n ** .5)
        self.assertEqual(rep['tris'], 4 * rep['tufts'])
        self.assertEqual(sum(len(o.data.polygons) for o in chunks) * 2, rep['tris'])
        for o in chunks:
            self.assertEqual([m.name for m in o.data.materials], ['grass_blades'])
            self.assertEqual({u.name for u in o.data.uv_layers}, {'UVMap', 'tuft'})
            zs = [v.co.z + o.location.z for v in o.data.vertices]
            self.assertGreaterEqual(min(zs), 1 - G.SINK - 1e-5)

    def test_build_reads_world_place_of_parented_yards(self):
        """Yards hang under a house empty; the tufts must stand on the lawn in the world, not at
        the lawn's local place (bug: no blades in the ring 1 front yards)."""
        try:
            import bpy
        except ImportError:
            self.skipTest('no bpy')
        for o in [o for o in bpy.data.objects if G.parse_name(o.name)]:
            bpy.data.objects.remove(o)
        root = bpy.data.objects.new('house_x', None)
        bpy.context.scene.collection.objects.link(root)
        root.location = (200.0, -120.0, 3.0)
        me = bpy.data.meshes.new('lawn2')
        me.from_pydata([(-5, -5, 0), (5, -5, 0), (5, 5, 0), (-5, 5, 0)], [], [(0, 1, 2, 3)])
        mat = bpy.data.materials.new('yard_grass_winter')
        me.materials.append(mat)
        ob = bpy.data.objects.new('x_ground0', me)
        bpy.context.scene.collection.objects.link(ob)
        ob.parent = root  # no depsgraph update after this, as in yard_build.build_houses
        try:
            rep = G.build(bpy.context.scene, [ob], log=lambda *a: None)
            self.assertGreater(rep['tufts'], 500)
            for o in [o for o in bpy.data.objects if G.parse_name(o.name)]:
                xs = [v.co.x + o.location.x for v in o.data.vertices]
                ys = [v.co.y + o.location.y for v in o.data.vertices]
                self.assertGreater(min(xs), 194)
                self.assertLess(max(ys), -114)
        finally:  # leave bpy as it was for the other tests
            for o in [o for o in bpy.data.objects if G.parse_name(o.name)] + [ob, root]:
                bpy.data.objects.remove(o)
            bpy.data.meshes.remove(me)
            bpy.data.materials.remove(mat)

    def test_no_tufts_under_walks(self):
        try:
            import bpy
        except ImportError:
            self.skipTest('no bpy')
        made = []
        def flat(name, mat, x0, y0, x1, y1, z):
            me = bpy.data.meshes.new(name)
            me.from_pydata([(x0, y0, z), (x1, y0, z), (x1, y1, z), (x0, y1, z)], [], [(0, 1, 2, 3)])
            m = bpy.data.materials.get(mat)
            own = m is None
            m = m or bpy.data.materials.new(mat)
            me.materials.append(m)
            ob = bpy.data.objects.new(name, me)
            bpy.context.scene.collection.objects.link(ob)
            made.append((ob, me, m if own else None))
            return ob
        for o in [o for o in bpy.data.objects if G.parse_name(o.name)]:
            bpy.data.objects.remove(o)
        lawn = flat('w_ground0', 'yard_grass_winter', 500, 500, 520, 510, 0)
        walk = flat('w_ground1', 'yard_concrete_sidewalk', 508, 500, 510, 510, .02)
        try:
            G.build(bpy.context.scene, [lawn, walk], log=lambda *a: None)
            xs = []
            for o in [o for o in bpy.data.objects if G.parse_name(o.name)]:
                co = np.array([v.co for v in o.data.vertices])[::8] + np.array(o.location)
                xs += co[:, 0].tolist()
            xs = np.array(xs)
            self.assertGreater(len(xs), 1000)
            self.assertEqual(int(((xs > 508.4) & (xs < 509.6)).sum()), 0)
        finally:
            for o in [o for o in bpy.data.objects if G.parse_name(o.name)]:
                bpy.data.objects.remove(o)
            for ob, me, m in made:
                bpy.data.objects.remove(ob)
                bpy.data.meshes.remove(me)
                if m is not None:
                    bpy.data.materials.remove(m)

    def test_material_lights_cards_as_ground(self):
        try:
            import bpy
        except ImportError:
            self.skipTest('no bpy')
        m = G.material()
        b = m.node_tree.nodes['Principled BSDF']
        if not b.inputs['Base Color'].is_linked:
            self.skipTest('no grass card texture here')
        up = b.inputs['Normal'].links[0].from_node
        self.assertEqual(up.bl_idname, 'ShaderNodeCombineXYZ')
        self.assertEqual(tuple(round(up.inputs[k].default_value, 3) for k in 'XYZ'), (0, 0, 1))
        self.assertEqual(b.inputs['Base Color'].links[0].from_node.operation, 'MULTIPLY')

    def test_tufts_are_short(self):
        for k in ('lawn', 'world'):
            self.assertLessEqual(G.KINDS[k]['height'][1], .25)


if __name__ == '__main__':
    unittest.main()
