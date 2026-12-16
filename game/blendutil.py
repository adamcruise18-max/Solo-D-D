# Helpers for game/make_blend.py (copy of tools/blender/assemble_util.py: game/ ships alone).
import bpy

def vc_material(mat):
    # base colour x vertex colour (COLOR_0 is called "Color" after import)
    if not mat or not mat.use_nodes:
        return
    nt = mat.node_tree
    bsdf = next((n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED'), None)
    if not bsdf or bsdf.inputs['Base Color'].is_linked:
        return
    attr = nt.nodes.new('ShaderNodeVertexColor')
    attr.layer_name = 'Color'
    mix = nt.nodes.new('ShaderNodeMix'); mix.data_type = 'RGBA'; mix.blend_type = 'MULTIPLY'
    mix.inputs['Factor'].default_value = 1.0
    mix.inputs[6].default_value = bsdf.inputs['Base Color'].default_value[:]
    nt.links.new(attr.outputs['Color'], mix.inputs[7])
    nt.links.new(mix.outputs[2], bsdf.inputs['Base Color'])


def add_player(sc, x, y, z, yaw):
    """Player: a capsule with character physics (feet at z), the Eye camera at 1.65 m."""
    import math
    bpy.ops.mesh.primitive_cylinder_add(radius=0.4, depth=1.8, location=(x, y, z + 0.9))
    player = bpy.context.object; player.name = 'Player'
    player.rotation_euler = (0, 0, yaw)
    player.game.physics_type = 'CHARACTER'
    player.game.use_collision_bounds = True
    player.game.collision_bounds_type = 'CAPSULE'
    player.game.radius = 0.4
    cam = bpy.data.objects.new('Eye', bpy.data.cameras.new('Eye')); sc.collection.objects.link(cam)
    cam.parent = player; cam.location = (0, 0, 0.75)  # 0.9 + 0.75 = 1.65 m eye height
    cam.rotation_euler = (math.pi / 2, 0, 0); cam.data.clip_end = 3000; cam.data.lens = 24
    sc.camera = cam
    return player


def add_logic(sc, module):
    """The "Game" object: an Always sensor (every tick) runs a Python module function."""
    game = bpy.data.objects.new('Game', None); sc.collection.objects.link(game)
    bpy.context.view_layer.objects.active = game
    bpy.ops.logic.sensor_add(type='ALWAYS', object='Game')
    bpy.ops.logic.controller_add(type='PYTHON', object='Game')
    s = game.game.sensors[-1]; c = game.game.controllers[-1]
    s.use_pulse_true_level = True  # every tick
    c.mode = 'MODULE'; c.module = module
    s.link(c)
    return game


def player_view_and_save(out):
    """blenderplayer crashes on a .blend saved with a Logic Editor as the main area, and it
    renders through the saved 3D View, which must look through the camera."""
    for a in bpy.context.window.screen.areas:
        if a.type == 'LOGIC_EDITOR':
            a.type = 'VIEW_3D'
            a.spaces[0].region_3d.view_perspective = 'CAMERA'
    bpy.ops.wm.save_as_mainfile(filepath=out)
    print('saved', out)
