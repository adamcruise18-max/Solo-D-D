# Graphics effects (game/look.py and friends)

Adam (2026-12-28): "For the graphics, I want you to use procedural noise. normal mapping. roughness maps. HDR sky.
Use ambient occlusion. soft shadows for all items. planar reflection, Use subsurface scattering. and use volumetric
lighting. use color grade as well. use erosion noise for the environment. PBR materials. Use atmospheric scattering.
and use filmic tone mapping." Then: "half resolution fog", "shadow caching" (the rest of that list: home block thread).

## What was there on 2026-12-28 (checked in the built game)
410 of 540 materials have colour, roughness and normal maps. The sky is a computed HDR table. Fast GI gives contact
shadows, but not at level `low`. Tone mapping is AgX. Nothing used planar reflection, subsurface scattering or volumes.

## Plan
| Effect | How | Cost control |
| --- | --- | --- |
| Procedural noise, normal mapping, roughness maps, PBR | `game/detail.py`: each flat material (plain props, shop walls, old roofs, cans) gets noise colour, roughness and bump | one noise lookup; no new textures |
| HDR sky | exists: `game/sky.py` (linear, brighter than 1, lights the scene) | - |
| Ambient occlusion | fast GI at medium and high; occlusion only at quarter size at low | level |
| Soft shadows for all items | light size for the sun, the room lamps and the flashlight; every item casts a shadow | rays per level |
| Planar reflection | Eevee plane probe on wet, flat street near the player | only high, only when wet |
| Subsurface scattering | leaves, grass, snow, wax, food, skin and thin cloth | screen-space pass; none on hard things |
| Volumetric lighting | our own: sun shafts from the depth picture (24 steps to the sun), flashlight beam (12 steps along the view ray), in the fog filter | off when the sun is not near the view, on grey days and at level `low` |
| Colour grade | in the last screen filter: shadows, midtones, highlights by time of day and weather | no extra pass |
| Erosion noise | `tools/textures/erosion.py` makes one tiling map (height, flow, sediment) by a water simulation; ground materials use it for mud, moss, puddles and bump | one image lookup in place of many noise steps |
| Atmospheric scattering | fog filter: blue light is lost first and added first (Rayleigh), haze glows round the sun (Mie) | no extra pass |
| Filmic tone mapping | AgX (the filmic curve of Blender, with better bright colours) | - |
| Half-resolution fog | the lit air is made for 1 of 4 pixels; the next filter reads it with 5 samples | 1/4 of the cost |
| Shadow caching | Eevee keeps shadow tiles until a light or a caster moves: move the sun lamp in steps | less work each frame |

## Rules
- Every effect has a switch per quality level (`look_model.LEVELS`). The automatic level protects the frame rate.
- Pictures from the same camera before and after each effect. Frame time on the PC before the levels are final.
- Night stays readable, and rooms stay dark at night without the flashlight (QA H9).

## Acceptance
- `python game/test_look.py` passes. All 14 effects are in the real game, or this file says why not.
- Before and after pictures in `production/qa/evidence/look/`.

## Why not the volumes of Eevee
We tried a volume box around the player. It made the sun shadows coarse and grainy (the shadows of twigs were lost)
with each setting, and it was the most expensive effect (+28% in rooms). So the light in the air is our own code.
The engine cannot pass a second picture from one filter to the next (`addOffScreen` gives no texture in UPBGE 0.50).
So the lower left quarter of the alpha channel holds the half-size picture. A third filter gave black dots; two do not.
