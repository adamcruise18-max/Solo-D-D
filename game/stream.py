"""Load and free stream pieces at runtime (design/cell-streaming.md). bge + bpy, game only.

What works in UPBGE 0.50 (cloud spike, 2026-12-22):
- Load: bpy.data.libraries.load(file, link=False) with the piece's collection, link the
  collection to the scene, then scene.convertBlenderCollection(col, False).
- Free: endObject() on each game object (UPBGE removes its bpy object too); 2 ticks later
  unlink and remove the empty collection; 2 more ticks later remove the meshes, lights and
  materials that have no users. Freeing the bpy data is required: without it each new
  load gets slower (name clashes).
- bge.logic.LibLoad crashes the player in 0.50 (sync and async). Do not use it.
- After two loaded collections, bge.logic.endGame() crashes at exit. quit() frees
  nothing and leaves with os._exit(0) after the caller has saved.
"""
import json
import os
import time

import bge
import bpy

import cells as C

EVERY = 10   # ticks between two plan steps (one load or one free per step)
LAG = 2      # ticks between the steps of a free


class Stream:
    """index.json: {'pieces': [{'id', 'kind', 'file', 'coll', 'x', 'y', 'r'}], 'plan': {...},
    'kinds': {...}}, files relative to the index. on_load(id, objs) and on_free(id) tell the
    game what came and went."""

    def __init__(self, sc, index_path, keep=(), on_load=None, on_free=None, log=print):
        with open(index_path, encoding='utf8') as f:
            idx = json.load(f)
        self.sc, self.dir, self.log = sc, os.path.dirname(index_path), log
        self.pieces = {p['id']: p for p in idx['pieces']}
        self.plan = C.Plan(idx['pieces'], kinds=idx.get('kinds'), keep=keep, **idx.get('plan', {}))
        self.on_load, self.on_free = on_load, on_free
        self.shared = set(idx.get('shared', ()))  # materials the main file keeps (grass)
        self.live = {}   # id -> {'col', 'objs', 'data'}
        self.jobs = []   # [tick, 'col' | 'data', entry]
        self.t = 0
        self.stats = {'loads': 0, 'frees': 0, 'load_ms_max': 0.0, 'free_ms_max': 0.0, 'errors': []}

    def has(self, pid):
        return pid in self.pieces

    def tick(self, x, y, inside=None):
        """Call each logic tick with the player's x, y (Blender frame). Returns the step done."""
        self.t += 1
        self._jobs()
        if self.t % EVERY:
            return None
        s = self.plan.step(x, y, set(self.live), inside)
        if s:
            (self.load if s[0] == 'load' else self.free)(s[1])
        return s

    def load(self, pid):
        """Load piece pid now (the frame waits). Returns its game objects, or None."""
        if pid in self.live:
            return self.live[pid]['objs']
        p = self.pieces[pid]
        t = time.perf_counter()
        imgs = set(bpy.data.images.keys())
        try:
            with bpy.data.libraries.load(os.path.join(self.dir, p['file']), link=False) as (src, dst):
                dst.collections = [p['coll']]
            col = dst.collections[0]
            if col is None:
                raise KeyError('no collection %r in %s' % (p['coll'], p['file']))
            data = {('mesh', o.data.name) for o in col.all_objects if o.type == 'MESH' and o.data}
            data |= {('light', o.data.name) for o in col.all_objects if o.type == 'LIGHT' and o.data}
            names = [o.name for o in col.all_objects]
            self._share(col)
            data |= {('image', n) for n in bpy.data.images.keys() if n not in imgs}
            bpy.context.scene.collection.children.link(col)
            self.sc.convertBlenderCollection(col, False)
        except Exception as e:  # noqa: BLE001 (a bad file must not stop the game)
            self.stats['errors'].append('%s: %r' % (pid, e))
            self.log('stream: load failed', pid, repr(e))
            self.pieces.pop(pid, None)
            self.plan.pieces.pop(pid, None)
            return None
        objs = [self.sc.objects[n] for n in names if n in self.sc.objects]
        self.live[pid] = {'col': col, 'objs': objs, 'data': data}
        ms = 1000 * (time.perf_counter() - t)
        self.stats['loads'] += 1
        self.stats['load_ms_max'] = max(self.stats['load_ms_max'], round(ms, 1))
        if self.on_load:
            self.on_load(pid, objs)
        return objs

    def _share(self, col):
        """The appended copy 'name.001' of a shared material -> the main file one: no new shader."""
        mats = {s.material for o in col.all_objects for s in o.material_slots if s.material}
        for m in mats:
            base = m.name.rsplit('.', 1)[0]
            main = bpy.data.materials.get(base)
            if base in self.shared and main is not None and main is not m:
                m.user_remap(main)
                bpy.data.materials.remove(m)

    def free(self, pid):
        e = self.live.pop(pid, None)
        if e is None:
            return
        t = time.perf_counter()
        if self.on_free:
            self.on_free(pid)
        for ob in e['objs']:
            if not ob.invalid:  # a child ends with its parent
                ob.endObject()
        self.jobs.append([self.t + LAG, 'col', e])
        self.stats['frees'] += 1
        self.stats['free_ms_max'] = max(self.stats['free_ms_max'], round(1000 * (time.perf_counter() - t), 1))

    def _jobs(self):
        for job in [j for j in self.jobs if j[0] <= self.t]:
            self.jobs.remove(job)
            _, kind, e = job
            try:
                if kind == 'col':
                    col = e['col']
                    for o in list(col.all_objects):  # objects that had no game object
                        bpy.data.objects.remove(o)
                    if col.name in bpy.context.scene.collection.children:
                        bpy.context.scene.collection.children.unlink(col)
                    for c in list(col.children_recursive):
                        bpy.data.collections.remove(c)
                    bpy.data.collections.remove(col)
                    self.jobs.append([self.t + LAG, 'data', e])
                else:
                    for m in [m for m in bpy.data.materials if m.users == 0]:
                        bpy.data.materials.remove(m)
                    for kind_, name in sorted(e['data']):  # images last: the materials went first
                        coll = {'mesh': bpy.data.meshes, 'light': bpy.data.lights, 'image': bpy.data.images}[kind_]
                        d = coll.get(name)
                        if d is not None and d.users == 0:
                            coll.remove(d)
            except Exception as ex:  # noqa: BLE001
                self.stats['errors'].append('free: %r' % ex)


def quit_game():
    """Leave the game without the engine's own teardown (it crashes after streaming)."""
    import sys
    sys.stdout.flush()
    os._exit(0)
