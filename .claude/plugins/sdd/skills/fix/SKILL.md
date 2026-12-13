---
name: fix
description: Fixes a single bug - root cause, a test that reproduces it, and the minimal fix. If it touches more than 3 files or a contract between modules, use /sdd:spec.
argument-hint: "Title: … | Error: … | Repro: …"
disable-model-invocation: true
---

# /sdd:fix — Fix a bug

Arguments: $ARGUMENTS

```
NEVER fix the symptom without understanding the cause.
NEVER refactor or add features during a fix.
```

1. **Record**: create `[SPECS_DIR]/fix-[key]/STATE.md` with title, error and the phases
   `- [ ] cause` · `- [ ] test` · `- [ ] fix` · `- [ ] regressions`.
2. **Root cause**: find the file and line and explain why it fails. If you can't find it, ask.
   If it's a design problem (more than 3 files, a contract or the data model), stop and suggest `/sdd:spec`.
3. **Test**: write one that reproduces the bug and **fails before** the fix. If it doesn't fail, go back to step 2.
4. **Minimal fix**. If the bug damaged stored data, propose a correction script without running it.
5. **Regressions**: full suite, typecheck and lint for the module.
6. **ADR** only if the bug reveals a wrong design decision that could happen again.
7. Tick the phases `[x]` in the fix's STATE.md.

## Summary
```
Root cause: …
Files: …
Test added: …
Suite: X passed, 0 failed
Suggested commit: fix(scope): …
```
