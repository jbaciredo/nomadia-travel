---
name: init
description: Prepares a project for SDD - creates .claude/sdd-config.md, detects modules and their real commands, and creates the specs and ADR folders. Once per project.
disable-model-invocation: true
---

# /sdd:init — Prepare the project

1. If `./.claude/sdd-config.md` already exists, show a summary and ask before touching it.
   Otherwise, copy it from `${CLAUDE_PLUGIN_ROOT}/templates/sdd-config.md`.
2. Detect modules (root and two levels down; ignore `node_modules`, `.venv`, `dist`, `vendor`):
   `package.json`, `pyproject.toml`, `composer.json`, `go.mod`, `Cargo.toml`, `*.csproj`.
   Propose the `## Modules` table with the commands **that actually exist in those files**; if one
   doesn't exist, leave the cell empty. Ask for confirmation before writing it.
3. Create `SPECS_DIR` and `ADR_DIR` if missing (with `.gitkeep`). If `PROJECT_GUIDE` doesn't exist, say so.

## Summary
```
Config: created / reviewed
Modules: [names]
Folders created: [list]
To check by hand: [list]
Next: /sdd:spec
```
