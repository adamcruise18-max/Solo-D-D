"""QA swatch sheet: render each texture set on a small lit tile, then make one grid picture.

    python tools/textures/swatches.py ROOT OUT.png [--toon TOON_ROOT] [--size 220] [--samples 12]

ROOT/<key>/<AssetId>/ holds unzipped sets (*_Color.jpg, *_NormalGL.jpg, *_Roughness.jpg).
With --toon, each tile is shown twice: photo (left) and stylized copy (right).
"""
import math, os, sys, tempfile
import bpy
from PIL import Image, ImageDraw


def arg(name, default):
    a = sys.argv
    return type(default)(a[a.index(name) + 1]) if name in a else default


def find(d, tag):
    for f in os.listdir(d):
        if tag in f.lower():
            return os.path.join(d, f)
    return None


def material(d):
    """Principled material from one set folder (Color sRGB, others Non-Color)."""
    m = bpy.data.materials.new(os.path.basename(d))
    m.use_nodes = True
    nt = m.node_tree
    b = nt.nodes['Principled BSDF']

    def tex(path, color):
        n = nt.nodes.new('ShaderNodeTexImage')
        n.image = bpy.data.images.load(path)
        n.image.colorspace_settings.name = 'sRGB' if color else 'Non-Color'
        return n

    c = find(d, '_color')
    if c:
        nt.links.new(tex(c, True).outputs['Color'], b.inputs['Base Color'])
    r = find(d, '_roughness')
    if r:
        nt.links.new(tex(r, False).outputs['Color'], b.inputs['Roughness'])
    n = find(d, '_normalgl')
    if n:
        nm = nt.nodes.new('ShaderNodeNormalMap')
        nt.links.new(tex(n, False).outputs['Color'], nm.inputs['Color'])
        nt.links.new(nm.outputs['Normal'], b.inputs['Normal'])
    o = find(d, '_opacity')
    if o:
        nt.links.new(tex(o, False).outputs['Color'], b.inputs['Alpha'])
    return m


def free(tile, m):
    """Drop the material and its images after a tile is rendered, so memory stays flat."""
    tile.data.materials.clear()
    imgs = [n.image for n in m.node_tree.nodes if n.type == 'TEX_IMAGE' and n.image]
    bpy.data.materials.remove(m)
    for im in imgs:
        bpy.data.images.remove(im)


def setup(size, samples):
    for o in list(bpy.data.objects):
        bpy.data.objects.remove(o)
    sc = bpy.context.scene
    sc.render.engine = 'CYCLES'
    sc.cycles.device = 'CPU'
    sc.cycles.samples = samples
    sc.render.resolution_x = sc.render.resolution_y = size
    sc.view_settings.view_transform = 'Standard'
    sc.world = sc.world or bpy.data.worlds.new('w')
    sc.world.use_nodes = True
    sc.world.node_tree.nodes['Background'].inputs['Color'].default_value = (.5, .55, .62, 1)
    bpy.ops.mesh.primitive_plane_add(size=2)  # 2 m tile, 1 m texture repeat
    tile = bpy.context.object
    for loop in tile.data.uv_layers.active.data:
        loop.uv = loop.uv * 2
    bpy.ops.object.light_add(type='SUN', rotation=(math.radians(55), 0, math.radians(30)))
    bpy.context.object.data.energy = 3
    bpy.ops.object.camera_add(location=(0, 0, 3))
    cam = bpy.context.object
    cam.data.type = 'ORTHO'
    cam.data.ortho_scale = 2
    sc.camera = cam
    return tile


def main():
    root, out = sys.argv[1], sys.argv[2]
    toon, size = arg('--toon', ''), arg('--size', 220)
    tile = setup(size, arg('--samples', 12))
    tmp = tempfile.mkdtemp()
    cells = []
    for key in sorted(os.listdir(root)):
        kd = os.path.join(root, key)
        if not os.path.isdir(kd):
            continue
        for aid in sorted(os.listdir(kd)):
            sets = [os.path.join(kd, aid)]
            if toon and os.path.isdir(os.path.join(toon, key, aid)):
                sets.append(os.path.join(toon, key, aid))
            pics = []
            for i, d in enumerate(sets):
                if not os.path.isdir(d):
                    continue
                tile.data.materials.clear()
                m = material(d)
                tile.data.materials.append(m)
                p = os.path.join(tmp, f'{key}_{aid}_{i}.png')
                bpy.context.scene.render.filepath = p
                bpy.ops.render.render(write_still=True)
                pics.append(p)
                free(tile, m)
            if pics:
                cells.append((f'{key} / {aid}', pics))
    if not cells:
        sys.exit(f'no texture sets found under {root}')
    per = max(len(p) for _, p in cells)
    cols = 4 if per > 1 else 6
    cw, ch = size * per + 8, size + 22
    rows = math.ceil(len(cells) / cols)
    sheet = Image.new('RGB', (cols * cw, rows * ch), (30, 32, 36))
    dr = ImageDraw.Draw(sheet)
    for i, (label, pics) in enumerate(cells):
        x, y = (i % cols) * cw, (i // cols) * ch
        for j, p in enumerate(pics):
            sheet.paste(Image.open(p).convert('RGB'), (x + j * size, y))
        dr.text((x + 3, y + size + 4), label[:40], fill=(230, 230, 230))
    sheet.save(out)
    print('wrote', out, len(cells), 'sets')


if __name__ == '__main__':
    main()
