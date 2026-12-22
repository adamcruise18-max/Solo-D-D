# Sky (design and plan)

Adam (2026-12-22): "build a realistic skybox". Target: the UPBGE game (`game/`).

## Goal
A sky over Aloha that looks real and that follows the game clock and the weather: day, sunset,
night, fair, cloudy, overcast, rain, snow, fog, storm, smoke. There is no electric power, so there is no
city glow: a clear night shows the Milky Way.

## Approaches
1. **Photographs (HDRI).** Real, but the sun stays in one place and each hour and each weather needs
   a different large file. Rejected.
2. **Blender Sky Texture node.** No clouds, no stars, and a change of the sun height can compile the
   shader again during play. Rejected.
3. **Computed sky (chosen).** Tools compute the hard parts one time and save them as images.
   A small world shader combines the images. During play only numbers change, so there is no new compile.

## Parts
| File | Does |
| --- | --- |
| `game/skymath.py` | Pure Python. Sun and moon position, star rotation, weather table, `sky_state()` |
| `game/sky.py` | `build(scene)` makes the world shader and the Sun lamp. `frame(scene, view, inside)` moves them |
| `tools/sky/atmosphere.py` | Light scatter of air, haze and ozone -> `game/sky_data/atmosphere.exr` + `atmosphere.json` |
| `tools/sky/clouds.py` | 3D clouds, light from 5 sides -> `game/sky_data/clouds_*.png` |
| `tools/sky/stars.py` | Real star positions, Milky Way, moon face -> `stars.png`, `moon.png` |
| `tools/sky/preview.py` | Eevee pictures for `production/qa/evidence/sky/` |

## Rules
- Axes: x east, y north, z up. Game minute 0 = 24 Nov 2026 00:00 PST (`src/sun.js`).
- The sky reads `view()['time']` and `view()['weather']`. It changes no rule and no save.
- The weather changes in steps in the rules. The sky blends to the new weather in about 20 s.
- One lamp: the sun by day, the moon at night. It has strength 0 when it changes from one to the other.
- Values are for exposure 0. The sky includes the eye adaptation from day to night.
- The sky does not set exposure, fog, or colour grade. `frame()` returns the values that `look.py` needs:
  `sun_dir, sun_color, sun_str, horizon, fog, night, moon`.
- The world also gives the environment light, so metal reflects the sky.

## Acceptance
1. `python game/test_sky.py`: sunrise and sunset agree with `src/sun.js` in 3 minutes; noon height, moon
   phase dates and Polaris height are right; the state has no jump from one minute to the next.
2. Pictures in Eevee for each weather and each time of day.
3. One update (4 in a second) costs less than 2 ms of Python; no shader compile during play.
4. A test on Adam's PC (needs a turn on the PC).

## Rain, snow and room windows (2026-12-22, second step)

Coordinator plan for the overnight run. Choices by Claude, all easy to change:

- **Real 3D drops near the eye, no screen filter** (`game/precip.py`). `look.py` owns the filters. A wall or a
  roof hides the drops behind it, because they are normal geometry.
- One small block of drops is repeated 3 x 3 x 3 times in one mesh. The mesh follows the eye in
  steps of one block, so the drops stay in the world when the player walks. It moves only one or two objects in
  a frame. There are two layers: near (block 6 m) and far (block 18 m).
- Speeds: rain 8 m/s, snow 1.1 m/s. The wind of the weather (`view.weather.wind`, mph) tilts the fall, to the
  north-east (winter storms in Portland come from the south-west), 40 degrees at most.
- How much falls is in `LOOKS` (`rain`, `snow`), the same strengths as `src/engine/scene.js`. It fades in with
  the weather blend.
- No drops while `inside` is set. No shadows, no collision.
- Room windows: the panes are closed boxes, and the rooms are under the ground. The pane gets a material
  that shows the light of the sky, a dark line of trees and the ground, by the direction of view. The
  world light in the rooms stays at 1 %.
- Not in this step: splashes, wet ground, snow on the ground, sound. Rain also falls under a roof that is open at the side (a porch).
- Acceptance: `python game/test_sky.py` (drops stay in the world, the block always covers the eye); pictures in
  UPBGE; less than 0.2 ms of Python in a frame; frame time on Adam's PC with the home block test.

## Speed and low sun (2026-12-22, third step)

- Adam's PC (RX 7600S, 1920 x 1061): the sky cost 2 to 3 ms in the middle frame, but each change of the world made
  one frame 20 to 25 ms longer, 4 times a second.
- The sky now changes only when you can see it (`skymath.step_due`): each 0.6 game minutes (3 s), each 0.15 game
  minutes near sunrise and sunset, when the clouds turn 0.0012 rad, or when the weather changes 1 %. That is about 20 changes
  a minute in calm weather and 64 in a windstorm (it was 240).
- The lamp changes one tick after the world, so one frame does not get both costs. The window panes change only
  while the player is inside.
- With a low sun, the fog and the clouds have one colour for all directions. It is now mixed to grey, more with broken cloud,
  because a cloudy dawn made the whole street red. The brightness stays the same.
