# Render look: fog, contact shadows, contrast (game/look.py)

Adam (2026-12-22): "do something that would just improve the overall quality of the game. From a visual standpoint."

## Problem (seen in the real game, 2026-12-22)
- The picture is flat: walls, ground and trees meet with no contact shadow.
- The picture is pale. The default AgX view has low contrast.
- Far houses are as clear as near houses, so the street has no depth.
- Edges can flicker when the player moves.

## Parts
| Part | How | Owner |
| --- | --- | --- |
| Contrast and colour | AgX with a higher-contrast look, small saturation gain | look.py |
| Contact shadows and bounce light | Eevee fast GI (`use_raytracing`, `use_fast_gi`) | look.py |
| Fog | one 2D filter: depth buffer, colour from the sky state, more fog near the ground, warm glow round the sun | look.py |
| Edges | anti-aliasing in the last 2D filter, plus a small sharpen | look.py |
| Brightness | the eye opens in the dark (up to 20 times), with less colour at night, so a night is never black | look.py |
| Wet and snowy ground | `game/weathered.py`: rain makes streets and roofs dark and smooth, with puddles; snow lies on parts that look up. Wet in 10 game minutes, dry in 4 hours; snow comes in 2 hours, melts in 6 | look.py |
| Room lamps | only the lamps of the house you are in are on; strength and colour follow the daylight | look.py |
| Grain on plain walls | smoothing in the last filter, only inside buildings | look.py |
| Sky, sun, moon | `game/sky.py` gives `sun_dir, sun_color, sun_str, horizon, fog, night, moon` | sky thread |

look.py does not touch the World or the Sun object. It works without a sky state (default day values).

## Quality levels
Streets and rooms each have their own level (`look_model.Levels`). Rooms start at `medium`: they look
the same as at `high`, and `high` costs about a third more there. A slow street does not change the rooms.
`low`: contrast, fog, edges. `medium`: + fast GI at half size. `high`: + fast GI at full size, 2 shadow rays.
The game starts at high. If the frame rate stays under 40 fps for 5 s, it goes down one level. If the
lower level is not at least 8% faster, the look is not the reason, so it goes back up and stays there.
Measured on Adam's PC (RX 7600S, 1920 x 1061, 2026-12-22): off, low, medium and high all take 77 to 82 ms
a frame, so the look costs less than 1 ms there. The environment variable `LL_LOOK` sets a fixed level (`off` = no look module).

## Rules
- The picture must stay readable: at night the fog must not hide a house 15 m away.
- Inside a building: no fog.

## Alternatives
- Volumetric fog in Eevee: looks best, but is slow and noisy in a game.
- Contact shadows in a 2D filter: cheaper, but dirty (they also darken sunlit parts).

## Acceptance
- `python game/test_look.py` passes.
- Before and after pictures from the same camera in `production/qa/evidence/look/`.
- Frame time per level on Adam's PC in the PR.
