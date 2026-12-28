---
id: 3-same-hen-twice
title: Same Hen Twice
issue: 3
status: in-review
merge_policy: human
approved_by:
approved_at:
approved_spec_sha:
---

# Same Hen Twice

## Problem and outcome

A player with a couple of spare minutes, on a phone or a laptop, walks a farmer among ten wandering
hens and picks each of them exactly once. A picked hen stays in the flock and looks like every other
hen, so the player has to track and remember. Picking a hen a second time loses the round; picking all
ten wins it. A won round is meant to last one to two minutes, and the next one starts at once.

## Scope

- **In:** one farmyard, one flock of ten hens, keyboard and one-finger play, win, lose, restart, pause,
  a round timer with a best time kept on the device, four hen personalities, our own art, sounds and
  effects.
- **Out:** harder levels, more or fewer hens, difficulty settings, a menu, music, online scores,
  accounts, a way to play the old coin room.

## Requirements

"Units" are game units; the field of view is 320 by 480 of them.

| ID | Requirement | Proven by |
|---|---|---|
| R1 | WHILE an arrow key is held, or a finger is held down on the yard, THE game SHALL walk the farmer that way, or towards the finger, at 90 units per second and never past the fence. | unit: one second of walking covers 90 units, and none past the fence; browser: the farmer moves by key and by pointer |
| R2 | WHILE a round is being played THE game SHALL keep ten hens wandering inside the fence, each pecking on the spot at least once every 15 seconds, and no two hens SHALL stay closer than 20 units for a whole second. | unit: 60 simulated seconds, checked for all three |
| R3 | THE game SHALL move the farmer and the hens the same distance per second at any frame rate. | unit: the same farmer walk, and the same stretch of a hen walking, stepped at 30 and at 120 frames per second, end within 1 unit |
| R4 | WHILE a hen is within 36 units of the farmer THE game SHALL draw a ring under the nearest such hen, whether or not she was picked before. | unit: nearest in reach, none out of reach, picked hens included; browser: the state names the ringed hen |
| R5 | WHEN the player presses Space THE game SHALL pick the ringed hen; WHEN the player touches within 20 units of a hen in reach THE game SHALL pick the one nearest the finger and not walk until the finger lifts. | unit: which hen a touch means; browser: a pick by key and a pick by pointer, with the farmer standing still |
| R6 | WHEN a hen is picked for the first time THE game SHALL make her hop and raise the count shown as "Picked 3/10", and within 0.6 seconds she SHALL look like every other hen, apart from the ring any hen in reach can have. | browser: the count rises; screenshot 0.6 seconds after a pick shows no mark but the ring |
| R7 | IF a pick comes within 0.6 seconds of the previous one THEN THE game SHALL ignore it, so that a double press never loses a round. | unit: picks at 0.59 and 0.6 seconds; browser: a double press of Space leaves one hen picked and the round going |
| R8 | WHEN the tenth different hen is picked THE game SHALL end the round as won. | unit: won on the last hen, not before; browser: a full round won with the pointer and one won with keys |
| R9 | IF a hen that was already picked is picked again THEN THE game SHALL end the round as lost, put a red ring around that hen, and put a yellow dot above every hen that had been picked. | unit: lost, and which hen; browser: lose on purpose, screenshot |
| R10 | WHEN a round is over and at least 0.5 seconds have passed THE game SHALL start a new round on the next Space or tap outside the buttons, within one second and without loading anything. | browser: the count is 0 of 10 again after Space and after a tap; a press at once does not restart |
| R11 | THE game SHALL fit a 375 by 667 screen without scrolling, with text at least 14 CSS pixels high and buttons at least 44 CSS pixels wide and high. | browser: canvas and button sizes at 375 by 667; playtest: a screenshot at that size reads well |
| R12 | IF an image cannot be loaded THEN THE game SHALL say so and try again on the next tap or Space. | browser: the image request is blocked, the message shows, the request is allowed, a tap starts the round |
| R13 | WHEN the player presses P or the pause button, or the tab is hidden, during a round THE game SHALL freeze the farmer, the hens and the timer and show "Paused". | browser: nothing moves while paused, by key, by button and by a hidden tab |
| R14 | WHEN the player presses P or Space, or taps outside the sound button, while paused THE game SHALL go on from the same state, without that press picking a hen or walking the farmer. | browser: positions and count are the same just after resuming |
| R15 | WHILE a round is being played THE game SHALL show the time since the player's first move or pick, cut off (not rounded) to a tenth of a second. | unit: 0 s is "0:00.0", 59.95 s is "0:59.9", 60 s is "1:00.0"; browser: 0:00.0 until the first input, then rising |
| R16 | WHEN a round is won in less time than the best on this device, or for the first time, THE game SHALL keep that time as the best and show "New best!"; IF there is a best THEN THE game SHALL show it as "Best 0:58.3" beside the timer from the start of every round. | unit: faster, slower, equal and first; browser: win, reload, the best is beside the timer |
| R17 | IF the browser refuses storage or holds a value that is not a time THEN THE game SHALL play as if there were no best yet. | unit: unreadable values; browser: a round starts and is won with storage blocked |
| R18 | THE game SHALL give each round four wanderers, two dawdlers that mostly peck, two sprinters that move in quick bursts, and two shy hens that walk away from a farmer closer than 60 units, all looking alike. | unit: the mix; each kind's distance covered in 60 simulated seconds; a shy hen's distance from the farmer grows |
| R19 | THE game SHALL keep every hen slower than the farmer, so that any hen can be caught. | unit: every kind stays under 60 units per second |
| R20 | WHEN a hen is picked, a round is won or a round is lost THE game SHALL play a different short sound for each, with feathers on a pick. | browser: the state names the last sound; playtest: feathers seen, screenshot |
| R21 | WHEN the player presses M or the sound button THE game SHALL turn sound off or on, do nothing else, and keep that choice for the next visit. | browser: toggle by key and by button, also while paused and after a round; reload, still off |
| R22 | IF a sound cannot be loaded THEN THE game SHALL play on without it. | browser: sound requests blocked, a hen can still be picked, no uncaught error |

A won round taking one to two minutes is a target for tuning, not a rule: the user checks it when
playing the finished epic, and the number of hens and their speeds are constants.

## Assumptions

- A1: The game replaces the coin room, which was the starter's sample. The page opens on the farm; the
  old room stays only as a test fixture for the map checker. Several games side by side is a separate
  piece of work.
- A2: Ten hens. It is one constant, so playing can change it.
- A3: A pick is a deliberate press. Walking into a hen does nothing, since hens wander into the farmer
  and would lose rounds the player did not misplay.
- A4: The count is always shown. The memory test is which hens, not how many.
- A5: Personalities show only in how a hen moves. That gives an attentive player something to remember
  without marking anyone.
- A6: The best score is the fastest win. There is no time limit, and a lost round has no score.
- A7: The game is upright. On a wide screen it is centred with empty sides; on a phone held sideways it
  works but is small.
- A8: All art and sound is made by scripts in this repo, so nothing is downloaded.

## Open questions

- none
