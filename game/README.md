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
