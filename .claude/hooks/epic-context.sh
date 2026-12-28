#!/bin/bash
set -uo pipefail

INPUT=$(cat)
EVENT=$(printf '%s' "$INPUT" | python3 -c "import sys,json; print(json.load(sys.stdin).get('hook_event_name',''))" 2>/dev/null || true)
ROOT="${CLAUDE_PROJECT_DIR:-.}"
[ -f "$ROOT/scripts/epic-state.py" ] || exit 0
RUNNING=$(python3 "$ROOT/scripts/epic-state.py" --running --root "$ROOT" 2>/dev/null | paste -sd, - || true)
UNREVIEWED=""
if printf '%s' "$INPUT" | grep -Eq '"source": *"startup"'; then
  UNREVIEWED=$(cd "$ROOT" && python3 scripts/retro.py pending --timeout 5 2>/dev/null || true)
fi
[ -n "$RUNNING$UNREVIEWED" ] || exit 0

case "$EVENT" in
  PreCompact)
    [ -n "$RUNNING" ] || exit 0
    cat <<EOF
Epics running: $RUNNING. Their state lives on GitHub and in docs/epics/<id>/, not in this chat.
Keep in the summary: the epic ids, decisions the user made in this session (with the reason), what is
waiting on the user, and the one next step. Drop agent reports, command output, diffs, PR bodies and
logs: every one of them can be read again. End the summary with: run
"python3 scripts/epic-state.py <id>" before doing anything else.
EOF
    ;;
  SessionStart)
    python3 -c "
import json, sys
running, unreviewed = sys.argv[1:]
text = []
if running:
    text.append('Epics running: ' + running + '. If this session continues one, run python3 scripts/epic-state.py <id> before anything else; GitHub holds the state.')
if unreviewed:
    text.append('Merged without a retrospective: ' + unreviewed + '. When the work the user asked for is done, run /retro without asking; the user wants its PR opened automatically and merges it themself.')
print(json.dumps({'hookSpecificOutput': {'hookEventName': 'SessionStart', 'additionalContext': ' '.join(text)}}))
" "$RUNNING" "$UNREVIEWED"
    ;;
esac
exit 0
