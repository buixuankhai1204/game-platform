---
name: issues
description: Work through the backlog - triage untriaged issues, fix the ones marked ready-for-agent several at a time, one PR each, and finish with one report. The user typing /issues approves the issues the run lists.
argument-hint: "[--triage-only] [--limit N] [label filter]"
disable-model-invocation: true
---

# /issues

Arguments: `$ARGUMENTS`

1. Run `issue-triage` for `all`. With `--triage-only`, stop at its table.
2. Pick open `status: ready-for-agent` issues without `needs-human` or an open PR: by severity, then
   oldest, at most `--limit` (default 5). Show the list before starting.
3. `python3 scripts/worktree.py gc --apply`. For each, follow `.claude/skills/issue/SKILL.md` from its
   plan step, at most three implementers at once. Issues that name the same file run one after another.
4. Without asking, one `/retro` for all PRs merged in this run, in place of one after each.
5. One table: issue, PR, risk, result; then what waits on the user. Running it again continues.
