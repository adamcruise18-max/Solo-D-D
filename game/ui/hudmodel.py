"""HUD model (game/README.md, "Clock and needs display"). Pure Python, no UPBGE: layout in
screen pixels (origin top-left, y down) and colours from the view. game/ui/hud.py draws it."""

NEEDS = [('food', 'Food'), ('water', 'Water'), ('warmth', 'Warmth'),
         ('energy', 'Energy'), ('health', 'Health'), ('morale', 'Morale')]
STAGE_COL = [(0.55, 0.78, 0.50, 1), (0.95, 0.82, 0.30, 1), (0.95, 0.55, 0.20, 1), (0.90, 0.25, 0.20, 1)]
WEATHER = {'clear': 'Clear', 'cloudy': 'Cloudy', 'rain': 'Rain', 'heavy_rain': 'Heavy rain',
           'snow': 'Snow', 'fog': 'Fog', 'storm': 'Storm', 'drizzle': 'Drizzle'}


def layout(view, width, height):
    """Everything to draw: {'texts': [(x, y, text, size, colour)], 'rects': [(x, y, w, h, colour)]}."""
    u = max(10, int(height / 54))          # one unit: about 20 px at 1080 p
    texts, rects = [], []
    pad = u
    # top right: clock, date, weather
    w = (view.get('weather') or {}).get('type', '')
    lines = [(view.get('clock', ''), int(u * 1.6)), (view.get('date', ''), u),
             (WEATHER.get(w, w.replace('_', ' ').capitalize()), u)]
    y = pad
    for text, size in lines:
        if text:
            texts.append((width - pad - est_width(text, size), y, text, size, (0.95, 0.93, 0.88, 1)))
            y += int(size * 1.3)
    # bottom left: six bars
    bar_w, bar_h, gap = u * 9, int(u * 0.7), int(u * 1.5)
    x0 = pad + u * 5
    y = height - pad - len(NEEDS) * gap
    top = y
    for key, label in NEEDS:
        v = max(0.0, min(100.0, float(view.get('needs', {}).get(key, 0))))
        st = view.get('stages', {}).get(key, {})
        stage = int(st.get('stage', 0))
        col = STAGE_COL[min(stage, 3)]
        texts.append((pad, y - int(u * 0.2), label, int(u * 0.8), (0.9, 0.9, 0.88, 1)))
        rects.append((x0, y, bar_w, bar_h, (0, 0, 0, 0.55)))
        rects.append((x0, y, bar_w * v / 100.0, bar_h, col))
        if stage > 0 and st.get('word'):
            texts.append((x0 + bar_w + u // 2, y - int(u * 0.2), st['word'], int(u * 0.8), col))
        y += gap
    # risk warnings above the bars
    y = top - int(u * 1.4)
    for r in reversed(view.get('risks', [])[:3]):
        texts.append((pad, y, r.get('text', ''), int(u * 0.85), STAGE_COL[1]))
        y -= int(u * 1.2)
    return {'texts': texts, 'rects': rects, 'unit': u}


def est_width(text, size):
    """Text width estimate in pixels (hud.py measures with blf when it draws)."""
    return int(len(text) * size * 0.55)
