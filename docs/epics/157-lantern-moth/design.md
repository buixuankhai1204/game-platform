# Design: Lantern Moth

## Core loop

The player turns rings until their gaps stand in one line and the moth in the middle can fly straight out. Light falls
through each gap as far as the next closed ring, so the way that is already open can be seen. The candle burns all the
time and each moth gives some of it back. It gets harder with a third and a fourth ring, narrower gaps, pairs of rings
that turn against each other, and less candle back. It ends when the candle is burnt down.

The mechanic comes from [Rotate Rings](https://apps.apple.com/us/app/rotate-rings/id6793924927). Taken: turning rings so
that their gaps line up and something comes free. Ours: the lantern, the moth, rings one inside the other in place of
tangled loops, the drawing, the sounds, the candle, and pairs that turn against each other.

## Scene flow

`src/games/lantern-moth/scenes.md`:

```mermaid
stateDiagram-v2
    [*] --> Play
    Play --> Play: over, then tap or space
```

As in the starter, so no arrow is new. Ready, playing, paused and over are phases inside `Play`, decided by
`src/logic/lantern-moth/round.ts`:

```mermaid
stateDiagram-v2
    [*] --> Ready
    Ready --> Playing: tap or space
    Playing --> Playing: turn, moth freed
    Playing --> Over: candle burnt down
    Playing --> Paused: P, pause mark, tab hidden
    Paused --> Playing: P, space, tap
    Over --> Ready: tap or space, half a second later
```

## Flows

### D1 - Turning a ring (R1, R2, R3, R4, R5, R6, R18, R19, R20)

```mermaid
sequenceDiagram
    autonumber
    actor P as Player
    participant S as PlayScene
    participant D as dragging.ts
    participant R as round.ts
    participant L as lantern.ts
    alt touch
        P->>S: finger down on the lantern
        S->>D: which ring is this far from the middle
        loop the finger moves
            S->>D: angle before and now
            D-->>S: whole notches, the rest is kept
            S->>R: turn this ring by these notches
        end
    else keyboard
        P->>S: up, down choose, left, right turn by one
        S->>R: choose, or turn by one
        loop while left or right is held
            S->>D: held ms
            D-->>S: further notches
            S->>R: turn by these notches
        end
    end
    R->>L: turn one notch after the other
    L->>L: the partner turns the other way
    alt a straight way leads out
        L-->>R: open, further notches of this turn are dropped
        R-->>S: moth counted, candle given back, flightMs = 700
        S->>S: the drag ends, the moth flies out
        S->>R: step until flightMs is 0
        R->>L: next lantern for this number of moths
    else
        L-->>S: rings at their new places
    end
```

### D2 - The candle (R7, R8, R9, R20)

```mermaid
sequenceDiagram
    autonumber
    participant S as PlayScene
    participant R as round.ts
    participant C as craft.ts
    loop every frame
        S->>R: step(elapsed)
        alt a moth is flying
            R->>R: less flight time, the candle stands still, time left over burns the candle
        else candle left
            R->>R: less candle
        else none left
            R-->>S: over
        end
    end
    R->>C: a moth is free: rings, gap, pairs and candle back for this number
```

### D3 - Start, pause, end and restart (R10, R11, R12, R13, R16, R17)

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
    Note over P,S: S passes on one act per frame and ignores key repeats of Space and P
    P->>S: tap or Space
    S->>L: act: ready becomes playing
    opt P, pause mark, or tab hidden
        S->>L: pause: playing becomes paused
        Note over S,L: step changes nothing while paused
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

### D4 - Making a lantern (R6)

Choose the pairs: one pair is a random pair of neighbours, two pairs are always rings 1 and 2, and 3 and 4. Choose a way
out. Give each ring a gap that has this way in it. Then turn each ring, linked ones with their partner, by a random
number of notches from 3 to 21. If a way is still open, turn the outermost ring on, with its partner if it has one,
notch by notch until none is. There is always such a place: two gaps of at most 5 notches are apart in at least 15 of
their 24 distances, among them even and odd ones, and a turn changes the distance by 1, or by 2 for a linked ring. Every
step is a turn the player can undo, so the lantern can be opened.

A test proves it without knowing the turns: for one of the 24 ways each ring without a partner can always be turned to
it, and for each pair one of its 24 turns must bring both gaps over it.

## Logic and state

| Module in `src/logic/lantern-moth/` | Decides | Input and output |
|---|---|---|
| `craft.ts` | how hard it is now | freed moths → rings, gap, pairs, candle back |
| `lantern.ts` | turns, partners, whether a way is open, how far light falls at each notch, new lanterns | lantern, ring, notches → next lantern; craft, random → lantern |
| `dragging.ts` | which ring is held, how far it was turned, notches of a held key | distance and number of rings → ring or none; angles, the shorter way round → whole notches and the rest; held ms → notches |
| `round.ts` | phases, candle, flight, chosen ring, score | round, action or elapsed ms, random → next round |

```ts
interface Ring { gapStart: number; partner: number | null }
interface Lantern { rings: readonly Ring[]; gap: number }
interface Round { phase: Phase; lantern: Lantern; chosen: number; candleMs: number; flightMs: number; score: number; overForMs: number }
```

A turn is 24 notches of 15 degrees, notch 0 at the top, counted with the clock. Rings are listed from the inside out.
A gap covers `gap` notches from `gapStart`. A way is open when one notch lies in the gap of every ring.

| Value | At the start | Later |
|---|---|---|
| rings | 2 | 3 from 2 moths, 4 from 6 |
| gap in notches | 5 | 4 from 4 moths, 3 from 10 |
| pairs | none | one from 3 moths, two from 8 |
| candle | 60 s, which is also the most | |
| candle back for a moth | 12 s for moths 1 and 2 | 11 s for 3 and 4, and so on, one second less for every 2 moths, 5 s from moth 15, 4 s from 20, 3 s from 25, 2 s from 30 on |

## Screens and input

The game is 750 by 1334 units; at 375 px wide one unit is half a pixel.

| Screen | Keyboard | Touch | At 375 px wide |
|---|---|---|---|
| Ready | Space starts | tap starts, and turns nothing | name, one sentence that names both dragging and the arrow keys, how to start and pause, best score; below them a small lantern with the moth in it, a still picture that nobody can turn; no candle |
| Playing | up, down choose a ring, left, right turn it, held keys go on turning; P pauses | drag on the lantern, from 50 units off its middle outwards: the ring nearest to the finger turns, and an angle read nearer to the middle is skipped; pause mark at the top right | from top to bottom: score, candle, lantern; the lantern is 660 units wide, a ring 70 units, 35 px, so the ring held is lit up at once |
| Paused | Space or P goes on | tap goes on, and turns nothing | rings dimmed, "Paused" |
| Over | Space, half a second later | tap, half a second later | the lantern is dark; freed moths, best score |

Rings that are not there yet leave no hole: with two or three rings the same width is shared out, so early rings are
wider.

## Look and sound

All drawn in code with Phaser graphics: a deep blue night, rings of warm paper with thin ribs, light that falls through
the gaps as soft wedges up to the next closed ring, a grey-brown moth with four wings that beats faster the shorter the
candle is, and the candle as a bar of wax with a flame. A pair is joined by a small brass wheel between its rings, and
both have the same mark on their paper: moons on the one pair, leaves on the other. The chosen or held ring has a bright rim. Sounds: a paper tick for each notch, a soft
flutter and a rising pair of tones for a moth, a quiet beat in the last ten seconds, a falling tone at the end.

## Assets

None: everything is drawn or made in code.

## Decisions

| Decision | Why | Alternatives |
|---|---|---|
| Notches, not free angles | the same rule for finger and key, and a test can state it | free angles: near misses that look open |
| A drag keeps its ring | a thumb never stays on a 35 px ring | the ring under the finger: rings change by mistake |
| The way is judged at every notch | the moth leaves the moment it can | on letting go: an open lantern that does nothing |
| A clock, unlike the source | with solvable lanterns nothing else could end a round | a number of turns: punishes trying |

## Traceability

| Requirement | Flow | Tasks |
|---|---|---|
| R1, R3, R5 | D1 | T1, T2 |
| R18 | D1 | T2 |
| R2, R19 | D1 | T3 |
| R4 | D1, Look and sound | T2, T4 |
| R6 | D4 | T1 |
| R7, R9 | D2 | T2 |
| R8 | D2 | T1, T2 |
| R10, R11, R12, R13 | D3 | T2, T3 |
| R16 | D3 | T3 |
| R14 | Screens and input | T2, T3, T4 |
| R15 | D1 | T3 |
| R17 | D3 | T4 |
| R20 | D1, D2, D3 | T4 |
