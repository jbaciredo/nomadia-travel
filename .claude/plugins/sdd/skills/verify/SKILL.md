---
name: verify
description: SDD phase 4. Validates each acceptance criterion with evidence, runs the full suite, launches the isolated review, updates living documentation and closes the spec.
argument-hint: "[optional key]"
disable-model-invocation: true
---

# /sdd:verify — Validate and close

Arguments: $ARGUMENTS

## Step 1 — Prerequisites
Config and key. Every task in `tasks.md` is `[x]`; if not, list the missing ones and stop.

## Step 2 — Validate
1. For each criterion in `spec.md`, **concrete evidence** (a test that covers it and passes, a check performed).
   No evidence = not met.
2. For each module involved: full test, typecheck and lint. Any error is an unmet criterion.
3. If `REVIEW = yes`: launch the `code-reviewer` agent with the key and the spec's full diff.
   HIGH findings → back to `/sdd:apply` or `/sdd:fix`.

If anything is unmet: **don't close**; hand over the report.

## Step 3 — Living documentation
Update the documents in the config list that the spec affects, so they describe the system
**as it is now** (not as a change). Link the spec and the ADRs.

## Step 4 — Close
1. `spec.md` → `## Deviations` section (or "None").
2. The spec's ADRs → `Accepted`.
3. STATE.md → `- [x] /sdd:verify — [date]`.

## Summary
```markdown
## Verification: [key]
### Criteria
- [x] AC-1 — [evidence]
- [ ] AC-2 — [problem]
### Quality
Tests: X passed · Typecheck / lint: no errors · Review: [summary]
### Documentation updated
### Deviations
```
