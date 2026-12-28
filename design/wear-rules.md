# Wear rules: how much wear each thing gets (Adam 2026-12-26)

Goal: worn things look right for their material, their use and their place. Wear is a number from
0 (new) to 1 (ruined). It changes the picture only. It does not change saves or game rules.

Code: `game/wear.py` (pure Python). Data: `game/wear_rules.json`. Tests: `game/test_wear.py`.

## The rule

    wear = start(use) x care(building) + luck + months x speed(material) x place

Then a cap: the lower one of the material cap and the use cap.

| Level | Wear | Marks cover about |
|---|---|---|
| clean | 0 to 0.12 | 0 to 2 % |
| light | 0.12 to 0.35 | 2 to 13 % |
| medium | 0.35 to 0.65 | 13 to 38 % |
| heavy | 0.65 to 1 | 38 to 75 % |

### 1. Use: the wear before the collapse

| Use | Start | Examples |
|---|---|---|
| sealed | 0.04 | canned food, medicine, batteries |
| household | 0.22 | books, clothes, chairs, kitchen things |
| worked | 0.35 | pry bar, gas can, generator, lockers |
| junk | 0.55 | broken bike, old toaster, scrap wood |

- Things for sale in a shop are new, so they use `sealed`. Junk stays junk.
- `sealed` has a cap of 0.45, so the player can always read a food or medicine label.

### 2. Care: the condition of the building

`care = 0.6 + 1.333 x condition`. Condition is in the building data (`texture.condition`: 0 = kept up, 1 = run down; it is
1 - `maintenance`).
A normal house (0.3) gives 1.0. A run-down house (0.9) gives 1.8.

### 3. Material: how fast it wears, and how it looks

| Material | Wear for each month outside | Cap | Marks |
|---|---|---|---|
| metal (steel) | 0.045 | 1.0 | rust |
| enamel (white goods, painted shelves) | 0.010 | 0.6 | dirt, no rust |
| alloy (stainless steel, aluminum) | 0.010 | 0.5 | dirt, no rust |
| wood | 0.030 | 1.0 | dirt and dark stains |
| plastic | 0.020 | 0.7 | dirt, faded |
| rubber | 0.015 | 0.7 | dirt |
| cloth | 0.060 | 1.0 | dirt, faded |
| paper | 0.120 | 1.0 | brown stains |
| glass, ceramic | 0.010 | 0.4 | dirt |

### 4. Place: how much weather gets to it

| Place | Factor |
|---|---|
| closed (box, cupboard, bag) | 0 |
| dry room | 0.15 |
| damp (garage, or a building with condition 0.8 or more) | 0.6 |
| outside | 1.0 |

### 5. Luck

Each thing gets its own small change from its id. The same thing always looks the same.

## Buildings

Texture DNA has a `weathering` value from condition, roof age and months. Painted metal on a
building (metal walls, metal roofs, roll-up doors, garage doors) uses `weathering x 0.6` as wear.

## Rules that must stay true (tests)

- More months never give less wear. More care never gives more wear.
- Three months (the start of the game) alone never make a new thing worse than light.
- Only `metal` rusts.
- A sealed thing is never above 0.45.
- The same id gives the same wear on each computer.
- Each model in the asset library has a material and a use.

## How it shows

`game/wear_look.py` adds one node group to a material. A noise field made with Material Maker
(`tools/textures/mm_wear.py`) decides where marks come first; the wear number decides how much of the
field shows. So one pair of images makes every level, on every paint colour. The wear is in the
object color (alpha), so many objects share one material and can have different wear. `build_join.py`
joins objects; there the wear of each part goes to its faces (attribute `ll_wear`).

Pictures from the real UPBGE player: `production/qa/evidence/wear/` (made by `tools/look/wear_shot.py`).

## Limits

- The rooms are built once, for the start of the game (`start_months`: 3). Wear in rooms does not grow
  while you play yet.
- Each model has one kind of mark, so the tyres of a rusty bike also get rust color.
- The extra image costs time on the graphics card. Measure it on Adam's PC with the next speed test.
- A thing in the backpack has no id of its own, so its icon stays clean.
- Wear does not change how an item works. That would be a game rule, and it is Adam's decision.
