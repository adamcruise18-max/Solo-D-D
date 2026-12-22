# Dev room logic (game/README.md "Dev room"), run by game/devroom.blend every tick.
# Walk and look like the game (game/player.py). H shows or hides the hitbox wireframes.
# Keys 1 to 5 change the light: sun, overcast, sunset, night, interior (devmaterials.LIGHTS).
import os, sys
import bge

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import player
from devmaterials import LIGHTS, LIGHT_KEYS, sun_rotation

NUM_KEYS = ('ONEKEY', 'TWOKEY', 'THREEKEY', 'FOURKEY', 'FIVEKEY')


def set_light(scene, name):
    """Change the sun, sky and ceiling lights. Colour and strength go through bpy (UPBGE draws
    the bpy light data); the sun direction goes through the game object, because the running
    game does not read bpy object rotations (PC test 2026-12-22)."""
    import bpy
    from mathutils import Euler
    p = LIGHTS[name]
    sun = bpy.data.lights.get('Sun')
    if sun:
        sun.energy = p['sun']; sun.color = p['sun_color']
    so = scene.objects.get('Sun')
    if so:
        so.worldOrientation = Euler(sun_rotation(name)).to_matrix()
    for lt in bpy.data.lights:
        if lt.name.startswith('Ceiling'):
            lt.energy = 300 if p['ceiling'] else 0
    w = bpy.context.scene.world
    bg = next((n for n in w.node_tree.nodes if n.type == 'BACKGROUND'), None) if w else None
    if bg:
        bg.inputs['Color'].default_value = (*p['sky'], 1); bg.inputs['Strength'].default_value = p['sky_str']
    print('dev room light:', name, flush=True)


def frame(cont):
    scene = bge.logic.getCurrentScene()
    player.frame(scene, False)
    kb = bge.logic.keyboard.inputs
    if kb[bge.events.HKEY].activated:
        for o in scene.objects:
            if o.name.startswith('hitbox:'):
                o.visible = not o.visible
    for key, name in zip(NUM_KEYS, LIGHT_KEYS):
        if kb[getattr(bge.events, key)].activated:
            try:
                set_light(scene, name)
            except Exception as e:  # keep walking if this UPBGE build refuses a bpy change
                print('dev room light failed:', e, flush=True)
