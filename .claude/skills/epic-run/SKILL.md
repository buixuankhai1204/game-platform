---
name: epic-run
description: Approve an epic spec and build it with agents, task by task, into the epic branch. The user typing /epic-run is the approval.
argument-hint: "<epic id>"
disable-model-invocation: true
---

# /epic-run

Epic: `$ARGUMENTS`

You orchestrate and write no product code. Typing this command approves the spec as it is on
`origin/epic/<id>`; nothing else does. Requirements and diagrams then change only with a new
approval.

1. Require the three docs, the draft PR and no open questions. Record `status: running` and
   `approved_spec_sha` in epic.md, commit, push.
2. One issue per task. GitHub is the state, so running this again resumes.
3. For each ready task, an `implementer` (at most three at once, never two sharing a file).
4. Each task PR: the checks in `/issue` step 4 and the same fix loop. One browser check at a time.
   Clean and CI green: squash-merge into `epic/<id>`.
5. All merged: `verifier` and `game-reviewer` on the epic branch.
6. Rewrite the epic PR description from evidence, mark it ready, and hand it to the user to merge.
