"""QA B5/B6/B7: pause menu, quit question, death screen (game/ui/menumodel.py). Pure Python."""
import os, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), 'ui'))
from menumodel import Menu

m = Menu()
assert m.state is None and not m.is_open() and m.key('enter') is None
assert m.key('esc') is None and m.state == 'pause' and m.is_open(), 'Esc opens the pause menu'
assert m.lines()[0][0] == 'Paused'
assert m.key('s') == 'save' and m.state == 'pause'
assert m.key('q') is None and m.state == 'quit', 'Q asks first'
assert any('Quit' in t for t, _ in m.lines())
assert m.key('n') is None and m.state == 'pause', 'N goes back'
m.key('q')
assert m.key('esc') is None and m.state == 'pause'
m.key('q')
assert m.key('y') == 'save_quit', 'Y saves and quits'
m = Menu()
m.key('esc')
assert m.key('esc') == 'resume' and m.state is None
m.key('esc')
assert m.key('enter') == 'resume' and m.state is None
# death screen: opens by itself, no Esc out of it
m = Menu()
m.update({'cause': 'hypothermia', 'days': 3})
assert m.state == 'dead' and m.is_open()
text = ' '.join(t for t, _ in m.lines())
assert 'hypothermia' in text and 'day 3' in text and 'New game' in text, text
assert m.key('esc') is None and m.state == 'dead', 'no way back to a dead body'
assert m.key('q') == 'quit', 'dead: quit with no save'
assert m.key('l') == 'load' and m.key('n') == 'new'
m.update(None)
assert m.state is None, 'alive again: screen closes'
# a death while paused: the death screen wins
m = Menu(); m.key('esc'); m.update({'cause': 'starvation', 'days': 9})
assert m.state == 'dead'
print('menu ok')

# review: a living player can start a new game from the pause menu (asks first)
m = Menu(); m.key('esc')
assert m.key('n') is None and m.state == 'new'
assert any('new game' in t.lower() for t, _ in m.lines())
assert m.key('n') is None and m.state == 'pause', 'N: back'
m.key('n')
assert m.key('y') == 'new' and m.state is None
print('menu new game ok')
