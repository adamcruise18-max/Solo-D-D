# Makes game/last-light.blend for UPBGE (game/README.md). Run with UPBGE's blender.exe, NOT -b:
#   blender.exe --factory-startup --python game/make_blend.py
# (UPBGE 0.50: bpy.ops.logic.sensor_add crashes in background mode; it needs a Logic Editor
# area. So the script waits for the window, builds the scene in a Logic Editor, saves, quits.)
# Scene: the draped home cells (game/world/), a sun, the Player (character capsule + Eye camera)
# and the "Game" object whose Always sensor runs main.frame (game/main.py) every logic tick.
import bpy, os

HERE = os.path.dirname(os.path.abspath(__file__))


def build():
    win = bpy.context.window_manager.windows[0]
    area = max(win.screen.areas, key=lambda a: a.width * a.height)
    area.type = 'LOGIC_EDITOR'
    with bpy.context.temp_override(window=win, area=area, region=area.regions[-1]):
        make()
    bpy.ops.wm.quit_blender()


def make():
    import json, math, sys
    sys.path.insert(0, HERE)
    from blendutil import vc_material, add_player, add_logic, player_view_and_save
    sc = bpy.context.scene
    for o in list(sc.objects):
        bpy.data.objects.remove(o)

    # world: the draped street cells round home, static triangle-mesh colliders
    world = os.path.join(HERE, 'world')
    for f in sorted(os.listdir(world)):
        if not f.endswith('.glb'):
            continue
        before = set(bpy.data.objects)
        bpy.ops.import_scene.gltf(filepath=os.path.join(world, f))
        for o in set(bpy.data.objects) - before:
            for slot in o.material_slots:
                if slot.material and not slot.material.get('_vc'):
                    slot.material['_vc'] = 1
                    vc_material(slot.material)
            if o.type == 'MESH':
                o.game.physics_type = 'STATIC'
    bpy.ops.object.light_add(type='SUN', location=(0, 0, 100))
    sun = bpy.context.object; sun.data.energy = 3; sun.rotation_euler = (math.radians(50), 0, math.radians(30))
    if sc.world is None:
        sc.world = bpy.data.worlds.new('Sky')
    sc.world.color = (0.55, 0.65, 0.78)
    sc.world.use_nodes = True  # the game renders the node background, not world.color
    bg = next((n for n in sc.world.node_tree.nodes if n.type == 'BACKGROUND'), None)
    if bg:
        bg.inputs['Color'].default_value = (0.55, 0.65, 0.78, 1)
        bg.inputs['Strength'].default_value = 1.0

    # player: a capsule with character physics, the camera at eye height
    sp = json.load(open(os.path.join(world, 'spawn.json')))
    add_player(sc, sp['x'], sp['y'], sp['z'], math.radians(sp['yaw_deg']))
    add_logic(sc, 'main.frame')
    player_view_and_save(os.path.join(HERE, 'last-light.blend'))


bpy.app.timers.register(build, first_interval=1.0)
