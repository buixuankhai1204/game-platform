# Tasks: Room for One Goose

`scripts/epic-state.py` reads this table: keep its columns.

| ID | Title | Area | Kind | Depends on | Wave | Size | Reviewers | Issue |
|---|---|---|---|---|---|---|---|---|
| T1 | Decide flight, flock and the fair gap | gameplay | logic | — | 1 | M | — | #245 |
| T2 | Join one flock after another by touch | gameplay | scene | T1 | 2 | M | game-reviewer | #246 |
| T3 | Play it by keyboard and through every interruption | gameplay | scene | T2 | 3 | M | game-reviewer | #247 |
| T4 | Draw the autumn sky and let it sound | gameplay | scene | T3 | 4 | M | game-reviewer | #248 |

Kinds: `logic`, `scene`, `level`, `asset`, `tooling`, `docs`. `verifier` and `code-reviewer` always run.

All tasks add files only, all under `one-goose.html`, `src/games/one-goose/`, `src/logic/one-goose/`, `tests/unit/one-goose/`,
`tests/e2e/one-goose/`. Seen from `main`, nothing that exists changes.

## T1 - Decide flight, flock and the fair gap

- **Goal:** The rules of one flight and of every flock as pure functions, next to an untouched copy of the starter.
- **Requirements:** R1, R2, R3, R4, R5, R7, R8, R9, R10, R11
- **Flows:** D1, D2
- **Skill:** testing
- **Files:** the copy; `src/logic/one-goose/level.ts` (35 lines), `src/logic/one-goose/flight.ts` (110),
  `src/logic/one-goose/steady.ts` (55), `src/logic/one-goose/flock.ts` (110), `tests/unit/one-goose/level.test.ts` (30),
  `tests/unit/one-goose/flight.test.ts` (130), `tests/unit/one-goose/flock.test.ts` (100)
- **Done when:**
  - [ ] Start with `node scripts/new-game.mjs one-goose "Room for One Goose"` and commit the untouched copy on its own.
        The copy, about 770 lines, does not count toward the 400; what changes after that commit does.
  - [ ] the copy still plays the starter's loop at the end of this task; only the new files are added to it
  - [ ] every row of "What counts" in `design.md` has a unit test at its limit, just inside and just outside
  - [ ] for 200 seeds at every fifth number of flocks from 0 to 60 the steady flyer joins with 0.6 s left, and every gap lies in
        view before and after every fall; one test for each number, each under a second
  - [ ] when the cloud reaches the beak in the same tick as the way in reaches the point of no return, the flight goes on
  - [ ] the plain flock, both gaps as wide as the table says, is joined by the steady flyer at every number from 0 to 60 and in each of the three winds
  - [ ] from the point of no return one button, held or free for the whole rest of the way in, joins, for a grid of places and
        speeds in a gap of 205 in each of the three winds; a gap just under 205 units is no room and one of 205 is,
        standing and during a fall; a button that is only held, or only free, never gets to that point, for 40 seeds at every number from 0 to 60
  - [ ] making a flock ends also when every random number is 0 or just under 1; no function calls `Math.random`
- **Verify:** `npm run check`; `npm run test:e2e -- tests/e2e/one-goose`
- **Evidence:** none (nothing on screen changes)
- **Size:** up to about 600 changed lines are accepted here
- **Out of scope:** phases, the count, time between flocks, scene, drawing, simulated rounds

## T2 - Join one flock after another by touch

- **Goal:** The game can be played from start to restart with one thumb, with plain shapes.
- **Requirements:** R1, R3, R5, R6, R7, R8, R12, R13, R16, R19, R20
- **Flows:** D1, D3
- **Skill:** phaser
- **Files:** `src/logic/one-goose/round.ts` (130 lines), `tests/unit/one-goose/round.test.ts` (110),
  `tests/unit/one-goose/players.test.ts` (90), `src/games/one-goose/scenes/PlayScene.ts` (80 changed),
  `src/games/one-goose/view.ts` (120), `src/games/one-goose/main.ts`, `src/games/one-goose/scenes.md`, `one-goose.html`,
  `tests/e2e/one-goose/play.spec.ts` (80), `tests/e2e/one-goose/playing.ts` (70), the helpers the later specs share
- **Done when:**
  - [ ] the starter's bar, marker and zone are gone from code and tests; lines of the untouched copy that are deleted or
        replaced here are not counted as size
  - [ ] `one-goose.html` has its own sentence as description, "Hurry or dawdle a late goose into the gaps of passing flocks before
        the clouds close in.", and the category `Action`
  - [ ] one long step and many short ones over a joined flock, a fall and the next flock give exactly the same round, with the same
        random numbers
  - [ ] simulated players as in `design.md`, 30 rounds each, the test in under a second for each: the newcomer's middle case lies
        between 30 and 75 s, the practised player's between 60 and 140 s, and random presses join fewer than 3; the limits are checked with
        other seeds before they are set
  - [ ] browser tests put a fixed seed in place of `Math.random` before the page loads and drive the browser's clock by hand
        (`page.clock`), so that the steady flyer, reading the published state, joins flocks on a slow machine too; each stays under 15 seconds
  - [ ] two flocks are joined, a round ends in the cloud and is restarted by touch; the finger that starts is a hold at once; of two
        fingers one may be lifted
  - [ ] line, gaps, tired geese, our goose, whether its speed fits, cloud, wind and count can be seen, and are published with their
        places for the tests, outside production only
- **Verify:** `npm run check`; `npm run test:e2e -- tests/e2e/one-goose`
- **Evidence:** none (T4 draws the final look and takes the pictures)
- **Size:** up to about 700 changed lines are accepted here, about half of them tests
- **Out of scope:** browser tests for pause, storage and window sizes, which keep working as in the copy and are proven in T3; Space as a
  hold, final art, the picture on the ready screen and sounds; Space starts, goes on and restarts, and does nothing while playing; P
  stays as in the starter

## T3 - Play it by keyboard and through every interruption

- **Goal:** The same round is played by keys alone, and nothing that interrupts it breaks it.
- **Requirements:** R1, R14, R15, R16, R17, R18, R19, R20
- **Flows:** D1, D3
- **Skill:** phaser
- **Files:** `src/logic/one-goose/round.ts` (20 changed), `tests/unit/one-goose/round.test.ts` (50 added),
  `src/games/one-goose/scenes/PlayScene.ts` (50 changed), `src/games/one-goose/view.ts` (the plate, 30),
  `tests/e2e/one-goose/keys.spec.ts` (90), `tests/e2e/one-goose/interruptions.spec.ts` (190)
- **Done when:**
  - [ ] a flock is joined, a round runs to its end and is restarted by keyboard alone
  - [ ] Space or a finger held through a pause, the end and a restart does nothing until it is pressed anew; a blurred window lets
        Space go; a finger on the pause mark holds nothing; a touch the system takes away counts as lifted
  - [ ] a pause while turning in, during a fall and between two flocks keeps the time that is left
  - [ ] the words after a bump are seen in a round that bumps, and those after the cloud in one that ends there
  - [ ] no words touch each other on the ready, the paused and the over screen, the over words are clear of the goose and the
        paused words lie within their plate, in usual and in wide letters
  - [ ] texts and gaps are inside the window at 375x667, 844x390 and 1920x950, and after a change from one to another in a round
  - [ ] what the starter's tests prove about pause, hiding, storage, fingers, held keys, one act in a frame and turning the phone is
        proven for this game
- **Verify:** `npm run check`; `npm run test:e2e -- tests/e2e/one-goose`
- **Evidence:** none (T4 draws the final look and takes the pictures)
- **Size:** up to about 500 changed lines are accepted here, most of them tests
- **Out of scope:** final art and sounds

## T4 - Draw the autumn sky and let it sound

- **Goal:** The sky looks and sounds like an autumn day, and every state can be read at a glance.
- **Requirements:** R8, R12, R13, R14, R18, R21, R22
- **Flows:** D1, D3
- **Skill:** phaser
- **Files:** `src/games/one-goose/fields.ts` (130 lines), `src/games/one-goose/geese.ts` (160), `src/games/one-goose/cloud.ts` (70),
  `src/games/one-goose/sounds.ts` (80), `src/games/one-goose/view.ts` (120 changed),
  `src/games/one-goose/scenes/PlayScene.ts` (40 changed), `src/games/one-goose/main.ts`, `one-goose.html` (the page's colour),
  `tests/e2e/one-goose/look.spec.ts` (130), which takes every picture, `tests/e2e/one-goose/sounds.spec.ts` (70)
- **Done when:**
  - [ ] fields, geese, cloud, wind and marks look as "Look and sound" says; our goose, a tired goose, a fitting speed and the point of no
        return can be told in a grey picture at 375 px; the page around the game has a colour of the fields
  - [ ] fields and cloud reach every edge at 375x667, 844x390 and 1920x950, playing, paused and over, and the line has no open end
  - [ ] the lowest point of the drawn cloud is the edge that counts, and a bump shows geese that touch
  - [ ] a tired goose looks tired until it has stopped falling, and it can be seen why a closing gap lets nobody in any more: it has
        visibly become narrower than every open gap
  - [ ] the change from one flock to the next can be followed: our goose is never lost from sight, nothing
        jerks when the flight begins, and the next gaps and the next cloud are seen before that
  - [ ] every event of R21 moves and sounds, driven by elapsed time, stands still while paused, and passes the node that mutes the
        game
  - [ ] the ready screen has its small still picture; no word touches it or another word, in usual and in wide letters, and
        nothing of it stays when a round starts, also after a restart
  - [ ] a round without `AudioContext` plays on without an error
  - [ ] the numbers of the tables have been judged in play, first of all the speed that fits and the gain of speed; a change is named in
        the pull request
- **Verify:** `npm run check`; `npm run test:e2e -- tests/e2e/one-goose`
- **Evidence:** `one-goose-ready`, `one-goose-gap`, `one-goose-turning-in`, `one-goose-tired`, `one-goose-headwind`, `one-goose-tailwind`,
  `one-goose-joined`, `one-goose-between`,
  `one-goose-paused`, `one-goose-over-bump`, `one-goose-over-cloud`, `one-goose-sideways`, `one-goose-wide`; drawn once, before the
  epic is handed over
- **Size:** up to about 1000 changed lines are accepted here, in this order of commits: look, movement, sound, pictures, so that the
  finished look is checked once
- **Out of scope:** new rules, music

## Change log

- 2027-01-02: four tasks in place of the three the brief estimates, as in the last batches: three pull requests would each be
  well over 400 lines. The game is the same. T4 may be larger than the others: that of earlier games had 980 to 1490 lines, and
  splitting it would need a fifth task.
- 2027-01-02, T1: the plain flock is needed in 2 of 100 flocks at the fortieth, not in 1 of 6. The steady flyer follows its gap from the
  moment a goose starts to fall, which the design left open. T1 has about 800 lines in place of 600; the code review found 9 to cut.
