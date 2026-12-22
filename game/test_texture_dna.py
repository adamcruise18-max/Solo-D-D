"""Tests for game/texture_dna.py and art/textures/dna-materials.json.
Run: python game/test_texture_dna.py"""
import json, os, sys, unittest

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import texture_dna as T  # noqa: E402

MANIFEST = os.path.join(HERE, '..', 'art', 'textures', 'manifest.json')


class Contract(unittest.TestCase):
    def test_every_set_is_in_the_manifest(self):
        with open(MANIFEST, encoding='utf8') as f:
            have = {f"{s['key']}/{s['assetId']}" for s in json.load(f)['sets']}
        for key, m in T.contract()['materials'].items():
            for s in [m['set']] + m.get('alts', []):
                self.assertIn(s, have, key)

    def test_era_rules_use_known_keys(self):
        mats = T.contract()['materials']
        for r in T.contract()['era_rules']:
            for k in list(r['walls']) + list(r['roof']):
                self.assertIn(k, mats)

    def test_palettes_are_hex(self):
        for name, p in T.contract()['palettes'].items():
            for c in p['body'] + p['trim'] + p['door']:
                self.assertRegex(c, r'^#[0-9a-f]{6}$', name)


class Dna(unittest.TestCase):
    H = {'id': 'b:test1', 'year': 1976, 'condition': .3}

    def test_same_house_same_dna(self):
        self.assertEqual(T.texture_dna(self.H), T.texture_dna(dict(self.H)))

    def test_different_houses_differ(self):
        a = T.texture_dna(self.H)
        b = T.texture_dna(dict(self.H, id='b:test2'))
        self.assertNotEqual(a['surfaces']['wall_primary']['uv_offset'], b['surfaces']['wall_primary']['uv_offset'])

    def test_has_every_spec_field(self):
        need = {'material', 'category', 'set', 'color_var', 'rough_var', 'normal_strength', 'tile_m',
                'rotation', 'weathering', 'dirt', 'moss', 'exposure', 'uv_offset'}
        for name, s in T.texture_dna(self.H)['surfaces'].items():
            self.assertTrue(need <= set(s), name)

    def test_dna_walls_win(self):
        d = T.texture_dna(dict(self.H, walls={'primary': 'brick_veneer'}))
        self.assertEqual(d['surfaces']['wall_primary']['material'], 'brick_veneer')

    def test_reside_renovation(self):
        d = T.texture_dna(dict(self.H, walls={'primary': 'siding_t111'},
                               renovations=[{'year': 1999, 'what': 'reside', 'material': 'siding_lap_vinyl'}]))
        self.assertEqual(d['surfaces']['wall_primary']['material'], 'siding_lap_vinyl')
        self.assertIn('1999', d['why']['wall_primary'])

    def test_no_modern_material_in_an_old_house_without_a_reason(self):
        for i in range(60):
            d = T.texture_dna({'id': f'b:old{i}', 'year': 1955})
            self.assertNotIn(d['surfaces']['wall_primary']['material'], ('siding_lap_vinyl', 'metal_panel'))

    def test_months_add_moss_and_weathering(self):
        a = T.texture_dna(self.H, months=0)['surfaces']
        b = T.texture_dna(self.H, months=18)['surfaces']
        self.assertGreater(b['roof']['moss'], a['roof']['moss'])
        self.assertGreater(b['wall_primary']['weathering'], a['wall_primary']['weathering'])

    def test_avoids_neighbour_colours(self):
        base = T.texture_dna(self.H)
        d = T.texture_dna(dict(self.H, avoid_colors=[base['colors']['body']]))
        self.assertNotEqual(d['colors']['body'], base['colors']['body'])

    def test_weathered_paint_is_darker(self):
        r = T.weather_rgb((.6, .5, .4), 1.0)
        self.assertLess(sum(r), 1.5)

    def test_porch_and_chimney(self):
        new = T.texture_dna(self.H)['surfaces']
        self.assertEqual(new['porch']['material'], 'concrete_sidewalk')
        self.assertEqual(new['chimney']['material'], 'brick_veneer')
        old = T.texture_dna(dict(self.H, year=1925))['surfaces']
        self.assertEqual(old['porch']['material'], 'trim_paint')
        self.assertIsNotNone(old['porch']['tint'])

    def test_new_surfaces_keep_old_values(self):
        # porch and chimney are drawn last, so the older surfaces keep their seeded values.
        d = T.texture_dna(self.H)['surfaces']
        self.assertEqual(list(d)[-2:], ['porch', 'chimney'])
        self.assertEqual(d['wall_primary']['uv_offset'], FROZEN_WALL_UV)


FROZEN_WALL_UV = [0.829, 0.506]  # value before porch and chimney were added


if __name__ == '__main__':
    unittest.main()
