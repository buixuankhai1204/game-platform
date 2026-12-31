---
id: 132-three-games-from-charts
title: Three Games From the Charts
issue: 132
status: integrating
merge_policy: human
approved_by: buixuankhai1204
approved_at: 2026-12-30T10:17:46Z
approved_spec_sha: 97bffa235ac2a3232c3bc5251ebbc203929e1f42
---

# Three Games From the Charts

## Problem and outcome

A new game starts from an idea somebody has to have, and is built alone. When this is done the user types
`/clones`: it measures which casual games are new and growing, shows a shortlist with a short brief for each,
and builds the up to three games the user picks at the same time. Each arrives as its own pull request, with
an address to play it at, to be merged or refused without touching the other two.

A game takes the **mechanic** of a popular game: what the player does every few seconds. Name, theme,
characters, levels, art, sound and at least one rule are ours, as `CLAUDE.md` asks.

This epic builds the command and the ground it stands on. The first three games come from the first `/clones`
after it is merged.

## Scope

- **In:** the `/clones` command; a script that reads public store charts; a small starter game that new games
  are copied from; a layout in which a game adds only new files; what the reviewers must know about it.
- **Out:** the three games themselves; 3D clones; downloaded art or sound; a menu page that lists all games;
  putting games online; ads, payments and accounts; running `/clones` by a timer.

## Requirements

| ID | Requirement | Proven by |
|---|---|---|
| R1 | WHEN the user types `/clones` and no batch is open THE workflow SHALL list casual games released within 180 days that stand in the free charts of at least one of five countries, ordered by the number of countries and then by ratings per day. | unit: order, age limit and counting on saved chart data; by hand: one real run in under a minute |
| R2 | IF a chart cannot be read THEN THE workflow SHALL go on with the others and name the missing one; IF none can be read THEN it SHALL shortlist from web search alone and say that no numbers stand behind it. | unit: one and all sources failing |
| R3 | WHILE a game was on the shortlist of an earlier batch THE workflow SHALL not shortlist it again, whether it came from a chart or from web search. | unit: known store ids are left out; review of the skill: web finds are compared by name and address |
| R4 | WHEN the scan is done THE workflow SHALL show at most six games and recommend up to three of them, no two with the same mechanic. | by hand: `/clones scan` on real charts |
| R4a | THE brief of each game shown SHALL say its source and numbers, the loop, what is taken, what is ours, the controls, how it ends and its number of tasks. | by hand: `/clones scan` on real charts |
| R4b | IF fewer games fit THEN THE workflow SHALL show those and say how many were left out and why; IF none fit THEN it SHALL say so and open no batch. | review of the skill |
| R5 | THE workflow SHALL write no spec, branch or game before the user has picked from the shortlist; the pick, of one to three games, approves those briefs and nothing else. | review of the skill; by hand: `/clones scan` leaves only the batch issue |
| R6 | WHEN games are picked THE workflow SHALL give each its own epic issue, branch, spec of at most four tasks reviewed by `spec-reviewer`, and draft pull request. | review of the skill; not verified until the first batch |
| R7 | IF the spec or the build needs something the picked brief does not say THEN THE workflow SHALL ask the user about that game and go on with the others. | review of the skill; not verified until the first batch |
| R8 | WHILE picked games have tasks left THE workflow SHALL build them side by side, one implementer for each game and three in all. | review of the skill; not verified until the first batch |
| R9 | WHEN a game is finished THE workflow SHALL hand it over as its own ready pull request that adds files and changes none, so that the three merge or close in any order. | rehearsal: three copies of the starter on three local branches, merged in two orders without a conflict, pass `npm run check` |
| R10 | WHEN `/clones` is typed while a batch is open THE workflow SHALL continue that batch from what GitHub says, and with `scan` only report where it stands. | by hand: a second `/clones scan` finds the open batch and starts no other |
| R10a | WHEN the user discards a shortlist or drops a picked game THE workflow SHALL close what belongs to it; WHEN every picked game is merged, closed or dropped THE batch SHALL be closed. | by hand: the trial batch is discarded and the next scan starts afresh; dropping a game: not verified until the first batch |
| R11 | IF a game shows the name, characters, level layouts, art, sound or screen design of the game its mechanic comes from THEN THE reviewer SHALL report it as BLOCKING. | review of the agent files; not verified until the first batch |
| R12 | WHEN a game is started from the starter THE game SHALL at once be playable by touch and by keyboard, pause, end, restart no sooner than half a second after the end, and keep its best score. | browser: the starter; unit: a copy compiles, lints and matches its diagram |
| R13 | WHILE the tab is hidden or the game is paused THE starter SHALL stand still and count nothing. | browser: hide, wait, return; unit: a step while paused changes nothing |
| R14 | THE starter SHALL show every text inside a 375 px wide upright screen. | browser: text bounds at 375x667; evidence |
| R15 | IF the name for a new game is badly formed or already used THEN THE script SHALL write nothing and say why. | unit: both cases, and the folder is unchanged |
| R16 | THE production build SHALL not contain the starter. | unit: the page list by build mode |

## Assumptions

- A1: The user's pick in chat, with the briefs in front of them, is the approval for that batch. No second
  `/epic-run` is needed for each game. Merging into `main` stays with the user. A brief that has to change is
  approved again in chat.
- A2: Games are 2D, upright, played with one thumb or one key, in Phaser. Chart games that need 3D, many
  handmade levels, other players or a known brand are left out, and the shortlist says how many.
- A3: Pictures are drawn in code and sounds are made in the browser, so a batch never stops for a download.
  Better art is a later `/epic` for the game that deserves it.
- A4: "Viral" is measured: in how many of five countries' free charts a game stands, and its ratings in those
  countries added up and divided by its age in days. The charts are Apple's public feeds; web
  search adds browser games and hits on social media.
- A5: Three games cost about as much as an epic of twelve tasks. In epic 3 one task took 38 minutes of
  building, 20 of checking and 105,000 output tokens, so a batch is near 1.3 million output tokens.
- A6: One batch at a time.
- A7: What only a real batch can show (R6, R7, R8, R11, dropping a game in R10a) is named under "Not verified" in this epic's pull
  request. Building three games to test the command would cost what a batch costs.

## Open questions

- none
