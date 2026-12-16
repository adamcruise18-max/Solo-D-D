# Inventory screen model (game/README.md, "Inventory screen"). Pure Python, no UPBGE:
# layout in screen pixels (origin top-left, y down), hit test, drag and drop, use menu.
# game/ui/inventory.py draws it and feeds it the mouse and keys.

GAP = 0.04  # space between and round the grids, as a part of the screen width


class InvModel:
    def __init__(self, rules, width, height):
        self.rules = rules
        self.items = rules.items()
        self.view = rules.view()
        self.resize(width, height)
        self.drag = None    # {which, tile, dx, dy, rot}
        self.menu = None    # {x, y, id, entries: [(label, verb)]}
        self.mouse = (0, 0)

    def resize(self, width, height):
        self.w, self.h = width, height

    # ---------- layout ----------
    def cell(self):
        v = self.view
        cols = v['pack']['cols'] + v['here']['cols']
        rows = max(self.rows('pack'), self.rows('here'))
        return max(16, int(min((self.w * (1 - 3 * GAP)) / cols, (self.h * 0.7) / rows)))

    def rows(self, which):
        """Rows to show: the grid, plus rows of tiles that did not fit (overflow)."""
        g = self.view[which]
        return max(g['rows'], g.get('height', g['rows']))

    def origin(self, which):
        c = self.cell(); v = self.view
        total = (v['pack']['cols'] + v['here']['cols']) * c + self.w * GAP
        x0 = (self.w - total) / 2
        y0 = self.h * 0.15
        return (x0, y0) if which == 'pack' else (x0 + v['pack']['cols'] * c + self.w * GAP, y0)

    def grid_rect(self, which):
        g = self.view[which]; c = self.cell(); ox, oy = self.origin(which)
        return ox, oy, g['cols'] * c, self.rows(which) * c

    def tile_rects(self):
        c = self.cell(); out = []
        for which in ('pack', 'here'):
            ox, oy = self.origin(which)
            for t in self.view[which]['tiles']:
                out.append((which, t, ox + t['x'] * c, oy + t['y'] * c, t['w'] * c, t['h'] * c))
        return out

    # ---------- hit test ----------
    def hit(self, mx, my):
        if self.menu:
            for i, (label, verb) in enumerate(self.menu['entries']):
                x, y, w, h = self.menu_rect(i)
                if x <= mx < x + w and y <= my < y + h:
                    return ('menu', i)
        for which, t, x, y, w, h in self.tile_rects():
            if x <= mx < x + w and y <= my < y + h:
                return ('tile', which, t)
        for which in ('pack', 'here'):
            gx, gy, gw, gh = self.grid_rect(which)
            if gx <= mx < gx + gw and gy <= my < gy + gh:
                c = self.cell()
                return ('cell', which, int((mx - gx) // c), int((my - gy) // c))
        return None

    def menu_rect(self, i):
        c = self.cell()
        return self.menu['x'], self.menu['y'] + i * c * 0.6, c * 3, c * 0.6

    def tooltip(self):
        if self.drag:
            return None
        h = self.hit(*self.mouse)
        if h and h[0] == 'tile':
            t = h[2]; name = self.items.get(t['id'], {}).get('name', t['id'])
            q = t['q']
            return name if q == 1 else '%s x%s' % (name, ('%g' % q))
        return None

    # ---------- input ----------
    def move_mouse(self, mx, my):
        self.mouse = (mx, my)

    def press(self, mx, my, button):
        self.mouse = (mx, my)
        h = self.hit(mx, my)
        if self.menu:
            if h and h[0] == 'menu':
                label, verb = self.menu['entries'][h[1]]
                self.view = self.rules.act('use', self.menu['id'], verb, self.menu['from'])
            self.menu = None
            return
        if not h or h[0] != 'tile':
            return
        which, t = h[1], h[2]
        if button == 'right':
            uses = self.view['uses'].get(t['id'], [])
            if uses:
                frm = 'carried' if which == 'pack' else 'here'
                self.menu = {'x': mx, 'y': my, 'id': t['id'], 'from': frm,
                             'entries': [(u['label'], u['verb']) for u in uses]}
            return
        x, y = self.tile_xy(which, t)
        self.drag = {'which': which, 'tile': t, 'dx': mx - x, 'dy': my - y, 'rot': bool(t.get('rot'))}

    def tile_xy(self, which, t):
        c = self.cell(); ox, oy = self.origin(which)
        return ox + t['x'] * c, oy + t['y'] * c

    def turn(self):
        if self.drag:
            self.drag['rot'] = not self.drag['rot']

    def drag_size(self):
        t = self.drag['tile']
        turned = self.drag['rot'] != bool(t.get('rot'))
        return (t['h'], t['w']) if turned else (t['w'], t['h'])

    def release(self, mx, my):
        self.mouse = (mx, my)
        d, self.drag = self.drag, None
        if not d:
            return False
        c = self.cell()
        # the cell under the tile's top-left corner (rounded to the nearest cell)
        tx, ty = mx - d['dx'] + c / 2, my - d['dy'] + c / 2
        for which in ('pack', 'here'):
            gx, gy, gw, gh = self.grid_rect(which)
            if gx <= tx < gx + gw and gy <= ty < gy + gh:
                cx, cy = int((tx - gx) // c), int((ty - gy) // c)
                if which == d['which']:
                    r = self.rules.move(which, d['tile']['key'], cx, cy, d['rot'])
                else:
                    r = self.rules.transfer(d['which'], d['tile']['key'], cx, cy, d['rot'])
                self.view = r
                return bool(r.get('ok'))
        return False

    def refresh(self):
        self.view = self.rules.view()


def _wrap_words(words, width, size, measure):
    lines, cur = [], ''
    for word in words:
        test = (cur + ' ' + word).strip()
        if cur and measure(test, size) > width:
            lines.append(cur); cur = word
        else:
            cur = test
    if cur:
        lines.append(cur)
    return lines


VOWELS = set('aeiouyAEIOUY')
DIGRAPHS = {'sh', 'ch', 'th', 'ck', 'ph', 'wh', 'gh', 'qu', 'ng'}


def _good_break(word, n):
    """True if a hyphen between word[n-1] and word[n] reads well: vowel then consonant, or two
    consonants that are not one sound ('sh', 'ck'), and at least 2 letters each side."""
    if n < 2 or len(word) - n < 2:
        return False
    a, b = word[n - 1], word[n]
    if not (a.isalpha() and b.isalpha()) or (a + b).lower() in DIGRAPHS:
        return False
    return b not in VOWELS


def _hyphenate(word, width, size, measure):
    """Break one word that is wider than width into parts that end with a hyphen."""
    parts = []
    while measure(word, size) > width and len(word) > 2:
        n = len(word) - 1
        while n > 1 and measure(word[:n] + '-', size) > width:
            n -= 1
        good = next((k for k in range(n, 1, -1) if _good_break(word, k)), None)
        if good and good >= n - 3:  # a good point near the longest fit
            n = good
        parts.append(word[:n] + '-'); word = word[n:]
    if parts and len(word) < 3:  # no part of one or two letters at the end
        k = 3 - len(word); head = parts[-1][:-1]
        if len(head) > k + 2:
            parts[-1] = head[:-k] + '-'; word = head[-k:] + word
    return parts + [word]


def tooltip_rect(mx, my, text_w, size, width, height):
    """Tooltip box above and right of the cursor, inside the screen: (x, y, w, h, text_x, text_y)."""
    pad = max(6, size // 2)
    w, h = text_w + 2 * pad, size + 2 * pad
    x = min(max(0, mx + 12), width - w)
    y = my - h - 12 if my - h - 12 >= 0 else min(my + 20, height - h)
    return x, y, w, h, x + pad, y + pad


def fit_label(name, width, height, measure, max_size, min_size=12, line_h=1.25):
    """Text for an item tile (game/README.md, "Small fixes before doors"): (size, lines).
    measure(text, size) gives the width in pixels. No line is wider than width and the lines
    are not higher than height."""
    short = name.split(' (')[0].strip() if ' (' in name else None
    for text in [name] + ([short] if short else []):
        for size in range(max_size, min_size - 1, -1):
            lines = _wrap_words(text.split(), width, size, measure)
            if all(measure(l, size) <= width for l in lines) and len(lines) * size * line_h <= height:
                return size, lines
    size = min_size
    words = []
    for w in (short or name).split():
        words += _hyphenate(w, width, size, measure)
    lines = []
    for w in words:  # hyphen parts stay on their own line; other words wrap
        if lines and not lines[-1].endswith('-') and measure(lines[-1] + ' ' + w, size) <= width:
            lines[-1] += ' ' + w
        else:
            lines.append(w)
    keep = max(1, int(height // (size * line_h)))
    if len(lines) > keep:
        lines = lines[:keep]
        last = lines[-1].rstrip('-')
        while last and measure(last + '...', size) > width:
            last = last[:-1]
        lines[-1] = last + '...'
    return size, lines
