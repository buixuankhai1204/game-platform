---
id: 157-lantern-moth
title: Lantern Moth
issue: 157
status: integrating
merge_policy: human
approved_by: buixuankhai1204
approved_at: 2026-12-31T05:35:57Z
approved_spec_sha: 2baf9786a90ef309d6004cd2b8fb0106c7d06959
---

# Lantern Moth

Batch: #154, continue with /clones

### 3. Lantern Moth (`lantern-moth`)

- **Source:** [Rotate Rings](https://apps.apple.com/us/app/rotate-rings/id6793924927), released 2026-08-05, 148 days old
- **Numbers:** in 5 of 5 countries (us, gb, br, jp, vn), best rank 5, 1397.6 ratings a day
- **Loop:** Turn the rings of a lantern until their gaps line up and the moth inside can fly out; more rings, narrower gaps and linked rings make it harder.
- **Taken:** turning rings so that their gaps line up and something comes free
- **Ours:** a paper lantern at night with a moth in the middle, rings one inside the other in place of tangled loops, warm light that spills through the gaps. Our rules: some rings are linked, so turning one also turns its neighbour the other way; and the candle burns down, with each freed moth giving some of it back. Each lantern is made by turning a solved one, so it can always be solved.
- **Controls:** touch: drag a ring round with one thumb; keyboard: up and down choose a ring, left and right turn it
- **Ends when:** the candle is burnt down; the score counts freed moths
- **Tasks:** 3

## Problem and outcome

Somebody with a spare minute and one free thumb turns the rings of a paper lantern to let moths out before the candle is
gone. A round lasts one to four minutes and gets hurried towards its end; the next one starts at once.

## Scope

- **In:** one endless round at `lantern-moth.html`; two to four rings; linked rings; the candle; touch and keyboard; best
  score; sounds made in the browser.
- **Out:** levels, handmade boards, hints, boosters, coins, ads, downloaded art, a menu that lists all games.

## Requirements

| ID | Requirement | Proven by |
|---|---|---|
| R1 | WHEN the player drags a ring round the middle THE game SHALL turn that ring, and no ring the finger passes later, with the finger, one notch at a time. | unit: angle to notches, across the top as well; browser: a drag that leaves its ring |
| R2 | WHEN up or down is pressed THE game SHALL choose the next ring outwards or inwards, and stay at the last one; WHEN left or right is pressed THE game SHALL turn the chosen ring one notch against or with the clock. | unit: the innermost and the outermost ring stay chosen; browser: each key |
| R19 | WHILE left or right is held THE game SHALL turn on by elapsed time, one notch at the press, the next at 300 ms and then one every 90 ms, until the key is let go, the game is paused or a moth is freed. | unit: notches for a held time, in one step and in many; browser: a held key |
| R3 | WHEN a ring that is linked is turned THE game SHALL turn its partner as many notches the other way. | unit: both partners, more than one notch; browser: both are seen to turn |
| R4 | THE game SHALL show which rings are linked. | browser: links are published; evidence; game-reviewer |
| R5 | WHEN one straight way from the middle leads through a gap in every ring THE game SHALL let the moth fly out, count it and bring the next lantern. | unit: open and closed lanterns, a way of one notch; browser: a lantern solved by touch and by key |
| R6 | THE game SHALL only bring lanterns that are closed at first and can be opened by turning rings. | unit: 200 seeds for each step of difficulty, closed at first, and a way found as D4 says |
| R7 | WHILE a round is played THE candle SHALL burn down by elapsed time, and WHEN a moth is freed THE game SHALL give part of it back, never more than a full candle. | unit: one long step and many short ones; the upper limit |
| R8 | WHEN more moths have been freed THE game SHALL bring more rings, up to four, narrower gaps and linked rings, and give less candle back. | unit: the table of `craft.ts` at its limits |
| R20 | WHEN a notch is turned, a moth is freed, the last ten seconds run or the round ends THE game SHALL play its own sound through the node that mutes the game. | browser: the tones of a round, as in the starter |
| R9 | WHEN the candle is burnt down THE game SHALL end the round. | unit: the last millisecond; browser: a round played to its end |
| R10 | WHEN the page has loaded THE game SHALL show its name, what to do in one sentence, how to start and to pause, and the best score, and SHALL start a round at a tap or Space. | browser: words on the ready screen; a round starts by each |
| R11 | WHEN P is pressed, the pause mark is tapped or the tab is hidden during a round THE game SHALL stand still and change nothing of the round until the player goes on with a tap, Space or P. | unit: paused rounds do not change; browser: pause by each way, hide and come back |
| R12 | WHEN a round has ended THE game SHALL show that the candle is burnt down, the freed moths and the best score, and only from half a second later SHALL a tap or Space lead back to the ready screen with a fresh round. | unit: 499 ms and 500 ms; browser: the words of the over screen; three rounds in a row |
| R13 | THE game SHALL keep the best score over a reload; IF storage refuses THEN THE game SHALL play on and keep it until the page is closed. | browser: reload; storage that throws |
| R14 | THE game SHALL show every text and every ring and candle inside an upright 375x667 screen, and SHALL stay whole and centred when the phone is turned in a round. | browser: bounds of texts and of the board at 375x667 and 667x375; evidence |
| R15 | THE game SHALL be playable from start to restart by touch alone and by keyboard alone. | browser: one whole round by each |
| R16 | WHEN a tap and a key, or two fingers, arrive in one frame THE game SHALL act once; a held Space SHALL act once. | browser: both cases |
| R17 | THE game SHALL load no picture and no sound file; IF the browser gives no Web Audio THEN THE game SHALL play on without sound. | code review: nothing is loaded; browser: a round without `AudioContext` |
| R18 | WHILE a moth flies out THE game SHALL turn no ring and burn no candle. | unit: turns and steps during the flight; browser: the same |

## Assumptions

- A1: "Linked" goes both ways: turning either partner turns the other. A ring has at most one partner, always a
  neighbour, and a partner's turn is not passed on.
- A2: Four rings are the most: with five, a ring would be too thin for a thumb at 375 px.
- A3: Only the first finger that goes down on the lantern turns a ring. Its drag goes on when it leaves the ring, and ends
  when it is lifted, the game is paused or the moth flies; it must go down again to turn more. Other fingers turn
  nothing, but may tap the pause mark. A finger or an arrow key that goes down while a moth flies turns nothing until
  it goes down again. The finger that starts or resumes a round turns nothing until it is lifted. A
  finger that goes down outside the lantern, or on the moth in the middle, turns nothing.
- A7: R16 is about starting, pausing, resuming and restarting. During a drag arrow keys do nothing.
- A8: The outermost ring is chosen at first and again with each new lantern; a drag chooses the ring it turns.
- A9: Many early lanterns need only a few notches: an easy start is meant.
- A4: There is no asset that can fail to load: pictures are drawn in code and sounds are made with Web Audio, as in
  the starter.
- A5: The numbers in the tables of `design.md` are starting values. A task may change one when its tests or play
  show it is wrong, and says so in its pull request; the requirements stay.
- A6: Turned sideways the whole game is shown smaller in the middle, which is allowed to be small: upright is how it
  is meant to be played.

## Open questions

- none
