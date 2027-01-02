# Design: Bees at the Meadow Gate

## Core loop

Three bees sit at the gate, each with a flower it likes and a number of them it wants. The player sends one. It takes the
flowers of its kind that stand nearest to the gate, which opens those behind them, and flies home when it has enough. If not,
it waits on one of three places until another bee opens a flower for it. Every second bee a new row of flowers pushes in from
the far side. With more kinds, and bees that suit only in one order, it gets harder. It ends when a bee has to wait and no
place is free.

The mechanic comes from [Yarn Sort Craze!](https://apps.apple.com/us/app/yarn-sort-craze/id6838203800). Taken: choosing
coloured collectors that clear a field from its edge inwards, with few places for those still waiting. Ours: the meadow, the
bees, the gate, the flowers with their own shapes, the drawing, the sounds, a meadow that grows by rows shown beforehand, and
bees dealt by playing ahead. Not taken: yarn, threads, knots, rolls, pictures to unravel, levels and boosters.

## Scene flow

`src/games/meadow-gate/scenes.md`:

```mermaid
stateDiagram-v2
    [*] --> Play
    Play --> Play: over, then tap or space
```

As in the starter, so no arrow is new. Ready, playing, paused and over are phases inside `Play`, decided by
`src/logic/meadow-gate/round.ts`:

```mermaid
stateDiagram-v2
    [*] --> Ready
    Ready --> Playing: tap or space
    Playing --> Playing: bee sent, flowers taken, row pushed in
    Playing --> Over: a bee has no place
    Playing --> Paused: P, pause mark, tab hidden
    Paused --> Playing: P, space, tap
    Over --> Ready: tap or space, half a second later
```

## Flows

### D1 - Sending a bee (R1, R2, R3, R4, R5, R6, R7, R9, R10, R11, R20)

```mermaid
sequenceDiagram
    autonumber
    actor P as Player
    participant S as PlayScene
    participant R as round.ts
    participant M as meadow.ts
    participant D as dealing.ts
    alt touch
        P->>S: tap a bee
    else keyboard
        P->>S: left or right choose, Space sends
    end
    S->>R: send the bee on this place
    R->>M: the bee joins those that wait, as the last
    loop until no waiting bee finds an open flower of its kind
        M->>M: the one that waits longest takes the leftmost open flower of its kind
        M->>M: the column moves up, a full bee flies home
    end
    alt more than three bees wait
        M-->>R: this bee is lost
        R-->>S: lost, and after 700 ms of steps: over
    else room for all
        opt second bee since the last row, or fewer than 24 flowers
            M->>M: the next row pushes in, bees take flowers as above
        end
        R->>D: draw rows until three are ahead again
        R->>D: deal a bee for the empty place
        D-->>R: bee
        R-->>S: next round and what happened, in order
        S->>S: show it: taken, waits, home, row
    end
```

### D2 - Dealing a bee (R7, R8, R9)

1. Look ahead, with the same function that sends a bee and without drawing anything at random: an order of the offered bees
   is **good** when all can be sent in it without the round ending. Three bees have six orders; the first and the second bee
   at the start are dealt with one and two. Three
   bees bring at most three rows, so the next three rows are always drawn in advance; the player sees the first.
2. Draw a kind, evenly among the kinds that stand in the meadow, and a wish of 3, 4 or 5 flowers, evenly. Count the good
   orders with this bee. Drop a bee with none.
3. Draw until as many bees are kept as the table says, at most 24 times. Deal the one with the fewest good orders, the first
   one on a tie.
4. None kept: if the other two can be sent in some order, send them in thought, and deal a bee that then gets full at once:
   of all kinds the one that finds most flowers, up to 5, and it wants just so many. It can be fewer than 3. Such a bee
   exists as long as one flower stands, and it makes this order good. The meadow never runs
   empty: waiting bees want 15 flowers at most and a new one 5, so of 24 at least 4 are left when the early row comes.
5. None kept and the other two cannot be sent: deal the last bee drawn. The player has made a mistake and may still be lucky.

By 2 to 4 a player who always sends the first bee of a good order has a good order again. The three bees at the start
are dealt one after the other in the same way.

### D3 - Start, pause, end and restart (R12, R14, R15, R16, R19, R21)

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

## Logic and state

| Module in `src/logic/meadow-gate/` | Decides | Input and output |
|---|---|---|
| `season.ts` | how hard it is now | bees home → kinds, bees to draw |
| `meadow.ts` | open flowers, who takes what, waiting, home, rows, the lost bee | meadow, bee → next meadow and what happened, in order |
| `dealing.ts` | good orders, the next bee, new rows | meadow, other bees, random → bee; kinds, random → row |
| `round.ts` | phases, the chosen place, offers, score | round, action or elapsed ms, random → next round and what happened |

```ts
type Kind = 0 | 1 | 2 | 3 | 4 | 5 | 6;
interface Bee { id: number; kind: Kind; wants: number }
interface Meadow { columns: readonly (readonly Kind[])[]; waiting: readonly Bee[]; rowsAhead: readonly (readonly Kind[])[]; beesToRow: number; home: number; lost: Bee | null }
interface Round { phase: Phase; meadow: Meadow; offers: readonly [Bee, Bee, Bee]; chosen: 0 | 1 | 2; sentForMs: number; lostForMs: number; nextId: number; overForMs: number }
```

Columns are listed from left to right, and each from the gate outwards. What happened is a list the scene moves and sounds
by: `took`, `waits`, `home`, `row`, `lost`, each with the bee, the column or the flowers it is about.

| Value | At the start | Later |
|---|---|---|
| columns, flowers in each | 8, 6 | 8, at most 8 |
| kinds of flowers in new rows | 4 | one more after every 5 bees home, up to 7 |
| what a bee wants | 3 to 5 flowers, 1 to 5 for the bee of D2 step 4 | the same |
| bees between rows | 2 | the same |
| places to wait | 3 | the same |
| bees kept to choose the hardest from (D2) | 1 | one more after every 8 bees home, up to 6 |

After a row that came early because fewer than 24 flowers were left, two bees are counted again.

A simulation with these values, in bees sent in the middle case: somebody who sends at random 11, somebody who counts open
flowers but errs once in seven times about 45, somebody who looks one bee ahead about 140. Somebody who always takes a good
order never ended a round within 150 bees, in 30 rounds.

## Screens and input

The game is 750 by 1334 units; at 375 px wide one unit is half a pixel.

| Screen | Keyboard | Touch | At 375 px wide |
|---|---|---|---|
| Ready | Space starts | tap starts, and sends nothing | name, one sentence, how to start and pause, best score; below them a small still picture: a bee before a short row of flowers, one of them its own; no meadow, places or offers yet |
| Playing | left, right choose, Space sends, P pauses | tap a bee; pause mark at the top right | from top to bottom: score, 40 to 140; the next row, 160 to 230, paler and behind a low hedge, a flower without room only as an outline, with one or two dots for the bees until it comes at the latest; the meadow, 250 to 874, 8 columns of 78 units, 39 px, a flower 32 px wide; the gate with three places, 890 to 1060; three bees, 1090 to 1280, each on a board of 220 by 190 units, 110 by 95 px, with its flower and a pip for each flower it still wants |
| Paused | Space or P goes on, and sends nothing | tap goes on, and sends nothing | everything dimmed; on a plate over the meadow "Paused" and how to go on |
| Over | Space, half a second later | tap, half a second later | the meadow, the gate and the marked bee without a place stay; the next row and the offered bees are gone: the bees home stand above the meadow, from 40 to 230, and below the gate, from 1080 to 1320 and in smaller letters, "No free place at the gate", the best score and how to go on |

## Look and sound

All drawn in code with Phaser graphics, each flower and bee once into a texture: a light green meadow with mown stripes, a
wooden gate and three fence posts as places. The seven flowers, from above: daisy (many thin petals), poppy (four round
ones), bellflower (a five-pointed star), tulip (a cup with three tips), cornflower (a ragged wheel), clover (three balls) and
buttercup (five petals and a ring); each has its own brightness too. The flower nearest to the gate in each column stands
upright and bright, those behind are a little smaller and paler. A bee has stripes, beating wings and carries its flower's
shape on a small sign; its pips fill as it collects. The chosen bee has a dark ring with a white border, a colour no kind
has; the lost bee a red one. Sounds: a pluck for each flower, a little higher each time within one bee; a low hum for a bee
that waits; a rising pair of tones for one that flies home; a rustle for a row; a falling tone at the end.

## Assets

None: everything is drawn or made in code.

## Decisions

| Decision | Why | Alternatives |
|---|---|---|
| Columns that move up, not a free outline | the player sees at once which flowers are open | any flower at the edge of a shape: small and unclear at 375 px |
| The promise covers the three bees in sight | the player can find the order by looking; a test can prove it | no promise: unfair ends; a promise after mistakes too: careful play has no end |
| The next row is shown, the two after it are not | enough to plan the next two bees | all three: too much to read on a phone |
| No clock | the source's calm is what people like in it | a clock: another game |
| What happens is decided at once, shown after | a pause or a quick tap cannot break the rules | rules that wait for movement |

## Traceability

| Requirement | Flow | Tasks |
|---|---|---|
| R1 | D1 | T1, T2, T3 |
| R2, R3, R4, R5, R11 | D1 | T1, T2 |
| R6 | D1 | T1, T2, T4 |
| R7 | D1, D2 | T1, T2 |
| R8 | D2 | T1 |
| R9 | D1, D2 | T1 |
| R10 | D1, Look and sound | T2, T4 |
| R12 | D3 | T2, T4 |
| R14, R15, R16 | D3 | T2, T3 |
| R13 | Screens and input | T3, T4 |
| R17 | Screens and input | T2, T3, T4 |
| R18 | D1, D3 | T3 |
| R19 | D3 | T3 |
| R20 | D1 | T4 |
| R21 | D3 | T4 |
