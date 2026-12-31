# Tasks: Night Shunting

`scripts/epic-state.py` reads this table: keep its columns.

| ID | Title | Area | Kind | Depends on | Wave | Size | Reviewers | Issue |
|---|---|---|---|---|---|---|---|---|
| T1 | Decide moves, trains and arrivals | gameplay | logic | — | 1 | M | — | #158 |
| T2 | Play a night in the yard by touch | gameplay | scene | T1 | 2 | M | game-reviewer | #159 |
| T3 | Play it by keyboard and through every interruption | gameplay | scene | T2 | 3 | M | game-reviewer | #160 |
| T4 | Draw the yard and let it sound | gameplay | scene | T3 | 4 | M | game-reviewer | #161 |
| T5 | Let the fourth wagon leave from a full siding | gameplay | logic | T4 | 5 | S | game-reviewer | #187 |

Kinds: `logic`, `scene`, `level`, `asset`, `tooling`, `docs`. `verifier` and `code-reviewer` always run.

All tasks add files only, all under `night-shunting.html`, `src/games/night-shunting/`, `src/logic/night-shunting/`, `tests/unit/night-shunting/`,
`tests/e2e/night-shunting/`. Seen from `main`, nothing that exists changes.

## T1 - Decide moves, trains and arrivals

- **Goal:** The rules of the yard as pure functions, next to an untouched copy of the starter.
- **Requirements:** R1, R2, R3, R4, R5, R6, R7, R8, R18
- **Flows:** D1, D2
- **Skill:** testing
- **Files:** the copy; `src/logic/night-shunting/timetable.ts` (20 lines), `src/logic/night-shunting/yard.ts` (150),
  `tests/unit/night-shunting/timetable.test.ts` (25), `tests/unit/night-shunting/yard.test.ts` (200)
- **Done when:**
  - [ ] Start with `node scripts/new-game.mjs night-shunting "Night Shunting"` and commit the untouched copy on its own.
        The copy, about 770 lines, does not count toward the 400; what changes after that commit does.
  - [ ] the copy still plays the starter's loop at the end of this task; only the new files are added to it
  - [ ] choosing, moves, trains, arrivals, announcements and what happened follow D1, D2 and "Logic and state", each with a
        unit test, also a chain of arrivals and every siding full
  - [ ] no wagon is lost or made: after any row of random moves the wagons are those of the start, plus arrivals, less
        four for each train
  - [ ] with 50 seeds, a player who scores each move by fewer changes of colour in the yard and room in the announced
        siding sends more trains in the middle case than one who moves at random, and all rounds end within 2000 moves;
        under one second
  - [ ] no function calls `Math.random`; every random choice ends whatever the numbers passed in are
- **Verify:** `npm run check`; `npm run test:e2e -- tests/e2e/night-shunting`
- **Evidence:** none (nothing on screen changes)
- **Out of scope:** phases, the mark, scene, drawing

## T2 - Play a night in the yard by touch

- **Goal:** The yard can be played from start to restart with one thumb, with plain shapes.
- **Requirements:** R1, R2, R3, R4, R5, R6, R7, R8, R9, R10, R11, R12, R13, R14, R18
- **Flows:** D1, D2, D3
- **Skill:** phaser
- **Files:** `src/logic/night-shunting/round.ts` (80 lines), `tests/unit/night-shunting/round.test.ts` (90),
  `src/games/night-shunting/scenes/PlayScene.ts` (60 changed), `src/games/night-shunting/view.ts` (140),
  `src/games/night-shunting/main.ts`, `src/games/night-shunting/scenes.md`, `tests/e2e/night-shunting/play.spec.ts` (90)
- **Done when:**
  - [ ] the starter's bar, marker and zone are gone from code and tests; lines of the untouched copy that are deleted or
        replaced here are not counted as size
  - [ ] browser tests put a fixed seed in place of `Math.random` before the page loads and play short known rounds, so
        that each test stays under 15 seconds
  - [ ] a whole round is played to its end and restarted by touch; the tap that starts or goes on chooses nothing
  - [ ] every wagon shows its sign, and the next wagon, its siding and the moves left are on screen
  - [ ] sidings, wagons and the announcement are published with their places for the tests, outside production only
- **Verify:** `npm run check`; `npm run test:e2e -- tests/e2e/night-shunting`
- **Evidence:** none (T4 draws the final look and takes the pictures)
- **Out of scope:** arrow keys, showing happenings one by one, final art and sounds; Space starts, goes on and restarts, and does nothing while playing; P stays as in the starter

## T3 - Play it by keyboard and through every interruption

- **Goal:** The same round is played by keys alone, and nothing that interrupts it breaks it.
- **Requirements:** R10, R11, R12, R13, R14, R15, R16
- **Flows:** D3, D4
- **Skill:** phaser
- **Files:** `src/logic/night-shunting/round.ts` (25 changed), `tests/unit/night-shunting/round.test.ts` (40 added),
  `src/games/night-shunting/scenes/PlayScene.ts` (50 changed), `src/games/night-shunting/view.ts` (20 changed),
  `tests/e2e/night-shunting/keys.spec.ts` (80), `tests/e2e/night-shunting/interruptions.spec.ts` (130)
- **Done when:**
  - [ ] a whole round is played to its end and restarted by keyboard alone, with the mark in sight from the first key on
  - [ ] what the starter's tests prove about pause, hiding, storage, fingers, held keys, one act in a frame and turning the
        phone is proven for this game
- **Verify:** `npm run check`; `npm run test:e2e -- tests/e2e/night-shunting`
- **Evidence:** none (T4 draws the final look and takes the pictures)
- **Out of scope:** final art and sounds

## T4 - Draw the yard and let it sound

- **Goal:** The yard looks and sounds like one at night, and every state can be read at a glance.
- **Requirements:** R9, R14, R17, R19
- **Flows:** D1, D2, D3
- **Skill:** phaser
- **Files:** `src/games/night-shunting/wagons.ts` (120 lines), `src/games/night-shunting/sounds.ts` (60), `src/games/night-shunting/view.ts`
  (100 changed), `src/games/night-shunting/scenes/PlayScene.ts` (30 changed), `src/games/night-shunting/main.ts`, `night-shunting.html`,
  `tests/e2e/night-shunting/look.spec.ts` (90), which takes every picture, `tests/e2e/night-shunting/playing.ts`,
  `src/logic/night-shunting/showing.ts`, `src/logic/night-shunting/play.ts` and their unit tests
- **Done when:**
  - [ ] ground, rails, lamps, signal, wagons and signs look as "Look and sound" says; the six wagons can be told apart in
        grey, and the mark cannot be taken for scenery; the page around the game has the colour of the night
  - [ ] a move, a refused move, an arrival, a train and the end each move and sound one after the other, driven by elapsed
        time, stand still while paused, and pass the node that mutes the game
  - [ ] a round without `AudioContext` plays on without an error
  - [ ] the numbers of the table have been judged in play; a change is named in the pull request
- **Verify:** `npm run check`; `npm run test:e2e -- tests/e2e/night-shunting`
- **Evidence:** `night-shunting-ready`, `night-shunting-playing`, `night-shunting-chosen`, `night-shunting-train`,
  `night-shunting-paused`, `night-shunting-over`, `night-shunting-over-turned`, `night-shunting-turned`; drawn once, before the epic is handed over
- **Out of scope:** new rules, music

## T5 - Let the fourth wagon leave from a full siding

- **Goal:** Four of one colour at the open end leave as a train, also when the fourth arrives at a full siding.
- **Requirements:** R3, R8, R10
- **Flows:** D2
- **Skill:** testing, phaser
- **Files:** `src/logic/night-shunting/yard.ts`, `tests/unit/night-shunting/yard.test.ts`,
  `src/games/night-shunting/view.ts`, `src/games/night-shunting/scenes/PlayScene.ts`,
  `tests/e2e/night-shunting/look.spec.ts`; about 200 lines
- **Done when:**
  - [ ] a wagon that arrives at a full siding ending in three of its colour completes the train: it is counted, the four
        leave, the next wagon is announced and the round goes on; also as a link in a chain of arrivals
  - [ ] every other arrival at a full siding ends the round as before, also when all five sidings are full, and no chain can
        go on for ever
  - [ ] the player sees the wagon roll up, the four leave, and hears both; no wagon is drawn over another or left behind
  - [ ] on the start screen the title keeps a clear distance from the words in a wide system font too
  - [ ] the simulated rounds still end, and care is still rewarded over chance; the pull request names the medians before
        and after
- **Verify:** `npm run check`; `npm run test:e2e -- tests/e2e/night-shunting`
- **Evidence:** none of its own
- **Out of scope:** a new word or sign for the rescue, other numbers of the timetable

## Change log

- 2026-12-31: four tasks in place of the three the brief estimates. The game is the same; the review of this spec found
  that three pull requests would each be well over 400 lines.
- 2026-12-31: `design.md` names the limit for a chain of arrivals that T1 added. No requirement changes.
- 2026-12-31: D4 in `design.md` says that the mark is not drawn on the over screen, as T3 built it. No requirement changes.
- 2026-12-31: T4 stays one pull request of about 1,330 changed lines in two commits, the look and then movement and sound, so
  that the finished game is checked once. No requirement changes.
- 2026-12-31: `design.md` says where the signal stands, what the mark looks like and what `showing.ts` does, as T4 built
  them. No requirement changes.
- 2026-12-31: two moves between arrivals come from 3 trains on, not 5. Played at three paces, the step before was a lull of
  up to 23 moves a train. The number was open to change in play; no requirement changes.
- 2026-12-31: R8 changes with the user's yes in chat: the fourth wagon of a colour leaves with its train from a full siding
  too. T5 builds it, and moves the words of the start screen a little for wide fonts.
