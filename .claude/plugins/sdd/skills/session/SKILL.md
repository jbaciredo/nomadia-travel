---
name: session
description: Session management. With no argument, resumes work (active spec, git status, next step). With "close", saves notes to resume in the active STATE.md and warns about uncommitted changes.
argument-hint: "[close]"
disable-model-invocation: true
---

# /sdd:session — Resume or close

Arguments: $ARGUMENTS

State lives only in the `STATE.md` files under `[SPECS_DIR]`: there is no separate session file.

## No argument — Resume
1. Read the config and `PROJECT_GUIDE`.
2. `git log -3 --oneline` and `git status --short`.
3. Find `[SPECS_DIR]/*/STATE.md` with any `[ ]` box. None → "Ready for /sdd:spec".
   One → use it. Several → ask which to continue.
4. Read its `## Notes to resume` and `## Blockers`.
5. Answer in 3 lines: where we were · what's left · exact next command.

## `close` — Save before closing
1. Check that tasks done today are `[x]` in `tasks.md` and `STATE.md`.
2. Rewrite `## Notes to resume` in the active STATE.md (max ~15 lines) with what **isn't in any
   file**: hypotheses in progress, why something was discarded, decisions still needing an ADR,
   exact next command. Update `## Blockers`.
3. `git status --short`: if there are changes, warn and ask whether to commit. Don't commit on your own.
