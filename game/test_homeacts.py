"""QA step 2: home actions by room (game/homeacts.py). Pure Python."""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import homeacts as A

T = A.load()
assert T['kitchen'][0] == 'cook' and '_doc' not in T
acts = [{'id': 'cook', 'label': 'Cook a hot meal', 'disabled': False, 'note': 'rice'},
        {'id': 'collect_tap', 'label': 'Collect tap water', 'disabled': True, 'note': 'no water'},
        {'id': 'fill_jug', 'label': 'Fill a 1 gal jug to carry', 'disabled': False, 'note': ''},
        {'id': 'sleep', 'label': 'Sleep in your bed…', 'disabled': False, 'note': ''}]
c = A.choices(acts, 'kitchen', T)
assert [x['id'] for x in c] == ['cook', 'fill_jug'], 'disabled and other-room actions are left out'
assert [x['key'] for x in c] == [1, 2]
p = A.prompt(c)
assert p.split('\n')[0] == '1  Cook a hot meal (rice)' and p.split('\n')[1] == '2  Fill a 1 gal jug to carry', p
assert A.choices(acts, 'bedroom', T)[0]['label'] == 'Sleep in your bed', 'no … in the prompt'
assert A.choices(acts, 'attic', T) == [] and A.prompt([]) is None
assert len(A.choices([{'id': i, 'label': i} for i in 'abcdef'], 'x', {'x': list('abcdef')})) == A.MAX
assert A.arg('sleep') == 8 and A.arg('cook') is None
print('home actions ok')
