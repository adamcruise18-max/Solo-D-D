"""Wet and snowy streets, roofs and plants (design/render-look.md). look.py calls build(scene) once
for the .blend and frame(view) in the game. All materials share one node group with two numbers,
'wet' and 'snow', so a change of weather writes two numbers and compiles nothing."""
import bpy
import look_model as model

GROUP = 'LL Weather'
# material name -> (darker when wet, smoother when wet, puddles, snow, snow on parts that do not look up)
KINDS = (
    (lambda n: 'asphalt' in n, (0.45, 0.55, 1.0, 0.9, 0.0)),
    (lambda n: any(k in n for k in ('concrete', 'pavers')), (0.40, 0.45, 0.6, 1.0, 0.0)),
    (lambda n: any(k in n for k in ('dirt', 'mulch', 'leaves_wet')), (0.45, 0.45, 0.4, 1.0, 0.0)),
    (lambda n: n.startswith(('yard_', 'ground_')), (0.25, 0.30, 0.0, 1.0, 0.0)),
    (lambda n: n.endswith('_roof') or n.startswith('roofs_'), (0.35, 0.45, 0.0, 1.0, 0.0)),
    (lambda n: n == 'grass_blades', (0.15, 0.30, 0.0, 1.0, 0.75)),
    (lambda n: n == 'plant_leaves' or n.startswith(('props_', 'plant_bark')), (0.15, 0.30, 0.0, 0.6, 0.0)),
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
    for n in ('Roughness', 'Darker', 'Smoother', 'Puddles', 'Snow', 'Sides'):
        face(n, in_out='INPUT', socket_type='NodeSocketFloat')
    face('Color', in_out='OUTPUT', socket_type='NodeSocketColor')
    face('Roughness', in_out='OUTPUT', socket_type='NodeSocketFloat')
    face('Bump', in_out='OUTPUT', socket_type='NodeSocketFloat')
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
    # puddles in the low spots of a slow noise, only on flat ground
    puddle = math('MULTIPLY', math('MULTIPLY', step(noise(0.35, 3.0), 0.56, 0.64), step(up, 0.96, 0.99)),
                  math('MULTIPLY', wet, i.outputs['Puddles']))
    dark = math('MULTIPLY', math('SUBTRACT', 1.0, math('MULTIPLY', wet, i.outputs['Darker'])),
                math('SUBTRACT', 1.0, math('MULTIPLY', puddle, 0.35)))
    rough = math('MULTIPLY', i.outputs['Roughness'], math('SUBTRACT', 1.0, math('MULTIPLY', wet, i.outputs['Smoother'])))
    rough = math('ADD', math('MULTIPLY', rough, math('SUBTRACT', 1.0, puddle)), math('MULTIPLY', puddle, 0.04))
    # snow lies on parts that look up; with little snow only in patches
    edge = math('SUBTRACT', 1.0, val['snow'])
    lies = math('MULTIPLY', math('MAXIMUM', step(up, 0.35, 0.75), i.outputs['Sides']), i.outputs['Snow'])
    snow = math('MULTIPLY', lies, step(noise(1.3, 4.0), math('SUBTRACT', edge, 0.02), math('ADD', edge, 0.12)))
    white = new('ShaderNodeCombineColor')
    for s, v in zip(white.inputs, (0.80, 0.84, 0.90)):
        s.default_value = v
    shade = new('ShaderNodeVectorMath'); shade.operation = 'SCALE'
    link(i.outputs['Color'], shade.inputs[0]); link(dark, shade.inputs['Scale'])
    link(mix(shade.outputs[0], white.outputs[0], snow), o.inputs['Color'])
    link(math('ADD', math('MULTIPLY', rough, math('SUBTRACT', 1.0, snow)), math('MULTIPLY', snow, 0.7)), o.inputs['Roughness'])
    link(math('SUBTRACT', 1.0, math('MAXIMUM', math('MULTIPLY', puddle, 0.95), math('MULTIPLY', snow, 0.6))), o.inputs['Bump'])
    return g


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
    for name, v in zip(('Darker', 'Smoother', 'Puddles', 'Snow', 'Sides'), kind):
        w.inputs[name].default_value = v
    nm = b.inputs['Normal'].links[0].from_node if b.inputs['Normal'].links else None
    if nm and nm.type == 'NORMAL_MAP' and not nm.inputs['Strength'].links:
        k = tree.nodes.new('ShaderNodeMath'); k.operation = 'MULTIPLY'
        k.inputs[1].default_value = nm.inputs['Strength'].default_value
        tree.links.new(w.outputs['Bump'], k.inputs[0]); tree.links.new(k.outputs[0], nm.inputs['Strength'])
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
