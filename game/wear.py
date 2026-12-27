"""How much wear each thing gets (design/wear-rules.md). Pure Python, no bpy or bge.
Data: game/wear_rules.json. Tests: game/test_wear.py. Wear: 0 = new, 1 = ruined. Same input, same wear."""
import hashlib
import json
import os

HERE = os.path.dirname(os.path.abspath(__file__))
_rules = None


def rules():
    """The table game/wear_rules.json."""
    global _rules
    if _rules is None:
        with open(os.path.join(HERE, 'wear_rules.json'), encoding='utf8') as f:
            _rules = json.load(f)
    return _rules


def roll(key):
    """A stable number from -1 to 1 for a text key."""
    return int(hashlib.sha256(('wear|%s' % key).encode('utf8')).hexdigest()[:8], 16) / 0xffffffff * 2 - 1


def wear(asset, key, condition=0.3, place='dry', months=0, shop=False):
    """Wear of one thing. asset: 'items/pry_bar'. key: its own id (sets its luck). condition: of the
    building, 0 kept up to 1 run down. place: see place_of. months: since the collapse.
    shop: True for a thing on sale."""
    r = rules()
    mat, use = r['assets'][asset]
    if shop and use != 'junk':
        use = 'sealed'
    m, u = r['materials'][mat], r['uses'][use]
    care = r['care']['least'] + r['care']['slope'] * condition
    start = max(0.0, u['start'] * care + u['luck'] * roll('%s|%s' % (asset, key)))
    return round(min(start + months * m['month'] * r['places'][place], m['cap'], u['cap']), 3)


def place_of(where, condition=0.3):
    """Place for the rules. where: 'box' (closed container), 'yard', 'garage' or 'room'."""
    if where in ('box', 'yard'):
        return {'box': 'closed', 'yard': 'outside'}[where]
    return 'damp' if where == 'garage' or condition >= rules()['damp_from'] else 'dry'


def placed(asset, key, room, condition=0.3, shop=False):
    """Wear at the start of the game of a model that stands in a room (room name, or None).
    0 for a model that has no row in the table."""
    r = rules()
    if asset not in r['assets']:
        return 0.0
    where = 'garage' if 'garage' in (room or '') else 'room'
    return wear(asset, key, condition, place_of(where, condition), r['start_months'], shop)


def building(weathering):
    """Wear of painted metal on a building from the 'weathering' of its Texture DNA surface."""
    return round(rules()['building_metal'] * weathering, 3)


def mark(asset):
    """'rust' or 'dirt': the marks that this asset gets."""
    return rules()['materials'][rules()['assets'][asset][0]]['mark']


def level(w):
    """'clean', 'light', 'medium' or 'heavy'."""
    return [name for name, least in rules()['levels'] if w >= least][-1]


def cover(w):
    """Part of the surface that the marks cover, 0 to 1 (wear_look.py has the same sum in its nodes)."""
    c = rules()['cover']
    return c['most'] * max(0.0, (w - c['from']) / (1 - c['from'])) ** c['power']
