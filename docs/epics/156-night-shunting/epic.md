---
id: 156-night-shunting
title: Night Shunting
issue: 156
status: integrating
merge_policy: human
approved_by: buixuankhai1204
approved_at: 2026-12-31T05:35:57Z
approved_spec_sha: 13a8d429a41f85f559623060bca9dc9cf06cd4c3
---

# Night Shunting

Batch: #154, continue with /clones

### 2. Night Shunting (`night-shunting`)

- **Source:** [Sort Streak: Color Puzzle](https://apps.apple.com/us/app/sort-streak-color-puzzle/id6812166638), released 2026-10-29, 63 days old
- **Numbers:** in 4 of 5 countries (us, gb, br, jp), best rank 3, 2228.6 ratings a day
- **Loop:** Move the group of same-coloured wagons at the open end of one siding to another that is empty or ends in the same colour, until a full train of one colour leaves; more colours and quicker arrivals make it harder.
- **Taken:** moving same-coloured groups between short rows until one row is complete
- **Ours:** a small railway yard at night, seen from above, with lamps, signals and wagons that also carry a sign so that colour is never the only clue; one endless night in place of levels. Our rule: the timetable. After every few moves a new wagon rolls into a siding that is announced beforehand, so the yard keeps filling.
- **Controls:** touch: tap a siding, then tap where its wagons go; keyboard: left and right choose a siding, space picks up and sets down
- **Ends when:** a wagon arrives at a siding that is full; the score counts trains sent off
- **Tasks:** 3

## Problem and outcome

Somebody with a few spare minutes and one free thumb keeps a small railway yard clear through the night. A round needs
planning, not speed; it lasts three to eight minutes, and the next one starts at once. In a trial with a simulated
player, careful play sent off about 32 trains and random moves about 14.

## Scope

- **In:** one endless yard at `night-shunting.html`; five sidings; six colours, each with its own sign; announced arrivals;
  touch and keyboard; best score; sounds made in the browser.
- **Out:** levels, a clock, undo, hints, extra sidings, coins, ads, downloaded art, a menu that lists all games.

## Requirements

| ID | Requirement | Proven by |
|---|---|---|
| R1 | WHEN the player chooses a siding with wagons and then another that is empty or ends in the same colour and has room THE game SHALL move the group of one colour at the open end there, as many wagons as fit. | unit: whole group, part of a group, onto empty, onto the same colour; browser: a move by touch and by key |
| R2 | IF the second siding cannot take the group THEN THE game SHALL move nothing, count no move and choose the second siding instead. | unit: other colour, full siding; browser: the yard is unchanged |
| R18 | WHEN the chosen siding is chosen again THE game SHALL set the group down, move nothing and count no move. | unit and browser: the same siding twice |
| R3 | WHEN the four wagons at the open end of a siding have one colour THE game SHALL send them off as a train and count it. | unit: by a move, by an arrival, with other wagons left behind them |
| R4 | WHILE a round is played THE game SHALL show the next wagon, the siding it will roll into and how many moves are left until then. | browser: the announcement after each move; evidence |
| R5 | WHEN the announced number of moves has been made THE game SHALL roll that wagon into that siding and announce the next one. | unit: count, siding, colour, next announcement |
| R6 | IF no move is possible THEN THE game SHALL bring the next wagon at once, one after the other, each with its announcement, until a move is possible or the round ends. | unit: a chain of arrivals; a yard with every siding full |
| R7 | WHEN more trains have been sent off THE game SHALL bring more colours, up to six, and quicker arrivals. | unit: the table of `timetable.ts` at its limits |
| R8 | WHEN a wagon arrives at a full siding THE game SHALL end the round, unless it is the fourth of its colour at the open end: then the train leaves (R3) and the round goes on. | unit: a full siding, with and without three of the colour at its end; browser: a round played to its end |
| R19 | WHEN a move, a refused move, an arrival, a train or the end happens THE game SHALL show it moving and play its own sound through the node that mutes the game. | browser: the sounds started for each event, noise as well as tones; game-reviewer: the movements |
| R9 | THE game SHALL show on each wagon a sign that belongs to its colour alone. | browser: colour and sign are published together; evidence looked at in grey; game-reviewer |
| R10 | WHEN the page has loaded THE game SHALL show its name, what to do in one sentence, how to start and to pause, and the best score, and SHALL start a round at a tap or Space. | browser: words on the ready screen; a round starts by each |
| R11 | WHEN P is pressed, the pause mark is tapped or the tab is hidden during a round THE game SHALL stand still and change nothing of the round until the player goes on with a tap, Space or P. | unit: paused rounds do not change; browser: pause by each way, hide and come back |
| R12 | WHEN a round has ended THE game SHALL show which siding was full, the trains sent off and the best score, and only from half a second later SHALL a tap or Space lead back to the ready screen with a fresh round. | unit: 499 ms and 500 ms; browser: three rounds in a row |
| R13 | THE game SHALL keep the best score over a reload; IF storage refuses THEN THE game SHALL play on and keep it until the page is closed. | browser: reload; storage that throws |
| R14 | THE game SHALL show every text and every siding, wagon and announcement inside an upright 375x667 screen, and SHALL stay whole and centred when the phone is turned in a round. | browser: bounds of texts and of the board at 375x667 and 667x375; evidence |
| R15 | THE game SHALL be playable from start to restart by touch alone and by keyboard alone. | browser: one whole round by each |
| R16 | WHEN a tap and a key, or two fingers, arrive in one frame THE game SHALL act once; a held Space SHALL act once. | browser: both cases |
| R17 | THE game SHALL load no picture and no sound file; IF the browser gives no Web Audio THEN THE game SHALL play on without sound. | code review: nothing is loaded; browser: a round without `AudioContext` |

## Assumptions

- A1: A train leaves as soon as four of one colour stand at the open end, whatever stands behind them; the yard has no
  engine the player steers.
- A2: Moving a single group to and fro is allowed. It costs moves, and moves bring wagons.
- A3: The next siding is chosen among those that have room when it is announced, so the player can always see the
  danger coming. When every siding is full there is no move either: the first siding is announced and the round ends,
  unless that wagon completes a train there.
- A4: There is no asset that can fail to load: pictures are drawn in code and sounds are made with Web Audio, as in
  the starter.
- A5: The numbers in the tables of `design.md` are starting values. A task may change one when its tests or play
  show it is wrong, and says so in its pull request; the requirements stay.
- A6: Turned sideways the whole game is shown smaller in the middle, which is allowed to be small: upright is how it
  is meant to be played.

## Open questions

- none
