---
id: 155-low-tide-pockets
title: Low Tide Pockets
issue: 155
status: integrating
merge_policy: human
approved_by: buixuankhai1204
approved_at: 2026-12-31T05:35:57Z
approved_spec_sha: b146f7f7050ba3a8ec2e40b42df514ce69840bcf
---

# Low Tide Pockets

Batch: #154, continue with /clones

### 1. Low Tide Pockets (`low-tide`)

- **Source:** [Tidy Room!](https://apps.apple.com/us/app/tidy-room/id6831317859), released 2026-11-18, 43 days old
- **Numbers:** in 5 of 5 countries (us, gb, br, jp, vn), best rank 1, 4521.4 ratings a day
- **Loop:** Tap the uncovered things in an overlapping pile that the jars ask for, before the few spare places fill up; more kinds and faster waves make it harder.
- **Taken:** picking wanted things out of an overlapping pile, with little room for the ones not wanted yet
- **Ours:** a beach after a storm, with shells, sea glass, corks and buttons drawn in code; sounds of water and pebbles; one endless beach in place of rooms and levels. Our rule: the tide. After every few picks a wave washes new things on top of the pile, and the player sees how many picks are left before it comes.
- **Controls:** touch: tap a thing with one thumb; keyboard: arrow keys move between the uncovered things, space picks
- **Ends when:** a picked thing finds no jar and no free pocket; the score counts filled jars
- **Tasks:** 3

## Problem and outcome

Somebody with a few spare minutes and one free thumb tidies a beach after a storm. A round needs no speed, only a good
order; it lasts two to five minutes, and the next one starts at once. In a trial with a simulated player, careful play
filled about 20 jars and careless play about 7.

## Scope

- **In:** one endless beach at `low-tide.html`; eight kinds of things; three jars, four pockets, the tide; touch and
  keyboard; best score; sounds made in the browser.
- **Out:** levels, rooms, a clock, boosters, undo, hints, coins, ads, downloaded art, a menu that lists all games.

## Requirements

| ID | Requirement | Proven by |
|---|---|---|
| R1 | WHEN the player picks an uncovered thing that a jar asks for THE game SHALL put it into that jar. | unit: pick with a matching jar; browser: a pick by touch and by key |
| R2 | WHEN the player picks an uncovered thing that no jar asks for and a pocket is free THE game SHALL put it into a pocket. | unit: pick without a matching jar |
| R3 | IF the picked thing is covered by another THEN THE game SHALL change nothing, count no pick and show that the thing is held down. | unit: covered pick; browser: the pile is unchanged |
| R4 | WHEN a jar holds three things THE game SHALL count it, put in its place a jar for a kind that neither it nor another jar asked for and at once move matching things from the pockets into it. | unit: third thing; the new kind; a new jar that takes from the pockets, also when that fills it too |
| R5 | WHEN the announced number of picks has been made THE game SHALL let a wave wash new things on top of the pile. | unit: count, order in the pile, the limit of the pile |
| R6 | THE game SHALL always show how many picks are left before the next wave. | browser: the number after each pick; evidence |
| R7 | WHILE a wave is coming in THE game SHALL take no pick. | unit: a pick during the wave; browser: the same |
| R8 | WHEN more jars have been filled THE game SHALL bring more kinds, up to eight, and faster waves. | unit: the table of `tide.ts` at its limits |
| R9 | WHEN a picked thing finds no jar and no free pocket THE game SHALL end the round. | unit: full pockets; browser: a round played to its end |
| R10 | WHEN the page has loaded THE game SHALL show its name, what to do in one sentence, how to start and to pause, and the best score, and SHALL start a round at a tap or Space. | browser: words on the ready screen; a round starts by each |
| R11 | WHEN P is pressed, the pause mark is tapped or the tab is hidden during a round THE game SHALL stand still and change nothing of the round until the player goes on with a tap, Space or P. | unit: paused rounds do not change; browser: pause by each way, hide and come back |
| R12 | WHEN a round has ended THE game SHALL show why it ended, the filled jars and the best score, and only from half a second later SHALL a tap or Space lead back to the ready screen with a fresh round. | unit: 499 ms and 500 ms; browser: the words of the over screen; three rounds in a row |
| R13 | THE game SHALL keep the best score over a reload; IF storage refuses THEN THE game SHALL play on and keep it until the page is closed. | browser: reload; storage that throws |
| R14 | THE game SHALL show every text and every thing, jar and pocket inside an upright 375x667 screen, and SHALL stay whole and centred when the phone is turned in a round. | browser: bounds of texts and of the board at 375x667 and 667x375; evidence |
| R15 | THE game SHALL be playable from start to restart by touch alone and by keyboard alone. | browser: one whole round by each |
| R16 | WHEN a tap and a key, or two fingers, arrive in one frame THE game SHALL act once; a held Space SHALL act once. | browser: both cases |
| R17 | THE game SHALL load no picture and no sound file; IF the browser gives no Web Audio THEN THE game SHALL play on without sound. | code review: nothing is loaded; browser: a round without `AudioContext` |
| R19 | WHEN a pick, a refused pick, a full jar, a wave or the end happens THE game SHALL play its own sound through the node that mutes the game. | browser: the tones of a round, as in the starter |
| R18 | THE game SHALL tell kinds apart by shape as well as colour, and covered things from uncovered ones by more than colour. | browser: kind and covered are published; evidence looked at in grey; game-reviewer |

## Assumptions

- A1: What a jar will ask for next is not shown: the player sees the three jars of now, not the ones that follow.
- A2: The round can always go on: a pile that is empty before the wave is due brings the wave at once, and among any
  things at least the topmost is uncovered.
- A3: The eight kinds are the brief's own: three shells, two pieces of sea glass, a cork and two buttons.
- A4: There is no asset that can fail to load: pictures are drawn in code and sounds are made with Web Audio, as in
  the starter.
- A5: The numbers in the tables of `design.md` are starting values. A task may change one when its tests or play
  show it is wrong, and says so in its pull request; the requirements stay.
- A6: Turned sideways the whole game is shown smaller in the middle, which is allowed to be small: upright is how it
  is meant to be played.

## Open questions

- none
