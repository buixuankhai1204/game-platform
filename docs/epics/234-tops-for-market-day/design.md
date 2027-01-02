# Design: Tops for Market Day

## Core loop

A piece of wood turns; the player holds to press the chisel on, and every place that passes loses a little. The customer's ring
lies on the wood. Places that stand out need another pass, low ones none, and at a knot the chisel has to be up. When the wood lies in
the ring the player lets go and the top is sold; who holds on cuts it too thin. Later pieces turn faster, are rougher and have up to
three knots. Three spoilt tops end the round.

The mechanic comes from [ナット削り](https://playshelfgames.com/en/g/nut-kezuri/). Taken: holding a tool against a turning piece as far as
you dare before it breaks. Ours: the wood turner, the stall, customers and tops, the drawing, the sounds, a ring to reach
and not to pass that changes with each customer, knots to let go for, tops sold by letting go, three losses, coins, pieces that get
harder. Not taken: metal, a nut, a whetstone, sparks, jewellery to wear, an appraisal, roundness in percent, the thinnest point in
millimetres, one piece as the whole game.

## Scene flow

`src/games/market-tops/scenes.md`:

```mermaid
stateDiagram-v2
    [*] --> Play
    Play --> Play: over, then tap or space
```

As in the starter, so no arrow is new. Ready, playing, paused and over are phases inside `Play`, decided by
`src/logic/market-tops/round.ts`:

```mermaid
stateDiagram-v2
    [*] --> Ready
    Ready --> Playing: tap or space
    Playing --> Playing: cut, sold, first and second top spoilt
    Playing --> Over: third top spoilt
    Playing --> Paused: P, pause mark, tab hidden
    Paused --> Playing: P, space, tap
    Over --> Ready: tap or space, half a second later
```

While playing, each piece goes through three stages:

```mermaid
stateDiagram-v2
    [*] --> Mounted
    Mounted --> Turning: after 500 ms
    Turning --> Done: sold, split or too thin
    Done --> Mounted: next piece, 700 ms after a sale, 1100 ms after a loss
```

## Flows

### D1 - Cutting a top (R1, R2, R3, R4, R5, R6, R10, R11, R12, R13, R20, R21, R22, R23, R24)

```mermaid
sequenceDiagram
    autonumber
    actor P as Player
    participant S as PlayScene
    participant R as round.ts
    participant W as wood.ts
    P->>S: finger or Space goes down
    alt no press holds the chisel
        S->>R: press: counts when a piece is mounted or turning
    else the chisel is held already
        S->>S: this press is ignored until it ends
    end
    loop every frame, 100 ms at most
        S->>R: step(elapsed, random)
        loop each thing that happens within the elapsed time, in order of time
            R->>W: turn by so many degrees, chisel up or down
            W-->>R: the wood left, and where a knot was met or the inner edge passed, if so
            alt split or too thin
                R->>R: chisel up, one more top spoilt
                alt the third
                    R-->>S: over
                end
            else the time of a mounted or done piece is over
                R->>R: turn it, or make the next piece (D2)
            end
        end
        R-->>S: next round and what happened: mounted, sold, split, thin
        S->>S: draw wood, ring and chisel, or the chisel round still wood with reduced motion, and sound the cut
    end
    P->>S: that press ends
    S->>R: let go: chisel up
    R->>W: how much counted wood still stands out?
    alt at most 16 degrees
        R-->>S: sold for one, two or three coins by its roundness
    else more
        R-->>S: the piece turns on
    end
```

### D2 - Making a piece (R3, R7, R8, R9, R12)

1. The table below gives speed, roughness, number of knots and width of the ring for the tops sold so far. A spoilt top makes nothing
   harder.
2. **Ring:** its inner edge is drawn at random from 120 to 180 units, its outer edge lies one width further out.
3. **Wood:** its mean radius is 30 to 60 units more than the outer edge. Three waves, with 2, 3 and 5 crests a turn, random
   places and random heights (0.3 to 1, divided by the root of the number of crests), are added up and scaled so that the highest place or the deepest one is exactly "roughness" away from the mean.
   Since roughness is at most 22, all wood stands out of the ring at the start.
4. **Knots:** the distances between neighbours are 110 degrees each, and what is left of the turn is shared out at random. The
   longest distance comes first. The first knot has just passed the chisel by 30 degrees, so a whole stretch of ring lies ahead
   when the piece starts to turn. Without knots the ring has no gap.
5. **Why it can be sold:** 110 degrees between knots leave at least 50 degrees of ring between two gaps, and 34 of counted wood in the
   middle of them, which the blade passes in full without touching a gap. One pass takes 18 units, and
   the ring is never narrower than 38, more than two passes. A place that still stands out can thus be cut once more without
   reaching the inner edge, and the edge of a hold beside it takes no more than another pass.

No number that `random` gives can make this fail or go on for ever: nothing is drawn again until it fits.

### D3 - Start, pause, end and restart (R14, R16, R17, R18, R20, R21, R24, R25)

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
    S->>L: act: ready becomes playing, the first piece is mounted, the chisel stays up
    opt P, pause mark, or tab hidden
        S->>L: pause: let go as in D1, then playing becomes paused
        S->>B: the sound of cutting ends
        Note over S,L: step changes nothing while paused
        P->>S: tap, Space or P
        S->>L: resume: the same round goes on, the chisel stays up until a new press
    end
    opt the window loses the keyboard
        S->>L: let go as in D1, no pause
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

## Logic and state

| Module in `src/logic/market-tops/` | Decides | Input and output |
|---|---|---|
| `market.ts` | how hard the next piece is | tops sold → the values of the table |
| `wood.ts` | a new piece; what a turn takes, and where it splits or gets too thin; how much stands out; the coins | values of the table, random → piece; piece, degrees, chisel up or down → piece and what happened at which degree |
| `round.ts` | phases, stages, time, the chisel, sold and spoilt, the order of things | round, action or elapsed ms, random → next round and what happened |

```ts
interface Piece { wood: readonly number[]; knots: readonly number[]; inner: number; outer: number; degreesPerSecond: number; turned: number }
interface Round { phase: Phase; stage: 'mounted' | 'turning' | 'done'; stageLeftMs: number; piece: Piece; chisel: 'up' | 'down'; result: Result | null; sold: number; coins: number; spoilt: number; overForMs: number }
type Result = { kind: 'sold'; coins: 1 | 2 | 3 } | { kind: 'split' } | { kind: 'thin' }
```

**The wood** is one radius for each of 180 places, 2 degrees apart, in units from the axis. `turned` is the degree that is at the
chisel. The chisel is 8 degrees wide. A place loses 18 units times the share of those 8 degrees that passed it with the chisel
down. So the cut depends on the degrees turned and not on time or frames: a faster piece is cut faster too. In a second of holding, the
chisel goes over 110 degrees of the rim at first and 150 later and takes 18 units (9 px) there, which is 5.5 to 7.5 units of the
mean radius.

**Order of things:** the degree at which the chisel meets a knot, and that at which a place passes the inner edge, are worked out from
the numbers, not by trying small steps. The earliest one in a step counts, and the rest of the step belongs to what comes
after it.

**Counted wood** are all places 38 degrees or more from the middle of every knot; without knots, all places. Only these are asked when a
top is finished and for the coins. The gap is drawn up to 30 degrees: a blade that stops with its side at the gap has its middle at 34
and reaches from 30 to 38, so every counted place has passed it whole. A place stands out when its radius is more than the outer edge; each counts 2 degrees.

**Roundness** is the largest less the smallest radius of the counted wood, in units: at most 30 gives three coins, at most 40 two, more
than that one.

| Value, by tops sold | 0 | 5 | 10 and more |
|---|---|---|---|
| speed | 110 degrees a second, a turn in 3.3 s | 130 | 150, a turn in 2.4 s |
| roughness, the most wood above or below the mean | 6 units | 14 | 22 |
| width of the ring | 48 units, 24 px | 43 | 38 units, 19 px |

These change evenly with the tops sold, up to the tenth. Knots: none for the first top, one from 1 sold, two from 4, three from 9.

### Letting go for a knot

Degrees are those between the middle of the chisel and the middle of the knot; only the last row is about the whole blade. Times are the shortest in the game, at 150 degrees a second;
at the start they are 1.36 times as long.

| What | Degrees | Time |
|---|---|---|
| the gap in the ring: let go and press again within it and nothing is missed | 30 before to 30 after | 400 ms |
| the chisel has to be up | 10 before to 10 after | 133 ms |
| so a hand may be late in letting go, counted from the start of the gap | 20 | 133 ms |
| and may be early in pressing again, counted from its end | 20 | 133 ms |
| ring between two gaps, to hold on | at least 50 | 333 ms |
| the same, for a player who keeps the whole blade out of both gaps | at least 42 | 280 ms |

A player who watches the gap come round needs no quick reaction, only a beat: with three knots at the fastest at most four presses in
three seconds. Who keeps the whole blade out of the gap has it up for 68 degrees, 453 ms, and still cuts all counted wood.

### Simulated players

Run for this spec in a throw-away script, 300 rounds each at 60 steps a second; `tests/unit/market-tops/players.test.ts` repeats it with 30.
The player sees the wood with an error in time and one in height, both drawn anew (normal distribution) whenever the hand
changes, and holds where counted wood seems to stand out. He cuts beside the knots too: there he goes by the nearest counted place, until
21 degrees before the middle of a knot (the newcomer 22), and from the same distance behind it. He never changes
the hand faster than given. He begins no hold that would have to end at a gap sooner than that and 50 ms. With the chisel up he looks
again every 600 ms, and after 12 s with one piece his error in height is half as large.

| Player | Error in time | Error in height | Hand, at least | First cut after | Round, middle case | Sold |
|---|---|---|---|---|---|---|
| newcomer | 120 ms | 12 units | 200 ms | 1.1 s | 57 to 68 s | 2 |
| practised | 65 ms | 6 | 150 ms | 0.7 s | 88 to 99 s | 4 to 5 |
| good | 45 ms | 4 | 120 ms | 0.6 s | 143 to 177 s | 8 to 10 |

The ranges are those of the middle case of ten groups of 30 rounds. Limits for the unit test: newcomer 35 to 80 s, practised 65 to 130
s. Without knots, the fault to be found, they last 136 s and 154 s at least. Where the hand lets go matters most: at 24 degrees in place
of 21 the practised player lasts 117 to 141 s and the good one 194 to 268 s, and a newcomer who never cuts within a gap 91 to 102 s. The
good player is therefore no limit in a test. Who holds without an end cuts the first top too thin after
about 14 s, some 3.5 s after it was ready. A player without error whose
blade never enters a gap sells 200 of 200 pieces at 0, 1, 4, 9 and 30 tops sold, in 7 to 10 s in the middle case, and stays 21 units clear of the inner edge. A
top takes 13 to 15 s in the hands above.

## Screens and input

The game is 750 by 1334 units; at 375 px wide one unit is half a pixel. The axis of the piece is at x = 375, y = 640; the
largest piece has a radius of 300, so it reaches from y = 340 to 940 and stays 75 units clear of both sides. The chisel comes from
below, straight up to the axis, so the free thumb holds under it and covers nothing. The wood turns anticlockwise: at the chisel it goes
from left to right, and a knot is seen coming from the left side.

| Screen | Keyboard | Touch | At 375 px wide |
|---|---|---|---|
| Ready | Space starts | tap starts | name in two lines, one sentence: hold a finger or Space to cut the wood down to the ring, let go for each dark knot; how to start and pause, best score; below them a small still picture: a piece with a knot, its ring and the chisel |
| Playing | hold Space cuts; P pauses | hold anywhere cuts, wherever the finger then goes; pause mark at the top right, which never cuts | coins at the top with the tops sold under them; at the top left three small tops, crossed out when spoilt; below them the customer and the top wanted; result in words beside the customer at y = 250; the smallest ring is 120 px wide |
| Paused | Space or P goes on | tap goes on | workshop dimmed to every edge; on a plate over it "Paused" and how to go on |
| Over | Space, half a second later | tap, half a second later | the last broken top lies small below; above it the coins, "Three tops spoilt", the tops sold, the best score and how to go on |

- A finger that is lifted outside the canvas or taken away by the system ends its press too. Moving it does nothing.
- Keys do nothing else; arrow keys have no use. A Space whose end was missed because the window lost the keyboard is let go then.
- On tall and on wide screens the scale mode of the starter shows more than 750 by 1334 units. Wall, bench and dimming are
  drawn for the size of the view, up to 2900 units wide at 844x390 and 1920x950, and again when it changes.

## Look and sound

All drawn in code with Phaser graphics. A workshop in the morning: plank wall, a bench along the bottom, a rest on which the chisel
lies, and a stall with an awning at the upper left where the customer's head looks over the edge, with a small top as thick as the ring in a
bubble. Customers differ by hat, hair and shape of the face, drawn from a few parts.

- **Wood:** honey-coloured end grain with growth rings round the axis, and a few rays at least 15 degrees apart, by which the turning is
  seen. The growth rings bend round a knot for 30 degrees on each side. A knot is a dark eye with a pale rim and a crack, 16
  degrees wide, long from the inner edge of the ring to the rim of the wood.
- **Ring:** a pale chalk band over wood and background alike. Its inner line goes all round; its outer line and the band have the
  gaps. It turns with the wood.
- **Edge:** counted wood that stands out has a dark edge 8 units thick and a little wavy; counted wood in the ring a thin light one. Wood
  beside a knot, up to 38 degrees, has a plain line of 3 units in the colour of the wood at every height, so nothing there asks to be cut.
- **Chisel:** a blade 8 degrees wide at the rim. Pressed on, its tip lies on the wood and long shavings curl off; lifted, it stands 40
  units away. The tip moves in 60 ms; the cut begins and ends with the press.
- **Sold:** knots and the wood beside them are rubbed down, the top gets a painted stripe and hops to the stall. **Split:** two halves
  part along the knot. **Too thin:** a piece of the rim breaks out at the thin place. Each has its words: "Sold: 1 coin", "Round: 2 coins",
  "Very round: 3 coins", "Split on a knot", "Cut too thin".

Nothing on screen shakes or flashes. Nothing that repeats on the wood lies closer than 15 degrees: at the fastest the wood turns 2.5 degrees
in a frame at 60 frames a second, a sixth of that, so it cannot seem to stand or turn back. The three knots pass the chisel at most
1.25 times a second, well under three.

**Reduced motion** (`prefers-reduced-motion: reduce`, read when a piece is mounted): the big wooden disc stands still, and the
chisel goes round it clockwise. Its handle is left out, so that it is 40 units long, and lifted it stands 20 units away, not 40: so it
stays on the screen also beside the largest piece. Rules, speed and times are the same, as
only the picture turns the other way. Shavings do not fly, customers are there at once, the halves lie apart at once, and a
sold top does not hop.

Sounds: a soft rasp of filtered noise while the chisel cuts; two warm wooden knocks for a sale, a third one higher up for a very round top; a dry crack
for a split; a short falling creak for too thin; three slow falling knocks at the end.

## Assets

None: everything is drawn or made in code.

## Decisions

| Decision | Why | Alternatives |
|---|---|---|
| A cut is counted by degrees, not by seconds | one long step gives the same wood as many short ones, and faster pieces are bolder | wood per second: faster pieces would be cut finer and easier |
| Letting go sells a top that is ready | one button, and holding on stays a dare | selling by itself when ready: no dare; a second button: not one thumb |
| Up to 16 degrees may stand out | the last slivers would be a chase, and the cure often cuts too thin | every place: in the simulation rounds became a search for slivers |
| The ring turns with the wood and has gaps at knots | the gap shows when to let go, without colour or sound | a still ring: nobody sees which wood counts |
| Wood counts from 38 degrees, 8 behind the gap | a player who takes the gap at its word can sell every top | from 30: with three knots he sells none; from 34: places at the edge get half passes, 5 of 200 pieces are lost |
| Only a fresh press cuts | no top is split by the tap that resumed the round | the finger cuts at once: unfair at a knot |
| No patience of customers | the brief has two ways to lose a top | a clock: a third way to lose |
| With reduced motion the chisel goes round | the large turning area makes people dizzy, a small moving tool does not; the game stays the same | slower turning: another game with another best score |

## Traceability

| Requirement | Flow | Tasks |
|---|---|---|
| R2, R5, R6 | D1 | T1, T2 |
| R1 | D1 | T2, T3 |
| R4, R12, R13 | D1 | T2 |
| R3, R11 | D1 | T2, T4 |
| R10 | D1 | T1, T2, T4 |
| R7, R8 | D2 | T1 |
| R9 | D2 | T1, T3 |
| R14 | D3 | T2, T4 |
| R16, R17 | D3 | T2, T3 |
| R18 | D3 | T3 |
| R15 | Screens and input | T3, T4 |
| R19 | Screens and input | T2, T3, T4 |
| R20 | D1, D3 | T3 |
| R21 | D1, D3 | T2, T3 |
| R22 | D1 | T1, T4 |
| R23, R24 | D1 | T4 |
| R25 | D3 | T4 |
