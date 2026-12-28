"""Tests for wear on placed and joined objects (needs the bpy module; skips without it).
python game/test_build_join.py   (design/wear-rules.md)"""
import os
import sys

try:
    import bpy
except ImportError:
    print('no bpy: skipped')
    sys.exit(0)
import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import build_join as J
import wear_look as WL


def box(name, x, mesh=None):
    if mesh is None:
        mesh = bpy.data.meshes.new(name)
        mesh.from_pydata([(0, 0, 0), (1, 0, 0), (1, 1, 0), (0, 1, 0)], [], [(0, 1, 2, 3)])
        mesh.materials.append(bpy.data.materials.new(name))
    o = bpy.data.objects.new(name, mesh)
    o.location = (x, 0, 0)
    bpy.context.scene.collection.objects.link(o)
    return o


def faces(o):
    at = o.data.attributes.get(J.WEAR)
    if at is None:
        return None
    a = np.empty(len(at.data), np.float32)
    at.data.foreach_get('value', a)
    return [round(float(v), 3) for v in a]


a = box('a', 0)
b = box('b', 2, a.data)          # two objects, one mesh, not the same wear
c = box('c', 4)
WL.show(a, .2)
WL.show(b, .7)
bpy.context.view_layer.update()
o = J.join([a, b, c], 'one')
assert faces(o) == [.2, .7, 0], faces(o)
assert round(o.color[3], 3) == 1            # the wear is in the faces only, not twice

g = box('g', 6)
WL.show(g, .5)
bpy.context.view_layer.update()
o = J.join([o, g], 'again')                 # a second join keeps the first wear
assert faces(o) == [.2, .7, 0, .5], faces(o)

d, e = box('d', 0), box('e', 2)
bpy.context.view_layer.update()
o2 = J.join([d, e], 'two')
assert faces(o2) is None                    # no wear: no extra data in the file

f = box('f', 0)
WL.show(f, .4)
bpy.context.view_layer.update()
o3 = J.join([f], 'three')
assert abs(1 - o3.color[3] - .4) < 1e-5     # one object keeps its colour

m = bpy.data.materials.new('m')
m.use_nodes = True
if WL.field_path():
    assert WL.add(m, 'rust') and not WL.add(m, 'rust')
    assert any(n.type == 'ATTRIBUTE' and n.attribute_name == J.WEAR for n in m.node_tree.nodes)
print('join and wear ok')
