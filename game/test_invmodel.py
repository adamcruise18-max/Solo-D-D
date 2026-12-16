# Inventory model test (game/README.md): drag between the grids and in the pack, use menu.
#   python game/test_invmodel.py   (needs: pip install quickjs; game/rules.js built)
import os, sys
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, 'game'))
from ll_rules import Rules
from ui.invmodel import InvModel

r = Rules(os.path.join(ROOT, 'game/rules.js'), os.path.join(ROOT, 'docs/data/places.js'))
r.new_game(42)
m = InvModel(r, 1920, 1080)
c = m.cell()
assert c >= 16
here = m.view['here']['tiles']
assert here, 'home storage has items'
t = next((e for e in here if e['w'] == 1 and e['h'] == 1), here[0])
# drag it from "here" to the pack cell 5,3 (bottom right)
x, y = m.tile_xy('here', t)
m.press(x + 2, y + 2, 'left')
assert m.drag
gx, gy = m.origin('pack')
ok = m.release(gx + 5 * c + 2, gy + 3 * c + 2)
assert ok, 'take into the pack'
p = [e for e in m.view['pack']['tiles'] if e['id'] == t['id']]
assert p and (p[-1]['x'], p[-1]['y']) == (5, 3), p
# move it in the pack to 0,3
x, y = m.tile_xy('pack', p[-1])
m.press(x + 2, y + 2, 'left')
assert m.release(gx + 0 * c + 2, gy + 3 * c + 2)
q = next(e for e in m.view['pack']['tiles'] if e['key'] == p[-1]['key'])
assert (q['x'], q['y']) == (0, 3), q
# tooltip names the item
m.move_mouse(gx + 2, gy + 3 * c + 2)
assert m.tooltip(), 'tooltip'
# right-click opens the use menu when the item has uses
m.press(gx + 2, gy + 3 * c + 2, 'right')
print('inventory model ok: cell', c, 'px | took', t['id'], '| menu', m.menu and [e[0] for e in m.menu['entries']])
# every grid fits on the screen (rows of overflow tiles too)
for which in ('pack', 'here'):
    gx, gy, gw, gh = m.grid_rect(which)
    assert gy + gh <= m.h and gx + gw <= m.w, (which, gy + gh, m.h)
print('grids fit on the screen')

# item names fit their tile (game/README.md, "Small fixes before doors")
from ui.invmodel import fit_label
est = lambda text, size: len(text) * size * 0.55
for name in ('Antibiotics (amoxicillin)', 'Canned beans', 'Flashlight', 'Snacks (crackers)',
             'Supercalifragilisticexpialidocious powder'):
    for w, h in ((66, 66), (52, 52), (66, 140)):
        size, lines = fit_label(name, w, h, est, 14)
        assert 12 <= size <= 14 and lines, (name, w, h)
        assert all(est(l, size) <= w for l in lines), (name, w, h, size, lines)
        assert len(lines) * size * 1.25 <= h, (name, w, h, size, lines)
assert fit_label('Flashlight', 200, 60, est, 14) == (14, ['Flashlight'])
assert fit_label('Snacks (crackers)', 70, 70, est, 14)[1][0].startswith('Snacks')
print('names fit their tiles')
