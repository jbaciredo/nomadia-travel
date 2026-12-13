# SDD — `sdd` plugin for Claude Code

Spec-driven development in its minimal form: **specify before designing, design before coding, and
take nothing as done without evidence**. Stack-agnostic: paths and commands are configured in each
project's `.claude/sdd-config.md`.

## Installation
```bash
claude --plugin-dir ./.claude/plugins/sdd # or install it from your marketplace
```
Then, in the project: `/sdd:init`.

## Flow
```
/sdd:spec → /sdd:plan → /sdd:apply T01…Tn → /sdd:verify
```
**Explicit approval** from the owner between phases. Each phase checks in `STATE.md` that the previous one is done.

| Skill | What it does |
|---|---|
| `/sdd:init` | Creates the config, detects modules and real commands, creates folders |
| `/sdd:spec` | Investigates without writing code, clarifies doubts, writes `STATE.md` and `spec.md` |
| `/sdd:plan` | `design.md`, ADRs if needed and `tasks.md`, with a coverage check |
| `/sdd:apply` | One task with TDD; test, typecheck and lint |
| `/sdd:verify` | Evidence per criterion, full suite, isolated review, living documentation |
| `/sdd:fix` | Single bug: root cause → failing test → minimal fix |
| `/sdd:session` | Resume work; `close` saves notes for the next session |

All are manually invoked: only the user launches them.

## Files per change
```
[SPECS_DIR]/[key]/STATE.md  spec.md  design.md  tasks.md   ← versioned; STATE.md is the source of truth
[ADR_DIR]/ADR-[TIMESTAMP]-[key].md                         ← UTC TIMESTAMP, never sequential
```

## Components
- **SessionStart hook**: lists active specs and git status. Only runs if the config exists.
- **`code-reviewer` agent**: reviews the diff against spec and design without knowing the implementer's reasoning.
- **Template** `templates/sdd-config.md`.

## Principles
1. No code until the spec and plan are approved.
2. Doubts that change requirements are asked; anything unconfirmed is written down as an assumption.
3. No constant without a value in the design.
4. Small tasks (≤ 3 files), each with its own "Done when".
5. Test first; never continue with a failing test.
6. A criterion without evidence is not met.
7. Specs describe changes; living documentation describes the current system.
