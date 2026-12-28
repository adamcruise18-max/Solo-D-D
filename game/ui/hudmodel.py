"""HUD model (game/README.md, "Clock and needs display"). Pure Python, no UPBGE: layout in
screen pixels (origin top-left, y down) and colours from the view. game/ui/hud.py draws it."""

NEEDS = [('food', 'Food'), ('water', 'Water'), ('warmth', 'Warmth'),
         ('energy', 'Energy'), ('health', 'Health'), ('morale', 'Morale')]
STAGE_COL = [(0.55, 0.78, 0.50, 1), (0.95, 0.82, 0.30, 1), (0.95, 0.55, 0.20, 1), (0.90, 0.25, 0.20, 1)]
PANEL = (0.0, 0.0, 0.0, 0.45)  # dark panel behind the text, so it reads on a light sky
DOT, DOT_EDGE = (1, 1, 1, .9), (0, 0, 0, .55)
MIN_TEXT = 14
PROMPT_COL = (1.0, 0.92, 0.55, 1)  # warm yellow: reads on a dark door and on the sky
WEATHER = {'clear': 'Clear', 'cloudy': 'Cloudy', 'rain': 'Rain', 'heavy_rain': 'Heavy rain',
           'snow': 'Snow', 'fog': 'Fog', 'storm': 'Storm', 'drizzle': 'Drizzle'}


FADE_S = (0.6, 0.8, 1.0)  # seconds: to black, black, back (sleep and rest, QA H4)


def fade_alpha(t):
    """Black over the screen t seconds after a fade starts (None: no fade): 0 to 1 to 0."""
    if t is None or t < 0:
        return 0.0
    down, hold, up = FADE_S
    if t < down:
        return t / down
    if t < down + hold:
        return 1.0
    if t < down + hold + up:
        return 1.0 - (t - down - hold) / up
    return 0.0


def layout(view, width, height, fps=None, prompt=None, message=None, dot=False):
    """Everything to draw: {'texts': [(x, y, text, size, colour)], 'rects': [(x, y, w, h, colour)]}.
    Rects draw in list order: the dark panels come first. fps: frame rate to show (F3), or None.
    prompt: door text (E ...); message: lines to show. Both go in 'centre': [(y, text, size, colour)],
    centred in x by hud.py. dot: the aim dot in the middle (a loaded rifle or bow)."""
    u = max(10, int(height / 54))          # one unit: about 20 px at 1080 p
    fs = lambda k: max(MIN_TEXT, int(u * k))
    texts, rects = [], []
    pad = u
    # top right: clock, date, weather
    w = (view.get('weather') or {}).get('type', '')
    lines = [(view.get('clock', ''), fs(1.6)), (view.get('date', ''), fs(1)),
             (WEATHER.get(w, w.replace('_', ' ').capitalize()), fs(1))]
    y, right_w = pad, 0
    for text, size in lines:
        if text:
            tw = est_width(text, size); right_w = max(right_w, tw)
            texts.append((width - pad - tw, y, text, size, (0.95, 0.93, 0.88, 1)))
            y += int(size * 1.3)
    half = pad // 2
    panel_r = (width - pad - right_w - half, half, right_w + pad, y - half)
    # bottom left: six bars
    lab = fs(0.8)
    bar_w, bar_h, gap = u * 9, int(u * 0.7), max(int(u * 1.5), lab + 6)
    x0 = pad + max(u * 5, est_width('Morale', lab) + u // 2)
    y = height - pad - len(NEEDS) * gap
    top = y
    bars, right = [], x0 + bar_w
    for key, label in NEEDS:
        v = max(0.0, min(100.0, float(view.get('needs', {}).get(key, 0))))
        st = view.get('stages', {}).get(key, {})
        stage = int(st.get('stage', 0))
        col = STAGE_COL[min(stage, 3)]
        ty = y + (bar_h - lab) // 2
        texts.append((pad, ty, label, lab, (0.9, 0.9, 0.88, 1)))
        bars.append((x0, y, bar_w, bar_h, (0, 0, 0, 0.55)))
        bars.append((x0, y, bar_w * v / 100.0, bar_h, col))
        if stage > 0 and st.get('word'):
            wx = x0 + bar_w + u // 2
            texts.append((wx, ty, st['word'], lab, col))
            right = max(right, wx + est_width(st['word'], lab))
        y += gap
    # risk warnings above the bars
    rs = fs(0.85)
    y = top - rs - int(u * 0.9)  # clear of the first bar's label
    for r in reversed(view.get('risks', [])[:3]):
        t = r.get('text', '')
        texts.append((pad, y, t, rs, STAGE_COL[1]))
        right = max(right, pad + est_width(t, rs))
        y -= int(rs * 1.3)
    ptop = max(half, min(top, y + int(rs * 1.3)) - half)
    panel_l = (half, ptop, min(width - pad, right + half) - half, height - half - ptop)
    rects = [panel_r + (PANEL,), panel_l + (PANEL,)]
    if fps is not None:  # top left, F3
        t, size = '%d fps' % round(fps), fs(1)
        texts.append((pad, pad, t, size, (0.95, 0.93, 0.88, 1)))
        rects.append((half, half, est_width(t, size) + pad, int(size * 1.3) + half, PANEL))
    centre = []
    size = fs(1.2)
    room = width - 6 * pad
    lines = [(t, (0.95, 0.93, 0.88, 1)) for m in (message or []) for t in _wrap(m, size, room)]
    plines = [t for line in (prompt or '').split('\n') if line  # one prompt line per choice (home actions)
              for t in ([line] if est_width(line, size) <= room else _wrap(line, size, room))]
    lines += [(t, PROMPT_COL) for t in plines]
    if lines:
        widest = max(est_width(t, size) for t, _ in lines)
        x0, x1 = (width - widest) // 2 - pad, (width + widest) // 2 + pad
        bottom = int(height * 0.72)
        if x0 < panel_l[0] + panel_l[2]:  # it would cover the needs panel
            bottom = min(bottom, panel_l[1] - half)
        limit = panel_r[1] + panel_r[3] + half if x1 > panel_r[0] else half  # and the clock panel
        step = int(size * 1.4)
        while len(lines) > max(1, len(plines)) and bottom - len(lines) * step < limit:
            lines.pop(0)  # small window: drop the oldest message lines, keep the choices
        widest = max(est_width(t, size) for t, _ in lines)
        y = max(half, bottom - len(lines) * step)
        top = y
        for t, col in lines:
            centre.append((y, t, size, col))
            y += int(size * 1.4)
        rects.append((max(0, (width - widest) // 2 - pad), top - half, min(width, widest + 2 * pad), y - top + half, PANEL))
    rects += bars
    if dot:
        for s, col in ((max(4, u // 3), DOT_EDGE), (max(2, u // 6), DOT)):
            rects.append(((width - s) // 2, (height - s) // 2, s, s, col))
    return {'texts': texts, 'rects': rects, 'unit': u, 'centre': centre}


def _wrap(text, size, room):
    """Split text into lines no wider than room pixels (by est_width)."""
    out, cur = [], ''
    for w in str(text).split():
        t = (cur + ' ' + w).strip()
        if cur and est_width(t, size) > room:
            out.append(cur); cur = w
        else:
            cur = t
    return out + ([cur] if cur else [])


def est_width(text, size):
    """Text width estimate in pixels (hud.py measures with blf when it draws)."""
    return int(len(text) * size * 0.55)
