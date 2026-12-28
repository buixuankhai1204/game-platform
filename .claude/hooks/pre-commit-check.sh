#!/bin/bash
set -uo pipefail

INPUT=$(cat)
field() { printf '%s' "$INPUT" | python3 -c "import sys,json; d=json.load(sys.stdin); print($1 or '')" 2>/dev/null; }
COMMAND=$(field "d.get('tool_input',{}).get('command')")
COMMIT='(^|&&|;|\||\()[[:space:]]*([A-Z_]+=[^[:space:]]*[[:space:]]+)*git([[:space:]]+-[Cc][[:space:]]+[^[:space:]]+)*[[:space:]]+commit([[:space:]]|$)'
printf '%s' "$COMMAND" | grep -qE "$COMMIT" || exit 0

DIR=$(field "d.get('cwd')")
cd "${DIR:-.}" 2>/dev/null || exit 0
TARGET=$(printf '%s' "$COMMAND" | python3 -c "
import re, sys
m = re.findall(r'git\s+-C\s+(\S+)|(?:^|&&|;|\n)\s*cd\s+([^\s;&]+)', sys.stdin.read())
print(next((a or b for a, b in reversed(m)), ''))")
TARGET="${TARGET%\"}"; TARGET="${TARGET#\"}"
if [ -n "$TARGET" ]; then cd "$TARGET" 2>/dev/null || true; fi
cd "$(git rev-parse --show-toplevel 2>/dev/null)" 2>/dev/null || exit 0
[ -f package.json ] || exit 0

CHANGED=$(git status --porcelain --untracked-files=all | cut -c4-)
SCRIPTS=""
printf '%s\n' "$CHANGED" | grep -qE '\.(ts|mts|mjs|js|json|html)"?$' && SCRIPTS="lint format:check typecheck"
printf '%s\n' "$CHANGED" | grep -qE '^"?public/assets/' && SCRIPTS="$SCRIPTS check:assets"
printf '%s\n' "$CHANGED" | grep -qE '^"?(src/|docs/scenes\.md)' && SCRIPTS="$SCRIPTS check:scenes"
[ -n "$SCRIPTS" ] || exit 0
if [ ! -d node_modules ]; then
  echo "Commit blocked: node_modules is missing, so nothing can be checked. Run: npm ci" >&2
  exit 2
fi

LOGS=$(mktemp -d)
trap 'rm -rf "$LOGS"' EXIT
for script in $SCRIPTS; do
  ( npm run --silent "$script" >"$LOGS/$script" 2>&1 || touch "$LOGS/$script.failed" ) &
done
wait
FAILED=0
for script in $SCRIPTS; do
  if [ -e "$LOGS/$script.failed" ]; then
    FAILED=1
    { echo "npm run $script failed in $PWD:"; tail -40 "$LOGS/$script"; } >&2
  fi
done
[ "$FAILED" = 0 ] || { echo "Commit blocked." >&2; exit 2; }
