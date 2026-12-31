# Tasks: Lantern Moth

`scripts/epic-state.py` reads this table: keep its columns.

| ID | Title | Area | Kind | Depends on | Wave | Size | Reviewers | Issue |
|---|---|---|---|---|---|---|---|---|
| T1 | Decide turns, pairs and new lanterns | gameplay | logic | — | 1 | M | — | #164 |
| T2 | Play a round of the lantern by touch | gameplay | scene | T1 | 2 | M | game-reviewer | #166 |
| T3 | Play it by keyboard and through every interruption | gameplay | scene | T2 | 3 | M | game-reviewer | #168 |
| T4 | Draw the lantern and let it sound | gameplay | scene | T3 | 4 | M | game-reviewer | #170 |
| T5 | Show the lantern on the start screen | gameplay | scene | T4 | 5 | S | game-reviewer | #185 |

Kinds: `logic`, `scene`, `level`, `asset`, `tooling`, `docs`. `verifier` and `code-reviewer` always run.

All tasks add files only, all under `lantern-moth.html`, `src/games/lantern-moth/`, `src/logic/lantern-moth/`, `tests/unit/lantern-moth/`,
`tests/e2e/lantern-moth/`. Seen from `main`, nothing that exists changes.

## T1 - Decide turns, pairs and new lanterns

- **Goal:** The rules of the lantern as pure functions, next to an untouched copy of the starter.
- **Requirements:** R1, R3, R5, R6, R8
- **Flows:** D1, D4
- **Skill:** testing
- **Files:** the copy; `src/logic/lantern-moth/craft.ts` (30 lines), `src/logic/lantern-moth/lantern.ts` (110),
  `src/logic/lantern-moth/dragging.ts` (40), `tests/unit/lantern-moth/craft.test.ts` (30), `tests/unit/lantern-moth/lantern.test.ts` (130),
  `tests/unit/lantern-moth/dragging.test.ts` (50)
- **Done when:**
  - [ ] Start with `node scripts/new-game.mjs lantern-moth "Lantern Moth"` and commit the untouched copy on its own.
        The copy, about 770 lines, does not count toward the 400; what changes after that commit does.
  - [ ] the copy still plays the starter's loop at the end of this task; only the new files are added to it
  - [ ] turns, partners, the open way, the reach of light, dragging and new lanterns follow D1, D4 and "Logic and state",
        each with a unit test
  - [ ] for 200 seeds and every row of the table a new lantern is closed and can be opened, proven as D4 says; under one
        second; one case has a linked outermost ring that is still open after the random turns
  - [ ] a drag over the top, from notch 23 to 0 and back, turns by one and not by 23
  - [ ] no function calls `Math.random`; every random choice ends whatever the numbers passed in are
- **Verify:** `npm run check`; `npm run test:e2e -- tests/e2e/lantern-moth`
- **Evidence:** none (nothing on screen changes)
- **Out of scope:** phases, candle, held keys, scene, drawing

## T2 - Play a round of the lantern by touch

- **Goal:** The lantern can be played from start to restart with one thumb, with plain shapes.
- **Requirements:** R1, R3, R4, R5, R7, R8, R9, R10, R11, R12, R13, R14, R18
- **Flows:** D1, D2, D3
- **Skill:** phaser
- **Files:** `src/logic/lantern-moth/round.ts` (100 lines), `tests/unit/lantern-moth/round.test.ts` (110),
  `src/games/lantern-moth/scenes/PlayScene.ts` (70 changed), `src/games/lantern-moth/view.ts` (120),
  `src/games/lantern-moth/main.ts`, `src/games/lantern-moth/scenes.md`, `tests/e2e/lantern-moth/play.spec.ts` (100)
- **Done when:**
  - [ ] the starter's bar, marker and zone are gone from code and tests; lines of the untouched copy that are deleted or
        replaced here are not counted as size
  - [ ] browser tests put a fixed seed in place of `Math.random` before the page loads and play short known rounds, so
        that each test stays under 15 seconds
  - [ ] a lantern is solved by dragging, a round runs to its end and is restarted by touch; the finger that starts or goes
        on turns nothing
  - [ ] linked rings, the held ring, the open way and the candle can be seen
  - [ ] rings, pairs and candle are published with their places for the tests, outside production only
- **Verify:** `npm run check`; `npm run test:e2e -- tests/e2e/lantern-moth`
- **Evidence:** none (T4 draws the final look and takes the pictures)
- **Size:** up to about 500 changed lines are accepted here; soft light and finer drawing wait for T4
- **Out of scope:** arrow keys, final art and sounds; Space starts, goes on and restarts, and does nothing while playing; P stays as in the starter

## T3 - Play it by keyboard and through every interruption

- **Goal:** The same round is played by keys alone, and nothing that interrupts it breaks it.
- **Requirements:** R2, R10, R11, R12, R13, R14, R15, R16, R19
- **Flows:** D1, D3
- **Skill:** phaser
- **Files:** `src/logic/lantern-moth/round.ts` (20 changed), `src/logic/lantern-moth/dragging.ts` (15 added),
  `tests/unit/lantern-moth/round.test.ts` (30 added), `tests/unit/lantern-moth/dragging.test.ts` (20 added),
  `src/games/lantern-moth/scenes/PlayScene.ts` (50 changed), `src/games/lantern-moth/view.ts` (15 changed),
  `tests/e2e/lantern-moth/keys.spec.ts` (80), `tests/e2e/lantern-moth/interruptions.spec.ts` (150)
- **Done when:**
  - [ ] a lantern is solved, a round runs to its end and is restarted by keyboard alone, with the chosen ring in sight
  - [ ] a second finger, a pause, a hidden tab and a freed moth do to a drag and to a held key what A3 and R19 say
  - [ ] what the starter's tests prove about pause, hiding, storage, fingers, held keys, one act in a frame and turning the
        phone is proven for this game
- **Verify:** `npm run check`; `npm run test:e2e -- tests/e2e/lantern-moth`
- **Evidence:** none (T4 draws the final look and takes the pictures)
- **Out of scope:** final art and sounds

## T4 - Draw the lantern and let it sound

- **Goal:** The lantern looks and sounds like one, and every state can be read at a glance.
- **Requirements:** R4, R14, R17, R20
- **Flows:** D1, D2, D3
- **Skill:** phaser
- **Files:** `src/games/lantern-moth/paper.ts` (90 lines), `src/games/lantern-moth/moth.ts` (60), `src/games/lantern-moth/sounds.ts` (60),
  `src/games/lantern-moth/view.ts` (60 changed), `src/games/lantern-moth/scenes/PlayScene.ts` (30 changed),
  `src/games/lantern-moth/main.ts`, `lantern-moth.html`, `tests/e2e/lantern-moth/look.spec.ts` (90), which takes every picture
- **Done when:**
  - [ ] night, paper, light, moth, candle and pairs look as "Look and sound" says; pairs can be told in grey; the page
        around the game has the colour of the night
  - [ ] a notch, a freed moth, the last ten seconds and the end each move and sound, driven by elapsed time, stand still
        while paused, and pass the node that mutes the game
  - [ ] a round without `AudioContext` plays on without an error
  - [ ] the numbers of the table have been judged in play; a change is named in the pull request
- **Verify:** `npm run check`; `npm run test:e2e -- tests/e2e/lantern-moth`
- **Evidence:** `lantern-moth-ready`, `lantern-moth-playing`, `lantern-moth-pairs`, `lantern-moth-flight`,
  `lantern-moth-paused`, `lantern-moth-over`, `lantern-moth-turned`; drawn once, before the epic is handed over
- **Out of scope:** new rules, music

## T5 - Show the lantern on the start screen

- **Goal:** The start screen shows what the game is about: a still lantern with the moth in it.
- **Requirements:** R10, R14, R15
- **Flows:** D3
- **Skill:** phaser
- **Files:** `src/games/lantern-moth/view.ts`, `src/games/lantern-moth/scenes/PlayScene.ts`,
  `src/games/lantern-moth/paper.ts`, `tests/e2e/lantern-moth/look.spec.ts`, `tests/e2e/lantern-moth/support.ts`; about 110
  lines
- **Done when:**
  - [ ] below the words stands a smaller lantern in the drawing of the game: glow, hanging, paper rings with their gaps,
        light and the moth; the same picture each time, no candle
  - [ ] it stands still, and a finger that starts the round on it turns nothing
  - [ ] every word of the start screen is still there, in the same size; no word touches the lantern, and all of it is on
        the screen at 375x667 and turned, both proven by a browser test
  - [ ] a round starts with a fresh lantern at full size and nothing of the picture stays, also after a restart
- **Verify:** `npm run check`; `npm run test:e2e -- tests/e2e/lantern-moth`
- **Evidence:** none of its own: `lantern-moth-ready` of T4 shows it
- **Out of scope:** other screens, movement, new rules, words

## Change log

- 2026-12-31: four tasks in place of the three the brief estimates. The game is the same; the review of this spec found
  that three pull requests would each be well over 400 lines.
- 2026-12-31: the candle given back keeps falling after moth 15, as A5 allows: a player who always knew the shortest way
  never ended a round. T4 measured it by simulation; an ordinary round stays as long as it was.
- 2026-12-31: T4 stays one pull request of about 980 changed lines in four commits, so that the finished game is checked
  once. No requirement changes.
- 2026-12-31: T5 added after the user's yes in chat to a lantern on the start screen. No requirement changes.
