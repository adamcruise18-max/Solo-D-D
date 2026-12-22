# Pictures of the running game

Use these tools to compare the look before and after a change, from the same cameras (`shots.json`).

1. Make `game/last-light.blend` (`game/README.md`).
2. Copy `shoot.py` to a temporary folder. Run `blender -b game/last-light.blend --python tools/look/prep.py -- TEMP/shoot.blend`.
3. Set `LOOK_GAME`, `LOOK_SHOTS`, `LOOK_OUT`, `LOOK_TAG`, then run `blenderplayer -w 960 540 0 0 TEMP/shoot.blend`.
   `LL_LOOK=off` gives the picture before. `LL_LOOK=low`, `medium` or `high` gives one level.

It works in a cloud session with `xvfb-run` and a dummy PulseAudio sink. `blenderplayer` stops with a
crash if there is no sound device. Frame times are real only on a PC with a GPU.
