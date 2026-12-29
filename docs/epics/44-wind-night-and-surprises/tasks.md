# Tasks: Wind, Night and Surprises

`scripts/epic-state.py` reads this table: keep its columns.

| ID | Title | Area | Kind | Depends on | Wave | Size | Reviewers | Issue |
|---|---|---|---|---|---|---|---|---|
| T1a | Make frightened hens run | gameplay | logic | — | 1 | S | — | #46 |
| T1b | Scatter the hens when a stone lands | gameplay | scene | T1a | 2 | M | game-reviewer | #48 |
| T1c | Turn running hens the way they run | gameplay | logic | T1b | 3 | S | game-reviewer | #65 |
| T1d | Free the walking tests from drawing speed | gameplay | logic | — | 1 | S | — | #66 |
| T2 | Decide wind, light and where plants stand | gameplay | logic | — | 1 | M | game-reviewer | #47 |
| T3 | Make the sounds of stone, gust and bird | assets | asset | — | 1 | S | asset-reviewer | #49 |
| T4 | Let stones come by chance | gameplay | logic | T1b | 3 | S | game-reviewer | #50 |
| T5 | Bring evening and night by level | gameplay | scene | T1b, T2 | 3 | M | game-reviewer | #51 |
| T6 | Let a child throw the stone | gameplay | scene | T1b | 3 | M | game-reviewer | #52 |
| T7a | Build plain plants and their sway | gameplay | scene | T2 | 2 | M | — | #62 |
| T7b | Plant a plain garden that sways | gameplay | scene | T3, T5, T7a | 4 | M | game-reviewer | #53 |
| T8 | Send a gust and a bird over the yard | gameplay | scene | T4 | 4 | M | game-reviewer | #55 |
| T9 | Grow real trees and bushes | gameplay | scene | T7b, T8 | 5 | M | game-reviewer | #54 |
| T10 | Grow real grass | gameplay | scene | T7b, T8 | 5 | S | game-reviewer | #56 |
| T10b | Show the grass inside the fence and bend plants plainly | gameplay | scene | T10 | 6 | S | game-reviewer | #80 |
| T11 | Give the gust its leaves and the bird its wings | gameplay | scene | T7b, T8 | 5 | M | game-reviewer | #57 |
| T12 | Light the night with a moon and a lantern | gameplay | scene | T9, T10b | 6 | M | game-reviewer | #58 |
| T13 | Bring the child out of the trees and calm the penned hen | gameplay | logic | T9 | 6 | S | game-reviewer | #77 |
| T14 | Take the mint out of the evening and tidy the tests | gameplay | scene | T12, T13 | 7 | S | game-reviewer | #85 |

Kinds: `logic`, `scene`, `level`, `asset`, `tooling`, `docs`. `verifier` and `code-reviewer` always run.

T1b is the first that can be played: with `?surprise=stone` hens scatter from a plain stone. After it, `src/farm/main.ts`
and `src/farm/view.ts` change only in T5 and T7b, one after the other. T7a puts plain shapes in place of the real
ones, so that each of T9, T10 and T11 has files of its own. T12 comes last because it measures hens against the
real trees and grass; its lantern can be started earlier.

For "three" under Skill, read `.claude/skills/three/SKILL.md`. Browser tests of the game live in
`tests/e2e/farm/`, sharing `tests/e2e/farm/support.ts`; those that judge no pixels skip drawing. A simulation in
a unit test takes at most a second: split it by seed, count of hens and kind of surprise.

## T1a - Make frightened hens run

- **Goal:** `flock.ts` takes a scare and moves the hens it reaches, proven by unit tests.
- **Requirements:** R10 (reach), R13, R14 (scares of the stone's reach), R15 (run)
- **Flows:** D4
- **Skill:** none
- **Files:** `src/logic/hens/rules.ts`, `src/logic/hens/flock.ts`, `tests/unit/hens/flock.test.ts`,
  `tests/unit/hens/fright.test.ts` (new)
- **Done when:**
  - [ ] a scare is `{ from, within, way? }` as in design.md, exported as `Scare`, and `frighten(flock, scare,
        random)` gives back the flock; hens that run can be told by `isFrightened(hen)`
  - [ ] a hen at 2.9 metres of a stone runs away from it and one at 3.1 does not; one that runs already is not
        frightened again
  - [ ] a hen runs at 2.6 metres per second for 1 to 2 seconds, turns at random, stays inside the fence, stands
        while no way is free, and wanders on afterwards
  - [ ] with 6, 15 and 30 hens no two come within 0.4 metres or stay under 0.7 for a second
  - [ ] a run cut 4, 30 and 120 times per second ends in the same place within 0.05 metres
  - [ ] a flock that is never frightened moves exactly as before
- **Verify:** `npm run check`
- **Evidence:** none (nothing a player can see before T1b)
- **Out of scope:** when and why hens are frightened

## T1b - Scatter the hens when a stone lands

- **Goal:** with `?surprise=stone` a stone drops into the yard now and then, and the hens near it run.
- **Requirements:** R9 (stone), R10, R15 (throw), R16, R19 (when), R21 (`warm`)
- **Flows:** D3, D4, D5 (start of a round)
- **Skill:** three
- **Files:** `src/logic/hens/surprises.ts` (new), `src/farm/surprises.ts` (new), `src/farm/stone.ts` (new),
  `src/farm/main.ts`, `src/farm/view.ts`, `tests/unit/hens/surprises.test.ts` (new),
  `tests/e2e/farm/surprises.spec.ts` (new), `tests/e2e/farm/support.ts`
- **Done when:**
  - [ ] the agreements about surprises under "Logic and state" in design.md hold, and `Surprise` names all three kinds
  - [ ] `?surprise=stone` works as in design.md; without it no surprise comes yet; `open` asks for `none`
  - [ ] the stone's times, place and reach are those of the table in D3; a plain post stands in for the child
  - [ ] at least one hen runs after each of 200 throws
  - [ ] a throw cut 4, 30 and 120 times per second ends in the same place within 0.05 metres
  - [ ] a hen can be picked while she runs
  - [ ] a new round clears a stone in flight, and level and timer reach `surprises.ts` although only T4 uses them
  - [ ] the state holds `surprise` and `running`
- **Verify:** `npm run check`, `npm run test:e2e`
- **Evidence:** `stone-before-375`, `stone-after-375`, `stone-30-hens`
- **Out of scope:** surprises by chance, the end of a round, the child's looks, playing sounds, gust, bird

## T1c - Turn running hens the way they run

- **Goal:** a frightened hen is drawn facing the way she runs, not sliding sideways.
- **Requirements:** R13
- **Flows:** D4
- **Skill:** none
- **Files:** `src/logic/hens/gait.ts`, `tests/unit/hens/gait.test.ts`, `tests/e2e/farm/scatter.spec.ts` (new)
- **Done when:**
  - [ ] in simulated scatters with 6 and with 30 hens, near a fence and in the middle, a running hen is drawn more
        than 45 degrees off her way at most 5% of the time, leaving out her first 0.2 seconds (before: 19 to 33%)
  - [ ] a hen that is not frightened is drawn as before
  - [ ] numbered pictures 0.1 seconds apart of a scatter near a fence show it
- **Verify:** `npm run check`, `npm run test:e2e`
- **Evidence:** `running-near-fence`
- **Out of scope:** how hens move; only how they are drawn

## T1d - Free the walking tests from drawing speed

- **Goal:** a walking test passes or fails for what the farmer does, never for how fast the machine draws.
- **Requirements:** R23
- **Flows:** none
- **Skill:** testing
- **Files:** `tests/e2e/farm/walk.spec.ts`
- **Done when:**
  - [ ] walking tests that wait for game time to pass skip drawing, except when evidence is taken
  - [ ] `the up arrow walks up the screen to the fence` passes on a slowed processor that failed it before
  - [ ] they still fail when the farmer stops short of the fence
- **Verify:** `npm run check`, `npm run test:e2e`
- **Evidence:** none (only a test changes)
- **Out of scope:** the game; other test files, which are reported if they share the weakness

## T2 - Decide wind, light and where plants stand

- **Goal:** the rules for wind, light by level and planting exist and are proven, and large windows show more
  of the surroundings.
- **Requirements:** R1, R2, R3, R4 (strength), R5 (rule)
- **Flows:** D1, D2
- **Skill:** none
- **Files:** `src/logic/hens/wind.ts` (new), `src/logic/hens/daylight.ts` (new),
  `src/logic/hens/planting.ts` (new), `src/logic/hens/framing.ts`, `tests/unit/hens/wind.test.ts` (new),
  `tests/unit/hens/daylight.test.ts` (new), `tests/unit/hens/planting.test.ts` (new),
  `tests/unit/hens/framing.test.ts`, `tests/e2e/farm/yard.spec.ts` (evidence)
- **Done when:**
  - [ ] wind strength is a function of the wind's time and the seconds into a gust, if any; it never jumps by
        more than 0.1 within a tenth of a second, stays under 0.5 in a breeze and reaches 1 in a gust
  - [ ] levels 1 to 7 give day, evening, night, day, evening, night, day; only night lights the lantern
  - [ ] in each of the four windows at least three trees show a quarter of their crown below the top bar
  - [ ] no plant, with its largest sway added, hides a point of the yard between the ground and 1.75 metres
  - [ ] tufts inside the fence are under 0.12 metres high and within 1 metre of it
  - [ ] a gap of 1.2 metres between the trees is kept behind the middle of both far fences, for the child
  - [ ] the camera steps back as in R3, and the whole-yard and 20 px checks pass; the check that the yard fills
        the room it has counts the step back in
- **Verify:** `npm run check`, `npm run test:e2e`
- **Evidence:** `wider-view`, `wider-view-tablet`
- **Out of scope:** drawing any of it

## T3 - Make the sounds of stone, gust and bird

- **Goal:** three more sounds are made, credited and loaded.
- **Requirements:** R19 (files and loading), R22
- **Flows:** D6
- **Skill:** add-asset
- **Files:** `scripts/make-sounds.py`, `public/assets/audio/stone.wav`, `public/assets/audio/gust.wav`,
  `public/assets/audio/bird.wav` (new), `public/assets/credits.json`, `src/farm/sound.ts`,
  `tests/unit/farm/sound.test.ts`, `tests/e2e/farm/sound.spec.ts` (both count three sounds today),
  `tests/scripts/test_make_sounds.py`
- **Done when:**
  - [ ] the script makes all six files, and the three of today come out byte for byte the same
  - [ ] sizes are within the table in design.md, and the credits say `original`
  - [ ] `SOUND_NAMES` holds the three new names, spelled `stone`, `gust` and `bird`
  - [ ] a blocked sound still leaves the game playing, and the 6 MB test passes
- **Verify:** `npm run check`, `npm run test:e2e`
- **Evidence:** none (nothing to see; T7b plays them)
- **Out of scope:** when the sounds are played

## T4 - Let stones come by chance

- **Goal:** from level 2 on, stones come when nobody expects them, and behave when the game pauses or ends.
- **Requirements:** R8 (when), R17 (surprise), R18
- **Flows:** D3, D5
- **Skill:** none
- **Files:** `src/logic/hens/surprises.ts`, `tests/unit/hens/surprises.test.ts`,
  `tests/e2e/farm/surprises.spec.ts`
- **Done when:**
  - [ ] in 200 rounds the first stone starts 4 to 9 seconds after the timer, the next ones 8 to 15 seconds after
        the last one ended, and level 1 has none
  - [ ] a level 2 round reaches a stone in the browser without the address option
  - [ ] pausing in mid-throw freezes the stone, and it lands after resuming
  - [ ] a round that ends during a throw moves no hen and makes no sound, and the next round starts with no stone
- **Verify:** `npm run check`, `npm run test:e2e`
- **Evidence:** `lost-during-throw`
- **Out of scope:** gust and bird

## T5 - Bring evening and night by level

- **Goal:** level 2 is played in the evening and level 3 at night, with a plain lantern.
- **Requirements:** R5, R7 (plain)
- **Flows:** D2
- **Skill:** three
- **Files:** `src/farm/main.ts`, `src/farm/view.ts`, `src/farm/scenery.ts`, `src/farm/farmer-model.ts`,
  `tests/e2e/farm/night.spec.ts` (new), `tests/e2e/farm/support.ts`
- **Done when:**
  - [ ] winning level 1 opens level 2 in the evening, level 3 is at night with a glowing ball for a lantern, and
        "Start from level 1" brings back the day
  - [ ] the light is right on the first picture of a round, also after a reload on level 3
  - [ ] no light is added or removed after loading, and no shader program is linked after "Playing"
  - [ ] rings look the same at night as by day
  - [ ] the state holds `sky` and `lantern`
- **Verify:** `npm run check`, `npm run test:e2e`
- **Evidence:** `none` (T12's pictures show the final light)
- **Out of scope:** the real lantern, measured contrast

## T6 - Let a child throw the stone

- **Goal:** a child walks up behind the far fence, winds up, throws and leaves.
- **Requirements:** R9 (child)
- **Flows:** D3
- **Skill:** three
- **Files:** `src/farm/child-model.ts` (new), `src/farm/stone.ts`, `tests/unit/farm/child.test.ts` (new),
  `tests/e2e/farm/child.spec.ts` (new)
- **Done when:**
  - [ ] the child looks as in the Look table, with legs that follow the distance walked, as the farmer's do
  - [ ] the arm goes back before the throw, and the hand is where `surprises.ts` starts the stone at 2.0 seconds
  - [ ] dust rises where it lands, and the stone shrinks away
  - [ ] child and stone show whole, below the top bar, in the four windows
  - [ ] the model takes at most 6,000 triangles and 4 draw calls, and has a soft spot under it in the lighter
        picture
- **Verify:** `npm run check`, `npm run test:e2e`
- **Evidence:** `child-throw-375`, `child-throw-sideways`, `child-close`, `child-steps` (numbered pictures 0.3
  seconds apart)
- **Out of scope:** `src/farm/surprises.ts`, `src/logic/hens/surprises.ts`, which T4 changes at the same time

## T7a - Build plain plants and their sway

- **Goal:** cones, blades and the shader change that leans them exist, proven by unit tests, not yet in the scene.
- **Requirements:** R2, R4
- **Flows:** D1
- **Skill:** three
- **Files:** `src/farm/nature.ts` (new), `src/farm/sway.ts` (new), `src/farm/trees.ts` (new),
  `src/farm/grass.ts` (new), `tests/unit/farm/nature.test.ts` (new)
- **Done when:**
  - [ ] trees are plain cones and tufts plain blades, placed by `planting.ts`, inside the size it gives them
  - [ ] `sway.ts` takes a lean and a flutter for each vertex, and bends a plant and its shadow alike
  - [ ] a gust reaches plants downwind later, and none leans further than its `sway`
  - [ ] `nature.ts` hands wind and picture to trees and grass, and T9 to T11 need not change it or `sway.ts`
- **Verify:** `npm run check`, `npm run test:e2e`
- **Evidence:** none (nothing a player can see before T7b)
- **Out of scope:** everything in the scene, shadows' reach, sounds

## T7b - Plant a plain garden that sways

- **Goal:** plain trees and grass stand round the yard and sway, and surprises are heard.
- **Requirements:** R4, R17 (wind), R19 (played), R21
- **Flows:** D1, D3 (sound), D5, D6
- **Skill:** three
- **Files:** `src/farm/main.ts`, `src/farm/view.ts`, `src/farm/scenery.ts` (reach of the shadow camera),
  `tests/e2e/farm/nature.spec.ts` (new), `tests/e2e/farm/quality.spec.ts`, `tests/e2e/farm/support.ts`,
  `tests/e2e/farm/yard.spec.ts` (if its colour check needs the new shade), `tests/unit/farm/nature.test.ts`,
  `tests/unit/farm/trees.test.ts` (new), `tests/unit/farm/grass.test.ts` (new), `tests/e2e/farm/models.spec.ts`
  (if the garden slows it)
- **Done when:**
  - [ ] the garden of T7a stands in the scene and moves with the wind's time, in a gust too
  - [ ] the shadow camera reaches every tree whose shadow can be seen, and hens' shadows look as sharp as before
        side by side
  - [ ] a browser test runs the sway shader: a gust reaches a downwind plant later than an upwind one, and no
        plant moves further than its `sway`
  - [ ] pausing stops the wind's time, resuming goes on from it
  - [ ] a surprise that reports a sound plays the one of its name; with sounds blocked it still happens
  - [ ] no shader program is linked after "Playing" in a round at night with a stone
  - [ ] `quality.spec.ts` counts the soft spots of hens and farmer only, whatever plants add
  - [ ] the state holds `wind`
  - [ ] tests that must draw while game time passes (`models.spec.ts`: a pick and then a repeat) still pass with the
        garden drawn on a machine as slow as CI at its slowest, about one frame a second in a wide window
  - [ ] unit tests about trees alone stand in `trees.test.ts` and about grass alone (the lighter picture's share) in
        `grass.test.ts`; `nature.test.ts` keeps only what holds for every plant, so T9 and T10 need not change it
- **Verify:** `npm run check`, `npm run test:e2e`
- **Evidence:** `garden-375`, `garden-wide`, `hen-shadow-before-after`
- **Out of scope:** real leaves and blades; gust and bird, which T8 builds at the same time

## T8 - Send a gust and a bird over the yard

- **Goal:** two more surprises happen, drawn with plain shapes.
- **Requirements:** R8 (kinds), R11 (rule), R12, R14 (gust and bird), R15, R19 (when)
- **Flows:** D3
- **Skill:** three
- **Files:** `src/logic/hens/surprises.ts`, `src/farm/surprises.ts`, `src/farm/gust.ts` (new),
  `src/farm/bird.ts` (new), `tests/unit/hens/surprises.test.ts`, `tests/e2e/farm/gusts.spec.ts` (new)
- **Done when:**
  - [ ] all three kinds come up, and in 200 rounds none twice in a row
  - [ ] a gust makes every hen run at 1.0 seconds and none before; the bird only those it comes near
  - [ ] with 6, 15 and 30 hens no two come within 0.4 metres or stay under 0.7 for a second, for both kinds
  - [ ] a gust reports its sound when it starts and a bird when it appears, once each, and none after the round
  - [ ] `?surprise=gust` and `?surprise=bird` work
  - [ ] a few plain flakes and a plain cross are seen for leaves and bird
- **Verify:** `npm run check`, `npm run test:e2e`
- **Evidence:** `none` (T11's pictures show the final gust and bird)
- **Out of scope:** `src/farm/main.ts` and `src/farm/view.ts`, which T7b changes at the same time; bending trees,
  playing sounds, real leaves and wings

## T9 - Grow real trees and bushes

- **Goal:** the cones become orchard trees and bushes that look alive in the wind.
- **Requirements:** R1, R2, R4, R20 (trees)
- **Flows:** D1, D6
- **Skill:** three
- **Files:** `src/farm/trees.ts`, `tests/unit/farm/trees.test.ts`,
  `tests/e2e/farm/trees.spec.ts` (new), `tests/e2e/farm/yard.spec.ts` (if its colour check needs the new shade)
- **Done when:**
  - [ ] trunk, crown and greens are as in the Look table, and no two trees look the same
  - [ ] leaves flutter, crowns lean, trunks hardly move, and the shadows follow
  - [ ] built trees stay inside the size `planting.ts` gives them
  - [ ] at most 90,000 triangles in the full picture, 25,000 in the lighter one, and 8 draw calls with shadows
  - [ ] the PR says how many frames per second 30 hens in a gust get on this Mac, with its graphics card
  - [ ] soft spots lie under trees in the lighter picture
- **Verify:** `npm run check`, `npm run test:e2e`
- **Evidence:** `trees-375`, `trees-sideways`, `trees-tablet`, `trees-wide`, `trees-lighter-375`, `trees-in-wind`
  (numbered pictures 0.3 seconds apart)
- **Out of scope:** grass, places of trees

## T10 - Grow real grass

- **Goal:** long grass waves around the fence, with short tufts inside.
- **Requirements:** R2 (grass inside), R4, R20 (grass)
- **Flows:** D1, D6
- **Skill:** three
- **Files:** `src/farm/grass.ts`, `tests/unit/farm/grass.test.ts`, `tests/e2e/farm/grass.spec.ts` (new)
- **Done when:**
  - [ ] tufts have several blades of different green that match the ground they stand on, by day and at night
  - [ ] blades stay inside the size `planting.ts` gives them, and those inside the fence hide no ring
  - [ ] a gust is seen to travel over the grass
  - [ ] at most 60,000 triangles in the full picture, 15,000 in the lighter one, and 2 draw calls
  - [ ] the PR says how many frames per second 30 hens in a gust get on this Mac, with its graphics card
- **Verify:** `npm run check`, `npm run test:e2e`
- **Evidence:** `grass-375`, `grass-wide`, `grass-close`, `grass-ring`
- **Out of scope:** the ground picture, `src/farm/sway.ts`

## T10b - Show the grass inside the fence and bend plants plainly

- **Goal:** the grass of T10 is seen as grass on both sides of the fence, and a gust is seen in the trees.
- **Requirements:** R2, R4, R20 (grass)
- **Flows:** D1, D6
- **Skill:** three
- **Files:** `src/farm/grass.ts`, `src/logic/hens/planting.ts`, `tests/unit/farm/grass.test.ts`,
  `tests/unit/hens/planting.test.ts`, `tests/e2e/farm/grass.spec.ts`, and its look in `design.md`
- **Done when:**
  - [ ] short tufts inside the fence are seen at 1440x900 and hide no ring and no hen
  - [ ] long grass stands thicker along the foot of the fence, and reads as grass in the lighter picture too
  - [ ] `planting.ts` decides which tufts a bush leaves room for; the view only draws them
  - [ ] a gust bends tree crowns plainly at 375x667 and 1440x900, the breeze stays gentle, and R2's test still holds
  - [ ] the triangle and draw call limits of T10 hold
- **Verify:** `npm run check`, `npm run test:e2e`
- **Evidence:** `none` (T10's pictures are drawn from the finished epic)
- **Out of scope:** the ground picture, `src/farm/sway.ts`, `src/farm/trees.ts`

## T11 - Give the gust its leaves and the bird its wings

- **Goal:** the plain flakes and cross become blown leaves and a gliding bird of prey.
- **Requirements:** R11 (look), R12 (look), R21
- **Flows:** D3, D6
- **Skill:** three
- **Files:** `src/farm/gust.ts`, `src/farm/bird.ts`, `tests/unit/farm/bird.test.ts` (new),
  `tests/e2e/farm/gusts.spec.ts`
- **Done when:**
  - [ ] leaves tumble with the wind and are gone when the gust ends
  - [ ] the bird glides, beats its wings now and then, and reads as a bird from above at 375 px wide
  - [ ] the state's wind is stronger in a gust than before it, and trees and grass bend with it
  - [ ] no shader program is linked after "Playing" in a night round with each of the three surprises
  - [ ] the bird has a soft spot below it in the lighter picture
- **Verify:** `npm run check`, `npm run test:e2e`
- **Evidence:** `gust-wide`, `gust-375`, `bird-375`, `bird-wide`, `bird-steps` (numbered pictures 0.3 seconds
  apart)
- **Out of scope:** when they come and whom they frighten

## T12 - Light the night with a moon and a lantern

- **Goal:** evening and night look beautiful, and every hen can still be read.
- **Requirements:** R6, R7
- **Flows:** D2
- **Skill:** three
- **Files:** `src/farm/farmer-model.ts`, `src/farm/scenery.ts`, `src/logic/hens/daylight.ts`,
  `tests/unit/hens/daylight.test.ts`, `tests/unit/farm/models.test.ts`, `tests/e2e/farm/night.spec.ts`,
  `tests/e2e/farm/yard.spec.ts` (if its colour check needs the new shade)
- **Done when:**
  - [ ] the farmer holds a lantern that swings with their step and glows; by day and in the evening it is put away
  - [ ] its light reaches about 3 metres and never makes hens in it paler than by day
  - [ ] contrast between hen and ground is at least 1.3 to 1 for the hens R6 names, in both pictures, by day,
        in the evening and at night; the PR lists the measured numbers
  - [ ] the places measured include a tree's shade near the far fence in a wide window and near the left fence in an
        upright one, by day too: with T7b's plain cones they fell to between 1.0 and 1.3;
        T9's trees bring the day to 1.3 in nine of ten places, the evening stays at 1.05 to 1.24 in most and the
        night at 1.25 to 1.29 in some, so the light of the evening and the darkness of shadows must give the rest
  - [ ] evening, night and day are told apart at a glance in a screenshot 375 px wide
- **Verify:** `npm run check`, `npm run test:e2e`
- **Evidence:** `day-375`, `day-wide`, `evening-375`, `evening-wide`, `night-375`, `night-wide`, `night-lighter-375`, `night-30-hens`,
  `lantern-close`
- **Out of scope:** which level has which light

## T13 - Bring the child out of the trees and calm the penned hen

- **Goal:** the child is never seen to pop up or vanish, and a frightened hen without room does not whirl.
- **Requirements:** R9 (walk up, walk off), R13 (stand still while no way is free)
- **Flows:** D3, D4
- **Skill:** three
- **Files:** `src/logic/hens/surprises.ts`, `src/logic/hens/gait.ts`, `src/farm/spots.ts`, `src/farm/child-model.ts`,
  `tests/unit/hens/surprises.test.ts`, `tests/unit/hens/gait.test.ts`, `tests/unit/farm/child.test.ts`,
  `tests/e2e/farm/child.spec.ts`
- **Done when:**
  - [ ] in the four windows and from both stands, the child comes into view and leaves it by walking, from behind a
        crown or from outside the picture, or fades by size within the first and last quarter of a second; at no
        frame does a whole child appear or vanish in the open
  - [ ] the times of the throw stay: at the fence by 1.2 seconds, the stone at 2.7, gone by 4.2
  - [ ] in 100 scatters with 30 hens no frightened hen is drawn turning more than 270 degrees within half a second
        while she moves less than half a metre; before it was 6 of 116
  - [ ] running hens are still drawn within the limit T1c set for facing sideways
- **Verify:** `npm run check`, `npm run test:e2e`
- **Evidence:** `child-comes-wide`, `child-comes-375`, `child-goes-wide` (numbered pictures 0.1 seconds apart)
- **Out of scope:** when surprises come, how hens choose their way

## T14 - Take the mint out of the evening and tidy the tests

- **Goal:** the evening looks golden with natural shadows, and the tests guard what the last checks measured by hand.
- **Requirements:** R6, R7
- **Flows:** D2
- **Skill:** three
- **Files:** `src/logic/hens/daylight.ts`, `src/farm/grass.ts`, `src/logic/hens/planting.ts`,
  `tests/unit/hens/daylight.test.ts`, `tests/e2e/farm/night.spec.ts`, `tests/e2e/farm/gusts.spec.ts`,
  `tests/e2e/farm/sound.spec.ts`, `README.md`, `docs/scenes.md`
- **Done when:**
  - [ ] in the evening white feathers, fence posts and shadows on earth no longer look mint or teal
  - [ ] every hen keeps at least 1.3 to 1 in all three lights, and a browser test also checks the far left corner at
        the headings that measured lowest
  - [ ] the sound test of two tabs passes when a slow machine makes it tap twice
  - [ ] the picture tests of the plain gust and bird are gone; the height of tufts inside is written once
  - [ ] `README.md` counts six sounds, and `docs/scenes.md` knows that pause exists
- **Verify:** `npm run check`, `npm run test:e2e`
- **Evidence:** `none` (T12's pictures show it)
- **Out of scope:** day and night light, unless R6 needs it

## Change log

- 2026-12-29: T1 was split into T1a and T1b before the build, as its section foresaw. Waves after it moved by one.
- 2026-12-29: T7 was split into T7a (new files) and T7b (in the scene) at its builder's advice, as it passed 400 lines.
- 2026-12-29: T1c was added. T1b's pictures showed running hens facing sideways, since the drawn hen follows quick turns late.
- 2026-12-29: T1d was added. The epic branch failed CI once: at one frame a second a walk did not end within 5 seconds.
- 2026-12-29: T13 was added from what playing T1c and T9 showed: the child pops up beside the airy crowns, and a penned hen can whirl.
- 2026-12-29: T10b was added. T10 was merged before its review's one finding was fixed: the grass inside the fence cannot be seen. It also takes up T11's, that trees bend too little.
- 2026-12-29: T14 was added from the check of the whole game: small faults of light, tests and texts. T5's and T8's pictures of plain shapes are no longer asked for.
