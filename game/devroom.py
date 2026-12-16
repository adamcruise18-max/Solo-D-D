# Dev room logic (game/README.md "Dev room"), run by game/devroom.blend every tick.
# Walk and look like the game (game/player.py). H shows or hides the hitbox wireframes.
import os, sys
import bge

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import player


def frame(cont):
    scene = bge.logic.getCurrentScene()
    player.frame(scene, False)
    if bge.logic.keyboard.inputs[bge.events.HKEY].activated:
        for o in scene.objects:
            if o.name.startswith('hitbox:'):
                o.visible = not o.visible
