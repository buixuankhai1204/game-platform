# Retro: Same Hen Twice

Written on 29 December 2026 with 14 of 16 tasks merged; the numbers stop there. What came after is under
"Since then".
Numbers come from GitHub, the Change log in `tasks.md` and the session's own records.

## In numbers

| What | Number |
|---|---|
| From the first spec to T12 merged | about 5 hours on 28 December |
| Follow-up (T13, T14) | T14 the same evening, T13 the next morning |
| Task PRs merged | 15 for 14 tasks (T2 took two) |
| Lines added in a task PR | 537 on average; 11 of 15 above the planned 400; T8 had 1,097 |
| Blocking or major findings before a merge | 18 |
| Red runs on GitHub | 20: 14 on task branches, 6 on the epic branch |
| Agents started | 56, of which 14 were stopped by the user |

Cost in tokens, not money:

| Who | Agents | Written | Read again from cache |
|---|---|---|---|
| Implementers | 20 | 1.01 M | 93 M |
| The coordinating session | 1 | 0.31 M | 103 M |
| Game reviewers | 10 | 0.26 M | 31 M |
| Code reviewers | 14 | 0.21 M | 17 M |
| Verifiers | 8 | 0.11 M | 10 M |
| Spec and asset reviewers | 4 | 0.07 M | 1 M |

## What went well

- **The first task was playable**, so every later one could be tried in a browser.
- **Reviews found real bugs that all tests missed.** Examples: a second tab could lower the saved level, and a
  wrong path would have left the game silent without an error.
- **Playing found what reading could not.** T13's first version passed its tests and calmed the numbers in the
  rules, while the hens on screen twitched as much as before.
- **Starting tasks ahead, side by side,** kept work going during reviews. T10, T11 and T12 merged within about
  half an hour of each other.
- **The user's comments made the game better:** 3D, a hen more each level, real earth, soft shadows, WASD.

## What did not go well

1. **Slow tests on GitHub.** GitHub draws without a graphics chip. The cause is known for 11 of the 20 red runs: 9 were
   slowness, one a race in a sound test and one a layout test. None of the 9 was a fault a player would meet.
2. **The epic branch itself was red six times,** four of them in a row after T8's merge, and again around
   T10's. T8 had been green on its own branch. Nothing in the workflow stopped or warned us.
3. **Work was lost or repeated when an agent was stopped.** Uncommitted drafts had to be found and handed over.
   T13 needed three agents, and one draft lacked a line that a test experiment had removed.
4. **A known fault waited too long.** Reviews of T6 and T8 noted that the farmer walks through hens. It became a
   task only after T12 and was the hardest one to finish.
5. **Tasks were too big.** T8, T12, T13 and T1 were about twice the planned size, or more.
6. **A false alarm in our own tool.** `epic-state.py` calls a PR red when GitHub cancelled an old run because a
   newer one replaced it. T13 was shown as red while it was green.
7. **T13 went in unreviewed,** at the user's wish. The final check has to make up for it.

## What to change

The user chose 1, 2 and 3; they are on `main` since #39. The rest is open.

| # | Change | Where | Solves |
|---|---|---|---|
| 1 | Browser tests skip drawing unless they judge pixels; a simulation in a unit test takes at most 1 second here | `testing` and `three` skills | 1 |
| 2 | Before each merge, look at the epic branch's last run; red means fix that first | `/epic-run`, `merge-task.py` | 2 |
| 3 | Implementers commit and push after each working step, and experiment only on committed code | `implementer` agent | 3 |
| 4 | A done-when line about movement or look is measured on what is drawn, not on the rules behind it | `/epic` templates, `testing` skill | T13's false success |
| 5 | After the first playable task and halfway, the user plays, and faults they mind become tasks at once | `/epic-run` | 4 |
| 6 | `epic-state.py` looks only at the newest run of each check | `scripts/` | 6 |
| 7 | The spec review splits any task likely to pass 400 lines | `spec-reviewer` agent | 5 |

Start with 1, 2 and 3: they cost little and go straight at the lost time.

## Since then

- T15 (WASD) and T16 were added and merged. T15 was red on GitHub once, for a test that measured speed before
  both keys were down.
- The final check approved T13's movement and T9's late commits, which had gone in unreviewed.
- Its first run on GitHub was red: a test drew every frame while it waited for a hen to stand sideways. T16
  fixed it, and its review found a fault in the first version of the fix.

## Not known

- Why the other 9 runs were red: GitHub could not be reached while this was written.
- What the epic cost in money, and how long people waited for each step.
- How the game runs and sounds on a real phone, in Safari and in Firefox.
