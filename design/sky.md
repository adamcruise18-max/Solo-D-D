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
