"""Tests for tools/textures/procedural.py (python -I tools/textures/test_procedural.py)."""
import os, random, sys, unittest
import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import procedural as P  # noqa: E402

N = 1024


def seam(a):
    """Largest step across the tile edge compared with the largest step inside the tile."""
    a = a.astype(np.float32)
    inside = max(np.abs(np.diff(a, axis=0)).mean(), np.abs(np.diff(a, axis=1)).mean())
    edge = max(np.abs(a[0] - a[-1]).mean(), np.abs(a[:, 0] - a[:, -1]).mean())
    return edge, inside


class Procedural(unittest.TestCase):
    def test_noise_tiles(self):
        rnd = random.Random(1)
        for a in (P.soft_noise(N, rnd, 32), P.speckle(N, 5, 1.0)):
            edge, inside = seam(a)
            self.assertLess(edge, inside * 2.5 + 1e-3)

    def test_vinyl_laps_fill_the_tile(self):
        _, h, _ = P.vinyl_lap(N, random.Random(3))
        # The last rows must be the thick bottom of a lap, not the start of a new one.
        self.assertGreater(h[-3:].mean(), .7)
        self.assertLess(h[:3].mean(), .3)

    def test_vinyl_same_at_any_size(self):
        for n in (512, 1000, 1024):
            _, h, _ = P.vinyl_lap(n, random.Random(3))
            self.assertGreater(h[-2:].mean(), .7, n)

    def test_shingles_tile(self):
        c, h, r = P.comp_shingle(N, random.Random(3))
        rh = N // 8
        for a in (h, c.mean(axis=2)):
            # The top/bottom seam is a row edge: it must look like an inside row edge.
            seam_step = np.abs(a[0] - a[-1]).mean()
            row_step = np.abs(a[rh] - a[rh - 1]).mean()
            self.assertLess(abs(seam_step - row_step), row_step * .35 + 1e-3)
            # Left/right seam: no bigger than the step at a tab gap inside the tile.
            col_seam = np.abs(a[:, 0] - a[:, -1]).mean()
            col_in = max(np.abs(a[:, i] - a[:, i - 1]).mean() for i in range(1, N))
            self.assertLessEqual(col_seam, col_in + 1e-3)

    def test_same_seed_same_texture(self):
        a = P.comp_shingle(256, random.Random(9))[0]
        b = P.comp_shingle(256, random.Random(9))[0]
        self.assertTrue(np.array_equal(a, b))


    def test_new_sets_tile(self):
        # Stone veneer, cedar shakes and pine needles: no seam step larger than steps inside.
        for make in (P.stone_veneer, P.cedar_shake, P.pine_needles):
            c, h, r = make(512, random.Random(4))
            self.assertEqual(c.shape, (512, 512, 3), make.__name__)
            for a in (h, c.mean(axis=2)):
                col_seam = np.abs(a[:, 0] - a[:, -1]).mean()
                col_in = max(np.abs(a[:, i] - a[:, i - 1]).mean() for i in range(1, 512))
                row_seam = np.abs(a[0] - a[-1]).mean()
                row_in = max(np.abs(a[i] - a[i - 1]).mean() for i in range(1, 512))
                self.assertLessEqual(col_seam, col_in + 1e-3, make.__name__)
                self.assertLessEqual(row_seam, row_in * 1.5 + 1e-3, make.__name__)  # rows: seam is a row edge
            self.assertTrue(((r >= 0) & (r <= 1)).all())

    def test_new_sets_same_seed(self):
        for make in (P.stone_veneer, P.cedar_shake, P.pine_needles):
            self.assertTrue(np.array_equal(make(128, random.Random(2))[0], make(128, random.Random(2))[0]))


    def test_nonhouse_sets_tile(self):
        for fn in (P.cmu_split, P.roof_tpo, P.standing_seam, P.brushed_alu, P.canvas):
            c, h, r = fn(N, random.Random(3))
            self.assertEqual(c.shape, (N, N, 3), fn.__name__)
            for a in (h, c.mean(axis=2)):
                edge, inside = seam(a)
                self.assertLess(edge, inside * 3 + 1e-3, fn.__name__)
            self.assertTrue((r >= 0).all() and (r <= 1).all(), fn.__name__)

    def test_cmu_running_bond(self):
        c, h, _ = P.cmu_split(N, random.Random(3))
        rows = h.mean(axis=1)
        for k in range(4):  # a joint at the bottom of each of the 4 courses
            self.assertLess(rows[k * N // 4], rows[k * N // 4 + N // 8] - .1)
        # Course 0 has joints at x = 0 and 0.5; course 1 is moved half a block (x = 0.25, 0.75).
        y0, y1 = N // 8, N // 4 + N // 8
        self.assertLess(h[y0, N // 2], h[y0, N // 4] - .1)
        self.assertLess(h[y1, N // 4], h[y1, N // 2] - .1)

    def test_rollup_door_slats(self):
        _, h, _ = P.rollup_door(N, random.Random(3))
        col = h[:, N // 2]
        low = col < col.mean() - .2
        joints = np.sum(low[1:] & ~low[:-1])
        self.assertGreaterEqual(joints, 38)
        self.assertLessEqual(joints, 41)

    def test_standing_seam_ribs(self):
        _, h, _ = P.standing_seam(N, random.Random(3))
        row = h.mean(axis=0)
        for x in (N // 4, 3 * N // 4):  # two pans per tile; the tile edge is mid pan, so it tiles cleanly
            self.assertGreater(row[x], row[0] + .3)


if __name__ == '__main__':
    unittest.main()
