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

Scene: `game/make_blend.py` makes `game/last-light.blend` (run it with UPBGE `blender.exe --factory-startup --python game/make_blend.py`, not `-b`: `logic.sensor_add` crashes in background mode). Play: `blenderplayer.exe game/last-light.blend`. Entry: `game/main.py` (real-time clock 12x, F5 saves to `game/save.json`). Code: `game/ui/invmodel.py` (layout in screen pixels, hit test, drag and drop; pure Python, no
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
