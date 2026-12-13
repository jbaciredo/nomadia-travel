---
name: plan
description: SDD phase 2. From an approved spec.md, writes design.md, any needed ADRs and tasks.md with dependencies and a done criterion, and checks that every acceptance criterion is covered.
argument-hint: "[optional key]"
disable-model-invocation: true
---

# /sdd:plan — Design and tasks

Arguments: $ARGUMENTS

## Step 0 — Context
Config and key (argument or the only active spec; if there are several, ask). Check `/sdd:spec` is `[x]`
in STATE.md. Read `spec.md`, `PROJECT_GUIDE`, `DOCS_DIR/architecture.md` and related ADRs.

## Step 1 — ADRs (only if needed)
Write one when the decision is hard to reverse, rules out real alternatives, changes a contract between
modules or the data model, or affects security or personal data.
Name: `[ADR_DIR]/ADR-[TIMESTAMP]-[key].md`, with `TIMESTAMP = date -u +%Y%m%d%H%M%S` (never sequential).
```markdown
# ADR [TIMESTAMP] — [title]
**Status:** Proposed · **Spec:** [path]
## Context
## Decision
## Rejected alternatives
## Consequences
```

## Step 2 — `design.md`
```markdown
# Design: [title]
## Files (create / modify)
| Path | What it does or what changes |
## Data
New or changed schema and migration.
## Contracts
Types, endpoints, errors, permissions.
## Flow
## Tests
What each level tests (unit, integration, e2e).
## ADRs
```
Rules: **no constant, enum or state without its literal value**; explicit parameters on calls to
external services; same level of detail for pieces of the same kind.

## Step 3 — `tasks.md`
```markdown
# Tasks: [title]
- [ ] T01: [description]
  - Module: …
  - Files: `path`
  - Depends on: —
  - Done when: [concrete test or check]
  - Covers: AC-1
```
A good task: at most 3 files (excluding tests), verifiable on its own, ~30 min. Migrations are separate tasks.
Usual order: data → contracts → logic → UI → e2e.

## Step 4 — Consistency
Check before handing over: every acceptance criterion has a task that `Covers` it; no task falls
outside the spec; design and spec don't contradict each other; no constants without values. If the
problem is in the spec, report it and stop.

## Step 5 — State
STATE.md → `- [x] /sdd:plan — [date]` and the task list under `## Tasks`.

## Summary
Design decisions, ADRs, tasks with dependencies and the consistency result.
**Wait for approval** before `/sdd:apply T01`.
