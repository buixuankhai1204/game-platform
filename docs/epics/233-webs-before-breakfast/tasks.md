# Tasks: Webs Before Breakfast

`scripts/epic-state.py` reads this table: keep its columns.

| ID | Title | Area | Kind | Depends on | Wave | Size | Reviewers | Issue |
|---|---|---|---|---|---|---|---|---|
| T1 | Decide tangles, reach and how a web is made | gameplay | logic | — | 1 | M | — | #235 |
| T2 | Mend webs by touch until the dew is dry | gameplay | scene | T1 | 2 | M | game-reviewer | #236 |
| T3 | Play it by keyboard and through every interruption | gameplay | scene | T2 | 3 | M | game-reviewer | #237 |
| T4 | Draw the hedge and let it sound | gameplay | scene | T3 | 4 | M | game-reviewer | #238 |

Kinds: `logic`, `scene`, `level`, `asset`, `tooling`, `docs`. `verifier` and `code-reviewer` always run.

All tasks add files only, all under `breakfast-webs.html`, `src/games/breakfast-webs/`, `src/logic/breakfast-webs/`,
`tests/unit/breakfast-webs/`, `tests/e2e/breakfast-webs/`. Seen from `main`, nothing that exists changes.

## T1 - Decide tangles, reach and how a web is made

- **Goal:** The rules of a web as pure functions, next to an untouched copy of the starter.
- **Requirements:** R4, R5, R6, R7, R10, R11, R12
- **Flows:** D1, D2
- **Skill:** testing
- **Files:** the copy; `src/logic/breakfast-webs/tangles.ts` (60 lines), `src/logic/breakfast-webs/reach.ts` (90),
  `src/logic/breakfast-webs/morning.ts` (40), `src/logic/breakfast-webs/weaving.ts` (140),
  `tests/unit/breakfast-webs/tangles.test.ts` (60), `tests/unit/breakfast-webs/reach.test.ts` (70),
  `tests/unit/breakfast-webs/weaving.test.ts` (90), `tests/unit/breakfast-webs/morning.test.ts` (30)
- **Done when:**
  - [ ] Start with `node scripts/new-game.mjs breakfast-webs "Webs Before Breakfast"` and commit the untouched copy on its own.
        The copy, about 770 lines, does not count toward the 400; what changes after that commit does.
  - [ ] the copy still plays the starter's loop at the end of this task; only the new files are added to it
  - [ ] each row of the table of tangles in `design.md` has a unit test
  - [ ] the nearest place in reach agrees with a fine grid of places within the width of the grid, over 100 seeds
  - [ ] 300 seeds of each row of the table give a web as R11 says; its moves played backwards through the same functions that a
        player's move goes through end without a tangle; each row is a test of its own and takes under a second
  - [ ] both tables of the morning are in `morning.ts`, with a unit test of the row at each of its limits, webs 1, 2, 3, 15 and 16
        among them, and of the dew for webs 1, 16, 17 and 30
  - [ ] no function calls `Math.random`; every random choice ends whatever the numbers passed in are, and the web that is
        dealt when 20 draws fail has its own test for each row
- **Verify:** `npm run check`; `npm run test:e2e -- tests/e2e/breakfast-webs`
- **Evidence:** none (nothing on screen changes)
- **Size:** up to about 650 changed lines are accepted here
- **Out of scope:** phases, holding, the dew, scene, drawing

## T2 - Mend webs by touch until the dew is dry

- **Goal:** Webs can be mended from start to restart with one thumb, with plain shapes.
- **Requirements:** R1, R2, R3, R4, R5, R6, R8, R9, R12, R13, R14, R18, R19, R20, R21, R23
- **Flows:** D1, D3, D4
- **Skill:** phaser
- **Files:** `src/logic/breakfast-webs/hold.ts` (80 lines), `src/logic/breakfast-webs/round.ts` (110),
  `tests/unit/breakfast-webs/hold.test.ts` (70), `tests/unit/breakfast-webs/round.test.ts` (90),
  `src/games/breakfast-webs/scenes/PlayScene.ts` (80 changed), `src/games/breakfast-webs/view.ts` (110),
  `src/games/breakfast-webs/main.ts`, `src/games/breakfast-webs/scenes.md`, `breakfast-webs.html`,
  `tests/e2e/breakfast-webs/play.spec.ts` (80), `tests/e2e/breakfast-webs/playing.ts` (60), the helpers the later specs share
- **Done when:**
  - [ ] the starter's bar, marker and zone are gone from code and tests; lines of the untouched copy that are deleted or
        replaced here are not counted as size
  - [ ] `breakfast-webs.html` has its own description, one sentence, and the category Puzzle
  - [ ] browser tests put a fixed seed in place of `Math.random` before the page loads, and mend a web by dragging along the
        published way back, so that no test depends on finding a way
  - [ ] a web is mended by drags, the next one follows, a round runs to its end and is restarted by touch
  - [ ] clear and tangled threads, tangles, twigs, reach, threads at their limit, dew and webs mended can be seen
  - [ ] knots, threads, tangles, the hold and the way back are published for the tests, outside production only
  - [ ] while a mended web is shown no finger takes a knot, and one that is still down when the next web appears takes none there
  - [ ] one long step and many short ones give the same dew, webs and score
- **Verify:** `npm run check`; `npm run test:e2e -- tests/e2e/breakfast-webs`
- **Evidence:** none (T4 draws the final look and takes the pictures)
- **Size:** up to about 850 changed lines are accepted here, about half of them tests
- **Out of scope:** browser tests for pause, storage and resizing, which keep working as in the copy and are proven in T3; Tab and
  arrow keys; mist, final art, the picture on the ready screen and sounds; Space starts, goes on and restarts, and does nothing while
  playing; P stays as in the starter; the sounds of the copy may stay until T4

## T3 - Play it by keyboard and through every interruption

- **Goal:** The same round is played by keys alone, and nothing that interrupts it breaks it.
- **Requirements:** R9, R15, R16, R17, R19, R20, R21, R22, R23, R24, R25, R26, R27
- **Flows:** D1, D3, D4
- **Skill:** phaser
- **Files:** `src/logic/breakfast-webs/keys.ts` (60 lines), `src/logic/breakfast-webs/round.ts` (30 changed),
  `tests/unit/breakfast-webs/keys.test.ts` (70), `tests/unit/breakfast-webs/round.test.ts` (60 added), `tests/unit/breakfast-webs/players.test.ts` (110),
  `src/games/breakfast-webs/scenes/PlayScene.ts` (60 changed), `src/games/breakfast-webs/view.ts` (50 changed: the mist, the mark of the chosen
  knot), `tests/e2e/breakfast-webs/keys.spec.ts` (90), `tests/e2e/breakfast-webs/interruptions.spec.ts` (170)
- **Done when:**
  - [ ] a web is mended, a round runs to its end and is restarted by keyboard alone
  - [ ] Tab and Shift+Tab keep the page while a round is played and leave it in every other phase; the handler prevents the
        default itself, since a Phaser key capture lets Shift+Tab through
  - [ ] a second finger, a cancelled touch, a pause, a hidden tab, blur, a turned phone and held arrow keys do what R19 and R22 to
        R24 say; Tab and arrow keys do nothing while a mended web is shown, and Tab still keeps the page then
  - [ ] no words touch each other, the web or the picture on any of the four screens, in usual and in wide letters
  - [ ] the hedge is whole at 375x667, 844x390 and 1920x950, and hedge and mist reach every edge, playing and paused
  - [ ] the simulated players keep their limits, each test under a second; limits are set from 30 seeds as they are and 10 with a
        fault, as the `testing` skill says
  - [ ] what the starter's tests prove about pause, hiding, storage, fingers, held keys and one act in a frame is proven for
        this game
- **Verify:** `npm run check`; `npm run test:e2e -- tests/e2e/breakfast-webs`
- **Evidence:** none (T4 draws the final look and takes the pictures)
- **Size:** up to about 800 changed lines are accepted here, two thirds of them tests
- **Out of scope:** final art and sounds

## T4 - Draw the hedge and let it sound

- **Goal:** The hedge looks and sounds like an early morning, and every state can be read at a glance.
- **Requirements:** R2, R3, R5, R8, R13, R18, R19, R20, R25, R26, R28, R29, R30
- **Flows:** D1, D3, D4
- **Skill:** phaser
- **Files:** `src/games/breakfast-webs/hedge.ts` (120 lines), `src/games/breakfast-webs/threads.ts` (110),
  `src/games/breakfast-webs/spider.ts` (70), `src/games/breakfast-webs/sounds.ts` (70), `src/games/breakfast-webs/view.ts` (80
  changed), `src/games/breakfast-webs/scenes/PlayScene.ts` (40 changed), `src/games/breakfast-webs/main.ts`, `breakfast-webs.html`,
  `tests/e2e/breakfast-webs/look.spec.ts` (130), which takes every picture, `tests/e2e/breakfast-webs/sounds.spec.ts` (60)
- **Done when:**
  - [ ] hedge, twigs, threads, knots, tangles, reach, dew, mist and spider look as "Look and sound" says; clear, tangled and
        taut threads, loose, chosen and tied knots can be told apart in grey; the page around the game has the colour of the
        hedge
  - [ ] a taken knot, a limit, a twig, a mended web, the last ten seconds and the end each move and sound, driven by elapsed
        time, stand still while paused, and pass the node that mutes the game
  - [ ] with reduced motion nothing shakes, trembles or blinks, and a touched twig, a limit and the last ten seconds still show
  - [ ] the ready screen has its small still picture; no word touches it or another word, in usual and in wide letters, and
        nothing of it stays when a round starts, also after a restart
  - [ ] a round without `AudioContext` plays on without an error
  - [ ] the numbers of the tables have been judged in play against their aim: a first round of one to two minutes, a practised
        one of about three; a change is named in the pull request
- **Verify:** `npm run check`; `npm run test:e2e -- tests/e2e/breakfast-webs`
- **Evidence:** `breakfast-webs-ready`, `breakfast-webs-first`, `breakfast-webs-held` (a knot held over a place that is not free, drawn
  hollow, with its reach), `breakfast-webs-taut`, `breakfast-webs-keys` (the chosen knot), `breakfast-webs-twig` (a touched twig, with
  reduced motion),
  `breakfast-webs-mended`, `breakfast-webs-late`, `breakfast-webs-paused`, `breakfast-webs-over`, `breakfast-webs-turned`,
  `breakfast-webs-wide`; drawn once, before the epic is handed over
- **Size:** up to about 1400 changed lines are accepted here, as the last batches' needed 980 to 1490; the files above are
  estimated low; in this order of commits: look, movement, sound, pictures, so that the
  finished look is checked once
- **Out of scope:** new rules, music

## Change log

- 2027-01-02: four tasks in place of the three the brief estimates, as in the last batches: three pull requests would each be
  well over 400 lines. The game is the same. Every task may be larger than 400 lines, as its size says; that of T4 in
  the last batches had 980 to 1490, and splitting it would need a fifth task.
- 2027-01-02, T1: `morning.ts` takes the number of the web, starting at 1, not the webs mended. The tables are the same. T1 has about
  830 lines in place of 650; the code review found nothing in it to cut.
