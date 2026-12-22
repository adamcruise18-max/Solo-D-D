"""Inside textures: painted walls, plaster ceilings, wood, carpet, tile and concrete floors
(design/interiors-pass-plan.md, "Inside textures").

    import inside_look
    inside_look.dress(obj, part)   # a box from build_interior: textured material and box UVs

surface_for(part) is pure (no bpy): the texture surface of one part of game/interiors.parts(),
or None when the part keeps its plain colour. Data: game/interiors/finishes.json. Image sets
come from the texture library through game/build_exterior.py (material(), box_uv(), no
bpy.ops, so this also runs in UPBGE); carpet and tile are made in the shader."""
import json
import os

HERE = os.path.dirname(os.path.abspath(__file__))
DATA = os.path.join(HERE, 'interiors', 'finishes.json')
SETS = os.path.join(HERE, '..', 'tools', 'interiors', 'sets.json')
PROCS = ('carpet', 'tile')
_fin = None
_floor_keys = None


def finishes():
    """The data file (read once)."""
    global _fin
    if _fin is None:
        with open(DATA, encoding='utf8') as f:
            _fin = json.load(f)
    return _fin


def to_srgb(rgb):
    """Layout colours are linear; the texture code takes sRGB tints (as the DNA palettes)."""
    return tuple(round(12.92 * c if c <= 0.0031308 else 1.055 * c ** (1 / 2.4) - 0.055, 4) for c in rgb)


def to_lin(rgb):
    return tuple(c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4 for c in rgb)


def _key_of_color(color):
    """An older layout has no finish key on its floors: its colour is one of sets.json."""
    global _floor_keys
    if _floor_keys is None:
        _floor_keys = {}
        if os.path.exists(SETS):
            with open(SETS, encoding='utf8') as f:
                for k, c in json.load(f)['finish']['floor'].items():
                    _floor_keys[tuple(round(v, 3) for v in c)] = k
    return _floor_keys.get(tuple(round(v, 3) for v in color)) if color else None


def surface_for(p):
    """dict(set | proc, tile_m, tint (sRGB), surface, ...) for a floor finish, wall, ceiling or
    step; None for anything else (glass, doors, furniture) or a floor with an unknown finish."""
    g, k = p.get('group'), p.get('kind')
    F = finishes()
    if g == 'finish' and k == 'floor':
        key = p.get('finish') or _key_of_color(p.get('color'))
        spec = F['floor'].get(key) if key else None
    elif g == 'shell' and k in ('wall', 'ceiling', 'step'):
        key, spec = k, F.get(k)
    else:
        return None
    if not spec:
        return None
    s = dict(spec)
    s['surface'] = key
    s['tint'] = to_srgb(p['color']) if p.get('color') else None
    s['material'] = key.replace(' ', '_')
    return s


# ---------- bpy ----------

def _name(s):
    t = ''.join(f'{round(c * 255):02x}' for c in (s['tint'] or (0.5, 0.5, 0.5)))
    return f"in_{s['material']}_{t}"


def _carpet(bpy, name, s):
    """Cut pile: fine noise in colour and bump, a soft large change in colour, no shine."""
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    N, Lk = nt.nodes, nt.links
    b = N['Principled BSDF']
    tc = N.new('ShaderNodeTexCoord')
    fine = N.new('ShaderNodeTexNoise')
    fine.inputs['Scale'].default_value = float(s.get('pile', 220))
    fine.inputs['Detail'].default_value = 2
    Lk.new(tc.outputs['Object'], fine.inputs['Vector'])
    big = N.new('ShaderNodeTexNoise')
    big.inputs['Scale'].default_value = 0.6
    big.inputs['Detail'].default_value = 2
    Lk.new(tc.outputs['Object'], big.inputs['Vector'])
    rgb = N.new('ShaderNodeRGB')
    rgb.outputs[0].default_value = (*to_lin(s['tint'] or (0.5, 0.5, 0.5)), 1)
    hsv = N.new('ShaderNodeHueSaturation')
    Lk.new(rgb.outputs[0], hsv.inputs['Color'])
    a = N.new('ShaderNodeMath'); a.operation = 'MULTIPLY_ADD'
    Lk.new(fine.outputs['Fac'], a.inputs[0]); a.inputs[1].default_value = 0.35; a.inputs[2].default_value = 0.8
    v = N.new('ShaderNodeMath'); v.operation = 'MULTIPLY_ADD'
    Lk.new(big.outputs['Fac'], v.inputs[0]); v.inputs[1].default_value = 0.16; v.inputs[2].default_value = 0.92
    vv = N.new('ShaderNodeMath'); vv.operation = 'MULTIPLY'
    Lk.new(a.outputs[0], vv.inputs[0]); Lk.new(v.outputs[0], vv.inputs[1])
    Lk.new(vv.outputs[0], hsv.inputs['Value'])
    Lk.new(hsv.outputs['Color'], b.inputs['Base Color'])
    b.inputs['Roughness'].default_value = 1.0
    bump = N.new('ShaderNodeBump')
    bump.inputs['Strength'].default_value = 0.3
    bump.inputs['Distance'].default_value = 0.003
    Lk.new(fine.outputs['Fac'], bump.inputs['Height'])
    Lk.new(bump.outputs['Normal'], b.inputs['Normal'])
    return m


def _tile(bpy, name, s):
    """Square tiles on the UV grid (UV in metres): a small change of tone per tile, grout lines
    that are lower (bump) and rougher, a soft large change in colour."""
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    N, Lk = nt.nodes, nt.links
    b = N['Principled BSDF']
    tc = N.new('ShaderNodeTexCoord')
    br = N.new('ShaderNodeTexBrick')
    br.offset = 0.0
    br.squash = 1.0
    t = float(s.get('tile_m', 0.3))
    br.inputs['Scale'].default_value = 1.0
    br.inputs['Mortar Size'].default_value = float(s.get('grout_m', 0.004))
    br.inputs['Mortar Smooth'].default_value = 0.2
    br.inputs['Bias'].default_value = 0.0
    br.inputs['Brick Width'].default_value = t
    br.inputs['Row Height'].default_value = t
    c = to_lin(s['tint'] or (0.6, 0.6, 0.6))
    br.inputs['Color1'].default_value = (*c, 1)
    br.inputs['Color2'].default_value = (*(v * 0.9 for v in c), 1)
    br.inputs['Mortar'].default_value = (*to_lin(to_srgb(s.get('grout', (0.5, 0.5, 0.5)))), 1)
    Lk.new(tc.outputs['UV'], br.inputs['Vector'])
    big = N.new('ShaderNodeTexNoise')
    big.inputs['Scale'].default_value = 0.5
    big.inputs['Detail'].default_value = 2
    Lk.new(tc.outputs['Object'], big.inputs['Vector'])
    hsv = N.new('ShaderNodeHueSaturation')
    Lk.new(br.outputs['Color'], hsv.inputs['Color'])
    v = N.new('ShaderNodeMath'); v.operation = 'MULTIPLY_ADD'
    Lk.new(big.outputs['Fac'], v.inputs[0]); v.inputs[1].default_value = 0.12; v.inputs[2].default_value = 0.94
    Lk.new(v.outputs[0], hsv.inputs['Value'])
    Lk.new(hsv.outputs['Color'], b.inputs['Base Color'])
    r = N.new('ShaderNodeMapRange')
    Lk.new(br.outputs['Fac'], r.inputs['Value'])
    r.inputs['To Min'].default_value = 0.3
    r.inputs['To Max'].default_value = 0.9
    Lk.new(r.outputs['Result'], b.inputs['Roughness'])
    inv = N.new('ShaderNodeMath'); inv.operation = 'SUBTRACT'
    inv.inputs[0].default_value = 1.0
    Lk.new(br.outputs['Fac'], inv.inputs[1])
    bump = N.new('ShaderNodeBump')
    bump.inputs['Strength'].default_value = 0.4
    bump.inputs['Distance'].default_value = 0.002
    Lk.new(inv.outputs[0], bump.inputs['Height'])
    Lk.new(bump.outputs['Normal'], b.inputs['Normal'])
    return m


def material(s, root=None):
    """The bpy material of one surface, made once and found by name after that. None when the
    texture library is not there (the part keeps its plain colour)."""
    import bpy
    name = _name(s)
    m = bpy.data.materials.get(name)
    if m is not None:
        return m
    if s.get('proc') == 'carpet':
        return _carpet(bpy, name, s)
    if s.get('proc') == 'tile':
        return _tile(bpy, name, s)
    import build_exterior as X
    try:
        root = root or X.tex_root()
    except FileNotFoundError:
        return None
    return X.material(dict(s, dirt=0, weathering=0, moss=0), name=name, root=root)


def dress(ob, p, root=None):
    """Give a box made by build_interior its texture: material and UVs in metres. Returns
    False (and changes nothing) for a part with no texture or with no texture library."""
    s = surface_for(p)
    if s is None:
        return False
    m = material(s, root)
    if m is None:
        return False
    import build_exterior as X
    ob.data.materials.clear()
    ob.data.materials.append(m)
    X.box_uv(ob)
    return True
