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


def export_insides(blds, origins, log=print):
    """Write each building's inside to its own file and take it out of the main file.
    blds: homeblock.buildings(); origins: homeblock.origins(). Returns the index dict."""
    if os.path.isdir(STREAM):
        shutil.rmtree(STREAM)
    os.makedirs(STREAM)
    pieces, size = [], 0
    # image paths as seen from game/stream/: an append moves them back to game/ (relative rebase)
    old = {}
    for img in bpy.data.images:
        if img.source == 'FILE' and img.filepath.startswith('//textures/'):
            old[img.name] = img.filepath
            img.filepath = '//../textures/' + img.filepath[len('//textures/'):]
    for b in blds:
        name = 'Interior ' + b['layout']['key']
        col = bpy.data.collections.get(name)
        if col is None or name in KEEP:
            continue
        flatten(col)
        f = 'in_%s.blend' % safe(b['layout']['key'])
        path = os.path.join(STREAM, f)
        bpy.data.libraries.write(path, {col}, path_remap='NONE', compress=True)
        size += os.path.getsize(path)
        pieces.append({'id': b['id'], 'kind': 'inside', 'file': f, 'coll': name,
                       'x': round(b['door']['x'], 3), 'y': round(-b['door']['z'], 3), 'r': 0.0,
                       'origin': [round(v, 3) for v in origins[b['id']]]})
        _remove(col)
    for name, fp in old.items():
        if name in bpy.data.images:
            bpy.data.images[name].filepath = fp
    bpy.data.orphans_purge(do_local_ids=True, do_linked_ids=True, do_recursive=True)
    idx = {'version': 1, 'pieces': pieces, 'plan': PLAN}
    with open(os.path.join(STREAM, 'index.json'), 'w', encoding='utf8') as fh:
        json.dump(idx, fh, indent=1)
    log('stream: %d inside files (%.1f MB)' % (len(pieces), size / 1e6))
    return idx


def build(main_path, spawn_z, log=print):
    import homeblock as H
    blds = H.buildings(HERE)
    localize_images(main_path, log)
    return export_insides(blds, H.origins(blds, spawn_z), log)
