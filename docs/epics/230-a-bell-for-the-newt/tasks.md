# Tasks: A Bell for the Newt

`scripts/epic-state.py` reads this table: keep its columns.

| ID | Title | Area | Kind | Depends on | Wave | Size | Reviewers | Issue |
|---|---|---|---|---|---|---|---|---|
| T1 | Decide how bell, bubbles and currents move | gameplay | logic | — | 1 | M | — | #250 |
| T2 | Press the bell down by touch | gameplay | scene | T1 | 2 | M | game-reviewer | #251 |
| T3 | Play it by keyboard and through every interruption | gameplay | scene | T2 | 3 | M | game-reviewer | #252 |
| T4 | Draw the pond and let it sound | gameplay | scene | T3 | 4 | M | game-reviewer | #253 |

Kinds: `logic`, `scene`, `level`, `asset`, `tooling`, `docs`. `verifier` and `code-reviewer` always run.

All tasks add files only, all under `newt-bell.html`, `src/games/newt-bell/`, `src/logic/newt-bell/`, `tests/unit/newt-bell/`,
`tests/e2e/newt-bell/`. Seen from `main`, nothing that exists changes.

## T1 - Decide how bell, bubbles and currents move

- **Goal:** The bell and the water as pure functions, next to an untouched copy of the starter.
- **Requirements:** R1, R2, R3, R4, R5, R6, R7, R8, R9, R10, R11, R12
- **Flows:** D1, D2
- **Skill:** testing
- **Files:** the copy; `src/logic/newt-bell/pond.ts` (40 lines), `src/logic/newt-bell/bell.ts` (80),
  `src/logic/newt-bell/water.ts` (110), `tests/unit/newt-bell/pond.test.ts` (30), `tests/unit/newt-bell/bell.test.ts` (120),
  `tests/unit/newt-bell/water.test.ts` (130)
- **Done when:**
  - [ ] Start with `node scripts/new-game.mjs newt-bell "A Bell for the Newt"` and commit the untouched copy on its own.
        The copy, about 770 lines, does not count toward the 400; what changes after that commit does.
  - [ ] the copy still plays the starter's loop at the end of this task; only the new files are added to it
  - [ ] the table of the pond, the six parts of a step, bubbles and currents follow D1, D2 and "Logic and state", each with a
        unit test
  - [ ] the way of a finger and the side of the arrows become a wanted place of the press here, not in the scene
  - [ ] for 200 seeds at each depth of R10 the bubble is within the pond and is caught by a player without delay, by thumb and by keys;
        by thumb it gives more than it costs, without a current and with one from each side; under a second for each depth
  - [ ] a lean of 12 degrees against the strongest current down to 400 m is righted by thumb and by keys, a greater one by
        letting go; `letGo` takes its gulp below 1 m and nothing above, so a tap of 50 to 200 ms from the
        surface costs none
  - [ ] no function calls `Math.random`; every random choice ends whatever the numbers passed in are, also 0 and just under 1
- **Verify:** `npm run check`; `npm run test:e2e -- tests/e2e/newt-bell`
- **Evidence:** none (nothing on screen changes)
- **Size:** up to about 520 changed lines are accepted here, more than half of them tests
- **Out of scope:** phases, whole steps, score, scene, drawing

## T2 - Press the bell down by touch

- **Goal:** The pond can be played from start to restart with one thumb, with plain shapes.
- **Requirements:** R1, R2, R5, R6, R8, R9, R11, R13, R14, R15, R16, R18, R19, R20, R21
- **Flows:** D1, D2, D3
- **Skill:** phaser
- **Files:** `src/logic/newt-bell/round.ts` (130 lines), `tests/unit/newt-bell/round.test.ts` (120),
  `src/games/newt-bell/scenes/PlayScene.ts` (80 changed), `src/games/newt-bell/view.ts` (110), `src/games/newt-bell/main.ts`, `src/games/newt-bell/scenes.md`, `newt-bell.html`,
  `tests/e2e/newt-bell/play.spec.ts` (90), `tests/e2e/newt-bell/playing.ts` (50), the helpers the later specs share
- **Done when:**
  - [ ] the starter's bar, marker and zone are gone from code and tests; lines of the untouched copy that are deleted or
        replaced here are not counted as size
  - [ ] `newt-bell.html` has its own description, "Press a glass bell down into a garden pond, keep it level so that its air stays in,
        and catch bubbles on the way.", and the category Action
  - [ ] one step of 100 ms, ten of 10 and forty of 2.5, again and again over bubbles and currents, give the same round with the
        same random numbers, and no step is lost to rounding; a step of 3 seconds moves the round by 100 ms
  - [ ] browser tests put a fixed seed in place of `Math.random` before the page loads and play short known rounds, so that
        each test stays under 15 seconds
  - [ ] the bell is pressed, levelled by dragging and let go; a bubble is caught; a round runs to its end and is restarted by
        touch; the finger that starts presses at once, and a long hold opens no menu
  - [ ] `round.ts` calls `letGo` once for each letting go, only while playing, not at a pause or when one hold follows another, and
        reports the gulp
  - [ ] bell, press, air, leak, gulp, bubbles, sign and push of a current, and metres can be seen
  - [ ] bell, newt, bubbles, current, pond and garden are published with their places for the tests, outside production only
- **Verify:** `npm run check`; `npm run test:e2e -- tests/e2e/newt-bell`
- **Evidence:** none (T4 draws the final look and takes the pictures)
- **Size:** up to about 600 changed lines are accepted here, almost half of them tests: the round, the scene that shows it and its
  first browser test make sense only together, and a fifth task is one more than a small game may have
- **Out of scope:** browser tests for pause, storage and turning the phone, which keep working as in the copy and are proven in
  T3; arrow keys and holding Space, which until then starts, goes on and restarts only; a second finger that takes over; final art and
  sounds

## T3 - Play it by keyboard and through every interruption

- **Goal:** The same round is played by keys alone, as deep as by thumb, and nothing that interrupts it breaks it.
- **Requirements:** R1, R3, R16, R17, R18, R19, R20, R21, R22, R23
- **Flows:** D1, D3
- **Skill:** phaser
- **Files:** `src/logic/newt-bell/round.ts` (30 changed), `tests/unit/newt-bell/round.test.ts` (40 added),
  `tests/unit/newt-bell/players.test.ts` (120), `src/games/newt-bell/scenes/PlayScene.ts` (70 changed),
  `src/games/newt-bell/view.ts` (the plate), `tests/e2e/newt-bell/keys.spec.ts` (90),
  `tests/e2e/newt-bell/interruptions.spec.ts` (180)
- **Done when:**
  - [ ] the bell is pressed, tipped and let go, a round runs to its end and is restarted by keyboard alone
  - [ ] simulated players are as `design.md` describes them and keep to all its limits, by thumb and by keys; each test takes less
        than a second
  - [ ] a second finger, a swapped thumb, a cancelled touch, a pause, a hidden tab, a lost focus and both arrow keys at once do
        what A3, A4 and A5 say; a pause in the sign of a current keeps the time that is left
  - [ ] no words touch each other on the ready, the paused and the over screen, the ready and over words are clear of bell and
        newt, and the paused words lie within their plate, in usual and in wide letters
  - [ ] what the starter's tests prove about pause, hiding, storage, fingers, held keys, one act in a frame and turning the
        phone is proven for this game
- **Verify:** `npm run check`; `npm run test:e2e -- tests/e2e/newt-bell`
- **Evidence:** none (T4 draws the final look and takes the pictures)
- **Size:** up to about 600 changed lines are accepted here, most of them tests
- **Out of scope:** final art and sounds

## T4 - Draw the pond and let it sound

- **Goal:** The pond looks and sounds like a garden at night, and every state can be read at a glance.
- **Requirements:** R5, R6, R9, R11, R14, R16, R17, R21, R24, R25, R26
- **Flows:** D1, D2, D3
- **Skill:** phaser
- **Files:** `src/games/newt-bell/pond.ts` (150 lines), `src/games/newt-bell/glass.ts` (150), bell and newt,
  `src/games/newt-bell/drift.ts` (100), bubbles and currents, `src/games/newt-bell/sounds.ts` (70),
  `src/games/newt-bell/view.ts` (100 changed), `src/games/newt-bell/scenes/PlayScene.ts` (40 changed),
  `src/games/newt-bell/main.ts`, `newt-bell.html`, `tests/e2e/newt-bell/look.spec.ts` (130), which takes every picture,
  `tests/e2e/newt-bell/sounds.spec.ts` (70)
- **Done when:**
  - [ ] pond, garden, bell, newt, press, leak, gulp, bubbles and currents look as "Look and sound" says; a leak, a gulp, a bubble to catch, the sign
        and the push can be told apart in grey; nothing looks like a bath or a basin
  - [ ] pond and garden reach every edge at 375x667, 844x390 and 1920x950, at the surface and in the deep, playing and
        paused; the page around the game has the colour of the garden
  - [ ] leak, gulp, catch, current and end each move and sound, driven by elapsed time, stand still while paused, and pass the node that
        mutes the game
  - [ ] no word touches bell, newt or another word on the ready and the over screen, in usual and in wide letters
  - [ ] a round without `AudioContext` plays on without an error; with less motion asked for, weeds stand still
  - [ ] the numbers of the tables have been judged in play against their aim, half a minute for a newcomer and two to three
        minutes for a practised player; a change is named in the pull request
- **Verify:** `npm run check`; `npm run test:e2e -- tests/e2e/newt-bell`
- **Evidence:** `newt-bell-ready`, `newt-bell-playing`, `newt-bell-leaning`, `newt-bell-let-go`, `newt-bell-bubble`,
  `newt-bell-sign`, `newt-bell-current`, `newt-bell-deep`, `newt-bell-paused`, `newt-bell-over`, `newt-bell-turned`,
  `newt-bell-wide`; drawn once, before the epic is handed over
- **Size:** up to about 1,000 changed lines are accepted here, in this order of commits: look, movement, sound, pictures, so that
  the finished look is checked once
- **Out of scope:** new rules, music

## Change log

- 2027-01-02: four tasks in place of the three the brief estimates, as in the last batch: three pull requests would each be
  well over 400 lines. The game is the same. T4 may be larger than the others: in the last batches such a task had 980 to
  1490 lines, and splitting it would need a fifth task.
