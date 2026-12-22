"""QA pictures of the home inside (design/interiors-pass-plan.md), with the bpy 5.3 module:
    python tools/interiors/render.py OUT_DIR [--stage whitebox|basic|detail] [--size 640] [--samples 24]
        [--door ID] [--top] [--ring 1] [--rooms 'kitchen,living room']
One CPU Cycles picture per room, from the room's door at eye height, looking at the outer wall,
plus the hall from the start point. --door: another building (default home). --top: one picture
from above with the ceiling off (plan check). --ring 1: a top picture of every ring 1 building.
No GPU needed (cloud sessions have none)."""
import math
import os
import sys

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
GAME = os.path.join(ROOT, 'game')
sys.path.insert(0, GAME)
import bpy  # noqa: E402
import interiors as I  # noqa: E402
import build_interior as B  # noqa: E402


def arg(name, default):
    return sys.argv[sys.argv.index(name) + 1] if name in sys.argv else default


def setup(size, samples):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    sc.world = bpy.data.worlds.new('Black')
    sc.world.color = (0.02, 0.02, 0.02)
    sc.render.engine = 'CYCLES'
    sc.cycles.device = 'CPU'
    sc.cycles.samples = samples
    sc.cycles.use_denoising = True
    sc.render.resolution_x, sc.render.resolution_y = size, size * 3 // 4
    sc.view_settings.view_transform = 'Standard'
    return sc


def top(sc, coll, info, path, level=0):
    """Plan check: straight down, ceiling hidden, the house fills the picture. A house from its
    DNA plan: one picture per floor (level), with the floors above it hidden."""
    lay, o = info['layout'], info['origin']
    floors = lay.get('floors') or [{'y': 0}]
    cut = floors[level + 1]['y'] - 0.2 if level + 1 < len(floors) else 1e9
    for ob in coll.objects:
        name = ob.parent.name if ob.parent else ob.name
        i = int(name.split('_')[1]) if name.count('_') >= 2 and name.split('_')[1].isdigit() else None
        p = lay['parts'][i] if i is not None else None
        ob.hide_render = bool(p and (p.get('kind') == 'ceiling' or p['y'] >= cut))
    if lay.get('bbox'):
        x1, z1, x2, z2 = lay['bbox']
        W, D, cx, cz = x2 - x1, z2 - z1, (x1 + x2) / 2, (z1 + z2) / 2
    else:
        W, D = lay['size']['w'], lay['size']['d']
        cx, cz = 0, -D / 2
    cam = bpy.data.objects.new('Top', bpy.data.cameras.new('Top'))
    cam.data.type = 'ORTHO'
    cam.data.ortho_scale = max(W + 1, (D + 1) * 4 / 3)   # ortho scale is the frame width (4:3)
    sc.collection.objects.link(cam)
    sc.camera = cam
    cam.location = I.to_world(o, cx, 20, cz)
    cam.rotation_euler = (0, 0, 0)  # plan x runs left to right, the front door at the bottom
    sun = bpy.data.objects.new('Sun', bpy.data.lights.new('Sun', 'SUN'))
    sun.data.energy = 2.5
    sc.collection.objects.link(sun)
    sc.render.filepath = path
    bpy.ops.render.render(write_still=True)
    print('wrote', path, flush=True)


def main():
    out = os.path.abspath(sys.argv[1])
    stage = arg('--stage', None)
    size = int(arg('--size', 640))
    samples = int(arg('--samples', 24))
    os.makedirs(out, exist_ok=True)
    if '--ring' in sys.argv:
        order = I.load(os.path.join(GAME, 'interiors', 'order.json'))
        ring = int(arg('--ring', 1))
        for d in order:
            if d['ring'] != ring or I.stage_of(d) == 'none':
                continue
            sc = setup(size, samples)
            coll, solid, info = B.build(GAME, stage, door_id=d['id'])
            for k in range(len(info['layout'].get('floors') or [0])):
                top(sc, coll, info, os.path.join(out, f"ring{ring}-{d['id']}-{info['stage']}-top{k or ''}.png"), k)
        return
    sc = setup(size, samples)
    coll, solid, info = B.build(GAME, stage, door_id=arg('--door', None))
    stage = info['stage']
    lay, o = info['layout'], info['origin']
    name = 'home' if lay['key'] == 'home' else lay['key'].replace('b:', 'house-')
    if '--top' in sys.argv:
        for k in range(len(lay.get('floors') or [0])):
            top(sc, coll, info, os.path.join(out, f"{name}-{stage}-top{k or ''}.png"), k)
        return
    cam = bpy.data.objects.new('QA', bpy.data.cameras.new('QA'))
    cam.data.lens = 14
    sc.collection.objects.link(cam)
    sc.camera = cam
    shots = []
    if lay.get('source') in I.PLAN_SOURCES:  # from the room's first door, 0.5 m in, looking at the middle
        for r in lay['rooms']:
            if r['kind'] == 'stairs' and r['floor'] > 0:
                continue
            a = r['area']
            mx, mz = (a['x1'] + a['x2']) / 2, (a['z1'] + a['z2']) / 2
            # 0.5 m in from the door, square to the wall it is in (toward the middle of a long
            # hall from a side door would put the camera in that wall), then look at the middle
            ex = min(abs(r['door']['x'] - a['x1']), abs(r['door']['x'] - a['x2']))
            ez = min(abs(r['door']['z'] - a['z1']), abs(r['door']['z'] - a['z2']))
            cx = r['door']['x'] + (math.copysign(0.5, mx - r['door']['x']) if ex <= ez else 0)
            cz = r['door']['z'] + (math.copysign(0.5, mz - r['door']['z']) if ez < ex else 0)
            dx, dz = mx - cx, mz - cz
            shots.append((r['label'], cx, cz, math.atan2(-dx, -dz), r['y']))
        shots.append(('entry', lay['start']['x'], lay['start']['z'] + 0.6, 0.0, 0))
    else:
        for r in lay['rooms']:
            side = 1 if r['door']['x'] > 0 else -1
            shots.append((r['label'], r['door']['x'] - side * 0.5, r['door']['z'], -side * math.pi / 2, 0))
        shots.append(('hall', lay['start']['x'], lay['start']['z'] + 0.6, 0.0, 0))
    only = arg('--rooms', None)
    for label, x, z, yaw, fy in shots:
        if only and label not in only.split(','):
            continue
        cam.location = I.to_world(o, x, fy + 1.65, z)
        cam.rotation_euler = (math.radians(80), 0, yaw)
        sc.render.filepath = os.path.join(out, f"{name}-{stage}-{label.replace(' ', '-')}.png")
        bpy.ops.render.render(write_still=True)
        print('wrote', sc.render.filepath, flush=True)


main()
