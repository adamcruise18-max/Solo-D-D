# Pause menu, quit question and death screen in UPBGE (QA B5/B6/B7). Draws menumodel.Menu
# with gpu + blf over the whole window. game/main.py calls frame(dead) once per logic tick.
import bge
import blf
import gpu
from gpu_extras.batch import batch_for_shader
from . import menumodel

_shader = gpu.shader.from_builtin('UNIFORM_COLOR')
menu = menumodel.Menu()
SIZE = {menumodel.TITLE: 0.075, menumodel.TEXT: 0.034, menumodel.KEY: 0.04}  # x window height
COLOR = {menumodel.TITLE: (1, 1, 1, 1), menumodel.TEXT: (0.85, 0.85, 0.85, 1), menumodel.KEY: (1.0, 0.85, 0.45, 1)}
_KEYS = {'esc': 'ESCKEY', 'enter': 'ENTERKEY', 's': 'SKEY', 'q': 'QKEY', 'y': 'YKEY', 'n': 'NKEY', 'l': 'LKEY'}


def _draw():
    lines = menu.lines()
    if not lines:
        return
    W, H = bge.render.getWindowWidth(), bge.render.getWindowHeight()
    gpu.state.blend_set('ALPHA')
    shade = (0.25, 0.02, 0.02, 0.78) if menu.state == 'dead' else (0, 0, 0, 0.7)
    b = batch_for_shader(_shader, 'TRIS', {'pos': [(0, 0), (W, 0), (W, H), (0, H)]}, indices=[(0, 1, 2), (0, 2, 3)])
    _shader.uniform_float('color', shade); b.draw(_shader)
    y = H * 0.68
    for text, kind in lines:
        size = max(12, int(H * SIZE[kind]))
        blf.size(0, size)
        blf.color(0, *COLOR[kind])
        blf.position(0, (W - blf.dimensions(0, text)[0]) / 2, y, 0)
        blf.draw(0, text)
        y -= size * (1.9 if kind == menumodel.TITLE else 1.5)
    gpu.state.blend_set('NONE')


def frame(dead, inventory_open=False):
    """Once per logic tick. Returns the action for main.py (menumodel.Menu.key) or None."""
    menu.update(dead)
    kb = bge.logic.keyboard.inputs
    act = None
    for name, ev in _KEYS.items():
        if kb[getattr(bge.events, ev)].activated:
            if name == 'esc' and inventory_open and not menu.is_open():
                break  # Esc closes the inventory first (game/ui/inventory.py)
            act = menu.key(name) or act
            break
    sc = bge.logic.getCurrentScene()
    if _draw not in sc.post_draw:
        sc.post_draw.append(_draw)  # last: over the HUD and the inventory
    return act


def is_open():
    return menu.is_open()
