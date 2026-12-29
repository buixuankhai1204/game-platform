---
id: 3-same-hen-twice
title: Same Hen Twice
issue: 3
status: integrating
merge_policy: human
approved_by: buixuankhai1204
approved_at: 2026-12-28T08:46:21Z
approved_spec_sha: c8d274e3a7c18702d2c5a5fc0d36dc62f709e349
---

# Same Hen Twice

## Problem and outcome

A player with a couple of spare minutes, on a phone or a laptop, walks a farmer around a sunlit 3D
farmyard full of wandering hens and picks each hen exactly once. A picked hen stays in the flock and
looks like every other hen, so the player has to track and remember. Picking a hen a second time loses
the round; picking them all wins the level, and the next level has one hen more. A round is meant to
last from about half a minute on level 1 to two minutes on later levels, and the next one starts at once.

## Scope

- **In:** one 3D farmyard with a natural look; levels that each add one hen; keyboard and one-finger
  play; win, lose, retry, pause; a timer with a best time for each level; four hen personalities; sounds
  and effects; Three.js as a second engine in this repo, with the rules, skill and agents that need to
  know about it.
- **Out:** photo-real animals and people, bought models, a camera the player turns, other yards, obstacles
  in the yard, music, online scores, accounts, moving the coin room to 3D.

## Requirements

Lengths are metres in the yard. "CSS px" are pixels as the page counts them.

| ID | Requirement | Proven by |
|---|---|---|
| R1 | WHILE an arrow key or one of W, A, S and D is held, or a finger is held down on the yard, THE game SHALL walk the farmer that way as seen on the screen, or towards the finger, at 3 metres per second and never past the fence. | unit: one second of walking covers 3 metres, and none past the fence; browser: the farmer moves by key and by pointer, upright and sideways |
| R2 | WHILE a round is being played THE game SHALL keep every hen wandering inside the fence, each pecking on the spot at least once every 15 seconds, and no two hens SHALL stay closer than 0.7 metres for a whole second. | unit: 60 simulated seconds with 5 and with 30 hens, checked for all three |
| R3 | THE game SHALL move the farmer and the hens the same distance per second at any frame rate from 4 frames per second up. | unit: the same farmer walk, and the same stretch of a hen walking, advanced 4, 30 and 120 times per second, end within 0.05 metres |
| R4 | WHILE a hen is within 1.2 metres of the farmer THE game SHALL draw a white ring on the ground under the nearest such hen, whether or not she was picked before. | unit: nearest in reach, none out of reach, picked hens included; browser: the state names the ringed hen |
| R5 | WHEN the player presses Space THE game SHALL pick the ringed hen; WHEN the player touches within 28 CSS px of a hen THE game SHALL take the hen nearest the finger as the one meant: IF she is in reach THEN THE game SHALL pick her and not walk until the finger lifts, and IF she is not THEN THE game SHALL pick no hen and walk the farmer towards the finger. | unit: which hen a touch means; browser: a pick by key and a pick by pointer, with the farmer standing still |
| R6 | WHEN a hen is picked for the first time THE game SHALL make her hop and raise the count shown as "Picked 3/7", and within 0.6 seconds she SHALL look like every other hen, apart from the ring any hen in reach can have. | browser: the count rises; screenshot 0.6 seconds after a pick shows no mark but the ring |
| R7 | IF a pick comes within 0.6 seconds of the previous one THEN THE game SHALL ignore it, so that a double press never loses a round. | unit: picks at 0.59 and 0.6 seconds; browser: a double press of Space leaves one hen picked and the round going |
| R8 | WHEN the last hen not yet picked is picked THE game SHALL end the round as won. | unit: won on the last hen, not before; browser: a full round won with the pointer and one won with keys |
| R9 | IF a hen that was already picked is picked again THEN THE game SHALL end the round as lost, with a red ring under that hen and a yellow ring under every other hen that had been picked. | unit: lost, and which hen; browser: lose on purpose, screenshot |
| R10 | THE game SHALL put 5 hens in level 1 and one hen more in each following level, up to 30 hens from level 26 on, and SHALL show the level. | unit: levels 1, 2, 25, 26 and 27; browser: level 2 has 6 hens |
| R11 | WHEN a round is over and at least 0.5 seconds have passed THE game SHALL, on the next Space or tap outside the buttons, start the next level after a win or the same level after a loss, with hens in new places, within one second and without loading anything. | browser: win then level 2, lose then the same level, by Space and by tap; a press at once does nothing |
| R12 | WHEN the page is opened again on the same device THE game SHALL start at the level the player had reached. | unit: reading a kept level; browser: win level 1, reload, level 2 |
| R13 | WHEN the player presses "Start from level 1" on the pause panel THE game SHALL start a round of level 1 and keep the best times. | browser: from level 2, the button starts level 1 with 5 hens |
| R14 | THE game SHALL show the whole yard at any window shape, along its long side when the window is wider than high, and at 375 by 667 and 667 by 375 a hen's length of 0.8 metres, laid across the screen at the far fence, SHALL cover at least 20 CSS px. | unit: camera placement for four window shapes; browser: the four corners and that length, projected at both sizes |
| R15 | THE game SHALL show all text at least 14 CSS px high and every button at least 44 CSS px wide and high, without scrolling, at 375 by 667 and at 667 by 375. | browser: measured sizes at both; playtest: screenshots read well |
| R16 | THE game SHALL light the yard as a sunny day: a photographed sky, scanned grass and wood, one sun, and soft shadows under the farmer, the hens and the fence. | playtest: game-reviewer compares screenshots at phone and desktop size with the Look table; the user judges the beauty on the epic PR |
| R17 | THE game SHALL show the farmer walking when they walk, and each hen walking, pecking or hopping when she does so, with leg movement that follows the distance walked. | unit: a walk cycle advances with distance, not time; playtest: numbered pictures 0.1 seconds apart; the user judges the movement on the epic PR |
| R18 | THE game SHALL download at most 6 MB before the first round can start, and show how far loading is. | browser: the summed size of the responses; the loading bar is seen |
| R19 | IF an image or the sky cannot be loaded THEN THE game SHALL say so and try again on the next tap or Space. | browser: a texture request is blocked, the message shows, the request is allowed, a tap starts the round |
| R20 | IF the browser cannot draw 3D THEN THE game SHALL say "This game needs WebGL 2" in place of the yard. | browser: WebGL 2 turned off, the message shows, no uncaught error |
| R21 | IF fewer than 30 frames per second are drawn for 2 seconds of play THEN THE game SHALL switch from the full picture, drawn at up to 2 pixels per CSS px, to a lighter one at no more than 1, with a soft dark spot under each hen and the farmer in place of cast shadows, and stay there until the page is reloaded. | unit: the switch at 29 and not at 30 frames per second, and not after one slow frame or while paused; browser: the lighter picture still has hens, rings and text |
| R22 | WHEN the player presses P or the pause button, or the tab is hidden, during a round THE game SHALL freeze the farmer, the hens and the timer and show "Paused". | browser: nothing moves while paused, by key, by button and by a hidden tab |
| R23 | WHEN the player presses P or Space, or taps outside the buttons, while paused THE game SHALL go on from the same state, without that press picking a hen or walking the farmer. | browser: positions and count are the same just after resuming |
| R24 | WHILE a round is being played THE game SHALL show the time since the player's first move or pick, cut off (not rounded) to a tenth of a second. | unit: 0 s is "0:00.0", 59.95 s is "0:59.9", 60 s is "1:00.0"; browser: 0:00.0 until the first input, then rising |
| R25 | WHEN a level is won in less time than its best on this device, or for the first time, THE game SHALL keep that time and show "New best!"; IF the level has a best THEN THE game SHALL show it as "Best 0:58.3" beside the timer from the start of the round. | unit: faster, slower, equal and first, and two levels kept apart; browser: win level 1, reload, go back to level 1, its best is beside the timer |
| R26 | IF the browser refuses storage or holds a value the game cannot read THEN THE game SHALL play from level 1 with no bests and sound on. | unit: unreadable values; browser: a round starts and is won with storage blocked |
| R27 | THE game SHALL give each round four kinds of hen, all looking alike: of every five, two wanderers, a dawdler that mostly pecks, a sprinter that moves in quick bursts, and a shy hen that walks away from a farmer closer than 2 metres; any left over are filled in that order. | unit: the mix for 5, 6 and 30 hens; each kind's distance covered in 60 simulated seconds; a shy hen's distance from the farmer grows |
| R28 | THE game SHALL keep every hen slower than 2 metres per second, so that the farmer can catch any hen. | unit: the fastest speed of every kind; a farmer walking at a shy hen reaches her |
| R29 | WHEN a hen is picked, a level is won or a round is lost THE game SHALL play a different short sound for each, with feathers on a first pick. | browser: the state names the last sound; playtest: feathers seen, screenshot |
| R30 | WHEN the player presses M or the sound button THE game SHALL turn sound off or on, do nothing else, and keep that choice for the next visit. | browser: toggle by key and by button, also while paused and after a round; reload, still off |
| R31 | IF a sound cannot be loaded THEN THE game SHALL play on without it. | browser: sound requests blocked, a hen can still be picked, no uncaught error |
| R32 | THE repo SHALL say which engine each game uses, and give agents the rules for Three.js work, while the coin room and its Phaser checks keep working. | `npm run check` and the coin room's browser tests pass; unit: ESLint refuses an import of `three` in `src/logic/`; code-reviewer reads the skill |

How long a round lasts, and how hard each level feels, are for the user to judge when playing the
finished epic. The number of hens and all speeds are constants in one file.

## Assumptions

- A1: The page opens on Same Hen Twice. The coin room stays, on its own page `coin-room.html`, as the
  sample that keeps the Phaser rules and checks honest. The first version of this spec removed it.
- A2: "Real" means natural light, real grass, wood and sky, and believable movement. The hens and the farmer
  are modelled in our own code, because no free, realistic, animated hen or farmer was found. They will
  look well made, not photographed.
- A3: Level 1 has 5 hens, so that a new player can win it. The number stops at 30, which level 26 reaches,
  because more would not fit on a phone screen.
- A4: A loss repeats the same level. Nothing takes the player back except "Start from level 1".
- A5: Hens are about 0.8 metres long, twice their true size, so they can be seen and touched on a phone.
- A6: A pick is a deliberate press. Walking into a hen does nothing, since hens wander into the farmer and
  would lose rounds the player did not misplay.
- A7: The count is always shown. The memory test is which hens, not how many.
- A8: Personalities show only in how a hen moves, which gives an attentive player something to remember.
- A9: The best score is the fastest win of each level. There is no time limit.
- A10: Turning a phone during a round turns the view of the yard with it.
- A11: Approving this spec does not approve downloads. The user is asked in chat before T9 starts, with the
  files listed in design.md.
- A12: The task PRs merge into the epic branch without the user, so how it looks, moves and feels is judged
  on the epic PR. T9 posts its screenshots there, which is early enough to change course.

## Open questions

- none
