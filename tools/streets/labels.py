# Building labels: what each building is (house, store, school ...). Rules: tools/streets/LABELS.md
# Pure functions, no file reads. label(b, poi=None, places=(), land=None) -> dict.

TYPES = ['house', 'apartments', 'mobile_home', 'shed', 'farm', 'store', 'restaurant', 'office', 'bank', 'hotel',
         'auto', 'gym', 'school', 'college', 'preschool', 'church', 'hospital', 'clinic', 'fire_station', 'police',
         'library', 'post_office', 'civic', 'industrial', 'warehouse', 'storage', 'parking', 'utility']

# 3D look group (KIND in src/data/streets.js) for each type.
KIND = {'house': 'house', 'mobile_home': 'house', 'apartments': 'apartments', 'hotel': 'apartments',
        'shed': 'shed', 'farm': 'shed', 'utility': 'shed',
        'store': 'commercial', 'restaurant': 'commercial', 'office': 'commercial', 'bank': 'commercial',
        'auto': 'commercial', 'gym': 'commercial', 'storage': 'commercial', 'parking': 'commercial',
        'school': 'school', 'college': 'school', 'preschool': 'school',
        'church': 'civic', 'hospital': 'civic', 'clinic': 'civic', 'fire_station': 'civic', 'police': 'civic',
        'library': 'civic', 'post_office': 'civic', 'civic': 'civic',
        'industrial': 'industrial', 'warehouse': 'industrial'}

# Game place type (src/data/places.js) -> building type.
USE_TYPE = {'supermarket': 'store', 'convenience': 'store', 'gas': 'store', 'pharmacy': 'store', 'hardware': 'store',
            'outdoor': 'store', 'clinic': 'clinic', 'hospital': 'hospital', 'fire': 'fire_station'}

# The building's own tag (class).
CLASS_TYPE = {
    'house': 'house', 'detached': 'house', 'residential': 'house', 'semidetached_house': 'house', 'terrace': 'house',
    'bungalow': 'house', 'stilt_house': 'house', 'houseboat': 'house', 'farm': 'house', 'cabin': 'house',
    'apartments': 'apartments', 'dormitory': 'apartments', 'static_caravan': 'mobile_home',
    'garage': 'shed', 'garages': 'shed', 'carport': 'shed', 'shed': 'shed', 'roof': 'shed', 'shelter': 'shed', 'hut': 'shed',
    'greenhouse': 'farm', 'barn': 'farm', 'silo': 'farm', 'farm_auxiliary': 'farm', 'stable': 'farm', 'cowshed': 'farm',
    'retail': 'store', 'supermarket': 'store', 'kiosk': 'store', 'commercial': 'store', 'office': 'office',
    'hotel': 'hotel', 'motel': 'hotel', 'industrial': 'industrial', 'manufacture': 'industrial', 'hangar': 'industrial',
    'warehouse': 'warehouse', 'storage_tank': 'utility', 'service': 'utility', 'transformer_tower': 'utility',
    'water_tower': 'utility', 'school': 'school', 'kindergarten': 'preschool', 'college': 'college', 'university': 'college',
    'church': 'church', 'chapel': 'church', 'cathedral': 'church', 'mosque': 'church', 'synagogue': 'church',
    'temple': 'church', 'religious': 'church', 'hospital': 'hospital', 'clinic': 'clinic', 'fire_station': 'fire_station',
    'police': 'police', 'library': 'library', 'post_office': 'post_office', 'civic': 'civic', 'public': 'civic',
    'government': 'civic', 'townhall': 'civic', 'community_centre': 'civic', 'train_station': 'civic',
    'transportation': 'civic', 'grandstand': 'civic', 'stadium': 'civic', 'sports_hall': 'gym', 'sports_centre': 'gym',
    'parking': 'parking',
}
SUBTYPE_TYPE = {'residential': 'house', 'outbuilding': 'shed', 'commercial': 'store', 'agricultural': 'farm',
                'industrial': 'industrial', 'education': 'school', 'civic': 'civic', 'religious': 'church',
                'service': 'utility', 'medical': 'clinic', 'transportation': 'civic', 'entertainment': 'civic'}
# Tags that only say "some business": a place inside may say more.
GENERIC = {'commercial', 'retail', 'office', 'industrial', 'civic', 'public', 'service'}

# Place category (Overture taxonomy, most specific first) -> (type, game use). Checked on every level
# of the place's hierarchy, from the most specific level up.
CAT = {
    'gas_station': ('store', 'gas'), 'supermarket': ('store', 'supermarket'), 'grocery_store': ('store', 'supermarket'),
    'convenience_store': ('store', 'convenience'), 'pharmacy': ('store', 'pharmacy'), 'drugstore': ('store', 'pharmacy'),
    'hardware_store': ('store', 'hardware'), 'home_improvement_store': ('store', 'hardware'),
    'hardware_home_and_garden_store': ('store', None), 'sporting_goods_store': ('store', 'outdoor'),
    'outdoor_gear_store': ('store', 'outdoor'), 'hospital': ('hospital', 'hospital'),
    'primary_care_or_general_clinic': ('clinic', 'clinic'), 'urgent_care_clinic': ('clinic', 'clinic'),
    'urgent_care': ('clinic', 'clinic'), 'medical_center': ('clinic', 'clinic'), 'outpatient_care_facility': ('clinic', 'clinic'),
    'fire_station': ('fire_station', 'fire'), 'police_station': ('police', None), 'police': ('police', None),
    'library': ('library', None), 'post_office': ('post_office', None),
    'preschool': ('preschool', None), 'child_care_and_day_care': ('preschool', None), 'kindergarten': ('preschool', None),
    'elementary_school': ('school', None), 'middle_school': ('school', None), 'high_school': ('school', None),
    'school': ('school', None), 'college_or_university': ('college', None), 'college': ('college', None),
    'university': ('college', None), 'specialty_school': ('office', None),
    'apartment': ('apartments', None), 'senior_living_facility': ('apartments', None),
    'bank_or_credit_union': ('bank', None), 'auto_dealer': ('auto', None), 'automotive_service': ('auto', None),
    'car_wash': ('auto', None), 'gym': ('gym', None), 'sport_or_fitness_facility': ('gym', None),
    'storage_facility': ('storage', None), 'manufacturer': ('industrial', None), 'supplier_or_distributor': ('warehouse', None),
    'government_office': ('civic', None), 'civic_organization': ('civic', None), 'social_or_community_service': ('civic', None),
    'lodging': ('hotel', None), 'food_and_drink': ('restaurant', None), 'shopping': ('store', None),
    'education': ('school', None), 'community_and_government': ('civic', None),
    'health_care': ('office', None), 'services_and_business': ('office', None), 'lifestyle_services': ('office', None),
    'arts_and_entertainment': ('civic', None), 'sports_and_recreation': ('gym', None),
}
for k in ('christian_place_of_worship', 'place_of_worship', 'religious_organization', 'church', 'buddhist_place_of_worship',
          'jewish_place_of_worship', 'muslim_place_of_worship', 'hindu_place_of_worship', 'sikh_place_of_worship'):
    CAT[k] = ('church', None)
# Not a building use: skip.
SKIP = {'park', 'historic_site', 'geographic_entities', 'cultural_and_historic', 'atm', 'food_truck_stand', 'travel_and_transportation'}
# Strong types: a home business does not make a house one of these, but these are real.
STRONG = {'school', 'college', 'church', 'hospital', 'fire_station', 'police', 'library', 'post_office'}
# Order to pick from many places in one building: game places first.
RANK = ['hospital', 'fire_station', 'school', 'college', 'church', 'clinic', 'store', 'police', 'library', 'post_office',
        'preschool', 'restaurant', 'bank', 'auto', 'gym', 'hotel', 'apartments', 'storage', 'civic', 'industrial',
        'warehouse', 'office']

LAND = {('education', 'school'): 'school', ('education', 'schoolyard'): 'school', ('education', 'kindergarten'): 'preschool',
        ('education', 'university'): 'college', ('education', 'college'): 'college', ('education', 'education'): 'school',
        ('religious', 'religious'): 'church', ('developed', 'retail'): 'store', ('developed', 'commercial'): 'store',
        ('developed', 'industrial'): 'industrial', ('developed', 'works'): 'industrial', ('medical', 'hospital'): 'hospital',
        ('medical', 'clinic'): 'clinic', ('agriculture', 'farmyard'): 'farm', ('agriculture', 'farmland'): 'farm',
        ('horticulture', 'greenhouse_horticulture'): 'farm', ('horticulture', 'plant_nursery'): 'farm',
        ('residential', 'residential'): 'house', ('military', 'military'): 'civic', ('cemetery', 'cemetery'): 'civic'}
# Smallest building (m2) that the land use type fits; smaller ones there are sheds (or houses on farms).
LAND_MIN = {'school': 300, 'college': 300, 'preschool': 120, 'church': 150, 'store': 120, 'industrial': 150,
            'hospital': 300, 'clinic': 120, 'farm': 300, 'civic': 100, 'house': 45}


def place_type(p):
    """(type, use) of one place dict {cat, hierarchy, conf, status, brand}, or None to skip it."""
    if (p.get('conf') or 0) < 0.5 or p.get('status') in ('permanently_closed',):
        return None
    levels = list(reversed(p.get('hierarchy') or [])) + ([p['cat']] if p.get('cat') else [])
    for lv in levels:
        if lv in SKIP:
            return None
        if lv in CAT:
            return CAT[lv]
    return None


# When one building holds more than one game place (a supermarket with a pharmacy), the first wins.
USE_RANK = ['hospital', 'supermarket', 'hardware', 'outdoor', 'gas', 'pharmacy', 'convenience', 'clinic', 'fire']


def _out(t, use, src, sure, name=None, also=None):
    return {'type': t, 'use': use, 'kind': KIND[t], 'src': src, 'sure': sure, 'name': name, 'also': also}


MIXED = {'restaurant', 'store', 'clinic', 'gym', 'bank', 'auto', 'office', 'storage'}


def label(b, poi=None, places=(), land=None, land_name=None):
    """Label one building (see _label), then fix tall buildings: a tower with a cafe or a dentist in it
    is an office block, and a tall house is an apartment block. Tall = over 15 m or 5 floors or more."""
    r = _label(b, poi, places, land, land_name)
    if (b.get('height') or 0) > 15 or (b.get('floors') or 0) >= 5:
        if r['type'] == 'house':
            r = {**r, 'type': 'apartments', 'kind': KIND['apartments']}
        elif b.get('class') not in ('retail', 'supermarket') and (
                r['type'] in MIXED or (r['type'] in ('school', 'college', 'preschool') and r['src'] in ('place', 'class+place'))):
            # The game place (a kiosk in the lobby) stays in `also`, so the game can still put it there.
            also = sorted(set(([r['use']] if r['use'] else []) + (r['also'] or []))) or None
            r = {**r, 'type': 'office', 'kind': KIND['office'], 'use': None, 'also': also, 'name': b.get('name'),
                 'sure': 'medium' if r['sure'] == 'high' else r['sure']}
    return r


def _label(b, poi, places, land, land_name):
    """Label one building.
    b: {class, subtype, area (m2), name, height (m), floors}; poi: (use, name) or a list of them, from the game place list;
    places: place dicts inside the footprint; land: (subtype, class) of the land use around it, or None;
    land_name: name of that land use area (a school or church name), used for buildings of that type."""
    area = b.get('area') or 0
    if poi:
        pois = sorted([poi] if isinstance(poi, tuple) else poi, key=lambda q: USE_RANK.index(q[0]))
        use, name = pois[0]
        also = sorted({q[0] for q in pois[1:]} - {use}) or None
        return _out(USE_TYPE[use], use, 'poi', 'high', name, also)
    cls, sub = b.get('class'), b.get('subtype')
    # Best place inside, by rank.
    best = None
    for p in places:
        tu = place_type(p)
        if not tu:
            continue
        r = RANK.index(tu[0]) if tu[0] in RANK else len(RANK)
        if tu[1]:
            r -= 0.5  # a game place type wins over the same type without one
        if best is None or r < best[0]:
            best = (r, tu, p)
    if cls in CLASS_TYPE:
        t = CLASS_TYPE[cls]
        big_mixed = area > 3000 and best and best[1][0] in ('restaurant', 'office', 'gym', 'bank', 'auto')  # a cafe in a factory
        if cls in GENERIC and best and not big_mixed and KIND[best[1][0]] in ('commercial', 'civic', 'industrial', 'school'):
            return _out(best[1][0], best[1][1], 'class+place', 'high', best[2].get('name') or b.get('name'))
        if cls in ('retail', 'supermarket') and best and best[1][0] == 'store':
            return _out('store', best[1][1], 'class+place', 'high', best[2].get('name') or b.get('name'))
        if cls == 'commercial' and ((b.get('height') or 0) > 12 or (b.get('floors') or 0) >= 4):
            t = 'office'  # a tall "commercial" building with no shop in it is an office block
        name = b.get('name') or (best[2].get('name') if best and best[1][0] == t else None) or (land_name if land and LAND.get(land) == t else None)
        return _out(t, None, 'class', 'high', name)
    residential_land = land == ('residential', 'residential')
    if best:
        t, use = best[1]
        p = best[2]
        strong = t in STRONG or (t == 'store' and (p.get('brand') or use))
        home = (residential_land or sub == 'residential') and area < 300
        if not home or strong:
            if not (t in ('school', 'college', 'hospital') and area < 80):
                return _out(t, use, 'place', 'medium', p.get('name') or b.get('name'))
    if sub in SUBTYPE_TYPE and sub != 'residential':
        return _out(SUBTYPE_TYPE[sub], None, 'class', 'medium', b.get('name'))
    if land in LAND:
        t = LAND[land]
        if t == 'house':
            if area < 45:
                return _out('shed', None, 'landuse', 'medium')
            return _out('apartments' if area >= 600 else 'house', None, 'landuse', 'medium' if area < 600 else 'low')
        if area >= LAND_MIN.get(t, 0):
            return _out(t, None, 'landuse', 'medium', land_name if t not in ('store', 'industrial', 'farm') else None)
        if t == 'farm' and area >= 60:
            return _out('house', None, 'landuse', 'low')  # farm house
        return _out('shed', None, 'landuse', 'low')
    if sub == 'residential':
        return _out('shed' if area < 45 else 'apartments' if area >= 600 else 'house', None, 'class', 'medium')
    if area < 45:
        return _out('shed', None, 'size', 'low')
    if area < 450:
        return _out('house', None, 'size', 'low')
    return _out('store' if area < 3000 else 'warehouse', None, 'size', 'low')
