"""Wear maps (design/wear-rules.md) made with Material Maker 1.8. No bpy.

    python3 tools/textures/mm_wear.py project out.ptex
    material_maker --export-material --target Blender --size 1024 -o <dir> out.ptex   (needs a screen or xvfb)
    python3 tools/textures/mm_wear.py maps <dir>/out_albedo.png <texture library>/photo/wear_marks/WearMarks_LL

The project puts three grey fields in the colour map: R = where marks come first (patches and runs),
G = fine grain, B = runs only. 'maps' makes R even (rank order), so a mask 'R > 1 - x' covers the part x
of the surface, and writes WearMarks_LL_Field.png. The maps repeat with no seam."""
import json
import os
import sys


def project():
    """The Material Maker graph as a dict."""
    nodes, links = [], []

    def node(name, kind, inputs=(), **par):
        nodes.append({'name': name, 'type': kind, 'parameters': par, 'seed_int': 1000 + 37 * len(nodes),
                      'node_position': {'x': 260 * len(nodes), 'y': 0}})
        links.extend({'from': s, 'from_port': 0, 'to': name, 'to_port': p} for p, s in enumerate(inputs) if s)
        return name

    def noise(name, x, y, steps, rough):
        return node(name, 'fbm2', noise=1, scale_x=x, scale_y=y, folds=0, iterations=steps, persistence=rough, offset=0)
    big, runs, grain = noise('patches', 4, 3, 9, .62), noise('runs', 28, 2, 6, .55), noise('grain', 30, 30, 9, .82)
    field = node('field', 'blend', [runs, big], blend_type=0, amount=.32)
    rgb = node('rgb', 'combine', [field, grain, runs])
    node('Material', 'material', [rgb], albedo_color={'r': 1, 'g': 1, 'b': 1, 'a': 1, 'type': 'Color'}, ao=1,
         depth_scale=0, emission_energy=1, flags_transparent=False, metallic=0, normal=1, roughness=1, size=10, sss=0)
    return {'type': 'graph', 'name': 'wear_marks', 'label': 'Wear marks', 'node_position': {'x': 0, 'y': 0},
            'parameters': {}, 'nodes': nodes, 'connections': links}


def even(a):
    """Rank order of a 2D array as 0..255: each value covers the same area."""
    import numpy as np
    r = np.empty(a.size, np.int64)
    r[np.argsort(a, axis=None, kind='stable')] = np.arange(a.size)
    return (r.reshape(a.shape) * 256 // a.size).astype(np.uint8)


def maps(src, out):
    """Write <out>/WearMarks_LL_Field.png from the exported colour map."""
    import numpy as np
    from PIL import Image
    a = np.asarray(Image.open(src).convert('RGB'))
    rank = a[..., 0].astype(np.int64) * 65536 + a[..., 1].astype(np.int64) * 256 + a[..., 2]  # grain breaks ties
    b = np.dstack([even(rank), even(a[..., 1]), even(a[..., 2])])
    os.makedirs(out, exist_ok=True)
    Image.fromarray(b).save(os.path.join(out, 'WearMarks_LL_Field.png'))
    return b


if __name__ == '__main__':
    if sys.argv[1] == 'project':
        with open(sys.argv[2], 'w') as f:
            json.dump(project(), f, indent=1)
    else:
        maps(sys.argv[2], sys.argv[-1])
