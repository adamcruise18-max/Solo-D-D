# Clock and needs display in UPBGE (game/README.md, "Clock and needs display (HUD)").
# Draws hudmodel.layout(view, W, H) with gpu + blf. Call frame(view) once per logic tick
# (game/main.py) before inventory.frame, so the inventory draws on top.
import bge
import blf
import gpu
from gpu_extras.batch import batch_for_shader
from . import hudmodel

_shader = gpu.shader.from_builtin('UNIFORM_COLOR')
_view = None
_hidden = False
_show_fps = False  # F3
_prompt = None
_message = []
_fade = 0.0
_dot = False


def _draw():
    if _fade > 0:
        W, H = bge.render.getWindowWidth(), bge.render.getWindowHeight()
        gpu.state.blend_set('ALPHA')
        b = batch_for_shader(_shader, 'TRIS', {'pos': [(0, 0), (W, 0), (W, H), (0, H)]}, indices=[(0, 1, 2), (0, 2, 3)])
        _shader.uniform_float('color', (0, 0, 0, _fade)); b.draw(_shader)
        gpu.state.blend_set('NONE')
    if _hidden or not _view:
        return
    W, H = bge.render.getWindowWidth(), bge.render.getWindowHeight()
    lay = hudmodel.layout(_view, W, H, fps=bge.logic.getAverageFrameRate() if _show_fps else None,
                          prompt=_prompt, message=_message, dot=_dot)
    gpu.state.blend_set('ALPHA')
    for x, y, w, h, col in lay['rects']:
        y0 = H - y - h
        b = batch_for_shader(_shader, 'TRIS', {'pos': [(x, y0), (x + w, y0), (x + w, y0 + h), (x, y0 + h)]},
                             indices=[(0, 1, 2), (0, 2, 3)])
        _shader.uniform_float('color', col); b.draw(_shader)
    pad = lay['unit']
    blf.enable(0, blf.SHADOW); blf.shadow(0, 3, 0, 0, 0, 0.9); blf.shadow_offset(0, 1, -1)
    for x, y, s, size, col in lay['texts']:
        blf.size(0, size)
        if x > W / 2:  # right-aligned text: measure the real width
            x = W - pad - blf.dimensions(0, s)[0]
        blf.color(0, *col); blf.position(0, x, H - y - size, 0); blf.draw(0, s)
    for y, s, size, col in lay['centre']:
        blf.size(0, size)
        blf.color(0, *col); blf.position(0, (W - blf.dimensions(0, s)[0]) / 2, H - y - size, 0); blf.draw(0, s)
    blf.disable(0, blf.SHADOW)
    gpu.state.blend_set('NONE')


def frame(view, hidden=False, prompt=None, message=None, fade=0.0, dot=False):
    """Once per logic tick: keep the latest view. hidden=True while a full screen is open.
    prompt: the door text, or None. message: lines to show now (main.py times them).
    dot: the aim dot."""
    global _view, _hidden, _show_fps, _prompt, _message, _fade, _dot
    _fade = fade  # 0..1 black over the screen (hudmodel.fade_alpha)
    _prompt, _message, _dot = prompt, list(message or []), dot
    if bge.logic.keyboard.inputs[bge.events.F3KEY].activated:
        _show_fps = not _show_fps
    if view is not None:
        _view = view
    _hidden = hidden
    sc = bge.logic.getCurrentScene()
    if _draw not in sc.post_draw:
        sc.post_draw.insert(0, _draw)
