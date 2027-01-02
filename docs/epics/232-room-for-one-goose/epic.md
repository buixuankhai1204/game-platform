---
id: 232-room-for-one-goose
title: Room for One Goose
issue: 232
status: running
merge_policy: human
approved_by: buixuankhai1204
approved_at: 2027-01-02T12:22:20Z
approved_spec_sha: b9ccc16b3953c948584c366a155027c11f2665e5
---

# Room for One Goose

Batch: #229, continue with /clones

### 3. Room for One Goose (`one-goose`)

- **Source:** [初見殺し合流](https://playshelfgames.com/en/g/game42gouryu/), posted 2026-12-28, 5 days old
- **Numbers:** found by web search; about 6,200 likes and 2.4 million views on X, as counted by Playshelf
- **Loop:** Hold to speed up and let go to slow down, so that you reach a gap in a moving line at the line's own speed before your way ends; faster lines and smaller gaps make it harder.
- **Taken:** matching speed and place to join a moving line before the lane runs out
- **Ours:** a late goose joins one passing flock after another over autumn fields; tired geese fall back, so gaps open and close while you aim for them, and headwind and tailwind change how fast you gain speed; no fixed list of 20 places, the flocks are made by rule
- **Controls:** touch: hold and let go anywhere; keyboard: hold Space
- **Ends when:** you bump into a goose or the open sky in front of you ends; the score is the flocks joined in a row
- **Tasks:** 3

## Problem and outcome

Somebody with a spare minute and one free thumb flies a late goose into one passing flock after another. A first round lasts
about three quarters of a minute and four or five flocks, a good one a minute and a half and about twelve flocks; a new
one is two taps away.

## Scope

- **In:** one endless row of flocks at `one-goose.html`; a goose steered by one button; gaps that tired geese close and open;
  a cloud bank that ends the open sky; headwind and tailwind; flocks made by rule; touch and keyboard; best score; sounds made
  in the browser.
- **Out:** a list of places or levels, steering up, down or sideways, strength or fuel, a speedometer, going back to an earlier
  flock after a mistake, other players, hints, coins, ads, music, downloaded art, a menu that lists all games.

## Requirements

"The flock's speed", "room", "turning in" and "the point of no return" are explained with their numbers in `design.md`, "What
counts".

| ID | Requirement | Proven by |
|---|---|---|
| R1 | WHILE a finger or Space is held THE game SHALL make the goose faster, and WHILE none is held THE game SHALL make it slower, between a lowest and a highest speed. | unit: speed and way for a held and a free time, both limits, one long step and many short ones; browser: each of both |
| R2 | WHILE there is headwind THE goose SHALL gain speed slower and lose it faster than in calm air, and WHILE there is tailwind the other way round. | unit: gain and loss in the three winds |
| R3 | WHILE a flock passes THE game SHALL keep every gap, our goose and, from the first moment, the edge of the cloud bank on the screen. | unit: 200 seeds: every room lies between the first and the last place in view, before and after every fall; browser: bounds at 375x667 |
| R4 | WHILE our goose has room beside it and its speed fits the flock's THE game SHALL turn it in, and WHEN one of the two is lost before the point of no return THE game SHALL let it lean back to its own sky without harm. | unit: room and speed just inside and just outside their limits; lost shortly before the point |
| R5 | WHEN our goose is past the point of no return THE game SHALL count it as joined when it reaches the line, and as a bump when it touches a goose before that, whatever its speed. | unit: one unit inside and outside of a touch, the last moment of the way; browser: a flock joined |
| R6 | WHEN our goose has joined THE game SHALL count one flock and bring the next one within 1.2 seconds. | unit: count and time; browser: two flocks in a row |
| R7 | WHEN our goose bumps into a goose, or the cloud bank reaches its beak before the point of no return, THE game SHALL end the round. | unit: each end, and the bank arriving just before, in the same tick as and just after the point; browser: a round that ends in the cloud |
| R8 | WHEN a goose gets tired THE game SHALL show it for 0.9 seconds and then let it fall back, so that the room behind it closes and as much room opens ahead of it; WHILE our goose is past the point of no return THE game SHALL let nobody fall back. | unit: the sign, the way, the number of rooms before and after, the stop; browser: a tired goose is published; evidence |
| R9 | THE game SHALL only send flocks in which a steady flyer, as `design.md` defines it, joins from where our goose starts, with at least 0.6 seconds left before the cloud bank. | unit: 200 seeds at every fifth flock from 0 to 60: the steady flyer joins; the plain flock at every number and in every wind |
| R10 | THE game SHALL let our goose past the point of no return only where holding for the rest of the way in, or letting go for the rest of it, joins without a touch, and SHALL never let it get there while the button is only held or only free. | unit: a grid of places, speeds and winds at the point in a gap of 205: one of the two buttons joins; gaps just under and just at 205, standing and during a fall; 40 seeds at 61 levels with the button held, and free |
| R11 | WHILE the number of flocks joined grows THE game SHALL make the flocks faster, the gaps smaller, the cloud bank quicker and more geese tired, and bring wind, as the table in `design.md` says. | unit: the table at 0, 20, 40 and between |
| R12 | WHILE a round is played THE game SHALL show the flocks joined, the wind by an arrow and a word, and by a mark at the goose's wings whether its speed fits. | browser: published and on screen; game-reviewer: the mark |
| R13 | WHEN the page has loaded THE game SHALL show its name, what to do in two short sentences, how to start and to pause, the best score and a small still picture of the game, and SHALL start a round at a tap or Space. | browser: the words on the ready screen; a round starts by each; game-reviewer: the picture |
| R14 | THE game SHALL keep the words of each screen clear of each other, on the ready screen clear of the picture and on the over screen clear of the goose, also where the system font is wide; the words of a paused round SHALL stand on a plate over the dimmed sky. | browser: bounds of texts, picture, goose and plate in usual and in wide letters, on the ready, the paused and the over screen |
| R15 | WHEN P is pressed, the pause mark is tapped or the tab is hidden during a round THE game SHALL stand still and change nothing of the round until the player goes on with a tap, Space or P. | unit: paused rounds do not change; browser: pause by each way, hide and come back |
| R16 | WHEN a round has ended THE game SHALL say whether it was a bump or the end of the open sky, and show the score and the best score, and only from half a second later SHALL a tap or Space lead back to the ready screen with a fresh round. | unit: 499 ms and 500 ms; browser: the words after the cloud, and after a bump; three rounds in a row |
| R17 | THE game SHALL keep the best score over a reload; IF storage refuses THEN THE game SHALL play on and keep it until the page is closed. | browser: reload; storage that throws |
| R18 | THE game SHALL show every text and every gap inside 375x667, 844x390 and 1920x950, and SHALL stay whole and centred when the window changes in a round, with fields and cloud drawn to every edge. | browser: bounds at the three sizes and after a change in a round; evidence; game-reviewer: the edges |
| R19 | THE game SHALL be playable from start to restart by touch alone and by keyboard alone. | browser: one whole round by each |
| R20 | WHEN a tap and a key, or two fingers, arrive in one frame THE game SHALL act once; WHEN a hold is broken by a pause, the end of a round or a window that loses the keyboard THE game SHALL count only a new press as held. | unit: the button after pause and restart; browser: both in one frame, Space held through a pause and through the end, a blurred window |
| R21 | WHEN a flock comes, a goose gets tired, our goose starts to turn in from its own sky, joins, bumps or runs out of sky THE game SHALL play its own sound through the node that mutes the game. | browser: the tones of a round, as in the starter; a turn that starts twice within a second sounds once |
| R22 | THE game SHALL load no picture and no sound file; IF the browser gives no Web Audio THEN THE game SHALL play on without sound. | code review: nothing is loaded; browser: a round without `AudioContext` |

## Assumptions

- A1: The brief does not say what makes the goose change over to the line. It does so by itself, as there is one button only;
  `design.md` says when. Before the point of no return it can touch nobody.
- A2: The press that starts or resumes a round is a hold as well, until it ends. A hold lasts as long as any finger or Space
  is down: with two fingers down, lifting one changes nothing. A finger on the pause mark holds nothing. A finger that leaves the
  page or is taken away by the system counts as lifted.
- A3: The button keeps its meaning between two flocks: what is held when the next flock arrives counts from that moment.
- A4: The end of the open sky is a cloud bank that drifts the same way as the flock, but slower, so that it can be seen coming
  for the whole time. It hides only our goose's own sky; the flock passes beside it.
- A5: The flock is a line longer than the screen, so there is no free place at its head or its tail. Joining means: between two
  geese.
- A6: Our goose never falls out of the picture: at the lowest place in view it flies as fast as the flock. There is no room
  beside that place, so waiting there wins nothing.
- A7: The numbers in the tables of `design.md` are starting values, found with a simulation of players of different skill. A
  task may change one when its tests or play show it is wrong, and says so in its pull request; the requirements stay.
- A8: There is no asset that can fail to load: pictures are drawn in code and sounds are made with Web Audio, as in the starter.
- A9: Turned sideways the whole game is shown smaller in the middle, which is allowed to be small: upright is how it is meant
  to be played.
- A10: Nothing shakes and nothing flashes, so there is no second look for reduced motion.

## Open questions

- none
