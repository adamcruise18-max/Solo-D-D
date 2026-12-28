# Python side of the rules bridge (game/README.md). Runs game/rules.js in QuickJS.
#   r = Rules('game/rules.js', 'docs/data/places.js'); v = r.new_game(42); v = r.act('takeall')
import json
import quickjs

# QuickJS has no URL or process; only the test bundle touches them.
polyfills = '''
globalThis.process = globalThis.process || { argv: [], env: {} };
globalThis.URL = globalThis.URL || function (p, b) { this.href = String(b) + '/' + p; this.toString = () => this.href; };
'''

class Rules:
    def __init__(self, rules_js, places_js):
        self.ctx = quickjs.Context()
        self._fns = {}
        self.ctx.set_max_stack_size(8 << 20)
        self.ctx.eval(polyfills)
        with open(rules_js, encoding='utf8') as f:
            self.ctx.eval(f.read())
        with open(places_js, encoding='utf8') as f:
            self._call('setPlaces', f.read())

    def _call(self, name, *args):
        fn = self._fns.get(name) or self._fns.setdefault(name, self.ctx.eval('LL.%s.bind(LL)' % name))
        return json.loads(fn(*args))

    def new_game(self, seed): return self._call('newGame', int(seed))
    def act(self, kind, a=None, b=None, c=None): return self._call('act', kind, a, b, c)
    def advance(self, minutes, mode='rest', metres=0.0): return self._call('advance', float(minutes), mode, float(metres))
    def view(self): return self._call('view')
    def move(self, which, key, x, y, rot=False): return self._call('move', which, key, int(x), int(y), bool(rot))
    def transfer(self, frm, key, x=None, y=None, rot=False):
        return self._call('transfer', frm, key, None if x is None else int(x), None if y is None else int(y), bool(rot))
    def items(self): return self._call('items')
    def door(self, d): return self._call('door', json.dumps(d))
    def room(self): return self._call('room')
    def rooms(self): return self._call('rooms')
    def search(self, i): return self._call('search', int(i))
    def leave(self): return self._call('leave')
    def outside(self): return self._call('outside')
    def visited(self, door_id): return self._call('visited', str(door_id))
    def set_grid_pos(self, which, pos): return self._call('setGridPos', which, json.dumps(pos))
    # animals (design/animals.md)
    def kinds(self): return self._call('kinds')
    def animals(self, cells): return self._call('animals', json.dumps(cells))
    def meet(self, gid, n=1): return self._call('meet', gid, int(n))
    def bite(self, gid): return self._call('bite', gid)
    def strike(self, hit): return self._call('strike', json.dumps(hit))
    def clean(self, body): return self._call('clean', body)
    def pet(self, pid=None): return self._call('pet', pid)
    def pet_do(self, what, arg): return self._call('petDo', what, json.dumps(arg))
    def save(self): return self.ctx.eval('LL.save()')
    def load(self, text): return self._call('load', text)
