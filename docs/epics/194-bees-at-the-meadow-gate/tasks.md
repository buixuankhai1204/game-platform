# Tasks: Bees at the Meadow Gate

`scripts/epic-state.py` reads this table: keep its columns.

| ID | Title | Area | Kind | Depends on | Wave | Size | Reviewers | Issue |
|---|---|---|---|---|---|---|---|---|
| T1 | Decide flowers, waiting bees and the deal | gameplay | logic | — | 1 | M | — | #203 |
| T2 | Play a round of the meadow by touch | gameplay | scene | T1 | 2 | M | game-reviewer | #204 |
| T3 | Play it by keyboard and through every interruption | gameplay | scene | T2 | 3 | M | game-reviewer | #205 |
| T4 | Draw the meadow and let it sound | gameplay | scene | T3 | 4 | M | game-reviewer | #206 |

Kinds: `logic`, `scene`, `level`, `asset`, `tooling`, `docs`. `verifier` and `code-reviewer` always run.

All tasks add files only, all under `meadow-gate.html`, `src/games/meadow-gate/`, `src/logic/meadow-gate/`, `tests/unit/meadow-gate/`,
`tests/e2e/meadow-gate/`. Seen from `main`, nothing that exists changes.

## T1 - Decide flowers, waiting bees and the deal

- **Goal:** The rules of the meadow as pure functions, next to an untouched copy of the starter.
- **Requirements:** R1, R2, R3, R4, R5, R6, R7, R8, R9, R11
- **Flows:** D1, D2
- **Skill:** testing
- **Files:** the copy; `src/logic/meadow-gate/season.ts` (25 lines), `src/logic/meadow-gate/meadow.ts` (110),
  `src/logic/meadow-gate/dealing.ts` (80), `tests/unit/meadow-gate/season.test.ts` (30),
  `tests/unit/meadow-gate/meadow.test.ts` (150), `tests/unit/meadow-gate/dealing.test.ts` (90)
- **Done when:**
  - [ ] Start with `node scripts/new-game.mjs meadow-gate "Bees at the Meadow Gate"` and commit the untouched copy on its own.
        The copy, about 770 lines, does not count toward the 400; what changes after that commit does.
  - [ ] the copy still plays the starter's loop at the end of this task; only the new files are added to it
  - [ ] taking flowers, waiting, flying home, rows, the lost bee and the deal follow D1, D2, A2 and "Logic and state", each
        with a unit test
  - [ ] for 50 seeds and 100 bees each, a player who only sends a bee after which the other two can still be sent never
        ends the round; under two seconds
  - [ ] the choice of the hardest of several bees is proven as R9 says
  - [ ] with 50 seeds, a player who sends at random lasts 8 to 20 bees in the middle case
  - [ ] the deal takes less than 8 ms on average, measured once and named in the pull request
  - [ ] no function calls `Math.random`; every random choice ends whatever the numbers passed in are
- **Verify:** `npm run check`; `npm run test:e2e -- tests/e2e/meadow-gate`
- **Evidence:** none (nothing on screen changes)
- **Size:** up to about 500 changed lines are accepted here
- **Out of scope:** phases, the choice by keys, scene, drawing

## T2 - Play a round of the meadow by touch

- **Goal:** The meadow can be played from start to restart with one thumb, with plain shapes.
- **Requirements:** R1, R2, R3, R4, R5, R6, R7, R10, R11, R12, R14, R15, R16, R17
- **Flows:** D1, D3
- **Skill:** phaser
- **Files:** `src/logic/meadow-gate/round.ts` (80 lines), `tests/unit/meadow-gate/round.test.ts` (90),
  `src/games/meadow-gate/scenes/PlayScene.ts` (60 changed), `src/games/meadow-gate/view.ts` (160),
  `src/games/meadow-gate/main.ts`, `src/games/meadow-gate/scenes.md`, `tests/e2e/meadow-gate/play.spec.ts` (90),
  `tests/e2e/meadow-gate/playing.ts` (40), the helpers the later specs share
- **Done when:**
  - [ ] the starter's bar, marker and zone are gone from code and tests; lines of the untouched copy that are deleted or
        replaced here are not counted as size
  - [ ] browser tests put a fixed seed in place of `Math.random` before the page loads and play short known rounds, so
        that each test stays under 15 seconds
  - [ ] a whole round is played to its end and restarted by touch; the tap that starts or goes on sends no bee
  - [ ] kinds are told apart by plain shapes as well as colours; open flowers, wishes, places, the next row and the bees until
        it comes can be seen
  - [ ] unit: a bee sent 249 and 250 ms after the last one; a lost bee at 699 and 700 ms, no bee sent in between, and a pause
        that keeps the time left
  - [ ] the flight of a bee is shown in the order of what happened, by elapsed time; a bee sent meanwhile ends it at once
  - [ ] flowers, bees and places are published with their places on screen for the tests, outside production only
- **Verify:** `npm run check`; `npm run test:e2e -- tests/e2e/meadow-gate`
- **Evidence:** none (T4 draws the final look and takes the pictures)
- **Size:** up to about 600 changed lines are accepted here
- **Out of scope:** browser tests for pause, storage and turning the phone, which keep working as in the copy and are proven
  in T3; arrow keys, final art, the picture on the ready screen and sounds; Space starts, goes on and restarts, and does nothing
  while playing; P stays as in the starter

## T3 - Play it by keyboard and through every interruption

- **Goal:** The same round is played by keys alone, and nothing that interrupts it breaks it.
- **Requirements:** R1, R13, R14, R15, R16, R17, R18, R19
- **Flows:** D1, D3
- **Skill:** phaser
- **Files:** `src/logic/meadow-gate/round.ts` (20 changed), `tests/unit/meadow-gate/round.test.ts` (30 added),
  `src/games/meadow-gate/scenes/PlayScene.ts` (40 changed), `src/games/meadow-gate/view.ts` (20 changed),
  `tests/e2e/meadow-gate/keys.spec.ts` (80), `tests/e2e/meadow-gate/interruptions.spec.ts` (150)
- **Done when:**
  - [ ] a whole round is played to its end and restarted by keyboard alone: left and right choose, Space sends; Space as the
        first key of a round sends nothing
  - [ ] a pause or a hidden tab during a flight stops the flight, and it goes on from there; a second finger does what A3 says
  - [ ] no words touch each other on the ready, the paused and the over screen, the over words are clear of the board and the
        paused words lie within their plate, in usual and in wide letters
  - [ ] what the starter's tests prove about pause, hiding, storage, fingers, held keys, one act in a frame and turning the
        phone is proven for this game
- **Verify:** `npm run check`; `npm run test:e2e -- tests/e2e/meadow-gate`
- **Evidence:** none (T4 draws the final look and takes the pictures)
- **Size:** up to about 500 changed lines are accepted here, most of them tests
- **Out of scope:** final art and sounds

## T4 - Draw the meadow and let it sound

- **Goal:** The meadow looks and sounds like one, and every state can be read at a glance.
- **Requirements:** R6, R10, R12, R13, R17, R20, R21
- **Flows:** D1, D3
- **Skill:** phaser
- **Files:** `src/games/meadow-gate/flowers.ts` (120 lines), `src/games/meadow-gate/bees.ts` (80),
  `src/games/meadow-gate/sounds.ts` (60), `src/games/meadow-gate/view.ts` (80 changed),
  `src/games/meadow-gate/scenes/PlayScene.ts` (30 changed), `src/games/meadow-gate/main.ts`, `meadow-gate.html`,
  `tests/e2e/meadow-gate/look.spec.ts` (110), which takes every picture, `tests/e2e/meadow-gate/sounds.spec.ts` (60)
- **Done when:**
  - [ ] the seven flowers, bees, gate, places and the next row look as "Look and sound" says, and the flowers can be told
        apart in grey at 375 px; the page around the game has the colour of the meadow
  - [ ] a taken flower, a waiting bee, a bee that flies home, a row and the end each move and sound, driven by elapsed time,
        stand still while paused, and pass the node that mutes the game
  - [ ] the ready screen has its small still picture; no word touches it or another word, in usual and in wide letters, and
        nothing of it stays when a round starts, also after a restart
  - [ ] a round without `AudioContext` plays on without an error
  - [ ] the numbers of the tables have been judged in play; a change is named in the pull request
- **Verify:** `npm run check`; `npm run test:e2e -- tests/e2e/meadow-gate`
- **Evidence:** `meadow-gate-ready`, `meadow-gate-playing`, `meadow-gate-waiting`, `meadow-gate-seven-kinds`,
  `meadow-gate-paused`, `meadow-gate-over`, `meadow-gate-turned`; drawn once, before the epic is handed over
- **Size:** up to about 900 changed lines are accepted here, in this order of commits: look, movement, sound, pictures, so that the
  finished look is checked once; the files above are estimated low
- **Out of scope:** new rules, music

## Change log

- 2027-01-02: four tasks in place of the three the brief estimates, as in the last batch: three pull requests would each be
  well over 400 lines. The game is the same. T4 may be larger than the others: that of the last batch's games had 1080 to
  1490 lines, and splitting it would need a fifth task.
