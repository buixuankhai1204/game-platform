---
name: epic-run
description: Approve an epic's spec and build it with agents - task issues, implementers in worktrees by dependency, independent checks on every task PR, a capped fix loop, merges into the epic branch, integration, a final PR. The user typing /epic-run is the approval. Run it again to resume.
argument-hint: "<epic id>"
disable-model-invocation: true
---

# /epic-run

Epic: `$ARGUMENTS`

Typing this command approves the spec as it is on `origin/epic/<id>` now; nothing else does.
One exception: a pick recorded on a `/clones` batch issue also approves that epic.
You orchestrate and write no product code. GitHub is the state: start every session, and every turn after
a compaction, with `python3 scripts/epic-state.py <id> --root .claude/worktrees/epic-<id>`.
Run commands from the main checkout.

- Requirements and flows do not change after approval; a needed change goes back to the user (step 6).
- Never push to `main`, force-push, use `--admin`, or merge red or unverified work.
- Run as much side by side as is safe: at most four implementers at once, never two editing the same file
  at the same time. Dependencies decide when a task merges, not when it starts (step 3).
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
next as soon as its dependencies merge. At most two full browser suites run on this machine at once, one in a
checkout: with a third, farm tests time out. Tell each agent whether another one runs.

**Start ahead** with every free place: a waiting task starts on the files in its `Files` list that no
running or waiting task before it changes, mostly new ones. Add to its prompt: the files it may touch now; the
shape of any data it shares with a task built at the same time; "run `npm run check`, push, open no PR,
return `PREPARED`". When its dependencies are merged, message the same implementer: merge
`origin/epic/<id>` into the branch, finish the shared files, run the browser tests, open the
PR. Only then is it checked and merged, as every task is. A `Before it starts` condition holds here too.

`NEEDS_SPLIT` without a changed requirement: record it in the
Change log and go on.

## 4. Check, fix, merge

Start all checks of a PR in one message; other tasks go on meanwhile. The user playing a build holds up
nothing. Check as in `.claude/skills/issue/SKILL.md` step 3, with base `origin/epic/<id>`, worktree
`review-<id>-T<k>` and the task's Reviewers. Three fix rounds at most. Then:

```bash
python3 scripts/merge-task.py <pr> --issue <t> --reports <scratch>/reports/<pr> \
  --review-worktree .claude/worktrees/review-<id>-T<k>
```

Run it from the main checkout: it checks the reports, the description and any evidence that is there, merges
exactly the commit that was checked, and closes the issue. Nobody waits for GitHub's CI on a task PR: the verifier has run
the same checks, and CI runs once every task is merged (step 5). Then
`git -C .claude/worktrees/epic-<id> pull --ff-only`, so the next state you read is current.

## 5. Integrate and finish

When every task is merged: `status: integrating`; `verifier` and `game-reviewer` on the epic branch
(the whole game, start to win and restart), `asset-reviewer` if assets changed. In the same message start
GitHub's CI, whose Linux finds what a Mac does not: `gh workflow run ci.yml --ref epic/<id>`, then
`gh run watch <run> --exit-status` in the background. Findings and a red run become fix tasks, two rounds at
most.

Evidence comes once, now: on the finished epic branch run
`EVIDENCE_DIR=docs/epics/<id>/evidence npm run test:e2e`, look at every picture, fix what is wrong, commit
them, and `python3 scripts/evidence.py check --epic <id>` must pass.

Then `status: done`, push, write the final description from the template (remove "How to approve"),
check it with `--draft false`, `gh pr edit`, and only then `gh pr ready`. That starts its CI; watch it in
the background as above. Until it is green, do not comment what to play or tell the user the epic is ready.

- `merge_policy: human` (default): comment what to play and look at, and stop. Once the user has
  merged, run `/retro <id>` without asking: here if they say so, else the next session does.
- `merge_policy: auto`: merge when every check is green, every task closed, nothing `needs-human`; then
  `/retro <id>`.

Report requirements and their status, what was not verified, and what waits on the user.

## 6. Escalate

Label `needs-human`; comment what was tried, the finding, the decision needed, your recommendation. Keep
running independent tasks. A design change: propose it on the epic PR and stop; the user revises with
`/epic <id>` and approves again.
