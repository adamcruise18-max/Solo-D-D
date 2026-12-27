# Animals: wild life, pets and threats (Adam, 2026-12-27)

Adam: "we can't have this world just empty". People are gone. Animals are not. The world must feel
alive, but not crowded: a doe and her fawn, a few cows in a field, one dog in about 100 houses.
Wild dogs, coyotes and wolves put pressure on the player: stay near a door, and find a gun.

## Rules of the design

1. **A door is safe.** No animal goes into a building, and no animal breaks a door. A hunter that
   chases you waits outside for a short time. Then it leaves.
2. **Few animals.** At most 14 animals are near the player, and at most one group hunts at a time.
3. **Time to react.** A hunter watches first, then comes closer, then attacks. The game tells you.
4. **Time between attacks.** No attack on the first 2 days. After an attack, no new one for 18 to 48 hours.
5. **Lists by region.** Each region of the world has its own list of animals, so a world at another
   place on Earth gets its own animals. The first list is the Pacific Northwest.

## What exists, what moves, what you see

| | Where | What |
|---|---|---|
| Exists | rules, `src/engine/animals.js` | Groups of animals for each 256 m cell, from the seed, the land and the date. No save data. |
| Remembers | save, `state.animals` | Only changes: killed, scared off, pets you met, pets you let go, time of the next attack |
| Moves | `game/animalbrain.py` | Pure Python: graze, look up, run away, follow you, attack, wait at the door |
| Finds its way | `AnimalPaths` in the .blend | A path map made by Recast (part of UPBGE) at build time, `game/build_animals.py`. No roofs, no closed yards. The engine finds a path in less than 0.1 ms |
| Shows | `game/animals.py` | One game object for each animal. The mesh changes with the step (a flip book) |

- Land: `game/world/habitat.json` (made by `tools/wildlife/habitat.py` from the OpenStreetMap land
  use): 64 letters for each cell, one for each 32 m square. `h` homes, `g` lawn or park, `f` field, `w`
  wood or scrub, `t` wetland, `a` water, `b` building, `r` road, `.` other.
- A group stays in its cell for some days (`stay` in the data). Then the cell gets a new roll. So animals
  come and go, and the player does not see the change.
- Data: `src/data/animals.js`. One row for each kind: land, number in a group, how often, months, hours,
  how near you can come, speed, and for hunters: how bold, bite, nerve.

## Kinds in the Pacific Northwest list

| Kind | Where | Group | Notes |
|---|---|---|---|
| Doe, often with a fawn | wood, park, homes | 1 to 3 | Most at dawn and dusk. Meat |
| Cow | field | 2 to 4 | Calm. Meat |
| Rabbit, raccoon | homes, wood | 1 to 2 | Raccoon at night |
| Crow, goose | all / field, park, water | 3 to 9 | They fly up when you come near |
| Coyote | all | 1 to 3 | Shy by day. Bolder at night and in winter |
| Wild dogs | homes, roads | 2 to 4 | The most common threat |
| Cougar | wood | 1 | Rare. It follows you without a sound |
| Black bear | wood | 1 | March to November (it sleeps in winter) |
| Wolf | wood, field | 3 to 5 | From the 7th month after the collapse: they come down from the Cascades |

Fish: the rules already have fish in five rivers, creeks and lakes (`src/data/wild.js`). The 3D world has
no river yet. The region list has the fish, so a 3D river can show them later.

## Hunters

1. Within `sight`, the rules decide once for the group: **shy** or **bold** (`LL.meet`). Bold is more likely
   at night, in winter, in a big group, and when you are hurt. Less likely when your dog is with you.
   When the time for an attack has not come, each hunter is shy.
2. Shy: it keeps its distance, and runs if you come near.
3. Bold: it **watches** (a warning on the screen), **comes closer**, then **attacks**. This takes about 10
   seconds at the usual distance.
4. A bite (`LL.bite`) is a d20 check against the kind. Fail: an animal bite (the injury rules). Pass: you pull free.
   Then it goes back some metres and can come again.
5. Each group has **nerve** points. A bite, a hit, or a good shout takes nerve. At 0 the group runs away.
6. You go through a door: the group waits outside for up to 40 seconds, then leaves.

The player does (left mouse button, `LL.strike`): the best weapon in the pack for the distance.

| Weapon | Reach | Result |
|---|---|---|
| Rifle and rounds | 120 m | Can kill. The noise scares all animals near you |
| Bow and arrows | 30 m | Can kill. No noise |
| Pry bar or knife | 2.5 m | Hurts: takes 2 nerve |
| Nothing | 20 m | You shout and wave: a d20 check, takes 1 nerve |

A dead deer, cow or rabbit: `E` cleans it, with the meat and time rules of hunting (`wild.js`).

## Pets in houses

- About 1 house in 100 has a dog, and 1 in 70 a cat (by the seed and the house, so it is always the same).
  They got in and out by a pet door and lived on what they found. They are thin and afraid.
- Keys `1` and `2` near the pet: give it food from your pack. After that, a dog can come with you (if you have no dog
  now), with the name on its tag. Or you can open the door and let it go.
- A pet that you let go lives near that house. You can see it on the street later, give it food there,
  and ask it to come with you then.
- Your dog walks with you on the street and is in the house with you. The stray from the first days also
  shows on your street. A pet that you did not meet yet waits in its house.

## Bridge (`src/bridge/api.js`)

| Call | Does |
|---|---|
| `LL.animals(json)` | `{cells: {"i_j": letters}}` -> the groups in these cells, your dog, the stray |
| `LL.meet(id)` | A hunter saw you: `{mood: 'shy' or 'bold', nerve, text}` |
| `LL.bite(id)` | It reached you: `{nerve, hurt, text}`. Refused when you are inside |
| `LL.strike(json)` | `{id, metres, aimed}` -> `{weapon, hit, kill, loud, nerve, text}` |
| `LL.clean(id)` | Take the meat of a dead animal |
| `LL.pet()`, `LL.petDo(what, json)` | The pet here and what you can do: `feed`, `come`, `free` |

## Edge cases

- Death during an attack: the usual death screen, "an animal attack".
- Save and load during an attack: the group that hunts you is saved as bold, so it can come again after the
  load. It comes from its own place in the cell, not from your back.
- A long sleep changes the cell rolls. Animals in view stay until you are more than 90 m away.
- No land file, or an unknown cell: no wild animals there. The game does not stop.

## Checks

- `node --test test/animals.test.js`: same seed, same animals; 1 dog in about 100 houses; group limits;
  attack times; no bite inside; saves.
- `python game/test_animalbrain.py`: a hunter needs time before the first bite; it stops at the door and leaves.
- The game in UPBGE with `LL_AUTOPLAY=animals`: pictures in `production/qa/evidence/animals/`.
