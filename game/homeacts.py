"""Home actions by room (QA step 2). Pure Python, no UPBGE: tested by game/test_homeacts.py.

The rules list what the player can do at home (view()['actions']). This module picks the ones
that belong in the room the player stands in (game/interiors/home_actions.json) and makes the
prompt. game/main.py does action number N on key N with LL.act('action', id, arg)."""
import json
import os

FILE = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'interiors', 'home_actions.json')
MAX = 4                 # keys 1-4
ARGS = {'sleep': 8}     # hours for sleep (the web game asks; here a full night)


def load(path=FILE):
    """{room label: [action ids]} from the data file."""
    with open(path, encoding='utf8') as f:
        return {k: v for k, v in json.load(f).items() if not k.startswith('_')}


def choices(actions, room, table):
    """[{'key', 'id', 'label', 'note'}] of the enabled rules actions for this room, in table order."""
    by_id = {a['id']: a for a in actions if not a.get('disabled')}
    out = []
    for aid in table.get(room, []):
        a = by_id.get(aid)
        if a and len(out) < MAX:
            out.append({'key': len(out) + 1, 'id': aid, 'label': a['label'].rstrip('…').rstrip('.'),
                        'note': a.get('note') or ''})
    return out


def prompt(ch):
    """One line for each choice ('1  Cook a hot meal (rice)'), or None."""
    if not ch:
        return None
    return '\n'.join('%d  %s%s' % (c['key'], c['label'], ' (%s)' % c['note'] if c['note'] else '') for c in ch)


def arg(aid):
    """Extra argument for LL.act('action', id, arg), or None."""
    return ARGS.get(aid)
