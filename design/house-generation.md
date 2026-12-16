# Plan: procedural houses with Architectural DNA

Adam (2026-12-16): "Advanced procedural house generation system" (full text in the project
thread "Fill buildings with assets from home outward"). Goal: every house has its own believable
identity. No randomness without a reason. Thousands of houses, no visible repeats.

This plan maps Adam's 22 sections to our game and splits the work between threads.

## What we have, and what is real

We are not inventing a city. We have real data for every building (Overture/OpenStreetMap,
ODbL), and we use it first. Randomness only fills what the data does not say.

| From the data (real) | Field | Used for |
|---|---|---|
| Footprint polygon and its turned box (width, depth, angle) | streets cell `b` record | size, shape (rectangle, L, T...), room plan |
| Height (80 % of buildings), floors (3 %) | `height`, `num_floors` | stories |
| Roof shape and material (1 %) | `roof_shape`, `roof_material` | roof when known |
| Building type (house, shed, apartments, mobile home...) | labelled 15-mile data (white-box thread) | which generator runs |
| Street, street pattern, neighbours | streets cells | neighbourhood, era |
| Ground height | lidar terrain | slope, stepped foundation |

Not in our data: **year built**. Washington County tax lots have it (`YEARBUILT`), but the
county server is not on this session's network allow list. Until then, the era comes from the
neighbourhood (street pattern, lot size, footprint sizes). See "Questions for Adam".

## The DNA levels (sections 2, 3, 15)

All DNA is made by code from a seed (`hash(level + id)`), so the same house is the same every
time. Nothing is saved in the player's save file except what the rules need (see Phase 2).

1. **World DNA** (one, data file `src/data/housegen.js`): Portland metro, marine west coast
   climate (wet winters, little snow, about 1,000 mm rain): steep enough roofs, gutters,
   crawl spaces, wood and fibre-cement siding common. Style weights by era for the region.
2. **Neighbourhood DNA** (one per development): houses on the same street run and block form one
   development. Era from the street pattern (grid = older, curving streets and cul-de-sacs =
   1960s to 1990s subdivisions, Aloha is mostly these), lot sizes and footprint sizes. Gives the
   style mix (for example 45 % ranch, 25 % split-level, 15 % two-storey, 10 % remodelled,
   5 % outliers; configurable), materials, garage rate, renovation rate.
3. **Property DNA**: lot, slope from the terrain, which side faces the street, driveway side.
4. **Architectural DNA**: style, era, size class, footprint shape (from the real polygon),
   stories, roof, symmetry, materials, colour family, windows, entrance, garage, porch,
   decoration level, renovation history, condition, landscaping.
5. **Detail DNA**: door, trim, porch details, fixtures, weathering.

Every choice records its reason (for example `garage: attached, reason: "1970s subdivision,
footprint has a 6 x 6 m wing on the driveway side"`), so QA can read why a house is the way it is.

## Interior floor plans (sections 4, 10)

The plan fills the **real footprint** (its turned box, and the wings of L and T shapes), not a
fixed 10 x 14.8 m box.

- Size class from floor area: small (under 1,000 ft²: 1 to 2 bedrooms), medium (1,000 to 2,500:
  2 to 4), large (2,500 to 5,000: 3 to 6). Stories from height.
- Rooms by size and era: kitchen, living room, dining room, bedrooms, bathrooms, laundry,
  hallways, closets, garage, office, family room, utility, storage, mudroom.
- Plan types by style: ranch (one long hall, garage at one end), split-level (half floors),
  two-storey (bedrooms up, stairs), bungalow (rooms off a central living room), L-wing.
- Plumbing groups: kitchen, bathrooms and laundry share walls where they can.
- Windows only on outside walls; bedrooms always get one; bathrooms small and high.
- The front door is where the real street door is (`doors.json`).

## Checks (sections 16, 17, 19)

- **Validation, every house:** every room reachable from the front door (door graph search);
  no part outside the footprint; no overlaps; doors do not open into walls; stairs join
  floors; every bedroom has a window; furniture keeps the door gaps clear (the same checks as
  `game/test_interiors.py`). A house that fails is repaired or made again; it is never skipped.
- **Variation score:** Adam's weights (silhouette and footprint 25 %, roof 20 %, windows and
  doors 15 %, details 15 %, materials 10 %, proportions 10 %, colours 5 %) against the 10 to 20
  nearest houses. Above 85 %: make the most repeated parts again (footprint use, roof, front
  first), up to a set number of tries, inside the neighbourhood limits. Planned subdivisions
  may repeat on purpose (configurable exception).
- **Variety memory:** `game/interiors/variety.json` keeps the signature of every house (footprint,
  roof, materials, colours, windows, entrance, garage) and the counts of each combination, so
  common designs become less likely and rare ones more likely, inside neighbourhood limits.

## Output (section 20)

One file per house, `game/interiors/dna/<door id>.json`: id, seed, World and Neighbourhood DNA
references, Property and Architectural DNA (each with its reason), plan (floors, rooms, doors,
windows, stairs), furniture, similarity scores and validation results. Asset references are
model names from the library (linked, not copied).

## Who builds what

| Part | Thread | Notes |
|---|---|---|
| DNA levels, interior plans, furniture, scoring, validation, variety memory | this thread | data + pure JS (no browser code), tests |
| Rules use the house's own rooms (search zones, names, collision) | engine thread, through the coordinator | needs a save field, see Phase 2 |
| Building shells from DNA: roof shape, windows, doors, porch, garage door, chimneys | "White-box unfinished game areas" | they read `dna/<id>.json` |
| Exterior materials and colours from DNA | "Find textures for buildings and outdoors" | CC0 texture sets |
| Landscaping (lawn, trees, fences, driveways) | white-box thread or a new thread | coordinator decides |
| Level of detail, instancing, draw calls (section 18) | engine thread | same identity at every level |

## Phases

1. **DNA and floor plans (this thread).** World and Neighbourhood DNA, Architectural DNA from the
   real footprint, single-storey and two-storey plans, validation, variation score, variety
   memory. Rings 0 and 1 first (home keeps its own plan: the home projects need fixed places).
   QA: top views of all 44 ring 1 houses, the score table, first-person shots of a few.
2. **Rules wiring (engine thread).** A house's rooms come from its DNA instead of the fixed six.
   The rules then need the room list in the save (`houses[id].rooms`); old saves keep the six
   rooms. **This is a save-shape change: Adam must agree first.**
3. **Exteriors from DNA** (shells and textures threads).
4. **Roll out ring by ring** to the 6 km square, then the 15-mile area, with QA at each ring.

## Questions for Adam
1. Save-shape change for Phase 2 (per-house room list in the save, migration for old saves): yes or no?
2. Year built: may a session download Washington County tax-lot data (it has the year each house
   was built)? Then the era is real, not inferred.
