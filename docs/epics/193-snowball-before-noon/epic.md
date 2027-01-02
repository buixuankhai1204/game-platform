---
id: 193-snowball-before-noon
title: Snowball Before Noon
issue: 193
status: integrating
merge_policy: human
approved_by: buixuankhai1204
approved_at: 2027-01-02T03:54:10Z
approved_spec_sha: 5a752738efb2822f8000be0aebe734106cf83567
---

# Snowball Before Noon

Batch: #192, continue with /clones

### 1. Snowball Before Noon (`before-noon`)

- **Source:** [斬撃豆腐 (Zangeki Tofu)](https://apps.apple.com/jp/app/id6852195348), released 2026-12-27, 6 days old; a browser version came out on 2026-12-19
- **Numbers:** in 1 of 5 countries (jp), best rank 4, 191.7 ratings a day; the press in Japan and Taiwan and kottke.org wrote about the browser version
- **Loop:** Slide left and right out of the way of strips that are announced a moment before they strike, because whatever they touch is gone from your body for good; quicker, wider and crossing strips make it harder.
- **Taken:** dodging announced straight strikes with a body that loses exactly the part that was hit
- **Ours:** a snowball rolling down through a wood on a spring morning, seen from above, and sunbeams that fall between the trees and melt it; no kitchen, no blades, no opponent, and an endless slope in place of a short way to a goal. Our rules: patches of old snow in the shade freeze lost parts back on, and mostly lie where the next beam will fall; and the sun climbs, so the beams grow wider towards noon. There is always a way through without a hit.
- **Controls:** touch: drag left and right with one thumb; keyboard: left and right arrow keys
- **Ends when:** too little snow is left to roll on; the score counts metres
- **Tasks:** 3

## Problem and outcome

Somebody with a spare minute and one free thumb steers a snowball down through a wood on a spring morning, out of the way
of sunbeams that melt it. A round lasts half a minute for a newcomer and one to two minutes for a practised player; the next one
starts at once.

## Scope

- **In:** one endless slope at `before-noon.html`; announced beams, alone and crossing; a body that loses exactly what was
  hit; patches of old snow; the climbing sun; touch and keyboard; best score; sounds made in the browser.
- **Out:** levels, a goal at the end of the slope, opponents, other players, a sword or any way to block, hints, coins, ads,
  downloaded art, a menu that lists all games.

## Requirements

| ID | Requirement | Proven by |
|---|---|---|
| R1 | WHILE the first finger is down THE game SHALL move the ball left and right by as much as the finger moves, no faster than its top speed and never off the slope. | unit: target, top speed, both edges; browser: a drag |
| R2 | WHILE the left or the right arrow key is held THE game SHALL roll the ball that way at its top speed, and WHEN the key is let go THE ball SHALL stop. | unit: distance for a held time, in one step and in many; browser: each key |
| R3 | WHEN beams are about to fall THE game SHALL show exactly where, for the whole time of the announcement, before they strike. | unit: the beams that strike are the ones announced; browser: announced beams are published; evidence |
| R4 | WHEN beams strike THE game SHALL take from the ball exactly the snow that lies in one of them, for good unless R7 gives it back. | unit: each cell in and beside straight, slanted and crossing beams; browser: a ball that stands still loses snow |
| R5 | THE game SHALL only announce beams that leave a place where a whole ball is not hit, and that the ball can reach in less than half the time of the announcement from where it is. | unit: 200 seeds, at the start, at noon and long after it: a ball that goes there loses nothing |
| R6 | THE game SHALL aim one beam of each announcement at snow the ball still has, or at the place of the patch when R8 asks for it, so that standing still is no way to play. | unit: a ball that never moves loses snow at every strike without a patch, over 200 seeds |
| R7 | WHEN the ball rolls over a patch of old snow THE game SHALL give back up to 40 lost cells, those nearest to the middle first, never more than a whole ball. | unit: none lost, few lost, many lost; at the reach of the patch and just past it; browser: a patch rolled over |
| R8 | THE game SHALL let a beam cover the place where the patch passes the line of the ball for three of every four patches, late enough that the ball can roll over the patch and still get out of every beam. | unit: 200 seeds: three patches in a row are aimed at and the fourth is not; a ball that rolls over the patch and then to its way out loses nothing |
| R9 | WHILE the sun climbs to noon THE game SHALL make beams wider, more slanted and more, the announcement shorter and the slope faster, as the table in `design.md` says. | unit: the table at its limits and halfway |
| R10 | WHILE a round is played THE game SHALL count the metres rolled and show them, the place of the sun and how much snow is left. | unit: metres in one long step and many short ones; browser: published and on screen |
| R11 | WHEN less than a fifth of a whole ball is left THE game SHALL end the round. | unit: the last cell above and below the limit; browser: a round played to its end |
| R12 | WHEN the page has loaded THE game SHALL show its name, what to do in one sentence, how to start and to pause, the best score and a small still picture of the game, and SHALL start a round at a tap or Space. | browser: the words on the ready screen; a round starts by each; game-reviewer: the picture |
| R13 | THE game SHALL keep the words of each screen clear of each other, and on the ready and the over screen clear of the board and the picture, also where the system font is wide; the words of a paused round SHALL stand on a plate over the dimmed board. | browser: bounds of texts, board and picture in usual and in wide letters, on the ready, the paused and the over screen |
| R14 | WHEN P is pressed, the pause mark is tapped or the tab is hidden during a round THE game SHALL stand still and change nothing of the round until the player goes on with a tap, Space or P. | unit: paused rounds do not change; browser: pause by each way, hide and come back |
| R15 | WHEN a round has ended THE game SHALL show that too little snow was left, the score and the best score, and only from half a second later SHALL a tap or Space lead back to the ready screen with a fresh round. | unit: 499 ms and 500 ms; browser: the words of the over screen; three rounds in a row |
| R16 | THE game SHALL keep the best score over a reload; IF storage refuses THEN THE game SHALL play on and keep it until the page is closed. | browser: reload; storage that throws |
| R17 | THE game SHALL show every text and the whole width the ball can roll on inside an upright 375x667 screen, and SHALL stay whole and centred when the phone is turned in a round. | browser: bounds at 375x667 and 667x375; evidence |
| R18 | THE game SHALL be playable from start to restart by touch alone and by keyboard alone. | browser: one whole round by each |
| R19 | WHEN a tap and a key, or two fingers, arrive in one frame THE game SHALL act once; a held Space or P SHALL act once. | browser: both cases |
| R20 | WHEN beams strike, snow is lost, a patch is rolled over or the round ends THE game SHALL play its own sound through the node that mutes the game. | browser: the tones of a round, as in the starter |
| R21 | THE game SHALL load no picture and no sound file; IF the browser gives no Web Audio THEN THE game SHALL play on without sound. | code review: nothing is loaded; browser: a round without `AudioContext` |

## Assumptions

- A1: "Exactly the snow that lies in a beam" is judged by cells of 10 by 10 units, 5 px on the phone: a cell is hit when its
  middle lies in the beam. Parts that are cut apart both stay and roll on together.
- A2: The ball is shown rolling, but its shape does not turn: a hole stays where it was hit, so the player can plan with it.
- A3: The first finger that goes down steers, also the one that starts or resumes the round, from where the ball is at that
  moment. Other fingers steer nothing, but may tap the pause mark. A lifted finger leaves the ball where it is. When the
  pause begins the finger steers no more until it goes down again.
- A4: While a finger steers, arrow keys do nothing. With both arrow keys held the one pressed last counts, and the other one
  again when that is let go. Keys held when a round starts or resumes count from that moment.
- A5: The numbers in the tables of `design.md` are starting values, found with a simulation of players of different skill. A
  task may change one when its tests or play show it is wrong, and says so in its pull request; the requirements stay.
- A6: There is no asset that can fail to load: pictures are drawn in code and sounds are made with Web Audio, as in
  the starter.
- A7: Turned sideways the whole game is shown smaller in the middle, which is allowed to be small: upright is how it
  is meant to be played.
- A8: R19 is about starting, pausing, resuming and restarting, not about steering.
- A9: The score counts whole metres. After noon the slope goes on and only the announcement still gets shorter.

## Open questions

- none
