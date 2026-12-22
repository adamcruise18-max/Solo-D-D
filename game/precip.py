"""Rain, snow and the light in the room windows (design/sky.md). Used by game/sky.py only.

build(scene)    at build time: 4 drop meshes (rain and snow, near and far) and the window material
frame(scene, look, wind, st, inside, dt)    every tick: moves the drops of the present weather"""
import math, random
import bpy
import precipmath as pm

# kind: speed (m/s), then for near and far: block (m), drops in a block, length and width (m), alpha
KINDS = {
    'rain': (8.0, {'near': (6.0, 440, 0.32, 0.0050, 0.34), 'far': (18.0, 2800, 0.75, 0.024, 0.24)}),
    'snow': (1.1, {'near': (6.0, 1200, 0.0, 0.022, 0.90), 'far': (18.0, 5000, 0.0, 0.075, 0.85)}),
}
GLASS = 'wb_0.62_0.72_0.78'    # pane material of game/build_interior.py (COLOR.glass of tools/interiors)
_s = {'fell': {}, 'time': 0.0, 'mats': None, 'on': {}, 'glass': None}


def _mesh(kind, layer, size, count, length, width):
    """One block of drops, 3 x 3 x 3 times. Rain: quads along z (near: two crossed). Snow: small
    pentagons (far: squares). Each drop has a rank 0..1: light rain shows only the low ranks."""
    rnd = random.Random('%s %s' % (kind, layer))
    drops = []
    for _ in range(count):
        p = [rnd.uniform(-size / 2, size / 2) for _ in range(3)]
        if kind == 'rain':
            a, w, h = rnd.uniform(0, math.pi), width / 2 * rnd.uniform(.7, 1.3), length / 2 * rnd.uniform(.6, 1.3)
            shapes = []
            for b in (a, a + math.pi / 2)[:2 if layer == 'near' else 1]:
                c, s = math.cos(b) * w, math.sin(b) * w
                shapes.append([(-c, -s, -h), (c, s, -h), (c, s, h), (-c, -s, h)])
        else:
            r = width / 2 * rnd.uniform(.5, 1.4)
            u = [rnd.gauss(0, 1) for _ in range(3)]; v = [rnd.gauss(0, 1) for _ in range(3)]
            n = math.sqrt(sum(c * c for c in u)); u = [c / n for c in u]
            k = sum(a * b for a, b in zip(u, v)); v = [b - k * a for a, b in zip(u, v)]
            n = math.sqrt(sum(c * c for c in v)); v = [c / n for c in v]
            n = 5 if layer == 'near' else 4
            shapes = [[tuple(r * (math.cos(t) * a + math.sin(t) * b) for a, b in zip(u, v))
                       for t in (i * 2 * math.pi / n for i in range(n))]]
        drops.append((p, shapes, rnd.random()))
    verts, faces, ranks = [], [], []
    for ox in (-size, 0, size):
        for oy in (-size, 0, size):
            for oz in (-size, 0, size):
                for p, shapes, rank in drops:
                    for sh in shapes:
                        i = len(verts)
                        verts += [(p[0] + ox + x, p[1] + oy + y, p[2] + oz + z) for x, y, z in sh]
                        ranks += [rank] * len(sh)
                        faces.append(tuple(range(i, i + len(sh))))
    me = bpy.data.meshes.new('LL_%s_%s' % (kind, layer))
    me.from_pydata(verts, [], faces)
    me.attributes.new('rank', 'FLOAT', 'POINT').data.foreach_set('value', ranks)
    return me


def _drop_material(name, near):
    """Plain light with alpha. Drops far from the eye and very near to it fade out."""
    from sky import _Graph, _E
    m = bpy.data.materials.new(name); m.use_nodes = True; t = m.node_tree; t.nodes.clear()
    m.surface_render_method = 'BLENDED'
    m.use_transparent_shadow = False
    g = _Graph(t)
    col, k = g.num('color'), g.xyz(g.num('alpha'))
    dist = _E(g, g.new('ShaderNodeCameraData').outputs['View Distance'])
    rank = _E(g, g.new('ShaderNodeAttribute', attribute_name='rank').outputs['Fac'])
    alpha = k[0] * (g.step(0.7, 1.8, dist) if near else g.step(4.0, 8.0, dist)) * g.step(k[2], k[2] * 0.65, dist) * g.step(k[1] + 0.04, k[1] - 0.04, rank)
    em = g.new('ShaderNodeEmission', name='LL light'); g.put(em.inputs['Color'], col)
    clear = g.new('ShaderNodeBsdfTransparent')
    mix = g.new('ShaderNodeMixShader'); g.put(mix.inputs[0], alpha)
    t.links.new(clear.outputs[0], mix.inputs[1]); t.links.new(em.outputs[0], mix.inputs[2])
    t.links.new(mix.outputs[0], g.new('ShaderNodeOutputMaterial').inputs['Surface'])
    return m


def _glass(m):
    """Window pane: what is far away outside, by the direction of view. Sky, trees, ground."""
    from sky import _Graph, _E
    m.use_nodes = True; t = m.node_tree; t.nodes.clear(); g = _Graph(t)
    look = _E(g, g.new('ShaderNodeNewGeometry').outputs['Incoming'], True) * -1.0
    x, y, z = g.xyz(look)
    hor, top, ground = g.num('horizon'), g.num('top'), g.num('ground')
    n = g.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = 9.0; n.inputs['Detail'].default_value = 5.0
    g.put(n.inputs['Vector'], g.join(x, y, z * 0.15))
    fine = g.new('ShaderNodeTexNoise'); fine.inputs['Scale'].default_value = 60.0; fine.inputs['Detail'].default_value = 3.0
    g.put(fine.inputs['Vector'], g.join(x, y, z * 0.1))
    trees = _E(g, n.outputs[0]) * 0.22 + _E(g, fine.outputs[0]) * 0.07 - 0.075
    sky = g.mix(hor, top, g.step(0.0, 0.7, z))
    col = g.mix(sky, ground * 0.45, g.step(trees + 0.006, trees - 0.006, z))
    col = g.mix(col, ground, g.step(0.0, -0.05, z))
    dirt = g.new('ShaderNodeTexNoise'); dirt.inputs['Scale'].default_value = 2.5; dirt.inputs['Detail'].default_value = 6.0
    g.put(dirt.inputs['Vector'], _E(g, g.new('ShaderNodeTexCoord').outputs['Object'], True))
    col = col * (_E(g, dirt.outputs[0]) * 0.5 + 0.6)
    em = g.new('ShaderNodeEmission', name='LL light'); g.put(em.inputs['Color'], col)
    t.links.new(em.outputs[0], g.new('ShaderNodeOutputMaterial').inputs['Surface'])


def build(scene):
    for kind, (_speed, layers) in KINDS.items():
        for layer, (size, count, length, width, _alpha) in layers.items():
            name = 'LL_%s_%s' % (kind, layer)
            me = _mesh(kind, layer, size, count, length, width)
            me.materials.append(_drop_material(name, layer == 'near'))
            ob = bpy.data.objects.new(name, me); scene.collection.objects.link(ob)
            ob.location = (0, 0, -900)
            ob.visible_shadow = ob.visible_diffuse = ob.visible_glossy = False
            if hasattr(ob, 'game'):
                ob.game.physics_type = 'NO_COLLISION'
    m = bpy.data.materials.get(GLASS)
    if m:
        _glass(m)


def _put(m, light=1.0, **nums):
    for name, v in nums.items():
        m.node_tree.nodes['LL ' + name].inputs.foreach_set('default_value', v)
    m.node_tree.nodes['LL light'].inputs['Strength'].default_value = light   # Blender sees the changes


def colours(st, inside):
    """Once for each change of the sky: the light on the drops and in the panes."""
    hor, amb = st['horizon'], st['c_amb']
    drop = tuple(1.15 * h + 0.25 * a + 0.004 for h, a in zip(hor, amb))
    for kind, (_speed, layers) in KINDS.items():
        for layer, (size, _n, _l, _w, alpha) in layers.items():
            k = _s['on'].get(kind, 0.0)
            m = bpy.data.materials.get('LL_%s_%s' % (kind, layer))
            if m and k > 0:
                grey = sum(drop) / 3
                c = tuple(0.5 * d + 0.5 * grey for d in drop)
                _put(m, color=c, alpha=(alpha, k * 1.08 - 0.04, size * 1.4))
    m = bpy.data.materials.get(GLASS) if inside else None   # nobody sees the panes from the street
    if m and m.node_tree and 'LL horizon' in m.node_tree.nodes:   # the game player cannot read custom properties
        g = sum(hor) / 3
        _put(m, horizon=hor, top=tuple(0.55 * h + 0.45 * a for h, a in zip(hor, amb)), ground=(g * .10, g * .115, g * .08))


def frame(scene, look, wind, inside, dt):
    """Move the drops. `scene` is the bge scene."""
    from mathutils import Vector
    eye = scene.active_camera.worldPosition
    for kind, (speed, layers) in KINDS.items():
        k = 0.0 if inside else look[kind]
        k = k if k > 0.02 else 0.0
        was, _s['on'][kind] = _s['on'].get(kind), k
        if not k and was == 0.0:
            continue
        v = Vector(pm.fall(wind, speed))
        q = (-v).to_track_quat('Z', 'Y')
        rot = q.to_matrix()
        local = rot.transposed() @ eye
        for i, (layer, (size, *_)) in enumerate(layers.items()):
            name = 'LL_%s_%s' % (kind, layer)
            if name not in scene.objects:
                continue
            ob = scene.objects[name]
            if bool(k) != bool(was) or was is None:
                ob.visible = bool(k)
            if k:
                fell = _s['fell'][name] = _s['fell'].get(name, 0.0) + v.length * dt * (1.0 if i == 0 else 0.85)
                p = Vector(pm.block(local, fell, size))
                if kind == 'snow':      # flakes do not fall in a straight line
                    _s['time'] += dt * 0.5
                    p.x += 0.10 * math.sin(_s['time'] * 1.3 + i * 2); p.y += 0.10 * math.cos(_s['time'] * 0.9 + i)
                ob.worldOrientation = rot; ob.worldPosition = rot @ p
