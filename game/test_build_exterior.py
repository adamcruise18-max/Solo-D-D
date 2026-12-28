"""Tests for game/build_exterior.apply (needs the bpy module; skips without it).
Run: python game/test_build_exterior.py"""
import os, sys, unittest

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
try:
    import bpy
    import build_exterior as X
except ImportError:  # no bpy here: skip
    bpy = None

EX = {'foundation_h': .45, 'floor_h': 2.7, 'stories': 1}
EAVE = .45 + 2.7


def shell():
    """A small shell like tools/houses/shell.mjs after glTF import (Blender z up, street at -y)."""
    bpy.ops.wm.read_factory_settings(use_empty=True)
    objs = []
    faces = {
        'walls': [  # front wall (faces the street), back wall, one gable triangle
            [(-4, 0, .45), (4, 0, .45), (4, 0, EAVE), (-4, 0, EAVE)],
            [(4, 8, .45), (-4, 8, .45), (-4, 8, EAVE), (4, 8, EAVE)],
            [(4, 0, EAVE), (4, 8, EAVE), (4, 4, EAVE + 2)],
        ],
        'roof': [[(-4.5, -.5, EAVE), (4.5, -.5, EAVE), (4.5, 4, EAVE + 2), (-4.5, 4, EAVE + 2)]],
        'glass': [[(-1, -.01, 1.2), (1, -.01, 1.2), (1, -.01, 2.2), (-1, -.01, 2.2)]],
        'porch': [[(-1, -1.5, .3), (1, -1.5, .3), (1, 0, .3), (-1, 0, .3)]],
    }
    for name, fs in faces.items():
        vs, ps = [], []
        for f in fs:
            ps.append(list(range(len(vs), len(vs) + len(f))))
            vs += f
        me = bpy.data.meshes.new(name)
        me.from_pydata(vs, [], ps)
        o = bpy.data.objects.new(name, me)
        bpy.context.scene.collection.objects.link(o)
        objs.append(o)
    return {o.name: o for o in objs}


def house(accent, year=1975):
    return {'id': 't1', 'exterior': EX,
            'texture': {'id': 't1', 'year': year, 'condition': .4,
                        'walls': {'primary': 'siding_lap_wood', 'accent': accent}}}


def box(x0, y0, z0, x1, y1, z1):
    """Corners and faces of a box (for door slabs)."""
    v = [(x, y, z) for z in (z0, z1) for y in (y0, y1) for x in (x0, x1)]
    f = [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)]
    return v, f


def add(name, parts):
    vs, ps = [], []
    for v, f in parts:
        ps += [tuple(i + len(vs) for i in q) for q in f]
        vs += v
    me = bpy.data.meshes.new(name)
    me.from_pydata(vs, [], ps)
    o = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(o)
    return o


@unittest.skipIf(bpy is None, 'needs the bpy module')
class Apply(unittest.TestCase):
    def setUp(self):  # these tests check the old materials, one per house part
        os.environ['LL_SHARED_MATS'] = '0'

    def tearDown(self):
        os.environ.pop('LL_SHARED_MATS', None)

    def test_every_part_gets_its_surface(self):
        o = shell()
        X.apply(o.values(), house(None))
        self.assertTrue(o['walls'].data.materials[0].name.startswith('t1_wall_primary'))
        self.assertTrue(o['roof'].data.materials[0].name.startswith('t1_roof'))
        self.assertTrue(o['porch'].data.materials[0].name.startswith('t1_porch'))
        self.assertTrue(o['glass'].data.materials[0].name.startswith('t1_glass'))
        self.assertTrue(o['walls'].data.uv_layers)
        self.assertEqual(len(o['walls'].data.materials), 1)

    def test_siding_accent_goes_on_the_gables(self):
        o = shell()
        X.apply(o.values(), house('siding_shingle'))
        me = o['walls'].data
        acc = [p for p in me.polygons if p.material_index == 1]
        self.assertEqual(len(acc), 1)
        self.assertGreaterEqual(min(me.vertices[i].co.z for i in acc[0].vertices), EAVE - .01)

    def test_brick_accent_is_a_band_on_the_front_wall(self):
        o = shell()
        X.apply(o.values(), house('brick_veneer'))
        me = o['walls'].data
        acc = [p for p in me.polygons if p.material_index == 1]
        self.assertTrue(acc)
        for p in acc:
            self.assertLess(p.normal.y, -.7)  # faces the street
            self.assertLessEqual(max(me.vertices[i].co.z for i in p.vertices), .45 + X.BAND_M + 1e-4)
        band = sum(p.area for p in acc)
        self.assertAlmostEqual(band, 8 * X.BAND_M, places=3)



@unittest.skipIf(bpy is None, 'needs the bpy module')
class NotHouses(unittest.TestCase):
    setUp, tearDown = Apply.setUp, Apply.tearDown

    def test_doors_get_one_texture_each(self):
        o = shell()
        door = add('garage_door', [box(-3, -.05, .45, -.6, 0, 2.6), box(.6, -.05, .45, 3, 0, 2.6)])
        X.apply(list(o.values()) + [door], house(None))
        me = door.data
        uv = me.uv_layers.active.data
        fronts = [p for p in me.polygons if p.normal.y < -.9]
        self.assertEqual(len(fronts), 2)
        for p in fronts:
            us = [uv[li].uv[0] for li in p.loop_indices]
            vs = [uv[li].uv[1] for li in p.loop_indices]
            self.assertAlmostEqual(min(us), 0, places=4)
            self.assertAlmostEqual(max(us), 1, places=4)
            self.assertAlmostEqual(min(vs), 0, places=4)
            self.assertAlmostEqual(max(vs), 1, places=4)

    def test_shop_parts_and_flat_roof(self):
        o = shell()
        extra = [add('sign', [box(-4, -.3, 3.3, 4, -.2, 4.1)]), add('awning', [box(-4, -1.5, 2.8, 4, 0, 2.9)])]
        shop = {'id': 's1', 'use': 'shop', 'exterior': dict(EX, roof={'type': 'flat', 'pitch_deg': 0}),
                'texture': {'id': 's1', 'year': 1985, 'condition': .4, 'walls': None, 'roof': None}}
        dna = X.apply(list(o.values()) + extra, shop)
        self.assertEqual(dna['use'], 'shop')
        self.assertEqual(dna['roof_shape'], 'flat')
        self.assertTrue(extra[0].data.materials[0].name.startswith('s1_sign'))
        self.assertTrue(extra[1].data.materials[0].name.startswith('s1_awning'))

    def test_use_in_the_exterior_block(self):
        o = shell()
        b = {'id': 's2', 'exterior': dict(EX, use='school', roof={'type': 'gable', 'pitch_deg': 20}),
             'texture': {'id': 's2', 'year': 1970, 'condition': .2, 'walls': None, 'roof': None}}
        dna = X.apply(o.values(), b)
        self.assertEqual(dna['use'], 'school')
        self.assertEqual(dna['roof_shape'], 'pitched')



@unittest.skipIf(bpy is None, 'needs the bpy module')
class SharedMaterials(unittest.TestCase):
    """Material variants (design/speed-techniques.md): houses share one material per texture set;
    the colour and weathering of each house go in face attributes ll_tint and ll_look."""

    def test_two_houses_share_materials_and_keep_their_colours(self):
        a = shell()
        da = X.apply(list(a.values()), house('siding_shingle'))
        b = {}
        for o in list(a.values()):
            c = o.copy()
            c.data = o.data.copy()
            bpy.context.scene.collection.objects.link(c)
            b[o.name.split('.')[0]] = c
        h2 = house('siding_shingle')
        h2['id'] = h2['texture']['id'] = 't2'
        db = X.apply(list(b.values()), h2)
        ta, tb = da['surfaces']['wall_primary'], db['surfaces']['wall_primary']
        self.assertEqual(ta['set'], tb['set'])
        self.assertIs(a['walls'].data.materials[0], b['walls'].data.materials[0], 'one shared wall material')
        self.assertIs(a['glass'].data.materials[0], b['glass'].data.materials[0], 'one shared glass')
        for o, s in ((a['walls'], ta), (b['walls'], tb)):
            at = o.data.attributes['ll_tint']
            self.assertEqual(at.domain, 'FACE')
            p = o.data.polygons[0]  # the front wall: wall_primary
            self.assertEqual(p.material_index, 0)
            got = tuple(at.data[p.index].color)[:3]
            for g, w in zip(got, X.lin(s['tint'])):
                self.assertAlmostEqual(g, w, places=4)
            lk = o.data.attributes['ll_look'].data[p.index].color
            self.assertAlmostEqual(lk[0], s.get('dirt', 0), places=4)
            self.assertAlmostEqual(lk[3], s.get('normal_strength', 1), places=4)
        gable = a['walls'].data.polygons[2]
        self.assertEqual(gable.material_index, 1)
        acc = da['surfaces']['wall_accent']
        got = tuple(a['walls'].data.attributes['ll_tint'].data[2].color)[:3]
        for g, w in zip(got, X.lin(acc['tint'])):
            self.assertAlmostEqual(g, w, places=4)


if __name__ == '__main__':
    unittest.main()