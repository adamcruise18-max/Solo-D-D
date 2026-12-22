"""Tests for tools/textures/foliage.py (python -I tools/textures/test_foliage.py)."""
import os, random, sys, unittest
import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import foliage as F  # noqa: E402

N = 256


class Foliage(unittest.TestCase):
    def test_cards_have_clear_edges_and_leaves(self):
        for key, aid, make, _ in F.SETS:
            if key != 'foliage':
                continue
            rgba, h, r = make(N, random.Random(1))
            self.assertEqual(rgba.shape, (N, N, 4), aid)
            a = rgba[..., 3]
            for y in (0, N // 2 - 1, N // 2, N - 1):  # cell tops and the atlas edges
                for x in (0, N // 2 - 1, N // 2, N - 1):
                    if not (y == N - 1 or y == N // 2 - 1):  # stems start at a cell's bottom edge
                        self.assertLess(a[y, x], 8, f'{aid} corner {x},{y}')
            cover = (a > 128).mean()
            low = .02 if aid == 'Twigs_LL' else .08  # twigs are thin lines
            self.assertTrue(low < cover < .8, f'{aid} cover {cover:.2f}')
            self.assertTrue(((r >= 0) & (r <= 1)).all())

    def test_grass_blades_are_opaque_columns(self):
        rgba, h, r = F.grass_blade(N, random.Random(1))
        self.assertEqual(rgba.shape, (N, N // 4, 4))
        self.assertTrue((rgba[..., 3] == 255).all())
        # Tips (row 0) are lighter than roots (last row).
        self.assertGreater(rgba[0, :, :3].mean(), rgba[-1, :, :3].mean())

    def test_birch_bark_tiles(self):
        rgba, h, r = F.birch_bark(N, random.Random(2))
        a = rgba[..., :3].mean(axis=2).astype(np.float32)
        col_seam = np.abs(a[:, 0] - a[:, -1]).mean()
        col_in = np.mean([np.abs(a[:, i] - a[:, i - 1]).mean() for i in range(1, N)])
        self.assertLess(col_seam, col_in * 3 + 1)

    def test_same_seed_same_card(self):
        a = F.rhodo_leaves(128, random.Random(3))[0]
        b = F.rhodo_leaves(128, random.Random(3))[0]
        self.assertTrue(np.array_equal(a, b))


if __name__ == '__main__':
    unittest.main()
