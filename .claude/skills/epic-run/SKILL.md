---
name: epic-run
description: Approve an epic's spec and build it with agents - task issues, implementers in worktrees by dependency, independent checks on every task PR, a capped fix loop, merges into the epic branch, integration, a final PR. The user typing /epic-run is the approval. Run it again to resume.
argument-hint: "<epic id>"
disable-model-invocation: true
---

# /epic-run

Epic: `$ARGUMENTS`

Typing this command approves the spec as it is on `origin/epic/<id>` now; nothing else does. You
orchestrate and write no product code. GitHub is the state: start every session, and every turn after
a compaction, with `python3 scripts/epic-state.py <id> --root .claude/worktrees/epic-<id>`.
Run commands from the main checkout.

- Requirements and flows do not change after approval; a needed change goes back to the user (step 6).
- Never push to `main`, force-push, use `--admin`, or merge red or unverified work.
- At most three implementers at once, never two whose `Files` overlap.
- Keep your context small: prompts carry ids and paths; agents write reports to files; answer a
  report in one line until the last one for that PR is in.

## 1. Approve

Require the three docs on `origin/epic/<id>`, an open epic PR, no open question, and status `in-review`
(or `running`: resume from the state). In `.claude/worktrees/epic-<id>` set `status: running`,
`approved_by`, `approved_at` and `approved_spec_sha`; commit `docs(epic): approve spec at <sha>`; push;
comment on the epic PR.

## 2. Task issues

`scripts/setup-labels.sh`. For each task without an issue: `gh issue create --label task --title
"[<id>/T<k>] <title>"` with its section as the body. Write the numbers into tasks.md, commit, push.

## 3. Build what is ready

```text
Epic: <id>   Epic PR: #<m>   Task: T<k> - <title>   Task issue: #<t>
Base: origin/epic/<id>       Branch: task/<id>/T<k>
Spec: docs/epics/<id>/ - your section of tasks.md, and what it cites.
Skill: <Skill>   Verify: <Verify>   Evidence: <Evidence>
Return the JSON status block your instructions define.
```

`python3 scripts/worktree.py gc --apply`, then one background `implementer` per ready task. Start the
next as soon as its dependencies merge. `NEEDS_SPLIT` without a changed requirement: record it in the
Change log and go on.

## 4. Check, fix, merge

Check as in `.claude/skills/issue/SKILL.md` step 3, with base `origin/epic/<id>`, worktree
`review-<id>-T<k>` and the task's Reviewers. Three fix rounds at most. Then:

```bash
python3 scripts/merge-task.py <pr> --issue <t> --reports <scratch>/reports/<pr> \
  --review-worktree .claude/worktrees/review-<id>-T<k>
```

Run it from the main checkout: it checks the reports, the evidence, the description and CI, merges exactly
the commit that was checked, and closes the issue. Then
`git -C .claude/worktrees/epic-<id> pull --ff-only`, so the next state you read is current.

## 5. Integrate and finish

When every task is merged: `status: integrating`; `verifier` and `game-reviewer` on the epic branch
(the whole game, start to win and restart), `asset-reviewer` if assets changed. Findings become fix
tasks, two rounds at most.

Then `status: done`, push, write the final description from the template (remove "How to approve"),
check it with `--draft false`, `gh pr edit`, and only then `gh pr ready`.

- `merge_policy: human` (default): comment what to play and look at, and stop.
- `merge_policy: auto`: merge when every check is green, every task closed, nothing `needs-human`.

Report requirements and their status, what was not verified, and what waits on the user.

## 6. Escalate

Label `needs-human`; comment what was tried, the finding, the decision needed, your recommendation. Keep
running independent tasks. A design change: propose it on the epic PR and stop; the user revises with
`/epic <id>` and approves again.
