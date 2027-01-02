# Tasks: Snowball Before Noon

`scripts/epic-state.py` reads this table: keep its columns.

| ID | Title | Area | Kind | Depends on | Wave | Size | Reviewers | Issue |
|---|---|---|---|---|---|---|---|---|
| T1 | Decide beams, snow and the way through | gameplay | logic | — | 1 | M | — | #199 |
| T2 | Roll down the slope by touch | gameplay | scene | T1 | 2 | M | game-reviewer | #200 |
| T3 | Play it by keyboard and through every interruption | gameplay | scene | T2 | 3 | M | game-reviewer | #201 |
| T4 | Draw the wood and let it sound | gameplay | scene | T3 | 4 | M | game-reviewer | #202 |

Kinds: `logic`, `scene`, `level`, `asset`, `tooling`, `docs`. `verifier` and `code-reviewer` always run.

All tasks add files only, all under `before-noon.html`, `src/games/before-noon/`, `src/logic/before-noon/`, `tests/unit/before-noon/`,
`tests/e2e/before-noon/`. Seen from `main`, nothing that exists changes.

## T1 - Decide beams, snow and the way through

- **Goal:** The rules of the slope as pure functions, next to an untouched copy of the starter.
- **Requirements:** R3, R4, R5, R6, R7, R8, R9
- **Flows:** D1, D2
- **Skill:** testing
- **Files:** the copy; `src/logic/before-noon/morning.ts` (40 lines), `src/logic/before-noon/ball.ts` (70),
  `src/logic/before-noon/beams.ts` (110), `tests/unit/before-noon/morning.test.ts` (40),
  `tests/unit/before-noon/ball.test.ts` (80), `tests/unit/before-noon/beams.test.ts` (130)
- **Done when:**
  - [ ] Start with `node scripts/new-game.mjs before-noon "Snowball Before Noon"` and commit the untouched copy on its own.
        The copy, about 770 lines, does not count toward the 400; what changes after that commit does.
  - [ ] the copy still plays the starter's loop at the end of this task; only the new files are added to it
  - [ ] the table of the morning, cells, hits, patches and the choice of beams follow D2 and "Logic and state", each with a
        unit test
  - [ ] for 200 seeds at 0, 45, 90 and 240 seconds and for a ball at both edges, in the middle and at random places, the way
        out is in reach and a whole ball there is not hit; with a patch, the way out from the patch as well; under two seconds
  - [ ] the first beam always exists, also when every random number is 0 or just under 1
  - [ ] no function calls `Math.random`; every random choice ends whatever the numbers passed in are
- **Verify:** `npm run check`; `npm run test:e2e -- tests/e2e/before-noon`
- **Evidence:** none (nothing on screen changes)
- **Size:** up to about 500 changed lines are accepted here
- **Out of scope:** phases, time, steering, scene, drawing

## T2 - Roll down the slope by touch

- **Goal:** The slope can be played from start to restart with one thumb, with plain shapes.
- **Requirements:** R1, R3, R4, R7, R9, R10, R11, R12, R14, R15, R16, R17
- **Flows:** D1, D2, D3
- **Skill:** phaser
- **Files:** `src/logic/before-noon/round.ts` (130 lines), `tests/unit/before-noon/round.test.ts` (130),
  `src/games/before-noon/scenes/PlayScene.ts` (60 changed), `src/games/before-noon/view.ts` (100),
  `src/games/before-noon/main.ts`, `src/games/before-noon/scenes.md`, `tests/e2e/before-noon/play.spec.ts` (90),
  `tests/e2e/before-noon/playing.ts` (50), the helpers the later specs share
- **Done when:**
  - [ ] the starter's bar, marker and zone are gone from code and tests; lines of the untouched copy that are deleted or
        replaced here are not counted as size
  - [ ] browser tests put a fixed seed in place of `Math.random` before the page loads and play short known rounds, so
        that each test stays under 15 seconds
  - [ ] one long step and many short ones over announcements, patches and strikes give the same round, with the same random
        numbers
  - [ ] beams are dodged by dragging, a round runs to its end and is restarted by touch; the finger that starts steers at once
  - [ ] announced and striking beams, lost snow, patches, metres, sun and snow left can be seen
  - [ ] ball, beams and patch are published with their places for the tests, outside production only
- **Verify:** `npm run check`; `npm run test:e2e -- tests/e2e/before-noon`
- **Evidence:** none (T4 draws the final look and takes the pictures)
- **Size:** up to about 600 changed lines are accepted here
- **Out of scope:** browser tests for pause, storage and turning the phone, which keep working as in the copy and are proven
  in T3; arrow keys, final art, the picture on the ready screen and sounds; Space starts, goes on and restarts, and does nothing
  while playing; P stays as in the starter

## T3 - Play it by keyboard and through every interruption

- **Goal:** The same round is played by keys alone, and nothing that interrupts it breaks it.
- **Requirements:** R2, R13, R14, R15, R16, R17, R18, R19
- **Flows:** D1, D3
- **Skill:** phaser
- **Files:** `src/logic/before-noon/round.ts` (30 changed), `tests/unit/before-noon/round.test.ts` (50 added),
  `src/games/before-noon/scenes/PlayScene.ts` (50 changed), `src/games/before-noon/view.ts` (the plate),
  `tests/e2e/before-noon/keys.spec.ts` (90),
  `tests/e2e/before-noon/interruptions.spec.ts` (160)
- **Done when:**
  - [ ] beams are dodged, a round runs to its end and is restarted by keyboard alone
  - [ ] a second finger, a pause, a hidden tab and both arrow keys at once do what A3 and A4 say; a pause in an announcement
        keeps the time that is left
  - [ ] no words touch each other on the ready, the paused and the over screen, the over words are clear of the board and the
        paused words lie within their plate, in usual and in wide letters
  - [ ] what the starter's tests prove about pause, hiding, storage, fingers, held keys, one act in a frame and turning the
        phone is proven for this game
- **Verify:** `npm run check`; `npm run test:e2e -- tests/e2e/before-noon`
- **Evidence:** none (T4 draws the final look and takes the pictures)
- **Size:** up to about 500 changed lines are accepted here, most of them tests
- **Out of scope:** final art and sounds

## T4 - Draw the wood and let it sound

- **Goal:** The slope looks and sounds like a spring morning, and every state can be read at a glance.
- **Requirements:** R3, R7, R10, R12, R13, R17, R20, R21
- **Flows:** D1, D2, D3
- **Skill:** phaser
- **Files:** `src/games/before-noon/wood.ts` (110 lines), `src/games/before-noon/snow.ts` (90),
  `src/games/before-noon/sounds.ts` (60), `src/games/before-noon/view.ts` (80 changed),
  `src/games/before-noon/scenes/PlayScene.ts` (40 changed), `src/games/before-noon/main.ts`, `before-noon.html`,
  `tests/e2e/before-noon/look.spec.ts` (120), which takes every picture, `tests/e2e/before-noon/sounds.spec.ts` (60)
- **Done when:**
  - [ ] wood, slope, ball, beams, patches, sun and snow left look as "Look and sound" says; announced and striking beams can
        be told apart in grey and on snow; the page around the game has the colour of the wood
  - [ ] a strike, lost snow, a patch and the end each move and sound, driven by elapsed time, stand still while paused, and
        pass the node that mutes the game
  - [ ] the table is judged against its aim: a newcomer lasts about half a minute, a practised player one to two minutes and
        often sees noon
  - [ ] the ready screen has its small still picture; no word touches it or another word, in usual and in wide letters, and
        nothing of it stays when a round starts, also after a restart
  - [ ] a round without `AudioContext` plays on without an error
  - [ ] the numbers of the tables have been judged in play; a change is named in the pull request
- **Verify:** `npm run check`; `npm run test:e2e -- tests/e2e/before-noon`
- **Evidence:** `before-noon-ready`, `before-noon-announced`, `before-noon-strike`, `before-noon-patch`,
  `before-noon-noon`, `before-noon-paused`, `before-noon-over`, `before-noon-turned`; drawn once, before the epic is handed over
- **Size:** up to about 900 changed lines are accepted here, in this order of commits: look, movement, sound, pictures, so that the
  finished look is checked once; the files above are estimated low
- **Out of scope:** new rules, music

## Change log

- 2027-01-02: four tasks in place of the three the brief estimates, as in the last batch: three pull requests would each be
  well over 400 lines. The game is the same. T4 may be larger than the others: that of the last batch's games had 1080 to
  1490 lines, and splitting it would need a fifth task.
- 2027-01-02, T4: noon comes after 60 s, not 90, and with it every time in the table of the morning a third earlier: simulated
  players lasted well over the aim. Old snow is drawn as a white heap, since a dark patch read as a hole. The user
  approved the white heap on 2027-01-02 (recorded on #192).
