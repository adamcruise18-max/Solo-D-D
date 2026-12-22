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


    def test_kind_rules_use_known_keys(self):
        mats = T.contract()['materials']
        for use in ('shop', 'office', 'school', 'civic', 'portable'):
            for year in range(1900, 2031, 5):
                r = T.era_rule_kind(use, year)
                self.assertLessEqual(r['from'], year)
                for k in list(r['walls']) + list(r['roof_flat']) + list(r['roof_pitched']):
                    self.assertIn(k, mats, use)

    def test_kind_palettes_are_hex(self):
        for use in ('shop', 'office', 'school', 'civic', 'portable'):
            name, p = T.palette_kind(use)
            for part in ('body', 'block', 'trim', 'door', 'sign', 'awning', 'rollup'):
                for c in p[part]:
                    self.assertRegex(c, r'^#[0-9a-f]{6}$', f'{name} {part}')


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

# Houses of many kinds; the hash is their Texture DNA before the rules for other buildings came.
HOUSES = [
    {'id': 'b:h1', 'year': 1925, 'condition': .7},
    {'id': 'b:h2', 'year': 1958, 'condition': .2, 'walls': {'primary': 'brick_veneer', 'accent': 'siding_lap_wood'}},
    {'id': 'b:h3', 'year': 1976, 'condition': .5, 'roof': {'material': 'roof_shake'},
     'renovations': [{'year': 1998, 'what': 'reside', 'material': 'siding_lap_vinyl'}], 'avoid_colors': ['#97a585']},
    {'id': 'b:h4', 'year': 1994, 'condition': .1, 'renovations': [{'year': 2015, 'what': 'reroof'}],
     'north_faces': ['north', 2]},
    {'id': 'b:h5', 'year': 2011, 'condition': .9, 'use': 'house'},
]
HOUSES_HASH = 'b40806d3640d'


def kind(use, **kw):
    return dict({'id': f'b:k_{use}', 'use': use, 'year': 1985, 'condition': .4, 'walls': None, 'roof': None}, **kw)


class Kinds(unittest.TestCase):
    def test_houses_do_not_change(self):
        import hashlib
        h = hashlib.sha256()
        for house in HOUSES:
            for months in (0, 6, 30):
                h.update(json.dumps(T.texture_dna(house, months), sort_keys=True).encode())
        self.assertEqual(h.hexdigest()[:12], HOUSES_HASH)
        self.assertNotIn('sign', T.texture_dna(HOUSES[4])['surfaces'])  # 'house' is not a kind

    def test_shop_parts(self):
        d = T.texture_dna(kind('shop'))
        s = d['surfaces']
        r = T.era_rule_kind('shop', 1985)
        self.assertEqual(d['use'], 'shop')
        self.assertIn(s['wall_primary']['material'], r['walls'])
        self.assertEqual(d['roof_shape'], 'flat')
        self.assertIn(s['roof']['material'], ('roof_membrane', 'roof_tpo'))
        self.assertEqual(s['trim']['material'], 'alu_anodized')
        self.assertEqual(s['door']['material'], 'door_metal')  # the service door; the glass door is 'glass'
        self.assertEqual(s['garage_door']['material'], 'rollup_door')
        self.assertEqual(s['sign']['material'], 'sign_panel')
        self.assertIn(s['awning']['material'], ('awning_canvas', 'roof_standing_seam'))
        self.assertTrue(set(s) <= set(T.SURFACES))

    def test_same_building_same_dna(self):
        self.assertEqual(T.texture_dna(kind('school')), T.texture_dna(kind('school')))

    def test_doors_are_painted_metal(self):
        for use in ('shop', 'office', 'school', 'civic', 'portable'):
            self.assertEqual(T.texture_dna(kind(use))['surfaces']['door']['material'], 'door_metal')

    def test_wood_walls_get_painted_trim(self):
        d = T.texture_dna(kind('civic', walls={'primary': 'siding_lap_wood'}))
        self.assertEqual(d['surfaces']['wall_primary']['material'], 'siding_lap_wood')
        self.assertEqual(d['why']['wall_primary'], 'from DNA')
        self.assertEqual(d['surfaces']['trim']['material'], 'trim_paint')

    def test_block_walls_use_block_colours(self):
        d = T.texture_dna(kind('shop', walls={'primary': 'cmu_split'}))
        self.assertIn(d['colors']['block'], T.palette_kind('shop')[1]['block'])

    def test_flat_roof_uses_the_last_new_roof(self):
        old = T.texture_dna(kind('shop', year=1960, renovations=[{'year': 1972, 'what': 'reroof'}]))
        self.assertEqual(old['surfaces']['roof']['material'], 'roof_membrane')  # 1960-1979: gravel only
        self.assertEqual(old['roof_age'], 2026 - 1972)
        new = T.texture_dna(kind('shop', year=1960, renovations=[{'year': 2012, 'what': 'reroof'}]))
        self.assertIn('2012', new['why']['roof'])

    def test_pitched_roof_from_the_dna_shape(self):
        d = T.texture_dna(kind('shop', roof_shape='pitched'))
        self.assertIn(d['surfaces']['roof']['material'], T.era_rule_kind('shop', 1985)['roof_pitched'])
        self.assertEqual(T.texture_dna(kind('civic'))['roof_shape'], 'pitched')

    def test_office_shares_shop_rules(self):
        self.assertIs(T.era_rule_kind('office', 1985), T.era_rule_kind('shop', 1985))

    def test_roof_is_flat(self):
        self.assertTrue(T.roof_is_flat({'type': 'flat'}))
        self.assertTrue(T.roof_is_flat({'type': 'gable', 'pitch_deg': 2}))
        self.assertFalse(T.roof_is_flat({'type': 'hip', 'pitch_deg': 25}))

    def test_portable_ramp_is_painted_wood(self):
        self.assertEqual(T.texture_dna(kind('portable'))['surfaces']['porch']['material'], 'trim_paint')


if __name__ == '__main__':
    unittest.main()
