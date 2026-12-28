# Last Light: Portland in UPBGE (Windows download)

Plan: `BLENDER-PLAN.md`. Adam (2026-12-09): bridge now, Windows only, no web game, inventory first.

## Rules bridge

The game rules stay JavaScript (`src/core`, `src/engine`, `src/data`). `npm run build:rules`
bundles them to `game/rules.js` (entry `src/bridge/api.js`, no browser or Node code). UPBGE's
Python runs that file in QuickJS through `game/ll_rules.py`. The game state lives inside the
JS engine; Python sends actions and time and reads a plain view.

API (`globalThis.LL`, every call takes and returns JSON text, so the bridge passes strings only):

| Call | Does |
| --- | --- |
| `LL.setPlaces(srcText)` | Load the place list (`docs/data/places.js` text). Once, before a new game. |
| `LL.newGame(seed)` | New game. Returns `view()`. |
| `LL.act(kind, a, b, c)` | One player action (`perform` in `src/engine/game.js`): `action`, `use`, `take`, `takeall`, `drop`, `namedog`. Returns `view()`. |
| `LL.advance(minutes)` | Let game time pass (real-time clock). Returns `view()`. |
| `LL.view()` | Clock, needs, location, the pack grid, the "here" grid, item uses, actions. |
| `LL.items()` | Item names, kinds and grid sizes (for icons and tooltips). |
| `LL.save()` / `LL.load(text)` | Save text (same as the web save) / load it (with migrations). |

Pack view (`view().pack`): `{ cols, rows, used, total, tiles: [{ key, id, q, x, y, w, h, rot }] }`,
from `src/engine/packgrid.js`, so UPBGE draws the same grid as the rules check.

## Tests

- `node --test test/bridge.test.js`: the bundle loads with no Node globals and the API works.
- `python game/test_bridge.py`: the golden replays (`test/golden/replay.json`) match when the
  rules run in QuickJS from Python (needs `pip install quickjs`).

## Inventory screen (first screen, Adam 2026-12-09)

Same rules as the web grid inventory: the pack grid (6 x 4, 6 x 10 with a backpack) and the
"Items you found here" grid side by side. Grid space is the only carry limit.

- **Open / close:** Tab or I. The game clock does not stop (real time).
- **Move:** drag a tile to a free spot in the same grid. R while dragging turns it.
  `LL.move(which, key, x, y, rot)` checks the spot with `fitsAt` and keeps it.
- **Take / drop:** drag a tile from one grid to the other. `LL.transfer(from, key, x, y, rot)`
  runs the `take` or `drop` action, then puts the new tile at that spot if it fits.
- **Use:** right-click a tile: a list of its uses (Eat, Drink, Read...) from `view().uses`;
  a click runs `act('use', id, verb)`.
- **Tooltip:** item name and amount under the mouse.

Scene: `game/make_blend.py` makes `game/last-light.blend` (run it with UPBGE `blender.exe --factory-startup --python game/make_blend.py`, not `-b`: `logic.sensor_add` crashes in background mode). Play: `blenderplayer.exe game/last-light.blend`. Entry: `game/main.py` (real-time clock 12x, F5 saves to `game/save.json` through `game/savefile.py`: a new file, then a swap; the last 3 saves are kept as `save.1.json` and `save.2.json`, and a damaged save falls back to an older one). Code: `game/ui/invmodel.py` (layout in screen pixels, hit test, drag and drop; pure Python, no
UPBGE) and `game/ui/inventory.py` (draws with UPBGE `gpu` + `blf`, reads `bge.logic` mouse
and keys). Tests: `test/bridge.test.js` (move, transfer) and `game/test_invmodel.py`.

## First-person walk (Adam 2026-12-11)

- **World:** the 9 street cells round home (cells -1..1), draped on the lidar terrain
  (`tools/topo/drape.py --glb game/world`), one `.glb` per cell in `game/world/`, with
  `game/world/spawn.json` (a point 5 m outside the door nearest home). `make_blend.py`
  imports them as static triangle-mesh colliders, vertex colours on.
- **Player:** a capsule (0.4 m radius, 1.8 m) with UPBGE character physics; the camera at
  1.65 m eye height. `game/player.py`: W A S D walk (1.4 m/s), Shift run (3.5 m/s), Space
  jump, mouse look (pitch limited to ±85°). No walk or look while the inventory is open.
- **Test:** `game/test_player.py` checks the move maths (direction from yaw and keys, speeds,
  pitch limit) with no UPBGE. On Adam's PC: walk round the block, screenshot.

## Clock and needs display (HUD)

Always on screen (also under the inventory screen):
- **Top right:** the clock and date (`view().clock`, `view().date`) and the weather.
- **Bottom left:** six bars, one per need (food, water, warmth, energy, health, morale), 0 to 100.
  Bar colour by stage from `statStage` in `src/engine/status.js`: fine, then yellow, orange, red.
  The stage word ("Hungry", "Thirsty"...) shows next to a bar past its first limit.
- **Above the bars:** the yellow risk warnings (`risks()`, for example "Water is low: drink soon").
- **Readable on a light sky:** a dark panel (alpha 0.45) sits behind the clock and behind the bars
  and warnings. Text has a black shadow. No HUD text is smaller than 14 px.
- The HUD reads the view that `LL.advance` returns (once a game minute) or that an action returns.

Code: `game/ui/hudmodel.py` (layout and colours, no UPBGE; test `game/test_hud.py`) and
`game/ui/hud.py` (draws with `gpu` + `blf`). Bridge: `view().stages` and `view().risks`.

## Small fixes before doors (2026-12-16)

- **Spawn on the ground:** `spawn.json` `z` is the ground height under the spawn point.
  `make_blend.py` puts the capsule bottom 0.02 m above it, so the camera does not drop
  after the start. Before, `z` was the ground + 1 m and the player fell about 0.7 m.
- **Item names fit their tile:** `invmodel.fit_label()` picks the text for a tile. It tries the
  full name, then the name without the part in brackets, at sizes from the normal size down to
  12 px. If a word is still too wide, it breaks the word with a hyphen. If the lines are still
  too many, the last line ends with "...". No text goes outside its tile. The tooltip shows the
  full name.
- **Frame rate:** F3 shows or hides the frame rate ("60 fps") at the top left, on a dark panel.
  It is off at the start.

## Sky (Adam 2026-12-22, `design/sky.md`)

A computed sky that follows the game clock and the weather. It has the real sun path, moon phase and stars
for Aloha. There is no city glow.

- **Code:** `game/skymath.py` (pure Python: positions, colours, `LOOKS` for each weather) and
  `game/sky.py` (world shader, `Sun` lamp). `build(scene)` at build time, `frame(scene, view, inside)`
  every tick (it returns `sun_dir, sun_color, sun_str, horizon, fog, night, moon` for `look.py`).
  `set_time(scene, t, weather)` shows one moment (dev room, pictures).
- **Images:** `game/sky_data/`, made by `tools/sky/atmosphere.py`, `clouds.py`, `stars.py`. `make_blend.py`
  packs them in the `.blend`. Star data: d3-celestial, BSD 3-clause, (c) 2015 Olaf Frohn
  (`game/sky_data/LICENSE-stars.txt`).
- **Change a weather:** edit its line in `LOOKS`. No image has to be made again.
- **Insides:** while `inside` is set, the sky light is 1 % (`INSIDE`), the sun and `fog` are 0. The room lamps
  give the light.
- **Rain and snow:** `game/precip.py` and `game/precipmath.py`. 3D drops round the eye, only outside. The
  columns `rain` and `snow` of `LOOKS` set how much falls.
- **Room windows:** the pane material (`GLASS` in `precip.py`) shows the light of the sky, trees and ground.
  It does not show the real street.
- **Trap:** the game player cannot read custom properties of materials (`m.get('x')` gives None). Find a
  material by its name or its nodes.
- **Speed:** write shader numbers with `foreach_set`, then one plain write. A plain write for each number
  costs 0.5 ms each. Each change of the world costs a slow frame, so
  the sky changes only when you can see it (`skymath.step_due`).
- **Tests:** `python game/test_sky.py`; `game/skytest.py` (real UPBGE: pictures or speed);
  `tools/sky/preview.py` (Eevee with `bpy`).

## Doors and rooms (plan step 4)

- **Doors:** `game/world/doors.json` lists the street doors of the 9 cells (Blender axes: `x`, `y`,
  outward normal `nx`, `ny`, `id`, `kind`, `street`, `place`). `tools/blender/game_doors.py` makes it
  from the street export. The door of `spawn.json` is the home door.
- **Door ahead:** `doors.door_ahead()` finds the nearest door within 3 m, with the player on its
  outside and looking at it (within 60 degrees). The HUD then shows a prompt at the bottom middle:
  "E  Go into the house", "E  Go back into the house", "E  Go inside your home", or "Locked" for
  shops and other doors (they open in a later step).
- **Enter:** E calls `LL.door(d)`. For a house this is `enterHouse(state, 'b:<id>', ...)`, the same
  rules as the web game (locks, kick, body or not). For the home door it is home. The new log lines
  show for 5 s in the middle of the screen. Then the player moves into the room.
- **Room:** `LL.room()` gives the boxes of the room plan of the current place (`buildHome` or
  `buildInterior('house', id, 6)`): floor, ceiling, walls, solid fixtures and the inside door, each
  `{x, z, y0, w, h, d, kind}` in game axes (door at x = 0, z = 0, room toward -z). `game/rooms.py`
  builds one mesh from them with bpy at runtime (`convertBlenderObject`), 1000 m below the home
  ground, with a lamp. The player starts 1 m inside, looking in.
- **Leave:** E at the inside door calls `LL.leave()` (house: `leave_house`). After it the rules
  location is `street`, so the street weather counts and home storage does not open there.
  At the start of the game, if the player is not in a house, `game/main.py` calls `LL.outside()`. The room is hidden
  and its physics suspended (UPBGE 0.50 crashes if bpy data is removed while the game runs; the
  same room shows again on the next visit), and the player stands 1.5 m outside the street door, looking away from it.
- **Tests:** `game/test_doors.py` (door ahead, maths only) and `game/test_bridge.py` (door, room,
  leave through QuickJS).

## Dev room (Adam 2026-12-16)

A room to walk round and look at every item, prop and fixture in 3D, to comment on them.

- Each asset stands on its own pedestal, 2 ft (0.6096 m) tall. The front of the pedestal shows
  the asset name and its group (the file is `<group>/<name>.glb`). Rows: items, then props,
  then fixtures, in name order. Real size (no scaling).
- A green wireframe shows the hitbox (the box round the asset). H hides or shows them.
- The back of each pedestal shows the PBR maps of the asset: C colour, R roughness, M metallic,
  N normal, AO occlusion, E emission, A alpha; then the biggest texture size; then `ok` or
  the problems in orange (`flat 2/6` = 2 of 6 parts have no texture, `no N` = no normal map,
  `no UV`, `big tex` = over 2048 px, `no mat` = no material). The full list goes to
  `game/devroom-report.json` (code: `game/devmaterials.py`, test `game/test_devmaterials.py`).
- Keys 1 to 5 change the light to check the materials: sun, overcast, sunset (low sun from
  the side, long shadows), night (moonlight), interior (ceiling lamps). The walls cast no shadow.
- Walk and look like the game: W A S D, Shift, Space, mouse. Esc quits.
- **Object physics (Adam 2026-12-23, `design/object-physics.md`):** cloth folds and lies over
  solid things, pillows squash, and wood, stone and metal stay stiff. The test area is behind
  the start point (bed, chair, barrel, table, pillows, curtain). E takes or drops the thing you
  look at (up to 25 kg), left click throws it, R puts all things back, F3 shows the speed.
  - `game/physics_kinds.json`: one row for each asset: `stiff`, `soft`, `limp`, `hung` or `fixed`,
    weight, material, and `shape` (0.02 hangs like cloth, 0.8 is almost stiff). Change it here.
  - `game/softmath.py`: the cloth solver (numpy, no Blender; test `game/test_softmath.py`).
    `game/softbake.py`: build time (hulls, distance grids in `game/devroom-physics.npz`).
    `game/softphys.py`: in the game. `game/devtest.py`: the test area.
  - Check with pictures: `LL_AUTOPLAY=physics` (`game/devroom_qa.py`), output in `LL_QA_OUT`.
  - Bullet: keep the collision margin at 2 mm. The UPBGE default (40 mm) makes small things hop.
    At a low frame rate Bullet needs substeps (`physics_step_sub`), or things fall through the floor.
- **Assets by reference:** the .glb files are read from their owner's folder each time the room
  is built, never copied. Folder: `LL_ASSETS`, else the first line of `game/devroom-assets.txt`
  (not in git), else `/mnt/project-files/blender` (cloud). It holds `items/`, `props/`, `fixtures/`.
- **Run (Windows):** `game\devroom.bat "C:\path\to\UPBGE" "C:\path\to\assets"`. It builds
  `game/devroom.blend` from the newest files, then plays it, so a changed model shows at once.
- Code: `game/devlayout.py` (layout, no Blender; test `game/test_devroom.py`),
  `game/make_devroom.py` (builds the room; with `-b` it renders check pictures with CPU Cycles,
  `DEVROOM_LIGHT=sunset` for a light preset), `game/devlight.py` (light presets in bpy),
  `game/devroom.py` (logic). Pictures: `production/qa/evidence/devroom/`.

## Plug-in modules: sky and render look (2026-12-22)
Other threads add their own module, with no edit to engine files: `game/sky.py` (sky thread)
and `game/look.py` (render look thread). `game/homeblock.py` `Plugins` loads them.
- `build(scene)`: `make_blend.py` calls it at build time, after the world, the `Sun` light,
  the `Sky` world and the `Player` (with its `Eye` camera) exist, and before the save. Use
  `bpy` here (bpy.ops only in a Logic-Editor context, as make_blend.py).
- `frame(scene, view, inside)`: `main.py` calls it every logic tick, after the player moves.
  `scene` = the bge scene, `view` = the rules view (`view['clock']`, `view['weather']`, ...),
  `inside` = the door id of the building you are in, or None outside. `sky.frame` runs
  first; `look.frame(scene, view, inside, sky)` gets what `sky.frame` returned (or None).
- A missing module or function is skipped. If one raises, the error is printed once and that
  module is off for the rest of the run, so the game goes on.

## Sound (2026-12-27, `design/sound.md`)
`game/sound.py` is a plug-in that plays the files of `game/sounds/` with `aud` (part of UPBGE): steps on
concrete, grass, wood, carpet and snow, doors, rain, wind, and a room tone. Keep the folder `game/sounds/`
next to the `.py` files when you copy the game.
- `main.py` calls `tick(scene, view, _inside, paused)` each tick. `_plugins.call('event', name)` plays a
  sound for something the player does: add the name to `EVENTS` in `soundmath.py`. The home actions have
  sounds, but not the generator and the dog (`SILENT`). The fire sounds while `view()['fire']` (hours left) is more than 0.
- Loudness: `GAIN` (steps, doors) and `levels()` (rain, wind, room) in `game/soundmath.py`.
- `LL_VOLUME=0.5` sets the loudness. `LL_PLUGINS=sky,look` turns the sound off.
- Files: `tools/sound/make_sounds.py` makes them. Only CC0 sounds or our own (`game/sounds/LICENSE.md`).
- Tests: `python game/test_sound.py`. `tools/sound/qa_sound.sh` plays the real game and records the sound.

## Home block (Adam 2026-12-22, design/home-block-plan.md)
`make_blend.py` calls `build_homeblock.build()`: ground textures, old houses and lot props cut
(`build_ground.py`), the 44 DNA house shells with materials and yards (`tools/outdoor/yard_build.py`
`build_houses`), street trees and grass chunks (`plants.place_trees`, `grass.py`), and the 45
furnished insides (`build_interior.py`) at `homeblock.origins()`. Missing parts are skipped.
- Files outside git: `LL_HOUSES` (house shells), `LL_TEXTURES`, `LL_ASSETS` (models). In cloud
  sessions they come from `/mnt/project-files/blender`. `LL_PACK=1` packs every image into the
  .blend (one file to copy to another PC).
- In the game: E at a ring 1 door shows its inside (hidden at start) and puts you at its start.
  Inside, the prompt names the room you stand in: `E  Search the kitchen`. Found items go to
  "Items you found here" (Tab). E at the inside door: back to the street. F5 saves; a save made
  inside starts inside. `LL_SAVE` sets the save file.
- QA: `LL_AUTOPLAY=block` (3 houses with pictures, then in and out of all 44 with one search
  each, then a save inside) and `LL_AUTOPLAY=resume` (load that save). `LL_QA_OUT` = output
  folder, `LL_QA_PICS`, `LL_QA_BULK=0`,
  `LL_QA_DOORS=id,id` (these houses first). game/autoplay.py.

## Render look (2026-12-22)
`game/look.py` (plan: `design/render-look.md`) sets contrast, contact shadows, fog, clean edges and the
room lamps. Numbers are in `game/look_model.py` (test `game/test_look.py`). It reads the state
that `sky.frame` returns. `LL_LOOK=low|medium|high` sets a fixed level; `LL_LOOK=off` stops all
but the room lamps. `game/weathered.py` makes the ground wet in rain (with puddles) and white in snow.
Pictures from fixed cameras: `tools/look/README.md`.

Graphics effects (2026-12-28, plan and costs: `design/graphics-effects.md`):
- `game/detail.py`: noise colour, roughness and bump for plain materials; soft light through leaves, wax, food and cloth.
- `game/weathered.py` reads `game/look_data/erosion.png` (made by `tools/textures/erosion.py`): water marks, mud, puddles.
- The fog filter in `game/look.py` also makes air scattering, sun shafts, the flashlight beam (half resolution) and
  the colour grade. A new filter pass gave black dots: put new work in one of the two passes.
- `LL_mirror`: plane reflection on the wet street, only at level `high`.

## Home actions and the message log (QA step 2)

- At home, the prompt lists the rules actions of the room you stand in (`view()['actions']`,
  only the enabled ones). Keys 1 to 9 do them. The rooms and their actions are data:
  `game/interiors/home_actions.json`; the code is `game/homeacts.py` (pure, `game/test_homeacts.py`).
  Sleep is a full night (8 h). Each action also calls `Plugins.call('event', id)` for sounds.
- J shows the last 6 lines of the message log; J again closes it.
- QA run: `LL_AUTOPLAY=home` (kitchen, living room, garage, bedroom, then the log), pictures in
  `production/qa/evidence/home/`.

## Animals (Adam 2026-12-27, `design/animals.md`)
- The rules decide which animals exist (`src/engine/animals.js`). `animalbrain.py` moves them (no bge),
  `animals.py` shows them, `animalshape.py` has the shapes, coats and steps.
- `build_animals.py` (make_blend calls it) makes the meshes, 24 empty places `Animal_<i>`, and `AnimalPaths`,
  the Recast path map. Recast gets one joined mesh: 760 objects take minutes, one mesh takes seconds. Needle
  triangles go out, because UPBGE refuses the full map for one of them ("can't find vertex in polygon").
- Keys: left mouse button = shoot, strike or shout. `E` = clean a dead animal. `1` and `2` = the pet choices.
- `LL_ANIMALS=off` starts the game with no animals.
- QA run: `LL_AUTOPLAY=animals` (`animals_qa.py`), with `LL_QA_SEED` and `LL_QA_DOOR` (a house with a pet).

## Play

Double-click `game/play.bat`. It finds `blenderplayer.exe` in a folder named `UPBGE` (or
`upbge-*`) next to the game folder or up to 4 folders above it, or you give the UPBGE folder:
`play.bat "C:\path\to\upbge-0.50-windows-x64"`. Keys: W A S D walk, Shift run, mouse look,
E doors and search, 1-9 choices, left mouse button shoot or shout, L flashlight, Tab inventory, J log, F5 save, Esc pause menu.

