"""First-person player in UPBGE (game/README.md). frame(scene, ui_open) once per logic tick."""
import math
import bge
from mathutils import Euler
from movemath import move_vector, look, mouse_delta

_state = {'yaw': None, 'pitch': 0.0, 'skip': 2}


def frame(scene, ui_open):
    lg, ev = bge.logic, bge.events
    player = scene.objects.get('Player')
    eye = scene.objects.get('Eye')
    if not player or not eye:
        return
    st = _state
    if st['yaw'] is None:
        st['yaw'] = player.worldOrientation.to_euler().z
        player.visible = False  # the eye is inside the capsule
    char = bge.constraints.getCharacter(player)
    W, H = bge.render.getWindowWidth(), bge.render.getWindowHeight()
    if ui_open:
        char.walkDirection = (0, 0, 0)
        st['skip'] = 2  # do not jump the view when the screen closes
        return
    bge.render.showMouse(False)
    px, py = lg.mouse.position
    d = mouse_delta(px, py, W, H)
    if st['skip'] > 0:
        st['skip'] -= 1
    elif d is not None:
        st['yaw'], st['pitch'] = look(st['yaw'], st['pitch'], d[0], d[1])
    bge.render.setMousePosition(W // 2, H // 2)
    player.worldOrientation = Euler((0, 0, st['yaw'])).to_matrix()
    eye.localOrientation = Euler((math.pi / 2 + st['pitch'], 0, 0)).to_matrix()
    kb = lg.keyboard.inputs
    down = lambda k: kb[k].active
    vx, vy = move_vector(st['yaw'], down(ev.WKEY), down(ev.SKEY), down(ev.AKEY), down(ev.DKEY),
                         down(ev.LEFTSHIFTKEY))
    tic = lg.getLogicTicRate() or 60
    char.walkDirection = (vx / tic, vy / tic, 0)
    if kb[ev.SPACEKEY].activated and char.onGround:
        char.jump()
