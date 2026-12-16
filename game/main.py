# UPBGE entry (game/README.md). In the .blend: one object with an Always sensor (True level
# triggering) and a Python controller in Module mode: main.frame. Add the game/ folder to
# the Python path (the .blend sits in game/).
import os, sys, time
import bge

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from ll_rules import Rules
from ui import inventory, hud
import player

TIME_SCALE = 12  # game seconds per real second (src/core/realtime.js)
_rules = None
_last = None
_carry = 0.0
_view = None


def frame(cont):
    global _rules, _last, _carry, _view
    if _rules is None:
        _rules = Rules(os.path.join(HERE, 'rules.js'), os.path.join(HERE, 'places.js'))
        save = os.path.join(HERE, 'save.json')
        if os.path.exists(save):
            with open(save, encoding='utf8') as f:
                _rules.load(f.read())
        else:
            _rules.new_game(int(time.time()) % (2 ** 31))
        _last = time.perf_counter()
        v = _view = _rules.view()
        print('Last Light: rules ready', v['clock'], 'pack', v['pack']['cols'], 'x', v['pack']['rows'], flush=True)
    now = time.perf_counter()
    dt = min(now - _last, 0.25); _last = now
    # real-time clock: game minutes from real seconds, given to the rules in whole minutes
    _carry += dt * TIME_SCALE / 60.0
    if _carry >= 1.0:
        whole = int(_carry); _carry -= whole
        _view = _rules.advance(whole)
    was_open = inventory.is_open()
    ui_open = inventory.frame(_rules)
    if was_open and not ui_open:
        _view = _rules.view()  # items used in the inventory change the needs
    hud.frame(_view, hidden=ui_open)
    player.frame(bge.logic.getCurrentScene(), ui_open)
    if bge.logic.keyboard.inputs[bge.events.F5KEY].activated:
        with open(os.path.join(HERE, 'save.json'), 'w', encoding='utf8') as f:
            f.write(_rules.save())
