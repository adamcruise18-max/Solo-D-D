"""Wet, snowy and worn-by-water streets, roofs and plants (design/render-look.md, graphics-effects.md). look.py calls build(scene) once
for the .blend and frame(view) in the game. All materials share one node group with two numbers,
'wet' and 'snow', so a change of weather writes two numbers and compiles nothing."""
import os
import bpy
import look_model as model

GROUP = 'LL Weather'
EROSION = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'look_data', 'erosion.png')
TILE_M = 26.0      # the erosion map covers this many metres (tools/textures/erosion.py)
SILT = (0.190, 0.155, 0.115)    # dry mud that water left
# material name -> (darker when wet, smoother when wet, puddles, snow, snow on parts that do not look up,
#                   mud lines of the erosion map, their bumps)
KINDS = (
    (lambda n: 'asphalt' in n, (0.45, 0.55, 1.0, 0.9, 0.0, 0.70, 0.35)),
    (lambda n: any(k in n for k in ('concrete', 'pavers')), (0.40, 0.45, 0.6, 1.0, 0.0, 0.50, 0.25)),
    (lambda n: any(k in n for k in ('dirt', 'mulch', 'leaves_wet')), (0.45, 0.45, 0.4, 1.0, 0.0, 0.55, 1.0)),
    (lambda n: n.startswith(('yard_', 'ground_')), (0.25, 0.30, 0.0, 1.0, 0.0, 0.40, 0.8)),
    (lambda n: n.endswith('_roof') or n.startswith('roofs_'), (0.35, 0.45, 0.0, 1.0, 0.0, 0.0, 0.0)),
    (lambda n: n == 'grass_blades', (0.15, 0.30, 0.0, 1.0, 0.75, 0.0, 0.0)),
    (lambda n: n == 'plant_leaves' or n.startswith(('props_', 'plant_bark')), (0.15, 0.30, 0.0, 0.6, 0.0, 0.0, 0.0)),
)
_st = {'ground': None}


def kind_of(name):
    """The numbers of a material name, or None when weather does not change it."""
    return next((v for test, v in KINDS if test(name)), None)


def _group():
    old = bpy.data.node_groups.get(GROUP)
    if old:
        return old
    g = bpy.data.node_groups.new(GROUP, 'ShaderNodeTree')
    face = g.interface.new_socket
    face('Color', in_out='INPUT', socket_type='NodeSocketColor')
    for n in ('Roughness', 'Darker', 'Smoother', 'Puddles', 'Snow', 'Sides', 'Mud', 'Grooves'):
        face(n, in_out='INPUT', socket_type='NodeSocketFloat')
    face('Color', in_out='OUTPUT', socket_type='NodeSocketColor')
    face('Roughness', in_out='OUTPUT', socket_type='NodeSocketFloat')
    face('Bump', in_out='OUTPUT', socket_type='NodeSocketFloat')
    face('Height', in_out='OUTPUT', socket_type='NodeSocketFloat')
    new, link = g.nodes.new, g.links.new
    i, o, geo = new('NodeGroupInput'), new('NodeGroupOutput'), new('ShaderNodeNewGeometry')

    def put(sock, v):
        if hasattr(v, 'node'):
            link(v, sock)
        else:
            sock.default_value = v

    def math(op, *a):
        n = new('ShaderNodeMath'); n.operation = op
        for s, v in zip(n.inputs, a):
            put(s, v)
        return n.outputs[0]

    def step(x, a, b):
        n = new('ShaderNodeMapRange'); n.interpolation_type = 'SMOOTHSTEP'
        for s, v in zip(n.inputs[:3], (x, a, b)):
            put(s, v)
        return n.outputs[0]

    def noise(scale, detail):
        n = new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = scale
        n.inputs['Detail'].default_value = detail
        link(geo.outputs['Position'], n.inputs['Vector'])
        return n.outputs[0]

    def mix(a, b, k):
        n = new('ShaderNodeMix'); n.data_type = 'RGBA'
        put(n.inputs[0], k); put(n.inputs[6], a); put(n.inputs[7], b)
        return n.outputs[2]

    val = {}
    for name in ('wet', 'snow'):
        n = new('ShaderNodeValue'); n.name = n.label = name; n.outputs[0].default_value = 0.0
        val[name] = n.outputs[0]
    sep = new('ShaderNodeSeparateXYZ'); link(geo.outputs['Normal'], sep.inputs[0])
    up = sep.outputs[2]
    wet = val['wet']
    # the erosion map from above, in world metres: height, flow, pools. One lookup, not many noise steps
    im = new('ShaderNodeTexImage'); im.image = _erosion(); im.interpolation = 'Linear'
    at = new('ShaderNodeVectorMath'); at.operation = 'SCALE'; at.inputs['Scale'].default_value = 1.0 / TILE_M
    link(geo.outputs['Position'], at.inputs[0]); link(at.outputs[0], im.inputs['Vector'])
    rgb = new('ShaderNodeSeparateColor'); link(im.outputs['Color'], rgb.inputs[0])
    high, flow, pool = rgb.outputs
    flat = step(up, 0.96, 0.99)
    # a slow noise makes streets with much and with little mud
    much = step(noise(0.045, 1.0), 0.35, 0.65)
    mud = math('MULTIPLY', math('MULTIPLY', step(flow, 0.35, 1.0), math('ADD', math('MULTIPLY', much, 0.75), 0.25)),
               math('MULTIPLY', flat, i.outputs['Mud']))
    # puddles where the water collects, only on flat ground
    puddle = math('MULTIPLY', math('MULTIPLY', step(math('ADD', pool, math('MULTIPLY', much, 0.12)), 0.60, 0.72), flat),
                  math('MULTIPLY', wet, i.outputs['Puddles']))
    dark = math('MULTIPLY', math('SUBTRACT', 1.0, math('MULTIPLY', wet, i.outputs['Darker'])),
                math('SUBTRACT', 1.0, math('MULTIPLY', puddle, 0.35)))
    dry = math('MAXIMUM', i.outputs['Roughness'], math('MULTIPLY', mud, 0.95))   # dry mud has no shine
    rough = math('MULTIPLY', dry, math('SUBTRACT', 1.0, math('MULTIPLY', wet, i.outputs['Smoother'])))
    rough = math('ADD', math('MULTIPLY', rough, math('SUBTRACT', 1.0, puddle)), math('MULTIPLY', puddle, 0.04))
    # snow lies on parts that look up; with little snow only in patches
    edge = math('SUBTRACT', 1.0, val['snow'])
    lies = math('MULTIPLY', math('MAXIMUM', step(up, 0.35, 0.75), i.outputs['Sides']), i.outputs['Snow'])
    snow = math('MULTIPLY', lies, step(noise(1.3, 4.0), math('SUBTRACT', edge, 0.02), math('ADD', edge, 0.12)))
    white = new('ShaderNodeCombineColor')
    for s, v in zip(white.inputs, (0.80, 0.84, 0.90)):
        s.default_value = v
    shade = new('ShaderNodeVectorMath'); shade.operation = 'SCALE'
    link(mix(i.outputs['Color'], (*SILT, 1.0), mud), shade.inputs[0]); link(dark, shade.inputs['Scale'])
    link(mix(shade.outputs[0], white.outputs[0], snow), o.inputs['Color'])
    link(math('ADD', math('MULTIPLY', rough, math('SUBTRACT', 1.0, snow)), math('MULTIPLY', snow, 0.7)), o.inputs['Roughness'])
    link(math('SUBTRACT', 1.0, math('MAXIMUM', math('MULTIPLY', puddle, 0.95), math('MULTIPLY', snow, 0.6))), o.inputs['Bump'])
    # grooves of the water, filled by puddles and snow (metres)
    fill = math('SUBTRACT', 1.0, math('MAXIMUM', puddle, snow))
    link(math('MULTIPLY', math('MULTIPLY', math('SUBTRACT', 1.0, flow), fill), math('MULTIPLY', i.outputs['Grooves'], 0.008)), o.inputs['Height'])
    return g


def _erosion():
    im = bpy.data.images.load(EROSION, check_existing=True)
    im.colorspace_settings.name = 'Non-Color'
    if not im.packed_file:
        im.pack()               # the .blend works without the folder
    return im


def add(mat):
    """Put the weather group between the textures and the surface of one material."""
    kind, tree = kind_of(mat.name), mat.node_tree
    if not kind or not tree or any(n.type == 'GROUP' and n.node_tree and n.node_tree.name == GROUP for n in tree.nodes):
        return False
    b = next((n for n in tree.nodes if n.type == 'BSDF_PRINCIPLED'), None)
    if not b:
        return False
    w = tree.nodes.new('ShaderNodeGroup'); w.node_tree = _group()
    for name in ('Base Color', 'Roughness'):
        src, dst = b.inputs[name], w.inputs[name.split()[-1]]
        if src.links:
            tree.links.new(src.links[0].from_socket, dst)
        else:
            dst.default_value = src.default_value
        tree.links.new(w.outputs[name.split()[-1]], src)
    for name, v in zip(('Darker', 'Smoother', 'Puddles', 'Snow', 'Sides', 'Mud', 'Grooves'), kind):
        w.inputs[name].default_value = v
    nm = b.inputs['Normal'].links[0].from_node if b.inputs['Normal'].links else None
    if nm and nm.type == 'NORMAL_MAP' and not nm.inputs['Strength'].links:
        k = tree.nodes.new('ShaderNodeMath'); k.operation = 'MULTIPLY'
        k.inputs[1].default_value = nm.inputs['Strength'].default_value
        tree.links.new(w.outputs['Bump'], k.inputs[0]); tree.links.new(k.outputs[0], nm.inputs['Strength'])
    if kind[6] > 0:
        bump = tree.nodes.new('ShaderNodeBump')
        bump.inputs['Strength'].default_value, bump.inputs['Distance'].default_value = 1.0, 1.0
        if b.inputs['Normal'].links:
            tree.links.new(b.inputs['Normal'].links[0].from_socket, bump.inputs['Normal'])
        tree.links.new(w.outputs['Height'], bump.inputs['Height'])
        tree.links.new(bump.outputs['Normal'], b.inputs['Normal'])
    return True


def build(scene):
    """Add the weather group to all outdoor materials. Returns their number."""
    return sum(add(m) for m in list(bpy.data.materials))


def show(wet, snow):
    """Write the two numbers."""
    g = bpy.data.node_groups.get(GROUP)
    if g:
        g.nodes['wet'].outputs[0].default_value = wet
        g.nodes['snow'].outputs[0].default_value = snow


def frame(view):
    """Every tick: the ground follows the weather of the rules view."""
    if _st['ground'] is None:
        _st['ground'] = model.Ground()
    g = _st['ground']
    if g.tick(view):
        show(round(g.wet, 2), round(g.snow, 2))
