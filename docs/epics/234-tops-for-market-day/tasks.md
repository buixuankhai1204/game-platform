# Tasks: Tops for Market Day

`scripts/epic-state.py` reads this table: keep its columns.

| ID | Title | Area | Kind | Depends on | Wave | Size | Reviewers | Issue |
|---|---|---|---|---|---|---|---|---|
| T1 | Decide wood, ring and knots | gameplay | logic | — | 1 | M | — | #240 |
| T2 | Turn and sell tops by touch | gameplay | scene | T1 | 2 | M | game-reviewer | #241 |
| T3 | Play it by keyboard and through every interruption | gameplay | scene | T2 | 3 | M | game-reviewer | #242 |
| T4 | Draw the workshop and let it sound | gameplay | scene | T3 | 4 | M | game-reviewer | #243 |

Kinds: `logic`, `scene`, `level`, `asset`, `tooling`, `docs`. `verifier` and `code-reviewer` always run.

All tasks add files only, all under `market-tops.html`, `src/games/market-tops/`, `src/logic/market-tops/`, `tests/unit/market-tops/`,
`tests/e2e/market-tops/`. Seen from `main`, nothing that exists changes.

## T1 - Decide wood, ring and knots

- **Goal:** The rules of one piece of wood as pure functions, next to an untouched copy of the starter.
- **Requirements:** R2, R5, R6, R7, R8, R9, R10, R22
- **Flows:** D1, D2
- **Skill:** testing
- **Files:** the copy; `src/logic/market-tops/market.ts` (30 lines), `src/logic/market-tops/wood.ts` (150),
  `tests/unit/market-tops/market.test.ts` (30), `tests/unit/market-tops/wood.test.ts` (200),
  `tests/unit/market-tops/support.ts` (20), the seeded numbers the later tests share
- **Done when:**
  - [ ] Start with `node scripts/new-game.mjs market-tops "Tops for Market Day"` and commit the untouched copy on its own.
        The copy, about 770 lines, does not count toward the 400; what changes after that commit does.
  - [ ] the copy still plays the starter's loop at the end of this task; only the new files are added to it
  - [ ] the table, a new piece, the cut, what stands out and the coins follow D2 and "Logic and state", each with a unit test
  - [ ] one long turn and many short ones, with the chisel down, leave the same wood and split or get too thin at the same degree
  - [ ] for 200 seeds at 0, 1, 4, 9 and 30 tops sold: all wood stands out at the start, knots are at least 110 degrees apart, the
        gap is at least 400 ms, the chisel has to be up for at most half of it, and ring for at least 300 ms follows
  - [ ] at the fastest, a hand that lets go 130 ms after the gap begins and presses 130 ms before it ends never splits; one that is
        140 ms late does
  - [ ] for the same pieces, a player who holds only while a counted place under the blade stands out, and whose blade never enters a gap, sells every
        one and stays 10 units clear of the inner edge; with a ring half as wide, or wood counted from 30 degrees, this test fails
  - [ ] a piece is also made when every random number is 0 or just under 1; no function calls `Math.random`
- **Verify:** `npm run check`; `npm run test:e2e -- tests/e2e/market-tops`
- **Evidence:** none (nothing on screen changes)
- **Out of scope:** phases, time, the chisel's press, scene, drawing

## T2 - Turn and sell tops by touch

- **Goal:** Tops can be cut, sold and spoilt from start to restart with one thumb, with plain shapes.
- **Requirements:** R1, R2, R3, R4, R5, R6, R10, R11, R12, R13, R14, R16, R17, R19, R21
- **Flows:** D1, D3
- **Skill:** phaser
- **Files:** `src/logic/market-tops/round.ts` (150 lines), `tests/unit/market-tops/round.test.ts` (170),
  `src/games/market-tops/scenes/PlayScene.ts` (80 changed), `src/games/market-tops/view.ts` (130),
  `src/games/market-tops/main.ts`, `src/games/market-tops/scenes.md`, `market-tops.html`, `tests/e2e/market-tops/play.spec.ts` (160),
  `tests/e2e/market-tops/playing.ts` (160), the helpers the later specs share
- **Done when:**
  - [ ] the starter's bar, marker and zone are gone from code and tests; lines of the untouched copy that are deleted or
        replaced here are not counted as size
  - [ ] `market-tops.html` has the description "Hold to cut spinning tops down to the ring, and let go each time a dark knot comes
        round." and the category `Action`
  - [ ] browser tests put a fixed seed in place of `Math.random` before the page loads and read the published wood to know when to
        hold, so that each test stays under 15 seconds
  - [ ] one long step and many short ones over a mounted, a cut, a sold and a spoilt piece give the same round, with the same
        random numbers
  - [ ] a top is sold, one is split and one is cut too thin by touch; the third loss ends the round and a tap restarts it
  - [ ] a hold that goes on over a loss, and a press made in the 700 ms after a sale and still held when the next piece is mounted, cut
        nothing until they are made again; in the unit test a second press changes nothing
  - [ ] the ring with its gaps, knots, counted wood in and out of the ring, wood beside a knot, coins, tops sold and spoilt can be seen, and the words
        of each result can be read
  - [ ] wood, ring, knots, degrees turned, chisel and result are published for the tests, outside production only
- **Verify:** `npm run check`; `npm run test:e2e -- tests/e2e/market-tops`
- **Evidence:** none (T4 draws the final look and takes the pictures)
- **Size:** about 850 changed lines are expected and accepted here, 490 of them tests and their helpers, in this order of commits: rules,
  scene, browser tests
- **Out of scope:** browser tests for pause, storage and a changed window, which keep working as in the copy and are proven
  in T3; holding Space, final art, the customer's picture, the picture on the ready screen, reduced motion and sounds; Space
  starts, goes on and restarts, and does nothing while playing; P stays as in the starter

## T3 - Play it by keyboard and through every interruption

- **Goal:** The same round is played by Space alone, lasts as long as it should, and nothing that interrupts it breaks it.
- **Requirements:** R1, R9, R15, R16, R17, R18, R19, R20, R21
- **Flows:** D1, D3
- **Skill:** phaser
- **Files:** `src/games/market-tops/scenes/PlayScene.ts` (50 changed), `src/games/market-tops/view.ts` (the plate, the dimming),
  `tests/unit/market-tops/players.test.ts` (80), `tests/e2e/market-tops/keys.spec.ts` (130),
  `tests/e2e/market-tops/interruptions.spec.ts` (260)
- **Done when:**
  - [ ] a top is sold, a round runs to its end and is restarted by keyboard alone
  - [ ] the simulated newcomer and the practised player of `design.md` last as long as its limits say, in under a second of test time
        each; without knots the test fails
  - [ ] while holding: a pause by P, the mark and a hidden tab, and a window that loses the keyboard, each lift the chisel, and only a
        new press cuts again; a pause keeps the wood and the time of the stage
  - [ ] a second finger and Space beside a finger cut nothing and do not lift the chisel; the second finger can pause
  - [ ] a stall of 2 seconds turns the wood by no more than 100 ms would
  - [ ] no words touch each other on the ready, playing, paused and over screen, the over and the ready words are clear of the wood and the
        paused words lie within their plate, in usual and in wide letters
  - [ ] at 375x667, 844x390 and 1920x950 the piece is whole and in the middle, and ground and dimming reach every edge
  - [ ] what the starter's tests prove about pause, hiding, storage, fingers, held keys, one act in a frame and turning the
        phone is proven for this game
- **Verify:** `npm run check`; `npm run test:e2e -- tests/e2e/market-tops`
- **Evidence:** none (T4 draws the final look and takes the pictures)
- **Size:** about 570 changed lines are expected and accepted here, 470 of them tests
- **Out of scope:** final art, reduced motion and sounds

## T4 - Draw the workshop and let it sound

- **Goal:** The workshop looks and sounds like a wood turner's on market day, and every state can be read at a glance.
- **Requirements:** R3, R10, R11, R14, R15, R19, R22, R23, R24, R25
- **Flows:** D1, D3
- **Skill:** phaser
- **Files:** `src/games/market-tops/timber.ts` (230 lines), wood, ring, knots, chisel and broken tops;
  `src/games/market-tops/workshop.ts` (150), wall, bench, stall and customers; `src/games/market-tops/sounds.ts` (80),
  `src/games/market-tops/view.ts` (150 changed), `src/games/market-tops/scenes/PlayScene.ts` (60 changed),
  `src/games/market-tops/main.ts`, `market-tops.html`, `tests/e2e/market-tops/look.spec.ts` (230), which takes every picture,
  `tests/e2e/market-tops/sounds.spec.ts` (120)
- **Done when:**
  - [ ] everything looks as "Look and sound" says; counted wood in and out of the ring, a knot and its gap can be told apart in grey; the
        page around the game has the colour of the workshop
  - [ ] a cut, a sale, a split, a thin top and the end each move and sound, driven by elapsed time, stand still while paused, and
        pass the node that mutes the game; the rasp never goes on after a lift, a pause, a hidden tab or the end
  - [ ] with reduced motion asked for, the wood stands still, the chisel goes round it and stays on the screen at 375 px wide, a
        top is sold, and no chips, hop, parting halves or walking customer move
  - [ ] nothing that repeats on the wood lies closer than 15 degrees; seen at the fastest speed, the wood neither flickers nor seems to
        turn back
  - [ ] the ready screen has its small still picture; no word touches it or another word, in usual and in wide letters, and
        nothing of it stays when a round starts, also after a restart
  - [ ] a round without `AudioContext` plays on without an error
  - [ ] the numbers of the tables have been judged in play: a newcomer lasts about a minute, and letting go at the fastest feels like
        a beat and not like a reflex; a change is named in the pull request
- **Verify:** `npm run check`; `npm run test:e2e -- tests/e2e/market-tops`
- **Evidence:** `market-tops-ready`, `market-tops-cutting`, `market-tops-knots`, `market-tops-sold`, `market-tops-split`,
  `market-tops-thin`, `market-tops-paused`, `market-tops-over`, `market-tops-sideways`, `market-tops-wide`,
  `market-tops-reduced-motion`; drawn once, before the epic is handed over
- **Size:** about 1,050 changed lines are expected and up to 1,200 accepted here, in this order of commits: look, movement, reduced motion, sound, pictures,
  so that the finished look is checked once
- **Out of scope:** new rules, music

## Change log

- 2027-01-02: four tasks in place of the three the brief estimates, as in the last two batches: three pull requests would each be
  far over 400 lines. The game is the same. T2, T3 and T4 pass 400 lines as well, most of it browser tests: the sizes above are
  what the same files had in earlier games, whose T4 had 980 to 1490 lines. Smaller ones would need more than four tasks.
