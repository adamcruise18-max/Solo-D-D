"""Shows wear on a material (design/wear-rules.md). Needs bpy; no bpy.ops.

    import wear, wear_look
    wear_look.add(mat, wear.mark('items/pry_bar'))      # once for each material
    wear_look.show(obj, wear.wear('items/pry_bar', key, ...))   # for each object
    wear_look.add(mat, 'rust', fixed=0.3, tile=2.5)     # one wear for the whole material (buildings)

The wear of an object is 1 - (alpha of its object color), so an object with no wear set looks new and
objects with different wear share one material. The marks come from one image (tools/textures/mm_wear.py):
R = where marks come first, G = grain. It is laid on in object space, so models need no extra UVs."""
import os

import bpy

import wear as rules

FIELD = 'wear_marks/WearMarks_LL/WearMarks_LL_Field.png'
RUST = ((0.024, 0.009, 0.005), (0.089, 0.029, 0.013), (0.215, 0.085, 0.034))   # linear: dark, middle, light
DRIP = (0.147, 0.051, 0.015)                                                   # rust water on the paint
DIRT = (0.30, 0.24, 0.17)                                                      # dirt multiplies the colour


def field_path(root=None):
    """Path of the marks image, or None when the texture library is not here."""
    for p in (root, os.environ.get('LL_TEXTURES'), '/mnt/project-files/blender/textures',
              os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'textures')):
        f = p and os.path.join(p, 'photo', FIELD)
        if f and os.path.isfile(f):
            return f
    return None


def _group(kind, path):
    """Node group 'LL Wear rust' or 'LL Wear dirt'."""
    name = 'LL Wear ' + kind
    old = bpy.data.node_groups.get(name)
    if old:
        return old
    g = bpy.data.node_groups.new(name, 'ShaderNodeTree')
    for d in ('INPUT', 'OUTPUT'):
        g.interface.new_socket('Color', in_out=d, socket_type='NodeSocketColor')
        for n in ('Roughness', 'Metallic') + (('Wear', 'Per metre', 'Shift') if d == 'INPUT' else ()):
            g.interface.new_socket(n, in_out=d, socket_type='NodeSocketFloat')
    new, link = g.nodes.new, g.links.new
    i, o = new('NodeGroupInput'), new('NodeGroupOutput')

    def put(sock, v):
        if hasattr(v, 'node'):
            link(v, sock)
        else:
            sock.default_value = (*v, 1) if isinstance(v, tuple) else v

    def math(op, *a):
        n = new('ShaderNodeMath')
        n.operation = op
        for s, v in zip(n.inputs, a):
            put(s, v)
        return n.outputs[0]

    def step(x, a, b):
        n = new('ShaderNodeMapRange')
        n.interpolation_type = 'SMOOTHSTEP'
        for s, v in zip(n.inputs[:3], (x, a, b)):
            put(s, v)
        return n.outputs[0]

    def mix(a, b, k, how='MIX'):
        n = new('ShaderNodeMix')
        n.data_type, n.blend_type = 'RGBA', how
        put(n.inputs[0], k), put(n.inputs[6], a), put(n.inputs[7], b)
        return n.outputs[2]

    place, size = new('ShaderNodeTexCoord'), new('ShaderNodeVectorMath')
    size.operation = 'SCALE'
    link(place.outputs['Object'], size.inputs[0])
    link(i.outputs['Per metre'], size.inputs['Scale'])
    move = new('ShaderNodeVectorMath')  # not the same patch on each object
    move.operation = 'ADD'
    link(size.outputs[0], move.inputs[0])
    link(i.outputs['Shift'], move.inputs[1])
    tex = new('ShaderNodeTexImage')
    tex.image = bpy.data.images.load(path, check_existing=True)
    tex.image.colorspace_settings.name = 'Non-Color'
    tex.projection, tex.projection_blend = 'BOX', 0.2
    link(move.outputs[0], tex.inputs[0])
    rgb = new('ShaderNodeSeparateColor')
    link(tex.outputs[0], rgb.inputs[0])
    first, grain = rgb.outputs[0], rgb.outputs[1]
    w = i.outputs['Wear']
    # the same sum as wear.cover()
    c = rules.rules()['cover']
    part = math('MULTIPLY', c['most'], math('POWER', math('MAXIMUM', math(
        'DIVIDE', math('SUBTRACT', w, c['from']), 1 - c['from']), 0.0), c['power']))
    line = math('SUBTRACT', 1.0, part)
    on = math('GREATER_THAN', part, 0.0005)
    soft = 0.012 if kind == 'rust' else 0.30
    mark = math('MULTIPLY', on, step(first, math('SUBTRACT', line, soft), math('ADD', line, soft)))
    near = math('MULTIPLY', math('MULTIPLY', on, step(first, math('SUBTRACT', line, 0.22), line)), math('MINIMUM', w, 0.6))
    base = i.outputs['Color']
    grey = new('ShaderNodeRGBToBW')
    link(base, grey.inputs[0])
    faded = mix(base, grey.outputs[0], math('MULTIPLY', w, 0.35))
    if kind == 'rust':
        ramp = new('ShaderNodeValToRGB')
        el = ramp.color_ramp.elements
        el[0].position, el[1].position = 0.05, 0.95
        el.new(0.5)
        for e, col in zip(el, RUST):
            e.color = (*col, 1)
        link(grain, ramp.inputs[0])
        color = mix(mix(faded, DRIP, near), ramp.outputs[0], mark)
        rough = math('ADD', math('MULTIPLY', i.outputs['Roughness'], math('SUBTRACT', 1.0, mark)), math('MULTIPLY', mark, 0.92))
        metal = math('MULTIPLY', i.outputs['Metallic'], math('SUBTRACT', 1.0, mark))
    else:
        dark = math('MINIMUM', math('ADD', math('MULTIPLY', mark, math('MULTIPLY_ADD', grain, 0.45, 0.20)), math('MULTIPLY', near, 0.4)), 0.8)
        color = mix(faded, mix(faded, DIRT, 1.0, 'MULTIPLY'), dark)
        rough = math('ADD', i.outputs['Roughness'], math('MULTIPLY', dark, math('SUBTRACT', 0.95, i.outputs['Roughness'])))
        metal = math('MULTIPLY', i.outputs['Metallic'], math('SUBTRACT', 1.0, math('MULTIPLY', dark, 0.8)))
    link(color, o.inputs['Color'])
    link(rough, o.inputs['Roughness'])
    link(metal, o.inputs['Metallic'])
    return g


def add(mat, kind, fixed=None, tile=0.5, root=None):
    """Put the wear group between the textures and the surface of a material. kind: 'rust' or 'dirt'.
    fixed: one wear for the material; None = from each object (show). tile: metres of one image.
    Returns True when it was added; False when the material has wear now, has no surface, or the image is missing."""
    path, tree = field_path(root), mat.node_tree
    if not path or not tree or any(n.type == 'GROUP' and n.node_tree and n.node_tree.name.startswith('LL Wear') for n in tree.nodes):
        return False
    b = next((n for n in tree.nodes if n.type == 'BSDF_PRINCIPLED'), None)
    if not b:
        return False
    g = tree.nodes.new('ShaderNodeGroup')
    g.node_tree = _group(kind, path)
    g.inputs['Per metre'].default_value = 1.0 / tile
    for name, key in (('Base Color', 'Color'), ('Roughness', 'Roughness'), ('Metallic', 'Metallic')):
        src = b.inputs[name]
        if src.links:
            tree.links.new(src.links[0].from_socket, g.inputs[key])
        else:
            g.inputs[key].default_value = src.default_value
        tree.links.new(g.outputs[key], src)
    if fixed is None:
        info, inv = tree.nodes.new('ShaderNodeObjectInfo'), tree.nodes.new('ShaderNodeMath')
        inv.operation = 'SUBTRACT'
        inv.inputs[0].default_value = 1.0
        tree.links.new(info.outputs['Alpha'], inv.inputs[1])
        # joined objects (build_join.py) have the wear of each part on its faces
        face, most = tree.nodes.new('ShaderNodeAttribute'), tree.nodes.new('ShaderNodeMath')
        face.attribute_name, most.operation = 'll_wear', 'MAXIMUM'
        tree.links.new(inv.outputs[0], most.inputs[0])
        tree.links.new(face.outputs['Fac'], most.inputs[1])
        tree.links.new(most.outputs[0], g.inputs['Wear'])
        tree.links.new(info.outputs['Random'], g.inputs['Shift'])
    else:
        g.inputs['Wear'].default_value = fixed
        g.inputs['Shift'].default_value = rules.roll(mat.name) / 2 + 0.5
    return True


def tile_for(size):
    """Metres of one marks image for a model of this size (its longest side)."""
    return min(2.5, max(0.25, size))  # one image over the whole model: no repeat to see


def show(obj, w):
    """Set the wear of one object (a bpy object, or a UPBGE game object)."""
    c = list(obj.color)
    obj.color = (c[0], c[1], c[2], 1.0 - w)
