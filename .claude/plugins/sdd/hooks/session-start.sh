#!/usr/bin/env bash
# Shows active specs and git status when a session starts.
# Only runs if the project has .claude/sdd-config.md.
set -u
ROOT="${CLAUDE_PROJECT_DIR:-$(pwd)}"
CONFIG="$ROOT/.claude/sdd-config.md"
[ -f "$CONFIG" ] || exit 0

specs="$(grep -m1 -E '^\| *`?SPECS_DIR' "$CONFIG" | awk -F'|' '{print $3}' | tr -d ' `')"
specs="${specs:-./sdd/specs}"
case "$specs" in /*) ;; *) specs="$ROOT/${specs#./}";; esac

echo "=== SDD: active specs ==="
found=0
for f in "$specs"/*/STATE.md; do
  [ -f "$f" ] || continue
  next="$(grep -m1 -- '- \[ \] ' "$f" | sed 's/- \[ \] //')"
  [ -n "$next" ] || continue
  echo "* $(basename "$(dirname "$f")") — next: $next"
  found=1
done
[ "$found" -eq 0 ] && echo "None."

if git -C "$ROOT" rev-parse --git-dir >/dev/null 2>&1; then
  echo
  echo "=== Git ==="
  git -C "$ROOT" log -1 --oneline 2>/dev/null
  echo "Uncommitted changes: $(git -C "$ROOT" status --short | wc -l | tr -d ' ')"
fi
echo
echo "Run /sdd:session to pick up where you left off."
exit 0
