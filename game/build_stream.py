"""Write the stream files of a streamed build (LL_STREAM=1, design/cell-streaming.md). bpy,
build time only (game/make_blend.py).

1. Every image goes to game/textures/ once (pack, then unpack next to the main file), and all
   paths become relative. So stream files hold no image copies.
2. Each inside collection 'Interior <key>' (not home) goes to game/stream/in_<key>.blend and
   out of the main file. game/stream/index.json lists the pieces for game/stream.py.
"""
import json
import os
import shutil

import bpy

HERE = os.path.dirname(os.path.abspath(__file__))
STREAM = os.path.join(HERE, 'stream')
KEEP = ('Interior home', 'Interior models')
PLAN = {'near_m': 30.0, 'far_m': 45.0, 'max_loaded': 6}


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
    for o in list(col.all_objects):
        bpy.data.objects.remove(o)
    for c in list(col.children_recursive):
        bpy.data.collections.remove(c)
    bpy.data.collections.remove(col)


def flatten(col):
    """No parents and no empties in a stream file: convertBlenderCollection does not convert
    children ("Object's children are not converted during runtime"), and empties only cost time."""
    for o in list(col.all_objects):
        if o.parent is not None:
            m = o.matrix_world.copy()
            o.parent = None
            o.matrix_world = m
    for o in [o for o in col.all_objects if o.type == 'EMPTY' and o.instance_type == 'NONE']:
        bpy.data.objects.remove(o)


class Exporter:
    """Writes insides to game/stream/ one at a time, so the build never holds them all
    (411 insides with ring 2 ran out of memory when they were written at the end)."""

    def __init__(self, main_path, origins, log=print):
        self.main_path, self.origins, self.log = main_path, origins, log
        self.pieces, self.size, self.old, self.on = [], 0, {}, False

    def begin(self):
        """After the models are loaded, before the first inside: images to game/textures/."""
        localize_images(self.main_path, self.log)
        if os.path.isdir(STREAM):
            shutil.rmtree(STREAM)
        os.makedirs(STREAM)
        # image paths as seen from game/stream/: an append moves them back to game/ (relative rebase)
        for img in bpy.data.images:
            if img.source == 'FILE' and img.filepath.startswith('//textures/'):
                self.old[img.name] = img.filepath
                img.filepath = '//../textures/' + img.filepath[len('//textures/'):]
        self.on = True

    def add(self, b):
        """Write building b's inside collection to its file and take it out of the scene."""
        name = 'Interior ' + b['layout']['key']
        col = bpy.data.collections.get(name)
        if col is None or name in KEEP:
            return
        flatten(col)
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
        self.log('stream: %d inside files (%.1f MB)' % (len(self.pieces), self.size / 1e6))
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


def build(main_path, spawn_z, log=print):
    """Images and insides at the end of a build (when insides were not written as they were built)."""
    import homeblock as H
    blds = H.buildings(HERE)
    localize_images(main_path, log)
    return export_insides(blds, H.origins(blds, spawn_z), log)
