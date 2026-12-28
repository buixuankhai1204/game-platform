---
name: pr-writeup
description: Write a PR description a person can review in minutes, built from the diff and real check output.
---

# PR description

Sources: the diff, the contract, commands actually run, review findings. Never memory.

- What changed lists what a player or developer will notice, not file names.
- Flow diagram: Mermaid of the changed flow, or "No runtime flow changes."
- Verification names exact commands and results; anything not run is listed with the reason.
- Player-visible changes show screenshots.

Templates: `templates/issue-pr.md` (also for hand-made PRs, without `Closes`),
`templates/task-pr.md`, `templates/epic-pr.md`. Check with
`python3 scripts/check-pr-body.py --head <branch> --draft <true|false> --body-file <file>`.
