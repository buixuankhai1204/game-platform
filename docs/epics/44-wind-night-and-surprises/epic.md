---
id: 44-wind-night-and-surprises
title: Wind, Night and Surprises
issue: 44
status: integrating
merge_policy: human
approved_by: buixuankhai1204
approved_at: 2026-12-29T05:54:40Z
approved_spec_sha: 3b4b1f3f0a3d5aa5a8651627c08c4c552f9d8101
---

# Wind, Night and Surprises

## Problem and outcome

Same Hen Twice plays well, but its farm is a fence on an empty lawn, and every round feels the same. When
this is done, the same player walks the same farmer in a place that is alive: small trees and long grass
move in the wind, evening comes on level 2 and night on level 3, and from level 2 on something unplanned
happens now and then. A child throws a stone into the yard, a gust sweeps over it, or a big bird flies
through, and the hens run in ways nobody can predict. A round still lasts from half a minute to two minutes,
and a player who keeps watching can still follow every hen.

## Scope

- **In:** trees, bushes and grass around the yard; wind that moves them; day, evening and night by level; a
  lantern for the farmer; three surprises (stone, gust, bird) with a sound each; hens that run when
  frightened; a camera a little further back on large windows.
- **Out:** rain, snow and seasons; a sky in the picture, since the camera looks down; a day that changes
  during a round; background wind or music; obstacles inside the yard; a hen or farmer that gets hurt; new
  controls or settings; downloaded models or pictures; the coin room.

## Requirements

Lengths are metres in the yard. "The four windows" are 375 by 667, 667 by 375, 768 by 1024 and 1440 by 900
CSS px. "Plants" are trees, bushes and grass.

| ID | Requirement | Proven by |
|---|---|---|
| R1 | THE game SHALL show at least three trees, each with a quarter or more of its crown inside the picture and below the top bar, in each of the four windows. | unit: the planted trees projected in the four windows; playtest: screenshots of all four |
| R2 | THE game SHALL let no plant outside the fence, also when bent by the strongest gust, cover any part of the yard up to the farmer's height, and SHALL keep grass inside the fence under 0.12 metres high. | unit: every plant's outline, widened by its largest sway, seen from the camera of the four windows; the height of the tufts inside |
| R3 | WHERE the shorter side of the window is 720 CSS px or more THE game SHALL stand the camera 1.2 times as far away as the closest place that shows the whole yard, less so down to 480 CSS px, and not at all below that. | unit: camera distance at 480, 600 and 720; the existing checks of the whole yard and of the 20 CSS px hen still pass |
| R4 | WHILE a round is shown THE game SHALL sway trees and grass in a wind that rises and falls, with movement that depends on elapsed time and not on the number of frames. | unit: the wind at a time is the same however the time was cut; browser: the state's wind changes; playtest: numbered pictures 0.3 seconds apart |
| R5 | THE game SHALL play levels 1, 4, 7 and so on by day, levels 2, 5, 8 and so on in the evening, and levels 3, 6, 9 and so on at night, with the look in place on the first picture of the round. | unit: levels 1 to 7; browser: win a level by day and the next one opens in the evening |
| R6 | THE game SHALL keep every hen readable anywhere in the yard by day, in the evening and at night: the contrast between her body and the ground beside her SHALL be at least 1.3 to 1, in the full and the lighter picture. | playtest: game-reviewer measures the darkest and the farthest hen, one on earth, one on grass and one in a tree's shade, in screenshots of each light at 375 by 667 and 1440 by 900, once the real trees and grass stand (the least found by day before this epic is 1.38) |
| R7 | WHILE it is night THE game SHALL show the farmer carrying a lit lantern that lights the ground around them. | browser: the state says the lantern is lit on level 3 and not on 1; playtest: screenshot |
| R8 | WHILE a round of level 2 or higher is being played THE game SHALL start a first surprise 4 to 9 seconds after the timer starts, and each next one 8 to 15 seconds after the last one ended, never two at once and never the same kind twice in a row; level 1 SHALL have none. | unit: 200 rounds with different random numbers; browser: a level 2 round reaches a surprise |
| R9 | WHEN a stone surprise starts THE game SHALL show a child walk up behind the far fence, wind up and throw a stone that lands inside the yard at least 2 seconds after the child appeared and within 1 metre of where a hen stood when it was thrown, and then walk off. | unit: times and landing places for 200 throws, all inside the fence; browser: child and stone are in the picture below the top bar in the four windows |
| R10 | WHEN the stone lands THE game SHALL make every hen within 3 metres of it run away from it. | unit: hens at 2.9 and 3.1 metres; at least one hen runs after each of 200 throws |
| R11 | WHEN a gust surprise starts THE game SHALL bend the plants harder and blow leaves across the yard, and 1 second later SHALL make every hen run roughly the way the wind blows. | unit: no hen runs before 1 second, all do then; a hen with nothing in her way sets off within 40 degrees of the wind; browser: the state's wind is stronger in a gust |
| R12 | WHEN a bird surprise starts THE game SHALL fly a big bird across the yard at 5 metres per second and make each hen run from it when the point on the ground below it comes within 2 metres of her. | unit: only hens near its path run, each as it reaches her |
| R13 | WHILE a hen is frightened THE game SHALL make her run at 2.6 metres per second for 1 to 2 seconds, changing direction at random at least every 0.4 seconds, stay inside the fence, stand still while no way is free, and then go on wandering as before. | unit: distance per second with room to run, time, fence; two runs from the same place with other random numbers end more than 0.5 metres apart |
| R14 | WHILE hens are frightened THE game SHALL never bring two hens within 0.4 metres of each other, nor let two stay closer than 0.7 metres for a whole second, so that no two hens can be mistaken for each other as they pass. | unit: 60 simulated seconds with 6, 15 and 30 hens for each kind of surprise |
| R15 | THE game SHALL move frightened hens, the stone and the bird the same way at any frame rate from 4 frames per second up. | unit: a run and a throw advanced 4, 30 and 120 times per second, with the same random numbers, end within 0.05 metres |
| R16 | WHILE a hen is frightened THE game SHALL let the player pick her under the same rules as any other hen. | browser: a hen is picked while she runs, and the count rises |
| R17 | WHEN the game is paused or the tab is hidden THE game SHALL freeze the wind and any surprise, and go on from the same moment afterwards. | browser: pause in the middle of a throw, nothing in the state moves, resume, the stone lands |
| R18 | WHEN a round is over THE game SHALL let a surprise already begun finish without a sound and without moving a hen, start no new one, and clear it when the next round starts. | unit: a round that ends while the stone flies; browser: lose during a surprise, start again, none is left |
| R19 | WHEN a stone lands, a gust starts or a bird appears THE game SHALL play a different short sound for each, unless sound is off or could not be loaded. | browser: the state names the last sound; with sounds blocked the surprise still happens |
| R20 | THE game SHALL draw plants with at most 150,000 triangles in the full picture and 40,000 in the lighter one, in at most 15 draw calls, and keep swaying them in both. | unit: triangles and meshes counted in what the builders return for each picture, a mesh that casts a shadow counting twice |
| R21 | THE game SHALL prepare everything it draws while loading, so that no surprise and no change of light builds a new shader during play. | browser: no shader program is linked between "Playing" and the end of a night round with each surprise |
| R22 | THE game SHALL still download at most 6 MB before the first round can start. | browser: the existing test of the summed size |
| R23 | THE game SHALL draw at least 50 frames per second with 30 hens, also during a gust, in the full picture at 1440 by 900, in Chrome on the user's Mac. | playtest: in the final check of the epic, game-reviewer counts frames with `?surprise=gust` for 10 seconds, and within one gust, in a browser that uses the graphics card |

### Rules of Same Hen Twice that change

| Rule in `docs/epics/3-same-hen-twice/epic.md` | Now |
|---|---|
| R16, the yard is a sunny day | by day only; R5 to R7 add evening and night |
| R28, every hen is slower than 2 metres per second | a frightened hen runs at 2.6; the farmer walks at 3 and still catches her |

All its other rules hold, during surprises too.

## Assumptions

- A1: This is about Same Hen Twice, the game with chickens. The coin room does not change.
- A2: "Dark" means evening and night. It is a look, not a way to hide hens: the game is about watching all of
  them, and losing sight of one would turn memory into luck.
- A3: Light goes by level, not by the clock on the wall or during a round, so that each round looks the same
  from start to end and a player meets night on level 3.
- A4: "Unconditional things" are events the player does not cause and cannot foresee: which one, when, where,
  and which way each hen runs. "Something like that" is read as two more: a gust and a bird.
- A5: Stone and gust can be seen coming for a second or more, so that a player about to pick is not robbed.
  The bird needs no warning, since hens run only when it reaches them.
- A6: Level 1 stays calm, so that a new player learns the game first.
- A7: Nobody is hurt. The stone always hits the ground, and the hens are startled.
- A8: Trees are small orchard trees of about 3 metres. The camera looks steeply down, so taller ones would
  show only a trunk, and ones near the player would cover the yard.
- A9: Best times stay as they are, although surprises now make one round luckier than another.
- A10: "The new AI workflow" is this repo's own: this spec, then `/epic-run` with its agents and checks.
- A11: How the farm looks and feels is for the user to judge on the epic PR; the checks above only guard
  what can be measured.

## Open questions

- none
