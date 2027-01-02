---
id: 230-a-bell-for-the-newt
title: A Bell for the Newt
issue: 230
status: running
merge_policy: human
approved_by: buixuankhai1204
approved_at: 2027-01-02T12:22:20Z
approved_spec_sha: 1fe47f9e15b88d8fb5dfc2151916d45eb4fd3349
---

# A Bell for the Newt

Batch: #229, continue with /clones

### 1. A Bell for the Newt (`newt-bell`)

- **Source:** [洗面器チャレンジ](https://playshelfgames.com/en/g/sink-the-washbasin/), posted 2026-12-26, 7 days old
- **Numbers:** found by web search; about 6,600 likes and 1.9 million views on X, as counted by Playshelf
- **Loop:** Hold to press a bell full of air down into the water and shift your thumb to keep it level, because air escapes whenever it leans; the deeper it goes, the harder it pushes back.
- **Taken:** pressing something buoyant down while keeping it level, so that its air stays in
- **Ours:** a newt goes down in a glass bell to see the bottom of a garden pond, drawn in flat greens with lamplight; bubbles rising from the weeds can be caught under the rim and give air back, and slow currents push from one side, shown before they arrive
- **Controls:** touch: hold, and drag left or right; keyboard: hold Space, left and right arrows
- **Ends when:** the bell has no air left; the score is the greatest depth
- **Tasks:** 3

## Problem and outcome

Somebody with a spare minute and one free thumb presses a glass bell with a newt in it down into a garden pond and keeps it
level, so that its air stays in. A first round lasts about half a minute, a practised player's two to three minutes; the next
one starts at once.

## Scope

- **In:** one endless way down at `newt-bell.html`; a bell that tips, glides and loses air; letting go as a way to save it;
  bubbles that give air back; currents shown before they push; touch and keyboard; best depth; sounds made in the browser.
- **Out:** levels, a bottom that is reached, other animals to meet, things to collect, upgrades, a second life, other players,
  hints, coins, ads, music, downloaded art.

## Requirements

"Level" means a lean of at most 1 degree. The numbers of the pond are in the tables of `design.md`.

| ID | Requirement | Proven by |
|---|---|---|
| R1 | WHILE a finger is down or Space is held THE game SHALL press the bell down, slower and with more push back the deeper it is. | unit: depth after a held time at 0 and 250 m; browser: by finger and by Space |
| R2 | WHILE the bell is pressed by a finger THE game SHALL move the place of the press along the top of the bell in proportion to the finger, 160 units of its way from the middle to an end, starting in the middle where it went down and going no further than the ends. | unit: half way, both ends, a turn back at an end; browser: a drag to each side |
| R3 | WHILE the bell is pressed by Space THE game SHALL tip it to the side of the arrow key that is held, and WHILE no arrow is held THE press SHALL go by itself to where it takes away half of what the lean adds to itself. | unit: arrow held, let go, both held; from 0.15 s after an arrow is let go a lean grows at half its pace under a thumb in the middle; browser: each key |
| R4 | WHILE the bell is pressed by a finger THE game SHALL tip it further to the side it leans to, and towards the side that is pressed, so that a press on the raised side rights it. | unit: a press in the middle, on the raised and on the low side |
| R5 | WHILE the bell leans more than 1 degree THE game SHALL let air out, more the more it leans and the deeper it is, and SHALL show it as bubbles leaving at the raised side. | unit: 1 degree, 2 degrees, both sides, two depths; browser: air falls while leaning; evidence |
| R6 | WHEN the bell is let go THE game SHALL let a gulp of air out at once if it is deeper than 1 m, SHALL show the gulp as one big burst of bubbles under the rim, and SHALL let the bell rise and right itself, and take air for each metre it rises, until it is pressed again or floats at the surface; WHILE it floats there let go THE game SHALL take no air, however it leans. | unit: half a second let go at 50 and 250 m; let go twice costs two gulps; a tap of 50 and of 200 ms from the surface costs none; just above and just below 1 m; let go at the surface with a lean of 20 degrees; browser: a lifted finger, the gulp is published; evidence |
| R7 | THE game SHALL keep every lean of up to 12 degrees savable by pressing down to 400 m, also against the strongest current, and every lean at every depth savable by letting go, while there is air for it. | unit: at 0, 100, 250 and 400 m, by thumb and by keys, each side, at the height of a push: once the press is at its place, the lean shrinks; a lean of 60 degrees let go is under 10 within a second, also at 600 m |
| R8 | THE game SHALL let the bell glide to the side it leans to, and never out of the pond. | unit: glide for a held lean, both banks; browser: the bell's place after a lean |
| R9 | WHEN the bell has come to the depth for the next bubble THE game SHALL let one rise from the tip of a weed below, to the side of the bell, and WHEN it passes the line of the rim from below within reach THE bell SHALL get a fifth of its air back, never more than full. | unit: caught and missed at the edge of the reach, air at 0.5 and 0.9; a bubble that reaches the surface beside a floating bell and under it; browser: a bubble caught |
| R10 | THE game SHALL only send bubbles that a bell level at that moment can reach, by thumb and by keys, and that, down to 400 m, give a bell with room for it more air than a steady thumb loses on the way to them, also during a current. | unit: 200 seeds at 0, 100, 250 and 400 m, air 0.5 at the start, from anywhere in the pond, without a current and with one from each side |
| R11 | WHEN the bell has come to the depth for the next current THE game SHALL show from which side it comes for 1.5 seconds, and only then SHALL it push for 2 seconds, growing and fading softly. | unit: no push before 1500 ms, full push, its end; browser: the sign is published before the push; evidence |
| R12 | THE game SHALL send bubbles and currents by the greatest depth of the round, so that going up and down again brings no more of them. | unit: the same ten metres passed three times |
| R13 | THE game SHALL play the same round whatever the frame rate, and after a stall SHALL go on from where it stood without having run on. | unit: one step of 100 ms, ten of 10 and forty of 2.5 give the same round, the time left over within 0.001 ms; a step of 3 seconds counts as 100 ms |
| R14 | WHILE a round is played THE game SHALL show the depth in whole metres, the air left as a bar and as the water line in the bell, and where the press is. | browser: published and on screen; evidence |
| R15 | WHEN no air is left THE game SHALL end the round with the greatest depth as its score. | unit: last bit of air; a score above the depth at the end; browser: a round played to its end |
| R16 | WHEN the page has loaded THE game SHALL show its name, what to do in one short sentence for touch and one for keys, how to start and to pause, the best score, and the bell with the newt at the surface, and SHALL start a round at a tap or Space that presses at once. | browser: the words on the ready screen; a round starts by each; game-reviewer: the picture |
| R17 | THE game SHALL keep the words of each screen clear of each other, and on the ready and the over screen clear of bell and newt, also where the system font is wide; the words of a paused round SHALL stand on a plate over the dimmed pond. | browser: bounds of texts, bell, newt and plate in usual and in wide letters, on all three screens |
| R18 | WHEN P is pressed, the pause mark is tapped, the tab is hidden or the window loses the focus during a round THE game SHALL stand still and change nothing of the round until the player goes on with a tap, Space or P. | unit: paused rounds do not change; browser: pause by each way, hide and come back |
| R19 | WHEN a round has ended THE game SHALL show that the air is gone, the score and the best score, and only from half a second later SHALL a tap or Space lead back to the ready screen with a fresh round. | unit: 499 ms and 500 ms; browser: the words of the over screen; three rounds in a row |
| R20 | THE game SHALL keep the best score over a reload; IF storage refuses THEN THE game SHALL play on and keep it until the page is closed. | browser: reload; storage that throws |
| R21 | THE game SHALL show every text and the whole pond between its banks inside an upright 375x667 screen, SHALL stay whole and centred when the phone is turned in a round, and SHALL draw pond and garden to every edge of a wide screen. | browser: bounds at 375x667, 844x390 and 1920x950; evidence |
| R22 | THE game SHALL be playable from start to restart by touch alone and by keyboard alone, players of the three skills in `design.md` SHALL come about as deep by either, and a player who never steers SHALL come clearly less deep in the median than a newcomer who does. | browser: one whole round by each; unit: simulated players by keys reach at least 0.8 of the median depth of those by thumb, at three skills; those who only press and let go reach at most 0.85 of the newcomer's, by thumb and by keys |
| R23 | WHEN a tap and a key, or two fingers, arrive in one frame THE game SHALL act once; WHILE Space or P stays held through a pause, an end or a restart THE game SHALL not act again. | browser: both cases |
| R24 | WHEN air leaks, a gulp goes out, a bubble is caught, a current shows itself or the round ends THE game SHALL play its own sound through the node that mutes the game. | browser: the tones of a round, as in the starter |
| R25 | THE game SHALL load no picture and no sound file; IF the browser gives no Web Audio THEN THE game SHALL play on without sound. | code review: nothing is loaded; browser: a round without `AudioContext` |
| R26 | THE game SHALL tell nothing by colour or sound alone and SHALL shake no screen and flash no light; WHERE the system asks for less motion THE game SHALL keep weeds still. | game-reviewer: a grey picture of a leak, a gulp, a bubble and a current; browser: weeds are published as still |

## Assumptions

- A1: The newt wants to see the bottom and never gets there: the pond has no bottom, because the brief ends a round only when
  the air is gone. 100 units are one metre; the pond is deeper than a real one, as in a tale.
- A2: The brief does not say what letting go does. It is a rescue for large leans that costs depth and air: a gulp of air
  slips out under the rim at once if the bell is deeper than 1 m, so that a short tap at the start costs nothing, the bell rights itself and rises, and air that grows as it rises spills over the rim. A
  thumb that slips for half a second costs an eighth to a sixth of the air. Let go at the surface the bell loses nothing, so a round
  waits there.
- A3: The first finger down presses, also the one that starts or resumes the round, and where it goes down counts as the
  middle. A second finger does nothing but tap the pause mark; if it is still down when the first is lifted, it goes on
  from where the press is. A touch that the system cancels counts as lifted. When the pause begins the finger
  presses no more until it goes down again.
- A4: While a finger presses, Space and arrows do nothing. With both arrows held the one pressed last counts, and the other
  one again when that is let go. Keys held when a round starts or resumes count from that moment; arrows without Space do
  nothing. Going from a finger to Space or to another finger without a gap is no letting go. When the window loses the focus or the tab is hidden, all keys count as let go.
- A5: After a pause ended with P and no Space held, the bell rises and rights itself, but loses no gulp of air: the pause is
  no letting go.
- A6: The numbers in the tables of `design.md` are starting values, found with a simulation of players of different skill. A
  task may change one when its tests or play show it is wrong, and says so in its pull request; the requirements stay.
- A7: There is no asset that can fail to load: pictures are drawn in code and sounds are made with Web Audio, as in the
  starter.
- A8: Turned sideways the whole game is shown smaller in the middle, which is allowed to be small: upright is how it is meant to
  be played.
- A9: R23 is about starting, pausing, resuming and restarting, not about pressing and steering.
- A10: Below 400 m currents grow until they are stronger than the press, and a far bubble may cost more than it gives. That is
  meant: it ends even a round without a mistake. Practised players come to about 320 m. Nearly perfect play, which comes below that, gets deeper by thumb than by
  keys; R22 does not speak of it.

## Open questions

- none
