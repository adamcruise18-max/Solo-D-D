# Dev room logic (game/README.md "Dev room"), run by game/devroom.blend every tick.
# Walk and look like the game (game/player.py). H shows or hides the hitbox wireframes.
# Keys 1 to 5 change the light: sun, overcast, sunset, night, interior (devmaterials.LIGHTS).
import os, sys
import bge

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import player
from devmaterials import LIGHT_KEYS, sun_rotation

NUM_KEYS = ('ONEKEY', 'TWOKEY', 'THREEKEY', 'FOURKEY', 'FIVEKEY')


def set_light(scene, name):
    """Change the light to a preset. Colour, strength, lamps and sky go through bpy (devlight.py:
    UPBGE draws the bpy light data). The sun direction also goes on the game object, because
    the running game does not read bpy object rotations (PC test 2026-12-22)."""
    from mathutils import Euler
    import devlight
    devlight.apply(name)
    so = scene.objects.get('Sun')
    if so:
        so.worldOrientation = Euler(sun_rotation(name)).to_matrix()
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
