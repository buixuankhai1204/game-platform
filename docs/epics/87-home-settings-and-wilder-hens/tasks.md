# Tasks: Home, Settings and Wilder Hens

`scripts/epic-state.py` reads this table: keep its columns.

| ID | Title | Area | Kind | Depends on | Wave | Size | Reviewers | Issue |
|---|---|---|---|---|---|---|---|---|
| T1 | Open on a home screen | gameplay | scene | — | 1 | M | game-reviewer | #90 |
| T2 | Make hens walk far and turn unforeseen | gameplay | logic | — | 1 | M | — | #91 |
| T3 | Let the eagle stoop and scream | gameplay | logic | — | 1 | M | game-reviewer, asset-reviewer | #93 |
| T13 | Write the tune's score and the farmyard sounds | gameplay | logic | — | 1 | M | — | #102 |
| T5 | Render and play the tune and farmyard sounds | gameplay | logic | T13 | 2 | M | — | #92 |
| T6 | Lead from pause and result back home | gameplay | scene | T1 | 2 | M | game-reviewer | #95 |
| T4 | Build a real eagle | gameplay | scene | T3 | 2 | M | game-reviewer | #94 |
| T7 | Keep volumes, tempers and their best times | gameplay | logic | T1 | 2 | S | — | #96 |
| T8 | Set music, sounds and hens | gameplay | scene | T6, T2, T7 | 3 | M | game-reviewer | #97 |
| T9 | Let a stone upset the whole yard | gameplay | logic | T6, T2, T3 | 3 | M | game-reviewer, asset-reviewer | #98 |
| T10 | Choose a level, learn to play, name the makers | gameplay | scene | T6, T7 | 3 | M | game-reviewer | #100 |
| T14 | Build one sound system for tune, farmyard and short sounds | gameplay | scene | T5 | 3 | M | — | #112 |
| T16 | Draw hens facing where they walk | gameplay | logic | T2 | 3 | S | game-reviewer | #117 |
| T11 | Play music and farmyard | gameplay | scene | T14, T8, T9 | 4 | M | game-reviewer, asset-reviewer | #99 |
| T15 | Paint the title, buttons, cards and panels | gameplay | scene | T6, T10 | 4 | M | game-reviewer | #114 |
| T12 | Give every menu its look | gameplay | scene | T15, T8, T11 | 5 | M | game-reviewer | #101 |
| T17 | Give the eagle single feathers, a strong head and shoulders | gameplay | scene | T4 | 6 | M | game-reviewer | #122 |
| T18 | Mend what the test of the whole game found in the menus | gameplay | scene | T12 | 6 | M | game-reviewer | #123 |
| T19 | Make hens flee from a stone like frightened hens | gameplay | logic | T9, T16 | 6 | M | game-reviewer | #124 |

Kinds: `logic`, `scene`, `level`, `asset`, `tooling`, `docs`. `verifier` and `code-reviewer` always run.

T1 is the first that can be played: the page opens on a plain home screen that starts a round.
`src/farm/main.ts` changes only in T1, T6, T8 and T11, one wave after another. T1 makes a file for every panel,
so that T8 and T10 fill theirs side by side. `flock.ts` and `rules.ts` change in T2, then T9. Each sound file is
made by the task it belongs to: `scripts/make-sounds.py` changes in T3, T9 and T11.

For "three" under Skill, read `.claude/skills/three/SKILL.md`. Browser tests of the game live in
`tests/e2e/farm/`, sharing `support.ts`; those that judge no pixels skip drawing. A simulation in a unit test
takes at most a second: split it by seed, count of hens and temper.

## T1 - Open on a home screen

- **Goal:** the page opens on a home screen that starts a round, with a panel behind each other button.
- **Requirements:** R1, R2, R7 (home)
- **Flows:** D1
- **Skill:** three
- **Files:** `src/logic/hens/game.ts`, `src/farm/main.ts`, `src/farm/input.ts`, `index.html`, `src/farm/menu/` (new:
  `menus.ts`, `menu.css`, `home.ts`, and `settings.ts`, `levels.ts`, `how-to.ts`, `credits.ts` of a few lines each,
  title and "Back" only), `docs/scenes.md`, `tests/unit/hens/game.test.ts`, `tests/e2e/farm/home.spec.ts` (new),
  `tests/e2e/farm/support.ts`, `loading.spec.ts`, `levels.spec.ts`, `sound.spec.ts`, `pause.spec.ts`,
  `timer.spec.ts`, `child.spec.ts`, `leaves-and-wings.spec.ts`
- **Done when:**
  - [ ] the arrows of design.md from Loading to Home, within Home and from Home to Playing are in `docs/scenes.md`,
        and unit tests cover each
  - [ ] the agreements about `Game` and `menus.ts` under "Logic and state" hold for `play`, `open`, `back`, `change`
        and `pressed`; `change` keeps what it is given with today's `changeSave`
  - [ ] home shows wandering hens, a still timer and no surprise; "Play" starts a round and nothing else
  - [ ] a tap, P or Space beside an open panel does nothing; "Back" and Escape close it
  - [ ] the pause panel and "Start from level 1" work as before
  - [ ] the browser tests of before pass, getting past home in the shared `loaded` helper
  - [ ] the picture tests that wait for "Playing" by themselves (in the child and leaves-and-wings specs) get past home
        too, tried once with `EVIDENCE_DIR`
  - [ ] tests that compare the whole kept save (in the sound, pause and timer specs) ask only for the values they are
        about, so that T7 can add more
- **Verify:** `npm run check`, `npm run test:e2e`
- **Evidence:** none (plain here; drawn by T12)
- **Out of scope:** the pause and result cards, what the panels hold, the final look, arrow keys between buttons

## T6 - Lead from pause and result back home

- **Goal:** pause and result are cards with buttons, and every screen leads home, by keys alone too.
- **Requirements:** R4 (start again), R5, R6, R7 (pause), R8, R9 (menus)
- **Flows:** D2
- **Skill:** three
- **Files:** `src/logic/hens/game.ts`, `src/farm/main.ts`, `src/farm/hud.ts`, `src/farm/input.ts`, `index.html`,
  `src/farm/menu/menus.ts`, `src/farm/menu/menu.css`, `src/farm/menu/cards.ts` (new), `docs/scenes.md`,
  `tests/unit/hens/game.test.ts`, `tests/e2e/farm/cards.spec.ts` (new), `tests/e2e/farm/support.ts`, and the specs that press "Start from
  level 1": `grass`, `night`, `pause`, `scatter`, `sound`, `surprises`, `timer`, `walk`
- **Done when:**
  - [ ] the whole diagram of design.md is in `docs/scenes.md`, and unit tests cover each of its arrows
  - [ ] both cards have their buttons; Space and a tap beside them do what they did
  - [ ] "Start again" starts the same level and never changes the level kept
  - [ ] Escape does what R8 says on each screen
  - [ ] arrows and Tab reach every button, Enter and Space press it, and the focus is seen
  - [ ] the specs that used "Start from level 1" for a new round press "Start again" through one shared helper; the
        two that went from level 3 to level 1 change: the night test wins level 3 and finds day on level 4, and the
        older-tab test finds the kept level still 3 after "Start again"
- **Verify:** `npm run check`, `npm run test:e2e`
- **Evidence:** none (plain here; drawn by T12)
- **Out of scope:** what the panels hold, the final look, sounds

## T2 - Make hens walk far and turn unforeseen

- **Goal:** `stepFlock` takes a temper, and lively and wild hens walk further and turn on the way.
- **Requirements:** R20, R21, R22, R23, R26 (wandering)
- **Flows:** D5
- **Skill:** testing
- **Files:** `src/logic/hens/tempers.ts` (new), `src/logic/hens/flock.ts`, `src/logic/hens/kinds.ts`,
  `src/logic/hens/rules.ts`, `tests/unit/hens/tempers.test.ts` (new)
- **Done when:**
  - [ ] `tempers.ts` holds the calm, lively and wild rows of the table in D5 and the type `Temper`
  - [ ] without a temper, or calm, the flock moves exactly as before; `flock.test.ts` passes unchanged
  - [ ] walks and guesses reach the numbers of R20 and R21
  - [ ] 6, 15 and 30 hens of each temper stay fenced, apart, under 2 metres per second and pecking
  - [ ] a stretch cut 4, 30 and 120 times per second ends within 0.05 metres, turns included
- **Verify:** `npm run check`
- **Evidence:** none (no player sees it before T8)
- **Out of scope:** choosing a temper, stones, uneasy hens

## T3 - Let the eagle stoop and scream

- **Goal:** the bird of today flies the new path, down over a hen and up again, with an eagle's cry.
- **Requirements:** R27, R28 (path)
- **Flows:** D7
- **Skill:** three
- **Files:** `src/logic/hens/crossings.ts`, `src/farm/bird.ts` (its height over the ground only),
  `tests/unit/hens/crossings.test.ts`, `tests/unit/farm/bird.test.ts`, `tests/unit/farm/crossings.test.ts`,
  `tests/e2e/farm/gusts.spec.ts`, `scripts/make-sounds.py`, `public/assets/audio/bird.wav`,
  `tests/scripts/test_make_sounds.py`
- **Done when:**
  - [ ] in 200 flights, also over hens in corners and along the fence, height, speed, the lowest point and the
        distance from trees are those of R27 and R28
  - [ ] place and scares are the same however time is cut, and scares still reach 2 metres round the point below
  - [ ] one function says how far along its flight the eagle is, 0 to 1, with the lowest point named
  - [ ] the soft spot of the lighter picture stays on the ground below it
  - [ ] the gust flies as before
  - [ ] the scream falls in pitch, stays the shrillest sound, and is followed by one low wing beat; the file is what
        the script makes and within the Assets table
- **Verify:** `npm run check`, `npm run test:e2e`
- **Evidence:** none (drawn by T4)
- **Out of scope:** the eagle's shape and poses

## T4 - Build a real eagle

- **Goal:** what stoops over the yard looks and moves like a golden eagle.
- **Requirements:** R28 (size), R29, R30, R31 (shaders)
- **Flows:** D7
- **Skill:** three
- **Files:** `src/farm/bird.ts`, `src/farm/eagle-shape.ts` (new), `src/logic/hens/crossings.ts` (`BIRD_WINGS`),
  `tests/unit/farm/bird.test.ts`, `tests/e2e/farm/leaves-and-wings.spec.ts`
- **Done when:**
  - [ ] shape and colours follow the row "Eagle" of the Look table: no bright stripes, no round toy head, no
        gaps between feathers inside the wing
  - [ ] the four poses of the table in D7 follow one another smoothly, wings, tail, feet and tilt
  - [ ] it is 1.8 metres wide, covers no hen longer than R28 allows, has at most 8,000 triangles
  - [ ] its shadow has its shape in the full picture; no shader is built during play
  - [ ] the implementer looked at numbered pictures 0.1 seconds apart at 375 by 667 and 1440 by 900 beside
        pictures of the old bird, and says in the PR what still looks false
- **Verify:** `npm run check`, `npm run test:e2e`
- **Evidence:** `eagle-glides`, `eagle-drops`, `eagle-lowest`, `eagle-climbs`, `eagle-375`
- **Out of scope:** its path and its cry; models from files

## T5 - Render and play the tune and farmyard sounds

- **Goal:** a player that renders the tune and the farmyard sounds of T13 and plays them, not yet in the game.
- **Requirements:** R15 (loop), R19 (cannot be made)
- **Flows:** D4
- **Skill:** testing
- **Files:** `src/farm/music.ts` (new), `tests/unit/farm/music.test.ts` (new)
- **Done when:**
  - [ ] what rings past the end is mixed into the start, so the seam is silent of clicks
  - [ ] the implementer rendered the tune and the three farmyard loops in Chrome from a scratch page, and gives their
        length and loudness in the PR; T11 proves them in the game
  - [ ] a player that starts, stops, changes loudness and light is given its audio context, and stays silent
        without an error when the browser refuses
- **Verify:** `npm run check`
- **Evidence:** none (sound; the user hears it on the epic PR)
- **Out of scope:** `main.ts`, `sound.ts`, settings

## T7 - Keep volumes, tempers and their best times

- **Goal:** the save holds every setting and the best times of each temper.
- **Requirements:** R12 (kept), R13, R14
- **Flows:** D3
- **Skill:** none
- **Files:** `src/logic/hens/save.ts`, `tests/unit/hens/save.test.ts`
- **Done when:**
  - [ ] the agreements about `Save` under "Logic and state" hold; a win without a temper counts as calm, so that
        `main.ts` still compiles and behaves as before
  - [ ] a save of the version before gives its level, its bests as calm ones, its sound, and defaults for the rest
  - [ ] each value broken alone falls back alone; a volume of 11, -1 or 2.5 is broken
  - [ ] two tabs that win with different tempers lose neither best
- **Verify:** `npm run check`, `npm run test:e2e`
- **Evidence:** none (nothing to see)
- **Out of scope:** showing or changing settings

## T8 - Set music, sounds and hens

- **Goal:** the settings panel works, and the next round has the hens that were chosen.
- **Requirements:** R9 (settings), R11, R12, R14 (used)
- **Flows:** D3
- **Skill:** three
- **Files:** `src/farm/menu/settings.ts`, `src/farm/menu/settings.css` (new), `src/farm/main.ts`,
  `tests/e2e/farm/settings.spec.ts` (new), `tests/e2e/farm/support.ts`
- **Done when:**
  - [ ] two sliders, the sound switch and the three tempers with a line each, by keys and by touch
  - [ ] changes are kept at once and are there after a reload
  - [ ] a new round takes the chosen temper; a paused round keeps its own, and the panel says so
  - [ ] a win counts for the temper of the round, and the bar shows the best of that temper
  - [ ] `open` in `support.ts` adds calm hens to the save a test has put in place, if it names none, through a helper
        that specs which load the page themselves can call too; the state holds `hensAre`
  - [ ] hens behind the home screen take the chosen temper at once
- **Verify:** `npm run check`, `npm run test:e2e`
- **Evidence:** none (drawn by T12)
- **Out of scope:** hearing the volumes, which T11 adds; the final look

## T9 - Let a stone upset the whole yard

- **Goal:** a stone sends half the flock running and leaves all of it uneasy.
- **Requirements:** R23 (uneasy), R24, R25, R26
- **Flows:** D6
- **Skill:** three
- **Files:** `src/logic/hens/surprises.ts`, `src/logic/hens/flock.ts`, `src/logic/hens/tempers.ts`,
  `src/logic/hens/rules.ts`, `src/farm/view.ts`, `src/farm/feathers.ts`, `tests/unit/hens/fright.test.ts`,
  `tests/unit/hens/surprises.test.ts`, `tests/unit/farm/feathers.test.ts`, `tests/e2e/farm/scatter.spec.ts`,
  `tests/e2e/farm/surprises.spec.ts`, `scripts/make-sounds.py`, `public/assets/audio/stone.wav`,
  `tests/scripts/test_make_sounds.py`
- **Done when:**
  - [ ] a stone's scare carries its reach, its seconds and the 8 uneasy seconds; gust and eagle scare as before
  - [ ] hens beyond 5 metres do not run but walk as the row "Uneasy" of D5; runners do so once they have stopped
  - [ ] after 8 seconds each is as before the stone; a second stone starts the time anew
  - [ ] 6, 15 and 30 hens of each temper stay apart with a stone, or a stone and a gust, every 11 seconds
  - [ ] feathers fly where a hen begins to run from a stone, also for 30 hens at once
  - [ ] pause freezes uneasy hens, a new round has none
  - [ ] after the same thud the alarm is longer than today's, with more voices, within the Assets table
- **Verify:** `npm run check`, `npm run test:e2e`
- **Evidence:** `stone-lands`, `stone-two-seconds-later`
- **Out of scope:** the child and the stone themselves; more than one stone

## T10 - Choose a level, learn to play, name the makers

- **Goal:** the three other panels are filled.
- **Requirements:** R3, R4, R32
- **Flows:** D1
- **Skill:** none
- **Files:** `src/logic/hens/level-pages.ts` (new), `src/farm/menu/levels.ts`, `src/farm/menu/levels.css` (new),
  `src/farm/menu/how-to.ts`, `src/farm/menu/how-to.css` (new), `src/farm/menu/credits.ts`,
  `tests/unit/hens/level-pages.test.ts` (new), `tests/unit/farm/credits.test.ts` (new),
  `tests/e2e/farm/level-list.spec.ts` (new)
- **Done when:**
  - [ ] pages of 12, opened on the last, with number and best time for the hens chosen in the save
  - [ ] an earlier level can be played, and level reached and bests are kept
  - [ ] how to play says walk, pick and remember, with keys and with a finger, in our own small pictures
  - [ ] credits name every author and license of `credits.json`
- **Verify:** `npm run check`, `npm run test:e2e`
- **Evidence:** none (drawn by T12)
- **Out of scope:** the final look; levels not reached yet

## T14 - Build one sound system for tune, farmyard and short sounds

- **Goal:** one shared sound system that can play tune, farmyard and overlapping short sounds, each at its volume.
- **Requirements:** R15, R18 (overlap), R19
- **Flows:** D4
- **Skill:** three
- **Files:** `src/farm/sound.ts`, `src/farm/music.ts`, `src/farm/farmyard.ts`, `tests/unit/farm/sound.test.ts`,
  `tests/unit/farm/music.test.ts`, `tests/e2e/farm/sound.spec.ts`, `tests/e2e/farm/music.spec.ts` (new)
- **Done when:**
  - [ ] one audio context for all, made at the first press
  - [ ] what the browser rendered for the tune and the three farmyard loops is not silent, stays under 0.9, and the
        tune does not jump at its seam
  - [ ] short sounds overlap, and nothing clips when they play on top of tune and farmyard
  - [ ] with audio blocked nothing throws
  - [ ] `main.ts` is unchanged and the game sounds as before, but for the overlap
- **Verify:** `npm run check`, `npm run test:e2e`
- **Evidence:** none (sound)
- **Out of scope:** calling it from the game, which T11 does

## T16 - Draw hens facing where they walk

- **Goal:** a walking hen is drawn facing where she walks, also when she is wild and the yard is full.
- **Requirements:** R20, R21, R23 (as seen by the player)
- **Flows:** D5
- **Skill:** testing
- **Files:** `src/logic/hens/gait.ts`, `tests/unit/hens/gait.test.ts`
- **Done when:**
  - [ ] with 30 wild or lively hens no hen walks for more than 0.5 seconds with her drawn body more than 45 degrees
        off her path, but for rare cases the PR counts and explains; wild is no worse than calm hens are today
  - [ ] drawn hens do not shake or spin when a hen turns to and fro, blocked and frightened hens included: the
        existing tests of that stay as they are
  - [ ] the same at 30, 60 and 120 frames per second
- **Verify:** `npm run check`, `npm run test:e2e`
- **Evidence:** none
- **Out of scope:** where hens walk (`flock.ts`)

## T11 - Play music and farmyard

- **Goal:** the game is heard: tune, farmyard, short sounds together, each at its volume.
- **Requirements:** R12 (heard), R15, R16, R17, R18, R19, R31 (size)
- **Flows:** D2, D4
- **Skill:** three
- **Files:** `src/farm/sound.ts`, `src/farm/music.ts`, `src/farm/farmyard.ts`, `src/farm/main.ts`,
  `tests/unit/farm/sound.test.ts`, `tests/e2e/farm/sound.spec.ts`, `tests/e2e/farm/music.spec.ts` (new),
  `tests/e2e/farm/support.ts`, `scripts/make-sounds.py`, `public/assets/audio/press.wav` (new),
  `public/assets/credits.json`, `tests/scripts/test_make_sounds.py`
- **Done when:**
  - [ ] one audio context for all, made at the first press
  - [ ] what the browser rendered for the tune and the three farmyard loops is not silent, stays under 0.9, and the
        tune does not jump at its seam
  - [ ] the tune plays at home and in rounds, at half when paused, and is silent in a hidden tab
  - [ ] the farmyard follows the light of the level
  - [ ] both sliders, the switch, the sound button and M are heard at once
  - [ ] short sounds overlap; a button in a menu knocks, for less than 0.15 seconds
  - [ ] with audio blocked a round is won without an error
- **Verify:** `npm run check`, `npm run test:e2e`
- **Evidence:** none (sound)
- **Out of scope:** other new sounds

## T15 - Paint the title, buttons, cards and panels

- **Goal:** title, buttons, cards and panels wear one hand-made look, in every menu but settings.
- **Requirements:** R9, R10, R31 (size)
- **Flows:** D1, D2
- **Skill:** none
- **Files:** `index.html`, `src/farm/hud.ts`, `src/farm/menu/*.ts` and `*.css` but `settings.*` and `menus.ts`,
  `src/farm/menu/*.svg` (new), `tests/contrast.ts` (new), `tests/unit/farm/menu-colours.test.ts` (new),
  `tests/e2e/farm/menus.spec.ts` (new), `tests/e2e/farm/cards.spec.ts`, `tests/e2e/farm/pause.spec.ts`
- **Done when:**
  - [ ] the Look table holds for name, buttons, cards, panels, home, focus, bar and movement; the loading and
        failure screens wear it too
  - [ ] every menu but settings fits the four windows without scrolling, with the sizes and contrast of R10
  - [ ] on a phone held upright the home screen leaves the farmer and most of the yard in view
  - [ ] less motion is respected; the download stays within 6 MB
- **Verify:** `npm run check`, `npm run test:e2e`
- **Evidence:** none here; T12 adds the tests that draw it
- **Out of scope:** the settings panel, a whole visit by keyboard and touch, the eagle's tests: T12

## T12 - Give every menu its look

- **Goal:** all menus look like one finished game in the four windows.
- **Requirements:** R9 (all), R10, R31 (size)
- **Flows:** D1, D2, D3
- **Skill:** none
- **Files:** `index.html`, `src/farm/hud.ts`, `src/farm/menu/*.ts`, `src/farm/menu/*.css`,
  `tests/unit/farm/menu-colours.test.ts` (new), `tests/e2e/farm/menus.spec.ts` (new)
- **Done when:**
  - [ ] the Look table holds for name, buttons, cards, panels, home, focus, bar and movement; the loading and
        failure screens wear it too
  - [ ] every menu fits the four windows without scrolling, with the sizes and contrast of R10
  - [ ] a whole visit works by keyboard, and one by touch at 375 by 667
  - [ ] less motion is respected; the download stays within 6 MB
- **Verify:** `npm run check`, `npm run test:e2e`
- **Evidence:** `home-375`, `home-sideways`, `home-desktop`, `levels-375`, `settings-375`, `how-to-375`,
  `credits-375`, `paused-375`, `won-375`, `lost-desktop`
- **Out of scope:** new menus or settings

## T13 - Write the tune's score and the farmyard sounds

- **Goal:** the notes of the tune, and the three farmyard loops by light, as data a player can render.
- **Requirements:** R15 (notes), R16 (which)
- **Flows:** D4
- **Skill:** testing
- **Files:** `src/logic/hens/tune.ts` (new), `src/farm/farmyard.ts` (new), `tests/unit/hens/tune.test.ts` (new),
  `tests/unit/farm/farmyard.test.ts` (new)
- **Done when:**
  - [ ] the tune is ours, about 30 seconds, and all its notes come from `tune.ts`; it copies no known melody
  - [ ] each light names its farmyard sounds as in "Sound"
- **Verify:** `npm run check`
- **Evidence:** none (sound; the user hears it on the epic PR)
- **Out of scope:** rendering and playing, which T5 does

## T17 - Give the eagle single feathers, a strong head and shoulders

- **Goal:** the eagle also holds up in a still picture on a large screen.
- **Requirements:** R30, and R28, R29 and R31 as they are
- **Flows:** D7 and the row "Eagle" of the Look table
- **Skill:** three
- **Files:** `src/farm/eagle-shape.ts`, new files beside it if it helps, `src/farm/bird.ts`,
  `tests/unit/farm/eagle-shape.test.ts`, `tests/unit/farm/bird.test.ts`
- **Done when:**
  - [ ] single flight feathers can be made out on the upper wing, darker than the coverts, with a mottled tawny band
        duller than the nape and no rows of bright edges
  - [ ] neck and head are broad, the beak is longer and hooked, and its yellow base shows at 1440 by 900
  - [ ] shoulder feathers cover the seam of body and wing, and the tail starts nearly as broad as the rump
  - [ ] fingers of unequal length, cut deeper and bent up; feet that show at the lowest point
  - [ ] at most 8,000 triangles, no longer frames, the flight unchanged, and it still reads as an eagle at 375 by 667
- **Verify:** `npm run check`, `npm run test:e2e`
- **Evidence:** none here; pictures before and after for the review
- **Out of scope:** the path of the flight, light and shadow, sound, a Blender model

## T18 - Mend what the test of the whole game found in the menus

- **Goal:** no press is lost or taken for another, old best times are not missed, and the libraries' licences ship.
- **Requirements:** R3, R9, R10, R14, R17, R32
- **Flows:** D1, D2
- **Skill:** testing
- **Files:** `src/farm/hud.ts`, `src/farm/input.ts`, `src/farm/main.ts`, `src/farm/menu/*.ts` and `*.css`,
  `vite.config.ts`, `tests/e2e/farm/*.spec.ts` but `nature`, `surprises` and `night`, `tests/unit/farm/`
- **Done when:**
  - [ ] a pause button held while the tab hides does not go on with the round at its release
  - [ ] a finger or mouse held on the yard right after "Go on" walks the farmer as soon as the double-press guard ends,
        without a second press; a true double tap still does nothing more
  - [ ] Levels names the hens its best times belong to, so that a player with times from before finds them
  - [ ] the build ships the licence texts of three.js and Phaser, and a check fails when they are missing
  - [ ] the visit by touch no longer depends on where a hen stands
  - [ ] tests measure the visible focus of slider, switch, hens, level tiles and result card (R9), the drawn contrast of
        the settings panel and of a lost card on a phone (R10), and a real AudioContext suspended in a hidden tab (R17)
- **Verify:** `npm run check`, `npm run test:e2e`
- **Evidence:** none new
- **Out of scope:** hens, eagle, feathers, the tune

## T19 - Make hens flee from a stone like frightened hens

- **Goal:** who sees a stone land sees frightened hens: they flee from it, look it, and lose feathers.
- **Requirements:** R24, R25; R22, R23 and R26 as they are
- **Flows:** D6
- **Skill:** three, testing
- **Files:** `src/logic/hens/flock.ts`, `src/logic/hens/gait.ts`, `src/farm/feathers.ts`, the file that poses the hens,
  `tests/unit/hens/fright.test.ts`, `tests/unit/hens/gait.test.ts`, `tests/unit/farm/feathers.test.ts`
- **Done when:**
  - [ ] with 30 lively hens at most 10% of the hens that run from a stone end nearer to it than they began (21% now, 9%
        on main), and none turns back towards it but round the fence, a hen or the farmer
  - [ ] a running hen stretches neck and body forward and lifts her wings a little, and eases in and out of it; gusts and
        the eagle use the same pose
  - [ ] feathers are small and in the hen's own browns and cream, none blue or orange; a few float down to the ground,
        the rest go as before
  - [ ] a test proves that an uneasy hen turns more often than a calm one (R25)
  - [ ] calm hens that nothing frightens move exactly as before; frames with 30 hens are no longer
- **Verify:** `npm run check`, `npm run test:e2e`
- **Evidence:** none here; pictures before and after for the review
- **Out of scope:** how far wild hens range and their quick turns, for the user to judge; sounds

## Change log

- 2026-12-30: T5 passed 400 lines and was split. T13 holds the score and the farmyard sounds, T5 the player. No
  requirement changed.
- 2026-12-30: T1 has 632 changed lines, 332 of them tests, and was taken whole: half of it would still pass 400, and
  T6 and T7 wait for it. It adds `src/farm/menu/parts.ts` and changes a line of `src/farm/hud.ts`, both unlisted.
- 2026-12-30: the review of T2 added the 0.7 metre rule to D5. Calm hens turn aside at the fence at a place that
  depends on the frame rate, as they do today. R22 keeps them so, and "the same way at any frame rate" of R23 is held
  for lively, wild and uneasy hens.
- 2026-12-30: T6 also settles four minor findings of T1, two of them about double taps, and T11 two of T5. T10 adds
  `src/farm/menu/credits.css`, unlisted.
- 2026-12-30: T4 has 1,456 changed lines and was taken whole: 688 are the eagle's shape file, most of the rest removes
  the old bird, and half an eagle cannot be judged. T8 may change one line of `src/farm/menu/menus.ts`, so that the
  arrows treat the three kinds of hen as one control.
- 2026-12-30: T6 has 925 changed lines, 507 of them tests, and was taken whole: T8, T9 and T10 wait for it, and no
  split came under 400. It adds `src/logic/hens/presses.ts` with its test and `src/farm/menu/double-press.ts`, and
  changes `parts.ts` and the home, levels and round specs, all unlisted.
- 2026-12-30: T11 passed 400 lines before it reached `main.ts` and was split. T14 holds the sound system, T11 the
  calls from the game and `press.wav`. No requirement changed.
- 2026-12-30: T12 passed 1,000 lines and was split. T15 holds the look of every menu but settings; T12 keeps
  the settings panel, the whole visits, the evidence and the eagle's tests. No requirement changed.
- 2026-12-30: T16 added from T8's play test: wild hens in a full yard were drawn walking sideways or backwards
  14.5% of the time (calm 7.1%). No requirement changed.
- 2026-12-30: at 375 px the home screen shows "Play" across and the other four buttons in two columns, not five in
  one column as approved: one column hid the farmer and most of the yard, which the Look table wants visible. The
  orchestrator decided this; the user is told and can turn it back. No requirement changed.
- 2026-12-30: D5 says that calm hens keep 0.7 metres after a first scare. Without it 2 of 350 calm runs broke R26.
  No requirement changed.
- 2026-12-30: T16 narrowly misses its own criterion "wild is no worse than calm hens are today": 7.4 to 7.5% of
  walking time off the path against 7.1 to 7.3%, before 15.0%. The orchestrator accepts it: the numbers that meet it
  give more wide swings to and fro (wild 62 against 52 a minute for the whole yard). Quick nods within 0.3 seconds are
  as many with both (wild about 130 a minute, 65 before T16): a known price of the fix, left as a minor finding.
- 2026-12-30: the user heard two recordings and chose the softer tune: the tune is turned down by about 4 dB, the
  Music slider still starts at 5.
- 2026-12-30: the pause button in the bar goes on with the round while paused and shows a play sign then (T12). Before,
  it did nothing while paused. The flow in design.md says so now. No requirement changed.
- 2026-12-30: T17 added from the test of the whole game: in a large still picture the eagle still looks like a model, not
  like an eagle (smooth wings, thin head, seams at shoulder and tail). No requirement changed.
- 2026-12-30: T18 added from the test of the whole game: small faults in the menus, the missing licence texts (on main
  already) and tests that proved less than R9, R10 and R17 say. No requirement changed.
- 2026-12-30: T19 added from the test of the whole game: some hens ran back to the stone, ran in the pose of a stroll, and
  the feathers looked like leaves. No requirement changed.
- 2026-12-30: every task is merged. The evidence is drawn from the finished branch; pictures that show nothing this epic
  changed are left out.
