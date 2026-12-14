# SDD configuration

The only file adapted per project. Lives at `.claude/sdd-config.md`; created by `/sdd:init`.

## Paths

| Variable | Value | Description |
|----------|-------|-------------|
| `DOCS_DIR` | `./docs` | Documentation of the current system |
| `SPECS_DIR` | `./sdd/specs` | One folder per change: `[SPECS_DIR]/[key]/` |
| `ADR_DIR` | `./sdd/adr` | Architecture decision records |
| `PROJECT_GUIDE` | `./CLAUDE.md` | Project conventions |

## Modules

Skills run `cd [path] && [command]`. Empty cell = that step is skipped **and reported in the summary**.
A command is never invented.

| Module | Path | Test | Typecheck | Lint |
|--------|------|------|-----------|------|
| web | `.` | `npm test` | `npm run typecheck` | `npm run lint` |

Example:

| Module | Path | Test | Typecheck | Lint |
|--------|------|------|-----------|------|
| api | `./api` | `uv run pytest` | `uv run mypy .` | `uv run ruff check .` |
| web | `./web` | `npm test` | `npm run typecheck` | `npm run lint` |

## Living documentation

Documents that describe the system **as it is today**. `/sdd:verify` updates them when closing each spec.

- `./docs/functional.md` — behavior and business rules
- `./docs/data-model.md` — data schema
- `./docs/architecture.md` — structural decisions

## Review

| Variable | Value | Description |
|----------|-------|-------------|
| `REVIEW` | `yes` | `yes`: `/sdd:verify` runs the `code-reviewer` agent on the diff |
