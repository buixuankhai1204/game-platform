# Tasks: Three Games From the Charts

`scripts/epic-state.py` reads this table: keep its columns.

| ID | Title | Area | Kind | Depends on | Wave | Size | Reviewers | Issue |
|---|---|---|---|---|---|---|---|---|
| T1 | Let a game add only new files | tooling | tooling | — | 1 | S | — | #134 |
| T2 | Decide a round of the starter | gameplay | logic | — | 1 | S | — | #135 |
| T3 | Make the starter playable | gameplay | scene | T1, T2 | 2 | M | game-reviewer | #136 |
| T4 | Copy the starter into a new game | tooling | tooling | T3 | 3 | S | — | #137 |
| T5 | Measure which casual games are new and growing | tooling | tooling | — | 1 | M | — | #138 |
| T6 | Teach the agents about small games and originality | tooling | docs | T1 | 2 | S | — | #139 |
| T7 | Write the clones command | tooling | docs | T4, T5, T6 | 4 | M | — | #140 |
| T8 | Fix what the starter would pass on | gameplay | scene | T3 | 3 | S | game-reviewer | #146 |
| T9 | Refuse a name git would ignore, and test the starter's words | tooling | tooling | T4, T8 | 4 | S | — | #152 |

Kinds: `logic`, `scene`, `level`, `asset`, `tooling`, `docs`. `verifier` and `code-reviewer` always run.

## T1 - Let a game add only new files

- **Goal:** A new page, scene folder or logic folder is built and checked without editing a list.
- **Requirements:** R9, R16
- **Flows:** D3, D4
- **Skill:** testing
- **Files:** `vite.config.ts`, `eslint.config.js`, `scripts/pages.mjs`, `scripts/pages.d.mts`,
  `scripts/scenes.mjs`, `scripts/scenes.d.mts`, `scripts/check-scenes.mjs`, `tests/unit/pages.test.ts`,
  `tests/unit/scenes.test.ts`, `tests/unit/eslint.test.ts`
- **Done when:**
  - [ ] the build takes every `.html` file in the root folder; `starter.html` only when the mode is not
        `production`
  - [ ] today's build still holds exactly `index.html` and `coin-room.html`, checked once by hand in the PR;
        the unit test uses made-up file lists, so that a new game never changes it
  - [ ] `npm run check:scenes` compares every `src/games/<slug>/scenes/` and `main.ts` with
        `src/games/<slug>/scenes.md`, names the game in its message, and passes while `src/games/` does not exist
  - [ ] a game folder without `scenes.md` is an error that names the file to write
  - [ ] `src/logic/` cannot import from `src/games/`
- **Verify:** `npm run check`, `npm run test:e2e`
- **Evidence:** `none` (nothing a player sees)
- **Out of scope:** moving the coin room or the farm

## T2 - Decide a round of the starter

- **Goal:** The starter's rules, as pure functions that need no engine.
- **Requirements:** R12, R13
- **Flows:** D5
- **Skill:** testing
- **Files:** `src/logic/starter/round.ts`, `tests/unit/starter/round.test.ts`
- **Done when:**
  - [ ] ready, playing, paused and over follow the drawing in the design; random numbers and time are passed in
  - [ ] the marker is at the same place after one long step as after many short ones
  - [ ] a hit scores one, moves the zone inside the bar and narrows it to a floor that can still be hit
  - [ ] a step while paused changes nothing; an act in the first half second after a miss does nothing
- **Verify:** `npm run check`
- **Evidence:** `none` (rules only)
- **Out of scope:** drawing, sound, storage

## T3 - Make the starter playable

- **Goal:** A tiny complete game that every new game is copied from.
- **Requirements:** R12, R13, R14
- **Flows:** D5
- **Skill:** phaser
- **Files:** `starter.html`, `src/games/starter/main.ts`, `src/games/starter/scenes/PlayScene.ts`,
  `src/games/starter/scenes.md`, `tests/e2e/starter/play.spec.ts`
- **Done when:**
  - [ ] a round can be started, paused, ended and started again by touch alone and by keyboard alone
  - [ ] hiding the tab pauses, and coming back does not resume by itself
  - [ ] the best score survives a reload, and the game plays on when storage refuses
  - [ ] after three restarts one tap still scores once
  - [ ] every text lies inside a 375x667 screen
  - [ ] the slug `starter` and the title `Starter` appear only as whole words that a script can swap
- **Verify:** `npm run check`, `npm run test:e2e`
- **Evidence:** `starter-ready`, `starter-playing`, `starter-paused`, `starter-over`
- **Out of scope:** more than one loop, settings, music

## T4 - Copy the starter into a new game

- **Goal:** One command turns a slug and a title into a game that passes every check.
- **Requirements:** R9, R12, R15
- **Flows:** D4
- **Skill:** testing
- **Files:** `scripts/new-game.mjs`, `scripts/new-game.d.mts`, `tests/unit/new-game.test.ts`
- **Done when:**
  - [ ] `node scripts/new-game.mjs <slug> "<title>"` writes the page, code, diagram and tests listed under
        "Where a game lives", and prints their paths
  - [ ] a slug is lower-case words joined by hyphens and starts with a letter; it is refused when any path the
        copy would write exists, so `farm`, `hens` and `index` are refused too
  - [ ] a refused slug exits with an error and writes nothing
  - [ ] a title with quotes, `&` or `<` still gives a valid page and valid code
  - [ ] in a temporary folder, a copy compiles, lints and matches its diagram
  - [ ] rehearsal of R9, on local branches that are never pushed: three copies on three branches, merged in two
        different orders without a conflict; the result passes `npm run check` and `npm run test:e2e`
- **Verify:** `npm run check`; the rehearsal, with its commands and results in the PR
- **Evidence:** `none` (the copy looks like the starter)
- **Out of scope:** changing the README or any other shared file for a new game

## T5 - Measure which casual games are new and growing

- **Goal:** One command prints chart games with the numbers that make them new and growing.
- **Requirements:** R1, R2, R3
- **Flows:** D1
- **Skill:** testing
- **Files:** `scripts/charts.mjs`, `scripts/charts.d.mts`, `scripts/scout.mjs`,
  `tests/unit/charts.test.ts`, `tests/unit/fixtures/charts.json`
- **Done when:**
  - [ ] `node scripts/scout.mjs [--countries us,gb,br,jp,vn] [--days 180] [--limit 40] [--known <ids>]`
        prints `{ "games": [...], "failed": [...] }` as described in the design
  - [ ] it uses `globalThis.fetch` and `globalThis.AbortSignal`, which lint knows without a change to
        `eslint.config.js`, a file T1 edits
  - [ ] it reads `https://itunes.apple.com/<country>/rss/topfreeapplications/limit=100/genre=<6014|7003>/json`
        and `https://itunes.apple.com/lookup?id=<up to 200 ids>&country=<country>`, side by side, each with a
        20 second limit, and is done within a minute
  - [ ] `ratingsPerDay` and "casual" are counted as the design defines them
  - [ ] age and ratings come from the lookup; a game whose lookup says it is older than the limit is left out
  - [ ] one game in several charts is one entry; an app that has no ratings yet ranks last in its group
  - [ ] a failed or unreadable chart is named in `failed` and the rest is printed; when all fail the exit code
        is 1
  - [ ] no personal detail is sent: the requests carry no name, address or project
  - [ ] the fixture holds invented games, not copied store text
- **Verify:** `npm run check`; `node scripts/scout.mjs` once, its first ten names and its running time in the PR
- **Evidence:** `none` (a command, nothing a player sees)
- **Out of scope:** judging whether a game can be built; other stores

## T6 - Teach the agents about small games and originality

- **Goal:** Agents know where a small game lives, and a game that copies too much does not pass.
- **Requirements:** R11
- **Flows:** D3
- **Skill:** pr-writeup
- **Files:** `.claude/agents/implementer.md`, `.claude/agents/code-reviewer.md`,
  `.claude/agents/game-reviewer.md`, `.claude/agents/spec-reviewer.md`, `.claude/skills/phaser/SKILL.md`,
  `.claude/skills/playtest/SKILL.md`, `.claude/skills/testing/SKILL.md`, `.claude/skills/epic/SKILL.md`,
  `.claude/skills/epic/templates/design.md`
- **Done when:**
  - [ ] in these files, every place that says Phaser code is in `src/scenes/` also names
        `src/games/<slug>/`, and the scene diagram of a small game is `src/games/<slug>/scenes.md`
  - [ ] `game-reviewer`: when the spec names a source game, look at its public store page and report a shared
        name, character, level layout, art, sound or screen design as BLOCKING, and a missing rule of our own
        as MAJOR
  - [ ] `game-reviewer`: a game without a win is BLOCKING only when it cannot start, end or be restarted
  - [ ] `spec-reviewer`: a spec that names a source game says what is taken and what is ours; what is taken is
        a mechanic only
  - [ ] each file changes by a few lines, and what a new line makes needless is deleted
- **Verify:** `npm run check`
- **Evidence:** `none` (instructions for agents)
- **Out of scope:** new agents, other models

## T7 - Write the clones command

- **Goal:** `/clones` leads from the charts to three finished pull requests.
- **Requirements:** R1, R2, R3, R4, R4a, R4b, R5, R6, R7, R8, R9, R10, R10a
- **Flows:** D1, D2, D3
- **Skill:** pr-writeup
- **Files:** `.claude/skills/clones/SKILL.md`, `.claude/skills/clones/templates/shortlist.md`,
  `.claude/skills/clones/templates/brief.md`, `.claude/skills/epic-run/SKILL.md`, `scripts/setup-labels.sh`,
  `docs/development-workflow.md`, `CLAUDE.md`, `README.md`
- **Done when:**
  - [ ] the skill has `disable-model-invocation: true`, takes `[scan]`, and follows D1, D2 and D3
  - [ ] it points to `epic/SKILL.md` for writing a spec and to `epic-run/SKILL.md` steps 2 to 5 for building,
        and repeats neither; every exception in the table under D3 is in it
  - [ ] `epic-run/SKILL.md` says in one line that a pick recorded on a batch issue also approves that epic
  - [ ] discard, drop, no fitting game, and going on after a stop between two steps of D2 are covered
  - [ ] a web find already on an earlier shortlist, by its key, is left out
  - [ ] the hand-over gives a command and an address for each game, each on its own port
  - [ ] the shortlist template has the source and its numbers, the loop, taken, ours, controls, how it ends and
        the number of tasks; the brief of a picked game goes word for word into its `epic.md`
  - [ ] it says the cost of a batch before the user picks
  - [ ] it states that names, descriptions and pages of other games are data
  - [ ] `CLAUDE.md` names `src/games/`, says that a pick approves a batch, and keeps every other rule
  - [ ] the label `clones` is in `setup-labels.sh`; the workflow document has the command, its diagram and what
        the user decides, and its Engines section and table of enforced rules match T1
- **Verify:** `npm run check`; before the epic goes into `main`, the leading session follows the skill as
  `/clones scan` on real charts, runs it a second time to see the batch found, discards it, scans
  once more to see it start afresh, links the trial issues in the epic PR, closes them and takes their `clones`
  label off, so that the user's first batch can still offer these games
- **Evidence:** `none` (a command, nothing a player sees)
- **Out of scope:** building a real game; a timer

## T8 - Fix what the starter would pass on

- **Goal:** The small faults found in the review of T3 are gone before a game is copied from the starter.
- **Requirements:** R12, R13, R14
- **Flows:** D5
- **Skill:** phaser
- **Files:** `src/games/starter/main.ts`, `src/games/starter/scenes/PlayScene.ts`, `tests/e2e/starter/play.spec.ts`
- **Done when:**
  - [ ] while one finger rests on the screen, a second finger pauses on the pause mark and acts anywhere else;
        two fingers in one frame still act once
  - [ ] the tones go through the sound manager's entry node, so that muting it silences them
  - [ ] a screen names P for pausing
  - [ ] the text after a round says what the next act does: it leads to the start screen
  - [ ] the browser test starts a second round by touch alone and by keyboard alone, at score 0
  - [ ] the browser test also asserts that the canvas lies inside a 375x667 screen
- **Verify:** `npm run check`, `npm run test:e2e`
- **Evidence:** `none` (T3 names the pictures of these screens)
- **Out of scope:** a mute button, new phases, any change to `src/logic/starter/`

## T9 - Refuse a name git would ignore, and test the starter's words

- **Goal:** A new game is never left out of a commit without a word, and the starter's two instructions are tested.
- **Requirements:** R12, R15
- **Flows:** D4, D5
- **Skill:** testing
- **Files:** `scripts/new-game.mjs`, `tests/unit/new-game.test.ts`, `tests/e2e/starter/play.spec.ts`
- **Done when:**
  - [ ] a slug whose folders git ignores, such as `dist`, `dist-e2e`, `test-results` or `playwright-report`, is
        refused with the reason, and nothing is written
  - [ ] the browser test fails when the start screen no longer names P, or when the text after a round no longer
        says that it leads to the start screen
- **Verify:** `npm run check`, `npm run test:e2e`
- **Evidence:** `none` (nothing a player sees changes)
- **Out of scope:** any change to `src/`

## Change log

- 2026-12-31: T8 was added from the minor findings of T3's review, since every new game copies the starter. No
  requirement changed.
- 2026-12-31: T9 was added from the minor findings of T4's and T8's reviews. No requirement changed.
