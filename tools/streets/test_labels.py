# Tests for the building label rules (tools/streets/LABELS.md). Run: python tools/streets/test_labels.py
import os, sys, unittest
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from labels import label, KIND, TYPES

RES = ('residential', 'residential')
def place(cat, hier=(), conf=0.9, brand=None, name='X', status='open'):
    return {'cat': cat, 'hierarchy': list(hier), 'conf': conf, 'brand': brand, 'name': name, 'status': status}

class Labels(unittest.TestCase):
    def test_every_type_has_a_look(self):
        for t in TYPES: self.assertIn(t, KIND)

    def test_game_place_wins(self):
        r = label({'class': 'house', 'area': 200}, poi=('gas', 'Shell'))
        self.assertEqual((r['type'], r['use'], r['src'], r['sure']), ('store', 'gas', 'poi', 'high'))

    def test_supermarket_with_pharmacy_inside(self):
        r = label({'class': 'retail', 'area': 5000}, poi=[('pharmacy', 'Safeway Pharmacy'), ('supermarket', 'Safeway')])
        self.assertEqual((r['use'], r['name'], r['also']), ('supermarket', 'Safeway', ['pharmacy']))

    def test_tagged_house_stays_house_with_home_business(self):
        r = label({'class': 'detached', 'area': 180}, places=[place('real_estate_service', ['services_and_business', 'real_estate_service'])], land=RES)
        self.assertEqual(r['type'], 'house')

    def test_untagged_home_business_stays_house(self):
        r = label({'area': 160}, places=[place('home_service', ['services_and_business', 'home_service'])], land=RES)
        self.assertEqual((r['type'], r['src']), ('house', 'landuse'))

    def test_home_daycare_stays_house(self):
        r = label({'area': 170}, places=[place('preschool', ['education', 'preschool'])], land=RES)
        self.assertEqual(r['type'], 'house')

    def test_church_in_houses_is_church(self):
        r = label({'area': 260}, places=[place('christian_place_of_worship', ['religious_organization', 'christian_place_of_worship'])], land=RES)
        self.assertEqual(r['type'], 'church')

    def test_brand_supermarket(self):
        r = label({'area': 4000}, places=[place('supermarket', ['shopping', 'food_and_beverage_store', 'grocery_store', 'supermarket'], brand='Safeway')], land=('developed', 'retail'))
        self.assertEqual((r['type'], r['use'], r['src']), ('store', 'supermarket', 'place'))

    def test_generic_commercial_tag_refined_by_place(self):
        r = label({'class': 'commercial', 'area': 900}, places=[place('pharmacy', ['health_care', 'pharmacy'])])
        self.assertEqual((r['type'], r['use'], r['src']), ('store', 'pharmacy', 'class+place'))

    def test_strip_mall_game_store_wins_over_restaurant(self):
        r = label({'class': 'retail', 'area': 1500}, places=[place('restaurant', ['food_and_drink', 'restaurant']), place('convenience_store', ['shopping', 'convenience_store'])])
        self.assertEqual((r['type'], r['use']), ('store', 'convenience'))

    def test_low_confidence_and_closed_places_ignored(self):
        r = label({'area': 900}, places=[place('hospital', ['health_care', 'hospital'], conf=0.3), place('school', ['education', 'school'], status='permanently_closed')])
        self.assertEqual(r['src'], 'size')

    def test_school_ground(self):
        self.assertEqual(label({'area': 5000}, land=('education', 'school'))['type'], 'school')
        self.assertEqual(label({'area': 30}, land=('education', 'school'))['type'], 'shed')

    def test_mattress_store_is_not_hardware(self):
        r = label({'area': 400}, places=[place('mattress_store', ['shopping', 'hardware_home_and_garden_store', 'home_goods_store', 'mattress_store'])], land=('developed', 'retail'))
        self.assertEqual((r['type'], r['use']), ('store', None))

    def test_cafe_in_a_factory(self):
        r = label({'class': 'commercial', 'area': 11000}, places=[place('cafe', ['food_and_drink', 'cafe'])])
        self.assertEqual(r['type'], 'store')

    def test_school_name_from_grounds(self):
        r = label({'area': 6000}, land=('education', 'school'), land_name='Aloha High School')
        self.assertEqual((r['type'], r['name']), ('school', 'Aloha High School'))

    def test_tagged_school_gets_its_name(self):
        r = label({'class': 'school', 'area': 20000}, places=[place('high_school', ['education', 'school', 'high_school'], name='Aloha High School')])
        self.assertEqual((r['type'], r['name']), ('school', 'Aloha High School'))

    def test_tall_commercial_is_office(self):
        self.assertEqual(label({'class': 'commercial', 'area': 1500, 'height': 60})['type'], 'office')
        self.assertEqual(label({'class': 'commercial', 'area': 1500, 'height': 6})['type'], 'store')

    def test_tower_with_a_cafe_is_office(self):
        r = label({'class': 'office', 'area': 2000, 'height': 80}, places=[place('cafe', ['food_and_drink', 'cafe'])])
        self.assertEqual(r['type'], 'office')
        r = label({'area': 900, 'floors': 12}, places=[place('dental_clinic', ['health_care', 'dental_clinic'])], land=('developed', 'commercial'))
        self.assertEqual(r['type'], 'office')

    def test_tall_house_is_apartments(self):
        self.assertEqual(label({'class': 'residential', 'area': 800, 'height': 40})['type'], 'apartments')

    def test_tall_hospital_and_game_store_stay(self):
        self.assertEqual(label({'area': 9000, 'height': 40}, places=[place('hospital', ['health_care', 'hospital'])])['type'], 'hospital')
        self.assertEqual(label({'class': 'retail', 'area': 900, 'height': 40}, poi=('pharmacy', 'Walgreens'))['use'], 'pharmacy')

    def test_kiosk_in_a_tower_keeps_the_tower_an_office(self):
        r = label({'class': 'office', 'area': 2500, 'height': 160}, poi=('convenience', 'Tower Sundries'))
        self.assertEqual((r['type'], r['use'], r['also']), ('office', None, ['convenience']))
        r = label({'class': 'office', 'area': 2500, 'height': 110}, places=[place('specialty_school', ['education', 'school'])])
        self.assertEqual(r['type'], 'office')

    def test_untagged_sizes(self):
        self.assertEqual(label({'area': 30})['type'], 'shed')
        self.assertEqual(label({'area': 150})['type'], 'house')
        self.assertEqual(label({'area': 1200})['type'], 'store')
        self.assertEqual(label({'area': 9000})['type'], 'warehouse')
        self.assertEqual(label({'area': 900}, land=RES)['type'], 'apartments')

    def test_farm(self):
        self.assertEqual(label({'area': 800}, land=('agriculture', 'farmyard'))['type'], 'farm')
        self.assertEqual(label({'area': 150}, land=('agriculture', 'farmyard'))['type'], 'house')

    def test_subtype_used_when_no_class(self):
        self.assertEqual(label({'subtype': 'education', 'area': 2000})['type'], 'school')
        self.assertEqual(label({'subtype': 'religious', 'area': 400})['type'], 'church')

if __name__ == '__main__':
    unittest.main()
