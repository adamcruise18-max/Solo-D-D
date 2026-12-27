# Sound check, 2026-12-27 (QA B9)

The real game (UPBGE 0.50, cloud, `LL_RINGS=0`) played `LL_AUTOPLAY=sound` and `tools/sound/qa_sound.sh`
recorded it. `spectrum.png` shows the recording from second 14: clear street with steps, a locked door, heavy rain,
the home (the high part of the rain goes away), the storm, the pause menu, snow.

| Part | Loudness (RMS) |
| --- | --- |
| Clear street | -37 dB |
| Street in heavy rain | -22 dB |
| Home in heavy rain | -28 dB |
| Street in a storm | -22 dB |
| Pause menu | -25 dB |

Highest peak 0.54, no clipped sample, 0 errors in the log. Nobody has listened to it yet: the numbers do not show
if the sound feels right.

## Home actions, 2026-12-27

`LL_AUTOPLAY=sound_home` played at home with `view().fire` from the rules. `home-actions.png` shows the recording: a
new fire (wood, match, then the fire loop), more wood, a jug of water, a meal, broken furniture, and a night (all
loops go down and come back). 0 errors in the log, no clipped sample.
