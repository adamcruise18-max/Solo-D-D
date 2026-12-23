"""Make the test .blend from game/last-light.blend: the Game object runs shoot.frame.
  blender -b game/last-light.blend --python tools/look/prep.py -- OUT.blend   (OUT beside shoot.py)"""
import json, math, os, sys
import bpy
from mathutils import Vector

# Keep only what the shots show (a cloud session has no GPU): the insides, trees and grass near a camera.
shots = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'shots.json')))
gone = []
for ob in bpy.data.objects:
    if ob.type not in ('MESH', 'LIGHT') or ob.name == 'Player':
        continue
    p = ob.matrix_world.translation
    if ob.name.startswith('grass'):
        p = ob.matrix_world @ (sum((Vector(c) for c in ob.bound_box), Vector()) / 8)
        near = any(math.hypot(p.x - s['pos'][0], p.y - s['pos'][1]) < 35 for s in shots if not s.get('inside'))
    elif ob.name.startswith('street'):
        near = any(math.hypot(p.x - s['pos'][0], p.y - s['pos'][1]) < 90 for s in shots if not s.get('inside'))
    elif p.z < -20 and not ob.name.startswith(('LL_rain', 'LL_snow')):
        near = any(math.hypot(p.x - s['pos'][0], p.y - s['pos'][1]) < 25 and abs(p.z - s['pos'][2]) < 8 for s in shots if s.get('inside'))
    else:
        continue
    if not near:
        gone.append(ob)
bpy.data.batch_remove(gone)
print('removed', len(gone), 'left', len(bpy.data.objects))
bpy.context.scene.game_settings.logic_step_max = 1  # one logic tick for each picture, also on a slow computer
bpy.data.objects['Game'].game.controllers[0].module = 'shoot.frame'
bpy.ops.wm.save_as_mainfile(filepath=sys.argv[sys.argv.index('--') + 1])
