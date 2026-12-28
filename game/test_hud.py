# HUD model test (game/README.md). python game/test_hud.py (needs: pip install quickjs; game/rules.js)
import os, sys
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, 'game'))
from ll_rules import Rules
from ui.hudmodel import layout, NEEDS, STAGE_COL, PANEL

r = Rules(os.path.join(ROOT, 'game/rules.js'), os.path.join(ROOT, 'docs/data/places.js'))
v = r.new_game(42)
assert set(v['stages']) == {k for k, _ in NEEDS} and isinstance(v['risks'], list), v.keys()
for W, H in ((1280, 720), (1920, 1080), (3840, 2160)):
    L = layout(v, W, H)
    assert len(L['rects']) == 2 * len(NEEDS) + 2          # bars + 2 dark panels
    assert all(size >= 14 for _, _, _, size, _ in L['texts']), 'text under 14 px'
    panels = [r for r in L['rects'] if r[4] == PANEL]
    for x, y, t, size, _ in L['texts']:                    # every text sits on a panel
        assert any(px <= x and py <= y and y + size <= py + ph for px, py, pw, ph, _ in panels), (W, H, t)
    for x, y, w, h, c in L['rects']:
        assert 0 <= x and x + w <= W and 0 <= y and y + h <= H, (W, H, x, y, w, h)
    for x, y, t, s, c in L['texts']:
        assert 0 <= x < W and 0 <= y < H, (W, H, x, y, t)
    assert any(t == v['clock'] for _, _, t, _, _ in L['texts'])
# a low need shows its stage word and a red or orange bar
v2 = dict(v); v2['needs'] = dict(v['needs'], water=10); v2['stages'] = dict(v['stages'], water={'stage': 3, 'word': 'Parched'})
L = layout(v2, 1920, 1080)
assert any(t == 'Parched' for _, _, t, _, _ in L['texts'])
assert any(c == STAGE_COL[3] for *_, c in L['rects'])
# time passes: the clock changes
v3 = r.advance(90)
assert v3['clock'] != v['clock']
print('hud model ok:', v['clock'], v['date'], '| stages', {k: s['stage'] for k, s in v['stages'].items()})

# frame rate (F3): top left, on a panel; none when off
L = layout(v, 1280, 720, fps=59.6)
t = [e for e in L['texts'] if e[2] == '60 fps']
assert t and t[0][0] < 640 and t[0][1] < 100, t
assert len([r for r in L['rects'] if r[4] == PANEL]) == 3
assert not any('fps' in e[2] for e in layout(v, 1280, 720)['texts'])
print('fps ok')

# door prompt and message lines: centred near the bottom middle, on a panel
L = layout(v, 1280, 720, prompt='E  Go into the house', message=['The door is not locked.', 'The house is quiet.'])
c = L['centre']
assert [t for _, t, _, _ in c] == ['The door is not locked.', 'The house is quiet.', 'E  Go into the house'], c
assert all(360 < y < 720 - 100 for y, _, _, _ in c) and all(s >= 14 for _, _, s, _ in c), c
assert len([r for r in L['rects'] if r[4] == PANEL]) == 3
assert layout(v, 1280, 720)['centre'] == []
print('prompt ok')

# a long message line wraps inside the window
from ui.hudmodel import est_width, PROMPT_COL
long = 'Kick open the locked door: d20 13 - 2 (tired) = 11 vs DC 12, FAIL. ' * 3
L = layout(v, 1280, 720, message=[long])
assert len(L['centre']) > 1 and all(est_width(t, s) <= 1280 - 40 for _, t, s, _ in L['centre']), L['centre']
L = layout(v, 1280, 720, prompt='E  ' + long)
assert len(L['centre']) > 1 and all(est_width(t, s) <= 1280 - 40 for _, t, s, _ in L['centre']), L['centre']
assert all(col == PROMPT_COL for _, _, _, col in L['centre']), 'a wrapped prompt keeps its colour'
print('wrap ok')

# QA review of PR 118: the prompt panel must not cover the needs panel (home actions list)
long = '\n'.join('%d  Collect tap water (2 gal, unsafe) and more text' % i for i in range(1, 7))
for W, H in ((640, 360), (1280, 720), (1920, 1080)):
    L = layout(v, W, H, prompt=long, message=['You cook a hot meal.'])
    panels = [r for r in L['rects'] if r[4] == PANEL]
    left, centre = panels[1], panels[-1]
    def cut(a, b):
        return a[0] < b[0] + b[2] and b[0] < a[0] + a[2] and a[1] < b[1] + b[3] and b[1] < a[1] + a[3]
    assert not cut(left, centre), (W, H, left, centre)
    assert not cut(panels[0], centre) or W < 1000, ('clock panel', W, H)
    assert centre[1] >= 0, 'panel on screen'
print('prompt clear of the needs ok')
L = layout(v, 320, 240, message=['A long message line that wraps more than once on a tiny window.'] * 3)
assert L['centre'], 'a tiny window keeps at least one message line'
print('tiny window ok')

# QA H4: sleep and rest fade to black and back
from ui.hudmodel import fade_alpha, FADE_S
assert fade_alpha(None) == 0.0 and fade_alpha(-1) == 0.0
assert fade_alpha(FADE_S[0] / 2) == 0.5, 'half way down'
assert fade_alpha(FADE_S[0] + FADE_S[1] / 2) == 1.0, 'black while the hours pass'
assert 0.0 < fade_alpha(FADE_S[0] + FADE_S[1] + FADE_S[2] / 2) < 1.0
assert fade_alpha(sum(FADE_S) + 0.01) == 0.0, 'done'
print('fade ok')

for W, H in ((640, 360), (1920, 1080)):
    extra = layout(v, W, H, dot=True)['rects'][len(layout(v, W, H)['rects']):]
    assert len(extra) == 2 and all(abs(x + w / 2 - W / 2) <= 1 and abs(y + h / 2 - H / 2) <= 1 for x, y, w, h, _ in extra)
print('aim dot ok')
