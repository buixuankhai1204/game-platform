---
id: 234-tops-for-market-day
title: Tops for Market Day
issue: 234
status: running
merge_policy: human
approved_by: buixuankhai1204
approved_at: 2027-01-02T12:22:20Z
approved_spec_sha: 0e306185be14dc0d855f46019645c87491a36d3a
---

# Tops for Market Day

Batch: #229, continue with /clones

### 5. Tops for Market Day (`market-tops`)

- **Source:** [ナット削り](https://playshelfgames.com/en/g/nut-kezuri/), posted 2026-12-26, 7 days old
- **Numbers:** found by web search; about 4,300 likes and 2.9 million views on X, as counted by Playshelf
- **Loop:** Hold to press a tool against a turning piece and let go in time, so that it gets thin and round but does not break; faster turning and rougher pieces make it harder.
- **Taken:** grinding a turning piece by holding, as far as you dare, before it breaks
- **Ours:** a wood turner makes spinning tops for a market stall; each customer asks for a thickness, shown as a ring to reach and not to pass, and dark knots in the wood split the top if the chisel touches them, so you let go each time one comes round
- **Controls:** touch: hold and let go anywhere; keyboard: hold Space
- **Ends when:** three tops are split or cut too thin; the score is the tops sold, with more for rounder ones
- **Tasks:** 3

## Problem and outcome

Somebody with a spare minute and one free thumb turns spinning tops for a market stall: hold to cut, let go for each knot,
stop when the wood lies in the ring. A first round lasts about a minute, a practised player's one and a half to two and a half
minutes; the next one starts at once.

## Scope

- **In:** one workshop at `market-tops.html`; a piece of wood seen along its axis, a ring for each customer, knots, tops sold,
  split or cut too thin, coins for rounder ones; pieces that turn faster, are rougher and have more knots; touch and keyboard;
  best score; sounds made in the browser.
- **Out:** metal, nuts, whetstones, jewellery, a roundness in percent, a thickness in millimetres on screen, a shop to spend
  coins in, customers who lose patience, other tools, spinning the finished top, levels, other players, hints, ads, downloaded
  art, a menu that lists all games.

## Requirements

"On the lathe" means: from the moment a new piece is mounted until it is sold or spoilt. Units are those of `design.md`; one is
half a pixel at 375 px wide. "Counted wood" is all wood 38 degrees or more from the middle of every knot: the gap in the ring ends at 30, and
the blade of 8 degrees fits in between, so all counted wood can be cut in full without the blade touching a gap.

| ID | Requirement | Proven by |
|---|---|---|
| R1 | WHILE a finger anywhere or Space is held, by a press made with a piece on the lathe, THE game SHALL press the chisel against the turning wood, and WHEN that press ends THE chisel SHALL lift at once. | unit: wood goes while held and not after; browser: each of the two |
| R2 | THE game SHALL take 18 units of wood from every place that passes the whole chisel, at any speed and any frame rate. | unit: a place passed once, half and twice, and one long step against many short ones, for a slow and a fast piece |
| R3 | THE game SHALL show for each piece the ring its wood has to reach and not to pass, with a gap where a knot is, and SHALL draw counted wood that still stands out of the ring with a thick rough edge, counted wood inside it with a thin smooth one, and wood beside a knot always with a calm edge of its own that is never the thick one. | browser: ring, gaps and the counted wood that stands out are published; game-reviewer and evidence: the look, in grey too |
| R4 | WHEN the chisel lifts and at most 16 degrees of the counted wood still stand out of the ring THE game SHALL sell the top. | unit: 16 and 18 degrees, and with the chisel still down; browser: a top sold |
| R5 | IF any wood is cut below the inner edge of the ring THEN THE game SHALL spoil the top as cut too thin. | unit: at the edge and just below it; browser: a hold that never ends |
| R6 | IF the chisel, pressed on, is within 10 degrees of the middle of a knot THEN THE game SHALL split the top. | unit: 11 and 9 degrees, reached while held and pressed there; the chisel lifted over a knot; browser: a split |
| R7 | THE game SHALL make every piece so that, at every speed, its ring has a gap of at least 400 ms at each knot, the chisel has to be up for at most half of it, and at least 300 ms of ring follow before the next gap. | unit: 200 pieces at each step of difficulty; at the fastest, a hand that lets go up to 130 ms after the gap begins and presses again up to 130 ms before it ends never splits a top |
| R8 | THE game SHALL make every piece so that it can be sold. | unit: 200 pieces at each step of difficulty: a player who holds only while a counted place under the blade stands out, and whose blade never enters a gap, sells all of them without coming nearer than 10 units to the inner edge |
| R9 | WHILE more tops are sold THE game SHALL turn the next pieces faster, make them rougher, give them more knots and make the ring narrower, as the table in `design.md` says. | unit: the table at its limits and halfway |
| R10 | WHEN a top is sold THE game SHALL give one coin, two for a round one and three for a very round one, and SHALL say which in words. | unit: both limits of `design.md`; browser: words and coins after a sale |
| R11 | WHILE a round is played THE game SHALL show the coins, the tops sold, how many of three tops are spoilt, and the customer with a picture of a top as thick as the ring. | browser: published and on screen; game-reviewer: the picture |
| R12 | WHEN a top is sold or spoilt THE game SHALL lift the chisel, say what happened, and after that mount the next piece, which stands still in full view for half a second with no knot at the chisel before it turns. | unit: times and the place of the first knot; a press that began before is not counted; browser: a hold that goes on over a loss, and a press made in the 700 ms after a sale and still held when the next piece is mounted |
| R13 | WHEN the third top is spoilt THE game SHALL end the round. | unit: two and three, by both causes; browser: a round played to its end |
| R14 | WHEN the page has loaded THE game SHALL show its name, what to do in one sentence that names finger and Space, how to start and to pause, the best score and a small still picture of the game, and SHALL start a round at a tap or Space. | browser: the words on the ready screen; a round starts by each; game-reviewer: the picture |
| R15 | THE game SHALL keep the words of each screen clear of each other, and on the ready and the over screen clear of the picture and the wood, also where the system font is wide; the words of a paused round SHALL stand on a plate over the dimmed workshop. | browser: bounds of texts, picture and wood in usual and in wide letters, on the ready, playing, paused and over screen |
| R16 | WHEN P is pressed, the pause mark is tapped or the tab is hidden during a round THE game SHALL lift the chisel as in R4, and from then on stand still and change nothing of the round until the player goes on with a tap, Space or P. | unit: paused rounds do not change; browser: pause by each way while holding, hide and come back |
| R17 | WHEN a round has ended THE game SHALL show that three tops are spoilt, the coins, the tops sold and the best score, and only from half a second later SHALL a tap or Space lead back to the ready screen with a fresh round. | unit: 499 ms and 500 ms; browser: the words of the over screen; three rounds in a row |
| R18 | THE game SHALL keep the best score over a reload; IF storage refuses THEN THE game SHALL play on and keep it until the page is closed. | browser: reload; storage that throws |
| R19 | THE game SHALL show every text and the whole piece inside an upright 375x667 screen, SHALL stay whole and centred when the window changes its size in a round, and SHALL draw the workshop and its dimming to every edge. | browser: bounds at 375x667, 844x390 and 1920x950, and the size of the workshop against that of the view; evidence |
| R20 | THE game SHALL be playable from start to restart by touch alone and by keyboard alone, with the same holds and the same rules. | browser: one whole round by each, with a sale and a loss |
| R21 | THE game SHALL let only the press that put the chisel down lift it; a second finger or Space beside it SHALL cut nothing, but may pause; two presses in one frame SHALL act once, and a held Space or P SHALL act once. | unit: a second press and its end; browser: two fingers, finger and Space |
| R22 | THE game SHALL turn no piece faster than 150 degrees a second, draw nothing on it that repeats more closely than every 15 degrees, and flash nothing. | unit: the fastest piece after any number of sales; code review: the drawing; game-reviewer: no flicker |
| R23 | WHERE the system asks for reduced motion THE game SHALL leave the wood still and move the chisel round it at the same speed and by the same rules, and SHALL throw no chips and move no customer or broken half. | browser: with reduced motion asked for, wood and chisel are published at their places and a top is sold; evidence |
| R24 | WHILE the chisel cuts, and WHEN a top is sold, split or cut too thin or the round ends, THE game SHALL play its own sound through the node that mutes the game; the sound of cutting SHALL end with the cut, also at a pause and a hidden tab. | browser: the sounds of a round, as in the starter; none goes on after a lift, a pause and hiding |
| R25 | THE game SHALL load no picture and no sound file; IF the browser gives no Web Audio THEN THE game SHALL play on without sound. | code review: nothing is loaded; browser: a round without `AudioContext` |

## Assumptions

- A1: Only a press made with a piece on the lathe puts the chisel down. The tap or Space that starts or resumes a round, a
  hold that lasts over a loss or a pause, and a press made while a sold or spoilt top is still shown, do nothing until they are let
  go and made again. So no knot is ever hit by a
  hold the player meant for something else. A press while the new piece still stands counts, and cuts as soon as it turns.
- A2: Letting go is what finishes a top, so there is no second control. Every way of letting go counts alike: for a
  knot, by a pause, a hidden tab, or a window that loses the keyboard. A top that is ready is then sold.
- A3: The wood up to 38 degrees from the middle of a knot need not be cut, does not count for the sale or the roundness, and is
  rubbed down with the knot in the picture of the sale. That is the gap and the first 8 degrees of ring beside it. It can still be
  cut too thin.
- A4: A knot splits a top 2 degrees later than the drawn chisel meets the drawn knot, in favour of the player.
- A5: The numbers in `design.md` are starting values, found with a simulation of players of different skill. A task may change
  one when its tests or play show it is wrong, and says so in its pull request; the requirements stay.
- A6: There is no clock and no impatient customer, as the brief names only two ways to lose a top. Who never holds never loses, and
  who never errs plays on. The simulated good player makes an error about every fourth top.
- A7: After a stall of the browser, at most 100 ms of it are played, so that a stall cannot drive the chisel into a knot.
- A8: There is no asset that can fail to load: pictures are drawn in code and sounds are made with Web Audio, as in the starter.
- A9: Turned sideways the whole game is shown smaller in the middle, which is allowed to be small: upright is how it is meant to
  be played.
- A10: "The score is the tops sold, with more for rounder ones" is counted in coins: one for every top sold, up to two more for
  roundness. The best score is the most coins. The tops sold are shown beside them.

## Open questions

- none
