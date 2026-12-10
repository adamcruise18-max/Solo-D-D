# Last Light: Portland — Claude Code instructions

@AGENTS.md

This repo also carries an adapted copy of **Claude Code Game Studios** (CCGS,
MIT, `.claude/CCGS-LICENSE`): studio agents, skills, sprints, stories, ADRs and gates.
What was changed and why: `production/CCGS-PORT.md`. Where CCGS text and `AGENTS.md`
or this file differ, `AGENTS.md` and this file win.

## Technology Stack

- **Engine**: Blender / UPBGE (Windows download). See `docs/engine-reference/blender/VERSION.md`.
- **Language**: Python (UPBGE logic, `game/`) + JavaScript rules (`src/`, bundled to `game/rules.js`)
- **Version Control**: Git; work on a branch, PR to `main`; Adam merges
- **Build System**: `npm run build:rules`, `npm run build`
- **Asset Pipeline**: `.glb` export from `tools/blender/`, terrain from `tools/topo/`
- **Engine agent**: `blender-upbge-specialist` (Godot, Unity and Unreal agents were removed)

## Skills that CCGS had but we use other tools for

| CCGS | Use instead |
|---|---|
| `/code-review` | built-in `/code-review` |
| `/security-audit` | built-in `/security-review` |
| `/brainstorm` | `superpowers:brainstorming` |
| `/skill-test`, `/skill-improve` | `superpowers:writing-skills`, `skill-creator` |

## Project Structure

@.claude/docs/directory-structure.md

## Engine Version Reference

<!-- ENGINE-REFERENCE-IMPORT: the line under this comment is engine-specific,
     and there is none until an engine is set. /setup-engine, the grow's record
     step and /project-settings (engine.name) write
     @docs/engine-reference/<engine>/VERSION.md here for the chosen engine. Skills
     that need the pinned version read that file on demand either way. -->
@docs/engine-reference/blender/VERSION.md

## Technical Preferences

`project.yaml` at the repo root is the primary config store — engine, specialists,
naming, platform, performance, modes. Skills resolve it via `resolve_config`
(see `.claude/docs/config-resolution.md`).

`.claude/docs/technical-preferences.md` is the **legacy fallback**, read on demand
when a key is absent from `project.yaml`. It is not imported here: before
`/setup-engine` runs it is almost entirely `[TO BE CONFIGURED]` placeholders, and
after it runs `project.yaml` holds the real values.

## Coordination Rules

@.claude/docs/coordination-rules.md

## Collaboration Protocol (adapted: Adam's work loop wins)

The CCGS rules "ask before every file write" and "no commits without user
instruction" do NOT apply here. Use Adam's work loop instead:

1. Write the plan, spec or test first and commit it.
2. Change code in small steps. Commit after each working step. Push often.
3. Do reversible steps (branch, commit, PR, file edits) without waiting. Say what you did.
4. Ask first only for: scope changes, file deletions, save-shape (schema) changes,
   and anything that cannot be undone (`automation_always_ask` in project.yaml).
5. Adam reviews and merges PRs. Never push to `main`.
6. The project coordinator, its threads and project memory are the main management
   layer. Studio agents, sprints and stories work inside that, not instead of it.

## Coding Standards

@.claude/docs/coding-standards.md

## Context Management

Read `.claude/docs/context-management.md` on demand — it is a reference, not
session context. Two of its conventions are load-bearing and cited by name
elsewhere in the repo, so they are restated here rather than lost:

- **`production/session-state/active.md` is the session checkpoint.** The file is
  the memory, not the conversation. Read it first after any compaction, crash, or
  `/clear`.
- **Helpers in `.claude/scripts/` emit observations, never verdicts.** A script
  that scores or judges will eventually contradict a mode or override it cannot
  see. (Cited by `artifact-check.sh` and `adr-dep-graph.sh`.)
