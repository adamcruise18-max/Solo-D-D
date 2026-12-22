"""Dev room light presets in bpy (game/README.md "Dev room"): used by the running dev room
(game/devroom.py, keys 1 to 5) and by the cloud check render (game/make_devroom.py, DEVROOM_LIGHT).
In the running game the sun direction must also be set on the game object (devroom.py)."""
import bpy
from devmaterials import LIGHTS, sun_rotation

CEILING_W = 300  # ceiling lamp power in the "interior" preset


def apply(name):
    """Set the sun (strength, colour, direction), the ceiling lamps and the sky for a preset."""
    p = LIGHTS[name]
    sun = bpy.data.lights.get('Sun')
    if sun:
        sun.energy = p['sun']; sun.color = p['sun_color']
    so = bpy.data.objects.get('Sun')
    if so:
        so.rotation_euler = sun_rotation(name)
    for lt in bpy.data.lights:
        if lt.name.startswith('Ceiling'):
            lt.energy = CEILING_W if p['ceiling'] else 0
    w = bpy.context.scene.world
    bg = next((n for n in w.node_tree.nodes if n.type == 'BACKGROUND'), None) if w and w.node_tree else None
    if bg:
        bg.inputs['Color'].default_value = (*p['sky'], 1); bg.inputs['Strength'].default_value = p['sky_str']
