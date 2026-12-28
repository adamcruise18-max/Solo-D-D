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

## Changes after Adam's test (2026-12-26)

- Stiff things do not bounce like rubber. `Stiff.settle` limits the speed up after a hit (`HOP`, and
  `bounce` of the material) and slows a thing that slides or spins on a solid.
- Bullet multiplies the friction of the two things. Fixed things have friction 1, so the value in
  `physics_kinds.json` is the real one.
- Thin things do not pass the floor: solid boxes, swept collision, and a last check (`Stiff._net`).
- The hands (`game/hands.py`): a small thing is in the right hand, a long thing points forward, and a
  big thing is in both hands, low and upright. `hold` in `physics_kinds.json` gives the forward axis
  and the up axis (`"x y"`) when the size does not show them.
- Layers of cloth do not clip. The solver keeps each point off each face and each edge off each edge,
  on the side where it was. This part is C (`game/native/softcore.c`, built by
  `tools/build_softcore.sh` for Windows and Linux). With no C part, the numpy code runs, and cloth can clip.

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
- `game/test_hands.py`: the place and turn of things in the hands.
- `LL_AUTOPLAY=physics` with `LL_QA_PART=throws` throws each stiff thing and measures the bounce, the
  slide and the time to rest. `LL_QA_TIC=0.05` does it at 20 frames a second. `holds` and `stack` take pictures.
- Pictures from the real UPBGE game in `production/qa/evidence/physics/`.

## Next (not in this step)

Speed test on the PC, then home inside (beds, sofas, loose items), then ring 1.

## Speed of the dev room (2026-12-26)

Adam: "Physics are good, but the frame rate is pretty low." Drawing took most of the frame, not the
physics (3 ms still and 8 ms with a held blanket, in the cloud).

- Text and pedestals are joined row by row, and the green hitbox lines are drawn, not objects:
  965 visible objects became 371.
- The sun shadow has 6 mm for each pixel, not 1 mm. Vsync is adaptive.
- A stiff thing that lies still is checked in each eighth tick only.
- F4 (`game/devspeed.py`) turns parts of the picture off, one after the other, and measures each. The
  result is on the screen and in `game/devroom-speed.json`.
- The room starts settled: `LL_AUTOPLAY=physics LL_QA_PART=settle` lets all cloth fall one time and writes
  `game/devroom-settled.npz`. The start and the R key use it. Make it again after each build of the room (a file
  from another build is not used). Cloud, first 2 s: 47 ms of physics a tick before, 2 ms after.
- If one cloth step takes more than 7 ms, a tick makes one step only: the cloth moves slower, not the game.
- F3 also shows the start: seconds below 30 fps, the longest frame and the longest physics part. A long frame
  with short physics comes from the picture (for example, the shaders that the graphics card makes at the start).

Ideas for the solver, if it is the slow part on the PC (from the Jolt Physics docs): a longest
distance from each cloth point to the nearest held point, so that fewer substeps are enough; and rods
that keep their direction for the hose and rope.
