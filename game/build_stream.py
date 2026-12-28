"""Write the stream files of a streamed build (LL_STREAM=1, design/cell-streaming.md). bpy,
build time only (game/make_blend.py).

1. Every image goes to game/textures/ once (pack, then unpack next to the main file), and all
   paths become relative. So stream files hold no image copies.
2. Each inside collection 'Interior <key>' (not home) goes to game/stream/in_<key>.blend and
   out of the main file. game/stream/index.json lists the pieces for game/stream.py.
"""
import json
import math
import os
import shutil

import bpy

HERE = os.path.dirname(os.path.abspath(__file__))
STREAM = os.path.join(HERE, 'stream')
TEXTURES = os.path.join(HERE, 'textures')


def _images_of(col):
    """The file images that the materials of col's objects use (node groups too)."""
    seen, out, trees = set(), set(), []
    for o in col.all_objects:
        for sl in o.material_slots:
            if sl.material and sl.material.node_tree:
                trees.append(sl.material.node_tree)
    while trees:
        t = trees.pop()
        if t in seen:
            continue
        seen.add(t)
        for n in t.nodes:
            if getattr(n, 'image', None) is not None and n.image.source == 'FILE':
                out.add(n.image)
            if n.type == 'GROUP' and n.node_tree:
                trees.append(n.node_tree)
    return out


def localize_col_images(col, tex=TEXTURES, prefix=None):
    """Copy the images of col that are not in tex/ (loaded after localize_images ran, such as
    textures of insides) into tex/, and point them there: prefix + name if prefix is given (as
    seen from the file being written), else the absolute path. Returns {image name: path in the
    main file} for images whose path changed."""
    changed = {}
    for img in _images_of(col):
        src = os.path.normpath(bpy.path.abspath(img.filepath, library=img.library))
        if os.path.dirname(src) == os.path.normpath(tex) or not os.path.exists(src):
            continue
        name = os.path.basename(src)
        dst = os.path.join(tex, name)
        if os.path.exists(dst) and os.path.getsize(dst) != os.path.getsize(src):
            stem, ext = os.path.splitext(name)
            name = '%s_%08x%s' % (stem, abs(hash(src)) & 0xffffffff, ext)
            dst = os.path.join(tex, name)
        if not os.path.exists(dst):
            os.makedirs(tex, exist_ok=True)
            shutil.copyfile(src, dst)
        changed[img.name] = '//textures/' + name
        img.filepath = (prefix + name) if prefix else dst
    return changed
KEEP = ('Interior home', 'Interior models')
PLAN = {'near_m': 30.0, 'far_m': 45.0, 'max_loaded': 3}  # PC test 4: 6 put the game near 15 GB with the grass


def safe(key):
    """A file name part from a layout key ('b:8b81858d76bc' -> 'b_8b81858d76bc'; no ':' on Windows)."""
    return ''.join(ch if ch.isalnum() or ch in '-_' else '_' for ch in key)


def localize_images(main_path, log=print):
    """Save the main file, then put every image file in game/textures/ with a relative path."""
    bpy.ops.wm.save_as_mainfile(filepath=main_path)
    tex = os.path.join(os.path.dirname(main_path), 'textures')
    if os.path.isdir(tex):
        shutil.rmtree(tex)
    bpy.ops.file.pack_all()
    bpy.ops.file.unpack_all(method='WRITE_LOCAL')
    bpy.ops.file.make_paths_relative()
    n = sum(1 for i in bpy.data.images if i.source == 'FILE')
    size = sum(os.path.getsize(os.path.join(r, f)) for r, _d, fs in os.walk(tex) for f in fs) if os.path.isdir(tex) else 0
    log('stream: %d images in textures/ (%.1f MB)' % (n, size / 1e6))


def _remove(col):
    # one batch_remove: each objects.remove() scans the whole file (40 s an inside with ring 2)
    bpy.data.batch_remove(list(col.all_objects) + list(col.children_recursive) + [col])


def flatten(col):
    """No parents and no empties in a stream file: convertBlenderCollection does not convert
    children ("Object's children are not converted during runtime"), and empties only cost time."""
    bpy.context.view_layer.update()  # matrix_world of new objects is set only by this
    for o in list(col.all_objects):
        if o.parent is not None:
            m = o.matrix_world.copy()
            o.parent = None
            o.matrix_world = m
    bpy.data.batch_remove([o for o in col.all_objects if o.type == 'EMPTY' and o.instance_type == 'NONE'])


class Exporter:
    """Writes insides to game/stream/ one at a time, so the build never holds them all
    (411 insides with ring 2 ran out of memory when they were written at the end)."""

    def __init__(self, main_path, origins, log=print):
        self.main_path, self.origins, self.log = main_path, origins, log
        self.pieces, self.size, self.old, self.on = [], 0, {}, False
        self.objs = [0, 0]  # inside objects before and after the join

    def begin(self):
        """After the models are loaded, before the first inside: images to game/textures/."""
        localize_images(self.main_path, self.log)
        self.reuse = bool(os.environ.get('LL_STREAM_REUSE')) and os.path.isdir(STREAM)
        if os.path.isdir(STREAM) and not self.reuse:
            shutil.rmtree(STREAM)
        os.makedirs(STREAM, exist_ok=True)
        # image paths as seen from game/stream/: an append moves them back to game/ (relative rebase)
        for img in bpy.data.images:
            if img.source == 'FILE' and img.filepath.startswith('//textures/'):
                self.old[img.name] = img.filepath
                img.filepath = '//../textures/' + img.filepath[len('//textures/'):]
        self.on = True

    def reused(self, b):
        """LL_STREAM_REUSE=1 (a build that stopped after its insides): b's file from the last build
        is kept and b's inside is not built again. True if so."""
        f = 'in_%s.blend' % safe(b['layout']['key'])
        if not getattr(self, 'reuse', False) or not os.path.exists(os.path.join(STREAM, f)):
            return False
        self.size += os.path.getsize(os.path.join(STREAM, f))
        self.pieces.append({'id': b['id'], 'kind': 'inside', 'file': f, 'coll': 'Interior ' + b['layout']['key'],
                            'x': round(b['door']['x'], 3), 'y': round(-b['door']['z'], 3), 'r': 0.0,
                            'origin': [round(v, 3) for v in self.origins[b['id']]]})
        return True

    def add(self, b):
        """Write building b's inside collection to its file and take it out of the scene."""
        name = 'Interior ' + b['layout']['key']
        col = bpy.data.collections.get(name)
        if col is None or name in KEEP:
            return
        flatten(col)
        if os.environ.get('LL_JOIN'):  # a few objects per file: a load converts fast
            import build_join
            n0, n1 = build_join.join_inside(col)
            self.objs[0] += n0
            self.objs[1] += n1
        # images loaded after begin() (inside textures) are not in textures/ yet
        for img, fp in localize_col_images(col, prefix='//../textures/').items():
            self.old.setdefault(img, fp)
        if not hasattr(self, 'plugins'):
            from homeblock import Plugins
            self.plugins = Plugins()
        self.plugins.call('stream_piece', col)  # plug-ins change the inside before it is written (detail.py)
        f = 'in_%s.blend' % safe(b['layout']['key'])
        path = os.path.join(STREAM, f)
        bpy.data.libraries.write(path, {col}, path_remap='NONE', compress=True)
        self.size += os.path.getsize(path)
        self.pieces.append({'id': b['id'], 'kind': 'inside', 'file': f, 'coll': name,
                            'x': round(b['door']['x'], 3), 'y': round(-b['door']['z'], 3), 'r': 0.0,
                            'origin': [round(v, 3) for v in self.origins[b['id']]]})
        _remove(col)
        if len(self.pieces) % 25 == 0:
            bpy.data.orphans_purge(do_local_ids=True, do_linked_ids=True, do_recursive=True)
            self.log('stream: %d inside files' % len(self.pieces))

    def end(self):
        for name, fp in self.old.items():
            if name in bpy.data.images:
                bpy.data.images[name].filepath = fp
        bpy.data.orphans_purge(do_local_ids=True, do_linked_ids=True, do_recursive=True)
        idx = {'version': 1, 'pieces': self.pieces, 'plan': PLAN}
        with open(os.path.join(STREAM, 'index.json'), 'w', encoding='utf8') as fh:
            json.dump(idx, fh, indent=1)
        self.log('stream: %d inside files (%.1f MB), objects %d -> %d' % (len(self.pieces), self.size / 1e6, *self.objs))
        self.on = False
        return idx


def export_insides(blds, origins, log=print, main_path=None):
    """All insides still in the scene to game/stream/ (images must already be in textures/)."""
    ex = Exporter(main_path, origins, log)
    if os.path.isdir(STREAM):
        shutil.rmtree(STREAM)
    os.makedirs(STREAM)
    for img in bpy.data.images:
        if img.source == 'FILE' and img.filepath.startswith('//textures/'):
            ex.old[img.name] = img.filepath
            img.filepath = '//../textures/' + img.filepath[len('//textures/'):]
    for b in blds:
        ex.add(b)
    return ex.end()


from cells import GRASS_BLOCK_M, GRASS_PLAN  # noqa: E402


def grass_blocks(names, block_m=GRASS_BLOCK_M):
    """{(i, j): [chunk names]} for the grass chunk names (grass.parse_name) in blocks of block_m."""
    import grass
    out = {}
    for n in names:
        p = grass.parse_name(n)
        if p:
            out.setdefault((math.floor(p[0] / block_m), math.floor(p[1] / block_m)), []).append(n)
    return out


def export_grass(log=print, block_m=GRASS_BLOCK_M):
    """Grass chunks to game/stream/gr_<i>_<j>.blend, one file per block, and out of the main file.
    Run last, after the plug-ins: the grass material in the files is then the main file one.
    Adds the pieces, the 'grass' plan and the 'shared' materials to index.json."""
    path = os.path.join(STREAM, 'index.json')
    with open(path, encoding='utf8') as fh:
        idx = json.load(fh)
    blocks = grass_blocks([o.name for o in bpy.data.objects], block_m)
    shared = set()
    for names in blocks.values():
        for n in names:
            shared |= {s.material.name for s in bpy.data.objects[n].material_slots if s.material}
    for name in shared:
        bpy.data.materials[name].use_fake_user = True  # stays in the main file for the loads
    old = {}
    for img in bpy.data.images:
        if img.source == 'FILE' and img.filepath.startswith('//textures/'):
            old[img.name] = img.filepath
            img.filepath = '//../textures/' + img.filepath[len('//textures/'):]
    size, half = 0, block_m / 2
    for (i, j), names in sorted(blocks.items()):
        col = bpy.data.collections.new('Grass %d %d' % (i, j))
        objs = [bpy.data.objects[n] for n in names]
        for o in objs:
            for c in list(o.users_collection):
                c.objects.unlink(o)
            col.objects.link(o)
        flatten(col)
        f = 'gr_%d_%d.blend' % (i, j)
        bpy.data.libraries.write(os.path.join(STREAM, f), {col}, path_remap='NONE', compress=True)
        size += os.path.getsize(os.path.join(STREAM, f))
        idx['pieces'].append({'id': 'grass:%d:%d' % (i, j), 'kind': 'grass', 'file': f, 'coll': col.name,
                              'x': (i + .5) * block_m, 'y': (j + .5) * block_m, 'r': round(half * math.sqrt(2), 3)})
        _remove(col)
    for name, fp in old.items():
        if name in bpy.data.images:
            bpy.data.images[name].filepath = fp
    bpy.data.orphans_purge(do_local_ids=True, do_linked_ids=True, do_recursive=True)
    idx.setdefault('kinds', {})['grass'] = GRASS_PLAN
    idx['shared'] = sorted(set(idx.get('shared', [])) | shared)
    with open(path, 'w', encoding='utf8') as fh:
        json.dump(idx, fh, indent=1)
    log('stream: grass in %d block files (%.1f MB), shared %s' % (len(blocks), size / 1e6, sorted(shared)))
    return len(blocks)


def build(main_path, spawn_z, log=print):
    """Images and insides at the end of a build (when insides were not written as they were built)."""
    import homeblock as H
    blds = H.buildings(HERE)
    localize_images(main_path, log)
    return export_insides(blds, H.origins(blds, spawn_z), log)


def rejoin(stream_dir=STREAM, log=print):
    """Join the parts of inside files that a build wrote without LL_JOIN, in place.
    Run in an empty Blender: blender -b --factory-startup --python-expr
    "import sys; sys.path.insert(0, 'game'); import build_stream; build_stream.rejoin()"."""
    import build_join
    with open(os.path.join(stream_dir, 'index.json'), encoding='utf8') as fh:
        idx = json.load(fh)
    tot = [0, 0]
    for p in idx['pieces']:
        if p.get('kind', 'inside') != 'inside':
            continue
        path = os.path.join(stream_dir, p['file'])
        with bpy.data.libraries.load(path, link=False) as (src, dst):
            dst.collections = [p['coll']]
        col = dst.collections[0]
        bpy.context.scene.collection.children.link(col)
        localize_col_images(col, os.path.join(os.path.dirname(stream_dir.rstrip('/\\')), 'textures'))
        n0, n1 = build_join.join_inside(col)
        tot[0] += n0
        tot[1] += n1
        bpy.data.libraries.write(path, {col}, path_remap='RELATIVE', compress=True)
        bpy.context.scene.collection.children.unlink(col)
        _remove(col)
        bpy.data.orphans_purge(do_local_ids=True, do_linked_ids=True, do_recursive=True)
    log('stream: rejoined %d inside files, objects %d -> %d' % (len(idx['pieces']), *tot))
