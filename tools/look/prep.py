"""Make the test .blend from game/last-light.blend: the Game object runs shoot.frame.
  blender -b game/last-light.blend --python tools/look/prep.py -- OUT.blend   (OUT beside shoot.py)"""
import sys
import bpy
bpy.data.objects['Game'].game.controllers[0].module = 'shoot.frame'
bpy.ops.wm.save_as_mainfile(filepath=sys.argv[sys.argv.index('--') + 1])
