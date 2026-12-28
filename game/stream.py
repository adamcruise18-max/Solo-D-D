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
LINK = not os.environ.get('LL_STREAM_APPEND')  # link, not append: an append remaps over the whole
# main file (ring 2: 42 s for one inside, link 0.2 s); a free then removes the library in one go
SLICE_MS = 8.0  # a staged load converts objects for at most this long in one tick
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
        self.stats = {'loads': 0, 'frees': 0, 'load_ms_max': 0.0, 'free_ms_max': 0.0, 'errors': [],
                      'read_ms_max': 0.0, 'tick_ms_max': 0.0}
        self.busy = None  # staged load: {'pid', 'col', 'names', 'data', 'done', 'objs', 't0', 'ms'}

    def has(self, pid):
        return pid in self.pieces

    def tick(self, x, y, inside=None):
        """Call each logic tick with the player's x, y (Blender frame). Returns the step done."""
        self.t += 1
        self._jobs()
        if self.busy is not None:
            if inside is not None and inside == self.busy['pid']:
                self._finish(self.busy, None)  # the player is in it: no more waiting
            else:
                self._finish(self.busy, SLICE_MS)
            return None
        if self.t % EVERY:
            return None
        s = self.plan.step(x, y, set(self.live), inside)
        if s:
            if s[0] == 'load':
                self.start(s[1])
            else:
                self.free(s[1])
        return s

    def _read(self, pid):
        """Append piece pid's collection from its file (bpy only, no game objects yet)."""
        p = self.pieces[pid]
        t = time.perf_counter()
        imgs = set(bpy.data.images.keys())
        try:
            with bpy.data.libraries.load(os.path.join(self.dir, p['file']), link=LINK) as (src, dst):
                dst.collections = [p['coll']]
            t_lib = time.perf_counter()
            col = dst.collections[0]
            if col is None:
                raise KeyError('no collection %r in %s' % (p['coll'], p['file']))
            data = {('mesh', o.data.name) for o in col.all_objects if o.type == 'MESH' and o.data}
            data |= {('light', o.data.name) for o in col.all_objects if o.type == 'LIGHT' and o.data}
            names = [o.name for o in col.all_objects]
            if col.library is not None:  # linked: the free removes the library and all its data
                data = {('lib', col.library.name)}
            else:
                self._share(col)
            data |= {('image', n) for n in bpy.data.images.keys() if n not in imgs}
            t_share = time.perf_counter()
            bpy.context.scene.collection.children.link(col)
        except Exception as e:  # noqa: BLE001 (a bad file must not stop the game)
            self.stats['errors'].append('%s: %r' % (pid, e))
            self.log('stream: load failed', pid, repr(e))
            self.pieces.pop(pid, None)
            self.plan.pieces.pop(pid, None)
            return None
        t_end = time.perf_counter()
        ms = 1000 * (t_end - t)
        if os.environ.get('LL_STREAM_LOG'):
            self.log('stream: read %s %d objects: file %.0f ms, share %.0f ms, link %.0f ms' % (
                pid, len(names), 1000 * (t_lib - t), 1000 * (t_share - t_lib), 1000 * (t_end - t_share)))
        self.stats['read_ms_max'] = max(self.stats['read_ms_max'], round(ms, 1))
        return {'pid': pid, 'col': col, 'names': names, 'data': data, 'done': 0, 'objs': [], 'ms': ms}

    def start(self, pid):
        """Begin a staged load: read the file now, convert the objects over the next ticks."""
        if pid in self.live or self.busy is not None:
            return
        b = self._read(pid)
        if b is not None:
            self.busy = b

    def _finish(self, b, budget_ms):
        """Convert b's objects, for at most budget_ms (None: all). Done: the piece is live."""
        t = time.perf_counter()
        try:
            while b['done'] < len(b['names']):
                ob = bpy.data.objects.get(b['names'][b['done']])
                b['done'] += 1
                if ob is not None:
                    kx = self.sc.convertBlenderObject(ob)
                    if kx is not None:
                        b['objs'].append(kx)
                if budget_ms is not None and 1000 * (time.perf_counter() - t) > budget_ms:
                    break
        except Exception as e:  # noqa: BLE001
            self.stats['errors'].append('%s: %r' % (b['pid'], e))
        ms = 1000 * (time.perf_counter() - t)
        b['ms'] += ms
        self.stats['tick_ms_max'] = max(self.stats['tick_ms_max'], round(ms, 1))
        if b['done'] < len(b['names']):
            return False
        self.busy = None
        self.live[b['pid']] = {'col': b['col'], 'objs': b['objs'], 'data': b['data']}
        self.stats['loads'] += 1
        self.stats['load_ms_max'] = max(self.stats['load_ms_max'], round(b['ms'], 1))
        if os.environ.get('LL_STREAM_LOG'):
            self.log('stream: live %s in %.0f ms' % (b['pid'], b['ms']))
        if self.on_load:
            self.on_load(b['pid'], b['objs'])
        return True

    def load(self, pid):
        """Load piece pid now (the frame waits). Returns its game objects, or None."""
        if pid in self.live:
            return self.live[pid]['objs']
        b = self.busy if self.busy is not None and self.busy['pid'] == pid else None
        if b is None:
            if self.busy is not None:
                self._finish(self.busy, None)
            b = self._read(pid)
            if b is None:
                return None
        self._finish(b, None)
        return b['objs']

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
        self.log('stream: free %s' % pid)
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
                if kind == 'col' and e['col'].library is not None:
                    col = e['col']
                    if col.name in bpy.context.scene.collection.children:
                        bpy.context.scene.collection.children.unlink(col)
                    self.jobs.append([self.t + LAG, 'data', e])
                elif kind == 'col':
                    col = e['col']
                    for o in list(col.all_objects):  # objects that had no game object
                        bpy.data.objects.remove(o)
                    if col.name in bpy.context.scene.collection.children:
                        bpy.context.scene.collection.children.unlink(col)
                    for c in list(col.children_recursive):
                        bpy.data.collections.remove(c)
                    bpy.data.collections.remove(col)
                    self.jobs.append([self.t + LAG, 'data', e])
                elif any(k == 'lib' for k, _ in e['data']):
                    libs = [bpy.data.libraries.get(n) for k, n in e['data'] if k == 'lib']
                    bpy.data.batch_remove([lb for lb in libs if lb is not None])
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
