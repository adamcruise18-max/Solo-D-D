# Makes game/last-light.blend for UPBGE (game/README.md). Run with UPBGE's blender.exe:
#   blender.exe -b --python game/make_blend.py
# Scene: a ground plane, a light, a camera, and the "Game" object whose Always sensor runs
# main.frame (game/main.py) every logic tick.
import bpy, os

HERE = os.path.dirname(os.path.abspath(__file__))
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene

bpy.ops.mesh.primitive_plane_add(size=20)
bpy.context.object.name = 'Ground'
bpy.ops.object.light_add(type='SUN', location=(0, 0, 10))
cam_data = bpy.data.cameras.new('Camera')
cam = bpy.data.objects.new('Camera', cam_data); sc.collection.objects.link(cam)
cam.location = (0, -8, 2); cam.rotation_euler = (1.45, 0, 0); sc.camera = cam

game = bpy.data.objects.new('Game', None); sc.collection.objects.link(game)
bpy.context.view_layer.objects.active = game
bpy.ops.logic.sensor_add(type='ALWAYS', object='Game')
bpy.ops.logic.controller_add(type='PYTHON', object='Game')
s = game.game.sensors[-1]; c = game.game.controllers[-1]
s.use_pulse_true_level = True  # every tick
c.mode = 'MODULE'; c.module = 'main.frame'
s.link(c)

out = os.path.join(HERE, 'last-light.blend')
bpy.ops.wm.save_as_mainfile(filepath=out)
print('saved', out)
