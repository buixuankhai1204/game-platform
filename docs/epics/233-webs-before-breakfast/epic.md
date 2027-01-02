---
id: 233-webs-before-breakfast
title: Webs Before Breakfast
issue: 233
status: running
merge_policy: human
approved_by: buixuankhai1204
approved_at: 2027-01-02T12:22:20Z
approved_spec_sha: 814a18a1e50431d1d3dfad1fd103b2636cf41931
---

# Webs Before Breakfast

Batch: #229, continue with /clones

### 4. Webs Before Breakfast (`breakfast-webs`)

- **Source:** [Line Tangle](https://apps.apple.com/us/app/id6805725616), released 2026-09-16, 108 days old
- **Numbers:** in 2 of 5 countries (us, jp), best rank 78, 161.7 ratings a day
- **Loop:** Drag the knots of a tangled net until no two threads cross; more knots and more threads make it harder.
- **Taken:** moving the joints of a net until none of its lines cross
- **Ours:** a spider mends webs in a morning hedge; some knots are tied to twigs and cannot move, and a thread reaches only so far, so a knot cannot simply be pulled to the edge; every web is made by rule from one without crossings, so it can always be solved
- **Controls:** touch: drag a knot; keyboard: Tab chooses a knot, arrows move it
- **Ends when:** the sun has dried the dew, a clock that each mended web sets back a little; the score is the webs mended
- **Tasks:** 3

## Problem and outcome

Somebody with a spare minute and one free thumb mends spider webs in a hedge before the morning sun has dried the dew. The first
web takes a few seconds, the tenth half a minute of thought. A first round lasts about one to two minutes and mends about five
webs; a practised player lasts about three minutes and mends about twelve. Two taps, or Space twice, lead from the end into the next
round: the first to the ready screen, the second into the round.

## Scope

- **In:** one endless row of webs at `breakfast-webs.html`, every one made by rule; loose knots and knots on twigs; threads
  with a greatest length; the dew as a clock; touch and keyboard; best score; sounds made in the browser.
- **Out:** pictures that appear, handmade webs, levels to choose, hints, skipping a web, undo, moves that are counted, other
  players, coins, ads, downloaded art, a menu that lists all games.

## Requirements

"Tangled", "limit", "reach" and "free" are defined in `design.md` under "Exact rules". To "let go" is to lift the finger or to
release the last arrow key.

| ID | Requirement | Proven by |
|---|---|---|
| R1 | WHEN the first finger goes down less than 96 units (48 px on a phone) from a loose knot and no other knot is nearer THE game SHALL let that finger hold the knot until it is lifted. | unit: 95 and 96 units, two knots in reach; browser: a drag that starts beside a knot |
| R2 | WHILE a finger drags a knot THE game SHALL show the knot 110 units (55 px) above the finger, so that the finger does not hide it; a touch that does not drag SHALL leave the knot where it is, and a mouse SHALL drag it without that distance. | unit: below and above 16 units of movement, before, in and after the lift, mouse; browser: a tap and a drag |
| R3 | WHEN a knot on a twig is touched THE game SHALL leave it where it is and answer for 300 ms with a thick outline round its wrapping, a shake of the twig and a dull sound. | unit: nothing of the web changes, what happened is told, 299 and 300 ms; browser: the knot has not moved, the outline is published, also with reduced motion; evidence |
| R4 | WHILE a knot is held THE game SHALL keep it inside the hedge and every one of its threads within its limit, at the place nearest to where the player wants it. | unit: one limit, two limits, a limit and an edge, compared with a fine grid of places over 100 seeds; 100 long drags never pass a limit |
| R5 | WHILE a knot is held THE game SHALL show the area it can reach, and WHILE a limit holds it back THE game SHALL mark each thread that is at its limit by its shape and, for a finger, show by a dotted line and a ring where the finger wants the knot. | unit: every point on the rim of the area is in reach, one just outside is not; browser: threads at their limit are published; evidence |
| R6 | WHEN a knot is let go less than 96 units from another knot THE game SHALL put it on the nearest free place in its reach. | unit: beside one knot, between two, at an edge, at a limit; the place is always free and in reach over 200 seeds |
| R7 | THE game SHALL call two threads tangled exactly as `design.md` says, also when they share a knot, lie on each other or touch a knot. | unit: one case for each row of the table, and the same answer for swapped threads and swapped ends |
| R8 | WHILE a web is played THE game SHALL draw clear and tangled threads with different shapes, put a mark of its own shape on every tangle and show their number. | unit: the number of tangles; browser: the number on screen follows a drag; evidence, looked at in grey |
| R9 | WHEN a knot is let go while dew is left and no two threads are tangled THE game SHALL count the web as mended, show it finished for 900 ms while the dew stands still, and then show the next web; in these 900 ms no knot SHALL be taken, moved or chosen. | unit: not while it is still held, 899 and 900 ms; a finger, Tab and an arrow key that go down in between change nothing, also when they are still down as the next web appears; browser: one web mended by drags |
| R10 | THE game SHALL make every web by rule from a drawing in which nothing is tangled, by moving its loose knots only as a player could, so that single moves always lead back. | unit: for 300 seeds of each row of the table the moves are played backwards through the player's own functions, none is refused, and the web is mended |
| R11 | THE game SHALL only show a web that hangs together, whose knots have at least two threads each, and that has between half and one and a half times as many tangles as its row of the table says. | unit: 300 seeds of each row; random numbers that are always 0, always a half, always just under 1, and in turn 0 and just under 1 |
| R12 | WHILE more webs are mended THE game SHALL give webs with more knots, threads, twigs and tangles, and less dew for each, as the tables in `design.md` say. | unit: the row at each of its limits, the dew at the first web and the last change |
| R13 | WHILE a web is played THE game SHALL dry the dew by one second a second, whether or not a knot is held, show how many seconds are left as a number rounded up and as a drop that empties, and WHEN a web is mended give back the seconds of the table, never above 60, and show how many were really added. | unit: one long step equals many short ones; the cap, and what was added below and at it; browser: the number falls, and rises when a web is mended |
| R14 | WHEN no dew is left THE game SHALL end the round. | unit: the last millisecond, with and without a held knot; a knot held over a place that would mend the web when the dew runs out counts no web, one let go a millisecond earlier does; browser: a round played to its end |
| R15 | WHEN Tab is pressed while a web is played THE game SHALL choose the next loose knot clockwise round the hedge, and with Shift the one before; the chosen knot SHALL be marked by its shape from the first use of Tab or an arrow key on. | unit: each loose knot once in a turn, never one on a twig, back again; browser: Tab and Shift+Tab |
| R16 | WHILE arrow keys are held THE game SHALL move the chosen knot that way, 300 units a second for the first 200 ms and 800 after that, by the same rules as a dragged knot. | unit: each way, two keys together, opposite keys, one long step beside many short ones; browser: each key |
| R17 | THE game SHALL take Tab from the browser only WHILE a round is played; on the ready, the paused and the over screen Tab SHALL do what it does on any page. | browser: whether the default of Tab and of Shift+Tab was prevented, in each phase |
| R18 | WHEN the page has loaded THE game SHALL show its name, what to do by touch and by keys in two short sentences, how to start and to pause, the best score and a small still picture of a web, and SHALL start a round at a tap or Space. | browser: the words on the ready screen, a round started by each; game-reviewer: the picture |
| R19 | WHEN P is pressed, the pause mark is tapped or the tab is hidden during a round THE game SHALL let go of a held knot, stand still and change nothing until the player goes on with a tap, Space or P, and WHILE it is paused THE game SHALL hide knots and threads behind mist, so that a pause gives no time to think. | unit: paused rounds do not change; browser: pause by each way, hide and come back; evidence |
| R20 | WHEN a round has ended THE game SHALL show that the dew has dried, the webs mended, the best score and the last web as it was left, and only from half a second later SHALL a tap or Space lead back to the ready screen with a fresh round. | unit: 499 ms and 500 ms; browser: the words of the over screen; three rounds in a row |
| R21 | THE game SHALL keep the best score over a reload; IF storage refuses THEN THE game SHALL play on and keep it until the page is closed. | browser: reload; storage that throws |
| R22 | WHEN a finger leaves the screen or its touch is cancelled, the window loses the keyboard or is resized THE game SHALL let go of the held knot; a knot let go SHALL never move on by itself, other than to a free place (R6). | browser: a lift outside the page, a cancelled touch, blur and a turned phone while a knot is held |
| R23 | WHEN a tap and a key, or two fingers, arrive in one frame on the ready, the paused or the over screen THE game SHALL act once; a held Space, P or Tab SHALL act once, and arrow keys held, and a finger still down, through a pause, a restart or a mended web, and arrow keys held through Tab, SHALL do nothing until they go down anew. | unit: held arrow keys, a finger that stays down; browser: each case |
| R24 | WHILE one finger holds a knot THE game SHALL let no second finger and no arrow or Tab key move or choose a knot; a second finger on the pause mark SHALL pause. | unit: a second hold is refused; browser: two fingers on two knots, then the pause mark |
| R25 | THE game SHALL show every text and the whole hedge inside an upright 375x667 screen, SHALL stay whole and centred at 844x390 and 1920x950, and SHALL fill every screen to its edges with hedge and mist. | browser: bounds at the three sizes, playing and paused; evidence |
| R26 | THE game SHALL keep the words of each screen clear of each other and of the web and the picture, also where the system font is wide. | browser: bounds in usual and in wide letters on all four screens |
| R27 | THE game SHALL be playable from start to restart by touch alone and by keyboard alone, and a practised player SHALL mend at least 0.7 times as many webs by keys as by touch. | unit: simulated players, see "Simulated players"; browser: one whole round by each |
| R28 | WHEN a knot is taken or reaches a limit, a twig is touched, a web is mended, ten seconds of dew are left or the round ends THE game SHALL play its own sound through the node that mutes the game; everything a sound tells SHALL also be seen. | browser: the tones of a round, as in the starter |
| R29 | THE game SHALL load no picture and no sound file; IF the browser gives no Web Audio THEN THE game SHALL play on without sound. | code review: nothing is loaded; browser: a round without `AudioContext` |
| R30 | WHERE the player has asked for reduced motion THE game SHALL not shake, tremble or blink, SHALL tell the same by still signs, and SHALL lift a dragged knot at once. | browser: with reduced motion the published movement is off and the knot is lifted in the first frame |

## Assumptions

- A1: The brief's "no two threads cross" includes threads that touch: one that runs over a strange knot or along another thread would
  otherwise look tangled and count as clear, or the other way round. A player sees both the same way, as a tangle.
- A2: "A thread reaches only so far" is a greatest length for each thread, 1.7 times its length in the drawing the web was made
  from and at least 320 units. Threads do not stretch, sag or break.
- A3: There is often more than one way to mend a web. Any drawing without tangles counts, not only the one it was made from.
- A4: No way to skip or give up a web: none is ever lost, since every move can be taken back by a move.
- A5: The numbers in the tables of `design.md` are starting values, found with simulated players. A task may change one when its
  tests or play show it is wrong, and says so in its pull request; the requirements stay.
- A6: There is no asset that can fail to load: pictures are drawn in code and sounds are made with Web Audio, as in the starter.
- A7: Turned sideways the whole game is shown smaller in the middle, which is allowed to be small: upright is how it is meant
  to be played. The touch area counts in units and shrinks with it; the nearest knot is still the one taken.
- A8: The finger that starts or resumes a round takes no knot; it has to go down again.
- A9: The score counts whole webs. A web half done when the dew is gone does not count.
- A10: Tab "chooses a knot" as in the brief, and keyboard focus is not trapped: P pauses, and then Tab leaves the page.

## Open questions

- none
