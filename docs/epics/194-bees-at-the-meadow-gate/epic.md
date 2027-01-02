---
id: 194-bees-at-the-meadow-gate
title: Bees at the Meadow Gate
issue: 194
status: integrating
merge_policy: human
approved_by: buixuankhai1204
approved_at: 2027-01-02T03:54:10Z
approved_spec_sha: d497cc0398dec822dfcc34a8ec3f00ba0d29a0a6
---

# Bees at the Meadow Gate

Batch: #192, continue with /clones

### 2. Bees at the Meadow Gate (`meadow-gate`)

- **Source:** [Yarn Sort Craze!](https://apps.apple.com/us/app/yarn-sort-craze/id6838203800), released 2026-12-01, 32 days old
- **Numbers:** in 4 of 5 countries (us, gb, br, jp), best rank 10, 62.7 ratings a day
- **Loop:** Send out a collector of one colour, which takes the things of its colour that lie open at the edge of the field and waits in one of a few places while it is not full; more colours and deeper layers make it harder.
- **Taken:** choosing coloured collectors that clear a field from its edge inwards, with few places for those still waiting
- **Ours:** bees and a flower meadow seen from above, each flower with its own shape so that colour is never the only clue; one meadow without end in place of pictures and levels. Our rule: the meadow grows. After every few bees a new row of flowers, shown beforehand, pushes in from the far side. Bees are dealt by playing the meadow through in advance, so there is always a way on.
- **Controls:** touch: tap a bee with one thumb; keyboard: left and right choose a bee, space sends it
- **Ends when:** a bee has to wait and no place is free; the score counts bees that flew home full
- **Tasks:** 3

## Problem and outcome

Somebody with a few spare minutes and one free thumb sends bees into a meadow, one after the other, and tries not to run
out of places for those that find no more flowers. A round lasts two to five minutes, and longer for somebody who thinks
ahead; the next one starts at once.

## Scope

- **In:** one endless round at `meadow-gate.html`; a meadow that grows; four to seven kinds of flowers; three bees to choose
  from; three places to wait; touch and keyboard; best score; sounds made in the browser.
- **Out:** levels, pictures to clear, boosters, hints, undo, a clock, coins, ads, downloaded art, a menu that lists all games.

## Requirements

| ID | Requirement | Proven by |
|---|---|---|
| R1 | WHEN the player taps one of the three bees THE game SHALL send it, and it SHALL take open flowers of its kind, one after the other, until it is full or no flower of its kind is open. | unit: none, some and more than enough open, a flower that opens because of the one before; browser: a tap |
| R2 | THE game SHALL treat only the flower nearest to the gate in each column as open, and WHEN it is taken THE flowers behind it SHALL move up. | unit: columns of no, one and many flowers; browser: published columns |
| R3 | WHEN a bee is full THE game SHALL let it fly home and count it. | unit: full at once, and after waiting; browser: the score |
| R4 | WHEN a bee is not full and no flower of its kind is open THE game SHALL let it wait on one of three places, and WHILE it waits it SHALL take every flower of its kind that opens, the bee that waits longest first. | unit: two bees of one kind, a chain of bees that open flowers for each other; browser: a bee that waits and then flies home |
| R5 | WHEN every second bee has done its work, or fewer than 24 flowers are left after any bee, THE game SHALL push the next row in from the far side, one flower for each column that has fewer than 8; the flower of a full column is dropped. | unit: second bee, few flowers, full and empty columns; browser: the row |
| R6 | THE game SHALL show the next row before it comes, which of its flowers have no room now, and after how many bees it comes at the latest. | unit: the row that comes is the one shown, without the flowers of full columns; browser: published and on screen |
| R7 | WHEN a bee was sent THE game SHALL offer another in its place, so that three are offered as long as the round goes on, each with its kind and how many flowers it still wants. | unit: three offers after each bee; browser: published offers |
| R8 | IF the other two offered bees can still be sent one after the other THEN THE game SHALL deal a third such that all three can be sent in some order without the round ending, so that from the start there is always a way on. | unit: 50 seeds and 100 bees each: a player who takes such an order never ends the round |
| R9 | WHEN more bees have flown home THE game SHALL bring more kinds of flowers, up to seven, and deal bees that can be sent in fewer orders. | unit: the table of `season.ts` at its limits; in the same 50 meadows, each after 20 bees of a careful player, with the same random numbers, the bee dealt when 6 are kept leaves fewer good orders on average than the one dealt when 1 is kept, and never more |
| R10 | THE game SHALL give each kind its own flower shape as well as its own colour, on flowers and on bees. | game-reviewer: pictures in grey; code review |
| R11 | WHEN a bee has to wait and no place is free THE game SHALL end the round. | unit: the fourth bee that would wait, and one that is saved by a flower that opens in time; browser: a round played to its end |
| R12 | WHEN the page has loaded THE game SHALL show its name, what to do in one sentence, how to start and to pause, the best score and a small still picture of the game, and SHALL start a round at a tap or Space. | browser: the words on the ready screen; a round starts by each; game-reviewer: the picture |
| R13 | THE game SHALL keep the words of each screen clear of each other, and on the ready and the over screen clear of the board and the picture, also where the system font is wide; the words of a paused round SHALL stand on a plate over the dimmed board. | browser: bounds of texts, board and picture in usual and in wide letters, on the ready, the paused and the over screen |
| R14 | WHEN P is pressed, the pause mark is tapped or the tab is hidden during a round THE game SHALL stand still and change nothing of the round until the player goes on with a tap, Space or P. | unit: paused rounds do not change; browser: pause by each way, hide and come back |
| R15 | WHEN a round has ended THE game SHALL show that a bee found no free place, and which one, the score and the best score, and only from half a second later SHALL a tap or Space lead back to the ready screen with a fresh round. | unit: 499 ms and 500 ms; browser: the words of the over screen; three rounds in a row |
| R16 | THE game SHALL keep the best score over a reload; IF storage refuses THEN THE game SHALL play on and keep it until the page is closed. | browser: reload; storage that throws |
| R17 | THE game SHALL show every text and every flower, bee and place inside an upright 375x667 screen, and SHALL stay whole and centred when the phone is turned in a round. | browser: bounds at 375x667 and 667x375; evidence |
| R18 | THE game SHALL be playable from start to restart by touch alone and by keyboard alone. | browser: one whole round by each |
| R19 | WHEN a tap and a key, or two fingers, arrive in one frame THE game SHALL act once; a held Space or P SHALL act once. | browser: both cases |
| R20 | WHEN a flower is taken, a bee settles on a place, a bee flies home, a row pushes in or the round ends THE game SHALL play its own sound through the node that mutes the game. | browser: the tones of a round, as in the starter |
| R21 | THE game SHALL load no picture and no sound file; IF the browser gives no Web Audio THEN THE game SHALL play on without sound. | code review: nothing is loaded; browser: a round without `AudioContext` |

## Assumptions

- A1: What a bee does is decided at once when it is sent; the flight that is shown follows, at most 700 ms long for one bee.
  A bee sent meanwhile ends the movement of the one before at once. No bee can be sent within 250 ms of the last one or of
  the start of the round, so that a double tap does not send a bee nobody has looked at. A new bee is on its board at once.
- A10: A bee without a place ends the round 700 ms after it was sent, by elapsed time, so that its flight is seen first. It
  then flies in front of the gate, between the places and the boards, and its board stays empty; no other bee is dealt. Until
  then no bee can be sent; a pause keeps the time that is left. The half second of R15 counts from the end.
- A2: The order within one bee: it flies out; it and the waiting bees take open flowers until none fits; full bees fly home;
  if more than three still wait, the round ends; else the row comes if it is due, and bees take flowers and fly home again;
  then a new bee is offered.
- A3: The tap that starts or resumes a round sends no bee. Only a finger that goes down on an offered bee sends one; a tap
  elsewhere does nothing. A second finger may send a bee or tap the pause mark while the first one rests.
- A4: The middle bee is chosen at first. The choice stays on its place when that bee is sent, and a tap moves it to the
  place tapped. At the ends it stays.
- A5: The numbers in the tables of `design.md` are starting values, found with a simulation of players of different skill. A
  task may change one when its tests or play show it is wrong, and says so in its pull request; the requirements stay.
- A6: There is no asset that can fail to load: pictures are drawn in code and sounds are made with Web Audio, as in
  the starter.
- A7: Turned sideways the whole game is shown smaller in the middle, which is allowed to be small: upright is how it
  is meant to be played.
- A8: R19 is about starting, pausing, resuming and restarting: one act in a frame. Two fingers on two bees in one frame
  send one bee.
- A9: The promise of R8 ends with the player's own mistake: once the two bees left over cannot both be sent, the next one is
  drawn without a promise. That is how a round ends.

## Open questions

- none
