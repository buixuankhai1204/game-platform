# Workflow changes and whether they helped

One row for each change a `/retro` made. "Before" and "Expect" are numbers from `scripts/retro.py facts`.
A later `/retro` fills in the verdict: keep, revise or remove.

| Date | Change | Cause | Before | Expect | Judge after | Verdict |
|---|---|---|---|---|---|---|
| 2026-12-29 | `testing` skill: tests that judge no pixels skip drawing, simulations stay within a second | #26, #29, #30, #35, #36: tests timed out on GitHub, which has no graphics chip | PRs with a red CI commit: 7 of 15 | at most 2 of 10 | 10 more merged PRs | |
| 2026-12-29 | `merge-task.py` refuses to merge while the epic branch is red | after #26 the epic branch stayed red until #29, and nobody was told | 6 red runs on the epic branch in 15 merges | at most 1 in 10 merges, and no task merged on top of it | the next epic | removed on 2026-12-29 by the user: waiting for GitHub on every task PR cost 5 to 6 minutes a merge. CI now counts only before `main` |
| 2026-12-29 | `implementer`: commit and push each working step, and before a test experiment | #36 was stopped three times; drafts were passed on by hand, one with a line missing | 186 min building #36, median 29 | no lost draft; no PR above 3 times the median | the next epic | |
| 2026-12-29 | `hooks/no-long-sleep.py` refuses a `sleep` over 2 seconds; the user asked for it | agents slept 3 to 170 s at a time, watched logs in loops, and waited for GitHub's checks | commands with a `sleep`: 316 of 948 agent minutes in epic 44, added up over agents working side by side | under 5% of command time | the next epic | |
