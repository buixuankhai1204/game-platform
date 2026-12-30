# Workflow changes and whether they helped

One row for each change a `/retro` made. "Before" and "Expect" are numbers from `scripts/retro.py facts`.
A later `/retro` fills in the verdict: keep, revise or remove.

| Date | Change | Cause | Before | Expect | Judge after | Verdict |
|---|---|---|---|---|---|---|
| 2026-12-29 | `testing` skill: tests that judge no pixels skip drawing, simulations stay within a second | #26, #29, #30, #35, #36: tests timed out on GitHub, which has no graphics chip | PRs with a red CI commit: 7 of 15 | at most 2 of 10 | 10 more merged PRs | keep: 3 of 19 task PRs of epic 44 had a red CI commit |
| 2026-12-29 | `merge-task.py` refuses to merge while the epic branch is red | after #26 the epic branch stayed red until #29, and nobody was told | 6 red runs on the epic branch in 15 merges | at most 1 in 10 merges, and no task merged on top of it | the next epic | removed on 2026-12-29 by the user: waiting for GitHub on every task PR cost 5 to 6 minutes a merge. CI now counts only before `main` |
| 2026-12-29 | `implementer`: commit and push each working step, and before a test experiment | #36 was stopped three times; drafts were passed on by hand, one with a line missing | 186 min building #36, median 29 | no lost draft; no PR above 3 times the median | the next epic | keep: no draft known lost in epic 44; the longest builds, 93 and 96 min, were just over 3 times the median of 30 |
| 2026-12-29 | `hooks/no-long-sleep.py` refuses a `sleep` over 2 seconds; the user asked for it | agents slept 3 to 170 s at a time, watched logs in loops, and waited for GitHub's checks | commands with a `sleep`: 316 of 948 agent minutes in epic 44, added up over agents working side by side | under 5% of command time | the next epic | |
| 2026-12-30 | `playtest` and `game-reviewer`: crop each new model large, compare it with life, and call it MAJOR when it does not look or move like it | #78: the bird passed as it "reads as a bird from above"; the user then found the eagle not real and asked for it again | models the user sent back after their epic: 1, the bird | 0 | the next epic | |
| 2026-12-30 | `epic` skill and `spec-reviewer`: estimate the lines of each file, and allow 16 tasks instead of 12 | 10 of 19 task PRs in epic 44 passed 400 lines, up to 1006 | with a review record: 6 of 9 PRs over 400 lines had a serious finding in the first review, 1 of 7 under | at most 4 in 10 task PRs over 400 lines | the next epic | |
