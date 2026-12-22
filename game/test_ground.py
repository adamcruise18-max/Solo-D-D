"""Tests for game/groundlook.py and game/build_ground.py (spec: design/world-ground.md).
Run: python game/test_ground.py   (the bpy tests skip without the bpy module or the texture library)"""
import json
import math
import os
import tempfile
import re
import sys
import unittest

import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
sys.path.insert(0, HERE)
import groundlook as G  # noqa: E402

try:
    import bpy
    import build_ground as BG
    import build_exterior as X
    X.tex_root()
except (ImportError, FileNotFoundError):  # no bpy or no texture library here: skip those tests
    bpy = None


def box(x0, y0, z0, x1, y1, z1):
    """A closed box as its own corners and 6 quads (game frame: x east, y up, z south)."""
    co = [(x, y, z) for x in (x0, x1) for y in (y0, y1) for z in (z0, z1)]
    quads = [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)]
    return co, quads


def soup(*parts):
    """Parts -> (co, flat face corners, face sizes), each part with its own corners."""
    co, flat, sizes = [], [], []
    for pco, faces in parts:
        o = len(co)
        co += pco
        for f in faces:
            flat += [o + i for i in f]
            sizes.append(len(f))
    return np.array(co, float), np.array(flat), np.array(sizes)


def cyl(x, z, y0, y1, r, n, dx=0.0, top=None):
    """A three.js-like cylinder (or cone with top=0): side and fan caps, 4 n (cone 2 n) triangles."""
    rt = r if top is None else top
    ring = [(math.cos(2 * math.pi * i / n), math.sin(2 * math.pi * i / n)) for i in range(n)]
    co = [(x + r * c, y0, z + r * s) for c, s in ring] + [(x + dx + rt * c, y1, z + rt * s) for c, s in ring]
    co += [(x, y0, z), (x + dx, y1, z)]
    b, t, cb, ct = 0, n, 2 * n, 2 * n + 1
    faces = []
    for i in range(n):
        j = (i + 1) % n
        faces.append((cb, b + j, b + i))
        if rt > 0:
            faces += [(b + i, b + j, t + j), (b + i, t + j, t + i), (ct, t + i, t + j)]
        else:
            faces.append((b + i, b + j, t + i))
    return co, faces


def split_tris(pco, faces):
    """The same part as loose triangles: every triangle has its own copy of its corners."""
    co, out = [], []
    for f in faces:
        for t in ((f[0], f[1], f[2]), (f[0], f[2], f[3])):
            out.append(tuple(range(len(co), len(co) + 3)))
            co += [pco[i] for i in t]
    return co, out


class Palette(unittest.TestCase):
    def test_palette_is_the_street_builder_palette(self):
        with open(os.path.join(ROOT, 'src/render/streets/geometry.js'), encoding='utf8') as f:
            src = f.read()
        js = dict(re.findall(r'(\w+): col\(0x([0-9a-f]{6})\)', src))
        for name, (hexcol, _surface) in G.PALETTE.items():
            self.assertEqual(int(js[name], 16), hexcol, name)

    def test_surfaces_have_contract_keys(self):
        with open(os.path.join(ROOT, 'art/textures/dna-materials.json'), encoding='utf8') as f:
            mats = json.load(f)['materials']
        for surface, key in G.SURFACE_KEY.items():
            if key is not None:
                self.assertIn(key, mats, surface)
        self.assertIn('grass_winter', mats)

    def test_classify(self):
        cols = np.array([G.linear(G.PALETTE[n][0]) for n in ('ground', 'asphaltMinor', 'concrete', 'pool', 'track')])
        self.assertEqual(list(G.classify(cols)), ['grass', 'asphalt', 'concrete', '', ''])
        # small shifts (season look, rounding) keep the surface; a far colour gets none
        self.assertEqual(list(G.classify(cols[:3] + 0.02)), ['grass', 'asphalt', 'concrete'])
        self.assertEqual(list(G.classify(np.array([[1.0, 0.0, 1.0]]))), [''])

    def test_keys(self):
        k = G.keys_for(np.array(['grass', 'asphalt', '', 'wood']), grass='grass_overgrown')
        self.assertEqual(k, ['grass_overgrown', 'asphalt_road', None, 'needles'])


class Islands(unittest.TestCase):
    def test_welded_triangles_are_one_island(self):
        co, flat, sizes = soup(split_tris(*box(0, 0, 0, 1, 1, 1)), box(5, 0, 5, 6, 1, 6))
        isl = G.islands(co, flat, sizes)
        self.assertEqual(len(set(isl[:12])), 1)
        self.assertEqual(len(set(isl)), 2)

    def test_tree_parts_follow_the_trunk(self):
        lot = [(0, 0), (10, 0), (10, 10), (0, 10)]
        # trunk 1 m inside the lot edge, a wide crown cone (here a box) over the edge, a branch
        trunk = box(8.7, 0, 4.7, 9.3, 3, 5.3)
        crown = box(3, 3, -1, 15, 9, 11)
        bco, bq = box(9.3, 2.0, 4.9, 12.5, 2.1, 5.1)  # a branch going up and out over the lot edge
        branch = ([(x, y + (x - 9.3) * 0.6, z) for x, y, z in bco], bq)
        far = box(20, 0, 20, 21, 2, 21)
        co, flat, sizes = soup(trunk, crown, branch, far)
        gone, n = G.cut_faces(co, flat, sizes, [lot])
        self.assertEqual(n, 3)
        self.assertTrue(gone[:18].all())
        self.assertFalse(gone[18:].any())

    def test_base_on_a_slope(self):
        # a big crown whose corners sit 0.4 m lower on the east side (drape per corner)
        pco, faces = box(-6, 3, -6, 6, 8, 6)
        pco = [(x, y - (0.4 if x > 0 and y < 4 else 0), z) for x, y, z in pco]
        co, flat, sizes = soup((pco, faces))
        bx, bz = G.bases(co, flat, sizes, G.islands(co, flat, sizes))[0]['mean']
        self.assertAlmostEqual(bx, 0, places=6)
        self.assertAlmostEqual(bz, 0, places=6)

    def test_keep_and_pad(self):
        lot = [(0, 0), (10, 0), (10, 10), (0, 10)]
        car = box(4, 0, 1, 8, 1.5, 3)            # on a road inside the lot
        bin_ = box(10.3, 0, 5, 10.8, 1, 5.5)      # 0.3 m outside the lot
        co, flat, sizes = soup(car, bin_)
        on_road = lambda x, z: z < 3.5  # noqa: E731
        gone, n = G.cut_faces(co, flat, sizes, [lot], keep=on_road)
        self.assertEqual(n, 0)
        gone, n = G.cut_faces(co, flat, sizes, [lot], keep=on_road, pad=0.6)
        self.assertEqual(n, 1)
        self.assertTrue(gone[6:].all())

    def test_l_shaped_walls_go_by_most_corners(self):
        # walls of an L-shaped house: the mean of the foot is in the notch, outside the polygon
        L = [(0, 0), (12, 0), (12, 3), (3, 3), (3, 12), (0, 12)]
        co, quads = [], []
        for i in range(len(L)):
            (xa, za), (xb, zb) = L[i], L[(i + 1) % len(L)]
            o = len(co)
            co += [(xa, 0, za), (xb, 0, zb), (xb, 3, zb), (xa, 3, za)]
            quads.append((o, o + 1, o + 2, o + 3))
        co, flat, sizes = soup((co, quads))
        mean = G.bases(co, flat, sizes, G.islands(co, flat, sizes))[0]['mean']
        self.assertFalse(G.inside(L, *mean))
        gone, n = G.cut_faces(co, flat, sizes, [L])
        self.assertEqual(n, 1)


    def test_meet_takes_a_shed_in_front_of_a_door(self):
        zone = [(0, 0), (1.5, 0), (1.5, 1.5), (0, 1.5)]     # in front of a door at x 0..1.5
        shed = box(-3, 0, 1.2, 4, 3, 6)                      # its front wall crosses the zone, corners outside
        side = box(2.0, 0, 0, 5, 3, 1.4)                     # beside the zone, 0.5 m away
        co, flat, sizes = soup(shed, side)
        self.assertEqual(G.cut_faces(co, flat, sizes, [zone], pad=0.3)[1], 0)
        gone, n = G.cut_faces(co, flat, sizes, [zone], meet=True)
        self.assertEqual(n, 1)
        self.assertTrue(gone[:6].all() and not gone[6:].any())

    def test_long_fence_ends_at_the_lot_edge(self):
        # a fence of 20 welded 2 m panels, x -3.5..36.5, crosses the lot: most of it is outside, so it
        # does not go whole; with long_m only the faces whose centre is in the lot go
        lot = [(0, 0), (10, 0), (10, 10), (0, 10)]
        co, flat, sizes = soup(*[box(-3.5 + 2 * k, 0, 5, -1.5 + 2 * k, 1.2, 5.1) for k in range(20)])
        gone, n = G.cut_faces(co, flat, sizes, [lot])
        self.assertEqual(n, 0)
        gone, n = G.cut_faces(co, flat, sizes, [lot], long_m=8.0)
        self.assertEqual(n, 1)
        self.assertEqual(int(gone.sum()), 30)  # 4 panels in the lot, 5 faces of the next, 1 end face
        self.assertFalse(gone[:6].any())
        gone, n = G.cut_faces(co, flat, sizes, [lot], keep=lambda x, z: x < 5, long_m=8.0)
        self.assertEqual(int(gone.sum()), 16)  # faces with the centre at x < 5 stay

    def test_wide_crown_is_not_sliced(self):
        # a tree outside the lot whose wide crown hangs over it: tall, so not a long low island
        lot = [(0, 0), (10, 0), (10, 10), (0, 10)]
        co, flat, sizes = soup(box(14, 0, 4.7, 14.6, 3, 5.3), box(5, 3, -1, 24, 9, 11))
        gone, n = G.cut_faces(co, flat, sizes, [lot], long_m=8.0)
        self.assertEqual(n, 0)
        self.assertFalse(gone.any())



def sill(x0, z, y=1.0, out=-1):
    """A sill as the old street builder makes it: wall along x at z, front 0.1 m toward z + out*0.1."""
    L0, R0 = (x0, y, z), (x0 + 1.4, y, z)
    L1, R1 = (x0, y, z + out * 0.1), (x0 + 1.4, y, z + out * 0.1)
    Lb, Rb = (x0, y - 0.06, z + out * 0.1), (x0 + 1.4, y - 0.06, z + out * 0.1)
    return [L1, R1, R0, L0, Rb, Lb], [(0, 1, 2), (0, 2, 3), (4, 5, 0), (4, 0, 1)]


class OldWindows(unittest.TestCase):
    def test_window_over_a_sill(self):
        co, flat, sizes = soup(sill(10, 5), box(20, 0, 20, 21, 2, 21))
        quads, keys = G.sill_windows(co, flat, sizes)
        self.assertEqual(keys, ['frame', 'glass', 'frame'])
        q = np.asarray(quads)
        frame, glass, bar = q
        np.testing.assert_allclose(sorted(set(frame[:, 0].round(3))), [10.045, 11.355])
        np.testing.assert_allclose(sorted(set(frame[:, 1].round(3))), [1.0, 2.1])
        np.testing.assert_allclose(frame[:, 2], 5 - 0.005)  # 5 mm out, toward the sill front (-z)
        np.testing.assert_allclose(sorted(set(glass[:, 1].round(3))), [1.09, 2.01])
        np.testing.assert_allclose(glass[:, 2], 5 - 0.01)
        np.testing.assert_allclose(sorted(set(bar[:, 0].round(3))), [10.665, 10.735])
        # faces look out of the wall (-z here): right-hand normal of the quad
        n = np.cross(frame[1] - frame[0], frame[2] - frame[0])
        self.assertLess(n[2], 0)

    def test_no_window_for_other_parts(self):
        co, flat, sizes = soup(box(0, 0, 0, 1.4, 0.06, 0.1), box(5, 0, 5, 6, 1, 6))
        quads, keys = G.sill_windows(co, flat, sizes)
        self.assertEqual(len(quads), 0)


class Polygons(unittest.TestCase):
    def test_plan_polygon(self):
        place = {'x': 100, 'z': 50, 'yaw_deg': 90}
        (x, z), = G.plan_polygon(place, [(0, -10)])  # plan -z (into the house) -> world +x at yaw 90
        self.assertAlmostEqual(x, 110)
        self.assertAlmostEqual(z, 50)

    def test_lot_polygon(self):
        place = {'x': 0, 'z': 0, 'yaw_deg': 0}
        poly = G.lot_polygon(place, {'x0': -5, 'x1': 6, 'z0': -20, 'z1': 7})
        self.assertEqual(sorted(poly), [(-5, -20), (-5, 7), (6, -20), (6, 7)])
        self.assertTrue(G.inside(poly, 0, 0))

    def test_near(self):
        sq = [(0, 0), (4, 0), (4, 4), (0, 4)]
        self.assertTrue(G.near(sq, 4.4, 2, 0.5))
        self.assertFalse(G.near(sq, 4.6, 2, 0.5))
        self.assertTrue(G.near(sq, 2, 2, 0))


class Trees(unittest.TestCase):
    """Old street trees: the parts of treeGeo in src/render/streets/geometry.js."""
    def test_tree_shapes_are_the_street_builder_shapes(self):
        with open(os.path.join(ROOT, 'src/render/streets/geometry.js')) as f:
            js = f.read()
        self.assertIn('P.branch = painted(new CylinderGeometry(0.03, 0.08, 1, 4)', js)  # 16 triangles
        self.assertIn('new IcosahedronGeometry(1, 0)', js)  # 20 triangles
        self.assertEqual(G.TREE_TRIS, (16, 20))

    def test_tree_parts_go_and_other_props_stay(self):
        go = [  # broadleaf at (10, 10), 10 m, foot at y 1; fir at (30, 10), 12 m
            cyl(10, 10, 1, 6, .2, 6), cyl(11.5, 10, 6.5, 9, .08, 4, dx=1.5), cyl(12.5, 10, 8, 9.5, .05, 4, dx=1),
            cyl(11.9, 10, 6.6, 8, 1.2, 10, top=0),
            cyl(30, 10, 0, 3.6, .2, 6), cyl(30, 10, 2, 8.6, 2.4, 7, top=0), cyl(30, 10, 5.9, 11.3, 1.7, 7, top=0)]
        stay = [
            box(10.9, 7, 9.9, 11.7, 7.12, 10.04),   # lamp head (12 triangles) up in the crown
            box(12, 1, 9, 16, 2.5, 11),             # car under the tree
            cyl(12, 10, 1, 2, .08, 4),              # post at ground level (16 triangles)
            cyl(18, 10, 6.5, 9, .08, 4, dx=1),      # branch-like part 8 m out (past 0.45 h + 1)
            box(0, 1, 9.9, 20, 2, 10.1),            # fence through the tree point (too long)
            box(10.1, 1, 10.1, 10.5, 2.2, 10.5)]    # post box 0.4 m from the trunk axis (seen on cell 1,-1)
        co, flat, sizes = soup(*go, *stay)
        trees = [(0, 10.0, 10.0, 10.0), (1, 30.0, 10.0, 12.0), (0, 60.0, 60.0, 8.0)]  # last: no tree there
        gone, n = G.tree_faces(co, flat, sizes, trees)
        self.assertEqual(n, len(go))
        k = sum(len(f) for _, f in go)
        self.assertTrue(gone[:k].all())
        self.assertFalse(gone[k:].any())

    def test_draped_fir_cone_on_a_slope(self):
        # the drape moves big parts (over 8 m) per corner: the skirt cone of a big fir follows the slope
        trunk = cyl(30, 10, 0, 7, .3, 6)
        cco, cf = cyl(30, 10, 3, 9, 4.6, 7, top=0)
        cco = [(x, y + .4 * (x - 30), z) for x, y, z in cco]
        co, flat, sizes = soup(trunk, (cco, cf))
        gone, n = G.tree_faces(co, flat, sizes, [(1, 30.0, 10.0, 20.0)])
        self.assertEqual(n, 2)
        self.assertTrue(gone.all())

    def test_tree_points(self):
        with tempfile.TemporaryDirectory() as d:
            for name, t in (('0_0', [[0, 100, 200, 150]]), ('-1_1', [[1, 10, 2550, 300]])):
                with open(os.path.join(d, name + '.json'), 'w') as f:
                    json.dump({'t': t}, f)
            pts = G.tree_points([(0, 0), (-1, 1), (5, 5)], d)
        self.assertEqual(pts, [(0, 10.0, 20.0, 15.0), (1, -255.0, 511.0, 30.0)])


class Grade(unittest.TestCase):
    """Cut the ground under buildings down to below the floor (spec: Grade the ground under buildings)."""
    sq = [(0, 0), (10, 0), (10, 10), (0, 10)]

    def test_inside_apron_bank_and_far(self):
        xz = np.array([(5, 5), (12, 5), (16, 5), (30, 5), (5, -3)], float)
        y = np.array([2.0, 2.0, 2.0, 2.0, 0.5])
        out = G.grade_heights(xz, y, [(self.sq, 1.0)])
        np.testing.assert_allclose(out, [0.8, 0.8, 0.8 + 0.5 * 2, 2.0, 0.5])  # far: under the bank; last: lower, stays

    def test_layers_move_together(self):
        xz = np.array([(5, 5), (5.004, 5), (8, 8)], float)
        y = np.array([2.0, 2.02, 1.9])
        out = G.grade_heights(xz, y, [(self.sq, 1.0)])
        np.testing.assert_allclose(out, [0.8, 0.82, 0.8])

    def test_layer_keeps_its_lift(self):
        # a road corner 3 cm over the base, with no base corner at the same place: the cut comes from
        # the base under it, so the road stays 3 cm over the cut base (no z-fight)
        xz = np.array([(5, 5), (5.5, 5.5)], float)
        out = G.grade_heights(xz, np.array([2.0, 2.03]), [(self.sq, 1.0)], base=lambda i: np.array([2.0, 2.0])[i])
        np.testing.assert_allclose(out, [0.8, 0.83])

    def test_lowest_under(self):
        tris = np.array([[(0, 1, 0), (10, 1, 0), (0, 1, 10)], [(0, 3, 0), (4, 3, 0), (0, 3, 4)],
                         [(0, 0, 0), (0, 5, 0), (0, 0, 9)]], float)  # game x, y, z; the last is a wall
        out = G.lowest_under(np.array([(1, 1), (8, 1), (20, 20)], float), tris)
        np.testing.assert_allclose(out[:2], [1, 1])
        self.assertTrue(np.isnan(out[2]))

    def test_building_sites(self):
        place = {'x': 100.0, 'z': 50.0, 'yaw_deg': 90.0, 'ground_y': 3.0}
        ex = {'footprint': [(0, 0), (4, 0), (4, -6), (0, -6)], 'foundation_h': 0.6,
              'annexes': [{'footprint': [(4, 0), (9, 0), (9, -3), (4, -3)]}]}
        sites = G.building_sites(place, ex)
        self.assertEqual(len(sites), 2)
        np.testing.assert_allclose(sites[0][0][1], (100.0, 54.0), atol=1e-9)  # plan x 4 -> world +z (yaw 90)
        self.assertAlmostEqual(sites[0][1], 3.6)
        self.assertAlmostEqual(sites[1][1], 3.6)  # annex takes the main foundation when it has none
        self.assertAlmostEqual(G.building_sites(place, {'footprint': ex['footprint']})[0][1], 3.45)

    def test_door_zones(self):
        place = {'x': 10.0, 'z': 20.0, 'yaw_deg': 0.0, 'ground_y': 0.0}
        fp = [(-4, 0), (4, 0), (4, -8), (-4, -8)]           # front wall 0 on z = 0, house toward -z
        ex = {'footprint': fp, 'doors': [{'wall': 0, 'at': 4.0, 'w': 0.9, 'kind': 'front'},
                                         {'wall': 2, 'at': 2.0, 'w': 0.9, 'kind': 'back'}],
              'annexes': [{'footprint': [(4, 0), (8, 0), (8, -4), (4, -4)],
                           'doors': [{'wall': 0, 'at': 2.0, 'w': 2.4, 'kind': 'garage'}]}]}
        z = G.door_zones(place, ex)
        self.assertEqual(len(z), 3)
        xs, zs = [p[0] for p in z[0]], [p[1] for p in z[0]]
        self.assertAlmostEqual(min(xs), 10.0 - 0.75)
        self.assertAlmostEqual(max(xs), 10.0 + 0.75)
        self.assertAlmostEqual(min(zs), 20.0)
        self.assertAlmostEqual(max(zs), 21.5)                # out = +z (away from the house)
        self.assertAlmostEqual(min(p[1] for p in z[1]), 20.0 - 8 - 1.5)  # back door: out = -z
        self.assertAlmostEqual(max(p[0] for p in z[2]) - min(p[0] for p in z[2]), 3.0)
        old = {'footprint': fp, 'doors': [], 'garage': {'wall': 0, 'at': 1.0, 'w': 2.4}}
        self.assertEqual(len(G.door_zones(place, old)), 1)

    def test_lowest_cap_counts(self):
        xz = np.array([(12, 5)], float)
        out = G.grade_heights(xz, np.array([3.0]), [(self.sq, 1.0), ([(14, 0), (20, 0), (20, 10), (14, 10)], 2.5)])
        np.testing.assert_allclose(out, [0.8])


class GrassMap(unittest.TestCase):
    """Top view of the layered ground: the cells draw roads and walks as layers on top of the grass."""
    def layered(self):
        # base: 10 x 10 m grass at y 0; a road strip x 4..6 at y 0.02 on top of it
        co = [(0, 0, 0), (10, 0, 0), (10, 0, 10), (0, 0, 10), (4, .02, 0), (6, .02, 0), (6, .02, 10), (4, .02, 10)]
        return np.array(co, float), np.arange(8), np.array([4, 4]), np.array(['grass', 'asphalt'], object)

    def test_road_on_top_has_no_grass(self):
        m = G.grass_map(*self.layered(), res=0.5)
        self.assertEqual(m['grass'].shape, (20, 20))  # rows along z, columns along x
        x = m['x0'] + (np.arange(20) + .5) * m['res']
        row = m['grass'][5]
        self.assertTrue((row[(x > 4) & (x < 6)] == 0).all())
        self.assertTrue((row[(x < 4) | (x > 6)] == 1).all())
        self.assertAlmostEqual(float(m['y'][5, 10]), 0.02, places=5)
        self.assertAlmostEqual(float(m['y'][5, 2]), 0.0, places=5)
        self.assertEqual(G.grass_at(m, [1, 5, 9, -3], [5, 5, 5, 5]).tolist(), [1, 0, 1, 0])

    def test_grass_on_top_wins(self):
        co, flat, sizes, surf = self.layered()
        surf = np.array(['asphalt', 'scrub'], object)  # rough grass strip on a car park
        m = G.grass_map(co, flat, sizes, surf, res=0.5)
        self.assertEqual(G.grass_at(m, [1, 5], [5, 5]).tolist(), [0, 1])

    def test_slope_height(self):
        co = np.array([(0, 0, 0), (8, 4, 0), (8, 4, 8), (0, 0, 8)], float)  # rises 1 m in 2 m to the east
        m = G.grass_map(co, np.arange(4), np.array([4]), np.array(['grass'], object), res=1.0)
        self.assertAlmostEqual(float(m['y'][3, 2]), 1.25, places=5)  # x 2.5
        self.assertTrue((m['grass'] == 1).all())


@unittest.skipIf(bpy is None, 'needs bpy and the texture library')
class Blender(unittest.TestCase):
    def setUp(self):
        bpy.ops.wm.read_factory_settings(use_empty=True)

    def mesh_obj(self, name, co, faces, colours=None):
        me = bpy.data.meshes.new(name)
        me.from_pydata([(x, -z, y) for x, y, z in co], [], faces)  # game -> Blender axes
        if colours is not None:
            ca = me.color_attributes.new('Color', 'BYTE_COLOR', 'CORNER')
            for p in me.polygons:
                for li in p.loop_indices:
                    ca.data[li].color = (*colours[p.index], 1.0)
        ob = bpy.data.objects.new(name, me)
        bpy.context.scene.collection.objects.link(ob)
        return ob

    def test_texture(self):
        grass, road, pool = (G.linear(G.PALETTE[n][0]) for n in ('lawn', 'asphalt', 'pool'))
        co = [(x, 0, z) for z in (0, 4, 8) for x in (0, 4, 8)]
        faces = [(0, 3, 4, 1), (1, 4, 5, 2), (3, 6, 7, 4), (4, 7, 8, 5)]
        vc = bpy.data.materials.new('ground_0_0_mat')
        ob = self.mesh_obj('ground_0_0', co, faces, [grass, grass, road, pool])
        ob.data.materials.append(vc)
        out = BG.texture([ob])
        me = ob.data
        names = [m.name for m in me.materials]
        self.assertEqual(names[0], 'ground_0_0_mat')
        self.assertIn('yard_grass_winter', names)
        self.assertIn('yard_asphalt_road', names)
        idx = [names[p.material_index] for p in me.polygons]
        self.assertEqual(idx, ['yard_grass_winter', 'yard_grass_winter', 'yard_asphalt_road', 'ground_0_0_mat'])
        self.assertEqual(out, {'grass_winter': 2, 'asphalt_road': 1, None: 1})
        uv = me.uv_layers.active.data
        for p in me.polygons:  # 1 UV = 1 m, top view, in world metres
            for li in p.loop_indices:
                v = me.vertices[me.loops[li].vertex_index].co
                self.assertAlmostEqual(uv[li].uv[0], v.x, places=4)
                self.assertAlmostEqual(uv[li].uv[1], v.y, places=4)

    def test_uv_world_metres(self):
        # cells other than 0,0 have a node offset (glTF translation 256, 0, 0 -> Blender x 256)
        g = G.linear(G.PALETTE['lawn'][0])
        ob = self.mesh_obj('ground_1_0', [(0, 0, 0), (4, 0, 0), (4, 0, 4), (0, 0, 4)], [(0, 3, 2, 1)], [g])
        ob.location = (256, 0, 0)
        bpy.context.view_layer.update()
        BG.texture([ob])
        me = ob.data
        us = sorted({round(d.uv[0], 4) for d in me.uv_layers.active.data})
        self.assertEqual(us, [256.0, 260.0])

    def test_grass_map(self):
        g, a = (G.linear(G.PALETTE[n][0]) for n in ('ground', 'asphalt'))
        co = [(0, 0, 0), (10, 0, 0), (10, 0, 10), (0, 0, 10), (4, .02, 0), (6, .02, 0), (6, .02, 10), (4, .02, 10)]
        ob = self.mesh_obj('ground_1_0', co, [(0, 3, 2, 1), (4, 7, 6, 5)], [g, a])
        ob.location = (256, 0, 0)
        bpy.context.view_layer.update()
        m = BG.grass_map(ob, res=0.5)
        self.assertAlmostEqual(m['x0'], 256.0)
        self.assertEqual(G.grass_at(m, [257, 261, 265], [5, 5, 5]).tolist(), [1, 0, 1])

    def test_drop_trees(self):
        (c1, f1), (c2, f2) = cyl(10, 10, 0, 5, .2, 6), box(10.9, 7, 9.9, 11.7, 7.12, 10.04)
        ob = self.mesh_obj('props_0_0', c1 + c2, f1 + [tuple(i + len(c1) for i in f) for f in f2])
        out = BG.drop_trees([ob], [(0, 10.0, 10.0, 10.0)])
        self.assertEqual(out, {'islands': 1, 'faces': len(f1)})
        self.assertEqual(len(ob.data.polygons), 6, 'the lamp head stays')

    def test_grade(self):
        g = G.linear(G.PALETTE['ground'][0])
        ob = self.mesh_obj('ground_1_0', [(0, 2, 0), (8, 2, 0), (8, 2, 8), (0, 2, 8)], [(0, 3, 2, 1)], [g])
        ob.location = (256, 0, 0)
        bpy.context.view_layer.update()
        out = BG.grade([ob], [([(258, 2), (262, 2), (262, 6), (258, 6)], 1.0)])
        self.assertEqual(out['corners'], 4)
        self.assertAlmostEqual(out['max_cut'], 1.2, places=5)
        for v in ob.data.vertices:
            self.assertAlmostEqual((ob.matrix_world @ v.co).z, 0.8, places=5)

    def test_grade_keeps_layers(self):
        g = G.linear(G.PALETTE['ground'][0])
        ob = self.mesh_obj('ground_2_0', [(0, 2, 0), (8, 2, 0), (8, 2, 8), (0, 2, 8),
                                          (3, 2.03, 3), (5, 2.03, 3), (5, 2.03, 5), (3, 2.03, 5)],
                           [(0, 3, 2, 1), (4, 7, 6, 5)], [g, g])
        bpy.context.view_layer.update()
        BG.grade([ob], [([(2, 2), (6, 2), (6, 6), (2, 6)], 1.0)])
        ys = [round((ob.matrix_world @ v.co).z, 4) for v in ob.data.vertices]
        self.assertEqual(ys, [0.8] * 4 + [0.83] * 4)

    def test_clear(self):
        lot = [(0, 0), (10, 0), (10, 10), (0, 10)]
        (c1, f1), (c2, f2) = box(2, 0, 2, 3, 2, 3), box(20, 0, 2, 21, 2, 3)
        ob = self.mesh_obj('props_0_0', c1 + c2, f1 + [tuple(i + 8 for i in f) for f in f2])
        walls = self.mesh_obj('wallsHouse_0_0', c1, f1)
        out = BG.clear([ob, walls], [lot])
        self.assertEqual(out, {'islands': 1, 'faces': 6})
        self.assertEqual(len(ob.data.polygons), 6)
        self.assertEqual(len(walls.data.polygons), 6, 'only names that start with the prefix')
        out = BG.clear([ob, walls], [lot], prefix=BG.OLD_HOUSES)
        self.assertEqual(len(walls.data.polygons), 0)

    def test_shell_ground(self):
        g = G.linear(G.PALETTE['ground'][0])
        gr = self.mesh_obj('ground_0_0', [(-5, 1.0, -9), (5, 1.0, -9), (5, 1.0, 2), (-5, 1.0, 2)], [(0, 3, 2, 1)], [g])  # in the apron
        oc, of = box(-3, 1, -7, 3, 4, -1)            # old house under the shell
        sc, sf = box(-3, 1, 1.0, 3, 3.5, 4)          # old shed 1.0 m in front of the door, corners outside the zone
        far, ff = box(12, 1, 12, 14, 3, 14)          # old shed far away: stays
        nb, nbf = box(3.5, 1, 2, 6, 3.5, 4)           # shed next to the shed in front: stays, so its coping stays
        walls = self.mesh_obj('wallsPlain_0_0', oc + sc + far + nb, of + [tuple(i + 8 for i in f) for f in sf]
                              + [tuple(i + 16 for i in f) for f in ff] + [tuple(i + 24 for i in f) for f in nbf])
        pc, pf = box(1, 1, -4, 1.5, 2, -3.5)          # prop in the footprint
        cc, cf = box(-3, 3.5, 3.89, 3, 3.74, 4.11)    # coping on the far edge of the shed in front: goes with the shed
        bc, bf = box(12, 1, 8, 12.5, 2, 8.5)          # bin 3.5 m from the far shed: stays
        nc, nf = box(-4.8, 1, -5, -4.6, 1.5, -3)      # bench on the ground beside the house: stays, goes down with the cut
        kc, kf = box(3.39, 3.5, 2, 3.61, 3.74, 4)     # coping of the shed next door, 0.4 m from the shed that goes: stays
        props = self.mesh_obj('props_0_0', pc + cc + bc + nc + kc, pf + [tuple(i + 8 for i in f) for f in cf]
                              + [tuple(i + 16 for i in f) for f in bf] + [tuple(i + 24 for i in f) for f in nf]
                              + [tuple(i + 32 for i in f) for f in kf])
        place = {'x': 0.0, 'z': 0.0, 'yaw_deg': 0.0, 'ground_y': 0.5}
        ex = {'footprint': [(-4, 0), (4, 0), (4, -8), (-4, -8)], 'foundation_h': 0.45,
              'doors': [{'wall': 0, 'at': 4.0, 'w': 0.9, 'kind': 'front'}]}
        bpy.context.view_layer.update()
        out = BG.shell_ground([gr, walls, props], [(place, ex)])
        self.assertEqual(out['old']['islands'], 1)
        self.assertEqual(out['doors']['islands'], 1)
        self.assertEqual(out['props']['islands'], 1)
        self.assertEqual(out['parts']['islands'], 1)
        self.assertEqual(len(walls.data.polygons), 12, 'the far shed and the shed next door stay')
        self.assertEqual(len(props.data.polygons), 18, 'the bin, the bench and the coping next door stay')
        self.assertAlmostEqual(out['grade']['max_cut'], 1.0 - (0.5 + 0.45 - 0.2), places=5)
        self.assertEqual(out['sink']['islands'], 1)
        vs = [props.matrix_world @ v.co for v in props.data.vertices]
        self.assertAlmostEqual(min(v.z for v in vs), 0.75, places=4)              # the bench stands on the cut ground
        self.assertAlmostEqual(max(v.z for v in vs if v.x > 11.9), 2.0, places=4)  # the bin has no ground under it: it stays

    def test_old_windows(self):
        co, tris = sill(10, 5)
        ob = self.mesh_obj('props_0_0', co, tris, [G.linear(0xece6da)] * 4)
        out = BG.old_windows([ob])
        self.assertEqual(out, {'windows': 1})
        self.assertEqual(len(ob.data.polygons), 4 + 3)
        ca = ob.data.color_attributes['Color']
        last = ob.data.polygons[5]  # the glass
        c = ca.data[last.loop_indices[0]].color
        np.testing.assert_allclose(c[:3], G.linear(0x3c4a55), atol=0.01)

    def test_clear_splits_a_long_rail_face(self):
        # one 24 m rail face (x -1..23) across the lot: its centre is outside, so face by face it
        # would stay; clear() first splits it into pieces of at most 1 m, then the lot pieces go
        lot = [(0, 0), (10, 0), (10, 10), (0, 10)]
        ob = self.mesh_obj('props_1_0', [(-1, 0.9, 5), (23, 0.9, 5), (23, 1.0, 5), (-1, 1.0, 5)], [(0, 1, 2, 3)])
        out = BG.clear([ob], [lot])
        self.assertEqual(out['islands'], 1)
        xs = [sum((ob.matrix_world @ ob.data.vertices[i].co).x for i in p.vertices) / len(p.vertices)
              for p in ob.data.polygons]
        self.assertFalse([x for x in xs if 0 < x < 10])
        self.assertTrue(any(x < 0 for x in xs) and any(x > 10 for x in xs))
        self.assertAlmostEqual(min(x for x in xs if x > 10), 10.5, places=3)


if __name__ == '__main__':
    unittest.main()
