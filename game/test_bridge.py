# The golden replays must match when the rules run in QuickJS from Python (game/README.md).
#   python game/test_bridge.py        (needs node/npx for the bundle and: pip install quickjs)
import json, os, subprocess, sys, tempfile, time
import quickjs
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, 'game'))
from ll_rules import Rules, polyfills

out = os.path.join(tempfile.mkdtemp(), 'replay.js')
subprocess.run(['npx', 'esbuild', 'game/test/replay-entry.mjs', '--bundle', '--format=iife', '--platform=neutral',
                '--alias:node:fs=./game/test/shim-fs.js', '--alias:node:url=./game/test/shim-url.js',
                '--define:import.meta.url="file:///r/tools/x.mjs"', '--log-level=error', '--outfile=' + out], cwd=ROOT, check=True)
ctx = quickjs.Context(); ctx.set_max_stack_size(8 << 20)
ctx.eval(polyfills)
ctx.set('__PLACES_SRC', open(os.path.join(ROOT, 'docs/data/places.js'), encoding='utf8').read())
ctx.eval(open(out, encoding='utf8').read())
t = time.time(); now = json.loads(ctx.eval('runReplay()')); dt = time.time() - t
gold = json.load(open(os.path.join(ROOT, 'test/golden/replay.json')))['seeds']
bad = [k for k in gold if now.get(k) != gold[k]]
print('golden replay in QuickJS: %d seeds x 30 days, %.1f s, %s' % (len(gold), dt, 'MATCH' if not bad else 'DIFF ' + ','.join(bad)))

# The game API through the Python bridge.
r = Rules(os.path.join(ROOT, 'game/rules.js'), os.path.join(ROOT, 'docs/data/places.js'))
_door = r.door
r.door = lambda d: (lambda res: _door(dict(d, how='window')) if res.get('locked') else res)(_door(d))  # locked doors ask first (QA H10): climb in
v = r.new_game(42)
assert v['pack']['cols'] > 0 and v['clock'], v
v = r.advance(60)
text = r.save(); v2 = r.load(text)
assert v2['time'] == v['time'], (v2['time'], v['time'])
print('bridge API ok: clock', v['clock'], '| pack', v['pack']['cols'], 'x', v['pack']['rows'], '| items', len(r.items()))

# Doors and rooms (game/README.md, "Doors and rooms")
r.new_game(7)
assert r.view()['location']['kind'] == 'home'
home_room = r.room()
kinds = {b['kind'] for b in home_room['boxes']}
assert {'floor', 'ceiling', 'wall', 'door'} <= kinds, kinds
assert all(b['w'] > 0 and b['d'] > 0 and b['h'] > 0 for b in home_room['boxes'])
door = next(b for b in home_room['boxes'] if b['kind'] == 'door')
assert abs(door['x']) < 0.01 and abs(door['z']) < 0.3, door
res = r.door({'id': 'abc123', 'kind': 0, 'street': 'Southwest 191st Court', 'home': False})
v = r.view()
assert res['inside'] and v['location']['kind'] == 'house' and v['location']['id'] == 'b:abc123', (res, v['location'])
assert res['text'], 'log lines of the entry'
assert v['location']['label'] == 'House on Southwest 191st Court', v['location']
room = r.room()
assert room['boxes'] and room['size']['d'] > 2, room['size']
floor = next(b for b in room['boxes'] if b['kind'] == 'floor')
assert floor['z'] < -1 and floor['z'] + floor['d'] / 2 < 0.5, 'room goes toward -z from the door'
assert r.room() == room, 'the same house gives the same room'
res = r.leave()
assert r.view()['location']['kind'] == 'street' and not res['inside'], r.view()['location']  # QA B2
res = r.door({'id': 'abc123', 'kind': 0, 'street': 'Southwest 191st Court', 'home': False})
assert res['inside'] and res['visited'], 'second visit goes back in'
assert r.visited('abc123') is True and r.visited('nope') is False
r.leave()
res = r.door({'id': 'shop1', 'kind': 2, 'place': 'p1', 'home': False})
assert not res['inside'] and r.view()['location']['kind'] == 'street', 'shops are locked for now'
res = r.door({'id': 'h', 'kind': 0, 'home': True})
assert res['inside'] and r.view()['location']['kind'] == 'home'
r.leave()
assert r.view()['location']['kind'] == 'street', 'out of the home door: street'
r.new_game(9)
assert r.outside()['location']['kind'] == 'street', 'start of the game: street'
# a house with its own rooms (house DNA search_rooms)
r.new_game(8)
res = r.door({'id': 'dna1', 'kind': 0, 'street': 'Elm', 'home': False, 'rooms': ['kitchen', 'living room', 'office']})
assert res['inside'], res
v = r.view()
act = next(a for a in v['actions'] if a['id'] == 'room')
assert act['label'] == 'Search the kitchen' and act['note'] == '0/3 rooms', act
small = r.room()
# the game's room search: names, which are done, search one by index
rs = r.rooms()
assert rs == {'rooms': ['kitchen', 'living room', 'office'], 'done': []}, rs
got = r.search(2)
assert got['ok'] and got['text'] and r.rooms()['done'] == [2], got
assert not r.search(2)['ok'], 'a searched room gives nothing new'
r.leave()
assert r.rooms() is None, 'outside a house: no rooms'
res = r.door({'id': 'six1', 'kind': 0, 'street': 'Elm', 'home': False})
assert res['inside'], res
six = r.room()
assert six['size']['d'] > small['size']['d'], 'three rooms: a smaller plan than six (same game)'
print('doors and rooms ok: home room', len(home_room['boxes']), 'boxes, house room', len(room['boxes']),
      'boxes, 3-room house', len(small['boxes']), 'boxes')
sys.exit(1 if bad else 0)
