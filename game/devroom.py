# Dev room logic (game/README.md "Dev room"), run by game/devroom.blend every tick.
# Walk and look like the game (game/player.py). H shows or hides the hitbox wireframes.
# Keys 1 to 5 change the light: sun, overcast, sunset, night, interior (devmaterials.LIGHTS).
import math, os, sys
import bge

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import player
from devmaterials import LIGHTS, LIGHT_KEYS

NUM_KEYS = ('ONEKEY', 'TWOKEY', 'THREEKEY', 'FOURKEY', 'FIVEKEY')


def set_light(name):
    """Change the sun, sky and ceiling lights through bpy (UPBGE draws the bpy scene)."""
    import bpy
    p = LIGHTS[name]
    sun = bpy.data.lights.get('Sun')
    if sun:
        sun.energy = p['sun']; sun.color = p['sun_color']
    so = bpy.data.objects.get('Sun')
    if so:
        so.rotation_euler = (math.radians(90 - p['elev']), 0, math.radians(20))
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
                set_light(name)
            except Exception as e:  # keep walking if this UPBGE build refuses a bpy change
                print('dev room light failed:', e, flush=True)
