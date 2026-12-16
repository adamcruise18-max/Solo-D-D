"""Tree and shrub models for yards (design/yards-and-exteriors.md section 4). bpy + bmesh, no bpy.ops.

    import plants
    ob = plants.make('bigleaf_maple', height=14, seed=3)   # one object, origin at the base

Species: douglas_fir, western_red_cedar, bigleaf_maple, red_maple, flowering_cherry,
japanese_maple, paper_birch (leaf trees are bare: late November to March), arborvitae,
laurel, rhododendron, boxwood, juniper.
Export all to .glb: blender -b -P tools/outdoor/plants.py -- OUT_DIR  (or python tools/outdoor/plants.py OUT_DIR)
"""
import math
import os
import random
import sys

import bpy  # noqa: F401  (bpy first: bmesh needs it)
import bmesh
from mathutils import Matrix, Vector

BARK_SET = 'bark/Bark014'
EVERGREEN = {'douglas_fir', 'western_red_cedar', 'arborvitae', 'laurel', 'rhododendron', 'boxwood', 'juniper'}
FOLIAGE = {  # base colour (linear), roughness
    'douglas_fir': (.025, .075, .035), 'western_red_cedar': (.05, .11, .03), 'arborvitae': (.05, .13, .03),
    'laurel': (.03, .09, .02), 'rhododendron': (.025, .07, .025), 'boxwood': (.04, .10, .025),
    'juniper': (.04, .08, .06),
}
BARE = {  # trunk share of height, limb levels, spread angle, limbs per fork, bark colour, shape
    'bigleaf_maple': dict(trunk=.32, levels=5, angle=34, forks=3, bark=(.10, .09, .07), radius=.022, lean=.15),
    'red_maple': dict(trunk=.35, levels=5, angle=28, forks=3, bark=(.12, .11, .10), radius=.02, lean=.1),
    'flowering_cherry': dict(trunk=.28, levels=4, angle=40, forks=3, bark=(.09, .05, .04), radius=.024, lean=.1),
    'japanese_maple': dict(trunk=.15, levels=4, angle=50, forks=3, bark=(.10, .07, .06), radius=.03, lean=.25),
    'paper_birch': dict(trunk=.45, levels=4, angle=24, forks=2, bark=(.75, .73, .68), radius=.016, lean=.05),
}


def _mat(name, rgb, rough=.85, bark=False):
    m = bpy.data.materials.get(name)
    if m:
        return m
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    b = nt.nodes['Principled BSDF']
    b.inputs['Roughness'].default_value = rough
    tc = nt.nodes.new('ShaderNodeTexCoord')
    nz = nt.nodes.new('ShaderNodeTexNoise')
    nz.inputs['Scale'].default_value = 3 if not bark else 9
    nt.links.new(tc.outputs['Object'], nz.inputs['Vector'])
    ramp = nt.nodes.new('ShaderNodeValToRGB')
    lo = [c * .7 for c in rgb]
    hi = [min(1, c * 1.35) for c in rgb]
    ramp.color_ramp.elements[0].color = (*lo, 1)
    ramp.color_ramp.elements[1].color = (*hi, 1)
    nt.links.new(nz.outputs['Fac'], ramp.inputs['Fac'])
    out = ramp.outputs['Color']
    if bark:
        path = _bark_path()
        if path and sum(rgb) < 1.0:  # photo bark, toned to the species colour
            im = nt.nodes.new('ShaderNodeTexImage')
            im.image = bpy.data.images.load(path, check_existing=True)
            im.projection = 'BOX'
            im.projection_blend = .3
            mp = nt.nodes.new('ShaderNodeMapping')
            mp.inputs['Scale'].default_value = (2, 2, 1)
            nt.links.new(tc.outputs['Object'], mp.inputs['Vector'])
            nt.links.new(mp.outputs['Vector'], im.inputs['Vector'])
            mix = nt.nodes.new('ShaderNodeMix')
            mix.data_type = 'RGBA'
            mix.blend_type = 'MULTIPLY'
            mix.inputs['Factor'].default_value = .8
            nt.links.new(out, mix.inputs['A'])
            nt.links.new(im.outputs['Color'], mix.inputs['B'])
            out = mix.outputs['Result']
            bump = nt.nodes.new('ShaderNodeBump')
            bump.inputs['Strength'].default_value = .5
            nt.links.new(im.outputs['Color'], bump.inputs['Height'])
            nt.links.new(bump.outputs['Normal'], b.inputs['Normal'])
        elif sum(rgb) >= 1.0:  # birch: dark horizontal marks on white
            marks = nt.nodes.new('ShaderNodeTexNoise')
            mp = nt.nodes.new('ShaderNodeMapping')
            mp.inputs['Scale'].default_value = (2, 2, 14)
            nt.links.new(tc.outputs['Object'], mp.inputs['Vector'])
            nt.links.new(mp.outputs['Vector'], marks.inputs['Vector'])
            r2 = nt.nodes.new('ShaderNodeValToRGB')
            r2.color_ramp.elements[0].position = .58
            r2.color_ramp.elements[0].color = (1, 1, 1, 1)
            r2.color_ramp.elements[1].position = .64
            r2.color_ramp.elements[1].color = (.05, .05, .05, 1)
            nt.links.new(marks.outputs['Fac'], r2.inputs['Fac'])
            mix = nt.nodes.new('ShaderNodeMix')
            mix.data_type = 'RGBA'
            mix.blend_type = 'MULTIPLY'
            mix.inputs['Factor'].default_value = 1
            nt.links.new(out, mix.inputs['A'])
            nt.links.new(r2.outputs['Color'], mix.inputs['B'])
            out = mix.outputs['Result']
    nt.links.new(out, b.inputs['Base Color'])
    return m


def _bark_path():
    for root in (os.environ.get('LL_TEXTURES'), '/mnt/project-files/blender/textures'):
        if root:
            d = os.path.join(root, 'photo', BARK_SET)
            if os.path.isdir(d):
                for f in sorted(os.listdir(d)):
                    if f.lower().endswith('_color.jpg'):
                        return os.path.join(d, f)
    return None


def _limb(bm, a, b, r0, r1, mi, seg=7):
    """Tapered cylinder from point a to point b (material index mi)."""
    d = b - a
    ln = d.length
    if ln < 1e-4:
        return
    rot = d.normalized().to_track_quat('Z', 'Y').to_matrix().to_4x4()
    m = Matrix.Translation(a) @ rot @ Matrix.Translation((0, 0, ln / 2))
    res = bmesh.ops.create_cone(bm, cap_ends=False, segments=seg, radius1=r0, radius2=r1, depth=ln, matrix=m)
    for f in {f for v in res['verts'] for f in v.link_faces}:
        f.material_index = mi
        f.smooth = True


def _blob(bm, c, r, mi, rnd, squash=1.0, sub=2, jitter=.18):
    m = Matrix.Translation(c) @ Matrix.Diagonal((r, r, r * squash, 1))
    res = bmesh.ops.create_icosphere(bm, subdivisions=sub, radius=1.0, matrix=m)
    for v in res['verts']:
        v.co = c + (v.co - c) * rnd.uniform(1 - jitter, 1 + jitter)
    for f in {f for v in res['verts'] for f in v.link_faces}:
        f.material_index = mi
        f.smooth = True


def _tier(bm, z, r, h, mi, rnd, droop=.25, seg=28):
    """Conifer branch tier: a cone whose rim droops and wobbles."""
    m = Matrix.Translation((rnd.uniform(-.05, .05) * r, rnd.uniform(-.05, .05) * r, z + h / 2))
    res = bmesh.ops.create_cone(bm, cap_ends=True, segments=seg, radius1=r, radius2=r * .12, depth=h, matrix=m)
    for v in res['verts']:
        local = v.co - Vector((m[0][3], m[1][3], m[2][3]))
        if local.z < 0 and Vector((local.x, local.y)).length > r * .5:
            k = 1 + .12 * math.sin(math.atan2(local.y, local.x) * 7 + z) + rnd.uniform(-.04, .04)
            v.co.x = m[0][3] + local.x * k
            v.co.y = m[1][3] + local.y * k
            v.co.z -= rnd.uniform(.05, droop) * r
    for f in {f for v in res['verts'] for f in v.link_faces}:
        f.material_index = mi
        f.smooth = True


def _conifer(bm, h, rnd, spread, droop, trunk_r, tiers):
    _limb(bm, Vector((0, 0, 0)), Vector((0, 0, h * .92)), trunk_r, trunk_r * .2, 0, 10)
    base = h * .12
    for i in range(tiers):
        f = i / (tiers - 1)
        z = base + f * (h - base - h * .08)
        r = spread * (1 - f) ** 1.1 + .25
        _tier(bm, z, r, h * (.16 - .07 * f), 1, rnd, droop)
    _tier(bm, h * .9, .3, h * .1, 1, rnd, .05, 10)


def _bare(bm, h, rnd, p):
    """Recursive limbs. Trunk to h * trunk, then forks; twigs end near height h."""
    r0 = h * p['radius']
    top = Vector((rnd.uniform(-1, 1) * p['lean'], rnd.uniform(-1, 1) * p['lean'], 1)).normalized()
    t_end = top * h * p['trunk']
    _limb(bm, Vector((0, 0, 0)), t_end, r0, r0 * .75, 0, 10)

    def grow(start, d, length, r, level):
        if level == 0 or length < .25:
            return
        n = p['forks'] + (1 if level == p['levels'] else 0) + (1 if level <= 2 else 0)
        az0 = rnd.uniform(0, 360)
        for i in range(n):
            az = math.radians(az0 + 360 * i / n + rnd.uniform(-25, 25))
            ang = math.radians(p['angle'] * rnd.uniform(.7, 1.3))
            side = Vector((math.cos(az), math.sin(az), 0))
            nd = (d * math.cos(ang) + side * math.sin(ang)).normalized()
            nd.z += .15  # limbs reach up toward the light
            nd.normalize()
            ln = length * rnd.uniform(.7, .95)
            end = start + nd * ln
            _limb(bm, start, end, r, r * .58, 0, max(4, 3 + level))
            grow(end, nd, ln * .7, r * .58, level - 1)

    grow(t_end, top, h * (1 - p['trunk']) * .48, r0 * .75, p['levels'])


def make(species, height=10.0, seed=1, name=None):
    """Build one plant as a mesh object at the origin (base on z = 0)."""
    rnd = random.Random(f'{species}:{seed}')
    me = bpy.data.meshes.new(name or species)
    bm = bmesh.new()
    h = float(height)
    if species in BARE:
        p = BARE[species]
        _bare(bm, h, rnd, p)
        mats = [_mat(f'bark_{species}', p['bark'], .9, bark=True)]
    elif species == 'douglas_fir':
        _conifer(bm, h, rnd, h * .2, .3, h * .018, max(8, int(h / 1.6)))
        mats = [_mat('bark_fir', (.12, .07, .04), .9, True), _mat('fol_douglas_fir', FOLIAGE[species])]
    elif species == 'western_red_cedar':
        _conifer(bm, h, rnd, h * .24, .5, h * .022, max(8, int(h / 1.3)))
        mats = [_mat('bark_cedar', (.16, .07, .04), .9, True), _mat('fol_cedar', FOLIAGE[species])]
    elif species in ('arborvitae',):
        _limb(bm, Vector((0, 0, 0)), Vector((0, 0, .3)), .06, .05, 0)
        for i in range(5):
            z = .3 + i * (h - .3) / 5
            _blob(bm, Vector((0, 0, z + h * .1)), h * .14 * (1 - i * .12), 1, rnd, 1.4, 2, .1)
        mats = [_mat('bark_fir', (.12, .07, .04), .9, True), _mat('fol_arborvitae', FOLIAGE['arborvitae'])]
    elif species in ('rhododendron', 'boxwood', 'juniper', 'laurel'):
        n = {'rhododendron': 6, 'boxwood': 4, 'juniper': 7, 'laurel': 8}[species]
        squash = {'rhododendron': .85, 'boxwood': .8, 'juniper': .45, 'laurel': .9}[species]
        r = h * .5
        for i in range(n):
            a = 2 * math.pi * i / n + rnd.uniform(-.3, .3)
            off = r * (.45 if species != 'juniper' else .9)
            c = Vector((math.cos(a) * off * rnd.uniform(.4, 1), math.sin(a) * off * rnd.uniform(.4, 1), r * squash * .9))
            _blob(bm, c, r * rnd.uniform(.55, .75), 0, rnd, squash, 2, .2 if species != 'boxwood' else .06)
        mats = [_mat(f'fol_{species}', FOLIAGE[species])]
    else:
        raise ValueError(f'unknown species {species}')
    bm.to_mesh(me)
    bm.free()
    for m in mats:
        me.materials.append(m)
    ob = bpy.data.objects.new(name or species, me)
    bpy.context.scene.collection.objects.link(ob)
    return ob


SPECIES = sorted(list(BARE) + ['douglas_fir', 'western_red_cedar', 'arborvitae', 'laurel',
                               'rhododendron', 'boxwood', 'juniper'])
DEFAULT_H = {'douglas_fir': 22, 'western_red_cedar': 16, 'bigleaf_maple': 15, 'red_maple': 11,
             'flowering_cherry': 6.5, 'japanese_maple': 4.5, 'paper_birch': 12, 'arborvitae': 3,
             'laurel': 2, 'rhododendron': 1.6, 'boxwood': .9, 'juniper': .8}


if __name__ == '__main__':
    args = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else sys.argv[1:]
    out = args[0]
    os.makedirs(out, exist_ok=True)
    for sp in SPECIES:
        for o in list(bpy.data.objects):
            bpy.data.objects.remove(o)
        ob = make(sp, DEFAULT_H[sp], 1)
        bpy.ops.object.select_all(action='DESELECT')
        ob.select_set(True)
        bpy.ops.export_scene.gltf(filepath=os.path.join(out, f'{sp}.glb'), use_selection=True)
        print('wrote', sp, len(ob.data.polygons), 'faces')
