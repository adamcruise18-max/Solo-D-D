# Port of Claude Code Game Studios (CCGS) into this repo

Source: https://github.com/Donchitos/Claude-Code-Game-Studios (MIT, framework 1.3.0).
Adam chose "adapted to our rules" (2026-12-10).

## What comes over
- `.claude/skills/`: all CCGS skills, except the skills that overlap tools we already have.
- `.claude/agents/`: the studio agents (directors, leads, specialists), except the
  Godot, Unity and Unreal specialists. A new `blender-upbge-specialist` agent replaces them.
- `.claude/docs`, `.claude/rules`, `.claude/scripts`, `.claude/genres`, `.claude/engines`:
  the management system (coordination rules, gates, sprints, stories, ADRs, config).
- `project.yaml`, `design/`, `production/`, `docs/registry/`, `docs/engine-reference/`.

## What does not come over (overlap)
| CCGS skill | Use this instead |
|---|---|
| code-review | built-in `/code-review` (same name) |
| security-audit | built-in `/security-review` |
| brainstorm | `superpowers:brainstorming` |
| skill-test, skill-improve | `superpowers:writing-skills`, `skill-creator` |
| changelog, help, settings | old alias names of write-changelog, next-step, project-settings |

Also left out: Godot, Unity and Unreal agents and engine references, `studio-tests/`.

## Our rules win
1. `AGENTS.md` and Adam's work loop: write the plan or test first, commit; code in small
   steps, commit after each working step, push often. This replaces the CCGS rules
   "ask before each write" and "no commits without user instruction".
2. Project coordinator, threads and project memory stay the main management layer.
   The CCGS producer agent and `production/session-state/active.md` help inside one session.
3. File ownership: the engine thread owns shared engine files.
4. Engine: Blender/UPBGE (Windows download). Rules stay JavaScript and run in QuickJS
   through `game/ll_rules.py`.

## Hooks
CCGS hooks are bash scripts that run on every read, write and shell command. They are
NOT turned on (they cost tokens and time, and need Git Bash on Windows). The scripts stay
in `.claude/hooks/` so a later change can turn them on.
