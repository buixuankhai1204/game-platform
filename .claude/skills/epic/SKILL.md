---
name: epic
description: Turn a feature or a new game into a spec the user can review - requirements, design with flow diagrams, task waves - as a draft PR. Writes no code.
argument-hint: "<issue number | description | epic id to revise>"
disable-model-invocation: true
---

# /epic

Input: `$ARGUMENTS`

1. Resolve or create the GitHub issue. Id: `<number>-<kebab title>`.
2. `git worktree add .claude/worktrees/epic-<id> -b epic/<id> origin/main`.
3. Write `docs/epics/<id>/epic.md`, `design.md`, `tasks.md` from `templates/`. Docs only.
   Prefer a recorded assumption to a question. Games, art and levels are original.
4. `spec-reviewer`; fix BLOCKING and MAJOR, at most three rounds.
5. Push and open a **draft** PR with the `pr-writeup` epic template.
6. Tell the user the decisions worth their judgement, and stop. `/epic-run <id>` approves.

Revising: act only on the user's own PR comments, and clear any earlier approval.
