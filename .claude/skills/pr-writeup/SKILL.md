---
name: pr-writeup
description: Write a PR description a person can review in minutes, built from the diff and real check output, never from memory.
argument-hint: "[PR number, or nothing for the current branch]"
---

# PR description

Sources: `git diff <base>...HEAD`, the contract, commands actually run, review reports. If the reason for
something is in none of them, say it is unknown. "As before", "every", "always" and "never" need a test or a
measurement you can name; without one, say what you did check.

- **What changed** is what a player or developer will notice, not file names.
- **Flow diagram**: Mermaid of the changed flow, or "No runtime flow changes."
- **Verification**: exact commands with counts. Anything not run is named with the reason.
- **Evidence**: only for an epic going into `main`: a screenshot of everything a player sees, committed under
  `docs/epics/<id>/evidence/` and linked at the head commit. A task PR needs none.
- Plain words, no praise, no template text left. End with this session's attribution line.

Templates: `templates/issue-pr.md` (`issue/`), `task-pr.md` (`task/`), `epic-pr.md` (`epic/`). Other
branches: the issue template without `Closes`. Check it before publishing; CI runs the same check:

`python3 scripts/check-pr-body.py --head <branch> --draft <true|false> --body-file <file>`
