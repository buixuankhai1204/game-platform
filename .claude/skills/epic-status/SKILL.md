---
name: epic-status
description: Show where an epic stands - approval, each task's PR and checks, what waits on the user, the next step. Read-only.
argument-hint: "[epic id, or nothing to list every epic]"
---

# /epic-status

Epic: `$ARGUMENTS`. Change nothing.

- No id: `git fetch origin --quiet`, then one line per `origin/epic/*` branch: id, `status` from its
  `epic.md`, epic PR number and state.
- With an id: `git worktree list` for `.claude/worktrees/epic-<id>`; run `python3 scripts/epic-state.py
  <id> --root <that worktree>`. Without the worktree, read the docs with
  `git show origin/epic/<id>:docs/epics/<id>/tasks.md` and the PRs with `gh pr list --base epic/<id>`.

End with "Waiting on you" (links, or nothing) and "Next step".
