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
    from blendutil import vc_material
    from movemath import capsule_centre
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
    # the playable home block: ground looks, DNA houses with yards, the furnished insides
    # (game/build_homeblock.py, design/home-block-plan.md)
    import build_homeblock
    sp = json.load(open(os.path.join(world, 'spawn.json')))
    out = os.path.join(HERE, 'last-light.blend')
    stream = None
    if os.environ.get('LL_STREAM'):  # each inside goes to game/stream/ as soon as it is built
        import build_stream
        stream = lambda origins: build_stream.Exporter(out, origins)  # noqa: E731
    build_homeblock.build(sc, sp['z'], stream=stream)
    bpy.ops.object.light_add(type='SUN', location=(0, 0, 100))
    sun = bpy.context.object; sun.name = sun.data.name = 'Sun'; sun.data.energy = 3; sun.rotation_euler = (math.radians(50), 0, math.radians(30))
    if sc.world is None:
        sc.world = bpy.data.worlds.new('Sky')
    sc.world.name = 'Sky'
    sc.world.color = (0.55, 0.65, 0.78)
    sc.world.use_nodes = True  # the game renders the node background, not world.color
    bg = next((n for n in sc.world.node_tree.nodes if n.type == 'BACKGROUND'), None)
    if bg:
        bg.inputs['Color'].default_value = (0.55, 0.65, 0.78, 1)
        bg.inputs['Strength'].default_value = 1.0

    # player: a capsule with character physics, the camera at eye height
    bpy.ops.mesh.primitive_cylinder_add(radius=0.3, depth=1.8, location=(sp['x'], sp['y'], capsule_centre(sp['z'])))
    player = bpy.context.object; player.name = 'Player'
    player.rotation_euler = (0, 0, math.radians(sp['yaw_deg']))
    player.game.physics_type = 'CHARACTER'
    player.game.use_collision_bounds = True
    player.game.collision_bounds_type = 'CAPSULE'
    player.game.radius = 0.3       # some inside doors are 0.7 m wide (interiors PR 90)
    player.game.step_height = 0.25  # stairs: 0.18 m risers, the last one up to 0.19 m
    cam = bpy.data.objects.new('Eye', bpy.data.cameras.new('Eye')); sc.collection.objects.link(cam)
    cam.parent = player; cam.location = (0, 0, 0.75)  # 0.9 + 0.75 = 1.65 m eye height
    cam.rotation_euler = (math.pi / 2, 0, 0); cam.data.clip_end = 3000; cam.data.lens = 24
    sc.camera = cam
    # flashlight (QA H9): a spot lamp on the eye; game/main.py sets its energy from view()['light']
    fl = bpy.data.objects.new('LL_flashlight', bpy.data.lights.new('LL_flashlight', 'SPOT'))
    sc.collection.objects.link(fl)
    fl.parent = cam; fl.location = (0.12, -0.12, 0)  # a hand's way right and down; looks where the eye looks
    fl.data.energy = 0.0; fl.data.spot_size = math.radians(48); fl.data.spot_blend = 0.45
    fl.data.color = (1.0, 0.92, 0.78); fl.data.use_shadow = True

    # room scenes (game/rooms.py): grey materials and a lamp, kept for the runtime room mesh
    for name, col in (('RoomFloor', (0.42, 0.36, 0.30)), ('RoomWall', (0.72, 0.70, 0.66)),
                      ('RoomCeiling', (0.85, 0.85, 0.83)), ('RoomFixture', (0.50, 0.50, 0.52)),
                      ('RoomDoor', (0.40, 0.25, 0.15)), ('RoomFrame', (0.88, 0.86, 0.80))):
        m = bpy.data.materials.new(name); m.use_fake_user = True
        m.diffuse_color = col + (1,)
        b = next((n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED'), None) if m.node_tree else None
        if b:
            b.inputs['Base Color'].default_value = col + (1,)
            b.inputs['Roughness'].default_value = 0.9
    lamp = bpy.data.objects.new('RoomLamp', bpy.data.lights.new('RoomLamp', 'POINT'))
    lamp.data.energy = 250; lamp.data.shadow_soft_size = 1.0; lamp.location = (0, 0, -2000)
    sc.collection.objects.link(lamp)

    game = bpy.data.objects.new('Game', None); sc.collection.objects.link(game)
    bpy.context.view_layer.objects.active = game
    bpy.ops.logic.sensor_add(type='ALWAYS', object='Game')
    bpy.ops.logic.controller_add(type='PYTHON', object='Game')
    s = game.game.sensors[-1]; c = game.game.controllers[-1]
    s.use_pulse_true_level = True  # every tick
    c.mode = 'MODULE'; c.module = 'main.frame'
    s.link(c)

    import build_animals  # design/animals.md: before the join, while each outside mesh is its own object
    build_animals.build(sc)

    # plug-ins of other threads (game/sky.py, game/look.py): build(scene), after the world, the
    # Sun, the Sky world and the player exist (design/home-block-plan.md)
    if os.environ.get('LL_JOIN'):  # fewer objects: one or two per house, street plants by tile
        import build_join
        build_join.build(sc)
    from homeblock import Plugins
    Plugins().call('build', sc)

    # blenderplayer crashes on a .blend saved with a Logic Editor as the main area
    for a in bpy.context.window.screen.areas:
        if a.type == 'LOGIC_EDITOR':
            a.type = 'VIEW_3D'
            # blenderplayer renders through the saved 3D View: it must look through the camera
            a.spaces[0].region_3d.view_perspective = 'CAMERA'
    if os.environ.get('LL_STREAM'):  # insides are in game/stream/, images in game/textures/ (design/cell-streaming.md)
        import build_stream
        build_stream.export_grass()  # last: after the plug-ins changed the grass material
        bpy.ops.file.make_paths_relative()
    elif os.environ.get('LL_PACK'):  # one .blend with every image in it (to copy to another PC)
        bpy.ops.file.pack_all()
    # compressed (zstd) like the stream files: a smaller download; LL_COMPRESS=0 for the old way
    bpy.ops.wm.save_as_mainfile(filepath=out, compress=os.environ.get('LL_COMPRESS', '1') != '0')
    print('saved', out)


bpy.app.timers.register(build, first_interval=1.0)
