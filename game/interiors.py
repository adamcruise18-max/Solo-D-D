"""Building insides in UPBGE (design/interiors-pass-plan.md). Pure Python, no bpy or bge:
tested by game/test_interiors.py, used by game/make_blend.py (build) and game/main.py (doors).

A layout (game/interiors/<key>.json, from tools/interiors/layout.mjs) is in the plan frame:
x across, y up, z into the building is negative, door at 0,0. It is built DEPTH metres under
its street door. Plan (x, y, z) -> Blender (ox + x, oy - z, oz + y), the same turn as the glTF
importer, so a plan yaw is the same Blender Z rotation."""
import json
import math
import os

DEPTH = 50.0         # metres under the door
REACH = 2.0          # E works this close to a door (metres)
STAGES = ('whitebox', 'basic', 'detail', 'qa')
GREY = {'floor': (0.55, 0.55, 0.55), 'ceiling': (0.8, 0.8, 0.8), 'wall': (0.7, 0.7, 0.7),
        'finish': (0.55, 0.55, 0.55), 'fixture': (0.45, 0.45, 0.48), 'prop': (0.62, 0.6, 0.56), 'proj': (0.42, 0.75, 0.8)}
FINISH_TOP = 0.005  # top of the floor finish (detail stage)
GHOST_H = 0.02       # an unbuilt home project shows as a thin mark on the floor (or ceiling)
PLAN_SOURCES = ('dna', 'place-dna')  # layouts from a house or place plan: rooms on their own floors
HALL_M2 = 9.0        # the part of the hall that each of its three lamps lights (six-room plans)
LAMP_DROP = 0.4      # a ceiling lamp hangs this far under its ceiling
LAMP_SPAN, LAMP_STEP = 12.0, 8.0  # a room side longer than LAMP_SPAN m: a lamp every LAMP_STEP m or less


def load(path):
    with open(path, encoding='utf8') as f:
        return json.load(f)


def origin(door, spawn):
    """Blender point of the plan's 0,0,0 for a street door (doors.json frame: x east, z south)."""
    return (door['x'], -door['z'], spawn['z'] - DEPTH)


def to_world(o, x, y, z):
    return (o[0] + x, o[1] - z, o[2] + y)


def parts(layout, o, stage):
    """Blender parts to build: dicts with name, model (None = grey box), loc (base centre),
    rot (Z radians), dims (x, y, z size), color, solid, ghost.
    A part with 'poly' (a floor outline in the plan) also gets 'poly' in Blender x, y.
    whitebox: every part a grey box. basic and up: fixtures, props and built home projects use
    their .glb model; shell parts stay boxes (room shells have no model yet). detail and qa:
    floor finishes per room and wall paint (the layout's colours)."""
    if stage not in STAGES:
        raise ValueError(stage)
    out = []
    for i, p in enumerate(layout['parts']):
        g = p['group']
        ghost = bool(p.get('ghost'))
        h = p['h']
        y = p['y']
        if ghost:  # unbuilt project: a thin mark where it will go
            y = y if y < 2 else y - GHOST_H
            h = GHOST_H
        model = None
        if stage == 'whitebox' and g == 'finish':
            continue  # floor finishes and paint come with the detail stage
        if stage != 'whitebox' and p.get('model') and not ghost:
            model = p['model']
        color = GREY.get(p.get('kind') if g == 'shell' else g, (0.6, 0.6, 0.6))
        if stage in ('detail', 'qa'):
            if p.get('color'):
                color = tuple(p['color'])
            base = p.get('base', 0)  # the floor the piece stands on (upper floors: > 0)
            if g not in ('finish', 'shell') and y == base:
                y = base + FINISH_TOP  # stand on the floor finish, not in it

        item = {
            'name': f"{layout['key']}_{i:03d}_{p.get('kind', g)}",
            'group': g, 'kind': p.get('kind'), 'room': p.get('room'), 'finish': p.get('finish'),
            'model': model,
            'loc': to_world(o, p['x'], y, p['z']),
            'rot': p.get('rot', 0.0),
            'dims': (p['w'], p['d'], h),
            'color': color,
            'solid': g in ('shell', 'fixture') or (g == 'proj' and not ghost and y < 0.5),
            'ghost': ghost,
        }
        if p.get('poly'):  # a floor of any shape: the outline in Blender x, y (loc z is its base)
            item['poly'] = [to_world(o, x, 0, z)[:2] for x, z in p['poly']]
        out.append(item)
    return out


def inside_start(layout, o):
    """Where E at the street door puts you: (x, y, z) of the feet and the yaw (0 looks +Y)."""
    s = layout['start']
    return to_world(o, s['x'], 0.0, s['z']), 0.0


def inside_exit(layout, o):
    """The inside door point (E here goes back out)."""
    e = layout['exit']
    return to_world(o, e['x'], 0.0, min(e['z'], 0.0) - 0.4)


def near(a, b, reach=REACH):
    """True when point a is within reach of b (x, y only, and a is at most 3 m above or below)."""
    return math.hypot(a[0] - b[0], a[1] - b[1]) <= reach and abs(a[2] - b[2]) <= 3.0


def door_action(pos, inside, street_door, exit_pt):
    """What E does at pos: 'enter', 'leave' or None."""
    if inside:
        return 'leave' if near(pos, exit_pt) else None
    return 'enter' if near(pos, street_door) else None


LIBRARY = '/mnt/project-files/blender'  # the model library in cloud sessions


def asset_root(here):
    """Where the .glb models are read from. Models are linked by name to the one library
    (owned by the asset library thread), never copied into git, so a model update shows up at
    the next build. Order: LL_ASSETS (env), the cloud library, then game/assets/ (filled from
    the library by tools/interiors/sync_assets.py, for Adam's PC; git-ignored)."""
    env = os.environ.get('LL_ASSETS')
    if env:
        return env
    if os.path.isdir(os.path.join(LIBRARY, 'fixtures')):
        return LIBRARY
    return os.path.join(here, 'assets')


def models(layout):
    """Every model name a layout can use (built or not), e.g. 'fixtures/sofa'."""
    return sorted({p['model'] for p in layout['parts'] if p.get('model')})


def building_files(here, door_id=None):
    """(layout, door, spawn, stage) for one building: home when door_id is None or the home
    door, else game/interiors/houses/<door_id>.json (ring 1 and out)."""
    spawn = load(os.path.join(here, 'world', 'spawn.json'))
    order = load(os.path.join(here, 'interiors', 'order.json'))
    door_id = door_id or spawn['door']
    door = next(d for d in order if d['id'] == door_id)
    if door_id == spawn['door']:
        lay = load(os.path.join(here, 'interiors', 'home.json'))
    else:
        lay = load(os.path.join(here, 'interiors', 'houses', door_id + '.json'))
    stage = stage_of(door)
    if stage == 'none':
        raise ValueError('door %s has no layout yet (stage none in order.json)' % door_id)
    return lay, door, spawn, stage


def home_files(here):
    """(layout, door, spawn, stage) for ring 0 (home)."""
    return building_files(here)


def stage_of(door):
    """A door's stage in order.json. No stage key means no layout yet ('none'). built() and
    building_files() both use this, so they agree on every door."""
    return door.get('stage', 'none')


def lamps(lay):
    """Ceiling lamps: [(x, y, z, area m2, room index)] in layout space, in room order. A plan
    layout (house or place DNA, PLAN_SOURCES) hangs its lamps under each room's own ceiling, on
    that room's floor. A room side longer than LAMP_SPAN gets a lamp every LAMP_STEP m or less,
    so a school gym or a long corridor is lit to its ends; each lamp gets its part of the floor.
    The old six-room plans have one floor; three more lamps light their hall (room index None)."""
    plan = lay.get('source') in PLAN_SOURCES
    out = []
    for k, r in enumerate(lay['rooms']):
        x1, x2 = sorted((r['area']['x1'], r['area']['x2']))
        z1, z2 = sorted((r['area']['z1'], r['area']['z2']))
        w, d = x2 - x1, z2 - z1
        if not plan:
            out.append(((x1 + x2) / 2, lay['size']['h'] - LAMP_DROP, (z1 + z2) / 2, w * d, k))
            continue
        nx = math.ceil(w / LAMP_STEP) if w > LAMP_SPAN else 1
        nz = math.ceil(d / LAMP_STEP) if d > LAMP_SPAN else 1
        y = r['y'] + r['h'] - LAMP_DROP
        for i in range(nx):
            for j in range(nz):
                out.append((x1 + (i + 0.5) * w / nx, y, z1 + (j + 0.5) * d / nz, w * d / (nx * nz), k))
    if not plan:
        H, D = lay['size']['h'] - LAMP_DROP, lay['size']['d']
        out += [(0, H, z, HALL_M2, None) for z in (-1.2, -D / 2, -D + 1.2)]
    return out


def built(here, rings=None):
    """Door ids of every building that has a layout, nearest first, each id once (the school has
    two doors with one id). rings: only these rings, e.g. (0, 1) for home and its cell."""
    order = load(os.path.join(here, 'interiors', 'order.json'))
    out = []
    for d in order:
        if stage_of(d) != 'none' and d['id'] not in out and (rings is None or d['ring'] in rings):
            out.append(d['id'])
    return out
