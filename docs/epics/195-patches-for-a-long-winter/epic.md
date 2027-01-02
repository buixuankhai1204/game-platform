---
id: 195-patches-for-a-long-winter
title: Patches for a Long Winter
issue: 195
status: integrating
merge_policy: human
approved_by: buixuankhai1204
approved_at: 2027-01-02T05:35:51Z
approved_spec_sha: 4dcc4d75f93ca2f4f319578f375f25e88d5c0986
---

# Patches for a Long Winter

Batch: #192, continue with /clones

### 3. Patches for a Long Winter (`winter-patches`)

- **Source:** [Block Blast Lite](https://apps.apple.com/us/app/id6839875988), released 2026-12-21, 12 days old
- **Numbers:** in 3 of 5 countries (us, gb, br), best rank 33, 19.8 ratings a day
- **Loop:** Lay one of three offered pieces on a square board so that full rows and columns come free again; larger pieces and blocked squares make it harder.
- **Taken:** placing offered pieces on a board where full rows and columns are cleared
- **Ours:** a quilt sewn by a stove, cloth patches with stitched patterns drawn in code, sounds of scissors and thread; no gems, no glowing blocks. Our rules: after every few pieces a knot, announced beforehand, ties itself into an empty square and goes only when its row or column is finished; and a row finished in a single pattern also loosens every knot beside it.
- **Controls:** touch: drag a piece with one thumb, shown above the finger; keyboard: 1 to 3 choose a piece, arrow keys move it, space lays it
- **Ends when:** none of the offered pieces fits; the score counts finished rows and columns
- **Tasks:** 3

## Problem and outcome

Somebody with a few spare minutes and one free thumb lays cloth patches on a quilt so that full rows and columns are
finished and come free again. A round lasts three to eight minutes; the next one starts at once.

## Scope

- **In:** one endless round at `winter-patches.html`; a quilt of 7 by 7 squares; three offered pieces; three cloth patterns;
  knots; touch and keyboard; best score; sounds made in the browser.
- **Out:** turning pieces, levels, combos and streaks, boosters, hints, undo, a clock, coins, ads, downloaded art, a menu that
  lists all games.

## Requirements

| ID | Requirement | Proven by |
|---|---|---|
| R1 | WHEN the player drags an offered piece THE game SHALL show it above the finger and, WHILE it fits on the squares nearest to it, mark those squares. | unit: the squares nearest to a place, at every edge; browser: published marks during a drag |
| R2 | WHEN the player lets go of a piece over squares it fits on THE game SHALL lay it there; IF it does not fit there or is not over the quilt THEN THE piece SHALL go back to its place and nothing else SHALL change. | unit: free, taken and outside squares; browser: both |
| R3 | WHEN 1, 2 or 3 is pressed THE game SHALL choose that piece, and WHILE the mark of A4 is shown an arrow key SHALL move the chosen piece by one square and keep it on the quilt, and Space SHALL lay it if it fits there. | unit: the first key only shows the mark, each edge, a piece changed for a wider one at the edge; browser: each key |
| R4 | WHEN a piece is laid and rows or columns are full THE game SHALL clear all of them together and count each one. | unit: none, a row, a column, both crossing, several; browser: the score |
| R5 | WHEN a piece is laid THE game SHALL offer another in its place, so that three are always offered. | unit: the place and the other two; browser: published pieces |
| R6 | THE game SHALL give each piece one of three patterns, told apart by their stitches as well as by colour. | unit: each pattern is drawn; game-reviewer: pictures in grey |
| R7 | THE game SHALL show the empty square where the next knot will tie itself and after how many pieces; WHEN that square is still taken after finished rows and columns are cleared THE game SHALL at once show another empty one and go on counting, but never tie a knot into a square that was not shown before the piece was laid. | unit: covered, not covered, covered and cleared by the same piece, covered by the last piece of a count; browser: published and on screen |
| R8 | WHEN the count is over THE game SHALL tie a knot into the shown square; the square is taken and full rows and columns count it, and it SHALL go only when its row or column is finished or as R9 says. | unit: the last piece of a count, a knot that fills a row; browser: a knot |
| R9 | WHEN a finished row or column has one single pattern, knots left aside, THE game SHALL also loosen every knot in the rows or columns directly beside it. | unit: one pattern, two patterns, with a knot in it, only knots, at the edge; browser: a knot that comes loose |
| R10 | WHEN more pieces have been laid THE game SHALL offer larger pieces more often and tie knots after fewer pieces. | unit: the table of `winter.ts` at its limits |
| R11 | WHEN none of the three offered pieces fits anywhere THE game SHALL end the round. | unit: one place left for one piece, none left, a knot that takes the last place; browser: a round played to its end |
| R12 | WHILE a piece is dragged, or chosen with its mark shown, and fits THE game SHALL show which rows and columns it would finish. | unit: the rows and columns named; browser: published during a drag |
| R13 | WHEN the page has loaded THE game SHALL show its name, what to do in one sentence, how to start and to pause, the best score and a small still picture of the game, and SHALL start a round at a tap or Space. | browser: the words on the ready screen; a round starts by each; game-reviewer: the picture |
| R14 | THE game SHALL keep the words of each screen clear of each other, and on the ready and the over screen clear of the board and the picture, also where the system font is wide; the words of a paused round SHALL stand on a plate over the dimmed board. | browser: bounds of texts, board and picture in usual and in wide letters, on the ready, the paused and the over screen |
| R15 | WHEN P is pressed, the pause mark is tapped or the tab is hidden during a round THE game SHALL stand still and change nothing of the round until the player goes on with a tap, Space or P. | unit: paused rounds do not change; browser: pause by each way, hide and come back |
| R16 | WHEN a round has ended THE game SHALL show that no piece fits any more, the score and the best score, and only from half a second later SHALL a tap or Space lead back to the ready screen with a fresh round. | unit: 499 ms and 500 ms; browser: the words of the over screen; three rounds in a row |
| R17 | THE game SHALL keep the best score over a reload; IF storage refuses THEN THE game SHALL play on and keep it until the page is closed. | browser: reload; storage that throws |
| R18 | THE game SHALL show every text and every square and every piece inside an upright 375x667 screen, and SHALL stay whole and centred when the phone is turned in a round. | browser: bounds at 375x667 and 667x375; evidence |
| R19 | THE game SHALL be playable from start to restart by touch alone and by keyboard alone. | browser: one whole round by each |
| R20 | WHEN a tap and a key, or two fingers, arrive in one frame THE game SHALL act once; a held Space or P SHALL act once. | browser: both cases |
| R21 | WHEN a piece is laid or refused, rows or columns are finished, a knot ties itself or comes loose or the round ends THE game SHALL play its own sound through the node that mutes the game. | browser: the tones of a round, as in the starter |
| R22 | THE game SHALL load no picture and no sound file; IF the browser gives no Web Audio THEN THE game SHALL play on without sound. | code review: nothing is loaded; browser: a round without `AudioContext` |

## Assumptions

- A1: What happens is decided at once when a piece is laid; the movement that is shown follows, at most 400 ms long, and the
  next piece can be taken meanwhile.
- A2: The order within one piece: its squares are taken; full rows and columns are counted, then cleared together with the
  knots that R9 loosens; the used piece is replaced; the count goes down by one; if the square of the sign is taken now, the
  sign moves to another empty square, and a count of zero goes back to one; at zero the knot ties itself,
  rows and columns it fills are counted and cleared in the same way, and a new sign and count begin; then the game looks
  whether a piece still fits.
- A3: Only the first finger that goes down on an offered piece drags it. Other fingers drag nothing, but may tap the pause
  mark. When the round is paused during a drag, also by hiding the tab, the piece goes back to its place. The finger that
  starts or resumes a round drags nothing until it is lifted.
- A4: The first piece is chosen at first and its mark stands in the middle of the quilt; both are hidden until the first
  key. While the mark is hidden an arrow, Space or a number only shows it, and a number also chooses that piece; nothing is
  moved or laid. After laying a piece the same place stays chosen and the new piece stands where the old one was,
  moved as far as needed to stay on the quilt. During a drag keys other than P do nothing; a drag hides the mark again.
- A5: The numbers in the tables of `design.md` are starting values, found with a simulation of players of different skill. A
  task may change one when its tests or play show it is wrong, and says so in its pull request; the requirements stay.
- A6: There is no asset that can fail to load: pictures are drawn in code and sounds are made with Web Audio, as in
  the starter.
- A7: Turned sideways the whole game is shown smaller in the middle, which is allowed to be small: upright is how it
  is meant to be played.
- A8: R20 is about starting, pausing, resuming and restarting. An arrow key moves one square for each press, also when held.
- A9: Pieces cannot be turned. A knot has no pattern.

## Open questions

- none
