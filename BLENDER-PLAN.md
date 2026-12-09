# Plan: game rules in Blender (UPBGE)

Status: plan only (2026-12-09). Nothing is ported yet. Adam decides the open questions at the end.

## Where we are

- Adam chose Blender as the game engine (2026-12-06). Blender has no game engine since 2.8 (2019).
  The working fork is **UPBGE**: desktop only, game logic in **Python**.
- The world is ready for Blender: street cells, items, props and fixtures as `.glb`
  (`tools/blender/`), and the terrain with the streets draped on it (`tools/topo/`).
- The rules are JavaScript, with no browser code (ENGINE.md rule):
  `src/core/` 1,500 lines, `src/engine/` 6,000 lines, `src/data/` 1,000 lines.
  The screens (`src/ui/`, 13,400 lines) are browser code.
- The rules are deterministic: every roll comes from a named seed stream (`src/core/rng.js`),
  and `test/golden` replays prove that the same inputs give the same game.

## Choice 1: port the rules to Python, or keep the JavaScript

| | A. Keep JS, run it inside UPBGE (bridge) | B. Port the rules to Python |
| --- | --- | --- |
| How | Bundle the rules to one `rules.js` (esbuild). A Python module runs it in an embedded JS engine (QuickJS). Python sends actions and time; JS returns what the screen shows. | Write the rules again in Python, file by file. |
| Work | Small: a bundle, a bridge, a few hundred lines of Python. | Large: 8,500 lines, plus all tests again. |
| One source of rules | Yes. The web game and Blender use the same file. | No. Two copies, or the web game stops. |
| Proof it is correct | The same golden replays run through the bridge. | Golden replays must match roll by roll (RNG math ported exactly). |
| Speed | Rules step every 10 game minutes, not every frame: a bridge call per step is cheap. To measure in step 1. | Native Python, no bridge. |
| Risk | Needs a QuickJS module for UPBGE's Python (or a Node helper process as fallback). | Long time with no new features; bugs from two copies. |

**Recommendation: A (bridge) first.** It keeps one set of rules, keeps the web game, and gets a
playable Blender build soonest. We can still port to Python later, system by system, with the
golden replays as the check, if the bridge is too slow or hard to ship.

## Choice 2: the live web game

**Recommendation: keep it live.** With the bridge, a rule change in `src/engine/` goes to both
games. Stop new Babylon-only 3D work (as now). Retire the web game only when the Blender build
does all it does, and only when Adam says so.

## Steps (each step: plan or test first, then code, commit, push; Adam merges)

1. **Spike (1 to 2 days).** On Adam's PC (Remote Control): install UPBGE, open our `.glb` files,
   check its Python version, and try the QuickJS module. In the cloud: run `rules.js` in QuickJS
   from Python and time 1 game day. Result: a short go / no-go note.
2. **Rules bundle.** `npm run build` also makes `rules.js` with a small API:
   `newGame(seed, options)`, `advance(state, minutes)`, `act(state, action)`, `view(state)`,
   `save(state)`, `load(text)`. Test: the golden replays pass through the bundle.
3. **Python bridge.** `blender/ll_rules.py` loads `rules.js`, keeps the state, and gives Python
   the API. Test: the golden replays pass from Python (cloud, bpy module).
4. **First playable in UPBGE.** Home cell and its 3 x 3 neighbours on the draped terrain;
   first-person walk; real-time clock (rules `advance`); doors open the room scenes; cells load
   and unload as you walk (same 256 m grid and budgets as now).
5. **Screens.** Clock and needs on the HUD, then the grid inventory and "items you found here",
   then the journal and the map. This is the largest step: the web screens cannot move, so they
   are made again in UPBGE.
6. **Saves.** Same save text as the web game, kept in a file. Import a web save from its
   downloaded backup.
7. **Ship.** UPBGE exports a Windows build. Credits: OpenStreetMap (ODbL), USGS 3DEP.

## Risks

- UPBGE is based on an older Blender than Adam's Blender 5.3. A 5.3 `.blend` may not open in it.
  Our source files are `.glb`, so we can import them again in the UPBGE version (step 1 checks).
- A small team keeps UPBGE. If it stops, the rules (JS) and the world (`.glb`) still move to
  another engine.
- Screens are a full rebuild (step 5).

## Open questions for Adam

1. Bridge first (A, recommended) or port to Python now (B)?
2. Keep the web game live while the Blender build grows (recommended: yes)?
3. Can we install UPBGE on your PC for the spike (step 1)?
4. Which screens first after the HUD: inventory, journal or map?
5. Target: Windows desktop only, or also Mac and Linux?
