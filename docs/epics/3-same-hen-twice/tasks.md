# Tasks: Same Hen Twice

`scripts/epic-state.py` reads this table: keep its columns.

| ID | Title | Area | Kind | Depends on | Wave | Size | Reviewers | Issue |
|---|---|---|---|---|---|---|---|---|
| T1 | Turn the coin room into a hen yard | gameplay | scene | — | 1 | M | game-reviewer | |
| T2 | Pick every hen once, win or lose | gameplay | scene | T1 | 2 | M | game-reviewer | |
| T3 | Make the hens wander | gameplay | logic | T2 | 3 | M | game-reviewer | |
| T4 | Draw the farm and survive a failed load | assets | asset | T3 | 4 | M | game-reviewer, asset-reviewer | |
| T5 | Give hens personalities | gameplay | logic | T3 | 4 | S | game-reviewer | |
| T6 | Pause by key, button and hidden tab | gameplay | scene | T4 | 5 | S | game-reviewer | |
| T7 | Time the round and keep the best | gameplay | scene | T6 | 6 | M | game-reviewer | |
| T8 | Add sounds, feathers and a sound button | gameplay | scene | T5, T7 | 7 | M | game-reviewer, asset-reviewer | |

Kinds: `logic`, `scene`, `level`, `asset`, `tooling`, `docs`. `verifier` and `code-reviewer` always run.

T4 and T5 can run side by side; the rest all change `GameScene.ts`, so they go one after another.

## T1 - Turn the coin room into a hen yard

- **Goal:** the page opens on an upright yard where the farmer walks among ten standing hens.
- **Requirements:** R1, R3 (farmer), R11 (size)
- **Flows:** D1 (farmer only)
- **Skill:** none
- **Files:** `src/logic/movement.ts`, `src/logic/flock.ts` (new, start positions only),
  `src/logic/round.ts` (removed), `src/scenes/GameScene.ts`, `src/scenes/PreloadScene.ts`,
  `src/main.ts`, `index.html`, `docs/scenes.md`, `scripts/make-placeholder-art.py`,
  `public/assets/maps/room.json` (moved to `tests/fixtures/room.json`), `public/assets/credits.json`,
  `tests/unit/assets.test.ts` (path only), `tests/unit/movement.test.ts`, `tests/unit/flock.test.ts`
  (new), `tests/unit/round.test.ts` (removed), `tests/e2e/smoke.spec.ts`, `tests/e2e/support.ts`,
  `CLAUDE.md`, `README.md`, `.claude/skills/new-level/SKILL.md` (path of the example map)
- **Done when:**
  - [ ] ten hens stand at random places inside the fence, at least 20 units apart and none in reach of
        the farmer's start
  - [ ] the farmer walks at 90 units per second by key and by pointer, and stops at the fence
  - [ ] at 375 by 667 the canvas fits without scrolling
  - [ ] `docs/scenes.md` drops the `Game --> Game` arrow, which T2 brings back
  - [ ] the page title is "Same Hen Twice" and no doc still calls the coin room the game
- **Verify:** `npm run check`, `npm run test:e2e`
- **Evidence:** `yard-375`
- **Out of scope:** picking, moving hens, new art

## T2 - Pick every hen once, win or lose

- **Goal:** a full round can be played: pick, win, lose, restart.
- **Requirements:** R4, R5, R6, R7, R8, R9, R10, R11 (text)
- **Flows:** D2 (without sound and feathers), D3 (without the best time)
- **Skill:** none
- **Files:** `src/logic/picking.ts` (new), `src/scenes/GameScene.ts`, `docs/scenes.md`,
  `tests/unit/picking.test.ts` (new), `tests/e2e/smoke.spec.ts`, `tests/e2e/support.ts`
- **Done when:**
  - [ ] a round can be won and lost with keys alone and with a pointer alone
  - [ ] a double press of Space picks one hen and does not lose
  - [ ] a loss shows a red ring on the repeated hen and a yellow dot above each picked one
  - [ ] a press in the first 0.5 seconds after the end does not restart; a later one does
  - [ ] the two-line hint shows until the first input
  - [ ] at 375 by 667 all text is at least 14 CSS pixels high and none is cut off
- **Verify:** `npm run check`, `npm run test:e2e`
- **Evidence:** `playing-375`, `won`, `lost`
- **Out of scope:** moving hens, new art, pause, timer, sound

## T3 - Make the hens wander

- **Goal:** hens walk, peck, keep apart and stay inside the fence, so the player has to track them.
- **Requirements:** R2, R3
- **Flows:** D1
- **Skill:** none
- **Files:** `src/logic/flock.ts`, `src/scenes/GameScene.ts`, `tests/unit/flock.test.ts`,
  `tests/e2e/smoke.spec.ts`, `tests/e2e/support.ts`
- **Done when:**
  - [ ] the flock step takes the flock, the farmer, delta and a random source, and returns a new flock
  - [ ] 60 simulated seconds pass the checks in R2, at 30 and at 120 steps per second
  - [ ] one stretch of a hen walking ends within 1 unit at both step rates
  - [ ] hens step aside from the farmer instead of standing under them
  - [ ] hens stop when the round is over
  - [ ] the browser tests still win and lose by following hens through the state
- **Verify:** `npm run check`, `npm run test:e2e`
- **Evidence:** `flock-start`, `flock-after-10s`
- **Out of scope:** different kinds of hens

## T4 - Draw the farm and survive a failed load

- **Goal:** the yard, the farmer and the hens look like a farm, and a failed image load can be retried.
- **Requirements:** R6 (looks the same after a pick), R12
- **Flows:** D2, D5 (images)
- **Skill:** add-asset
- **Files:** `scripts/make-placeholder-art.py`, `public/assets/tiles/farm.png`,
  `public/assets/sprites/farmer.png`, `public/assets/sprites/hen.png`, `public/assets/sprites/ui.png`,
  `public/assets/tiles/basic.png` (removed), `public/assets/credits.json`,
  `src/scenes/PreloadScene.ts`, `src/scenes/GameScene.ts`, `docs/scenes.md`,
  `tests/e2e/loading.spec.ts` (new), `tests/e2e/smoke.spec.ts`, `tests/e2e/support.ts`
- **Done when:**
  - [ ] every image comes from the script, is listed as `original`, and copies no existing character
  - [ ] the farmer and hens have a walk animation, and hens a peck
  - [ ] 0.6 seconds after a pick, the picked hen uses the same texture, tint and scale as the rest
  - [ ] with an image request blocked the message shows; unblocked, a tap or Space starts the round
- **Verify:** `npm run check`, `npm run test:e2e`
- **Evidence:** `farm-375`, `after-pick`, `load-failed`
- **Out of scope:** sounds, feathers, button icons in use

## T5 - Give hens personalities

- **Goal:** four kinds of hen move differently, which gives the player something to remember.
- **Requirements:** R18, R19
- **Flows:** D1
- **Skill:** none
- **Files:** `src/logic/flock.ts`, `tests/unit/flock.test.ts`
- **Done when:**
  - [ ] every flock has four wanderers, two dawdlers, two sprinters and two shy hens, in random places
  - [ ] in 60 simulated seconds a dawdler covers less ground than a wanderer, and a sprinter more
  - [ ] a shy hen moves away from a farmer closer than 60 units, and a farmer walking at 90 units per
        second still reaches her
  - [ ] no kind reaches 60 units per second, and the checks in R2 still pass for all kinds
- **Verify:** `npm run check`, `npm run test:e2e`
- **Evidence:** `none` (a personality shows only in motion; game-reviewer watches it)
- **Out of scope:** any visible difference between kinds, any change to a scene

## T6 - Pause by key, button and hidden tab

- **Goal:** the player can stop at any moment and go on from exactly there.
- **Requirements:** R11 (button size), R13, R14
- **Flows:** D4
- **Skill:** none
- **Files:** `src/scenes/GameScene.ts`, `tests/e2e/pause.spec.ts` (new), `tests/e2e/support.ts`
- **Done when:**
  - [ ] P, the pause button and a hidden tab each freeze farmer, hens and the hop of a picked hen
  - [ ] P, Space and a tap each go on, and that press neither picks nor walks
  - [ ] a key held before the pause does not walk the farmer afterwards
  - [ ] hiding the tab after the round is over changes nothing
  - [ ] listeners on game events are removed on shutdown, so ten restarts leave one
- **Verify:** `npm run check`, `npm run test:e2e`
- **Evidence:** `paused-375`
- **Out of scope:** a menu, settings

## T7 - Time the round and keep the best

- **Goal:** a won round has a time to beat.
- **Requirements:** R13 (timer), R15, R16, R17
- **Flows:** D3, D4
- **Skill:** none
- **Files:** `src/logic/timing.ts` (new), `src/scenes/GameScene.ts`, `tests/unit/timing.test.ts` (new),
  `tests/e2e/timer.spec.ts` (new), `tests/e2e/support.ts`
- **Done when:**
  - [ ] the timer reads 0:00.0 until the first move or pick, stops while paused and at the end
  - [ ] a first or faster win shows "New best!" and survives a reload; a slower one leaves the best
  - [ ] a kept best shows beside the timer from the start of a round, and nothing shows without one
  - [ ] a loss never changes the best
  - [ ] blocked storage and a broken stored value both play as if there were no best
- **Verify:** `npm run check`, `npm run test:e2e`
- **Evidence:** `timer-375`, `new-best`
- **Out of scope:** a time limit, a list of scores, sharing

## T8 - Add sounds, feathers and a sound button

- **Goal:** picks, wins and losses can be heard and felt, and sound can be turned off.
- **Requirements:** R11 (button size), R20, R21, R22
- **Flows:** D2, D5 (sounds), D6
- **Skill:** add-asset
- **Files:** `scripts/make-sounds.py` (new), `public/assets/audio/pick.wav`,
  `public/assets/audio/win.wav`, `public/assets/audio/lose.wav`, `public/assets/credits.json`,
  `src/scenes/PreloadScene.ts`, `src/scenes/GameScene.ts`, `tests/e2e/sound.spec.ts` (new),
  `tests/e2e/support.ts`, `README.md`
- **Done when:**
  - [ ] pick, win and lose each play their own sound, made by the script and listed as `original`
  - [ ] a first pick throws feathers that are gone within 0.6 seconds, so they mark no hen for longer
  - [ ] M and the button turn sound off and on, and the choice survives a reload
  - [ ] with the sound files blocked a round can still be played, with no uncaught error
  - [ ] the sound button does nothing else while paused and after a round
- **Verify:** `npm run check`, `npm run test:e2e`
- **Evidence:** `feathers`, `sound-off-375`
- **Out of scope:** music, volume control

## Change log
