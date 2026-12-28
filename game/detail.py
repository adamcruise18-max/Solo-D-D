"""Surface detail for plain materials (design/graphics-effects.md): procedural noise, normal and
roughness detail, and light that goes into soft things. bpy, build time: look.build() calls
build(), and the stream export calls stream_piece(col) for each inside.

A material that has its own roughness and normal maps keeps them. The noise is 3D, in object space,
so it needs no UVs and no image. A material is found by its name; '_ll_detail' marks a done one."""
import bpy

# name test -> (noise size in 1/m, change of colour, change of roughness, bump height in m, base roughness)
KINDS = (
    (lambda n: 'glass' in n or n.startswith(('LL', 'wb_0.62_0.72_0.78')), None),
    (lambda n: n.startswith('roofs_'), (9.0, 0.22, 0.10, 0.032, 0.85)),
    (lambda n: n.startswith(('walls', 'wall_')), (5.0, 0.12, 0.12, 0.016, 0.80)),
    (lambda n: n.startswith(('yard_can', 'yard_galvanized')), (14.0, 0.12, 0.22, 0.005, 0.45)),
    (lambda n: n.startswith(('props_', 'wb_')) or n.endswith('_mat'), (16.0, 0.14, 0.22, 0.006, 0.65)),
    (lambda n: n.endswith('_pbr'), (30.0, 0.06, 0.12, 0.0025, 0.6)),
    (lambda n: n.startswith('Room'), (6.0, 0.08, 0.12, 0.005, 0.85)),
)
# name part -> (weight, distance in m that light goes in, for red, green, blue)
SOFT = (
    (('plant_leaves', 'grass_blades'), (0.45, (0.006, 0.012, 0.003))),
    (('candle', 'soap', 'wax'), (0.60, (0.020, 0.010, 0.005))),
    (('bread', 'cheese', 'meat', 'fruit', 'food'), (0.25, (0.012, 0.005, 0.003))),
    (('skin', 'hand_', 'body', 'dog', 'cat', 'deer'), (0.20, (0.010, 0.004, 0.002))),
    (('bed_', 'pillow', 'blanket', 'curtain', 'clothes', 'teddy', 'kids_toy', 'lamp_'), (0.12, (0.008, 0.006, 0.005))),
    (('paper', 'mail_pile', 'magazine'), (0.10, (0.004, 0.003, 0.002))),
)


def detail_of(name):
    """The noise numbers for a material name, or None."""
    return next((v for test, v in KINDS if test(name)), None)


def soft_of(name):
    """(weight, (r, g, b) metres) for a soft thing, or None."""
    n = name.lower()
    return next((v for parts, v in SOFT if any(p in n for p in parts)), None)


def _principled(m):
    return next((n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED'), None) if m and m.node_tree else None


def _noise(m, b, kind):
    """Noise into the inputs of b that have no map yet."""
    size, col, rough, bump, base = kind
    t = m.node_tree
    new, link = t.nodes.new, t.links.new
    r_in, n_in, c_in = b.inputs['Roughness'], b.inputs['Normal'], b.inputs['Base Color']
    if r_in.links and n_in.links:
        return False
    tc = new('ShaderNodeTexCoord')
    n = new('ShaderNodeTexNoise')
    n.inputs['Scale'].default_value, n.inputs['Detail'].default_value = size, 3.0
    link(tc.outputs['Object'], n.inputs['Vector'])

    def ranged(lo, hi):
        r = new('ShaderNodeMapRange')
        r.inputs['From Min'].default_value, r.inputs['From Max'].default_value = 0.3, 0.7
        r.inputs['To Min'].default_value, r.inputs['To Max'].default_value = lo, hi
        link(n.outputs[0], r.inputs['Value'])
        return r.outputs[0]
    if not r_in.links:
        have = r_in.default_value
        mid = base if have >= 0.89 or abs(have - 0.5) < 1e-3 else have     # 0.5 and 0.9: nobody chose them
        link(ranged(max(0.05, mid - rough), min(1.0, mid + rough)), r_in)
    if not n_in.links:
        u = new('ShaderNodeBump')
        u.inputs['Strength'].default_value, u.inputs['Distance'].default_value = 1.0, bump
        link(n.outputs[0], u.inputs['Height']); link(u.outputs[0], n_in)
    h = new('ShaderNodeHueSaturation')
    link(ranged(1 - col, 1 + col), h.inputs['Value'])
    if c_in.links:
        link(c_in.links[0].from_socket, h.inputs['Color'])
    else:
        h.inputs['Color'].default_value = c_in.default_value
    link(h.outputs[0], c_in)
    return True


def _soften(b, soft):
    b.inputs['Subsurface Weight'].default_value = soft[0]
    b.inputs['Subsurface Radius'].default_value = soft[1]
    b.inputs['Subsurface Scale'].default_value = 1.0


def dress(mats):
    """(materials with new noise, soft materials) of these; a second call changes nothing."""
    noisy = soft = 0
    for m in mats:
        b = _principled(m)
        if b is None or m.library or m.get('_ll_detail'):
            continue
        m['_ll_detail'] = 1
        kind, s = detail_of(m.name), soft_of(m.name)
        if kind and _noise(m, b, kind):
            noisy += 1
        if s:
            _soften(b, s)
            soft += 1
    return noisy, soft


def build(scene=None):
    """All materials of the file."""
    return dress(list(bpy.data.materials))


def stream_piece(col):
    """The materials of one collection that goes to its own file."""
    return dress({s.material for o in col.all_objects for s in o.material_slots if s.material})
