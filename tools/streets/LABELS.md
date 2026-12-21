# Building labels (15-mile area)

Adam (2026-12-16): "download all the street data, topographical data, and items like that, so we
can start building out those areas. Make sure we label buildings correctly so they're built right,
such as a store is a store, a house is a house."

Every building gets one label. A label has these fields:

| Field | Meaning |
|---|---|
| `type` | What the building is (list below). |
| `use` | The game place type (`src/data/places.js`) if the building is one: supermarket, convenience, gas, pharmacy, clinic, hospital, hardware, outdoor, fire. Else empty. |
| `kind` | The 3D look group the street builder uses (`KIND` in `src/data/streets.js`): house, shed, commercial, apartments, school, civic, industrial. |
| `name` | Name of the place in it, if known. |
| `src` | Where the label comes from: `poi` (OpenStreetMap game place list), `class` (the building's own map tag), `place` (a business or service inside it), `landuse` (the land around it), `size` (a guess from size). |
| `sure` | `high`, `medium` or `low`. |

## Types
house, apartments, mobile_home, shed (garage, carport, shed, roof, shelter), farm (barn,
greenhouse, silo), store, restaurant, office, bank, hotel, auto (car dealer, car repair, car
wash), gym, school, college, preschool, church, hospital, clinic, fire_station, police, library,
post_office, civic (government, community), industrial, warehouse, storage (self storage),
parking (parking garage), utility (tank, pump house, substation).

## Rules, first match wins
1. **poi**: a place from the game place list (`map-data/poi-15mi-97078.csv`) is inside the
   building, or the building is the nearest building within 40 m of it. Sure: high.
2. **class**: the building's own tag (`class`, then `subtype`), for example `detached` = house,
   `retail` = store, `school` = school. Sure: high.
3. **place**: a business or service inside the footprint (Overture places, confidence 0.5 or more,
   not closed). Its category gives the type. A home business does not make a house a store: in
   land marked residential, a building under 300 m2 stays a house unless the place is a strong
   type (store with a brand, school, church, gas station, fire station, hospital). Sure: medium.
4. **landuse**: the land use area around the building (school grounds = school, religious =
   church, retail or commercial = store, industrial = industrial, farm = farm, residential = house
   or apartments by size). Sure: medium if the building is big enough for that use, else low.
5. **size**: under 45 m2 = shed, under 450 m2 = house, else store or warehouse. Sure: low.

6. **tall buildings** (over 15 m or 5 floors or more), after the rules above: a house becomes
   apartments; a store, restaurant, clinic, gym, bank, car shop or office from a business inside
   becomes an office block (a tower with a cafe on the ground floor), unless it is tagged `retail`.
   A game place in a tower (a kiosk in the lobby) moves to `also`, so the tower stays an office
   block and the game can still put the kiosk in it. A school from a business inside a tower
   (a test centre) is an office block too. A building tagged `commercial` with no shop in it is an office block at
   over 12 m or 4 floors or more (a lower bar on purpose: it is not a home, and a shop building
   with no shop is seldom over 3 floors).

The rules are in `tools/streets/labels.py`, with tests in `tools/streets/test_labels.py`.
The check report (`labels-report.json`) gives counts by type and source, and checks that every
place in the game place list is on a building with the right `use`.
