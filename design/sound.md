# Sound (design and plan)

QA report 2026-12-27, blocker B9: the UPBGE game has no sound. Start with footsteps, doors, rain,
wind and a room tone. The city is empty, so the mood is quiet: weather and your own steps.

## Parts
| File | Does |
| --- | --- |
| `game/soundmath.py` | Pure Python: step length, floor and ground type, loudness of each loop. Test `game/test_sound.py` |
| `game/sound.py` | Plays the files with `aud` (part of UPBGE). `tick(scene, view, place, paused)` and `event(name)` |
| `game/sounds/` | The `.ogg` files and `LICENSE.md` (source of each file) |
| `tools/sound/make_sounds.py` | Makes the loops and converts the recordings. Needs numpy and ffmpeg |

## Sounds
- **Steps:** one step for each 0.75 m of walk or 1.25 m of run, from the real movement. No step when a wall
  stops you or when you are in the air. A louder step when you land.
  Five recordings for each surface, never the same one twice in a row, with small changes of pitch and
  loudness. Surfaces: concrete, grass, wood, carpet, snow.
- **Surface:** outside from the ground material under the player; snow on the ground gives snow steps.
  Inside from the floor finish of the layout (bedroom carpet, kitchen tile, hall wood).
- **Doors:** open, then close 0.45 s later, when you go in or out. A door that does not open rattles.
- **Rain, wind:** loops. The weather of the rules sets the loudness, with a slow change (about 4 s).
  Inside you hear rain on the roof and low wind.
- **Room tone:** a very quiet low tone inside, and now and then a small creak of the house.

- **Home actions** (step 2): a sound for each action of `game/interiors/home_actions.json`, but not yet for the
  generator and the dog (`soundmath.SILENT`): they need good recordings. A match and wood for
  a new fire, only wood for a fire that burns. A pan and a sizzle for a meal. Water for the tank, the tap and the
  jug. Blankets for sleep and rest: for a night, all loops go down and come back in 4 s, so that you hear that
  time passes.
- **Fire:** a loop while the fire at home burns (`view().fire`, hours left). Loud in the living room, soft in the
  other rooms.

## Rules
- Sound reads the view. It changes no rule and no save. Its random numbers are not game rolls.
- Pause menu and death screen: no steps, and the loops go down to 35 %.
- No sound device, or a missing file: the game goes on with no sound.
- `LL_VOLUME` (0 to 1) sets the loudness and `LL_PLUGINS=sky,look` turns the sound off. A settings screen (QA H11)
  can call `sound.set_volume()`.
- Licenses: only CC0 recordings or sounds that we make. The repository is public.

## Not in this step
3D places for sounds, music, birds, item and menu sounds, wet steps, thunder, a volume screen.
