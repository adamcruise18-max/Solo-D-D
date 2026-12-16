# Inventory screen in UPBGE (game/README.md). Draws InvModel with gpu + blf and feeds it the
# mouse and keys from bge.logic. Call frame(rules) once per logic tick (game/main.py).
import bge
import blf
import gpu
from gpu_extras.batch import batch_for_shader
from .invmodel import InvModel

KIND_COL = {  # tile colours by item kind (warm soft palette)
    'food': (0.80, 0.55, 0.30, 1), 'drink': (0.35, 0.60, 0.85, 1), 'med': (0.85, 0.40, 0.45, 1),
    'tool': (0.55, 0.55, 0.60, 1), 'part': (0.50, 0.45, 0.40, 1), 'wear': (0.45, 0.60, 0.45, 1),
    'fuel': (0.85, 0.70, 0.30, 1), 'book': (0.65, 0.50, 0.75, 1),
}
BG, GRID, LINE, TEXT = (0.06, 0.07, 0.08, 0.85), (0.14, 0.15, 0.17, 0.95), (0.30, 0.32, 0.35, 1), (0.95, 0.93, 0.88, 1)
_shader = gpu.shader.from_builtin('UNIFORM_COLOR')
_model = None
_open = False


def _rect(x, y, w, h, col, H):
    # model y goes down from the top; gpu y goes up from the bottom
    y0 = H - y - h
    b = batch_for_shader(_shader, 'TRIS', {'pos': [(x, y0), (x + w, y0), (x + w, y0 + h), (x, y0 + h)]},
                         indices=[(0, 1, 2), (0, 2, 3)])
    _shader.uniform_float('color', col); b.draw(_shader)


def _text(x, y, s, size, H, col=TEXT):
    blf.size(0, size); blf.color(0, *col); blf.position(0, x, H - y - size, 0); blf.draw(0, s)


def _draw():
    if not (_open and _model):
        return
    m = _model; W, H = m.w, m.h; c = m.cell()
    gpu.state.blend_set('ALPHA')
    _rect(0, 0, W, H, BG, H)
    for which, title in (('pack', 'Pack'), ('here', m.view['location'].get('label') or 'Here')):
        gx, gy, gw, gh = m.grid_rect(which)
        _text(gx, gy - c * 0.45, title, int(c * 0.28), H)
        _rect(gx, gy, gw, gh, GRID, H)
        for i in range(m.view[which]['cols'] + 1):
            _rect(gx + i * c - 1, gy, 2, gh, LINE, H)
        for j in range(m.rows(which) + 1):
            _rect(gx, gy + j * c - 1, gw, 2, LINE, H)
    pk = m.view['pack']
    _text(m.grid_rect('pack')[0], m.grid_rect('pack')[1] + m.grid_rect('pack')[3] + c * 0.15,
          'Space %d / %d' % (pk.get('used', 0), pk.get('total', 0)), int(c * 0.22), H)
    for which, t, x, y, w, h in m.tile_rects():
        if m.drag and m.drag['tile']['key'] == t['key']:
            continue
        _tile(m, t, x, y, w, h, H)
    if m.drag:
        mx, my = m.mouse; tw, th = m.drag_size()
        _tile(m, m.drag['tile'], mx - m.drag['dx'], my - m.drag['dy'], tw * c, th * c, H, alpha=0.8)
    if m.menu:
        for i, (label, verb) in enumerate(m.menu['entries']):
            x, y, w, h = m.menu_rect(i)
            _rect(x, y, w, h, (0.18, 0.19, 0.22, 0.98), H)
            _text(x + 8, y + h * 0.2, label, int(h * 0.5), H)
    tip = m.tooltip()
    if tip:
        mx, my = m.mouse
        _rect(mx + 14, my + 14, len(tip) * c * 0.13 + 16, c * 0.35, (0, 0, 0, 0.85), H)
        _text(mx + 22, my + 20, tip, int(c * 0.2), H)
    gpu.state.blend_set('NONE')


def _tile(m, t, x, y, w, h, H, alpha=1.0):
    it = m.items.get(t['id'], {})
    r, g, b, a = KIND_COL.get(it.get('kind'), (0.6, 0.6, 0.6, 1))
    _rect(x + 3, y + 3, w - 6, h - 6, (r, g, b, alpha), H)
    c = m.cell()
    name = it.get('name', t['id'])
    size = max(14, int(c * 0.18))  # readable at normal distance
    for i, line in enumerate(_wrap(name, w - 14, size)[: max(1, int((h - 10) // (size * 1.25)))]):
        _text(x + 7, y + 6 + i * size * 1.25, line, size, H, (0.08, 0.08, 0.08, 1))
    if t['q'] != 1:
        _text(x + w - c * 0.5, y + h - c * 0.3, '%g' % t['q'], int(c * 0.18), H, (0.08, 0.08, 0.08, 1))


def _wrap(text, width, size):
    """Split text into lines that fit width pixels (blf measures each word)."""
    blf.size(0, size)
    lines, cur = [], ''
    for word in text.split():
        test = (cur + ' ' + word).strip()
        if cur and blf.dimensions(0, test)[0] > width:
            lines.append(cur); cur = word
        else:
            cur = test
    if cur:
        lines.append(cur)
    return lines


def frame(rules):
    """Once per logic tick: toggles the screen and passes the mouse and keys to the model."""
    global _model, _open
    lg, ev = bge.logic, bge.events
    kb, ms = lg.keyboard.inputs, lg.mouse.inputs
    W, H = bge.render.getWindowWidth(), bge.render.getWindowHeight()
    if _model is None:
        _model = InvModel(rules, W, H)
        sc = lg.getCurrentScene()
        if _draw not in sc.post_draw:
            sc.post_draw.append(_draw)
    if kb[ev.TABKEY].activated or kb[ev.IKEY].activated:
        _open = not _open
        bge.render.showMouse(_open)
        if _open:
            _model.refresh()
    if not _open:
        return False
    _model.resize(W, H)
    px, py = lg.mouse.position
    mx, my = px * W, py * H
    _model.move_mouse(mx, my)
    if ms[ev.LEFTMOUSE].activated:
        _model.press(mx, my, 'left')
    if ms[ev.RIGHTMOUSE].activated:
        _model.press(mx, my, 'right')
    if ms[ev.LEFTMOUSE].released:
        _model.release(mx, my)
    if kb[ev.RKEY].activated:
        _model.turn()
    return True  # open: the game should not move the player


def is_open():
    """True while the inventory screen is open (the HUD hides then)."""
    return _open
