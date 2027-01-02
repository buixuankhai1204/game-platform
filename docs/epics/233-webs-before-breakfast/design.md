# Design: Webs Before Breakfast

## Core loop

A web hangs in the hedge with its knots pushed about by the night wind, so that its threads lie across each other. The player takes a
loose knot, moves it, and watches threads come clear and fill with dew. A knot on a twig does not move, and a thread reaches only
so far, so the way out is rarely the edge of the hedge. When nothing is tangled the web is mended, a little dew comes back, and
the next web has more knots and threads. It ends when the sun has dried the dew.

The mechanic comes from [Line Tangle](https://apps.apple.com/us/app/id6805725616). Taken: moving the joints of a net until none
of its lines cross. Ours: the hedge, the morning, the spider, the dew, the drawing, the sounds, webs made by rule, knots tied to
twigs, threads with a greatest length, a clock that mended webs set back, webs mended as the score. Not taken: pictures of
buildings or anything else that appears when the lines are clear, lines in many colours, an off-white canvas, handmade pictures,
levels.

## Scene flow

`src/games/breakfast-webs/scenes.md`:

```mermaid
stateDiagram-v2
    [*] --> Play
    Play --> Play: over, then tap or space
```

As in the starter, so no arrow is new. Ready, playing, paused and over are phases inside `Play`, decided by
`src/logic/breakfast-webs/round.ts`:

```mermaid
stateDiagram-v2
    [*] --> Ready
    Ready --> Playing: tap or space
    Playing --> Playing: knot moved, web mended, next web
    Playing --> Over: the dew is dry
    Playing --> Paused: P, pause mark, tab hidden
    Paused --> Playing: P, space, tap
    Over --> Ready: tap or space, half a second later
```

## Exact rules

The game is 750 by 1334 units; at 375 px wide one unit is half a pixel. The **hedge** in which knots can be goes from x = 60 to 690
and from y = 280 to 1120. All places are the middles of knots.

**Tangled.** A thread is the straight line between its two knots. For two different threads the first row that fits counts:

| The two threads | Tangled when |
|---|---|
| share no knot | they cross, or an end of one is less than 12 units from the other |
| share one knot | the other end of one is less than 12 units from the other thread; the shared knot itself never counts |

This covers every odd case: threads that lie on each other, along a part or in full, have an end on the other thread; a
knot that lies on a strange thread is an end of its own threads, so these are tangled with the strange one; two threads that leave a
knot in almost the same direction are tangled until their free ends are 12 units apart. Two knots never have two threads
between them. The number of tangles is the number of pairs. The mark of a tangle lies where the two threads cross, or else at the
end that is too near.

**Limit and reach.** Each thread has a limit, its greatest length; it counts as at its limit from 1 unit before it on. A place is in the **reach** of a knot when it is in the hedge
and no thread of that knot is longer there than its limit, with the other knots where they are. The reach is where a rectangle
and some circles overlap, so it has no holes and no dents: between two places in reach the straight way is in reach too. The
**nearest place in reach** is the wanted place itself, or else the nearest of these that is in reach: the nearest point on each
circle and each edge, and each point where two of them meet.

**Free.** A place is free for a knot when every other knot is at least 96 units away. A held knot may pass over places that are not free;
it is then drawn hollow. Let go there, it goes to the first place that is free and in reach on rings 8, 16, 24 units and
so on around it, 48 places on each ring, up to 240 units; if there is none, back to where it was taken, which is always free.

**Why every web can be mended.** The web is made from a drawing without tangles by moves of single loose knots, each from one free
place in reach to another. The way back of such a move is a move too: both places are in reach with the other knots
where they were, and so is the way between. The moves taken backwards therefore lead to the drawing without tangles. Whatever the
player did since then can be taken back in the same way, so no web can be lost.

## Flows

### D1 - Moving a knot (R1, R2, R3, R4, R5, R6, R7, R8, R15, R16, R22, R23, R24, R27, R28, R30)

```mermaid
sequenceDiagram
    autonumber
    actor P as Player
    participant S as PlayScene
    participant R as round.ts
    participant H as hold.ts, keys.ts
    participant W as reach.ts, tangles.ts
    alt first finger down
        P->>S: finger down
        S->>R: take the knot near this place
        alt the nearest knot within 96 units is loose
            R->>H: hold it, by finger
        else it is on a twig
            R-->>S: the twig answers, nothing else changes
        else none is near
            R-->>S: nothing
        end
    else keys
        P->>S: Tab or Shift+Tab
        S->>R: let go, then choose the next or the one before
        P->>S: arrow key down
        S->>R: hold the chosen knot, by keys
    end
    loop while it is held
        S->>R: finger moved, or step(elapsed)
        R->>H: where the player wants the knot
        R->>W: nearest place in reach, threads at their limit, tangles
        R-->>S: next round and what happened: taken, at a limit
    end
    P->>S: finger lifted or cancelled, last arrow key up, blur, resize, pause
    S->>R: let go
    R->>W: nearest free place, tangles
    alt nothing is tangled
        R-->>S: mended, see D3
    else some are left
        R-->>S: next round
    end
```

**Finger.** The nearest of all knots less than 96 units away is meant. As knots lie at least 96 units apart, a finger right on a
twig never takes a neighbour, and every knot has a touch area at least 48 px wide on a phone. Until the finger has moved 16
units the knot stays where it is. Then it rises within 120 ms to 110 units above the finger and stays there until it is let
go; with reduced motion at once. The lowest place of a knot, y = 1120, needs the finger at 1230, which is on every screen. A
mouse keeps the distance it had when it took the knot. The place the player wants is thus given by the finger alone, so the
same finger gives the same place at any frame rate.

**Keys.** The order of Tab is clockwise round the middle of the hedge, (375, 700), starting straight up; at the same angle the
knot nearer to the middle comes first. It is worked out anew at each press from where the knots lie. At the start of a web
the first in this order is chosen, so an arrow key always has a knot to move. Two arrow keys go diagonally at the same speed, opposite
ones cancel each other. The wanted place is carried along at the speed of the keys and put back into reach in steps of at most 10 ms, so
that the knot slides along a limit, turns round at once, and ends within 4 units of the same place at any frame rate. Tab lets
go first. Whenever a hold ends other than by the keys themselves, and when a new web comes, arrow keys still down do nothing until pressed anew. In the
same way a finger that is still down after its hold has ended holds nothing until it goes down again.

One thing holds a knot at a time. While a finger does, Tab and arrow keys do nothing. A finger that takes a knot ends a hold by keys;
the knot it takes becomes the chosen one.

### D2 - Making a web (R10, R11, R12)

All of it in `weaving.ts`; `random` is passed in.

1. **Places.** The hedge is cut into equal cells: 2 by 3 for 6 knots, 2 by 4 up to 8, 3 by 3 for 9, 3 by 4 up to 12, 3 by 5 up to 15.
   Cells too many are left out at random. Each knot lies in the middle of its cell, moved sideways and up or down at random by so
   much that two knots stay at least 130 units apart.
2. **Threads.** All pairs of knots are put in order of their distance times a random number from 0.8 to 1.2. A thread **fits** when it is
   tangled with no other, counted with 30 units in place of 12. Three passes over the pairs add each one that fits: first those
   that join two parts not yet joined, then those with a knot that has fewer than two threads, then any, with at most five
   at a knot, until the number of the table is reached.
3. **Limits.** Each thread's limit is 1.7 times its length now, and at least 320 units.
4. **Twigs.** As many knots as the table says are tied to twigs, drawn at random.
5. **Moving apart.** The loose knots take turns in a random order, as many turns as the table says. In its turn a knot goes to
   one of the places on a grid of 42 units that are at least 150 from where it is, at least 8 within every limit and at least 104
   from every other knot. Of these the eight are kept whose number of tangles comes nearest to `now + (wanted - now) / turns left`, and
   one is drawn. A knot without such a place loses its turn. If there are fewer than half the wanted tangles at the end, up to as many
   further turns follow as the web has knots, until there are.
6. **Check.** The web is taken if all its threads found a place, it hangs together, every knot has at least two threads, and it has
   between half and one and a half times the wanted tangles. Otherwise steps 1 to 5 run again, at most 20 times in all; after that
   the web is made with one half in place of every random number, which passes the check for each row of the table.

The margins of 104 and 8 units in place of 96 and 0 leave room for a finger that rounds to whole pixels. A prototype made 3000 webs for
each row: the way back was always open, a web took one to three milliseconds, and the 20 draws were never used up.

### D3 - The dew, a mended web and the next (R9, R12, R13, R14, R23, R28, R30)

```mermaid
sequenceDiagram
    autonumber
    participant S as PlayScene
    participant R as round.ts
    participant M as morning.ts
    participant W as weaving.ts
    S->>R: let go, nothing is tangled
    R->>M: seconds for this web
    R->>R: one web more, dew rises to 60 s at most, 900 ms to look at it
    R-->>S: mended
    loop step(elapsed)
        alt the mended web is still shown
            R->>R: its 900 ms run out, the dew stands still
            opt they are over
                R->>W: make the next web for this number of webs
            end
        else a web is played
            R->>R: keys move the knot, the dew dries
            opt the dew is gone
                R->>R: let go of the knot, without counting a web
                R-->>S: over
            end
        end
    end
```

**While a mended web is shown** (`shownMs` above 0) there is no hold, and none can begin: a finger on a knot or a twig, Tab and arrow
keys change nothing, and the chosen knot is not marked. Tab is still kept from the browser, and P, the pause mark and a hidden tab pause as
ever; the rest of the 900 ms then runs after the pause. A finger or an arrow key that goes down in this time and is still down when the
next web appears does nothing there until it goes down again. A hold therefore never outlives the web whose knot it names.

What is left of the elapsed time after the 900 ms goes to the next web, so one long step gives the same dew as many short
ones. Input comes before the step of a frame: a web finished in the last frame counts, since dew is still
left then. When the dew runs out the held knot is let go without a look at the tangles, so a web that this would mend does not count. Time that is left when the dew runs out is dropped and does
not count toward the half second of the over screen.

### D4 - Start, pause, end and restart (R17, R18, R19, R20, R21, R22, R23, R25, R26, R29)

```mermaid
sequenceDiagram
    autonumber
    actor P as Player
    participant S as PlayScene
    participant L as round.ts
    participant B as Browser
    S->>B: read the best score
    alt storage refuses
        B-->>S: error, so best is 0 and lives in memory
    end
    Note over P,S: S passes on one act per frame and ignores key repeats of Space, P and Tab,<br/>but still keeps a repeated Tab from the browser while a round is played
    P->>S: tap or Space
    S->>L: act: ready becomes playing
    Note over S,B: S prevents the default of Tab from here on, only while playing
    opt P, pause mark, or tab hidden
        S->>L: let go, then playing becomes paused
        Note over S,L: step changes nothing while paused, mist covers the web, Tab is the browser's again
        P->>S: tap, Space or P
        S->>L: resume: the same round goes on
    end
    L-->>S: over
    S->>B: end sound, if there is Web Audio
    S->>B: write the best score, if storage lets it
    P->>S: tap or Space
    alt less than 500 ms after the end
        L-->>S: nothing changes
    else later
        L-->>S: ready, scene restarts
    end
```

If letting go at a pause leaves nothing tangled, the web counts as mended, and its 900 ms run after the pause.

`addCapture` of Phaser prevents a default at all times and never with Shift held. So the handler of Tab calls `preventDefault` on the
event itself, and only while a round is played. Tab together with Ctrl, Alt or Meta is never touched.

## Logic and state

| Module in `src/logic/breakfast-webs/` | Decides | Input and output |
|---|---|---|
| `tangles.ts` | which threads are tangled and where | knots, threads → pairs with the place of their mark |
| `reach.ts` | the nearest place in reach, the rim of the reach, threads at their limit, the nearest free place | web, knot, wanted place → place, or points, or threads |
| `morning.ts` | how big the next web is and how much dew a mended one gives | number of the web, from 1, so webs mended + 1 → row of the table, ms |
| `weaving.ts` | a new web | row of the table, random → web and the moves that made it |
| `hold.ts` | which knot a finger takes, where a finger wants it | web, finger, elapsed ms → hold |
| `keys.ts` | the order of Tab, where arrow keys want the knot | web, chosen knot, keys, elapsed ms → knot, wanted place |
| `round.ts` | phases, dew, score, one hold at a time, the order of things | round, action or elapsed ms, random → next round and what happened |

```ts
interface Knot { x: number; y: number; onTwig: boolean }
interface Thread { from: number; to: number; limit: number }
interface Web { knots: readonly Knot[]; threads: readonly Thread[] }
interface Move { knot: number; from: Point; to: Point }
interface Hold { knot: number; by: 'finger' | 'keys'; start: Point; takenFrom: Point; wanted: Point; lifts: boolean; liftMs: number; heldMs: number }
interface Round { phase: Phase; twig: { knot: number; leftMs: number } | null; addedMs: number; web: Web; madeBy: readonly Move[]; chosen: number; hold: Hold | null; dewMs: number; mended: number; shownMs: number; overForMs: number }
```

`lifts` is false for a mouse; `start` is where the finger went down, `takenFrom` where the knot lay. `shownMs` is above 0 while a mended web is shown.
`madeBy` is only used by tests. The rim of the reach is drawn from 72 points, each the farthest in its direction from the
knot.

| For web number | Knots | Threads | On twigs | Turns | Wanted tangles | In 3000 webs, middle case |
|---|---|---|---|---|---|---|
| 1 | 6 | 8 | 2 | 2 | 3 | 3 |
| 2 | 7 | 10 | 2 | 3 | 5 | 5 |
| 3, 4 | 8 | 12 | 3 | 4 | 7 | 6 |
| 5, 6 | 9 | 14 | 3 | 5 | 10 | 9 |
| 7, 8 | 10 | 16 | 3 | 6 | 12 | 10 |
| 9, 10 | 11 | 18 | 3 | 7 | 15 | 12 |
| 11, 12 | 12 | 20 | 4 | 8 | 18 | 13 |
| 13 to 15 | 13 | 22 | 4 | 9 | 21 | 14 |
| 16 and later | 14 | 24 | 4 | 10 | 24 | 15 |

| Value | Number |
|---|---|
| dew at the start | 45 s |
| most dew | 60 s |
| dew back for the first web | 16 s |
| for each later one | half a second less, never under 8 s, reached with the 17th |
| a mended web is shown | 900 ms |

### Simulated players

`tests/unit/breakfast-webs/players.test.ts` plays rounds through `round.ts`: each decision is a step of its time, then one knot
is taken, moved and let go.

| Player | Looks at a new web | Each move | Chooses |
|---|---|---|---|
| newcomer | 3.0 s | 2.6 s and the way | of three loose knots drawn at random, and of each of their places with a chance of one half |
| practised | 1.5 s | 1.6 s and the way | of all loose knots and all their places |

Places are those on a grid of 63 by 60 units, starting at (60, 280), that are in reach and free. The **best** is the pair of knot and place
that leaves the fewest tangles in the whole web; among equals one is drawn evenly. It is taken even when it leaves as many tangles as
before or more. With a chance of 0.15 for the newcomer and 0.08 for the practised player a move is instead drawn evenly from all the
pairs looked at. The two knots moved last are left out, after the draw of three; when no pair is left the player draws
again and loses no time. A way takes 0.2 s and 1 s for every 1500 units by finger. By keys it takes
0.18 s for every press of Tab, 0.2 s, and 1 s for every 800 units beyond the first 60. In the prototype, 30 rounds each, middle case: the
newcomer lasts 134 s and mends 6 webs by touch and by keys, the practised player 166 s and 13 webs by touch, 159 s and 12 webs by
keys. Somebody who does nothing lasts exactly 45 s. The simulated newcomer never takes a wrong thread for a crossing, so a
real one is slower; the aim is one to two minutes.

The test asserts: a round of somebody who does nothing ends at 45 s; the newcomer's middle round lasts 60 to 200 s; the practised
player mends at least 1.5 times as many webs as the newcomer and every round ends within 15 minutes; by keys the practised player mends
at least 0.7 times as many as by touch. Ten rounds of the practised player take about 0.8 s, so the 30 are split into three tests.

## Screens and input

| Screen | Keyboard | Touch | At 375 px wide |
|---|---|---|---|
| Ready | Space starts; Tab is the browser's | tap starts, and takes no knot | name; a small still picture of a half mended web with the spider; "Drag knots until no threads cross. Or choose one with Tab and move it with the arrows."; how to start and pause; best score |
| Playing | Tab, Shift+Tab choose; arrows move; P pauses; Space does nothing | first finger drags a knot; pause mark at the top right | above y = 250: webs mended at the left, the drop with its seconds in the middle, below them, in the middle from y = 190 to 240, "5 tangles" and the spider at its right; the hedge below, 315 by 420 px; under it 107 px free for the thumb |
| Paused | Space or P goes on; Tab is the browser's | tap goes on | mist over the whole screen, twigs faint behind it, no knot and no thread; "Paused" and how to go on |
| Over | Space, half a second later; Tab is the browser's | tap, half a second later | the webs mended; the last web as it was left, half as large; below it "The dew has dried", the best score and how to go on |

The first finger is the first one that takes a knot; one that touched nothing holds nothing. Everything outside the 750 by 1334 units,
on tall, turned and wide screens, is hedge, and the mist covers it too; both are drawn anew when the window is resized.

## Look and sound

All drawn in code with Phaser graphics. A dark green hedge before sunrise with layers of small leaves, lighter towards the top as
the dew dries; in the middle a calm dark gap in which the web hangs, so that pale threads stand out.

| Thing | Look, told apart by shape |
|---|---|
| clear thread | a smooth pale line strung with dew drops |
| tangled thread | a thin dashed line without drops |
| tangle | a small burr, a cross of four short hooks, where the threads meet |
| thread at its limit | twice as thick, a short bar across it at each end, trembling a little |
| loose knot | a round bead, 28 units across |
| knot on a twig | a square wrapping on the end of a brown twig that comes in from the hedge |
| touched twig | a thick pale outline round its wrapping for 300 ms, and the twig shakes; with reduced motion the outline alone |
| held knot | the bead larger, hollow where it is not free, its reach a faint light area with a fine rim |
| wanted place out of reach | a small open ring, joined to the knot by dots |
| chosen knot | a ring with four small notches round the bead |
| dew | a large drop that empties from the top, with its seconds rounded up; under ten it gets a thick rim and swells once a second |
| spider | 60 by 44 units with its legs, at the right of the number of tangles: x from 560 to 620, y from 190 to 234 |

The spider sits at its place above the hedge, clear of words and knots, and runs across a mended web and back while the drops glint. Beside the
drop stands how much dew really came back, the seconds shown after less those shown before: "+16 s", less near the cap of 60, and nothing when
none was added. With
reduced motion it stays where it is, and nothing trembles, shakes, glints or swells. The sounds: a soft pluck when a knot is taken, a
higher tight twang once when it reaches a limit, a dull knock for a twig, a rising run of four plucks for a mended web, a drip each
second for the last ten, a slow falling tone at the end.

## Assets

None: everything is drawn or made in code.

## Decisions

| Decision | Why | Alternatives |
|---|---|---|
| A limit is a circle round the other knot | the reach has no dents, so every straight drag works and every move can be taken back | springs: the whole web moves, nothing can be proven |
| Mended only when the knot is let go | no web is finished by passing over a place | at once: a surprise in the middle of a drag |
| Touching counts as tangled | what looks tangled is tangled; no tie at a hair's width | only true crossings: a thread through a knot would count as clear |
| The knot rises above the finger | the finger hides what has to be judged | a magnifying glass: a second picture to read |
| Knots stay 96 units apart | each keeps a touch area of 48 px, and none hides another | free places: two knots on one spot |
| Tab is the browser's again in a pause | nobody is trapped on the page | other keys: against the brief |
| Mist in a pause | the clock is the only pressure, a clear pause would stop it for free | a dimmed web: readable |
| The next web is checked and drawn again | no web is dealt already mended or far too hard | one draw: 1 in 25 first webs lacked a thread |

## Traceability

| Requirement | Flow | Tasks |
|---|---|---|
| R1 | D1 | T2 |
| R2, R3 | D1 | T2, T4 |
| R4, R6 | D1 | T1, T2 |
| R5 | D1 | T1, T2, T4 |
| R7 | D1 | T1 |
| R8 | D1 | T2, T4 |
| R9 | D3 | T2, T3 |
| R10, R11 | D2 | T1 |
| R12 | D2, D3 | T1, T2 |
| R13 | D3 | T2, T4 |
| R14 | D3 | T2 |
| R15, R16 | D1 | T3 |
| R17 | D4 | T3 |
| R18 | D4 | T2, T4 |
| R19, R20 | D4 | T2, T3, T4 |
| R21 | D4 | T2, T3 |
| R22 | D1, D4 | T3 |
| R23 | D1, D3, D4 | T2, T3 |
| R24 | D1 | T3 |
| R25, R26 | D4 | T3, T4 |
| R27 | D1 | T3 |
| R28 | D1, D3 | T4 |
| R29 | D4 | T4 |
| R30 | D1, D3 | T4 |
