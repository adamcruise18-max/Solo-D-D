# Object physics: soft and stiff things (Adam 2026-12-23)

Goal: cloth folds and lies over solid objects. Blankets and pillows look and feel soft.
Sticks, rocks and metal stay stiff. Dev room first. The main map does not change in this step.

## Decisions

| Part | Choice | Why |
|---|---|---|
| Stiff things | UPBGE rigid bodies (Bullet) on a simple convex hull | fast, and they sleep when still |
| Cloth and soft things | our own solver, `game/softmath.py` (numpy, position-based) | a test of the built-in soft body in UPBGE 0.50 gave a crumpled sheet that slid off a box |
| What cloth hits | a distance grid baked from each stiff model | cloth follows the real shape (a chair seat and back), not a box round it |
| Models | read by reference, not changed | the asset work owns them |

## Kinds (`game/physics_kinds.json`: one row for each asset)

- `stiff`: does not bend. Mass, and a material (metal, wood, glass, plastic, stone, paper, rubber)
  that sets friction and bounce.
- `soft`: bends and squashes, then goes back to its shape (pillow, sleeping bag, toy bear, trash bag).
- `limp`: folds and hangs, and only partly goes back (clothes, rope, folded blanket).
- `hung`: like `limp`, but the top row stays on its rod (curtain).
- `sheet`: one flat layer of cloth (open blanket, open tarp). It folds and drapes.
- `fixed`: too heavy to move, or on a wall. Cloth and stiff things rest on it.

A soft model hangs in a small lattice of points. The solver moves the points and the model
follows them. An open sheet has its own mesh.

## Rules

- Solver step 30 Hz with small substeps. The picture blends between steps.
- A thing that is still goes to sleep and costs no time. The player, or a moving thing near it, wakes it.
- Soft and stiff push each other: a rock makes a dent in a pillow, and the pillow holds the rock.
- A pillow is a spring: the deeper the dent, the more it holds (`FIRM`).
- The hand (`Grip`) moves calmly and closes on the cloth. Air holds back the flat side of a sheet.
  So a held blanket hangs in folds and does not become a ball.
- `softmath.py` has no `bge` and no `bpy`. The same input gives the same result.
- This is a picture and feel system. It does not change saves or game rules.

## Dev room

- Every loose asset on a pedestal is physical. Fixtures stay fixed.
- A test area behind the start point: a bed with a pillow and an open blanket, a chair and a box
  with cloth over them, a tarp on a barrel, and a pile of stiff things (rock, stick, pipe, pry bar, cans).
- E takes or drops the thing you look at. Left click throws it. R puts everything back.

## Budget

Solver under 4 ms for each step with the test area moving, and about 0 ms when all things sleep.
Measure on Adam's PC before the main map gets this.

## Tests

- `game/test_softmath.py`: a sheet drapes over a box and does not go through it, a sheet folds, a pillow
  gets its shape back, a pillow holds a rock, bodies go to sleep, the same input gives the same result.
- `game/test_physkinds.py`: every asset has one kind and valid numbers.
- Pictures from the real UPBGE game in `production/qa/evidence/physics/`.

## Next (not in this step)

Speed test on the PC, then home inside (beds, sofas, loose items), then ring 1.
