---
name: apply
description: SDD phase 3. Implements ONE task from tasks.md with TDD, runs the module's test, typecheck and lint, and ticks the task in tasks.md and STATE.md.
argument-hint: "T01 [key]"
disable-model-invocation: true
---

# /sdd:apply — Implement one task

Arguments: $ARGUMENTS — if no task is given, ask which one.

## Step 0 — Context
Config and key. In `tasks.md`, find the task and check its dependencies are `[x]` (if not, stop).
Read `spec.md`, `design.md` and `PROJECT_GUIDE`.

## Step 1 — Implement
```
NEVER go beyond what the task describes or touch files outside it.
NEVER make a design decision that isn't in the spec or design: stop and ask.
NEVER continue with a failing test.
NEVER use real people's data in tests or fixtures.
```
1. Test first: it must fail for the expected reason.
2. Implement until it passes.
3. In the module: `cd [path] && [Test]`, `[Typecheck]`, `[Lint]`. If a command is missing, say so; don't invent one.

## Step 2 — State
Tick `[x] Txx` in `tasks.md` **and** in `STATE.md`. If no tasks remain, tick `/sdd:apply` `[x]`.

## Summary
- Files touched
- Actual test / typecheck / lint results
- Next task (or `/sdd:verify`)
- Suggested commit `type(scope): description` — **don't commit unless asked**
