"""QA pictures of the home inside (design/interiors-pass-plan.md), with the bpy 5.3 module:
    python tools/interiors/render.py OUT_DIR [--stage whitebox|basic|detail] [--size 640] [--samples 24]
        [--door ID] [--top] [--ring 1]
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


def top(sc, coll, info, path):
    """Plan check: straight down, ceiling hidden, the house fills the picture."""
    lay, o = info['layout'], info['origin']
    for ob in coll.objects:
        if 'ceiling' in ob.name:
            ob.hide_render = True
    W, D = lay['size']['w'], lay['size']['d']
    cam = bpy.data.objects.new('Top', bpy.data.cameras.new('Top'))
    cam.data.type = 'ORTHO'
    cam.data.ortho_scale = max(W + 1, (D + 1) * 4 / 3)   # ortho scale is the frame width (4:3)
    sc.collection.objects.link(cam)
    sc.camera = cam
    cam.location = I.to_world(o, 0, 20, -D / 2)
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
            top(sc, coll, info, os.path.join(out, f"ring{ring}-{d['id']}-{info['stage']}-top.png"))
        return
    sc = setup(size, samples)
    coll, solid, info = B.build(GAME, stage, door_id=arg('--door', None))
    stage = info['stage']
    lay, o = info['layout'], info['origin']
    name = 'home' if lay['key'] == 'home' else lay['key'].replace('b:', 'house-')
    if '--top' in sys.argv:
        top(sc, coll, info, os.path.join(out, f'{name}-{stage}-top.png'))
        return
    cam = bpy.data.objects.new('QA', bpy.data.cameras.new('QA'))
    cam.data.lens = 14
    sc.collection.objects.link(cam)
    sc.camera = cam
    shots = []
    for r in lay['rooms']:
        side = 1 if r['door']['x'] > 0 else -1
        shots.append((r['label'], r['door']['x'] - side * 0.5, r['door']['z'], -side * math.pi / 2))
    shots.append(('hall', lay['start']['x'], lay['start']['z'] + 0.6, 0.0))
    for label, x, z, yaw in shots:
        cam.location = I.to_world(o, x, 1.65, z)
        cam.rotation_euler = (math.radians(80), 0, yaw)
        sc.render.filepath = os.path.join(out, f"{name}-{stage}-{label.replace(' ', '-')}.png")
        bpy.ops.render.render(write_still=True)
        print('wrote', sc.render.filepath, flush=True)


main()
