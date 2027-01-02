# Tasks: Patches for a Long Winter

`scripts/epic-state.py` reads this table: keep its columns.

| ID | Title | Area | Kind | Depends on | Wave | Size | Reviewers | Issue |
|---|---|---|---|---|---|---|---|---|
| T1 | Decide pieces, rows and knots | gameplay | logic | — | 1 | M | — | #207 |
| T2 | Lay patches by touch | gameplay | scene | T1 | 2 | M | game-reviewer | #208 |
| T3 | Play it by keyboard and through every interruption | gameplay | scene | T2 | 3 | M | game-reviewer | #209 |
| T4 | Draw the quilt and let it sound | gameplay | scene | T3 | 4 | M | game-reviewer | #210 |

Kinds: `logic`, `scene`, `level`, `asset`, `tooling`, `docs`. `verifier` and `code-reviewer` always run.

All tasks add files only, all under `winter-patches.html`, `src/games/winter-patches/`, `src/logic/winter-patches/`, `tests/unit/winter-patches/`,
`tests/e2e/winter-patches/`. Seen from `main`, nothing that exists changes.

## T1 - Decide pieces, rows and knots

- **Goal:** The rules of the quilt as pure functions, next to an untouched copy of the starter.
- **Requirements:** R1, R2, R4, R5, R6, R7, R8, R9, R10, R11, R12
- **Flows:** D1, D2
- **Skill:** testing
- **Files:** the copy; `src/logic/winter-patches/winter.ts` (25 lines), `src/logic/winter-patches/pieces.ts` (60),
  `src/logic/winter-patches/quilt.ts` (100), `src/logic/winter-patches/turn.ts` (70),
  `tests/unit/winter-patches/winter.test.ts` (30), `tests/unit/winter-patches/pieces.test.ts` (40),
  `tests/unit/winter-patches/quilt.test.ts` (120), `tests/unit/winter-patches/turn.test.ts` (100)
- **Done when:**
  - [ ] Start with `node scripts/new-game.mjs winter-patches "Patches for a Long Winter"` and commit the untouched copy on its own.
        The copy, about 770 lines, does not count toward the 400; what changes after that commit does.
  - [ ] the copy still plays the starter's loop at the end of this task; only the new files are added to it
  - [ ] squares under a piece, laying, clearing, patterns, signs, knots and the end follow D1, D2, A2 and "Logic and state",
        each with a unit test
  - [ ] with 50 seeds, a player who finishes rows when it can lasts longer in the middle case than one who lays at random, and
        every round ends within 3000 pieces; under two seconds
  - [ ] no function calls `Math.random`; every random choice ends whatever the numbers passed in are
- **Verify:** `npm run check`; `npm run test:e2e -- tests/e2e/winter-patches`
- **Evidence:** none (nothing on screen changes)
- **Size:** up to about 550 changed lines are accepted here
- **Out of scope:** phases, the chosen piece and the mark, scene, drawing

## T2 - Lay patches by touch

- **Goal:** The quilt can be played from start to restart with one thumb, with plain shapes.
- **Requirements:** R1, R2, R4, R5, R6, R7, R8, R9, R10, R11, R12, R13, R15, R16, R17, R18
- **Flows:** D1, D2, D3
- **Skill:** phaser
- **Files:** `src/logic/winter-patches/round.ts` (60 lines), `tests/unit/winter-patches/round.test.ts` (60),
  `src/games/winter-patches/scenes/PlayScene.ts` (80 changed), `src/games/winter-patches/view.ts` (140),
  `src/games/winter-patches/main.ts`, `src/games/winter-patches/scenes.md`, `tests/e2e/winter-patches/play.spec.ts` (100),
  `tests/e2e/winter-patches/playing.ts` (40), the helpers the later specs share
- **Done when:**
  - [ ] the starter's bar, marker and zone are gone from code and tests; lines of the untouched copy that are deleted or
        replaced here are not counted as size
  - [ ] browser tests put a fixed seed in place of `Math.random` before the page loads and play short known rounds, so
        that each test stays under 15 seconds
  - [ ] a whole round is played to its end and restarted by touch; the finger that starts or goes on drags nothing
  - [ ] the marked squares, rows that would be finished, patterns, knots, the sign and its count can be seen
  - [ ] a piece is let go over free squares, over taken ones and beside the quilt, each in a browser test; so is a tap on a piece, which lays nothing
  - [ ] squares, pieces, marks and the sign are published with their places for the tests, outside production only
  - [ ] on the over screen the three pieces that do not fit are in sight, small and dimmed, clear of the quilt and the words
- **Verify:** `npm run check`; `npm run test:e2e -- tests/e2e/winter-patches`
- **Evidence:** none (T4 draws the final look and takes the pictures)
- **Size:** up to about 600 changed lines are accepted here
- **Out of scope:** browser tests for pause, storage and turning the phone, which keep working as in the copy and are proven
  in T3; number and arrow keys, final art, the picture on the ready screen and sounds; Space starts, goes on and restarts, and
  does nothing while playing; P stays as in the starter

## T3 - Play it by keyboard and through every interruption

- **Goal:** The same round is played by keys alone, and nothing that interrupts it breaks it.
- **Requirements:** R3, R14, R15, R16, R17, R18, R19, R20
- **Flows:** D1, D3
- **Skill:** phaser
- **Files:** `src/logic/winter-patches/round.ts` (40 changed), `tests/unit/winter-patches/round.test.ts` (60 added),
  `src/games/winter-patches/scenes/PlayScene.ts` (50 changed), `src/games/winter-patches/view.ts` (20 changed),
  `tests/e2e/winter-patches/keys.spec.ts` (90), `tests/e2e/winter-patches/interruptions.spec.ts` (160)
- **Done when:**
  - [ ] a whole round is played to its end and restarted by keyboard alone; Space as the first key of a round, or
        after a drag, only shows the mark
  - [ ] a second finger, a pause, a hidden tab and keys during a drag do what A3 and A4 say
  - [ ] no words touch each other on the ready, the paused and the over screen, the over words are clear of the board and the
        paused words lie within their plate, in usual and in wide letters
  - [ ] what the starter's tests prove about pause, hiding, storage, fingers, held keys, one act in a frame and turning the
        phone is proven for this game
- **Verify:** `npm run check`; `npm run test:e2e -- tests/e2e/winter-patches`
- **Evidence:** none (T4 draws the final look and takes the pictures)
- **Size:** up to about 500 changed lines are accepted here, most of them tests
- **Out of scope:** final art and sounds

## T4 - Draw the quilt and let it sound

- **Goal:** The quilt looks and sounds like one, and every state can be read at a glance.
- **Requirements:** R6, R7, R9, R12, R13, R14, R18, R21, R22
- **Flows:** D1, D2, D3
- **Skill:** phaser
- **Files:** `src/games/winter-patches/cloth.ts` (120 lines), `src/games/winter-patches/room.ts` (60),
  `src/games/winter-patches/sounds.ts` (60), `src/games/winter-patches/view.ts` (80 changed),
  `src/games/winter-patches/scenes/PlayScene.ts` (30 changed), `src/games/winter-patches/main.ts`, `winter-patches.html`,
  `tests/e2e/winter-patches/look.spec.ts` (110), which takes every picture, `tests/e2e/winter-patches/sounds.spec.ts` (60)
- **Done when:**
  - [ ] cloth, stitches, quilt, knots, the sign and the room look as "Look and sound" says; the three patterns and a knot can
        be told apart in grey at 375 px; the page around the game has the colour of the room
  - [ ] a laid piece, a refused one, a finished row, a row of one pattern, a knot tied and loosened and the end each move and
        sound, driven by elapsed time, stand still while paused, and pass the node that mutes the game
  - [ ] the ready screen has its small still picture; no word touches it or another word, in usual and in wide letters, and
        nothing of it stays when a round starts, also after a restart
  - [ ] a round without `AudioContext` plays on without an error
  - [ ] the numbers of the tables have been judged in play; a change is named in the pull request
- **Verify:** `npm run check`; `npm run test:e2e -- tests/e2e/winter-patches`
- **Evidence:** `winter-patches-ready`, `winter-patches-dragging`, `winter-patches-finished`, `winter-patches-knots`,
  `winter-patches-keys`, `winter-patches-paused`, `winter-patches-over`, `winter-patches-turned`; drawn once, before the epic is handed over
- **Size:** up to about 900 changed lines are accepted here, in this order of commits: look, movement, sound, pictures, so that the
  finished look is checked once; the files above are estimated low
- **Out of scope:** new rules, music

## Change log

- 2027-01-02: four tasks in place of the three the brief estimates, as in the last batch: three pull requests would each be
  well over 400 lines. The game is the same. T4 may be larger than the others: that of the last batch's games had 1080 to
  1490 lines, and splitting it would need a fifth task.
- 2027-01-02: the over screen keeps the three offered pieces in sight; the design had them gone. Playing T2 showed rounds that
  ended with up to 30 free squares while the newly drawn piece, which decided the end, was never seen. Approved by the user
  in chat: "Keep them visible".
