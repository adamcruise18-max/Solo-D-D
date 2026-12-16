"""Blender exterior materials from Texture DNA (game/texture_dna.py). Needs bpy; no bpy.ops,
so it can run inside UPBGE as well as in tools.

    import texture_dna, build_exterior as X
    dna = texture_dna.texture_dna(house, months)
    mat = X.material(dna['surfaces']['wall_primary'], name='b:..._wall')
    X.box_uv(obj)          # real UVs, 1 UV unit = 1 m, laid out by face direction
    obj.data.materials.append(mat)

Root of the texture library: env LL_TEXTURES, else /mnt/project-files/blender/textures, else
<repo>/../textures. Look: env LL_TEXTURE_LOOK = photo (default, Adam 2026-12-16) or toon.

Shader (Principled BSDF, glTF-style metal/rough, maps: Color sRGB, NormalGL/Roughness linear):
- tint: paint x texture detail (art/textures/dna-materials.json 'tint_rule'), so a photo set keeps
  its grain but shows the house's paint colour.
- colour and roughness variation: large soft noise in object space (no two walls alike).
- weathering (texture spec section 7): dirt and splash at the base of walls (gravity), darker
  streaks running down, moss on the roof sides in shade, all scaled by the DNA values.
Object origins must be at the base of the part (z = 0 at the ground) for the dirt band.
"""
import json
import math
import os

import bpy

HERE = os.path.dirname(os.path.abspath(__file__))
MANIFEST = os.path.join(HERE, '..', 'art', 'textures', 'manifest.json')
DETAIL = 0.6
DIRT_RGB = (0.16, 0.12, 0.08)
_lum = None


def lin(rgb):
    """DNA colours are sRGB 0..1 (as in the hex palettes); shader inputs are linear."""
    return tuple(c / 12.92 if c <= .04045 else ((c + .055) / 1.055) ** 2.4 for c in rgb)


def tex_root():
    for p in (os.environ.get('LL_TEXTURES'), '/mnt/project-files/blender/textures',
              os.path.join(HERE, '..', '..', 'textures')):
        if p and os.path.isdir(p):
            return p
    raise FileNotFoundError('texture library not found; set LL_TEXTURES')


def look():
    return os.environ.get('LL_TEXTURE_LOOK', 'photo')


def lum_of(set_id):
    global _lum
    if _lum is None:
        with open(MANIFEST, encoding='utf8') as f:
            _lum = {f"{s['key']}/{s['assetId']}": s.get('lum_linear', .25) for s in json.load(f)['sets']}
    return max(.03, _lum.get(set_id, .25))


def _find(d, tag):
    if not os.path.isdir(d):
        return None
    for f in sorted(os.listdir(d)):
        if tag in f.lower():
            return os.path.join(d, f)
    return None


def _img(path, color):
    im = bpy.data.images.load(path, check_existing=True)
    im.colorspace_settings.name = 'sRGB' if color else 'Non-Color'
    return im


def material(s, name=None, root=None):
    """bpy material for one Texture DNA surface (dict from texture_dna.surface)."""
    root = root or tex_root()
    d = os.path.join(root, look(), s['set'])
    m = bpy.data.materials.new(name or f"{s['material']}_{s['set'].split('/')[-1]}")
    m.use_nodes = True
    nt = m.node_tree
    N, L = nt.nodes, nt.links
    b = N['Principled BSDF']
    b.inputs['Metallic'].default_value = float(s.get('metal', 0))

    tc = N.new('ShaderNodeTexCoord')
    mp = N.new('ShaderNodeMapping')
    if s.get('tile_m'):
        k = 1.0 / s['tile_m']
        mp.inputs['Scale'].default_value = (k, k, 1)
    mp.inputs['Rotation'].default_value = (0, 0, math.radians(s.get('rotation', 0)))
    if s.get('tile_m'):  # one-piece faces (doors) keep their 0..1 UVs
        u, v = s.get('uv_offset', (0, 0))
        mp.inputs['Location'].default_value = (u, v, 0)
    L.new(tc.outputs['UV'], mp.inputs['Vector'])

    def tex(tag, color):
        p = _find(d, tag)
        if not p:
            return None
        n = N.new('ShaderNodeTexImage')
        n.image = _img(p, color)
        L.new(mp.outputs['Vector'], n.inputs['Vector'])
        return n

    # Large soft noise in object space: colour and roughness change across a wall.
    big = N.new('ShaderNodeTexNoise')
    big.inputs['Scale'].default_value = .35
    big.inputs['Detail'].default_value = 2
    L.new(tc.outputs['Object'], big.inputs['Vector'])

    col = tex('_color', True)
    if col is None:
        base = N.new('ShaderNodeRGB')
        base.outputs[0].default_value = (*lin(s.get('tint') or (.5, .5, .5)), 1)
        color_out = base.outputs[0]
    elif s.get('tint'):
        bw = N.new('ShaderNodeRGBToBW')
        L.new(col.outputs['Color'], bw.inputs['Color'])
        ratio = _math(nt, 'MULTIPLY', bw.outputs['Val'], 1.0 / lum_of(s['set']))
        det = _math(nt, 'MULTIPLY_ADD', ratio, DETAIL, 1 - DETAIL)  # 1 + DETAIL * (ratio - 1)
        mix = N.new('ShaderNodeMix')
        mix.data_type = 'RGBA'
        mix.blend_type = 'MULTIPLY'
        mix.inputs['Factor'].default_value = 1
        mix.inputs['A'].default_value = (*lin(s['tint']), 1)
        gray = N.new('ShaderNodeCombineColor')
        for i in range(3):
            L.new(det, gray.inputs[i])
        L.new(gray.outputs['Color'], mix.inputs['B'])
        color_out = mix.outputs['Result']
    else:
        color_out = col.outputs['Color']

    # Colour variation: value +- color_var from the big noise.
    hsv = N.new('ShaderNodeHueSaturation')
    L.new(color_out, hsv.inputs['Color'])
    cv = float(s.get('color_var', .04))
    L.new(_math(nt, 'MULTIPLY_ADD', big.outputs['Fac'], 2 * cv, 1 - cv), hsv.inputs['Value'])
    color_out = hsv.outputs['Color']

    rough = tex('_roughness', False)
    r_out = rough.outputs['Color'] if rough else None
    if r_out is None:
        rv = N.new('ShaderNodeValue')
        rv.outputs[0].default_value = .7
        r_out = rv.outputs[0]
    rvar = float(s.get('rough_var', .08))
    r_out = _math(nt, 'ADD', r_out, _math(nt, 'MULTIPLY_ADD', big.outputs['Fac'], 2 * rvar, -rvar))

    # Weathering masks (object space, metres; origin at the base).
    sep = N.new('ShaderNodeSeparateXYZ')
    L.new(tc.outputs['Object'], sep.inputs['Vector'])
    grit = N.new('ShaderNodeTexNoise')
    grit.inputs['Scale'].default_value = 4
    grit.inputs['Detail'].default_value = 6
    L.new(tc.outputs['Object'], grit.inputs['Vector'])
    dirt = float(s.get('dirt', 0))
    if dirt > 0:
        h = .15 + .45 * dirt  # splash height from rain on the ground
        band = _math(nt, 'SUBTRACT', 1.0, _math(nt, 'DIVIDE', sep.outputs['Z'], h))
        band = _math(nt, 'MAXIMUM', band, 0.0)
        band = _math(nt, 'MULTIPLY', band, _math(nt, 'MULTIPLY_ADD', grit.outputs['Fac'], .8, .6))
        band = _math(nt, 'MINIMUM', _math(nt, 'MULTIPLY', band, dirt), 1.0)
        color_out = _mix(nt, color_out, DIRT_RGB, band)
        r_out = _math(nt, 'ADD', r_out, _math(nt, 'MULTIPLY', band, .2))
    w = float(s.get('weathering', 0))
    if w > .15 and s.get('exposure') in ('walls', 'roof'):
        # Streaks: noise stretched along Z, so marks run down with the water.
        st = N.new('ShaderNodeTexNoise')
        st.inputs['Detail'].default_value = 3
        sc = N.new('ShaderNodeMapping')
        sc.inputs['Scale'].default_value = (6, 6, .4)
        L.new(tc.outputs['Object'], sc.inputs['Vector'])
        L.new(sc.outputs['Vector'], st.inputs['Vector'])
        streak = _math(nt, 'MULTIPLY', _math(nt, 'MAXIMUM', _math(nt, 'SUBTRACT', st.outputs['Fac'], .55), 0.0), 2.5 * w)
        color_out = _mix(nt, color_out, (.12, .12, .11), _math(nt, 'MINIMUM', streak, .45))
    moss = float(s.get('moss', 0))
    if moss > 0:
        geo = N.new('ShaderNodeNewGeometry')
        dot = N.new('ShaderNodeVectorMath')
        dot.operation = 'DOT_PRODUCT'
        L.new(geo.outputs['Normal'], dot.inputs[0])
        sides = s.get('moss_sides') or ['north']
        dirv = {'north': (0, 1, 0), 'south': (0, -1, 0), 'east': (1, 0, 0), 'west': (-1, 0, 0)}
        dot.inputs[1].default_value = dirv.get(sides[0], (0, 1, 0))
        shade = _math(nt, 'MAXIMUM', _math(nt, 'MULTIPLY_ADD', dot.outputs['Value'], 1.5, .35), 0.0)
        mn = N.new('ShaderNodeTexNoise')
        mn.inputs['Scale'].default_value = 1.2
        mn.inputs['Detail'].default_value = 8
        L.new(tc.outputs['Object'], mn.inputs['Vector'])
        patch = _math(nt, 'MULTIPLY', _math(nt, 'MAXIMUM', _math(nt, 'SUBTRACT', mn.outputs['Fac'], .5 - .3 * moss), 0.0), 4.0)
        mask = _math(nt, 'MINIMUM', _math(nt, 'MULTIPLY', patch, _math(nt, 'MULTIPLY', shade, moss)), 1.0)
        color_out = _mix(nt, color_out, (.16, .22, .06), mask)
        r_out = _math(nt, 'ADD', r_out, _math(nt, 'MULTIPLY', mask, .25))

    L.new(color_out, b.inputs['Base Color'])
    L.new(_math(nt, 'MINIMUM', _math(nt, 'MAXIMUM', r_out, float(s.get('rough_min', 0))), 1.0), b.inputs['Roughness'])
    nm_t = tex('_normalgl', False)
    if nm_t:
        nm = N.new('ShaderNodeNormalMap')
        nm.inputs['Strength'].default_value = float(s.get('normal_strength', 1))
        L.new(nm_t.outputs['Color'], nm.inputs['Color'])
        L.new(nm.outputs['Normal'], b.inputs['Normal'])
    op = tex('_opacity', False)
    if op:
        L.new(op.outputs['Color'], b.inputs['Alpha'])
    return m


def _math(nt, op, *args):
    """Math node; args are sockets or numbers (MULTIPLY_ADD takes 3: a * b + c)."""
    n = nt.nodes.new('ShaderNodeMath')
    n.operation = op
    for i, v in enumerate(args):
        if isinstance(v, (int, float)):
            n.inputs[i].default_value = v
        else:
            nt.links.new(v, n.inputs[i])
    return n.outputs['Value']


def _mix(nt, a, rgb, fac):
    n = nt.nodes.new('ShaderNodeMix')
    n.data_type = 'RGBA'
    nt.links.new(a, n.inputs['A'])
    n.inputs['B'].default_value = (*rgb, 1)
    if isinstance(fac, (int, float)):
        n.inputs['Factor'].default_value = fac
    else:
        nt.links.new(fac, n.inputs['Factor'])
    return n.outputs['Result']


def box_uv(obj, scale=1.0):
    """Real UVs: each face is projected on the plane its normal faces most (box mapping),
    in object metres. Walls: u along the wall, v up; floors and roofs: u = x, v = y.
    Sloped roofs use the slope length for v, so shingles follow the slope."""
    me = obj.data
    if not me.uv_layers:
        me.uv_layers.new(name='UVMap')
    uv = me.uv_layers.active.data
    for poly in me.polygons:
        nx, ny, nz = poly.normal
        ax = max((abs(nx), 0), (abs(ny), 1), (abs(nz), 2))[1]
        for li in poly.loop_indices:
            x, y, z = me.vertices[me.loops[li].vertex_index].co
            if ax == 0:
                u, v = (y if nx > 0 else -y), z
            elif ax == 1:
                u, v = (-x if ny > 0 else x), z
            else:
                horiz = math.hypot(nx, ny)
                if horiz > .05:  # sloped: v along the fall line (slope length), u along the ridge
                    hx, hy = nx / horiz, ny / horiz
                    u, v = -x * hy + y * hx, (x * hx + y * hy) / max(.2, abs(nz))
                else:
                    u, v = x, y
            uv[li].uv = (u * scale, v * scale)
