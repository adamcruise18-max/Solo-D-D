"""QA pictures of the home inside (design/interiors-pass-plan.md), with the bpy 5.3 module:
    python tools/interiors/render.py OUT_DIR [--stage whitebox|basic] [--size 640] [--samples 24]
One CPU Cycles picture per room, from the room's door at eye height, looking at the outer wall,
plus the hall from the start point. No GPU needed (cloud sessions have none)."""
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


def main():
    out = os.path.abspath(sys.argv[1])
    stage = arg('--stage', None)
    size = int(arg('--size', 640))
    os.makedirs(out, exist_ok=True)
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    coll, solid, info = B.build(GAME, stage)
    stage = info['stage']
    lay, o = info['layout'], info['origin']
    sc.world = bpy.data.worlds.new('Black')
    sc.world.color = (0.02, 0.02, 0.02)
    sc.render.engine = 'CYCLES'
    sc.cycles.device = 'CPU'
    sc.cycles.samples = int(arg('--samples', 24))
    sc.cycles.use_denoising = True
    sc.render.resolution_x, sc.render.resolution_y = size, size * 3 // 4
    sc.view_settings.view_transform = 'Standard'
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
        sc.render.filepath = os.path.join(out, f"home-{stage}-{label.replace(' ', '-')}.png")
        bpy.ops.render.render(write_still=True)
        print('wrote', sc.render.filepath, flush=True)


main()
