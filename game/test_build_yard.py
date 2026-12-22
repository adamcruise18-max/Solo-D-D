"""Tests for game/build_yard.py (needs the bpy module; skips without it).
Run: python game/test_build_yard.py"""
import os, sys, unittest

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import landscape as Y  # noqa: E402
try:
    import bpy
    import bmesh
    import build_yard as B
except ImportError:  # no bpy here: skip
    bpy = None

H = {'id': 'b:yardtest', 'w': 12, 'd': 9, 'year': 1962, 'garage': 'right', 'garage_w': 5.5,
     'door_x': 0, 'upkeep': .6}


def cube_mesh(species, i):
    """Stand-in plant: a 1 x 1 x 2 m box, origin at the base."""
    me = bpy.data.meshes.get('stand_in')
    if me is None:
        bm = bmesh.new()
        bmesh.ops.create_cube(bm, size=1.0)
        for v in bm.verts:
            v.co.z = (v.co.z + .5) * 2
        me = bpy.data.meshes.new('stand_in')
        bm.to_mesh(me)
        bm.free()
    return me


@unittest.skipIf(bpy is None, 'needs the bpy module')
class Build(unittest.TestCase):
    def setUp(self):
        bpy.ops.wm.read_factory_settings(use_empty=True)
        self.parent = bpy.data.objects.new('place', None)
        bpy.context.scene.collection.objects.link(self.parent)
        self.y = Y.yard(H, 6)

    def test_every_object_is_under_the_house(self):
        objs = B.build(self.y, self.parent, cube_mesh)
        self.assertTrue(objs)
        self.assertTrue(all(o.parent is self.parent for o in objs))

    def test_ground_follows_the_slope(self):
        slope = lambda x, z: .1 * x  # noqa: E731
        objs = B.build(self.y, self.parent, cube_mesh, ground=slope)
        lawn = next(o for o in objs if o.data.materials and o.data.materials[0].name.startswith('yard_grass'))
        for v in lawn.data.vertices:
            self.assertAlmostEqual(v.co.z, .1 * v.co.x + B.LIFT, places=4)

    def test_cut_removes_ground(self):
        bx = self.y['house_box']
        inside = lambda x, z: bx[0] <= x <= bx[2] and bx[1] <= z <= bx[3]  # noqa: E731
        objs = B.build(self.y, self.parent, cube_mesh, cut=inside)
        for o in objs:
            if o.type == 'MESH' and o.data.materials and o.data.materials[0].name.startswith('yard_grass'):
                for p in o.data.polygons:
                    c = p.center
                    self.assertFalse(inside(c.x, -c.y))

    def test_plants_are_scaled_to_their_height(self):
        objs = B.build(self.y, self.parent, cube_mesh)
        plants = [p for p in self.y['parts'] if p['kind'] == 'plant']
        made = [o for o in objs if o.data.name == 'stand_in' and '_plant' in o.name]
        self.assertEqual(len(plants), len(made))
        for p, o in zip(plants, made):
            self.assertAlmostEqual(o.scale.z * 2, p['h'], places=4)


    def test_patches_are_round(self):
        p = {'kind': 'ground', 'material': 'needles', 'x': 0, 'z': -12, 'w': 4, 'd': 4, 'h': .012, 'rot': 0}
        objs = B.build({'id': 'b:round', 'parts': [p]}, self.parent, cube_mesh)
        faces = objs[0].data.polygons
        self.assertLess(len(faces), 8 * 8)  # some corner cells are gone
        for f in faces:
            self.assertLessEqual((f.center.x / 2) ** 2 + ((-f.center.y + 12) / 2) ** 2, 1.0)


@unittest.skipIf(bpy is None, 'needs the bpy module')
class Lots(unittest.TestCase):
    SHOP = {'id': 'b:lotshop', 'use': 'shop', 'year': 1984,
            'footprint': [[8, 0], [-8, 0], [-8, -12], [8, -12]],
            'doors': [{'wall': 0, 'at': 8, 'w': 1, 'kind': 'glass'}, {'wall': 2, 'at': 8, 'w': .9, 'kind': 'service'}]}

    def setUp(self):
        bpy.ops.wm.read_factory_settings(use_empty=True)
        self.parent = bpy.data.objects.new('place', None)
        bpy.context.scene.collection.objects.link(self.parent)

    def test_every_lot_part_is_built(self):
        for use in ('shop', 'school', 'civic'):
            b = dict(self.SHOP, use=use, id=f'b:lot{use}')
            objs = B.build(Y.lot(b, 3), self.parent, cube_mesh)
            names = {o.name for o in objs}
            hid = b['id'].replace(':', '_')
            for i, p in enumerate(Y.lot(b, 3)['parts']):
                k = p.get('model') or p['kind']
                if k in B.PROPS or k == 'wall':
                    self.assertIn(f"{hid}_{p['kind']}{i}", names, k)
            self.assertTrue(all(o.parent is self.parent for o in objs))

    def test_block_walls_stand_on_the_ground(self):
        objs = B.build(Y.lot(self.SHOP), self.parent, cube_mesh, ground=lambda x, z: .1 * x)
        walls = [o for o in objs if '_wall' in o.name]
        self.assertTrue(walls)
        for o in walls:
            self.assertTrue(o.data.materials[0].name.startswith('yard_cmu_split'))
            vs = [v.co for v in o.data.vertices]  # top: 1.8 m over the ground (to a step)
            top = max(v.z for v in vs)
            x = sum(v.x for v in vs) / len(vs)
            self.assertAlmostEqual(top, .1 * x + 1.8, delta=.2)

    def test_bollards_are_upright_posts(self):
        objs = B.build(Y.lot(self.SHOP), self.parent, cube_mesh)
        bol = [o for o in objs if o.data.materials and o.data.materials[0].name == 'yard_bollard']
        self.assertGreaterEqual(len(bol), 3)
        for o in bol:
            zs = [v.co.z for v in o.data.vertices]
            self.assertAlmostEqual(max(zs), 1.0, places=3)


if __name__ == '__main__':
    unittest.main()
