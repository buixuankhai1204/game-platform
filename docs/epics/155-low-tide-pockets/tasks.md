# Tasks: Low Tide Pockets

`scripts/epic-state.py` reads this table: keep its columns.

| ID | Title | Area | Kind | Depends on | Wave | Size | Reviewers | Issue |
|---|---|---|---|---|---|---|---|---|
| T1 | Decide picks, jars and the tide | gameplay | logic | — | 1 | M | — | #163 |
| T2 | Play a round of the beach by touch | gameplay | scene | T1 | 2 | M | game-reviewer | #165 |
| T3 | Play it by keyboard and through every interruption | gameplay | scene | T2 | 3 | M | game-reviewer | #167 |
| T4 | Draw the beach and let it sound | gameplay | scene | T3 | 4 | M | game-reviewer | #169 |

Kinds: `logic`, `scene`, `level`, `asset`, `tooling`, `docs`. `verifier` and `code-reviewer` always run.

All tasks add files only, all under `low-tide.html`, `src/games/low-tide/`, `src/logic/low-tide/`, `tests/unit/low-tide/`,
`tests/e2e/low-tide/`. Seen from `main`, nothing that exists changes.

## T1 - Decide picks, jars and the tide

- **Goal:** The rules of the beach as pure functions, next to an untouched copy of the starter.
- **Requirements:** R1, R2, R3, R4, R5, R8, R9
- **Flows:** D1, D2
- **Skill:** testing
- **Files:** the copy; `src/logic/low-tide/tide.ts` (20 lines), `src/logic/low-tide/beach.ts` (160),
  `tests/unit/low-tide/tide.test.ts` (25), `tests/unit/low-tide/beach.test.ts` (200)
- **Done when:**
  - [ ] Start with `node scripts/new-game.mjs low-tide "Low Tide Pockets"` and commit the untouched copy on its own.
        The copy, about 770 lines, does not count toward the 400; what changes after that commit does.
  - [ ] the copy still plays the starter's loop at the end of this task; only the new files are added to it
  - [ ] what a finger hits, picks, covered things, jars, pockets, waves and new jars follow D1, D2 and "Logic and state",
        each with a unit test
  - [ ] with 50 seeds, a player who takes wanted things first fills more jars in the middle case than one who picks at
        random, and both rounds end within 2000 picks; the test runs in under two seconds
  - [ ] no function calls `Math.random`; every random choice ends whatever the numbers passed in are
- **Verify:** `npm run check`; `npm run test:e2e -- tests/e2e/low-tide`
- **Evidence:** none (nothing on screen changes)
- **Out of scope:** phases, the mark, scene, drawing

## T2 - Play a round of the beach by touch

- **Goal:** The beach can be played from start to restart with one thumb, with plain shapes.
- **Requirements:** R1, R2, R3, R4, R5, R6, R7, R8, R9, R10, R11, R12, R13, R14
- **Flows:** D1, D2, D3
- **Skill:** phaser
- **Files:** `src/logic/low-tide/round.ts` (90 lines), `tests/unit/low-tide/round.test.ts` (100),
  `src/games/low-tide/scenes/PlayScene.ts` (60 changed), `src/games/low-tide/view.ts` (130),
  `src/games/low-tide/main.ts`, `src/games/low-tide/scenes.md`, `tests/e2e/low-tide/play.spec.ts` (90),
  `tests/e2e/low-tide/playing.ts` (40), the helpers the later specs share
- **Done when:**
  - [ ] the starter's bar, marker and zone are gone from code and tests; lines of the untouched copy that are deleted or
        replaced here are not counted as size
  - [ ] browser tests put a fixed seed in place of `Math.random` before the page loads and play short known rounds, so
        that each test stays under 15 seconds
  - [ ] a whole round is played to its end and restarted by touch; the tap that starts or goes on picks nothing
  - [ ] kinds are told apart by plain shapes, covered things look covered, the picks before the wave are on screen
  - [ ] things, jars and pockets are published with their places for the tests, outside production only
- **Verify:** `npm run check`; `npm run test:e2e -- tests/e2e/low-tide`
- **Evidence:** none (T4 draws the final look)
- **Size:** up to about 500 changed lines are accepted here
- **Out of scope:** browser tests for pause, storage and turning the phone, which keep working as in the copy and are proven
  in T3; arrow keys, final art and sounds; Space starts, goes on and restarts, and does nothing while playing; P stays as in the starter

## T3 - Play it by keyboard and through every interruption

- **Goal:** The same round is played by keys alone, and nothing that interrupts it breaks it.
- **Requirements:** R10, R11, R12, R13, R14, R15, R16
- **Flows:** D3, D4
- **Skill:** phaser
- **Files:** `src/logic/low-tide/marking.ts` (50 lines), `tests/unit/low-tide/marking.test.ts` (70),
  `src/games/low-tide/scenes/PlayScene.ts` (50 changed), `src/games/low-tide/view.ts` (20 changed),
  `tests/e2e/low-tide/keys.spec.ts` (80), `tests/e2e/low-tide/interruptions.spec.ts` (130)
- **Done when:**
  - [ ] a whole round is played to its end and restarted by keyboard alone; Space as the first key of a round only shows
        the mark
  - [ ] for 50 seeds and the piles along a round, every uncovered thing can be reached from every other by arrow keys
  - [ ] what the starter's tests prove about pause, hiding, storage, fingers, held keys, one act in a frame and turning the
        phone is proven for this game
- **Verify:** `npm run check`; `npm run test:e2e -- tests/e2e/low-tide`
- **Evidence:** none (T4 draws the final look)
- **Out of scope:** final art and sounds

## T4 - Draw the beach and let it sound

- **Goal:** The beach looks and sounds like one, and every state can be read at a glance.
- **Requirements:** R14, R17, R18, R19
- **Flows:** D1, D2, D3
- **Skill:** phaser
- **Files:** `src/games/low-tide/things.ts` (130 lines), `src/games/low-tide/sounds.ts` (60), `src/games/low-tide/view.ts`
  (80 changed), `src/games/low-tide/scenes/PlayScene.ts` (30 changed), `src/games/low-tide/main.ts`, `low-tide.html`,
  `tests/e2e/low-tide/look.spec.ts` (100), `src/games/low-tide/scenery.ts`, `src/logic/low-tide/marking.ts`,
  `tests/e2e/low-tide/sounds.spec.ts`, `tests/unit/low-tide/things.test.ts`,
  `tests/e2e/low-tide/pockets.spec.ts`, `src/logic/low-tide/beach.ts` (exports only)
- **Done when:**
  - [ ] the eight kinds, jars, pockets, sand and water look as "Look and sound" says, and can be told apart in grey; the page
        around the game has the colour of the beach
  - [ ] a pick, a refused pick, a full jar, a wave and the end each move and sound, driven by elapsed time; the tones pass
        the node that mutes the game
  - [ ] a round without `AudioContext` plays on without an error
  - [ ] the numbers of the tables have been judged in play; a change is named in the pull request
  - [ ] an arrow moves the mark whenever an uncovered thing lies on that side (D4), in `src/logic/low-tide/marking.ts`
- **Verify:** `npm run check`; `npm run test:e2e -- tests/e2e/low-tide`
- **Evidence:** `low-tide-ready`, `low-tide-playing`, `low-tide-wave`, `low-tide-paused`, `low-tide-over`,
  `low-tide-turned`; drawn once,
  before the epic is handed over
- **Out of scope:** new rules, music

## Change log

- 2026-12-31: four tasks in place of the three the brief estimates. The game is the same; the review of this spec found
  that three pull requests would each be well over 400 lines.
- 2026-12-31: the sketch of `Beach` in `design.md` has `nextId`, which T1 needs so that no id is used twice.
- 2026-12-31: T3 stays one pull request of about 740 changed lines, about 560 of them tests. It was finished and checked when
  its size was measured; no requirement changed.
- 2026-12-31: D4 changes with the user's yes in chat: an arrow with nothing within 45 degrees goes to the nearest thing on
  that side. About one press in six did nothing before. T4 builds it.
- 2026-12-31: T4 stays one pull request of about 1,490 changed lines in ordered commits, input and sound and then the look, so
  that the finished game is checked once. No requirement changes.
- 2026-12-31: `design.md` describes the samples, the water, jars, pockets, mark and rings as T4 built them. No
  requirement changes.
