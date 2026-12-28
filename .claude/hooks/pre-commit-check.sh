#!/bin/bash
set -uo pipefail

COMMAND=$(python3 -c "import sys,json; print(json.load(sys.stdin).get('tool_input',{}).get('command',''))" 2>/dev/null)
echo "$COMMAND" | grep -qE '(^|&&|;|\|)[[:space:]]*git[[:space:]]+commit\b' || exit 0

cd "$(git rev-parse --show-toplevel)" || exit 0
STAGED=$(git diff --cached --name-only --diff-filter=ACMRD)
[ -n "$STAGED" ] && [ -f package.json ] || exit 0
if [ ! -d node_modules ]; then
  echo "note: node_modules missing, skipping checks (run: npm ci)" >&2
  exit 0
fi

SCRIPTS=""
echo "$STAGED" | grep -qE '\.(ts|mjs|js|json|html)$' && SCRIPTS="lint format:check typecheck"
echo "$STAGED" | grep -q '^public/assets/' && SCRIPTS="$SCRIPTS check:assets"

for script in $SCRIPTS; do
  if ! out=$(npm run --silent "$script" 2>&1); then
    printf 'npm run %s failed:\n%s\nCommit blocked.\n' "$script" "$out" >&2
    exit 2
  fi
done
exit 0
