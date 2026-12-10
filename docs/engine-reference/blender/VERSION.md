# Blender / UPBGE — Version Reference

`engine.name: Blender` means the game runs in **UPBGE**, the game-engine fork of Blender
(Blender has had no built-in game engine since 2.8, 2019). Desktop only. Target: Windows.

| Field | Value |
|-------|-------|
| **Engine** | UPBGE (game logic in Python) |
| **Authoring tool** | Blender 5.3 (Steam) on Adam's PC; `bpy==5.3.0` from pip in cloud sessions |
| **Rules** | JavaScript in `src/core`, `src/engine`, `src/data`, bundled to `game/rules.js` (`npm run build:rules`), run in QuickJS from `game/ll_rules.py` |
| **Code root** | `game/` (Python + bundle) |
| **Tests** | `python game/test_bridge.py`, `python game/test_invmodel.py`, `node --test test/bridge.test.js`, `npm test`, `npm run replay` |
| **Assets** | `.glb` from `tools/blender/` (streets, items, props, fixtures); terrain from `tools/topo/` |
| **Project Pinned** | 2026-12-10 |
| **LLM Knowledge Cutoff** | check: UPBGE and Blender APIs change often. Search the web before you use an API you are not sure of. |

## Read first
- `BLENDER-PLAN.md` (plan and Adam's decisions), `game/README.md` (bridge API, inventory screen),
  `ENGINE.md` (rules for new code), `tools/blender/README.md` (export spec).

## Known limits
- No web play. The GitHub Pages site stays up until Adam asks to take it down, but gets no new web-only work.
- Keep single project files under about 500 MB (project-file store limit).
- GPU rendering is not available in cloud sessions. Use CPU Cycles or Eevee previews, or Remote Control on Adam's PC.
