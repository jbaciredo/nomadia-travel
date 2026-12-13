---
name: spec
description: SDD phase 1. Investigates the code, clarifies doubts and writes STATE.md and spec.md (requirements, scenarios, acceptance criteria) for a new change. Writes no code.
argument-hint: "Title: … | Description: …"
disable-model-invocation: true
---

# /sdd:spec — Investigate and specify

Arguments: $ARGUMENTS — if title or description is missing, ask.

## Step 0 — Configuration
Read `./.claude/sdd-config.md`. If it doesn't exist, suggest `/sdd:init` and stop.

## Step 1 — Key
kebab-case from the title, no accents or filler words: "Customer sign-up" → `customer-signup`.
If `[SPECS_DIR]/[key]/` exists, ask whether to continue it or pick another key.

## Step 2 — Investigate (no code)
1. `PROJECT_GUIDE` and the relevant living documentation.
2. Modules involved, relevant files and related code.
3. Previous specs and ADRs on the topic; `git log --oneline -10`.

## Step 3 — Clarify
List the doubts that change requirements (max 5, most important first), each with options and a
recommendation. Wait for the answer. Anything unconfirmed goes under `## Assumptions`; never fill gaps silently.

## Step 4 — `[SPECS_DIR]/[key]/STATE.md`
```markdown
# State: [key]
[title] — [one-line description]

## Phases
- [x] /sdd:spec — [date]
- [ ] /sdd:plan
- [ ] /sdd:apply
- [ ] /sdd:verify

## Tasks
(pending /sdd:plan)

## Notes to resume
-

## Blockers
None
```

## Step 5 — `[SPECS_DIR]/[key]/spec.md`
```markdown
# Spec: [title]

## Description
## Modules involved
## Users and permissions
## Requirements
1. [verifiable]
## Scenarios
### 1: [happy path]
- Given … When … Then …
### 2: [error / permission denied / invalid data]
## Acceptance criteria
- [ ] AC-1: [checkable with a test or a concrete check]
## Assumptions
## Out of scope
```
Examples always use fictitious data.

## Summary
Key, spec path, acceptance criteria and assumptions. **Wait for approval** before `/sdd:plan`.
