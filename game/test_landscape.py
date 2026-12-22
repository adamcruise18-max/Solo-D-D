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


class Needles(unittest.TestCase):
    def test_conifers_drop_needles(self):
        for n in range(30):
            y = Y.yard({'id': f'b:fir{n}', 'w': 12, 'd': 9, 'year': 1955, 'garage': 'right', 'garage_w': 5.5, 'door_x': 0})
            firs = [p for p in y['parts'] if p['kind'] == 'plant' and p['species'] in Y.NEEDLE_TREES]
            mats = {(round(p['x'], 3), round(p['z'], 3)) for p in y['parts'] if p.get('material') == 'needles'}
            for f in firs:
                self.assertIn((round(f['x'], 3), round(f['z'], 3)), mats)
            if firs:
                return
        self.fail('no conifer in 30 old yards')

    def test_needles_keep_other_values(self):
        # Needle patches use no random draws: with no needle trees, the other parts are the same.
        h = {'id': 'b:fir1', 'w': 12, 'd': 9, 'year': 1955}
        with_n = [p for p in Y.yard(h)['parts'] if p.get('material') != 'needles']
        keep, Y.NEEDLE_TREES = Y.NEEDLE_TREES, set()
        try:
            self.assertEqual(with_n, Y.yard(h)['parts'])
        finally:
            Y.NEEDLE_TREES = keep

# Outside blocks like game/interiors/outside/<id>.json (shells thread, tools/houses/outside.mjs).
SHOP = {'id': 'b:lotshop', 'use': 'shop', 'year': 1984, 'upkeep': .4,
        'footprint': [[3.41, -11.49], [3.26, -1.78], [3.86, -1.7], [3.9, 0], [-3.9, 0], [-3.93, -1],
                      [-9.73, -0.95], [-9.67, -2.55], [-16.67, -2.47], [-16.5, -11.58]],
        'doors': [{'wall': 3, 'at': 3.9, 'w': 1, 'h': 2.2, 'kind': 'glass', 'map': 0},
                  {'wall': 9, 'at': 9.96, 'w': 0.9, 'h': 2.1, 'kind': 'service'}]}
SCHOOL = {'id': 'b:lotschool', 'use': 'school', 'year': 1968,
          'footprint': [[20, 0], [3, 0], [-3, 0], [-20, 0], [-20, -30], [20, -30]],
          'doors': [{'wall': 1, 'at': 3, 'w': 1.8, 'kind': 'double', 'map': 0},
                    {'wall': 3, 'at': 10, 'w': 1.8, 'kind': 'double', 'map': 1},
                    {'wall': 4, 'at': 10, 'w': 1.8, 'kind': 'double', 'map': 2}],  # into the wing: no walk
          'annexes': [{'footprint': [[20, -30], [-20, -30], [-20, -50], [20, -50]],
                       'doors': [{'wall': 2, 'at': 8, 'w': 1.8, 'kind': 'double'}]}]}
CIVIC = {'id': 'b:lotcivic', 'use': 'civic', 'year': 1962, 'front_m': 12.0,
         'footprint': [[8, 0], [-8, 0], [-8, -14], [8, -14]],
         'doors': [{'wall': 0, 'at': 8, 'w': 1.8, 'kind': 'double', 'map': 0}]}
PORTABLE = {'id': 'b:lotport', 'use': 'portable', 'year': 1995,
            'footprint': [[4, 0], [-4, 0], [-4, -10], [4, -10]],
            'doors': [{'wall': 0, 'at': 4, 'w': .9, 'kind': 'service', 'map': 0}]}
LOTS = (SHOP, SCHOOL, CIVIC, PORTABLE)


def blocks(b):
    return [b['footprint']] + [a['footprint'] for a in b.get('annexes', [])]


class Lot(unittest.TestCase):
    def test_same_building_same_lot(self):
        for b in LOTS:
            self.assertEqual(Y.lot(b, 3), Y.lot(dict(b), 3))

    def test_houses_are_not_lots(self):
        with self.assertRaises(ValueError):
            Y.lot(dict(SHOP, use='house'))

    def test_materials_exist(self):
        mats = T.contract()['materials']
        for b in LOTS:
            for p in Y.lot(b, 6)['parts']:
                if 'material' in p:
                    self.assertIn(p['material'], mats, p)

    def test_walls_face_out(self):
        for w in Y.walls_of(SHOP['footprint']):
            x, z = Y.on_wall(w, w['len'] / 2, .2)
            self.assertFalse(Y._in_poly(SHOP['footprint'], x, z), w['i'])
        front = [w for w in Y.walls_of(SHOP['footprint']) if w['i'] == 3][0]
        self.assertAlmostEqual(front['n'][1], 1.0, places=3)  # the main door wall faces +z

    def test_nothing_stands_in_a_building(self):
        for b in LOTS:
            for p in Y.lot(b)['parts']:
                pts = [(p['x0'], p['z0']), (p['x1'], p['z1'])] if 'x0' in p else [(p['x'], p['z'])]
                for x, z in pts:
                    if p['kind'] != 'ground':
                        for poly in blocks(b):
                            self.assertFalse(Y._in_poly(poly, x, z), (b['use'], p))
                    elif p['material'] not in ('leaves_wet', 'needles'):
                        for poly in blocks(b):  # ground boxes start at a wall: centre is outside
                            self.assertFalse(Y._in_poly(poly, x, z), (b['use'], p))

    def test_shop_front(self):
        y = Y.lot(SHOP)
        apron = [p for p in y['parts'] if p.get('material') == 'concrete_sidewalk']
        self.assertEqual(len(apron), 3)  # three front walls, one line
        tops = {round(p['z'] + p['d'] / 2, 3) for p in apron}
        self.assertEqual(tops, {round(Y.APRON, 3)})
        bol = [p for p in y['parts'] if p.get('model') == 'bollard']
        self.assertGreaterEqual(len(bol), 4)
        for p in bol:
            self.assertGreater(p['z'], Y.APRON - .6)
            self.assertGreater(abs(p['x'] - 0.0), .5 + Y.BOLLARD_DOOR - 1e-6)  # glass door at x 0

    def test_shop_dumpster_beside_the_service_door(self):
        y = Y.lot(SHOP)
        door = Y.on_wall([w for w in Y.walls_of(SHOP['footprint']) if w['i'] == 9][0], 9.96)
        walls = [p for p in y['parts'] if p['kind'] == 'wall']
        self.assertEqual(len(walls), 3)
        dump = [p for p in y['parts'] if p.get('model') == 'dumpster']
        self.assertEqual(len(dump), 1)
        self.assertGreater(math.hypot(dump[0]['x'] - door[0], dump[0]['z'] - door[1]), 2.5)
        self.assertLess(dump[0]['z'], -11.5)  # behind the back wall

    def test_school_entry(self):
        y = Y.lot(SCHOOL)
        flag = [p for p in y['parts'] if p.get('model') == 'flag_pole']
        rack = [p for p in y['parts'] if p.get('model') == 'bike_rack']
        self.assertEqual((len(flag), len(rack)), (1, 1))
        self.assertLess(math.hypot(flag[0]['x'], flag[0]['z']), 9)
        self.assertGreaterEqual(len([p for p in y['parts'] if p.get('species') in Y.LOT_TREES]), 1)
        # the plaza, a walk from the side door and one from the wing's door; none into the wing
        self.assertEqual(len([p for p in y['parts'] if p.get('material') == 'concrete_sidewalk']), 3)

    def test_trees_keep_off_buildings(self):
        for b in LOTS:
            for p in Y.lot(b)['parts']:
                if p['kind'] == 'plant' and p['species'] in Y.LOT_TREES:
                    for poly in blocks(b):
                        self.assertGreaterEqual(Y._poly_gap(poly, p['x'], p['z']), Y.LOT_TREE_GAP - 1e-6)

    def test_civic_walk_reaches_the_street(self):
        walk = [p for p in Y.lot(CIVIC)['parts'] if p.get('material') == 'concrete_sidewalk' and p['rot'] == 0]
        self.assertAlmostEqual(walk[0]['z'] + walk[0]['d'] / 2, 12.0)
        self.assertEqual(len([p for p in Y.lot(CIVIC)['parts'] if p.get('model') == 'monument_sign']), 1)
        self.assertAlmostEqual(Y.lot(dict(CIVIC, front_m=None))['walk'][3], 8.0)

    def test_small_civic_has_no_sign(self):
        small = dict(CIVIC, id='b:lotsmall', footprint=[[4, 0], [-4, 0], [-4, -8], [4, -8]])
        models = {p.get('model') for p in Y.lot(small)['parts']}
        self.assertNotIn('monument_sign', models)
        self.assertNotIn('flag_pole', models)
        sign = [p for p in Y.lot(CIVIC)['parts'] if p.get('model') == 'monument_sign'][0]
        self.assertIn(sign['color'], T.palette_kind('civic')[1]['sign'])

    def test_portable_walk(self):
        parts = Y.lot(PORTABLE)['parts']
        self.assertEqual([p['material'] for p in parts], ['concrete_sidewalk'])

    def test_months_grow_the_shrubs(self):
        h0 = [p['h'] for p in Y.lot(SHOP, 0)['parts'] if p['kind'] == 'plant']
        h1 = [p['h'] for p in Y.lot(SHOP, 24)['parts'] if p['kind'] == 'plant']
        self.assertGreater(sum(h1), sum(h0))


if __name__ == '__main__':
    unittest.main()
