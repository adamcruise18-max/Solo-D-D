"""Tests for game/landscape.py. Run: python game/test_landscape.py"""
import math, os, sys, unittest

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import landscape as Y  # noqa: E402
import texture_dna as T  # noqa: E402


def houses(n=80):
    for i in range(n):
        yield {'id': f'b:yard{i}', 'w': 10 + i % 6, 'd': 8 + i % 4, 'year': 1950 + (i * 7) % 70,
               'garage': ('left', 'right', None)[i % 3], 'door_x': -1.0 + (i % 5) * .5, 'upkeep': (i % 10) / 10}


class Yard(unittest.TestCase):
    def test_same_house_same_yard(self):
        h = next(houses())
        self.assertEqual(Y.yard(h), Y.yard(dict(h)))

    def test_materials_exist(self):
        mats = T.contract()['materials']
        for h in houses():
            for p in Y.yard(h, months=6)['parts']:
                if 'material' in p:
                    self.assertIn(p['material'], mats, p)

    def test_trees_keep_their_gaps(self):
        for h in houses():
            y = Y.yard(h)
            for p in y['parts']:
                if p['kind'] == 'plant' and p['species'] in Y.GROWN_H:
                    gap = Y.TREE_GAP.get(p['species'], Y.TREE_GAP_DEFAULT)
                    self.assertGreaterEqual(Y._box_gap(p['x'], p['z'], y['house_box']), gap - 1e-6, p)
                    self.assertGreaterEqual(Y._box_gap(p['x'], p['z'], y['drive']), Y.DRIVE_GAP - 1e-6, p)

    def test_plants_inside_the_lot(self):
        for h in houses():
            y = Y.yard(h)
            for p in y['parts']:
                if p['kind'] in ('plant', 'hedge', 'prop'):
                    self.assertTrue(Y._inside(y['lot'], p['x'], p['z']), (h['id'], p))

    def test_shrubs_keep_the_door_clear(self):
        for h in houses():
            for p in Y.yard(h)['parts']:
                if p['kind'] == 'plant' and p['species'] in Y.SHRUBS:
                    self.assertGreater(abs(p['x'] - h['door_x']), Y.DOOR_GAP, p)

    def test_months_make_it_wilder(self):
        h = dict(next(houses()), upkeep=.1)
        a = Y.yard(h, 0)['dna']['lawn']['value']
        b = Y.yard(h, 12)['dna']['lawn']['value']
        self.assertEqual((a, b), ('grass_winter', 'grass_overgrown'))

    def test_every_choice_has_a_reason(self):
        for h in houses(10):
            for k, v in Y.yard(h)['dna'].items():
                self.assertTrue(v['why'], k)

    def test_house_dna_yard_block(self):
        # Shape of a real "yard" block from game/interiors/dna (house 01d9d57fc1db, ring 1).
        h = {'id': '01d9d57fc1db', 'w': 25.7, 'd': 11.21, 'x1': -17.87, 'x2': 7.83, 'year': 1975,
             'z_front': 0.87, 'garage': 'right', 'garage_w': 4.75, 'door_x': 0, 'upkeep': 0.55}
        y = Y.yard(h, 3)
        self.assertEqual(y['house_box'], (-17.87, -11.21, 7.83, 0.87))
        self.assertAlmostEqual(y['drive'][1], .87)                 # drive starts at the garage wing
        self.assertGreater(y['drive'][0], 0)                         # garage on the right end
        self.assertLessEqual(y['lot']['x0'], -17.87 - 1.5)
        for p in y['parts']:
            if p['kind'] in ('plant', 'hedge', 'prop'):
                self.assertTrue(Y._inside(y['lot'], p['x'], p['z']), p)

    def test_yards_differ(self):
        sig = {tuple(sorted(p.get('species', p.get('material', '')) for p in Y.yard(h)['parts'])) for h in houses(40)}
        self.assertGreater(len(sig), 30)


class StreetEdge(unittest.TestCase):
    H = {'id': 'b:edge', 'w': 12, 'd': 9, 'year': 1976, 'garage': 'right', 'garage_w': 5.5, 'door_x': 0}

    def test_front_m_sets_the_lot_front(self):
        y = Y.yard(dict(self.H, front_m=14.0))
        self.assertAlmostEqual(y['lot']['z1'], 14.0 - Y.SIDEWALK)
        walk = [p for p in y['parts'] if p['kind'] == 'ground' and p['material'] == 'concrete_sidewalk' and p['d'] == Y.SIDEWALK]
        self.assertAlmostEqual(walk[0]['z'] + Y.SIDEWALK / 2, 14.0)  # sidewalk ends at the street edge
        self.assertIn('map', y['dna']['front']['why'])

    def test_too_close_street_is_ignored(self):
        y = Y.yard(dict(self.H, front_m=3.0))
        self.assertGreaterEqual(y['lot']['z1'], 6.0)

    def test_other_values_do_not_change(self):
        a, b = Y.yard(self.H), Y.yard(dict(self.H, front_m=14.0))
        self.assertEqual(a['lot']['x0'], b['lot']['x0'])
        self.assertEqual(a['lot']['z0'], b['lot']['z0'])


if __name__ == '__main__':
    unittest.main()
