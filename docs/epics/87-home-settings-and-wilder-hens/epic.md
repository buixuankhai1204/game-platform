---
id: 87-home-settings-and-wilder-hens
title: Home, Settings and Wilder Hens
issue: 87
status: integrating
merge_policy: human
approved_by: buixuankhai1204
approved_at: 2026-12-30T02:23:43Z
approved_spec_sha: 16201f776f91e56a03b9f219d89b25ddc52e1536
---

# Home, Settings and Wilder Hens

## Problem and outcome

Same Hen Twice drops the player into a round the moment it has loaded. It has no home screen, no settings and
no music, its hens are easy to foresee, a thrown stone worries only the few hens beside it, and its eagle is a
stiff toy that slides across the yard. When this is done the page opens on a home screen over the living farm,
where the player goes on at their level, chooses an earlier one, sets music, sounds and how wild the hens are,
or reads how to play. Hens walk further and turn when nobody expects it, a stone upsets the whole yard, and an
eagle stoops out of the sky. A round still lasts from half a minute to two minutes.

## Scope

- **In:** home screen, level list, settings, how to play, credits; new pause and result cards; one look for
  all of them; music and farmyard sounds made in code; volumes; three tempers for the hens; a stronger stone;
  a new eagle with a new flight and cry.
- **Out:** full screen, languages, accounts and online scores; a choice of picture quality; stars, coins, shops
  and unlockable things; other yards or farmers; a hen or person that gets hurt; downloaded music, fonts,
  models or pictures; changes to gust and child; the coin room.

## Requirements

Lengths are metres in the yard. "The four windows" are 375 by 667, 667 by 375, 768 by 1024 and 1440 by 900
CSS px. "Menus" are the home screen, the pause and result cards, and the four panels: levels, settings, how to
play, credits.

| ID | Requirement | Proven by |
|---|---|---|
| R1 | WHEN loading is done THE game SHALL show a home screen with its name and the buttons "Play level N", "Levels", "Settings", "How to play" and "Credits", N being the highest level reached, over the yard of that level with its hens wandering, no timer running and no surprise coming. | unit: loading leads home; browser: open, hens move, time stays 0:00.0; reload after winning level 1 says "Play level 2" |
| R2 | WHEN the player presses "Play level N" THE game SHALL start a round of that level within one second, without loading anything and without that press picking a hen, walking the farmer or starting the timer. | unit; browser: by tap, by Enter and by Space |
| R3 | WHEN the player opens "Levels" THE game SHALL show every level from 1 to the highest reached, 12 to a page, opened on the last page, each with its best time for the chosen hens if it has one, and SHALL start the one that is pressed. | unit: pages for 1, 12, 13 and 30 levels; browser: from level 3 reached, level 1 starts with 5 hens |
| R4 | WHEN a level is started from "Levels" THE game SHALL keep the highest level reached and all best times, also after "Start again". | browser: with level 3 reached start level 1, start it again, win it, reload: home says "Play level 3" |
| R5 | WHILE a round is paused THE game SHALL offer "Go on", "Start again", "Settings" and "Home": "Start again" starts a new round of the same level, "Home" gives the round up and shows the home screen. | unit; browser: each button |
| R6 | WHEN a round is over THE game SHALL show a card with the level, the time, "New best!" when it is one, and the buttons "Next level" or "Try again", and "Home", while Space or a tap beside the buttons still goes on as before. | unit; browser: win and lose, go on by Space, by tap, by each button |
| R7 | WHILE a panel is open THE game SHALL take no pick, no step and no tap for the round or screen under it, and WHEN "Back" or Escape is pressed THE game SHALL return to the screen it was opened from. | unit: open and back from home and from pause; browser: a tap beside an open settings panel changes nothing |
| R8 | WHEN Escape is pressed during a round THE game SHALL pause it; while paused with no panel open Escape SHALL go on; on a result card Escape SHALL go home. | browser: Escape in a round, while paused, with settings open over pause, on a won and on a lost card |
| R9 | WHILE a menu is shown THE game SHALL let the player reach every control with Tab or the up and down arrows, press it with Enter or Space, change a slider or choice with the left and right arrows, and show which control has the focus. | browser: a whole visit by keyboard: home, settings, back, levels, a round |
| R10 | THE game SHALL show every menu whole, without scrolling, with text at least 14 CSS px high, buttons and sliders at least 44 CSS px high, and text that stands out from its background by at least 4.5 to 1, in the four windows. | browser: measured in the four windows; unit: contrast of the colour pairs used; playtest: screenshots |
| R11 | THE settings panel SHALL offer "Music" and "Sounds" from 0 to 10, "All sound" on or off, and "Hens": "Calm", "Lively" or "Wild", with a line that says what each of the three means. | browser: the controls and their names for a screen reader |
| R12 | WHEN a setting is changed THE game SHALL keep it for the next visit, and SHALL use music, sounds and sound on or off at once, and "Hens" from the next round on, saying so when the panel was opened from a paused round. | unit: what is kept; browser: change, reload, still so; change "Hens" while paused, the round goes on as it was |
| R13 | IF the browser refuses storage, or a kept value is missing or cannot be read, THEN THE game SHALL use level 1, no best times, sound on, music 5, sounds 8 and lively hens for just that value, and play on. | unit: each value broken alone, and a save of the version before; browser: storage blocked |
| R14 | THE game SHALL keep best times apart for calm, lively and wild hens, and count the best times kept before this epic as calm ones. | unit: an old save; a win with lively hens leaves the calm best alone |
| R15 | WHEN the player has pressed a key or button for the first time, unless sound is off or music is 0, THE game SHALL play a quiet tune that repeats without a gap or click, at half its loudness while a round is paused. | unit: every note lies inside the loop and the ending rings into the start; browser: the rendered loop is not silent, never louder than 0.9 and does not jump at its seam by more than 0.02 |
| R16 | WHILE a round or the home screen is shown and sound is allowed THE game SHALL play farmyard sounds that fit the light: birdsong by day, few birds and first crickets in the evening, crickets at night. | unit: which sounds belong to which light; browser: the state names them on levels 1, 2 and 3 |
| R17 | WHEN the tab is hidden THE game SHALL be silent, and SHALL go on with music and farmyard sounds when it is seen again. | browser: the audio is suspended and running |
| R18 | THE game SHALL let short sounds overlap without cutting one another off, and play a wooden knock for each button pressed in a menu. | unit: two sounds started together both play; browser: the state names the last sound |
| R19 | IF music, farmyard sounds or a sound file cannot be made or loaded THEN THE game SHALL play on without it. | unit and browser: audio blocked, a round is won, no uncaught error |
| R20 | THE game SHALL let hens walk further the wilder they are: with 6 hens and no surprise the middle walk between two stops SHALL be 2 to 3 metres long when calm, at least 4 when lively and at least 6.5 when wild. | unit: 8 runs of 120 simulated seconds for each temper |
| R21 | THE game SHALL make hens harder to foresee the wilder they are: a guess that a walking hen goes straight on is off after 2 seconds by a middle distance at least 1.3 times that of calm hens when lively and 1.9 times when wild. | unit: the same runs |
| R22 | THE game SHALL move calm hens exactly as today when nothing frightens them. | unit: the existing test of the flock's movement, unchanged |
| R23 | WHILE hens of any temper wander, or are uneasy, THE game SHALL keep each slower than 2 metres per second, inside the fence, and pecking at least every 15 seconds, and SHALL move them the same way at any frame rate from 4 frames per second up. | unit: 6, 15 and 30 hens for each temper; a stretch cut 4, 30 and 120 times per second ends within 0.05 metres |
| R24 | WHEN a stone lands THE game SHALL make every hen within 5 metres of it run away for 2 to 3.5 seconds with feathers flying. | unit: hens at 4.9 and 5.1 metres, and the time; browser: hens run and feathers fly |
| R25 | WHEN a stone lands THE game SHALL make every hen in the yard uneasy for 8 seconds, in which she walks faster, stops for less time and turns more often than a calm hen. | unit: distance in the 8 seconds after a stone, beyond its 5 metres, is at least 1.5 times that of calm hens |
| R26 | WHILE hens of any temper wander, run or are uneasy, THE game SHALL never bring two within 0.4 metres of each other, nor let two stay closer than 0.7 metres for a whole second. | unit: 6, 15 and 30 hens, each temper, with stones and with gusts |
| R27 | WHEN the eagle comes THE game SHALL fly it in from 3 metres outside the fence at 5 metres height, down to 2.2 metres within 3 metres of a hen chosen at random, whom it passes over, and up and away on the far side, at 4 to 8 metres per second over the ground and fastest near its lowest point. | unit: 200 flights, also over hens in corners and along the fence: height, speed, no jump, the same however time is cut |
| R28 | THE eagle SHALL pass above the trees, never lower than 3.3 metres where it is more than 1.2 metres outside the fence, and SHALL cover the whole of a standing hen, as the camera of the four windows sees her, for at most half a second. | unit: 200 flights; the eagle's outline and a hen's, projected |
| R29 | THE eagle SHALL draw its wings in while it drops, spread wings and tail and reach its feet forward at the lowest point, and climb with deep wing beats, with no pose held stiff for more than half a second. | unit: pose by time, and its change between frames; playtest: numbered pictures 0.1 seconds apart |
| R30 | THE eagle SHALL look like a golden eagle seen from above: 1.8 metres of broad wings whose feathers overlap, with spread "fingers" at the tips, a hooked beak on a head that grows out of the shoulders, no stripes brighter than its nape, and a shadow of the same shape. | unit: size, and at most 8,000 triangles; playtest: game-reviewer compares pictures at phone and desktop size with the Look table; the user judges it on the epic PR |
| R31 | THE game SHALL still download at most 6 MB before the first round can start, and build no shader after loading. | browser: the existing tests of both |
| R32 | THE credits panel SHALL name everyone whose work the game uses, and its license. | unit: every author in `credits.json` that is not us is named |

### Rules of the epics before that change

| Rule | Now |
|---|---|
| Epic 3, R11: a round over leads on by Space or tap | still so, and by buttons (R6) |
| Epic 3, R12: the page starts at the level reached | it opens on the home screen, which offers that level (R1) |
| Epic 3, R13: "Start from level 1" on the pause panel | gone; "Levels" starts any level and loses nothing (R3, R4) |
| Epic 3, R27: a dawdler mostly pecks | calm ones do; wilder dawdlers walk more, and still least of all kinds (R20) |
| Epic 3, R23: P, Space or a tap beside the buttons goes on | still so while no panel is open (R7) |
| Epic 3, R25 and R26: best times, defaults | best times apart by temper, more defaults (R13, R14) |
| Epic 44, R10 and R13: a stone reaches 3 metres, hens run 1 to 2 seconds | 5 metres and 2 to 3.5 seconds for a stone (R24); gust and eagle as before |
| Epic 44, R12: the bird flies at 5 metres per second, always as high | R27; it still frightens hens within 2 metres of the point below it |
| Epic 44, R17: pause freezes wind and surprises | still so; music goes on quietly (R15) |

All their other rules hold.

## Assumptions

- A1: "Throw the store" in the request means the stone the child throws: it should frighten the hens more.
- A2: The "eagle" is the bird of epic 44. It is drawn as a golden eagle. It still catches nobody.
- A3: One choice of three tempers is clearer than separate numbers for distance and surprise. "Lively" is what a
  player gets without choosing, because today's movement is the one found too easy to foresee.
- A4: Surprises, their waits and which levels have them stay as they are.
- A5: Stones upset hens of every temper alike, so that a stone is felt in the wildest yard too.
- A6: Music is composed and played by our own code, so it needs no download and no one else's license. If the
  user does not like it on the epic PR, a CC0 or CC BY track can take its place, with their yes to the download.
- A7: Letters come from the round fonts a device already has. A font of our own would be a download.
- A8: Old saves stay valid. A player who last pressed "Start from level 1" goes on from the level kept then.
- A9: How the menus, eagle and music look, sound and feel is for the user to judge on the epic PR.

## Open questions

- none
