"""QA B8: safe saves (game/savefile.py). Pure Python: python game/test_savefile.py"""
import json, os, sys, tempfile
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import savefile as S

d = tempfile.mkdtemp()
p = os.path.join(d, 'save.json')
assert S.read(p, json.loads) is None, 'no save: None'
for i in range(5):
    S.write(p, json.dumps({'n': i}))
assert json.load(open(p)) == {'n': 4}
assert sorted(os.listdir(d)) == ['save.1.json', 'save.2.json', 'save.json'], os.listdir(d)
assert json.load(open(os.path.join(d, 'save.2.json'))) == {'n': 2}, 'keeps the last 3'
assert S.read(p, json.loads) == ({'n': 4}, p)
# a damaged save: the next good one loads
open(p, 'w').write('{"n": 4')
got, used = S.read(p, json.loads)
assert got == {'n': 3} and used.endswith('save.1.json'), (got, used)
# all damaged: None, no error
for f in os.listdir(d):
    open(os.path.join(d, f), 'w').write('bad')
assert S.read(p, json.loads) is None
# a write that fails leaves the old save
open(p, 'w').write('{"n": 9}')
try:
    S.write(p, None)
except TypeError:
    pass
assert json.load(open(p)) == {'n': 9} and not [f for f in os.listdir(d) if f.endswith('.tmp')]
print('savefile ok')
