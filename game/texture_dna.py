"""Texture DNA for house exteriors (design/yards-and-exteriors.md). Pure Python, no bpy or bge.
Tested by game/test_texture_dna.py; used by game/build_exterior.py (Blender materials).

Input is a small part of the house's Architectural DNA (the "Fill buildings" thread writes the
full file, game/interiors/dna/<id>.json). Any field it leaves out is picked here from the era
rules in art/textures/dna-materials.json, with the reason written down. Same input, same output.

    house = {'id': 'b:01d9d57fc1db', 'year': 1976, 'condition': 0.4,
             'walls': {'primary': 'siding_t111', 'accent': 'brick_veneer'},  # optional
             'roof': {'material': 'roof_comp'},                               # optional
             'renovations': [{'year': 1998, 'what': 'reside', 'material': 'siding_lap_vinyl'}],
             'north_faces': [1, 3],     # optional: footprint edges facing north (moss side)
             'avoid_colors': ['#97a585']}  # optional: body colours of the nearest neighbours
    texture_dna(house, months=0) -> {'seed', 'palette', 'colors', 'surfaces': {...}, 'why': {...}}

Buildings that are not houses (place-dna/1, design/nonhouse-exteriors.md) add 'use' (shop, office,
school, civic, portable) and 'roof_shape' ('flat' or 'pitched'; build_exterior.apply fills both from
the DNA). Their walls and roof come from 'era_rules_kind', their paint from 'palettes_kind', and they
get two more surfaces: 'sign' (blank sign band) and 'awning'. Houses do not change.
"""
import hashlib
import json
import os
import random

HERE = os.path.dirname(os.path.abspath(__file__))
CONTRACT = os.path.join(HERE, '..', 'art', 'textures', 'dna-materials.json')
GAME_YEAR = 2026
SURFACES = ('wall_primary', 'wall_accent', 'roof', 'trim', 'door', 'garage_door', 'foundation', 'porch', 'chimney',
            'sign', 'awning')  # sign and awning: only buildings that are not houses
FLAT_BY_DEFAULT = ('shop', 'office', 'school')  # roof shape when the DNA does not say
PORCH_CONCRETE_FROM = 1940  # concrete stoops from the 1940s; older porches are painted wood
PORCH_PAINT = '#6f726c'      # grey porch-floor paint

_contract = None


def contract():
    global _contract
    if _contract is None:
        with open(CONTRACT, encoding='utf8') as f:
            _contract = json.load(f)
    return _contract


def seed_of(*parts):
    """Stable 32-bit seed from text parts (same on every machine and every run)."""
    h = hashlib.sha256('|'.join(str(p) for p in parts).encode('utf8')).hexdigest()
    return int(h[:8], 16)


def weighted(rnd, weights):
    """Pick a key from {key: weight}; sorted, so the pick does not depend on dict order."""
    items = sorted((k, w) for k, w in weights.items() if w > 0)
    t = rnd.uniform(0, sum(w for _, w in items))
    for k, w in items:
        t -= w
        if t <= 0:
            return k
    return items[-1][0]


def era_rule(year):
    for r in contract()['era_rules']:
        if r['from'] <= year <= r['to']:
            return r
    return contract()['era_rules'][0 if year < 1900 else -1]


def use_of(house):
    """'shop', 'office', 'school', 'civic' or 'portable' for a building that is not a house; else None."""
    u = house.get('use')
    return u if u != 'about' and u in contract().get('era_rules_kind', {}) else None


def era_rule_kind(use, year):
    """Walls and roof weights for a building that is not a house. A string entry names another use."""
    rules = contract()['era_rules_kind'][use]
    while isinstance(rules, str):
        rules = contract()['era_rules_kind'][rules]
    for r in rules:
        if r['from'] <= year <= r['to']:
            return r
    return rules[0 if year < rules[0]['from'] else -1]


def palette_kind(use):
    """(name, palette) from 'palettes_kind' for a use."""
    for name, p in sorted(contract()['palettes_kind'].items()):
        if isinstance(p, dict) and use in p.get('for', ()):
            return name, p
    raise KeyError(use)


def roof_is_flat(roof):
    """True for a flat roof (behind a parapet) in a DNA 'exterior.roof' block."""
    t = str(roof.get('type', '')).lower()
    return 'flat' in t or 'parapet' in t or float(roof.get('pitch_deg', 30)) < 5


def palette_for(year, wall_key):
    """Paint family: stained woods use 'stain' half the time; else the era's family."""
    pals = contract()['palettes']
    fams = [k for k, p in sorted(pals.items()) if p['era'][0] <= year <= p['era'][1] and 'for' not in p]
    return fams, ('stain' if wall_key in pals['stain']['for'] else None)


def hex_rgb(h):
    h = h.lstrip('#')
    return tuple(int(h[i:i + 2], 16) / 255.0 for i in (0, 2, 4))


def weather_rgb(rgb, w):
    """Paint weathering: darker and greyer with w (0 new .. 1 bad). Contract 'weathering'."""
    wc = contract()['weathering']
    r, g, b = rgb
    grey = (r + g + b) / 3
    k = 1 - wc['paint_desat'] * w
    r, g, b = (grey + (c - grey) * k for c in (r, g, b))
    d = 1 - wc['paint_dark'] * w
    return (round(r * d, 4), round(g * d, 4), round(b * d, 4))


def surface(key, rnd, weathering, dirt, moss, exposure, tint=None, rough_var=.08):
    """One surface's Texture DNA (the texture spec's section 8 fields). tint is sRGB 0..1."""
    m = contract()['materials'][key]
    sets = [m['set']] + list(m.get('alts', []))
    return {
        'material': key, 'category': m['cat'],
        'set': m['set'] if rnd.random() < .7 or len(sets) == 1 else rnd.choice(sets[1:]),
        'tint': tint if m.get('tint') else None,
        'color_var': round(rnd.uniform(.02, .06), 3),
        'rough_var': round(rough_var, 3),
        'normal_strength': round(rnd.uniform(.8, 1.0) * (1 - .2 * weathering), 3),
        'tile_m': m['tile_m'],
        'rotation': m.get('rotate', 0),
        'uv_offset': [round(rnd.random(), 3), round(rnd.random(), 3)],
        'metal': m.get('metal', 0), 'rough_min': m.get('rough_min', 0),
        'weathering': round(weathering, 3), 'dirt': round(dirt, 3), 'moss': round(moss, 3),
        'exposure': exposure,
    }


def texture_dna(house, months=0):
    """Texture DNA for one house. months = months survived after the collapse (adds moss, dirt)."""
    use = use_of(house)
    if use:
        return texture_dna_kind(house, months, use)
    hid = house['id']
    rnd = random.Random(seed_of('texture', hid))
    year = int(house.get('year', 1978))
    rule = era_rule(year)
    why = {}
    walls = dict(house.get('walls') or {})
    if not walls.get('primary'):
        walls['primary'] = weighted(rnd, rule['walls'])
        why['wall_primary'] = f"{rule['from']}-{rule['to']} era weights"
    else:
        why['wall_primary'] = 'from house DNA'
    for rv in sorted(house.get('renovations', []), key=lambda r: r['year']):
        if rv.get('what') == 'reside' and rv.get('material'):
            walls['primary'] = rv['material']
            why['wall_primary'] = f"re-sided in {rv['year']}"
    roof_key = (house.get('roof') or {}).get('material') or weighted(rnd, rule['roof'])
    why.setdefault('roof', 'from house DNA' if (house.get('roof') or {}).get('material') else 'era weights')
    # Last new roof: from renovations, else every 18-28 years since it was built.
    reroofs = [r['year'] for r in house.get('renovations', []) if r.get('what') == 'reroof']
    lo, hi = contract()['renovation']['reroof_every_years']
    last_roof = max(reroofs) if reroofs else year
    while not reroofs and last_roof + hi < GAME_YEAR:
        last_roof += rnd.randint(lo, hi)
    roof_age = max(0, GAME_YEAR - last_roof)

    cond = float(house.get('condition', .3))  # 0 kept up .. 1 run down (before the collapse)
    collapse = min(1.0, months / 24.0)          # two years with no care = fully weathered
    paint_w = min(1.0, cond * .8 + collapse * .5)
    roof_w = min(1.0, roof_age / 30.0 + collapse * .3)

    fams, stain = palette_for(year, walls['primary'])
    fam = stain or (rnd.choice(fams) if fams else 'natural90')
    pal = contract()['palettes'][fam]
    avoid = set(c.lower() for c in house.get('avoid_colors', []))
    body_choices = [c for c in pal['body'] if c.lower() not in avoid] or pal['body']
    body = rnd.choice(body_choices)
    trim = rnd.choice(pal['trim'])
    door = rnd.choice(pal['door'])
    roof_col = (house.get('roof') or {}).get('colour') or rnd.choice(contract()['roof_colors'].get(roof_key, ['#4c4e52']))
    why['colors'] = f"family {fam} ({year})" + (', avoids neighbour colours' if avoid else '')

    # north_faces may be footprint edge numbers (house DNA) or side names; the shader finds
    # north-facing roof slopes from the normal, so edge numbers mean 'north'.
    shade_sides = [f for f in house.get('north_faces', []) if isinstance(f, str)]
    moss = min(1.0, (.15 if roof_age > 12 else 0) + contract()['weathering']['moss_per_month'] * months)
    dirt = min(1.0, .1 + .5 * cond + .3 * collapse)
    surf = {}
    surf['wall_primary'] = surface(walls['primary'], rnd, paint_w, dirt, 0, 'walls',
                                   weather_rgb(hex_rgb(body), paint_w))
    if walls.get('accent') or walls.get('secondary'):
        k = walls.get('accent') or walls.get('secondary')
        surf['wall_accent'] = surface(k, rnd, paint_w, dirt, 0, 'walls', weather_rgb(hex_rgb(body), paint_w))
    surf['roof'] = surface(roof_key, rnd, roof_w, 0, moss, 'roof', weather_rgb(hex_rgb(roof_col), roof_w * .6))
    surf['roof']['moss_sides'] = shade_sides or ['north']
    surf['trim'] = surface('trim_paint', rnd, paint_w, dirt * .5, 0, 'walls', weather_rgb(hex_rgb(trim), paint_w))
    surf['door'] = surface('door_wood', rnd, paint_w * .7, dirt * .3, 0, 'covered', weather_rgb(hex_rgb(door), paint_w * .7))
    surf['garage_door'] = surface('garage_door', rnd, paint_w, dirt, 0, 'walls', weather_rgb(hex_rgb(trim), paint_w))
    surf['foundation'] = surface('concrete_found', rnd, min(1, cond + collapse * .3), min(1, dirt + .2), moss * .5, 'ground')
    # Drawn last, so the surfaces above keep their seeded values (design/yards-and-exteriors.md 6.1).
    if year < PORCH_CONCRETE_FROM:  # older houses: painted wood porch deck
        surf['porch'] = surface('trim_paint', rnd, paint_w, min(1, dirt + .2), moss * .5, 'ground',
                                weather_rgb(hex_rgb(PORCH_PAINT), paint_w))
    else:
        surf['porch'] = surface('concrete_sidewalk', rnd, min(1, cond + collapse * .3), min(1, dirt + .2), moss * .5, 'ground')
    surf['chimney'] = surface('brick_veneer', rnd, roof_w, dirt * .5, moss * .5, 'walls')
    return {'id': hid, 'seed': seed_of('texture', hid), 'year': year, 'palette': fam,
            'colors': {'body': body, 'trim': trim, 'door': door, 'roof': roof_col},
            'roof_age': roof_age, 'months': months, 'surfaces': surf, 'why': why}


def texture_dna_kind(house, months, use):
    """Texture DNA for a building that is not a house (design/nonhouse-exteriors.md 1).
    Same fields as texture_dna, plus 'use', and the surfaces 'sign' and 'awning'."""
    hid = house['id']
    rnd = random.Random(seed_of('texture', hid))
    year = int(house.get('year', 1978))
    rule = era_rule_kind(use, year)
    why = {'use': use}
    walls = dict(house.get('walls') or {})
    if walls.get('primary'):
        why['wall_primary'] = 'from DNA'
    else:
        walls['primary'] = weighted(rnd, rule['walls'])
        why['wall_primary'] = f"{use} {rule['from']}-{rule['to']} weights"
    for rv in sorted(house.get('renovations', []), key=lambda r: r['year']):
        if rv.get('what') == 'reside' and rv.get('material'):
            walls['primary'] = rv['material']
            why['wall_primary'] = f"re-sided in {rv['year']}"
    shape = house.get('roof_shape') or ('flat' if use in FLAT_BY_DEFAULT else 'pitched')
    # Last new roof: from renovations, else every 18-28 years since it was built.
    reroofs = [r['year'] for r in house.get('renovations', []) if r.get('what') == 'reroof']
    lo, hi = contract()['renovation']['reroof_every_years']
    last_roof = max(reroofs) if reroofs else year
    while not reroofs and last_roof + hi < GAME_YEAR:
        last_roof += rnd.randint(lo, hi)
    roof_age = max(0, GAME_YEAR - last_roof)
    given = (house.get('roof') or {}).get('material')
    if given:
        roof_key = given
        why['roof'] = 'from DNA'
    elif shape == 'flat':  # a flat roof is replaced, often with a newer membrane: rule of the last new roof
        r2 = era_rule_kind(use, last_roof)
        roof_key = weighted(rnd, r2['roof_flat'])
        why['roof'] = f"flat roof, last new roof {last_roof}"
    else:
        roof_key = weighted(rnd, rule['roof_pitched'])
        why['roof'] = f"pitched roof, {rule['from']}-{rule['to']} weights"

    cond = float(house.get('condition', .3))
    collapse = min(1.0, months / 24.0)
    paint_w = min(1.0, cond * .8 + collapse * .5)
    roof_w = min(1.0, roof_age / 30.0 + collapse * .3)

    fam, pal = palette_kind(use)
    avoid = set(c.lower() for c in house.get('avoid_colors', []))
    body = rnd.choice([c for c in pal['body'] if c.lower() not in avoid] or pal['body'])
    block = rnd.choice(pal['block'])
    trim = rnd.choice(pal['trim'])
    door = rnd.choice(pal['door'])
    sign = rnd.choice(pal['sign'])
    awning = rnd.choice(pal['awning'])
    rollup = rnd.choice(pal['rollup'])
    roof_col = (house.get('roof') or {}).get('colour') or rnd.choice(contract()['roof_colors'].get(roof_key, ['#4c4e52']))
    why['colors'] = f"family {fam} ({use})" + (', avoids neighbour colours' if avoid else '')

    shade_sides = [f for f in house.get('north_faces', []) if isinstance(f, str)]
    moss = min(1.0, (.15 if roof_age > 12 else 0) + contract()['weathering']['moss_per_month'] * months)
    dirt = min(1.0, .1 + .5 * cond + .3 * collapse)
    store = use in ('shop', 'office')
    wood = walls['primary'].startswith('siding')
    wall_col = block if walls['primary'] in ('cmu_split', 'cmu_block') else body
    alu_w = paint_w * .4  # anodised aluminium fades much less than paint
    surf = {}
    surf['wall_primary'] = surface(walls['primary'], rnd, paint_w, dirt, 0, 'walls', weather_rgb(hex_rgb(wall_col), paint_w))
    if walls.get('accent') or walls.get('secondary'):
        k = walls.get('accent') or walls.get('secondary')
        col = block if k in ('cmu_split', 'cmu_block') else body
        surf['wall_accent'] = surface(k, rnd, paint_w, dirt, 0, 'walls', weather_rgb(hex_rgb(col), paint_w))
    surf['roof'] = surface(roof_key, rnd, roof_w, 0, moss, 'roof', weather_rgb(hex_rgb(roof_col), roof_w * .6))
    surf['roof']['moss_sides'] = shade_sides or ['north']
    if wood:  # wood-sided civic buildings and portables: painted wood trim
        surf['trim'] = surface('trim_paint', rnd, paint_w, dirt * .5, 0, 'walls', weather_rgb(hex_rgb(trim), paint_w))
    else:     # storefront frames, mullions and parapet caps
        surf['trim'] = surface('alu_anodized', rnd, alu_w, dirt * .5, 0, 'walls', weather_rgb(hex_rgb(trim), alu_w))
    if store:  # storefront door: aluminium frame round the glass
        surf['door'] = surface('alu_anodized', rnd, alu_w, dirt * .3, 0, 'covered', weather_rgb(hex_rgb(trim), alu_w))
    else:      # painted hollow metal door
        surf['door'] = surface('door_metal', rnd, paint_w * .7, dirt * .3, 0, 'covered', weather_rgb(hex_rgb(door), paint_w * .7))
    surf['garage_door'] = surface('rollup_door', rnd, paint_w, dirt, 0, 'walls', weather_rgb(hex_rgb(rollup), paint_w))
    surf['foundation'] = surface('concrete_found', rnd, min(1, cond + collapse * .3), min(1, dirt + .2), moss * .5, 'ground')
    if use == 'portable':  # wood ramp and landing
        surf['porch'] = surface('trim_paint', rnd, paint_w, min(1, dirt + .2), moss * .5, 'ground',
                                weather_rgb(hex_rgb(PORCH_PAINT), paint_w))
    else:
        surf['porch'] = surface('concrete_sidewalk', rnd, min(1, cond + collapse * .3), min(1, dirt + .2), moss * .5, 'ground')
    surf['chimney'] = surface('brick_veneer', rnd, roof_w, dirt * .5, moss * .5, 'walls')
    surf['sign'] = surface('sign_panel', rnd, paint_w, dirt * .5, 0, 'walls', weather_rgb(hex_rgb(sign), paint_w))
    fabric = store and rnd.random() < .5
    aw_w = min(1.0, paint_w * 1.3) if fabric else roof_w  # canvas fades and stains fast
    surf['awning'] = surface('awning_canvas' if fabric else 'roof_standing_seam', rnd, aw_w, dirt * .5, moss * .3,
                             'roof', weather_rgb(hex_rgb(awning), aw_w))
    return {'id': hid, 'seed': seed_of('texture', hid), 'year': year, 'use': use, 'palette': fam,
            'colors': {'body': body, 'block': block, 'trim': trim, 'door': door, 'roof': roof_col,
                       'sign': sign, 'awning': awning, 'rollup': rollup},
            'roof_shape': shape, 'roof_age': roof_age, 'months': months, 'surfaces': surf, 'why': why}
