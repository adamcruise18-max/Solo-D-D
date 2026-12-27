"""Playable home block (design/home-block-plan.md). Pure Python, no bpy or bge: tested by
game/test_homeblock.py, used by game/build_homeblock.py (build time) and game/main.py.

Buildings with a prebuilt inside are home (ring 0) and every door of game/interiors/order.json
with a stage. Each inside is built at an origin under its street door (game/interiors.py frame:
plan (x, y, z) -> Blender (ox + x, oy - z, oz + y)). Two insides that would touch get other
depths, so no wall of one house shows in another."""
import os

import interiors as I

GAP = 1.0     # metres kept free between two insides
TIER = 4.0    # metres between two depths, on top of the inside height
PLUGINS = ('sky', 'look', 'sound')  # game/sky.py, game/look.py (sky and render look threads), game/sound.py


MAX_RING = int(os.environ.get('LL_RINGS', '1'))  # insides built into the game: home (0) and ring 1


def buildings(here):
    """[{'id', 'door', 'layout', 'stage', 'ring'}] for home and every door with a layout, nearest
    first. origins() takes them all, so an inside keeps its place whatever rings are built."""
    ring = {d['id']: d.get('ring', 0) for d in I.load(os.path.join(here, 'interiors', 'order.json'))}
    out = []
    for door_id in I.built(here):
        lay, door, _spawn, stage = I.building_files(here, door_id)
        out.append({'id': door_id, 'door': door, 'layout': lay, 'stage': stage, 'ring': ring.get(door_id, 0)})
    return out


def in_game(blds, max_ring=None):
    """The buildings whose insides are built (ring <= max_ring, default LL_RINGS or 1)."""
    m = MAX_RING if max_ring is None else max_ring
    return [b for b in blds if b['ring'] <= m]


def box(layout):
    """(x1, z1, x2, z2) of a layout in its plan frame, from its parts."""
    ps = layout['parts']
    return (min(p['x'] - p['w'] / 2 for p in ps), min(p['z'] - p['d'] / 2 for p in ps),
            max(p['x'] + p['w'] / 2 for p in ps), max(p['z'] + p['d'] / 2 for p in ps))


def height(layout):
    """Top of the highest part above the plan floor."""
    return max(p['y'] + p['h'] for p in layout['parts'])


def _xy(b):
    x1, z1, x2, z2 = box(b['layout'])
    ox, oy = b['door']['x'], -b['door']['z']
    return (ox + x1 - GAP, ox + x2 + GAP, oy - z2 - GAP, oy - z1 + GAP)


def origins(blds, spawn_z):
    """{id: (ox, oy, oz)}: under each street door, DEPTH under the home ground or deeper. A
    building goes one tier deeper while its box touches a box already at that depth."""
    tiers = []  # [(oz, [xy boxes])]
    out = {}
    for b in blds:
        xy = _xy(b)
        h = height(b['layout'])
        for oz, boxes in tiers:
            if not any(xy[0] < c[1] and c[0] < xy[1] and xy[2] < c[3] and c[2] < xy[3] for c in boxes):
                boxes.append(xy)
                break
        else:
            oz = spawn_z - I.DEPTH if not tiers else tiers[-1][0] - max(h, 2.6) - TIER
            tiers.append((oz, [xy]))
        out[b['id']] = (b['door']['x'], -b['door']['z'], oz)
    return out


def room_at(layout, o, x, y, z):
    """(index, room) of the layout room under Blender point (x, y) with feet at z, else None."""
    px, pz, py = x - o[0], -(y - o[1]), z - o[2]
    best = None
    for i, r in enumerate(layout.get('rooms', [])):
        a = r['area']
        if not (a['x1'] <= px <= a['x2'] and a['z1'] <= pz <= a['z2']):
            continue
        ry, rh = r.get('y', 0.0), r.get('h', 2.6)
        if ry - 0.5 <= py < ry + rh:
            if best is None or ry > best[1].get('y', 0.0):
                best = (i, r)
    return best


def rules_index(room, i, rules_rooms):
    """Index of a layout room in the rules room list: by its label, else by its place when the
    layout has no labels (old six-room layouts). None when the rules have no such room."""
    name = room.get('label') or room.get('name')
    if name:
        return rules_rooms.index(name) if name in rules_rooms else None
    return i if 0 <= i < len(rules_rooms) else None


def group_of(name, keys):
    """Layout key of the inside an object belongs to (build_interior names: parts
    '<key>_<i>_<kind>', model meshes '<part>_<j>', lights 'Interior <key>_light<i>'), else None."""
    if name.startswith('Interior ') and '_light' in name:
        k = name[len('Interior '):].rsplit('_light', 1)[0]
    else:
        k = name.split('_', 1)[0]
    return k if k in keys else None


def search_prompt(layout, o, pos, rs):
    """(prompt text, rules room index to search on E) for the player at pos = (x, y, feet z).
    rs = rules rooms() ({'rooms', 'done'}) or None outside a house."""
    if not rs:
        return None, None
    hit = room_at(layout, o, *pos)
    if not hit:
        return None, None
    idx = rules_index(hit[1], hit[0], rs['rooms'])
    if idx is None:
        return None, None
    name = rs['rooms'][idx]
    if idx in rs['done']:
        return 'The %s is searched' % name, None
    return 'E  Search the %s' % name, idx


class Plugins:
    """Optional modules of other threads (game/sky.py, game/look.py). call(fn, *args) runs fn in
    each module that has it. A module that raises is printed once and turned off."""

    def __init__(self, names=None):
        if names is None:  # LL_PLUGINS=sky,look (default), 'sky', or 'none' (speed tests)
            env = os.environ.get('LL_PLUGINS')
            names = PLUGINS if env is None else tuple(n for n in env.split(',') if n and n != 'none')
        self.mods = {}
        for n in names:
            try:
                self.mods[n] = __import__(n)
            except ImportError as e:
                if getattr(e, 'name', None) != n:
                    print('plug-in', n, 'failed to load:', e, flush=True)

    def call(self, fn, *args, only=None):
        """Run fn(*args) in each module (or only the one named); {module name: what it returned}."""
        out = {}
        for n, m in list(self.mods.items()):
            f = getattr(m, fn, None)
            if f is None or (only and n != only):
                continue
            try:
                out[n] = f(*args)
            except Exception as e:  # noqa: BLE001 (a plug-in must not stop the game)
                print('plug-in', n, fn, 'failed, turned off:', repr(e), flush=True)
                del self.mods[n]
        return out

    def frame(self, scene, view, inside):
        """Runtime tick: sky.frame(scene, view, inside), then look.frame(scene, view, inside, sky)
        with what sky.frame returned (None without a sky)."""
        sky = self.call('frame', scene, view, inside, only='sky').get('sky')
        self.call('frame', scene, view, inside, sky, only='look')
