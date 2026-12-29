# Tasks: Same Hen Twice

`scripts/epic-state.py` reads this table: keep its columns.

| ID | Title | Area | Kind | Depends on | Wave | Size | Reviewers | Issue |
|---|---|---|---|---|---|---|---|---|
| T1 | Open a 3D yard beside the coin room | gameplay | scene | — | 1 | M | game-reviewer | #5 |
| T2 | Teach the workflow about Three.js | tooling | docs | — | 1 | S | — | #6 |
| T3 | Walk the farmer among standing hens | gameplay | scene | T1, T2 | 2 | M | game-reviewer | #7 |
| T4 | Decide picks, wins and losses | gameplay | logic | T1 | 2 | S | — | #8 |
| T5 | Play a round from pick to retry | gameplay | scene | T3, T4 | 3 | M | game-reviewer | #9 |
| T6 | Make four kinds of hen wander | gameplay | logic | T5 | 4 | M | game-reviewer | #10 |
| T7 | Add a hen with every level | gameplay | scene | T6 | 5 | M | game-reviewer | #11 |
| T8 | Model and animate the hens and the farmer | gameplay | scene | T6 | 5 | M | game-reviewer | #12 |
| T9 | Make the yard look like a sunny farm | assets | asset | T7, T8 | 6 | M | game-reviewer, asset-reviewer | #13 |
| T10 | Pause, and keep up on slow devices | gameplay | scene | T9 | 7 | M | game-reviewer | #14 |
| T11 | Time each level and keep the best | gameplay | scene | T10 | 8 | M | game-reviewer | #15 |
| T12 | Add sounds, feathers and a sound button | gameplay | scene | T11 | 9 | M | game-reviewer, asset-reviewer | #16 |
| T13 | Walk round hens and keep big flocks calm | gameplay | scene | T12 | 10 | M | game-reviewer | #33 |
| T14 | Warm earth, smooth rails and lighter models | gameplay | scene | T12 | 10 | M | game-reviewer | #34 |
| T15 | Walk with WASD as well as the arrow keys | gameplay | scene | T13 | 11 | S | game-reviewer | #37 |
| T16 | Keep a close-up test from running out of time on GitHub | test | none | T15 | 12 | S | code-reviewer | #40 |

Kinds: `logic`, `scene`, `level`, `asset`, `tooling`, `docs`. `verifier` and `code-reviewer` always run.

T1 with T2, T3 with T4, and T7 with T8 can run side by side. The rest change `src/farm/main.ts`, so they go
one after another. T1 opens the yard and T3 is the first task with something to play: a new engine, a second
page and the first walk do not fit in one PR.

For "three" under Skill, read `.claude/skills/three/SKILL.md` in the task's own branch. Browser tests of the
game live in `tests/e2e/farm/`, sharing `tests/e2e/farm/support.ts`.

## T1 - Open a 3D yard beside the coin room

- **Goal:** the page opens on a plain 3D yard, seen whole in any window, and the coin room has its own page.
- **Requirements:** R14, R20, R32 (ESLint, two pages)
- **Flows:** D5 (no WebGL 2)
- **Skill:** none; read the "three" row under Workflow in design.md, as T2 is built at the same time
- **Files:** `package.json`, `package-lock.json`, `vite.config.ts`, `eslint.config.js`,
  `playwright.config.ts`, `index.html`, `coin-room.html` (new, the old page), `src/farm/main.ts` (new),
  `src/farm/view.ts` (new), `src/logic/hens/rules.ts` (new, every number in design.md and epic.md, with
  `hensIn`), `src/logic/hens/framing.ts` (new), `tests/unit/hens/rules.test.ts` (new),
  `tests/unit/hens/framing.test.ts` (new), `tests/unit/eslint.test.ts` (new),
  `tests/e2e/farm/yard.spec.ts` (new), `tests/e2e/farm/support.ts` (new), `tests/e2e/support.ts`
  (address of the coin room only)
- **Done when:**
  - [ ] `three` 0.188.0 and its types are the only new packages, pinned exactly
  - [ ] the coin room plays as before at `coin-room.html`; its page does not load Three.js, nor the farm
        page Phaser
  - [ ] ground and fence show whole at 375 by 667, 667 by 375, 768 by 1024 and 1440 by 900, and after a
        resize, and the far fence passes the length check of R14
  - [ ] without WebGL 2 the message shows and nothing is thrown
  - [ ] an import of `three` or `src/farm` in `src/logic/` fails the lint
  - [ ] evidence pictures of the farm are saved as `.jpg`, as `scripts/evidence.py` refuses over 400 kB
  - [ ] the browser tests pass in CI, which has no graphics card
- **Verify:** `npm run check`, `npm run test:e2e`
- **Evidence:** `yard-375`, `yard-wide`, `no-webgl`
- **Out of scope:** farmer, hens, textures, shadows

## T2 - Teach the workflow about Three.js

- **Goal:** a person or an agent opening this repo knows which engine a game uses and what its rules are.
- **Requirements:** R32 (rules, skill, agents)
- **Flows:** none (Workflow in design.md)
- **Skill:** none
- **Files:** `CLAUDE.md`, `README.md`, `docs/development-workflow.md`, `docs/research/game-tools.md`,
  `.claude/skills/three/SKILL.md` (new), `.claude/skills/phaser/SKILL.md`,
  `.claude/skills/testing/SKILL.md`, `.claude/skills/playtest/SKILL.md`, `.claude/skills/epic/SKILL.md`, `.claude/skills/add-asset/SKILL.md`,
  `.claude/agents/implementer.md`, `.claude/agents/code-reviewer.md`, `.claude/agents/asset-reviewer.md`
- **Done when:**
  - [ ] every row for T2 in the Workflow table of design.md is done
  - [ ] the `three` skill is under 60 lines, and each API it names exists in `three` 0.188.0
  - [ ] the Phaser rules, hook and checks for the coin room are kept
  - [ ] `docs/research/game-tools.md` has a row for Three.js and one for Poly Haven, with sources
  - [ ] no permission, hook or merge rule changes
- **Verify:** `npm run check`
- **Evidence:** `none` (documents only)
- **Out of scope:** game code, `.claude/settings.json`, `.claude/hooks/`, `scripts/`

## T3 - Walk the farmer among standing hens

- **Goal:** the farmer walks the yard by key and by finger, among five plain hens.
- **Requirements:** R1, R3 (farmer)
- **Flows:** D1 (farmer only)
- **Skill:** three
- **Files:** `src/farm/main.ts`, `src/farm/input.ts` (new), `src/farm/view.ts`,
  `src/logic/hens/steering.ts` (new), `src/logic/hens/flock.ts` (new, start positions only),
  `tests/unit/hens/steering.test.ts` (new), `tests/unit/hens/flock.test.ts` (new),
  `tests/e2e/farm/walk.spec.ts` (new), `tests/e2e/farm/support.ts`
- **Done when:**
  - [ ] the farmer walks 3 metres per second by key and by pointer and stops at the fence
  - [ ] "up" is up on the screen in both window shapes
  - [ ] five hens stand at random places, at least 0.7 metres apart, none in reach of the start
  - [ ] the view draws however many hens it is given, including a different number in the next round
  - [ ] the state holds the farmer and, for each hen, her id, place and pixel on the screen
- **Verify:** `npm run check`, `npm run test:e2e`
- **Evidence:** `walk-375`, `walk-wide`
- **Out of scope:** picking, moving hens, models

## T4 - Decide picks, wins and losses

- **Goal:** the rules of a round exist as tested functions, ready for T5 to draw.
- **Requirements:** R4, R5, R7, R8, R9, R11 (same level)
- **Flows:** D2, D3 (rules only)
- **Skill:** none
- **Files:** `src/logic/hens/picking.ts` (new), `src/logic/hens/game.ts` (new),
  `tests/unit/hens/picking.test.ts` (new), `tests/unit/hens/game.test.ts` (new)
- **Done when:**
  - [ ] the ringed hen is the nearest in reach, picked or not, and there is none out of reach
  - [ ] a touch means a hen in reach within 28 CSS px of the finger (T5 narrows this, see the Change log)
  - [ ] a pick after 0.59 seconds is ignored, and one after 0.6 seconds counts
  - [ ] the last new hen wins, a repeated hen loses and is named
  - [ ] a press less than 0.5 seconds after the end changes nothing; a later one starts the same level
- **Verify:** `npm run check`
- **Evidence:** `none` (no screen uses it before T5)
- **Out of scope:** drawing, input, pause, next level

## T5 - Play a round from pick to retry

- **Goal:** a full round can be played with standing hens: pick, win, lose, go again.
- **Requirements:** R4, R5, R6, R7, R8, R9, R11 (same level), R15 (text)
- **Flows:** D2 (without sound and feathers), D3 (without levels, times and storage)
- **Skill:** three
- **Files:** `src/farm/main.ts`, `src/farm/input.ts`, `src/farm/view.ts`, `src/farm/hud.ts` (new),
  `index.html`, `docs/scenes.md`, `src/logic/hens/picking.ts` and `tests/unit/hens/picking.test.ts`
  (what a touch means), `tests/unit/hens/game.test.ts`, `tests/e2e/farm/round.spec.ts` (new),
  `tests/e2e/farm/support.ts`
- **Done when:**
  - [ ] a touch on a hen out of reach picks nobody, even with a hen in reach beside her, and walks the
        farmer towards the finger
  - [ ] a white ring lies under the hen Space would pick
  - [ ] a first pick makes the hen hop and raises "Picked 1/5"
  - [ ] a round can be won and lost with keys alone and with a pointer alone
  - [ ] a double press of Space picks one hen and does not lose
  - [ ] a loss shows a red ring under the repeated hen and yellow rings under the other picked ones
  - [ ] a press at once after the end does nothing; a later one starts a new round
  - [ ] hops move only by the steps and pick events `main.ts` hands to the view
  - [ ] the two-line hint shows until the first input
  - [ ] all text is at least 14 CSS px high and none is cut off, at 375 by 667 and 667 by 375
  - [ ] `docs/scenes.md` has the state diagram of design.md, and `npm run check:scenes` passes
- **Verify:** `npm run check`, `npm run test:e2e`
- **Evidence:** `playing-375`, `won`, `lost`
- **Out of scope:** moving hens, levels, pause, timer, sound

## T6 - Make four kinds of hen wander

- **Goal:** hens walk, peck and keep apart, each in her own way, so the player has to track them.
- **Requirements:** R2, R3, R27, R28
- **Flows:** D1
- **Skill:** three
- **Files:** `src/logic/hens/rules.ts` (speeds and times of each kind), `src/logic/hens/flock.ts`,
  `src/logic/hens/kinds.ts` (new), `src/farm/main.ts`,
  `tests/unit/hens/flock.test.ts`, `tests/unit/hens/kinds.test.ts` (new),
  `tests/e2e/farm/round.spec.ts`, `tests/e2e/farm/support.ts`
- **Done when:**
  - [ ] the flock step takes the flock, the farmer, a time step and a random source, and returns a new
        flock in which each hen has a kind, a heading, a mode and the distance she walked
  - [ ] 60 simulated seconds pass the checks in R2, with 5 and with 30 hens of mixed kinds
  - [ ] one stretch of a hen walking ends within 0.05 metres at 4, 30 and 120 advances per second
  - [ ] of every five hens two are wanderers and one each a dawdler, a sprinter and shy, in random places
  - [ ] in 60 simulated seconds a dawdler covers less ground than a wanderer, and a sprinter more
  - [ ] a shy hen moves away from a farmer closer than 2 metres, and a farmer walking at her reaches her
  - [ ] hens step aside from the farmer, and stop when the round is over
  - [ ] the browser tests still win and lose by following hens through the state
- **Verify:** `npm run check`, `npm run test:e2e`
- **Evidence:** `flock-start`, `flock-after-10s`
- **Out of scope:** any visible difference between kinds, leg movement

## T7 - Add a hen with every level

- **Goal:** winning leads to a level with one hen more, and the level reached is kept.
- **Requirements:** R10, R11, R12, R26 (level)
- **Flows:** D3 (without times)
- **Skill:** three
- **Files:** `src/logic/hens/game.ts`, `src/logic/hens/save.ts` (new),
  `src/farm/main.ts`, `src/farm/hud.ts`, `tests/unit/hens/game.test.ts`,
  `tests/unit/hens/save.test.ts` (new), `tests/e2e/farm/levels.spec.ts` (new),
  `tests/e2e/farm/support.ts`
- **Done when:**
  - [ ] level 1 has 5 hens, level 2 has 6, level 26 and later have 30
  - [ ] a win leads to the next level, a loss to the same one, each with hens in new places
  - [ ] after a reload the game starts at the level reached
  - [ ] with storage blocked, or holding nonsense, the game starts at level 1
  - [ ] with 30 hens at 375 by 667 a hen can still be picked by touch
- **Verify:** `npm run check`, `npm run test:e2e`
- **Evidence:** `level-2`, `level-26-375`
- **Out of scope:** `view.ts` and the models (T8 changes them at the same time), a level list

## T8 - Model and animate the hens and the farmer

- **Goal:** the plain shapes become a farmer and hens that walk, peck and hop.
- **Requirements:** R6 (looks the same after a pick), R17
- **Flows:** D1, D2
- **Skill:** three
- **Files:** `src/farm/hen-model.ts` (new), `src/farm/farmer-model.ts` (new), `src/farm/view.ts`,
  `src/logic/hens/gait.ts` (new), `tests/unit/hens/gait.test.ts` (new),
  `tests/unit/farm/models.test.ts` (new), `tests/e2e/farm/models.spec.ts` (new)
- **Done when:**
  - [ ] hen and farmer match the Look table of design.md, and copy no existing character
  - [ ] legs move with the distance walked, and `walk-1` to `walk-4` show the steps
  - [ ] a hen pecks when her mode says so, and hops for under 0.6 seconds when first picked
  - [ ] 0.6 seconds after a pick, the picked hen has the same colour, size and pose rules as the rest
  - [ ] the unit test builds 5 and 30 hens, without a browser, and finds the same number of drawn objects
- **Verify:** `npm run check`, `npm run test:e2e`
- **Evidence:** `hen-close`, `farmer-close`, `after-pick`, `walk-1`, `walk-2`, `walk-3`, `walk-4` (the last four 0.1
  seconds apart)
- **Out of scope:** grass, sky, shadows; `main.ts`, `hud.ts` and `flock.ts`

## T9 - Make the yard look like a sunny farm

- **Goal:** real sky, grass, wood, sunlight and soft shadows, with a loading bar and a way back from a
  failed load.
- **Requirements:** R16, R18, R19
- **Flows:** D5
- **Skill:** add-asset, three
- **Before it starts:** the orchestrator labels the task issue `needs-human`, shows the user the five Poly
  Haven files in the Assets table of design.md, and starts the implementer only after a yes in chat.
  Without it, T9 and the tasks after it wait. The implementer then downloads those five files and no others.
- **Files:** `public/assets/farm/sky.hdr`, `public/assets/farm/grass_diff.jpg`,
  `public/assets/farm/grass_nor.jpg`, `public/assets/farm/wood_diff.jpg`,
  `public/assets/farm/wood_nor.jpg`, `public/assets/credits.json`, `src/farm/scenery.ts` (new),
  `src/farm/view.ts`, `src/farm/main.ts`, `src/farm/hud.ts`, `src/logic/hens/game.ts`,
  `tests/unit/hens/game.test.ts`, `tests/e2e/farm/loading.spec.ts` (new), `tests/e2e/farm/support.ts`
- **Done when:**
  - [ ] light, ground and fence match the Look table of design.md, and shadows fall away from the sun in
        the sky
  - [ ] hens, rings and text stand out from the grass in both window shapes
  - [ ] everything before the first round adds up to at most 6 MB, and a bar shows the progress
  - [ ] with a texture blocked the message shows; unblocked, a tap or Space starts the round
  - [ ] `?quality=full` draws shadows and up to 2 pixels per CSS px, `?quality=lighter` no shadows and at most 1,
        and browser tests use the lighter one
  - [ ] the screenshots are posted in a comment on the epic PR, for the user to look at
- **Verify:** `npm run check`, `npm run test:e2e`
- **Evidence:** `farm-375`, `farm-wide`, `loading`, `load-failed`
- **Out of scope:** switching the picture by itself, other weather or times of day

## T10 - Pause, and keep up on slow devices

- **Goal:** the player can stop at any moment and go on from exactly there or from level 1, and an older
  phone gets a smooth game in place of the prettiest one.
- **Requirements:** R13, R15 (button size), R21, R22, R23
- **Flows:** D4, D7
- **Skill:** three
- **Files:** `src/logic/hens/game.ts`, `src/logic/hens/quality.ts` (new), `src/farm/main.ts`,
  `src/farm/hud.ts`, `src/farm/input.ts`, `src/farm/view.ts`, `src/farm/scenery.ts`,
  `tests/unit/hens/game.test.ts`, `tests/unit/hens/quality.test.ts` (new),
  `tests/e2e/farm/pause.spec.ts` (new), `tests/e2e/farm/quality.spec.ts` (new),
  `tests/e2e/farm/support.ts`
- **Done when:**
  - [ ] P, the pause button and a hidden tab each freeze farmer, hens and the hop of a picked hen
  - [ ] P, Space and a tap each go on, and that press neither picks nor walks
  - [ ] a key held before the pause does not walk the farmer afterwards
  - [ ] "Start from level 1" works by tap and by keyboard focus, and Space on it does not also go on
  - [ ] after a tap on the pause button and a tap to go on, Space picks a hen and does not pause
  - [ ] hiding the tab after the round is over changes nothing
  - [ ] 2 seconds of play under 30 frames per second switch to the lighter picture once; one slow frame, a
        pause, or coming back to a hidden tab does not
  - [ ] the switch does not move a hen, lose a ring or restart the round, and never happens when the
        address fixes the picture
- **Verify:** `npm run check`, `npm run test:e2e`
- **Evidence:** `paused-375`, `lighter-375`
- **Out of scope:** a menu, a level list, a settings screen

## T11 - Time each level and keep the best

- **Goal:** every level has a time to beat.
- **Requirements:** R22 (timer), R24, R25, R26 (bests)
- **Flows:** D3, D4
- **Skill:** three
- **Files:** `src/logic/hens/timing.ts` (new), `src/logic/hens/save.ts`, `src/farm/main.ts`,
  `src/farm/hud.ts`, `tests/unit/hens/timing.test.ts` (new), `tests/unit/hens/save.test.ts`,
  `tests/e2e/farm/timer.spec.ts` (new), `tests/e2e/farm/support.ts`
- **Done when:**
  - [ ] the timer reads 0:00.0 until the first move or pick, stops while paused and at the end
  - [ ] a first or faster win of a level shows "New best!" and survives a reload; a slower one leaves it
  - [ ] a kept best shows beside the timer from the start of a round of that level, and nothing without one
  - [ ] a loss and "Start from level 1" never change a best
  - [ ] storage written by T7, without bests, is still read
  - [ ] with storage blocked a level can be started and won
- **Verify:** `npm run check`, `npm run test:e2e`
- **Evidence:** `timer-375`, `new-best`
- **Out of scope:** a time limit, a list of scores, sharing

## T12 - Add sounds, feathers and a sound button

- **Goal:** picks, wins and losses can be heard and felt, and sound can be turned off.
- **Requirements:** R15 (button size), R26 (sound), R29, R30, R31
- **Flows:** D2, D5 (sounds), D6
- **Skill:** add-asset, three
- **Files:** `scripts/make-sounds.py` (new), `public/assets/audio/pick.wav`,
  `public/assets/audio/win.wav`, `public/assets/audio/lose.wav`, `public/assets/credits.json`,
  `src/farm/sound.ts` (new), `src/farm/feathers.ts` (new), `src/farm/view.ts`, `src/farm/main.ts`,
  `src/farm/hud.ts`, `src/farm/input.ts`, `src/logic/hens/save.ts`, `tests/unit/hens/save.test.ts`,
  `tests/e2e/farm/sound.spec.ts` (new), `tests/e2e/farm/support.ts`, `README.md`
- **Done when:**
  - [ ] pick, win and lose each play their own sound, made by the script and listed as `original`
  - [ ] a first pick throws feathers that are gone within 0.6 seconds, so they mark no hen for longer
  - [ ] M and the button turn sound off and on, and the choice survives a reload
  - [ ] the sound button does nothing else while paused and after a round
  - [ ] after a click on the sound button, Space picks a hen and leaves the sound as it is
  - [ ] with the sound files blocked a round can still be played, with no uncaught error
- **Verify:** `npm run check`, `npm run test:e2e`
- **Evidence:** `feathers`, `sound-off-375`
- **Out of scope:** music, volume control

## T13 - Walk round hens and keep big flocks calm

- **Goal:** the farmer goes round hens instead of through them, and hens in a big flock do not tremble.
- **Requirements:** R1, R2, R3, R4, R5, R12, R28; the follow-up entries in the Change log
- **Flows:** D1, D6
- **Skill:** three
- **Files:** `src/farm/main.ts`, `src/logic/hens/flock.ts`, `src/logic/hens/steering.ts`,
  `src/logic/hens/rules.ts`, `src/logic/hens/save.ts`, `tests/unit/hens/flock.test.ts`,
  `tests/unit/hens/steering.test.ts`, `tests/unit/hens/save.test.ts`, `tests/e2e/farm/walk.spec.ts`,
  `tests/e2e/farm/sound.spec.ts`
- **Done when:**
  - [ ] the farmer never stands in a hen: walking at one, by key or by finger, he slides round her
  - [ ] he never gets stuck, and every hen can still be reached and picked, also in corners, along the fence
        and in a flock of 30
  - [ ] a hen does not flip her heading back and forth in a crowd, at 30 hens and at every frame rate of R3
  - [ ] a win in an older tab never lowers the kept level; "Start from level 1" still writes 1
  - [ ] when storage can be read but not written, sound that was turned off stays off during the visit
- **Verify:** `npm run check`, `npm run test:e2e`
- **Evidence:** `round-a-hen`
- **Out of scope:** the look of anything, new kinds of hen, path finding

## T14 - Warm earth, smooth rails and lighter models

- **Goal:** the last look faults are gone, and the switch to the lighter picture does not freeze the game.
- **Requirements:** R16, R17, R21; the follow-up entries in the Change log
- **Flows:** D5, D7, "Look"
- **Skill:** three
- **Files:** `src/farm/hen-model.ts`, `src/farm/farmer-model.ts`, `src/farm/scenery.ts`, `src/farm/view.ts`,
  `tests/unit/farm/models.test.ts`, `tests/e2e/farm/models.spec.ts`, `tests/e2e/farm/yard.spec.ts`,
  `tests/e2e/farm/quality.spec.ts`
- **Done when:**
  - [ ] the bare patch reads as warm brown earth, not grey gravel, in both pictures
  - [ ] the fence rails are not jagged in the lighter picture at 375 px wide
  - [ ] no pale band shows round a pecking hen's neck
  - [ ] the models have clearly fewer triangles, counted before and after, with no difference seen in the
        game's own camera
  - [ ] in the lighter picture a soft dark spot lies under each hen and the farmer, the same for every hen
  - [ ] the lighter picture is prepared behind the loading bar, with the switch and the loading time measured
        before and after; if loading gets more than about half a second longer, it is left out and logged
- **Verify:** `npm run check`, `npm run test:e2e`
- **Evidence:** `earth-375`, `lighter-375`, `pecking`
- **Out of scope:** new files or downloads, movement, `src/farm/main.ts`

## T15 - Walk with WASD as well as the arrow keys

- **Goal:** a player at a keyboard can walk the farmer with W, A, S and D, just as with the arrow keys.
- **Requirements:** R1
- **Flows:** D1
- **Skill:** three
- **Files:** `src/farm/input.ts`, `src/farm/hud.ts`, `README.md`, `tests/e2e/farm/walk.spec.ts`, and any
  test that reads the hint's words
- **Done when:**
  - [ ] W, A, S and D walk the farmer up, left, down and right on the screen, upright and sideways, alone and
        two at a time, at the same speed as the arrows
  - [ ] the keys go by their place on the keyboard, so they form the same shape on every layout
  - [ ] with an arrow and a letter held for the same way, letting go of one keeps him walking
  - [ ] with Ctrl, Alt or Cmd held the letters do not walk; P, M and Space work as before
  - [ ] a pause, a hidden tab or a lost window forgets held letters, as it does held arrows
  - [ ] the hint on level 1 and the README name WASD, and the hint is readable at 320 and 375 px wide
- **Verify:** `npm run check`, `npm run test:e2e`
- **Evidence:** `hint-375`
- **Out of scope:** the coin room, a menu to change keys

## T16 - Keep a close-up test from running out of time on GitHub

- **Goal:** the last run before the epic is handed over is green for a reason, not by luck.
- **Requirements:** none; a finding of the final check
- **Flows:** none
- **Skill:** testing
- **Files:** `tests/e2e/farm/models.spec.ts`
- **Done when:**
  - [ ] the close-up test looks for its hen without drawing, and then really draws her and the farmer
  - [ ] it takes about the same time whichever way the hens stand at the start
- **Verify:** `npm run check`, `npm run test:e2e`
- **Evidence:** none
- **Out of scope:** the game itself

## Change log

- 28 December 2026, before approval: natural 3D on Three.js and levels that each add a hen, from the user's
  comment on the epic PR. The coin room stays on its own page.
- 28 December 2026, during the build: the user approved a change to R5 and D2. A touch counts only for the
  hen under the finger; before, a hen in reach beside her could be picked. T4 was already merged, so T5
  changes `touchedHen`.
- 28 December 2026: the user approved using and shipping the five Poly Haven files in design.md, for T9.
  They are in `raw-assets/farm/` of the main checkout, which git ignores.
- 28 December 2026, T5: once a round is over the farmer stands still and the white ring is hidden. The hint
  and the end panel have their own room: in the bar when the window is wider than high, else in a strip under
  it (`HUD_STRIP_PX`), so they cover no hen. T5 also changed `rules.ts`, `framing.ts`, their tests and
  `walk.spec.ts`.
- 28 December 2026: at the user's wish, tasks start ahead on files no other task is changing. T6, T8 and T9 did.
- 28 December 2026, T6: a walking hen turns away from another hen or the farmer at 0.9 metres, a still one
  steps aside at 0.7 (flow D1). A hen of any kind owes a peck 7 to 11 seconds after her last one, and pecks
  before she heeds the farmer, so that R2 also holds for a hen he follows. Room between hens comes first.
- 28 December 2026: T7 moved `expectReadable` from `round.spec.ts` to `support.ts`. T8 also changes
  `framing.ts` and `rules.ts`, for the farmer's height, and `flock.test.ts`. T10 also needs `index.html`.
- 28 December 2026: the user put one follow-up after T12 and before the final check. The farmer goes round
  hens and no longer through them, with every hen still in reach, and hens in a big flock do not tremble. An
  untested draft lies uncommitted in the worktree of the local branch `fix/3-hens-and-farmer`.
- 28 December 2026: the follow-up after T12 also takes two things from T8's reviews: fewer triangles in the
  models, where the game's camera cannot show them, and no pale band round a pecking hen's neck.
- 28 December 2026: "Start from level 1" also saves level 1, so a reload does not jump back to the old level.
  T10's implementer chose it and both reviews agreed. T11 keeps the best times when that happens.
- 28 December 2026: the user decided that the follow-up after T12 also takes two things from T9's playtest: a
  bare patch that looks like warm brown earth, not grey gravel, and fence rails that are not jagged in the
  lighter picture.
- 28 December 2026: T9 was merged with three late commits that no reviewer saw: the flock test split by seed
  (c2727e7), the first drawing behind the loading bar (106ca47) and two browser workers on GitHub (30ffe8d).
  The final check reviews them.
- 28 December 2026: T11 also changes `index.html` (the time line in the bar) and `tests/e2e/farm/pause.spec.ts`
  (the timer stands still in a pause), beyond its file list. No other task works on them at the same time
  except T12, which builds on T11's branch.
- 28 December 2026: the follow-up after T12 also looks at one freeze of 0.7 s that T10's playtest saw once, at
  the switch to the lighter picture: prepare that picture behind the loading bar, if it does not make loading
  much longer.
- 28 December 2026: the follow-up is T13 (movement) and T14 (look), side by side, as they share no file. T13
  also takes two small save faults from T12's reviews: a win in an older tab lowered the kept level, and a
  muted sound came back on when the browser refuses to save.
- 28 December 2026: the user decided that the lighter picture gets a soft dark spot under each hen and the
  farmer, as they looked pasted on without shadows. T14 adds it. T14 also changes tests in `round.spec.ts`,
  `levels.spec.ts` and `pause.spec.ts`, which judge no pixels, so that they skip drawing.
- 28 December 2026, T14: the lighter picture is prepared behind the loading bar, although loading then takes
  0.6 to 0.85 s longer when a computer draws in software. With a graphics chip it is about 0.06 s.
- 29 December 2026: the user had T13 merged without waiting for its last test run, code review and playtest.
  GitHub's own run on that commit (779e4f7) passed. The final check reviews and plays its movement.
- 29 December 2026: the user asked that the farmer can also be walked with W, A, S and D. That widens R1; T15
  builds it.
- 29 December 2026, T13: a hen that is not shy makes room for the farmer at 0.7 metres, not at 0.9 as T6 had it.
- 29 December 2026: the review of T13 and of T9's late commits approved them. Known limits: with 30 hens and the
  farmer walking, about 10 to 12 drawn twitches a minute in the whole flock (7 to 8 while he stands); his way
  round hens can differ on very slow devices; a win is silent once after sound is turned on in another tab.
